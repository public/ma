import { expect } from '@open-wc/testing';
import { setViewport } from '@web/test-runner-commands';
import { checkPage } from '../src/core/checks.js';

/* ma's own pages pass ma's page checks (contrast, rhythm, nothing past the window) at a phone width
   and a wide one: each page loads in a frame the window's size, with reduced motion. */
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

describe('ma\'s own pages pass its page checks', function (this: { timeout(ms: number): void }) {
  this.timeout(60000);
  for (const width of [390, 1440]) for (const page of PAGES) it(`${page} at ${width}`, async () => {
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
