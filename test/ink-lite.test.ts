import { expect } from '@open-wc/testing';
import { inkLite } from '../src/ink/lite.js';
import { inkImage, levelStroke } from '../src/core/ink-renderer.js';
import type { InkKind, InkMark, InkStroke, MaInkRenderer } from '../src/core/ink-renderer.js';
import { mark as handMark, pressures } from '../src/core/hand.js';

/* Light ink (ma/ink/lite), on marks made the way ma makes them: a coachmark's loop from the hand model,
   a band's and a progress stroke's level stroke. No GPU needed: SVG filters draw on the CPU too. */

const COLOURS = { light: { colour: 'rgb(194, 0, 111)', surface: '#fafaf7' }, dark: { colour: 'rgb(255, 124, 200)', surface: '#121217' } };

function loopStroke(start = 0, dx = 0): InkStroke {
  const box = { x: 14 + dx, y: 10, width: 120, height: 26 };
  const tr = handMark('loop', { box, unit: 13 }, 'sam', 'r-1');
  const pr = pressures(tr);
  return { points: tr.points.map((p, k) => ({ x: p.x, y: p.y, t: p.t, v: p.v, p: pr[k] })), start, duration: tr.duration, width: 3.2, min: 1.5, box };
}
function makeMark(kind: InkKind, theme: 'light' | 'dark' = 'light', dpr = 1, more: Partial<InkMark> = {}): InkMark {
  const strokes = kind === 'stroke' ? [loopStroke()]
    : kind === 'band' ? [levelStroke({ x: 8, y: 10, width: 220, height: 30 }, 'band-1', 0)]
    : [levelStroke({ x: 4, y: 4, width: 200, height: 5 }, 'progress-1', 0, .9)];
  const duration = Math.max(...strokes.map(s => s.start + s.duration));
  return {
    element: document.body, kind, shape: kind === 'stroke' ? 'loop' : undefined, tone: 'check', ...COLOURS[theme],
    strokes, duration, width: 240, height: kind === 'stroke' ? 64 : 50, dpr, theme,
    reducedMotion: false, forcedColors: false, seed: 1234, ...more,
  };
}
function frameOf(m: InkMark, t = Infinity, settle = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(m.width * m.dpr); canvas.height = Math.ceil(m.height * m.dpr);
  const context = canvas.getContext('2d')!;
  context.setTransform(m.dpr, 0, 0, m.dpr, 0, 0);
  return { t, final: t >= m.duration + settle, canvas, context, signal: new AbortController().signal };
}
async function draw(r: MaInkRenderer, m: InkMark, t = Infinity) {
  const px = await r.frame(m, frameOf(m, t));
  expect(px).to.be.instanceOf(HTMLCanvasElement);
  return px as HTMLCanvasElement;
}
/** opaque pixels in a canvas (or in a column range of it, in device px) */
function inked(c: HTMLCanvasElement, from = 0, to = c.width) {
  const d = c.getContext('2d')!.getImageData(from, 0, Math.max(1, to - from), c.height).data;
  let n = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] > 128) n++;
  return n;
}

