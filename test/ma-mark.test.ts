import { fixture, html, expect, nextFrame } from '@open-wc/testing';
import '../src/elements/ma-mark.js';
import { bandColour } from '../src/components/ma-mark.js';
import type { MaMark } from '../src/components/ma-mark.js';
import { setInkRenderer } from '../src/core/ink-renderer.js';
import { contrast, token } from './contrast.js';
import { fake, markOf } from './ink.js';
import type { Fake } from './ink.js';

const painted = async () => { await nextFrame(); await nextFrame(); };

describe('bandColour()', () => {
  it('lightens toward white by tint, then mixes toward the surface by 1 - opacity', () => {
    expect(bandColour('#ff0000', 1, '#ffffff', 0)).to.equal('#ff0000');
    expect(bandColour('#000000', 1, '#ffffff', .5)).to.equal('#808080');
    expect(bandColour('#ff0000', 0, '#123456', .34)).to.equal('#123456');
  });
});

/* ma draws no ink: these tests install a fake renderer for the page and read what ma gives it */
describe('ma-mark', () => {
  let r: Fake;
  beforeEach(() => { r = fake(); setInkRenderer(r); });
  afterEach(() => setInkRenderer(null));

  it('honours --ma-mark-opacity: on both surfaces, text over the band it asks for stays 4.5:1', async () => {
    for (const theme of ['ma-light', 'ma-dark']) {
      const wrap = await fixture(html`<p class=${theme}>We <ma-mark>build less</ma-mark>.</p>`);
      const mark = wrap.querySelector('ma-mark')!;
      await painted();
      const m = markOf(r, mark)!;
      expect(m.kind).to.equal('band'); expect(m.tone).to.equal('highlight');
      expect(contrast(token(wrap, '--ma-fg'), m.colour), `${theme} band`).to.be.at.least(4.5);
    }
  });
  it('asks again when the page switches theme', async () => {
    const wrap = await fixture(html`<p>We <ma-mark>build less</ma-mark>.</p>`);
    const mark = wrap.querySelector('ma-mark')!;
    document.documentElement.classList.add('ma-light');
    await painted();
    try {
      document.documentElement.classList.replace('ma-light', 'ma-dark');
      await painted();
      const m = markOf(r, mark)!;
      expect(m.theme).to.equal('dark');
      expect(contrast(token(wrap, '--ma-fg'), m.colour)).to.be.at.least(4.5);
    } finally { document.documentElement.classList.remove('ma-light', 'ma-dark'); }
  });
  it('is fainter on dark than on light', async () => {
    const w = await fixture(html`<div><p class="ma-light"><ma-mark>a</ma-mark></p><p class="ma-dark"><ma-mark>b</ma-mark></p></div>`);
    await painted();
    const [l, d] = [...w.querySelectorAll('ma-mark')].map(m => markOf(r, m)!.colour);
    const bgD = token(w.querySelector('.ma-dark')!, '--ma-bg');
    expect(contrast(d, bgD)).to.be.below(contrast(l, bgD));
  });
  it('a seed attribute asks for its own stroke', async () => {
    const el = await fixture<MaMark>(html`<ma-mark>a</ma-mark>`);
    await painted();
    const before = markOf(r, el)!;
    el.seed = 5; await el.updateComplete;
    const after = markOf(r, el)!;
    expect(after.seed).to.not.equal(before.seed);
    expect(JSON.stringify(after.strokes[0].points)).to.not.equal(JSON.stringify(before.strokes[0].points));
    expect(el.getAttribute('seed')).to.equal('5');
  });
  it('lays the band it gets behind the text', async () => {
    const el = await fixture<MaMark>(html`<ma-mark>build less</ma-mark>`);
    await painted();
    expect(getComputedStyle(el.shadowRoot!.querySelector('span')!).backgroundImage).to.match(/^url\("data:image\/png/);
  });
});
