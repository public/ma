import { fixture, html, expect } from '@open-wc/testing';
import { setViewport } from '@web/test-runner-commands';
import { onRhythm, halfBaselinePx } from './rhythm.js';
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
    it('has no breakpoint of its own: parts.css has no media query', async () => {
      expect(await (await fetch('/src/styles/parts.css')).text()).to.not.match(/@media/);
    });
  });
});
