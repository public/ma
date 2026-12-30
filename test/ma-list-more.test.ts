import { fixture, html, expect } from '@open-wc/testing';
import { sendKeys, setViewport } from '@web/test-runner-commands';
import { onRhythm } from './rhythm.js';

const rows = ['Shared workspace', 'Reading room', 'Winter garden', 'Design library', 'Studio notes'];
const row = (name: string, i: number) => html`<li><span class="ma-list-name">${name}</span><span class="ma-list-end">${i + 1} items</span><span class="ma-list-sub">Updated recently</span></li>`;
const page = () => fixture(html`<main class="ma-grid"><section class="ma-sub">
  <header class="ma-section-head"><h2>Collections</h2><span class="ma-n">8</span></header>
  <ul class="ma-list" data-no-id>
    ${rows.map(row)}
    <li class="ma-list-more"><details><summary>3 more</summary><ul class="ma-list">
      ${['Travel plans', 'Family recipes', 'Reading list'].map(row)}
    </ul></details></li>
  </ul>
</section></main>`);
const box = (e: Element) => e.getBoundingClientRect();

describe('list without ids and native more', () => {
  afterEach(() => setViewport({ width: 800, height: 600 }));
  for (const width of [320, 390, 1280]) {
    it(`keeps the first and disclosed rows on the same columns at ${width}px`, async () => {
      await setViewport({ width, height: 900 });
      const p = await page(), details = p.querySelector('details')!, summary = details.querySelector('summary')!;
      const first = p.querySelector('.ma-list-name')!, last = details.querySelector('.ma-list-name')!;
      expect(details.open).to.be.false;
      expect(last.checkVisibility()).to.be.false;
      summary.focus();
      expect(document.activeElement).to.equal(summary);
      expect(parseFloat(getComputedStyle(summary).outlineOffset)).to.be.greaterThan(0);
      await sendKeys({ press: 'Enter' });
      expect(details.open).to.be.true;
      expect(document.activeElement).to.equal(summary);
      expect(last.checkVisibility()).to.be.true;
      expect(box(last).left).to.be.closeTo(box(first).left, .5);
      expect(box(last).width).to.be.closeTo(box(first).width, .5);
      const firstEnd = p.querySelector('.ma-list-end')!, lastEnd = details.querySelector('.ma-list-end')!;
      expect(box(lastEnd).left).to.be.closeTo(box(firstEnd).left, .5);
      expect(box(lastEnd).right).to.be.closeTo(box(firstEnd).right, .5);
      expect(box(first).left).to.be.closeTo(box(p.querySelector('.ma-list')!).left, .5);
      for (const item of p.querySelectorAll('li, summary')) expect(onRhythm(item).ok, item.textContent?.trim()).to.be.true;
      expect(p.scrollWidth).to.be.at.most(width);
      await sendKeys({ press: 'Space' });
      expect(details.open).to.be.false;
      expect(document.activeElement).to.equal(summary);
    });
  }
  it('keeps the columns if the details wrapper cannot be a subgrid', async () => {
    await setViewport({ width: 390, height: 900 });
    const p = await page(), style = document.createElement('style');
    style.textContent = `.ma-list-more > details { display: block !important; }
      .ma-list-more > details::details-content { display: block !important; }
      .ma-list-more .ma-list { grid-template-columns: repeat(var(--ma-columns, 12), minmax(0, 1fr)) !important; column-gap: var(--ma-g, 0px) !important; }`;
    p.append(style);
    const d = p.querySelector('details')!; d.open = true;
    const first = p.querySelector('.ma-list-name')!, last = d.querySelector('.ma-list-name')!;
    expect(box(last).left).to.be.closeTo(box(first).left, .5);
    expect(box(last).width).to.be.closeTo(box(first).width, .5);
    expect(box(d.querySelector('.ma-list-end')!).right).to.be.closeTo(box(p.querySelector('.ma-list-end')!).right, .5);
  });
  it('only suppresses the problem marker on the opted-in list', async () => {
    const p = await fixture(html`<main class="ma-grid"><section class="ma-sub">
      <ul class="ma-list"><li data-tone="problem"><span class="ma-list-name">One</span></li></ul>
      <ul class="ma-list" data-no-id><li data-tone="problem"><span class="ma-list-name">Two</span><span class="ma-row-actions"><button>Open</button></span></li></ul>
    </section></main>`);
    const [normal, noId] = p.querySelectorAll('li');
    expect(getComputedStyle(normal, '::before').content).to.not.equal('none');
    expect(getComputedStyle(noId, '::before').content).to.equal('none');
    expect(box(noId.querySelector('.ma-list-name')!).left).to.be.lessThan(box(normal.querySelector('.ma-list-name')!).left);
    expect(box(noId.querySelector('.ma-row-actions')!).left).to.be.closeTo(box(noId).left, .5);
  });
  for (const width of [160, 195]) it(`uses the whole row below 20rem at ${width}px, with the end below`, async () => {
    await setViewport({ width, height: 900 });
    const p = await page(); await document.fonts.ready;
    const first = p.querySelector('.ma-list-name')!, end = p.querySelector('.ma-list-end')!;
    expect(box(first).width).to.be.closeTo(box(p.querySelector('.ma-list')!).width, .5);
    expect(box(end).width).to.be.closeTo(box(first).width, .5);
    expect(box(end).top).to.be.at.least(box(first).bottom - .5);
    expect(document.documentElement.scrollWidth).to.be.at.most(width);
  });
  it('keeps a short name on one line at 320px', async () => {
    await setViewport({ width: 320, height: 900 });
    const p = await page(); await document.fonts.ready;
    const range = document.createRange(); range.selectNodeContents(p.querySelector('.ma-list-name')!);
    expect(range.getClientRects().length).to.equal(1);
  });
  it('wraps long names and end text at 200% without overlap or sideways scroll', async () => {
    await setViewport({ width: 390, height: 900 });
    document.documentElement.style.zoom = '2';
    try {
      const p = await fixture(html`<main class="ma-grid"><section class="ma-sub"><ul class="ma-list" data-no-id>
        <li><span class="ma-list-name">A very long collection name translated into many more words</span><span class="ma-list-end">A long description that must wrap safely</span></li>
      </ul></section></main>`);
      const name = box(p.querySelector('.ma-list-name')!), end = box(p.querySelector('.ma-list-end')!);
      expect(name.right).to.be.at.most(end.left + .5);
      expect(name.right).to.be.at.most(window.innerWidth + .5);
      expect(end.right).to.be.at.most(window.innerWidth + .5);
      expect(document.documentElement.scrollWidth).to.be.at.most(window.innerWidth);
    } finally { document.documentElement.style.zoom = ''; }
  });
  it('leaves the link form as a native link and the disclosure accessible', async () => {
    const p = await page();
    await expect(p).to.be.accessible();
    p.remove();
    const q = await fixture(html`<main class="ma-grid"><section class="ma-sub"><ul class="ma-list" data-no-id>
      <li><span class="ma-list-name">Shared workspace</span></li>
      <li class="ma-list-more"><a href="/collections">See all collections</a></li>
    </ul></section></main>`);
    const a = q.querySelector('a')!;
    expect(a.getAttribute('href')).to.equal('/collections');
    a.focus(); expect(document.activeElement).to.equal(a);
    expect(parseFloat(getComputedStyle(a).outlineOffset)).to.be.greaterThan(0);
    expect(box(a).width).to.be.closeTo(box(q.querySelector('.ma-list')!).width, .5);
    await expect(q).to.be.accessible();
  });
});
