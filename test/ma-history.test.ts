import { fixture, html, expect, nextFrame } from '@open-wc/testing';
import '../src/elements/ma-history.js';
import '../src/elements/ma-headline.js';
import { MaHistory, historyPaths, periodsOf, timeOf } from '../src/components/ma-history.js';
import type { HistoryEvent } from '../src/components/ma-history.js';
import { onRhythm, halfBaselinePx } from './rhythm.js';
import { contrast, over, token } from './contrast.js';

const DAY = 86_400_000, TO = Date.UTC(2026, 11, 7);
/* ten days: one to five events a day, the third day back with two failures */
const events: HistoryEvent[] = [];
for (let d = 0; d < 10; d++) for (let i = 0; i <= d % 5; i++) events.push({ time: TO - d * DAY - (i + 1) * 3_600_000, state: d === 3 && i < 2 ? 'failed' : 'passed' });

const mount = (place: 'under' | 'behind', evs = events) => fixture<HTMLElement>(html`<div class="ma-sub" style="width: 800px">
  <ma-history class=${place} .events=${evs} to=${String(TO)}><ma-headline size="2">Runs</ma-headline></ma-history></div>`)
  .then(async w => { const el = w.querySelector('ma-history')!; place === 'behind' ? el.style.cssText = '--ma-history-inset: calc(var(--ma-h) * -1) 0 0 0; --ma-history-space: 0px' : el.style.cssText = '--ma-history-inset: calc(100% - var(--ma-lh)) 0 0 0; --ma-history-space: var(--ma-lh)'; await el.updateComplete; await nextFrame(); await nextFrame(); return el; });

