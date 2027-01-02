import { expect } from '@open-wc/testing';
import { setViewport, sendKeys, executeServerCommand } from '@web/test-runner-commands';
import { checkPage } from '../src/core/checks.js';

/* ma's own pages pass ma's page checks (contrast, rhythm, nothing past the window) at a phone width
   and a wide one, and at 700px between them, for a layout that breaks only at middle widths: each page
   loads in a frame the window's size, with reduced motion. */
const PAGES = ['/docs/parts.html', '/docs/runs.html', '/docs/run.html', '/docs/reading.html', '/docs/configure.html', '/docs/rooms.html', '/docs/marks.html'];

async function load(url: string, width: number): Promise<Document> {
  const frame = document.createElement('iframe');
  frame.style.cssText = `border:0;width:${width}px;height:900px;position:absolute;left:0;top:0`;
  document.body.append(frame);
  await new Promise<void>(done => { frame.addEventListener('load', () => done(), { once: true }); frame.src = url; });
  const doc = frame.contentDocument!;
  await doc.fonts.ready;
  await new Promise(r => setTimeout(r, 600));
  return doc;
}

describe('documentation navigation', function (this: { timeout(ms: number): void }) {
  this.timeout(15000);

  it('keeps each visible toggle’s pressed state in step with the page', async () => {
    await setViewport({ width: 1280, height: 900 });
    localStorage.removeItem('ma-docs-pair'); localStorage.removeItem('ma-docs-structure');
    const doc = await load('/docs/reading.html', 1280);
    try {
      for (const [selector, active] of [
        ['#pair', () => doc.documentElement.dataset.maPair === 'b'],
        ['#structure', () => doc.documentElement.hasAttribute('data-ma-structure')],
      ] as const) {
        const button = doc.querySelector<HTMLButtonElement>(selector)!;
        expect(getComputedStyle(button).display, `${selector} is visible`).not.to.equal('none');
        for (const [index, expected] of [false, true, false].entries()) {
          if (index) button.click();
          expect(active(), `${selector} actual state`).to.equal(expected);
          expect(button.getAttribute('aria-pressed'), `${selector} pressed state`).to.equal(String(active()));
        }
      }
    } finally {
      doc.defaultView!.frameElement!.remove();
      localStorage.removeItem('ma-docs-pair'); localStorage.removeItem('ma-docs-structure');
    }
  });
});

