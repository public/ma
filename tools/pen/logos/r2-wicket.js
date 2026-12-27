// Round 2, wicket: the letter w (and the small door), Bauhaus colour, fills, highlighter fields, constructed broad-pen strokes.
import { PRACTISED, PAPERS, PENS, BAUHAUS as C, HL, archPoints } from "./lib.js";

const B = (nib, angle, colour, extra) => PENS.broad(nib, angle, colour, { skipping: 0, ...extra });
/** A u-bowl: down from (x0,top) to the bowl, round, and up to (x1,top). */
function uPoints(x0, x1, top, base) {
  const r = (x1 - x0) / 2, cx = (x0 + x1) / 2, spring = base + r;
  const pts = [{ x: x0, y: top }, { x: x0, y: spring }];
  for (let k = 1; k < 12; k += 1) { const a = Math.PI + (Math.PI * k) / 12; pts.push({ x: cx + Math.cos(a) * r, y: spring + Math.sin(a) * r }); }
  pts.push({ x: x1, y: spring }, { x: x1, y: top });
  return pts;
}
const wPts = (cx, base, W, H, mid = 0.78) => `${cx - W / 2},${base + H} ${cx - W / 4},${base}! ${cx},${base + H * mid}! ${cx + W / 4},${base}! ${cx + W / 2},${base + H}`;

