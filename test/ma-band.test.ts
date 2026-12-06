import { fixture, html, expect } from '@open-wc/testing';
import '../src/elements/ma-band.js';
import type { MaBand } from '../src/components/ma-band.js';
import { onRhythm } from './rhythm.js';
import { contrast, rgb, token } from './contrast.js';

const sr = (el: Element, sel: string) => el.shadowRoot!.querySelector<HTMLElement>(sel)!;
const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
/* every running animation in the band's shadow root has finished */
const rest = async (el: MaBand) => { await frame(); await Promise.all(el.shadowRoot!.getAnimations().map(a => a.finished)); };
const ready = async (el: MaBand) => { for (let i = 0; i < 20 && !el.hasAttribute('data-ready'); i++) await frame(); };
/* a colour as rgb(), however it was written */
const colour = (c: string) => `rgb(${rgb(c).slice(0, 3).join(', ')})`;
const seconds = (v: string) => (v.endsWith('ms') ? parseFloat(v) / 1000 : parseFloat(v));
const durationOf = (el: Element, name: string) => { const p = document.createElement('div'); p.style.transitionDuration = `var(${name})`; el.append(p); const v = getComputedStyle(p).transitionDuration; p.remove(); return seconds(v); };

async function band(value: number, total: number, attrs = '') {
  const wrap = await fixture(html`<div style="width: 600px; margin-left: 100px"></div>`);
  wrap.innerHTML = `<ma-band value="${value}" total="${total}" ${attrs}>jobs waiting · sized for ${total}</ma-band>`;
  const el = wrap.querySelector('ma-band')!; await el.updateComplete; await ready(el); await rest(el);
  return el;
}