describe('Parts demo keyboard focus', function (this: { timeout(ms: number): void }) {
  this.timeout(60000);
  for (const width of [195, 320, 390, 1280]) it(`keeps focused controls above the bottom navigation at ${width}px`, async () => {
    const height = width === 195 ? 422 : 800;
    await setViewport({ width, height });
    const doc = await load('/docs/parts.html', width);
    const frame = doc.defaultView!.frameElement as HTMLIFrameElement;
    frame.style.height = `${height}px`; frame.contentWindow!.focus();
    const nav = doc.querySelector('nav.ma-nav')!;
    const found: string[] = []; let reachedSearch = false;
    try {
      for (let i = 0; i < 40; i++) {
        await sendKeys({ press: 'Tab' });
        const el = doc.activeElement as HTMLElement;
        if (el?.id === 'find-q') reachedSearch = true;
        if (!el || el === doc.body || nav.contains(el) || !el.matches(':focus-visible')) continue;
        const box = el.getBoundingClientRect(), bar = nav.getBoundingClientRect();
        if (getComputedStyle(nav).position === 'fixed' && box.bottom > bar.top - 10 && box.top < bar.bottom)
          found.push(`${el.tagName} ${el.id || el.textContent?.trim().slice(0, 25)}: ${box.bottom} > ${bar.top}`);
      }
      expect(reachedSearch, 'Tab reaches the search input').to.be.true;
      expect(found).to.deep.equal([]);
    } finally { frame.remove(); await executeServerCommand('switch-tab'); await setViewport({ width: 800, height: 600 }); }
  });
  for (const width of [195, 320, 390, 1280]) it(`keeps reverse-focused rings inside the viewport at ${width}px`, async () => {
    const height = width === 195 ? 422 : 800;
    await setViewport({ width, height });
    const doc = await load('/docs/parts.html', width);
    const frame = doc.defaultView!.frameElement as HTMLIFrameElement;
    frame.style.height = `${height}px`; frame.contentWindow!.focus();
    const nav = doc.querySelector('nav.ma-nav')!;
    const first = doc.querySelector('.corridor a')!;
    const last = nav.querySelector('a:last-of-type')!;
    const found: string[] = []; let checked = 0;
    try {
      for (let i = 0; i < 60 && doc.activeElement !== last; i++) await sendKeys({ press: 'Tab' });
      expect(doc.activeElement, 'Tab reaches the last nav link').to.equal(last);
      for (let i = 0; i < 60; i++) {
        await sendKeys({ down: 'Shift' }); await sendKeys({ press: 'Tab' }); await sendKeys({ up: 'Shift' });
        const el = doc.activeElement as HTMLElement;
        if (!el || el === doc.body) continue;
        if (el === first) break;
        if (nav.contains(el) || el.closest('.corridor') || !el.matches(':focus-visible')) continue;
        const box = el.getBoundingClientRect(), cs = doc.defaultView!.getComputedStyle(el);
        const extent = (cs.outlineStyle === 'none' ? 0 : parseFloat(cs.outlineWidth) || 0) + (parseFloat(cs.outlineOffset) || 0);
        const ring = { left: box.left - extent, right: box.right + extent, top: box.top - extent, bottom: box.bottom + extent };
        checked++;
        if (ring.left < -0.5 || ring.right > doc.defaultView!.innerWidth + 0.5 || ring.top < -0.5 || ring.bottom > doc.defaultView!.innerHeight + 0.5)
          found.push(`${el.tagName} ${el.id || el.textContent?.trim().slice(0, 25)}: ring ${ring.left.toFixed(1)},${ring.top.toFixed(1)}..${ring.right.toFixed(1)},${ring.bottom.toFixed(1)}`);
      }
      expect(checked, 'reverse Tab visits page controls').to.be.greaterThan(10);
      expect(found).to.deep.equal([]);
    } finally { frame.remove(); await executeServerCommand('switch-tab'); await setViewport({ width: 800, height: 600 }); }
  });
});

