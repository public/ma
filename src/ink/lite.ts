import type { InkFrame, InkMark, InkResult, MaInkRenderer } from '../core/ink-renderer.js';
import { clamp, hex, markPicture, markSvg, rgbOf, toSrgb, transmittance } from './lite-svg.js';
import type { LitePoint } from './lite-svg.js';


/* Light ink: an ink renderer for ma's marks made of SVG filters, with no WebGL. Plain TypeScript, no Lit;
   no ma component imports it. An app installs it with setInkRenderer(inkLite()).

   Each mark's picture is made once (its SVG, see lite-svg.ts), and a coachmark's reveal is that finished
   picture masked to the part of each stroke the pen has reached, with the newest ink still wet: deeper and
   even, as dye is before it soaks in. Every frame after the first is answered at once. It answers in one of
   two ways (output):
   - 'canvas' (the default): the picture, at the frame's device-pixel size, goes through an <img> (a data:
     URL) into a canvas, which is kept; each frame is composited on a canvas, the wet ink multiplied in pixel
     by pixel. The picture is a data: image, so the canvas is not tainted and ma's inkImage can read it.
   - 'svg': every frame is SVG and no canvas is made. The picture is an <image> of its own SVG (a data:
     URL), masked by paths along the drawn-so-far centreline; the wet ink is a darker copy of what is shown,
     masked to the wet runs. A band or progress stroke is its picture's SVG as it is.
   Under a Content Security Policy, light ink needs img-src data: and nothing else. */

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
/* svg output: the frame's element, kept for the mark and changed in place each frame (its pictures in <defs>,
   the frame's masks and copies in `frame`), or, for a band or progress stroke, the picture's SVG itself */
interface SvgEntry {
  el: SVGSVGElement | null; frame: SVGGElement | null; markup: string | null; id: string; strokes: number;
  ready: Promise<void>; done: boolean; transmittance: [number, number, number] | null; lines: LitePoint[][]; ms: number;
}

/** Forced colours: a plain line in the system colour, with no texture; a band becomes a thin line under its
    text. Each stroke's line, and its width. */
function plainLines(mark: InkMark) {
  const nib = (Math.max(...mark.strokes.map(s => s.width)) + Math.min(...mark.strokes.map(s => s.min))) / 2, under = mark.kind === 'band';
  return mark.strokes.filter(st => st.points.length).map(st => ({
    width: under ? 1.5 : Math.max(nib, .3 * 96 / 25.4),
    pts: st.points.map(p => ({ x: p.x, y: under ? st.box.y + st.box.height - 1 : p.y })),
  }));
}
function plain(mark: InkMark, ctx: CanvasRenderingContext2D) {
  ctx.strokeStyle = mark.colour; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const { width, pts } of plainLines(mark)) {
    ctx.lineWidth = width;
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.stroke();
  }
}

const NS = 'http://www.w3.org/2000/svg';
const n3 = (x: number) => (Math.round(x * 1000) / 1000).toString();
/** a polyline as path data; empty for fewer than two points (as on a canvas, a lone moveTo draws nothing) */
const pathOf = (pts: readonly { x: number; y: number }[]) => pts.length < 2 ? '' : pts.map((p, i) => `${i ? 'L' : 'M'}${n3(p.x)} ${n3(p.y)}`).join('');
/** an <svg> root over the frame: its user units the frame's CSS px */
const svgOpen = (mark: InkMark, more = '') => `<svg xmlns="${NS}" width="${n3(mark.width)}" height="${n3(mark.height)}" viewBox="0 0 ${n3(mark.width)} ${n3(mark.height)}" overflow="hidden"${more}>`;
let svgIds = 0;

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

/** the reveal mask's line width for a stroke: the line's own width and two device pixels (any wider, and
    where a stroke passes near its start the finished end would show before the pen gets there) */
const maskWidth = (width: number, dpr: number) => width * 1.08 + 2 / dpr;

/** a run of wet ink at one wetness: its colour (more of the same dye, multiplied in), its width, and its line */
interface WetRun { x: number; colour: string; width: number; pts: { x: number; y: number }[] }
/** The wet ink at time t: runs of the line drawn so far at one wetness each, in drawing order (later runs
    cover earlier ones). Empty when nothing is wet. */
