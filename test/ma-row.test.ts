import { fixture, html, expect } from '@open-wc/testing';
import '../src/elements/ma-row.js';
import { doorFor } from '../src/core/rooms.js';
import { onRhythm } from './rhythm.js';
import { setViewport } from '@web/test-runner-commands';
import type { TemplateResult } from 'lit';

/* a 12-column grid like the page's, 1280px wide so the desktop layout applies */
const list = (rows: TemplateResult) => fixture(html`<div style="display:grid;grid-template-columns:repeat(12,minmax(0,1fr));column-gap:29px;width:1200px">
  <div id="ref3" style="grid-column:3/4;height:1px"></div><div id="ref4" style="grid-column:4/5;height:1px"></div>
  <div class="ma-sub" style="grid-column:1/-1">${rows}</div></div>`);

describe('ma-row', () => {
  it('draws its rule from the content edge to the end text: the state mark hangs outside it', async () => {
    const g = await fixture(html`<main class="ma-grid" style="width:1200px;--ma-margin:64px"><ma-row state="failed"><span slot="id">#1</span>main<span slot="end">3:12</span></ma-row></main>`);
    const row = g.querySelector('ma-row')!, sr = row.shadowRoot!;
    const r = row.getBoundingClientRect(), rule = sr.querySelector('.rule')!.getBoundingClientRect();
    expect(rule.left - r.left).to.be.greaterThan(40);
    expect(rule.right).to.be.closeTo(sr.querySelector('.end')!.getBoundingClientRect().right, .5);
  });
  it('placed as documented, the rule and the progress bar reach the end column', async () => {
    const g = await fixture(html`<main class="ma-grid" style="width:1200px"><div class="ma-sub" style="grid-column:2/-2">
      <ma-row state="passed">a<span slot="end">3:12</span></ma-row><ma-row state="running" progress="50">b<span slot="end">0:45</span></ma-row></div></main>`);
    for (const row of g.querySelectorAll('ma-row')) {
      const sr = row.shadowRoot!, line = sr.querySelector(row.state === 'running' ? '.bar' : '.rule')!.getBoundingClientRect();
      expect(line.right, row.state).to.be.closeTo(sr.querySelector('.end')!.getBoundingClientRect().right, .5);
    }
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
  it('is two baselines; a conflict with a short reason adds exactly one', async () => {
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
  it('takes every ma-status state; a skipped row is dimmed, with no problem colour', async () => {
    const g = await list(html`<ma-row state="needs-you">a</ma-row><ma-row state="skipped">b</ma-row>`);
    const [a, b] = g.querySelectorAll('ma-row');
    expect(a.shadowRoot!.querySelector('ma-status')!.getAttribute('aria-label')).to.equal('needs you');
    const name = getComputedStyle(b.shadowRoot!.querySelector('.name')!).color;
    expect(name).to.equal(getComputedStyle(b.shadowRoot!.querySelector('.sub')!).color); // --ma-fg-2
    expect(getComputedStyle(b, '::before').content).to.equal('none');
  });
  it('announces progress clamped to 0-100', async () => {
    const g = await list(html`<ma-row state="running" progress="140">a</ma-row><ma-row state="running" mark progress="-5">b</ma-row>`);
    const [a, b] = g.querySelectorAll('ma-row');
    expect(a.shadowRoot!.querySelector('[role=progressbar]')!.getAttribute('aria-valuenow')).to.equal('100');
    expect(b.shadowRoot!.querySelector('[role=progressbar]')!.getAttribute('aria-valuenow')).to.equal('0');
  });
  it('exposes its columns, state, rule, progress and conflict as parts an app can style', async () => {
    const st = document.createElement('style');
    st.textContent = `.styled::part(name) { color: rgb(1, 2, 3); } .styled::part(rule) { height: 3px; } .styled::part(progress-fill) { background: rgb(4, 5, 6); }
      .styled::part(state) { opacity: .5; } .styled::part(conflict) { color: rgb(7, 8, 9); } .styled::part(end) { overflow: visible; }`;
    document.head.append(st);
    const g = await list(html`<ma-row class="styled" state="running" progress="40" conflict="#2">a<span slot="end">1</span></ma-row><ma-row class="styled" state="passed">b</ma-row>`);
    const [run, done] = g.querySelectorAll('ma-row');
    const part = (row: Element, n: string) => getComputedStyle(row.shadowRoot!.querySelector(`[part~="${n}"]`)!);
    expect(part(run, 'name').color).to.equal('rgb(1, 2, 3)');
    expect(part(run, 'progress-fill').backgroundColor).to.equal('rgb(4, 5, 6)');
    expect(part(run, 'state').opacity).to.equal('0.5');
    expect(part(run, 'conflict').color).to.equal('rgb(7, 8, 9)');
    expect(part(run, 'end').overflow).to.equal('visible');
    expect(part(done, 'rule').height).to.equal('3px');
    for (const n of ['id', 'sub', 'progress', 'moire']) expect(run.shadowRoot!.querySelector(`[part~="${n}"]`), n).to.exist;
    st.remove();
  });
  it('moire="off" drops the moiré but keeps the reason; moire="beside" puts it beside the row, clear of its text', async () => {
    const g = await fixture(html`<main class="ma-grid" style="width:1200px"><div class="ma-sub" style="grid-column:2/-2">
      <ma-row state="running" conflict="#2" moire="off">a</ma-row><ma-row state="running" conflict="#1" moire="beside">b</ma-row></div></main>`);
    const [off, beside] = g.querySelectorAll('ma-row');
    expect(off.shadowRoot!.querySelector('ma-moire')).to.be.null;
    expect(off.shadowRoot!.querySelector('.why')!.textContent).to.contain('#2');
    expect(Math.round(onRhythm(off).units)).to.equal(6);
    const m = beside.shadowRoot!.querySelector('ma-moire')!.getBoundingClientRect(), r = beside.getBoundingClientRect();
    expect(m.width).to.be.greaterThan(20);
    expect(m.right).to.be.at.most(r.left + .5);
    expect(m.left).to.be.at.least(g.getBoundingClientRect().left - .5);
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const rect = beside.shadowRoot!.querySelector('ma-moire')!.shadowRoot!.querySelector('rect')!;
    expect(+rect.getAttribute('x')!, 'dots drawn over the strip, outside the list').to.be.below(0);
  });
  it('a long conflict reason takes whole baselines on a phone, never the next row', async () => {
    await setViewport({ width: 390, height: 844 });
    try {
      const g = await fixture(html`<main class="ma-grid"><div class="ma-sub" style="grid-column:2/-2">
        <ma-row state="running" conflict="#4812 is also deploying to eu-west, and holds its lock"><span slot="id">#4813</span>feat/lit-tokens</ma-row>
        <ma-row state="passed">main</ma-row></div></main>`);
      const [a, b] = g.querySelectorAll('ma-row');
      const why = a.shadowRoot!.querySelector('.why')!.getBoundingClientRect();
      expect(onRhythm(a).ok).to.be.true;
      expect(Math.round(onRhythm(a).units)).to.be.at.least(8); // it wraps here: two lines of reason
      expect(why.bottom).to.be.at.most(b.getBoundingClientRect().top + .5);
      expect(document.documentElement.scrollWidth).to.be.at.most(390);
    } finally { await setViewport({ width: 800, height: 600 }); }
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
