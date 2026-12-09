// Round 2, footprint: fp, "less" carried by the letters; Bauhaus colour, fills, highlighter fields, constructed strokes.
import { PRACTISED, PAPERS, PENS, BAUHAUS as C, HL } from "./lib.js";

const B = (nib, angle, colour, extra) => PENS.broad(nib, angle, colour, { skipping: 0, ...extra });
function fStem(x, base, top, r) {
  const pts = [{ x, y: base }, { x, y: top - r }];
  for (let k = 1; k <= 8; k += 1) { const a = Math.PI - (Math.PI * 0.62 * k) / 8; pts.push({ x: x + r + Math.cos(a) * r, y: top - r + Math.sin(a) * r }); }
  return pts;
}
/** The p's bowl as one round stroke starting and ending on the stem. */
function bowl(x, cy, r) {
  const pts = [];
  for (let k = 0; k <= 24; k += 1) { const a = Math.PI - (Math.PI * 2 * k) / 24 + 0.0001; pts.push({ x: x + r + Math.cos(a) * r, y: cy + Math.sin(-a) * r * -1 }); }
  return pts;
}
const LIG = ["0,-20 0,16 1.2,20.4 4.2,22.2 7.6,20.8", "0,2.5 2.4,5.8 5.6,6.8 8.4,5 9.2,0 8,-4 4.6,-5.2 0.2,-4.2"];

