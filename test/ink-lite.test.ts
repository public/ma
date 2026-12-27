import { expect, fixture, fixtureCleanup, html, waitUntil } from '@open-wc/testing';
import '../src/elements/ma-coachmark.js';
import type { MaCoachmark } from '../src/components/ma-coachmark.js';
import { inkLite } from '../src/ink/lite.js';
import type { InkLite } from '../src/ink/lite.js';
import { inkImage, levelStroke } from '../src/core/ink-renderer.js';
import type { InkFrame, InkKind, InkMark, InkStroke, MaInkRenderer } from '../src/core/ink-renderer.js';
import { mark as handMark, pressures } from '../src/core/hand.js';

/* Light ink (ma/ink/lite), on marks made the way ma makes them: a coachmark's loop from the hand model,
   a band's and a progress stroke's level stroke. No GPU needed: SVG filters draw on the CPU too. Every
   behaviour is checked in both outputs: 'canvas' (pixels) and 'svg' (SVG, rasterised here to check it). */

const COLOURS = { light: { colour: 'rgb(194, 0, 111)', surface: '#fafaf7' }, dark: { colour: 'rgb(255, 124, 200)', surface: '#121217' } };
const OUTPUTS = ['canvas', 'svg'] as const;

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
/** a frame as ma asks for it: its canvas made only when read, as the hook does */
function frameOf(m: InkMark, t = Infinity, settle = 1): InkFrame & { made: () => boolean } {
  let canvas: HTMLCanvasElement | undefined;
  const make = () => {
    if (canvas) return canvas;
    canvas = document.createElement('canvas');
    canvas.width = Math.ceil(m.width * m.dpr); canvas.height = Math.ceil(m.height * m.dpr);
    canvas.getContext('2d')!.setTransform(m.dpr, 0, 0, m.dpr, 0, 0);
    return canvas;
  };
  return {
    t, final: t >= m.duration + settle, signal: new AbortController().signal,
    get canvas() { return make(); }, get context() { return make().getContext('2d')!; },
    made: () => !!canvas,
  };
}
/** SVG drawn into a canvas of the frame's pixel size (through an <img>, as a data: URL) */
async function rasterise(svg: SVGSVGElement | string, m: InkMark) {
  const text = typeof svg === 'string' ? svg : new XMLSerializer().serializeToString(svg);
  const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(text);
  await img.decode();
  const c = document.createElement('canvas');
  c.width = Math.ceil(m.width * m.dpr); c.height = Math.ceil(m.height * m.dpr);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  return c;
}
const isSvg = (v: unknown): v is SVGSVGElement | string => v instanceof SVGSVGElement || (typeof v === 'string' && v.startsWith('<svg'));
/** a frame as pixels: the canvas itself in canvas output; the SVG, checked to be SVG and rasterised, in svg output */
async function draw(r: InkLite, m: InkMark, t = Infinity) {
  const got = await r.frame(m, frameOf(m, t));
  if (r.output === 'canvas') { expect(got).to.be.instanceOf(HTMLCanvasElement); return got as HTMLCanvasElement; }
  expect(isSvg(got), 'SVG').to.be.true;
  return rasterise(got as SVGSVGElement | string, m);
}
/** opaque pixels in a canvas (or in a column range of it, in device px) */
function inked(c: HTMLCanvasElement, from = 0, to = c.width) {
  const d = c.getContext('2d')!.getImageData(from, 0, Math.max(1, to - from), c.height).data;
  let n = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] > 128) n++;
  return n;
}

