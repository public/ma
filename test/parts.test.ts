import { fixture, html, expect } from '@open-wc/testing';
import { setViewport } from '@web/test-runner-commands';
import { onRhythm, halfBaselinePx } from './rhythm.js';

describe('parts', () => {
  afterEach(() => setViewport({ width: 800, height: 600 }));

  it('a card sits on the rhythm: headline, quote, facts, buttons, details', async () => {
    const c = await fixture(html`<article class="ma-card">
      <div class="ma-meta-line"><span class="ma-chip" data-shape="circle">Passed</span><span>main</span><span>4 min ago</span></div>
      <h3>Run 4812 on main</h3>
      <p class="ma-quote">Bump the lockfile and rerun the rhythm tests</p>
      <dl class="ma-facts"><dt>Branch</dt><dd>main</dd><dt>Commit</dt><dd class="ma-exact">4e1d0c3</dd><dt>Took</dt><dd>3 min 12 s</dd></dl>
      <div><button>Rerun</button> <button class="ma-quiet">Cancel</button></div>
      <details class="ma-details"><summary>Details</summary><p>runner ci-vm-2</p></details></article>`);
    expect(onRhythm(c).ok, `card ${onRhythm(c).units}`).to.be.true;
    const h = halfBaselinePx();
    for (const dd of c.querySelectorAll('dd')) expect(dd.getBoundingClientRect().height).to.be.closeTo(h * 2, .5);
    expect(getComputedStyle(c.querySelector('.ma-quote')!, '::before').content).to.equal('"“"');
    expect(getComputedStyle(c.querySelector('.ma-quote')!).fontStyle).to.equal('normal');
    // Values in the interface voice; an exact one in the machine's.
    const [plain, exact] = c.querySelectorAll('dd');
    expect(getComputedStyle(plain).fontFamily).to.not.equal(getComputedStyle(exact).fontFamily);
  });
  it('a problem card is tinted; routine is not', async () => {
    const f = await fixture(html`<div><article class="ma-card">a</article><article class="ma-card" data-tone="problem">b</article></div>`);
    const [a, b] = f.children;
    expect(getComputedStyle(a).backgroundColor).to.equal('rgba(0, 0, 0, 0)');
    expect(getComputedStyle(b).backgroundColor).to.not.equal('rgba(0, 0, 0, 0)');
  });
  it('chips are one baseline tall and carry a shape as well as a word', async () => {
    const f = await fixture(html`<div><span class="ma-chip" data-tone="problem" data-shape="triangle">Failed</span><span class="ma-chip" data-shape="check">Confirmed</span></div>`);
    for (const c of f.children) { expect(Math.round(onRhythm(c).units)).to.equal(2); expect(getComputedStyle(c, '::before').content).to.not.equal('none'); }
  });
  it('callouts sit on whole half-baselines; a banner sticks to the top', async () => {
    const f = await fixture(html`<div><p class="ma-callout" data-tone="problem">Runner ci-vm-3 hasn't answered for 12 min · Check it ›</p><p class="ma-banner">Showing 14:02; the server isn't answering.</p></div>`);
    expect(onRhythm(f.children[0]).ok).to.be.true;
    expect(getComputedStyle(f.children[1]).position).to.equal('sticky');
  });
  it('the nav is a bottom bar on phones and in the flow on wide screens', async () => {
    await setViewport({ width: 390, height: 844 });
    const n = await fixture(html`<nav class="ma-nav"><a href="#runs" aria-current="page">Runs <span class="ma-count">3</span></a><a href="#branches">Branches</a><a href="#runners">Runners <span class="ma-count" data-tone="problem">1</span></a></nav>`);
    expect(Math.round(n.getBoundingClientRect().bottom)).to.equal(844);
    for (const a of n.querySelectorAll('a')) expect(onRhythm(a).ok).to.be.true;
    await setViewport({ width: 1440, height: 900 });
    expect(getComputedStyle(n).position).to.equal('static');
  });
  it('details open and close on the baseline', async () => {
    const d = await fixture(html`<details class="ma-details"><summary>Details</summary><p>x</p></details>`);
    expect(Math.round(onRhythm(d.querySelector('summary')!).units)).to.equal(2);
  });
});
