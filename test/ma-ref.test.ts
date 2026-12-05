import { fixture, html, expect } from '@open-wc/testing';
import '../src/elements/ma-ref.js';
import { onRhythm } from './rhythm.js';

describe('ma-ref + ma-note', () => {
  it('pointing at the reference lights both; leaving clears both', async () => {
    const root = await fixture(html`<div><p>Text<ma-ref for="n1">1</ma-ref></p><ma-note id="n1" n="1">A note.</ma-note></div>`);
    const ref = root.querySelector('ma-ref')!, note = root.querySelector('ma-note')!;
    ref.shadowRoot!.querySelector('a')!.dispatchEvent(new PointerEvent('pointerenter'));
    expect(ref.hasAttribute('lit') && note.hasAttribute('lit')).to.be.true;
    ref.shadowRoot!.querySelector('a')!.dispatchEvent(new PointerEvent('pointerleave'));
    expect(ref.hasAttribute('lit') || note.hasAttribute('lit')).to.be.false;
  });
  it('pointing at the note lights its reference', async () => {
    const root = await fixture(html`<div><p>Text<ma-ref for="n2">2</ma-ref></p><ma-note id="n2" n="2">B.</ma-note></div>`);
    root.querySelector('ma-note')!.dispatchEvent(new PointerEvent('pointerenter'));
    expect(root.querySelector('ma-ref')!.hasAttribute('lit')).to.be.true;
  });
  it('keyboard focus lights both too', async () => {
    const root = await fixture(html`<div><p>Text<ma-ref for="n3">3</ma-ref></p><ma-note id="n3" n="3">C.</ma-note></div>`);
    root.querySelector('ma-ref')!.shadowRoot!.querySelector('a')!.dispatchEvent(new FocusEvent('focus'));
    expect(root.querySelector('ma-note')!.hasAttribute('lit')).to.be.true;
  });
  it('notes sit on whole baselines and are accessible', async () => {
    const root = await fixture(html`<div style="width:200px"><p>Text<ma-ref for="n4">4</ma-ref></p><ma-note id="n4" n="4">Every size on this page is a step of one series.</ma-note></div>`);
    expect(onRhythm(root.querySelector('ma-note')!).ok).to.be.true;
    await expect(root).to.be.accessible();
  });
});
