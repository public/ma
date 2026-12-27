// Paint: turns a layer's shapes into pen paths in one colourway. Light colourways use dye inks (broad nib, flat fills,
// highlighter fields); the dark one uses covering gel throughout, since dye cannot lighten black paper.
import { createPenPath } from "../src/hand/pen-path.js";
import { PENS, fillRect, fillPoly, hlBlock, TAU } from "./lib.js";

const STROKE_NIB = 3;
let seeds = 1;
const o = (extra) => {
  const seed = (seeds += 7);
  const out = { detail: 6, pressureSeed: seed, isDrawing: false, ...extra };
  // In a messy colourway every path gets its own flow and a hesitation before it (the pen dwells, so its start pools).
  if (out.tool && out.tool.__jitter) {
    const r = ((Math.sin(seed * 12.9898) * 43758.5453) % 1 + 1) % 1;
    const { __jitter, ...tool } = out.tool;
    out.tool = { ...tool, flow: Math.min(1, tool.flow * (1 - __jitter + 2 * __jitter * r)) };
    out.pauseBefore = 0.15 + 0.35 * r;
  }
  return out;
};
const lum = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255); return 0.3 * r + 0.59 * g + 0.11 * b; };

export function resetPaintSeeds(seed) { seeds = seed; }

export function makePaint(colourway, inkRole) {
  const colour = colourway.inks[inkRole];
  // The seam of a cricket ball is a light stitch over red: only covering gel can draw it, on any paper.
  const dark = colourway.dark || inkRole === "seam";
  const gel = (nib) => PENS.gel(nib, colour, { opacity: 0.96, flow: 0.5, skipping: 0 });
  // Pale dye (yellow, pink) is laid thin, or overlapping passes darken it to ochre.
  const strength = lum(colour) > 0.6 ? 0.45 : 1;
  // The messy colourway: a wetter pen that pools, rims and feathers.
  const wet = colourway.wet === true ? { flow: 0.8, edgeDarkening: 0.4, dryingTime: 14, dyeSplit: 0.35, soaking: 1.4, spreading: 1.6 } : colourway.wet ? { ...colourway.wet } : {};
  const jitter = wet.jitter ?? 0;
  delete wet.jitter;
  const broad = (nib, angle) => PENS.broad(nib, angle, colour, { skipping: 0, strength, flow: 0.42, ...wet, ...(jitter ? { __jitter: jitter } : {}) });
  const round = (nib) => PENS.fountain(nib, colour, { flex: 0, skipping: 0, flow: 0.45, strength, ...wet, ...(jitter ? { __jitter: jitter } : {}) });
  const spiral = (cx, cy, R, tool, nib, inner = 0) => {
    const pitch = nib * 0.7, r0 = R - nib / 2, r1 = inner > 0 ? inner + nib / 2 : 0;
    const turns = 1 + Math.max(1, (r0 - r1) / pitch + (inner > 0 ? 1 : 0));
    const pts = [];
    const n = Math.ceil(turns * 48);
    for (let k = 0; k <= n; k += 1) { const lap = (k / n) * turns; const r = Math.max(r1, r0 - pitch * Math.max(0, lap - 1)); pts.push({ x: cx + Math.cos(lap * TAU) * r, y: cy + Math.sin(lap * TAU) * r }); }
    return createPenPath(pts, o({ detail: 4, tool }));
  };
  // Gel's round tip leaves scalloped ends on a zigzag, so on dark the rectangle is outlined first.
  const zig = (x0, y0, x1, y1, tool, step) => {
    if (!dark) return fillRect(x0, y0, x1, y1, step, { tool, isDrawing: false, detail: 3 });
    // the zigzag's round ends stay inside the outline
    const fill = fillRect(x0 + 0.5, y0 + 0.8, x1 - 0.5, y1 - 0.8, step, { tool, isDrawing: false, detail: 3 });
    const i = 0.55;
    const edge = createPenPath([[x0 + i, y0 + i], [x0 + i, y1 - i], [x1 - i, y1 - i], [x1 - i, y0 + i], [x0 + i, y0 + i]].map(([x, y], k) => ({ x, y, corner: k > 0 && k < 4 })), o({ detail: 3, tool: gel(1.1) }));
    return [edge, fill];
  };
  return {
    stroke: (pts, nib = STROKE_NIB, angle = 30) => createPenPath(pts, o({ tool: dark ? gel(nib * 0.8) : broad(nib, angle) })),
    line: (pts, nib) => createPenPath(pts, o({ tool: dark ? gel(nib ?? 1.1) : PENS.roller(nib ?? 1.0, colour) })),
    ring: (cx, cy, r, nib = 1.1) => {
      const pts = [];
      for (let k = 0; k <= 50; k += 1) { const a = Math.PI + (k / 48) * TAU; pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r }); }
      return createPenPath(pts, o({ tool: dark ? gel(nib * 0.85) : nib > 2 ? broad(nib, 30) : PENS.roller(nib, colour) }));
    },
    fillRect: (x0, y0, x1, y1) => (dark ? zig(x0, y0, x1, y1, gel(1.5), 1.15) : zig(x0, y0, x1, y1, broad(2.4, 0), 2)),
    disc: (cx, cy, R, { inner = 0 } = {}) => (dark ? spiral(cx, cy, R, gel(1.5), 1.5, inner) : spiral(cx, cy, R, round(2.4), 2.4, inner)),
    shape: (poly) => {
      const edge = createPenPath([...poly, poly[0]].map(([x, y], i) => ({ x, y, corner: i > 0 && i < poly.length })), o({ detail: 3, tool: dark ? gel(1.1) : round(1.1) }));
      return [edge, fillPoly(poly, dark ? 1.1 : 1.45, { tool: dark ? gel(1.5) : broad(2.2, 0) })];
    },
    /** A colour field: highlighter sweeps on light paper, a covering gel fill on dark. */
    field: (x0, y0, x1, y1) => (dark ? zig(x0, y0, x1, y1, gel(1.6), 1.25) : hlBlock(x0, y0, x1, y1, colour)),
    /** A round field: a highlighter cannot make one, so pale dye laid thin (or gel on dark). */
    fieldDisc: (cx, cy, R) => (dark ? spiral(cx, cy, R, gel(1.6), 1.6) : spiral(cx, cy, R, PENS.fountain(2.8, colourway.fieldDye, { flex: 0, skipping: 0, flow: 0.45, strength: 0.45 }), 2.8)),
  };
}

/** Builds a mark's paths in a colourway, with the path range of each layer. */
export function buildLayers(mark, colourway, seed = 7) {
  resetPaintSeeds(seed);
  const paths = [];
  const layers = mark.layers.map((layer, order) => {
    const from = paths.length;
    const made = layer.draw(makePaint(colourway, layer.ink));
    paths.push(...(Array.isArray(made) ? made.flat() : [made]));
    return { name: layer.name, role: layer.role, ink: layer.ink, colour: colourway.inks[layer.ink], order, paths: [from, paths.length] };
  });
  return { paths, layers };
}