export const IDEAS = [
  {
    slug: "door-w", title: "w, the door between",
    line: "A constructed w of two blue u-bowls; where they meet stands a red door instead of a middle stem, over a yellow highlighter field.",
    flat: "yes: two bowls and a block",
    materials: "yellow highlighter field; broad nib 3.2 mm at 30°, Bauhaus blue; red fill with the nib held flat; bright paper",
    settings: { ...PRACTISED, ...PAPERS.bright },
    draw: ({ pen, hlBlock, fillRect, flatFill }) => [
      ...hlBlock(-24, -4, 4, 17, HL.yellow),
      pen(uPoints(-18, -3, 13, -9), { isDrawing: false, tool: B(3.2, 30, C.blue) }),
      pen(uPoints(3, 18, 13, -9), { isDrawing: false, tool: B(3.2, 30, C.blue) }),
      fillRect(-3, -9.5, 3, 6, 2, { tool: flatFill(C.red, 2.2), isDrawing: false }),
    ],
  },
  {
    slug: "gate-field", title: "Door in the gate, in colour",
    line: "Round 1's door in the gate pushed: a yellow highlighter field, a black broad-nib arch, a solid red door.",
    flat: "yes: arch and door; the field drops out",
    materials: "yellow highlighter field, broad nib 3 mm at 30° black, red flat fill; bright paper",
    settings: { ...PRACTISED, ...PAPERS.bright },
    draw: ({ pen, hlBlock, fillRect, flatFill }) => [
      ...hlBlock(-10, -26, 26, 8, HL.yellow),
      pen(archPoints(0, -24, 32, 46), { isDrawing: false, detail: 12, tool: B(3, 30, C.black) }),
      fillRect(-4.4, -24, 4.4, -9.5, 2.2, { tool: flatFill(C.red), isDrawing: false }),
    ],
  },
  {
    slug: "lit-door-w", title: "Lit door, w",
    line: "On black paper: a white gel w, its middle peak a doorway filled with yellow gel, and a red gel disc of light beside it.",
    flat: "yes, and it inverts",
    materials: "white, yellow and red gel (covering pigment) on black paper",
    settings: { ...PRACTISED, ...PAPERS.black },
    draw: ({ pen, fillRect, curve }) => [
      curve((t) => { const a = t * 7 * Math.PI * 2, r = Math.max(0, 6 - 0.85 * t * 7); return { x: 13 + Math.cos(a) * r, y: 13 + Math.sin(a) * r }; }, 280, { isDrawing: false, detail: 4, tool: PENS.gel(1.2, "#e2402c", { opacity: 0.95, flow: 0.45 }) }),
      pen("-19,10 -12.5,-12! -6,-12! -6,0 -5.3,3.4 -3.1,5.5 0,6.2 3.1,5.5 5.3,3.4 6,0 6,-12! 12.5,-12! 19,10", { isDrawing: false, tool: PENS.gel(1.4, "#f6f5f0", { opacity: 0.95, flow: 0.45 }) }),
      fillRect(-4.8, -11.5, 4.8, 0, 0.85, { tool: PENS.gel(1.1, "#f5c62c", { opacity: 0.95, flow: 0.45 }), isDrawing: false }),
    ],
  },
  {
    slug: "seal-w", title: "Seal and w",
    line: "Round 1's seal pushed: a red square filled flat with a door left as paper, and a black broad-pen w cutting across its edge.",
    flat: "yes: a seal with a door and a w",
    materials: "red flat fill, broad nib 3.4 mm at 35° black; cotton paper",
    settings: { ...PRACTISED, ...PAPERS.cotton },
    draw: ({ pen, fillRect, flatFill }) => {
      const red = flatFill(C.red, 2.8);
      return [
        fillRect(-20, -16, -4, 12, 2.4, { tool: red, isDrawing: false }),
        fillRect(4, -16, 12, 12, 2.4, { tool: red, isDrawing: false }),
        fillRect(-4, -1, 4, 12, 2.4, { tool: red, isDrawing: false }),
        pen(wPts(9, -2, 30, 22), { isDrawing: false, tool: B(3.4, 35, C.black) }),
      ];
    },
  },
  {
    slug: "triangles-w", title: "w of two triangles",
    line: "Two blue triangles point down side by side to make the w; under the peak between them stands a small red door, on a yellow line.",
    flat: "yes: a solid w with a notch",
    materials: "blue and red flat fills, yellow highlighter baseline; bright paper",
    settings: { ...PRACTISED, ...PAPERS.bright },
    draw: ({ fillShape, fillRect, flatFill, hlBlock }) => [
      ...hlBlock(-26, -17, 26, -13, HL.yellow),
      ...fillShape([[-22, 14], [-2, 14], [-12, -13]], 1.8, C.blue, 2.2),
      ...fillShape([[2, 14], [22, 14], [12, -13]], 1.8, C.blue, 2.2),
      fillRect(-3.4, -13, 3.4, -2, 1.7, { tool: flatFill(C.red, 1.9), isDrawing: false }),
    ],
  },
  {
    slug: "stencil-w", title: "Stencil w",
    line: "An Albers-style stencil w: four heavy broad-pen strokes that do not touch; the gap at the middle is lit red.",
    flat: "yes: a stencil reads at any size",
    materials: "broad nib 4.4 mm at 0° black, red flat fill; cream paper",
    settings: { ...PRACTISED, ...PAPERS.cream },
    draw: ({ stroke, fillRect, flatFill }) => {
      const k = B(4.4, 0, C.black);
      return [
        stroke("-20,13 -13.5,-11", { tool: k }), stroke("-11,-11 -4.5,9", { tool: k }),
        stroke("4.5,9 11,-11", { tool: k }), stroke("13.5,-11 20,13", { tool: k }),
        fillRect(-3.6, -12, 3.6, -5, 1.8, { tool: flatFill(C.red, 2), isDrawing: false }),
      ];
    },
  },
  {
    slug: "w-yellow-disc", title: "w through the sun",
    line: "A yellow disc filled flat; a blue Johnston w cuts through it and turns green where the inks cross; a red door at its foot.",
    flat: "yes: disc and w",
    materials: "yellow ink flat fill, broad nib 3.4 mm at 30° blue, red fill; bright paper",
    settings: { ...PRACTISED, ...PAPERS.bright },
    draw: ({ pen, fillDisc, fillRect, flatFill }) => [
      fillDisc(-6, 5, 14, C.yellow, 2.8),
      pen(wPts(4, -14, 34, 26), { isDrawing: false, tool: B(3.4, 30, C.blue) }),
      fillRect(1.6, -14, 6.4, -6, 1.6, { tool: flatFill(C.red, 1.8), isDrawing: false }),
    ],
  },
  {
    slug: "w-blue-square", title: "w on a blue square",
    line: "A red foundational-hand w over a blue square field; the door is the paper left bare in the square.",
    flat: "yes: square with a notch, w over it",
    materials: "blue flat fill with a door left bare, broad nib 3 mm at 30° red; cream paper",
    settings: { ...PRACTISED, ...PAPERS.cream },
    draw: ({ pen, fillRect, flatFill }) => {
      const blue = flatFill(C.blue, 2.8);
      return [
        fillRect(-16, -16, -3, 6, 2.4, { tool: blue, isDrawing: false }),
        fillRect(3, -16, 10, 6, 2.4, { tool: blue, isDrawing: false }),
        fillRect(-3, -6, 3, 6, 2.4, { tool: blue, isDrawing: false }),
        pen(wPts(4, -3, 36, 22), { isDrawing: false, tool: B(3, 30, C.red) }),
      ];
    },
  },
  {
    slug: "arched-w", title: "w with a lit doorway",
    line: "A red broad-pen w whose middle peak is an arched doorway, the doorway filled with yellow highlighter and a blue dot passing through.",
    flat: "yes: the w-door shape holds",
    materials: "yellow highlighter, broad stub 2.4 mm at 35° red, blue fountain dot; bright paper",
    settings: { ...PRACTISED, ...PAPERS.bright },
    draw: ({ pen, hlBlock, dot }) => [
      ...hlBlock(-5, -11, 5, 4, HL.yellow, { rows: 1 }),
      pen("-18,11 -11,-11! -5.5,-11! -5.5,1 -4.8,4.2 -2.7,6.2 0,6.9 2.7,6.2 4.8,4.2 5.5,1 5.5,-11! 11,-11! 18,11", { isDrawing: false, tool: B(2.4, 35, C.red) }),
      dot(0, -3, { tool: PENS.fountain(3.6, C.blue, { flow: 0.6 }), pauseBefore: 0.2 }),
    ],
  },
  {
    slug: "highlighter-w", title: "Highlighter w",
    line: "The w written with two highlighter chisels, pink and yellow, orange where they overlap; a small black door inked on top.",
    flat: "yes as a w; the colour mixing is the render",
    materials: "pink and yellow highlighters, chisel 5 mm, as broad pens; black broad nib door; bright paper",
    settings: { ...PRACTISED, ...PAPERS.bright },
    draw: ({ stroke, fillRect, flatFill }) => {
      const pink = PENS.highlighter(HL.pink, 5.5, { pace: 0.5 }), yel = PENS.highlighter(HL.yellow, 5.5, { pace: 0.5 });
      return [
        stroke("-20,13 -11,-12", { tool: pink }), stroke("-11,-12 0,9", { tool: pink }),
        stroke("0,9 11,-12", { tool: yel }), stroke("11,-12 20,13", { tool: yel }),
        fillRect(-2.6, -12, 2.6, -3, 1.4, { tool: flatFill(C.black, 1.6), isDrawing: false }),
      ];
    },
  },
  {
    slug: "w-over-field", title: "w over a yellow field",
    line: "A black foundational w runs out past a yellow highlighter block; its middle peak shelters a small red door.",
    flat: "yes: w and door",
    materials: "yellow highlighter block, broad nib 3.6 mm at 30° black, red flat fill; smooth notebook paper",
    settings: { ...PRACTISED, ...PAPERS.smooth },
    draw: ({ pen, hlBlock, fillRect, flatFill }) => [
      ...hlBlock(-12, -14, 22, 6, HL.yellow),
      pen(wPts(0, -14, 40, 28, 0.82), { isDrawing: false, tool: B(3.6, 30, C.black) }),
      fillRect(-2.8, -14, 2.8, -4, 1.4, { tool: flatFill(C.red, 1.6), isDrawing: false }),
    ],
  },
  {
    slug: "w-circle-square", title: "w, circle and square",
    line: "A blue w with a red square door under its peak and a yellow disc for its dot of light: the three Bauhaus shapes as one letter.",
    flat: "yes: w with a door",
    materials: "broad nib 3 mm at 35° blue, red and yellow flat fills; cream paper",
    settings: { ...PRACTISED, ...PAPERS.cream },
    draw: ({ pen, fillRect, fillDisc, flatFill }) => [
      fillDisc(16, 16, 5.5, C.yellow, 2.2),
      pen(wPts(0, -14, 36, 24, 0.85), { isDrawing: false, tool: B(3, 35, C.blue) }),
      fillRect(-3, -14, 3, -5, 1.5, { tool: flatFill(C.red, 1.7), isDrawing: false }),
    ],
  },
  {
    slug: "ajar-w", title: "w, door ajar",
    line: "Round 1's ajar pushed into the letter: a black constructed w whose middle peak holds a door swung open in blue, yellow highlighter light pouring through.",
    flat: "yes: w with a door shape",
    materials: "yellow highlighter, broad nib 3.2 mm at 30° black, blue flat fill; bright paper",
    settings: { ...PRACTISED, ...PAPERS.bright },
    draw: ({ pen, hlBlock, fillShape }) => [
      ...hlBlock(-3.4, -14, 3.4, -2, HL.yellow, { rows: 1 }),
      pen(wPts(0, -14, 40, 28, 0.82), { isDrawing: false, tool: B(3.2, 30, C.black) }),
      ...fillShape([[-3.4, -14], [-9, -16.5], [-9, -4], [-3.4, -2]], 1.5, C.blue, 1.7),
    ],
  },
  {
    slug: "w-red-pediment", title: "w under a red pediment",
    line: "A red triangle field, the gate's pediment, with a black w written through it; a small blue door stands at the foot of the w's middle peak.",
    flat: "yes: triangle, w and door",
    materials: "red flat fill with crisp edges, broad nib 3.2 mm at 30° black, blue flat fill; cream paper",
    settings: { ...PRACTISED, ...PAPERS.cream },
    draw: ({ pen, fillShape, fillRect, flatFill }) => [
      ...fillShape([[-24, -14], [24, -14], [0, 16]], 2.2, C.red, 2.6),
      pen(wPts(0, -14, 40, 28, 0.82), { isDrawing: false, tool: B(3.2, 30, C.black) }),
      fillRect(-3, -14, 3, -5, 1.5, { tool: flatFill(C.blue, 1.7), isDrawing: false }),
    ],
  },
];
