import { LitElement, html, css, nothing } from 'lit';
import type { PropertyValues } from 'lit';
import { base } from '../core/shared.js';
import { mark, fromPath, ink, handOf, tickWidth } from '../core/hand.js';
import type { Shape, Box, Trace, PathPoint } from '../core/hand.js';

export type CoachmarkTone = 'person' | 'check';
interface Drawn { tr: Trace; width: number; hand: ReturnType<typeof handOf> }

/**
 * <ma-coachmark> — a mark drawn by hand on something a person did or must check: a tick, a loop, a
 * strike or an underline, fitted to what it marks. Each mark is a few pen strokes from a model of
 * how a hand moves (src/core/hand.ts), in one person's hand (person) and varied by the item (seed),
 * so a record always shows the same mark and no two records match. It is drawn once, on an event
 * (draw(), or a change of shape, seed, person or path), at the pen's own speed, and then stays
 * still; under reduced motion the finished mark shows at once. It is decoration over the words that
 * carry the meaning: aria-hidden, and it never takes a pointer.
 *
 * Where it goes:
 * - loop and strike wrap what they mark (<ma-coachmark shape="loop">users.legacy_email</ma-coachmark>):
 *   the loop frames the whole value, the strike runs through each line of the text and leaves it
 *   readable. An underline can wrap its text too.
 * - Empty, it marks its target: the element named by for (an id), the target property (an element,
 *   or a box relative to the coachmark), or else its parent. It takes no room: it sits over the
 *   nearest positioned ancestor (an <ma-row> is one), so put it inside, or beside, what it marks.
 *   Under a row: <ma-row>…<ma-coachmark shape="under"></ma-coachmark></ma-row>.
 * - A tick stands in the line, where it is put, as tall as its target and as wide as it needs:
 *   <ma-row>…<ma-coachmark slot="end" shape="tick" person="sam"></ma-coachmark>…</ma-row>.
 *
 * @attr {"tick"|"loop"|"strike"|"under"} shape - which mark (default tick)
 * @attr person - whose hand: any id; the same id, the same way of moving
 * @attr seed - the item's id: the same id, the same mark
 * @attr {"person"|"check"} tone - colour B, a person did this (the default for tick and strike), or
 *   colour A, check this (the default for loop and under)
 * @attr for - the id of the element to mark, when it does not wrap its content
 * @slot - what a loop, strike or underline marks (a tick takes no content)
 * @csspart ink - the <svg> the mark is drawn in
 * @cssprop --ma-b-text @cssprop --ma-a-text - the ink, by tone    @cssprop --ma-h - its padding and weight
 * @cssprop --ma-t4 - the pen's clock: one second of the model's time (reduced motion makes it instant)
 * @fires ma-drawn - when a reveal has finished and the mark is still
 */
export class MaCoachmark extends LitElement {
  static properties = {
    shape: { reflect: true }, person: { reflect: true }, seed: { reflect: true }, tone: { reflect: true }, for: { reflect: true },
    target: { attribute: false }, path: { attribute: false },
  };
  static styles = [base, css`
    /* empty: no room of its own, over the nearest positioned ancestor */
    :host { position: absolute; top: 0; left: 0; width: 0; height: 0; pointer-events: none; }
    /* wrapping: the box of what it marks */
    :host([data-wraps]) { position: relative; top: auto; left: auto; display: inline-block; width: auto; height: auto; pointer-events: auto; }
    /* a tick: in the line, as wide as the tick */
    :host([shape="tick"]) { position: relative; top: auto; left: auto; display: inline-block; width: auto; height: 0; vertical-align: baseline; }
    svg {
      position: absolute; left: 0; top: 0; width: 1px; height: 1px; overflow: visible; pointer-events: none;
      color: var(--ma-b-text); fill: currentColor;
    }
    svg.check { color: var(--ma-a-text); }
    @media (forced-colors: active) { svg, svg.check { forced-color-adjust: none; color: CanvasText; } }
    .room { display: inline-block; height: 0; vertical-align: baseline; }
    .probe { position: absolute; visibility: hidden; width: 0; height: var(--ma-h); transition-duration: var(--ma-t4); }
  `];
  declare shape: Shape;
  declare person: string;
  declare seed: string;
  declare tone: CoachmarkTone | undefined;
  declare for: string | undefined;
  /** the element to mark, or a box relative to this element's own top-left corner */
  declare target: Element | Box | null;
  /** an externally supplied path (a learned model's, a recorded gesture's), in place of the model:
      x and y as shares of the box, t in seconds, p an optional pressure */
  declare path: PathPoint[] | null;

