import { LitElement, html, css, nothing, isServer } from 'lit';
import type { PropertyValues } from 'lit';
import { hexOf } from './ma-mark.js';
import { ThemeController } from '../core/theme.js';
import { DprController } from '../core/dpr.js';
import { hash } from '../core/hand.js';
import { insideInteractive } from '../core/press.js';
import { rendererFor, themeOf, inkImage, levelStroke, motionCollapsed, forcedColors, useInk, forgetInk } from '../core/ink-renderer.js';
import type { MaInkRenderer, InkMark } from '../core/ink-renderer.js';
import type { MaState } from './ma-status.js';
import type { MaMoire, MaMoirePattern } from './ma-moire.js';

/** What a running item knows about how far it has got, and so the form its progress takes. */
export type MaProgressKind = 'count' | 'steps' | 'estimate' | 'held';

/**
 * <ma-row> — one item in a list, laid on the page's own columns (put rows in a subgrid
 * container spanning the 12 columns, e.g. <div class="ma-sub" style="grid-column:2/-2">).
 * Two baselines tall; a conflict adds one baseline for its reason, half of one per further line.
 *   [state] [id] [name / sub]                       [end]
 *           ─── rule; progress takes it over (while running) ───
 * An id and an end are never cut: they reach into the gap beside them, and past that wrap, the row
 * growing. A failed row's sub line wraps, to the row's end.
 * A failure hangs a marker into the gutter: it breaks the grid because it is the thing to see.
 * Progress is always on the rule, never under the name, so a person looks in one place for it;
 * its form says what the item knows (progress-kind):
 *   (none)    progress is a share, 0-100: the rule fills
 *   count     progress of total things done (212 of 330 tests): the rule fills
 *   steps     progress of total steps done: one segment per step, the step under way lit faintly
 *   estimate  progress of total, where total is how long it usually takes: the rule's end means
 *             "usually done here"; past it the fill turns colour A and the row says "overrun"
 *   held      progress of total steps done, then held for a person: the done steps live, as a
 *             running row's; only the held step, hollow, and the word "held" in colour A, the one
 *             thing that needs someone. Shown whatever the state (a held item
 *             is usually state="needs-you"); once approved, set progress-kind="steps" and
 *             state="running" and the steps turn live.
 * @attr {"passed"|"failed"|"running"|"queued"|"needs-you"|"skipped"} state - drawn by ma-status; a skipped
 *   row's name is dimmed, as it never ran
 * @attr {"count"|"steps"|"estimate"|"held"} progress-kind - the form progress takes (none: a share, 0-100)
 * @attr progress - how far it has got: 0-100 with no kind; with a kind, in the kind's unit, of total
 *   (clamped to 0..total, except an estimate, which may run past it)
 * @attr total - the whole, with a kind: the things to do, the steps, or the usual duration (default 100)
 * @attr mark - draw the rule's fill by hand: a stroke in the live colour on the rule, drawn by the
 *   app's ink renderer (renderer, or setInkRenderer() for the page, src/core/ink-renderer.ts). With
 *   no renderer, or one that fails, the fill is the ordinary bar: progress is information, not
 *   decoration. An organic moment: give it to one row at a time, the one a person is waiting on.
 *   Steps and held keep their segments.
 * @attr conflict - why it clashes with another item: shows the reason above the rule ("conflict" in
 *   colour A, the reason in ink) and the moiré beside the row. Conflicting rows in one list share one
 *   field. When it clears, the moiré fades before it goes.
 * @attr {"beside"|"off"} moire - where the conflict's moiré goes: beside the row (the default), in
 *   the gutter and margin to its right, clear of its text; or nowhere (the reason still shows)
 * @attr {"dots"|"lines"|"rings"} moire-pattern - the moiré's screens (default dots)
 * @attr href - makes the row a link (add data-ma-door to carry it into the next room)
 * @slot - the name    @slot id    @slot sub    @slot end
 * @csspart state - the ma-status    @csspart id    @csspart name    @csspart sub    @csspart end
 * @csspart rule - the line under the row    @csspart progress - the progress on the rule (bar, segments or stroke)
 * @csspart progress-fill - the bar's filled part    @csspart progress-step - each step's segment
 * @csspart progress-word - "overrun" or "held", under the end    @csspart conflict - the reason line
 * @csspart conflict-word - the word "conflict" in it
 * @csspart moire - the ma-moire
 * @cssprop --ma-row-id @cssprop --ma-row-main @cssprop --ma-row-end @cssprop --ma-row-wide - column placement
 */
