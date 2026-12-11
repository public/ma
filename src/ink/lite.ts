import type { InkFrame, InkMark, InkPixels, MaInkRenderer } from '../core/ink-renderer.js';
import { clamp, hex, markPicture, markSvg, rgbOf, toSrgb, transmittance } from './lite-svg.js';
import type { LitePoint } from './lite-svg.js';


/* Light ink: an ink renderer for ma's marks made of SVG filters, with no WebGL. Plain TypeScript, no Lit;
   no ma component imports it. An app installs it with setInkRenderer(inkLite()).

   Each mark is drawn once: its SVG (see lite-svg.ts), at the frame's device-pixel size, goes through an
   <img> (a data: URL) into a canvas, which is kept. A coachmark's reveal is that finished picture masked
   to the part of each stroke the pen has reached, with the newest ink still wet: deeper and even, as dye
   is before it soaks in. Every frame after the first is drawn at once. The picture is a data: image drawn
   into a canvas, so the canvas is not tainted and ma's inkImage can read it; under a Content Security
   Policy, light ink needs img-src data: and nothing else. */

/** Ink still wet, on a light surface, while a mark is drawn in and settles: each point of the line's core is
    deeper than it will dry by `extra` of its own density, which fades with the point's age (the time since the
    pen passed it) over a drying time set by how fast the pen went there: the thin film a fast pen leaves
    (faster than about 600 CSS px/s) dries within a few tenths of a second behind it, ink laid slower stays wet. Measured
    on a pen-and-paper simulation's reveal frames; ink that covers (dark surfaces) shows no change wet. */
const WET = { extra: .55, levels: 10 };
/** drying time, s, of ink laid at `speed` CSS px/s */
const dryingTime = (speed: number) => speed <= 600 ? 15 : 2.5 * Math.exp(-(speed - 650) / 420);
/** After the pen lifts, the wet ink stays for a moment, then dries over a few tenths of a second: the share of
    wetness left at s seconds after the lift (measured the same way), and how long ma is asked to show it. */
const SETTLE = { holds: .27, dry: .62, seconds: 1 };
const afterLift = (s: number) => { const u = clamp((s - SETTLE.holds) / (SETTLE.dry - SETTLE.holds)); return 1 - u * u * (3 - 2 * u); };

/* strokes: each pen stroke's own picture, for a mark of more than one stroke (empty otherwise) */
interface Entry { canvas: HTMLCanvasElement | null; strokes: HTMLCanvasElement[]; ready: Promise<HTMLCanvasElement>; transmittance: [number, number, number] | null; lines: LitePoint[][]; ms: number }

/** Forced colours: a plain line in the system colour, with no texture; a band becomes a thin line under its text. */
function plain(mark: InkMark, ctx: CanvasRenderingContext2D) {
  const nib = (Math.max(...mark.strokes.map(s => s.width)) + Math.min(...mark.strokes.map(s => s.min))) / 2;
  ctx.strokeStyle = mark.colour; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const st of mark.strokes) {
    if (!st.points.length) continue;
    const under = mark.kind === 'band';
    ctx.lineWidth = under ? 1.5 : Math.max(nib, .3 * 96 / 25.4);
    ctx.beginPath();
    st.points.forEach((p, i) => { const y = under ? st.box.y + st.box.height - 1 : p.y; if (i) ctx.lineTo(p.x, y); else ctx.moveTo(p.x, y); });
    ctx.stroke();
  }
}

/** the part of a stroke's centreline the pen has drawn by its local time, the last point interpolated */
function drawnSoFar(points: readonly { x: number; y: number; t: number }[], local: number) {
  const out: { x: number; y: number; t: number }[] = [];
  for (const p of points) {
    if (p.t > local) {
      const a = out.at(-1);
      if (a) { const u = (local - a.t) / Math.max(p.t - a.t, 1e-6); out.push({ x: a.x + (p.x - a.x) * u, y: a.y + (p.y - a.y) * u, t: local }); }
      break;
    }
    out.push(p);
  }
  return out;
}

/** a canvas the size of another, and its context */
function sibling(of: HTMLCanvasElement) {
  const c = document.createElement('canvas'); c.width = of.width; c.height = of.height;
  return [c, c.getContext('2d')!] as const;
}

/** A light ink renderer: one per page is enough (each mark's picture is kept while the mark is shown). */
export interface InkLite extends MaInkRenderer {
  /** how long the mark's finished picture took, ms (once drawn) */
  timings(mark: InkMark): { ms: number } | null;
  /** the mark's finished picture as SVG, for inspection */
  svgOf(mark: InkMark): string;
}

