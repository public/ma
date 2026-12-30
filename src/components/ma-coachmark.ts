import { LitElement, html, css, nothing } from 'lit';
import type { PropertyValues } from 'lit';
import { base } from '../core/shared.js';
import { mark, fromPath, handOf, tickWidth, pressures, hash, MIN_WIDTH } from '../core/hand.js';
import type { Shape, Box, Trace, PathPoint } from '../core/hand.js';
import { rendererFor, themeOf, inkFrame, forcedColors, useInk, forgetInk, settleOf } from '../core/ink-renderer.js';
import type { MaInkRenderer, InkMark, InkShown } from '../core/ink-renderer.js';
import { hexOf } from './ma-mark.js';
import { ThemeController } from '../core/theme.js';
import { DprController } from '../core/dpr.js';

export type CoachmarkTone = 'person' | 'check';
interface Drawn { tr: Trace; width: number; hand: ReturnType<typeof handOf>; box: Box }

/* whether a box is the containing block of what is positioned absolutely inside it */
function holds(e: Element): boolean {
  const s = getComputedStyle(e);
  return s.display !== 'contents' && (s.position !== 'static' || /layout|paint|strict|content/.test(s.contain)
    || [s.transform, s.translate, s.rotate, s.scale, s.perspective, s.filter].some(v => v !== 'none'));
}

/**
 * <ma-coachmark> — a mark drawn by hand on something a person did or must check: a tick, a loop, a
 * strike or an underline, fitted to what it marks. Each mark is a few pen strokes from a model of
 * how a hand moves (src/core/hand.ts), in one person's hand (person) and varied by the item (seed),
 * so a record always shows the same mark and no two records match. It is drawn once, on an event
 * (draw(), or a change of shape, seed, person or path), at the pen's own speed, and then stays
 * still; under reduced motion the finished mark shows at once. It is decoration over the words that
 * carry the meaning: aria-hidden, and it never takes a pointer.
 *
 * ma draws no ink itself: an app's ink renderer does (renderer, or setInkRenderer() for the page,
 * src/core/ink-renderer.ts). ma fits the mark, keeps the clock and fires ma-drawn, and asks the
 * renderer for a frame (pixels or SVG) at each frame of the reveal and for the finished mark (only the finished one
 * under reduced motion). With no renderer, or one that fails, the mark shows nothing.
 *
 * A target cut off at a side (a truncated line: overflow hidden or clip) is marked only as far as it
 * shows, and not at all when none of it shows. A box that scrolls doesn't trim a mark.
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
 * @csspart ink - the <canvas> the renderer's pixels are shown in, or the <svg> it answered, in the same place
 * @cssprop --ma-b-text @cssprop --ma-a-text - the colour given to the renderer, by tone    @cssprop --ma-h - its padding and weight
 * @cssprop --ma-t4 - the pen's clock: one second of the model's time (reduced motion makes it instant)
 * @fires ma-drawn - when a reveal has finished and the mark is still
 */
