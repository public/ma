import { fixture, html, expect, nextFrame, oneEvent } from '@open-wc/testing';
import { emulateMedia } from '@web/test-runner-commands';
import '../src/elements/ma-coachmark.js';
import '../src/elements/ma-mark.js';
import '../src/elements/ma-row.js';
import type { MaCoachmark } from '../src/components/ma-coachmark.js';
import type { MaMark } from '../src/components/ma-mark.js';
import { setInkRenderer, inkRenderer, settleOf, inkImage } from '../src/core/ink-renderer.js';
import { fake, solid, inked, markOf } from './ink.js';
import type { Fake } from './ink.js';
import type { InkMark, InkFrame } from '../src/core/ink-renderer.js';

const settled = async (el: MaCoachmark) => { await el.updateComplete; await nextFrame(); await nextFrame(); };
const canvasOf = (el: Element) => el.shadowRoot!.querySelector('canvas')!;
const later = <T>(ms: number, v: T) => new Promise<T>(done => setTimeout(() => done(v), ms));
/* Observe the renderer itself instead of guessing when a layout or transition will reach it. */
async function nextInk(r: Fake, change: () => void) {
  const frame = r.frame;
  try {
    const seen = new Promise<void>(resolve => {
      r.frame = (m, f) => { const result = frame(m, f); resolve(); return result; };
    });
    change(); await seen;
  } finally { r.frame = frame; }
}
/* matchMedia, with forced colours reported on: the test browser's emulation does not reach it */
function forcing<T>(run: () => Promise<T>): Promise<T> {
  const real = window.matchMedia;
  window.matchMedia = ((q: string) => q.includes('forced-colors: active') ? { matches: true, media: q, addEventListener() {}, removeEventListener() {} } : real.call(window, q)) as typeof matchMedia;
  return run().finally(() => { window.matchMedia = real; });
}
/** an SVG answer: the centreline up to t as a path, in the mark's colour; markup, or an element */
const svgOf = (m: InkMark, t: number) => `<svg xmlns="http://www.w3.org/2000/svg" width="${m.width}" height="${m.height}" viewBox="0 0 ${m.width} ${m.height}">${m.strokes.map(s => {
  const pts = s.points.filter(p => p.t <= t - s.start);
  return pts.length < 2 ? '' : `<path fill="none" stroke="${m.colour}" stroke-width="${s.width}" stroke-linecap="round" d="M${pts.map(p => `${p.x} ${p.y}`).join('L')}"/>`;
}).join('')}</svg>`;
const svgElementOf = (m: InkMark, t: number) => new DOMParser().parseFromString(svgOf(m, t), 'image/svg+xml').documentElement as unknown as SVGSVGElement;
const failing = [
  ['throws', () => { throw new Error('no'); }],
  ['rejects', () => Promise.reject(new Error('no'))],
  ['returns nothing usable', () => undefined],
] as const;