function wetRuns(mark: InkMark, lines: LitePoint[][], t: number, T: [number, number, number]): WetRun[] {
  const out: WetRun[] = [];
  mark.strokes.forEach((st, k) => {
    const local = t - st.start, pts: LitePoint[] = [];
    for (const p of lines[k] ?? []) {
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
    const lifted = afterLift(t - mark.duration);
    const extra = pts.map(p => WET.extra * p.rel * Math.exp(-(local - p.t) / dryingTime(p.speed)) * lifted);
    const level = extra.map(x => Math.round(x / (WET.extra * 1.5) * WET.levels));
    for (let a = 0; a < pts.length;) {
      let b = a;
      while (b < pts.length - 1 && level[b + 1] === level[a]) b++;
      const x = level[a] / WET.levels * WET.extra * 1.5;
      if (x > .01) {
        const line = [pts[a]];
        for (let i = a + 1; i <= Math.min(b + 1, pts.length - 1); i++) line.push(pts[i]);
        if (b === a) line.push({ ...pts[a], x: pts[a].x + .01 });
        // wet ink is deepest in the line's core, where the film is thickest; its edges are thin film already
        out.push({ x, colour: hex(T.map(t => toSrgb(t ** x))), width: Math.max(...pts.slice(a, b + 1).map(p => p.w)) * .7, pts: line });
      }
      a = b + 1;
    }
  });
  return out;
}

/** a canvas the size of another, and its context */
function sibling(of: HTMLCanvasElement) {
  const c = document.createElement('canvas'); c.width = of.width; c.height = of.height;
  return [c, c.getContext('2d')!] as const;
}

/** Light ink's options. */
export interface InkLiteOptions {
  /** what each frame is: 'canvas' (the default), pixels composited on a canvas from the kept picture; or
      'svg', SVG with no canvas, the picture frozen as an image and the reveal and wet ink as masks */
  output?: 'canvas' | 'svg';
}
/** A light ink renderer: one per page is enough (each mark's picture is kept while the mark is shown). */
export interface InkLite extends MaInkRenderer {
  /** what its frames are */
  readonly output: 'canvas' | 'svg';
  /** how long the mark's finished picture took, ms (once drawn) */
  timings(mark: InkMark): { ms: number } | null;
  /** the mark's finished picture as SVG, for inspection */
  svgOf(mark: InkMark): string;
}

/** Light ink as ma's ink renderer: `setInkRenderer(inkLite())`, or `inkLite({ output: 'svg' })` for SVG frames. */
export function inkLite({ output = 'canvas' }: InkLiteOptions = {}): InkLite {
  if (output !== 'svg' && output !== 'canvas') throw new TypeError(`inkLite: output is 'canvas' or 'svg', not ${String(output)}`);
  const cache = new WeakMap<InkMark, Entry>();
  const svgCache = new WeakMap<InkMark, SvgEntry>();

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
        m.lineWidth = maskWidth(st.width, mark.dpr);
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
      m.lineWidth = maskWidth(st.width, mark.dpr);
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
    const runs = wetRuns(mark, e.lines, f.t, e.transmittance!);
    if (!runs.length) return;
    // the wet ink as its own layer: empty where dry, painted opaque where wet (later runs cover earlier ones,
    // so nothing is laid twice), then multiplied in once
    const [layer, w] = sibling(f.canvas);
    w.setTransform(mark.dpr, 0, 0, mark.dpr, 0, 0);
    w.lineCap = 'round'; w.lineJoin = 'round';
    for (const run of runs) {
      w.strokeStyle = run.colour; w.lineWidth = run.width;
      w.beginPath(); run.pts.forEach((p, i) => (i ? w.lineTo(p.x, p.y) : w.moveTo(p.x, p.y))); w.stroke();
    }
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

  /* ── svg output ── */

  /** The mark's pictures as SVG images, made once: the whole picture, and each stroke's own for a reveal of
      more than one stroke, each an <image> of its own SVG (a data: URL), so the browser draws its filters
      as an image rather than as part of the frame. A band or progress stroke is shown still: its picture's
      SVG as it is. */
  function svgFinished(mark: InkMark): SvgEntry {
    const known = svgCache.get(mark);
    if (known) return known;
    const t0 = performance.now();
    const { svg, lines, strokeSvgs } = markPicture(mark);
    const e: SvgEntry = {
      el: null, frame: null, markup: null, id: `ma-ink-${++svgIds}-`, strokes: 0, done: false, ms: 0, lines, ready: Promise.resolve(),
      transmittance: mark.theme === 'dark' ? null : transmittance(rgbOf(mark.surface), rgbOf(mark.colour)),
    };
    svgCache.set(mark, e);
    if (mark.kind !== 'stroke') { e.markup = svg; e.done = true; e.ms = performance.now() - t0; return e; }
    const reveals = !mark.reducedMotion && strokeSvgs.length > 1;
    const urls = [svg, ...(reveals ? strokeSvgs : [])].map(src => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src));
    const el = document.createElementNS(NS, 'svg');
    for (const [k, v] of Object.entries({ width: n3(mark.width), height: n3(mark.height), viewBox: `0 0 ${n3(mark.width)} ${n3(mark.height)}`, overflow: 'hidden' })) el.setAttribute(k, v);
    const defs = document.createElementNS(NS, 'defs');
    // a wetness's mask is each pixel its runs touch, all or nothing, as the canvas's multiply is; where runs at
    // two wetnesses share a pixel, the one that covers more of it (one); and the same pixels, as a hole (hole)
    const any = `0 ${'1 '.repeat(255).trim()}`, region = `filterUnits="userSpaceOnUse" x="0" y="0" width="${n3(mark.width)}" height="${n3(mark.height)}" color-interpolation-filters="sRGB"`;
    defs.innerHTML = `<filter id="${e.id}hole" ${region}><feColorMatrix type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0"/></filter>`
      + `<filter id="${e.id}one" ${region}><feComponentTransfer><feFuncR type="discrete" tableValues="0 1"/><feFuncG type="discrete" tableValues="0 1"/><feFuncB type="discrete" tableValues="0 1"/><feFuncA type="discrete" tableValues="${any}"/></feComponentTransfer></filter>`;
    urls.forEach((url, k) => {
      const im = document.createElementNS(NS, 'image');
      for (const [a, v] of Object.entries({ id: `${e.id}p${k}`, href: url, width: n3(mark.width), height: n3(mark.height), preserveAspectRatio: 'none' })) im.setAttribute(a, v);
      defs.append(im);
    });
    const frame = document.createElementNS(NS, 'g');
    el.append(defs, frame);
    e.el = el; e.frame = frame; e.strokes = urls.length - 1;
    // the pictures are decoded before the first frame is answered
    e.ready = Promise.all(urls.map(url => { const img = new Image(); img.src = url; return img.decode(); })).then(() => {
      e.done = true; e.ms = performance.now() - t0;
    });
    e.ready.catch(() => { if (svgCache.get(mark) === e) svgCache.delete(mark); });
    return e;
  }

  /** the frame at f.t as SVG: the finished picture, or the picture masked to the part of each stroke the pen
      has reached, with a darker copy over the ink still wet */
  function svgFrame(mark: InkMark, f: InkFrame, e: SvgEntry): InkResult {
    if (e.markup) return e.markup;
    const id = e.id, W = n3(mark.width), H = n3(mark.height), region = `maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"`;
    const line = (d: string, width: number, colour = '#fff') => d ? `<path d="${d}" stroke="${colour}" stroke-width="${n3(width)}"/>` : '';
    const pen = 'fill="none" stroke-linecap="round" stroke-linejoin="round"';
    let body: string;
    if (f.final || mark.reducedMotion) body = `<use href="#${id}p0"/>`;
    else {
      let shown: string;
      if (f.t >= mark.duration) shown = `<use href="#${id}p0"/>`;
      else if (e.strokes) {
        // each stroke from its own picture, through its own mask, laid in stroke order: where a later stroke
        // starts on an earlier one, its ink shows only once its own pen gets there
        shown = mark.strokes.map((st, k) => {
          const d = pathOf(drawnSoFar(e.lines[k]?.length ? e.lines[k] : st.points, f.t - st.start));
          return d && k < e.strokes ? `<mask id="${id}r${k}" ${region}><g ${pen}>${line(d, maskWidth(st.width, mark.dpr))}</g></mask><use href="#${id}p${k + 1}" mask="url(#${id}r${k})"/>` : '';
        }).join('');
      } else {
        // one mask for every stroke the pen has reached
        const paths = mark.strokes.map((st, k) => line(pathOf(drawnSoFar(e.lines[k]?.length ? e.lines[k] : st.points, f.t - st.start)), maskWidth(st.width, mark.dpr))).join('');
        shown = `<mask id="${id}r" ${region}><g ${pen}>${paths}</g></mask><use href="#${id}p0" mask="url(#${id}r)"/>`;
      }
      // the wet ink: for each wetness, a copy of what is shown with its colour multiplied by more of the same
      // dye, masked to the pixels its runs take (later runs cover earlier ones, as on the canvas), in place of
      // what is shown there (laid over it, the copy would thicken the line's soft edges)
      const runs = e.transmittance ? wetRuns(mark, e.lines, f.t, e.transmittance) : [];
      const levels = [...new Set(runs.map(r => r.colour))];
      if (!levels.length) body = `<g>${shown}</g>`;
      else {
        let wet = '', dry = '';
        levels.forEach((colour, j) => {
          const [r, g, b] = rgbOf(colour);
          const paths = runs.map(run => line(pathOf(run.pts), run.width, run.colour === colour ? '#fff' : '#000')).join('');
          wet += `<filter id="${id}d${j}" ${region.replace('maskUnits', 'filterUnits')} color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="${n3(r)} 0 0 0 0 0 ${n3(g)} 0 0 0 0 0 ${n3(b)} 0 0 0 0 0 1 0"/></filter>`
            + `<mask id="${id}w${j}" ${region}><g id="${id}l${j}" ${pen} filter="url(#${id}one)">${paths}</g></mask>`
            + `<use href="#${id}rev" filter="url(#${id}d${j})" mask="url(#${id}w${j})"/>`;
          dry += `<use href="#${id}l${j}" filter="url(#${id}hole)"/>`;
        });
        // what is shown stays where no wetness takes the pixel
        body = `<defs><g id="${id}rev">${shown}</g></defs><mask id="${id}dry" ${region}><rect width="${W}" height="${H}" fill="#fff"/>${dry}</mask><use href="#${id}rev" mask="url(#${id}dry)"/>${wet}`;
      }
    }
    e.frame!.innerHTML = body;
    return e.el!;
  }

  /** forced colours, as SVG: the same plain line */
  function svgPlain(mark: InkMark): string {
    const paths = plainLines(mark).map(({ width, pts }) => { const d = pathOf(pts); return d ? `<path d="${d}" stroke-width="${n3(width)}"/>` : ''; }).join('');
    return `${svgOpen(mark)}<g fill="none" stroke="${mark.colour}" stroke-linecap="round" stroke-linejoin="round">${paths}</g></svg>`;
  }

  return {
    output,
    timeout: 3000,
    settle: SETTLE.seconds,
    frame(mark: InkMark, f: InkFrame): InkResult | Promise<InkResult> {
      if (output === 'svg') {
        if (mark.forcedColors) return svgPlain(mark);
        const e = svgFinished(mark);
        if (e.done) return svgFrame(mark, f, e);
        return e.ready.then(() => (f.signal.aborted ? null : svgFrame(mark, f, e)) as InkResult);
      }
      if (mark.forcedColors) { plain(mark, f.context); return f.canvas; }
      const e = finished(mark);
      const whole = f.final || mark.reducedMotion || mark.kind !== 'stroke';
      if (e.canvas) return whole ? e.canvas : reveal(mark, f, e.canvas, e);
      // an aborted frame answers nothing usable, as the hook allows
      return e.ready.then(c => (f.signal.aborted ? null : whole ? c : reveal(mark, f, c, e)) as InkResult);
    },
    release(mark: InkMark) { cache.delete(mark); svgCache.delete(mark); },
    timings(mark: InkMark) {
      const e = output === 'svg' ? svgCache.get(mark) : cache.get(mark);
      return e && ('done' in e ? e.done : e.canvas) ? { ms: e.ms } : null;
    },
    svgOf: (mark: InkMark) => markSvg(mark),
  };
}

