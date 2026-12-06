import { expect } from '@open-wc/testing';
import { mark, trace, handOf, hash, prng, ink, pressures, fromPath, tickWidth, MIN_WIDTH } from '../src/core/hand.js';
import type { Lognormal, Shape, Box } from '../src/core/hand.js';

const unit = 13;
const people = ['sam', 'kim', 'ola'];
const items = Array.from({ length: 30 }, (_, i) => `run-${4800 + i}`);
const boxes: Box[] = [{ x: 0, y: 0, width: 40, height: 26 }, { x: 10, y: 5, width: 160, height: 26 }, { x: 0, y: 0, width: 420, height: 52 }];

describe('hand: the model', () => {
  it('the closed form is the integral of the strokes\' velocities', () => {
    const strokes: Lognormal[] = [
      { t0: 0, mu: -2, sigma: .25, D: 40, theta: 1, delta: .6 },
      { t0: .07, mu: -1.8, sigma: .28, D: 90, theta: -1, delta: -.3 },
      { t0: .15, mu: -2.2, sigma: .3, D: 10, theta: 2, delta: 0 },
    ];
    const tr = trace(strokes, [5, 7], 1 / 240);
    /* integrate the speed along each stroke's turning direction, finely */
    const cdf = (z: number) => { let s = 0; const n = 400, a = -8; for (let i = 0; i < n; i++) { const x = a + (z - a) * (i + .5) / n; s += Math.exp(-x * x / 2); } return s * (z - a) / n / Math.sqrt(2 * Math.PI); };
    let x = 5, y = 7; const dt = 1 / 24000;
    for (let t = dt / 2; t < tr.duration; t += dt) for (const s of strokes) {
      const tt = t - s.t0; if (tt <= 0) continue;
      const z = (Math.log(tt) - s.mu) / s.sigma, v = s.D / (s.sigma * Math.sqrt(2 * Math.PI) * tt) * Math.exp(-z * z / 2), phi = s.theta + s.delta * cdf(z);
      x += v * Math.cos(phi) * dt; y += v * Math.sin(phi) * dt;
    }
    const end = tr.points[tr.points.length - 1];
    expect(end.x).to.be.closeTo(x, .05); expect(end.y).to.be.closeTo(y, .05);
    /* and a stroke's chord: once done, the pen is D·sin(δ/2)/(δ/2) away, at θ+δ/2 */
    const one = trace([{ t0: 0, mu: -2, sigma: .2, D: 100, theta: 0, delta: 1 }]).points.at(-1)!;
    expect(Math.hypot(one.x, one.y)).to.be.closeTo(100 * Math.sin(.5) / .5, .2);
    expect(Math.atan2(one.y, one.x)).to.be.closeTo(.5, .01);
  });
  it('a stroke starts fast and tails off: its speed peaks early', () => {
    const tr = trace([{ t0: 0, mu: -2, sigma: .3, D: 100, theta: 0, delta: 0 }]);
    const peak = tr.points.reduce((a, p) => (p.v > a.v ? p : a));
    expect(peak.t / tr.duration).to.be.below(.4);
  });
});

describe('hand: seeds', () => {
  it('ids hash to seeds, and a seed always gives the same numbers', () => {
    expect(hash('sam')).to.equal(hash('sam')); expect(hash('sam')).to.not.equal(hash('kim'));
    const a = prng(7), b = prng(7);
    expect([a(), a(), a()]).to.deep.equal([b(), b(), b()]);
  });
  it('never calls Math.random', () => {
    const real = Math.random;
    Math.random = () => { throw new Error('Math.random'); };
    try { for (const s of ['tick', 'loop', 'strike', 'under'] as Shape[]) ink(mark(s, { box: boxes[1], unit }, 'sam', 'x'), { width: 3 }); }
    finally { Math.random = real; }
  });
  it('the same person and item draw the same mark; another item or person draws another', () => {
    for (const s of ['tick', 'loop', 'strike', 'under'] as Shape[]) {
      const d = (p: string, i: string) => ink(mark(s, { box: boxes[1], unit }, p, i), { width: 3 });
      expect(d('sam', 'a'), s).to.equal(d('sam', 'a'));
      expect(d('sam', 'a'), s).to.not.equal(d('sam', 'b'));
      expect(d('sam', 'a'), s).to.not.equal(d('kim', 'a'));
    }
  });
  it('a person seed fixes a hand: one hand for one person, a different one for another', () => {
    expect(handOf('sam')).to.deep.equal(handOf('sam'));
    expect(handOf('sam')).to.not.deep.equal(handOf('kim'));
  });
});

