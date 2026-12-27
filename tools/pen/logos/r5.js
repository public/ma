// Round 5 (from round 4): the round-3 language; new wk directions, refined ma, mf and fp as named layers with colour roles, drawn in any colourway.
// A layer is one ink: { name, role: "field" | "letter" | "accent", ink: "ink" | "red" | "blue" | "field", draw(paint) -> pen paths }.
// Layers are drawn in the order listed (the stroke order). A colourway maps the ink roles to real pens.
import { PAPERS } from "./lib.js";

/* ── the palette: one ink per role, three colourways ── */
export const COLOURWAYS = {
  primaries: {
    label: "primaries", paper: { ...PAPERS.bright }, dark: false,
    inks: { ink: "#1b1b20", red: "#e8401c", blue: "#2f80f0", field: "#f3f768", pitch: "#8fe07a", seam: "#f6f1e6" },
    fieldDye: "#ffe066",
  },
  swapped: {
    label: "red and blue swapped", paper: { ...PAPERS.bright }, dark: false,
    inks: { ink: "#1b1b20", red: "#2f80f0", blue: "#e8401c", field: "#f3f768", pitch: "#8fe07a", seam: "#f6f1e6" },
    fieldDye: "#ffe066",
  },
  messy: {
    label: "messy: primaries, a wet and hesitant pen on threaded washi; pooling and rims, little bleed", dark: false,
    // Wet, not torn: bleed along threads cut right down (wicking, feathering, strands low, no whiskers); the variation goes
    // into flow (pressure-driven, per path), pools where the pen dwells, strong rims and long drying for back-runs.
    wet: { flow: 0.9, pressureFlow: 2.8, edgeDarkening: 0.75, dryingTime: 24, dyeSplit: 0.5, soaking: 0.8, spreading: 0.7, sheen: 0.35, jitter: 0.5 },
    paper: {
      ...PAPERS.washi, paperColor: "#ebe4d4", whiskers: 0, fibres: 0.7, strands: 0.5, fibreLength: 3, fibreWidth: 18, fibreAlignment: 0.35,
      absorbency: 0.3, feathering: 0.04, wicking: 0.08, mottle: 1.8, laid: 0.2,
      pace: 0.45, fluency: 0.24, hesitation: 1.8, pressureVariation: 1, downstrokes: 1.2, pressure: 0.6, tremor: 0.01,
    },
    inks: { ink: "#1b1b20", red: "#e8401c", blue: "#2f80f0", field: "#f3f768", pitch: "#8fe07a", seam: "#f6f1e6" },
    fieldDye: "#ffe066",
  },
  dark: {
    label: "on black: ink white, blue role yellow, field deep cobalt", paper: { ...PAPERS.black }, dark: true,
    inks: { ink: "#f3f1ea", red: "#ff7048", blue: "#f5c62c", field: "#26398c", pitch: "#2c6e3f", seam: "#1b1b20" },
  },
};

/* ── geometry ── */
function mStrokes(x0, s, base, h) {
  const r = s / 2;
  const arch = (xa) => {
    const pts = [{ x: xa, y: base + h - r }];
    for (let k = 1; k < 12; k += 1) { const a = Math.PI - (Math.PI * k) / 12; pts.push({ x: xa + r + Math.cos(a) * r, y: base + h - r + Math.sin(a) * r }); }
    pts.push({ x: xa + s, y: base + h - r }, { x: xa + s, y: base });
    return pts;
  };
  return [[{ x: x0, y: base + h }, { x: x0, y: base }], arch(x0), arch(x0 + s)];
}
function fStem(x, base, top, r) {
  const pts = [{ x, y: base }, { x, y: top - r }];
  for (let k = 1; k <= 8; k += 1) { const a = Math.PI - (Math.PI * 0.62 * k) / 8; pts.push({ x: x + r + Math.cos(a) * r, y: top - r + Math.sin(a) * r }); }
  return pts;
}
const P = (s) => s.trim().split(/\s+/).map((t) => { const c = t.endsWith("!"); const [x, y] = (c ? t.slice(0, -1) : t).split(",").map(Number); return { x, y, corner: c }; });
const wPts = (cx, base, W, H, mid = 0.8) => P(`${cx - W / 2},${base + H} ${cx - W / 4},${base}! ${cx},${base + H * mid}! ${cx + W / 4},${base}! ${cx + W / 2},${base + H}`);

const NIB = 3;
/** A constructed k: stem from base to ascender, arm from the x-height down to the stem, leg from the arm to the base. */
const kParts = (s, base = -10, xh = 20, asc = 32) => ({
  stem: P(`${s},${base + asc} ${s},${base}`),
  arm: P(`${s + 11},${base + xh} ${s + 0.6},${base + xh * 0.45}`),
  leg: P(`${s + 3.6},${base + xh * 0.6} ${s + 12},${base}`),
});
const W_CX = -9, W_W = 26, W_TOP_RIGHT = W_CX + W_W / 2; // w spans -22..4, base -10, x-height 20
const K_S = W_TOP_RIGHT + 1.3 + 3 + 1.3; // k stem: 3 mm visible from the w's last diagonal where they come closest (the top)