describe('Parts bottom nav clearance follows wrapped rows', function (this: { timeout(ms: number): void }) {
  this.timeout(30000);
  for (const [width, height, unit, control] of [[195, 422, 24, 3], [320, 800, 32, 4]] as const) {
    it(`clears the fixed nav and updates across resized rows (${width}x${height}, ${unit}px font)`, async () => {
      await setViewport({ width, height });
      let frame: HTMLIFrameElement | undefined;
      try {
        await executeServerCommand('reading-mode', { fontSize: unit, coarse: control === 4 });
        const doc = await load('/docs/parts.html', width);
        frame = doc.defaultView!.frameElement as HTMLIFrameElement;
        frame.style.height = `${height}px`;
        const root = doc.documentElement, win = doc.defaultView!;
        await new Promise(r => setTimeout(r, 150));
        const nav = doc.querySelector('nav.ma-nav')!;
        const navHeight = () => nav.getBoundingClientRect().height;
        const padBottom = () => parseFloat(win.getComputedStyle(root).scrollPaddingBottom);
        const navRows = () => new Set([...nav.querySelectorAll('a')].map(a => Math.round(a.getBoundingClientRect().top))).size;
        const before = { rows: navRows(), height: navHeight(), pad: padBottom() };
        const found: string[] = []; let reachedSearch = false;
        expect(win.getComputedStyle(root).fontSize, 'reader font size is in effect').to.equal(`${unit}px`);
        expect(win.matchMedia('(pointer: coarse)').matches, 'pointer mode is in effect').to.equal(control === 4);
        expect(win.matchMedia('(width < 18em)').matches, 'enlarged text is in the static-corridor mode').to.be.true;
        expect(before.rows, 'enlarged text wraps the nav past two rows').to.be.greaterThan(2);
        expect(before.pad, 'bottom clearance covers the wrapped nav height plus ring room').to.be.at.least(before.height + 10);
        frame.contentWindow!.focus();
        for (let i = 0; i < 60; i++) {
          await sendKeys({ press: 'Tab' });
          const el = doc.activeElement as HTMLElement;
          if (el?.id === 'find-q') reachedSearch = true;
          if (!el || el === doc.body || nav.contains(el) || !el.matches(':focus-visible')) continue;
          const box = el.getBoundingClientRect(), cs = win.getComputedStyle(el), bar = nav.getBoundingClientRect();
          const extent = (cs.outlineStyle === 'none' ? 0 : parseFloat(cs.outlineWidth) || 0) + (parseFloat(cs.outlineOffset) || 0);
          if (box.bottom + extent > bar.top + 0.5)
            found.push(`${el.tagName} ${el.id || el.textContent?.trim().slice(0, 25)}: ring ${(box.bottom + extent).toFixed(1)} > nav ${bar.top.toFixed(1)}`);
        }
        expect(reachedSearch, 'Tab reaches the search input').to.be.true;
        expect(found, 'controls and rings clear the fixed nav').to.deep.equal([]);
        frame.style.width = '390px';
        await new Promise(r => setTimeout(r, 150));
        expect(navRows(), 'resize changes the nav row count').to.be.lessThan(before.rows);
        expect(navHeight(), 'resize changes the nav height').to.be.lessThan(before.height);
        expect(padBottom(), 'clearance follows the resized nav').to.be.at.least(navHeight() + 10);
        expect(padBottom(), 'clearance drops with fewer rows').to.be.lessThan(before.pad);
        frame.style.width = `${width}px`;
        await new Promise(r => setTimeout(r, 150));
        expect(navRows(), 'resize back restores the nav rows').to.equal(before.rows);
        expect(padBottom(), 'resize back restores the clearance').to.be.closeTo(before.pad, 0.5);
      } finally {
        frame?.remove();
        try {
          await executeServerCommand('reading-mode', { fontSize: 16, coarse: false });
        } finally {
          await executeServerCommand('switch-tab');
          await setViewport({ width: 800, height: 600 });
        }
      }
    });
  }
  it('keeps ordinary bottom clearance and clears measured padding when the nav is static', async () => {
    await setViewport({ width: 390, height: 844 });
    const doc = await load('/docs/parts.html', 390);
    const frame = doc.defaultView!.frameElement as HTMLIFrameElement;
    frame.style.height = '844px';
    const root = doc.documentElement, win = doc.defaultView!;
    try {
      expect(win.getComputedStyle(root).scrollPaddingBottom).to.equal('89.664px');
      frame.style.width = '195px'; frame.style.height = '422px';
      await new Promise(r => setTimeout(r, 150));
      expect(win.getComputedStyle(root).scrollPaddingBottom).to.equal('89.664px');
      frame.style.width = '1280px'; frame.style.height = '800px';
      await new Promise(r => setTimeout(r, 150));
      expect(win.getComputedStyle(doc.querySelector('nav.ma-nav')!).position).to.equal('static');
      expect(root.style.getPropertyValue('--ma-parts-nav-measured')).to.equal('');
    } finally { frame.remove(); await setViewport({ width: 800, height: 600 }); }
  });
});

