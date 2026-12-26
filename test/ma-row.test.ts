import { fixture, html, expect } from '@open-wc/testing';
import '../src/elements/ma-row.js';
import { doorFor } from '../src/core/rooms.js';
import { onRhythm } from './rhythm.js';
import { setViewport } from '@web/test-runner-commands';
import type { TemplateResult } from 'lit';
import { contrast, token } from './contrast.js';
import { setInkRenderer } from '../src/core/ink-renderer.js';
import { fake, markOf } from './ink.js';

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
  it('moire="off" drops the moiré but keeps the reason; by default it is beside the row, to its right, clear of its text', async () => {
    const g = await fixture(html`<main class="ma-grid" style="width:1200px"><div class="ma-sub" style="grid-column:2/-2">
      <ma-row state="running" conflict="#2" moire="off">a</ma-row><ma-row state="running" conflict="#1" moire-pattern="rings">b<span slot="end">1:10</span></ma-row></div></main>`);
    const [off, beside] = g.querySelectorAll('ma-row');
    expect(off.shadowRoot!.querySelector('ma-moire')).to.be.null;
    expect(off.shadowRoot!.querySelector('.why')!.textContent).to.contain('#2');
    expect(Math.round(onRhythm(off).units)).to.equal(6);
    const moire = beside.shadowRoot!.querySelector('ma-moire')!, m = moire.getBoundingClientRect(), r = beside.getBoundingClientRect();
    expect(moire.getAttribute('pattern')).to.equal('rings');
    expect(m.width).to.be.greaterThan(20);
    expect(m.left, 'right of the row').to.be.at.least(r.right - .5);
    expect(m.right, 'inside the page').to.be.at.most(g.getBoundingClientRect().right + .5);
    expect(m.left - beside.shadowRoot!.querySelector('.end')!.getBoundingClientRect().right, 'clear of the end text by half a gutter').to.be.greaterThan(3);
  });
  it('puts the reason above the rule, in ink, with only "conflict" in colour A', async () => {
    const g = await fixture(html`<main class="ma-grid" style="width:1200px"><div class="ma-sub" style="grid-column:2/-2">
      <ma-row state="running" progress="50" conflict="#4812 is also deploying to eu-west">a<span slot="sub">s</span></ma-row><ma-row state="passed">b</ma-row></div></main>`);
    const row = g.querySelector('ma-row')!, sr = row.shadowRoot!;
    const why = sr.querySelector('.why')!, word = sr.querySelector('[part~="conflict-word"]')!;
    expect(why.getBoundingClientRect().bottom, 'above the rule, inside its own row').to.be.at.most(sr.querySelector('.bar')!.getBoundingClientRect().top + .5);
    expect(why.getBoundingClientRect().top).to.be.at.least(sr.querySelector('.sub')!.getBoundingClientRect().bottom - .5);
    expect(word.textContent).to.equal('conflict');
    expect(getComputedStyle(word).color).to.equal(token(row, '--ma-a-text'));
    expect(getComputedStyle(why).color).to.equal(token(row, '--ma-fg'));
    expect(Math.round(onRhythm(row).units)).to.equal(6);
  });
  it('when the conflict clears, the reason goes and the moiré fades before it goes', async () => {
    const g = await fixture(html`<main class="ma-grid" style="width:1200px"><div class="ma-sub" style="grid-column:2/-2">
      <ma-row state="running" conflict="#2">a</ma-row><ma-row state="running" conflict="#1">b</ma-row></div></main>`);
    const [a] = g.querySelectorAll('ma-row');
    await new Promise(r => setTimeout(r, 100));
    const moire = a.shadowRoot!.querySelector('ma-moire')!;
    await moire.formed;
    a.conflict = undefined; await a.updateComplete;
    expect(a.shadowRoot!.querySelector('.why'), 'the reason stays while it fades: the row closes up once').to.exist;
    expect(a.shadowRoot!.querySelector('ma-moire'), 'still there, fading').to.equal(moire);
    expect(moire.leaving).to.be.true;
    await new Promise(r => moire.addEventListener('ma-moire-gone', r, { once: true }));
    await a.updateComplete;
    expect(a.shadowRoot!.querySelector('ma-moire')).to.be.null;
    expect(a.shadowRoot!.querySelector('.why')).to.be.null;
    expect(Math.round(onRhythm(a).units)).to.equal(4);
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
      expect(Math.round(onRhythm(a).units)).to.be.at.least(7); // it wraps here: half-baseline lines of reason, and half a baseline under
      expect(why.bottom).to.be.at.most(b.getBoundingClientRect().top + .5);
      const m = a.shadowRoot!.querySelector('ma-moire')!.getBoundingClientRect();
      expect(m.width, 'the moiré beside it, in the gutter and margin').to.be.greaterThan(15);
      expect(m.right).to.be.at.most(390.5);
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

describe('ma-row progress: the form of what is known, on the rule', () => {
  const grid = (rows: TemplateResult) => fixture(html`<main class="ma-grid" style="width:1200px"><div class="ma-sub" style="grid-column:2/-2">${rows}</div></main>`);
  const bar = (row: Element) => row.shadowRoot!.querySelector('[part~="progress"]')!;
  const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  it('keeps every form on the rule: the row stays two baselines, and the name line is untouched', async () => {
    const g = await grid(html`
      <ma-row state="running" progress-kind="count" progress="212" total="330">a<span slot="sub">s</span><span slot="end">1</span></ma-row>
      <ma-row state="running" progress-kind="steps" progress="2" total="5">b<span slot="sub">s</span></ma-row>
      <ma-row state="running" progress-kind="estimate" progress="13" total="11">c<span slot="sub">s</span></ma-row>
      <ma-row state="needs-you" progress-kind="held" progress="3" total="5">d<span slot="sub">s</span></ma-row>
      <ma-row state="running" progress="40" mark>e<span slot="sub">s</span></ma-row>`);
    for (const row of g.querySelectorAll('ma-row')) {
      expect(Math.round(onRhythm(row).units), row.textContent!).to.equal(4);
      const sr = row.shadowRoot!, p = bar(row).getBoundingClientRect(), sub = sr.querySelector('.sub')!.getBoundingClientRect();
      expect(p.top, row.textContent! + ': below the sub line, never under the name').to.be.at.least(sub.bottom - .5);
      expect(p.bottom).to.be.closeTo(row.getBoundingClientRect().bottom, .5);
    }
  });
  it('a count fills the rule by its share and says it in numbers', async () => {
    const g = await grid(html`<ma-row state="running" progress-kind="count" progress="212" total="330">test (linux)</ma-row>`);
    const p = bar(g.querySelector('ma-row')!);
    expect(p.getAttribute('aria-valuenow')).to.equal('212');
    expect(p.getAttribute('aria-valuemax')).to.equal('330');
    expect(p.getAttribute('aria-valuetext')).to.equal('212 of 330');
    expect(+g.querySelector('ma-row')!.style.getPropertyValue('--p')).to.be.closeTo(212 / 330, 1e-6);
  });
  it('steps draw a segment per step, across the whole rule: done lit, the one under way faint', async () => {
    const g = await grid(html`<ma-row state="running" progress-kind="steps" progress="2" total="5">deploy → eu-west<span slot="end">3:30</span></ma-row>`);
    const row = g.querySelector('ma-row')!, sr = row.shadowRoot!;
    const segs = [...sr.querySelectorAll('[part~="progress-step"]')];
    expect(segs.map(s => s.getAttribute('data-s'))).to.deep.equal(['done', 'done', 'now', 'todo', 'todo']);
    expect(bar(row).getAttribute('aria-valuetext')).to.equal('step 3 of 5');
    expect(segs[4].getBoundingClientRect().right).to.be.closeTo(sr.querySelector('.end')!.getBoundingClientRect().right, .5);
    expect(segs[1].getBoundingClientRect().left - segs[0].getBoundingClientRect().right, 'a gap between steps').to.be.greaterThan(1);
    expect(getComputedStyle(segs[0]).backgroundColor).to.equal(token(row, '--ma-live-text'));
    expect(sr.querySelector('.word')).to.be.null;
  });
  it('an estimate fills toward the usual time; past it the fill turns colour A and the row says so', async () => {
    const g = await grid(html`<ma-row state="running" progress-kind="estimate" progress="9" total="11">e2e<span slot="end">9:02</span></ma-row>`);
    const row = g.querySelector('ma-row')!, sr = row.shadowRoot!;
    expect(sr.querySelector('.word')).to.be.null;
    expect(bar(row).getAttribute('aria-valuetext')).to.equal('9 of a usual 11');
    row.progress = 13; await row.updateComplete;
    const fill = sr.querySelector('[part~="progress-fill"]')!;
    await new Promise(r => setTimeout(r, 50));
    fill.getAnimations().forEach(a => a.finish());
    expect(getComputedStyle(fill).backgroundColor).to.equal(token(row, '--ma-a-text'));
    expect(row.style.getPropertyValue('--p')).to.equal('1');
    expect(bar(row).getAttribute('aria-valuenow')).to.equal('11');
    expect(bar(row).getAttribute('aria-valuetext')).to.equal('overrun: 13, usually 11');
    const word = sr.querySelector('.word')!, end = sr.querySelector('.end')!.getBoundingClientRect(), w = word.getBoundingClientRect();
    expect(word.textContent).to.equal('overrun');
    expect(getComputedStyle(word).color).to.equal(token(row, '--ma-a-text'));
    expect(w.right, 'under the end, on the sub line').to.be.closeTo(end.right, .5);
    expect(w.top, "on the line under the end").to.be.greaterThan(end.top + end.height / 2);
    expect(Math.round(onRhythm(row).units)).to.equal(4);
  });
  it('held for a person: done steps live, colour A only on the hollow held step and the word; under way once approved', async () => {
    const g = await grid(html`<ma-row state="needs-you" progress-kind="held" progress="3" total="5">main → production</ma-row>`);
    const row = g.querySelector('ma-row')!, sr = row.shadowRoot!;
    const segs = () => [...sr.querySelectorAll<HTMLElement>('[part~="progress-step"]')];
    expect(segs().map(s => s.dataset.s)).to.deep.equal(['done', 'done', 'done', 'now', 'todo']);
    expect(getComputedStyle(segs()[0]).backgroundColor, 'done steps as a running row\'s').to.equal(token(row, '--ma-live-text'));
    expect(getComputedStyle(segs()[3]).backgroundColor).to.equal('rgba(0, 0, 0, 0)');
    expect(getComputedStyle(segs()[3]).boxShadow).to.contain('inset');
    expect(getComputedStyle(segs()[3]).boxShadow).to.contain(token(row, '--ma-a-text'));
    expect(sr.querySelector('.word')!.textContent).to.equal('held');
    expect(bar(row).getAttribute('aria-valuetext')).to.equal('held for a person before step 4 of 5');
    row.progressKind = 'steps'; row.state = 'running'; await row.updateComplete;
    await new Promise(r => setTimeout(r, 50));
    segs().forEach(s => s.getAnimations().forEach(a => a.finish()));
    expect(getComputedStyle(segs()[0]).backgroundColor).to.equal(token(row, '--ma-live-text'));
    expect(getComputedStyle(segs()[3]).boxShadow, 'the held step is now the step under way').to.equal('none');
    expect(getComputedStyle(segs()[3]).backgroundColor).to.not.equal('rgba(0, 0, 0, 0)');
    expect(sr.querySelector('.word')).to.be.null;
  });
  it('without a kind, progress is still a share of 100; a kind with no total takes 100', async () => {
    const g = await grid(html`<ma-row state="running" progress="40">a</ma-row><ma-row state="running" progress-kind="count" progress="30">b</ma-row>`);
    const [a, b] = g.querySelectorAll('ma-row');
    expect(bar(a).hasAttribute('aria-valuetext')).to.be.false;
    expect(bar(b).getAttribute('aria-valuemax')).to.equal('100');
    expect(bar(b).getAttribute('aria-valuetext')).to.equal('30 of 100');
  });
  it('moves by the productive tokens: an update is frequent', async () => {
    const g = await grid(html`<ma-row state="running" progress="40">a</ma-row>`);
    const fill = g.querySelector('ma-row')!.shadowRoot!.querySelector('[part~="progress-fill"]')!;
    const cs = getComputedStyle(fill), t1 = getComputedStyle(document.documentElement).getPropertyValue('--ma-t1').trim();
    expect(cs.transitionProperty).to.contain('transform');
    expect(cs.transitionDuration.split(',')[0].trim()).to.equal(t1.startsWith('.') ? '0' + t1 : t1);
  });
  it('mark asks the renderer for the fill on the rule, in a colour at 3:1 on the page in light and dark, again when the theme changes', async () => {
    const r = fake(); setInkRenderer(r);
    try {
      const g = await grid(html`<ma-row state="running" progress="50" mark>fix/retry<span slot="sub">s</span></ma-row>`);
      const row = g.querySelector('ma-row')!, sr = row.shadowRoot!;
      const stroke = sr.querySelector('.stroke')!;
      await frame();
      expect(stroke.getAttribute('role')).to.equal('progressbar');
      expect(sr.querySelector('.rule')!.hasAttribute('hidden'), 'the rule shows under the stroke').to.be.false;
      const fill = () => markOf(r, row)!.colour;
      const page = () => token(row, '--ma-bg');
      expect(markOf(r, row)!.kind).to.equal('progress');
      expect(contrast(fill(), page())).to.be.at.least(3);
      const light = fill();
      document.documentElement.classList.add('ma-dark');
      try {
        await frame(); await frame();
        expect(fill()).to.not.equal(light);
        expect(contrast(fill(), page())).to.be.at.least(3);
      } finally { document.documentElement.classList.remove('ma-dark'); await frame(); }
    } finally { setInkRenderer(null); }
  });
  it('mark moved to a narrower place without a property change is asked for again at the new width', async () => {
    const r = fake(); setInkRenderer(r);
    const narrow = document.createElement('div'); narrow.style.width = '300px'; document.body.append(narrow);
    try {
      const g = await grid(html`<ma-row state="running" progress="50" mark>fix/retry</ma-row>`);
      const row = g.querySelector('ma-row')!;
      await frame();
      const wide = markOf(r, row)!;
      narrow.append(row);
      await frame(); await frame();
      const moved = markOf(r, row)!;
      expect(moved.width).to.be.below(wide.width);
      expect(moved.width).to.be.closeTo(row.shadowRoot!.querySelector('.stroke')!.getBoundingClientRect().width, 1);
      expect(r.released).to.not.include(moved);
    } finally { narrow.remove(); setInkRenderer(null); }
  });
});
