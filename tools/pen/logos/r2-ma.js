// Round 2, ma: m, ma or 間, the interval carried by a letter; Bauhaus colour, fills, highlighter fields, constructed strokes.
import { PRACTISED, PAPERS, PENS, BAUHAUS as C, HL } from "./lib.js";

const B = (nib, angle, colour, extra) => PENS.broad(nib, angle, colour, { skipping: 0, ...extra });
/** A constructed m: one stem and two semicircular arches, each arch one stroke. Returns point lists. */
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

export const IDEAS = [
  {
    slug: "gate-sun-colour", title: "Gate and sun, in colour",
    line: "Round 1's 間 pushed: two black broad-pen posts, a red square sun between them on a yellow highlighter band (the interval lit).",
    flat: "yes: two bars and a square",
    materials: "yellow highlighter band, broad nib 4 mm held flat black, red flat fill; bright paper",
    settings: { ...PRACTISED, ...PAPERS.bright },
    draw: ({ stroke, hlBlock, fillRect, flatFill }) => [
      ...hlBlock(-12, -10, 12, 2, HL.yellow),
      stroke("-12,20 -12,-20", { tool: B(4.2, 0, C.black) }),
      stroke("12,20 12,-20", { tool: B(4.2, 0, C.black) }),
      fillRect(-4, -8, 4, 0, 2, { tool: flatFill(C.red, 2.2), isDrawing: false }),
    ],
  },
  {
    slug: "m-interval", title: "m, the interval lit",
    line: "A constructed blue m with its two arches set apart; the widened space between them is filled with yellow highlighter.",
    flat: "yes: m with a wide counter",
    materials: "yellow highlighter, broad nib 3.2 mm at 30° blue; bright paper",
    settings: { ...PRACTISED, ...PAPERS.bright },
    draw: ({ pen, hlBlock }) => {
      const [stem, a1, a2] = mStrokes(-18, 12, -14, 26);
      const tool = B(3.2, 30, C.blue);
      return [...hlBlock(-7.5, -14, 7.5, 5, HL.yellow), pen(stem, { isDrawing: false, tool }), pen(a1, { isDrawing: false, tool }), pen(a2.map((p) => ({ ...p, x: p.x + 6 })), { isDrawing: false, tool })];
    },
  },
  {
    slug: "ma-red-bowl", title: "ma, red bowl",
    line: "A black constructed m and an a whose bowl is a solid red disc beside a black stem.",
    flat: "yes: m, disc, stem",
    materials: "broad nib 3 mm at 30° black, red flat fill; cream paper",
    settings: { ...PRACTISED, ...PAPERS.cream },
    draw: ({ pen, stroke, fillDisc }) => {
      const tool = B(3, 30, C.black);
      return [
        ...mStrokes(-24, 10, -10, 20).map((p) => pen(p, { isDrawing: false, tool })),
        fillDisc(14, 0, 10, C.red, 2.6),
        stroke("24.5,10 24.5,-10", { tool }),
      ];
    },
  },
  {
    slug: "kanji-colour", title: "間, constructed",
    line: "間 built from straight broad-pen strokes in black; its 日 (the sun) filled yellow, with a small red square seal.",
    flat: "yes: a dense character, best above 24 px",
    materials: "broad nib 2.2 mm at 0° black, yellow and red flat fills; cotton paper",
    settings: { ...PRACTISED, ...PAPERS.cotton },
    draw: ({ stroke, fillRect, flatFill }) => {
      const t = B(2.2, 0, C.black);
      const S = (s) => stroke(s, { tool: t });
      return [
        fillRect(-4.6, -13.6, 4.6, 0.6, 2, { tool: flatFill(C.yellow, 2.4), isDrawing: false }),
        S("-15,17 -15,-20"), S("-15,17 -5,17! -5,7.5"), S("-14,12.3 -6,12.3"), S("-14,7.8 -6,7.8"),
        S("5,17 15,17! 15,-20"), S("5,17 5,8"), S("6,12.3 14,12.3"), S("6,7.8 14,7.8"),
        S("-5,1 -5,-14"), S("-5,1 5,1! 5,-14"), S("-4,-6.5 4,-6.5"), S("-4,-13.6 4,-13.6"),
        fillRect(17, -21, 21, -17, 1.6, { tool: flatFill(C.red, 1.8), isDrawing: false }),
      ];
    },
  },
  {
    slug: "m-blue-square", title: "m off the square",
    line: "A blue square filled flat, and a black m whose last arch steps off its edge into the paper: asymmetric balance.",
    flat: "yes: square and m",
    materials: "blue flat fill, broad nib 3.4 mm at 30° black, yellow highlighter baseline; bright paper",
    settings: { ...PRACTISED, ...PAPERS.bright },
    draw: ({ pen, fillRect, flatFill, hlBlock }) => {
      const tool = B(3.4, 30, C.black);
      return [
        fillRect(-22, -14, 2, 10, 2.4, { tool: flatFill(C.blue, 2.8), isDrawing: false }),
        ...hlBlock(-22, -18, 24, -14.5, HL.yellow),
        ...mStrokes(-12, 12, -14, 22).map((p) => pen(p, { isDrawing: false, tool })),
      ];
    },
  },
  {
    slug: "ma-triangle", title: "ma, triangle a",
    line: "A black m of two arches and an a made of a solid red triangle against a stem: the Bauhaus a.",
    flat: "yes: m and a triangle",
    materials: "broad nib 3 mm at 30° black, red flat fill; cream paper",
    settings: { ...PRACTISED, ...PAPERS.cream },
    draw: ({ pen, stroke, fillShape }) => {
      const tool = B(3, 30, C.black);
      return [
        ...mStrokes(-24, 10, -10, 20).map((p) => pen(p, { isDrawing: false, tool })),
        ...fillShape([[22, 10], [22, -10], [4, -10]], 1.8, C.red, 2.2),
        stroke("23.5,10 23.5,-10", { tool }),
      ];
    },
  },
  {
    slug: "highlighter-m", title: "m, two intervals coloured",
    line: "A black constructed m; its two counters (the intervals) are pink and yellow highlighter fields that overlap orange behind the middle stem.",
    flat: "yes: the m holds; the fields drop out",
    materials: "pink and yellow highlighter fields, broad nib 3.2 mm at 30° black; bright paper",
    settings: { ...PRACTISED, ...PAPERS.bright },
    draw: ({ pen, hlBlock }) => {
      const t = B(3.2, 30, C.black);
      return [...hlBlock(-17, -12, 1.5, 5, HL.pink), ...hlBlock(-1.5, -12, 17, 5, HL.yellow), ...mStrokes(-16, 16, -12, 24).map((p) => pen(p, { isDrawing: false, tool: t }))];
    },
  },
  {
    slug: "stencil-m", title: "Stencil m",
    line: "An Albers stencil m in solid red: three stems and two shoulders as separate flat blocks, the gaps between them the intervals.",
    flat: "yes: a stencil letter",
    materials: "red flat fills (nib held flat); cream paper",
    settings: { ...PRACTISED, ...PAPERS.cream },
    draw: ({ fillRect, fillShape, flatFill }) => {
      const red = flatFill(C.red, 2.6);
      const shoulder = (x) => {
        const pts = [];
        for (let k = 0; k <= 12; k += 1) { const a = Math.PI - (Math.PI * k) / 12; pts.push([x + 7 + Math.cos(a) * 7, 8 + Math.sin(a) * 7]); }
        pts.push([x + 14, 4], [x, 4]);
        return pts;
      };
      return [
        fillRect(-22, -16, -16, 6, 2, { tool: red, isDrawing: false }),
        ...fillShape(shoulder(-14), 1.8, C.red, 2.2),
        fillRect(-3, -16, 3, 2, 2, { tool: red, isDrawing: false }),
        ...fillShape(shoulder(5), 1.8, C.red, 2.2),
        fillRect(16, -16, 22, 2, 2, { tool: red, isDrawing: false }),
      ];
    },
  },
  {
    slug: "m-yellow-disc", title: "m and the sun",
    line: "A blue constructed m with a yellow disc set in its second interval, the arch passing over it and turning green where they touch.",
    flat: "yes: m with a dot in its counter",
    materials: "yellow round-nib disc laid thin, broad nib 3.4 mm at 30° blue; bright paper",
    settings: { ...PRACTISED, ...PAPERS.bright },
    draw: ({ pen, fillDisc }) => {
      const tool = B(3.4, 30, C.blue);
      return [fillDisc(7, -1, 6.5, C.yellow, 2.4), ...mStrokes(-14, 14, -14, 24).map((p) => pen(p, { isDrawing: false, tool }))];
    },
  },
  {
    slug: "ma-ligature", title: "ma, one stem",
    line: "m's last stem is also the a's stem; the a's bowl is a black ring with a pink highlighter field behind it.",
    flat: "yes: compact monogram",
    materials: "pink highlighter field, broad nib 3 mm at 30° black; bright paper",
    settings: { ...PRACTISED, ...PAPERS.bright },
    draw: ({ pen, arc, hlBlock }) => {
      const tool = B(3, 30, C.black);
      const [stem, a1, a2] = mStrokes(-20, 11, -11, 22);
      return [...hlBlock(4, -13, 28, 10, HL.pink), pen(stem, { isDrawing: false, tool }), pen(a1, { isDrawing: false, tool }), pen(a2, { isDrawing: false, tool }), arc(13.5, 0, 11, 0.15, 0.15 + Math.PI * 2.02, { isDrawing: false, tool })];
    },
  },
  {
    slug: "gate-M", title: "M as a gate",
    line: "A capital M built as a gate: two black posts, the V hung between them in red, and a yellow square sun in the space below it.",
    flat: "yes: M with a square",
    materials: "broad nib 4 mm at 0° black, broad nib 3 mm red, yellow flat fill; cream paper",
    settings: { ...PRACTISED, ...PAPERS.cream },
    draw: ({ stroke, fillRect, flatFill }) => [
      stroke("-16,20 -16,-20", { tool: B(4, 0, C.black) }),
      stroke("16,20 16,-20", { tool: B(4, 0, C.black) }),
      stroke("-14.5,19 0,0! 14.5,19", { tool: B(3, 30, C.red) }),
      fillRect(-4, -14, 4, -6, 2, { tool: flatFill(C.yellow, 2.4), isDrawing: false }),
    ],
  },
];