describe('documentation examples fit a 195 CSS px window', function (this: { timeout(ms: number): void }) {
  this.timeout(30000);
  for (const [page, selector, text] of [
    ['/docs/parts.html', '#open2', 'Rerun the failed jobs…'],
    ['/docs/runs.html', '#clash', 'Deploy main to eu-west'],
  ] as const) it(`${page} keeps ${selector} whole and the page inside 195 CSS px`, async () => {
    await setViewport({ width: 195, height: 700 });
    const doc = await load(page, 195);
    const frame = doc.defaultView!.frameElement as HTMLIFrameElement;
    frame.style.height = '700px';
    try {
      const win = doc.defaultView!;
      win.scrollTo(100000, 0);
      const maxScrollX = win.scrollX;
      win.scrollTo(0, 0);
      expect(maxScrollX, 'the page does not scroll sideways at 195 CSS px').to.equal(0);
      expect(doc.documentElement.scrollWidth).to.be.at.most(doc.body.clientWidth + 1);
      const el = doc.querySelector<HTMLElement>(selector)!;
      const drawn = el.shadowRoot?.querySelector<HTMLButtonElement>('button') ?? el;
      expect(el.textContent!.trim(), 'label is unchanged').to.equal(text);
      const r = drawn.getBoundingClientRect();
      expect(r.right, 'the action stays within the usable page width').to.be.at.most(doc.body.clientWidth + .5);
      expect(drawn.scrollWidth, 'the label stays inside the button').to.be.at.most(Math.ceil(r.width));
      const range = doc.createRange(); range.selectNodeContents(el);
      const lines = new Set([...range.getClientRects()].filter(x => x.width > .1).map(x => Math.round(x.top))).size;
      expect(lines, 'the marked action wraps at 195 CSS px').to.be.greaterThan(1);
      if (page === '/docs/runs.html') expect(el.hasAttribute('wrap')).to.be.true;
      else expect(el.classList.contains('ma-wrap')).to.be.true;
    } finally { frame.remove(); await setViewport({ width: 800, height: 600 }); }
  });
});

describe('Runs marked action keeps its intrinsic width on wide screens', function (this: { timeout(ms: number): void }) {
  this.timeout(15000);
  it('does not stretch the drawn button across its grid cell when there is room', async () => {
    await setViewport({ width: 1440, height: 900 });
    const doc = await load('/docs/runs.html', 1440);
    const frame = doc.defaultView!.frameElement as HTMLIFrameElement;
    try {
      const el = doc.querySelector<HTMLElement>('#clash')!;
      const drawn = el.shadowRoot!.querySelector<HTMLButtonElement>('button')!;
      const probe = doc.createElement('div');
      probe.style.cssText = 'position:absolute;left:-10000px;top:0;visibility:hidden';
      const copy = el.cloneNode(true) as HTMLElement & { updateComplete: Promise<boolean> };
      copy.removeAttribute('wrap'); copy.removeAttribute('id');
      probe.append(copy); doc.body.append(probe);
      await copy.updateComplete;
      const intrinsic = copy.shadowRoot!.querySelector<HTMLButtonElement>('button')!.getBoundingClientRect().width;
      const actual = drawn.getBoundingClientRect().width;
      probe.remove();
      expect(actual, 'marked action keeps its intrinsic width when its cell has room').to.be.closeTo(intrinsic, 1);
    } finally { frame.remove(); await setViewport({ width: 800, height: 600 }); }
  });
});

describe('ma\'s own pages pass its page checks', function (this: { timeout(ms: number): void }) {
  this.timeout(60000);
  for (const width of [390, 700, 1440]) for (const page of PAGES) it(`${page} at ${width}`, async () => {
    await setViewport({ width, height: 900 });
    const doc = await load(page, width);
    /* run the checks in the page's own window, so they measure its layout */
    const win = doc.defaultView as unknown as { eval: (s: string) => Promise<{ checkPage: typeof checkPage }> };
    const run = (await win.eval(`import('/dist/core/checks.js')`)).checkPage;
    const found = run(doc.body).map(f => `${f.check}: ${f.detail}`);
    doc.defaultView!.frameElement!.remove();
    expect(found).to.deep.equal([]);
  });
});
