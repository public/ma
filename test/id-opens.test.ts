import { fixture, html, expect } from '@open-wc/testing';
import { executeServerCommand, sendKeys, setViewport } from '@web/test-runner-commands';
import { onRhythm, halfBaselinePx } from './rhythm.js';
import { checkPage } from '../src/core/checks.js';
import { copyIds } from '../src/core/ids.js';
import '../src/elements/ma-row.js';

const ids = (n: number) => 'b-9fx1c02e77a4d1e5f60718293a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4'.slice(0, n);
const tick = () => new Promise(r => setTimeout(r, 0));
const box = (el: Element) => el.getBoundingClientRect();
const overlaps = (a: DOMRect, b: DOMRect) => a.left < b.right - .5 && a.right > b.left + .5 && a.top < b.bottom - .5 && a.bottom > b.top + .5;
const openBtn = (full: string, slot?: string) => slot
  ? html`<button type="button" class="ma-id" data-full=${full} aria-expanded="false" title=${full} slot=${slot}><span>${full.slice(0, 6)}</span></button>`
  : html`<button type="button" class="ma-id" data-full=${full} aria-expanded="false" title=${full}><span>${full.slice(0, 6)}</span></button>`;

describe('an id that opens', () => {
  let stop: (() => void) | undefined;
  let copied: string[];
  const realCopy = navigator.clipboard.writeText;
  beforeEach(async () => {
    await document.fonts.ready;
    copied = [];
    Object.defineProperty(navigator.clipboard, 'writeText', { configurable: true, value: async (t: string) => { copied.push(t); } });
  });
  afterEach(async () => {
    if (stop) stop(); stop = undefined;
    Object.defineProperty(navigator.clipboard, 'writeText', { configurable: true, value: realCopy });
    document.querySelectorAll('button[aria-expanded="true"]').forEach(b => b.setAttribute('aria-expanded', 'false'));
    await setViewport({ width: 800, height: 600 });
  });

  it('leaves an id without aria-expanded as it was: a click only copies', async () => {
    const f = await fixture<HTMLElement>(html`<p>Run <button type="button" class="ma-id" data-full=${ids(40)} title=${ids(40)}>${ids(40).slice(0, 6)}</button> ended</p>`);
    stop = copyIds(f);
    await document.fonts.ready;
    const b = f.querySelector('button')!;
    const before = box(b);
    expect(getComputedStyle(b, '::before').content).to.equal('none');
    b.click(); await tick();
    expect(copied).to.deep.equal([ids(40)]);
    expect(b.hasAttribute('aria-expanded')).to.be.false;
    expect(b.children.length).to.equal(0);
    expect(b.textContent).to.equal(ids(40).slice(0, 6));
    expect(getComputedStyle(b, '::before').content).to.equal('none');
    expect(getComputedStyle(b, '::after').content).to.equal('" copied"');
    expect(parseFloat(getComputedStyle(b, '::after').marginInlineStart)).to.be.above(0);
    delete b.dataset.maCopied;
    await tick();
    expect(box(b)).to.deep.equal(before);
  });

  it('first press opens and copies, second closes without copying; the child elements stay the same', async () => {
    const full = ids(40);
    const f = await fixture<HTMLElement>(html`<div><button type="button" class="ma-id" data-full=${full} aria-expanded="false" title=${full}><span>${full.slice(0, 6)}</span></button></div>`);
    stop = copyIds(f);
    const b = f.querySelector('button')!;
    const span = b.firstElementChild as HTMLElement;
    const first = b.firstChild, count = b.childNodes.length;
    b.click();
    expect(b.getAttribute('aria-expanded')).to.equal('true');
    expect(b.firstElementChild).to.equal(span);
    expect(b.firstChild).to.equal(first);
    expect(b.childNodes.length).to.equal(count);
    expect(getComputedStyle(span).display).to.equal('none');
    expect(getComputedStyle(b, '::before').content).to.equal(`"${full}"`);
    expect(copied).to.deep.equal([full]);
    await tick();
    expect(b.hasAttribute('data-ma-copied')).to.be.true;
    copied = [];
    b.click();
    expect(b.getAttribute('aria-expanded')).to.equal('false');
    expect(copied).to.deep.equal([]);
    expect(b.firstElementChild).to.equal(span);
    expect(b.childNodes.length).to.equal(count);
    expect(getComputedStyle(span).display).not.to.equal('none');
    expect(getComputedStyle(b, '::before').content).to.equal('none');
  });

  it('a second press closes by keyboard too, and Escape is not bound', async () => {
    const full = ids(14);
    const f = await fixture<HTMLElement>(html`<div><button type="button" class="ma-id" data-full=${full} aria-expanded="false" title=${full}><span>${full.slice(0, 6)}</span></button></div>`);
    stop = copyIds(f);
    const b = f.querySelector('button')!;
    b.focus();
    await sendKeys({ press: 'Enter' }); await tick();
    expect(b.getAttribute('aria-expanded')).to.equal('true');
    await sendKeys({ press: 'Escape' }); await tick();
    expect(b.getAttribute('aria-expanded')).to.equal('true');
    copied = [];
    await sendKeys({ press: 'Space' }); await tick();
    expect(b.getAttribute('aria-expanded')).to.equal('false');
    expect(copied).to.deep.equal([]);
  });

  it('two ids can be open side by side; opening one does not close the other', async () => {
    const [a, c] = [ids(14), ids(40)];
    const f = await fixture<HTMLElement>(html`<div><p><button type="button" class="ma-id" data-full=${a} aria-expanded="false"><span>${a.slice(0, 6)}</span></button> and <button type="button" class="ma-id" data-full=${c} aria-expanded="false"><span>${c.slice(0, 6)}</span></button></p></div>`);
    stop = copyIds(f);
    const [b1, b2] = f.querySelectorAll('button');
    b1!.click(); b2!.click(); await tick();
    expect(b1!.getAttribute('aria-expanded')).to.equal('true');
    expect(b2!.getAttribute('aria-expanded')).to.equal('true');
    expect(getComputedStyle(b1!, '::before').content).to.equal(`"${a}"`);
    expect(getComputedStyle(b2!, '::before').content).to.equal(`"${c}"`);
  });

  it('names the button with its full value while open, in Chromium\'s accessibility tree', async () => {
    const full = ids(14);
    const f = await fixture<HTMLElement>(html`<div><button type="button" class="ma-id" data-full=${full} aria-expanded="false" title=${full}><span>${full.slice(0, 6)}</span></button></div>`);
    stop = copyIds(f);
    const b = f.querySelector('button')!;
    let names = await executeServerCommand('ax', { role: 'button' }) as string[];
    expect(names).to.include(full.slice(0, 6));
    expect(names.some(n => n.includes(full) && n !== full.slice(0, 6))).to.be.false;
    b.click(); await tick();
    names = await executeServerCommand('ax', { role: 'button' }) as string[];
    expect(names.some(n => n.startsWith(full)), `names: ${names.join(' | ')}`).to.be.true;
    expect(names).not.to.include(full.slice(0, 6));
    expect(b.getAttribute('aria-expanded')).to.equal('true');
  });

  it('keeps an open id open when the app changes data-full or its text on the same button', async () => {
    const [a, c] = [ids(14), ids(40)];
    const f = await fixture<HTMLElement>(html`<div><button type="button" class="ma-id" data-full=${a} aria-expanded="false"><span>${a.slice(0, 6)}</span></button></div>`);
    stop = copyIds(f);
    const b = f.querySelector('button')!;
    const span = b.querySelector('span')!;
    b.click(); await tick();
    b.dataset.full = c;
    await tick();
    expect(b.getAttribute('aria-expanded')).to.equal('true');
    expect(getComputedStyle(b, '::before').content).to.equal(`"${c}"`);
    let names = await executeServerCommand('ax', { role: 'button' }) as string[];
    expect(names.some(n => n.startsWith(c)), `names: ${names.join(' | ')}`).to.be.true;
    span.textContent = 'new-sh';
    await tick();
    expect(b.getAttribute('aria-expanded')).to.equal('true');
    expect(span.textContent).to.equal('new-sh');
    expect(getComputedStyle(span).display).to.equal('none');
    b.click(); await tick();
    expect(span.textContent).to.equal('new-sh');
    expect(getComputedStyle(span).display).not.to.equal('none');
    // a full textContent replacement leaves bare text, which CSS cannot hide: both values show
    b.click(); await tick();
    b.textContent = 'fresh1';
    await tick();
    expect(b.getAttribute('aria-expanded')).to.equal('true');
    expect(b.textContent).to.equal('fresh1');
    expect(b.children.length).to.equal(0);
    expect(getComputedStyle(b, '::before').content).to.equal(`"${c}"`);
    b.click(); await tick();
    expect(b.textContent).to.equal('fresh1');
  });

  it('a replaced button comes back as drawn; a fresh button rendered open works by CSS', async () => {
    const [a, c] = [ids(14), ids(40)];
    const f = await fixture<HTMLElement>(html`<div><button type="button" class="ma-id" data-full=${a} aria-expanded="false"><span>${a.slice(0, 6)}</span></button></div>`);
    stop = copyIds(f);
    const b = f.querySelector('button')!;
    b.click(); await tick();
    const fresh = document.createElement('button');
    fresh.type = 'button'; fresh.className = 'ma-id'; fresh.dataset.full = c;
    fresh.setAttribute('aria-expanded', 'false');
    fresh.innerHTML = `<span>${c.slice(0, 6)}</span>`;
    b.replaceWith(fresh);
    await tick();
    expect(fresh.getAttribute('aria-expanded')).to.equal('false');
    expect(fresh.querySelector('span')!.textContent).to.equal(c.slice(0, 6));
    expect(getComputedStyle(fresh, '::before').content).to.equal('none');
    copied = [];
    fresh.click(); await tick();
    expect(copied).to.deep.equal([c]);
    expect(fresh.getAttribute('aria-expanded')).to.equal('true');
    // a fresh button the app itself renders open shows its full value and hides its own element
    const openFresh = document.createElement('button');
    openFresh.type = 'button'; openFresh.className = 'ma-id'; openFresh.dataset.full = a;
    openFresh.setAttribute('aria-expanded', 'true');
    openFresh.innerHTML = `<span>${a.slice(0, 6)}</span>`;
    fresh.replaceWith(openFresh);
    await tick();
    expect(getComputedStyle(openFresh.querySelector('span')!).display).to.equal('none');
    expect(getComputedStyle(openFresh, '::before').content).to.equal(`"${a}"`);
    const names = await executeServerCommand('ax', { role: 'button' }) as string[];
    expect(names.some(n => n.startsWith(a)), `names: ${names.join(' | ')}`).to.be.true;
  });

  it('a removed data-full or aria-expanded shows the short text and drops the generated value', async () => {
    const full = ids(14);
    for (const drop of ['data-full', 'aria-expanded'] as const) {
      const f = await fixture<HTMLElement>(html`<div><button type="button" class="ma-id" data-full=${full} aria-expanded="false" title=${full}><span>${full.slice(0, 6)}</span></button></div>`);
      const stopHere = copyIds(f);
      const b = f.querySelector('button')!;
      const span = b.querySelector('span')!;
      b.click(); await tick();
      if (drop === 'data-full') b.removeAttribute('data-full'); else b.removeAttribute('aria-expanded');
      await tick();
      expect(getComputedStyle(span).display, drop).not.to.equal('none');
      expect(b.textContent).to.equal(full.slice(0, 6));
      expect(getComputedStyle(b, '::before').content, drop).to.equal('none');
      stopHere(); b.remove();
    }
  });

  it('an opt-in button without an element around its short text shows both values, as documented', async () => {
    const full = ids(14);
    const f = await fixture<HTMLElement>(html`<div><button type="button" class="ma-id" data-full=${full} aria-expanded="false" title=${full}>${full.slice(0, 6)}</button></div>`);
    stop = copyIds(f);
    const b = f.querySelector('button')!;
    b.click(); await tick();
    expect(b.children.length).to.equal(0);
    expect(b.textContent).to.equal(full.slice(0, 6));
    expect(getComputedStyle(b, '::before').content).to.equal(`"${full}"`);
  });

  it('keeps " copied" space only in a row, list or facts; running text lets it come and go', async () => {
    await setViewport({ width: 320, height: 900 });
    const full = ids(14);
    const one = () => openBtn(full);
    const f = await fixture<HTMLElement>(html`<main class="ma-grid">
      <p id="text">Run ${one()} ended.</p>
      <div class="ma-sub" style="grid-column: 2 / -2" id="rowWrap"><ma-row state="passed">${openBtn(full, 'id')}name<span slot="end">2s</span></ma-row></div>
      <section class="ma-sub" id="listWrap"><ul class="ma-list"><li><span class="ma-list-id">${one()}</span><span class="ma-list-name">name</span><span class="ma-list-end"><span>ok</span></span></li></ul></section>
      <dl class="ma-facts" id="facts" style="grid-column: 1 / -1"><dt>Commit</dt><dd class="ma-exact">${one()}</dd></dl>
    </main>`);
    stop = copyIds(f);
    const pBtn = f.querySelector<HTMLButtonElement>('#text button')!;
    pBtn.click(); await tick();
    expect(getComputedStyle(pBtn, '::after').content).to.equal('" copied"');
    expect(parseFloat(getComputedStyle(pBtn, '::after').marginInlineStart)).to.be.above(0);
    delete pBtn.dataset.maCopied; await tick();
    expect(getComputedStyle(pBtn, '::after').content).to.equal('none');
    for (const holder of ['#rowWrap ma-row', '#listWrap li', '#facts dd'] as const) {
      const el = f.querySelector<HTMLElement>(holder)!;
      const b = el.querySelector<HTMLButtonElement>('button.ma-id')!;
      b.click(); await tick();
      expect(b.hasAttribute('data-ma-copied'), holder).to.be.true;
      const openH = box(el).height;
      expect(getComputedStyle(b, '::after').content, holder).to.equal('" copied"');
      expect(getComputedStyle(b, '::after').visibility, holder).to.equal('visible');
      expect(parseFloat(getComputedStyle(b, '::after').marginInlineStart), holder).to.be.above(0);
      const copiedH = box(el).height;
      expect(copiedH, `${holder} copied height`).to.be.closeTo(openH, .01);
      delete b.dataset.maCopied; await tick();
      expect(getComputedStyle(b, '::after').visibility, holder).to.equal('hidden');
      expect(box(el).height, `${holder} reserved height`).to.be.closeTo(openH, .01);
      b.click(); await tick();
    }
  });

  it('leaves no empty line after an open name id at 320 with text after it', async () => {
    await setViewport({ width: 320, height: 900 });
    const full = ids(40);
    const f = await fixture<HTMLElement>(html`<main class="ma-grid"><div class="ma-sub" style="grid-column: 2 / -2"><ma-row state="passed">
      <span slot="id">#1</span>deploy of ${openBtn(full)} to eu-west<span slot="sub">eu</span><span slot="end">12s</span>
    </ma-row></div></main>`);
    stop = copyIds(f);
    const mr = f.querySelector('ma-row')!;
    const sr = mr.shadowRoot!;
    const b = mr.querySelector<HTMLButtonElement>('button.ma-id')!;
    b.click(); await tick();
    delete b.dataset.maCopied; await tick();
    const cs = getComputedStyle(b);
    expect(cs.contentVisibility, 'content visible').to.not.equal('hidden');
    expect(getComputedStyle(b, '::after').content, 'no hidden copied in the name line').to.equal('none');
    const walker = document.createTreeWalker(mr, NodeFilter.SHOW_TEXT);
    let afterNode: Text | undefined;
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!b.contains(n) && n.textContent?.includes('to eu-west')) afterNode = n as Text;
    }
    expect(afterNode, 'text after the id').to.be.ok;
    const range = document.createRange(); range.selectNodeContents(afterNode!);
    const first = [...range.getClientRects()][0]!;
    const contentBottom = box(b).bottom - parseFloat(cs.paddingBottom);
    const lh = parseFloat(getComputedStyle(sr.querySelector('[part=name]')!).lineHeight);
    expect(first.top - contentBottom, 'text follows the id without an empty line').to.be.below(lh / 2);
  });

  it('does not reserve " copied" space in a row name, sub or end line or outside the list id cell', async () => {
    await setViewport({ width: 800, height: 900 });
    const full = ids(40);
    const f = await fixture<HTMLElement>(html`<main class="ma-grid">
      <div class="ma-sub" style="grid-column: 2 / -2">
        <ma-row state="passed" data-hold="name"><span slot="id">#1</span>deploy of ${openBtn(full)} to eu-west<span slot="sub">eu</span><span slot="end">12s</span></ma-row>
        <ma-row state="passed" data-hold="sub"><span slot="id">#2</span>name<span slot="sub">step ${openBtn(full)} by ci</span><span slot="end">12s</span></ma-row>
        <ma-row state="passed" data-hold="end"><span slot="id">#3</span>name<span slot="sub">eu</span><span slot="end">${openBtn(full)}</span></ma-row>
      </div>
      <section class="ma-sub" style="grid-column: 2 / -2"><ul class="ma-list"><li data-hold="list-name"><span class="ma-list-id">k-41aa</span><span class="ma-list-name">step ${openBtn(full)} by ci</span><span class="ma-list-end"><span>ok</span></span></li></ul></section>
    </main>`);
    stop = copyIds(f);
    for (const hold of ['name', 'sub', 'end', 'list-name']) {
      const el = f.querySelector<HTMLElement>(`[data-hold=${hold}]`)!;
      const b = el.querySelector<HTMLButtonElement>('button.ma-id')!;
      b.click(); await tick();
      expect(getComputedStyle(b, '::after').content, `${hold} shows copied`).to.equal('" copied"');
      expect(getComputedStyle(b, '::after').visibility, `${hold} copied visible`).to.equal('visible');
      expect(box(el).height, `${hold} open`).to.be.above(0);
      expect(b.hasAttribute('data-ma-copied'), `${hold} copied`).to.be.true;
      delete b.dataset.maCopied; await tick();
      expect(getComputedStyle(b, '::after').content, `${hold} no hidden room`).to.equal('none');
      b.click(); await tick();
    }
  });

  for (const width of [320, 390]) {
    it(`fits 14, 40 and 64 character ids in running text at ${width}, wrapping in place`, async () => {
      await setViewport({ width, height: 1200 });
      const f = await fixture<HTMLElement>(html`<main class="ma-grid">${[14, 40, 64].map(n => html`<p data-n=${n}>Run ${openBtn(ids(n))} finished on the main branch after the whole pipeline passed.</p>`)}</main>`);
      stop = copyIds(f);
      const h = halfBaselinePx();
      for (const p of f.querySelectorAll('p')) {
        const b = p.querySelector('button')!;
        const before = box(p);
        b.click(); await tick();
        const after = box(p), br = box(b), pr = box(p);
        expect(br.left, `inside left ${p.dataset.n}`).to.be.at.least(pr.left - .5);
        expect(br.right, `inside right ${p.dataset.n}`).to.be.at.most(pr.right + .5);
        expect(after.height, `height ${p.dataset.n}`).to.be.at.least(before.height);
        const cs = getComputedStyle(b);
        expect(cs.textAlign, `start ${p.dataset.n}`).to.equal('start');
        expect(cs.baselineSource, `first baseline ${p.dataset.n}`).to.equal('first');
        expect(parseFloat(cs.lineHeight), `line height ${p.dataset.n}`).to.be.closeTo(halfBaselinePx() * 2, .5);
        expect(onRhythm(p).ok, `line rhythm ${p.dataset.n}: ${onRhythm(p).units}`).to.be.true;
        const next = p.nextElementSibling;
        if (next) expect(overlaps(after, box(next))).to.be.false;
        expect(getComputedStyle(b, '::before').content).to.equal(`"${ids(Number(p.dataset.n))}"`);
        b.click(); await tick();
      }
      expect(document.documentElement.scrollWidth).to.be.at.most(document.documentElement.clientWidth + 1);
      expect(checkPage(f).map(fd => fd.detail)).to.deep.equal([]);
      expect(h).to.be.above(0);
    });

    it(`gives an opened id its own line across an ma-row at ${width}, rows growing on the half-baseline`, async () => {
      await setViewport({ width, height: 1400 });
      const f = await fixture<HTMLElement>(html`<main class="ma-grid"><div class="ma-sub" style="grid-column: 2 / -2">${[14, 40, 64].map(n => html`<ma-row state="passed" data-n=${n}>${openBtn(ids(n), 'id')}feat/invoice-currency<span slot="sub">eu-west</span><span slot="end">12s</span></ma-row>`)}<ma-row state="passed" id="after"><span slot="id">#1</span>next row<span slot="end">1s</span></ma-row></div></main>`);
      stop = copyIds(f);
      const rows = [...f.querySelectorAll('ma-row')];
      const gaps: number[] = [];
      for (const row of rows.slice(0, -1)) {
        const b = row.querySelector('button')!;
        const n = Number(row.dataset.n);
        const sr0 = row.shadowRoot!;
        const closedId = sr0.querySelector<HTMLElement>('[part=id]')!;
        const closedOffset = box(closedId).top - box(row).top;
        const closedDecoration = getComputedStyle(b);
        const underline = closedDecoration.textUnderlineOffset, decoration = closedDecoration.textDecorationLine;
        b.click(); await tick();
        const sr = row.shadowRoot!;
        const part = (name: string) => sr.querySelector<HTMLElement>(`[part=${name}]`)!;
        const id = part('id'), name = part('name'), end = part('end'), sub = part('sub'), rule = part('rule');
        expect(getComputedStyle(id).gridColumn, `id column ${n}`).to.equal('2 / -1');
        expect(getComputedStyle(id).gridRow, `id row ${n}`).to.equal('2');
        expect(getComputedStyle(name).gridRow, `name row ${n}`).to.equal('3');
        expect(getComputedStyle(end).gridRow, `end row ${n}`).to.equal('3');
        expect(getComputedStyle(sub).gridRow, `sub row ${n}`).to.equal('4');
        expect(getComputedStyle(rule).gridRow, `rule row ${n}`).to.equal('6');
        const idBox = box(id), nameBox = box(name), endBox = box(end), subBox = box(sub), ruleBox = box(rule), rowBox = box(row);
        expect(box(id).top - rowBox.top, `first line stays at row top ${n}`).to.be.closeTo(closedOffset, .1);
        const cs = getComputedStyle(b);
        expect(cs.textAlign, `start ${n}`).to.equal('start');
        expect(cs.baselineSource, `first baseline ${n}`).to.equal('first');
        expect(cs.lineHeight, `line height ${n}`).to.equal(getComputedStyle(id).lineHeight);
        expect(cs.textUnderlineOffset, `dot offset ${n}`).to.equal(underline);
        expect(cs.textDecorationLine, `dot line ${n}`).to.equal(decoration);
        expect(getComputedStyle(id).lineHeight, `id line height ${n}`).to.equal(cs.lineHeight);
        gaps.push(nameBox.top - idBox.bottom);
        expect(overlaps(idBox, nameBox), `id/name ${n}`).to.be.false;
        expect(overlaps(idBox, endBox), `id/end ${n}`).to.be.false;
        expect(overlaps(nameBox, endBox), `name/end ${n}`).to.be.false;
        expect(nameBox.top, `name below id ${n}`).to.be.at.least(idBox.bottom - .5);
        expect(endBox.top, `end below id ${n}`).to.be.at.least(idBox.bottom - .5);
        expect(subBox.top, `sub below main ${n}`).to.be.at.least(Math.max(nameBox.bottom, endBox.bottom) - .5);
        expect(ruleBox.top, `rule below sub ${n}`).to.be.at.least(subBox.bottom - .5);
        expect(box(b).right, `button within row ${n}`).to.be.at.most(rowBox.right + .5);
        expect(box(b).left, `button from content edge ${n}`).to.be.at.least(rowBox.left - .5);
        expect(onRhythm(row).ok, `row rhythm ${n}: ${onRhythm(row).units}`).to.be.true;
        const lines = Math.round(idBox.height / parseFloat(cs.lineHeight));
        expect(idBox.height, `whole lines ${n}`).to.be.closeTo(lines * parseFloat(cs.lineHeight), .5);
        if (n === 64) expect(lines, `64 lines at ${width}`).to.be.at.most(3);
        expect(part('id').scrollWidth, `id not cut ${n}`).to.be.at.most(part('id').clientWidth + 1);
        b.click(); await tick();
      }
      expect(Math.max(...gaps) - Math.min(...gaps), `same gap id to name ${gaps}`).to.be.below(.5);
      const last = rows.at(-1)!;
      expect(box(f.querySelectorAll('ma-row')[2]!).bottom).to.be.at.most(box(last).top + .5);
      expect(document.documentElement.scrollWidth).to.be.at.most(document.documentElement.clientWidth + 1);
      expect(checkPage(f).map(fd => fd.detail)).to.deep.equal([]);
    });

    it(`gives an opened id its own line across a list row at ${width}, keeping the closed id exact`, async () => {
      await setViewport({ width, height: 1400 });
      const f = await fixture<HTMLElement>(html`<main class="ma-grid"><section class="ma-sub"><ul class="ma-list">${[14, 40, 64].map(n => html`<li data-n=${n}><span class="ma-list-id">${openBtn(ids(n))}</span><span class="ma-list-name">Nightly build</span><span class="ma-list-end"><span class="ma-chip" data-shape="circle">Passed</span></span><span class="ma-list-sub"><span>main</span><span>3 min</span></span><span class="ma-row-actions"><button>Open</button></span></li>`)}<li id="after"><span class="ma-list-id">k-41aa</span><span class="ma-list-name">next row</span><span class="ma-list-end"><span>ok</span></span></li></ul></section></main>`);
      stop = copyIds(f);
      const lis = [...f.querySelectorAll<HTMLElement>('.ma-list > li')];
      const gaps: number[] = [];
      for (const li of lis.slice(0, -1)) {
        const cell = li.querySelector<HTMLElement>('.ma-list-id')!;
        const b = li.querySelector<HTMLButtonElement>('button.ma-id')!;
        const n = Number(li.dataset.n);
        const closed = getComputedStyle(cell);
        expect(closed.overflow, `closed overflow ${n}`).to.equal('hidden');
        expect(closed.whiteSpace, `closed white-space ${n}`).to.equal('normal');
        expect(closed.textOverflow, `closed text-overflow ${n}`).to.equal('clip');
        expect(closed.overflowWrap, `closed wraps anywhere ${n}`).to.equal('anywhere');
        const closedOffset = box(cell).top - box(li).top;
        const closedB = getComputedStyle(b);
        const underline = closedB.textUnderlineOffset, decoration = closedB.textDecorationLine;
        b.click(); await tick();
        const open = getComputedStyle(cell);
        expect(open.gridColumn, `cell column ${n}`).to.equal('2 / -1');
        expect(open.overflow, `open overflow ${n}`).to.equal('visible');
        expect(open.whiteSpace, `open white-space ${n}`).to.equal('normal');
        expect(open.textOverflow, `open text-overflow ${n}`).to.equal('clip');
        const idBox = box(cell), nameBox = box(li.querySelector('.ma-list-name')!), endBox = box(li.querySelector('.ma-list-end')!), subBox = box(li.querySelector('.ma-list-sub')!), actBox = box(li.querySelector('.ma-row-actions')!), liBox = box(li);
        expect(idBox.top - liBox.top, `first line stays at row top ${n}`).to.be.closeTo(closedOffset, .1);
        const cs = getComputedStyle(b);
        expect(cs.textAlign, `start ${n}`).to.equal('start');
        expect(cs.baselineSource, `first baseline ${n}`).to.equal('first');
        expect(cs.lineHeight, `line height ${n}`).to.equal(getComputedStyle(cell).lineHeight);
        expect(cs.textUnderlineOffset, `dot offset ${n}`).to.equal(underline);
        expect(cs.textDecorationLine, `dot line ${n}`).to.equal(decoration);
        gaps.push(nameBox.top - idBox.bottom);
        expect(overlaps(idBox, nameBox), `id/name ${n}`).to.be.false;
        expect(overlaps(idBox, endBox), `id/end ${n}`).to.be.false;
        expect(overlaps(nameBox, endBox), `name/end ${n}`).to.be.false;
        expect(nameBox.top, `name below id ${n}`).to.be.at.least(idBox.bottom - .5);
        expect(endBox.top, `end below id ${n}`).to.be.at.least(idBox.bottom - .5);
        expect(subBox.top, `sub below main ${n}`).to.be.at.least(Math.max(nameBox.bottom, endBox.bottom) - .5);
        expect(actBox.top, `actions below sub ${n}`).to.be.at.least(subBox.bottom - .5);
        expect(box(b).right, `button within row ${n}`).to.be.at.most(liBox.right + .5);
        expect(box(b).left, `button from content edge ${n}`).to.be.at.least(liBox.left - .5);
        expect(onRhythm(li).ok, `list rhythm ${n}: ${onRhythm(li).units}`).to.be.true;
        const lines = Math.round(idBox.height / parseFloat(cs.lineHeight));
        expect(idBox.height, `whole lines ${n}`).to.be.closeTo(lines * parseFloat(cs.lineHeight), .5);
        if (n === 64) expect(lines, `64 lines at ${width}`).to.be.at.most(3);
        expect(cell.scrollWidth, `id not cut ${n}`).to.be.at.most(cell.clientWidth + 1);
        b.click(); await tick();
      }
      expect(Math.max(...gaps) - Math.min(...gaps), `same gap id to name ${gaps}`).to.be.below(.5);
      expect(box(lis[2]!).bottom).to.be.at.most(box(lis[3]!).top + .5);
      expect(document.documentElement.scrollWidth).to.be.at.most(document.documentElement.clientWidth + 1);
      expect(checkPage(f).map(fd => fd.detail)).to.deep.equal([]);
    });

    it(`fits 14, 40 and 64 character ids in dl.ma-facts at ${width}`, async () => {
      await setViewport({ width, height: 1200 });
      const f = await fixture<HTMLElement>(html`<main class="ma-grid"><dl class="ma-facts">${[14, 40, 64].map(n => html`<dt>Commit</dt><dd class="ma-exact" data-n=${n}>${openBtn(ids(n))}</dd>`)}<dt>After</dt><dd id="after">done</dd></dl></main>`);
      stop = copyIds(f);
      const dl = f.querySelector('dl')!;
      for (const dd of dl.querySelectorAll<HTMLElement>('dd[data-n]')) {
        const b = dd.querySelector<HTMLButtonElement>('button')!;
        const n = Number(dd.dataset.n);
        const dt = dd.previousElementSibling!;
        const closedDiff = box(dt).top - box(dd).top;
        const closedDecoration = getComputedStyle(b);
        const underline = closedDecoration.textUnderlineOffset, decoration = closedDecoration.textDecorationLine;
        b.click(); await tick();
        const cs = getComputedStyle(b);
        expect(cs.textAlign, `start ${n}`).to.equal('start');
        expect(cs.baselineSource, `first baseline ${n}`).to.equal('first');
        expect(cs.lineHeight, `line height ${n}`).to.equal(getComputedStyle(dd).lineHeight);
        expect(cs.textUnderlineOffset, `dot offset ${n}`).to.equal(underline);
        expect(cs.textDecorationLine, `dot line ${n}`).to.equal(decoration);
        expect(getComputedStyle(dl).alignItems, `facts baseline ${n}`).to.equal('baseline');
        expect(box(dt).top - box(dd).top, `dt stays on first line ${n}`).to.be.closeTo(closedDiff, .1);
        expect(overlaps(box(dd), box(dt)), `dd/dt ${n}`).to.be.false;
        expect(box(dd).right, `dd inside ${n}`).to.be.at.most(box(dl).right + .5);
        expect(box(dd).left, `dd from content edge ${n}`).to.be.at.least(box(dl).left - .5);
        expect(box(b).right, `button inside dd ${n}`).to.be.at.most(box(dd).right + .5);
        expect(onRhythm(dd).ok, `facts rhythm ${n}: ${onRhythm(dd).units}`).to.be.true;
        const lines = Math.round(box(dd).height / parseFloat(getComputedStyle(dd).lineHeight));
        if (n === 64) expect(lines, `64 lines at ${width}`).to.be.at.most(5);
        expect(dd.scrollWidth, `dd not cut ${n}`).to.be.at.most(dd.clientWidth + 1);
        b.click(); await tick();
      }
      expect(document.documentElement.scrollWidth).to.be.at.most(document.documentElement.clientWidth + 1);
      expect(checkPage(f).map(fd => fd.detail)).to.deep.equal([]);
    });
  }

  for (const width of [320, 390]) {
    it(`keeps a failed, conflicting ma-row with an open id in order at ${width}`, async () => {
      await setViewport({ width, height: 900 });
      const f = await fixture<HTMLElement>(html`<main class="ma-grid"><div class="ma-sub" style="grid-column: 2 / -2">
        <ma-row state="failed" conflict="waiting for a free runner after two retries" data-n="1">${openBtn(ids(64), 'id')}main<span slot="sub">exit 1: baseline drift in the header</span><span slot="end">0:41</span></ma-row></div></main>`);
      stop = copyIds(f);
      const row = f.querySelector('ma-row')!;
      row.querySelector('button')!.click(); await tick();
      const sr = row.shadowRoot!; const part = (n: string) => sr.querySelector<HTMLElement>(`[part=${n}]`)!;
      const id = box(part('id')), name = box(part('name')), sub = box(part('sub')), why = box(part('conflict')), rule = box(part('rule'));
      expect(getComputedStyle(part('id')).gridColumn).to.equal('2 / -1');
      expect(getComputedStyle(part('conflict')).gridRow).to.equal('5');
      expect(getComputedStyle(part('rule')).gridRow).to.equal('6');
      expect(overlaps(id, name)).to.be.false;
      expect(overlaps(name, sub)).to.be.false;
      expect(overlaps(sub, why)).to.be.false;
      expect(overlaps(why, rule)).to.be.false;
      expect(why.top).to.be.at.least(sub.bottom - .5);
      expect(rule.top).to.be.at.least(why.bottom - .5);
      expect(onRhythm(row).ok, `rhythm ${onRhythm(row).units}`).to.be.true;
      expect(document.documentElement.scrollWidth).to.be.at.most(document.documentElement.clientWidth + 1);
    });
  }
  for (const slot of ['sub', 'end'] as const) {
    for (const n of [14, 64]) {
      it(`keeps ma-row's normal places when an open id sits in slot=${slot} at 320 with ${n} characters`, async () => {
        await setViewport({ width: 320, height: 1200 });
        const full = ids(n);
        const f = await fixture<HTMLElement>(html`<main class="ma-grid"><div class="ma-sub" style="grid-column: 2 / -2"><ma-row state="passed">
          <span slot="id">#1</span>feat/invoice-currency
          <span slot="sub">${slot === 'sub' ? html`eu-west ${openBtn(full)}` : html`eu-west`}</span>
          <span slot="end">${slot === 'end' ? openBtn(full) : html`12s`}</span>
        </ma-row></div></main>`);
        stop = copyIds(f);
        const row = f.querySelector('ma-row')!;
        const sr = row.shadowRoot!;
        const part = (name: string) => sr.querySelector<HTMLElement>(`[part=${name}]`)!;
        const places = () => Object.fromEntries(['id', 'name', 'sub', 'end', 'rule'].map(k => {
          const cs = getComputedStyle(part(k));
          return [k, `${cs.gridRow} / ${cs.gridColumn}`];
        }));
        const closedPlaces = places();
        const b = row.querySelector<HTMLButtonElement>('button.ma-id')!;
        b.click(); await tick();
        expect(places(), `row places ${slot} ${n}`).to.deep.equal(closedPlaces);
        const rowBox = box(row);
        const bBox = box(b);
        expect(bBox.left, `button left ${slot} ${n}`).to.be.at.least(rowBox.left - .5);
        expect(bBox.right, `button right ${slot} ${n}`).to.be.at.most(rowBox.right + .5);
        expect(bBox.top, `button top ${slot} ${n}`).to.be.at.least(rowBox.top - .5);
        expect(bBox.bottom, `button bottom ${slot} ${n}`).to.be.at.most(rowBox.bottom + .5);
        expect(b.scrollWidth, `button not cut ${slot} ${n}`).to.be.at.most(b.clientWidth + 1);
        if (slot === 'sub') {
          const subBox = box(part('sub'));
          expect(bBox.top, `inside sub top ${n}`).to.be.at.least(subBox.top - .5);
          expect(bBox.bottom, `inside sub bottom ${n}`).to.be.at.most(subBox.bottom + .5);
        }
        const layout = ['id', 'name', 'sub', 'end', 'rule'].map(k => box(part(k)));
        for (let i = 0; i < layout.length; i++) for (let j = i + 1; j < layout.length; j++) {
          expect(overlaps(layout[i]!, layout[j]!), `parts overlap ${slot} ${n}: ${i}/${j}`).to.be.false;
        }
        expect(onRhythm(row).ok, `row rhythm ${slot} ${n}: ${onRhythm(row).units}`).to.be.true;
        expect(document.documentElement.scrollWidth).to.be.at.most(document.documentElement.clientWidth + 1);
        expect(checkPage(f).map(fd => fd.detail)).to.deep.equal([]);
      });
    }
  }

  for (const state of ['passed', 'failed'] as const) {
    it(`keeps the row whole when both the id and a sub id are open at 320 with 64 characters (${state})`, async () => {
      await setViewport({ width: 320, height: 1200 });
      const conflict = state === 'failed' ? 'waiting for a free runner after two retries' : undefined;
      const f = await fixture<HTMLElement>(html`<main class="ma-grid"><div class="ma-sub" style="grid-column: 2 / -2"><ma-row state=${state} conflict=${conflict || ''}>
        ${openBtn(ids(64), 'id')}feat/invoice-currency
        <span slot="sub">${openBtn(ids(64))}</span>
        <span slot="end">12s</span>
      </ma-row></div></main>`);
      stop = copyIds(f);
      const row = f.querySelector('ma-row')!;
      const sr = row.shadowRoot!;
      const part = (name: string) => sr.querySelector<HTMLElement>(`[part=${name}]`)!;
      const bs = [...row.querySelectorAll<HTMLButtonElement>('button.ma-id')];
      expect(bs.length, 'two open ids').to.equal(2);
      for (const b of bs) { b.click(); await tick(); }
      const idBox = box(part('id')), subBox = box(part('sub'));
      for (const [i, b] of bs.entries()) {
        const bb = box(b), cs = getComputedStyle(b);
        const pad = ['paddingTop', 'paddingBottom', 'paddingLeft', 'paddingRight'].map(k => parseFloat(cs[k as 'paddingTop']));
        const text = { left: bb.left + pad[2]!, right: bb.right - pad[3]!, top: bb.top + pad[0]!, bottom: bb.bottom - pad[1]! };
        expect(text.left, `text ${i} left`).to.be.at.least(box(row).left - .5);
        expect(text.right, `text ${i} right`).to.be.at.most(box(row).right + .5);
        expect(text.top, `text ${i} top`).to.be.at.least(box(row).top - .5);
        expect(text.bottom, `text ${i} bottom`).to.be.at.most(box(row).bottom + .5);
        expect(b.scrollWidth, `text ${i} not cut across`).to.be.at.most(b.clientWidth + 1);
        const holder = i === 0 ? idBox : subBox;
        expect(text.left, `text ${i} inside holder left`).to.be.at.least(holder.left - .5);
        expect(text.right, `text ${i} inside holder right`).to.be.at.most(holder.right + .5);
        if (i === 1) {
          expect(text.top, `text ${i} inside holder top`).to.be.at.least(holder.top - .5);
          expect(text.bottom, `text ${i} inside holder bottom`).to.be.at.most(holder.bottom + .5);
        }
      }
      const names = ['id', 'name', 'sub', 'end', ...(state === 'failed' ? ['conflict'] : []), 'rule'] as const;
      const boxes = Object.fromEntries(names.map(n => [n, box(part(n))])) as Record<string, DOMRect>;
      for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
        expect(overlaps(boxes[names[i]!]!, boxes[names[j]!]!), `overlap ${names[i]}/${names[j]}`).to.be.false;
      }
      const last = names[names.length - 1]!;
      for (const n of names.slice(0, -1)) {
        expect(boxes[last]!.top, `rule after ${n}`).to.be.at.least(boxes[n]!.bottom - .5);
      }
      expect(boxes[last]!.bottom, 'rule inside row').to.be.at.most(box(row).bottom + .5);
      expect(getComputedStyle(part('rule')).gridRow, 'rule row').to.equal('6');
      expect(onRhythm(row).ok, `rhythm ${onRhythm(row).units}`).to.be.true;
      expect(document.documentElement.scrollWidth).to.be.at.most(document.documentElement.clientWidth + 1);
    });

    it(`keeps a button that is itself the sub whole at 320 with 64 characters (${state})`, async () => {
      await setViewport({ width: 320, height: 1200 });
      const conflict = state === 'failed' ? 'waiting for a free runner after two retries' : undefined;
      const f = await fixture<HTMLElement>(html`<main class="ma-grid"><div class="ma-sub" style="grid-column: 2 / -2"><ma-row state=${state} conflict=${conflict || ''}>
        <span slot="id">#1</span>feat/invoice-currency
        ${openBtn(ids(64), 'sub')}
        <span slot="end">12s</span>
      </ma-row></div></main>`);
      stop = copyIds(f);
      const row = f.querySelector('ma-row')!;
      const sr = row.shadowRoot!;
      const part = (name: string) => sr.querySelector<HTMLElement>(`[part=${name}]`)!;
      const places = () => Object.fromEntries(['id', 'name', 'sub', 'end', 'rule'].map(k => {
        const cs = getComputedStyle(part(k));
        return [k, `${cs.gridRow} / ${cs.gridColumn}`];
      }));
      const closedPlaces = places();
      const b = row.querySelector<HTMLButtonElement>('button.ma-id')!;
      b.click(); await tick();
      expect(places(), 'row places').to.deep.equal(closedPlaces);
      const subBox = box(part('sub')), bb = box(b), cs = getComputedStyle(b);
      const pad = ['paddingTop', 'paddingBottom', 'paddingLeft', 'paddingRight'].map(k => parseFloat(cs[k as 'paddingTop']));
      const text = { left: bb.left + pad[2]!, right: bb.right - pad[3]!, top: bb.top + pad[0]!, bottom: bb.bottom - pad[1]! };
      expect(text.left, 'text left').to.be.at.least(subBox.left - .5);
      expect(text.right, 'text right').to.be.at.most(subBox.right + .5);
      expect(text.top, 'text top').to.be.at.least(subBox.top - .5);
      expect(text.bottom, 'text bottom').to.be.at.most(subBox.bottom + .5);
      expect(b.scrollWidth, 'sub text not cut across').to.be.at.most(b.clientWidth + 1);
      const names = ['id', 'name', 'sub', 'end', ...(state === 'failed' ? ['conflict'] : []), 'rule'] as const;
      const boxes = Object.fromEntries(names.map(n => [n, box(part(n))])) as Record<string, DOMRect>;
      for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
        expect(overlaps(boxes[names[i]!]!, boxes[names[j]!]!), `overlap ${names[i]}/${names[j]}`).to.be.false;
      }
      const last = names[names.length - 1]!;
      for (const n of names.slice(0, -1)) {
        expect(boxes[last]!.top, `rule after ${n}`).to.be.at.least(boxes[n]!.bottom - .5);
      }
      expect(boxes[last]!.bottom, 'rule inside row').to.be.at.most(box(row).bottom + .5);
      expect(onRhythm(row).ok, `rhythm ${onRhythm(row).units}`).to.be.true;
      expect(document.documentElement.scrollWidth).to.be.at.most(document.documentElement.clientWidth + 1);
    });
  }

  for (const slot of ['sub', 'name'] as const) {
    it(`keeps text before and after an open id readable in the ${slot} line`, async () => {
      for (const width of [320, 390, 768]) {
        for (const n of [14, 40, 64]) {
          for (const split of [false, true]) {
            await setViewport({ width, height: 1200 });
            const full = ids(n);
            const row = slot === 'sub'
              ? (split
                ? html`<ma-row state="passed"><span slot="id">#1</span>feat/invoice-currency<span slot="sub">commit </span>${openBtn(full, 'sub')}<span slot="sub"> next</span><span slot="end">12s</span></ma-row>`
                : html`<ma-row state="passed"><span slot="id">#1</span>feat/invoice-currency<span slot="sub">step ${openBtn(full)} by ci</span><span slot="end">12s</span></ma-row>`)
              : (split
                ? html`<ma-row state="passed"><span slot="id">#1</span>deploy of ${openBtn(full)} to eu-west<span slot="sub">eu-west</span><span slot="end">12s</span></ma-row>`
                : html`<ma-row state="passed"><span slot="id">#1</span><span>deploy of ${openBtn(full)} to eu-west</span><span slot="sub">eu-west</span><span slot="end">12s</span></ma-row>`);
            const f = await fixture<HTMLElement>(html`<main class="ma-grid"><div class="ma-sub" style="grid-column: 2 / -2">${row}</div></main>`);
            stop = copyIds(f);
            const mr = f.querySelector('ma-row')!;
            const sr = mr.shadowRoot!;
            const part = (name: string) => sr.querySelector<HTMLElement>(`[part=${name}]`)!;
            const b = mr.querySelector<HTMLButtonElement>('button.ma-id')!;
            const label = `${slot} ${width} ${n} ${split ? 'direct' : 'wrapped'}`;
            b.click(); await tick();
            const holder = part(slot === 'sub' ? 'sub' : 'name');
            const hb = box(holder), cs = getComputedStyle(holder);
            const clipMargin = parseFloat(cs.overflowClipMargin) || 0;
            const slack = .5 + clipMargin;
            expect(cs.whiteSpace, `wrap ${label}`).to.equal('normal');
            expect(holder.scrollWidth, `no sideways cut ${label}`).to.be.at.most(holder.clientWidth + 1);
            const bb = box(b), bcs = getComputedStyle(b);
            const pad = ['paddingTop', 'paddingBottom', 'paddingLeft', 'paddingRight'].map(k => parseFloat(bcs[k as 'paddingTop']));
            const text = { left: bb.left + pad[2]!, right: bb.right - pad[3]!, top: bb.top + pad[0]!, bottom: bb.bottom - pad[1]! };
            expect(text.left, `id text left ${label}`).to.be.at.least(hb.left - .5);
            expect(text.right, `id text right ${label}`).to.be.at.most(hb.right + .5);
            expect(text.top, `id text top ${label}`).to.be.at.least(hb.top - .5);
            expect(text.bottom, `id text bottom ${label}`).to.be.at.most(hb.bottom + .5);
            expect(b.scrollWidth, `id not cut ${label}`).to.be.at.most(b.clientWidth + 1);
            const slotOf = (node: Node) => {
              let el = node.parentElement;
              while (el && el !== mr) { if (el.hasAttribute('slot')) return el.getAttribute('slot'); el = el.parentElement; }
              return '';
            };
            const wanted = slot === 'sub' ? 'sub' : '';
            const walker = document.createTreeWalker(mr, NodeFilter.SHOW_TEXT);
            for (let node = walker.nextNode(); node; node = walker.nextNode()) {
              if (!node.textContent?.trim() || b.contains(node) || slotOf(node) !== wanted) continue;
              const range = document.createRange(); range.selectNodeContents(node);
              for (const r of [...range.getClientRects()]) {
                expect(r.left, `around text left ${label}`).to.be.at.least(hb.left - slack);
                expect(r.right, `around text right ${label}`).to.be.at.most(hb.right + slack);
                expect(r.top, `around text top ${label}`).to.be.at.least(hb.top - slack);
                expect(r.bottom, `around text bottom ${label}`).to.be.at.most(hb.bottom + slack);
              }
            }
            const names = ['id', 'name', 'sub', 'end', 'rule'] as const;
            const boxes = Object.fromEntries(names.map(k => [k, box(part(k))])) as Record<string, DOMRect>;
            for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
              expect(overlaps(boxes[names[i]!]!, boxes[names[j]!]!), `overlap ${names[i]}/${names[j]} ${label}`).to.be.false;
            }
            expect(onRhythm(mr).ok, `rhythm ${label}: ${onRhythm(mr).units}`).to.be.true;
            expect(document.documentElement.scrollWidth).to.be.at.most(document.documentElement.clientWidth + 1);
            stop(); stop = undefined;
            f.remove();
          }
        }
      }
    });
  }


  for (const width of [320, 390, 1280]) {
    it(`keeps an open id in compact facts and list name/sub on the grid at ${width}`, async () => {
      await setViewport({ width, height: 1600 });
      const h = halfBaselinePx();
      const full = ids(64);
      const f = await fixture<HTMLElement>(html`<main class="ma-grid"><section class="ma-sub" style="grid-column: 2 / -2">
        <dl class="ma-facts" id="facts" style="grid-column: 1 / -1">
          <dt>Commit</dt><dd class="ma-exact" id="fact">${openBtn(ids(40))}</dd>
          <dt>Next</dt><dd id="afterFact">done</dd>
        </dl>
        <ul class="ma-list" id="list">
          <li id="nameRow"><span class="ma-list-id">k-41aa</span><span class="ma-list-name" id="name">step ${openBtn(full)} by ci</span><span class="ma-list-end"><span>ok</span></span><span class="ma-list-sub" id="nameSub"><span>on push</span><span>3 min</span></span></li>
          <li id="subRow"><span class="ma-list-id">k-42bb</span><span class="ma-list-name">Nightly build</span><span class="ma-list-end"><span>ok</span></span><span class="ma-list-sub" id="sub"><span>step ${openBtn(full)} by ci</span><span>3 min</span></span></li>
          <li id="afterRow"><span class="ma-list-id">k-43cc</span><span class="ma-list-name">next</span><span class="ma-list-end"><span>ok</span></span></li>
        </ul>
      </section></main>`);
      stop = copyIds(f);
      const dd = f.querySelector<HTMLElement>('#fact')!;
      const dt = dd.previousElementSibling!;
      const closedDiff = box(dt).top - box(dd).top;
      const rows = [f.querySelector<HTMLElement>('#nameRow')!, f.querySelector<HTMLElement>('#subRow')!];
      for (const [label, btn] of [['fact', dd.querySelector('button')!], ['list name', f.querySelector<HTMLElement>('#name button')!], ['list sub', f.querySelector<HTMLElement>('#sub button')!]] as const) {
        const holder = btn.closest<HTMLElement>('dd, .ma-list-name, .ma-list-sub')!;
        const closedHeight = box(holder).height;
        btn.click(); await tick();
        const cs = getComputedStyle(btn), hs = getComputedStyle(holder);
        expect(cs.textAlign, `${width} ${label} start`).to.equal('start');
        expect(cs.baselineSource, `${width} ${label} first baseline`).to.equal('first');
        expect(parseFloat(cs.lineHeight), `${width} ${label} line-height`).to.be.closeTo(parseFloat(hs.lineHeight), .1);
        expect(parseFloat(cs.lineHeight), `${width} ${label} compact line-height`).to.be.closeTo(h * 1.5, .5);
        expect(box(holder).height, `${width} ${label} does not shrink`).to.be.at.least(closedHeight - .5);
        expect(holder.scrollWidth, `${width} ${label} holder not cut`).to.be.at.most(holder.clientWidth + 1);
        expect(btn.scrollWidth, `${width} ${label} id not cut`).to.be.at.most(btn.clientWidth + 1);
        if (label === 'fact') {
          expect(box(dt).top - box(dd).top, `${width} fact label stays on first line`).to.be.closeTo(closedDiff, .1);
          expect(overlaps(box(dd), box(dt)), `${width} fact overlap`).to.be.false;
          expect(onRhythm(dd).ok, `${width} fact rhythm ${onRhythm(dd).units}`).to.be.true;
        } else {
          const li = holder.closest('li')!;
          expect(onRhythm(li).ok, `${width} ${label} row rhythm ${onRhythm(li).units}`).to.be.true;
          const boxes = [...li.children].map(el => box(el));
          for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
            expect(overlaps(boxes[i]!, boxes[j]!), `${width} ${label} cells ${i}/${j}`).to.be.false;
          }
          const next = li.nextElementSibling;
          if (next) expect(box(li).bottom, `${width} ${label} before next row`).to.be.at.most(box(next).top + .5);
        }
        expect(checkPage(f).map(fd => fd.detail), `${width} ${label} page`).to.deep.equal([]);
        expect(document.documentElement.scrollWidth, `${width} ${label} no sideways scroll`).to.be.at.most(document.documentElement.clientWidth + 1);
        btn.click(); await tick();
      }
      expect(overlaps(box(rows[0]!), box(rows[1]!)), `${width} rows apart`).to.be.false;
    });
  }

});
