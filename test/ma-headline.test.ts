import { fixture, html, expect } from '@open-wc/testing';
import '../src/elements/ma-headline.js';
import '../src/elements/ma-mix.js';
import '../src/elements/ma-mark.js';
import { halfBaselinePx } from './rhythm.js';

describe('ma-headline', () => {
  it('is a heading of the given level', async () => {
    const el = await fixture(html`<ma-headline level="2">Runs</ma-headline>`);
    expect(el.getAttribute('role')).to.equal('heading');
    expect(el.getAttribute('aria-level')).to.equal('2');
  });
  it('sets every line on whole baselines', async () => {
    const el = await fixture(html`<ma-headline style="width:300px">Build less. Ship the part that matters.</ma-headline>`);
    const lines = el.getBoundingClientRect().height / (halfBaselinePx() * 2);
    expect(Math.abs(lines - Math.round(lines))).to.be.below(0.01);
  });
  it('marks its break for the structure overlay', async () => {
    const el = await fixture(html`<ma-headline break>Build less.</ma-headline>`);
    expect(el.hasAttribute('data-ma-break')).to.be.true;
  });
  it('its grain band never makes the page scroll sideways', async () => {
    await fixture(html`<ma-headline organic>Build less.</ma-headline>`);
    expect(document.documentElement.scrollWidth).to.be.at.most(document.documentElement.clientWidth);
  });
  it('composes with ma-mix and ma-mark: layers keep the italics, the stroke is drawn once', async () => {
    const el = await fixture(html`<ma-headline organic><ma-mix organic>Build less. Ship <em><ma-mark>the part that matters.</ma-mark></em></ma-mix></ma-headline>`);
    const mix = el.querySelector('ma-mix')!; await mix.updateComplete;
    const layer = mix.shadowRoot!.querySelector('.layer')!;
    expect(layer.querySelector('em')).to.exist;
    expect(layer.querySelector('ma-mark')!.hasAttribute('bare')).to.be.true;
    expect(mix.querySelector('ma-mark')!.hasAttribute('bare')).to.be.false;
    await expect(el).to.be.accessible();
  });
});
