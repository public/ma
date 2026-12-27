// Geometry helpers that turn designed shapes into Wet Ink pen paths (mm, y up, origin at page centre).
import { createPenPath } from "../src/hand/pen-path.js";
import { layOutHandwriting } from "../src/hand/handwriting.js";
import { DEFAULT_SETTINGS } from "../src/playground/settings.js";

let seedCounter = 1;
/** Called before each idea is drawn, so its pressure seeds do not depend on what was drawn before. */
export function resetSeeds(seed = 1) { seedCounter = seed; }
const opts = (o = {}) => ({ detail: 8, pressureSeed: (seedCounter += 7), isDrawing: true, ...o });

/** A line through control points; a point with corner:true is a sharp turn. "!" in string form too. */
export function pen(points, o) {
  const pts = typeof points === "string" ? parse(points) : points;
  return createPenPath(pts, opts(o));
}

export function parse(source) {
  return source.trim().split(/\s+/).map((tok) => {
    const corner = tok.endsWith("!");
    const [place, turn] = (corner ? tok.slice(0, -1) : tok).split("@");
    const [x, y] = place.split(",").map(Number);
    return { x, y, corner, turn: turn === undefined ? undefined : Number(turn) };
  });
}

export function curve(fn, steps, o) {
  const pts = [];
  for (let i = 0; i <= steps; i += 1) pts.push(fn(i / steps));
  return createPenPath(pts, opts(o));
}

/** Arc from a0 to a1 (radians, anticlockwise positive). */
export function arc(cx, cy, rx, a0, a1, o = {}, ry = rx) {
  const steps = Math.max(8, Math.ceil(Math.abs(a1 - a0) * 6));
  return curve((t) => ({ x: cx + Math.cos(a0 + (a1 - a0) * t) * rx, y: cy + Math.sin(a0 + (a1 - a0) * t) * ry }), steps, o);
}

export function line(x0, y0, x1, y1, o) {
  return createPenPath([{ x: x0, y: y0 }, { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }, { x: x1, y: y1 }], opts(o));
}

export function dot(x, y, o) {
  return createPenPath([{ x, y }, { x: x + 0.12, y: y + 0.05 }], opts({ detail: 1, ...o }));
}

/** Writes a word with Wet Ink's own joined letterforms, at x-height `size` mm, then places it. */
export function write(text, { x = 0, y = 0, size = 8, slant = 6, seed = 3, variation = 0.4, align = "centre", ...o } = {}) {
  const settings = { ...DEFAULT_SETTINGS, letters: "own", letterSize: size, slant, variation, lineSpacing: 3.3 };
  const paths = layOutHandwriting(text, settings, { width: 2000, height: 400 }, seed);
  let minX = Infinity, maxX = -Infinity;
  for (const p of paths) for (const v of p.xs) { minX = Math.min(minX, v); maxX = Math.max(maxX, v); }
  // baseline: layOutHandwriting puts a single line's baseline at -xHeight/2
  const dx = align === "left" ? x - minX : align === "right" ? x - maxX : x - (minX + maxX) / 2;
  const dy = y + size * 0.5;
  return paths.map((p) => ({ ...p, xs: p.xs.map((v) => v + dx), ys: p.ys.map((v) => v + dy), ...o }));
}

export function move(paths, dx, dy, scale = 1) {
  return paths.map((p) => ({ ...p, xs: p.xs.map((v) => v * scale + dx), ys: p.ys.map((v) => v * scale + dy) }));
}

export function use(tool, paths, extra = {}) {
  return paths.map((p) => ({ ...p, tool, ...extra }));
}

export function bounds(paths) {
  let l = Infinity, r = -Infinity, b = Infinity, t = -Infinity;
  for (const p of paths) for (let i = 0; i < p.xs.length; i += 1) { l = Math.min(l, p.xs[i]); r = Math.max(r, p.xs[i]); b = Math.min(b, p.ys[i]); t = Math.max(t, p.ys[i]); }
  return { l, r, b, t, w: r - l, h: t - b, cx: (l + r) / 2, cy: (b + t) / 2 };
}

/** Centres everything on the origin. */
export function centre(paths) {
  const { cx, cy } = bounds(paths);
  return move(paths, -cx, -cy);
}

