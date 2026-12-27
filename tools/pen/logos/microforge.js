// microforge: a small code forge for AI agents. Branches, CI that decides, a merge queue, issues. Forge = a small smithy.
import { PRACTISED, PAPERS, PENS, ITALIC } from "./lib.js";

const BLUE_BLACK = "#1c2536";
const VERMILION = "#c4321d";
const GUNMETAL = "#2d3a44";

export const IDEAS = [
  {
    slug: "merge-m", title: "m of merges",
    line: "Three branches rise and bend into one line running on: an m, and a merge queue.",
    flat: "yes: three stems and a bar, solid at 16 px",
    materials: "broad nib 1.9 mm at 35°, blue-black; smooth notebook paper",
    settings: { ...PRACTISED, ...PAPERS.smooth, ...PENS.broad(1.9, 35, BLUE_BLACK) },
    draw: ({ pen }) => [
      pen("-14,-13 -14,3 -12.6,7.8 -8.6,10 22,10", { isDrawing: false }),
      pen("-3,-13 -3,3 -1.6,7.8 2.4,9.8 7,10", { isDrawing: false }),
      pen("8,-13 8,3 9.4,7.8 13.4,9.8 18,10", { isDrawing: false }),
    ],
  },
  {
    slug: "mf-ligature", title: "mf, one letter",
    line: "The m's last leg grows up into the f: two letters forged into one glyph.",
    flat: "yes: a compact monogram that holds at 16 px",
    materials: "broad nib 2.2 mm at 35°, blue-black; antique laid paper",
    settings: { ...PRACTISED, ...PAPERS.laid, ...PENS.broad(2.2, 35, BLUE_BLACK) },
    draw: ({ pen }) => [
      pen("-12,8.5 -12,-12", { isDrawing: false }),
      pen("-12,3 -10.6,7 -8,8.6 -5.4,7 -4,3 -4,-12", { isDrawing: false }),
      pen("-4,3 -2.6,7 0,8.6 2.6,7 4,3", { isDrawing: false }),
      pen("4,-16 4,17 5.2,21 8,22.6 11.2,21.2", { isDrawing: false }),
      pen("0.5,9.4 9.5,9.4", { isDrawing: false }),
    ],
  },
  {
    slug: "chain", title: "Chain",
    line: "Three forged links: a smith's oldest product, and a queue where each merge holds the next.",
    flat: "yes: three links read as a chain at 20 px",
    materials: "broad nib 1.6 mm at 30°, gunmetal; cream office paper",
    settings: { ...PRACTISED, ...PAPERS.cream, ...PENS.broad(1.6, 30, GUNMETAL) },
    draw: ({ arc, pen, TAU }) => [
      arc(-12.5, 0, 8.5, 0.5, 0.5 + TAU * 1.03, { isDrawing: false }, 5.6),
      pen("-6,1.7 6,1.7 7.6,0 6,-1.7 -6,-1.7 -7.6,0 -6,1.7", { isDrawing: false }),
      arc(12.5, 0, 8.5, 3.6, 3.6 + TAU * 1.03, { isDrawing: false }, 5.6),
    ],
  },
  {
    slug: "tempered", title: "Tempered merge",
    line: "Three branches in the temper colours of steel, straw, bronze and purple, run into one blue line; the inks mix wet where they join.",
    flat: "yes as the m-of-merges shape; the colour is the bonus",
    materials: "broad nib 2.4 mm at 35°, four inks laid wet into each other; bright smooth paper",
    settings: { ...PRACTISED, ...PAPERS.bright, ...PENS.broad(2.4, 35, "#c9a13a", { flow: 0.5, dryingTime: 12 }) },
    draw: ({ pen }) => {
      const ink = (c) => PENS.broad(2.4, 35, c, { flow: 0.5, dryingTime: 12 });
      return [
        pen("-14,-13 -14,3 -12.6,7.8 -8.6,10 -4,10", { isDrawing: false }),
        pen("-3,-13 -3,3 -1.6,7.8 2.4,9.8 7,10", { isDrawing: false, tool: ink("#9c5f27") }),
        pen("8,-13 8,3 9.4,7.8 13.4,9.8 17,10", { isDrawing: false, tool: ink("#5d3480") }),
        pen("-9,10 22,10", { isDrawing: false, tool: ink("#2a58a6"), pauseBefore: 0.1 }),
      ];
    },
  },
  {
    slug: "queue", title: "The queue decides",
    line: "Commits waiting on a line; the last is filled in red: CI decides, the queue moves.",
    flat: "yes: a line of rings and a dot",
    materials: "rollerball black 0.8 mm, fountain vermilion for the last; smooth notebook paper",
    settings: { ...PRACTISED, ...PAPERS.smooth, ...PENS.roller(0.9, "#17171c") },
    draw: ({ arc, line, dot, TAU }) => [
      line(-30, 0, -23, 0, { isDrawing: false }),
      arc(-19, 0, 4, Math.PI, Math.PI + TAU * 1.02, { isDrawing: false }),
      line(-15, 0, -9, 0, { isDrawing: false }),
      arc(-5, 0, 4, Math.PI, Math.PI + TAU * 1.02, { isDrawing: false }),
      line(-1, 0, 5, 0, { isDrawing: false }),
      arc(9, 0, 4, Math.PI, Math.PI + TAU * 1.02, { isDrawing: false }),
      line(13, 0, 18, 0, { isDrawing: false }),
      dot(23, 0, { tool: PENS.fountain(7.5, VERMILION, { flow: 0.6 }), pauseBefore: 0.2 }),
    ],
  },
  {
    slug: "merge-y", title: "Fork, forge",
    line: "Two strokes meet and go on as one: a merge, drawn as a heavy broad-pen Y upside up.",
    flat: "yes: a single solid glyph",
    materials: "broad stub 3.2 mm at 35°, burgundy; cream office paper",
    settings: { ...PRACTISED, ...PAPERS.cream, ...PENS.broad(3.2, 35, "#7c1233", { strength: 0.8, sheen: 0.2, sheenColor: "#a88a2c" }) },
    draw: ({ pen }) => [pen("-14,20 -11,8 -4,1 0,-2", { isDrawing: false }), pen("14,20 11,8 4,1 0,-2 0,-22", { isDrawing: false })],
  },
  {
    slug: "hot-mf", title: "Hot iron",
    line: "mf in orange gel on black: metal at working heat.",
    flat: "yes as the monogram; the heat is the colour",
    materials: "orange gel 1.3 mm, covering pigment, on black paper",
    settings: { ...PRACTISED, ...PAPERS.black, ...PENS.gel(1.3, "#ff7a22", { opacity: 0.95, flow: 0.45 }) },
    draw: ({ letters }) => letters("mf", ITALIC, { xHeight: 15, slant: 6, tracking: 0.04 }),
  },
  {
    slug: "micro-forge", title: "micro / forge",
    line: "The name in two sizes: micro in a fine hand, forge large in broad-edge italic.",
    flat: "yes: a wordmark; micro drops out below 32 px",
    materials: "rollerball 0.45 mm black italic, broad nib 2 mm at 40° blue-black; cream office paper",
    settings: { ...PRACTISED, ...PAPERS.cream, ...PENS.roller(0.45, "#17171c") },
    draw: ({ letters }) => [
      ...letters("micro", ITALIC, { xHeight: 4.2, slant: 6, x: -7.5, y: 11.5, align: "left" }),
      ...letters("forge", ITALIC, { xHeight: 12, slant: 6, x: 0, y: -4, tool: PENS.broad(2, 40, BLUE_BLACK) }),
    ],
  },
  {
    slug: "mf-script", title: "mf, one line",
    line: "m running into f in one line with a flexible nib: a smith's signature.",
    flat: "yes as script; hairlines need 24 px",
    materials: "pointed flex nib, teal ink with red sheen; smooth notebook paper",
    settings: { ...PAPERS.smooth, ...PENS.pointed("#00aabf", { nibWidth: 0.8, flex: 1.35, pressure: 0.65, strength: 1.05, sheen: 0.95, sheenColor: "#e0284a", dryingTime: 13, edgeDarkening: 0.15, flow: 0.45 }) },
    draw: ({ write }) => write("mf", { size: 13, slant: 14, seed: 9, variation: 0.2 }),
  },
  {
    slug: "makers-mark", title: "Maker's mark",
    line: "A smith strikes his mark into what he makes: mf in a cartouche, pressed into the sheet.",
    flat: "partly: as ink it is a stamp mark; the pressing is the render",
    materials: "embossing tool 1.5 mm, cotton paper, raking light at 15°",
    settings: { ...PRACTISED, ...PAPERS.cotton, ...PENS.emboss(1.5), lightElevation: 15, lightAzimuth: 140, pace: 0.6 },
    draw: ({ letters, pen }) => [
      pen("-14,-14 14,-14 18,-10 18,10 14,14 -14,14 -18,10 -18,-10 -14,-14", { isDrawing: false }),
      ...letters("mf", ITALIC, { xHeight: 7, y: -2.5, tracking: 0.06 }),
    ],
  },
  {
    slug: "spark-branch", title: "Branches like sparks",
    line: "A trunk line throws off short branches the way struck iron throws sparks.",
    flat: "partly: the ticks merge below 24 px",
    materials: "rollerball black 0.8 mm trunk, vermilion fine nib ticks; smooth notebook paper",
    settings: { ...PRACTISED, ...PAPERS.smooth, ...PENS.roller(1.0, "#17171c") },
    draw: ({ line }) => {
      const spark = PENS.fountain(0.6, VERMILION, { flex: 0.6 });
      const out = [line(-24, -14, 24, -14, { isDrawing: false })];
      [[-14, 70, 13], [-6, 95, 18], [3, 60, 11], [10, 110, 15], [16, 80, 8]].forEach(([x, deg, len]) => {
        const a = (deg * Math.PI) / 180;
        out.push(line(x, -13, x + Math.cos(a) * len, -13 + Math.sin(a) * len, { tool: spark }));
      });
      return out;
    },
  },
];
