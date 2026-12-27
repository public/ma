// Round 4: the round-3 language; new wk directions, refined ma, mf and fp as named layers with colour roles, drawn in any colourway.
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
    label: "messy: primaries, a wet and hesitant pen on threaded washi", dark: false,
    // The ink behaving, not fuzz: whiskers near zero; long threads (strands) carry bleed in places; a wet pen whose flow
    // follows pressure, so starts, turns and slow ends pool and fast runs go pale; slow, hesitant hand; long drying for rims and blooms.
    wet: { flow: 0.85, pressureFlow: 2.2, edgeDarkening: 0.55, dryingTime: 18, dyeSplit: 0.45, soaking: 1.1, spreading: 1.3, sheen: 0.3, jitter: 0.35 },
    paper: {
      ...PAPERS.washi, paperColor: "#ebe4d4", whiskers: 0.03, fibres: 0.9, strands: 1.5, fibreLength: 4, fibreWidth: 18, fibreAlignment: 0.35,
      absorbency: 0.5, feathering: 0.14, wicking: 0.28, mottle: 2.2, laid: 0.25,
      pace: 0.45, fluency: 0.24, hesitation: 1.8, pressureVariation: 1, downstrokes: 1.2, pressure: 0.6, tremor: 0.012,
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

export const MARKS = [
  {
    slug: "wk-triangle", product: "wicket", title: "wk, triangle k",
    line: "Ink w and k stem; the k's arm and leg are one solid red triangle pointing into the stem.",
    spacing: "w's last diagonal to the k stem 3 mm at the top; the triangle's point sits 0.4 mm off the stem so the stem stays a clean line.",
    layers: [
      { name: "w", role: "letter", ink: "ink", draw: (p) => [p.stroke(wPts(W_CX, -10, W_W, 20))] },
      { name: "k stem", role: "letter", ink: "ink", draw: (p) => [p.stroke(kParts(K_S).stem)] },
      { name: "k triangle", role: "accent", ink: "red", draw: (p) => p.shape([[K_S + 1.7, 0.5], [K_S + 13, 10], [K_S + 13, -10]]) },
    ],
  },
  {
    slug: "wk-stumps", product: "wicket", title: "wk, stumps k",
    line: "The k's stem is three stumps with two red bails across the top; the arm and leg spring from the last stump.",
    spacing: "w's last diagonal to the first stump 3 mm at the top; the three stumps (1.2 mm, 1.9 mm apart) weigh about one 3 mm stem, so the k keeps its colour at 24 px.",
    layers: [
      { name: "w", role: "letter", ink: "ink", draw: (p) => [p.stroke(wPts(W_CX, -10, W_W, 20))] },
      { name: "stumps", role: "letter", ink: "ink", draw: (p) => [-1.9, 0, 1.9].map((d) => p.stroke(P(`${K_S - 0.6 + d},20 ${K_S - 0.6 + d},-10`), 1.3, 0)) },
      { name: "bails", role: "accent", ink: "red", draw: (p) => [p.stroke(P(`${K_S - 2.9},21.3 ${K_S - 0.9},21.3`), 1.2, 90), p.stroke(P(`${K_S - 0.3},21.3 ${K_S + 1.7},21.3`), 1.2, 90)] },
      { name: "k arm and leg", role: "letter", ink: "ink", draw: (p) => { const k = kParts(K_S + 1.6); return [p.stroke(k.arm), p.stroke(k.leg)]; } },
    ],
  },
  {
    slug: "wk-bowled", product: "wicket", title: "wk, bowled",
    line: "A red ball with its seam has just hit the stump k: one bail lifts off the top.",
    spacing: "as wk stumps; the ball sits above the w's last arm, clear of it by 2 mm, and the flying bail 3 mm above the stumps.",
    layers: [
      { name: "w", role: "letter", ink: "ink", draw: (p) => [p.stroke(wPts(W_CX, -10, W_W, 20))] },
      { name: "stumps", role: "letter", ink: "ink", draw: (p) => [-1.9, 0, 1.9].map((d) => p.stroke(P(`${K_S - 0.6 + d},20 ${K_S - 0.6 + d},-10`), 1.3, 0)) },
      { name: "k arm and leg", role: "letter", ink: "ink", draw: (p) => { const k = kParts(K_S + 1.6); return [p.stroke(k.arm), p.stroke(k.leg)]; } },
      { name: "ball", role: "accent", ink: "red", draw: (p) => p.disc(K_S - 6.6, 16.4, 3) },
      { name: "seam", role: "accent", ink: "seam", draw: (p) => [p.line(P(`${K_S - 8.3},18.6 ${K_S - 6.9},16.7 ${K_S - 5.2},14.1`), 0.55)] },
      { name: "bails", role: "accent", ink: "red", draw: (p) => [p.stroke(P(`${K_S - 2.9},21.3 ${K_S - 0.9},21.3`), 1.2, 90), p.stroke(P(`${K_S + 1.2},24.2 ${K_S + 3.1},25.4`), 1.2, 90)] },
    ],
  },
  {
    slug: "wk-crease", product: "wicket", title: "wk on the crease",
    line: "Ink w and k stand on one crease line drawn across a strip of green pitch.",
    spacing: "w to k stem 3 mm at the top; the crease runs 4 mm past each letter, the pitch strip under it 6 mm deep.",
    layers: [
      { name: "pitch", role: "field", ink: "pitch", draw: (p) => p.field(-27, -17, 26, -10.6) },
      { name: "crease", role: "accent", ink: "ink", draw: (p) => [p.line(P("-27,-10 26,-10"))] },
      { name: "w", role: "letter", ink: "ink", draw: (p) => [p.stroke(wPts(W_CX, -10, W_W, 20))] },
      { name: "k", role: "letter", ink: "red", draw: (p) => { const k = kParts(K_S); return [p.stroke(k.stem), p.stroke(k.arm), p.stroke(k.leg)]; } },
    ],
  },
  {
    slug: "wk-ball", product: "wicket", title: "wk, ball in the k",
    line: "Constructed ink w and k; a red cricket ball with a light stitched seam sits in the open angle between the k's arm and leg.",
    spacing: "w to k stem 3 mm at the top; the ball (r 3.3 mm) clears both the arm and the leg by at least 1.5 mm, so the k keeps its outline at 24 px.",
    layers: [
      { name: "w", role: "letter", ink: "ink", draw: (p) => [p.stroke(wPts(W_CX, -10, W_W, 20))] },
      { name: "k", role: "letter", ink: "ink", draw: (p) => { const k = kParts(K_S); return [p.stroke(k.stem), p.stroke(k.arm), p.stroke(k.leg)]; } },
      { name: "ball", role: "accent", ink: "red", draw: (p) => p.disc(K_S + 12, 0.4, 3.3) },
      { name: "seam", role: "accent", ink: "seam", draw: (p) => [p.line(P(`${K_S + 10.2},2.8 ${K_S + 11.6},0.8 ${K_S + 13.6},-2.2`), 0.55)] },
    ],
  },
  {
    slug: "wk-bat", product: "wicket", title: "wk, bat k",
    line: "The k's stem is a cricket bat: a solid cobalt blade below the x-height and a thin ink handle above it.",
    spacing: "w to the blade 3 mm at the top; the blade is 4.4 mm wide, a little heavier than a stem, so the k still balances the w.",
    layers: [
      { name: "w", role: "letter", ink: "ink", draw: (p) => [p.stroke(wPts(W_CX, -10, W_W, 20))] },
      { name: "handle", role: "letter", ink: "ink", draw: (p) => [p.stroke(P(`${K_S},22 ${K_S},6`), 1.6, 0)] },
      { name: "blade", role: "accent", ink: "blue", draw: (p) => [p.fillRect(K_S - 2.2, -10, K_S + 2.2, 7)] },
      { name: "k arm and leg", role: "letter", ink: "ink", draw: (p) => { const k = kParts(K_S + 1.6); return [p.stroke(k.arm), p.stroke(k.leg)]; } },
    ],
  },
  {
    slug: "ma-red-bowl", product: "ma", title: "ma, red bowl",
    line: "An ink constructed m and an a whose bowl is a solid red disc against an ink stem.",
    spacing: "m's last stem to the disc's edge 3.8 mm visible; the a's stem overlaps the disc by half a nib so it reads as one letter.",
    layers: [
      { name: "m", role: "letter", ink: "ink", draw: (p) => mStrokes(-24, 10, -10, 20).map((q) => p.stroke(q)) },
      { name: "a bowl", role: "accent", ink: "red", draw: (p) => p.disc(11.3, 0, 10) },
      { name: "a stem", role: "letter", ink: "ink", draw: (p) => [p.stroke(P("20.6,10 20.6,-10"))] },
    ],
  },
  {
    slug: "ma-triangle", product: "ma", title: "ma, triangle a",
    line: "An ink m and an a made of a solid red triangle against an ink stem: the Bauhaus a.",
    spacing: "the triangle's foot 3 mm from the m's stem; its diagonal leaves open space above, so it kerns tighter than the disc.",
    layers: [
      { name: "m", role: "letter", ink: "ink", draw: (p) => mStrokes(-24, 10, -10, 20).map((q) => p.stroke(q)) },
      { name: "a triangle", role: "accent", ink: "red", draw: (p) => p.shape([[18.3, 10], [18.3, -10], [0.3, -10]]) },
      { name: "a stem", role: "letter", ink: "ink", draw: (p) => [p.stroke(P("19.6,10 19.6,-10"))] },
    ],
  },
  {
    slug: "mf-queue", product: "microforge", title: "mf on the queue",
    line: "m and f stand on a cobalt line; their feet are commits, three rings and the f's foot a red disc; a yellow track runs under the line.",
    spacing: "m's last stem to f stem 5 mm visible, half the m's counter; the f's bar starts 2.5 mm clear of the m's shoulder.",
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
    slug: "mf-crossbar", product: "microforge", title: "mf, the queue as the f's bar",
    line: "The f's crossbar is the commit line: two cobalt rings on it and a red disc at its end; the m stands plain.",
    spacing: "m to f stem 5 mm; the bar runs right from the stem (12 mm) so the rings sit in open space, not over the m.",
    layers: [
      { name: "m", role: "letter", ink: "ink", draw: (p) => mStrokes(-22, 12, -10, 20).map((q) => p.stroke(q)) },
      { name: "f", role: "letter", ink: "ink", draw: (p) => [p.stroke(fStem(10, -10, 22, 5))] },
      { name: "bar line", role: "accent", ink: "blue", draw: (p) => [p.line(P("6.5,10 22,10"))] },
      { name: "commits", role: "accent", ink: "blue", draw: (p) => [14.6, 19.6].map((x) => p.ring(x, 10, 2)) },
      { name: "decision", role: "accent", ink: "red", draw: (p) => p.disc(25.4, 10, 2.9) },
    ],
  },
  {
    slug: "mf-long-queue", product: "microforge", title: "mf, a longer queue",
    line: "The commit line runs in from the left: two rings wait before the m, three more under its feet, and the red one under the f.",
    spacing: "rings every 12 mm, the m's own stem pitch, so the waiting commits continue the m's rhythm; m to f 5 mm as in the core mark.",
    layers: [
      { name: "queue band", role: "field", ink: "field", draw: (p) => p.field(-47, -17, 18, -13.6) },
      { name: "queue line", role: "accent", ink: "blue", draw: (p) => [p.line(P("-48,-10 20,-10"))] },
      { name: "m", role: "letter", ink: "ink", draw: (p) => mStrokes(-20, 12, -7.4, 19.4).map((q) => p.stroke(q)) },
      { name: "f", role: "letter", ink: "ink", draw: (p) => [p.stroke(fStem(12, -7.4, 22, 5)), p.stroke(P("8,12 18,12"))] },
      { name: "commits", role: "accent", ink: "blue", draw: (p) => [-44, -32, -20, -8, 4].map((x) => p.ring(x, -10, 2.4)) },
      { name: "decision", role: "accent", ink: "red", draw: (p) => p.disc(12, -10, 3.3) },
    ],
  },
  {
    slug: "fp-constructed", product: "footprint", title: "fp, constructed",
    line: "Constructed f and p; the p's bowl a red disc; a yellow highlighter baseline under both.",
    spacing: "f's bar end to p stem 1.8 mm visible: the open space under the f's bar is counted, so the pair kerns tight.",
    layers: [
      { name: "baseline", role: "field", ink: "field", draw: (p) => p.field(-21, -12.4, 19, -8.6) },
      { name: "f", role: "letter", ink: "ink", draw: (p) => [p.stroke(fStem(-12, -10, 20, 5)), p.stroke(P("-17,8 -5,8"))] },
      { name: "p stem", role: "letter", ink: "ink", draw: (p) => [p.stroke(P("-0.2,9 -0.2,-22"))] },
      { name: "p bowl", role: "accent", ink: "red", draw: (p) => p.disc(8.3, 0.5, 8.5) },
    ],
  },
  {
    slug: "stencil-fp", product: "footprint", title: "Stencil fp, one block system",
    line: "Blue stencil f and red stencil p built on one system: 5 mm stems, x-height 20, ascender and descender 12, 1.4 mm bridges.",
    spacing: "the f's arm (5 mm deep, set right of the stem from its middle, like an f's hook) matches the p's ring (5 mm thick); both are cut from their stem by the same 1.4 mm bridge; f stem to p stem 7 mm, the f's bar and arm reaching into it.",
    layers: [
      // f: stem from base to 14, bridge, the arm a 5 mm block running right at the ascender; the bar at the x-height crossing the stem
      { name: "f", role: "letter", ink: "blue", draw: (p) => [p.fillRect(-17, -10, -12, 15.6), p.fillRect(-14.6, 17, -4.6, 22), p.fillRect(-21, 6.5, -8, 10)] },
      // p: stem from the descender to the x-height; the bowl a ring, 5 mm thick, 20 mm across, cut from the stem by the same bridge
      { name: "p stem", role: "letter", ink: "red", draw: (p) => [p.fillRect(-5, -22, 0, 10)] },
      { name: "p bowl", role: "letter", ink: "red", draw: (p) => p.disc(11.4, 0, 10, { inner: 5 }) },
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