describe('hand: fitted to the target', () => {
  const each = (fn: (shape: Shape, box: Box, p: string, i: string) => void, shapes: Shape[]) => { for (const s of shapes) for (const b of boxes) for (const p of people) for (const i of items) fn(s, b, p, i); };
  it('a loop never crosses the value it frames, and goes all the way round', () => {
    each((s, box, p, i) => {
      const tr = mark('loop', { box, unit }, p, i);
      for (const q of tr.points) expect(q.x < box.x || q.x > box.x + box.width || q.y < box.y || q.y > box.y + box.height, `${p} ${i} ${JSON.stringify(box)}`).to.be.true;
      const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
      let turned = 0;
      for (let k = 1; k < tr.points.length; k++) { let d = Math.atan2(tr.points[k].y - cy, tr.points[k].x - cx) - Math.atan2(tr.points[k - 1].y - cy, tr.points[k - 1].x - cx); d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; turned += d; }
      expect(Math.abs(turned) / Math.PI * 180).to.be.within(362, 540);
    }, ['loop']);
  });
  it('a strike stays in its line and its end lands just past the text; an underline sits under its box and lands too', () => {
    each((s, box, p, i) => {
      const tr = mark(s, { box, unit }, p, i), end = tr.points.at(-1)!, start = tr.points[0];
      expect(end.x - (box.x + box.width), `${s} end`).to.be.within(0, unit * .75);
      expect(box.x - start.x, `${s} start`).to.be.within(0, unit * .7);
      for (const q of tr.points) {
        if (s === 'strike') expect(q.y).to.be.within(box.y, box.y + box.height);
        else expect(q.y).to.be.above(box.y + box.height - unit * .4);
      }
    }, ['strike', 'under']);
  });
  it('a tick stands in a square as tall as its target, and no wider than tickWidth()', () => {
    each((s, box, p, i) => {
      const b = { x: 0, y: box.y, width: tickWidth(box.height, unit), height: box.height };
      const tr = mark('tick', { box: b, unit }, p, i);
      for (const q of tr.points) { expect(q.y).to.be.within(b.y - .01, b.y + b.height + .01); expect(q.x).to.be.within(-.01, b.width + .01); }
    }, ['tick']);
  });
});

describe('hand: ink', () => {
  it('pressure follows speed (slow is heavier) and stays between 0 and 1', () => {
    const tr = mark('under', { box: boxes[2], unit }, 'sam', 'x'), p = pressures(tr);
    for (const v of p) expect(v).to.be.within(0, 1);
    const mid = tr.points.map((q, i) => [q.v, p[i]] as const).slice(tr.points.length * .3, tr.points.length * .7);
    const fast = mid.reduce((a, b) => (b[0] > a[0] ? b : a)), slow = mid.reduce((a, b) => (b[0] < a[0] ? b : a));
    expect(slow[1]).to.be.above(fast[1]);
  });
  it('the line is never thinner than ma\'s minimum, even at the ends', () => {
    const tr = mark('strike', { box: boxes[1], unit }, 'kim', 'x');
    const d = ink(tr, { width: 3 });
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path'); path.setAttribute('d', d);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.append(path); document.body.append(svg);
    /* walk the centreline: the outline must hold a disc of the minimum width round each point */
    const r = MIN_WIDTH / 2 - .05;
    try {
      for (const q of tr.points.filter((_, i) => i % 6 === 0)) for (const a of [0, Math.PI / 2, Math.PI, 3 * Math.PI / 2]) {
        const pt = svg.createSVGPoint(); pt.x = q.x + r * Math.cos(a); pt.y = q.y + r * Math.sin(a);
        expect(path.isPointInFill(pt), `at ${q.x.toFixed(1)},${q.y.toFixed(1)}`).to.be.true;
      }
    } finally { svg.remove(); }
  });
  it('a reveal draws a prefix: up to a time, less of the mark', () => {
    const tr = mark('loop', { box: boxes[1], unit }, 'ola', 'x');
    expect(ink(tr, { width: 3 }, tr.duration / 3).length).to.be.below(ink(tr, { width: 3 }).length);
    expect(ink(tr, { width: 3 }, 0)).to.equal('');
  });
  it('takes a path from outside (a learned model\'s) in shares of the box', () => {
    const tr = fromPath([[0, 0, 0], [.5, 1, .1], [1, 0, .2, .9]], { box: { x: 10, y: 20, width: 100, height: 40 }, unit });
    expect(tr.points.map(p => [p.x, p.y])).to.deep.equal([[10, 20], [60, 60], [110, 20]]);
    expect(tr.duration).to.equal(.2);
    expect(pressures(tr)[2]).to.equal(.9);
    expect(ink(tr, { width: 3 })).to.match(/^M.*Z$/);
  });
});
