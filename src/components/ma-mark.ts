import { LitElement, html, css } from 'lit';
import { hash } from '../core/hand.js';
import { rendererFor, themeOf, inkImage, levelStroke, motionCollapsed, forcedColors, useInk, forgetInk } from '../core/ink-renderer.js';
import type { MaInkRenderer, InkMark, InkStroke } from '../core/ink-renderer.js';

/**
 * <ma-mark> — a hand-drawn highlighter band behind text. An organic moment: once per page, at the
 * claim that matters. ma draws no ink itself: it gives an app's ink renderer (renderer, or
 * setInkRenderer() for the page, src/core/ink-renderer.ts) one level stroke per line the text takes,
 * at the band's place in the line, in colour A lightened and mixed toward the surface (--ma-bg) by
 * --ma-mark-opacity, so on dark the band stays faint enough for light text to read over it, and
 * lays the finished band it returns behind the text. With no renderer, or one that fails, there is
 * no band: the words still read, and their emphasis is in the markup around it (an <em>).
 * @attr bare - same box, never drawn (ma-mix uses it in its colour layers)
 * @attr seed - a whole number that gives this mark its own stroke (default 0); the same seed, the
 *   same stroke
 * @cssprop --ma-a - the band's colour    @cssprop --ma-mark-opacity - its strength (1 on light)
 * @cssprop --ma-bg - the surface it is mixed toward    @cssprop --ma-mark-blend - its blend mode
 */
const channels = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const toHex = (v: number[]) => '#' + v.map(n => Math.round(n).toString(16).padStart(2, '0')).join('');
/** A colour (#rrggbb) lightened toward white by tint, then mixed toward the surface by 1 - opacity:
    the band's colour (tint .34), or a stroke that stands alone (tint 0). */
