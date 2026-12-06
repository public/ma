import { fixture, html, expect } from '@open-wc/testing';
import '../src/elements/ma-term.js';
import type { MaTerm } from '../src/components/ma-term.js';
import { onRhythm } from './rhythm.js';
import { token } from './contrast.js';

const sr = (el: Element, sel: string) => el.shadowRoot!.querySelector<HTMLElement>(sel)!;
const words = (el: Element, sel: string) => sr(el, sel).textContent!.trim();

async function term(attrs: string, width = 600) {
  const wrap = await fixture(html`<div></div>`);
  wrap.setAttribute('style', `width: ${width}px`);
  wrap.innerHTML = `<ma-term ${attrs}></ma-term>`;
  const el = wrap.querySelector('ma-term')!; await el.updateComplete;
  return el;
}
const ACTIVE = 'state="active" start="2026-11-20" end="2026-12-20" now="2026-12-06"';
const EXPIRED = 'state="expired" start="2026-09-01" end="2026-12-01"';
const STOPPED = 'state="stopped" verb="revoked" by="dana" start="2026-11-02" stop="2026-12-04" end="2026-12-12"';

describe('ma-term', () => {
  it('is three baselines tall in every state', async () => {
    for (const a of [ACTIVE, EXPIRED, STOPPED]) {
      const el = await term(a, 390);
      expect(Math.round(onRhythm(el).units), a).to.equal(6);
      expect(onRhythm(el).ok).to.be.true;
    }
  });
  it('active: what has run in ink, the rest of the term still to come, and the days left in words', async () => {
    const el = await term(ACTIVE);
    expect(words(el, '.note')).to.equal('14 days left');
    expect(words(el, '[part=start]')).to.equal('started 20 Nov');
    expect(words(el, '[part=end]')).to.equal('ends 20 Dec');
    expect(getComputedStyle(sr(el, '.used')).backgroundColor).to.equal(token(el, '--ma-fg'));
    expect(sr(el, '.used').getBoundingClientRect().width).to.be.closeTo(600 * 16 / 30, 0.5);
    expect(getComputedStyle(sr(el, '.rest')).display).to.not.equal('none');
    expect(getComputedStyle(sr(el, '.cut')).display).to.equal('none');
  });
  it('expired: ran to its end tick, dimmed, "ended 1 Dec, as set"', async () => {
    const el = await term(EXPIRED);
    expect(words(el, '.note')).to.equal('expired');
    expect(words(el, '[part=end]')).to.equal('ended 1 Dec, as set');
    const used = sr(el, '.used').getBoundingClientRect(), tick = sr(el, '.end-tick').getBoundingClientRect();
    expect(used.width).to.be.closeTo(600, 0.5);
    expect(tick.right).to.be.closeTo(used.right, 0.5);
    expect(getComputedStyle(sr(el, '.used')).backgroundColor).to.equal(token(el, '--ma-fg-2'));
    for (const s of ['.rest', '.unused', '.cut']) expect(getComputedStyle(sr(el, s)).display, s).to.equal('none');
  });
  it('stopped: cut short at the stop in colour B, with who and when, and the unused days left empty', async () => {
    const el = await term(STOPPED);
    expect(words(el, '.note')).to.equal('revoked 4 Dec by dana · 8 days unused');
    expect(words(el, '[part=end]')).to.equal('would end 12 Dec');
    const cut = sr(el, '.cut'), unused = sr(el, '.unused');
    expect(cut.getBoundingClientRect().left + 1).to.be.closeTo(600 * 32 / 40 + el.getBoundingClientRect().left, 0.5);
    expect(getComputedStyle(cut).backgroundColor).to.equal(token(el, '--ma-b-text'));
    expect(getComputedStyle(sr(el, '.act')).color).to.equal(token(el, '--ma-b-text'));
    expect(getComputedStyle(sr(el, '.note')).color, 'the unused days stay quiet').to.equal(token(el, '--ma-fg-2'));
    expect(getComputedStyle(unused).backgroundColor).to.equal('rgba(0, 0, 0, 0)');
    expect(getComputedStyle(unused).boxShadow).to.contain('inset');
  });
  it('says each state differently in words, without relying on the drawing', async () => {
    const all = await Promise.all([ACTIVE, EXPIRED, STOPPED].map(async a => { const el = await term(a); return el.shadowRoot!.textContent!.replace(/\s+/g, ' ').trim(); }));
    expect(new Set(all).size).to.equal(3);
    const el = await term(STOPPED);
    expect(sr(el, '.bar').getAttribute('aria-hidden')).to.equal('true');
    await expect(el).to.be.accessible();
  });
  it('keeps the note inside its box for a stop near either end, on a phone', async () => {
    for (const stop of ['2026-11-04', '2026-12-10']) {
      const el = await term(`state="stopped" verb="revoked" by="dana" start="2026-11-02" stop="${stop}" end="2026-12-12"`, 342);
      const box = el.getBoundingClientRect(), note = sr(el, '.note .say').getBoundingClientRect();
      expect(note.left, stop).to.be.at.least(box.left - 0.5);
      expect(note.right, stop).to.be.at.most(box.right + 0.5);
      expect(onRhythm(el).ok).to.be.true;
    }
  });
  it('writes dates as the day in UTC, the same in every time zone', async () => {
    const el = await term('state="expired" start="2026-09-01T00:00:00Z" end="2026-12-01T00:30:00+01:00"');
    expect(words(el, '[part=start]')).to.equal('started 1 Sep');
    expect(words(el, '[part=end]')).to.equal('ended 30 Nov, as set');
  });
  it('speaks in the interface voice, with dates and counts in the machine voice', async () => {
    const el = await term(STOPPED);
    const mono = getComputedStyle(document.documentElement).getPropertyValue('--ma-mono').trim();
    expect(getComputedStyle(el).fontFamily).to.not.equal(mono);
    for (const v of el.shadowRoot!.querySelectorAll('.v')) expect(getComputedStyle(v).fontFamily).to.equal(mono);
    expect([...el.shadowRoot!.querySelectorAll('.v')].map(v => v.textContent)).to.deep.equal(['4 Dec', '8', '2 Nov', '12 Dec']);
  });
  it('takes a format for dates', async () => {
    const el = await term(EXPIRED) as MaTerm;
    el.format = d => d.toISOString().slice(0, 10); await el.updateComplete;
    expect(words(el, '[part=end]')).to.equal('ended 2026-12-01, as set');
  });
  it('one day, in the singular; the last day says so', async () => {
    expect(words(await term('state="stopped" start="2026-11-01" stop="2026-11-29" end="2026-11-30"'), '.note')).to.equal('stopped 29 Nov · 1 day unused');
    expect(words(await term('state="active" start="2026-11-01" end="2026-11-30" now="2026-11-30"'), '.note')).to.equal('ends today');
  });
});
