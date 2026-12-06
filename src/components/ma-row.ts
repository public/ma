import { LitElement, html, css, nothing } from 'lit';
import type { PropertyValues } from 'lit';
import '../elements/ma-status.js';
import '../elements/ma-moire.js';
import { strokes } from './ma-mark.js';
import type { MaState } from './ma-status.js';

/**
 * <ma-row> — one item in a list, laid on the page's own columns (put rows in a subgrid
 * container spanning the 12 columns, e.g. <div class="ma-sub" style="grid-column:2/-2">).
 * Two baselines tall; a conflict adds one baseline per line of its reason (one, where it fits).
 *   [state] [id] [name / sub]                       [end]
 *           ─── rule; progress fills it (while running) ───
 * A failure hangs a marker into the gutter: it breaks the grid because it is the thing to see.
 * @attr {"passed"|"failed"|"running"|"queued"|"needs-you"|"skipped"} state - drawn by ma-status; a skipped
 *   row's name is dimmed, as it never ran
 * @attr progress - 0-100 (clamped), shown while running: the row's rule fills
 * @attr mark - show progress as ma-mark's hand-drawn highlighter stroke behind the name instead,
 *   reaching as far as it has got (a deliberate organic moment repeated per running row: on a page
 *   of runs, progress is the thing to see)
 * @attr conflict - why it clashes with another item; shows moiré and the reason
 * @attr {"over"|"beside"|"off"} moire - where the conflict's moiré goes: over the whole row (the
 *   default), beside it in the gutter and margin to its left (clear of its text), or nowhere (the
 *   reason still shows)
 * @attr href - makes the row a link (add data-ma-door to carry it into the next room)
 * @slot - the name    @slot id    @slot sub    @slot end
 * @csspart state - the ma-status    @csspart id    @csspart name    @csspart sub    @csspart end
 * @csspart rule - the line under the row    @csspart progress - the bar (or, with mark, the stroke)
 * @csspart progress-fill - the bar's filled part    @csspart conflict - the reason line
 * @csspart moire - the ma-moire
 * @cssprop --ma-row-id @cssprop --ma-row-main @cssprop --ma-row-end @cssprop --ma-row-wide - column placement
 */
