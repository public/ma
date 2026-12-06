import { fixture, html, expect } from '@open-wc/testing';
import '../src/elements/ma-row.js';
import type { MaRow } from '../src/components/ma-row.js';
import { follow, followed, through, trail, transition } from '../src/core/rooms.js';
import { contrast, over, token } from './contrast.js';
import { onRhythm, halfBaselinePx } from './rhythm.js';

/* rooms.css is not part of ma.css: load it as a page using rooms would */
before(async () => {
  const link = document.createElement('link'); link.rel = 'stylesheet'; link.href = '/src/styles/rooms.css';
  const loaded = new Promise(r => { link.onload = r; }); document.head.append(link); await loaded;
});
const fresh = () => { sessionStorage.removeItem('ma-follow'); sessionStorage.removeItem('ma-follow-keyed'); document.documentElement.dataset.maDepth = '1'; };
const after = (el: Element) => getComputedStyle(el, '::after');
const runs = (width = 1280) => fixture(html`<main class="ma-grid" style="width:${width}px">
  <div class="ma-sub">
    <ma-row state="passed" href="#4183" data-ma-follow="4183"><span slot="id">#4183</span>main</ma-row>
    <ma-row state="failed" href="#4182" data-ma-follow="4182"><span slot="id">#4182</span>feat/invoice-currency</ma-row>
    <ma-row state="running" progress="40" href="#4184" data-ma-follow="4184"><span slot="id">#4184</span>fix/invoice-lock</ma-row>
  </div></main>`);
const row = (g: Element, key: string) => g.querySelector<MaRow>(`[data-ma-follow="${key}"]`)!;

describe('following: the trail', () => {
  beforeEach(fresh);
  it('remembers the item you went through at each depth, and forgets deeper ones when you choose again', () => {
    through('4182', 1); through('migrate', 2); through('l214', 3);
    expect(trail()).to.deep.equal([null, '4182', 'migrate', 'l214']);
    through('4183', 1);
    expect(trail()).to.deep.equal([null, '4183']);
  });
  it('looks for what you went through here first, then what you followed to get here', () => {
    through('4182', 1); through('migrate', 2);
    expect(followed(2)).to.deep.equal(['migrate', '4182']);
    expect(followed(1)).to.deep.equal(['4182']);
    expect(followed(3)).to.deep.equal(['migrate', '4182']);
    expect(followed(0)).to.deep.equal([]);
  });
  it('marks one item: the first key that matches, and says so in words', async () => {
    const g = await runs();
    expect(follow(g)).to.equal(null);                                  // nothing followed yet: no marker
    through('4182', 1);
    const el = follow(g)!;
    expect(el).to.equal(row(g, '4182'));
    expect(el.getAttribute('aria-current')).to.equal('true');
    through('4183', 1); follow(g);
    expect(g.querySelectorAll('[data-ma-followed]').length).to.equal(1);
    expect(row(g, '4182').hasAttribute('aria-current')).to.be.false;  // the one rooms set is taken back
  });
  it('never leaves two items marked, so a room change never has two markers to move', async () => {
    const g = await runs();
    row(g, '4183').setAttribute('data-ma-followed', ''); row(g, '4184').setAttribute('data-ma-followed', '');
    through('4182', 1); follow(g);
    expect([...g.querySelectorAll('[data-ma-followed]')]).to.deep.equal([row(g, '4182')]);
  });
  it('goes through an item on a click on its link, and marks it at once', async () => {
    const g = await runs();
    g.addEventListener('click', e => e.preventDefault());
    const a = await fixture(html`<ul><li data-ma-follow="build"><a href="#build">build</a></li><li data-ma-follow="test"><a href="#test">test</a></li></ul>`);
    a.querySelector<HTMLElement>('[href="#test"]')!.click();
    expect(trail()[1]).to.equal('test');
    expect(a.querySelector('[data-ma-follow="test"]')!.hasAttribute('data-ma-followed')).to.be.true;
    row(g, '4183').click();                                              // a row with an href is a link too
    expect(trail()[1]).to.equal('4183');
  });
});

