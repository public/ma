import { fixture, html, expect } from '@open-wc/testing';
import '../src/elements/ma-mix.js';
import '../src/elements/ma-mark.js';
import '../src/elements/ma-moire.js';
import { Dwell } from '../src/core/dwell.js';
import type { Timers } from '../src/core/dwell.js';
import type { MaMix } from '../src/components/ma-mix.js';
import { doorFor, lend, directionFrom, transition } from '../src/core/rooms.js';

/* fake timers for the dwell state machine */
function clock(): Timers & { advance(ms: number): void } {
  let now = 0, id = 0; const q = new Map<number, [number, () => void]>();
  return {
    setTimeout: (f: () => void, ms: number) => { q.set(++id, [now + ms, f]); return id; },
    clearTimeout: (i: number | null | undefined) => q.delete(i!),
    advance(ms: number) { now += ms; for (const [i, [at, f]] of [...q]) if (at <= now) { q.delete(i); f(); } },
  };
}

describe('ma-mix', () => {
  it('prints two hidden-from-AT colour layers that follow the text', async () => {
    const el = await fixture<MaMix>(html`<ma-mix style="font-size:40px">Build less.</ma-mix>`);
    const layers = el.shadowRoot!.querySelectorAll('.layer');
    expect(layers.length).to.equal(2);
    layers.forEach(l => { expect(l.getAttribute('aria-hidden')).to.equal('true'); expect(l.textContent).to.equal('Build less.'); });
    el.textContent = 'Ship.'; await new Promise(r => setTimeout(r)); await el.updateComplete;
    expect(el.shadowRoot!.querySelector('.layer')!.textContent).to.equal('Ship.');
  });
  it('sets layers apart when unsettled, together when settled', async () => {
    const el = await fixture<MaMix>(html`<ma-mix unsettled>Draft</ma-mix>`);
    expect(getComputedStyle(el).getPropertyValue('--ma-off').trim()).to.equal('3px');
    el.unsettled = false; await el.updateComplete;
    expect(getComputedStyle(el).getPropertyValue('--ma-off').trim()).to.equal('0px');
  });
  it('is plain text on a dark surface', async () => {
    const wrap = await fixture(html`<div class="ma-dark"><ma-mix>Runs</ma-mix></div>`);
    const el = wrap.querySelector('ma-mix')!;
    expect(getComputedStyle(el.shadowRoot!.querySelector('.layer')!).display).to.equal('none');
    expect(getComputedStyle(el.shadowRoot!.querySelector('.src')!).color).to.not.equal('rgba(0, 0, 0, 0)');
  });
});

describe('ma-mark', () => {
  it('paints its stroke from colour A, with slanted ends on italics', async () => {
    const el = await fixture(html`<em><ma-mark>the part that matters</ma-mark></em>`);
    const mark = el.querySelector('ma-mark')!;
    await new Promise(r => requestAnimationFrame(r));
    expect(mark.style.getPropertyValue('--b')).to.match(/^url\("data:image\/svg\+xml,/);
    expect(mark.style.getPropertyValue('--l')).to.contain('L3%2086'); /* the italic left end */
  });
});

describe('ma-moire', () => {
  it('rows in one list draw one field: the same geometry in the list\'s coordinates', async () => {
    await import('../src/elements/ma-row.js');
    const list = await fixture(html`<div class="ma-sub" style="display:grid;grid-template-columns:repeat(12,1fr);width:1200px">
      <ma-row state="running" conflict="b">a</ma-row><ma-row state="running" conflict="a">b</ma-row></div>`);
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const [m1, m2] = [...list.querySelectorAll('ma-row')].map(r => r.shadowRoot!.querySelector('ma-moire')!);
    await m1.updateComplete; await m2.updateComplete;
    expect(m1._g!.cut).to.equal(m2._g!.cut);
    expect([m1._g!.cx, m1._g!.cy]).to.deep.equal([m2._g!.cx, m2._g!.cy]);
    expect(m2._g!.oy - m1._g!.oy).to.be.closeTo(m1.getBoundingClientRect().height, 0.5);
    expect(m1._g!.cx).to.be.below(0); /* the centre is outside the frame */
  });
  it('fills its parent and is hidden from assistive tech', async () => {
    const p = await fixture(html`<div style="position:relative;width:200px;height:60px"><ma-moire></ma-moire></div>`);
    const m = p.querySelector('ma-moire')!;
    expect(m.getAttribute('aria-hidden')).to.equal('true');
    expect(m.getBoundingClientRect().width).to.equal(200);
  });
});

describe('Dwell', () => {
  it('goes inside only after settling, and needs the cursor', () => {
    const t = clock(); const seen: boolean[] = [];
    const d = new Dwell({ dwell: 500, leave: 300, cursor: true, timers: t, onChange: v => seen.push(v) });
    d.setCentred(true); t.advance(1000);
    expect(seen).to.deep.equal([]);              // centred, but the cursor is elsewhere
    d.setOver(true); t.advance(400); d.scrolled(); t.advance(400);
    expect(seen).to.deep.equal([]);              // scrolling restarted the wait
    t.advance(200);
    expect(seen).to.deep.equal([true]);
  });
  it('leaves after a grace period, and a quick return cancels it', () => {
    const t = clock(); const seen: boolean[] = [];
    const d = new Dwell({ cursor: false, timers: t, onChange: v => seen.push(v) });
    d.setCentred(true); t.advance(500);
    d.setCentred(false); t.advance(100); d.setCentred(true); t.advance(1000);
    expect(seen).to.deep.equal([true]);          // the nudge did not flicker
    d.setCentred(false); t.advance(300);
    expect(seen).to.deep.equal([true, false]);
  });
});

describe('rooms', () => {
  it('finds the door for a URL and lends it the title for one transition', async () => {
    const root = await fixture(html`<div><h1 data-ma-title>Runs</h1><a data-ma-door href="run.html?id=7"><span data-ma-door-label>#7</span></a></div>`);
    const door = doorFor('run.html?id=7', root)!;
    expect(door.textContent).to.equal('#7');
    const giveBack = lend(door, root);
    expect(door.style.viewTransitionName).to.equal('ma-title');
    expect(root.querySelector('h1')!.style.viewTransitionName).to.equal('none');
    giveBack();
    expect(door.style.viewTransitionName).to.equal('');
  });
  it('names directions by depth', () => {
    expect(directionFrom(0, 1)).to.equal('deeper');
    expect(directionFrom(2, 1)).to.equal('back');
    expect(directionFrom(1, 1)).to.equal('across');
  });
  it('still runs the update where view transitions are missing', async () => {
    const saved = document.startViewTransition; (document as Partial<Document>).startViewTransition = undefined;
    let ran = false; await transition(async () => { ran = true; });
    document.startViewTransition = saved;
    expect(ran).to.be.true;
  });
});

describe('reduced motion', () => {
  it('is handled in the tokens: one place', async () => {
    const css = await (await fetch('/src/styles/tokens.css')).text();
    expect(css).to.match(/prefers-reduced-motion: reduce[\s\S]*--ma-t3: 1ms[\s\S]*--ma-drift: 0s/);
  });
});
