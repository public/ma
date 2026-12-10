import { LitElement, html, css } from 'lit';
import { base } from '../core/shared.js';

/**
 * <ma-button> — something you can act on. Squircle, --ma-control half-baselines tall (three, or
 * four where the pointer is a finger).
 * @cssprop --ma-control
 * @cssprop --ma-disabled-bg @cssprop --ma-disabled-fg @cssprop --ma-disabled-edge - how it looks disabled
 * @attr {"quiet"} variant
 * @attr {"button"|"submit"|"reset"} type
 * @attr disabled
 * @csspart control - the native button
 */
export class MaButton extends LitElement {
  static formAssociated = true;
  static shadowRootOptions = { ...LitElement.shadowRootOptions, delegatesFocus: true };
  static properties = {
    variant: { reflect: true },
    type: { reflect: true },
    disabled: { type: Boolean, reflect: true },
  };
  static styles = [base, css`
    :host { display: inline-flex; vertical-align: top; }
    button {
      display: inline-flex; align-items: center; justify-content: center; gap: var(--ma-r2);
      height: calc(var(--ma-h) * var(--ma-control)); padding: 0 var(--ma-r4); border: 0; margin: 0; cursor: pointer;
      font: var(--ma-weight-strong) var(--ma-size-label)/1 var(--ma-sans); white-space: nowrap;
      background: var(--ma-act-bg); color: var(--ma-act-fg);
      transition: background var(--ma-t2) var(--ma-glide), color var(--ma-t2), transform var(--ma-t1) var(--ma-glide);
    }
    button:hover:not(:disabled) { background: var(--ma-act-hover); }
    button:active:not(:disabled) { transform: scale(.97); }
    :host([variant="quiet"]) button { background: transparent; color: var(--ma-fg); box-shadow: inset 0 0 0 1.5px var(--ma-fg); }
    :host([variant="quiet"]) button:hover:not(:disabled) { background: color-mix(in srgb, var(--ma-b) 14%, transparent); }
    /* disabled, filled or quiet: no wash; a 3:1 edge and a 4.5:1 label, from tokens */
    :host([disabled]) button { background: var(--ma-disabled-bg); color: var(--ma-disabled-fg); box-shadow: inset 0 0 0 1.5px var(--ma-disabled-edge); cursor: not-allowed; }
  `];

  declare variant: 'quiet' | undefined;
  declare type: 'button' | 'submit' | 'reset';
  declare disabled: boolean;

  #internals = this.attachInternals();

  constructor() {
    super();
    this.type = 'button';
    this.disabled = false;
  }

  render() {
    return html`<button part="control" class="sq" ?disabled=${this.disabled} @click=${this.#click}><slot></slot></button>`;
  }

  #click() {
    const form = this.#internals.form;
    if (!form || this.disabled) return;
    if (this.type === 'submit') form.requestSubmit();
    else if (this.type === 'reset') form.reset();
  }
}