describe('ink renderer: ma-coachmark', () => {
  afterEach(() => setInkRenderer(null));

  it('with no renderer, ma draws nothing: the canvas stays hidden and the words stay', async () => {
    let drawn = 0;
    const p = await fixture(html`<p @ma-drawn=${() => drawn++}>Migration <ma-coachmark shape="loop" person="sam" seed="r-1">#4812</ma-coachmark></p>`);
    const el = p.querySelector('ma-coachmark')!;
    await settled(el);
    expect(inkRenderer()).to.equal(null);
    expect(canvasOf(el).hidden).to.be.true;
    expect(el.shadowRoot!.querySelector('svg')).to.equal(null);
    expect(p.textContent).to.contain('#4812');
    /* the clock still runs: draw() resolves and ma-drawn fires */
    await el.draw();
    expect(drawn).to.equal(1);
  });

  it('gives the renderer the mark: centreline in time with pressure, plan, box, colour, frame, dpr, theme, seed', async () => {
    const r = fake();
    const w = await fixture(html`<p class="ma-dark" style="background: var(--ma-bg)"><ma-coachmark shape="loop" person="sam" seed="r-1" .renderer=${r}>#4812</ma-coachmark></p>`);
    const el = w.querySelector('ma-coachmark')!;
    await settled(el);
    const m = r.marks.at(-1)!;
    expect(m.kind).to.equal('stroke'); expect(m.shape).to.equal('loop'); expect(m.tone).to.equal('check'); expect(m.theme).to.equal('dark');
    expect(m.colour).to.equal(getComputedStyle(canvasOf(el)).color);
    expect(m.dpr).to.equal(devicePixelRatio); expect(m.element).to.equal(el);
    expect(m.reducedMotion).to.be.false; expect(m.forcedColors).to.be.false;
    expect(m.strokes).to.have.length(1);
    const s = m.strokes[0];
    expect(s.points.length).to.be.above(20);
    expect(s.plan!.strokes.length).to.be.at.least(3);
    for (const p of s.points) { expect(p.p).to.be.within(0, 1); expect(p.x).to.be.within(0, m.width); expect(p.y).to.be.within(0, m.height); }
    expect(s.points.at(-1)!.t).to.be.closeTo(s.duration, 1e-9);
    expect(m.duration).to.equal(s.duration);
    /* the loop clears its box, in the frame's pixels */
    expect(s.box.x).to.be.above(0); expect(s.box.x + s.box.width).to.be.below(m.width);
    /* the same ids, the same seed */
    const r2 = fake();
    const again = await fixture<MaCoachmark>(html`<ma-coachmark shape="loop" person="sam" seed="r-1" .renderer=${r2}>#4812</ma-coachmark>`);
    await settled(again);
    expect(r2.marks[0].seed).to.equal(m.seed);
  });

  it('a still mark asks for the finished frame only and shows its pixels', async () => {
    const r = fake();
    const el = await fixture<MaCoachmark>(html`<ma-coachmark shape="loop" seed="x" .renderer=${r}>#4812</ma-coachmark>`);
    await settled(el);
    expect(r.frames.length).to.be.at.least(1);
    expect(r.frames.every(f => f.final)).to.be.true;
    const c = canvasOf(el);
    expect(c.hidden).to.be.false; expect(inked(c)).to.be.true;
    expect(c.width).to.equal(Math.ceil(r.marks.at(-1)!.width * devicePixelRatio));
    expect(c.getAttribute('aria-hidden')).to.equal('true');
    expect(getComputedStyle(c).pointerEvents).to.equal('none');
  });

  for (const [form, answer] of [['markup', svgOf], ['an element', svgElementOf]] as const) {
    it(`a renderer that answers with SVG (${form}): shown in the canvas's place, the same box, aria-hidden; no canvas made`, async () => {
      const made: string[] = [], real = document.createElement.bind(document);
      const r = fake((m, f) => answer(m, f.t));
      const el = await fixture<MaCoachmark>(html`<ma-coachmark shape="loop" seed="x" .renderer=${r}>#4812</ma-coachmark>`);
      document.createElement = ((tag: string, o?: ElementCreationOptions) => { if (tag.toLowerCase() === 'canvas') made.push(tag); return real(tag, o); }) as typeof document.createElement;
      try { await settled(el); await el.draw(); await settled(el); } finally { document.createElement = real; }
      expect(made, 'the frame\'s canvas is made only when a renderer reads it').to.have.length(0);
      const svg = el.shadowRoot!.querySelector<SVGSVGElement>('svg.ink')!, c = canvasOf(el), m = r.marks.at(-1)!;
      expect(svg).to.not.equal(null);
      expect(c.hidden, 'the canvas is hidden while SVG shows').to.be.true;
      expect(svg.hasAttribute('hidden')).to.be.false;
      expect(svg.getAttribute('part')).to.equal('ink'); expect(svg.getAttribute('aria-hidden')).to.equal('true');
      expect(svg.previousElementSibling, 'in the canvas\'s place').to.equal(c);
      const box = svg.getBoundingClientRect(), host = el.getBoundingClientRect();
      expect(box.width).to.be.closeTo(m.width, .5); expect(box.height).to.be.closeTo(m.height, .5);
      expect(getComputedStyle(svg).position).to.equal('absolute'); expect(getComputedStyle(svg).pointerEvents).to.equal('none');
      expect(box.left - host.left).to.be.closeTo(parseFloat(svg.style.left), .5);
      expect(svg.querySelectorAll('path').length).to.be.at.least(1);
      expect(el.shadowRoot!.querySelectorAll('svg.ink')).to.have.length(1);
    });
  }

  it('a renderer that keeps one SVG element for a mark: it is placed once and replaces the last; pixels after it hide it; a failure hides it', async () => {
    const one = new Map<InkMark, SVGSVGElement>();
    let mode: 'svg' | 'pixels' | 'fail' = 'svg';
    const r = fake((m, f) => {
      if (mode === 'fail') return undefined;
      if (mode === 'pixels') { solid(f.context, m, f.t); return f.canvas; }
      const el = one.get(m) ?? svgElementOf(m, Infinity); one.set(m, el); return el;
    });
    const el = await fixture<MaCoachmark>(html`<ma-coachmark shape="tick" seed="x" .renderer=${r}></ma-coachmark>`);
    await settled(el);
    await onFakeFrames(async frame => {
      const done = el.draw();
      for (let i = 0; i < 20; i++) await frame(100);
      await done;
    });
    /* every frame of the reveal answered the mark's one element: it is the one shown, and the only one */
    expect(r.frames.filter(f => f.mark === r.marks.at(-1)).length).to.be.above(2);
    expect(el.shadowRoot!.querySelectorAll('svg.ink')).to.have.length(1);
    expect(el.shadowRoot!.querySelector('svg.ink')).to.equal(one.get(r.marks.at(-1)!));
    /* a new seed draws again: the canvas is read once the reveal is over, since two frames into it
       may be no time at all on ma's clock, with nothing yet to see */
    const drawn = oneEvent(el, 'ma-drawn');
    mode = 'pixels'; el.seed = 'y'; await drawn;
    expect(canvasOf(el).hidden).to.be.false; expect(inked(canvasOf(el))).to.be.true;
    expect(el.shadowRoot!.querySelector('svg.ink')!.hasAttribute('hidden')).to.be.true;
    mode = 'svg'; el.seed = 'z'; await settled(el);
    mode = 'fail'; el.seed = 'w'; await settled(el);
    expect(canvasOf(el).hidden).to.be.true;
    expect([...el.shadowRoot!.querySelectorAll('svg.ink')].every(s => s.hasAttribute('hidden'))).to.be.true;
  });

  it('draw() asks for frames along the reveal on ma\'s clock, then the finished one; ma-drawn fires', async () => {
    const r = fake();
    const el = await fixture<MaCoachmark>(html`<ma-coachmark shape="strike" person="kim" seed="t" .renderer=${r}>tok-rt-7f3a</ma-coachmark>`);
    await settled(el);
    r.frames.length = 0;
    await onFakeFrames(async frame => {
      const ev = oneEvent(el, 'ma-drawn'), done = el.draw();
      for (let i = 0; i < 20; i++) await frame(100);
      await done; await ev;
    });
    const ts = r.frames.map(f => f.t);
    expect(ts.length).to.be.at.least(4);
    expect(ts[0]).to.equal(0);
    for (let i = 1; i < ts.length; i++) expect(ts[i]).to.be.at.least(ts[i - 1]);
    expect(r.frames.at(-1)!.final).to.be.true;
    expect(r.frames.slice(1, -1).some(f => !f.final)).to.be.true;
    expect(canvasOf(el).hidden).to.be.false;
  });

  it('a frame that began before the reveal did asks for t = 0, never less', async () => {
    const r = fake();
    const el = await fixture<MaCoachmark>(html`<ma-coachmark shape="strike" person="kim" seed="t" .renderer=${r}>tok-rt-7f3a</ma-coachmark>`);
    await settled(el);
    r.frames.length = 0;
    /* A stale frame timestamp must never drive the reveal below zero. */
    await onFakeFrames(async frame => {
      const done = el.draw();
      await frame(0, -100);
      for (let i = 0; i < 20; i++) await frame(100);
      await done;
    });
    const ts = r.frames.map(f => f.t);
    for (let i = 0; i < ts.length; i++) expect(ts[i]).to.be.at.least(i ? ts[i - 1] : 0);
  });

  it('a renderer that settles is asked for frames past the pen\'s end, until duration + settle, and final only then', async () => {
    const r = fake(); r.settle = .3;
    const el = await fixture<MaCoachmark>(html`<ma-coachmark shape="strike" person="kim" seed="t" .renderer=${r}>tok-rt-7f3a</ma-coachmark>`);
    await settled(el);
    r.frames.length = 0;
    await onFakeFrames(async frame => {
      const ev = oneEvent(el, 'ma-drawn'), done = el.draw();
      for (let i = 0; i < 30; i++) await frame(50);
      await done; await ev;
    });
    const duration = r.marks.at(-1)!.duration;
    /* frames while it settles: past the duration, not final */
    expect(r.frames.some(f => f.t > duration && f.t < duration + .3 && !f.final)).to.be.true;
    expect(r.frames.filter(f => f.final).every(f => f.t >= duration + .3)).to.be.true;
    expect(r.frames.at(-1)!.final).to.be.true;
  });

  it('settle is read from 0 to 2 s: none, negative or not a number is 0, more is 2', () => {
    expect(settleOf(undefined)).to.equal(0); expect(settleOf(null)).to.equal(0);
    expect(settleOf({ frame: () => document.createElement('canvas') })).to.equal(0);
    expect(settleOf({ frame: () => document.createElement('canvas'), settle: -1 })).to.equal(0);
    expect(settleOf({ frame: () => document.createElement('canvas'), settle: Number.NaN })).to.equal(0);
    expect(settleOf({ frame: () => document.createElement('canvas'), settle: 9 })).to.equal(2);
  });

  it('an asynchronous renderer: one frame at a time, the latest wanted next, late pixels from an old fit dropped', async () => {
    const asked: { mark: InkMark; f: InkFrame; answer: (colour: string) => void }[] = [];
    const r = fake((mark, f) => new Promise(resolve => asked.push({ mark, f, answer: colour => {
      f.context.fillStyle = colour; f.context.fillRect(0, 0, mark.width, mark.height); resolve(f.canvas);
    } })));
    const el = await fixture<MaCoachmark>(html`<ma-coachmark shape="under" seed="a" .renderer=${fake()}>runner-3 is back</ma-coachmark>`);
    await settled(el);
    await onFakeFrames(async frame => {
      el.renderer = r; await el.updateComplete;
      asked.at(-1)!.answer('black'); await frame(0);
      asked.length = 0;
      void el.draw();
      const first = asked.at(-1)!;
      await frame(10); await frame(10);
      expect(asked.length, 'one renderer request while two later frames are wanted').to.equal(1);
      first.answer('black'); await frame(0);
      expect(asked.length, 'one latest request follows the answer').to.equal(2);
      const old = asked[1];
      expect(old.f.t, 'latest wanted time, not first queued time').to.be.closeTo(.02, .001);
      expect(old.f.signal.aborted).to.be.false;
      el.seed = 'b'; await el.updateComplete;
      expect(old.f.signal.aborted, 'refit aborts old request').to.be.true;
      expect(r.released).to.include(old.mark);
      const fresh = asked.at(-1)!;
      expect(fresh.mark).to.not.equal(old.mark);
      fresh.answer('blue'); await frame(0);
      const canvas = canvasOf(el), pixel = [...canvas.getContext('2d')!.getImageData(0, 0, 1, 1).data];
      expect(pixel).to.deep.equal([0, 0, 255, 255]);
      old.answer('red'); await frame(0);
      expect([...canvas.getContext('2d')!.getImageData(0, 0, 1, 1).data], 'late old pixels cannot replace the new fit').to.deep.equal(pixel);
      el.remove();
    });
  });

  for (const [name, answer] of failing) {
    it(`a renderer that ${name}: the mark shows nothing, and the clock still runs`, async () => {
      const el = await fixture<MaCoachmark>(html`<ma-coachmark shape="loop" person="ola" seed="r-9" .renderer=${fake(answer)}>#4812</ma-coachmark>`);
      await settled(el); await nextFrame();
      expect(canvasOf(el).hidden).to.be.true;
      const ev = oneEvent(el, 'ma-drawn');
      await el.draw(); await ev;
    });
  }

  it('a renderer that fails mid-reveal is asked only for the finished frame after; ma-drawn still fires on time', async () => {
    let n = 0;
    const r = fake((m, f) => { if (++n > 3 && !f.final) throw new Error('a slow frame'); solid(f.context, m, f.t); return f.canvas; });
    const el = await fixture<MaCoachmark>(html`<ma-coachmark shape="loop" person="ola" seed="r-1" .renderer=${r}>#4812</ma-coachmark>`);
    await settled(el);
    await onFakeFrames(async frame => {
      const ev = oneEvent(el, 'ma-drawn'), done = el.draw();
      for (let i = 0; i < 20; i++) await frame(100);
      await done; await ev;
    });
    expect(r.frames.length).to.equal(5);
    expect(r.frames.at(-1)!.final).to.be.true;
    expect(canvasOf(el).hidden).to.be.false;
  });

  it('a frame that takes longer than the renderer\'s timeout: the mark shows nothing', async () => {
    let hang = false, hung: AbortSignal | undefined;
    const r = fake((m, f) => hang ? (hung = f.signal, new Promise(() => {})) : later(0, undefined).then(() => { solid(f.context, m, f.t); return f.canvas; }), 40);
    const initial = fake();
    const el = await fixture<MaCoachmark>(html`<ma-coachmark shape="under" seed="a" .renderer=${initial}>runner-3 is back</ma-coachmark>`);
    await settled(el);
    await onFakeClock(async tick => {
      const warm = Promise.resolve(inkImage(r, initial.marks[0]));
      await tick(0); expect(await warm).to.contain('data:image/png');
      hang = true; r.frames.length = 0; el.renderer = r;
      await el.updateComplete;
      expect(hung).to.exist; expect(hung!.aborted).to.be.false;
      await tick(90);
      expect(hung!.aborted).to.be.true;
      expect(canvasOf(el).hidden).to.be.true;
    });
  });

  it('marks queued behind one another are not failed while the renderer goes on answering; then a hung one is', async () => {
    /* Start fitted elements before installing the clock; then all renderer waits use virtual time. */
    const initial = fake();
    const p = await fixture(html`<div>${[1, 2, 3, 4, 5, 6, 7].map(i => html`<ma-coachmark shape="under" seed=${'q' + i} .renderer=${initial}>runner-${i}</ma-coachmark>`)}</div>`);
    const all = [...p.querySelectorAll('ma-coachmark')]; await settled(all[6]);
    let queue: Promise<unknown> = Promise.resolve(), hang = false;
    const r = fake((m, f) => hang ? new Promise(() => {}) : queue = queue.then(() => later(60, undefined)).then(() => { solid(f.context, m, f.t); return f.canvas; }), 150);
    await onFakeClock(async tick => {
      all.slice(0, 6).forEach(el => { canvasOf(el).hidden = true; el.renderer = r; });
      await Promise.all(all.slice(0, 6).map(el => el.updateComplete));
      await nextFrame(); await tick(1000);
      expect(r.frames.length).to.be.at.least(6);
      expect(all.slice(0, 6).map(el => canvasOf(el).hidden)).to.deep.equal(all.slice(0, 6).map(() => false));
      hang = true; all[6].renderer = r; await all[6].updateComplete;
      await tick(250);
      expect(canvasOf(all[6]).hidden).to.be.true;
    });
  });

  /* one frame at a time, `ms` each, as a renderer with one worker */
  const oneByOne = (ms: number, timeout: number) => {
    let queue: Promise<unknown> = Promise.resolve();
    const signals = new Map<Element, AbortSignal>();
    const r = fake((m, f) => { signals.set(m.element, f.signal); return queue = queue.then(() => later(ms, undefined)).then(() => { solid(f.context, m, f.t); return f.canvas; }); }, timeout);
    return { r, signals };
  };

  it('answers to frames no longer wanted count too: marks behind removed ones are still shown', async () => {
    const initial = fake();
    const p = await fixture(html`<div>${[1, 2, 3, 4, 5, 6].map(i => html`<ma-coachmark shape="under" seed=${'d' + i} .renderer=${initial}>runner-${i}</ma-coachmark>`)}</div>`);
    const all = [...p.querySelectorAll('ma-coachmark')]; await settled(all[5]);
    const { r, signals } = oneByOne(60, 150);
    await onFakeClock(async tick => {
      const warm = Promise.resolve(inkImage(r, initial.marks[0]));
      await tick(0); await tick(60);
      expect(await warm).to.contain('data:image/png');
      r.frames.length = 0;
      all.forEach(el => { canvasOf(el).hidden = true; el.renderer = r; });
      await Promise.all(all.map(el => el.updateComplete));
      await nextFrame();
      const removed = all.slice(0, 4).map(el => signals.get(el));
      expect(removed.every(signal => !!signal && !signal.aborted)).to.be.true;
      all.slice(0, 4).forEach(el => el.remove());
      expect(removed.every(signal => signal!.aborted)).to.be.true;
      await tick(1000);
      expect(r.frames.length).to.be.at.least(6);
      expect(all.slice(4).map(el => canvasOf(el).hidden)).to.deep.equal([false, false]);
    });
  });

  it('a first answer that comes well after the timeout loses no mark: the renderer may still be starting', async () => {
    /* as a worker still downloading: nothing is answered for 400 ms, then one frame after another */
    const initial = fake();
    const p = await fixture(html`<div>${[1, 2, 3].map(i => html`<ma-coachmark shape="under" seed=${'s' + i} .renderer=${initial}>runner-${i}</ma-coachmark>`)}</div>`);
    const all = [...p.querySelectorAll('ma-coachmark')]; await settled(all[2]);
    await onFakeClock(async tick => {
      let queue: Promise<unknown> = later(400, undefined);
      const r = fake((m, f) => queue = queue.then(() => later(10, undefined)).then(() => { solid(f.context, m, f.t); return f.canvas; }), 100);
      all.forEach(el => { canvasOf(el).hidden = true; el.renderer = r; });
      await Promise.all(all.map(el => el.updateComplete)); await nextFrame();
      await tick(399);
      expect(all.map(el => canvasOf(el).hidden)).to.deep.equal([true, true, true]);
      await tick(501);
      expect(all.map(el => canvasOf(el).hidden)).to.deep.equal([false, false, false]);
    });
  });

  it('an answer that is there when a busy page reaches the timer is not lost', async () => {
    const seen = fake();
    await settled(await fixture<MaCoachmark>(html`<ma-coachmark shape="under" seed="b" .renderer=${seen}>runner-1</ma-coachmark>`));
    const r = fake((m, f) => later(120, undefined).then(() => { solid(f.context, m, f.t); return f.canvas; }), 100);
    await onFakeClock(async (tick, clock) => {
      const warm = Promise.resolve(inkImage(r, seen.marks.at(-1)!));
      await tick(120); expect(await warm).to.contain('data:image/png');
      const got = Promise.resolve(inkImage(r, seen.marks.at(-1)!));
      /* Stall delivery past both deadlines, then run watchdog before the already-due answer. */
      clock.jump(250);
      expect(await clock.fireNext()).to.equal(100);
      expect(await clock.fireNext()).to.equal(120);
      expect(await got).to.contain('data:image/png');
    });
  });

  it('in forced colours the renderer is still asked, told so, and given the system colour', async () => {
    await forcing(async () => {
      const r = fake();
      const el = await fixture<MaCoachmark>(html`<ma-coachmark shape="loop" seed="x" .renderer=${r}>#4812</ma-coachmark>`);
      await settled(el);
      const m = r.marks.at(-1)!;
      expect(m.forcedColors).to.be.true;
      expect(m.colour).to.equal(getComputedStyle(canvasOf(el)).color);
    });
  });

  it('under reduced motion only the finished frame is asked for (settling or not), and an asynchronous answer is used', async () => {
    await emulateMedia({ reducedMotion: 'reduce' });
    try {
      const r = fake(async (m, f) => { solid(f.context, m, f.t); return f.canvas; }); r.settle = .5;
      const el = await fixture<MaCoachmark>(html`<ma-coachmark shape="strike" person="kim" seed="t" .renderer=${r}>tok-rt-7f3a</ma-coachmark>`);
      await settled(el);
      r.frames.length = 0;
      const ev = oneEvent(el, 'ma-drawn');
      await el.draw(); await ev;
      expect(r.marks.at(-1)!.reducedMotion).to.be.true;
      expect(r.frames.length).to.be.at.least(1);
      expect(r.frames.every(f => f.final)).to.be.true;
      expect(canvasOf(el).hidden).to.be.false;
    } finally { await emulateMedia({ reducedMotion: 'no-preference' }); }
  });

  it('setInkRenderer() installs one renderer for the page; the marks already there redraw, still; renderer = null draws nothing', async () => {
    const w = await fixture(html`<div><ma-coachmark shape="loop" seed="a">#1</ma-coachmark><ma-coachmark shape="loop" seed="b" .renderer=${null}>#2</ma-coachmark></div>`);
    const [a, b] = [...w.querySelectorAll('ma-coachmark')];
    await settled(a);
    let drawn = 0; w.addEventListener('ma-drawn', () => drawn++);
    const r = fake();
    setInkRenderer(r);
    expect(inkRenderer()).to.equal(r);
    await nextFrame();
    expect(r.marks.map(m => m.element)).to.deep.equal([a]);
    expect(r.frames.every(f => f.final)).to.be.true;
    expect(canvasOf(a).hidden).to.be.false; expect(canvasOf(b).hidden).to.be.true;
    expect(drawn).to.equal(0);
    setInkRenderer(null);
    await nextFrame();
    expect(canvasOf(a).hidden).to.be.true;
    expect(r.released.length).to.be.at.least(1);
  });
});