export const TAU = Math.PI * 2;

/* ── lettering: stroke-notation alphabets (baseline 0, x-height 1), laid out like Wet Ink's lettering examples ── */

/** Broad-edge italic. a e k m o t w come from Wet Ink's lettering example; the rest drawn here in the same hand. */
export const ITALIC = {
  a: { width: 0.84, strokes: [".58,.88 .36,.93 .13,.62 .1,.24 .22,.07 .42,.28 .58,.88! .57,.2 .64,.07 .78,.2"] },
  c: { width: 0.66, strokes: [".52,.8 .36,.93 .14,.68 .1,.26 .26,.07 .52,.2"] },
  e: { width: 0.68, strokes: [".1,.46 .38,.58 .48,.8 .32,.93 .13,.64 .1,.25 .26,.07 .5,.2"] },
  f: { width: 0.5, strokes: [".62,1.66 .46,1.8 .3,1.64 .24,1.1 .22,-.3 .14,-.78 -.06,-.86", "-.04,.9 .44,.9"] },
  g: { width: 0.8, strokes: [".58,.88 .36,.93 .13,.62 .1,.26 .22,.1 .42,.3 .58,.88! .56,-.3 .46,-.72 .22,-.88 -.04,-.74"] },
  i: { width: 0.42, strokes: ["0,.82 .1,.93! .1,.2 .18,.07 .33,.2", ".1,1.28 .14,1.32"] },
  k: { width: 0.78, strokes: ["0,1.72 .1,1.84! .1,.05", ".1,.45 .32,.88 .5,.84 .42,.58 .16,.46! .4,.28 .56,.07 .72,.16"] },
  m: { width: 1.28, strokes: ["0,.82 .1,.93! .1,.05", ".1,.45 .28,.82 .44,.93 .53,.76 .53,.05", ".53,.45 .71,.82 .88,.93 .97,.76 .96,.2 1.04,.07 1.19,.2"] },
  n: { width: 0.86, strokes: ["0,.82 .1,.93! .1,.05", ".1,.45 .28,.82 .44,.93 .53,.76 .52,.2 .6,.07 .75,.2"] },
  o: { width: 0.72, strokes: [".36,.93 .13,.65 .1,.25 .27,.07 .5,.35 .51,.74 .36,.93"] },
  p: { width: 0.8, strokes: ["0,.82 .1,.93! .1,-.86", ".1,.48 .28,.84 .46,.93 .58,.72 .56,.3 .4,.07 .1,.14"] },
  r: { width: 0.62, strokes: ["0,.82 .1,.93! .1,.05", ".1,.5 .26,.84 .42,.93 .56,.86"] },
  t: { width: 0.56, strokes: [".16,1.28 .14,.22 .23,.07 .42,.2", "-.06,.93 .42,.93"] },
  w: { width: 1.04, strokes: ["0,.82 .09,.93! .12,.25 .21,.07 .4,.3 .49,.93! .5,.25 .6,.07 .82,.4 .87,.8 .78,.93"] },
};

/** Roman capitals for a broad pen, x-height = cap height; @ turns the pen as a scribe would (from Wet Ink's example, M P W added). */
const STEM = ".1,1@-28 .1,.75@8 .1,.25@8 .1,0@-28";
export const ROMAN = {
  A: { width: 0.86, strokes: [".4,1@18 .13,.25@18 .04,0@-28", ".38,1@12 .68,.25@12 .78,0@-28", ".17,.34 .63,.34"] },
  F: { width: 0.58, strokes: [STEM, ".11,.97@0 .344,.97@0 .5,.97@46", ".1,.53@0 .298,.53@0 .43,.53@46"] },
  I: { width: 0.3, strokes: [STEM] },
  M: { width: 1.06, strokes: [".08,1@6 .06,.5@6 .03,0@-28", ".1,1@12 .32,.5@12 .5,0@12", ".5,0@18 .7,.5@18 .9,1@18", ".9,1@-4 .92,.5@-4 .95,0@-28"] },
  P: { width: 0.66, strokes: [STEM, ".1,.97@0 .36,.97 .56,.86 .6,.72 .54,.56 .34,.47 .12,.47@0"] },
  T: { width: 0.8, strokes: ["0,.97@46 .18,.97@0 .54,.97@0 .72,.97@46", ".36,.97@8 .36,.242@8 .36,0@-28"] },
  W: { width: 1.18, strokes: [".02,1@-28 .14,.75@12 .32,0@12", ".32,0@18 .56,.8@18", ".5,1@12 .62,.5@12 .78,0@12", ".78,0@18 .98,.75@18 1.06,1@-28"] },
};

