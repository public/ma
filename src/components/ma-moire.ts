import { LitElement, html, css, isServer } from 'lit';
import type { PropertyValues } from 'lit';
import { hexOf } from './ma-mark.js';
import { ThemeController } from '../core/theme.js';

/** The screens ma-moire can lay over each other. */
export type MaMoirePattern = 'dots' | 'lines' | 'rings';

/**
 * <ma-moire> — two things in conflict, as interference between two fine screens: one in the live
 * colour, one in colour A. When the conflict starts the second screen turns (dots, lines) or shifts
 * (rings) once, a few degrees or pixels, and the interference forms; then it holds still. When the
 * conflict ends (the leaving attribute) it fades out.
 *
 * Safe form: low contrast (the two screens together stay under 2:1 on the page); the screens'
 * pitch (4 CSS px, about 10 cycles per degree at 60 cm) and the fringes between them (about 64 px,
 * about 0.6 cycles per degree) are both kept away from the 1.5-7 cycles per degree that make
 * patterns uncomfortable to look at. It is drawn per device pixel from a band-limited profile (no
 * detail finer than the pixels can hold), so a turned screen does not beat against the pixel grid
 * at 1x the way a crisp dot screen does.
 *
 * One field: every <ma-moire> under the same container (for one in a shadow root, the shadow host's
 * parent, e.g. <ma-row>'s list; else its offsetParent) draws one field in the container's
 * coordinates, spanning all of them, with its top and bottom ends cut on a slant (half a baseline).
 * So two conflicting rows show one field beside both, open beside each and closed between them.
 * @attr {"dots"|"lines"|"rings"} pattern - the screens (default dots)
 * @attr leaving - the conflict has ended: fade out, then fire ma-moire-gone
 * @fires ma-moire-gone - (not composed) once the fade after leaving has finished
 * @cssprop --ma-moire-angle - the direction of the lines pattern, in degrees (default 60)
 * Reads --ma-live, --ma-a-light, --ma-bg; --ma-expressive with --ma-expressive-spatial (the turn)
 * and --ma-expressive-effects (the fades); --ma-h (the cut ends).
 */

/* the safe form, in CSS px (a CSS px is an angle: about 1/40 of a degree at 60 cm) */
export const MOIRE = {
  /** the screens' period: ~9.9 cycles per degree */
  pitch: 4,
  /** the interference's period: ~0.62 cycles per degree */
  fringe: 64,
  /** the two screens' peak, where they coincide, against the page */
  contrast: 1.8,
} as const;
const TURN = 2 * Math.asin(MOIRE.pitch / (2 * MOIRE.fringe));   // the rotation that puts the fringes `fringe` apart

const seconds = (v: string): number => (v = v.trim(), v.endsWith('ms') ? parseFloat(v) / 1000 : parseFloat(v) || 0);
const channels = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const lin = (v: number) => (v /= 255, v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
const lum = (c: number[]) => .2126 * lin(c[0]) + .7152 * lin(c[1]) + .0722 * lin(c[2]);
const ratio = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };

/* A pulse a little under half the period wide, as a cosine series cut at k harmonics and smoothed
   (Lanczos), scaled to 0..1: as sharp as the pixels allow, and no sharper. */
const profiles = new Map<number, (t: number) => number>();
function profile(k: number): (t: number) => number {
  if (profiles.has(k)) return profiles.get(k)!;
  const duty = .45, a = Array.from({ length: k }, (_, i) => { const n = i + 1, s = n / (k + 1); return 2 / (n * Math.PI) * Math.sin(n * Math.PI * duty) * Math.sin(Math.PI * s) / (Math.PI * s); });
  const raw = (t: number) => a.reduce((sum, c, i) => sum + c * Math.cos(2 * Math.PI * (i + 1) * t), duty);
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < 256; i++) { const v = raw(i / 256); lo = Math.min(lo, v); hi = Math.max(hi, v); }
  const table = Float32Array.from({ length: 257 }, (_, i) => (raw(i / 256) - lo) / (hi - lo));
  const fn = (t: number) => { t = (t % 1 + 1) % 1 * 256; const i = t | 0; return table[i] + (table[i + 1] - table[i]) * (t - i); };
  profiles.set(k, fn);
  return fn;
}

/* the instances that share one field: every ma-moire under one container */
interface Field { members: Set<MaMoire>; k: number; turning: boolean; centre: [number, number] | null; formed: Promise<void> }
const fields = new Map<Element, Field>();

export class MaMoire extends LitElement {
  static properties = { pattern: { reflect: true }, leaving: { type: Boolean, reflect: true } };
  static styles = css`
    :host { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
    :host(:not(:defined)) { opacity: 0; }
    canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; }
    .h { position: absolute; visibility: hidden; height: var(--ma-h); width: 0; }
    @media (forced-colors: active) { :host { display: none; } }
  `;
  declare pattern: MaMoirePattern | undefined;
  declare leaving: boolean | undefined;
  #ro?: ResizeObserver;
  #theme = new ThemeController(this, () => this.paint());
  #container: Element | null = null;
  #shown = false;
  #fadeAnim: Animation | null = null;
  #geometry: { x: number; y: number; w: number; h: number; fx: number; fy: number; fw: number; fh: number; cut: number } | null = null;

