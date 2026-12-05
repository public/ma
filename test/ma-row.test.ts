import { fixture, html, expect } from '@open-wc/testing';
import '../src/elements/ma-row.js';
import { doorFor } from '../src/core/rooms.js';
import { onRhythm } from './rhythm.js';
import type { TemplateResult } from 'lit';

/* a 12-column grid like the page's, 1280px wide so the desktop layout applies */
const list = (rows: TemplateResult) => fixture(html`<div style="display:grid;grid-template-columns:repeat(12,minmax(0,1fr));column-gap:29px;width:1200px">
  <div id="ref3" style="grid-column:3/4;height:1px"></div><div id="ref4" style="grid-column:4/5;height:1px"></div>
  <div class="ma-sub" style="grid-column:1/-1">${rows}</div></div>`);

describe('ma-row', () => {
  it('draws its rule from the content edge: the state mark hangs outside it', async () => {
    const g = await fixture(html`<main class="ma-grid" style="width:1200px;--ma-margin:64px"><ma-row state="failed"><span slot="id">#1</span>main</ma-row></main>`);
    const row = g.querySelector('ma-row')!;
    const r = row.getBoundingClientRect(), rule = row.shadowRoot!.querySelector('.rule')!.getBoundingClientRect();
    expect(rule.left - r.left).to.be.greaterThan(40);
    expect(r.right - rule.right).to.be.greaterThan(40);
  });
  it('keeps a long summary on its one line: the row stays two baselines', async () => {
    const g = await list(html`<ma-row state="failed" style="--ma-row-main: 3 / 6"><span slot="sub">ci/tests: its box ended without a status: out of memory, stopped, or its 3600 s timeout</span>x</ma-row>`);
    expect(Math.round(onRhythm(g.querySelector('ma-row')!).units)).to.equal(4);
    const sub = g.querySelector('ma-row')!.shadowRoot!.querySelector('.sub')!;
    expect(sub.scrollWidth).to.be.greaterThan(sub.clientWidth);
  });
  it('clips a long id rather than run it into the name', async () => {
    const g = await list(html`<ma-row state="passed" style="--ma-row-id: 2 / 3; --ma-row-main: 3 / 10"><span slot="id">d6a066f69306</span>main</ma-row>`);
    const sr = g.querySelector('ma-row')!.shadowRoot!;
    expect(sr.querySelector('.id')!.getBoundingClientRect().right).to.be.at.most(sr.querySelector('.name')!.getBoundingClientRect().left + .5);
  });
  it('is two baselines; a conflict adds exactly one', async () => {
    const g = await list(html`<ma-row state="passed"><span slot="id">#1</span>main</ma-row><ma-row state="running" conflict="#2 too">x</ma-row>`);
    const [a, b] = g.querySelectorAll('ma-row');
    expect(Math.round(onRhythm(a).units)).to.equal(4);
    expect(Math.round(onRhythm(b).units)).to.equal(6);
  });
  it('lays its name on the page column (subgrid through the shadow root)', async () => {
    const g = await list(html`<ma-row state="passed">main</ma-row>`);
    const name = g.querySelector('ma-row')!.shadowRoot!.querySelector('.name')!.getBoundingClientRect().left;
    /* wide screens: column 3; narrow: column 4 */
    const col = g.querySelector(matchMedia('(min-width: 56rem)').matches ? '#ref3' : '#ref4')!.getBoundingClientRect().left;
    expect(name).to.equal(col);
  });
  it('shows progress only while running, and moiré only in conflict', async () => {
    const g = await list(html`<ma-row state="running" progress="40">x</ma-row>`);
    const row = g.querySelector('ma-row')!;
    expect(row.shadowRoot!.querySelector('[role=progressbar]')!.getAttribute('aria-valuenow')).to.equal('40');
    expect(row.shadowRoot!.querySelector('ma-moire')).to.be.null;
    row.state = 'passed'; row.conflict = 'clash'; await row.updateComplete;
    expect(row.shadowRoot!.querySelector('[role=progressbar]')).to.be.null;
    expect(row.shadowRoot!.querySelector('ma-moire')).to.exist;
  });
  it('a failure hangs a marker into the gutter', async () => {
    const g = await list(html`<ma-row state="failed">fix</ma-row>`);
    const row = g.querySelector('ma-row')!;
    const left = parseFloat(getComputedStyle(row, '::before').left);
    expect(left).to.be.below(0);
  });
  it('is a link and a door when it has an href', async () => {
    const g = await list(html`<ma-row state="passed" href="run.html?id=7" data-ma-door><span slot="id" data-ma-door-label>#7</span>main</ma-row>`);
    const row = g.querySelector('ma-row')!;
    expect(row.getAttribute('role')).to.equal('link');
    expect(doorFor('run.html?id=7', g)!.textContent).to.equal('#7');
    await expect(row).to.be.accessible();
  });
});