  #marks: Drawn[] = [];
  #ro?: ResizeObserver;
  #watched: Element[] = [];
  #frame = 0;
  #pending = false;
  #revealing?: { start: number; scale: number };
  #waiting: (() => void)[] = [];
  #fitted = false;

  constructor() { super(); this.shape = 'tick'; this.person = ''; this.seed = ''; this.target = null; this.path = null; }

  /** Draw the mark now, at the pen's speed (the event it marks has happened). Resolves when it is still. */
  draw(): Promise<void> {
    return new Promise(done => {
      this.#waiting.push(done);
      this.#pending = true;
      if (this.#fitted) this.#refit();
    });
  }

  connectedCallback() {
    super.connectedCallback();
    this.#ro = new ResizeObserver(() => this.#refit());
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    this.#ro?.disconnect(); this.#watched = [];
    cancelAnimationFrame(this.#frame); this.#frame = 0;
    if (this.#revealing) { this.#revealing = undefined; this.#paint(Infinity); }
    this.#waiting.splice(0).forEach(done => done());
  }
  protected firstUpdated() {
    this.#syncWraps();
    requestAnimationFrame(() => { this.#fitted = true; this.#refit(); });
  }
  /* after the first fit, a new shape, item, person or path is an event: the mark is drawn again */
  protected updated(changed: PropertyValues) {
    if (!this.#fitted) return;
    const drawn = ['shape', 'seed', 'person', 'path'].some(k => changed.has(k));
    if (drawn) this.#pending = true;
    if (drawn || changed.has('target') || changed.has('for') || changed.has('tone')) this.#refit();
  }

  /* wrapping when it has content (a tick never does) */
  #syncWraps() {
    const wraps = this.shape !== 'tick' && [...this.childNodes].some(n => n.nodeType === 1 || (n.nodeType === 3 && n.textContent!.trim()));
    this.toggleAttribute('data-wraps', wraps);
  }
  #targetEl(): Element | null {
    if (this.target && 'nodeType' in this.target) return this.target as Element;
    if (this.for) return (this.getRootNode() as Document | ShadowRoot).getElementById?.(this.for) ?? null;
    if (this.hasAttribute('data-wraps')) return this;
    return this.parentElement ?? ((this.getRootNode() as ShadowRoot).host ?? null);
  }
  /* the boxes the mark fits, relative to this element: one per line for a strike, otherwise one */
  #boxes(origin: DOMRect): Box[] {
    const rel = (r: DOMRect | Box): Box => 'left' in r ? { x: r.left - origin.left, y: r.top - origin.top, width: r.width, height: r.height } : r;
    if (this.target && !('nodeType' in this.target)) return [this.target as Box];
    const el = this.#targetEl();
    if (!el) return [];
    if (this.shape === 'tick' || this.shape === 'under') return [rel(el === this ? origin : el.getBoundingClientRect())];
    /* loop and strike: the text itself, line by line */
    const range = document.createRange(); range.selectNodeContents(el);
    const lines: DOMRect[] = [];
    for (const r of range.getClientRects()) {
      if (r.width < 1 || r.height < 1) continue;
      const same = lines.find(l => Math.abs(l.top - r.top) < r.height / 2);
      if (same) { const x0 = Math.min(same.left, r.left), x1 = Math.max(same.right, r.right), y0 = Math.min(same.top, r.top), y1 = Math.max(same.bottom, r.bottom); lines[lines.indexOf(same)] = new DOMRect(x0, y0, x1 - x0, y1 - y0); }
      else lines.push(r);
    }
    if (!lines.length) lines.push(el.getBoundingClientRect());
    if (this.shape === 'strike') return lines.map(rel);
    const x0 = Math.min(...lines.map(l => l.left)), x1 = Math.max(...lines.map(l => l.right)), y0 = Math.min(...lines.map(l => l.top)), y1 = Math.max(...lines.map(l => l.bottom));
    return [rel(new DOMRect(x0, y0, x1 - x0, y1 - y0))];
  }
  #watch(el: Element | null) {
    const want = [this, ...(el && el !== this ? [el] : [])];
    if (want.length === this.#watched.length && want.every((w, i) => w === this.#watched[i])) return;
    this.#ro?.disconnect(); this.#watched = want; want.forEach(w => this.#ro?.observe(w));
  }
  #probe() { return this.renderRoot.querySelector<HTMLElement>('.probe'); }
  /* fit the mark to its target; a resize refits the still mark and never draws it again */
  #refit() {
    if (!this.isConnected || !this.#fitted) return;
    this.#syncWraps();
    this.#watch(this.#targetEl());
    const probe = this.#probe(), unit = probe?.getBoundingClientRect().height || 13;
    const hand = handOf(this.person), width = unit * .24 * hand.weight * (this.shape === 'strike' ? .65 : 1);
    /* a tick makes room for itself in the line, its ink included */
    const room = this.renderRoot.querySelector<HTMLElement>('.room');
    if (room) {
      const el = this.#targetEl(), h = this.target && !('nodeType' in this.target) ? (this.target as Box).height : el?.getBoundingClientRect().height ?? unit * 2;
      const w = `${(tickWidth(h, unit) + width).toFixed(2)}px`;
      if (room.style.width !== w) room.style.width = w;
    }
    const origin = this.getBoundingClientRect();
    this.#marks = this.#boxes(origin).slice(0, 5).map((box, i) => {
      if (this.shape === 'tick') box = { x: width / 2, y: box.y, width: tickWidth(box.height, unit), height: box.height };
      const item = i ? `${this.seed}:${i}` : this.seed, fit = { box, unit };
      return { tr: this.path?.length ? fromPath(this.path, fit) : mark(this.shape, fit, this.person, item), width, hand };
    });
    if (this.#pending) { this.#pending = false; this.#reveal(); }
    else if (!this.#revealing) this.#paint(Infinity);
  }
  #paint(upto: number) {
    const svg = this.renderRoot.querySelector('svg');
    if (!svg) return;
    let at = 0;
    const ds = this.#marks.map(m => { const d = ink(m.tr, { width: m.width, hand: m.hand }, upto - at); at += m.tr.duration; return d; });
    const paths = svg.querySelectorAll('path');
    ds.forEach((d, i) => { let p = paths[i]; if (!p) { p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); svg.append(p); } p.setAttribute('d', d); });
    for (let i = ds.length; i < paths.length; i++) paths[i].remove();
  }
  /* the reveal, on the model's own clock: one second of it is --ma-t4 (instant under reduced motion) */
  #reveal() {
    const probe = this.#probe(), scale = parseFloat(probe ? getComputedStyle(probe).transitionDuration : '1') || 0;
    const total = this.#marks.reduce((s, m) => s + m.tr.duration, 0);
    const finish = () => {
      cancelAnimationFrame(this.#frame); this.#frame = 0; this.#revealing = undefined;
      this.#paint(Infinity);
      this.dispatchEvent(new CustomEvent('ma-drawn', { bubbles: true, composed: true }));
      this.#waiting.splice(0).forEach(done => done());
    };
    if (total * scale < .02) { finish(); return; }
    cancelAnimationFrame(this.#frame);
    this.#revealing = { start: performance.now(), scale };
    const step = (now: number) => {
      if (!this.#revealing) return;
      const t = (now - this.#revealing.start) / 1000 / this.#revealing.scale;
      if (t >= total) { finish(); return; }
      this.#paint(t);
      this.#frame = requestAnimationFrame(step);
    };
    this.#paint(0);
    this.#frame = requestAnimationFrame(step);
  }

  render() {
    const tone = this.tone ?? (this.shape === 'loop' || this.shape === 'under' ? 'check' : 'person');
    return html`<svg part="ink" class=${tone} aria-hidden="true" focusable="false"></svg><span class="probe" aria-hidden="true"></span>${this.shape === 'tick' ? html`<span class="room"></span>` : html`<slot @slotchange=${() => this.#refit()}></slot>`}`;
  }
}
