import { LitElement, html, css, isServer, unsafeCSS } from 'lit';

/**
 * <ma-headline> — a display heading on whole baselines.
 *   size 1 (default) and size 2 read --ma-display-N-size and --ma-display-N-lines (by default
 *   2.618rem on two baselines; on wide screens 6.854rem on four, and 4.236rem on three).
 * break: on wide screens it starts at column 1 while text starts at column 4 — the page's one
 * deliberate break, because this is the point. organic: a band of grain behind it, fading out
 * above and below — the page's one organic moment. Use each once per page.
 * Compose: <ma-headline break organic><ma-mix organic>Build less. <ma-mark>…</ma-mark></ma-mix></ma-headline>
 * @attr level - heading level for assistive tech (default 1)
 * @attr {"1"|"2"} size @attr break @attr organic
 * @cssprop --ma-display-weight @cssprop --ma-display-1-size @cssprop --ma-display-1-lines @cssprop --ma-display-1-spacing @cssprop --ma-display-2-size
 * @cssprop --ma-display-2-lines @cssprop --ma-display-2-spacing @cssprop --ma-break-column - where [break] sits as a child of .ma-grid (layout.css;
 *   the content columns, 2 / 12 on wide screens)    @cssprop --ma-mark-blend - the grain's blend
 */
const grain = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 .4 0 0 0 0 .4 0 0 0 0 .42 0 0 0 .28 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>`).replace(/%2523/g, '%23')}")`;

export class MaHeadline extends LitElement {
  static properties = { level: { type: Number }, size: { reflect: true }, break: { type: Boolean, reflect: true }, organic: { type: Boolean, reflect: true } };
  static styles = css`
    :host {
      display: block; position: relative;
      font: var(--ma-display-weight) var(--ma-display-1-size) / calc(var(--ma-lh) * var(--ma-display-1-lines)) var(--ma-serif);
      letter-spacing: var(--ma-display-1-spacing); text-wrap: balance;
    }
    :host([data-ssr-grain]) { --grain: ${unsafeCSS(grain)}; }
    :host([organic])::before {
      content: ""; position: absolute; pointer-events: none; opacity: .4;
      /* inked into a light page; laid over a dark one, where multiply would leave no trace */
      mix-blend-mode: var(--ma-mark-blend, multiply);
      /* Off the window's left edge (overflow that way never scrolls) and cut short of the right
         at a deliberate edge: a glimpse of a band larger than the page, not a box filled, and no
         sideways scroll. */
      inset: calc(var(--ma-lh) * -2) 6% calc(var(--ma-lh) * -1.5) -100vw;
      background-image: var(--grain);
      -webkit-mask: linear-gradient(transparent, #000 30%, #000 70%, transparent); mask: linear-gradient(transparent, #000 30%, #000 70%, transparent);
    }
    :host([size="2"]) { font-size: var(--ma-display-2-size); line-height: calc(var(--ma-lh) * var(--ma-display-2-lines)); letter-spacing: var(--ma-display-2-spacing); }
  `;
  declare level: number;
  declare size: '1' | '2';
  declare break: boolean;
  declare organic: boolean;
  constructor() { super(); this.level = 1; this.size = '1'; this.break = false; this.organic = false; }
  willUpdate() {
    if (isServer) {
      this.setAttribute('role', 'heading');
      this.setAttribute('aria-level', String(this.level));
      this.toggleAttribute('data-ma-break', this.break);
      this.toggleAttribute('data-ssr-grain', this.organic);
    }
  }
  updated() {
    this.setAttribute('role', 'heading');
    this.setAttribute('aria-level', String(this.level));
    this.toggleAttribute('data-ma-break', this.break);
    this.style.setProperty('--grain', this.organic ? grain : 'none');
  }
  render() { return html`<slot></slot>`; }
}