describe('ma-history', () => {
  it('counts events into periods ending at "to", oldest first, failures apart', () => {
    const p = periodsOf(events, TO, DAY);
    expect(p).to.have.length(10);
    expect(p[9]).to.deep.equal({ count: 1, failed: 0 });           // today
    expect(p[6]).to.deep.equal({ count: 4, failed: 2 });           // three days back
    expect(periodsOf([{ time: TO + 1 }], TO)).to.deep.equal([]);   // after "to": left out
    expect(periodsOf([{ time: TO - DAY }], TO)).to.have.length(1); // on a boundary: the earlier period
    expect(timeOf('2026-12-07T00:00:00Z')).to.equal(TO);
    expect(timeOf(String(TO))).to.equal(TO);
  });

  it('is deterministic: the same data draws the same field', () => {
    const g = { height: 60, pitch: 3, slant: 24, dpr: 2 };
    expect(historyPaths(periodsOf(events, TO), g)).to.deep.equal(historyPaths(periodsOf([...events], TO), g));
  });

  it('starts where the history starts, ends at the cut, failures at the foot of their column', () => {
    const p = historyPaths([{ count: 4, failed: 2 }, { count: 1, failed: 0 }], { height: 30, pitch: 3, slant: 10 });
    expect(p.width).to.equal(2 * 3 + 10);
    const at = (d: string) => [...d.matchAll(/M([\d.]+) ([\d.]+)/g)].map(m => ({ x: +m[1], y: +m[2] }));
    const bad = at(p.failed), col = at(p.ok).filter(o => o.x < bad[0].x + 1);   // the older column's other dots
    expect(col).to.have.length(2);
    expect(Math.min(...bad.map(b => b.y))).to.be.above(Math.max(...col.map(o => o.y)));   // failures at the foot
    expect((p.failed.match(/M/g) ?? []).length).to.equal(2);
    expect(p.cut).to.equal('0,0 6,0 16,30 0,30');
  });

  it('a band one line tall under the heading where the placement says so, on the rhythm', async () => {
    const el = await mount('under');
    const head = el.querySelector('ma-headline')!.getBoundingClientRect().height;
    const field = el.shadowRoot!.querySelector('.field')!.getBoundingClientRect();
    expect(el.getBoundingClientRect().height - head).to.be.closeTo(halfBaselinePx() * 2, .5);
    expect(field.height).to.be.closeTo(halfBaselinePx() * 2, .5);
    expect(field.top).to.be.closeTo(el.querySelector('ma-headline')!.getBoundingClientRect().bottom, .5);
    expect(onRhythm(el).ok).to.be.true;
  });

  it('behind the heading where the placement says so, adding no height', async () => {
    const el = await mount('behind');
    const head = el.querySelector('ma-headline')!.getBoundingClientRect().height;
    expect(el.getBoundingClientRect().height).to.be.closeTo(head, .5);
    expect(el.shadowRoot!.querySelector('.field')!.getBoundingClientRect().height).to.be.closeTo(head + halfBaselinePx(), .5);
    expect(onRhythm(el).ok).to.be.true;
  });

  it('ends at the host\'s end and never makes the page scroll sideways', async () => {
    const many: HistoryEvent[] = Array.from({ length: 2000 }, (_, i) => ({ time: TO - i * DAY / 2 }));
    const el = await mount('behind', many);
    const svg = el.shadowRoot!.querySelector('svg.on')!.getBoundingClientRect();
    expect(svg.right).to.be.closeTo(el.getBoundingClientRect().right, 1);   // within the pixel it is aligned to
    expect(svg.left).to.be.below(0);   // a long history runs off the window's edge
    expect(document.documentElement.scrollWidth).to.be.at.most(document.documentElement.clientWidth);
  });

  it('its marks are hidden from assistive tech; the heading is all that is read', async () => {
    const el = await mount('behind');
    expect(el.shadowRoot!.querySelector('.field')!.getAttribute('aria-hidden')).to.equal('true');
    await expect(el).to.be.accessible();
  });

  it('draws once per change of data, and fades only after the first', async () => {
    const el = await mount('behind') as MaHistory;
    const on = () => el.shadowRoot!.querySelector('svg.on')!;
    const first = on();
    let draws = 0; const draw = el.draw.bind(el); el.draw = (fade: boolean) => { draws++; expect(fade).to.be.true; draw(fade); };
    el.events = events.slice(3); await el.updateComplete; await nextFrame();
    expect(draws).to.equal(1);
    expect(on()).to.not.equal(first);
    expect(getComputedStyle(on()).transitionProperty).to.equal('opacity');
    el.requestUpdate(); await el.updateComplete;
    expect(draws).to.equal(1);
  });

  it('keeps the heading readable: text over the densest dots stays at 4.5:1 in both themes', async () => {
    for (const theme of ['ma-light', 'ma-dark']) {
      const wrap = await fixture(html`<div class=${theme}><ma-history .events=${events}><ma-headline>Runs</ma-headline></ma-history></div>`);
      const el = wrap.querySelector('ma-history')!; await el.updateComplete;
      const bg = token(wrap, '--ma-bg'), fg = token(wrap, '--ma-fg');
      for (const cls of ['ok', 'failed']) {
        const fill = getComputedStyle(el.shadowRoot!.querySelector(`.${cls}`)!).fill;
        expect(contrast(fg, over(fill, bg)), `${theme} ${cls}`).to.be.at.least(4.5);
      }
      expect(getComputedStyle(el.shadowRoot!.querySelector('.failed')!).fill).to.not.equal(getComputedStyle(el.shadowRoot!.querySelector('.ok')!).fill);
    }
  });

  it('shows data that arrives after the first render at once, with no fade from nothing', async () => {
    const el = await mount('behind', []) as MaHistory;
    const first = el.shadowRoot!.querySelector('svg.on');
    el.events = events; await el.updateComplete;
    expect(el.shadowRoot!.querySelector('svg.on')).to.equal(first);
    expect(first!.querySelector('.ok')!.getAttribute('d')).to.not.equal('');
  });

  it('takes any number of events without "to"', async () => {
    const many: HistoryEvent[] = Array.from({ length: 300_000 }, (_, i) => ({ time: TO - i * 60_000 }));
    const el = await fixture<MaHistory>(html`<ma-history .events=${many}><ma-headline>Runs</ma-headline></ma-history>`);
    expect(el.history.length).to.be.above(200);
  });

  it('puts every dot on whole device pixels, at 1x as at 2x', () => {
    for (const dpr of [1, 2]) {
      const p = historyPaths(periodsOf(events, TO), { height: 61.3, pitch: 3.06, slant: 24.7, dpr });
      const edges = [...p.ok.matchAll(/M([\d.]+) ([\d.]+)(?:a([\d.]+))?/g)].map(m => [+m[1], +m[2] - +(m[3] ?? 0)]);
      for (const [x, y] of edges) { expect(Math.abs(x * dpr - Math.round(x * dpr))).to.be.below(.01); expect(Math.abs(y * dpr - Math.round(y * dpr))).to.be.below(.01); }
      expect(Math.abs(p.width * dpr - Math.round(p.width * dpr))).to.be.below(.01);
    }
  });
});
