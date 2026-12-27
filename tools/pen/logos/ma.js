// ma: a design system for Lit, named for 間, the meaningful interval. One grid, one baseline, rhythm, rare organic moments, three voices.
import { PRACTISED, PAPERS, PENS, ITALIC } from "./lib.js";

const SUMI = "#18181c";
const INDIGO = "#263a6b";
const VERMILION = "#c4321d";

export const IDEAS = [
  {
    slug: "interval", title: "The interval",
    line: "Two strokes and the space between them; the space is the mark.",
    flat: "yes: two bars, the gap survives at any size",
    materials: "broad nib 3.2 mm held flat, sumi black; bright smooth paper",
    settings: { ...PRACTISED, ...PAPERS.bright, ...PENS.broad(3.2, 0, SUMI, { flow: 0.3 }) },
    draw: ({ line }) => [line(-8, 20, -8, -20), line(8, 20, 8, -20, { pauseBefore: 0.4 })],
  },
  {
    slug: "italic-ma", title: "ma, italic",
    line: "The two letters in broad-edge italic, spaced wide: the authored serif voice.",
    flat: "yes: a short wordmark that also works as a monogram",
    materials: "broad nib 2 mm at 40°, sumi black; cream office paper",
    settings: { ...PRACTISED, ...PAPERS.cream, ...PENS.broad(2, 40, SUMI, { pace: 0.6 }) },
    draw: ({ letters }) => letters("ma", ITALIC, { xHeight: 15, slant: 6, tracking: 0.32 }),
  },
  {
    slug: "kanji", title: "間",
    line: "The character itself, a gate with the sun between its doors, in a soft wide nib on washi.",
    flat: "yes: but it is a character, not a mark, and dense at 16 px",
    materials: "soft wide nib 1.7 mm as a brush, sumi black; washi",
    settings: { ...PRACTISED, ...PAPERS.washi, ...PENS.brush(1.7, SUMI, { flex: 1.0, pace: 0.5 }) },
    draw: ({ pen }) => [
      pen("-15,17 -15,-20", { isDrawing: false }),
      pen("-15,17 -5,17! -5,7.5", { isDrawing: false }),
      pen("-14.5,12.3 -5.5,12.3", { isDrawing: false }),
      pen("-14.5,7.8 -5.5,7.8", { isDrawing: false }),
      pen("5,17 5,8", { isDrawing: false }),
      pen("5,17 15,17! 15,-17 14.4,-19.6 12,-20.5 10,-19", { isDrawing: false }),
      pen("5.5,12.3 14.5,12.3", { isDrawing: false }),
      pen("5.5,7.8 14.5,7.8", { isDrawing: false }),
      pen("-5,1 -5,-14", { isDrawing: false }),
      pen("-5,1 5,1! 5,-14", { isDrawing: false }),
      pen("-4.5,-6.5 4.5,-6.5", { isDrawing: false }),
      pen("-4.5,-13.6 4.5,-13.6", { isDrawing: false }),
    ],
  },
  {
    slug: "baseline", title: "On the baseline",
    line: "The name written small on one long ruled line: one grid, one baseline, everything sits on it.",
    flat: "yes: a word on a rule",
    materials: "rollerball black 0.5 mm for the word, grey rollerball 0.3 mm for the rule; smooth notebook paper",
    settings: { ...PRACTISED, ...PAPERS.smooth, ...PENS.roller(0.3, "#8d8a86") },
    draw: ({ line, write }) => [line(-30, 0, 30, 0, { isDrawing: false, pace: 0.5 }), ...write("ma", { size: 7, slant: 0, variation: 0.1, y: 0.25, x: -8, tool: PENS.roller(0.55, "#17171c") })],
  },
  {
    slug: "one-moment", title: "One organic moment",
    line: "A row of identical machine ticks; one of them is drawn by hand with a flexible nib.",
    flat: "yes: the odd tick is the mark",
    materials: "rollerball black 0.6 mm, one stroke of pointed flex nib in indigo; bright smooth paper",
    settings: { ...PRACTISED, ...PAPERS.bright, ...PENS.roller(0.7, "#17171c") },
    draw: ({ line, pen }) => {
      const out = [];
      for (let k = 0; k < 7; k += 1) {
        const x = -24 + k * 8;
        if (k === 4) out.push(pen(`${x - 1.2},6 ${x + 0.6},1 ${x - 0.4},-3 ${x + 1.4},-7`, { tool: PENS.pointed(INDIGO, { nibWidth: 0.6, flex: 1.35, pressure: 0.75 }), isDrawing: false, detail: 6 }));
        else out.push(line(x, 6, x, -6, { isDrawing: false }));
      }
      return out;
    },
  },
  {
    slug: "open-square", title: "Open square",
    line: "A square drawn in one stroke that stops short of closing: the interval left on purpose.",
    flat: "yes: a square with a gap",
    materials: "broad nib 2.4 mm at 30°, sumi black; washi",
    settings: { ...PRACTISED, ...PAPERS.washi, ...PENS.broad(2.4, 30, SUMI) },
    draw: ({ poly }) => [poly([[9, 18], [-18, 18], [-18, -18], [18, -18], [18, 9]], { isDrawing: false, detail: 8 })],
  },
  {
    slug: "embossed-ma", title: "Pressed",
    line: "ma pressed into the sheet with no ink at all: only light shows it, all negative space.",
    flat: "no: it needs light; flat, it becomes an outline",
    materials: "embossing tool 1.8 mm, cotton paper, light at 14° from the left",
    settings: { ...PRACTISED, ...PAPERS.cotton, ...PENS.emboss(1.8), lightElevation: 14, lightAzimuth: 150, pace: 0.6 },
    draw: ({ letters }) => letters("ma", ITALIC, { xHeight: 15, slant: 6, tracking: 0.32 }),
  },
  {
    slug: "rhythm", title: "Rhythm",
    line: "Highlighter blocks on a beat, with one longer rest: rhythm, and the pause that makes it.",
    flat: "yes: four blocks and a gap",
    materials: "pink highlighter, chisel 12 mm; smooth notebook paper",
    settings: { ...PRACTISED, ...PAPERS.smooth, ...PENS.highlighter("#ff9ccb", 12) },
    draw: ({ line }) => [-22, -14, 6, 14].map((x) => line(x - 1.8, 0, x + 1.8, 0, { isDrawing: false })),
  },
  {
    slug: "pointed-ma", title: "ma, written",
    line: "The word in one breath with a pointed flex nib: swelling downstrokes, hairline joins.",
    flat: "yes as a script wordmark; hairlines go below 24 px",
    materials: "pointed flex nib, indigo; antique laid paper",
    settings: { ...PAPERS.laid, ...PENS.pointed(INDIGO, { nibWidth: 0.7, flex: 1.35, pressure: 0.6 }) },
    draw: ({ write }) => write("ma", { size: 14, slant: 16, seed: 4, variation: 0.2 }),
  },
  {
    slug: "gate-sun", title: "Gate and sun",
    line: "間 taken down to its parts: two posts and a small square of bronze-gold shimmer ink between them.",
    flat: "yes: two bars and a square",
    materials: "soft wide nib 3 mm, sumi; small square in bronze ink with gold shimmer; cream paper",
    settings: { ...PRACTISED, ...PAPERS.cream, ...PENS.brush(3, SUMI, { flex: 0.6 }) },
    draw: ({ line, fillRect }) => [
      line(-12, 20, -12, -20, { isDrawing: false }),
      line(12, 20, 12, -20, { isDrawing: false }),
      fillRect(-3.2, -7, 3.2, -0.6, 1.6, { tool: PENS.broad(1.8, 0, "#8a6a1e", { shimmer: 0.85, sheen: 0.5, sheenColor: "#c79a3a", flow: 0.45 }), detail: 2 }),
    ],
  },
  {
    slug: "grid-dot", title: "Grid and one drop",
    line: "A quiet grid of crosses and a single drop of ink pooled off the grid.",
    flat: "partly: the grid thins out small; the drop alone is the favicon",
    materials: "grey rollerball 0.3 mm crosses, one long-held drop of vermilion fountain ink; bright paper",
    settings: { ...PRACTISED, ...PAPERS.bright, ...PENS.roller(0.35, "#7d7a76") },
    draw: ({ line, dot }) => {
      const out = [];
      for (let i = 0; i < 4; i += 1) for (let j = 0; j < 4; j += 1) {
        const x = -15 + i * 10, y = 15 - j * 10;
        out.push(line(x - 1.5, y, x + 1.5, y, { isDrawing: false }), line(x, y - 1.5, x, y + 1.5, { isDrawing: false }));
      }
      out.push(dot(-0.4, -0.2, { tool: PENS.fountain(3.6, VERMILION, { flow: 0.6 }), pauseBefore: 0.3 }));
      return out;
    },
  },
  {
    slug: "geometric-ma", title: "ma, interface",
    line: "Monoline geometric m and a, built from one stem width and one arch: the interface sans voice.",
    flat: "yes: clean wordmark",
    materials: "rollerball black 1.3 mm; smooth notebook paper",
    settings: { ...PRACTISED, ...PAPERS.smooth, ...PENS.roller(1.3, "#17171c") },
    draw: ({ pen, line, arc }) => {
      const h = 14, r = 4;
      return [
        pen(`-20,-${h / 2} -20,${h / 2}`, { isDrawing: false }),
        pen(`-20,${h / 2 - r} -19.4,${h / 2 - 1.2} -16,${h / 2} -12.6,${h / 2 - 1.2} -12,${h / 2 - r} -12,-${h / 2}`, { isDrawing: false }),
        pen(`-12,${h / 2 - r} -11.4,${h / 2 - 1.2} -8,${h / 2} -4.6,${h / 2 - 1.2} -4,${h / 2 - r} -4,-${h / 2}`, { isDrawing: false }),
        arc(12, 0, h / 2, 0.2, 0.2 + Math.PI * 2, { isDrawing: false }),
        line(19, h / 2, 19, -h / 2, { isDrawing: false }),
      ];
    },
  },
];
