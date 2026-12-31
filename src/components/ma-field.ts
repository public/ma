import { LitElement, html, css } from 'lit';
import { live } from 'lit/directives/live.js';
import { ifDefined } from 'lit/directives/if-defined.js';
import { base } from '../core/shared.js';
import { SettleController } from '../core/settle.js';
import { MaButton } from './ma-button.js';

/* the input types Enter leaves to the control itself */
const ownEnter = ['button', 'submit', 'reset', 'file', 'color', 'image'];
/* HTML's "fields that block implicit submission" */
const blocking = ['text', 'search', 'url', 'tel', 'email', 'password', 'date', 'month', 'week', 'time', 'datetime-local', 'number'];

function isSubmitButton(el: Element) {
  if (el instanceof HTMLButtonElement || el instanceof HTMLInputElement) return el.type === 'submit' || el.type === 'image';
  return el instanceof MaButton && el.type === 'submit';
}

/**
 * <ma-field> — a labelled text input that takes part in its form. Four half-baselines plus the
 * control (--ma-control: three, or four for a finger): the label line, the control, and a message line that is always there, so a message
 * appearing never moves anything below it. A refusal jolts the control and says why.
 * @attr label @attr name @attr placeholder @attr type
 * @attr value - the initial value, which a form reset returns to (the value property is the current one)
 * @attr required @attr pattern - native validation
 * @attr disabled - not editable, not submitted, not validated (a disabled fieldset does the same)
 * @attr message-missing @attr message-mismatch - what to say for each refusal
 * @attr refused - set while a refusal shows (reflected; refuse() sets it, typing clears it)
 * @attr data-jolt - set for the length of the refusal's shake
 * @fires ma-refused - { detail: { message } }
 * @fires input - the input's own event, once per change (it crosses the shadow root)
 * @fires change - re-dispatched from the input, whose own change event stays in the shadow root
 * Enter submits the form as in a native input; preventDefault() on keydown stops it.
 * A refusal is said in the field's message line, so the browser's own validation bubble is not
 * shown; a field that is its form's first refused control takes focus. The browser still focuses the
 * first refused native control, so one after the field takes focus from it on a submit.
 * @csspart label @csspart input @csspart message
 * @cssprop --ma-control - the control's height in half-baselines    @cssprop --ma-a-text - a refusal's colour
 * @cssprop --ma-t4 @cssprop --ma-settle - the jolt    @cssprop --ma-disabled-bg @cssprop --ma-disabled-fg @cssprop --ma-disabled-edge
 */
export class MaField extends LitElement {
  static formAssociated = true;
  static shadowRootOptions = { ...LitElement.shadowRootOptions, delegatesFocus: true };
  static properties = {
    label: {}, name: { reflect: true }, value: {}, placeholder: {}, type: {},
    required: { type: Boolean, reflect: true }, pattern: {}, disabled: { type: Boolean, reflect: true }, _formDisabled: { state: true },
    messageMissing: { attribute: 'message-missing' }, messageMismatch: { attribute: 'message-mismatch' },
    message: { state: true }, refused: { type: Boolean, reflect: true },
  };
  static styles = [base, css`
    :host { display: block; }
    label { display: grid; grid-template-columns: 100%; font: var(--ma-weight-medium) var(--ma-size-micro) / var(--ma-lh) var(--ma-sans); color: var(--ma-fg-2); letter-spacing: .02em; }
    input {
      height: calc(var(--ma-h) * var(--ma-control)); margin: 0; padding: 0 var(--ma-r3); border: 0; outline: 0;
      background: var(--ma-raised); color: var(--ma-fg); box-shadow: inset 0 0 0 1px var(--ma-rule);
      font: var(--ma-weight) var(--ma-size-control) / 1 var(--ma-mono); letter-spacing: 0;
      transition: box-shadow var(--ma-t2) var(--ma-glide);
    }
    input:focus { box-shadow: inset 0 0 0 1.5px var(--ma-fg-2); }
    :host([refused]) input { box-shadow: inset 0 0 0 1.5px var(--ma-a-text); }
    :host([data-jolt]) input { animation: jolt var(--ma-t4) var(--ma-settle); }
    @keyframes jolt { 18% { translate: -4px 0; } 36% { translate: 3px 0; } 54% { translate: -2px 0; } 72% { translate: 1px 0; } }
    .msg { margin: 0; min-height: var(--ma-lh); font: var(--ma-weight) var(--ma-size-small) / var(--ma-lh) var(--ma-mono); color: var(--ma-fg-2); }
    :host([refused]) .msg { color: var(--ma-a-text); }
    input:disabled { background: var(--ma-disabled-bg); color: var(--ma-disabled-fg); box-shadow: inset 0 0 0 1px var(--ma-disabled-edge); cursor: not-allowed; }
    @media (forced-colors: active) {
      input { border: 1px solid FieldText; }
      input:disabled { border-color: GrayText; }
      input:focus-visible { outline: 2px solid Highlight; outline-offset: 3px; }
    }
  `];

  declare label: string;
  declare name: string | undefined;
  declare value: string;
  declare placeholder: string;
  declare type: string;
  declare required: boolean;
  declare disabled: boolean;
  /* disabled by a fieldset or form around it: kept apart from the attribute, which is the app's */
  declare _formDisabled: boolean;
  declare pattern: string | undefined;
  declare messageMissing: string | undefined;
  declare messageMismatch: string | undefined;
  declare message: string;
  declare refused: boolean;

