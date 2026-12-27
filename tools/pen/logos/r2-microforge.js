// Round 2, microforge: mf and m, the merge carried by the letter; Bauhaus colour, fills, highlighter fields, constructed strokes.
import { PRACTISED, PAPERS, PENS, BAUHAUS as C, HL } from "./lib.js";

const B = (nib, angle, colour, extra) => PENS.broad(nib, angle, colour, { skipping: 0, ...extra });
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
/** A constructed f: stem from base up, a quarter round at the top turning right. */
function fStem(x, base, top, r) {
  const pts = [{ x, y: base }, { x, y: top - r }];
  for (let k = 1; k <= 8; k += 1) { const a = Math.PI - (Math.PI * 0.62 * k) / 8; pts.push({ x: x + r + Math.cos(a) * r, y: top - r + Math.sin(a) * r }); }
  return pts;
}

export const IDEAS = [
  {
    slug: "tempered-primary", title: "Merge in primaries",
    line: "Round 1's tempered merge pushed to Bauhaus colour: red, yellow and blue stems bend into one black line, mixing wet where they join, over a pale blue highlighter field.",
    flat: "yes: an m of three stems and a bar",
    materials: "blue highlighter field; broad nib 2.6 mm at 35° in red, yellow, blue and black ink; bright paper",
    settings: { ...PRACTISED, ...PAPERS.bright },
    draw: ({ pen, hlBlock }) => {
      const ink = (c) => B(2.6, 35, c, { flow: 0.5, dryingTime: 12 });
      return [
        ...hlBlock(-20, -16, 4, 4, HL.blue),
        pen("-14,-13 -14,3 -12.6,7.8 -8.6,10 -4,10", { isDrawing: false, tool: ink(C.red) }),
        pen("-3,-13 -3,3 -1.6,7.8 2.4,9.8 7,10", { isDrawing: false, tool: ink("#e8b40c") }),
        pen("8,-13 8,3 9.4,7.8 13.4,9.8 17,10", { isDrawing: false, tool: ink(C.blue) }),
        pen("-9,10 22,10", { isDrawing: false, tool: ink(C.black), pauseBefore: 0.1 }),
      ];
    },
  },
  {
    slug: "ligature-colour", title: "mf, one letter, in colour",
    line: "Round 1's mf ligature pushed: blue broad-pen strokes, the f's crossbar a solid red bar, a yellow highlighter field under the m.",
    flat: "yes: compact monogram",
    materials: "yellow highlighter, broad nib 2.4 mm at 35° blue, red flat fill; laid paper",
    settings: { ...PRACTISED, ...PAPERS.laid },
    draw: ({ pen, hlBlock, fillRect, flatFill }) => {
      const t = B(2.4, 35, C.blue);
      return [
        ...hlBlock(-17, -14, 2, 4, HL.yellow),
        pen("-12,8.5 -12,-12", { isDrawing: false, tool: t }),
        pen("-12,3 -10.6,7 -8,8.6 -5.4,7 -4,3 -4,-12", { isDrawing: false, tool: t }),
        pen("-4,3 -2.6,7 0,8.6 2.6,7 4,3", { isDrawing: false, tool: t }),
        pen("4,-16 4,17 5.2,21 8,22.6 11.2,21.2", { isDrawing: false, tool: t }),
        fillRect(0, 8.4, 12, 11, 1.3, { tool: flatFill(C.red, 1.5), isDrawing: false }),
      ];
    },
  },
  {
    slug: "queue-m", title: "m on the queue",
    line: "Round 1's queue pushed into the letter: a black constructed m stands on a blue line, each foot a commit ring, the last a solid red disc; yellow highlighter marks the line.",
    flat: "yes: m with three dots",
    materials: "broad nib 3 mm at 30° black, blue rollerball line, red round-nib disc, yellow highlighter; bright paper",
    settings: { ...PRACTISED, ...PAPERS.bright },
    draw: ({ pen, arc, line, hlBlock, fillDisc }) => {
      const t = B(3, 30, C.black);
      return [
        ...hlBlock(-24, -16.5, 24, -11.5, HL.yellow),
        line(-26, -14, 26, -14, { isDrawing: false, tool: PENS.roller(0.9, C.blue) }),
        ...mStrokes(-14, 14, -10, 24).map((p) => pen(p, { isDrawing: false, tool: t })),
        arc(-14, -14, 2.6, 0, Math.PI * 2.05, { isDrawing: false, tool: PENS.roller(1, C.blue) }),
        arc(0, -14, 2.6, 0, Math.PI * 2.05, { isDrawing: false, tool: PENS.roller(1, C.blue) }),
        fillDisc(14, -14, 3.6, C.red, 1.8),
      ];
    },
  },
  {
    slug: "bayer-mf", title: "mf, constructed",
    line: "A Bayer-style m and f from straight stems and round shoulders, black on a blue square, with a red bar for the f's cross.",
    flat: "yes: square and two letters",
    materials: "blue flat fill, broad nib 3 mm at 30° black, red flat fill; cream paper",
    settings: { ...PRACTISED, ...PAPERS.cream },
    draw: ({ pen, fillRect, flatFill }) => {
      const t = B(3, 30, C.black);
      return [
        fillRect(-24, -14, -2, 8, 2.4, { tool: flatFill(C.blue, 2.8), isDrawing: false }),
        ...mStrokes(-20, 10, -10, 20).map((p) => pen(p, { isDrawing: false, tool: t })),
        pen(fStem(10, -10, 22, 5), { isDrawing: false, tool: t }),
        fillRect(5, 7.6, 17, 10.4, 1.4, { tool: flatFill(C.red, 1.6), isDrawing: false }),
      ];
    },
  },
  {
    slug: "merge-f", title: "f, merged",
    line: "An f whose crossbar is a merge: a red and a blue branch come in from the left and join the black stem as one.",
    flat: "yes: an f with a forked bar",
    materials: "yellow highlighter field, broad nib 3.2 mm at 30° black stem, broad nib 2.2 mm red and blue branches; bright paper",
    settings: { ...PRACTISED, ...PAPERS.bright },
    draw: ({ pen, hlBlock }) => [
      ...hlBlock(-2, 2, 18, 24, HL.yellow),
      pen(fStem(0, -22, 22, 6), { isDrawing: false, tool: B(3.2, 30, C.black) }),
      pen("-16,14 -9,13 -4,10.5 0,8", { isDrawing: false, tool: B(2.2, 35, C.red) }),
      pen("-16,2 -9,3.5 -4,6 0,8", { isDrawing: false, tool: B(2.2, 35, C.blue) }),
    ],
  },
  {
    slug: "triangle-m", title: "m with triangle shoulders",
    line: "Three black stems with a red and a blue triangle between them for shoulders: an m out of Bauhaus parts.",
    flat: "yes: a solid m",
    materials: "broad nib 3.6 mm at 0° black, red and blue flat fills with crisp edges; cream paper",
    settings: { ...PRACTISED, ...PAPERS.cream },
    draw: ({ stroke, fillShape }) => {
      const t = B(3.6, 0, C.black);
      return [
        ...fillShape([[-14, 4], [0, 4], [-7, 15]], 1.8, C.red, 2.2),
        ...fillShape([[0, 4], [14, 4], [7, 15]], 1.8, C.blue, 2.2),
        stroke("-15,15 -15,-15", { tool: t }), stroke("0,6 0,-15", { tool: t }), stroke("15,6 15,-15", { tool: t }),
      ];
    },
  },
  {
    slug: "stencil-mf", title: "Stencil mf",
    line: "An Albers stencil m in red and f in blue, flat blocks with the bridges left as paper.",
    flat: "yes: a stencil monogram",
    materials: "red and blue flat fills with crisp edges; cream paper",
    settings: { ...PRACTISED, ...PAPERS.cream },
    draw: ({ fillRect, fillShape, flatFill }) => {
      const red = flatFill(C.red, 2.4), blue = flatFill(C.blue, 2.4);
      const shoulder = (x, w) => {
        const pts = [];
        for (let k = 0; k <= 12; k += 1) { const a = Math.PI - (Math.PI * k) / 12; pts.push([x + w / 2 + Math.cos(a) * (w / 2), 6 + Math.sin(a) * (w / 2)]); }
        pts.push([x + w, 2.5], [x, 2.5]);
        return pts;
      };
      return [
        fillRect(-24, -14, -19, 4, 2, { tool: red, isDrawing: false }),
        ...fillShape(shoulder(-17.5, 11), 1.8, C.red, 2.2),
        fillRect(-9, -14, -4, 1, 2, { tool: red, isDrawing: false }),
        ...fillShape(shoulder(-2.5, 11), 1.8, C.red, 2.2),
        fillRect(6, -14, 11, 1, 2, { tool: red, isDrawing: false }),
        fillRect(15, -20, 20, 14, 2, { tool: blue, isDrawing: false }),
        fillRect(15, 16, 26, 20, 2, { tool: blue, isDrawing: false }),
        fillRect(10.5, 6, 25, 9.5, 2, { tool: blue, isDrawing: false }),
      ];
    },
  },
  {
    slug: "root-m", title: "m, one root",
    line: "A black m whose three legs bend together into a single stem below the line: three branches, one merge. A red disc stands behind.",
    flat: "yes: a strong single glyph",
    materials: "red round-nib disc, broad nib 3 mm at 30° black; bright paper",
    settings: { ...PRACTISED, ...PAPERS.bright },
    draw: ({ pen, fillDisc }) => {
      const t = B(3, 30, C.black);
      const [, a1, a2] = mStrokes(-14, 14, 0, 16);
      return [
        fillDisc(9, -12, 11, C.red, 2.8),
        pen("-14,16 -14,0 -11.5,-7.5 -4.5,-12.5 0,-14", { isDrawing: false, tool: t }),
        pen([...a1, { x: 0, y: -14 }, { x: 0, y: -26 }], { isDrawing: false, tool: t }),
        pen([...a2, { x: 11.5, y: -7.5 }, { x: 4.5, y: -12.5 }, { x: 0, y: -14 }], { isDrawing: false, tool: t }),
      ];
    },
  },
  {
    slug: "gel-mf", title: "mf in hot gel",
    line: "On black paper a constructed m in red gel and f in yellow gel, its crossbar in blue: metal at heat in primaries.",
    flat: "yes: monoline monogram, inverts",
    materials: "red, yellow and blue gel (covering pigment) 1.6 mm on black paper",
    settings: { ...PRACTISED, ...PAPERS.black },
    draw: ({ pen, line }) => {
      const g = (c) => PENS.gel(1.6, c, { opacity: 0.95, flow: 0.5 });
      return [
        ...mStrokes(-20, 10, -10, 20).map((p) => pen(p, { isDrawing: false, tool: g("#e2402c") })),
        pen(fStem(10, -10, 22, 5), { isDrawing: false, tool: g("#f5c62c") }),
        line(5, 9, 17, 9, { isDrawing: false, tool: g("#3f7de0") }),
      ];
    },
  },
  {
    slug: "highlighter-mf", title: "Highlighter mf",
    line: "A constructed m in yellow highlighter and an f in pink, orange where the f's bar crosses the m's shoulder.",
    flat: "yes as letters",
    materials: "yellow and pink highlighters, chisel 5 mm, as broad pens; bright paper",
    settings: { ...PRACTISED, ...PAPERS.bright },
    draw: ({ pen, line }) => {
      const y = PENS.highlighter(HL.yellow, 5, { pace: 0.5 }), p = PENS.highlighter(HL.pink, 5, { pace: 0.5 });
      return [
        ...mStrokes(-22, 11, -10, 20).map((q) => pen(q, { isDrawing: false, tool: y })),
        pen(fStem(10, -10, 22, 5), { isDrawing: false, tool: p }),
        line(-2, 8, 17, 8, { isDrawing: false, tool: p }),
      ];
    },
  },
  {
    slug: "mf-red-square", title: "mf, red square",
    line: "A blue constructed m and a black f whose crossbar is a solid red square set on the stem.",
    flat: "yes: monogram with a square",
    materials: "broad nib 3 mm at 30° blue and black, red flat fill; cotton paper",
    settings: { ...PRACTISED, ...PAPERS.cotton },
    draw: ({ pen, fillRect, flatFill }) => [
      ...mStrokes(-20, 10, -10, 20).map((p) => pen(p, { isDrawing: false, tool: B(3, 30, C.blue) })),
      pen(fStem(10, -10, 22, 5), { isDrawing: false, tool: B(3, 30, C.black) }),
      fillRect(10, 4, 18, 12, 2, { tool: flatFill(C.red, 2.2), isDrawing: false }),
    ],
  },
];
