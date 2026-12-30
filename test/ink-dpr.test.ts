import { fixture, html, expect, nextFrame } from '@open-wc/testing';
import '../src/elements/ma-mark.js';
import '../src/elements/ma-row.js';
import '../src/elements/ma-coachmark.js';
import { setInkRenderer } from '../src/core/ink-renderer.js';
import { fake, markOf } from './ink.js';

/* Change only DPR, not element dimensions, and deliver the resolution-query change as a browser
   does. Keep all other media queries real. Track listeners so removal and reconnection are tested. */
class Resolution extends EventTarget {
  listeners = 0;
  constructor(public media: string) { super(); }
  override addEventListener(type: string, listener: EventListenerOrEventListenerObject | null, options?: boolean | AddEventListenerOptions) {
    if (type === 'change' && listener) this.listeners++;
    super.addEventListener(type, listener, options);
  }
  override removeEventListener(type: string, listener: EventListenerOrEventListenerObject | null, options?: boolean | EventListenerOptions) {
    if (type === 'change' && listener) this.listeners--;
    super.removeEventListener(type, listener, options);
  }
}
const frames = async () => { for (let i = 0; i < 5; i++) await nextFrame(); };

describe('ink at a new device pixel ratio', () => {
  for (const kind of ['mark', 'row', 'coachmark']) {
    it(`${kind} requests a fresh frame, rearms, and stops on removal`, async () => {
      const nativeMatch = window.matchMedia, descriptor = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio');
      let dpr = 1;
      const queries: Resolution[] = [];
      Object.defineProperty(window, 'devicePixelRatio', { configurable: true, get: () => dpr });
      window.matchMedia = (query: string) => {
        if (!query.startsWith('(resolution:')) return nativeMatch.call(window, query);
        const q = new Resolution(query); queries.push(q); return q as unknown as MediaQueryList;
      };
      const r = fake(); setInkRenderer(r);
      let wrap: HTMLElement | undefined;
      try {
        wrap = await fixture<HTMLElement>(html`<div style="width:400px">
          ${kind === 'mark' ? html`<p><ma-mark>important words</ma-mark></p>` : kind === 'row' ? html`<ma-row state="running" progress="50" mark>running</ma-row>` : html`<p><ma-coachmark shape="loop">important words</ma-coachmark></p>`}
        </div>`);
        const el = wrap.querySelector(`ma-${kind}`)!;
        await frames();
        expect(markOf(r, el)?.dpr, 'initial frame').to.equal(1);
        const before = r.frames.filter(f => f.mark.element === el).length;
        const first = queries.at(-1)!;
        expect(first.media).to.equal('(resolution: 1dppx)');
        dpr = 2; first.dispatchEvent(new Event('change')); await frames();
        expect(markOf(r, el)?.dpr, 'new frame').to.equal(2);
        expect(r.frames.filter(f => f.mark.element === el).length).to.be.greaterThan(before);
        expect(first.listeners).to.equal(0);
        const second = queries.at(-1)!;
        expect(second.media).to.equal('(resolution: 2dppx)');
        expect(second.listeners).to.equal(1);
        el.remove(); await frames();
        expect(second.listeners).to.equal(0);
        const count = r.frames.length;
        dpr = 3; second.dispatchEvent(new Event('change')); await frames();
        expect(r.frames.length).to.equal(count);
        wrap.append(el); await frames();
        expect(queries.at(-1)!.media).to.equal('(resolution: 3dppx)');
        expect(markOf(r, el)?.dpr, 'reconnected frame').to.equal(3);
      } finally {
        wrap?.remove(); setInkRenderer(null); window.matchMedia = nativeMatch;
        if (descriptor) Object.defineProperty(window, 'devicePixelRatio', descriptor);
        else Reflect.deleteProperty(window, 'devicePixelRatio');
      }
    });
  }
});