  #internals = this.attachInternals();
  #settle = new SettleController(this);
  constructor() {
    super();
    Object.assign(this, { label: '', value: '', placeholder: '', type: 'text', required: false, disabled: false, _formDisabled: false, message: '', refused: false });
    this.addEventListener('invalid', e => {
      /* the message line says why: no browser bubble beside it */
      e.preventDefault();
      /* focus first, so that an app's ma-refused listener has the last word on where it goes */
      this.#focusIfFirst();
      this.refuse(this.#reason());
    });
  }
  get form(): HTMLFormElement | null { return this.#internals.form; }
  get validity(): ValidityState { return this.#internals.validity; }
  get willValidate(): boolean { return this.#internals.willValidate; }
  get validationMessage(): string { return this.#internals.validationMessage; }
  checkValidity(): boolean { return this.#internals.checkValidity(); }
  /** checks the value and, if it is refused, says why in the message line */
  reportValidity(): boolean { return this.#internals.reportValidity(); }
  /* takes focus if this is the form's first refused control, ma's or the browser's. Read from
     validity, which fires nothing: checkValidity() would fire 'invalid' again, on this field too */
  #focusIfFirst() {
    const form = this.form;
    if (!form) { this.focus(); return; }
    const refused = [...form.elements].filter(el => {
      const c = el as Partial<HTMLInputElement>;
      return c.willValidate && c.validity?.valid === false;
    });
    if (refused[0] !== this) return;
    this.focus();
  }
  #input(): HTMLInputElement | null { return this.renderRoot?.querySelector('input'); }

  #reason(): string {
    const v = this.#input()?.validity;
    if (v?.valueMissing) return this.messageMissing || `${this.label || 'This'} is needed`;
    if (v?.patternMismatch || v?.typeMismatch) return this.messageMismatch || `“${this.value}” is not valid here`;
    return this.#input()?.validationMessage || 'Not accepted';
  }
  #sync() {
    const input = this.#input();
    if (!input) return;
    this.#internals.setFormValue(this.value);
    if (input.validity.valid) this.#internals.setValidity({});
    else this.#internals.setValidity(input.validity, this.#reason(), input);
  }
  updated() { this.#sync(); }
  formResetCallback() { this.value = this.getAttribute('value') ?? ''; this.#clear(); }
  formDisabledCallback(disabled: boolean) { this._formDisabled = disabled; }
  /* the attribute goes on or off before render(), not by Lit's reflection after it: it calls
     formDisabledCallback, and a change to _formDisabled made while reflecting is lost, which left the
     input disabled for good */
  willUpdate(changed: Map<string, unknown>) { if (changed.has('disabled')) this.toggleAttribute('disabled', !!this.disabled); }

  /** refuse the current value (also for server-side refusals) */
  refuse(message: string) {
    this.message = message; this.refused = true;
    this.#settle.jolt();
    this.dispatchEvent(new CustomEvent('ma-refused', { detail: { message }, bubbles: true, composed: true }));
  }
  #clear() { this.message = ''; this.refused = false; }
  /* The input is in the shadow root, outside the form, so the browser submits nothing on Enter. This
     does what it would: on keypress, its own moment for that, which never fires once a keydown listener
     anywhere has called preventDefault(), nor while an input method composes */
  #onKeypress(e: KeyboardEvent) {
    const form = this.form, input = e.target as HTMLInputElement;
    if (!form || !e.isTrusted || e.isComposing || e.defaultPrevented || e.charCode !== 13 || ownEnter.includes(input.type)) return;
    /* the form's first submit button in tree order, with its own disabled, name, value and formnovalidate */
    const button = [...(form.getRootNode() as Document | ShadowRoot | Element).querySelectorAll('*')]
      .find(el => isSubmitButton(el) && (el as HTMLButtonElement).form === form);
    if (button) {
      if (button.matches(':disabled')) return;
      if (button instanceof MaButton) button.shadowRoot?.querySelector('button')?.click();
      else (button as HTMLElement).click();
      return;
    }
    if (!blocking.includes(input.type)) return;
    const fields = [...form.elements].filter(el => {
      const type = el instanceof MaField ? el.#input()?.type : el instanceof HTMLInputElement ? el.type : undefined;
      return type !== undefined && blocking.includes(type);
    });
    if (fields.length === 1) form.requestSubmit();
  }
  /* the input's own input event already crosses the shadow root (it is composed); change does not */
  #onInput(e: Event) { this.value = (e.target as HTMLInputElement).value; if (this.refused) this.#clear(); }
  #onChange() { this.dispatchEvent(new Event('change', { bubbles: true })); }

  render() {
    return html`<label part="label">${this.label}<input part="input" class="sq"
        .type=${this.type} .value=${live(this.value)} placeholder=${this.placeholder}
        ?required=${this.required} ?disabled=${this.disabled || this._formDisabled} pattern=${ifDefined(this.pattern || undefined)} name=${ifDefined(this.name || undefined)}
        aria-invalid=${this.refused ? 'true' : 'false'} aria-describedby="msg"
        @input=${this.#onInput} @change=${this.#onChange} @keypress=${this.#onKeypress}></label>
      <p class="msg" id="msg" part="message" role="status" aria-live="polite">${this.message}</p>`;
  }
}
