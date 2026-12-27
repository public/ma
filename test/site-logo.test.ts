import { expect } from '@open-wc/testing';
import { inkLite } from '../src/ink/lite.js';
import type { InkFrame, InkMark, InkPixels, InkResult, MaInkRenderer } from '../src/core/ink-renderer.js';
// @ts-ignore: the homepage's script, plain JS (it imports ma from dist/, as the site serves it)
import { drawLogo } from '../site/logo.js';

/* The homepage's logo (site/logo.js), drawn by the real light ink: once a layer's pen has lifted, no
   frame of it may come back blank while its ink goes on drying. */

function inked(px: InkPixels | null): boolean {
  if (!px) return false;
  const c = Object.assign(document.createElement('canvas'), { width: px.width, height: px.height }).getContext('2d', { willReadFrequently: true })!;
  c.drawImage(px, 0, 0);
  const d = c.getImageData(0, 0, px.width, px.height).data;
  for (let i = 3; i < d.length; i += 4) if (d[i]) return true;
  return false;
}

describe('the homepage logo', function (this: { timeout(ms: number): void }) {
  this.timeout(60000);

  it('keeps every layer on screen after its pen has lifted', async () => {
    const data = await (await fetch('/assets/logos/ma/ma-red-bowl.json')).json();
    const light = inkLite(), blank: string[] = [];
    let lifted = Infinity, total = 0, after = 0, done = false;
    const renderer: MaInkRenderer = {
      settle: light.settle, timeout: light.timeout,
      async frame(m: InkMark, f: InkFrame) {
        const px = await light.frame(m, f) as InkPixels;
        if (!Number.isFinite(f.t)) {   // the finished pictures, asked for first: when the pens lift
          lifted = Math.min(lifted, m.duration); total = Math.max(total, m.duration + (light.settle ?? 0));
          return px;
        }
        if (f.t >= m.duration) { after++; if (!inked(px)) blank.push(`${f.t.toFixed(3)} s, lifted at ${m.duration.toFixed(3)} s`); }
        if (f.t >= total) done = true;
        return px;
      },
    };
    const host = document.createElement('div');
    host.className = 'ma-light';
    host.style.cssText = 'width:320px;height:160px';
    document.body.append(host);
    /* the logo's own clock: from just before the first pen lifts, a sixtieth of a second a frame */
    let calls = 0;
    const now = () => calls++ === 0 ? 0 : (lifted + (calls - 3) / 60) * 1000;
    try {
      drawLogo(host, data, { renderer, now });
      while (!done) await new Promise(r => setTimeout(r, 50));
      expect(after).to.be.above(60);
      expect(blank).to.deep.equal([]);
    } finally { host.remove(); }
  });
});
