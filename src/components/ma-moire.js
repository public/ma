import { LitElement, css } from 'lit';

/**
 * <ma-moire> — two things in conflict. Two dot screens (colour A, live yellow) overlap; one turns
 * slowly so rosettes drift, for as long as the element is there. Fills its positioned parent.
 * Speed: --ma-drift (reduced motion stops it).
 */
if (window.CSS?.registerProperty) {
  try { CSS.registerProperty({ name: '--ma-moire-rot', syntax: '<angle>', inherits: false, initialValue: '15deg' }); } catch { /* already registered */ }
}
export class MaMoire extends LitElement {
  static styles = css`
    :host {
      position: absolute; inset: 0; overflow: hidden; pointer-events: none; opacity: .45;
      --ca: color-mix(in srgb, var(--ma-a-light) 80%, transparent);
      --cb: color-mix(in srgb, var(--ma-live) 65%, transparent);
      background: radial-gradient(circle, var(--cb) 1.2px, transparent 1.6px) 0 0 / 6px 6px;
    }
    :host::before {
      content: ""; position: absolute; inset: -60%;
      background: radial-gradient(circle, var(--ca) 1.2px, transparent 1.6px) 0 0 / 6px 6px;
      rotate: var(--ma-moire-rot); animation: turn var(--ma-drift) ease-in-out infinite;
    }
    @keyframes turn { 0%, 100% { --ma-moire-rot: 15deg; } 50% { --ma-moire-rot: 30deg; } }
  `;
  connectedCallback() { super.connectedCallback(); this.setAttribute('aria-hidden', 'true'); }
}
customElements.define('ma-moire', MaMoire);