export class MaRow extends LitElement {
  static properties = {
    state: { reflect: true }, progress: { type: Number }, mark: { type: Boolean, reflect: true }, conflict: { reflect: true },
    moire: { reflect: true }, href: { reflect: true },
  };
  static styles = css`
    :host {
      grid-column: 1 / -1; display: grid; grid-template-columns: subgrid; position: relative;
      grid-template-rows: calc(var(--ma-h) / 2) var(--ma-lh) var(--ma-h) calc(var(--ma-h) / 2);
      /* the conflict line: whole baselines, as many as its reason needs */
      grid-auto-rows: auto; align-items: baseline;
      color: var(--ma-fg);
      transition: background var(--ma-t2) var(--ma-glide);
    }
    :host([href]) { cursor: pointer; }
    :host([href]:hover), :host([href]:focus-visible) { background: var(--ma-raised); outline: 0; }
    ma-status { grid-column: 1; grid-row: 2; align-self: center; justify-self: center; z-index: 1; }
    .id { grid-column: var(--ma-row-id); grid-row: 2; min-width: 0; overflow: hidden; white-space: nowrap; font: 400 .8125rem / var(--ma-lh) var(--ma-mono); color: var(--ma-fg-2); z-index: 1; }
    /* The rule runs from the content edge to the row's end, under the end text; the state mark
       hangs outside it, in the first column. */
    .rule { grid-column: 2 / -1; grid-row: 4; align-self: end; height: 1px; background: var(--ma-rule); }
    .name { grid-column: var(--ma-row-main); grid-row: 2; min-width: 0; font: 500 .9375rem / var(--ma-lh) var(--ma-sans); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; z-index: 1; }
    .sub { grid-column: var(--ma-row-main); grid-row: 3; min-width: 0; white-space: nowrap; overflow: clip; overflow-clip-margin: .25em; text-overflow: ellipsis; font: 400 .764rem / var(--ma-h) var(--ma-mono); color: var(--ma-fg-2); z-index: 1; }
    .end { grid-column: var(--ma-row-end); grid-row: 2; justify-self: end; font: 400 .8125rem / var(--ma-lh) var(--ma-mono); color: var(--ma-fg-2); z-index: 1; }
    /* While it runs, its progress is the rule: the rule fills from the content edge in the live
       colour, so nothing is squeezed between the row's text and its rule. */
    .bar { grid-column: 2 / -1; grid-row: 4; align-self: end; height: 4px; background: var(--ma-rule); position: relative; overflow: hidden; z-index: 1; }
    :host([state="running"]) .rule { visibility: hidden; }
    :host([state="skipped"]) .name { color: var(--ma-fg-2); }
    /* [mark]: progress as ma-mark's stroke, in the live colour, in the low band behind the name. */
    .stroke { grid-column: var(--ma-row-main); grid-row: 2; align-self: stretch; justify-self: start; z-index: 0;
      width: calc(var(--p, 0) * 100%); min-width: .6em; transition: width var(--ma-t2) var(--ma-glide);
      background-image: var(--mk-l), var(--mk-r), var(--mk-b); background-repeat: no-repeat;
      background-size: .3em 46%, .3em 46%, calc(100% - .5em) 46%; background-position: 0 84%, 100% 84%, 50% 84%; mix-blend-mode: var(--ma-mark-blend, multiply); opacity: var(--ma-mark-opacity, 1); }
    :host([mark][state="running"]) .rule { visibility: visible; }
    .bar i { position: absolute; inset: 0; transform-origin: left; transform: scaleX(var(--p, 0)); background: var(--ma-live-text, var(--ma-live)); transition: transform var(--ma-t2) linear; }
    .why { grid-column: var(--ma-row-wide); grid-row: 5; min-width: 0; overflow-wrap: anywhere; font: 400 .764rem / var(--ma-lh) var(--ma-mono); color: var(--ma-a-text); z-index: 1; }
    /* [moire="beside"]: the moiré leaves the row's text and fills the gutter and margin to its left
       (--ma-m and --ma-g come from .ma-grid), where the failure marker hangs too */
    :host([moire="beside"]) ma-moire { inset: 0 auto 0 calc((var(--ma-m, 0px) + var(--ma-g, var(--ma-r4))) * -1); width: calc(var(--ma-m, 0px) + var(--ma-g, var(--ma-r4))); }
    :host([state="failed"])::before {
      content: ""; position: absolute; left: calc(var(--ma-g, var(--ma-r4)) * -1); top: var(--ma-h); bottom: var(--ma-h);
      width: 3px; background: var(--ma-a-text);
    }
  `;
  declare state: MaState;
  declare progress: number;
  declare mark: boolean | undefined;
  declare conflict: string | undefined;
  declare moire: 'over' | 'beside' | 'off' | undefined;
  declare href: string | undefined;
  constructor() { super(); this.state = 'queued'; this.progress = 0; this.addEventListener('click', this.#go); this.addEventListener('keydown', e => { if (e.key === 'Enter') this.#go(); }); }
  updated(changed: PropertyValues<this>) {
    /* rows move when siblings come and go: re-place every conflict plane in this list */
    if (changed.has('conflict') || changed.has('moire')) requestAnimationFrame(() => this.parentElement?.querySelectorAll<MaRow>('ma-row[conflict]').forEach(r => r.renderRoot.querySelector('ma-moire')?.place()));
    if (this.href) { this.setAttribute('role', 'link'); this.tabIndex = 0; } else { this.removeAttribute('role'); this.removeAttribute('tabindex'); }
    this.style.setProperty('--p', String(this.#progress() / 100));
    if (this.mark && this.state === 'running' && !this.style.getPropertyValue('--mk-b')) {
      const v = strokes(getComputedStyle(this).getPropertyValue('--ma-live').trim() || '#ffd23f', false);
      for (const k of ['b', 'l', 'r'] as const) this.style.setProperty('--mk-' + k, v[k]);
    }
  }
  /* progress as shown and announced: a number from 0 to 100 */
  #progress() { return Math.max(0, Math.min(100, Number(this.progress) || 0)); }
  #go = () => { if (this.href) location.assign(this.href); };
  render() {
    const p = this.#progress();
    return html`
      ${this.conflict && this.moire !== 'off' ? html`<ma-moire part="moire"></ma-moire>` : nothing}
      <ma-status part="state" state=${this.state}></ma-status>
      <span class="id" part="id"><slot name="id"></slot></span>
      <span class="name" part="name"><slot></slot></span>
      <span class="sub" part="sub"><slot name="sub"></slot></span>
      <span class="end" part="end"><slot name="end"></slot></span>
      <span class="rule" part="rule" aria-hidden="true"></span>
      ${this.state === 'running' && this.mark ? html`<span class="stroke" part="progress" role="progressbar" aria-valuenow=${p} aria-valuemin="0" aria-valuemax="100" aria-label="progress"></span>` : nothing}
      ${this.state === 'running' && !this.mark ? html`<span class="bar" part="progress" role="progressbar" aria-valuenow=${p} aria-valuemin="0" aria-valuemax="100" aria-label="progress"><i part="progress-fill"></i></span>` : nothing}
      ${this.conflict ? html`<span class="why" part="conflict">conflict: ${this.conflict}</span>` : nothing}`;
  }
}
