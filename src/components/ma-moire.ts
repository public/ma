import { LitElement, svg, css } from 'lit';

/**
 * <ma-moire> — two things in conflict, as a glimpse of something much larger.
 * Two dot screens (live yellow, colour A) overlap. The colour-A screen turns about a point far
 * outside the frame, so its slow sweep reads as a distant structure moving, and it ends at one
 * straight diagonal edge: you see the edge of something huge, not an infinite field.
 *
 * Every <ma-moire> under the same container (the row's list for <ma-row>, else its offsetParent)
 * draws the same field in the container's coordinates, so conflicting rows show one continuous
 * slice of it. Drawn as SVG patterns: only the visible area is painted, however far away the
 * centre is. One shared clock turns every instance in step.
 * @cssprop --ma-moire-angle - direction of the diagonal edge, in degrees (default 60)
 * @cssprop --ma-moire-reach - how far away the turning centre is, in container widths (default 2.5)
 * Speed: --ma-drift (one sweep there and back; reduced motion holds it still).
 */
const live = new Set<MaMoire>();
let timer: ReturnType<typeof setInterval> | null = null;
function tick() {
  const now = performance.now();
  for (const m of live) m.turn(now);
}
function watch(m: MaMoire) { live.add(m); timer ??= setInterval(tick, 100); }
function unwatch(m: MaMoire) { live.delete(m); if (!live.size) { clearInterval(timer!); timer = null; } }
const seconds = (v: string): number => (v = v.trim(), v.endsWith('ms') ? parseFloat(v) / 1000 : parseFloat(v) || 0);

export interface MoireGeometry { ox: number; oy: number; w: number; h: number; cx: number; cy: number; cut: string; aw: number; ah: number }

export class MaMoire extends LitElement {
  static properties = { _g: { state: true } };
  static styles = css`
    :host { position: absolute; inset: 0; overflow: hidden; pointer-events: none; opacity: .5; }
    svg { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
    .y { fill: color-mix(in srgb, var(--ma-live) 65%, transparent); }
    .a { fill: color-mix(in srgb, var(--ma-a-light) 85%, transparent); }
  `;
  declare _g: MoireGeometry | null;
  #ro = new ResizeObserver(() => this.place());
  #id = 'm' + Math.random().toString(36).slice(2, 8);
  constructor() { super(); this._g = null; }
  #container(): Element | null {
    const host = (this.getRootNode() as Node & { host?: Element })?.host;
    return (host && host !== this ? host.parentElement : null) ?? this.offsetParent ?? this.parentElement;
  }
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute('aria-hidden', 'true');
    requestAnimationFrame(() => { const c = this.#container(); if (c) this.#ro.observe(c); this.place(); });
    watch(this);
  }
  disconnectedCallback() { super.disconnectedCallback(); this.#ro.disconnect(); unwatch(this); }

  /* geometry in the container's coordinates; call after the container's contents move */
  place() {
    const c = this.#container(); if (!c) return;
    const a = this.getBoundingClientRect(), b = c.getBoundingClientRect(), cs = getComputedStyle(this);
    const reach = parseFloat(cs.getPropertyValue('--ma-moire-reach')) || 2.5;
    const angle = (parseFloat(cs.getPropertyValue('--ma-moire-angle')) || 60) * Math.PI / 180;
    const w = b.width, h = b.height;
    // the turning centre: far up and to the left, outside the frame
    const cx = -reach * w * .6, cy = -reach * w * .8;
    // the diagonal edge passes through the container's centre; keep the far side of it
    const mx = w / 2, my = h / 2, L = (w + h) * 4, dx = Math.cos(angle) * L, dy = Math.sin(angle) * L, nx = -Math.sin(angle) * L, ny = Math.cos(angle) * L;
    const cut = [[mx - dx, my - dy], [mx + dx, my + dy], [mx + dx + nx, my + dy + ny], [mx - dx + nx, my - dy + ny]].map(p => p.join(',')).join(' ');
    this._g = { ox: a.left - b.left, oy: a.top - b.top, w, h, cx, cy, cut, aw: a.width, ah: a.height };
    this.turn(performance.now());
  }

  /* the sweep: 15° to 35° and back over --ma-drift, from one shared clock */
  turn(now: number) {
    const p = this.renderRoot?.querySelector?.(`#${this.#id}-a`);
    if (!p || !this._g) return;
    const drift = seconds(getComputedStyle(this).getPropertyValue('--ma-drift'));
    const t = drift ? (now / 1000 % drift) / drift : 0;
    const deg = 25 - 10 * Math.cos(t * 2 * Math.PI);
    p.setAttribute('patternTransform', `rotate(${deg.toFixed(3)} ${this._g.cx} ${this._g.cy})`);
  }

  render() {
    const g = this._g; if (!g) return svg``;
    const id = this.#id;
    return svg`<svg aria-hidden="true">
      <defs>
        <pattern id="${id}-y" width="6" height="6" patternUnits="userSpaceOnUse"><circle class="y" cx="3" cy="3" r="1.3"/></pattern>
        <pattern id="${id}-a" width="6" height="6" patternUnits="userSpaceOnUse"><circle class="a" cx="3" cy="3" r="1.3"/></pattern>
        <clipPath id="${id}-c" clipPathUnits="userSpaceOnUse"><polygon points="${g.cut}"/></clipPath>
      </defs>
      <g transform="translate(${-g.ox} ${-g.oy})">
        <rect x="${g.ox}" y="${g.oy}" width="${g.aw}" height="${g.ah}" fill="url(#${id}-y)"/>
        <rect x="${g.ox}" y="${g.oy}" width="${g.aw}" height="${g.ah}" fill="url(#${id}-a)" clip-path="url(#${id}-c)"/>
      </g>
    </svg>`;
  }
}
