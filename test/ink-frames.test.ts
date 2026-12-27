/* How the elements take frames from an ink renderer: a renderer that answers at once is shown at
   once; a late frame never replaces a newer one; removing an element aborts what it asked for; a
   slow renderer still shows the reveal as it goes. */
import { fixture, html, expect, nextFrame } from '@open-wc/testing';
import '../src/elements/all.js';
import { setInkRenderer } from '../src/core/ink-renderer.js';
import type { InkMark, InkFrame } from '../src/core/ink-renderer.js';
import type { MaCoachmark } from '../src/components/ma-coachmark.js';
import { fake, solid, inked } from './ink.js';

const frames = async (n = 3) => { for (let i = 0; i < n; i++) await nextFrame(); };
const later = (ms: number) => new Promise(r => setTimeout(r, ms));
/* a renderer that answers after `ms` (or per call), recording each frame's signal */
function slow(ms: (k: number) => number) {
  const asked: { f: InkFrame; mark: InkMark; aborted?: boolean }[] = [];
  const r = fake((mark, f) => {
    const a: { f: InkFrame; mark: InkMark; aborted?: boolean } = { f, mark }; asked.push(a);
    return new Promise(res => setTimeout(() => { a.aborted = f.signal.aborted; solid(f.context, mark, f.t); res(f.canvas); }, ms(asked.length - 1)));
  });
  return { r, asked };
}

describe('ink frames', () => {
  afterEach(() => setInkRenderer(null));

  it('ma-mark: a renderer that answers at once is shown in the same task', async () => {
    setInkRenderer(fake());
    const w = await fixture(html`<p>We <ma-mark>build less</ma-mark>.</p>`); await frames();
    const m = w.querySelector('ma-mark')!;
    m.style.removeProperty('--ink'); m.paint();
    expect(m.style.getPropertyValue('--ink'), 'band laid in the same task').to.not.equal('');
  });

  it('ma-mark: a late answer to an older request never replaces a newer one', async () => {
    /* the first request answers last */
    const { r, asked } = slow(k => k === 0 ? 120 : 10); setInkRenderer(r);
    const w = await fixture(html`<p>We <ma-mark seed="1">build less</ma-mark>.</p>`); await frames(2);
    const m = w.querySelector('ma-mark')!;
    m.seed = 2; await m.updateComplete;
    await later(200);
    expect(asked.length).to.be.at.least(2);
    /* the same mark, drawn at once by a renderer that answers at once: the shown band must be it */
    const url = m.style.getPropertyValue('--ink');
    setInkRenderer(fake()); await frames(2);
    expect(url, 'the newer band is shown').to.equal(m.style.getPropertyValue('--ink'));
  });

  for (const [name, markup] of [['ma-mark', '<p>We <ma-mark>build less</ma-mark>.</p>'], ['ma-row[mark]', '<div style="width:600px"><ma-row state="running" progress="50" mark>fix</ma-row></div>']] as const) {
    it(`${name}: removed while a frame is in flight, aborts it`, async () => {
      const { r, asked } = slow(() => 150); setInkRenderer(r);
      const w = document.createElement('div'); w.innerHTML = markup; document.body.append(w);
      await frames(4);
      expect(asked.length, 'a frame was asked for').to.be.above(0);
      w.remove();
      await later(250);
      expect(asked.every(a => a.f.signal.aborted), 'every frame asked for is aborted once the element is gone').to.be.true;
    });
  }

  it('ma-mark: a frame replaced by a newer one is aborted, the newer one is not', async () => {
    const { r, asked } = slow(() => 150); setInkRenderer(r);
    const w = await fixture(html`<p>We <ma-mark seed="1">build less</ma-mark>.</p>`); await frames(2);
    const m = w.querySelector('ma-mark')!, older = asked.at(-1)!;
    expect(older.f.signal.aborted, 'still wanted').to.be.false;
    m.seed = 2; await m.updateComplete;
    expect(older.f.signal.aborted, 'the replaced frame').to.be.true;
    expect(asked.at(-1)!.f.signal.aborted, 'the newer frame').to.be.false;
    await later(200);
  });

  it('ma-mark: a renderer that rejects when aborted leaves no unhandled rejection', async () => {
    const signals: AbortSignal[] = [], unhandled: unknown[] = [];
    const seen = (e: PromiseRejectionEvent) => { unhandled.push(e.reason); e.preventDefault(); };
    setInkRenderer(fake((_, f) => new Promise((_, reject) => {
      signals.push(f.signal);
      f.signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')));
    })));
    addEventListener('unhandledrejection', seen);
    try {
      const w = await fixture(html`<p>We <ma-mark>build less</ma-mark>.</p>`); await frames(2);
      expect(signals.length, 'a frame was asked for').to.be.above(0);
      w.remove();
      await later(50);
      expect(signals.every(s => s.aborted), 'aborted').to.be.true;
      expect(unhandled).to.deep.equal([]);
    } finally { removeEventListener('unhandledrejection', seen); }
  });

  it('ma-coachmark: a renderer slower than a frame still shows the reveal as it goes', async () => {
    /* the renderer answers only when the test says, and the reveal's clock moves only when the test
       moves it: what is shown doesn't depend on how fast the machine is */
    const asked: { f: InkFrame; answer: () => void }[] = [];
    /* its own time limit is in real time: out of the way */
    setInkRenderer(fake((mark, f) => new Promise(res => asked.push({ f, answer: () => { solid(f.context, mark, f.t); res(f.canvas); } })), 60_000));
    const el = await fixture<MaCoachmark>(html`<ma-coachmark shape="loop" person="ola" seed="r-1">#4812 is the one</ma-coachmark>`);
    await document.fonts.ready; await frames(3);
    const canvas = el.shadowRoot!.querySelector('canvas')!;
    const raf = window.requestAnimationFrame, cancel = window.cancelAnimationFrame;
    let now = performance.now(), id = 0;
    const due = new Map<number, FrameRequestCallback>();
    const frame = () => { now += 16; const run = [...due.values()]; due.clear(); run.forEach(f => f(now)); };
    try {
      performance.now = () => now;
      window.requestAnimationFrame = f => { due.set(++id, f); return id; };
      window.cancelAnimationFrame = k => { due.delete(k); };
      let drawn = false;
      asked.length = 0;
      void el.draw().then(() => { drawn = true; });
      let shown = 0;
      for (let k = 0; k < 5; k++) {
        const n = asked.length, one = asked.at(-1)!;
        frame(); frame();
        expect(asked.length, 'one frame in flight at a time').to.equal(n);
        one.answer();
        await later(0);
        expect(drawn, 'the reveal is still going').to.be.false;
        expect(asked.length, 'the next frame is asked for once this one is in').to.equal(n + 1);
        expect(asked.at(-1)!.f.t, 'for the time the reveal has reached').to.be.above(one.f.t);
        if (!one.f.signal.aborted && !canvas.hidden && inked(canvas)) shown++;
      }
      expect(shown, 'in-progress frames shown during the reveal').to.be.above(3);
    } finally {
      delete (performance as { now?: unknown }).now;
      window.requestAnimationFrame = raf; window.cancelAnimationFrame = cancel;
    }
  });
});
