import { expect, fixture, html } from '@open-wc/testing';
import { contrast, over, rgb } from '../src/core/checks.js';
import { sendKeys } from '@web/test-runner-commands';
import '../src/elements/ma-field.js';

/* What the browser draws itself (selected text, the caret, native controls' accent, the scrollbar,
   placeholders, links) takes the surface's roles, and stays readable, on light and on dark. */
describe('browser surfaces', () => {
  for (const surface of ['ma-light', 'ma-dark']) {
    describe(surface, () => {
      const page = () => fixture(html`<div class=${surface}><p>Text</p><input placeholder="Search"><a href="#x">A link</a></div>`);
      const bg = (el: Element) => getComputedStyle(el).backgroundColor;

      it('selected text is filled in ink, as readable as the page', async () => {
        const f = await page(), p = f.querySelector('p')!, sel = getComputedStyle(p, '::selection');
        expect(sel.backgroundColor).to.equal(getComputedStyle(f).color);
        expect(contrast(sel.color, sel.backgroundColor)).to.be.at.least(4.5);
      });
      it('placeholders and links are at least 4.5:1 on the surface', async () => {
        const f = await page();
        expect(contrast(getComputedStyle(f.querySelector('input')!, '::placeholder').color, bg(f))).to.be.at.least(4.5);
        const a = getComputedStyle(f.querySelector('a')!);
        expect(contrast(a.color, bg(f))).to.be.at.least(4.5);
        expect(a.textUnderlineOffset).to.not.equal('auto');
      });
      it('the caret, the accent and the scrollbar come from the surface, at least 3:1', async () => {
        const f = await page(), c = getComputedStyle(f.querySelector('input')!);
        expect(contrast(c.caretColor, bg(f))).to.be.at.least(3);
        expect(c.accentColor).to.equal(getComputedStyle(f).color);
        const [thumb] = getComputedStyle(f).scrollbarColor.match(/rgba?\([^)]*\)/g)!;
        expect(contrast(thumb, bg(f))).to.be.at.least(3);
      });
    });
  }

  for (const surface of ['ma-light', 'ma-dark']) for (const pair of ['a', 'b']) {
    it(`keyboard ring contrasts with ${surface} page, raised and problem-card surfaces, pair ${pair}`, async () => {
      const f = await fixture<HTMLElement>(html`<div class=${surface} data-ma-pair=${pair}>
        <button>Before</button><article class="ma-card" data-tone="problem"><button>Run</button></article>
      </div>`);
      const [before, button] = f.querySelectorAll('button'); before.focus(); await sendKeys({ press: 'Tab' });
      const style = getComputedStyle(button), roles = getComputedStyle(f);
      expect(button.matches(':focus-visible')).to.be.true;
      expect(style.outlineStyle).to.equal('solid'); expect(parseFloat(style.outlineWidth)).to.be.at.least(2);
      const page = roles.getPropertyValue('--ma-bg').trim();
      const tint = over(getComputedStyle(f.querySelector('.ma-card')!).backgroundColor, page);
      for (const bg of [page, roles.getPropertyValue('--ma-raised').trim(), roles.getPropertyValue('--ma-rule').trim(), tint])
        expect(contrast(style.outlineColor, bg), `${surface} ${pair} on ${bg}`).to.be.at.least(3);
    });
  }

  it('a custom light accent changes the ring while dark stays on its light accent', async () => {
    const f = await fixture<HTMLElement>(html`<div class="ma-light" style="--ma-a: #008000">
      <button>Before</button><button>Light</button><div class="ma-dark"><button>Dark</button></div>
    </div>`);
    const [before, light, dark] = f.querySelectorAll('button'); before.focus(); await sendKeys({ press: 'Tab' });
    const [r, g, b] = rgb(getComputedStyle(light).outlineColor);
    expect(r).to.equal(0); expect(g).to.be.closeTo(102.4, .1); expect(b).to.equal(0);
    await sendKeys({ press: 'Tab' });
    expect(getComputedStyle(dark).outlineColor).to.equal('rgb(255, 124, 200)');
    expect(getComputedStyle(dark).outlineOffset).to.equal('3px');
  });

  it('a surface can override its keyboard ring colour', async () => {
    const f = await fixture<HTMLElement>(html`<div class="ma-light" style="--ma-focus: #123456"><button>Before</button><button>Go</button></div>`);
    const [before, button] = f.querySelectorAll('button'); before.focus(); await sendKeys({ press: 'Tab' });
    expect(getComputedStyle(button).outlineColor).to.equal('rgb(18, 52, 86)');
  });

  it('a dark part of a light page has dark surfaces, not the page\'s', async () => {
    const f = await fixture(html`<div class="ma-light"><input id="l"><div class="ma-dark"><input id="d"></div></div>`);
    const caret = (id: string) => getComputedStyle(f.querySelector('#' + id)!).caretColor;
    expect(caret('l')).to.not.equal(caret('d'));
  });

  it('inside a component, placeholders and selected text match the page', async () => {
    const f = await fixture(html`<div class="ma-dark"><ma-field label="Name" placeholder="Your name"></ma-field></div>`);
    await (f.firstElementChild as HTMLElement & { updateComplete: Promise<unknown> }).updateComplete;
    const input = f.firstElementChild!.shadowRoot!.querySelector('input')!;
    expect(contrast(getComputedStyle(input, '::placeholder').color, getComputedStyle(f).backgroundColor)).to.be.at.least(4.5);
    expect(getComputedStyle(input, '::selection').backgroundColor).to.equal(getComputedStyle(f).color);
  });
});
