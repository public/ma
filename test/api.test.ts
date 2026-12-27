import { fixture, html, expect } from '@open-wc/testing';
import { LitElement, css } from 'lit';
import { MaButton } from '../src/components/ma-button.js';
import { define } from '../src/core/define.js';
import { SettleController } from '../src/core/settle.js';
import { base } from '../src/core/shared.js';
import '../src/elements/ma-row.js';
import '../src/elements/ma-headline.js';
import { onRhythm } from './rhythm.js';

const px = (el: Element, prop: string) => { const p = document.createElement('div'); p.style.cssText = `position:absolute;height:var(${prop})`; el.append(p); const h = p.getBoundingClientRect().height; p.remove(); return h; };

describe('configurable', () => {
  it('two knobs make the scale: a different ratio (with .ma-scale) rescales every step and the rhythm', async () => {
    const el = await fixture(html`<div class="ma-scale" style="--ma-unit:16px;--ma-ratio:1.5"></div>`);
    expect(px(el, '--ma-r5')).to.be.closeTo(16 * 1.5 ** 2, 0.01);
    expect(px(el, '--ma-r7')).to.be.closeTo(16 * 1.5 ** 4, 0.01);
    expect(px(el, '--ma-h')).to.be.closeTo(16 * 1.5 / 2, 0.01);
  });
  it("an app's own headline size is taken as it is; ma's default is its scale step times --ma-display-scale", async () => {
    const own = await fixture(html`<div style="--ma-display-1-size:48px"><ma-headline>x</ma-headline></div>`);
    expect(getComputedStyle(own.querySelector('ma-headline')!).fontSize).to.equal('48px');
    const def = await fixture(html`<ma-headline>x</ma-headline>`);
    const step = matchMedia('(min-width: 56rem)').matches ? '--ma-r7' : '--ma-r5';
    expect(parseFloat(getComputedStyle(def).fontSize)).to.be.closeTo(px(document.body, step) * .88, .05);
  });
  it('a placement token moves a column without touching the component', async () => {
    const g = await fixture(html`<div style="display:grid;grid-template-columns:repeat(12,minmax(0,1fr));column-gap:20px;width:1200px">
      <div id="c6" style="grid-column:6/7;height:1px"></div>
      <div class="ma-sub" style="grid-column:1/-1;--ma-row-main:6 / 10"><ma-row state="passed">main</ma-row></div></div>`);
    const name = g.querySelector('ma-row')!.shadowRoot!.querySelector('.name')!.getBoundingClientRect().left;
    expect(name).to.equal(g.querySelector('#c6')!.getBoundingClientRect().left);
  });
  it('the grid column count is a token', async () => {
    const g = await fixture(html`<div class="ma-grid" style="--ma-columns:6;width:600px"><span></span></div>`);
    const tracks = getComputedStyle(g).gridTemplateColumns.split(' ').length;
    expect(tracks).to.equal(6 + 2); // plus the two margins
  });
});

describe('extendable', () => {
  it('a subclass registers under its own tag, keeps behaviour and rhythm, adds style', async () => {
    class LoudButton extends MaButton {
      static styles = [...MaButton.styles, css`button { letter-spacing: .08em; text-transform: uppercase; }`];
    }
    define('x-loud-button', LoudButton);
    const form = await fixture(html`<form><x-loud-button type="submit">Ship</x-loud-button></form>`);
    const el = form.querySelector('x-loud-button')!;
    expect(getComputedStyle(el.shadowRoot!.querySelector('button')!).textTransform).to.equal('uppercase');
    expect(Math.round(onRhythm(el).units)).to.equal(3);
    let sent = false; form.addEventListener('submit', e => { e.preventDefault(); sent = true; });
    el.shadowRoot!.querySelector('button')!.click();
    expect(sent).to.be.true;
  });
  it('define() leaves a taken tag alone', () => {
    class A extends HTMLElement {} class B extends HTMLElement {}
    define('x-once', A); define('x-once', B);
    expect(customElements.get('x-once')).to.equal(A);
  });
});

describe('composable', () => {
  it("an app's own component can use the shared controllers and styles", async () => {
    class Draft extends LitElement {
      static styles = [base, css`:host { display: block; translate: var(--ma-off, 0px) 0; }`];
      settle = new SettleController(this, { apart: '4px' });
    }
    define('x-draft', Draft);
    const el = await fixture<Draft>(html`<x-draft></x-draft>`);
    el.settle.unsettle();
    expect(el.hasAttribute('data-unsettled')).to.be.true;
    expect(el.style.getPropertyValue('--ma-off')).to.equal('4px');
    el.settle.settle();
    expect(el.style.getPropertyValue('--ma-off')).to.equal('0px');
  });
});
