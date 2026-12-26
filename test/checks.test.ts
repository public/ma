import { fixture, html, expect } from '@open-wc/testing';
import { checkPage, backdrop, contrast, rgb } from '../src/core/checks.js';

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
  it('skips wholly transparent text, whose words something else draws', async () => {
    const el = await fixture(html`<div style="background:#fff"><p style="color:transparent">drawn elsewhere</p></div>`);
    expect(checkPage(el).map(f => f.detail)).to.deep.equal([]);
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
describe('checks: where to read on', () => {
  it('ends each finding with the guide and the review skill', async () => {
    const el = await fixture(html`<div style="background:#fff"><p style="color:#bbb">faint</p><div class="ma-card" style="height:70px">off</div><p style="position:relative;left:-40px">clipped</p></div>`);
    const found = checkPage(el);
    expect([...new Set(found.map(f => f.check))].sort()).to.deep.equal(['contrast', 'overflow', 'rhythm']);
    for (const f of found) expect(f.detail.endsWith(" (ma's docs/how-to/build-a-screen.md; skill ma-design-review)"), f.detail).to.be.true;
  });
});
describe('checks: what is by design', () => {
  it('skips a glyph in a line of text and anything inside a box that scrolls sideways', async () => {
    const el = await fixture(html`<div><p>text <span class="ma-chip" style="display:inline-block;height:13px">g</span></p>
      <div style="overflow-x:auto;width:100px"><code style="display:block;width:900px">a long line of code</code></div></div>`);
    expect(checkPage(el).map(f => f.detail)).to.deep.equal([]);
  });
});
describe('checks: colours in any space', () => {
  /* sRGB red and green as CSS Color 4's conversions write them in each space */
  const red = ['#ff0000', 'color(srgb 1 0 0)', 'oklab(0.627955 0.224863 0.125846)', 'oklch(0.627955 0.257683 29.2339)',
    'lab(54.2905 80.8049 69.891)', 'lch(54.2905 106.837 40.8577)', 'color(display-p3 0.917488 0.200287 0.138561)'];
  const green = ['#008000', 'oklab(0.51975 -0.140303 0.107676)', 'oklch(0.51975 0.17686 142.4953)', 'lab(46.2775 -47.5621 48.5837)'];
  it('gives the ratio of the colour the space names, for text and for backgrounds', () => {
    for (const [list, ratio] of [[red, 4], [green, 5.14]] as const) {
      for (const c of list) {
        expect(contrast(c, '#fff'), c).to.be.closeTo(ratio, .01);
        expect(contrast('#fff', c), c).to.be.closeTo(ratio, .01);
      }
    }
  });
  it('clips a colour outside sRGB to it', () => {
    expect(rgb('color(display-p3 0 1 0)')).to.deep.equal([0, 255, 0, 1]);
  });
  it('lays a colour with alpha over its background', async () => {
    /* half black on white is rgb(127.5 …): 3.98:1, where black is 21:1 */
    for (const c of ['rgb(0 0 0 / .5)', 'oklab(0 0 0 / .5)', 'color(srgb 0 0 0 / .5)']) expect(contrast(c, '#fff'), c).to.be.closeTo(3.98, .01);
    const el = await fixture(html`<div style="background:#fff"><p style="color:rgb(0 0 0 / .4)">faint</p></div>`);
    expect(checkPage(el).map(f => f.detail).join()).to.contain('text 2.8');
  });
  it('reads backgrounds in any space, translucent ones too', async () => {
    const el = await fixture(html`<div style="background:oklch(0.627955 0.257683 29.2339)"><div style="background:oklab(0 0 0 / .5)"><span style="color:#fff">x</span></div></div>`);
    const [r, g, b] = rgb(backdrop(el.querySelector('span')!));
    expect(r).to.be.closeTo(127.5, .6); expect(g).to.be.closeTo(0, .6); expect(b).to.be.closeTo(0, .6);
  });
  it('throws on what is no colour, rather than giving a ratio', () => {
    for (const c of ['junk', '', 'var(--no-such-token)']) expect(() => contrast(c, '#fff'), c).to.throw("can't read the colour");
  });
  /* the same mix, read back from a canvas's pixel: another way to the sRGB value */
  const painted = (css: string) => {
    const g = document.createElement('canvas').getContext('2d')!;
    g.fillStyle = css; g.fillRect(0, 0, 1, 1);
    return `rgb(${[...g.getImageData(0, 0, 1, 1).data.slice(0, 3)].join(' ')})`;
  };
  /* a status green mixed into the theme's text colour on light, into its page on dark */
  for (const [theme, under, over] of [
    ['ma-light', 'var(--ma-fg) 30%', 'var(--ma-fg) 60%'], ['ma-dark', 'var(--ma-bg) 60%', 'var(--ma-bg) 10%']] as const) {
    it(`judges color-mix(in oklab, …) text under and over the floor on ${theme}`, async () => {
      const el = await fixture(html`<div class=${theme} style="background:var(--ma-bg)">
        <p style="color:color-mix(in oklab, ${under}, #58c98b)">faint</p>
        <p style="color:color-mix(in oklab, ${over}, #58c98b)">clear</p></div>`);
      const [faint, clear] = [...el.querySelectorAll('p')].map(p => getComputedStyle(p).color);
      expect(faint).to.match(/^oklab\(/);
      const bg = getComputedStyle(el).backgroundColor, ratio = (c: string) => contrast(painted(c), bg);
      expect(ratio(faint)).to.be.below(4.5);
      expect(ratio(clear)).to.be.above(4.5);
      const found = checkPage(el).filter(f => f.check === 'contrast');
      expect(found.map(f => f.element!.textContent)).to.deep.equal(['faint']);
      expect(Number(/text ([\d.]+):1/.exec(found[0].detail)![1])).to.be.closeTo(ratio(faint), .05);
    });
  }
});
