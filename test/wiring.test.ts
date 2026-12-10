import { fixture, html, expect } from '@open-wc/testing';
import { MaRow } from '../src/components/ma-row.js';
import { MaRef, MaNote } from '../src/components/ma-ref.js';
import { MaMix } from '../src/components/ma-mix.js';
import { MaMark } from '../src/components/ma-mark.js';
import { MaMoire } from '../src/components/ma-moire.js';
import { define } from '../src/core/define.js';
import '../src/elements/ma-row.js';
import '../src/elements/ma-ref.js';
import '../src/elements/ma-mix.js';
import '../src/elements/ma-mark.js';
import { setInkRenderer } from '../src/core/ink-renderer.js';
import { fake } from './ink.js';

/* subclasses under their own tags: ma's parts find each other by class, not by tag name */
class XRow extends MaRow {}
class XRef extends MaRef {}
class XMark extends MaMark {}
define('x-row-3xk', XRow); define('x-ref-3xk', XRef); define('x-mark-3xk', XMark);
void MaNote; void MaMix;

const frames = (n = 2) => new Promise<void>(r => { const go = (k: number) => k ? requestAnimationFrame(() => go(k - 1)) : r(); go(n); });

describe('components wired by class, not tag', () => {
  it('conflicting rows under another tag re-place each other\'s moiré', async () => {
    const list = await fixture(html`<main class="ma-grid" style="width:1200px"><div class="ma-sub" style="grid-column:2/-2">
      <x-row-3xk state="running" conflict="clashes with b">a</x-row-3xk><x-row-3xk state="running" conflict="clashes with a">b</x-row-3xk></div></main>`);
    await frames(3);
    const [a, b] = [...list.querySelectorAll<XRow>('x-row-3xk')];
    const moire = a.shadowRoot!.querySelector<MaMoire>('ma-moire')!;
    let placed = 0; const place = moire.place.bind(moire); moire.place = () => { placed++; place(); };
    b.conflict = 'clashes with A';   /* same length: nothing resizes, only the row asks */ await b.updateComplete; await frames(2);
    expect(placed).to.be.at.least(1);
  });
  it('a note lights a ref registered under another tag', async () => {
    const root = await fixture(html`<div><p>Text<x-ref-3xk for="xn1">1</x-ref-3xk></p><ma-note id="xn1" n="1">A note.</ma-note></div>`);
    root.querySelector('ma-note')!.dispatchEvent(new PointerEvent('pointerenter'));
    expect(root.querySelector('x-ref-3xk')!.hasAttribute('lit')).to.be.true;
  });
  it('ma-mix leaves bare the marks in its layers, whatever their tag', async () => {
    const mix = await fixture(html`<ma-mix>Build <x-mark-3xk>less</x-mark-3xk></ma-mix>`);
    await (mix as MaMix).updateComplete;
    const copies = [...mix.shadowRoot!.querySelectorAll('.layer x-mark-3xk')];
    expect(copies.length).to.equal(2);
    for (const c of copies) expect(c.hasAttribute('bare')).to.be.true;
  });
});

describe('ma-mark bare', () => {
  afterEach(() => setInkRenderer(null));
  it('is a property that reflects, and setting it drops the band', async () => {
    const r = fake(); setInkRenderer(r);
    const p = await fixture(html`<p>We <ma-mark>build less</ma-mark>.</p>`);
    const m = p.querySelector<MaMark>('ma-mark')!;
    await frames(3);
    expect(m.style.getPropertyValue('--ink')).to.not.equal('');
    m.bare = true; await m.updateComplete;
    expect(m.hasAttribute('bare')).to.be.true;
    expect(m.style.getPropertyValue('--ink')).to.equal('');
  });
});

describe('ma-ref and ma-note', () => {
  it('a ref with no note links nowhere, rather than to #undefined', async () => {
    const ref = await fixture(html`<ma-ref>1</ma-ref>`);
    const a = ref.shadowRoot!.querySelector('a')!;
    expect(a.hasAttribute('href')).to.be.false;
    expect(a.hasAttribute('aria-describedby')).to.be.false;
  });
  it('focus inside the note lights its ref', async () => {
    const root = await fixture(html`<div><p>Text<ma-ref for="fn1">1</ma-ref></p><ma-note id="fn1" n="1">See <a href="#x">the log</a>.</ma-note></div>`);
    root.querySelector<HTMLAnchorElement>('ma-note a')!.focus();
    expect(root.querySelector('ma-ref')!.hasAttribute('lit')).to.be.true;
    root.querySelector<HTMLAnchorElement>('ma-note a')!.blur();
    expect(root.querySelector('ma-ref')!.hasAttribute('lit')).to.be.false;
  });
  it('a note moved around the page adds no listeners again', async () => {
    const box = await fixture(html`<div></div>`);
    const note = document.createElement('ma-note');
    let added = 0; const add = note.addEventListener.bind(note);
    note.addEventListener = ((...a: Parameters<typeof add>) => { added++; add(...a); }) as typeof note.addEventListener;
    box.append(note); note.remove(); box.append(note);
    expect(added).to.equal(0);
  });
});

describe('ma-moire angle', () => {
  it('takes an angle of 0 as 0, not as unset', async () => {
    const draw = async (angle: string) => {
      const p = await fixture(html`<div style="position:relative;width:120px;height:120px;--ma-moire-angle:${angle}"><ma-moire pattern="lines"></ma-moire></div>`);
      const m = p.querySelector<MaMoire>('ma-moire')!;
      await frames(2); await m.formed; m.draw();
      const c = m.shadowRoot!.querySelector('canvas')!;
      return c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data.join();
    };
    expect(await draw('0')).to.not.equal(await draw('60'));
  });
});
