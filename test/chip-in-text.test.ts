import { fixture, html, expect, nextFrame } from '@open-wc/testing';
import { setViewport } from '@web/test-runner-commands';
import { halfBaselinePx } from './rhythm.js';

/* A chip marked .ma-in-text doesn't push its line of text off the half-baseline; no other chip moves */
describe('a chip in running text', () => {
  const root = document.documentElement.style;
  afterEach(async () => { root.removeProperty('--ma-sans'); root.removeProperty('--ma-serif'); await setViewport({ width: 800, height: 600 }); });

  const tones = ['', 'problem', 'live', 'info'], shapes = ['', 'circle', 'ring', 'triangle', 'check', 'square'];
  const chips = tones.flatMap(t => shapes.map(s => ({ t, s })));
  const chip = ({ t, s }: { t: string; s: string }) => `<span class="ma-chip ma-in-text"${t && ` data-tone="${t}"`}${s && ` data-shape="${s}"`}>Stale</span>`;
  const words = 'the run on main stopped and was started again by hand';
  /* alone, first, in the middle and last, on one line and wrapped */
  const texts = (c: string) => [c, `${c} now`, `Now ${c} now`, `Now ${c}`, `${c} ${words} ${c} ${words} ${c}`, `Now <a href="#x">${c}</a> <strong>${c}</strong> <span>${c}</span>`];
  const kinds: [string, (x: string) => string][] = [
    ['p', x => `<p style="margin:0">${x}</p>`],
    ['small', x => `<p style="margin:0; font: 400 var(--ma-size-small) / var(--ma-lh) var(--ma-sans)">${x}</p>`],
    ['lede', x => `<p style="margin:0; font: 400 var(--ma-size-lede) / var(--ma-lh) var(--ma-serif)">${x}</p>`],
    ['li', x => `<ul style="margin:0"><li>${x}</li></ul>`],
    ['callout', x => `<div class="ma-callout">${x}</div>`],
    ['banner', x => `<div class="ma-banner" style="position:static">${x}</div>`],
    ['card', x => `<div class="ma-card" data-tone="problem"><p style="margin:0">${x}</p></div>`],
  ];

  /* Same check as onRhythm, but --ma-h is read once per fixture and all items are laid out
     together: appending a probe for each item made this file slow on a throttled CPU. Each chip
     variant runs in every kind, rotating through the six text shapes (all six in each kind). */
  async function offRhythm() {
    const off: string[] = [];
    const box = await fixture<HTMLDivElement>(html`<div></div>`);
    box.innerHTML = kinds.map(([kind, wrap], k) => `<div data-kind="${kind}">${chips.map((c, i) => wrap(texts(chip(c))[(i + k) % 6]!)).join('')}</div>`).join('');
    await nextFrame();
    const h = halfBaselinePx();
    [...box.children].forEach((section, k) => {
      const kind = kinds[k]![0];
      [...section.children].forEach((el, i) => {
        const textIndex = (i + k) % 6;
        const height = el.getBoundingClientRect().height, units = height / h, n = Math.round(units);
        if (!(Math.abs(height - n * h) < 0.5 + n / 64 && n > 0)) off.push(`${kind} ${chips[i]!.t}/${chips[i]!.s} text ${textIndex}: ${units}`);
      });
    });
    return off.slice(0, 8);
  }

  for (const width of [320, 390, 1440]) {
    it(`keeps whole half-baselines at ${width}`, async () => {
      await setViewport({ width, height: 800 });
      await document.fonts.ready;
      expect(await offRhythm()).to.deep.equal([]);
    });
    for (const [ascent, descent] of [[125, 25], [80, 45]]) it(`keeps them at ${width} in a font with ascent ${ascent}% and descent ${descent}%`, async () => {
      await setViewport({ width, height: 800 });
      const face = new FontFace(`t-chip-${ascent}`, 'url(/src/fonts/IBMPlexSans-Regular-Latin1.woff2)', { ascentOverride: `${ascent}%`, descentOverride: `${descent}%`, lineGapOverride: '0%' });
      document.fonts.add(await face.load());
      root.setProperty('--ma-sans', `t-chip-${ascent}`); root.setProperty('--ma-serif', `t-chip-${ascent}`);
      expect(await offRhythm()).to.deep.equal([]);
    });
  }

  /* an app's own boxes, which no selector can tell from text */
  for (const display of ['flex', 'grid']) for (const align of ['normal', 'center']) for (const tag of ['p', 'li']) {
    it(`leaves a chip alone in an app's ${display} ${tag}, align-items ${align}`, async () => {
      const box = await fixture<HTMLDivElement>(html`<div></div>`);
      const item = `<${tag} style="display:${display}; align-items:${align}; margin:0"><span class="ma-chip">one</span></${tag}>`;
      box.innerHTML = tag === 'li' ? `<ul style="margin:0; padding:0">${item}</ul>` : item;
      await document.fonts.ready;
      const chip = box.querySelector('.ma-chip')!, parent = chip.parentElement!;
      const c = chip.getBoundingClientRect(), p = parent.getBoundingClientRect();
      expect(getComputedStyle(chip).marginTop).to.equal('0px');
      expect(c.top).to.be.closeTo(p.top, .5);
      expect(p.height).to.be.closeTo(c.height, .5);
    });
  }

  it('moves no chip that isn\'t marked', async () => {
    const box = await fixture<HTMLDivElement>(html`<div>
      <p><span class="ma-chip">one</span></p><ul><li><span class="ma-chip">one</span></li></ul>
      <div class="ma-callout"><span class="ma-chip">one</span></div><div class="ma-banner" style="position:static"><a href="#x"><span class="ma-chip">one</span></a></div></div>`);
    for (const c of box.querySelectorAll('.ma-chip')) expect(getComputedStyle(c).marginTop).to.equal('0px');
  });

  it('takes no padding where it takes no tint', async () => {
    const box = await fixture<HTMLDivElement>(html`<div><div class="ma-callout"><span class="ma-chip" data-tone="problem">Failed</span></div><p><span class="ma-chip" data-tone="problem">Failed</span></p></div>`);
    const [on, off] = [...box.querySelectorAll('.ma-chip')].map(c => getComputedStyle(c).paddingLeft);
    expect(on).to.equal('0px');
    expect(off).to.not.equal('0px');
  });
});
