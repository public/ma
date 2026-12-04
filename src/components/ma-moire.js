import { LitElement, html, css } from 'lit';

/**
 * <ma-moire> — two things in conflict. Two dot screens (colour A, live yellow) overlap; one turns
 * slowly so rosettes drift, for as long as the element is there. Fills its positioned parent.
 *
 * Every <ma-moire> under the same container draws the same plane, placed by the container
 * (the row's parent for <ma-row>, or the element's offsetParent), so conflicting rows read as one
 * continuous field. The turning screen is cut by one straight diagonal across that field.
 * @cssprop --ma-moire-angle - the diagonal's direction (default 120deg)
 * @cssprop --ma-moire-cut - where along it the cut falls (default 18%)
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
    }
    /* the plane: the container's box, wherever this element sits inside it */
    .plane {
      position: absolute; left: calc(var(--dx, 0px) * -1); top: calc(var(--dy, 0px) * -1);
      width: var(--cw, 100%); height: var(--ch, 100%);
      background: radial-gradient(circle, var(--cb) 1.2px, transparent 1.6px) 0 0 / 6px 6px;
    }
    .cut {
      position: absolute; inset: 0; overflow: hidden;
      -webkit-mask: linear-gradient(var(--ma-moire-angle, 120deg), transparent var(--ma-moire-cut, 18%), #000 var(--ma-moire-cut, 18%));
      mask: linear-gradient(var(--ma-moire-angle, 120deg), transparent var(--ma-moire-cut, 18%), #000 var(--ma-moire-cut, 18%));
    }
    /* the turning screen: a square large enough to cover the plane at any angle */
    .turn {
      position: absolute; left: 50%; top: 50%; width: var(--s, 300%); aspect-ratio: 1; translate: -50% -50%;
      background: radial-gradient(circle, var(--ca) 1.2px, transparent 1.6px) 0 0 / 6px 6px;
      rotate: var(--ma-moire-rot); animation: turn var(--ma-drift) ease-in-out infinite;
    }
    @keyframes turn { 0%, 100% { --ma-moire-rot: 15deg; } 50% { --ma-moire-rot: 30deg; } }
  `;
  #ro = new ResizeObserver(() => this.place());
  #container() {
    const host = this.getRootNode()?.host;
    return (host && host !== this ? host.parentElement : null) ?? this.offsetParent ?? this.parentElement;
  }
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute('aria-hidden', 'true');
    requestAnimationFrame(() => { const c = this.#container(); if (c) this.#ro.observe(c); this.place(); });
  }
  disconnectedCallback() { super.disconnectedCallback(); this.#ro.disconnect(); }
  /* call after the container's contents move (ResizeObserver covers size changes) */
  place() {
    const c = this.#container(); if (!c) return;
    const a = this.getBoundingClientRect(), b = c.getBoundingClientRect();
    const s = Math.hypot(b.width, b.height) * 1.2;
    for (const [k, v] of [['--dx', a.left - b.left], ['--dy', a.top - b.top], ['--cw', b.width], ['--ch', b.height], ['--s', s]]) this.style.setProperty(k, v + 'px');
  }
  render() { return html`<div class="plane"><div class="cut"><div class="turn"></div></div></div>`; }
}
