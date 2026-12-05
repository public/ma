import { LitElement, html, css, nothing } from 'lit';
import type { PropertyValues } from 'lit';
import '../elements/ma-status.js';
import '../elements/ma-moire.js';
import { strokes } from './ma-mark.js';

/**
 * <ma-row> — one item in a list, laid on the page's own columns (put rows in a subgrid
 * container spanning the 12 columns, e.g. <div class="ma-sub" style="grid-column:2/-2">).
 * Exactly two baselines tall; a conflict adds exactly one.
 *   [status] [id] [name / sub]                      [end]
 *            ─── progress (while running) ───
 * A failure hangs a marker into the gutter: it breaks the grid because it is the thing to see.
 * @attr {"passed"|"failed"|"running"|"queued"} state
 * @attr progress - 0-100, shown while running: the row's rule fills; with [mark], a hand-drawn
 *   highlighter stroke behind the name reaches as far as it has got (a deliberate organic moment
 *   repeated per running row: on a page of runs, progress is the thing to see)
 * @attr conflict - why it clashes with another item; shows moiré over the row
 * @attr href - makes the row a link (add data-ma-door to carry it into the next room)
 * @slot - the name    @slot id    @slot sub    @slot end
 * @cssprop --ma-row-id @cssprop --ma-row-main @cssprop --ma-row-end @cssprop --ma-row-wide - column placement
 */
export class MaRow extends LitElement {
  static properties = {
    state: { reflect: true }, progress: { type: Number }, mark: { type: Boolean, reflect: true }, conflict: { reflect: true }, href: { reflect: true },
  };
  static styles = css`
    :host {
      grid-column: 1 / -1; display: grid; grid-template-columns: subgrid; position: relative;
      grid-template-rows: calc(var(--ma-h) / 2) var(--ma-lh) var(--ma-h) calc(var(--ma-h) / 2);
      grid-auto-rows: var(--ma-lh); align-items: baseline;
      color: var(--ma-fg);
      transition: background var(--ma-t2) var(--ma-glide);
    }
    :host([href]) { cursor: pointer; }
    :host([href]:hover), :host([href]:focus-visible) { background: var(--ma-raised); outline: 0; }
    ma-status { grid-column: 1; grid-row: 2; align-self: center; justify-self: center; z-index: 1; }
    .id { grid-column: var(--ma-row-id); grid-row: 2; min-width: 0; overflow: hidden; white-space: nowrap; font: 400 .8125rem / var(--ma-lh) var(--ma-mono); color: var(--ma-fg-2); z-index: 1; }
    /* The rule runs from the content edge; the state mark hangs in the margin, outside it. */
    .rule { grid-column: 2 / -2; grid-row: 4; align-self: end; height: 1px; background: var(--ma-rule); }
    .name { grid-column: var(--ma-row-main); grid-row: 2; min-width: 0; font: 500 .9375rem / var(--ma-lh) var(--ma-sans); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; z-index: 1; }
    .sub { grid-column: var(--ma-row-main); grid-row: 3; min-width: 0; white-space: nowrap; overflow: clip; overflow-clip-margin: .25em; text-overflow: ellipsis; font: 400 .764rem / var(--ma-h) var(--ma-mono); color: var(--ma-fg-2); z-index: 1; }
    .end { grid-column: var(--ma-row-end); grid-row: 2; justify-self: end; font: 400 .8125rem / var(--ma-lh) var(--ma-mono); color: var(--ma-fg-2); z-index: 1; }
    /* While it runs, its progress is the rule: the rule fills from the content edge in the live
       colour, so nothing is squeezed between the row's text and its rule. */
    .bar { grid-column: 2 / -2; grid-row: 4; align-self: end; height: 4px; background: var(--ma-rule); position: relative; overflow: hidden; z-index: 1; }
    :host([state="running"]) .rule { visibility: hidden; }
    /* [mark]: progress as ma-mark's stroke, in the live colour, in the low band behind the name. */
    .stroke { grid-column: var(--ma-row-main); grid-row: 2; align-self: stretch; justify-self: start; z-index: 0;
      width: calc(var(--p, 0) * 100%); min-width: .6em; transition: width var(--ma-t2) var(--ma-glide);
      background-image: var(--mk-l), var(--mk-r), var(--mk-b); background-repeat: no-repeat;
      background-size: .3em 46%, .3em 46%, calc(100% - .5em) 46%; background-position: 0 84%, 100% 84%, 50% 84%; mix-blend-mode: var(--ma-mark-blend, multiply); opacity: var(--ma-mark-opacity, 1); }
    :host([mark][state="running"]) .rule { visibility: visible; }
    .bar i { position: absolute; inset: 0; transform-origin: left; transform: scaleX(var(--p, 0)); background: var(--ma-live-text, var(--ma-live)); transition: transform var(--ma-t2) linear; }
    .why { grid-column: var(--ma-row-wide); grid-row: 5; font: 400 .764rem / var(--ma-lh) var(--ma-mono); color: var(--ma-a-text); z-index: 1; }
    :host([state="failed"])::before {
      content: ""; position: absolute; left: calc(var(--ma-g, var(--ma-r4)) * -1); top: var(--ma-h); bottom: var(--ma-h);
      width: 3px; background: var(--ma-a-text);
    }
  `;
  declare state: 'passed' | 'failed' | 'running' | 'queued';
  declare progress: number;
  declare mark: boolean | undefined;
  declare conflict: string | undefined;
  declare href: string | undefined;
  constructor() { super(); this.state = 'queued'; this.progress = 0; this.addEventListener('click', this.#go); this.addEventListener('keydown', e => { if (e.key === 'Enter') this.#go(); }); }
  updated(changed: PropertyValues<this>) {
    /* rows move when siblings come and go: re-place every conflict plane in this list */
    if (changed.has('conflict')) requestAnimationFrame(() => this.parentElement?.querySelectorAll<MaRow>('ma-row[conflict]').forEach(r => r.renderRoot.querySelector('ma-moire')?.place()));
    if (this.href) { this.setAttribute('role', 'link'); this.tabIndex = 0; } else { this.removeAttribute('role'); this.removeAttribute('tabindex'); }
    this.style.setProperty('--p', String(Math.max(0, Math.min(100, this.progress)) / 100));
    if (this.mark && this.state === 'running' && !this.style.getPropertyValue('--mk-b')) {
      const v = strokes(getComputedStyle(this).getPropertyValue('--ma-live').trim() || '#ffd23f', false);
      for (const k of ['b', 'l', 'r'] as const) this.style.setProperty('--mk-' + k, v[k]);
    }
  }
  #go = () => { if (this.href) location.assign(this.href); };
  render() {
    return html`
      ${this.conflict ? html`<ma-moire></ma-moire>` : nothing}
      <ma-status state=${this.state}></ma-status>
      <span class="id"><slot name="id"></slot></span>
      <span class="name"><slot></slot></span>
      <span class="sub"><slot name="sub"></slot></span>
      <span class="end"><slot name="end"></slot></span>
      <span class="rule" aria-hidden="true"></span>
      ${this.state === 'running' && this.mark ? html`<span class="stroke" role="progressbar" aria-valuenow=${this.progress} aria-valuemin="0" aria-valuemax="100" aria-label="progress"></span>` : nothing}
      ${this.state === 'running' && !this.mark ? html`<span class="bar" role="progressbar" aria-valuenow=${this.progress} aria-valuemin="0" aria-valuemax="100" aria-label="progress"><i></i></span>` : nothing}
      ${this.conflict ? html`<span class="why">conflict: ${this.conflict}</span>` : nothing}`;
  }
}
