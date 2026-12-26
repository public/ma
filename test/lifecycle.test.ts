/* What an element leaves behind when it is removed, added and removed at once, or moved. Every
   ResizeObserver and MutationObserver made during a test is tracked with the targets it still
   observes; the fake renderer records every mark it was asked for and every one released. */
import { expect } from '@open-wc/testing';
import '../src/elements/all.js';
import { setInkRenderer } from '../src/core/ink-renderer.js';
import { fake } from './ink.js';
import type { Fake } from './ink.js';

const frames = (n = 3) => new Promise<void>(r => { const go = (k: number) => k ? requestAnimationFrame(() => go(k - 1)) : r(); go(n); });
const settle = async () => { await frames(3); await new Promise(r => setTimeout(r, 20)); await frames(2); };

/* every observer made, with what it still observes */
type Tracked = { targets: Set<Node>; by: string };
/* which source file made it (the page-level theme watcher on <html> is made once by design and not counted) */
const by = () => (new Error().stack ?? '').split('\n').find(l => /src\/(components|core)\//.test(l))?.replace(/^.*src\/(\S+?):(\d+):\d+.*$/, '$1:$2') ?? '?';
const live = (os: Tracked[]) => os.filter(o => [...o.targets].some(t => t !== document.documentElement)).map(o => o.by);
const made: Tracked[] = [];
const RO = window.ResizeObserver, MO = window.MutationObserver;
class TrackedRO extends RO implements Tracked {
  targets = new Set<Node>(); by = by();
  constructor(cb: ResizeObserverCallback) { super(cb); made.push(this); }
  observe(t: Element, o?: ResizeObserverOptions) { this.targets.add(t); super.observe(t, o); }
  unobserve(t: Element) { this.targets.delete(t); super.unobserve(t); }
  disconnect() { this.targets.clear(); super.disconnect(); }
}
class TrackedMO extends MO implements Tracked {
  targets = new Set<Node>(); by = by();
  constructor(cb: MutationCallback) { super(cb); made.push(this); }
  observe(t: Node, o?: MutationObserverInit) { this.targets.add(t); super.observe(t, o); }
  disconnect() { this.targets.clear(); super.disconnect(); }
}

const TEN = Array.from({ length: 10 }, (_, d) => ({ time: Date.UTC(2026, 11, 7) - d * 86_400_000, state: 'passed' }));
/* one of each element that observes something, as a page would have it */
const cases: Record<string, () => HTMLElement> = {
  'ma-mark': () => h('<p>We <ma-mark>build less</ma-mark>.</p>'),
  'ma-row[mark]': () => h('<ma-row state="running" progress="50" mark>fix/retry</ma-row>'),
  'ma-row[conflict] (ma-moire)': () => h('<ma-row state="running" conflict="#2 is also deploying">a</ma-row><ma-row state="running" conflict="#1 is also deploying">b</ma-row>'),
  'ma-coachmark': () => h('<p>Migration <ma-coachmark shape="loop" person="sam" seed="r">drops a column</ma-coachmark></p>'),
  'ma-band': () => h('<ma-band value="12" total="24">jobs</ma-band>'),
  'ma-rail': () => h('<ma-rail label="log"><p>one</p><p>two</p><p>three</p></ma-rail>'),
  'ma-history': () => { const w = h('<ma-history><ma-headline>Runs</ma-headline></ma-history>'); (w.querySelector('ma-history') as unknown as { events: unknown }).events = TEN; return w; },
  'ma-mix': () => h('<ma-mix>Build <ma-mark>less</ma-mark></ma-mix>'),
};
function h(inner: string) { const d = document.createElement('div'); d.style.width = '600px'; d.innerHTML = inner; return d; }
/* the elements a case is about (not ma-status and the like inside them) */
const subject = (w: HTMLElement) => [...w.querySelectorAll('*')].filter(e => e.tagName.startsWith('MA-'));

describe('lifecycle: what a removed or moved element leaves behind', () => {
  let r: Fake;
  beforeEach(() => { made.length = 0; window.ResizeObserver = TrackedRO; window.MutationObserver = TrackedMO; r = fake(); setInkRenderer(r); });
  afterEach(() => { window.ResizeObserver = RO; window.MutationObserver = MO; setInkRenderer(null); document.documentElement.classList.remove('ma-dark'); });

  for (const [name, make] of Object.entries(cases)) {
    it(`${name}: removed after it has settled, observes nothing`, async () => {
      const w = make(); document.body.append(w); await settle();
      const mine = [...made];
      w.remove(); await settle();
      expect(live(mine), 'observers still observing').to.deep.equal([]);
      const els = subject(w);
      expect(r.marks.filter(m => els.includes(m.element) && !r.released.includes(m)).length, 'marks the renderer was never told to release').to.equal(0);
    });
    it(`${name}: added and removed in one task, observes nothing and draws nothing`, async () => {
      const w = make(); document.body.append(w); w.remove(); await settle();
      expect(live(made), 'observers still observing').to.deep.equal([]);
      const els = subject(w);
      expect(r.marks.filter(m => els.includes(m.element) && !r.released.includes(m)).length, 'marks the renderer was never told to release').to.equal(0);
    });
  }

  /* the page-level theme watcher (src/core/theme.ts watchTheme) holds what registers with it: a removed
     element must not stay in it, repainted and asking the renderer on every theme change */
  for (const name of ['ma-mark', 'ma-row[mark]', 'ma-coachmark', 'ma-row[conflict] (ma-moire)']) {
    for (const when of ['after it has settled', 'in the task that added it']) {
      it(`${name}: removed ${when}, is not drawn again when the theme changes`, async () => {
        const w = cases[name](); document.body.append(w);
        if (when === 'after it has settled') await settle();
        w.remove(); await settle();
        /* everything that registers with the watcher has paint() (a coachmark registers a proxy that refits) */
        const els = [...subject(w), ...subject(w).flatMap(e => e.shadowRoot ? [...e.shadowRoot.querySelectorAll('ma-moire')] : [])] as (HTMLElement & { paint?(): void })[];
        let painted = 0;
        els.forEach(e => { const p = e.paint?.bind(e); if (p) e.paint = () => { painted++; p(); }; });
        const before = r.frames.filter(f => els.includes(f.mark.element)).length;
        document.documentElement.classList.add('ma-dark'); await settle();
        expect(painted, 'removed elements repainted on a theme change').to.equal(0);
        expect(r.frames.filter(f => els.includes(f.mark.element)).length - before, 'frames asked for a removed element').to.equal(0);
      });
    }
  }

  /* moved (a list reordered: site/home.js prepends a row) with no property change: it must keep
     following its size and the page's theme */
  for (const name of ['ma-mark', 'ma-row[mark]', 'ma-coachmark']) {
    it(`${name}: moved without a property change, still follows the theme and its size`, async () => {
      const w = make(name); document.body.append(w); await settle();
      const other = h(''); document.body.append(other);
      try {
        const els = subject(w);
        for (const e of els) other.append(e.closest('p') ?? e);
        await settle();
        expect(live(made).length, 'an observer observing after the move').to.be.above(0);
        const before = r.frames.length;
        document.documentElement.classList.add('ma-dark'); await settle();
        expect(r.frames.length, 'asked again when the theme changed after the move').to.be.above(before);
      } finally { w.remove(); other.remove(); }
    });
  }
  function make(name: string) { return cases[name](); }

  /* the same for the other five: the element's own observer observes again, whether it was moved
     after it had settled or in the task that added it */
  const own: [string, string][] = [['ma-band', 'ma-band'], ['ma-rail', 'ma-rail'], ['ma-history', 'ma-history'], ['ma-mix', 'ma-mix'], ['ma-row[conflict] (ma-moire)', 'ma-moire']];
  for (const [name, file] of own) {
    for (const when of ['after it has settled', 'in the task that added it']) {
      it(`${name}: moved ${when}, observes again`, async () => {
        const w = cases[name](), other = h(''); document.body.append(w, other);
        const observing = () => made.filter(o => o.by.startsWith(`components/${file}.`) && o.targets.size > 0);
        try {
          if (when === 'after it has settled') { await settle(); expect(observing().length, 'observing before the move').to.be.above(0); }
          other.append(...w.children); await settle();
          expect(observing().length, 'observing after the move').to.be.above(0);
          expect(observing().flatMap(o => [...o.targets]).every(t => t.isConnected), 'observes only what is in the page').to.equal(true);
        } finally { w.remove(); other.remove(); }
      });
    }
  }

  /* a server render constructs elements where neither observer exists */
  for (const tag of ['ma-band', 'ma-history', 'ma-moire', 'ma-rail', 'ma-mix']) {
    it(`${tag}: is constructed without ResizeObserver or MutationObserver`, () => {
      const Element = customElements.get(tag)!;
      Object.assign(window, { ResizeObserver: undefined, MutationObserver: undefined });
      /* afterEach puts both back */
      expect(() => new Element()).not.to.throw();
    });
  }
});
