import { getStroke } from 'perfect-freehand';

/* The hand: ma's stroke engine for coachmarks (<ma-coachmark>). Plain TypeScript, no Lit.

   A mark is a few overlapping pen strokes, after Plamondon's kinematic theory in its
   sigma-lognormal form (as Berio, Leymarie and Plamondon use it for drawing): each stroke aims from
   one virtual target to the next, its speed rises and falls as a lognormal in time, and its
   direction turns along a circular arc as it goes. The pen's path is the sum of the strokes, in
   closed form (erf), so nothing is integrated or smoothed: a tick's vertex is round because the
   up-stroke starts before the down-stroke has stopped, and a stroke starts fast and tails off.

   A person seed fixes the hand (speed, sharpness, overlap, curvature, slant, overshoot, pressure);
   an item seed varies targets and timing within it. Both come from ids through a seeded generator,
   never Math.random, so a record always shows the same mark and no two records match. */

export type Shape = 'tick' | 'loop' | 'strike' | 'under';
/** a box in CSS pixels */
export interface Box { x: number; y: number; width: number; height: number }
/** One stroke: starts at t0 (s), with log-time delay mu and log response time sigma, travels D px
    along a circular arc that sets off in direction theta and turns by delta (radians, y down). */
export interface Lognormal { t0: number; mu: number; sigma: number; D: number; theta: number; delta: number }
/** a point of the pen's path: where (px), when (s), how fast (px/s), and, if given, its pressure (0-1) */
export interface Sample { x: number; y: number; t: number; v: number; p?: number }
/** the pen's path, sampled in time, and how long it takes */
export interface Trace { points: Sample[]; duration: number }
/** A person's way of moving: what a person seed fixes. */
export interface Hand {
  /** log-time delay: lower is quicker */ mu: number;
  /** log response time: lower is a sharper rise and fall */ sigma: number;
  /** when the next stroke starts, as a share of the last one's median time: lower overlaps more, so the joins are rounder */ gap: number;
  /** the arc each stroke turns through, radians: the hand's curvature */ bow: number;
  /** the hand's slant, radians */ slant: number;
  /** how far terminal targets pass the end, 0-1 */ overshoot: number;
  /** the chance of a short lead-in before a tick or strike */ lead: number;
  /** the chance of a flick off the end of a tick */ flick: number;
  /** a loop's turning direction: 1 clockwise on screen, -1 anticlockwise */ turn: 1 | -1;
  /** strokes in a loop: 3 to 5 */ laps: 3 | 4 | 5;
  /** a loop's squareness, as a superellipse exponent (2 is an ellipse) */ square: number;
  /** a tick's shape: where the down-stroke starts (share of the height) and where the vertex is (share of the width) */ drop: number; knee: number;
  /** pressure rising as the pen lands and falling as it lifts, as shares of the mark's time */ rampIn: number; rampOut: number;
  /** how heavy the line is, around 1 */ weight: number;
}
/** where a mark goes: the box it fits, and the half-baseline (px) its gaps and padding scale with */
export interface Fit { box: Box; unit: number }
/** a point of an externally supplied path: x and y as shares of the box (0-1), t in seconds, p a pressure */
export type PathPoint = [x: number, y: number, t?: number, p?: number];

const DEG = Math.PI / 180;
/** A 32-bit hash of a string (FNV-1a). */
export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
/** A seeded generator (mulberry32), warmed up so near seeds part at once: the same seed gives the same numbers. */
export function prng(seed: number): () => number {
  let a = seed >>> 0;
  const next = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  for (let i = 0; i < 4; i++) next();
  return next;
}
/* erf, Abramowitz and Stegun 7.1.26 (error under 1.5e-7) */
export function erf(x: number): number {
  const s = Math.sign(x); x = Math.abs(x);
  const t = 1 / (1 + .3275911 * x);
  return s * (1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - .284496736) * t + .254829592) * t * Math.exp(-x * x));
}

