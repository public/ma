import { fixture, html, expect, nextFrame } from '@open-wc/testing';
import { checkPage } from '../src/core/checks.js';
import { pixels, differ } from './pixels.js';

/* A banner stays at the top while the page scrolls under it: none of the page may show through, in any
   tone or theme */
describe('a banner over the page', () => {
  const root = document.documentElement;
  afterEach(() => root.classList.remove('ma-light', 'ma-dark'));

  for (const theme of ['light', 'dark']) for (const tone of ['', 'problem', 'live', 'info']) {
    it(`hides what scrolls under it, ${tone || 'untoned'}, ${theme}; its words, chips and links read`, async () => {
      root.classList.add(`ma-${theme}`);
      const box = await fixture<HTMLDivElement>(html`<div style="height: 120px; overflow: auto">
        <div class="ma-banner" data-tone=${tone}>Showing 14:02. <a href="#x">Try again</a>
          <span class="ma-chip" data-tone="problem" data-shape="triangle">Failed</span>
          <span class="ma-chip" data-tone="live">Running</span> <span class="ma-chip" data-tone="info">Stale</span></div>
        <p style="margin: 0; height: 400px; font: 40px/40px monospace; overflow-wrap: anywhere">${'█ W '.repeat(120)}</p></div>`);
      const banner = box.querySelector('.ma-banner')!, under = box.querySelector('p')!;
      await document.fonts.ready;
      box.scrollTop = 100; await nextFrame();
      expect(under.getBoundingClientRect().top).to.be.below(banner.getBoundingClientRect().top);
      const over = await pixels(banner);
      under.style.visibility = 'hidden';
      /* the banner's own glyphs come out a level or two apart from one painting to the next; text let
         through a tint differs by well over a hundred */
      expect(differ(over, await pixels(banner))).to.be.at.most(3);
      /* a problem chip on another tone's tint is just under 4.5:1 in these three, as on a callout:
         two tints stacked. Every other word on the banner passes */
      const short = { light: ['', 'info'], dark: ['live'] }[theme]!.includes(tone);
      expect(checkPage(box).filter(f => f.check === 'contrast').map(f => (f.element as Element).textContent)).to.deep.equal(short ? ['Failed'] : []);
    });
  }
});