const stumps = (p, x) => [-1.9, 0, 1.9].map((d) => p.stroke(P(`${x - 0.6 + d},20 ${x - 0.6 + d},-10`), 1.3, 0));
const bails = (p, x) => [p.stroke(P(`${x - 2.9},21.3 ${x - 0.9},21.3`), 1.2, 90), p.stroke(P(`${x - 0.3},21.3 ${x + 1.7},21.3`), 1.2, 90)];
const kArmLeg = (p, x) => { const k = kParts(x + 1.6); return [p.stroke(k.arm), p.stroke(k.leg)]; };

export const MARKS = [
  {
    slug: "wk-stumps-crease", product: "wicket", title: "wk, stumps on the crease",
    line: "The stumps k (three stumps, two red bails) and an ink w stand on one crease line over a strip of green pitch.",
    spacing: "w's last diagonal to the first stump 3 mm at the top; the crease runs 4 mm past each letter; the pitch strip 6 mm deep under it.",
    layers: [
      { name: "pitch", role: "field", ink: "pitch", draw: (p) => p.field(-27, -17, 27, -10.6) },
      { name: "crease", role: "accent", ink: "ink", draw: (p) => [p.line(P("-27,-10 27,-10"))] },
      { name: "w", role: "letter", ink: "ink", draw: (p) => [p.stroke(wPts(W_CX, -10, W_W, 20))] },
      { name: "stumps", role: "letter", ink: "ink", draw: (p) => stumps(p, K_S) },
      { name: "k arm and leg", role: "letter", ink: "ink", draw: (p) => kArmLeg(p, K_S) },
      { name: "bails", role: "accent", ink: "red", draw: (p) => bails(p, K_S) },
    ],
  },
  {
    slug: "wk-stumps-pitch", product: "wicket", title: "wk, stumps at the pitch",
    line: "The same stumps k and w on the crease, but the green pitch is a short strip under the k alone, and the bails are ink.",
    spacing: "as wk stumps on the crease; the pitch strip spans the k only (stumps to leg, plus 3 mm), so the colour marks where the wicket stands.",
    layers: [
      { name: "pitch", role: "field", ink: "pitch", draw: (p) => p.field(K_S - 5, -17, K_S + 17, -10.6) },
      { name: "crease", role: "accent", ink: "ink", draw: (p) => [p.line(P("-27,-10 27,-10"))] },
      { name: "w", role: "letter", ink: "ink", draw: (p) => [p.stroke(wPts(W_CX, -10, W_W, 20))] },
      { name: "stumps", role: "letter", ink: "ink", draw: (p) => stumps(p, K_S) },
      { name: "k arm and leg", role: "letter", ink: "ink", draw: (p) => kArmLeg(p, K_S) },
      { name: "bails", role: "letter", ink: "ink", draw: (p) => bails(p, K_S) },
    ],
  },
  {
    slug: "wk-stumps-field", product: "wicket", title: "wk, stumps in the field",
    line: "A deeper green pitch field behind the lower half of both letters, the crease line at their feet, the stumps k topped with red bails.",
    spacing: "as wk stumps on the crease; the field rises to half the x-height, so both letters stand in it and their tops stay on paper.",
    layers: [
      { name: "pitch", role: "field", ink: "pitch", draw: (p) => p.field(-27, -17, 27, 0) },
      { name: "crease", role: "accent", ink: "ink", draw: (p) => [p.line(P("-27,-10 27,-10"))] },
      { name: "w", role: "letter", ink: "ink", draw: (p) => [p.stroke(wPts(W_CX, -10, W_W, 20))] },
      { name: "stumps", role: "letter", ink: "ink", draw: (p) => stumps(p, K_S) },
      { name: "k arm and leg", role: "letter", ink: "ink", draw: (p) => kArmLeg(p, K_S) },
      { name: "bails", role: "accent", ink: "red", draw: (p) => bails(p, K_S) },
    ],
  },
  {
    slug: "stencil-fp", product: "footprint", title: "Stencil fp, bridges in neutral places",
    line: "Blue stencil f and red stencil p on one block system: the f's top arm is joined to its stem and the p's ring to its stem; the only bridges cut the f's crossbar either side of the stem.",
    spacing: "5 mm stems, x-height 20, ascender and descender 12, 1.4 mm bridges; the f's 5 mm arm matches the p's 5 mm ring; the arm ends 1.5 mm short of the p's stem; f stem to p stem 7 mm.",
    layers: [
      { name: "f", role: "letter", ink: "blue", draw: (p) => [p.fillRect(-17, -10, -12, 17.6), p.fillRect(-17, 17, -6.5, 22), p.fillRect(-21.4, 6.5, -18.4, 10), p.fillRect(-10.6, 6.5, -7.6, 10)] },
      { name: "p stem", role: "letter", ink: "red", draw: (p) => [p.fillRect(-5, -22, 0, 10)] },
      { name: "p bowl", role: "letter", ink: "red", draw: (p) => p.disc(7.6, 0, 10, { inner: 5 }) },
    ],
  },
];

export const SWATCH = {
  slug: "swatch", title: "swatches",
  layers: [
    { name: "field", role: "field", ink: "field", draw: (p) => p.field(-30, -20, 30, -4) },
    { name: "pitch", role: "field", ink: "pitch", draw: (p) => p.field(-30, -40, 30, -24) },
    ...["ink", "red", "blue"].map((ink, k) => ({ name: ink, role: "letter", ink, draw: (p) => [p.fillRect(-26 + k * 20, 4, -14 + k * 20, 16), p.fillRect(-26 + k * 20, -18, -14 + k * 20, -6), p.fillRect(-26 + k * 20, -38, -14 + k * 20, -26)] })),
  ],
};