describe('ma-band', () => {
  it('is three baselines tall in every state: the words, half a baseline, the track', async () => {
    for (const [v, t, a] of [[6, 24, ''], [31, 24, ''], [3, 6, 'state="moving"'], [6, 6, 'state="complete"'], [0, 24, '']] as const) {
      const el = await band(v, t, a);
      expect(Math.round(onRhythm(el).units), `${v}/${t} ${a}`).to.equal(6);
      expect(onRhythm(el).ok).to.be.true;
    }
  });
  it('stays on the rhythm when its words wrap', async () => {
    const wrap = await fixture(html`<div style="width: 180px"><ma-band value="40" total="24" over-label="more than it is sized for">jobs waiting for linux-8cpu · sized for 24</ma-band></div>`);
    const el = wrap.querySelector('ma-band')!; await el.updateComplete;
    expect(onRhythm(el).ok).to.be.true;
    expect(Math.round(onRhythm(el).units)).to.be.above(6);
  });
  it('says the figure in words, and the count over the limit in colour A', async () => {
    const el = await band(31, 24);
    expect(sr(el, '.words').textContent!.replace(/\s+/g, ' ').trim()).to.equal('31 · 7 over');
    expect(el.textContent).to.equal('jobs waiting · sized for 24');
    expect(getComputedStyle(sr(el, '.over')).color).to.equal(token(el, '--ma-a-text'));
    expect(getComputedStyle(sr(el, '.value')).fontFamily).to.equal(getComputedStyle(document.documentElement).getPropertyValue('--ma-mono').trim());
    expect(sr(el, '.track').getAttribute('aria-hidden')).to.equal('true');
    await expect(el).to.be.accessible();
  });
  it('under the limit there is no count over, and the cut is quiet', async () => {
    const el = await band(6, 24);
    expect(el.shadowRoot!.querySelector('.over')).to.be.null;
    expect(el.hasAttribute('data-over')).to.be.false;
    expect(getComputedStyle(sr(el, '.cut line')).stroke).to.equal(token(el, '--ma-fg-2'));
  });
  it('rests with its front a whole number of steps along the track, each step whole dot columns', async () => {
    const el = await band(6, 24);
    const t = sr(el, '.track').getBoundingClientRect(), b = sr(el, '.band').getBoundingClientRect();
    expect(b.right - t.left).to.be.closeTo(6 * t.width / 24, 0.5);
    const step = parseFloat(el.style.getPropertyValue('--step')), cell = parseFloat(el.style.getPropertyValue('--cell'));
    expect(step).to.be.closeTo(t.width / 24, 0.01);
    expect(step / cell).to.be.closeTo(Math.round(step / cell), 1e-6);
    expect(Math.round(step / cell)).to.be.at.least(2);
    expect(el.hasAttribute('data-steps')).to.be.true;
    /* the dots' pattern has exactly that pitch, from the band's left edge (whole steps from the track's) */
    expect(Number(sr(el, '.base pattern').getAttribute('width'))).to.be.closeTo(cell, 1e-6);
    expect((b.left - t.left) / step).to.be.closeTo(Math.round((b.left - t.left) / step), 1e-3);
  });
  it('past the limit it holds at the cut, and the cut turns colour A', async () => {
    const el = await band(31, 24);
    const t = sr(el, '.track').getBoundingClientRect(), b = sr(el, '.band').getBoundingClientRect();
    expect(b.right).to.be.closeTo(t.right, 0.5);
    expect(el.hasAttribute('data-over')).to.be.true;
    expect(getComputedStyle(sr(el, '.cut line')).stroke).to.equal(token(el, '--ma-a-text'));
  });
  it('at nothing, the band is wholly off the window', async () => {
    const el = await band(0, 24);
    expect(sr(el, '.band').getBoundingClientRect().right).to.be.at.most(0);
  });
  it('does not move on its first render', async () => {
    const wrap = await fixture(html`<div style="width: 600px"><ma-band value="12" total="24">jobs</ma-band></div>`);
    const el = wrap.querySelector('ma-band')!; await el.updateComplete; await frame();
    expect(el.shadowRoot!.getAnimations()).to.have.length(0);
  });
  it('moves by transform and fades by opacity only, then comes to rest', async () => {
    const el = await band(6, 6, 'motion="expressive"');
    el.value = 2; el.state = 'moving'; await el.updateComplete; await frame();
    const props = el.shadowRoot!.getAnimations().map(a => (a as CSSTransition).transitionProperty);
    expect(props).to.include('transform');
    expect(props.every(p => p === 'transform' || p === 'opacity' || p === 'stroke')).to.be.true;
    await rest(el);
    expect(el.shadowRoot!.getAnimations()).to.have.length(0);
  });
  it('takes its duration from the frequency tokens', async () => {
    const el = await band(6, 24);
    expect(seconds(getComputedStyle(sr(el, '.band')).transitionDuration)).to.be.closeTo(durationOf(el, '--ma-productive'), 1e-3);
    el.motion = 'expressive'; await el.updateComplete;
    expect(seconds(getComputedStyle(sr(el, '.band')).transitionDuration)).to.be.closeTo(durationOf(el, '--ma-expressive'), 1e-3);
  });
  it('is live while moving, quiet once complete, and every dot colour is 3:1 on the surface in both themes', async () => {
    for (const theme of ['ma-light', 'ma-dark']) {
      const wrap = await fixture(html`<div class=${theme} style="background: var(--ma-bg); width: 400px">
        <ma-band value="3" total="6">a count</ma-band><ma-band value="3" total="6" state="moving">moving</ma-band><ma-band value="6" total="6" state="complete">complete</ma-band></div>`);
      const [count, moving, complete] = [...wrap.querySelectorAll('ma-band')];
      for (const el of [count, moving, complete]) { await el.updateComplete; await ready(el); await rest(el); }
      const dot = (el: Element, layer: string) => getComputedStyle(sr(el, `.${layer}`)).getPropertyValue('--dot').trim();
      const bg = token(wrap, '--ma-bg');
      expect(colour(dot(count, 'base'))).to.equal(colour(token(wrap, '--ma-b-text')));
      expect(getComputedStyle(sr(moving, '.live')).opacity).to.equal('1');
      expect(getComputedStyle(sr(moving, '.base')).opacity).to.equal('0');
      expect(getComputedStyle(sr(complete, '.live')).opacity).to.equal('0');
      expect(colour(dot(complete, 'base'))).to.equal(colour(token(wrap, '--ma-fg-2')));
      for (const c of [dot(count, 'base'), dot(moving, 'live'), dot(complete, 'base')]) expect(contrast(colour(c), bg), `${theme} ${c}`).to.be.at.least(3);
    }
  });
});
