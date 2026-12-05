import { fixture, html, expect } from '@open-wc/testing';
import { setViewport } from '@web/test-runner-commands';
import { onRhythm } from './rhythm.js';

const settled = (d: Element) => Promise.all(d.getAnimations({ subtree: true }).map((a: Animation) => a.finished)).then(() => new Promise(r => setTimeout(r, 50)));
const sheet = () => fixture<HTMLDialogElement>(html`<dialog class="ma-sheet"><header><h2>Rerun 4811 on fix/rhythm</h2></header>
  <div class="ma-sheet-body">${Array.from({ length: 40 }, (_, i) => html`<p>line ${i}</p>`)}</div>
  <footer><button class="ma-quiet">Cancel</button><button>Rerun</button></footer></dialog>`);

describe('ma-sheet (native dialog)', () => {
  afterEach(async () => { document.querySelectorAll('dialog').forEach(d => d.close()); await setViewport({ width: 800, height: 600 }); });

  it('moves in from the edge, then rests', async () => {
    await setViewport({ width: 390, height: 844 });
    const d = await sheet(); d.showModal();
    expect(d.getBoundingClientRect().top).to.be.above(844 * .5);
    await settled(d);
    expect(Math.round(d.getBoundingClientRect().bottom)).to.equal(844);
  });
  it('on a phone: a bottom sheet, at most 85% high, its footer in view', async () => {
    await setViewport({ width: 390, height: 844 });
    const d = await sheet(); d.showModal(); await settled(d);
    const r = d.getBoundingClientRect();
    expect(Math.round(r.bottom)).to.equal(844);
    expect(r.height).to.be.at.most(844 * .85 + 1);
    const foot = d.querySelector('footer')!.getBoundingClientRect();
    expect(foot.bottom).to.be.at.most(844 + .5);
    expect(getComputedStyle(d, '::before').display).to.equal('block'); // the grab handle
  });
  it('on a wide screen: a 480px panel at the right, full height', async () => {
    await setViewport({ width: 1440, height: 900 });
    const d = await sheet(); d.showModal(); await settled(d);
    const r = d.getBoundingClientRect();
    /* out to the window's edge, over the scrollbar's gutter the page keeps */
    expect([Math.round(r.right), Math.round(r.width), Math.round(r.height)]).to.deep.equal([1440, 480, 900]);
    expect(getComputedStyle(d, '::before').display).to.equal('none');
  });
  it('is modal: focus moves in, the page behind does not scroll; closing restores both', async () => {
    const opener = await fixture<HTMLButtonElement>(html`<button>Review and allow…</button>`); opener.focus();
    const d = await sheet(); d.showModal();
    expect(d.contains(document.activeElement)).to.be.true;
    expect(getComputedStyle(document.documentElement).overflow).to.equal('hidden');
    d.close();
    expect(document.activeElement).to.equal(opener);
    expect(getComputedStyle(document.documentElement).overflow).to.not.equal('hidden');
  });
  it('its body scrolls on its own and its footer sits on the rhythm', async () => {
    const d = await sheet(); d.showModal();
    const body = d.querySelector('.ma-sheet-body')!;
    expect(body.scrollHeight).to.be.above(body.clientHeight);
    expect(onRhythm(d.querySelector('footer')!).ok).to.be.true;
  });
});
