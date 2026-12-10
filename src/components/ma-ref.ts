import { LitElement, html, css } from 'lit';

/**
 * <ma-ref for="n1">1</ma-ref> and <ma-note id="n1" n="1">…</ma-note> — a reference in the text
 * and its side note. Pointing at or focusing either gives both the same colour wash: these two are
 * one thing. Place notes beside their paragraph on the subgrid.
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
    return html`<a href="#${this.for}" aria-describedby=${this.for} @pointerenter=${this.#on} @pointerleave=${this.#off} @focus=${this.#on} @blur=${this.#off}><slot></slot></a>`;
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
  #refs() { return [...(this.getRootNode() as Node & Partial<ParentNode>).querySelectorAll?.(`ma-ref[for="${this.id}"]`) ?? []]; }
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute('role', 'note');
    this.addEventListener('pointerenter', () => lit(true, this, ...this.#refs()));
    this.addEventListener('pointerleave', () => lit(false, this, ...this.#refs()));
  }
  render() { return html`${this.n ? html`<b>${this.n}</b>` : ''}<slot></slot>`; }
}
