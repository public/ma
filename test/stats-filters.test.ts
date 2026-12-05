import { fixture, html, expect } from '@open-wc/testing';
import { onRhythm } from './rhythm.js';

describe('stats', () => {
  it('each tile keeps its own height: a long note does not stretch its neighbours', async () => {
    const f = await fixture(html`<div class="ma-stats" style="width:900px">
      <div class="ma-stat" data-tone="problem"><span class="ma-stat-label">Runners</span><span class="ma-stat-figure">2 <small>of 3 up</small></span>
        <p class="ma-stat-note">runner ci-vm-3 hasn't answered for 12 minutes; its last job, run 4811 on fix/rhythm, may have stopped with it. Restart it from its host, or take it out of the pool so no new jobs wait for it</p></div>
      <div class="ma-stat"><span class="ma-stat-label">Queued</span><span class="ma-stat-figure">0</span><p class="ma-stat-note">nothing waiting</p></div></div>`);
    const [a, b] = f.children;
    expect(b.getBoundingClientRect().height).to.be.below(a.getBoundingClientRect().height / 2);
    for (const t of f.children) expect(onRhythm(t).ok, `${onRhythm(t).units}`).to.be.true;
  });
  it('a toned tile carries a shape in its label as well as the colour', async () => {
    const t = await fixture(html`<div class="ma-stat" data-tone="problem"><span class="ma-stat-label">Runners</span><span class="ma-stat-figure">2</span></div>`);
    expect(getComputedStyle(t.querySelector('.ma-stat-label')!, '::before').clipPath).to.contain('polygon');
  });
});

describe('filters', () => {
  it('are one baseline tall, selected is filled, counts in mono', async () => {
    const f = await fixture(html`<div class="ma-filters"><button class="ma-filter" aria-pressed="true">Failed <span class="ma-n">3</span></button><button class="ma-filter" aria-pressed="false">Passed <span class="ma-n">32</span></button></div>`);
    const [on, off] = f.children;
    for (const b of f.children) expect(Math.round(onRhythm(b).units)).to.equal(2);
    expect(getComputedStyle(on).backgroundColor).to.not.equal(getComputedStyle(off).backgroundColor);
    expect(getComputedStyle(on.querySelector('.ma-n')!).fontFamily).to.match(/mono/i);
    await expect(f).to.be.accessible();
  });
  it('a time range is the same chips, one checked', async () => {
    const f = await fixture(html`<div class="ma-filters" role="radiogroup" aria-label="Time"><button class="ma-filter" role="radio" aria-checked="false">1 h</button><button class="ma-filter" role="radio" aria-checked="true">All</button></div>`);
    expect(getComputedStyle(f.children[1]).boxShadow).to.equal('none');
    expect(Math.round(onRhythm(f.children[0]).units)).to.equal(2);
  });
  it('touch screens get a control-tall chip', async () => {
    const b = await fixture(html`<button class="ma-filter" style="--ma-chip: calc(var(--ma-h) * 4)">Runners</button>`);
    expect(Math.round(onRhythm(b).units)).to.equal(4);
  });
});

describe('page', () => {
  it('keeps the scrollbar gutter, so short and long pages line up', () => {
    expect(getComputedStyle(document.documentElement).scrollbarGutter).to.equal('stable');
  });
});