export function bandColour(hex: string, opacity: number, surface: string, tint: number): string {
  const under = channels(surface), k = Math.max(0, Math.min(1, opacity)), w = Math.max(0, Math.min(1, tint));
  return toHex(channels(hex).map((v, i) => Math.round(v * (1 - w) + 255 * w) * k + under[i] * (1 - k)));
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

/* every mark whose colour follows the theme (each ma-mark, ma-row's [mark], ma-coachmark through a
   renderer, ma-moire), repainted when the page's theme changes: the system setting, or a class or colour pair on <html>. A theme or pair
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
  matchMedia('(forced-colors: active)').addEventListener('change', repaint);
  new MutationObserver(repaint).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-ma-pair', 'style'] });
}

/* where the band sits in a line box (its pieces are 38% of the line's height, at 81%) */
const BAND = { height: .38, at: .81 };

export class MaMark extends LitElement {
  static properties = { seed: { type: Number, reflect: true }, bare: { type: Boolean, reflect: true }, renderer: { attribute: false } };
  static styles = css`
    :host { display: inline; }
    /* the renderer's band: one image laid across the lines as if they were one (slice), so each
       line shows its own stroke; none until it comes */
    span {
      padding: 0 .08em; mix-blend-mode: var(--ma-mark-blend, multiply);
      -webkit-box-decoration-break: slice; box-decoration-break: slice;
      background: var(--ink, none) 0 0 / 100% 100% no-repeat;
    }
    :host([bare]) span { background: none; mix-blend-mode: normal; }
    @media (forced-colors: active) { span { forced-color-adjust: none; } }
  `;
  declare seed: number;
  /** same box, never drawn (ma-mix sets it on the marks in its colour layers) */
  declare bare: boolean;
  /** draws the band (see src/core/ink-renderer.ts): unset, the page's renderer (setInkRenderer);
      null, none */
  declare renderer: MaInkRenderer | null | undefined;
  #gen = 0;
  #flight?: AbortController;
  #ink?: { mark: InkMark; renderer: MaInkRenderer };
  #ro?: ResizeObserver;
  #lines = '';
  #fonts = () => this.#relaid();
  constructor() { super(); this.seed = 0; this.bare = false; }
  connectedCallback() { super.connectedCallback(); watchTheme(this); useInk(this); document.fonts?.addEventListener('loadingdone', this.#fonts); requestAnimationFrame(() => this.paint()); }
  disconnectedCallback() { super.disconnectedCallback(); unwatchTheme(this); forgetInk(this); document.fonts?.removeEventListener('loadingdone', this.#fonts); this.#drop(); this.#ro?.disconnect(); this.#ro = undefined; }
  updated(changed: Map<string, unknown>) { if ((changed.has('seed') && changed.get('seed') !== undefined) || (changed.has('bare') && changed.get('bare') !== undefined) || (changed.has('renderer') && this.hasUpdated)) this.paint(); }
  inkChanged() { this.paint(); }
  /* repaints itself when the theme changes on <html> or in the system; call it after colour A, the
     surface or the mark's opacity change anywhere else (a theme class on part of the page) */
  paint() {
    /* a frame or a property change can arrive after removal: draw and observe nothing then */
    if (!this.isConnected) return;
    const cs = getComputedStyle(this);
    const opacity = parseFloat(cs.getPropertyValue('--ma-mark-opacity'));
    const o = {
      seed: Math.trunc(Number(this.seed) || 0),
      opacity: Number.isFinite(opacity) ? opacity : 1,
      surface: hexOf(cs.getPropertyValue('--ma-bg').trim(), '#ffffff'),
    };
    const hex = hexOf(cs.getPropertyValue('--ma-a').trim(), '#ff48b0');
    this.#drop();
    const renderer = this.hasAttribute('bare') ? null : rendererFor(this.renderer);
    if (!renderer) { this.#none(); return; }
    this.#follow();
    const forced = forcedColors();
    const mark = this.#markFor(forced ? cs.color : bandColour(hex, o.opacity, o.surface, .34), o.surface, o.seed, forced);
    if (!mark) { this.#none(); return; }
    this.#ink = { mark, renderer };
    const gen = this.#gen;
    const shown = (url: string | null) => {
      if (gen !== this.#gen) return;
      if (url) this.style.setProperty('--ink', url); else { this.#drop(); this.#none(); }
    };
    const res = inkImage(renderer, mark, (this.#flight = new AbortController()).signal);
    if (res instanceof Promise) res.then(shown); else shown(res);
  }
  /* no band */
  #none() { this.style.removeProperty('--ink'); }
  #drop() {
    this.#gen++; this.#flight?.abort(); this.#flight = undefined;
    if (this.#ink) { try { this.#ink.renderer.release?.(this.#ink.mark); } catch { /* the renderer's own affair */ } this.#ink = undefined; }
  }
  /* a renderer's band is laid out by line: when the lines move (a rewrap, a font loading, a new
     size, a mark that was hidden being shown) it asks again */
  #follow() {
    const parent = this.parentElement;
    if (this.#ro || !parent) return;
    this.#ro = new ResizeObserver(() => this.#relaid());
    this.#ro.observe(parent);
  }
  #lineKey() {
    const span = this.renderRoot.querySelector('span');
    return span ? [...span.getClientRects()].map(r => `${r.width.toFixed(1)}x${r.height.toFixed(1)}`).join(' ') : '';
  }
  #relaid() {
    if (this.hasAttribute('bare') || !rendererFor(this.renderer)) return;
    if (this.#lineKey() !== this.#lines) this.paint();
  }
  /* the band as a renderer receives it: one stroke along each line box, in the image laid across them */
  #markFor(colour: string, surface: string, seed: number, forced: boolean): InkMark | null {
    const span = this.renderRoot.querySelector('span');
    this.#lines = this.#lineKey();
    const lines = span ? [...span.getClientRects()].filter(r => r.width > 0 && r.height > 0) : [];
    if (!lines.length) return null;
    const width = lines.reduce((s, r) => s + r.width, 0), height = Math.max(...lines.map(r => r.height));
    const band = height * BAND.height, y = (height - band) * BAND.at;
    let x = 0, start = 0;
    const strokes: InkStroke[] = lines.map((r, i) => {
      const s = levelStroke({ x, y, width: r.width, height: band }, `band:${seed}:${i}`, start);
      x += r.width; start += s.duration;
      return s;
    });
    return {
      element: this, kind: 'band', tone: 'highlight', colour, surface, strokes, duration: start,
      width, height, dpr: devicePixelRatio || 1, theme: themeOf(this),
      reducedMotion: motionCollapsed(this), forcedColors: forced, seed: hash(`band:${seed}`),
    };
  }
  render() { return html`<span><slot @slotchange=${() => this.#relaid()}></slot></span>`; }
}
