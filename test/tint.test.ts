import { fixture, html, expect } from '@open-wc/testing';
import { checkPage, rgb } from '../src/core/checks.js';

/* Words on a tinted surface, over the page's ground, are over the contrast floor: every tone of
   surface and of chip, in both themes and both colour pairs */
describe('words on a tinted surface', () => {
  const root = document.documentElement;
  afterEach(() => { root.classList.remove('ma-light', 'ma-dark'); delete root.dataset.maPair; });
  const tones = ['', 'problem', 'live', 'info'];
  const inside = () => html`Words <span style="color: var(--ma-fg-2)">secondary</span> <a href="#x">a link</a>
    ${tones.map(t => html`<span class="ma-chip" data-tone=${t}>chip</span> `)}`;

  for (const pair of ['a', 'b']) for (const theme of ['light', 'dark']) for (const cls of ['ma-card', 'ma-callout', 'ma-banner']) {
    it(`${cls}, ${theme}, pair ${pair}`, async () => {
      root.classList.add(`ma-${theme}`); root.dataset.maPair = pair;
      const short: string[] = [];
      for (const tone of tones) {
        const box = await fixture<HTMLDivElement>(html`<div style="background: var(--ma-bg)"><div class=${cls} data-tone=${tone}>${inside()}</div></div>`);
        for (const f of checkPage(box)) if (f.check === 'contrast') short.push(`${tone || 'untoned'}: ${(f.element as Element).textContent}`);
        /* a chip keeps its tint only where the surface has none: on a card with no tone */
        const tinted = cls !== 'ma-card' || tone !== '';
        for (const chip of box.querySelectorAll('.ma-chip[data-tone]:not([data-tone=""])')) {
          const clear = rgb(getComputedStyle(chip).backgroundColor)[3] === 0;
          expect(clear, `${chip.getAttribute('data-tone')} chip on ${tone || 'untoned'}`).to.equal(tinted);
        }
      }
      expect(short).to.deep.equal([]);
    });
  }
});
