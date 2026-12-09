// Round 3: eight marks as named layers with colour roles, drawn in any colourway.
// A layer is one ink: { name, role: "field" | "letter" | "accent", ink: "ink" | "red" | "blue" | "field", draw(paint) -> pen paths }.
// Layers are drawn in the order listed (the stroke order). A colourway maps the ink roles to real pens.
import { PAPERS } from "./lib.js";

/* ── the palette: one ink per role, three colourways ── */
export const COLOURWAYS = {
  primaries: {
    label: "primaries", paper: { ...PAPERS.bright }, dark: false,
    inks: { ink: "#1b1b20", red: "#e8401c", blue: "#2f80f0", field: "#f3f768" },
    fieldDye: "#ffe066",
  },
  swapped: {
    label: "red and blue swapped", paper: { ...PAPERS.bright }, dark: false,
    inks: { ink: "#1b1b20", red: "#2f80f0", blue: "#e8401c", field: "#f3f768" },
    fieldDye: "#ffe066",
  },
  messy: {
    label: "messy: primaries on heavy washi, a wet pen, slower", wet: true, dark: false,
    paper: {
      ...PAPERS.washi, paperColor: "#ece5d6", absorbency: 0.8, feathering: 0.5, wicking: 0.2, whiskers: 0.7, fibres: 1.3, strands: 1.2, mottle: 2.6,
      fibreLength: 3.6, fibreWidth: 22, pace: 0.55,
    },
    inks: { ink: "#1b1b20", red: "#e8401c", blue: "#2f80f0", field: "#f3f768" },
    fieldDye: "#ffe066",
  },
  dark: {
    label: "on black: ink white, blue role yellow, field deep cobalt", paper: { ...PAPERS.black }, dark: true,
    inks: { ink: "#f3f1ea", red: "#ff7048", blue: "#f5c62c", field: "#26398c" },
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

/* Spacing is set here, per pair, by eye: see SPACING notes on each mark (visible gaps in mm, edge to edge, nib 3 mm). */
const NIB = 3;

export const MARKS = [
  {
    slug: "fp-constructed", product: "footprint", title: "fp, constructed",
    line: "Constructed f and p; the p's bowl a red disc; a yellow highlighter baseline under both.",
    spacing: "f's bar end to p stem 1.8 mm visible (was 5.5): the open space under the f's bar is counted, so the pair kerns tight.",
    layers: [
      { name: "baseline", role: "field", ink: "field", draw: (p) => p.field(-21, -12.4, 19, -8.6) },
      { name: "f", role: "letter", ink: "ink", draw: (p) => [p.stroke(fStem(-12, -10, 20, 5)), p.stroke(P("-17,8 -5,8"))] },
      { name: "p stem", role: "letter", ink: "ink", draw: (p) => [p.stroke(P("-0.2,9 -0.2,-22"))] },
      { name: "p bowl", role: "accent", ink: "red", draw: (p) => p.disc(8.3, 0.5, 8.5) },
    ],
  },
  {
    slug: "stencil-fp", product: "footprint", title: "Stencil fp",
    line: "An Albers stencil f in blue blocks and p in red: stem, ring bowl and bridges of bare paper.",
    spacing: "f's arm to p stem 3 mm (was 7; bridges are 1.2 mm, so the letter gap stays clearly wider than a bridge); the f's top is now an arm set to the right of the stem (an f's hook, as a stencil block), not a cap across it.",
    layers: [
      { name: "f", role: "letter", ink: "blue", draw: (p) => [p.fillRect(-18, -14, -13, 13.8), p.fillRect(-14.4, 15, -4.4, 18.8), p.fillRect(-22.5, 4, -9, 7.4)] },
      { name: "p stem", role: "letter", ink: "red", draw: (p) => [p.fillRect(-3, -24, 2, 8)] },
      { name: "p bowl", role: "letter", ink: "red", draw: (p) => p.disc(12.2, -1, 9, { inner: 4.2 }) },
    ],
  },
  {
    slug: "mf-queue", product: "microforge", title: "mf on the queue",
    line: "m and f stand on the merge queue: their feet are commits, three cobalt rings and the f's foot a red disc, CI's decision; a yellow highlighter track runs under the line.",
    spacing: "m's last stem to f stem 5 mm visible, about half the m's counter (9 mm), the straight-to-straight rhythm of the m itself; f's bar starts 2.5 mm clear of the m's shoulder.",
    layers: [
      { name: "queue band", role: "field", ink: "field", draw: (p) => p.field(-27, -17, 18, -13.6) },
      { name: "queue line", role: "accent", ink: "blue", draw: (p) => [p.line(P("-28,-10 20,-10"))] },
      { name: "m", role: "letter", ink: "ink", draw: (p) => mStrokes(-20, 12, -7.4, 19.4).map((q) => p.stroke(q)) },
      { name: "f", role: "letter", ink: "ink", draw: (p) => [p.stroke(fStem(12, -7.4, 22, 5)), p.stroke(P("8,12 18,12"))] },
      { name: "commits", role: "accent", ink: "blue", draw: (p) => [-20, -8, 4].map((x) => p.ring(x, -10, 2.4)) },
      { name: "decision", role: "accent", ink: "red", draw: (p) => p.disc(12, -10, 3.3) },
    ],
  },
  {
    slug: "mf-red-square", product: "microforge", title: "mf, red square",
    line: "A blue constructed m and an ink f whose crossbar is a solid red square set on the stem.",
    spacing: "m's last stem to f stem 4 mm visible (was 7), the same as the m's own stem rhythm less a third, so mf reads as one word-shape.",
    layers: [
      { name: "m", role: "letter", ink: "blue", draw: (p) => mStrokes(-20, 10, -10, 20).map((q) => p.stroke(q)) },
      { name: "f", role: "letter", ink: "ink", draw: (p) => [p.stroke(fStem(7, -10, 22, 5))] },
      { name: "square", role: "accent", ink: "red", draw: (p) => [p.fillRect(7, 4, 15, 12)] },
    ],
  },
  {
    slug: "ma-red-bowl", product: "ma", title: "ma, red bowl",
    line: "An ink constructed m and an a whose bowl is a solid red disc against an ink stem.",
    spacing: "m's last stem to the disc's edge 3.8 mm visible (was 6.5): straight-to-round wants about 0.6 of the straight-to-straight gap, because the round's sides curve away.",
    layers: [
      { name: "m", role: "letter", ink: "ink", draw: (p) => mStrokes(-24, 10, -10, 20).map((q) => p.stroke(q)) },
      { name: "a bowl", role: "accent", ink: "red", draw: (p) => p.disc(11.3, 0, 10) },
      { name: "a stem", role: "letter", ink: "ink", draw: (p) => [p.stroke(P("20.8,10 20.8,-10"))] },
    ],
  },
  {
    slug: "ma-off-square", product: "ma", title: "ma off the square",
    line: "A yellow highlighter square, an ink m that steps off its edge, and a cobalt constructed a beside it.",
    spacing: "m's stem to the a's ring 3.8 mm visible (was 6.5 in round 2's pair spacing), as in ma red bowl; the square's edge falls in the m's last counter so the step-off is clear.",
    layers: [
      { name: "square", role: "field", ink: "field", draw: (p) => p.field(-27, -13, -3, 11) },
      { name: "m", role: "letter", ink: "ink", draw: (p) => mStrokes(-20, 11, -10, 20).map((q) => p.stroke(q)) },
      { name: "a", role: "letter", ink: "blue", draw: (p) => [p.ring(14.3, 0, 8.5, NIB), p.stroke(P("22.8,10 22.8,-10"))] },
    ],
  },
  {
    slug: "ma-triangle", product: "ma", title: "ma, triangle a",
    line: "An ink m and an a made of a solid red triangle against an ink stem: the Bauhaus a.",
    spacing: "the triangle's foot comes to 3 mm of the m's stem (was 6.5): its diagonal leaves open space above, so it kerns tighter than a round would, like an A; 1.6 mm touched once the ink spread.",
    layers: [
      { name: "m", role: "letter", ink: "ink", draw: (p) => mStrokes(-24, 10, -10, 20).map((q) => p.stroke(q)) },
      { name: "a triangle", role: "accent", ink: "red", draw: (p) => p.shape([[18.3, 10], [18.3, -10], [0.3, -10]]) },
      { name: "a stem", role: "letter", ink: "ink", draw: (p) => [p.stroke(P("19.6,10 19.6,-10"))] },
    ],
  },
  {
    slug: "wk-sun", product: "wicket", title: "wk through the sun",
    // Swapping red and blue would put cobalt letters over the yellow sun, and blue dye over yellow mixes to a muddy green;
    // so this mark's alternate keeps the letters ink and gives the door the red.
    inks: { swapped: { label: "alternate: ink letters, red door (blue over yellow mixes muddy)", inks: { red: "#1b1b20", blue: "#e8401c" } } },
    line: "A yellow sun; a vermilion w and k (wicket's issue prefix) cross it; a small cobalt door stands under the w's middle peak.",
    spacing: "w's last diagonal to k's stem 2.4 mm visible at the top, where they come closest; the open wedge below balances the k's open side.",
    layers: [
      { name: "sun", role: "field", ink: "field", draw: (p) => p.fieldDisc(-12, 6, 12.5) },
      { name: "w", role: "letter", ink: "red", draw: (p) => [p.stroke(wPts(-8, -12, 30, 22))] },
      { name: "k", role: "letter", ink: "red", draw: (p) => [p.stroke(P("12.6,20 12.6,-12")), p.stroke(P("24,10 12.6,-0.5")), p.stroke(P("16.6,3.2 24.5,-12"))] },
      { name: "door", role: "accent", ink: "blue", draw: (p) => [p.fillRect(-10.6, -12, -5.4, -4)] },
    ],
  },
];

/** Swatches for measuring contrast: each ink on the paper, and on the field. */
export const SWATCH = {
  slug: "swatch", title: "swatches",
  layers: [
    { name: "field", role: "field", ink: "field", draw: (p) => p.field(-30, -20, 30, -4) },
    ...["ink", "red", "blue"].map((ink, k) => ({
      name: ink, role: "letter", ink, draw: (p) => [p.fillRect(-26 + k * 20, 4, -14 + k * 20, 16), p.fillRect(-26 + k * 20, -18, -14 + k * 20, -6)],
    })),
  ],
  /** where to sample, mm */
  samples: { paper: [-8, 10], field: [-10, -12], ink: [-20, 10], "ink on field": [-20, -12], red: [0, 10], "red on field": [0, -12], blue: [20, 10], "blue on field": [20, -12] },
};
