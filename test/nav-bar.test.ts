import { fixture, html, expect, nextFrame } from '@open-wc/testing';
import { setViewport } from '@web/test-runner-commands';

/* The place nav's bottom bar never cuts a link off: what doesn't fit one row goes on a second */
describe('the place nav on a narrow screen', () => {
  const root = document.documentElement;
  let sheet: HTMLLinkElement;
  beforeEach(async () => {
    sheet = document.createElement('link');
    sheet.rel = 'stylesheet'; sheet.href = '/src/ma.css';
    await new Promise(done => { sheet.onload = done; document.head.append(sheet); });
    /* no room kept for a scrollbar, so the bar is as wide as the window asked for */
    root.style.scrollbarGutter = 'auto'; root.style.overflow = 'hidden';
  });
  afterEach(async () => {
    sheet.remove(); root.style.scrollbarGutter = ''; root.style.overflow = '';
    await setViewport({ width: 800, height: 600 });
  });

  const four = () => html`<a href="#" aria-current="page">Runs <span class="ma-count">3</span></a><a href="#">Branches</a>
    <a href="#">Runners <span class="ma-count" data-tone="problem">1</span></a><a href="#">Settings</a>`;

  async function draw(width: number, links: unknown, style = '') {
    await setViewport({ width, height: 700 });
    const nav = await fixture<HTMLElement>(html`<nav class="ma-nav" style=${style}>${links}</nav>`);
    await document.fonts.ready;
    await nextFrame();
    const bar = nav.getBoundingClientRect();
    const boxes = [...nav.querySelectorAll('a')].map(a => a.getBoundingClientRect());
    for (const b of boxes) {
      expect(b.left).to.be.at.least(bar.left - 0.5);
      expect(b.right).to.be.at.most(bar.right + 0.5);
    }
    return { nav, bar, boxes, rows: new Set(boxes.map(b => Math.round(b.top))).size };
  }

  it('holds four links, two of them counted, on one row of a 320px phone', async () => {
    const { bar, boxes, rows } = await draw(320, four());
    expect(bar.width).to.equal(320);
    expect(rows).to.equal(1);
    expect(bar.height).to.equal(boxes[0]!.height);
  });

  it('puts what does not fit on a second row, inside the bar', async () => {
    for (const [width, links] of [[305, four()], [320, html`${four()}<a href="#">Secrets</a>`]] as const) {
      const { bar, boxes, rows } = await draw(width, links);
      expect(rows).to.equal(2);
      expect(bar.height).to.equal(2 * boxes[0]!.height);
    }
  });

  it('shares the free space between and outside the links', async () => {
    const { bar, boxes } = await draw(390, four());
    const before = boxes[0]!.left - bar.left, between = boxes[1]!.left - boxes[0]!.right;
    expect(before).to.be.greaterThan(1);
    expect(between).to.be.closeTo(2 * before, 0.5);
  });

  it("keeps an app's own gap", async () => {
    const { boxes } = await draw(390, four(), '--ma-nav-gap: 24px');
    expect(boxes[1]!.left - boxes[0]!.right).to.be.at.least(24);
  });
});
