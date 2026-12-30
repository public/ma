import { fixture, html, expect } from '@open-wc/testing';
import { setViewport } from '@web/test-runner-commands';
import { onRhythm, halfBaselinePx } from './rhythm.js';
import { copyIds, copyId } from '../src/core/ids.js';
import '../src/elements/ma-row.js';
import '../src/elements/ma-field.js';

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
  it('chips are one baseline tall and carry a state shape as well as a word', async () => {
    const f = await fixture(html`<div><span class="ma-chip" data-tone="problem" data-shape="triangle">Failed</span><span class="ma-chip" data-shape="arc">Running</span><span class="ma-chip" data-shape="ring">Waiting</span><span class="ma-chip" data-shape="check">Confirmed</span></div>`);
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

  describe('form', () => {
    /* labels beside or above their fields, a label long enough to wrap, a textarea, a checkbox line,
       an ma-field (its label is its own) and the actions */
    const form = (style = '') => html`<form class="ma-form" style=${style}>
      <label for="f-branch">Branch</label><input id="f-branch" name="branch" placeholder="feat/tokens">
      <label for="f-runner">The runner that takes the run when one is free</label><select id="f-runner"><option>the next free one</option><option>ci-vm-2</option></select>
      <label for="f-why">Why</label><textarea id="f-why"></textarea>
      <label><input type="checkbox" checked> Only the failed jobs</label>
      <ma-field label="Target" name="target"></ma-field>
      <div class="ma-form-actions"><button>Start run</button><button type="reset" class="ma-quiet">Clear</button></div></form>`;
    const page = (style = '') => fixture(html`<main class="ma-grid">${form(style)}
      <div class="ma-sub"><ma-row state="passed"><span slot="id">#4812</span>main</ma-row></div></main>`);
    const left = (el: Element) => Math.round(el.getBoundingClientRect().left);

    for (const width of [390, 1440]) for (const control of [3, 4]) {
      it(`sits on whole half-baselines at ${width}px, --ma-control ${control}`, async () => {
        await setViewport({ width, height: 900 });
        const f = (await page(`--ma-control:${control}`)).querySelector('form')!;
        await f.querySelector('ma-field')!.updateComplete;
        expect(onRhythm(f).ok, `form ${onRhythm(f).units}`).to.be.true;
        for (const c of f.children) expect(onRhythm(c).ok, `${c.tagName} ${c.textContent!.trim().slice(0, 20)}: ${onRhythm(c).units}`).to.be.true;
      });
    }
    it('on a phone, each label is above its field, both at the section edge', async () => {
      await setViewport({ width: 390, height: 900 });
      const f = (await page()).querySelector('form')!;
      const label = f.querySelector('label[for]')!, input = f.querySelector('input')!;
      expect(left(label)).to.equal(left(f));
      expect(left(input)).to.equal(left(f));
      expect(label.getBoundingClientRect().bottom).to.be.at.most(input.getBoundingClientRect().top + .5);
      expect(Math.round(input.getBoundingClientRect().right)).to.equal(Math.round(f.getBoundingClientRect().right));
    });
    it('on a wide screen, labels sit at the section edge and fields at the reading edge, where row names start', async () => {
      await setViewport({ width: 1440, height: 900 });
      const m = await page();
      const f = m.querySelector('form')!;
      const name = m.querySelector('ma-row')!.shadowRoot!.querySelector('.name')!;
      const label = f.querySelector('label[for]')!, input = f.querySelector('input')!;
      expect(left(label)).to.equal(left(f));
      for (const el of [input, f.querySelector('select')!, f.querySelector('textarea')!, f.querySelector('ma-field')!, f.querySelector('.ma-form-actions')!])
        expect(left(el), el.tagName).to.equal(left(name));
      /* a one-line label is centred on its control, as the control's own text is */
      const mid = (el: Element) => { const r = el.getBoundingClientRect(); return r.top + r.height / 2; };
      expect(mid(label)).to.be.closeTo(mid(input), .5);
      /* a label that wraps starts level with its control */
      const long = f.querySelectorAll('label[for]')[1];
      expect(long.getBoundingClientRect().top).to.be.closeTo(f.querySelector('select')!.getBoundingClientRect().top, .5);
    });
    it('in a narrower sub, the fields stay inside it', async () => {
      await setViewport({ width: 1440, height: 900 });
      const m = await fixture(html`<main class="ma-grid"><div class="ma-sub" style="grid-column: 5 / -2">${form()}</div></main>`);
      const sub = m.querySelector('.ma-sub')!, f = m.querySelector('form')!;
      expect(getComputedStyle(f).gridTemplateColumns.split(' ').length).to.equal(getComputedStyle(sub).gridTemplateColumns.split(' ').length);
      for (const el of f.querySelectorAll('input, select, textarea')) expect(el.getBoundingClientRect().right).to.be.at.most(sub.getBoundingClientRect().right + .5);
    });
    it('placement is two tokens, set on the form', async () => {
      await setViewport({ width: 1440, height: 900 });
      const m = await fixture(html`<main class="ma-grid"><span style="grid-column: 6 / 7"></span>${form('--ma-form-label: 1 / 4; --ma-form-field: 5 / 9')}</main>`);
      expect(left(m.querySelector('form input')!)).to.equal(left(m.querySelector('span')!));
    });
    it('leaves the native controls as they are', async () => {
      await setViewport({ width: 1440, height: 900 });
      const m = await fixture(html`<div><main class="ma-grid">${form()}</main><input id="out" placeholder="feat/tokens"></div>`);
      const a = getComputedStyle(m.querySelector('form input')!), b = getComputedStyle(m.querySelector('#out')!);
      for (const p of ['height', 'font', 'boxShadow', 'borderRadius', 'padding', 'backgroundColor'] as const) expect(a[p], p).to.equal(b[p]);
    });
    it('has no viewport breakpoint of its own (forced-colours preferences are not breakpoints)', async () => {
      const css = await (await fetch('/src/styles/parts.css')).text();
      expect(css).to.not.match(/@media\s*[^{]*(?:min|max)-(?:width|height)|@media\s*[^{]*\(\s*(?:width|height)\s*[<>=]/i);
    });
  });

  describe('lists, section headers, row actions and headings', () => {
    /* a section in a page grid, as an app lays one out: its header, then a list of rows, one with a
       name long enough to wrap, one that needs someone, one with actions */
    const section = () => html`<main class="ma-grid"><section class="ma-sub">
      <header class="ma-section-head"><h2>Builds</h2><span class="ma-n">3</span><span class="ma-chip" data-shape="circle">Up to date</span><div class="ma-row-actions"><button>Pause all</button></div></header>
      <ul class="ma-list">
        <li><span class="ma-list-id">r-7k2q</span><span class="ma-list-name">deploy-gate on main</span><span class="ma-list-end"><span class="ma-chip" data-tone="live" data-shape="arc">Running</span></span><span class="ma-list-sub"><span>program</span><span>6 min</span></span></li>
        <li data-tone="problem"><span class="ma-list-id">r-9fx1</span><span class="ma-list-name">Release candidate, waiting for someone to approve publishing it to registry.example.com/a-very-long-path-that-has-to-wrap</span><span class="ma-list-end"><span class="ma-chip" data-tone="problem" data-shape="triangle">Needs you</span></span><span class="ma-list-sub"><span>agent</span><span>12 min</span></span><span class="ma-row-actions"><button>Open</button><button>Stop</button></span></li>
        <li><span class="ma-list-id">g-41aa</span><span class="ma-list-name">Read-only key</span><span class="ma-list-end"><span>ends in 6 days</span></span><span class="ma-row-actions"><button>Renew</button><button>Revoke</button></span></li>
      </ul></section></main>`;
    const box = (e: Element) => e.getBoundingClientRect();
    for (const [width, control] of [[390, 3], [1440, 3], [1440, 4]] as const) {
      it(`rows and the header sit on whole half-baselines at ${width}px, --ma-control ${control}`, async () => {
        await setViewport({ width, height: 900 });
        const m = await fixture(section());
        document.documentElement.style.setProperty('--ma-control', String(control));
        try {
          const head = m.querySelector('.ma-section-head')!;
          expect(onRhythm(head).ok, `header ${onRhythm(head).units}`).to.be.true;
          for (const li of m.querySelectorAll('.ma-list > li')) expect(onRhythm(li).ok, `row ${onRhythm(li).units}`).to.be.true;
          // nothing makes the page wider than the window: long names wrap
          expect(document.documentElement.scrollWidth).to.be.at.most(document.documentElement.clientWidth);
        } finally { document.documentElement.style.removeProperty('--ma-control'); }
      });
    }
    it('on a wide screen a row lines up with <ma-row>: id, then name at the reading edge, state at the end, actions beside the facts', async () => {
      await setViewport({ width: 1440, height: 900 });
      const m = await fixture(section());
      const [, problem, key] = m.querySelectorAll('.ma-list > li');
      const id = box(problem.querySelector('.ma-list-id')!), name = box(problem.querySelector('.ma-list-name')!), end = box(problem.querySelector('.ma-list-end')!);
      expect(id.right).to.be.at.most(name.left);
      expect(name.right).to.be.at.most(end.left + 1);
      expect(id.top).to.be.closeTo(name.top, 1);
      // the actions sit on the facts' line, at the end, not on a line of their own
      expect(box(problem.querySelector('.ma-row-actions')!).top).to.be.closeTo(box(problem.querySelector('.ma-list-sub')!).top, 1);
      expect(Math.round(box(key.querySelector('.ma-row-actions')!).right)).to.equal(Math.round(box(key).right));
      // a row that needs someone is marked in the first column, as <ma-row> marks one
      expect(getComputedStyle(problem, '::before').content).to.not.equal('none');
      expect(getComputedStyle(key, '::before').content).to.equal('none');
    });
    it('on a phone the id and state share the first line, and the name takes the width under them', async () => {
      await setViewport({ width: 390, height: 844 });
      const m = await fixture(section());
      const li = m.querySelectorAll('.ma-list > li')[1];
      const id = box(li.querySelector('.ma-list-id')!), name = box(li.querySelector('.ma-list-name')!), end = box(li.querySelector('.ma-list-end')!);
      expect(id.top).to.be.closeTo(end.top, 1);
      expect(name.top).to.be.at.least(id.bottom - 1);
      expect(name.left).to.be.closeTo(id.left, 1);
      expect(name.width).to.be.greaterThan(box(li).width * .8);
    });
    it('row actions are small and quiet: a chip\'s height, no fill, the same for every action', async () => {
      await setViewport({ width: 1440, height: 900 });
      const m = await fixture(section());
      const plain = await fixture(html`<button>Rerun</button>`);
      for (const b of m.querySelectorAll('.ma-row-actions button')) {
        expect(b.getBoundingClientRect().height).to.be.lessThan(plain.getBoundingClientRect().height);
        expect(getComputedStyle(b).backgroundColor).to.equal('rgba(0, 0, 0, 0)');
      }
    });
    it('a section header is ruled in the text colour, stronger than the rules between rows', async () => {
      const m = await fixture(section());
      const head = getComputedStyle(m.querySelector('.ma-section-head')!).boxShadow, row = getComputedStyle(m.querySelector('.ma-list > li')!).boxShadow;
      expect(head).to.match(/ 2px/); expect(row).to.match(/ 1px/);
    });
    it('headings step down from h2 to h4, each one baseline in the interface voice', async () => {
      const f = await fixture(html`<div><h2>Section</h2><h3>Group</h3><h4>Item</h4><p>Body</p></div>`);
      const [h2, h3, h4, p] = [...f.children].map(e => getComputedStyle(e));
      const size = (c: CSSStyleDeclaration) => parseFloat(c.fontSize);
      expect(size(h2)).to.be.greaterThan(size(h3)); expect(size(h3)).to.be.greaterThan(size(h4));
      expect(parseFloat(h2.fontWeight)).to.be.at.least(parseFloat(h4.fontWeight));
      const sans = getComputedStyle(document.documentElement).getPropertyValue('--ma-sans').trim().split(',')[0].replace(/["']/g, '');
      for (const h of [h2, h3, h4]) expect(h.fontFamily).to.contain(sans);
      for (const h of [h2, h3, h4]) { expect(h.fontFamily).to.not.equal(p.fontFamily); expect(h.fontFamily).to.not.match(/mono/i); }
      for (const e of [...f.children].slice(0, 3)) expect(Math.round(onRhythm(e).units)).to.equal(2);
    });
    it('running text breaks prettily and headings balance, from tokens an app can change', async () => {
      const f = await fixture(html`<div><p>Body</p><h2>Section</h2><h4>Item</h4><span><code class="ma-id">4e1d0c3</code></span></div>`);
      const style = (e: Element) => getComputedStyle(e).textWrapStyle;
      const [p, h2, h4, id] = [f.children[0], f.children[1], f.children[2], f.querySelector('.ma-id')!];
      expect(style(p)).to.equal('pretty'); expect(style(id)).to.equal('pretty');
      expect(style(h2)).to.equal('balance'); expect(style(h4)).to.equal('balance');
      const root = document.documentElement.style;
      root.setProperty('--ma-wrap-text', 'auto'); root.setProperty('--ma-wrap-heading', 'auto');
      try { expect(style(p)).to.equal('auto'); expect(style(h2)).to.equal('auto'); }
      finally { root.removeProperty('--ma-wrap-text'); root.removeProperty('--ma-wrap-heading'); }
    });
    it('a heading that wraps shares its words between its lines, and stays on the rhythm', async () => {
      const text = 'Queued builds waiting for a runner on the main branch tonight';
      const f = await fixture(html`<div><h2 style="width: 24em">${text}</h2><h2 style="width: 24em; text-wrap: wrap">${text}</h2></div>`);
      const lines = (h: Element) => { const r = document.createRange(); r.selectNodeContents(h); return [...r.getClientRects()].map(x => x.width).filter(w => w > 0); };
      const evenness = (ws: number[]) => Math.min(...ws) / Math.max(...ws);
      const [balanced, greedy] = [lines(f.children[0]), lines(f.children[1])];
      expect(balanced.length).to.equal(2); expect(greedy.length).to.equal(2);
      expect(evenness(greedy)).to.be.lessThan(0.5);
      expect(evenness(balanced)).to.be.greaterThan(0.7);
      expect(onRhythm(f.children[0]).ok).to.equal(true); expect(Math.round(onRhythm(f.children[0]).units)).to.equal(4);
    });
  });


  describe('ids, usage and empty disclosures', () => {
    it('an id is in the machine voice at the size of its line, a button or not', async () => {
      const f = await fixture(html`<p style="font-size: 20px">Built from <code class="ma-id">4e1d0c3</code> by <button type="button" class="ma-id" data-full="b-9fx1c02e">b-9fx1</button></p>`);
      const mono = getComputedStyle(document.documentElement).getPropertyValue('--ma-mono').trim().split(',')[0].replace(/["']/g, '');
      for (const id of f.querySelectorAll('.ma-id')) {
        const c = getComputedStyle(id);
        expect(c.fontFamily).to.contain(mono);
        expect(parseFloat(c.fontSize)).to.equal(20);
      }
      expect(getComputedStyle(f.querySelector('button.ma-id')!).backgroundColor).to.equal('rgba(0, 0, 0, 0)');
    });
    it('a click copies the full id, says "copied" and tells a screen reader', async () => {
      const f = await fixture(html`<div><button type="button" class="ma-id" data-full="b-9fx1c02e77a4">b-9fx1</button></div>`);
      const b = f.querySelector('button')!;
      let copied = '';
      const real = navigator.clipboard.writeText;
      Object.defineProperty(navigator.clipboard, 'writeText', { configurable: true, value: async (t: string) => { copied = t; } });
      const stop = copyIds(f as HTMLElement);
      try {
        b.click();
        await new Promise(r => setTimeout(r, 20));
        expect(copied).to.equal('b-9fx1c02e77a4');
        expect(b.hasAttribute('data-ma-copied')).to.be.true;
        expect(getComputedStyle(b, '::after').content).to.contain('copied');
        expect(document.querySelector('[role="status"]')!.textContent).to.contain('b-9fx1c02e77a4');
      } finally { stop(); Object.defineProperty(navigator.clipboard, 'writeText', { configurable: true, value: real }); }
    });
    it('a copy that fails says so', async () => {
      const f = await fixture(html`<button type="button" class="ma-id" data-full="x">x</button>`);
      const real = navigator.clipboard.writeText;
      Object.defineProperty(navigator.clipboard, 'writeText', { configurable: true, value: async () => { throw new Error('denied'); } });
      try { expect(await copyId(f as HTMLElement)).to.be.false; expect((f as HTMLElement).dataset.maCopied).to.equal('failed'); }
      finally { Object.defineProperty(navigator.clipboard, 'writeText', { configurable: true, value: real }); }
    });
    it('usage is on whole half-baselines, its bar the full width under its words', async () => {
      const f = await fixture(html`<div>
        <div class="ma-usage"><span class="ma-usage-label">Minutes</span><span class="ma-usage-figure">54 <small>of 300</small></span><meter min="0" max="300" high="270" optimum="0" value="54"></meter></div>
        <div class="ma-usage"><span class="ma-usage-label">Storage</span><span class="ma-usage-figure">9.4 <small>of 10</small></span><meter min="0" max="10" high="9" optimum="0" value="9.4"></meter></div></div>`);
      for (const u of f.children) expect(onRhythm(u).ok, `usage ${onRhythm(u).units}`).to.be.true;
      // the bar is the browser's own meter, full width under its words (its fill colours can't be read
      // through getComputedStyle; the Parts page shows them)
      for (const m of f.querySelectorAll('meter')) expect(m.getBoundingClientRect().width).to.be.closeTo(m.parentElement!.getBoundingClientRect().width, 1);
    });
    it('a disclosure with nothing in it shows its summary with "none" and opens onto nothing', async () => {
      const f = await fixture(html`<div><details class="ma-details"><summary>Artifacts</summary></details><details class="ma-details"><summary>Logs</summary><p>x</p></details></div>`);
      const [empty, full] = f.querySelectorAll('summary');
      expect(getComputedStyle(empty, '::after').content).to.equal('"none"');
      expect(getComputedStyle(empty).pointerEvents).to.equal('none');
      expect(getComputedStyle(full, '::after').content).to.equal('none');
      expect(getComputedStyle(full).pointerEvents).to.not.equal('none');
    });
  });

});
