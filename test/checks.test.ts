import { fixture, html, expect } from '@open-wc/testing';
import { checkPage, backdrop, contrast } from '../src/core/checks.js';

describe('checks (ma/core/checks.js)', () => {
  it('passes a page on ma: contrast, rhythm and nothing past the window', async () => {
    const el = await fixture(html`<main class="ma-grid"><p style="grid-column:2/-2">Plain text on the page</p>
      <div class="ma-sub" style="grid-column:2/-2"><span class="ma-chip">chip</span></div></main>`);
    expect(checkPage(el).map(f => f.detail)).to.deep.equal([]);
  });
  it('finds text under the contrast floor against what is behind it', async () => {
    const el = await fixture(html`<div style="background:#fff"><p style="color:#bbb">faint</p></div>`);
    const f = checkPage(el).filter(f => f.check === 'contrast');
    expect(f).to.have.length(1);
    expect(f[0].detail).to.match(/faint|p:/);
  });
  it('lays translucent backgrounds over the opaque one behind them', async () => {
    const el = await fixture(html`<div style="background:#000"><div style="background:rgba(255,255,255,.5)"><span>x</span></div></div>`);
    const b = backdrop(el.querySelector('span')!);
    expect(contrast(b, 'rgb(128, 128, 128)')).to.be.below(1.1);
  });
  it('finds an ma part off the half-baseline rhythm', async () => {
    const el = await fixture(html`<div><div class="ma-card" style="height:70px">off rhythm</div></div>`);
    expect(checkPage(el).filter(f => f.check === 'rhythm')).to.have.length(1);
  });
  it('finds something reaching past the window, unless it is a deliberate break', async () => {
    const el = await fixture(html`<div><p style="position:relative;left:-40px">clipped</p><p data-ma-bleed style="position:relative;left:-40px">hung on purpose</p></div>`);
    const f = checkPage(el).filter(f => f.check === 'overflow');
    expect(f).to.have.length(1);
    expect(f[0].detail).to.match(/^p/);
  });
});
describe('checks: what is by design', () => {
  it('skips a glyph in a line of text and anything inside a box that scrolls sideways', async () => {
    const el = await fixture(html`<div><p>text <span class="ma-chip" style="display:inline-block;height:13px">g</span></p>
      <div style="overflow-x:auto;width:100px"><code style="display:block;width:900px">a long line of code</code></div></div>`);
    expect(checkPage(el).map(f => f.detail)).to.deep.equal([]);
  });
});