/** The hand a person seed fixes. Any string (a person's id) gives one; the same string, the same hand. */
export function handOf(person: string): Hand {
  const r = prng(hash('hand:' + person)), in_ = (a: number, b: number) => a + (b - a) * r();
  return {
    mu: in_(-2.2, -1.8), sigma: in_(.2, .3), gap: in_(.35, .75), bow: in_(-.2, .2), slant: in_(-9, 7) * DEG,
    overshoot: r(), lead: in_(0, .9), flick: in_(0, .9), turn: r() < .7 ? 1 : -1, laps: (3 + Math.floor(r() * 3)) as 3 | 4 | 5,
    square: in_(2.6, 3.8), drop: in_(.3, .6), knee: in_(.26, .44), rampIn: in_(.05, .1), rampOut: in_(.18, .3), weight: in_(.85, 1.15),
  };
}
/* an item's variation: bell-shaped (the mean of three evens), mostly within ±1/2, never past ±1 */
const varier = (item: string) => { const r = prng(hash('item:' + item)); return { r, n: () => (r() + r() + r()) / 1.5 - 1 }; };

/** The pen's path for a list of strokes from a start point, sampled every dt seconds, in closed form. */
export function trace(strokes: Lognormal[], start: [number, number] = [0, 0], dt = 1 / 240): Trace {
  const end = Math.max(...strokes.map(s => s.t0 + Math.exp(s.mu + 3 * s.sigma)));
  const points: Sample[] = [];
  const n = Math.ceil(end / dt);
  for (let k = 0; k <= n; k++) {
    const t = Math.min(end, k * dt);
    let x = start[0], y = start[1], vx = 0, vy = 0;
    for (const s of strokes) {
      const tt = t - s.t0;
      if (tt <= 0) continue;
      const z = (Math.log(tt) - s.mu) / s.sigma;
      const w = .5 * (1 + erf(z / Math.SQRT2));                                   // share of the stroke done
      const speed = s.D / (s.sigma * Math.sqrt(2 * Math.PI) * tt) * Math.exp(-z * z / 2);
      const phi = s.theta + s.delta * w;                                         // the direction now
      if (Math.abs(s.delta) < 1e-6) { x += s.D * w * Math.cos(s.theta); y += s.D * w * Math.sin(s.theta); }
      else { x += s.D / s.delta * (Math.sin(phi) - Math.sin(s.theta)); y += s.D / s.delta * (Math.cos(s.theta) - Math.cos(phi)); }
      vx += speed * Math.cos(phi); vy += speed * Math.sin(phi);
    }
    points.push({ x, y, t, v: Math.hypot(vx, vy) });
  }
  return { points, duration: end };
}

/* Strokes through a list of targets: each aims from one to the next along an arc turning by its
   delta. The chord fixes the stroke's length and direction, so once every stroke is done the pen is
   exactly on the last target; overlap only rounds the way between. Longer strokes take longer, but
   much less than in proportion (isochrony). */
function through(targets: [number, number][], deltas: number[], hand: Hand, unit: number, n: () => number, t0 = 0, sigma = hand.sigma): Lognormal[] {
  const out: Lognormal[] = [];
  let t = t0;
  for (let i = 1; i < targets.length; i++) {
    const dx = targets[i][0] - targets[i - 1][0], dy = targets[i][1] - targets[i - 1][1], L = Math.hypot(dx, dy);
    const delta = deltas[i - 1], half = delta / 2;
    const D = Math.abs(half) < 1e-6 ? L : L * half / Math.sin(half);
    const mu = hand.mu + .3 * Math.log(Math.max(L, unit * .5) / (unit * 4)) + n() * .04;
    out.push({ t0: t, mu, sigma: sigma + n() * .02, D, theta: Math.atan2(dy, dx) - half, delta });
    t += hand.gap * Math.exp(mu) * (1 + n() * .15);
  }
  return out;
}
const bboxOf = (pts: { x: number; y: number }[]) => pts.reduce((b, p) => ({ x0: Math.min(b.x0, p.x), y0: Math.min(b.y0, p.y), x1: Math.max(b.x1, p.x), y1: Math.max(b.y1, p.y) }), { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity });
/* the speed again, from positions, after a mark is mapped onto its box */
function respeed(points: Sample[]) {
  for (let i = 0; i < points.length; i++) {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
    points[i].v = b.t > a.t ? Math.hypot(b.x - a.x, b.y - a.y) / (b.t - a.t) : 0;
  }
}
/* End correction, for a mark that must land: move the end onto its target by a shear that grows
   smoothly over the last stretch, so the start and the stroke's shape are almost unchanged. */