/**
 * Sets `text` from an alphabet: x-height in mm, baseline y, centred on x (or left at x). Returns pen paths in the
 * writing hand (isDrawing false), one per stroke. `tracking` adds space between letters in x-heights.
 */
export function letters(text, alphabet, { x = 0, y = 0, xHeight = 10, slant = 0, tracking = 0, align = "centre", detail, ...o } = {}) {
  const lean = Math.tan((slant * Math.PI) / 180);
  let width = 0;
  for (const ch of text) width += (ch === " " ? 0.5 : alphabet[ch].width) + tracking;
  width -= tracking;
  let penX = align === "left" ? x : x - (width * xHeight) / 2;
  const paths = [];
  for (const ch of text) {
    if (ch === " ") { penX += (0.5 + tracking) * xHeight; continue; }
    for (const source of alphabet[ch].strokes) {
      const pts = parse(source).map((p) => ({ ...p, x: penX + p.x * xHeight + (p.y * xHeight - xHeight / 2) * lean, y: y + p.y * xHeight }));
      paths.push(createPenPath(pts, opts({ detail: detail ?? xHeight, isDrawing: false, ...o })));
    }
    penX += (alphabet[ch].width + tracking) * xHeight;
  }
  return paths;
}

/** A path through corners: points as [x,y] pairs, every one a sharp corner. */
export function poly(pairs, o) {
  return createPenPath(pairs.map(([x, y], i) => ({ x, y, corner: i > 0 && i < pairs.length - 1 })), opts(o));
}

/** Round-topped arch (a gate): from bottom-left up, over, down to bottom-right. */
export function archPoints(cx, base, w, h) {
  const r = w / 2, spring = base + h - r, pts = [{ x: cx - r, y: base }, { x: cx - r, y: spring, corner: false }];
  for (let k = 1; k < 12; k += 1) { const a = Math.PI - (Math.PI * k) / 12; pts.push({ x: cx + Math.cos(a) * r, y: spring + Math.sin(a) * r }); }
  pts.push({ x: cx + r, y: spring }, { x: cx + r, y: base });
  return pts;
}

