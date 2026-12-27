import { LitElement, html, css } from 'lit';
import { base } from '../core/shared.js';

/**
 * <ma-button> — something you can act on. Squircle, --ma-control half-baselines tall (three, or
 * four where the pointer is a finger).
 * Use the filled default for the one action the screen or section exists for, and variant="quiet"
 * for every other action: one filled button per decision, so the eye finds it first. Put it beside
 * the thing it acts on, not in a toolbar elsewhere. Its words name the action and its object
 * ("Rerun the failed jobs…"; an ellipsis when it asks something before acting). Going somewhere is
 * a link, not a button.
 * In a form it submits or resets as a native button does, and preventDefault() on the click stops it.
 * A label is one line. Set wrap where it may be longer than a phone is wide (one with a name in it).
 * @cssprop --ma-control
 * @cssprop --ma-disabled-bg @cssprop --ma-disabled-fg @cssprop --ma-disabled-edge - how it looks disabled
 * @attr {"quiet"} variant
 * @attr {"button"|"submit"|"reset"} type
 * @attr wrap - the label may wrap, as with .ma-wrap on a native button
 * @attr disabled - also disabled, without the attribute, inside a disabled fieldset
 * @attr name @attr value - with type="submit", sent with the form as name=value, as a native
 *   submit button's are. The submit event's submitter is null: a custom element cannot be one.
 * @csspart control - the native button
 */
export class MaButton extends LitElement {
  static formAssociated = true;
  static shadowRootOptions = { ...LitElement.shadowRootOptions, delegatesFocus: true };
  static properties = {
    variant: { reflect: true },
    type: { reflect: true },
    disabled: { type: Boolean, reflect: true },
    wrap: { type: Boolean, reflect: true },
    name: { reflect: true }, value: {},
    _formDisabled: { state: true },
  };
  static styles = [base, css`
    :host { display: inline-flex; vertical-align: top; }
    form { display: contents; }
    button {
      display: inline-flex; align-items: center; justify-content: center; gap: var(--ma-r2);
      height: calc(var(--ma-h) * var(--ma-control)); padding: 0 var(--ma-r4); border: 0; margin: 0; cursor: pointer;
      font: var(--ma-weight-strong) var(--ma-size-label)/1 var(--ma-sans); white-space: nowrap;
      background: var(--ma-act-bg); color: var(--ma-act-fg);
      transition: background var(--ma-t2) var(--ma-glide), color var(--ma-t2), transform var(--ma-t1) var(--ma-glide);
    }
    /* wrap: as .ma-wrap on a native button (styles/controls.css) */
    :host([wrap]) { min-width: 8rem; max-width: 100%; }
    :host([wrap]) button {
      flex: 1; min-width: 0; height: fit-content; min-height: calc(var(--ma-h) * var(--ma-control));
      padding-block: calc(var(--ma-lh) - 1em - round(down, var(--ma-lh) - 1em, 2px)); line-height: calc(1em + round(down, var(--ma-lh) - 1em, 2px));
      white-space: normal; overflow-wrap: anywhere;
    }
    @supports (height: calc-size(fit-content, size)) { :host([wrap]) button { height: calc-size(fit-content, round(up, size, var(--ma-h))); } }
    :host([wrap]) ::slotted(:is(svg, img)) { flex: none; }
    button:hover:not(:disabled) { background: var(--ma-act-hover); }
    button:active:not(:disabled) { transform: scale(.97); }
    :host([variant="quiet"]) button { background: transparent; color: var(--ma-fg); box-shadow: inset 0 0 0 1.5px var(--ma-fg); }
    :host([variant="quiet"]) button:hover:not(:disabled) { background: color-mix(in srgb, var(--ma-b) 14%, transparent); }
    /* disabled, filled or quiet: no wash; a 3:1 edge and a 4.5:1 label, from tokens */
    button:disabled { background: var(--ma-disabled-bg); color: var(--ma-disabled-fg); box-shadow: inset 0 0 0 1.5px var(--ma-disabled-edge); cursor: not-allowed; }
  `];

  declare variant: 'quiet' | undefined;
  declare type: 'button' | 'submit' | 'reset';
  declare disabled: boolean;
  declare wrap: boolean;
  declare name: string | undefined;
  declare value: string | undefined;
  /* disabled by a fieldset around it: kept apart from the attribute, which is the app's */
  declare _formDisabled: boolean;

  #internals = this.attachInternals();

  constructor() {
    super();
    this.type = 'button';
    this.disabled = false;
    this.wrap = false;
    this._formDisabled = false;
  }

  get form(): HTMLFormElement | null { return this.#internals.form; }
  formDisabledCallback(disabled: boolean) { this._formDisabled = disabled; }

  /* The native button has a form of its own, in here, so the browser says when to act: its submit and
     reset events come after every click listener, the page's included, and not at all once one has
     called preventDefault(). Neither event leaves the shadow root */
  render() {
    const type = this.type === 'submit' || this.type === 'reset' ? this.type : 'button';
    return html`<form @submit=${this.#submit} @reset=${this.#reset}><button part="control" class="sq" type=${type}
      ?disabled=${this.disabled || this._formDisabled}><slot></slot></button></form>`;
  }

  /* the form to act on, unless a click listener has just disabled this button */
  #owner() { return this.disabled || this._formDisabled ? null : this.#internals.form; }
  #submit(e: Event) {
    e.preventDefault();
    const form = this.#owner();
    if (!form) return;
    /* its name=value goes with this submission only, as a native submit button's does */
    if (this.name) this.#internals.setFormValue(this.value ?? '');
    try { form.requestSubmit(); } finally { this.#internals.setFormValue(null); }
  }
  #reset(e: Event) {
    e.preventDefault();
    this.#owner()?.reset();
  }
}