describe('following: the marker', () => {
  beforeEach(fresh);
  for (const width of [390, 1280]) {
    it(`at ${width}: one baseline tall, on the row's bar, and ends one dot short of it, before the state shape`, async () => {
      const g = await runs(width);
      const failed = row(g, '4182'), before = failed.getBoundingClientRect().height, wide = document.documentElement.scrollWidth;
      through('4182', 1); follow(g); await failed.updateComplete;
      const m = after(failed), r = failed.getBoundingClientRect(), h = halfBaselinePx();
      expect(failed.getBoundingClientRect().height).to.equal(before);   // the row keeps its height
      expect(parseFloat(m.height)).to.be.closeTo(2 * h, .5);
      expect(parseFloat(m.top)).to.be.closeTo(h, .5);                   // where the row's own bar is
      const bar = getComputedStyle(failed, '::before'), end = r.right - parseFloat(m.right);
      const barLeft = r.left + parseFloat(bar.left);
      expect(parseFloat(bar.top)).to.be.closeTo(parseFloat(m.top), .5);
      expect(parseFloat(bar.height)).to.be.closeTo(parseFloat(m.height), .5);
      const r1 = parseFloat(getComputedStyle(document.documentElement).fontSize) / 1.618 / 1.618;
      expect(barLeft - end).to.be.closeTo(r1, .5);                      // a gap of one dot, then the bar
      const shape = failed.shadowRoot!.querySelector('ma-status')!.getBoundingClientRect();
      expect(end).to.be.below(shape.left);
      expect(r.left + parseFloat(m.left)).to.be.closeTo(g.getBoundingClientRect().left, .5);   // from the page's edge
      expect(document.documentElement.scrollWidth).to.equal(wide);     // reaching left adds no sideways scroll
    });
  }
  it('sits on a plain item\'s first line, on the rhythm', async () => {
    const log = await fixture(html`<main class="ma-grid" style="width:1280px"><div class="ma-sub"><p style="grid-column:1/-1" data-ma-follow="l214">error: lock timeout after 600 s</p></div></main>`);
    through('l214', 1); const p = follow(log)!;
    expect(parseFloat(after(p).top)).to.equal(0);
    expect(Math.round(parseFloat(after(p).height) / halfBaselinePx())).to.equal(2);
    expect(onRhythm(p).ok).to.be.true;
  });
  it('is drawn in colour B at 3:1 or more, in both themes', async () => {
    for (const theme of ['ma-light', 'ma-dark']) {
      const g = await fixture(html`<main class="ma-grid ${theme}" style="width:1280px"><div class="ma-sub"><p style="grid-column:1/-1" data-ma-follow="x">x</p></div></main>`);
      through('x', 1); const p = follow(g)!;
      const ink = after(p).backgroundImage.match(/(?:rgba?|color)\([^)]*\)/)![0];
      const bg = token(g, '--ma-bg');
      expect(contrast(over(ink, bg), bg), theme).to.be.at.least(3);
    }
  });
  it('is named for the room change, and moves at the pace of the room', async () => {
    const g = await runs(); through('4183', 1); const el = follow(g)!;
    expect(after(el).viewTransitionName).to.equal('ma-follow');
    const css = await (await fetch('/src/styles/rooms.css')).text();
    expect(css).to.match(/::view-transition-group\(ma-follow\) \{ animation-duration: var\(--ma-through\)/);
  });
});

describe('following: in a single-page app', () => {
  beforeEach(fresh);
  it('goes deeper and back with transition(): the marker moves to the same thing, and back to the item you went through', async () => {
    const view = await fixture(html`<main class="ma-grid" style="width:1280px"><div class="ma-sub" id="v"></div></main>`);
    const v = view.querySelector('#v')!;
    const list = () => { v.innerHTML = '<ma-row state="passed" href="#4183" data-ma-follow="4183">main</ma-row><ma-row state="failed" href="#4182" data-ma-follow="4182">feat/invoice-currency</ma-row>'; };
    const jobs = () => { v.innerHTML = '<ma-row state="passed" data-ma-follow="4182/build">build</ma-row><ma-row state="failed" data-ma-follow="4182">migrate</ma-row>'; };
    list(); follow();
    expect(v.querySelector('[data-ma-followed]')).to.equal(null);
    through(v.querySelector('[data-ma-follow="4182"]')!);
    await transition(jobs, { type: 'deeper' });
    expect(document.documentElement.dataset.maDepth).to.equal('2');   // moved one step, as update() left it
    expect(v.querySelector('[data-ma-followed]')!.textContent).to.equal('migrate');
    await transition(list, { type: 'back' });
    expect(document.documentElement.dataset.maDepth).to.equal('1');
    expect(v.querySelector('[data-ma-followed]')!.getAttribute('data-ma-follow')).to.equal('4182');
  });
  it('moves keyboard focus to the followed item when you went by keyboard, adding no tab stop', async () => {
    const view = await fixture(html`<main class="ma-grid" style="width:1280px"><div class="ma-sub" id="v"></div></main>`);
    const v = view.querySelector('#v')!;
    through('l214', 1);
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    await transition(() => { v.innerHTML = '<p style="grid-column:1/-1" data-ma-follow="l213">waiting for lock</p><p style="grid-column:1/-1" data-ma-follow="l214">error: lock timeout</p>'; }, { type: 'deeper' });
    const p = v.querySelector('[data-ma-follow="l214"]')!;
    expect(document.activeElement).to.equal(p);
    expect(p.getAttribute('tabindex')).to.equal('-1');
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    (document.activeElement as HTMLElement).blur();
    await transition(() => {}, { type: 'across' });
    expect(document.activeElement).to.equal(document.body);           // by pointer: focus stays put
  });
  it('does not make the room change fail', async () => {
    const g = await runs(); through('4182', 1); follow(g);
    let failed = false;
    const vt = document.startViewTransition!(() => { through('4183', 1); follow(g); });
    await vt.ready.catch(() => { failed = true; }); await vt.finished.catch(() => {});
    expect(failed).to.be.false;
  });
});

describe('following: beside a conflict', () => {
  beforeEach(fresh);
  it('gives way to a conflict moiré in the same margin', async () => {
    const g = await fixture(html`<main class="ma-grid" style="width:1280px"><div class="ma-sub"><ma-row state="running" conflict="#4181 is also deploying to eu-west" moire="beside" data-ma-follow="4184">fix/invoice-lock</ma-row></div></main>`);
    through('4184', 1); const el = follow(g)!;
    expect(after(el).display).to.equal('none');
    expect(el.getAttribute('aria-current')).to.equal('true');
  });
});
