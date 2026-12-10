import { fixture, html, expect } from '@open-wc/testing';
import { LitElement, css } from 'lit';
import '../src/elements/ma-mix.js';
import type { MaMix } from '../src/components/ma-mix.js';
import { SettleController } from '../src/core/settle.js';
import { DwellController } from '../src/core/dwell.js';
import { define } from '../src/core/define.js';
import { doorFor, transition } from '../src/core/rooms.js';

class Jolter extends LitElement {
  static styles = css`:host([data-jolt]) i { animation: shake 10ms; } @keyframes shake { 50% { translate: 1px 0; } }`;
  settle = new SettleController(this);
  render() { return html`<i>x</i>`; }
}
define('x-jolter-3xk', Jolter);

class Dweller extends LitElement { dwell = new DwellController(this); }
define('x-dweller-3xk', Dweller);

const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

describe('SettleController', () => {
  it('jolt() marks the host for one animation, even one in its shadow root', async () => {
    const el = await fixture<Jolter>(html`<x-jolter-3xk></x-jolter-3xk>`);
    el.settle.jolt();
    expect(el.hasAttribute('data-jolt')).to.be.true;
    await wait(200);
    expect(el.hasAttribute('data-jolt')).to.be.false;
  });
  it('ma-mix moves through it: unsettled sets the layers apart after a settle()', async () => {
    const el = await fixture<MaMix>(html`<ma-mix>Draft</ma-mix>`);
    el.style.setProperty('--ma-off', '0px');   /* as a controller settling it leaves it */
    el.unsettled = true; await el.updateComplete;
    expect(getComputedStyle(el).getPropertyValue('--ma-off').trim()).to.equal('3px');
    el.unsettled = false; await el.updateComplete;
    expect(getComputedStyle(el).getPropertyValue('--ma-off').trim()).to.equal('0px');
  });
});

describe('DwellController', () => {
  it('a host taken away while it waits to go inside never goes inside', async () => {
    const el = await fixture<Dweller>(html`<x-dweller-3xk style="--ma-dwell: 40ms"></x-dweller-3xk>`);
    let fired = false; el.addEventListener('ma-inside', () => { fired = true; });
    el.dwell.state.setOver(true); el.dwell.state.setCentred(true);   /* ready: the wait has started */
    el.remove();
    await wait(120);
    expect(fired).to.be.false;
    expect(el.hasAttribute('data-inside')).to.be.false;
  });
});

describe('rooms in a single-page app', () => {
  it('through a door, the door is the title before and the new [data-ma-title] after', async () => {
    const root = await fixture(html`<div><a data-ma-door href="#/runs/7"><span data-ma-door-label>#7</span></a></div>`);
    const door = root.querySelector<HTMLElement>('[data-ma-door-label]')!;
    const saved = document.startViewTransition;
    let before = '', after = '', title: HTMLElement | null = null;
    (document as { startViewTransition: unknown }).startViewTransition = ({ update }: { update: () => Promise<void> }) => {
      before = door.style.viewTransitionName;
      const finished = (async () => { await update(); title = root.querySelector('[data-ma-title]'); after = title!.style.viewTransitionName; })();
      return { finished, ready: finished, updateCallbackDone: finished, skipTransition() {}, types: new Set() };
    };
    try {
      await transition(async () => { root.innerHTML = '<h1 data-ma-title>#7</h1>'; }, { type: 'deeper', door });
    } finally { document.startViewTransition = saved; }
    expect(before).to.equal('ma-title');
    expect(after).to.equal('ma-title');
    expect(title!.style.viewTransitionName).to.equal('');
  });
  it('going back, `to` names the element the title returns to', async () => {
    const root = await fixture(html`<div><h1 data-ma-title>#7</h1></div>`);
    const saved = document.startViewTransition;
    let after = '';
    (document as { startViewTransition: unknown }).startViewTransition = ({ update }: { update: () => Promise<void> }) => {
      const finished = (async () => { await update(); after = root.querySelector<HTMLElement>('[data-ma-door-label]')!.style.viewTransitionName; })();
      return { finished, ready: finished, updateCallbackDone: finished, skipTransition() {}, types: new Set() };
    };
    try {
      await transition(async () => { root.innerHTML = '<h1 data-ma-title>Runs</h1><a data-ma-door href="#/runs/7"><span data-ma-door-label>#7</span></a>'; },
        { type: 'back', door: root.querySelector<HTMLElement>('h1')!, to: () => root.querySelector('[data-ma-door-label]') });
    } finally { document.startViewTransition = saved; }
    expect(after).to.equal('ma-title');
    expect(root.querySelector<HTMLElement>('h1')!.style.viewTransitionName).to.equal('');
  });
  it('doors on hash routes are told apart by their hash', async () => {
    const root = await fixture(html`<div><a data-ma-door href="#/runs/1">1</a><a data-ma-door href="#/runs/2">2</a><a data-ma-door href="run.html">r</a></div>`);
    expect(doorFor('#/runs/2', root)!.textContent).to.equal('2');
    expect(doorFor('run.html', root)!.textContent).to.equal('r');
    expect(doorFor('#/runs/3', root)).to.be.null;
  });
});
