import { LitElement, html, css, isServer } from 'lit';
import { ifDefined } from 'lit/directives/if-defined.js';

/**
 * <ma-ref for="n1">1</ma-ref> and <ma-note id="n1" n="1">…</ma-note> — a reference in the text
 * and its side note. Pointing at or focusing either gives both the same colour wash: these two are
 * one thing. Place notes beside their paragraph on the subgrid. A ref and its note find each other
 * by id and class, so either can be registered under another tag (a subclass).
 * @cssprop --ma-b @cssprop --ma-b-text - the pair's tint and the reference's colour    @cssprop --ma-t2 @cssprop --ma-glide - the tint's fade
 */
const lit = (on: boolean, ...els: (Element | null | undefined)[]) => els.forEach(e => e?.toggleAttribute('lit', on));

export class MaRef extends LitElement {
  static properties = { for: { reflect: true } };
  static styles = css`
    :host { display: inline; }
    a {
      font: var(--ma-weight-strong) var(--ma-size-micro) / 1 var(--ma-sans); vertical-align: super; text-decoration: none; color: var(--ma-b-text);
      padding: 0 .15em; border-radius: 3px; transition: background var(--ma-t2) var(--ma-glide);
    }
    :host([lit]) a { background: color-mix(in srgb, var(--ma-b) 18%, transparent); color: var(--ma-fg); }
    a:focus-visible { outline: 2px solid var(--ma-focus); outline-offset: 2px; }
  `;
  declare for: string | undefined;
  #note() { return this.for ? (this.getRootNode() as Node & Partial<NonElementParentNode>).getElementById?.(this.for) : null; }
  #on = () => lit(true, this, this.#note());
  #off = () => lit(false, this, this.#note());
  render() {
    return html`<a href=${ifDefined(this.for ? `#${this.for}` : undefined)} aria-describedby=${ifDefined(this.for || undefined)} @pointerenter=${this.#on} @pointerleave=${this.#off} @focus=${this.#on} @blur=${this.#off}><slot></slot></a>`;
  }
}

export class MaNote extends LitElement {
  static properties = { n: {} };
  static styles = css`
    :host {
      display: block; padding: 0 var(--ma-r2) 0 var(--ma-r3); box-shadow: inset 2px 0 var(--ma-b);
      font: var(--ma-weight) var(--ma-size-small) / var(--ma-lh) var(--ma-sans); color: var(--ma-fg-2);
      transition: background var(--ma-t2) var(--ma-glide), color var(--ma-t2);
    }
    :host([lit]) { background: color-mix(in srgb, var(--ma-b) 18%, transparent); color: var(--ma-fg); }
    b { font: var(--ma-weight-strong) var(--ma-size-micro) / 1 var(--ma-sans); color: var(--ma-b-text); margin-right: .3em; }
  `;
  declare n: string | undefined;
  #refs(): Element[] {
    if (!this.id) return [];
    const all = (this.getRootNode() as Node & Partial<ParentNode>).querySelectorAll?.(`[for="${CSS.escape(this.id)}"]`) ?? [];
    return [...all].filter(r => r instanceof MaRef);
  }
  constructor() {
    super();
    /* once, in the constructor: listeners on the host itself survive being moved */
    const on = () => lit(true, this, ...this.#refs()), off = () => lit(false, this, ...this.#refs());
    this.addEventListener('pointerenter', on); this.addEventListener('pointerleave', off);
    /* focus inside the note (a link in it) lights the pair, as focus on the ref does */
    this.addEventListener('focusin', on); this.addEventListener('focusout', off);
  }
  willUpdate() { if (isServer) this.setAttribute('role', 'note'); }
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute('role', 'note');
  }
  render() { return html`${this.n ? html`<b>${this.n}</b>` : ''}<slot></slot>`; }
}