/* ── materials ── */
export const PRACTISED = { drawingLooseness: 0, drawingFluency: 0.42, drawingLift: 0, drawingBuildUp: 0, tremor: 0.006 };
const SMOOTH_PAPER = { absorbency: 0.12, feathering: 0.03, wicking: 0.04, pressing: 1, mottle: 0.75, fibres: 0.15 };
export const PAPERS = {
  cream: { paperColor: "#f5f0e3" },
  smooth: { ...SMOOTH_PAPER, paperColor: "#faf9f5" },
  bright: { ...SMOOTH_PAPER, paperColor: "#fbfbf8", absorbency: 0.08, feathering: 0.02, fibres: 0.1 },
  notepad: { paperColor: "#eceadf", absorbency: 0.85, feathering: 0.4, wicking: 0.06, whiskers: 0.25, fibres: 0.95, pressing: 0, mottle: 1.1, scatter: 0.055 },
  washi: { paperColor: "#e6dfd1", paperWeight: 45, absorbency: 0.6, feathering: 0.3, wicking: 0.12, whiskers: 0.45, tooth: 0.65, toothSize: 0.14, pressing: 0, mottle: 2.2, fibreLength: 3, fibreWidth: 20, fibreAlignment: 0.2, fibres: 1, strands: 0.8, scatter: 0.17 },
  laid: { paperColor: "#eee3c9", tooth: 0.55, pressing: 0.2, fibres: 0.5, laid: 0.45 },
  navy: { ...SMOOTH_PAPER, paperColor: "#1d2a44", pressing: 0.6, absorbency: 0.1, feathering: 0 },
  black: { ...SMOOTH_PAPER, paperColor: "#1b1b1d", pressing: 0.6, absorbency: 0.1, feathering: 0 },
  cotton: { paperColor: "#f7f4ec", tooth: 0.9, toothSize: 0.3, pressing: 0.4, fibres: 0.6, absorbency: 0.3, feathering: 0.12, softness: 0.6 },
};
export const PENS = {
  broad: (nibWidth, nibAngle, inkColor, extra = {}) => ({ pen: "fountain-pen", nibWidth, stub: 1, nibAngle, flex: 0.1, skipping: 0.1, pressure: 0.5, pressureVariation: 0.2, drawingDownstrokes: 0, inkColor, ...extra }),
  pointed: (inkColor, extra = {}) => ({ pen: "fountain-pen", nibWidth: 0.6, stub: 0, flex: 1.2, skipping: 0, pressure: 0.42, pressureVariation: 1, drawingDownstrokes: 0.85, pace: 0.8, inkColor, ...extra }),
  brush: (nibWidth, inkColor, extra = {}) => ({ pen: "fountain-pen", nibWidth, stub: 0, flex: 0.9, skipping: 0.4, pressure: 0.5, pressureVariation: 0.8, drawingDownstrokes: 0.8, pace: 0.6, inkColor, ...extra }),
  fountain: (nibWidth, inkColor, extra = {}) => ({ pen: "fountain-pen", nibWidth, stub: 0, flex: 0.4, inkColor, ...extra }),
  roller: (nibWidth, inkColor, extra = {}) => ({ pen: "rollerball", inkColor, strength: 1, thickColor: "#808080", sheen: 0, dyeSplit: 0, recedingAngle: 0, dryingTime: 4, soaking: 1.6, nibWidth, flow: 0.4, ...extra }),
  gel: (nibWidth, inkColor, extra = {}) => ({ pen: "gel", inkColor, opacity: 0.92, strength: 1, thickColor: "#808080", sheen: 0, dyeSplit: 0, recedingAngle: 0, dryingTime: 8, soaking: 0.8, spreading: 0, nibWidth, flow: 0.3, ...extra }),
  highlighter: (highlightColor, highlightWidth, extra = {}) => ({ pen: "highlighter", highlightColor, highlightWidth, fluorescence: 0.8, smearing: 0.5, pace: 0.6, pressureVariation: 0, soaking: 1, dryingTime: 3.5, ...extra }),
  emboss: (nibWidth, extra = {}) => ({ pen: "embossing-tool", inkColor: "#d9d4c6", sheen: 0, recedingAngle: 0, nibWidth, pressure: 0.8, pressureVariation: 0.3, ...extra }),
};

/** Fills a rectangle with one zigzag line, up and down, `step` mm apart (a broad nib held flat fills it solid). */
export function fillRect(x0, y0, x1, y1, step, o) {
  const pts = [];
  const n = Math.max(1, Math.round((x1 - x0) / step));
  for (let k = 0; k < n; k += 1) {
    const x = x0 + ((k + 0.5) * (x1 - x0)) / n;
    const [a, b] = k % 2 === 0 ? [y0, y1] : [y1, y0];
    pts.push({ x, y: a, corner: k > 0 }, { x, y: b, corner: k < n - 1 });
  }
  return createPenPath(pts, opts(o));
}

/* ── round 2: Bauhaus fills and highlighter fields ── */
export const BAUHAUS = { red: "#d0281e", yellow: "#ffe066", blue: "#1f4fa3", black: "#18181c" };
export const HL = { yellow: "#f3f768", pink: "#ff9ccb", blue: "#6fc3ff", orange: "#ffb066", green: "#7fe36a" };

