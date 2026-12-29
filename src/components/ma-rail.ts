import { LitElement, html, css } from 'lit';
import type { PropertyValues } from 'lit';
import { base } from '../core/shared.js';

/** What a mark on the rail stands for: a problem at a line, someone's read of a range, or the viewer's own read. */
export type MaRailKind = 'problem' | 'read' | 'own';
/** One mark on the rail. `to` makes it a range (reads); `weight` (0-1) darkens a read: longer, more recent. */
export interface MaRailMark { line: number; to?: number; kind: MaRailKind; label: string; weight?: number; }
/** Detail of `ma-rail-jump`. */
export interface MaRailJumpDetail { line: number; to: number; mark: MaRailMark | null; via: 'mark' | 'next' | 'call'; }
/** Detail of `ma-rail-view`: the lines in view. */
export interface MaRailViewDetail { first: number; last: number; lines: number; }

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * <ma-rail> — a rail beside long scrollable content (a log, a long list): one line the length of
 * the content, from "line 1" to "line N", that takes the place of the scrollbar.
 *
 *   [head ............................ Next problem]
 *   ┌ content (the default slot) ─────┐ line 1
 *   │ one child element per line      │ ▮ ┃
 *   │                                 │   ┃◂─── 214     problems: right of the line, at their
 *   │                                 │ ▮ █             line, labels pushed apart with a leader
 *   │                                 │   ┃◂─┘ 342     reads: left of it, darker = longer and more
 *   └─────────────────────────────────┘ line 412       recent; the viewer's own in ink and wider
 *   [scrolls sideways ━━━━━━━━]                        only while the content is wider than its view
 *   [the pointed or focused mark, in words]
 *
 * The current view is the thick part of the line. Point at a mark to name it in the line below;
 * click it (or Enter) to jump: the content scrolls, centres the line(s) and lights them, and the
 * light fades over --ma-afterglow. The rail is one tab stop; arrow keys move between marks.
 * It draws what it is given: the app decides what counts as read and sends marks as data.
 *
 * @attr label - what the content is called (the scroll region's accessible name), default "content"
 * @attr lines - how many lines the content has; default: the number of child elements
 * @attr unit - the word before the end numbers, default "line"
 * @attr next-label - the next-problem control's text, default "Next problem"
 * @attr hint - the line below when nothing is pointed at; default says how many problems and reads, and on which side
 * @prop {MaRailMark[]} marks - the marks, as data (also a JSON attribute)
 * @slot - the content: one child element per line
 * @slot head - a title for the content (wraps; never truncated)
 * @csspart head    @csspart next - the next-problem ma-button (hidden with no problems)    @csspart content - the scroller
 * @csspart rail    @csspart sideways - the sideways strip    @csspart say - the line below
 * @cssprop --ma-rail-rows - baselines of content in view (default 16)
 * @cssprop --ma-rail-width - the rail's width (default --ma-r6)
 * @fires ma-rail-jump - {line, to, mark, via}; cancelable: prevent it and the rail does not scroll
 * @fires ma-rail-view - {first, last, lines}, as the view moves, for the app to track reading
 */
export class MaRail extends LitElement {
  static properties = {
    marks: { type: Array }, lines: { type: Number }, label: {}, unit: {}, nextLabel: { attribute: 'next-label' }, hint: {},
    _say: { state: true }, _wide: { state: true }, _active: { state: true }, _n: { state: true },
  };
  static styles = [base, css`
    :host {
      display: block; color: var(--ma-fg);
      --rows: var(--ma-rail-rows, 16); --width: var(--ma-rail-width, var(--ma-r6));
      /* where the line runs, from the rail's left edge; reads sit between the content and it */
      --track: var(--ma-r3);
    }
    [hidden] { display: none !important; }
    .head {
      display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; column-gap: var(--ma-r3);
      min-height: calc(var(--ma-h) * var(--ma-control)); padding-bottom: var(--ma-h);
    }
    /* the title wraps onto whole baselines rather than being cut off */
    ::slotted([slot="head"]) { flex: 1 1 auto; min-width: 0; margin: 0; font: var(--ma-weight-strong) var(--ma-size-control) / var(--ma-lh) var(--ma-sans); overflow-wrap: anywhere; }
    .body { display: grid; grid-template-columns: minmax(0, 1fr) var(--width); height: calc(var(--ma-lh) * var(--rows)); position: relative; }
    /* ruled above and below, inside the box so the height stays whole */
    .body::after { content: ""; position: absolute; inset: 0; pointer-events: none; box-shadow: inset 0 1px var(--ma-rule), inset 0 -1px var(--ma-rule); z-index: 2; }
    .scroll { overflow: auto; scrollbar-width: none; min-width: 0; outline-offset: -2px; }
    .scroll::-webkit-scrollbar { display: none; }
    /* lines run their full length: content wider than the view scrolls sideways and says so */
    slot:not([name])::slotted(*) { white-space: pre; width: max-content; min-width: 100%; margin: 0; }
    ::slotted([data-ma-rail-hit]) { animation: ma-rail-glow var(--ma-afterglow) var(--ma-productive-effects) both; }
    @keyframes ma-rail-glow {
      0%, 25% { background-color: color-mix(in srgb, var(--ma-fg) 10%, transparent); }
      to { background-color: transparent; }
    }

    .rail { position: relative; box-shadow: inset 1px 0 var(--ma-rule); }
    .end {
      position: absolute; right: 0; height: var(--ma-h); white-space: nowrap;
      font: var(--ma-weight) var(--ma-size-micro) / var(--ma-h) var(--ma-mono); color: var(--ma-fg-2);
    }
    .end.top { top: 0; } .end.bottom { bottom: 0; }
    .track { position: absolute; left: var(--track); top: var(--ma-h); bottom: var(--ma-h); width: 1px; background: var(--ma-fg-2); }
    /* the view: the thick part of the line, over a faint band across the rail, so it is not
       mistaken for a mark (your own reads are ink bars beside the line) */
    .view { position: absolute; left: 1px; right: 0; top: var(--vt, 0px); height: var(--vh, 0px); pointer-events: none; background: color-mix(in srgb, var(--ma-fg) 6%, transparent); }
    .view::after { content: ""; position: absolute; left: calc(var(--track) - 2px); top: 0; bottom: 0; width: 3px; border-radius: 1.5px; background: var(--ma-fg-2); }
    button { all: unset; position: absolute; cursor: pointer; box-sizing: border-box; }
    button:focus-visible { outline: 2px solid var(--ma-focus); outline-offset: 1px; }

    /* a read: a thin bar left of the line, as long as the lines read; darker the heavier its
       weight, never lighter than 3:1 on the surface. The viewer's own: ink, and wider. */
    .read { left: var(--ma-r1); width: calc(var(--track) - var(--ma-r1) - 2px); top: var(--top); height: var(--hgt); }
    .read i {
      position: absolute; right: 0; top: var(--bt); height: var(--bh); width: 2px; border-radius: 1px;
      --floor: color-mix(in srgb, var(--ma-fg-2) 72%, var(--ma-bg));
      background: color-mix(in srgb, var(--ma-fg-2) calc(var(--w, 1) * 100%), var(--floor));
    }
    .own i { width: 4px; border-radius: 2px; background: var(--ma-fg); }
    .read:hover, .read:focus-visible { background: color-mix(in srgb, var(--ma-fg) 8%, transparent); }

    /* a problem: a triangle (ma's shape for a problem) pointing at its line, a leader out to its
       line number at the rail's far edge; numbers are pushed apart and kept off the ends, so the
       column of numbers reads as the rail's own scale, not as text of the content beside it */
    .problem { left: var(--track); right: 0; top: var(--top); height: var(--ma-h); display: flex; align-items: center; padding-left: var(--ma-r1); color: var(--ma-a-text); }
    .problem .tri { position: absolute; left: 1px; top: calc(50% + var(--dy) - var(--ma-r2) / 2); width: var(--ma-r1); height: var(--ma-r2); clip-path: polygon(0 50%, 100% 0, 100% 100%); background: var(--ma-a-text); }
    .problem .up { position: absolute; left: var(--ma-r1); width: 1px; top: calc(50% + var(--ut)); height: var(--uh); background: var(--ma-a-text); }
    .problem .lead { flex: 1; height: 1px; margin-right: 2px; background: var(--ma-a-text); }
    /* a mark's own words are what the machine or the app reported: the machine voice */
    .say.named { font-family: var(--ma-mono); }
    .problem .ln { font: var(--ma-weight) var(--ma-size-micro) / var(--ma-h) var(--ma-mono); }
    .problem.joined .tri { visibility: hidden; }
    .problem.bare { right: auto; width: calc(var(--ma-r1) + 2px); }
    .problem:hover .ln, .problem:focus-visible .ln { text-decoration: underline; }

    .sideways { display: flex; align-items: center; gap: var(--ma-r2); height: var(--ma-h); margin-right: var(--width); font: var(--ma-weight) var(--ma-size-micro) / var(--ma-h) var(--ma-mono); color: var(--ma-fg-2); }
    .htrack { position: relative; flex: 1; height: var(--ma-h); cursor: ew-resize; touch-action: none; }
    .htrack::before { content: ""; position: absolute; left: 0; right: 0; top: 50%; height: 1px; background: var(--ma-fg-2); }
    .hview { position: absolute; top: calc(50% - 1px); height: 3px; border-radius: 1.5px; background: var(--ma-fg); left: var(--hl, 0%); width: var(--hw, 100%); }
    .say { margin: 0; padding-top: var(--ma-h); min-height: var(--ma-lh); font: var(--ma-weight) var(--ma-size-small) / var(--ma-lh) var(--ma-sans); color: var(--ma-fg); overflow-wrap: anywhere; }

    @media (forced-colors: active) {
      .track, .view, .view::after, .read i, .problem .tri, .problem .up, .problem .lead, .htrack::before, .hview { forced-color-adjust: none; }
      .track, .htrack::before, .read i { background: GrayText; }
      .view { background: transparent; }
      .view::after, .hview, .own i { background: CanvasText; }
      .problem .tri, .problem .up, .problem .lead { background: CanvasText; }
      ::slotted([data-ma-rail-hit]) { animation: none; outline: 2px solid Highlight; outline-offset: -2px; }
    }
  `];

  declare marks: MaRailMark[];
  declare lines: number | undefined;
  declare label: string;
  declare unit: string;
  declare nextLabel: string;
  declare hint: string | undefined;
  declare _say: string | null;
  declare _wide: boolean;
  declare _active: number;
  /* how many line elements are slotted, so the end label follows the content */
  declare _n: number;

  /* where each line sits in the content, measured on resize and when the lines change */
  #tops: number[] = [];
  #heights: number[] = [];
  #height = 0;
  #pointed: string | null = null;
  #focused: string | null = null;
  #jumped: { label: string; line: number; to: number } | null = null;
  #frame = 0;
  #hits: Element[] = [];
  #ro?: ResizeObserver;

  constructor() {
    super();
    this.marks = []; this.label = 'content'; this.unit = 'line'; this.nextLabel = 'Next problem';
    this._say = null; this._wide = false; this._active = 0; this._n = 0;
    this.addEventListener('animationend', e => { if (e.animationName === 'ma-rail-glow') (e.target as Element).removeAttribute('data-ma-rail-hit'); });
  }

  get #scroll() { return this.renderRoot?.querySelector<HTMLElement>('.scroll'); }
  #els(): Element[] { return this.renderRoot?.querySelector<HTMLSlotElement>('slot:not([name])')?.assignedElements() ?? []; }
  /** How many lines the content has. */
  get count(): number { return Math.max(1, Math.round(this.lines ?? 0) || this._n || this.#els().length || 1); }
  /** The marks in line order: the rail's order, top to bottom. */
  get #sorted(): MaRailMark[] { return [...(this.marks ?? [])].filter(m => Number.isFinite(m.line)).sort((a, b) => a.line - b.line || (a.kind === 'problem' ? 1 : -1)); }
  #problems(): number[] { return [...new Set(this.#sorted.filter(m => m.kind === 'problem').map(m => clamp(Math.round(m.line), 1, this.count)))]; }

  /** The lines in view, first and last. */
  get view(): MaRailViewDetail {
    const s = this.#scroll, n = this.count;
    if (!s) return { first: 1, last: 1, lines: n };
    return { first: this.#lineAt(s.scrollTop), last: this.#lineAt(s.scrollTop + s.clientHeight - 1), lines: n };
  }

  connectedCallback() { super.connectedCallback(); if (this.hasUpdated) this.#observe(); }
  disconnectedCallback() { super.disconnectedCallback(); this.#ro?.disconnect(); cancelAnimationFrame(this.#frame); }
  firstUpdated() { if (this.isConnected) this.#observe(); }
  #observe() {
    const s = this.#scroll; if (!s) return;
    const ro = this.#ro ??= new ResizeObserver(() => this.#measure());
    ro.observe(s); ro.observe(this.renderRoot.querySelector('.rail')!);
  }

  updated(changed: PropertyValues<this>) {
    if (changed.has('lines')) this.#measure();
    else this.#place();
  }

  /* ---- geometry ---- */

  #measure() {
    const s = this.#scroll; if (!s) return;
    const els = this.#els(), top = s.getBoundingClientRect().top - s.scrollTop;
    this.#tops = []; this.#heights = [];
    for (const e of els) { const r = e.getBoundingClientRect(); this.#tops.push(r.top - top); this.#heights.push(r.height); }
    this.#height = s.scrollHeight;
    this._n = els.length;
    this._wide = s.scrollWidth > s.clientWidth + 1;
    this.#place();
    this.#view();
  }
  /* a point in the content, as a fraction of its length: the line's top (0), middle (.5) or bottom (1) */
  #at(line: number, edge: number): number {
    const i = clamp(Math.round(line), 1, this.count) - 1, t = this.#tops[i], h = this.#heights[i];
    if (t !== undefined && this.#height > 0) return clamp((t + edge * h) / this.#height, 0, 1);
    return (i + edge) / this.count;
  }
  #lineAt(y: number): number {
    if (this.#tops.length && this.#height > 0) {
      let lo = 0, hi = this.#tops.length - 1;
      while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (this.#tops[mid] <= y) lo = mid; else hi = mid - 1; }
      return lo + 1;
    }
    const s = this.#scroll;
    return clamp(Math.floor(y / ((s?.scrollHeight || 1) / this.count)) + 1, 1, this.count);
  }

  /* lay the marks on the rail: everything in px from the rail's measured height */
  #place() {
    const rail = this.renderRoot.querySelector<HTMLElement>('.rail'); if (!rail) return;
    const H = rail.clientHeight, h = this.renderRoot.querySelector<HTMLElement>('.end')!.offsetHeight;
    if (!H || !h) return;
    const top = h, span = H - 2 * h, y = (f: number) => top + f * span;
    const px = (el: HTMLElement, k: string, v: number) => el.style.setProperty(k, `${v.toFixed(2)}px`);
    const sorted = this.#sorted;
    for (const b of rail.querySelectorAll<HTMLElement>('.read')) {
      const m = sorted[Number(b.dataset.i)], a = y(this.#at(m.line, 0)), z = y(this.#at(m.to ?? m.line, 1));
      const bh = Math.max(2, z - a), hit = Math.max(h, bh), t = (a + z) / 2 - hit / 2;
      px(b, '--top', t); px(b, '--hgt', hit); px(b, '--bt', (a + z) / 2 - bh / 2 - t); px(b, '--bh', bh);
      b.style.setProperty('--w', String(clamp(m.weight ?? 1, 0, 1)));
    }
    /* problem numbers: at their line, pushed apart just enough that two never touch, and kept
       between the ends; when more than fit, every k-th keeps its number */
    const probs = [...rail.querySelectorAll<HTMLElement>('.problem')];
    const fit = Math.max(1, Math.floor(span / h)), every = Math.ceil(probs.length / fit);
    const ys = probs.map((b, j) => ({ b, y: y(this.#at(sorted[Number(b.dataset.i)].line, .5)), ly: 0, num: j % every === 0 }));
    const labelled = ys.filter(p => p.num), lo = top + h / 2, hi = top + span - h / 2;
    labelled.forEach((p, j) => { p.ly = Math.max(clamp(p.y, lo, hi), j ? labelled[j - 1].ly + h : lo); });
    for (let j = labelled.length - 1; j >= 0; j--) { labelled[j].ly = Math.min(labelled[j].ly, j < labelled.length - 1 ? labelled[j + 1].ly - h : hi); }
    /* problems closer than a triangle share the first one's triangle; the leaders fan from it */
    let last = -Infinity;
    const tri = this.renderRoot.querySelector<HTMLElement>('.problem .tri')?.offsetHeight || h;
    for (const p of ys) { p.b.classList.toggle('joined', p.y - last < tri); if (p.y - last >= tri) last = p.y; }
    for (const p of ys) {
      const ly = p.num ? p.ly : p.y, dy = p.y - ly;
      p.b.classList.toggle('bare', !p.num);
      px(p.b, '--top', ly - h / 2); px(p.b, '--dy', dy);
      px(p.b, '--ut', Math.min(0, dy)); px(p.b, '--uh', Math.abs(dy));
    }
    this.#view();
  }

  /* the view on the line, the sideways strip, and the event for the app */
  #view() {
    const s = this.#scroll, rail = this.renderRoot.querySelector<HTMLElement>('.rail'); if (!s || !rail) return;
    const h = this.renderRoot.querySelector<HTMLElement>('.end')!.offsetHeight, span = rail.clientHeight - 2 * h, sh = s.scrollHeight || 1;
    const vh = Math.max(4, s.clientHeight / sh * span), vt = h + clamp(s.scrollTop / sh * span, 0, span - vh);
    rail.style.setProperty('--vt', `${vt.toFixed(2)}px`); rail.style.setProperty('--vh', `${vh.toFixed(2)}px`);
    const sw = s.scrollWidth || 1, strip = this.renderRoot.querySelector<HTMLElement>('.htrack');
    strip?.style.setProperty('--hl', `${(s.scrollLeft / sw * 100).toFixed(2)}%`);
    strip?.style.setProperty('--hw', `${(s.clientWidth / sw * 100).toFixed(2)}%`);
    const v = this.view;
    if (this.#jumped && (this.#jumped.to < v.first || this.#jumped.line > v.last)) { this.#jumped = null; this.#tell(); }
    this.dispatchEvent(new CustomEvent<MaRailViewDetail>('ma-rail-view', { detail: v, bubbles: true, composed: true }));
  }
  #onScroll = () => { cancelAnimationFrame(this.#frame); this.#frame = requestAnimationFrame(() => this.#view()); };

  /* ---- jumping ---- */

  /** Scroll so lines `line` to `to` are centred in view, and light them. Fires `ma-rail-jump` first. */
  jump(line: number, to: number = line, mark: MaRailMark | null = null, via: MaRailJumpDetail['via'] = 'call'): boolean {
    const n = this.count, a = clamp(Math.round(line), 1, n), b = clamp(Math.round(to), a, n);
    const go = this.dispatchEvent(new CustomEvent<MaRailJumpDetail>('ma-rail-jump', { detail: { line: a, to: b, mark, via }, bubbles: true, composed: true, cancelable: true }));
    if (!go) return false;
    const s = this.#scroll!;
    const mid = (this.#at(a, 0) + this.#at(b, 1)) / 2 * (this.#height || s.scrollHeight);
    /* instant: a jump is met often and is often from the keyboard; the afterglow carries the cue */
    s.scrollTop = mid - s.clientHeight / 2;
    for (const e of this.#hits) e.removeAttribute('data-ma-rail-hit');
    const els = this.#els();
    this.#hits = els.slice(a - 1, b);
    for (const e of this.#hits) { e.removeAttribute('data-ma-rail-hit'); void (e as HTMLElement).offsetWidth; e.setAttribute('data-ma-rail-hit', ''); }
    this.#jumped = { label: mark?.label ?? `${this.unit} ${a}${b > a ? `–${b}` : ''}`, line: a, to: b };
    this.#tell();
    this.#view();
    return true;
  }
  /** Jump to the next problem below the middle of the view, wrapping round to the first. Returns its line, or null. */
  next(): number | null {
    const probs = this.#problems(); if (!probs.length) return null;
    const s = this.#scroll!, mid = this.#lineAt(s.scrollTop + s.clientHeight / 2);
    const line = probs.find(l => l > mid) ?? probs[0];
    const all = this.#sorted.filter(m => m.kind === 'problem'), mark = all.find(m => Math.round(m.line) === line) ?? null;
    this.jump(line, line, mark, 'next');
    if (this.#jumped && mark) { this.#jumped.label = `${probs.indexOf(line) + 1} of ${probs.length}: ${mark.label}`; this.#tell(); }
    return line;
  }

  /* ---- the line below: what is pointed at, focused or was jumped to; else the hint ---- */

  #tell() { this._say = this.#pointed ?? this.#focused ?? this.#jumped?.label ?? null; }
  #hintText() {
    if (this.hint) return this.hint;
    const sorted = this.#sorted, p = sorted.filter(m => m.kind === 'problem').length, r = sorted.length - p;
    if (!sorted.length) return 'Nothing marked.';
    const where = [p ? `${plural(p, 'problem', 'problems')} right of the line` : '', r ? `${plural(r, 'read', 'reads')} left of it` : ''].filter(Boolean).join(', ');
    return `${where[0].toUpperCase()}${where.slice(1)}.`;
  }

  /* ---- keyboard: the rail is one tab stop; arrows move between marks ---- */

  #key = (e: KeyboardEvent) => {
    const bs = [...this.renderRoot.querySelectorAll<HTMLElement>('.rail button')]; if (!bs.length) return;
    const i = bs.indexOf(e.target as HTMLElement);
    const to = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: bs.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    this._active = clamp(to, 0, bs.length - 1);
    bs[this._active].focus();
  };

  #drag = (e: PointerEvent) => {
    if (e.type === 'pointerdown') (e.currentTarget as Element).setPointerCapture(e.pointerId);
    else if (!(e.currentTarget as Element).hasPointerCapture(e.pointerId)) return;
    const s = this.#scroll!, r = (e.currentTarget as Element).getBoundingClientRect(), f = (e.clientX - r.left) / r.width;
    s.scrollLeft = f * s.scrollWidth - s.clientWidth / 2;
  };

  render() {
    const sorted = this.#sorted, probs = this.#problems();
    const active = clamp(this._active, 0, Math.max(0, sorted.length - 1));
    const name = (m: MaRailMark) => m.label;
    const on = (m: MaRailMark, i: number) => ({
      enter: () => { this.#pointed = name(m); this.#tell(); },
      leave: () => { this.#pointed = null; this.#tell(); },
      focus: () => { this._active = i; this.#focused = name(m); this.#tell(); },
      blur: () => { this.#focused = null; this.#tell(); },
      click: () => this.jump(m.line, m.to ?? m.line, m, 'mark'),
    });
    return html`
      <div class="head" part="head"><slot name="head"></slot>
        <ma-button part="next" variant="quiet" ?hidden=${!probs.length} @click=${() => this.next()}>${this.nextLabel}</ma-button></div>
      <div class="body">
        <div class="scroll" part="content" role="region" tabindex="0" aria-label=${this.label} @scroll=${this.#onScroll}><slot @slotchange=${() => this.#measure()}></slot></div>
        <div class="rail" part="rail">
          <span class="end top" aria-hidden="true">${this.unit} 1</span>
          <span class="track" aria-hidden="true"></span>
          <span class="view" aria-hidden="true"></span>
          <div role="toolbar" aria-orientation="vertical" aria-label=${`problems and reads along the ${this.label}`} @keydown=${this.#key}>
            ${sorted.map((m, i) => {
              const h = on(m, i), cls = m.kind === 'problem' ? 'problem' : `read${m.kind === 'own' ? ' own' : ''}`;
              return html`<button type="button" class=${cls} data-i=${i} tabindex=${i === active ? 0 : -1} aria-label=${m.label}
                @pointerenter=${h.enter} @pointerleave=${h.leave} @focus=${h.focus} @blur=${h.blur} @click=${h.click}>${m.kind === 'problem'
                  ? html`<span class="tri"></span><span class="up"></span><span class="lead"></span><span class="ln">${Math.round(m.line)}</span>`
                  : html`<i></i>`}</button>`;
            })}
          </div>
          <span class="end bottom" aria-hidden="true">${this.unit} ${this.count}</span>
        </div>
      </div>
      <div class="sideways" part="sideways" ?hidden=${!this._wide} aria-hidden="true">
        <span class="htrack" @pointerdown=${this.#drag} @pointermove=${this.#drag}><span class="hview"></span></span><span>scrolls sideways</span>
      </div>
      <p class=${this._say ? 'say named' : 'say'} part="say" role="status" aria-live="polite">${this._say ?? this.#hintText()}</p>`;
  }
}