/** Light ink as ma's ink renderer: `setInkRenderer(inkLite())`. */
export function inkLite(): InkLite {
  const cache = new WeakMap<InkMark, Entry>();

  function finished(mark: InkMark): Entry {
    const known = cache.get(mark);
    if (known) return known;
    const t0 = performance.now();
    const { svg, lines, strokeSvgs } = markPicture(mark);
    const draw = (src: string) => {
      const img = new Image();
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src);
      return img.decode().then(() => {
        const c = document.createElement('canvas');
        c.width = Math.ceil(mark.width * mark.dpr); c.height = Math.ceil(mark.height * mark.dpr);
        c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
        return c;
      });
    };
    /* the strokes' own pictures are only for a reveal: a finished or still mark needs the whole one alone */
    const reveals = mark.kind === 'stroke' && !mark.reducedMotion && strokeSvgs.length > 1;
    const e: Entry = {
      canvas: null, strokes: [], ms: 0, lines,
      transmittance: mark.theme === 'dark' ? null : transmittance(rgbOf(mark.surface), rgbOf(mark.colour)),
      ready: Promise.all([draw(svg), ...(reveals ? strokeSvgs.map(draw) : [])]).then(([c, ...own]) => {
        e.canvas = c; e.strokes = own; e.ms = performance.now() - t0;
        return c;
      }),
    };
    e.ready.catch(() => { if (cache.get(mark) === e) cache.delete(mark); });
    cache.set(mark, e);
    return e;
  }

  /** the finished picture masked to the part of each stroke the pen has reached by f.t, the newest ink wet */
  function reveal(mark: InkMark, f: InkFrame, pic: HTMLCanvasElement, e: Entry): HTMLCanvasElement {
    if (f.t >= mark.duration) {
      // the pen has finished: the whole picture, with what is still wet settling on it
      const ctx = f.context;
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, f.canvas.width, f.canvas.height); ctx.drawImage(pic, 0, 0, f.canvas.width, f.canvas.height); ctx.restore();
      if (e.transmittance) wetStage(mark, f, e);
      return f.canvas;
    }
    const ctx = f.context;
    if (e.strokes.length) {
      // each stroke from its own picture, through its own mask, laid in stroke order: where a later stroke
      // starts on an earlier one, its ink shows only once its own pen gets there
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, f.canvas.width, f.canvas.height);
      const [one, o] = sibling(f.canvas), [mask, m] = sibling(f.canvas);
      mark.strokes.forEach((st, k) => {
        const pts = drawnSoFar(e.lines[k]?.length ? e.lines[k] : st.points, f.t - st.start);
        if (!pts.length || !e.strokes[k]) return;
        // the stroke's mask on a canvas of its own, applied as an image: a path that draws nothing (the
        // instant the pen lands) would not mask at all if stroked straight onto the picture
        m.setTransform(1, 0, 0, 1, 0, 0); m.clearRect(0, 0, mask.width, mask.height);
        m.setTransform(mark.dpr, 0, 0, mark.dpr, 0, 0);
        m.lineCap = 'round'; m.lineJoin = 'round'; m.strokeStyle = '#000';
        m.lineWidth = st.width * 1.08 + 2 / mark.dpr;
        m.beginPath(); pts.forEach((p, i) => (i ? m.lineTo(p.x, p.y) : m.moveTo(p.x, p.y))); m.stroke();
        o.globalCompositeOperation = 'source-over';
        o.clearRect(0, 0, one.width, one.height); o.drawImage(e.strokes[k], 0, 0, one.width, one.height);
        o.globalCompositeOperation = 'destination-in'; o.drawImage(mask, 0, 0);
        ctx.drawImage(one, 0, 0);
      });
      ctx.restore();
      if (e.transmittance) wetStage(mark, f, e);
      return f.canvas;
    }
    // one mask for every stroke the pen has reached (masking stroke by stroke would erase the earlier ones)
    const [mask, m] = sibling(f.canvas);
    m.setTransform(mark.dpr, 0, 0, mark.dpr, 0, 0);
    m.lineCap = 'round'; m.lineJoin = 'round'; m.strokeStyle = '#000';
    mark.strokes.forEach((st, k) => {
      // the filled-in centreline: ma's samples are 4 ms apart, far apart where the pen is fast, and straight
      // lines between them would cut off the curve's ink
      const pts = drawnSoFar(e.lines[k]?.length ? e.lines[k] : st.points, f.t - st.start);
      if (!pts.length) return;
      // the line's own width and two device pixels: any wider, and where a stroke passes near its start the
      // finished end would show before the pen gets there
      m.lineWidth = st.width * 1.08 + 2 / mark.dpr;
      m.beginPath(); pts.forEach((p, i) => (i ? m.lineTo(p.x, p.y) : m.moveTo(p.x, p.y))); m.stroke();
    });
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, f.canvas.width, f.canvas.height);
    ctx.drawImage(pic, 0, 0, f.canvas.width, f.canvas.height);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(mask, 0, 0);
    ctx.restore();
    if (e.transmittance) wetStage(mark, f, e);
    return f.canvas;
  }

  /** The wet ink over a reveal frame: runs of the line drawn so far at one wetness each, multiplied into the
      frame's colour as more of the same dye. */
  function wetStage(mark: InkMark, f: InkFrame, e: Entry) {
    const T = e.transmittance!;
    // the wet ink as its own layer: empty where dry, painted opaque where wet (later runs cover earlier ones,
    // so nothing is laid twice), then multiplied in once
    const [layer, w] = sibling(f.canvas);
    let wet = false;
    w.setTransform(mark.dpr, 0, 0, mark.dpr, 0, 0);
    w.lineCap = 'round'; w.lineJoin = 'round';
    mark.strokes.forEach((st, k) => {
      const local = f.t - st.start, pts: LitePoint[] = [];
      for (const p of e.lines[k] ?? []) {
        if (p.t > local) {
          const a = pts.at(-1);
          if (a) { const u = (local - a.t) / Math.max(p.t - a.t, 1e-6); pts.push({ ...p, x: a.x + (p.x - a.x) * u, y: a.y + (p.y - a.y) * u, t: local }); }
          break;
        }
        pts.push(p);
      }
      if (!pts.length) return;
      // each point deeper by WET.extra of its own density, fading with its age over its drying time, and all of
      // it drying once the pen has lifted
      const lifted = afterLift(f.t - mark.duration);
      const extra = pts.map(p => WET.extra * p.rel * Math.exp(-(local - p.t) / dryingTime(p.speed)) * lifted);
      const level = extra.map(x => Math.round(x / (WET.extra * 1.5) * WET.levels));
      for (let a = 0; a < pts.length;) {
        let b = a;
        while (b < pts.length - 1 && level[b + 1] === level[a]) b++;
        const x = level[a] / WET.levels * WET.extra * 1.5;
        if (x > .01) {
          wet = true;
          w.strokeStyle = hex(T.map(t => toSrgb(t ** x)));
          // wet ink is deepest in the line's core, where the film is thickest; its edges are thin film already
          w.lineWidth = Math.max(...pts.slice(a, b + 1).map(p => p.w)) * .7;
          w.beginPath(); w.moveTo(pts[a].x, pts[a].y);
          for (let i = a + 1; i <= Math.min(b + 1, pts.length - 1); i++) w.lineTo(pts[i].x, pts[i].y);
          if (b === a) w.lineTo(pts[a].x + .01, pts[a].y);
          w.stroke();
        }
        a = b + 1;
      }
    });
    if (!wet) return;
    // multiply the colour where the layer is wet, leaving every pixel's opacity as it is (canvas compositing
    // cannot: it would change the edges' opacity or tint them)
    const ctx = f.context, size = [f.canvas.width, f.canvas.height] as const;
    const img = ctx.getImageData(0, 0, ...size), px = img.data, wl = w.getImageData(0, 0, ...size).data;
    for (let i = 0; i < px.length; i += 4) {
      if (!wl[i + 3] || !px[i + 3]) continue;
      px[i] = px[i] * wl[i] / 255; px[i + 1] = px[i + 1] * wl[i + 1] / 255; px[i + 2] = px[i + 2] * wl[i + 2] / 255;
    }
    ctx.putImageData(img, 0, 0);
  }

  return {
    timeout: 3000,
    settle: SETTLE.seconds,
    frame(mark: InkMark, f: InkFrame): InkPixels | Promise<InkPixels> {
      if (mark.forcedColors) { plain(mark, f.context); return f.canvas; }
      const e = finished(mark);
      const whole = f.final || mark.reducedMotion || mark.kind !== 'stroke';
      if (e.canvas) return whole ? e.canvas : reveal(mark, f, e.canvas, e);
      // an aborted frame answers nothing usable, as the hook allows
      return e.ready.then(c => (f.signal.aborted ? null : whole ? c : reveal(mark, f, c, e)) as InkPixels);
    },
    release(mark: InkMark) { cache.delete(mark); },
    timings(mark: InkMark) { const e = cache.get(mark); return e?.canvas ? { ms: e.ms } : null; },
    svgOf: (mark: InkMark) => markSvg(mark),
  };
}

