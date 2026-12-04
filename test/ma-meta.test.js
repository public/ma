import { fixture, html, expect } from '@open-wc/testing';
import '../src/components/ma-meta.js';
import { onRhythm } from './rhythm.js';

describe('ma-meta', () => {
  it('is exactly two baselines on one line', async () => {
    const el = await fixture(html`<ma-meta><span>notes/014</span><span>2026-12-04</span><span>6 min</span></ma-meta>`);
    expect(Math.round(onRhythm(el).units)).to.equal(4);
  });
  it('wraps onto whole baselines', async () => {
    const el = await fixture(html`<ma-meta style="width:120px"><span>notes/014</span><span>2026-12-04</span><span>1,284 words</span></ma-meta>`);
    const r = onRhythm(el);
    expect(r.ok).to.be.true;
    expect(Math.round(r.units) % 2).to.equal(0);
  });
});
