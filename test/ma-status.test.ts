import { fixture, html, expect } from '@open-wc/testing';
import '../src/elements/ma-status.js';
import type { MaStatus } from '../src/components/ma-status.js';

describe('ma-status', () => {
  it('announces its state as an image', async () => {
    const el = await fixture(html`<ma-status state="failed"></ma-status>`);
    expect(el.getAttribute('role')).to.equal('img');
    expect(el.getAttribute('aria-label')).to.equal('failed');
    await expect(el).to.be.accessible();
  });
  it('uses a distinct shape per state, not just a colour', async () => {
    const shape = async (s: string) => { const el = await fixture(html`<ma-status state=${s}></ma-status>`); const cs = getComputedStyle(el.shadowRoot!.querySelector('i')!); return [cs.borderRadius, cs.clipPath, cs.animationName, cs.boxShadow !== 'none'].join('|'); };
    const all = await Promise.all(['passed', 'failed', 'running', 'queued'].map(shape));
    expect(new Set(all).size).to.equal(4);
  });
  it('only the running state moves', async () => {
    const el = await fixture<MaStatus>(html`<ma-status state="running"></ma-status>`);
    expect(getComputedStyle(el.shadowRoot!.querySelector('i')!).animationName).to.equal('turn');
    el.state = 'passed'; await el.updateComplete;
    expect(getComputedStyle(el.shadowRoot!.querySelector('i')!).animationName).to.equal('none');
  });
});
