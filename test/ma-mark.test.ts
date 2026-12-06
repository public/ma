import { fixture, html, expect, nextFrame } from '@open-wc/testing';
import '../src/elements/ma-mark.js';
import { strokes } from '../src/components/ma-mark.js';
import type { MaMark } from '../src/components/ma-mark.js';
import { contrast, token, over } from './contrast.js';

const sha = async (v: unknown) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(v))))].map(b => b.toString(16).padStart(2, '0')).join('');
/* the body image's fill and streak colours, from its data URL */
const inks = (img: string) => {
  const svg = decodeURIComponent(img.slice(img.indexOf(',') + 1, img.lastIndexOf('"')));
  const fill = svg.match(/fill='(#[0-9a-f]{6})'/)![1];
  const m = svg.match(/values='0 0 0 0 ([\d.]+) 0 0 0 0 ([\d.]+) 0 0 0 0 ([\d.]+)/)!.slice(1).map(Number);
  return { fill, streak: `rgba(${m[0] * 255}, ${m[1] * 255}, ${m[2] * 255}, .36)` }; // .36: the streaks' strongest alpha
};

describe('strokes()', () => {
  it('draws exactly what it drew before seeds, for existing callers and seed 0', async () => {
    expect(await sha(strokes('#ff48b0', false))).to.equal('a7c823444514b7a1e07525ff436a706df2130e972da2f615c2e0f7ee6766f497');
    expect(await sha(strokes('#ff48b0', true))).to.equal('cb2f028cd338361c2ae47ee5914f3dc269fe36f7755b301bca4936c5f7ee827e');
    expect(strokes('#ffd23f', false, { seed: 0 })).to.equal(strokes('#ffd23f', false));
  });
  it('a seed gives each item its own stroke, the same every time', () => {
    const a = strokes('#ff48b0', false, { seed: 1 }), b = strokes('#ff48b0', false, { seed: 2 });
    expect(a.b).to.not.equal(b.b); expect(a.l).to.not.equal(b.l); expect(a.b).to.not.equal(strokes('#ff48b0', false).b);
  });
  it('is cached by colour, slant, seed, opacity and surface', () => {
    expect(strokes('#ff48b0', false, { seed: 3 })).to.equal(strokes('#ff48b0', false, { seed: 3 }));
    expect(strokes('#ff48b0', false, { seed: 3 })).to.not.equal(strokes('#ff48b0', true, { seed: 3 }));
    expect(strokes('#ff48b0', false, { opacity: .5 })).to.not.equal(strokes('#ff48b0', false));
  });
});

describe('ma-mark', () => {
  it('honours --ma-mark-opacity: on both surfaces, text over the band (streaks included) stays 4.5:1', async () => {
    for (const theme of ['ma-light', 'ma-dark']) {
      const wrap = await fixture(html`<p class=${theme}>We <ma-mark>build less</ma-mark>.</p>`);
      const mark = wrap.querySelector('ma-mark')!;
      await nextFrame(); await nextFrame();
      const { fill, streak } = inks(mark.style.getPropertyValue('--b'));
      const fg = token(wrap, '--ma-fg');
      expect(contrast(fg, fill), `${theme} band`).to.be.at.least(4.5);
      expect(contrast(fg, over(streak, fill)), `${theme} streaks`).to.be.at.least(4.5);
    }
  });
  it('repaints when the page switches theme', async () => {
    const wrap = await fixture(html`<p>We <ma-mark>build less</ma-mark>.</p>`);
    const mark = wrap.querySelector('ma-mark')!;
    document.documentElement.classList.add('ma-light');
    await nextFrame(); await nextFrame();
    try {
      document.documentElement.classList.replace('ma-light', 'ma-dark');
      await nextFrame(); await nextFrame();
      expect(contrast(token(wrap, '--ma-fg'), inks(mark.style.getPropertyValue('--b')).fill)).to.be.at.least(4.5);
    } finally { document.documentElement.classList.remove('ma-light', 'ma-dark'); }
  });
  it('is fainter on dark than on light', async () => {
    const w = await fixture(html`<div><p class="ma-light"><ma-mark>a</ma-mark></p><p class="ma-dark"><ma-mark>b</ma-mark></p></div>`);
    await nextFrame(); await nextFrame();
    const [l, d] = [...w.querySelectorAll('ma-mark')].map(m => inks(m.style.getPropertyValue('--b')).fill);
    const bgD = token(w.querySelector('.ma-dark')!, '--ma-bg');
    expect(contrast(d, bgD)).to.be.below(contrast(l, bgD));
  });
  it('a seed attribute redraws it with its own stroke', async () => {
    const el = await fixture<MaMark>(html`<ma-mark>a</ma-mark>`);
    await nextFrame(); await nextFrame();
    const before = el.style.getPropertyValue('--b');
    el.seed = 5; await el.updateComplete;
    expect(el.style.getPropertyValue('--b')).to.not.equal(before);
    expect(el.getAttribute('seed')).to.equal('5');
  });
});
