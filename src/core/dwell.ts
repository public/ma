import type { ReactiveController, ReactiveControllerHost } from 'lit';

/* Dwell: going "inside" something needs you to have settled there, not just passed by.
   Inside = it covers the middle of the viewport AND scrolling has stopped for --ma-dwell AND
   (on devices with a cursor) the cursor is over it. Leaving waits --ma-leave, so a nudge or a
   cursor slipping out does not flicker it.

   Dwell is the state machine (pure, testable with fake timers); DwellController wires it to a
   Lit host: it toggles [data-inside] on the host and fires `ma-inside` ({ detail: { inside } }). */

export class Dwell {
  declare dwell: number;
  declare leave: number;
  declare onChange: (inside: boolean) => void;
  declare timers: Timers;
  centred: boolean;
  over: boolean;
  inside: boolean;
  t: number | null;
  constructor({ dwell = 500, leave = 300, cursor = true, onChange = () => {}, timers = globalThis }: DwellOptions = {}) {
    Object.assign(this, { dwell, leave, onChange, timers });
    this.centred = false; this.over = !cursor; this.inside = false; this.t = null;
  }
  get ready(): boolean { return this.centred && this.over; }
  #arm(ms: number, to: boolean) {
    this.timers.clearTimeout(this.t);
    this.t = this.timers.setTimeout(() => { if (this.ready === to && this.inside !== to) { this.inside = to; this.onChange(to); } }, ms);
  }
  update() { if (this.ready) { if (!this.inside) this.#arm(this.dwell, true); } else if (this.inside) this.#arm(this.leave, false); else this.timers.clearTimeout(this.t); }
  setCentred(v: boolean) { this.centred = v; this.update(); }
  setOver(v: boolean) { this.over = v; this.update(); }
  /* any scroll restarts the wait to go inside */
  scrolled() { if (this.ready && !this.inside) this.#arm(this.dwell, true); }
  /** drop a pending change: nothing fires until the next update */
  cancel() { this.timers.clearTimeout(this.t); this.t = null; }
}

export interface Timers {
  setTimeout(handler: () => void, ms: number): number;
  clearTimeout(id: number | null | undefined): void;
}
export interface DwellOptions { dwell?: number; leave?: number; cursor?: boolean; onChange?: (inside: boolean) => void; timers?: Timers }

const ms = (el: Element, name: string, fallback: number): number => {
  const v = getComputedStyle(el).getPropertyValue(name).trim();
  return v.endsWith('ms') ? parseFloat(v) : v.endsWith('s') ? parseFloat(v) * 1000 : fallback;
};

export type DwellHost = ReactiveControllerHost & HTMLElement;
export interface DwellControllerOptions { target?: () => Element; rootMargin?: string }

export class DwellController implements ReactiveController {
  declare host: DwellHost;
  declare target: () => Element;
  declare rootMargin: string;
  declare state: Dwell;
  declare io: IntersectionObserver;
  declare enter: () => void;
  declare exit: () => void;
  declare scroll: () => void;
  constructor(host: DwellHost, { target = () => host, rootMargin = '-40% 0px -40% 0px' }: DwellControllerOptions = {}) {
    Object.assign(this, { host, target, rootMargin });
    host.addController(this);
  }
  hostConnected() {
    const el = this.target();
    const cursor = matchMedia('(hover: hover) and (pointer: fine)').matches;
    this.state = new Dwell({
      dwell: ms(el, '--ma-dwell', 500), leave: ms(el, '--ma-leave', 300), cursor,
      onChange: inside => {
        this.host.toggleAttribute('data-inside', inside);
        this.host.dispatchEvent(new CustomEvent('ma-inside', { detail: { inside }, bubbles: true, composed: true }));
      },
    });
    this.io = new IntersectionObserver(([e]) => this.state.setCentred(e.isIntersecting), { rootMargin: this.rootMargin });
    this.io.observe(el);
    this.enter = () => this.state.setOver(true);
    this.exit = () => this.state.setOver(false);
    this.scroll = () => this.state.scrolled();
    if (cursor) { el.addEventListener('pointerenter', this.enter); el.addEventListener('pointerleave', this.exit); }
    addEventListener('scroll', this.scroll, { passive: true });
  }
  hostDisconnected() {
    const el = this.target();
    this.io?.disconnect();
    this.state?.cancel();
    el.removeEventListener('pointerenter', this.enter); el.removeEventListener('pointerleave', this.exit);
    removeEventListener('scroll', this.scroll);
  }
}