export const IDEAS = [
  {
    slug: "stem-colour", title: "fp, one stem, in colour",
    line: "Round 1's shared-stem fp pushed: blue strokes, a red flat bar for the f's cross, a yellow highlighter field through the bowl.",
    flat: "yes: compact monogram",
    materials: "yellow highlighter, broad nib 2.6 mm at 35° blue, red flat fill; cream paper",
    settings: { ...PRACTISED, ...PAPERS.cream },
    draw: ({ pen, hlBlock, fillRect, flatFill }) => [
      ...hlBlock(-2, -7, 18, 9, HL.yellow),
      pen(LIG[0], { isDrawing: false, tool: B(2.6, 35, C.blue) }),
      pen(LIG[1], { isDrawing: false, tool: B(2.6, 35, C.blue) }),
      fillRect(-8, 5.4, 0, 8.2, 1.4, { tool: flatFill(C.red, 1.6), isDrawing: false }),
    ],
  },
  {
    slug: "costly-bowl", title: "The costly part",
    line: "Round 1's costly line moved into the letters: a black constructed fp, and pink highlighter over only the p's bowl, the part to cut.",
    flat: "partly: fp holds; the highlight becomes a block",
    materials: "broad nib 3 mm at 30° black, pink highlighter; smooth notebook paper",
    settings: { ...PRACTISED, ...PAPERS.smooth },
    draw: ({ pen, stroke, arc, hlBlock }) => {
      const t = B(3, 30, C.black);
      return [
        pen(fStem(-12, -10, 20, 5), { isDrawing: false, tool: t }), stroke("-17,8 -5,8", { tool: t }),
        stroke("4,10 4,-22", { tool: t }), arc(12, 2, 8, Math.PI, Math.PI + Math.PI * 2.02, { isDrawing: false, tool: t }),
        ...hlBlock(2, -9, 24, 13, HL.pink),
      ];
    },
  },
  {
    slug: "big-f-small-p", title: "f, then less p",
    line: "A tall black f and, beside it, a p at half the size in blue with a red disc for its bowl: the same thing, smaller.",
    flat: "yes: two letters, one small",
    materials: "broad nib 3.4 mm at 30° black and 2 mm blue, red round-nib disc, yellow highlighter baseline; bright paper",
    settings: { ...PRACTISED, ...PAPERS.bright },
    draw: ({ pen, stroke, fillDisc, hlBlock }) => [
      ...hlBlock(-18, -23, 24, -19, HL.yellow),
      pen(fStem(-8, -20, 22, 7), { isDrawing: false, tool: B(3.4, 30, C.black) }),
      stroke("-15,6 0,6", { tool: B(3.4, 30, C.black) }),
      fillDisc(15.5, -14, 6.2, C.red, 2),
      stroke("9.3,-6.8 9.3,-31", { tool: B(2.2, 30, C.blue) }),
    ],
  },
  {
    slug: "bayer-fp", title: "fp, constructed",
    line: "A Bayer-style f and p from straight stems and circles; the p's bowl is a solid red disc; a yellow highlighter baseline.",
    flat: "yes: f, stem and disc",
    materials: "broad nib 3 mm at 30° black, red round-nib disc, yellow highlighter; cream paper",
    settings: { ...PRACTISED, ...PAPERS.cream },
    draw: ({ pen, stroke, fillDisc, hlBlock }) => {
      const t = B(3, 30, C.black);
      return [
        ...hlBlock(-22, -12.5, 24, -8.5, HL.yellow),
        pen(fStem(-12, -10, 20, 5), { isDrawing: false, tool: t }), stroke("-17,8 -5,8", { tool: t }),
        fillDisc(12, 0, 8.5, C.red, 2.4),
        stroke("3.5,9 3.5,-22", { tool: t }),
      ];
    },
  },
  {
    slug: "square-bowl", title: "p with a square bowl",
    line: "A red broad-pen f and a p whose bowl is a solid blue square on a black stem.",
    flat: "yes: f and a square p",
    materials: "broad nib 3 mm at 30° red and black, blue flat fill; bright paper",
    settings: { ...PRACTISED, ...PAPERS.bright },
    draw: ({ pen, stroke, fillRect, flatFill }) => [
      pen(fStem(-12, -10, 20, 5), { isDrawing: false, tool: B(3, 30, C.red) }), stroke("-17,8 -5,8", { tool: B(3, 30, C.red) }),
      fillRect(5, -9, 21, 8, 2.2, { tool: flatFill(C.blue, 2.6), isDrawing: false }),
      stroke("4,9 4,-22", { tool: B(3, 0, C.black) }),
    ],
  },
  {
    slug: "stencil-fp", title: "Stencil fp",
    line: "An angular stencil f in blue blocks and a p in red, its bowl a ring left open on the stem side.",
    flat: "yes: stencil monogram",
    materials: "blue flat fills, red round-nib ring; cream paper",
    settings: { ...PRACTISED, ...PAPERS.cream },
    draw: ({ fillRect, fillDisc, flatFill }) => {
      const blue = flatFill(C.blue, 2.4), red = flatFill(C.red, 2.4);
      return [
        fillRect(-20, -12, -15, 16, 2, { tool: blue, isDrawing: false }),
        fillRect(-20, 18, -8, 22, 2, { tool: blue, isDrawing: false }),
        fillRect(-24, 6, -11, 9.5, 2, { tool: blue, isDrawing: false }),
        fillRect(-1, -22, 4, 8, 2, { tool: red, isDrawing: false }),
        fillDisc(14, -1, 9, C.red, 2.2, { inner: 4.2 }),
      ];
    },
  },
  {
    slug: "fp-triangle", title: "fp on a triangle",
    line: "A yellow triangle field with crisp edges; a black constructed fp stands on it and runs past its edge.",
    flat: "yes: triangle and letters",
    materials: "yellow flat fill, broad nib 3 mm at 30° black; bright paper",
    settings: { ...PRACTISED, ...PAPERS.bright },
    draw: ({ pen, stroke, arc, fillShape }) => {
      const t = B(3, 30, C.black);
      return [
        ...fillShape([[-24, -16], [16, -16], [-24, 18]], 2.2, C.yellow, 2.6),
        pen(fStem(-10, -10, 20, 5), { isDrawing: false, tool: t }), stroke("-15,8 -3,8", { tool: t }),
        stroke("6,10 6,-22", { tool: t }), arc(14, 2, 8, Math.PI, Math.PI + Math.PI * 2.02, { isDrawing: false, tool: t }),
      ];
    },
  },
  {
    slug: "solid-f-line-p", title: "Solid f, line p",
    line: "The f in solid red blocks beside a p drawn as one thin blue line: the same letter weight, with less ink.",
    flat: "partly: the thin p needs 24 px",
    materials: "red flat fills, fine round nib 0.8 mm blue; cotton paper",
    settings: { ...PRACTISED, ...PAPERS.cotton },
    draw: ({ fillRect, flatFill, stroke, arc }) => {
      const red = flatFill(C.red, 2.4), t = PENS.fountain(0.9, C.blue, { flex: 0.1 });
      return [
        fillRect(-18, -10, -12, 18, 2, { tool: red, isDrawing: false }),
        fillRect(-18, 18, -6, 22, 2, { tool: red, isDrawing: false }),
        fillRect(-23, 6, -7, 10, 2, { tool: red, isDrawing: false }),
        stroke("4,10 4,-22", { tool: t }), arc(12, 2, 8, Math.PI, Math.PI + Math.PI * 2.02, { isDrawing: false, tool: t }),
      ];
    },
  },
  {
    slug: "highlighter-fp", title: "One stem, two highlighters",
    line: "f in yellow highlighter and p in blue highlighter sharing one stem, which turns green where they overlap.",
    flat: "yes as the ligature",
    materials: "yellow and blue highlighters, chisel 4.5 mm, as broad pens; bright paper",
    settings: { ...PRACTISED, ...PAPERS.bright },
    draw: ({ pen }) => {
      const y = PENS.highlighter(HL.yellow, 4.5, { pace: 0.5 }), b = PENS.highlighter(HL.blue, 4.5, { pace: 0.5 });
      return [pen(LIG[0], { isDrawing: false, tool: y }), pen("-6,6.6 0,6.6", { isDrawing: false, tool: y }), pen("0,-20 0,6", { isDrawing: false, tool: b }), pen(LIG[1], { isDrawing: false, tool: b })];
    },
  },
  {
    slug: "fp-red-disc", title: "fp over a yellow disc",
    line: "A yellow disc filled flat and the blue shared-stem fp written over it, green where the inks cross; the f's bar in red.",
    flat: "yes: disc and monogram",
    materials: "yellow round-nib disc laid thin, broad nib 2.8 mm at 35° blue, red flat fill; bright paper",
    settings: { ...PRACTISED, ...PAPERS.bright },
    draw: ({ pen, fillDisc, fillRect, flatFill }) => [fillDisc(-4, 6, 13, C.yellow, 2.8), pen(LIG[0], { isDrawing: false, tool: B(2.8, 35, C.blue) }), pen(LIG[1], { isDrawing: false, tool: B(2.8, 35, C.blue) }), fillRect(-8, 5.4, 0, 8.2, 1.4, { tool: flatFill(C.red, 1.6), isDrawing: false })],
  },
  {
    slug: "highlight-bar-f", title: "f with a highlighter bar",
    line: "A black broad-pen f whose crossbar is a long yellow highlighter stroke, and a p with a blue ring bowl.",
    flat: "yes: fp; the bar becomes a block",
    materials: "broad nib 3.2 mm at 30° black, yellow highlighter, blue round-nib ring; bright paper",
    settings: { ...PRACTISED, ...PAPERS.bright },
    draw: ({ pen, stroke, hlBlock, fillDisc }) => {
      const t = B(3.2, 30, C.black);
      return [
        pen(fStem(-12, -12, 20, 5), { isDrawing: false, tool: t }),
        ...hlBlock(-22, 4, 4, 10, HL.yellow),
        fillDisc(12, -2, 8, C.blue, 2.2, { inner: 4.4 }),
        stroke("4,8 4,-22", { tool: t }),
      ];
    },
  },
];