export class MaCoachmark extends LitElement {
  static properties = {
    shape: { reflect: true }, person: { reflect: true }, seed: { reflect: true }, tone: { reflect: true }, for: { reflect: true },
    target: { attribute: false }, path: { attribute: false }, renderer: { attribute: false },
  };
  static styles = [base, css`
    /* empty: no room of its own, over the nearest positioned ancestor */
    :host { position: absolute; top: 0; left: 0; width: 0; height: 0; pointer-events: none; }
    /* wrapping: the box of what it marks */
    :host([data-wraps]) { position: relative; top: auto; left: auto; display: inline-block; width: auto; height: auto; pointer-events: inherit; }
    /* a tick: in the line, as wide as the tick */
    :host([shape="tick"]) { position: relative; top: auto; left: auto; display: inline-block; width: auto; height: 0; vertical-align: baseline; }
    /* the renderer's frame, over the mark's frame: its pixels in the canvas, or its SVG in the canvas's
       place; the canvas's colour is the one the renderer is given */
    canvas, svg.ink { position: absolute; left: 0; top: 0; pointer-events: none; color: var(--ma-b-text); }
    canvas.check, svg.ink.check { color: var(--ma-a-text); }
    canvas[hidden], svg.ink[hidden] { display: none; }
    @media (forced-colors: active) { canvas, canvas.check, svg.ink { forced-color-adjust: none; color: CanvasText; } }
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
  /** draws the ink instead of ma (see src/core/ink-renderer.ts): unset, the page's renderer
      (setInkRenderer); null, always ma's own */
  declare renderer: MaInkRenderer | null | undefined;

  #marks: Drawn[] = [];
  #ro?: ResizeObserver;
  #watched: Element[] = [];
  #frame = 0;
  #pending = false;
  #revealing?: { start: number; scale: number };
  #waiting: (() => void)[] = [];
  #fitted = false;
  /* the renderer's side: the mark as it was asked for, its frame's place, a generation that a refit
     or a new drawing moves on (late pixels from an older one are dropped), the frame in flight and
     the latest time wanted meanwhile, and whether the renderer has failed this mark */
  #ink?: { mark: InkMark; renderer: MaInkRenderer; x: number; y: number };
  /* the renderer's SVG, shown in the canvas's place when it answers with SVG */
  #svg?: SVGSVGElement;
  #gen = 0;
  #flight?: AbortController;
  #want: number | null = null;
  #failed = false;
  #theme = new ThemeController(this, () => { if (this.#ink) this.#refit(); });
  #dpr = new DprController(this, () => { if (this.#ink) this.#refit(); });
  inkChanged() { this.#refit(); }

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
    useInk(this);
    if (this.#fitted) this.#watch(this.#targetEl());
  }
  disconnectedCallback() {
    super.disconnectedCallback();
    this.#ro?.disconnect(); this.#watched = [];
    forgetInk(this); this.#drop();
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
    if (drawn || ['target', 'for', 'tone', 'renderer'].some(k => changed.has(k))) this.#refit();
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
  /* from the target up to the first box that holds this mark too (not that one) */
  #between(el: Element): Element[] {
    const up = (e: Element): Element | null => e.assignedSlot ?? e.parentElement ?? ((e.getRootNode() as ShadowRoot).host ?? null);
    /* the boxes that cut this mark as they cut its target, so there is nothing to trim: its ancestors as
       laid out (contains() sees neither out of a shadow root nor through a slot), for a mark laid over
       the page only from the box that holds it, since the ones below (a row's cell it is slotted into)
       don't cut it */
    let held = up(this);
    if (getComputedStyle(this).position === 'absolute') while (held && !holds(held)) held = up(held);
    const mine = new Set<Element>([this]);
    for (let e = held; e; e = up(e)) mine.add(e);
    const out: Element[] = [];
    for (let e: Element | null = el; e && !mine.has(e); e = up(e)) out.push(e);
    return out;
  }
  /* of those, the ones that cut the target off at a side (a truncated line). Not past a box that
     scrolls: what shows there changes as it scrolls, and a mark doesn't move or shrink with that */
  #cuts(el: Element): DOMRect[] {
    const cuts: DOMRect[] = [];
    for (const e of this.#between(el)) {
      const { display, overflowX: x } = getComputedStyle(e);
      /* no box of its own, so it cuts nothing */
      if (display === 'contents') continue;
      if (x === 'auto' || x === 'scroll') break;
      if (x === 'hidden' || x === 'clip') cuts.push(e.getBoundingClientRect());
    }
    return cuts;
  }
  /* the boxes the mark fits, relative to this element: one per line for a strike, otherwise one */
  #boxes(origin: DOMRect): Box[] {
    const rel = (r: DOMRect | Box): Box => 'left' in r ? { x: r.left - origin.left, y: r.top - origin.top, width: r.width, height: r.height } : r;
    if (this.target && !('nodeType' in this.target)) return [this.target as Box];
    const el = this.#targetEl();
    if (!el) return [];
    /* the part of a box that shows: none when it is wholly cut off, so nothing is drawn */
    const cuts = this.#cuts(el);
    const seen = (r: DOMRect): Box[] => {
      const x0 = Math.max(r.left, ...cuts.map(c => c.left)), x1 = Math.min(r.right, ...cuts.map(c => c.right));
      return x1 > x0 || !r.width ? [rel(new DOMRect(x0, r.top, Math.max(0, x1 - x0), r.height))] : [];
    };
    const whole = el === this ? origin : el.getBoundingClientRect();
    /* a tick stands where it is put, not over its target: only the target's height counts */
    if (this.shape === 'tick') return [rel(whole)];
    if (this.shape === 'under') return seen(whole);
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
    if (this.shape === 'strike') return lines.flatMap(seen);
    const x0 = Math.min(...lines.map(l => l.left)), x1 = Math.max(...lines.map(l => l.right)), y0 = Math.min(...lines.map(l => l.top)), y1 = Math.max(...lines.map(l => l.bottom));
    return seen(new DOMRect(x0, y0, x1 - x0, y1 - y0));
  }
  #watch(el: Element | null) {
    /* the boxes around the target are watched too: it keeps its size while what shows of it changes.
       All of them, cutting or not, so the list doesn't change inside the observer's own callback */
    const want = [...new Set([this, ...(el && el !== this ? [el, ...this.#between(el)] : [])])];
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
      return { tr: this.path?.length ? fromPath(this.path, fit) : mark(this.shape, fit, this.person, item), width, hand, box };
    });
    this.#prepare(probe);
    if (this.#pending) { this.#pending = false; this.#reveal(); }
    else if (!this.#revealing) this.#paint(Infinity);
  }
  /* the mark as a renderer receives it, or none (no renderer) */
  #prepare(probe: HTMLElement | null) {
    this.#drop();
    const renderer = rendererFor(this.renderer), canvas = this.#canvas();
    if (!renderer || !canvas || !this.#marks.length) { this.#hide(); return; }
    const pad = Math.max(...this.#marks.map(m => m.width));
    const all = this.#marks.flatMap(m => m.tr.points);
    const x = Math.floor(Math.min(...all.map(p => p.x)) - pad), y = Math.floor(Math.min(...all.map(p => p.y)) - pad);
    const width = Math.ceil(Math.max(...all.map(p => p.x)) + pad) - x, height = Math.ceil(Math.max(...all.map(p => p.y)) + pad) - y;
    let start = 0;
    const strokes = this.#marks.map(m => {
      const pr = pressures(m.tr, m.hand), b = m.box;
      const s = {
        points: m.tr.points.map((p, k) => ({ x: p.x - x, y: p.y - y, t: p.t, v: p.v, p: pr[k] })),
        start, duration: m.tr.duration, width: Math.max(MIN_WIDTH, m.width), min: MIN_WIDTH,
        box: { x: b.x - x, y: b.y - y, width: b.width, height: b.height },
        ...(m.tr.plan ? { plan: m.tr.plan } : {}),
      };
      start += m.tr.duration;
      return s;
    });
    const scale = parseFloat(probe ? getComputedStyle(probe).transitionDuration : '1') || 0;
    const tone = canvas.classList.contains('check') ? 'check' : 'person';
    const mark: InkMark = {
      element: this, kind: 'stroke', shape: this.shape, tone, colour: getComputedStyle(canvas).color, forcedColors: forcedColors(),
      surface: hexOf(getComputedStyle(this).getPropertyValue('--ma-bg').trim(), '#ffffff'),
      strokes, duration: start, width, height, dpr: devicePixelRatio || 1, theme: themeOf(this),
      reducedMotion: start * scale < .02, seed: hash(`${this.person}\n${this.seed}`),
    };
    this.#ink = { mark, renderer, x, y };
  }
  /* forget the renderer's mark: late pixels are dropped and the renderer told */
  #drop() {
    this.#gen++; this.#flight?.abort(); this.#flight = undefined; this.#want = null; this.#failed = false;
    if (this.#ink) { try { this.#ink.renderer.release?.(this.#ink.mark); } catch { /* the renderer's own affair */ } this.#ink = undefined; }
  }
  #canvas() { return this.renderRoot.querySelector('canvas'); }
  /* nothing shown: neither the canvas nor the renderer's SVG */
  #hide() {
    const canvas = this.#canvas();
    if (canvas) canvas.hidden = true;
    this.#svg?.setAttribute('hidden', '');
  }
  /* a frame shown: the canvas's pixels (true) or the renderer's SVG in the canvas's place, over the mark's frame */
  #show(shown: true | SVGSVGElement, ink: { mark: InkMark; x: number; y: number }, canvas: HTMLCanvasElement) {
    const el = shown === true ? canvas : shown;
    if (shown !== true && shown !== this.#svg) {
      this.#svg?.remove();
      this.#svg = shown;
      shown.setAttribute('part', 'ink'); shown.setAttribute('aria-hidden', 'true');
      canvas.after(shown);
    }
    if (this.#svg) {
      this.#svg.setAttribute('class', `ink ${canvas.classList.contains('check') ? 'check' : 'person'}`);
      if (shown === true) this.#svg.setAttribute('hidden', ''); else this.#svg.removeAttribute('hidden');
    }
    Object.assign(el.style, { left: `${ink.x}px`, top: `${ink.y}px`, width: `${ink.mark.width}px`, height: `${ink.mark.height}px` });
    canvas.hidden = shown !== true;
  }
  #paint(upto: number) {
    /* after a failed frame, only the finished one is asked for (at the end of the reveal) */
    if (this.#ink && (!this.#failed || upto === Infinity)) this.#ask(upto);
  }
  /* a frame from the renderer: one at a time, the latest time wanted next; nothing if it fails */
  #ask(t: number) {
    const ink = this.#ink!, canvas = this.#canvas();
    if (!canvas) return;
    if (this.#flight) { this.#want = t; return; }
    const gen = this.#gen, flight = new AbortController();
    const got = (shown: InkShown) => {
      if (gen !== this.#gen) return;
      if (shown) this.#show(shown, ink, canvas);
      else { this.#failed = true; this.#hide(); }
    };
    const res = inkFrame(ink.renderer, ink.mark, t, canvas, { signal: flight.signal });
    if (!(res instanceof Promise)) { got(res); return; }
    this.#flight = flight;
    res.then(shown => {
      if (gen !== this.#gen) return;
      this.#flight = undefined;
      got(shown);
      const next = this.#want; this.#want = null;
      if (next !== null && (!this.#failed || next === Infinity)) this.#ask(next);
    });
  }
  /* the reveal, on the model's own clock: one second of it is --ma-t4 (instant under reduced motion) */
  #reveal() {
    const probe = this.#probe(), scale = parseFloat(probe ? getComputedStyle(probe).transitionDuration : '1') || 0;
    const drawn = this.#marks.reduce((s, m) => s + m.tr.duration, 0);
    /* after the pen lifts, the renderer may want a little longer to show its ink settling */
    const total = drawn + settleOf(this.#ink?.renderer);
    const finish = () => {
      cancelAnimationFrame(this.#frame); this.#frame = 0; this.#revealing = undefined;
      this.#paint(Infinity);
      this.dispatchEvent(new CustomEvent('ma-drawn', { bubbles: true, composed: true }));
      this.#waiting.splice(0).forEach(done => done());
    };
    if (drawn * scale < .02) { finish(); return; }
    cancelAnimationFrame(this.#frame);
    this.#revealing = { start: performance.now(), scale };
    if (this.#ink) this.#hide();   // the still mark goes as the new one starts
    const step = (now: number) => {
      if (!this.#revealing) return;
      /* a frame's timestamp is when the frame began, which can be before the reveal did: never before 0 */
      const t = Math.max(0, now - this.#revealing.start) / 1000 / this.#revealing.scale;
      if (t >= total) { finish(); return; }
      this.#paint(t);
      this.#frame = requestAnimationFrame(step);
    };
    this.#paint(0);
    this.#frame = requestAnimationFrame(step);
  }

  render() {
    const tone = this.tone ?? (this.shape === 'loop' || this.shape === 'under' ? 'check' : 'person');
    return html`<canvas part="ink" class=${tone} aria-hidden="true" hidden></canvas><span class="probe" aria-hidden="true"></span>${this.shape === 'tick' ? html`<span class="room"></span>` : html`<slot @slotchange=${() => this.#refit()}></slot>`}`;
  }
}
