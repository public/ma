/* Light ink when its worker file does not load (left out by a bundler, a 404, blocked): a file of its
   own, because the worker is made once a page. */
import { expect, fixture, html, waitUntil } from '@open-wc/testing';
import '../src/elements/ma-coachmark.js';
import type { MaCoachmark } from '../src/components/ma-coachmark.js';
import { inkLite } from '../src/ink/lite.js';
import { inked } from './ink.js';

describe('light ink without its worker', () => {
  it('a worker that fails to load: the marks are made on the page instead', async function (this: { timeout(ms: number): void }) {
    this.timeout(15000);
    const real = window.Worker;
    let made = 0;
    window.Worker = class {
      onerror: ((e: Event) => void) | null = null;
      constructor() { made++; }
      postMessage() { setTimeout(() => this.onerror?.(new Event('error'))); }
      terminate() {}
    } as unknown as typeof Worker;
    try {
      const el = await fixture<MaCoachmark>(html`<ma-coachmark shape="loop" seed="w" .renderer=${inkLite()}>#4812</ma-coachmark>`);
      const canvas = el.shadowRoot!.querySelector('canvas')!;
      await waitUntil(() => !canvas.hidden && inked(canvas), 'no ink', { timeout: 10000 });
      expect(made).to.equal(1);
    } finally { window.Worker = real; }
  });
});
