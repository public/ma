import { LitElement, html, css, nothing } from 'lit';
import '../elements/ma-status.js';
import '../elements/ma-moire.js';

/**
 * <ma-row> — one item in a list, laid on the page's own columns (put rows in a subgrid
 * container spanning the 12 columns, e.g. <div class="ma-sub" style="grid-column:2/-2">).
 * Exactly two baselines tall; a conflict adds exactly one.
 *   [status] [id] [name / sub]                      [end]
 *            ─── progress (while running) ───
 * A failure hangs a marker into the gutter: it breaks the grid because it is the thing to see.
 * @attr {"passed"|"failed"|"running"|"queued"} state
 * @attr progress - 0-100, shown while running
 * @attr conflict - why it clashes with another item; shows moiré over the row
 * @attr href - makes the row a link (add data-ma-door to carry it into the next room)
 * @slot - the name    @slot id    @slot sub    @slot end
 * @cssprop --ma-row-id @cssprop --ma-row-main @cssprop --ma-row-end @cssprop --ma-row-wide - column placement
 */
export class MaRow extends LitElement {
  static properties = {
    state: { reflect: true }, progress: { type: Number }, conflict: { reflect: true }, href: { reflect: true },
  };
  static styles = css`
    :host {
      grid-column: 1 / -1; display: grid; grid-template-columns: subgrid; position: relative;
      grid-template-rows: calc(var(--ma-h) / 2) var(--ma-lh) var(--ma-h) calc(var(--ma-h) / 2);
      grid-auto-rows: var(--ma-lh); align-items: baseline;
      box-shadow: inset 0 -1px var(--ma-rule); color: var(--ma-fg);
      transition: background var(--ma-t2) var(--ma-glide);
    }
    :host([href]) { cursor: pointer; }
    :host([href]:hover), :host([href]:focus-visible) { background: var(--ma-raised); outline: 0; }
    ma-status { grid-column: 1; grid-row: 2; align-self: center; justify-self: center; z-index: 1; }
    .id { grid-column: var(--ma-row-id); grid-row: 2; font: 400 .8125rem / var(--ma-lh) var(--ma-mono); color: var(--ma-fg-2); z-index: 1; }
    .name { grid-column: var(--ma-row-main); grid-row: 2; min-width: 0; font: 500 .9375rem / var(--ma-lh) var(--ma-sans); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; z-index: 1; }
    .sub { grid-column: var(--ma-row-main); grid-row: 3; font: 400 .764rem / var(--ma-h) var(--ma-mono); color: var(--ma-fg-2); z-index: 1; }
    .end { grid-column: var(--ma-row-end); grid-row: 2; justify-self: end; font: 400 .8125rem / var(--ma-lh) var(--ma-mono); color: var(--ma-fg-2); z-index: 1; }
    .bar { grid-column: var(--ma-row-wide); grid-row: 4; align-self: end; margin-bottom: 1px; height: 3px; background: var(--ma-rule); position: relative; overflow: hidden; }
    .bar i { position: absolute; inset: 0; transform-origin: left; transform: scaleX(var(--p, 0)); background: var(--ma-live); transition: transform var(--ma-t2) linear; }
    .why { grid-column: var(--ma-row-wide); grid-row: 5; font: 400 .764rem / var(--ma-lh) var(--ma-mono); color: var(--ma-a-text); z-index: 1; }
    :host([state="failed"])::before {
      content: ""; position: absolute; left: calc(var(--ma-g, var(--ma-r4)) * -1); top: var(--ma-h); bottom: var(--ma-h);
      width: 3px; background: var(--ma-a-text);
    }
  `;
  constructor() { super(); this.state = 'queued'; this.progress = 0; this.addEventListener('click', this.#go); this.addEventListener('keydown', e => { if (e.key === 'Enter') this.#go(); }); }
  updated(changed) {
    /* rows move when siblings come and go: re-place every conflict plane in this list */
    if (changed.has('conflict')) requestAnimationFrame(() => this.parentElement?.querySelectorAll('ma-row[conflict]').forEach(r => r.renderRoot.querySelector('ma-moire')?.place()));
    if (this.href) { this.setAttribute('role', 'link'); this.tabIndex = 0; } else { this.removeAttribute('role'); this.removeAttribute('tabindex'); }
    this.style.setProperty('--p', String(Math.max(0, Math.min(100, this.progress)) / 100));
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
      ${this.state === 'running' ? html`<span class="bar" role="progressbar" aria-valuenow=${this.progress} aria-valuemin="0" aria-valuemax="100" aria-label="progress"><i></i></span>` : nothing}
      ${this.conflict ? html`<span class="why">conflict: ${this.conflict}</span>` : nothing}`;
  }
}
