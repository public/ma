import { fixture, html, expect, nextFrame, oneEvent } from '@open-wc/testing';
import { emulateMedia } from '@web/test-runner-commands';
import '../src/elements/ma-coachmark.js';
import '../src/elements/ma-row.js';
import type { MaCoachmark } from '../src/components/ma-coachmark.js';
import { setInkRenderer } from '../src/core/ink-renderer.js';
import { onRhythm } from './rhythm.js';
import { contrast, token } from './contrast.js';
import { fake, markOf, inkPoints, bbox } from './ink.js';
import type { Fake } from './ink.js';

const settled = async (el: MaCoachmark) => { await el.updateComplete; await nextFrame(); await nextFrame(); };

/* ma draws no ink: these tests install a fake renderer for the page and read what ma gives it */
describe('ma-coachmark', () => {
  let r: Fake;
  beforeEach(() => { r = fake(); setInkRenderer(r); });
  afterEach(() => setInkRenderer(null));
  const pts = (el: Element) => JSON.stringify(markOf(r, el)!.strokes.map(s => s.points));

  it('wraps what it marks, shows the finished mark on connect (no reveal), and keeps the words for assistive tech', async () => {
    let drawn = 0;
    const p = await fixture(html`<p @ma-drawn=${() => drawn++}>Migration <ma-coachmark shape="loop" person="sam" seed="r-5521">drops users.legacy_email</ma-coachmark> check it</p>`);
    const el = p.querySelector('ma-coachmark')!;
    await settled(el);
    expect(el.hasAttribute('data-wraps')).to.be.true;
    expect(markOf(r, el)!.strokes).to.have.length(1);
    expect(r.frames.filter(f => f.mark.element === el).every(f => f.final)).to.be.true;
    expect(drawn).to.equal(0);
    const canvas = el.shadowRoot!.querySelector('canvas')!;
    expect(canvas.hidden).to.be.false;
    expect(canvas.getAttribute('aria-hidden')).to.equal('true');
    expect(getComputedStyle(canvas).pointerEvents).to.equal('none');
    expect(p.textContent).to.contain('drops users.legacy_email');
    await expect(p).to.be.accessible();
  });

  it('the same person and seed give the same mark; another seed another', async () => {
    const w = await fixture(html`<div style="font: 400 .8125rem / var(--ma-lh) var(--ma-mono)">
      <ma-coachmark shape="strike" person="kim" seed="tok-1">tok-rt-7f3a</ma-coachmark>
      <ma-coachmark shape="strike" person="kim" seed="tok-1">tok-rt-7f3a</ma-coachmark>
      <ma-coachmark shape="strike" person="kim" seed="tok-2">tok-rt-7f3a</ma-coachmark></div>`);
    const [a, b, c] = [...w.querySelectorAll('ma-coachmark')];
    await settled(a);
    expect(pts(a)).to.equal(pts(b));   // fitted relative to itself, so the same wherever it is
    expect(pts(a)).to.not.equal(pts(c));
    expect(markOf(r, a)!.seed).to.equal(markOf(r, b)!.seed);
  });

  it('in a row, a tick and an underline keep the row on its rhythm', async () => {
    const g = await fixture(html`<div class="ma-grid" style="width: 1000px"><div class="ma-sub" style="grid-column: 2 / -2">
      <ma-row state="passed"><span slot="id">#417</span>web · main<span slot="sub">approved by sam</span><ma-coachmark slot="end" shape="tick" person="sam" seed="dep-417"></ma-coachmark><span slot="end">13:20</span></ma-row>
      <ma-row state="failed"><span slot="id">unit</span>migrate_drops_legacy<span slot="sub">new · first failure</span><ma-coachmark shape="under" seed="t-4"></ma-coachmark></ma-row>
    </div></div>`);
    const [tickRow, underRow] = [...g.querySelectorAll('ma-row')];
    const tick = tickRow.querySelector('ma-coachmark')!, under = underRow.querySelector('ma-coachmark')!;
    await settled(tick); await settled(under);
    for (const row of [tickRow, underRow]) { expect(Math.round(onRhythm(row).units)).to.equal(4); expect(onRhythm(row).ok).to.be.true; }
    /* the tick is as tall as the row and stands in the line, clear of the time */
    const box = bbox(inkPoints(r, tick).flat()), row = tickRow.getBoundingClientRect();
    expect(box.height).to.be.at.least(row.height * .5);
    expect(box.top).to.be.at.least(row.top - 1); expect(box.bottom).to.be.at.most(row.bottom + 1);
    expect(box.right).to.be.at.most(tickRow.querySelector('span[slot=end]:last-of-type')!.getBoundingClientRect().left);
    /* the underline spans the row, under its text */
    const u = bbox(inkPoints(r, under).flat()), ur = underRow.getBoundingClientRect();
    expect(u.width).to.be.at.least(ur.width * .95);
    expect(u.top).to.be.above(ur.bottom - 12);
  });

  const truncated = (shape: string) => fixture<HTMLDivElement>(html`<div style="position:relative;width:200px;font:400 .8125rem / var(--ma-lh) var(--ma-mono)">
    <div class="line" style="white-space:nowrap;overflow:clip;text-overflow:ellipsis"><span id="cut">new · first failure, on #2210, and on every run since then</span></div>
    <ma-coachmark shape=${shape} for="cut" seed="t-4"></ma-coachmark></div>`);
  const right = (box: Element) => bbox(inkPoints(r, box.querySelector('ma-coachmark')!).flat()).right - box.getBoundingClientRect().left;
  for (const shape of ['under', 'loop', 'strike']) {
    it(`${shape}: marks a truncated target only as far as it shows, and again when that changes`, async () => {
      const box = await truncated(shape), el = box.querySelector('ma-coachmark')!;
      await settled(el);
      expect(right(box)).to.be.within(180, 225);
      box.style.width = '120px';
      await nextFrame(); await settled(el);
      expect(right(box)).to.be.within(100, 145);
    });
  }

  it('draws nothing on a target wholly cut off, and leaves a target in a scroller whole', async () => {
    const box = await truncated('under'), el = box.querySelector('ma-coachmark')!, line = box.querySelector<HTMLElement>('.line')!;
    await settled(el);
    const canvas = el.shadowRoot!.querySelector('canvas')!;
    line.style.width = '0';
    await nextFrame(); await settled(el);
    expect(canvas.hidden, 'wholly cut off').to.be.true;
    line.style.cssText = 'white-space:nowrap;overflow:auto;width:200px';
    await nextFrame(); await settled(el);
    expect(canvas.hidden, 'scroller').to.be.false;
    expect(right(box), 'scroller').to.be.above(300);
  });

  /* a panel moved off to the side of its viewport, mark and target together in one shadow root */
  it('marks a target that shares its shadow root, whatever cuts the two of them off', async () => {
    const box = await fixture<HTMLDivElement>(html`<div style="overflow:hidden;width:200px"><div class="host" style="position:relative;translate:100% 0"></div></div>`);
    const root = box.querySelector('.host')!.attachShadow({ mode: 'open' });
    root.innerHTML = '<span id="t">the words</span><ma-coachmark shape="under" for="t" seed="t-4"></ma-coachmark>';
    const el = root.querySelector('ma-coachmark')!;
    await settled(el);
    expect(el.shadowRoot!.querySelector('canvas')!.hidden).to.be.false;
  });
  /* in a row the mark is slotted into a truncating cell, but laid over the row: the cell doesn't cut it */
  for (const [what, slot] of [['name', ''], ['sub', 'sub'], ['sub', '']] as const) {
    it(`keeps a row's ${what} mark, slotted ${slot || 'as the name'}, inside the row`, async () => {
      const long = 'new_migration_that_drops_the_users_table_and_every_index_on_it';
      const box = await fixture<HTMLDivElement>(html`<div style="width:300px"><ma-row><span slot="id">unit</span>
        ${what === 'name' ? html`<span id="long">${long}</span>` : html`<span slot="sub" id="long">${long}</span>`}
        <ma-coachmark slot=${slot} shape="under" for="long" seed="t-4"></ma-coachmark></ma-row></div>`);
      const el = box.querySelector('ma-coachmark')!;
      await nextFrame(); await settled(el);
      expect(el.shadowRoot!.querySelector('canvas')!.hidden).to.be.false;
      expect(box.scrollWidth).to.be.at.most(300);
    });
  }

  /* a line truncated by a component's own boxes, the marked words slotted into it */
  for (const [name, inside] of [['a box in a shadow root', '<div class="line" style="white-space:nowrap;overflow:clip"><slot></slot></div>'],
    ['a slot with no box of its own', '<div style="white-space:nowrap;overflow:clip"><slot style="overflow:hidden"></slot></div>']] as const) {
    it(`trims the mark of a slotted target to ${name}`, async () => {
      const box = await fixture<HTMLDivElement>(html`<div style="position:relative;width:200px"><div class="host"><span id="slotted">new · first failure, on #2210, and on every run since then</span></div>
        <ma-coachmark shape="under" for="slotted" seed="t-4"></ma-coachmark></div>`);
      box.querySelector('.host')!.attachShadow({ mode: 'open' }).innerHTML = inside;
      const el = box.querySelector('ma-coachmark')!;
      await nextFrame(); await settled(el);
      expect(el.shadowRoot!.querySelector('canvas')!.hidden).to.be.false;
      expect(right(box)).to.be.within(150, 250);
    });
  }

  it('draw() asks for frames along the reveal at the pen\'s speed, then fires ma-drawn and stays still', async () => {
    const el = await fixture<MaCoachmark>(html`<ma-coachmark shape="loop" person="ola" seed="r-1">#4812</ma-coachmark>`);
    await settled(el);
    r.frames.length = 0;
    const done = el.draw();
    await nextFrame(); await nextFrame();
    expect(r.frames.some(f => !f.final && f.t < f.mark.duration)).to.be.true;
    const ev = oneEvent(el, 'ma-drawn');
    await done; await ev;
    expect(r.frames.at(-1)!.final).to.be.true;
  });

  it('a new seed is an event: it draws again; a resize only refits the still mark', async () => {
    const wrap = await fixture(html`<div style="width: 200px; font: 400 1rem / var(--ma-lh) var(--ma-sans)"><ma-coachmark shape="under" seed="a">runner-3 is back</ma-coachmark></div>`);
    const el = wrap.querySelector('ma-coachmark')!;
    await settled(el);
    let drawn = 0; el.addEventListener('ma-drawn', () => drawn++);
    const before = pts(el);
    r.frames.length = 0;
    el.style.fontSize = '1.4rem';
    await nextFrame(); await nextFrame(); await nextFrame();
    expect(pts(el)).to.not.equal(before);
    expect(r.frames.every(f => f.final)).to.be.true;
    expect(drawn).to.equal(0);
    el.seed = 'b';
    await oneEvent(el, 'ma-drawn');
    expect(drawn).to.equal(1);
  });

  it('under reduced motion (--ma-t4 collapsed in tokens.css) only the finished mark is asked for', async () => {
    await emulateMedia({ reducedMotion: 'reduce' });
    try {
      const el = await fixture<MaCoachmark>(html`<ma-coachmark shape="strike" person="kim" seed="t">tok-rt-7f3a</ma-coachmark>`);
      await settled(el);
      r.frames.length = 0;
      const ev = oneEvent(el, 'ma-drawn');
      el.draw();
      await ev; await nextFrame();
      expect(markOf(r, el)!.reducedMotion).to.be.true;
      expect(r.frames.length).to.be.at.least(1);
      expect(r.frames.every(f => f.final)).to.be.true;
    } finally { await emulateMedia({ reducedMotion: 'no-preference' }); }
  });

  it('a mark on another element: by for, by target, or a box', async () => {
    const w = await fixture(html`<div style="position: relative; width: 400px"><span id="v" style="font: 400 1rem / var(--ma-lh) var(--ma-sans)">a value</span><ma-coachmark shape="loop" for="v" seed="x"></ma-coachmark><ma-coachmark shape="loop" seed="x"></ma-coachmark></div>`);
    const [byFor, byTarget] = [...w.querySelectorAll('ma-coachmark')];
    byTarget.target = w.querySelector('#v');
    await settled(byFor); await settled(byTarget);
    expect(byFor.hasAttribute('data-wraps')).to.be.false;
    expect(pts(byFor)).to.equal(pts(byTarget));
    const v = w.querySelector('#v')!.getBoundingClientRect(), loop = bbox(inkPoints(r, byFor).flat());
    expect(loop.left).to.be.below(v.left); expect(loop.right).to.be.above(v.right);
    expect(loop.top).to.be.below(v.top); expect(loop.bottom).to.be.above(v.bottom);
    byTarget.target = { x: 0, y: 0, width: 100, height: 20 };
    await settled(byTarget);
    expect(pts(byTarget)).to.not.equal(pts(byFor));
  });

  it('takes a path from outside in place of the model', async () => {
    const el = await fixture<MaCoachmark>(html`<ma-coachmark shape="under" .path=${[[0, 1, 0], [.5, 1.1, .1], [1, 1, .2]]}>runner-3</ma-coachmark>`);
    await settled(el);
    const s = markOf(r, el)!.strokes[0];
    expect(s.points).to.have.length(3);
    expect(s.plan).to.be.undefined;
  });

  it('a strike runs through each line of wrapped text', async () => {
    const w = await fixture(html`<div style="width: 9rem; font: 400 1rem / var(--ma-lh) var(--ma-sans)"><ma-coachmark shape="strike" seed="s">the token for runner three was revoked</ma-coachmark></div>`);
    const el = w.querySelector('ma-coachmark')!;
    await settled(el);
    expect(markOf(r, el)!.strokes.length).to.be.at.least(2);
  });

  it('the colour it gives the renderer is at least 3:1 on the surface, by tone, in both themes', async () => {
    for (const theme of ['ma-light', 'ma-dark']) for (const tone of ['person', 'check']) {
      const w = await fixture(html`<p class=${theme} style="background: var(--ma-bg)"><ma-coachmark shape="loop" tone=${tone}>#4812</ma-coachmark></p>`);
      const el = w.querySelector('ma-coachmark')!;
      await settled(el);
      const m = markOf(r, el)!;
      expect(m.tone).to.equal(tone);
      expect(m.theme).to.equal(theme === 'ma-dark' ? 'dark' : 'light');
      expect(contrast(m.colour, token(w, '--ma-bg')), `${theme} ${tone}`).to.be.at.least(3);
    }
  });

  /* the test browser's emulation of forced colours does not reach media queries, so this reads the
     rule itself; the Playwright screenshots check it on screen */
  it('in forced colours the colour it gives, either tone, is CanvasText', async () => {
    const el = await fixture<MaCoachmark>(html`<ma-coachmark shape="loop" tone="check">#4812</ma-coachmark>`);
    await settled(el);
    const rules = el.shadowRoot!.adoptedStyleSheets.flatMap(s => [...s.cssRules]);
    const forced = rules.find((x): x is CSSMediaRule => x instanceof CSSMediaRule && x.conditionText.includes('forced-colors: active'))!;
    const style = [...forced.cssRules].find((x): x is CSSStyleRule => x instanceof CSSStyleRule)!;
    expect(style.selectorText).to.contain('canvas.check');
    expect(style.style.color.toLowerCase()).to.equal('canvastext');
  });
});
