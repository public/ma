// ma's logo, drawn live by ma's own light ink (ma/ink/lite) from the mark's recorded pen strokes
// (assets/logos/ma/ma-red-bowl.json): each layer (the m, the a's red bowl, the a's stem) is one ink mark, its
// strokes in their own order and timing, composited in layer order over the page with no paper drawn. It draws
// itself once, then holds; under reduced motion or forced colours it shows the finished mark at once.
import { inkLite } from '../dist/ink/lite.js';
import { themeOf, forcedColors, motionCollapsed, settleOf } from '../dist/core/ink-renderer.js';

/** the mark's extent, mm (y up), with half the widest nib around it */
function extent(data) {
  let l = Infinity, r = -Infinity, b = Infinity, t = -Infinity, nib = 0;
  for (const layer of data.layers) {
    nib = Math.max(nib, layer.nib.width);
    for (const s of layer.strokes) for (const [x, y] of s.points) { l = Math.min(l, x); r = Math.max(r, x); b = Math.min(b, y); t = Math.max(t, y); }
  }
  return { l: l - nib / 2, r: r + nib / 2, b: b - nib / 2, t: t + nib / 2 };
}

/**
 * The logo's layers as ink marks for a frame `width` by `height` CSS px: the mark fitted inside it, set on its
 * left edge and its bottom (the baseline). Pen samples become ma's centreline samples (CSS px, y down, t from
 * the stroke's start, speed from the samples, pressure as recorded); a layer's nib width, in mm, becomes CSS px.
 */
export function logoMarks(data, { element, width, height, dpr, surface, theme, reducedMotion = false, forced = false }) {
  const e = extent(data), s = Math.min(width / (e.r - e.l), height / (e.t - e.b));
  const ox = 0, oy = height - (e.t - e.b) * s;
  const t0 = Math.min(...data.layers.flatMap(l => l.strokes.map(st => st.start))) - .1;
  return data.layers.map((layer, k) => {
    const strokes = layer.strokes.map(st => {
      const pts = st.points.map(([x, y, t, p]) => ({ x: ox + (x - e.l) * s, y: oy + (e.t - y) * s, t, p }));
      const points = pts.map((q, i) => {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
        return { ...q, v: Math.hypot(b.x - a.x, b.y - a.y) / Math.max(b.t - a.t, 1e-3) };
      });
      // light ink draws the line with its own pen, as wide as the recorded nib (the engine is used as it is)
      const xs = points.map(q => q.x), ys = points.map(q => q.y), w = layer.nib.width * s;
      return {
        points, start: st.start - t0, duration: points.at(-1).t, width: w, min: layer.nib.shape === 'broad' ? w * .6 : w,
        box: { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) },
      };
    });
    return {
      element, kind: 'stroke', tone: 'check', colour: layer.colour, surface, strokes,
      duration: Math.max(...strokes.map(st => st.start + st.duration)), width, height, dpr, theme,
      reducedMotion, forcedColors: forced, seed: 0x6d61 + k * 7919,
    };
  });
}

/** One layer's frame from `renderer`, in a fresh, cleared canvas of `width` by `height` px, as ma's contract for
    frames asks (a renderer that has already drawn into a canvas need not draw into it again). */
function layerFrame(renderer, m, t, final, width, height) {
  const canvas = Object.assign(document.createElement('canvas'), { width, height }), context = canvas.getContext('2d');
  context.setTransform(m.dpr, 0, 0, m.dpr, 0, 0);
  return renderer.frame(m, { t, final, canvas, context, signal: new AbortController().signal });
}

/** One frame of the whole logo at `t` s into `out` (CSS px times dpr): every layer from `renderer`, in order. */
export async function logoFrame(renderer, marks, out, t) {
  const total = Math.max(...marks.map(m => m.duration)) + settleOf(renderer);
  const pics = marks.map(m => layerFrame(renderer, m, t, t >= total, out.width, out.height));
  const got = await Promise.all(pics);
  const o = out.getContext('2d');
  o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, out.width, out.height);
  for (const px of got) if (px) o.drawImage(px, 0, 0, out.width, out.height);
  return t >= total;
}

/** Draws the logo into `host` (sized by CSS), once, then holds the finished mark; redraws it, still, on resize. */
export function drawLogo(host, data, { renderer = inkLite(), now = () => performance.now() } = {}) {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  host.append(canvas);
  let run = 0, played = false;
  async function fit(animate) {
    const id = ++run, width = host.clientWidth, height = host.clientHeight, dpr = devicePixelRatio || 1;
    if (!width || !height) return;
    canvas.width = Math.ceil(width * dpr); canvas.height = Math.ceil(height * dpr);
    const surface = getComputedStyle(document.body).backgroundColor;
    const still = !animate || motionCollapsed(host) || matchMedia('(prefers-reduced-motion: reduce)').matches || forcedColors();
    const marks = logoMarks(data, { element: host, width, height, dpr, surface, theme: themeOf(host), reducedMotion: still, forced: forcedColors() });
    // every layer's finished picture first, so the frames of the drawing come at once
    await Promise.all(marks.map(m => layerFrame(renderer, m, Infinity, true, canvas.width, canvas.height)));
    if (id !== run) return;
    host.dataset.drawn = '';
    if (still) { await logoFrame(renderer, marks, canvas, Infinity); return; }
    const start = now();
    const step = async () => {
      if (id !== run) return;
      const done = await logoFrame(renderer, marks, canvas, (now() - start) / 1000);
      if (!done && id === run) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
  let last = 0;
  new ResizeObserver(() => {
    const w = host.clientWidth;
    if (w === last) return;
    last = w;
    // the first fit draws the mark in; later ones (the window resized) show it finished at the new size
    fit(!played); played = true;
  }).observe(host);
}