/** Fills a convex polygon ([[x,y]...]) with one vertical zigzag, `step` mm apart. */
export function fillPoly(poly, step, o) {
  const xs = poly.map((p) => p[0]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  const n = Math.max(1, Math.round((x1 - x0) / step));
  const span = (x) => {
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < poly.length; i += 1) {
      const [ax, ay] = poly[i], [bx, by] = poly[(i + 1) % poly.length];
      if ((x - ax) * (x - bx) <= 0 && ax !== bx) { const y = ay + ((x - ax) / (bx - ax)) * (by - ay); lo = Math.min(lo, y); hi = Math.max(hi, y); }
    }
    return [lo, hi];
  };
  const pts = [];
  for (let k = 0; k < n; k += 1) {
    const x = x0 + ((k + 0.5) * (x1 - x0)) / n;
    let [lo, hi] = span(x);
    if (!Number.isFinite(lo)) continue;
    const inset = Math.min(step * 0.35, (hi - lo) / 3);
    lo += inset; hi -= inset;
    const [a, b] = k % 2 === 0 ? [lo, hi] : [hi, lo];
    pts.push({ x, y: a, corner: pts.length > 0 }, { x, y: b, corner: true });
  }
  if (pts.length) pts[pts.length - 1].corner = false;
  return createPenPath(pts, opts({ isDrawing: false, detail: 3, ...o }));
}

export function circlePoly(cx, cy, r, n = 48) {
  return Array.from({ length: n }, (_, k) => [cx + Math.cos((k / n) * TAU) * r, cy + Math.sin((k / n) * TAU) * r]);
}

/** A flat-held broad nib that fills solid. */
/** Yellow dye darkens to ochre where a fill overlaps itself, so yellow is laid thinner. */
const fillStrength = (colour) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16) / 255);
  return 0.3 * r + 0.59 * g + 0.11 * b > 0.6 ? 0.45 : 1;
};
export const flatFill = (colour, nib = 2.6) => PENS.broad(nib, 0, colour, { flow: 0.42, skipping: 0, strength: fillStrength(colour) });

/** A highlighter colour field: horizontal chisel sweeps stacked to cover the rectangle. Returns paths. */
export function hlBlock(x0, y0, x1, y1, colour, { rows, ...o } = {}) {
  const h = y1 - y0;
  const n = rows ?? Math.max(1, Math.ceil(h / 11));
  const w = h / n;
  const tool = PENS.highlighter(colour, w + 0.5);
  const out = [];
  for (let k = 0; k < n; k += 1) {
    const y = y0 + w * (k + 0.5);
    const [a, b] = k % 2 === 0 ? [x0 + 0.6, x1 - 0.6] : [x0 + 0.6, x1 - 0.6];
    out.push(createPenPath([{ x: a, y }, { x: (a + b) / 2, y }, { x: b, y }], opts({ isDrawing: false, tool, ...o })));
  }
  return out;
}

/** A stroke in the writing hand (no drawn-line looseness). */
export function stroke(points, o) { return pen(points, { isDrawing: false, ...o }); }

/** A solid disc: one spiral of a round nib from the rim inwards, so the edge is one smooth stroke. */
export function fillDisc(cx, cy, R, colour, nib = 2.4, o = {}) {
  const { inner = 0, ...rest } = o;
  o = rest;
  const tool = PENS.fountain(nib, colour, { flex: 0, flow: 0.45, skipping: 0, strength: fillStrength(colour) });
  const pitch = nib * 0.7, r0 = R - nib / 2, r1 = inner > 0 ? inner + nib / 2 : 0;
  // one whole lap on the rim first, so the edge is a clean circle; then the spiral in
  const turns = 1 + Math.max(1, (r0 - r1) / pitch + (inner > 0 ? 1 : 0));
  return curve((t) => {
    const lap = t * turns, a = lap * TAU, r = Math.max(r1, r0 - pitch * Math.max(0, lap - 1));
    return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
  }, Math.ceil(turns * 40), { isDrawing: false, detail: 4, tool, ...o });
}

/** fillPoly with a crisp edge: a fine round-nib outline in the same ink, then the zigzag fill inside it. */
export function fillShape(poly, step, colour, nib = 2.6) {
  const edge = createPenPath([...poly, poly[0]].map(([x, y], i) => ({ x, y, corner: i > 0 && i < poly.length })), opts({ isDrawing: false, detail: 3, tool: PENS.fountain(1.1, colour, { flex: 0, skipping: 0, flow: 0.42, strength: fillStrength(colour) }) }));
  return [edge, fillPoly(poly, step, { tool: flatFill(colour, nib) })];
}