describe('ink renderer: ma-mark', () => {
  afterEach(() => setInkRenderer(null));
  const painted = async () => { await nextFrame(); await nextFrame(); };
  const band = (el: Element) => getComputedStyle(el.shadowRoot!.querySelector('span')!).backgroundImage;

  it('with no renderer, no band: the text is all there is', async () => {
    const el = await fixture<MaMark>(html`<ma-mark>build less</ma-mark>`);
    await painted();
    expect(band(el)).to.equal('none');
  });

  it('gives the renderer one stroke per line, in the band\'s tinted colour, and shows the finished band', async () => {
    const r = fake();
    const w = await fixture(html`<p style="width: 8rem; font: 400 1rem / 1.5 serif">We <ma-mark .renderer=${r}>build less and ship the part that matters</ma-mark>.</p>`);
    const el = w.querySelector<MaMark>('ma-mark')!;
    await painted();
    const m = r.marks.at(-1)!;
    const lines = [...el.shadowRoot!.querySelector('span')!.getClientRects()].length;
    expect(lines).to.be.at.least(2);
    expect(m.kind).to.equal('band'); expect(m.shape).to.be.undefined; expect(m.tone).to.equal('highlight');
    expect(m.strokes).to.have.length(lines);
    expect(m.colour).to.match(/^#[0-9a-f]{6}$/);
    expect(r.frames.every(f => f.final)).to.be.true;
    for (const s of m.strokes) for (const p of s.points) expect(p.y).to.be.within(s.box.y - 1, s.box.y + s.box.height + 1);
    expect(el.style.getPropertyValue('--ink')).to.match(/^url\("data:image\/png/);
    expect(band(el)).to.match(/^url\("data:image\/png/);
  });

  it('a renderer that answers with SVG: the band is that SVG as a data: URL background', async () => {
    for (const answer of [svgOf, svgElementOf]) {
      const r = fake(m => answer(m, Infinity));
      const el = await fixture<MaMark>(html`<ma-mark .renderer=${r}>build less</ma-mark>`);
      await painted();
      expect(el.style.getPropertyValue('--ink')).to.match(/^url\("data:image\/svg\+xml;charset=utf-8,%3Csvg/);
      expect(band(el)).to.match(/^url\("data:image\/svg\+xml/);
    }
  });

  for (const [name, answer] of failing) {
    it(`a renderer that ${name}: no band`, async () => {
      const el = await fixture<MaMark>(html`<ma-mark .renderer=${fake(answer)}>build less</ma-mark>`);
      await painted();
      expect(band(el)).to.equal('none');
    });
  }

  it('in forced colours the renderer is told so and given the system text colour', async () => {
    await forcing(async () => {
      const r = fake();
      const el = await fixture<MaMark>(html`<ma-mark .renderer=${r}>build less</ma-mark>`);
      await painted();
      expect(markOf(r, el)!.forcedColors).to.be.true;
      expect(markOf(r, el)!.colour).to.equal(getComputedStyle(el).color);
    });
  });

  it('a band first drawn hidden is drawn once it shows', async () => {
    const r = fake();
    const w = await fixture(html`<div style="display: none"><p>We <ma-mark .renderer=${r}>build less</ma-mark>.</p></div>`) as HTMLElement;
    const el = w.querySelector('ma-mark')!;
    await painted();
    await nextInk(r, () => { w.style.display = ''; });
    expect(markOf(r, el)!.width).to.be.above(10);
    expect(band(el)).to.match(/^url\(/);
  });

  it('asks again when its lines move: a new font size in a parent of fixed width, new text', async () => {
    const r = fake();
    const w = await fixture(html`<p style="width: 20rem; font: 400 1rem / 1.5 serif">We <ma-mark .renderer=${r}>build less</ma-mark>.</p>`) as HTMLElement;
    const el = w.querySelector('ma-mark')!;
    await painted();
    const before = markOf(r, el)!;
    await nextInk(r, () => { w.style.fontSize = '1.5rem'; });
    const bigger = markOf(r, el)!;
    expect(bigger).to.not.equal(before); expect(bigger.width).to.be.above(before.width);
    await nextInk(r, () => { el.textContent = 'build much less than that'; });
    expect(markOf(r, el)!.width).to.be.above(bigger.width);
  });

  it('the page\'s renderer reaches every mark, and bare marks are never drawn', async () => {
    const w = await fixture(html`<p><ma-mark>one</ma-mark> <ma-mark bare>two</ma-mark></p>`);
    await painted();
    const r = fake();
    setInkRenderer(r);
    await painted();
    expect(r.marks.map(m => m.element)).to.deep.equal([w.querySelector('ma-mark')]);
  });
});

describe('ink renderer: ma-row mark', () => {
  afterEach(() => setInkRenderer(null));
  const row = (r: unknown, progress = 40) => fixture(html`<div class="ma-grid" style="width: 1000px"><div class="ma-sub" style="grid-column: 2 / -2">
    <ma-row state="running" progress=${progress} mark .renderer=${r}><span slot="id">#5525</span>fix/retry · e2e<span slot="sub">34 of 120</span><span slot="end">2:02</span></ma-row></div></div>`);
  const strokeOf = (g: Element) => g.querySelector('ma-row')!.shadowRoot!.querySelector<HTMLElement>('.stroke')!;

  const barOf = (g: Element) => g.querySelector('ma-row')!.shadowRoot!.querySelector<HTMLElement>('.bar');
  it('with no renderer, the fill is the ordinary bar: progress is information, not decoration', async () => {
    const g = await row(undefined);
    await nextFrame(); await nextFrame();
    expect(strokeOf(g)).to.equal(null);
    const b = barOf(g)!;
    expect(b.getAttribute('role')).to.equal('progressbar'); expect(b.getAttribute('aria-valuenow')).to.equal('40');
    expect(b.querySelector('i')!.getBoundingClientRect().width).to.be.above(0);
  });

  it('a row first drawn hidden is drawn once it shows', async () => {
    const r = fake();
    const g = await fixture(html`<div class="ma-grid" style="width: 1000px; display: none"><div class="ma-sub" style="grid-column: 2 / -2">
      <ma-row state="running" progress="40" mark .renderer=${r}>fix/retry</ma-row></div></div>`) as HTMLElement;
    await nextFrame(); await nextFrame();
    await nextInk(r, () => { g.style.display = ''; });
    expect(r.marks.length).to.be.at.least(1);
    expect(r.marks.at(-1)!.width).to.be.above(10);
    expect(getComputedStyle(strokeOf(g)).backgroundImage).to.match(/^url\(/);
  });

  it('gives the renderer the drawn part of the rule, in the live colour, and shows its pixels there', async () => {
    const r = fake();
    const g = await row(r);
    await nextFrame(); await nextFrame();
    const m = r.marks.at(-1)!, s = strokeOf(g);
    expect(m.kind).to.equal('progress'); expect(m.tone).to.equal('live');
    expect(m.progress).to.be.closeTo(.4, 1e-9);
    expect(m.width).to.be.closeTo(s.getBoundingClientRect().width, .5);
    expect(m.strokes).to.have.length(1);
    expect(r.frames.every(f => f.final)).to.be.true;
    expect(getComputedStyle(s).backgroundImage).to.match(/^url\("data:image\/png/);
    expect(s.getAttribute('role')).to.equal('progressbar');
  });

  it('a renderer that answers with SVG: the stroke is that SVG as a data: URL background', async () => {
    const r = fake(m => svgOf(m, Infinity));
    const g = await row(r);
    await nextFrame(); await nextFrame();
    expect(getComputedStyle(strokeOf(g)).backgroundImage).to.match(/^url\("data:image\/svg\+xml/);
    expect(barOf(g)).to.equal(null);
  });

  it('asks again when the stroke grows', async () => {
    const r = fake();
    const g = await row(r, 20);
    await nextFrame(); await nextFrame();
    const before = r.marks.at(-1)!.width;
    await nextInk(r, () => { g.querySelector('ma-row')!.progress = 80; });
    expect(r.marks.at(-1)!.width).to.be.above(before * 2);
    expect(r.released.length).to.be.at.least(1);
  });

  it('under reduced motion the finished stroke is asked for, at once or not', async () => {
    await emulateMedia({ reducedMotion: 'reduce' });
    try {
      const r = fake(async (m, f) => { solid(f.context, m, f.t); return f.canvas; });
      const g = await row(r);
      await nextFrame(); await nextFrame();
      expect(r.marks.at(-1)!.reducedMotion).to.be.true;
      expect(getComputedStyle(strokeOf(g)).backgroundImage).to.match(/^url\(/);
    } finally { await emulateMedia({ reducedMotion: 'no-preference' }); }
  });

  for (const [name, answer] of failing) {
    it(`a renderer that ${name}: the ordinary bar`, async () => {
      const g = await row(fake(answer));
      await nextFrame(); await nextFrame(); await nextFrame();
      expect(strokeOf(g)).to.equal(null);
      expect(barOf(g)).to.not.equal(null);
    });
  }

  it('in forced colours the renderer is told so', async () => {
    await forcing(async () => {
      const r = fake();
      const g = await row(r);
      await nextFrame(); await nextFrame();
      expect(markOf(r, g.querySelector('ma-row')!)!.forcedColors).to.be.true;
    });
  });

  it('the page\'s renderer reaches the row too; renderer = null draws nothing', async () => {
    const g = await row(undefined);
    const h = await row(null);
    await nextFrame();
    const r = fake();
    setInkRenderer(r);
    await nextFrame();
    expect(r.marks.map(m => m.element)).to.deep.equal([g.querySelector('ma-row')]);
    expect(getComputedStyle(strokeOf(g)).backgroundImage).to.match(/^url\(/);
    expect(strokeOf(h)).to.equal(null); expect(barOf(h)).to.not.equal(null);
  });
});

/* setTimeout and performance.now held by the test, so that a minute passes at once */
async function onFakeClock(run: (tick: (ms: number) => Promise<void>, clock: { jump: (ms: number) => void; fireNext: () => Promise<number | undefined> }) => Promise<void>) {
  const set = window.setTimeout, clear = window.clearTimeout, read = performance.now;
  const timers = new Map<number, { at: number; delay: number; fn: () => void }>();
  let now = performance.now(), id = 1e9;
  window.setTimeout = ((fn: () => void, ms = 0) => { timers.set(++id, { at: now + ms, delay: ms, fn }); return id; }) as typeof window.setTimeout;
  window.clearTimeout = ((n: number) => { if (!timers.delete(n)) clear(n); }) as typeof window.clearTimeout;
  performance.now = () => now;
  const clock = {
    jump: (ms: number) => { now += ms; },
    fireNext: async () => {
      const next = [...timers].filter(([, t]) => t.at <= now).sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) return undefined;
      timers.delete(next[0]); next[1].fn();
      for (let i = 0; i < 10; i++) await null;
      return next[1].delay;
    },
  };
  const tick = async (ms: number) => {
    const until = now + ms;
    for (;;) {
      const next = [...timers].filter(([, t]) => t.at <= until).sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) break;
      timers.delete(next[0]); now = Math.max(now, next[1].at); next[1].fn();
      /* Promise reactions can schedule the next renderer answer or cancel a timeout. */
      for (let i = 0; i < 10; i++) await null;
    }
    now = until;
    for (let i = 0; i < 10; i++) await null;
  };
  try { await run(tick, clock); }
  finally { window.setTimeout = set; window.clearTimeout = clear; performance.now = read; }
}

/* Drive reveal frames and the renderer watchdog on the same virtual timeline. */
async function onFakeFrames(run: (frame: (ms: number, timestampOffset?: number) => Promise<void>) => Promise<void>) {
  const raf = window.requestAnimationFrame, cancel = window.cancelAnimationFrame;
  const due = new Map<number, FrameRequestCallback>(); let id = 0;
  try {
    await onFakeClock(async tick => {
      window.requestAnimationFrame = f => { due.set(++id, f); return id; };
      window.cancelAnimationFrame = n => { due.delete(n); };
      const frame = async (ms: number, timestampOffset = 0) => {
        await tick(ms);
        const callbacks = [...due.values()]; due.clear();
        callbacks.forEach(f => f(performance.now() + timestampOffset));
        await tick(0);
      };
      await run(frame);
    });
  } finally { window.requestAnimationFrame = raf; window.cancelAnimationFrame = cancel; }
}

describe('a renderer that is slow to start', () => {
  const mark = async () => {
    const seen = fake();
    await settled(await fixture<MaCoachmark>(html`<ma-coachmark shape="under" seed="c" .renderer=${seen}>runner-1</ma-coachmark>`));
    return seen.marks.at(-1)!;
  };
  /* a renderer whose frames the test answers, and what each asked for came to */
  const held = (m: InkMark) => {
    const answers: (() => void)[] = [], came: (string | null | undefined)[] = [];
    const r = fake((mk, f) => new Promise(done => answers.push(() => { solid(f.context, mk, mk.duration); done(f.canvas); })), 3000);
    const ask = () => { const i = came.push(undefined) - 1; void Promise.resolve(inkImage(r, m)).then(v => came[i] = v); };
    return { answers, came, ask };
  };

  it('a first answer 30 s on is used, for every frame waiting', async () => {
    const { answers, came, ask } = held(await mark());
    await onFakeClock(async tick => {
      ask(); ask();
      await tick(30_000);
      expect(came).to.deep.equal([undefined, undefined]);
      answers.forEach(a => a()); await tick(0);
      expect(came.every(v => v?.includes('data:image/png'))).to.be.true;
    });
  });

  it('one that never answers fails after 60 s', async () => {
    const { came, ask } = held(await mark());
    await onFakeClock(async tick => {
      ask();
      await tick(59_000);
      expect(came).to.deep.equal([undefined]);
      await tick(2000);
      expect(came).to.deep.equal([null]);
    });
  });

  it('once it has answered, silence counts for `timeout` again, also for frames asked before', async () => {
    const { answers, came, ask } = held(await mark());
    await onFakeClock(async tick => {
      ask(); ask();
      await tick(10_000);
      answers[0](); await tick(0);
      await tick(2900);
      expect(came[1]).to.be.undefined;
      await tick(1000);
      expect(came[1]).to.be.null;
    });
  });
});
