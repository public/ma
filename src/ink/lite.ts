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

/** Ink still wet, on a light surface, while a mark is drawn in: each point of the line is deeper than it will dry by
    `extra` of its own density, which fades with the point's age (the time since the pen passed it) over a
    drying time set by how thick its ink is against the stroke's median: thin, fast film dries within a few
    tenths of a second behind the pen, thick ink stays wet. Measured on a pen-and-paper simulation's reveal
    frames; ink that covers (dark surfaces) shows no change wet. */
const WET = { extra: .62, thinDrying: .15, thickDrying: 15, thin: .6, thick: .85, levels: 10 };
const dryingTime = (rel: number) => WET.thinDrying * (WET.thickDrying / WET.thinDrying) ** clamp((rel - WET.thin) / (WET.thick - WET.thin));

interface Entry { canvas: HTMLCanvasElement | null; ready: Promise<HTMLCanvasElement>; transmittance: [number, number, number] | null; lines: LitePoint[][]; ms: number }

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
    const { svg, lines } = markPicture(mark);
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    const e: Entry = {
      canvas: null, ms: 0, lines,
      transmittance: mark.theme === 'dark' ? null : transmittance(rgbOf(mark.surface), rgbOf(mark.colour)),
      ready: img.decode().then(() => {
        const c = document.createElement('canvas');
        c.width = Math.ceil(mark.width * mark.dpr); c.height = Math.ceil(mark.height * mark.dpr);
        c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
        e.canvas = c; e.ms = performance.now() - t0;
        return c;
      }),
    };
    e.ready.catch(() => { if (cache.get(mark) === e) cache.delete(mark); });
    cache.set(mark, e);
    return e;
  }

  /** the finished picture masked to the part of each stroke the pen has reached by f.t, the newest ink wet */
  function reveal(mark: InkMark, f: InkFrame, pic: HTMLCanvasElement, e: Entry): HTMLCanvasElement {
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
    const ctx = f.context;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, f.canvas.width, f.canvas.height);
    ctx.drawImage(pic, 0, 0, f.canvas.width, f.canvas.height);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.drawImage(mask, 0, 0);
    ctx.restore();
    if (e.transmittance) wetStage(mark, f, e);
    return f.canvas;
  }

  /** The wet ink over a reveal frame: runs of the line drawn so far at one wetness each, multiplied in as
      more of the same dye, kept to the frame's own ink. */
  function wetStage(mark: InkMark, f: InkFrame, e: Entry) {
    const T = e.transmittance!;
    // the wet ink as its own layer: white where dry, painted opaque (later runs cover earlier ones, so nothing
    // is laid twice), then multiplied into the frame once
    const [layer, w] = sibling(f.canvas);
    w.fillStyle = '#fff'; w.fillRect(0, 0, layer.width, layer.height);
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
      // each point deeper by WET.extra of its own density, fading with its age over its drying time
      const extra = pts.map(p => WET.extra * p.rel * Math.exp(-(local - p.t) / dryingTime(p.rel)));
      const level = extra.map(x => Math.round(x / (WET.extra * 1.5) * WET.levels));
      for (let a = 0; a < pts.length;) {
        let b = a;
        while (b < pts.length - 1 && level[b + 1] === level[a]) b++;
        const x = level[a] / WET.levels * WET.extra * 1.5;
        if (x > .01) {
          w.strokeStyle = hex(T.map(t => toSrgb(t ** x)));
          w.lineWidth = Math.max(...pts.slice(a, b + 1).map(p => p.w)) * 1.15;
          w.beginPath(); w.moveTo(pts[a].x, pts[a].y);
          for (let i = a + 1; i <= Math.min(b + 1, pts.length - 1); i++) w.lineTo(pts[i].x, pts[i].y);
          if (b === a) w.lineTo(pts[a].x + .01, pts[a].y);
          w.stroke();
        }
        a = b + 1;
      }
    });
    const [off, o] = sibling(f.canvas);
    o.drawImage(f.canvas, 0, 0);
    o.globalCompositeOperation = 'multiply'; o.drawImage(layer, 0, 0);
    // keep only the ink: the dry frame's own coverage
    o.globalCompositeOperation = 'destination-in'; o.drawImage(f.canvas, 0, 0);
    const ctx = f.context;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, f.canvas.width, f.canvas.height); ctx.drawImage(off, 0, 0); ctx.restore();
  }

  return {
    timeout: 3000,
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