describe('light ink (ma/ink/lite)', function (this: { timeout(ms: number): void }) {
  /* every test draws marks by decoding SVG pictures (both outputs): seconds each on CI's slower runner,
     where mocha's 2 s timed out tests at random (runs 3459, 3461) */
  this.timeout(15000);
  it('is an ink renderer: frame, release and a timeout; output is canvas unless asked for svg', () => {
    const r: MaInkRenderer = inkLite();
    expect(r.frame).to.be.a('function');
    expect(r.release).to.be.a('function');
    expect(r.timeout).to.be.a('number');
    expect(inkLite().output).to.equal('canvas');
    expect(inkLite({ output: 'svg' }).output).to.equal('svg');
    expect(() => inkLite({ output: 'png' as never })).to.throw(TypeError);
  });

  for (const output of OUTPUTS) describe(`output: ${output}`, () => {
    const lite = () => inkLite({ output });

    it('draws each kind, light and dark, at dpr 1 and 2, at the frame\'s device-pixel size', async () => {
      const r = lite();
      for (const kind of ['stroke', 'band', 'progress'] as const) for (const theme of ['light', 'dark'] as const) for (const dpr of [1, 2]) {
        const m = makeMark(kind, theme, dpr), c = await draw(r, m);
        expect(c.width, `${kind} ${theme} ${dpr}x`).to.equal(Math.ceil(m.width * dpr));
        expect(inked(c), `${kind} ${theme} ${dpr}x`).to.be.greaterThan(20 * dpr * dpr);
      }
    });

    it('is the same for the same mark and seed, and differs for another seed', async () => {
      const a = await draw(lite(), makeMark('band')), b = await draw(lite(), makeMark('band'));
      expect(a.toDataURL()).to.equal(b.toDataURL());
      const c = await draw(lite(), makeMark('band', 'light', 1, { seed: 99 }));
      expect(c.toDataURL()).to.not.equal(a.toDataURL());
    });

    it('comes back through inkImage: a PNG from canvas output, its SVG from svg output', async () => {
      const url = await inkImage(lite(), makeMark('band'));
      expect(url).to.match(output === 'canvas' ? /^url\("data:image\/png/ : /^url\("data:image\/svg\+xml/);
      if (output === 'canvas') expect((await draw(lite(), makeMark('stroke'))).toDataURL()).to.match(/^data:image\/png/);
    });

    it('a reveal shows only what the pen has drawn, and keeps earlier strokes while a later one is drawn', async () => {
      const r = lite();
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
      const r = lite(), m = makeMark('stroke');
      expect(r.settle).to.equal(1);
      const finished = await draw(r, m);
      const lifting = await draw(r, m, m.duration + .05), settledFrame = await draw(r, m, m.duration + .9);
      expect(lifting.toDataURL()).to.not.equal(finished.toDataURL());
      expect(settledFrame.toDataURL()).to.equal(finished.toDataURL());
    });

    it('a reveal frame after the first is answered at once', async () => {
      const r = lite(), m = makeMark('stroke');
      await draw(r, m);
      const got = r.frame(m, frameOf(m, m.duration / 2));
      expect(got).to.be.instanceOf(output === 'canvas' ? HTMLCanvasElement : SVGSVGElement);
    });

    it('answers a frame aborted before its picture is made with nothing, without rejecting', async () => {
      const r = lite(), m = makeMark('stroke'), abort = new AbortController();
      const got = r.frame(m, { ...frameOf(m, 0), signal: abort.signal });
      abort.abort();
      expect(await got).to.equal(null);
    });

    it('with reduced motion, every frame is the finished mark', async () => {
      const r = lite(), m = makeMark('stroke', 'light', 1, { reducedMotion: true });
      const atStart = await draw(r, m, 0), finished = await draw(r, m);
      expect(atStart.toDataURL()).to.equal(finished.toDataURL());
    });

    it('in forced colours, draws a plain line in the system colour, at once; a band becomes a line under its text', async () => {
      const r = lite();
      const plainOf = async (m: InkMark) => {
        const f = frameOf(m), got = r.frame(m, f);
        if (output === 'canvas') { expect(got).to.equal(f.canvas); return f.canvas; }
        expect(typeof got, 'markup, at once').to.equal('string');
        return rasterise(got as string, m);
      };
      for (const kind of ['stroke', 'band'] as const) {
        const c = await plainOf(makeMark(kind, 'light', 1, { forcedColors: true, colour: 'rgb(0, 0, 255)' }));
        const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
        let ink = 0;
        /* every inked pixel, anti-aliased edges included, is the system colour and nothing else */
        for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 0) { ink++; expect(Math.max(d[i], d[i + 1], 255 - d[i + 2]), kind).to.be.below(3); }
        expect(ink, kind).to.be.greaterThan(0);
      }
      /* the band's line lies along the bottom of its box, not over the text */
      const c = await plainOf(makeMark('band', 'light', 1, { forcedColors: true }));
      const top = c.getContext('2d')!.getImageData(0, 0, c.width, 30).data;
      expect(Array.from(top).filter((v, i) => i % 4 === 3 && v > 0)).to.have.length(0);
    });

    it('releases a mark: it is drawn again afresh next time', async () => {
      const r = lite(), m = makeMark('progress');
      await draw(r, m);
      expect(r.timings(m)).to.not.equal(null);
      r.release!(m);
      expect(r.timings(m)).to.equal(null);
    });

    it('reveals each stroke from its own ink: a later stroke that starts on an earlier one shows only once its pen gets there', async () => {
      /* a stem drawn down, then a second stroke that starts on the stem, lingers there (it pools) and leaves to the right */
      const down = Array.from({ length: 41 }, (_, i) => ({ x: 40, y: 10 + i * 2, t: i * .01, v: 200, p: .6 }));
      const right = [...Array.from({ length: 30 }, (_, i) => ({ x: 40, y: 50, t: i * .01, v: 0, p: .9 })),
        ...Array.from({ length: 40 }, (_, i) => ({ x: 40 + i * 3, y: 50, t: .3 + i * .01, v: 300, p: .6 }))];
      const box = (pts: { x: number; y: number }[]) => ({ x: Math.min(...pts.map(p => p.x)), y: Math.min(...pts.map(p => p.y)), width: Math.max(...pts.map(p => p.x)) - Math.min(...pts.map(p => p.x)), height: Math.max(...pts.map(p => p.y)) - Math.min(...pts.map(p => p.y)) });
      const strokes = [
        { points: down, start: 0, duration: .4, width: 8, min: 4, box: box(down) },
        { points: right, start: .9, duration: .69, width: 8, min: 4, box: box(right) },
      ];
      const m = { ...makeMark('stroke'), strokes, duration: 1.6, width: 200, height: 100 };
      const c = await draw(lite(), m, .7);   // the stem is drawn; the second stroke hasn't started
      const d = c.getContext('2d')!;
      const ink = (x: number, y: number) => { const p = d.getImageData(x - 2, y - 2, 5, 5).data; let a = 0; for (let i = 3; i < p.length; i += 4) a += p[i]; return a / (p.length / 4) / 255; };
      const dark = (x: number, y: number) => { const p = d.getImageData(x - 2, y - 2, 5, 5).data; let l = 0, n = 0; for (let i = 0; i < p.length; i += 4) if (p[i + 3] > 200) { l += p[i] + p[i + 1] + p[i + 2]; n++; } return n ? l / n / 3 : 255; };
      expect(ink(40, 30), 'the stem is there').to.be.above(.8);
      // where the second stroke will start, the stem looks as it does elsewhere: no pooled start showing early
      // (with the whole mark's picture behind one mask, the pool showed: 14 levels darker, and spreading past the stem's edge)
      expect(Math.abs(dark(40, 50) - dark(40, 30)), 'no early pool').to.be.below(6);
      expect(ink(44, 50), 'nothing of the pool past the stem').to.be.below(.45);
      expect(ink(60, 50), 'nothing of the second stroke beyond the stem').to.be.below(.05);
    });

    it('shows nothing of a stroke at the instant its pen lands, before it has moved', async () => {
      const a = Array.from({ length: 21 }, (_, i) => ({ x: 20, y: 10 + i * 4, t: i * .01, v: 400, p: .6 }));
      const b = Array.from({ length: 21 }, (_, i) => ({ x: 120, y: 10 + i * 4, t: i * .01, v: 400, p: .6 }));
      const box = (pts: { x: number; y: number }[]) => ({ x: Math.min(...pts.map(p => p.x)), y: Math.min(...pts.map(p => p.y)), width: 1, height: Math.max(...pts.map(p => p.y)) - Math.min(...pts.map(p => p.y)) });
      const m = { ...makeMark('stroke'), strokes: [{ points: a, start: 0, duration: .2, width: 8, min: 4, box: box(a) }, { points: b, start: .5, duration: .2, width: 8, min: 4, box: box(b) }], duration: .7, width: 160, height: 100 };
      const c = await draw(lite(), m, .5);   // the second pen has just landed
      const p = c.getContext('2d')!.getImageData(110, 30, 20, 60).data;
      let n = 0; for (let i = 3; i < p.length; i += 4) if (p[i] > 30) n++;
      expect(n, 'none of the second stroke').to.equal(0);
    });
  });

  it('svg output makes no canvas: not for the picture, the reveal, the wet ink or forced colours', async () => {
    const r = inkLite({ output: 'svg' }), made: string[] = [];
    const real = document.createElement.bind(document);
    document.createElement = ((tag: string, o?: ElementCreationOptions) => { if (tag.toLowerCase() === 'canvas') made.push(tag); return real(tag, o); }) as typeof document.createElement;
    try {
      const first = loopStroke(0), second = loopStroke(first.duration + .1, 180);
      const marks = [makeMark('stroke'), makeMark('stroke', 'dark', 2), makeMark('band'), makeMark('progress'), makeMark('stroke', 'light', 1, { forcedColors: true }),
        makeMark('stroke', 'light', 1, { strokes: [first, second], width: 340, duration: second.start + second.duration })];
      for (const m of marks) for (const t of [0, m.duration * .4, m.duration + .1, Infinity]) {
        const f = frameOf(m, t), got = await r.frame(m, f);
        expect(isSvg(got), `${m.kind} at ${t}`).to.be.true;
        expect(f.made(), 'the frame\'s canvas is never read').to.be.false;
      }
    } finally { document.createElement = real; }
    expect(made).to.have.length(0);
  });

  it('svg and canvas output look the same: finished, mid-reveal and wet, light and dark', async function (this: { timeout(ms: number): void }) {
    /* renders every kind of mark in both outputs, several moments each: seconds on CI's slower runner */
    this.timeout(20000);
    const first = loopStroke(0), second = loopStroke(first.duration + .1, 180);
    const marks = [makeMark('stroke'), makeMark('stroke', 'dark'), makeMark('band'), makeMark('progress', 'dark'),
      makeMark('stroke', 'light', 1, { strokes: [first, second], width: 340, duration: second.start + second.duration })];
    const c = inkLite(), s = inkLite({ output: 'svg' });
    for (const m of marks) for (const t of [m.duration * .5, m.duration + .1, Infinity]) {
      const a = (await draw(c, m, t)).getContext('2d')!, b = (await draw(s, m, t)).getContext('2d')!;
      const W = a.canvas.width, H = a.canvas.height, pa = a.getImageData(0, 0, W, H).data, pb = b.getImageData(0, 0, W, H).data;
      let far = 0, inkedPx = 0;
      for (let i = 0; i < pa.length; i += 4) {
        if (pa[i + 3] > 0) inkedPx++;
        if (Math.max(...[0, 1, 2, 3].map(k => Math.abs(pa[i + k] - pb[i + k]))) > 48) far++;
      }
      /* the same picture: what differs a lot is an edge's anti-aliasing, a small share of the ink */
      expect(far, `${m.kind} ${m.theme} ${m.strokes.length} at ${t}`).to.be.below(inkedPx * .04 + 4);
    }
  });

  it('draws a real coachmark', async () => {
    const el = await fixture<MaCoachmark>(html`<ma-coachmark shape="loop" person="ola" seed="r-1" .renderer=${inkLite()}>#4812</ma-coachmark>`);
    const canvas = el.shadowRoot!.querySelector('canvas')!;
    /* a renderer that throws leaves the canvas hidden */
    await waitUntil(() => !canvas.hidden && inked(canvas) > 0, 'no ink shown', { timeout: 8000 });
    fixtureCleanup();
  });
});