function land(tr: Trace, target: [number, number], from = .55) {
  const pts = tr.points, last = pts[pts.length - 1], ex = target[0] - last.x, ey = target[1] - last.y;
  let total = 0; const run = [0];
  for (let i = 1; i < pts.length; i++) run.push(total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  pts.forEach((p, i) => { const u = Math.max(0, (run[i] / (total || 1) - from) / (1 - from)), s = u * u * (3 - 2 * u); p.x += ex * s; p.y += ey * s; });
}

/* ── the four marks ── */

/* A tick: a short stroke down and a long one up, two to three times as long, overlapping so the
   vertex rounds; sometimes a lead-in, sometimes a flick off the end. Drawn at unit size, then
   scaled whole (never stretched) into a square as tall as the box, at the box's start. */
function tick({ box, unit }: Fit, hand: Hand, item: string): Trace {
  const { r, n } = varier(item), S = 100, slant = hand.slant + n() * 6 * DEG;
  const kx = (hand.knee + n() * .05) * S, drop = hand.drop + n() * .1;
  const rot = ([x, y]: [number, number]): [number, number] => { const c = Math.cos(slant), s = Math.sin(slant), X = x - kx, Y = y - 96; return [kx + X * c - Y * s, 96 + X * s + Y * c]; };
  const reach = 1 + hand.overshoot * .05 + n() * .06;
  const A = rot([n() * 4, (1 - drop) * S + n() * 6]), K = rot([kx + n() * 3, 96 + n() * 2]), E = rot([kx + (S - kx) * reach + n() * 4, 4 + n() * 5]);
  const strokes = through([A, K, E], [(hand.bow * .5 + n() * .1), hand.bow + n() * .12], hand, S / 4, n);
  if (r() < hand.lead) { const lead: Lognormal = { t0: 0, mu: hand.mu - .8, sigma: .3, D: 9 + r() * 6, theta: -120 * DEG + slant, delta: 130 * DEG }; strokes.forEach(s => (s.t0 += .03)); strokes.unshift(lead); }
  if (r() < hand.flick) { const up = strokes[strokes.length - 1]; strokes.push({ t0: up.t0 + Math.exp(up.mu) * 1.3, mu: hand.mu - .5, sigma: .3, D: 7 + r() * 6, theta: Math.atan2(E[1] - K[1], E[0] - K[0]) - 5 * DEG, delta: 50 * DEG }); }
  const tr = trace(strokes, A);
  /* scale whole into the square: as tall as the box, less three-eighths of the unit above and below */
  const b = bboxOf(tr.points), side = Math.max(unit, box.height - unit * .75), k = side / Math.max(b.y1 - b.y0, (b.x1 - b.x0) / 1.15);
  const x0 = box.x, y0 = box.y + (box.height - (b.y1 - b.y0) * k) / 2;
  for (const p of tr.points) { p.x = x0 + (p.x - b.x0) * k; p.y = y0 + (p.y - b.y0) * k; p.v *= k; }
  return tr;
}
/** how wide a tick in a box this tall is, so a host can make room for it */
export const tickWidth = (height: number, unit: number) => Math.max(unit, height - unit * .75) * 1.15;

/* A loop round a value: three to five strokes round a circle, starting at an angle from the item and
   ending 15-40° past the start, a little outside it, so it overlaps rather than closes. Planned on a
   unit circle, where each stroke is an exact arc, then laid on a superellipse round the box with its
   padding: stretched like this, the pen slows on the tight ends and speeds along the long sides, as
   a hand does (the two-thirds power law), so the speed is measured again after the mapping. */
function loop({ box, unit }: Fit, hand: Hand, item: string, grow = 0): Trace {
  const { n } = varier(item), k = hand.laps, dir = hand.turn;
  const past = (15 + 25 * (hand.overshoot * .6 + (n() + 1) * .2)) * DEG;
  const sweep = 2 * Math.PI + past, a0 = (155 + n() * 20) * DEG;   // on the value's own line, its left end, a little below
  const wobble = n() * .03;                                             // the radius drifts a little through the targets, never per point
  const at = (i: number): [number, number] => { const a = a0 + dir * sweep * i / k, rad = 1 + wobble * Math.sin(Math.PI * i / k); return [rad * Math.cos(a), rad * Math.sin(a)]; };
  const targets = Array.from({ length: k + 1 }, (_, i) => at(i));
  const deltas = Array.from({ length: k }, () => dir * sweep / k * (1 + n() * .06));
  const strokes = through(targets, deltas, { ...hand, mu: hand.mu + .15 }, .5, n, 0, hand.sigma + .02);
  const tr = trace(strokes, targets[0]);
  /* onto the box: a superellipse that clears the box's corners by the padding */
  const e = hand.square + n() * .2, tilt = n() * .015, cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  /* a little room at the ends, then as tall as it must be to clear the box's corners: (w/2a)^e + (h/2b)^e = 1 */
  const ax = box.width / 2 + unit * (.4 + grow), ratio = (box.width / 2 / ax) ** e;
  const by = box.height / 2 / (1 - ratio) ** (1 / e) + unit * (.3 + grow * .5);
  /* the pen drifts outward as it goes round, so the end passes outside the start rather than over it */
  const out = unit * (.3 + (n() + 1) * .15 + hand.overshoot * .15), N = tr.points.length - 1;
  /* where the strokes' overlap cuts inside the circle, widen the whole loop so the cut still clears the box */
  const inner = Math.min(1, ...tr.points.map(p => Math.hypot(p.x, p.y)));
  tr.points.forEach((p, i) => {
    const rad = Math.hypot(p.x, p.y) / inner || 1, c = p.x / rad / inner, s = p.y / rad / inner, d = out * i / N;
    const ex = rad * (ax + d) * Math.sign(c) * Math.abs(c) ** (2 / e), ey = rad * (by + d) * Math.sign(s) * Math.abs(s) ** (2 / e);
    p.x = cx + ex * Math.cos(tilt) - ey * Math.sin(tilt); p.y = cy + ex * Math.sin(tilt) + ey * Math.cos(tilt);
  });
  respeed(tr.points);
  return tr;
}
/* A strike: one stroke (two on a long line) across the text, a little past both ends, rising
   slightly, through the middle of the line so the text still reads; its end lands exactly. */
function strike({ box, unit }: Fit, hand: Hand, item: string): Trace {
  const { n } = varier(item), h = box.height;
  const A: [number, number] = [box.x - unit * (.02 + (n() + 1) * .04), box.y + h * (.58 + n() * .05)];
  const E: [number, number] = [box.x + box.width + unit * (.04 + hand.overshoot * .08), box.y + h * (.5 + n() * .06) + hand.slant * h * .3];
  const pts: [number, number][] = [A];
  if (box.width > unit * 14) pts.push([(A[0] + E[0]) / 2 + n() * unit, (A[1] + E[1]) / 2 + n() * h * .03]);
  pts.push(E);
  const tr = trace(through(pts, pts.slice(1).map(() => (hand.bow + n() * .2) * .3), { ...hand, mu: hand.mu + .2 }, unit, n), A);
  land(tr, E);
  return tr;
}
/* An underline: the same below the box, the whole width and a little past both ends, falling or
   rising a little; its end lands exactly. */
function under({ box, unit }: Fit, hand: Hand, item: string): Trace {
  const { n } = varier(item), y = box.y + box.height;
  const A: [number, number] = [box.x - unit * (.25 + (n() + 1) * .15), y + n() * unit * .1];
  const E: [number, number] = [box.x + box.width + unit * (.15 + hand.overshoot * .35), y - unit * (.1 + n() * .06)];
  const pts: [number, number][] = [A];
  if (box.width > unit * 14) pts.push([(A[0] + E[0]) / 2 + n() * unit, (A[1] + E[1]) / 2 + unit * (.1 + n() * .05)]);
  pts.push(E);
  /* each stroke sags a little (a negative turn, left to right), so the line never rises into the text */
  const tr = trace(through(pts, pts.slice(1).map(() => -(.04 + Math.abs(hand.bow + n() * .1) * .4)), { ...hand, mu: hand.mu + .2 }, unit, n), A);
  land(tr, E);
  return tr;
}

/* keep-out: the loop must not cross the value, the strike must stay in its line, the underline below the text */
function keepsOut(shape: Shape, tr: Trace, { box, unit }: Fit): boolean {
  const pad = unit * .15;
  if (shape === 'loop') return tr.points.every(p => p.x < box.x - pad || p.x > box.x + box.width + pad || p.y < box.y - pad || p.y > box.y + box.height + pad);
  if (shape === 'strike') return tr.points.every(p => p.y > box.y && p.y < box.y + box.height);
  if (shape === 'under') return tr.points.every(p => p.y > box.y + box.height - unit * .4);
  return true;
}
const draw = { tick, loop, strike, under };

/** A mark of a shape, fitted to a box, in a person's hand, varied by an item: the same inputs always
    give the same trace. A mark that crosses its keep-out is drawn again from the next variation of
    the item (and, for a loop, a little wider), so the result is still the same every time. */
export function mark(shape: Shape, fit: Fit, person: string, item: string): Trace {
  const hand = handOf(person);
  let tr = draw[shape](fit, hand, item);
  for (let i = 1; i < 8 && !keepsOut(shape, tr, fit); i++) tr = shape === 'loop' ? loop(fit, hand, `${item}#${i}`, i * .25) : draw[shape](fit, hand, `${item}#${i}`);
  return tr;
}

/** A trace from an externally supplied path (a learned model's, or a recorded gesture's): x and y as
    shares of the box, t in seconds (default 120 points a second), p an optional pressure. */
export function fromPath(path: PathPoint[], { box }: Fit): Trace {
  const points = path.map(([x, y, t, p], i) => ({ x: box.x + x * box.width, y: box.y + y * box.height, t: t ?? i / 120, v: 0, ...(p === undefined ? {} : { p }) }));
  respeed(points);
  return { points, duration: points.length ? points[points.length - 1].t : 0 };
}

/** The pressure at each sample: slow is heavy, fast is light, rising as the pen lands and falling as
    it lifts (the tapers are built in here, as perfect-freehand's own taper thins to nothing). A
    sample's own pressure, if it has one, is used as it is. */
export function pressures(tr: Trace, hand: Pick<Hand, 'rampIn' | 'rampOut'> = { rampIn: .07, rampOut: .24 }): number[] {
  const vs = tr.points.map(p => p.v).sort((a, b) => a - b), vmax = vs[Math.floor(vs.length * .95)] || 1, T = tr.duration || 1;
  return tr.points.map(p => {
    if (p.p !== undefined) return Math.max(0, Math.min(1, p.p));
    const u = p.t / T, ramp = Math.min(1, .35 + .65 * u / hand.rampIn, .25 + .75 * (1 - u) / hand.rampOut);
    return Math.max(0, Math.min(1, (1 - .6 * Math.min(1, p.v / vmax)) * ramp));
  });
}
/** how wide the line is: never under ma's minimum, so the thin ends still show */
export const MIN_WIDTH = 1.5;
export interface InkOptions { /** the widest the line gets, px */ width: number; /** the narrowest, px (at least MIN_WIDTH) */ min?: number; /** the hand's pressure ramps */ hand?: Pick<Hand, 'rampIn' | 'rampOut'> }
/** The mark as an SVG path: perfect-freehand's outline of the centreline, with pressure from the
    model's speed, no simulated pressure and no taper. `upto` draws only the samples up to that time
    (s), for a reveal: an unfinished stroke's end is left open, as a pen still moving. */
export function ink(tr: Trace, { width, min = MIN_WIDTH, hand }: InkOptions, upto = Infinity): string {
  const lo = Math.max(MIN_WIDTH, min), hi = Math.max(lo, width), size = (hi + lo) / 2, thinning = (hi - lo) / (hi + lo);
  const pr = pressures(tr, hand), pts: [number, number, number][] = [];
  tr.points.forEach((p, i) => { if (p.t <= upto) pts.push([p.x, p.y, pr[i]]); });
  if (pts.length < 2) return '';
  const done = upto >= tr.duration;
  const outline = getStroke(pts, { size, thinning, smoothing: .5, streamline: 0, simulatePressure: false, last: done, start: { taper: 0, cap: true }, end: { taper: 0, cap: true } });
  return svgPath(outline);
}
/* an outline polygon as a closed path through its midpoints, with quadratic curves */
function svgPath(o: number[][]): string {
  if (o.length < 4) return '';
  const f = (v: number) => +v.toFixed(2), mid = (a: number[], b: number[]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  let d = `M${f(o[0][0])} ${f(o[0][1])}Q`;
  for (let i = 0; i < o.length; i++) { const a = o[i], b = o[(i + 1) % o.length], m = mid(a, b); d += `${f(a[0])} ${f(a[1])} ${f(m[0])} ${f(m[1])} `; }
  return d.trimEnd() + 'Z';
}