  /** where this instance sits in its field, in the container's coordinates (CSS px): its own box
   *  (x, y, w, h), the field's (fx, fy, fw, fh), the cut ends' drop, the turn's centre, and how far
   *  the turn has got (k, 0 to 1); null before it is placed */
  get geometry() { const g = this.#geometry, f = this.#field(); return g && f ? { ...g, centre: f.centre, k: f.k } : null; }
  /** resolves once the field this instance is in has formed (its turn is done) */
  get formed(): Promise<void> { return this.#field()?.formed ?? Promise.resolve(); }

  #findContainer(): Element | null {
    const host = (this.getRootNode() as Node & { host?: Element })?.host;
    return (host && host !== this ? host.parentElement : null) ?? this.offsetParent ?? this.parentElement;
  }
  #field(): Field | undefined { return this.#container ? fields.get(this.#container) : undefined; }

  willUpdate() { if (isServer) this.setAttribute('aria-hidden', 'true'); }
  connectedCallback() {
    super.connectedCallback();
    this.setAttribute('aria-hidden', 'true');
    /* hidden until the first frame places it, so it never shows unplaced */
    if (!this.#shown) this.style.opacity = '0';
    requestAnimationFrame(() => {
      if (!this.isConnected || this.#container) return;
      const c = this.#container = this.#findContainer(); if (!c) return;
      let f = fields.get(c);
      if (!f) { f = { members: new Set(), k: 0, turning: false, centre: null, formed: Promise.resolve() }; fields.set(c, f); }
      f.members.add(this);
      (this.#ro ??= new ResizeObserver(() => this.place())).observe(c);
      f.members.forEach(m => m.place());
      if (!this.#shown) { this.#shown = true; this.style.opacity = ''; if (!this.leaving) this.#fade(0, 1); }
      if (!f.turning && f.k === 0) this.#turn(f);
    });
  }
  disconnectedCallback() {
    super.disconnectedCallback(); this.#ro?.disconnect();
    const c = this.#container, f = this.#field(); this.#container = null;
    if (c && f) { f.members.delete(this); if (!f.members.size) fields.delete(c); else requestAnimationFrame(() => f.members.forEach(m => m.place())); }
  }
  updated(changed: PropertyValues<this>) {
    if (changed.has('pattern') && changed.get('pattern') !== undefined) this.#field()?.members.forEach(m => m.place());
    if (changed.has('leaving') && (this.leaving || changed.get('leaving'))) {
      if (this.leaving) this.#fade(1, 0).then(ok => { if (ok) this.dispatchEvent(new CustomEvent('ma-moire-gone')); });
      else this.#fade(0, 1);
    }
  }

  /** redraw in the page's colours now (called when the page's theme changes) */
  paint() { this.draw(); }
  #token(name: string) { return getComputedStyle(this).getPropertyValue(name).trim(); }
  /* opacity only, by the expressive effects tokens: a conflict starting or ending is rare. A fade
     that replaces another starts from where that one had got to. */
  #fade(from: number, to: number): Promise<boolean> {
    const now = this.#fadeAnim ? Number(getComputedStyle(this).opacity) : from;
    this.#fadeAnim?.cancel();
    const a = this.#fadeAnim = this.animate([{ opacity: now }, { opacity: to }], {
      duration: seconds(this.#token('--ma-expressive')) * 1000 || 1, easing: this.#token('--ma-expressive-effects') || 'ease', fill: 'forwards' });
    return a.finished.then(() => {
      /* faded in: nothing is left running; faded out: it holds at 0 until it is removed */
      if (to === 1 && this.#fadeAnim === a) { a.cancel(); this.#fadeAnim = null; }
      return true;
    }, () => false);
  }

  /* The onset: the second screen turns (or shifts) from on top of the first to its place, once per
     field, by the expressive spatial tokens, redrawn every frame while it moves; then still. */
  #turn(f: Field) {
    f.turning = true;
    const timing = new Animation(new KeyframeEffect(null, null, {
      duration: seconds(this.#token('--ma-expressive')) * 1000 || 1, easing: this.#token('--ma-expressive-spatial') || 'ease', fill: 'forwards' }));
    f.formed = new Promise(done => {
      const step = () => {
        const end = timing.playState === 'finished' || !f.members.size;
        f.k = end ? 1 : Number(timing.effect!.getComputedTiming().progress ?? 0);
        f.members.forEach(m => m.draw());
        if (end) { f.turning = false; done(); } else requestAnimationFrame(step);
      };
      timing.play(); requestAnimationFrame(step);
    });
  }

  /** Recompute where this instance sits in its field, then redraw. Call it after the container's
   *  contents move (ma-row does when a conflict comes or goes). */
  place() {
    const c = this.#container, f = this.#field(); if (!c || !f || !this.isConnected) return;
    const b = c.getBoundingClientRect(), boxes = [...f.members].filter(m => m.isConnected).map(m => m.getBoundingClientRect());
    const a = this.getBoundingClientRect();
    const fx = Math.min(...boxes.map(r => r.left)) - b.left, fy = Math.min(...boxes.map(r => r.top)) - b.top;
    const fw = Math.max(...boxes.map(r => r.right)) - b.left - fx, fh = Math.max(...boxes.map(r => r.bottom)) - b.top - fy;
    /* the turn's centre stays where the field first formed, so a row joining or leaving later does
       not make the pattern jump */
    f.centre ??= [fx + fw / 2, fy + fh / 2];
    const cut = Math.min(fh / 3, this.renderRoot.querySelector('.h')?.getBoundingClientRect().height || 13);
    this.#geometry = { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height, fx, fy, fw, fh, cut };
    const canvas = this.renderRoot.querySelector('canvas'), dpr = window.devicePixelRatio || 1;
    if (canvas) { canvas.width = Math.max(1, Math.round(a.width * dpr)); canvas.height = Math.max(1, Math.round(a.height * dpr)); }
    this.draw();
  }

  /** Draw this instance's slice of the field as it is now. */
  draw() {
    const g = this.#geometry, f = this.#field(), canvas = this.renderRoot.querySelector('canvas');
    if (!g || !f || !canvas || !f.centre || !g.w || !g.h) return;
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    const W = canvas.width, H = canvas.height, sx = g.w / W, sy = g.h / H, dpr = 1 / Math.max(sx, sy);
    const cs = getComputedStyle(this);
    const Ly = channels(hexOf(cs.getPropertyValue('--ma-live').trim(), '#ffd23f')), La = channels(hexOf(cs.getPropertyValue('--ma-a-light').trim(), '#ff7cc8'));
    const bg = channels(hexOf(cs.getPropertyValue('--ma-bg').trim(), '#fafaf7'));
    /* each screen's strength: where both peak together they reach `contrast` against the page */
    let lo = 0, hi = .5;
    for (let i = 0; i < 20; i++) { const m = (lo + hi) / 2; if (ratio(bg.map((v, j) => v * (1 - 2 * m) + (Ly[j] + La[j]) * m), bg) > MOIRE.contrast) hi = m; else lo = m; }
    const s = lo, P = MOIRE.pitch;
    const kind: MaMoirePattern = this.pattern === 'lines' || this.pattern === 'rings' ? this.pattern : 'dots';
    /* as many harmonics as the device pixels hold (Nyquist, with a margin); dots reach √2 times
       their pitch's frequency on the diagonal */
    const K = Math.max(1, Math.floor(.45 * dpr * P / (kind === 'dots' ? Math.SQRT2 : 1)));
    const pr = profile(K), k = f.k, [cx, cy] = f.centre;
    const given = parseFloat(cs.getPropertyValue('--ma-moire-angle')), ang = (Number.isFinite(given) ? given : 60) * Math.PI / 180, la = Math.cos(ang), lb = Math.sin(ang);
    const t = TURN * k, ct = Math.cos(t), st = Math.sin(t);
    /* rings: centred far to the left of the field; the second centre moves down until the fringes
       across the field are `fringe` apart */
    const R = Math.max(g.fw, g.fh) * 3, rx = g.fx - R, shift = P * R / MOIRE.fringe * k;
    const screen = (X: number, Y: number, second: boolean): number => {
      if (kind === 'rings') { const dx = X - rx, dy = Y - cy - (second ? shift : 0); return pr(Math.sqrt(dx * dx + dy * dy) / P); }
      let u = X - cx, v = Y - cy;
      if (second) { const u2 = u * ct + v * st; v = -u * st + v * ct; u = u2; }
      return kind === 'lines' ? pr((u * la + v * lb) / P) : pr(u / P) * pr(v / P);
    };
    const img = ctx.createImageData(W, H), d = img.data;
    for (let j = 0; j < H; j++) {
      const Y = g.y + (j + .5) * sy;
      for (let i = 0; i < W; i++) {
        const X = g.x + (i + .5) * sx;
        /* the cut ends: the top rises and the bottom falls toward the right, by `cut`, antialiased */
        const u = (X - g.fx) / g.fw, top = g.fy + g.cut * (1 - u), bottom = g.fy + g.fh - g.cut * u;
        const cover = Math.max(0, Math.min(1, (Y - top) / sy + .5)) * Math.max(0, Math.min(1, (bottom - Y) / sy + .5));
        if (!cover) continue;
        const a1 = s * screen(X, Y, false) * cover, a2 = s * screen(X, Y, true) * cover, al = a1 + a2, o = (j * W + i) * 4;
        if (al <= 0) continue;
        /* the screens add (no products), so the only fine detail is each screen's own */
        d[o] = (Ly[0] * a1 + La[0] * a2) / al; d[o + 1] = (Ly[1] * a1 + La[1] * a2) / al; d[o + 2] = (Ly[2] * a1 + La[2] * a2) / al; d[o + 3] = al * 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  render() { return html`<canvas></canvas><i class="h"></i>`; }
}
