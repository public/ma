import { fixture, html, expect } from '@open-wc/testing';
import '../src/elements/ma-status.js';
import type { MaStatus } from '../src/components/ma-status.js';
import { contrast, token } from './contrast.js';

const STATES = ['passed', 'failed', 'running', 'queued', 'needs-you', 'skipped'];
const shapeOf = (el: Element) => { const cs = getComputedStyle(el.shadowRoot!.querySelector('i')!); return [cs.borderRadius, cs.getPropertyValue('corner-shape'), cs.clipPath, cs.animationName, cs.boxShadow !== 'none', cs.backgroundImage !== 'none'].join('|'); };

describe('ma-status', () => {
  it('announces its state as an image', async () => {
    const el = await fixture(html`<ma-status state="failed"></ma-status>`);
    expect(el.getAttribute('role')).to.equal('img');
    expect(el.getAttribute('aria-label')).to.equal('failed');
    await expect(el).to.be.accessible();
  });
  it('announces needs-you in words', async () => {
    const el = await fixture(html`<ma-status state="needs-you"></ma-status>`);
    expect(el.getAttribute('aria-label')).to.equal('needs you');
  });
  it('uses a distinct shape per state, not just a colour', async () => {
    const all = await Promise.all(STATES.map(async s => shapeOf(await fixture(html`<ma-status state=${s}></ma-status>`))));
    expect(new Set(all).size).to.equal(STATES.length);
  });
  it('needs-you is a squircle in colour A: act on it', async () => {
    const el = await fixture(html`<ma-status state="needs-you"></ma-status>`);
    const cs = getComputedStyle(el.shadowRoot!.querySelector('i')!);
    if (CSS.supports('corner-shape', 'squircle')) expect(cs.getPropertyValue('corner-shape')).to.match(/squircle|superellipse\(2\)/);
    expect(cs.backgroundColor).to.equal(token(el, '--ma-a-text'));
  });
  it('skipped is dimmed, never a problem colour, and still 3:1 on both surfaces', async () => {
    for (const theme of ['ma-light', 'ma-dark']) {
      const wrap = await fixture(html`<div class=${theme}><ma-status state="skipped"></ma-status></div>`);
      const el = wrap.querySelector('ma-status')!;
      const ring = getComputedStyle(el.shadowRoot!.querySelector('i')!).boxShadow.match(/rgba?\([^)]*\)|color\([^)]*\)/)![0];
      expect(ring).to.not.equal(token(el, '--ma-a-text'));
      expect(contrast(ring, token(wrap, '--ma-bg')), theme).to.be.at.least(3);
      expect(contrast(ring, token(wrap, '--ma-bg')), theme).to.be.below(contrast(token(wrap, '--ma-fg-2'), token(wrap, '--ma-bg')));
    }
  });
  it('only the running state moves', async () => {
    const el = await fixture<MaStatus>(html`<ma-status state="running"></ma-status>`);
    expect(getComputedStyle(el.shadowRoot!.querySelector('i')!).animationName).to.equal('turn');
    for (const s of ['passed', 'needs-you', 'skipped'] as const) {
      el.state = s; await el.updateComplete;
      expect(getComputedStyle(el.shadowRoot!.querySelector('i')!).animationName).to.equal('none');
    }
  });
});