describe('light ink (ma/ink/lite)', () => {
  it('is an ink renderer: frame, release and a timeout', () => {
    const r: MaInkRenderer = inkLite();
    expect(r.frame).to.be.a('function');
    expect(r.release).to.be.a('function');
    expect(r.timeout).to.be.a('number');
  });

  it('draws each kind, light and dark, at dpr 1 and 2, at the frame\'s device-pixel size', async () => {
    const r = inkLite();
    for (const kind of ['stroke', 'band', 'progress'] as const) for (const theme of ['light', 'dark'] as const) for (const dpr of [1, 2]) {
      const m = makeMark(kind, theme, dpr), c = await draw(r, m);
      expect(c.width, `${kind} ${theme} ${dpr}x`).to.equal(Math.ceil(m.width * dpr));
      expect(inked(c), `${kind} ${theme} ${dpr}x`).to.be.greaterThan(20 * dpr * dpr);
    }
  });

  it('is the same for the same mark and seed, and differs for another seed', async () => {
    const a = await draw(inkLite(), makeMark('band')), b = await draw(inkLite(), makeMark('band'));
    expect(a.toDataURL()).to.equal(b.toDataURL());
    const c = await draw(inkLite(), makeMark('band', 'light', 1, { seed: 99 }));
    expect(c.toDataURL()).to.not.equal(a.toDataURL());
  });

  it('leaves the canvas readable: toDataURL works, and a band comes back through inkImage', async () => {
    const c = await draw(inkLite(), makeMark('stroke'));
    expect(c.toDataURL()).to.match(/^data:image\/png/);
    const url = await inkImage(inkLite(), makeMark('band'));
    expect(url).to.match(/^url\("data:image\/png/);
  });

  it('a reveal shows only what the pen has drawn, and keeps earlier strokes while a later one is drawn', async () => {
    const r = inkLite();
    const first = loopStroke(0), second = loopStroke(first.duration + .1, 180);
    const m = makeMark('stroke', 'light', 1, { strokes: [first, second], width: 340, duration: second.start + second.duration });
    const whole = await draw(r, m);
    const early = await draw(r, m, first.duration * .3);
    expect(inked(early)).to.be.greaterThan(0);
    expect(inked(early)).to.be.lessThan(inked(whole) * .4);
    /* part way through the second stroke: the first is all there, the second only begun */
    const later = await draw(r, m, second.start + second.duration * .3);
    expect(inked(later, 0, 165)).to.be.closeTo(inked(whole, 0, 165), inked(whole, 0, 165) * .05);
    expect(inked(later, 175)).to.be.lessThan(inked(whole, 175) * .6);
    expect(inked(later, 175)).to.be.greaterThan(0);
  });

  it('settles: wet just after the pen lifts, then the frame at duration + settle is the finished mark', async () => {
    const r = inkLite(), m = makeMark('stroke');
    expect(r.settle).to.equal(1);
    const finished = await draw(r, m);
    const lifting = await draw(r, m, m.duration + .05), settledFrame = await draw(r, m, m.duration + .9);
    expect(lifting.toDataURL()).to.not.equal(finished.toDataURL());
    expect(settledFrame.toDataURL()).to.equal(finished.toDataURL());
  });

  it('a reveal frame after the first is answered at once', async () => {
    const r = inkLite(), m = makeMark('stroke');
    await draw(r, m);
    const got = r.frame(m, frameOf(m, m.duration / 2));
    expect(got).to.be.instanceOf(HTMLCanvasElement);
  });

  it('with reduced motion, every frame is the finished mark', async () => {
    const r = inkLite(), m = makeMark('stroke', 'light', 1, { reducedMotion: true });
    const atStart = await draw(r, m, 0), finished = await draw(r, m);
    expect(atStart.toDataURL()).to.equal(finished.toDataURL());
  });

  it('in forced colours, draws a plain line in the system colour, at once; a band becomes a line under its text', async () => {
    const r = inkLite();
    for (const kind of ['stroke', 'band'] as const) {
      const m = makeMark(kind, 'light', 1, { forcedColors: true, colour: 'rgb(0, 0, 255)' }), f = frameOf(m);
      const got = r.frame(m, f);
      expect(got, kind).to.equal(f.canvas);
      const d = f.context.getImageData(0, 0, f.canvas.width, f.canvas.height).data;
      let ink = 0;
      /* every inked pixel, anti-aliased edges included, is the system colour and nothing else */
      for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 0) { ink++; expect(Math.max(d[i], d[i + 1], 255 - d[i + 2]), kind).to.be.below(3); }
      expect(ink, kind).to.be.greaterThan(0);
    }
    /* the band's line lies along the bottom of its box, not over the text */
    const m = makeMark('band', 'light', 1, { forcedColors: true }), f = frameOf(m);
    r.frame(m, f);
    const top = f.context.getImageData(0, 0, f.canvas.width, 30).data;
    expect(Array.from(top).filter((v, i) => i % 4 === 3 && v > 0)).to.have.length(0);
  });

  it('releases a mark: it is drawn again afresh next time', async () => {
    const r = inkLite(), m = makeMark('progress');
    await draw(r, m);
    expect(r.timings(m)).to.not.equal(null);
    r.release!(m);
    expect(r.timings(m)).to.equal(null);
  });
});
