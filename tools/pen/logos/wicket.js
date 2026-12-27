// wicket: a small door set in a larger gate; every request out goes through one broker; humans approve what matters.
import { PRACTISED, PAPERS, PENS, archPoints, ITALIC, ROMAN } from "./lib.js";

const BLUE_BLACK = "#1c2536";
const VERMILION = "#c4321d";
const SUMI = "#18181c";

export const IDEAS = [
  {
    slug: "door-in-gate", title: "Door in the gate",
    line: "A tall arch drawn with a broad nib; the only solid thing in it is the small door, in vermilion.",
    flat: "yes: an arch outline and a filled door read at 16 px",
    materials: "broad nib 2.6 mm at 30°, blue-black, door in vermilion with the nib held flat; smooth notebook paper",
    settings: { ...PRACTISED, ...PAPERS.smooth, ...PENS.broad(2.6, 30, BLUE_BLACK) },
    draw: ({ pen, fillRect }) => [
      pen(archPoints(0, -24, 34, 48), { detail: 12 }),
      fillRect(-4.2, -24, 4.2, -10.5, 2.1, { tool: PENS.broad(2.4, 0, VERMILION, { flow: 0.35 }), detail: 3 }),
    ],
  },
  {
    slug: "w-with-door", title: "w with a door",
    line: "A lowercase w whose middle peak is a doorway: the letter and the idea in one stroke.",
    flat: "yes: one heavy line; the door survives at favicon size",
    materials: "broad stub 1.8 mm at 38°, burgundy; cream office paper",
    settings: { ...PRACTISED, ...PAPERS.cream, ...PENS.broad(1.8, 38, "#7c1233", { strength: 0.8, sheen: 0.15, sheenColor: "#a88a2c" }) },
    draw: ({ pen }) => [pen("-17,11 -10.5,-11! -5,-11! -5,1 -4.4,3.8 -2.6,5.6 0,6.2 2.6,5.6 4.4,3.8 5,1 5,-11! 10.5,-11! 17,11", { isDrawing: false, detail: 6 })],
  },
  {
    slug: "one-line-gate", title: "One line",
    line: "Gate and door in one unbroken line: the pen goes round the gate and lets itself out through the door.",
    flat: "yes as a line mark; thin, so it wants 24 px or more",
    materials: "fine fountain pen 0.55 mm, royal blue, flex 0.5; cream office paper",
    settings: { ...PRACTISED, ...PAPERS.cream, ...PENS.fountain(0.7, "#1d429c", { flex: 0.5 }) },
    draw: ({ pen }) => {
      const big = archPoints(0, -24, 36, 48);
      const pts = [...big.map((p, i) => ({ ...p, corner: i === big.length - 1 })), { x: 4.5, y: -24, corner: true }, { x: 4.5, y: -9, corner: false }];
      for (let k = 1; k < 8; k += 1) { const a = (Math.PI * k) / 8; pts.push({ x: Math.cos(a) * 4.5, y: -9 + Math.sin(a) * 4.5 }); }
      pts.push({ x: -4.5, y: -9 }, { x: -4.5, y: -24, corner: true }, { x: -24, y: -24 });
      return [pen(pts, { detail: 10 })];
    },
  },
  {
    slug: "ajar", title: "Ajar",
    line: "The gate stays shut; the small door stands open and light comes through it, in highlighter.",
    flat: "partly: the open door reads, the light drops out in one colour",
    materials: "yellow highlighter, then rollerball black 0.6 mm; smooth notebook paper",
    settings: { ...PRACTISED, ...PAPERS.smooth, ...PENS.highlighter("#f3f768", 8.4) },
    draw: ({ pen, poly, line }) => {
      const ink = PENS.roller(0.7, "#17171c");
      return [
        line(-3.6, -18, 3.6, -18, { isDrawing: false }),
        line(-3.6, -10.2, 3.6, -10.2, { isDrawing: false }),
        poly([[-17, -22], [-17, 22], [17, 22], [17, -22], [-17, -22]], { tool: ink }),
        poly([[-4.5, -22], [-4.5, -6], [4.5, -6], [4.5, -22]], { tool: ink }),
        poly([[-4.5, -22], [-11, -25.5], [-11, -9], [-4.5, -6]], { tool: ink }),
      ];
    },
  },
  {
    slug: "wall-and-door", title: "One way through",
    line: "A wall in one brush stroke with a single doorway, and one red dot passing through it: the broker.",
    flat: "yes: a line with a notch and a dot",
    materials: "soft wide nib 2.4 mm as a brush, sumi black; vermilion dot; washi",
    settings: { ...PRACTISED, ...PAPERS.washi, ...PENS.brush(2.4, SUMI, { pace: 0.5 }) },
    draw: ({ pen, dot }) => [
      pen("-30,-6 -5.5,-6! -5.5,4 -4.6,7.4 -2.4,9.4 0,10 2.4,9.4 4.6,7.4 5.5,4 5.5,-6! 30,-6", { detail: 8, isDrawing: false }),
      dot(0, 0.5, { tool: PENS.fountain(3.2, VERMILION, { flow: 0.5 }), pauseBefore: 0.2 }),
    ],
  },
  {
    slug: "italic-wordmark", title: "wicket, italic",
    line: "The name in broad-edge italic; the dot on the i is a tiny vermilion door.",
    flat: "yes: a wordmark; the door-dot is lost below 20 px but the word holds",
    materials: "broad nib 1.4 mm at 40°, blue-black; door in vermilion; cream office paper",
    settings: { ...PRACTISED, ...PAPERS.cream, ...PENS.broad(1.25, 40, BLUE_BLACK, { pace: 0.7 }) },
    draw: ({ letters, fillRect }) => {
      const xh = 9;
      const word = letters("wicket", ITALIC, { xHeight: xh, slant: 6, tracking: 0.05 });
      // the i's dot is the 6th stroke (w=1, i=2): drop it and put a door there.
      const iDot = word.splice(2, 1)[0];
      const x = iDot.xs[0];
      return [...word, fillRect(x - 1.1, xh * 1.2, x + 1.1, xh * 1.2 + 3.2, 1.1, { tool: PENS.broad(1.1, 0, VERMILION), detail: 2 })];
    },
  },
  {
    slug: "embossed-gate", title: "Pressed gate, inked door",
    line: "The gate is only pressed into the paper and shows by raking light; the door is the one inked thing.",
    flat: "no: flat, only the door is left (which can be the small mark)",
    materials: "embossing tool 1.6 mm, then broad nib vermilion; cotton paper, light at 16°",
    settings: { ...PRACTISED, ...PAPERS.cotton, ...PENS.emboss(1.8), lightElevation: 16, lightAzimuth: 130 },
    draw: ({ pen, fillRect }) => [
      pen(archPoints(0, -24, 34, 48), { detail: 12 }),
      pen(archPoints(0, -24, 28, 42), { detail: 12 }),
      fillRect(-4.2, -24, 4.2, -10.5, 2.1, { tool: PENS.broad(2.4, 0, VERMILION, { flow: 0.35 }), detail: 3 }),
    ],
  },
  {
    slug: "nested-arches", title: "Two arches",
    line: "A big arch and a small one inside, each one stroke of a soft wide nib on washi: gate and wicket.",
    flat: "yes: two arches",
    materials: "soft wide nib 3 mm as a brush, sumi black; washi",
    settings: { ...PRACTISED, ...PAPERS.washi, ...PENS.brush(3, SUMI, { flex: 1.1 }) },
    draw: ({ pen }) => [pen(archPoints(0, -24, 38, 50), { detail: 14, isDrawing: false }), pen(archPoints(0, -24, 11, 17), { detail: 8, isDrawing: false, pauseBefore: 0.3 })],
  },
  {
    slug: "stumps", title: "Stumps",
    line: "The other wicket: three stumps and two bails, the gaps between them doorways.",
    flat: "yes, but it says cricket before it says gate",
    materials: "broad nib 2.8 mm at 10°, blue-black; bails in vermilion; smooth notebook paper",
    settings: { ...PRACTISED, ...PAPERS.smooth, ...PENS.broad(2.8, 10, BLUE_BLACK) },
    draw: ({ line }) => {
      const bail = PENS.broad(2.0, 80, VERMILION);
      return [line(-10, 18, -10, -22), line(0, 18, 0, -22), line(10, 18, 10, -22), line(-11, 21.8, -1, 21.8, { tool: bail }), line(1, 21.8, 11, 21.8, { tool: bail })];
    },
  },
  {
    slug: "roman-w", title: "W, roman",
    line: "A broad-pen roman W; under its middle peak stands a small door.",
    flat: "yes: a heavy W with a notch",
    materials: "broad nib 3.4 mm, pen turned per stroke as a scribe does, blue-black; door vermilion; laid paper",
    settings: { ...PRACTISED, ...PAPERS.laid, ...PENS.broad(3.4, 28, BLUE_BLACK, { pace: 0.4 }) },
    draw: ({ letters, fillRect }) => [
      ...letters("W", ROMAN, { xHeight: 38, y: -19 }),
      fillRect(-2.6, -19, 2.6, -9.5, 1.3, { tool: PENS.broad(1.4, 0, VERMILION), detail: 3 }),
    ],
  },
  {
    slug: "lit-door", title: "Lit door",
    line: "White gel draws the gate on navy; the door is lit, in yellow gel that covers like paint.",
    flat: "yes, and it inverts cleanly (gate light on dark)",
    materials: "white gel 0.8 mm and yellow gel on navy paper",
    settings: { ...PRACTISED, ...PAPERS.navy, ...PENS.gel(0.9, "#f6f5f0", { opacity: 0.92, flow: 0.4 }) },
    draw: ({ pen, fillRect }) => [
      pen(archPoints(0, -24, 34, 48), { detail: 12 }),
      fillRect(-4, -23.5, 4, -10.5, 0.75, { tool: PENS.gel(1.0, "#f2c84b", { opacity: 0.95, flow: 0.45 }), detail: 2 }),
    ],
  },
  {
    slug: "seal", title: "Seal",
    line: "A square vermilion seal, the mark of approval, with a door cut through its lower edge.",
    flat: "yes: a seal is already a one-colour mark",
    materials: "broad nib 3 mm at 0°/90°, vermilion; cotton paper",
    settings: { ...PRACTISED, ...PAPERS.cotton, ...PENS.broad(3.2, 45, VERMILION, { flow: 0.4, strength: 1 }) },
    draw: ({ poly, pen }) => [
      poly([[-5, -18], [-18, -18], [-18, 18], [18, 18], [18, -18], [5, -18]], { detail: 6 }),
      pen("-5,-18 -5,-4 -4.3,-1 -2.5,1 0,1.6 2.5,1 4.3,-1 5,-4 5,-18", { detail: 5, pauseBefore: 0.1 }),
    ],
  },
  {
    slug: "cursive", title: "wicket, written",
    line: "The name in Wet Ink's own joined hand with a pointed flex nib: plain, friendly, a signature.",
    flat: "yes as a wordmark; no symbol",
    materials: "pointed flex nib, iron gall; antique laid paper",
    settings: { ...PAPERS.laid, ...PENS.pointed("#2b2a33", { nibWidth: 0.5, flex: 1.35, strength: 0.85, edgeDarkening: 0.3, sheen: 0 }) },
    draw: ({ write }) => write("wicket", { size: 8, slant: 14, seed: 5, variation: 0.3 }),
  },
];
