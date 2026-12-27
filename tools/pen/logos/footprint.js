// footprint (fp): measures how much context and cost code imposes on AI agents working in it, and advises how to make it cheaper.
import { PRACTISED, PAPERS, PENS, ITALIC } from "./lib.js";

const BLUE_BLACK = "#1c2536";
const VERMILION = "#c4321d";
const TEAL = "#00aabf";

export const IDEAS = [
  {
    slug: "fp-ligature", title: "fp, one stem",
    line: "f and p share one stem: the f's bar goes left, the p's bowl right. Less ink for the same word.",
    flat: "yes: compact monogram, holds at 16 px",
    materials: "broad nib 2.4 mm at 35°, blue-black; cream office paper",
    settings: { ...PRACTISED, ...PAPERS.cream, ...PENS.broad(2.4, 35, BLUE_BLACK) },
    draw: ({ pen }) => [
      pen("0,-20 0,16 1.2,20.4 4.2,22.2 7.6,20.8", { isDrawing: false }),
      pen("-6,6.6 0,6.6", { isDrawing: false }),
      pen("0,2.5 2.4,5.8 5.6,6.8 8.4,5 9.2,0 8,-4 4.6,-5.2 0.2,-4.2", { isDrawing: false }),
    ],
  },
  {
    slug: "ruler", title: "Measure, then less",
    line: "Ticks of a rule that get shorter as they go: it measures, and the measure falls.",
    flat: "yes: a row of bars stepping down",
    materials: "fine fountain pen 0.9 mm, blue-black; smooth notebook paper",
    settings: { ...PRACTISED, ...PAPERS.smooth, ...PENS.fountain(1.1, BLUE_BLACK, { flex: 0.2 }) },
    draw: ({ line }) => [22, 16, 12, 9, 7, 5.5, 4.5].map((h, k) => line(-21 + k * 7, -11, -21 + k * 7, -11 + h, { isDrawing: false })),
  },
  {
    slug: "running-dry", title: "Running dry",
    line: "One long stroke with a nearly dry pen: full where it starts, skipping by the end. Every token costs ink.",
    flat: "no: the idea is the texture; flat it is just a line",
    materials: "broad nib 3 mm at 70°, low flow and full skipping, sumi; cheap notepad paper",
    settings: { ...PRACTISED, ...PAPERS.notepad, ruling: "none", ...PENS.broad(3, 70, "#18181c", { flow: 0.06, skipping: 1, pace: 0.5 }) },
    draw: ({ pen }) => [pen("-28,4 -18,6 -6,3 6,-1 18,-2 28,1", { isDrawing: false })],
  },
  {
    slug: "shrinking-dots", title: "Smaller each step",
    line: "Five drops of ink, each smaller than the last: a trail that leaves less behind as it goes.",
    flat: "yes: five dots",
    materials: "fountain nibs 7 to 1.6 mm, each held down a moment, royal blue; cream office paper",
    settings: { ...PRACTISED, ...PAPERS.cream, ...PENS.fountain(7, "#1d429c", { flow: 0.6 }) },
    draw: ({ dot }) => [7, 5.2, 3.8, 2.7, 1.9].map((w, k) => dot(-22 + k * 11 - (7 - w) * 0.3, 0, { tool: PENS.fountain(w, "#1d429c", { flow: 0.6 }), pauseBefore: 0.15 })),
  },
  {
    slug: "boxes", title: "Before and after",
    line: "A big outline in pale grey and a small solid square in its corner: the footprint, and what it could be.",
    flat: "yes: an outline and a block",
    materials: "grey rollerball 0.6 mm, blue-black broad nib held flat for the fill; bright paper",
    settings: { ...PRACTISED, ...PAPERS.bright, ...PENS.roller(0.6, "#9a9690") },
    draw: ({ poly, fillRect }) => [
      poly([[-18, -18], [-18, 18], [18, 18], [18, -18], [-18, -18]], { isDrawing: false }),
      fillRect(-16, -16, -6, -6, 2.5, { tool: PENS.broad(2.8, 0, BLUE_BLACK, { flow: 0.4 }), detail: 3 }),
    ],
  },
  {
    slug: "highlighted-line", title: "The costly line",
    line: "Lines of code in black, one of them marked in highlighter: what fp does, point at the expensive part.",
    flat: "partly: in one colour the mark becomes a bar among lines",
    materials: "rollerball black 0.8 mm, yellow highlighter; smooth notebook paper",
    settings: { ...PRACTISED, ...PAPERS.smooth, ...PENS.roller(0.9, "#17171c") },
    draw: ({ line }) => {
      const rows = [[-20, 8, 12], [-14, 18, 6], [-14, 2, 0], [-20, 14, -6], [-14, 4, -12]];
      const out = rows.map(([x0, x1, y]) => line(x0, y, x1, y, { isDrawing: false }));
      out.push(line(-15.5, 6, 19.5, 6, { tool: PENS.highlighter("#f3f768", 5), isDrawing: false, pauseBefore: 0.3 }));
      return out;
    },
  },
  {
    slug: "steps", title: "f p, walking",
    line: "The two letters set like a left and a right step: a footprint made of type, not feet.",
    flat: "yes: two letters",
    materials: "broad nib 2.2 mm at 40°, burgundy; laid paper",
    settings: { ...PRACTISED, ...PAPERS.laid, ...PENS.broad(2.2, 40, "#7c1233", { strength: 0.8 }) },
    draw: ({ letters }) => [...letters("f", ITALIC, { xHeight: 13, x: -7, y: 2, slant: 6 }), ...letters("p", ITALIC, { xHeight: 13, x: 7, y: -6, slant: 6 })],
  },
  {
    slug: "contours", title: "Contours",
    line: "Nested contour lines of one footprint's area, drawn in one teal line spiralling in.",
    flat: "yes from 24 px; below that the rings fill in",
    materials: "fine fountain pen 0.8 mm, teal ink with red sheen; smooth notebook paper",
    settings: { ...PRACTISED, ...PAPERS.smooth, ...PENS.fountain(0.9, TEAL, { strength: 1.05, sheen: 0.95, sheenColor: "#e0284a", dryingTime: 13, flow: 0.45 }) },
    draw: ({ curve }) => [curve((t) => {
      const a = t * Math.PI * 2 * 4.6, r = 22 * (1 - t * 0.82);
      const sx = 1, sy = 0.78;
      return { x: Math.cos(a) * r * sx + 2 * Math.sin(a * 0.5) * (1 - t), y: Math.sin(a) * r * sy };
    }, 400, { isDrawing: false, detail: 10 })],
  },
  {
    slug: "prompt-fp", title: "› fp",
    line: "The command as it is typed: a prompt and fp in a monoline machine hand.",
    flat: "yes: a short mono wordmark",
    materials: "rollerball black 1.3 mm, chevron in vermilion; bright paper",
    settings: { ...PRACTISED, ...PAPERS.bright, ...PENS.roller(1.3, "#17171c") },
    draw: ({ pen, poly }) => [
      poly([[-19, 5], [-13, 0], [-19, -5]], { isDrawing: false, tool: PENS.roller(1.3, VERMILION) }),
      pen("4,14 1.6,14 -0.4,12.6 -1,10 -1,-7", { isDrawing: false }),
      pen("-4.4,5 3.6,5", { isDrawing: false }),
      pen("7,5 7,-13", { isDrawing: false }),
      pen("7,2.6 9,4.6 12,5.2 15,4 16.4,0.6 15.2,-3 12,-4.2 9,-3.6 7,-1.6", { isDrawing: false }),
    ],
  },
  {
    slug: "wordmark", title: "footprint, italic",
    line: "The whole name in broad-edge italic: readable, quiet, the tool's full name.",
    flat: "yes: a wordmark",
    materials: "broad nib 1.2 mm at 40°, blue-black; cream office paper",
    settings: { ...PRACTISED, ...PAPERS.cream, ...PENS.broad(1.2, 40, BLUE_BLACK, { pace: 0.7 }) },
    draw: ({ letters }) => letters("footprint", ITALIC, { xHeight: 7.5, slant: 6, tracking: 0.04 }),
  },
  {
    slug: "tally", title: "Tally",
    line: "Counting the cost: four strokes and the fifth across them, brushed fast.",
    flat: "yes: five strokes",
    materials: "soft wide nib 2.4 mm as a brush, sumi; washi",
    settings: { ...PRACTISED, ...PAPERS.washi, ...PENS.brush(2.4, "#18181c", { pace: 0.9 }) },
    draw: ({ line }) => [...[-12, -4, 4, 12].map((x) => line(x, 15, x - 1, -15, { isDrawing: false })), line(-19, -8, 19, 8, { isDrawing: false, pauseBefore: 0.2 })],
  },
  {
    slug: "felt-fp", title: "fp in felt",
    line: "The two letters written with the chisel of a highlighter: broad, soft, glowing, and a little streaked.",
    flat: "yes as letters; the glow is the render",
    materials: "green highlighter, chisel 3.2 mm, written as a broad pen; smooth notebook paper",
    settings: { ...PRACTISED, ...PAPERS.smooth, ...PENS.highlighter("#7fe36a", 3.2, { pace: 0.5 }) },
    draw: ({ letters }) => letters("fp", ITALIC, { xHeight: 16, slant: 6, tracking: 0.12 }),
  },
];
