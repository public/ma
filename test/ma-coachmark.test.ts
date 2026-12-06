import { fixture, html, expect, nextFrame, oneEvent } from '@open-wc/testing';
import { emulateMedia } from '@web/test-runner-commands';
import '../src/elements/ma-coachmark.js';
import '../src/elements/ma-row.js';
import type { MaCoachmark } from '../src/components/ma-coachmark.js';
import { onRhythm } from './rhythm.js';
import { contrast, token } from './contrast.js';

const settled = async (el: MaCoachmark) => { await el.updateComplete; await nextFrame(); await nextFrame(); };
const ds = (el: MaCoachmark) => [...el.shadowRoot!.querySelectorAll('svg path')].map(p => p.getAttribute('d'));

describe('ma-coachmark', () => {
  it('wraps what it marks, draws it at once on connect (no reveal), and keeps the words for assistive tech', async () => {
    let drawn = 0;
    const p = await fixture(html`<p @ma-drawn=${() => drawn++}>Migration <ma-coachmark shape="loop" person="sam" seed="r-5521">drops users.legacy_email</ma-coachmark> check it</p>`);
    const el = p.querySelector('ma-coachmark')!;
    await settled(el);
    expect(el.hasAttribute('data-wraps')).to.be.true;
    expect(ds(el)).to.have.length(1);
    expect(ds(el)[0]).to.match(/^M.*Z$/);
    expect(drawn).to.equal(0);
    const svg = el.shadowRoot!.querySelector('svg')!;
    expect(svg.getAttribute('aria-hidden')).to.equal('true');
    expect(getComputedStyle(svg).pointerEvents).to.equal('none');
    expect(p.textContent).to.contain('drops users.legacy_email');
    await expect(p).to.be.accessible();
  });

  it('the same person and seed draw the same mark; another seed another', async () => {
    const w = await fixture(html`<div style="font: 400 .8125rem / var(--ma-lh) var(--ma-mono)">
      <ma-coachmark shape="strike" person="kim" seed="tok-1">tok-rt-7f3a</ma-coachmark>
      <ma-coachmark shape="strike" person="kim" seed="tok-1">tok-rt-7f3a</ma-coachmark>
      <ma-coachmark shape="strike" person="kim" seed="tok-2">tok-rt-7f3a</ma-coachmark></div>`);
    const [a, b, c] = [...w.querySelectorAll('ma-coachmark')];
    await settled(a);
    expect(ds(a)[0]).to.equal(ds(b)[0]);   // drawn relative to itself, so the same wherever it is
    expect(ds(a)[0]).to.not.equal(ds(c)[0]);
  });

  it('in a row, a tick and an underline keep the row on its rhythm', async () => {
    const g = await fixture(html`<div class="ma-grid" style="width: 1000px"><div class="ma-sub" style="grid-column: 2 / -2">
      <ma-row state="passed"><span slot="id">#417</span>web · main<span slot="sub">approved by sam</span><ma-coachmark slot="end" shape="tick" person="sam" seed="dep-417"></ma-coachmark><span slot="end">13:20</span></ma-row>
      <ma-row state="failed"><span slot="id">unit</span>migrate_drops_legacy<span slot="sub">new · first failure</span><ma-coachmark shape="under" seed="t-4"></ma-coachmark></ma-row>
    </div></div>`);
    const [tickRow, underRow] = [...g.querySelectorAll('ma-row')];
    const tick = tickRow.querySelector('ma-coachmark')!, under = underRow.querySelector('ma-coachmark')!;
    await settled(tick); await settled(under);
    for (const r of [tickRow, underRow]) { expect(Math.round(onRhythm(r).units)).to.equal(4); expect(onRhythm(r).ok).to.be.true; }
    /* the tick is as tall as the row and stands in the line, clear of the time */
    const box = tick.shadowRoot!.querySelector('path')!.getBoundingClientRect(), row = tickRow.getBoundingClientRect();
    expect(box.height).to.be.at.least(row.height * .6);
    expect(box.top).to.be.at.least(row.top - 1); expect(box.bottom).to.be.at.most(row.bottom + 1);
    expect(box.right).to.be.at.most(tickRow.querySelector('span[slot=end]:last-of-type')!.getBoundingClientRect().left);
    /* the underline spans the row, under its text */
    const u = under.shadowRoot!.querySelector('path')!.getBoundingClientRect(), ur = underRow.getBoundingClientRect();
    expect(u.width).to.be.at.least(ur.width * .98);
    expect(u.top).to.be.above(ur.bottom - 10);
  });

  it('draw() reveals the mark at the pen\'s speed, then fires ma-drawn and stays still', async () => {
    const el = await fixture<MaCoachmark>(html`<ma-coachmark shape="loop" person="ola" seed="r-1">#4812</ma-coachmark>`);
    await settled(el);
    const still = ds(el)[0]!;
    const done = el.draw();
    await nextFrame(); await nextFrame();
    const part = ds(el)[0] ?? '';
    expect(part.length).to.be.below(still.length);
    const ev = oneEvent(el, 'ma-drawn');
    await done; await ev;
    expect(ds(el)[0]).to.equal(still);
  });

  it('a new seed is an event: it draws again; a resize only refits the still mark', async () => {
    const wrap = await fixture(html`<div style="width: 200px; font: 400 1rem / var(--ma-lh) var(--ma-sans)"><ma-coachmark shape="under" seed="a">runner-3 is back</ma-coachmark></div>`);
    const el = wrap.querySelector('ma-coachmark')!;
    await settled(el);
    let drawn = 0; el.addEventListener('ma-drawn', () => drawn++);
    const before = ds(el)[0];
    el.style.fontSize = '1.4rem';
    await nextFrame(); await nextFrame(); await nextFrame();
    expect(ds(el)[0]).to.not.equal(before);
    expect(drawn).to.equal(0);
    el.seed = 'b';
    await oneEvent(el, 'ma-drawn');
    expect(drawn).to.equal(1);
  });

  it('under reduced motion (--ma-t4 collapsed in tokens.css) the finished mark shows at once', async () => {
    await emulateMedia({ reducedMotion: 'reduce' });
    try {
      const el = await fixture<MaCoachmark>(html`<ma-coachmark shape="strike" person="kim" seed="t">tok-rt-7f3a</ma-coachmark>`);
      await settled(el);
      const still = ds(el)[0];
      const ev = oneEvent(el, 'ma-drawn');
      el.draw();
      await ev;
      expect(ds(el)[0]).to.equal(still);
    } finally { await emulateMedia({ reducedMotion: 'no-preference' }); }
  });

  it('a mark on another element: by for, by target, or a box', async () => {
    const w = await fixture(html`<div style="position: relative; width: 400px"><span id="v" style="font: 400 1rem / var(--ma-lh) var(--ma-sans)">a value</span><ma-coachmark shape="loop" for="v" seed="x"></ma-coachmark><ma-coachmark shape="loop" seed="x"></ma-coachmark></div>`);
    const [byFor, byTarget] = [...w.querySelectorAll('ma-coachmark')];
    byTarget.target = w.querySelector('#v');
    await settled(byFor); await settled(byTarget);
    expect(byFor.hasAttribute('data-wraps')).to.be.false;
    expect(ds(byFor)[0]).to.equal(ds(byTarget)[0]);
    const v = w.querySelector('#v')!.getBoundingClientRect(), loop = byFor.shadowRoot!.querySelector('path')!.getBoundingClientRect();
    expect(loop.left).to.be.below(v.left); expect(loop.right).to.be.above(v.right);
    expect(loop.top).to.be.below(v.top); expect(loop.bottom).to.be.above(v.bottom);
    byTarget.target = { x: 0, y: 0, width: 100, height: 20 };
    await settled(byTarget);
    expect(ds(byTarget)[0]).to.not.equal(ds(byFor)[0]);
  });

  it('takes a path from outside in place of the model', async () => {
    const el = await fixture<MaCoachmark>(html`<ma-coachmark shape="under" .path=${[[0, 1, 0], [.5, 1.1, .1], [1, 1, .2]]}>runner-3</ma-coachmark>`);
    await settled(el);
    expect(ds(el)[0]).to.match(/^M.*Z$/);
  });

  it('a strike runs through each line of wrapped text', async () => {
    const w = await fixture(html`<div style="width: 9rem; font: 400 1rem / var(--ma-lh) var(--ma-sans)"><ma-coachmark shape="strike" seed="s">the token for runner three was revoked</ma-coachmark></div>`);
    const el = w.querySelector('ma-coachmark')!;
    await settled(el);
    expect(ds(el).length).to.be.at.least(2);
  });

  it('its ink is at least 3:1 on the surface, by tone, in both themes', async () => {
    for (const theme of ['ma-light', 'ma-dark']) for (const tone of ['person', 'check']) {
      const w = await fixture(html`<p class=${theme} style="background: var(--ma-bg)"><ma-coachmark shape="loop" tone=${tone}>#4812</ma-coachmark></p>`);
      const el = w.querySelector('ma-coachmark')!;
      await settled(el);
      const ink = getComputedStyle(el.shadowRoot!.querySelector('svg')!).color;
      expect(contrast(ink, token(w, '--ma-bg')), `${theme} ${tone}`).to.be.at.least(3);
    }
  });

  /* the test browser's emulation of forced colours does not reach media queries, so this reads the
     rule itself; the Playwright screenshots check it on screen */
  it('in forced colours its ink, either tone, is CanvasText', async () => {
    const el = await fixture<MaCoachmark>(html`<ma-coachmark shape="loop" tone="check">#4812</ma-coachmark>`);
    await settled(el);
    const rules = el.shadowRoot!.adoptedStyleSheets.flatMap(s => [...s.cssRules]);
    const forced = rules.find((r): r is CSSMediaRule => r instanceof CSSMediaRule && r.conditionText.includes('forced-colors: active'))!;
    const style = [...forced.cssRules].find((r): r is CSSStyleRule => r instanceof CSSStyleRule)!;
    expect(style.selectorText).to.contain('svg.check');
    expect(style.style.color.toLowerCase()).to.equal('canvastext');
  });
});
