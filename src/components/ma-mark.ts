import { LitElement, html, css } from 'lit';

/**
 * <ma-mark> — a hand-drawn highlighter stroke behind text: wandering edges, faint streaks, rounded
 * ends that slant with italic text. An organic moment: once per page, at the claim that matters.
 * The stroke is drawn in colour A, lightened, at --ma-mark-opacity: the colour is mixed toward the
 * surface (--ma-bg) rather than made see-through, so the pieces stay opaque and never darken where
 * they overlap. On dark that keeps the band faint enough for light text to read over it.
 * @attr bare - same box, no stroke (ma-mix uses it in its colour layers)
 * @attr seed - a whole number that gives this mark its own edges and streaks (default 0); the same
 *   seed always draws the same stroke
 * @cssprop --ma-a - the stroke's colour    @cssprop --ma-mark-opacity - its strength (1 on light)
 * @cssprop --ma-bg - the surface it is mixed toward    @cssprop --ma-mark-blend - its blend mode
 */
export interface Strokes { b: string; l: string; r: string }
export interface StrokeOptions {
  /** a whole number: each gives the stroke its own edges and streaks; 0 (the default) is ma's own */
  seed?: number;
  /** how strong the stroke is, from 0 to 1 (default 1): the colour is mixed toward `surface` */
  opacity?: number;
  /** the colour under the stroke, #rrggbb (default #ffffff); its streaks are drawn in it too */
  surface?: string;
  /** how far the colour is lightened toward white first, from 0 to 1 (default .34, a highlighter's
   *  tint behind text); 0 draws it in the colour itself, as a mark that stands alone needs */
  tint?: number;
}
const cache = new Map<string, Strokes>();
const channels = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const toHex = (v: number[]) => '#' + v.map(n => Math.round(n).toString(16).padStart(2, '0')).join('');
/* a small seeded generator (mulberry32): the same seed gives the same numbers */
function random(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/* move a path's y coordinates by up to 3 units, so each seed wanders differently */
function wander(d: string, next: () => number): string {
  let n = 0;
  return d.replace(/-?\d+(\.\d+)?/g, v => (n++ % 2 ? String(Math.min(98, Math.max(2, Math.round(+v + (next() - .5) * 6)))) : v));
}
/* The stroke's three pieces (body, left and right ends) as CSS images, in a colour (#rrggbb)
   lightened toward white; ma-row draws progress with them too. Deterministic, and cached by every
   input, so a page of marks with different seeds draws each once. */
export function strokes(hex: string, italic: boolean, { seed = 0, opacity = 1, surface = '#ffffff', tint = .34 }: StrokeOptions = {}): Strokes {
  const key = [hex, italic, seed, opacity, surface, tint].join('|');
  if (cache.has(key)) return cache.get(key)!;
  const under = channels(surface), k = Math.max(0, Math.min(1, opacity)), w = Math.max(0, Math.min(1, tint));
  const c = toHex(channels(hex).map((v, i) => Math.round(v * (1 - w) + 255 * w) * k + under[i] * (1 - k)));
  /* the streaks are gaps in the ink: the surface showing through */
  const streak = under.map(v => +(v / 255).toFixed(3));
  const filt = (n: number) => `<filter id='f' x='-10%' y='-25%' width='120%' height='150%'><feTurbulence type='fractalNoise' baseFrequency='0.006 0.3' numOctaves='2' seed='${n}' result='t'/><feDisplacementMap in='SourceGraphic' in2='t' scale='5' xChannelSelector='R' yChannelSelector='G' result='d'/><feTurbulence type='fractalNoise' baseFrequency='0.012 0.8' seed='${n + 5}' result='s'/><feColorMatrix in='s' values='0 0 0 0 ${streak[0]} 0 0 0 0 ${streak[1]} 0 0 0 0 ${streak[2]} 0 0 0 0.6 -0.24' result='w'/><feComposite in='w' in2='d' operator='atop'/></filter>`;
  const svg = (vb: string, d: string, n: number) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='${vb}' preserveAspectRatio='none'>${filt(n)}<path filter='url(#f)' fill='${c}' d='${d}'/></svg>`)}")`;
  const ends = italic
    ? ['M30 12 L24 11 C16 10 12 14 10 24 L3 86 C2 94 7 95 14 93 L30 91 Z', 'M0 7 L19 8 C27 9 29 13 28 21 L22 82 C21 89 16 91 9 92 L0 92 Z']
    : ['M30 12 L20 11 C12 11 8 16 8 30 L7 80 C7 90 12 93 20 92 L30 91 Z', 'M0 7 L14 8 C22 9 25 14 25 26 L24 78 C24 88 19 91 10 92 L0 92 Z'];
  let body = 'M0 12 C180 8 340 15 520 9 S860 6 1000 7 L1000 92 C820 95 640 87 470 93 S150 89 0 91 Z';
  if (seed) { const next = random(seed); body = wander(body, next); ends[0] = wander(ends[0], next); ends[1] = wander(ends[1], next); }
  const s = seed * 17;
  const v: Strokes = {
    b: svg('0 0 1000 100', body, 3 + s),
    l: svg('0 0 30 100', ends[0], 7 + s),
    r: svg('0 0 30 100', ends[1], 11 + s),
  };
  cache.set(key, v);
  return v;
}

/* any CSS colour as #rrggbb, through a canvas (which normalises it); the fallback if it can't */
let ctx: CanvasRenderingContext2D | null | undefined;
export function hexOf(colour: string, fallback: string): string {
  ctx ??= document.createElement('canvas').getContext('2d');
  if (!ctx || !colour) return fallback;
  ctx.fillStyle = fallback; ctx.fillStyle = colour;
  const v = String(ctx.fillStyle);
  return /^#[0-9a-f]{6}$/i.test(v) ? v : fallback;
}

/* everything drawn with strokes() (each ma-mark, and ma-row's progress with [mark]), repainted when
   the page's theme changes: the system setting, or a class or colour pair on <html>. A theme or pair
   set on part of a page needs paint() called there. */
export interface Paintable { paint(): void }
const marks = new Set<Paintable>();
let watching = false;
/** repaint `p` whenever the page's theme changes, until unwatchTheme(p) */
export function watchTheme(p: Paintable) { marks.add(p); listen(); }
export function unwatchTheme(p: Paintable) { marks.delete(p); }
function listen() {
  if (watching) return;
  watching = true;
  const repaint = () => requestAnimationFrame(() => marks.forEach(m => m.paint()));
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', repaint);
  new MutationObserver(repaint).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-ma-pair', 'style'] });
}

export class MaMark extends LitElement {
  static properties = { seed: { type: Number, reflect: true } };
  static styles = css`
    :host { display: inline; }
    span {
      padding: 0 .08em; mix-blend-mode: var(--ma-mark-blend, multiply);
      -webkit-box-decoration-break: clone; box-decoration-break: clone;
      background-image: var(--l), var(--r), var(--b); background-repeat: no-repeat;
      background-size: .15em 38%, .15em 38%, calc(100% - .24em) 38%;
      background-position: 0 81%, 100% 81%, 50% 81%;
    }
    :host([bare]) span { background: none; mix-blend-mode: normal; }
  `;
  declare seed: number;
  constructor() { super(); this.seed = 0; }
  connectedCallback() { super.connectedCallback(); watchTheme(this); requestAnimationFrame(() => this.paint()); }
  disconnectedCallback() { super.disconnectedCallback(); unwatchTheme(this); }
  updated(changed: Map<string, unknown>) { if (changed.has('seed') && changed.get('seed') !== undefined) this.paint(); }
  /* repaints itself when the theme changes on <html> or in the system; call it after colour A, the
     surface or the mark's opacity change anywhere else (a theme class on part of the page) */
  paint() {
    const cs = getComputedStyle(this);
    const opacity = parseFloat(cs.getPropertyValue('--ma-mark-opacity'));
    const v = strokes(hexOf(cs.getPropertyValue('--ma-a').trim(), '#ff48b0'), cs.fontStyle === 'italic', {
      seed: Math.trunc(Number(this.seed) || 0),
      opacity: Number.isFinite(opacity) ? opacity : 1,
      surface: hexOf(cs.getPropertyValue('--ma-bg').trim(), '#ffffff'),
    });
    for (const k of ['b', 'l', 'r'] as const) this.style.setProperty('--' + k, v[k]);
  }
  render() { return html`<span><slot></slot></span>`; }
}