export class MaRow extends LitElement {
  static properties = {
    state: { reflect: true }, progress: { type: Number }, total: { type: Number }, progressKind: { attribute: 'progress-kind', reflect: true },
    mark: { type: Boolean, reflect: true }, conflict: { reflect: true },
    moire: { reflect: true }, moirePattern: { attribute: 'moire-pattern', reflect: true }, href: { reflect: true }, _leaving: { state: true },
    renderer: { attribute: false },
  };
  static styles = css`
    :host {
      grid-column: 1 / -1; display: grid; grid-template-columns: subgrid; position: relative;
      /* the name, the sub line, the conflict's reason (whole baselines, as many as it needs; none
         without one), then the rule: the reason sits above the rule, inside the row it belongs to */
      grid-template-rows: calc(var(--ma-h) / 2) minmax(var(--ma-lh), auto) var(--ma-h) auto calc(var(--ma-h) / 2); align-items: baseline;
      color: var(--ma-fg);
      transition: background var(--ma-t2) var(--ma-glide);
    }
    :host([href]) { cursor: pointer; }
    :host([href]:hover), :host([href]:focus-visible) { background: var(--ma-raised); outline: 0; }
    /* level with the first line, however many lines an id or end takes */
    ma-status { grid-column: 1; grid-row: 2; align-self: start; height: var(--ma-lh); display: grid; align-content: center; justify-self: center; z-index: 1; }
    .id { grid-column: var(--ma-row-id); grid-row: 2; min-width: 0; overflow-x: clip; margin-inline-end: calc(var(--ma-g, 0px) * -.75); color: var(--ma-fg-2); z-index: 1; }
    /* The rule runs from the content edge to the row's end, under the end text; the state mark
       hangs outside it, in the first column. */
    .rule { grid-column: 2 / -1; grid-row: 5; align-self: end; height: 1px; background: var(--ma-rule); }
    .line { display: var(--ma-row-line, contents); grid-column: var(--ma-row-wide); grid-row: var(--ma-row-line-row, 2);
      flex-wrap: wrap; align-items: baseline; justify-content: flex-end; column-gap: var(--ma-r1, 0px); }
    .name { grid-column: var(--ma-row-main); grid-row: 2; min-width: 0; flex: 1 1 calc(var(--ma-r3) * 5); font: var(--ma-weight-medium) var(--ma-size-control) / var(--ma-lh) var(--ma-sans); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; z-index: 1; }
    .sub { grid-column: var(--ma-row-main); grid-row: 3; min-width: 0; white-space: nowrap; overflow: clip; overflow-clip-margin: .25em; text-overflow: ellipsis; font: var(--ma-weight) var(--ma-size-micro) / var(--ma-h) var(--ma-mono); color: var(--ma-fg-2); z-index: 1; }
    .end { grid-column: var(--ma-row-end); grid-row: 2; justify-self: end; min-width: min-content; flex: 0 1 auto; margin-inline-start: var(--ma-row-end-margin, calc(var(--ma-g, 0px) * -.75)); text-align: end; color: var(--ma-fg-2); z-index: 1; }
    .line > .name, .line > .end { margin-block-end: var(--ma-row-line-margin, -.1px); }
    :host([data-end-split]) .line > .end { margin-block-end: var(--ma-h); }
    /* the ring of a control the column holds is never cut, and the column stays scrollable so a
       focused control past the ellipsis scrolls into view: padding gives the clip box room beyond
       the content and a matching negative margin keeps the content where it was. 6px is the ring
       (2px outline + 3px offset) and a little air; name and sub need 12 sideways because a control
       there can reach past the line, and name needs the same half-baseline plus the ring above and
       below because a button there stands out of the line. Name also takes up to 24px at its inline
       end so a control past the line and its ring fit; #nameSync bounds that room to the occupied
       end content and, once scrolled, moves the inline-start room to the inline end so the line
       cannot paint over the id or the end value. Each side's padding matches its negative margin,
       so the content box and flex contribution stay where they were */
    .id:focus-within, .name:focus-within, .sub:focus-within { overflow: hidden; padding: 6px; margin: -6px; scroll-padding: 6px; text-overflow: clip; }
    .id:focus-within { margin-inline-end: calc(var(--ma-g, 0px) * -.75 - 6px); }
    .name:focus-within { padding-inline: 12px var(--ma-name-end-room, 24px); padding-block: calc(var(--ma-h) / 2 + 6px); margin-inline: -12px calc(var(--ma-name-end-room, 24px) * -1); margin-block: calc(var(--ma-h) / -2 - 6px); scroll-padding: 12px; scroll-padding-block: calc(var(--ma-h) / 2 + 6px); }
    .name[data-scrolled]:focus-within { padding-inline-start: 0; margin-inline-start: 0; }
    .sub:focus-within { padding: 12px; margin: -12px; scroll-padding: 12px; }
    /* a failed row's sub line already wraps; its usual tighter bottom edge must not fight the focus room */
    :host([state="failed"]) .sub:focus-within { margin-block-end: -12px; }
    /* Exact values, so their text is never cut (a box that can't wrap, a chip in a narrow id, is, at
       the column's edge: better than over the name): most of the gap is theirs too, and a value longer than that breaks
       anywhere. Each line is the name's (its face at line-height), with the mono text set in it at half
       that: low enough to add nothing to the line, so the baselines meet and a line is exactly a baseline
       in any pair of fonts; and not nothing, so a box of the app's that takes it never prints its
       lines over each other. */
    .id, .end { overflow-wrap: anywhere; font: var(--ma-weight-medium) var(--ma-size-control) / var(--ma-lh) var(--ma-sans); }
    /* Keep an exact id readable across its lines, rather than leaving its last character alone. */
    .id { word-break: break-all; text-wrap: pretty; }
    /* Once the action is on its own line, the facts below can use the row's full width. A progress
       word still occupies their end, so keep the narrower column when one is present. */
    :host([data-end-split]) .sub.wide { grid-column-end: -1; }
    .id slot { display: inline; font: var(--ma-weight) var(--ma-size-small) / var(--ma-h) var(--ma-mono); }
    /* the end slot's box takes no room of its own: its value or controls sit directly in .end, so
       several controls can form a wrapping line with a gap between them */
    .end slot { display: contents; font: var(--ma-weight) var(--ma-size-small) / var(--ma-h) var(--ma-mono); }
    /* an app's text with a whole line of its own sits a little over the line: the column's height is
       taken back to the half baseline (nearest, so real lines count and a rounding doesn't) */
    @supports (height: calc-size(auto, size)) { .id, .end { height: calc-size(auto, round(nearest, size, var(--ma-h))); } }
    ::slotted(:is(div, p):is([slot="id"], [slot="end"]):not([hidden])) { display: inline; margin: 0; }
    .id, .name, .end { margin-block-end: -.1px; }  /* a line, rounded up, must not stretch its track */
    /* a failure's reason is read in full: to the row's end, or to the word there. The margin keeps one
       line, rounded up, from stretching its track */
    :host([state="failed"]) { grid-template-rows: calc(var(--ma-h) / 2) minmax(var(--ma-lh), auto) minmax(var(--ma-h), auto) auto calc(var(--ma-h) / 2); }
    /* a progress word under the end may wrap onto another line: it gets room there, and only it */
    :host:has(.word) { grid-template-rows: calc(var(--ma-h) / 2) minmax(var(--ma-lh), auto) minmax(var(--ma-h), auto) auto calc(var(--ma-h) / 2); }
    :host([state="failed"]) .sub { white-space: normal; overflow-wrap: anywhere; margin-block-end: -.1px; }
    :host([state="failed"]) .sub.wide { grid-column-end: -1; }
    /* Progress is the rule: while it runs the rule fills from the content edge, so nothing is
       squeezed between the row's text and its rule and nothing moves when the form changes. */
    .bar { grid-column: 2 / -1; grid-row: 5; align-self: end; height: calc(var(--ma-h) / 3); background: var(--ma-rule); position: relative; overflow: hidden; z-index: 1; }
    :host([state="skipped"]) .name { color: var(--ma-fg-2); }
    :host([data-ssr-p]) { --p: attr(data-ssr-p type(<number>)); }
    .bar i { position: absolute; inset: 0; transform-origin: left; transform: scaleX(var(--p, 0)); background: var(--ma-live-text, var(--ma-live));
      transition: transform var(--ma-productive) var(--ma-productive-spatial), background-color var(--ma-expressive) var(--ma-expressive-effects); }
    /* estimate, past its usual time: the whole rule, in colour A */
    .bar[data-over] i { background: var(--ma-a-text); }
    /* steps: a segment per step, a gap of the page between them; done steps lit, the one under way
       faintly, the rest the rule's colour */
    .bar.steps { display: flex; gap: calc(var(--ma-r1) / 2); background: none; overflow: visible; }
    .bar.steps i { position: static; flex: 1; transform: none; background: var(--ma-rule); }
    .bar.steps i[data-s="done"] { background: var(--ma-live-text); }
    .bar.steps i[data-s="now"] { background: color-mix(in srgb, var(--ma-live-text) 40%, var(--ma-bg)); }
    /* held for a person: the done steps stay live; colour A only on the held step, hollow */
    .bar.held i[data-s="now"] { background: none; box-shadow: inset 0 0 0 1px var(--ma-a-text); }
    /* the word that goes with colour A on the rule, under the end, on the sub line */
    .word { grid-column: var(--ma-row-end); grid-row: 3; justify-self: end; min-width: 0; max-width: 100%; white-space: normal; overflow-wrap: anywhere; text-align: end; font: var(--ma-weight) var(--ma-size-micro) / var(--ma-h) var(--ma-mono); color: var(--ma-a-text); z-index: 1; }
    /* [mark]: the fill drawn by hand, on the rule: the renderer's pixels for the drawn part, none until they come */
    .stroke { grid-column: 2 / -1; grid-row: 5; align-self: end; justify-self: start; height: calc(var(--ma-h) / 3); z-index: 1;
      width: calc(var(--p, 0) * 100%); min-width: .6em; transition: width var(--ma-productive) var(--ma-productive-spatial);
      background: var(--mk-ink, none) 0 0 / 100% 100% no-repeat; }
    @media (forced-colors: active) {
      .bar, .bar i, .stroke { forced-color-adjust: none; }
      .stroke { color: CanvasText; }
      .bar, .bar.steps i { background: GrayText; }
      .bar i, .bar.steps i[data-s="done"] { background: CanvasText; }
      .bar.steps i[data-s="now"] { background: none; box-shadow: inset 0 0 0 1px CanvasText; }
    }
    /* small text, so half-baseline lines (a wrapped reason is not double-spaced), and half a baseline
       under it: one line takes a baseline, each more line half of one */
    .why { grid-column: var(--ma-row-wide); grid-row: 4; min-width: 0; overflow-wrap: anywhere; font: var(--ma-weight) var(--ma-size-micro) / var(--ma-h) var(--ma-mono); padding-bottom: var(--ma-h); color: var(--ma-fg); z-index: 1; }
    .why b { font-weight: inherit; color: var(--ma-a-text); }
    /* the moiré: beside the row, from the middle of the gutter to its right out to the page's edge
       (--ma-g and --ma-m come from .ma-grid), so half a gutter keeps it clear of the end text */
    ma-moire { inset: 0 calc((var(--ma-m, 0px) + var(--ma-g, var(--ma-r4))) * -1) 0 auto; width: calc(var(--ma-m, 0px) + var(--ma-g, var(--ma-r4)) / 2); }
    :host([state="failed"])::before {
      content: ""; position: absolute; left: calc(var(--ma-g, var(--ma-r4)) * -1); top: var(--ma-h); bottom: var(--ma-h);
      width: 3px; background: var(--ma-a-text);
    }
  `;
  declare state: MaState;
  declare progress: number;
  declare total: number | undefined;
  declare progressKind: MaProgressKind | undefined;
  declare mark: boolean | undefined;
  declare conflict: string | undefined;
  declare moire: 'beside' | 'off' | undefined;
  declare moirePattern: MaMoirePattern | undefined;
  /* the conflict has cleared and its moiré is fading */
  declare _leaving: boolean;
  declare href: string | undefined;
  /** draws the [mark] stroke (see src/core/ink-renderer.ts): unset, the page's renderer
      (setInkRenderer); null, none */
  declare renderer: MaInkRenderer | null | undefined;
  constructor() { super(); this.state = 'queued'; this.progress = 0; this._leaving = false; this.addEventListener('click', this.#go); this.addEventListener('keydown', e => { if (e.key === 'Enter') this.#go(e); }); }
  connectedCallback() { super.connectedCallback(); useInk(this); if (this.hasUpdated) this.requestUpdate(); }
  disconnectedCallback() { super.disconnectedCallback(); forgetInk(this); this.#inkDrop(); this.#ro?.disconnect(); this.#ro = undefined; this.#observed = null; this.#painted = undefined; this.#lineRo?.disconnect(); this.#lineRo = undefined; this.#lineName = null; this.#lineEnd = null; MaRow.#forgetFit(this); this.#markSplit(false); }
  inkChanged() { this.#inkFailed = false; this.requestUpdate(); if (this.renderRoot.querySelector('.stroke')) this.paint(); }
  /* Focus can scroll a clipped cell to a control beyond its ellipsis. Restore its start only
     when focus has actually left the cell, not between controls or while the tab is inactive. */
  #cellFocusOut = (event: FocusEvent) => {
    const cell = event.currentTarget as HTMLElement, from = event.target as Element;
    queueMicrotask(() => {
      if (!cell.matches(':focus-within') && (from.getRootNode() as Document | ShadowRoot).activeElement !== from) {
        cell.scrollLeft = 0;
        cell.removeAttribute('data-scrolled');
        if (cell.style.getPropertyValue('--ma-name-end-room')) cell.style.removeProperty('--ma-name-end-room');
      }
    });
  };
  /* A long name scrolls to a focused control past its ellipsis. After it scrolls in the inline
     direction, its inline-start focus room is over the id, so move that room to the inline end;
     bound the inline-end room to occupied end content on the same line; and keep the focused
     control and its ring whole in the clip box when the name is narrower than the control plus
     the ring on both sides. */
  #nameFocus = (event: FocusEvent) => { this.#nameSync(event.currentTarget as HTMLElement); };
  #nameScroll = (event: Event) => { this.#nameSync(event.currentTarget as HTMLElement); };
  #nameSync(cell: HTMLElement) {
    const focused = cell.matches(':focus-within');
    const rtl = getComputedStyle(cell).direction === 'rtl';
    const scrolled = focused && (rtl ? cell.scrollLeft < 0 : cell.scrollLeft > 0);
    cell.toggleAttribute('data-scrolled', scrolled);
    if (!focused) {
      if (cell.style.getPropertyValue('--ma-name-end-room')) cell.style.removeProperty('--ma-name-end-room');
      return;
    }
    const cs = getComputedStyle(cell), rect = cell.getBoundingClientRect();
    const contentLeft = rect.left + parseFloat(cs.paddingLeft), contentRight = rect.right - parseFloat(cs.paddingRight);
    const contentTop = rect.top + parseFloat(cs.paddingTop), contentBottom = rect.bottom - parseFloat(cs.paddingBottom);
    const end = this.renderRoot.querySelector<HTMLElement>('.end')?.getBoundingClientRect();
    let endRoom = 24;
    if (end && end.width > 0 && end.height > 0 && end.bottom > contentTop + .5 && end.top < contentBottom - .5) {
      const gap = rtl ? contentLeft - end.right : end.left - contentRight;
      endRoom = Math.max(0, Math.min(24, gap - 1));
    }
    const endValue = `${endRoom}px`;
    if (cell.style.getPropertyValue('--ma-name-end-room') !== endValue) cell.style.setProperty('--ma-name-end-room', endValue);
    const active = this.querySelector<HTMLElement>(':focus')
      ?? (document.activeElement instanceof HTMLElement && this.contains(document.activeElement) ? document.activeElement : null);
    if (!active) return;
    const clip = cell.getBoundingClientRect(), box = active.getBoundingClientRect();
    if (box.width < 1 || clip.width < box.width) return;
    const ring = 5.5, room = clip.width - box.width, margin = Math.min(ring, room / 2);
    const shift = box.left < clip.left + margin ? clip.left + margin - box.left
      : box.right > clip.right - margin ? clip.right - margin - box.right : 0;
    if (Math.abs(shift) >= .5) cell.scrollLeft -= shift;
  }
  /* [mark] is drawn by hand only while there is a renderer that has not failed; else it is the bar */
  #inkFailed = false;
  /* a [mark] stroke follows the page's theme */
  #theme = new ThemeController(this, () => { if (this.renderRoot.querySelector('.stroke')) this.paint(); });
  #dpr = new DprController(this, () => { if (this.renderRoot.querySelector('.stroke')) this.paint(); });
  #byHand() { return !!this.mark && !!rendererFor(this.renderer) && !this.#inkFailed; }
  /* a conflict that clears keeps its moiré until it has faded; one that comes back takes it back */
  willUpdate() {
    this._leaving = !this.#moireShown() && (this._leaving || this.#drawn);
    if (isServer) {
      if (this.href) { this.setAttribute('role', 'link'); this.setAttribute('tabindex', '0'); }
      else { this.removeAttribute('role'); this.removeAttribute('tabindex'); }
      this.setAttribute('data-ssr-p', String(this.#shown().f));
    }
  }
  #moireShown() { return !!this.conflict && this.moire !== 'off'; }
  #drawn = false;
  /* the reason last shown: it stays while the moiré fades, so the row closes up once, after */
  #reason: string | undefined;
  #gone = () => { this.#drawn = false; this._leaving = false; };
  updated(changed: PropertyValues<this>) {
    /* rows move when siblings come and go: re-place every conflict plane in this list */
    /* rows by class, not tag, so rows registered under other names (subclasses) are found too */
    if (changed.has('conflict') || changed.has('moire')) requestAnimationFrame(() => this.parentElement?.querySelectorAll('[conflict]').forEach(r => { if (r instanceof MaRow) r.renderRoot.querySelector<MaMoire>('ma-moire')?.place(); }));
    if (this.href) { this.setAttribute('role', 'link'); this.tabIndex = 0; } else { this.removeAttribute('role'); this.removeAttribute('tabindex'); }
    this.style.setProperty('--p', String(this.#shown().f));
    const stroke = this.isConnected ? this.renderRoot.querySelector('.stroke') : null;
    if (stroke) { if (this.#painted !== stroke.hasAttribute('data-over') || changed.has('renderer')) this.paint(); } else { this.#painted = undefined; this.#inkDrop(); }
    this.#observe(stroke as HTMLElement | null);
    if (!this.isConnected) { this.#lineRo?.disconnect(); this.#lineRo = undefined; this.#lineName = null; this.#lineEnd = null; MaRow.#forgetFit(this); this.#markSplit(false); return; }
    const name = this.renderRoot.querySelector<HTMLElement>('.name'), end = this.renderRoot.querySelector<HTMLElement>('.end');
    if (!this.#lineRo) this.#lineRo = new ResizeObserver(this.#lineMoved);
    if (this.#lineName !== name) { if (this.#lineName) this.#lineRo.unobserve(this.#lineName); this.#lineName = name; if (name) this.#lineRo.observe(name); }
    if (this.#lineEnd !== end) { if (this.#lineEnd) this.#lineRo.unobserve(this.#lineEnd); this.#lineEnd = end; if (end) this.#lineRo.observe(end); }
    MaRow.#scheduleFit(this);
  }
  /* the renderer's side: the mark asked for, a generation that drops late pixels, the request in flight */
  #ink?: { mark: InkMark; renderer: MaInkRenderer };
  #inkGen = 0;
  #inkFlight?: AbortController;
  #ro?: ResizeObserver;
  #observed: Element | null = null;
  #size = '';
  /* a renderer's pixels are for one size: the stroke growing or the row resizing asks again */
  #moving = false;
  /* a control in end and the name share a flex line; when the control wraps onto its own line under
     the name it takes its own height instead of hanging under the line */
  #lineRo?: ResizeObserver;
  #lineName: Element | null = null;
  #lineEnd: Element | null = null;
  /* rows fit in one frame: every row is measured first and the data-end-split writes come after, so
     mounting a list does not force a layout per row; a row with no end control reads nothing */
  static #fitRows = new Set<MaRow>();
  static #fitFrame = 0;
  static #scheduleFit(row: MaRow) {
    MaRow.#fitRows.add(row);
    if (MaRow.#fitFrame) return;
    MaRow.#fitFrame = requestAnimationFrame(() => {
      MaRow.#fitFrame = 0;
      const rows = [...MaRow.#fitRows];
      MaRow.#fitRows.clear();
      const split = rows.map(r => r.#wantsSplit());
      rows.forEach((r, i) => r.#markSplit(split[i]!));
    });
  }
  static #forgetFit(row: MaRow) {
    MaRow.#fitRows.delete(row);
    if (!MaRow.#fitRows.size && MaRow.#fitFrame) { cancelAnimationFrame(MaRow.#fitFrame); MaRow.#fitFrame = 0; }
  }
  /* the name changes width when the row or an end control does; measure the wrap on the next frame,
     after the observer's own delivery, so changing the wrapped style never feeds back into it */
  #lineMoved = () => {
    MaRow.#scheduleFit(this);
    const name = this.renderRoot.querySelector<HTMLElement>('.name');
    if (name?.matches(':focus-within')) this.#nameSync(name);
  };
  #markSplit(on: boolean) { if (on !== this.hasAttribute('data-end-split')) on ? this.setAttribute('data-end-split', '') : this.removeAttribute('data-end-split'); }
  #wantsSplit() {
    if (!this.isConnected || !this.querySelector(':scope > [slot="end"]')) return false;
    const q = (s: string) => this.renderRoot.querySelector<HTMLElement>(s);
    const line = q('.line'), name = q('.name'), end = q('.end');
    if (!line || !name || !end || getComputedStyle(line).display !== 'flex') return false;
    const nameTop = name.getBoundingClientRect().top + parseFloat(getComputedStyle(name).paddingTop);
    return end.getBoundingClientRect().top > nameTop + 1;
  }
  #observe(stroke: HTMLElement | null) {
    if (stroke === this.#observed) return;
    this.#ro?.disconnect(); this.#observed = stroke; this.#size = ''; this.#moving = false;
    if (!stroke) return;
    this.#ro ??= new ResizeObserver(() => {
      const r = this.#observed?.getBoundingClientRect(), size = r ? `${r.width.toFixed(1)}x${r.height.toFixed(1)}` : '';
      if (size === this.#size) return;
      const first = !this.#size; this.#size = size;
      if (!first && !this.#moving && rendererFor(this.renderer)) this.#inkPaint();
    });
    this.#ro.observe(stroke);
    /* while the stroke grows it is asked for once, when it comes to rest. The same stroke is observed
       again after a move, and these same functions are not added to it twice */
    stroke.addEventListener('transitionrun', this.#run);
    stroke.addEventListener('transitionend', this.#rest); stroke.addEventListener('transitioncancel', this.#rest);
  }
  #run = () => { this.#moving = true; };
  #rest = () => { if (!this.#moving) return; this.#moving = false; this.#size = ''; if (rendererFor(this.renderer)) this.#inkPaint(); };
  #inkDrop() {
    this.#inkGen++; this.#inkFlight?.abort(); this.#inkFlight = undefined;
    if (this.#ink) { try { this.#ink.renderer.release?.(this.#ink.mark); } catch { /* the renderer's own affair */ } this.#ink = undefined; }
  }
  /* the stroke through a renderer: one level stroke along the drawn part, in the colour ma would use */
  #inkPaint() {
    const stroke = this.renderRoot.querySelector<HTMLElement>('.stroke');
    this.#inkDrop();
    const renderer = rendererFor(this.renderer);
    const none = () => stroke?.style.removeProperty('--mk-ink');
    if (!stroke || !renderer) { none(); return; }
    const r = stroke.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) { none(); return; }
    const cs = getComputedStyle(this), over = stroke.hasAttribute('data-over'), forced = forcedColors();
    const colour = forced ? getComputedStyle(stroke).color : hexOf(cs.getPropertyValue(over ? '--ma-a-text' : '--ma-live-text').trim(), over ? '#c2006f' : '#8a6200');
    const s = levelStroke({ x: 0, y: 0, width: r.width, height: r.height }, 'progress', 0, .9);
    const mark: InkMark = {
      element: this, kind: 'progress', progress: this.#shown().f, tone: over ? 'overrun' : 'live', colour,
      surface: hexOf(cs.getPropertyValue('--ma-bg').trim(), '#ffffff'), strokes: [s], duration: s.duration,
      width: r.width, height: r.height, dpr: devicePixelRatio || 1, theme: themeOf(this),
      reducedMotion: motionCollapsed(this), forcedColors: forced, seed: hash('progress'),
    };
    this.#ink = { mark, renderer };
    const gen = this.#inkGen, flight = this.#inkFlight = new AbortController();
    const shown = (url: string | null) => {
      if (gen !== this.#inkGen) return;
      this.#inkFlight = undefined;
      if (url) stroke.style.setProperty('--mk-ink', url); else { this.#inkDrop(); none(); this.#inkFailed = true; this.requestUpdate(); }
    };
    const res = inkImage(renderer, mark, flight.signal);
    if (res instanceof Promise) res.then(shown); else shown(res);
  }
  #painted: boolean | undefined;
  /* the hand-drawn fill, through the renderer: given the live colour as text uses it (the dark form
     on light; colour A once an estimate overruns) rather than a highlighter's tint, so a stroke in
     it stands at 3:1 on the page in either theme. Asked again when the page's theme changes. */
  paint() {
    this.#painted = !!this.renderRoot.querySelector('.stroke[data-over]');
    this.#inkPaint();
  }
  /* progress as drawn and announced: how far (0..1 of the rule), its numbers, and its words */
  #shown(): { f: number; now: number; max: number; text: string; over: boolean; step: number; steps: number } {
    const kind = this.progressKind, raw = Number(this.progress) || 0;
    if (!kind || !['count', 'steps', 'estimate', 'held'].includes(kind)) {
      const now = Math.max(0, Math.min(100, raw));
      return { f: now / 100, now, max: 100, text: '', over: false, step: 0, steps: 0 };
    }
    const max = Number(this.total) > 0 ? Number(this.total) : 100, now = Math.max(0, Math.min(max, raw)), n = (v: number) => +v.toFixed(2);
    if (kind === 'estimate') {
      const over = raw > max;
      return { f: now / max, now: n(now), max, over, step: 0, steps: 0, text: over ? `overrun: ${n(raw)}, usually ${max}` : `${n(now)} of a usual ${max}` };
    }
    if (kind === 'count') return { f: now / max, now: n(now), max, over: false, step: 0, steps: 0, text: `${n(now)} of ${max}` };
    /* steps and held: whole steps, at most 48 segments */
    const steps = Math.min(48, Math.round(max)), step = Math.min(steps, Math.floor(now));
    const text = kind === 'held' ? `held for a person before step ${Math.min(steps, step + 1)} of ${steps}`
      : step >= steps ? `${steps} of ${steps} steps done` : `step ${step + 1} of ${steps}`;
    return { f: step / steps, now: step, max: steps, over: false, step, steps, text };
  }
  #go = (e: Event) => {
    if (!this.href || e.defaultPrevented || insideInteractive(e, this)) return;
    /* after the event has gone through every listener, so preventDefault() anywhere stops it */
    setTimeout(() => { if (!e.defaultPrevented && this.href) location.assign(this.href); });
  };
  render() {
    const kind = this.progressKind, held = kind === 'held', segmented = held || kind === 'steps';
    const shown = this.state === 'running' || held, p = this.#shown();
    const word = held ? 'held' : p.over ? 'overrun' : '';
    this.#drawn = this.#moireShown() || this._leaving;
    if (this.conflict) this.#reason = this.conflict; else if (!this._leaving) this.#reason = undefined;
    const aria = (cls: string, body: unknown) => html`<span class=${cls} part="progress" role="progressbar" aria-label="progress"
      aria-valuenow=${p.now} aria-valuemin="0" aria-valuemax=${p.max} aria-valuetext=${p.text || nothing} ?data-over=${p.over}>${body}</span>`;
    return html`
      ${this.#moireShown() || this._leaving ? html`<ma-moire part="moire" pattern=${this.moirePattern || nothing} ?leaving=${!this.#moireShown()} @ma-moire-gone=${this.#gone}></ma-moire>` : nothing}
      <ma-status part="state" state=${this.state}></ma-status>
      <span class="id" part="id"><slot name="id"></slot></span>
      <span class="line">
        <span class="name" part="name" @focusin=${this.#nameFocus} @focusout=${this.#cellFocusOut} @scroll=${this.#nameScroll}><slot @slotchange=${this.#lineMoved}></slot></span>
        <span class="end" part="end"><slot name="end" @slotchange=${this.#lineMoved}></slot></span>
      </span>
      <span class=${shown && word ? 'sub' : 'sub wide'} part="sub" @focusout=${this.#cellFocusOut}><slot name="sub"></slot></span>
      <span class="rule" part="rule" aria-hidden="true" ?hidden=${shown && (segmented || !this.#byHand())}></span>
      ${!shown ? nothing
        : segmented ? aria(`bar steps${held ? ' held' : ''}`, Array.from({ length: p.steps }, (_, k) =>
            html`<i part="progress-step" data-s=${k < p.step ? 'done' : k === p.step ? 'now' : 'todo'}></i>`))
        : this.#byHand() ? aria('stroke', nothing)
        : aria('bar', html`<i part="progress-fill"></i>`)}
      ${shown && word ? html`<span class="word" part="progress-word" aria-hidden="true">${word}</span>` : nothing}
      ${this.#reason ? html`<span class="why" part="conflict"><b part="conflict-word">conflict</b>: ${this.#reason}</span>` : nothing}`;
  }
}
