import { LitElement, html, css, unsafeCSS, isServer } from 'lit';
import { coverage } from '../core/noise.js';
import { MaMark } from './ma-mark.js';
import { SettleController } from '../core/settle.js';

/**
 * <ma-mix> — display type printed as two colour layers that multiply where they overlap.
 * Settled: the layers coincide and read as one mixed colour. Unsettled: they sit apart.
 * Only for display sizes (1.618rem and up); on dark surfaces it is plain text.
 * @attr unsettled - layers apart; it moves through SettleController (as --ma-off), so a controller
 *   of the app's own on the same element and the attribute agree
 * @attr organic - uneven coverage; use once per page, on the thing that matters most
 * @cssprop --ma-a @cssprop --ma-b - the two layers' colours    @cssprop --ma-off - how far apart they sit
 * @cssprop --ma-mix-layers @cssprop --ma-mix-src - layers shown (light) or plain text (dark)    @cssprop --ma-t3 @cssprop --ma-settle - how they move
 */
export class MaMix extends LitElement {
  static properties = {
    unsettled: { type: Boolean, reflect: true },
    organic: { type: Boolean, reflect: true },
    _nodes: { state: true },
  };
  static styles = css`
    :host { display: inline-block; position: relative; --ma-off: 0px; }
    :host([data-ssr-plain]) { --ma-mix-src: currentColor; --ma-mix-layers: none; }
    :host([unsettled]) { --ma-off: 3px; }
    .src { color: var(--ma-mix-src); }
    .layer {
      display: var(--ma-mix-layers); position: absolute; inset: 0; pointer-events: none; user-select: none;
      mix-blend-mode: multiply; white-space: inherit;
      transition: translate var(--ma-t3) var(--ma-settle);
    }
    .a { color: var(--ma-a); translate: calc(var(--ma-off) * -1) calc(var(--ma-off) * -.35); }
    .b { color: var(--ma-b); translate: var(--ma-off) calc(var(--ma-off) * .35); }
    :host([organic]) .a { -webkit-mask: ${unsafeCSS(coverage(3))}; mask: ${unsafeCSS(coverage(3))}; }
    :host([organic]) .b { -webkit-mask: ${unsafeCSS(coverage(11))}; mask: ${unsafeCSS(coverage(11))}; }
  `;

  declare unsettled: boolean;
  declare organic: boolean;
  declare _nodes: Node[][];

  #settle = new SettleController(this);
  #observer?: MutationObserver;
  #deferRead = false;
  #readDone = false;
  constructor() { super(); this.unsettled = false; this.organic = false; this._nodes = [[], []]; }
  connectedCallback() {
    /* a declarative shadow root arrives with empty copies: hydrate that first frame before copying,
       so server and client render the same markup; then the copies fill and the plain source hides */
    const declarative = !this.hasUpdated && !!this.shadowRoot;
    super.connectedCallback();
    if (declarative) this.#deferRead = true;
    else this.#read();
    (this.#observer ??= new MutationObserver(() => this.#read())).observe(this, { childList: true, characterData: true, subtree: true });
  }
  disconnectedCallback() { super.disconnectedCallback(); this.#observer?.disconnect(); }
  willUpdate() { if (isServer) this.setAttribute('data-ssr-plain', ''); }
  updated(changed: Map<string, unknown>) {
    if (changed.has('unsettled')) { if (this.unsettled) this.#settle.unsettle(); else this.#settle.settle(); }
    if (this.#deferRead) { this.#deferRead = false; queueMicrotask(() => this.#read()); return; }
    if (this.#readDone && this.hasAttribute('data-ssr-plain')) this.removeAttribute('data-ssr-plain');
  }
  /* each layer gets its own copy of the content (italics and all); a highlighter in a copy is bare,
     so the stroke is drawn once, behind the source */
  #copy(): Node[] {
    return [...this.childNodes].map(n => {
      const c = n.cloneNode(true);
      if (c.nodeType === 1) [c as Element, ...(c as Element).querySelectorAll('*')].forEach(e => { if (e instanceof MaMark) e.setAttribute('bare', ''); e.removeAttribute?.('id'); });
      return c;
    });
  }
  #read() { this._nodes = [this.#copy(), this.#copy()]; this.#readDone = true; }

  render() {
    return html`<span class="src"><slot></slot></span><span class="layer a" aria-hidden="true">${this._nodes[0]}</span><span class="layer b" aria-hidden="true">${this._nodes[1]}</span>`;
  }
}
