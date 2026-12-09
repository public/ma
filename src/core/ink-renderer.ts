import { mark as handMark, pressures } from './hand.js';
import type { Box, Plan, Shape } from './hand.js';

/* The ink renderer: every hand-drawn mark in ma (<ma-coachmark>'s strokes, <ma-mark>'s highlighter
   band, <ma-row mark>'s progress stroke) is drawn by a renderer an app installs (a brush, an ink or
   paper simulation, anything that turns a stroke into pixels). ma ships none and draws no ink
   itself. Plain TypeScript, no Lit.

   ma computes the mark (its centreline in time, speed and pressure, its box, its colour by role,
   the theme, reduced motion and forced colours), asks the renderer for a frame at a time on ma's
   own clock, and shows the pixels it returns. With no renderer, or one that throws, rejects,
   returns nothing usable or takes too long, the mark shows nothing: marks are aria-hidden
   decoration, and their meaning is always in words. */

/** which element's mark: a coachmark's pen stroke, a highlighter band behind text, a row's progress stroke on its rule */
export type InkKind = 'stroke' | 'band' | 'progress';
/** the colour role, by its word: a person did this (colour B), check this (colour A), the claim that
    matters (colour A, tinted toward white), running (the live colour), overrun (colour A) */
export type InkTone = 'person' | 'check' | 'highlight' | 'live' | 'overrun';
/** a point of the centreline in the frame's CSS pixels: when (s, from the stroke's start), how fast (px/s), how hard (0-1) */
export interface InkSample { x: number; y: number; t: number; v: number; p: number }
/** One continuous stroke of a mark (a coachmark's strike has one per line of text, a band one per
    line box; a band's and a progress stroke's centreline is a level pen stroke along it). */
export interface InkStroke {
  /** the centreline, sampled in time, with ma's pressure at each sample */
  points: readonly InkSample[];
  /** when this stroke starts in the mark's time, s (strokes follow each other) */
  start: number;
  /** how long it takes, s */
  duration: number;
  /** the widest and narrowest the line gets, CSS px */
  width: number; min: number;
  /** what it marks, in the frame's CSS pixels */
  box: Box;
  /** the sigma-lognormal strokes the centreline was computed from, in the model's own space before
      fitting; absent for a path supplied from outside */
  plan?: Plan;
}
/** Everything ma knows about a mark. The same object is passed for every frame of one drawing, so a
    renderer can keep per-mark state in a WeakMap; a new object means the mark was fitted again. */
export interface InkMark {
  /** the element drawing it (to read more styles from, never to change) */
  element: HTMLElement;
  kind: InkKind;
  /** a stroke's shape (kind 'stroke' only) */
  shape?: Shape;
  /** how far a progress stroke has come, 0-1 (kind 'progress' only); the frame is the drawn part */
  progress?: number;
  tone: InkTone;
  /** the role's colour, resolved (rgb() or #rrggbb), and the surface under it */
  colour: string; surface: string;
  strokes: readonly InkStroke[];
  /** the whole mark's time, s: a frame at t >= duration is the finished mark */
  duration: number;
  /** the frame's size, CSS px; the pixels are width·dpr by height·dpr */
  width: number; height: number; dpr: number;
  theme: 'light' | 'dark';
  /** true when tokens.css has collapsed motion: only the finished mark is asked for */
  reducedMotion: boolean;
  /** true in forced colours: `colour` is then the system's text colour (CanvasText), and the
      renderer decides how to draw (a plain line in that colour is the safe choice) */
  forcedColors: boolean;
  /** a 32-bit seed from the mark's ids, for any grain or noise: the same mark, the same seed */
  seed: number;
}
/** One frame asked for, at `t` (s, in the mark's time; `final` once t reaches its duration plus the renderer's
    `settle`). `canvas` is a fresh, cleared canvas of the frame's pixel size and `context`
    its 2D context, scaled so one unit is one CSS pixel; draw into it and return it, or return pixels
    of your own. `signal` aborts when the frame is no longer wanted (a newer frame, a refit, a timeout). */
export interface InkFrame {
  t: number; final: boolean;
  canvas: HTMLCanvasElement; context: CanvasRenderingContext2D;
  signal: AbortSignal;
}
/** pixels for a frame: drawn over the whole frame, scaled to it if their size differs */
export type InkPixels = HTMLCanvasElement | OffscreenCanvas | ImageBitmap;
/** A renderer: draws a mark at a time, at once or asynchronously. */
export interface MaInkRenderer {
  /** Draw `mark` as it stands at `frame.t`. Returning anything other than pixels, throwing or
      rejecting leaves the mark empty until it is fitted again (a coachmark still asks for its
      finished frame at the end of a reveal). */
  frame(mark: InkMark, frame: InkFrame): InkPixels | Promise<InkPixels>;
  /** how long a frame may take, ms, before ma counts it as failed (default 1000) */
  timeout?: number;
  /** how long ink takes to settle after the pen lifts, s (default 0, at most 2): a coachmark's reveal goes on
      asking for frames until the mark's duration plus this, and `final` is true only from then on. Under
      reduced motion only the finished mark is asked for, as ever. */
  settle?: number;
  /** called once a mark is no longer drawn (fitted again, removed, or its renderer changed) */
  release?(mark: InkMark): void;
}

/* ── the page's renderer ── */

/** something that redraws when the page's renderer changes */
export interface InkUser { inkChanged(): void }
let page: MaInkRenderer | null = null;
const users = new Set<InkUser>();
/** Install one renderer for every ma-coachmark, ma-mark and ma-row[mark] on the page (null for none:
    the marks show nothing); the marks already on the page redraw, still, with it. An element's own
    `renderer` property wins. */
export function setInkRenderer(r: MaInkRenderer | null): void {
  if (r === page) return;
  page = r;
  users.forEach(u => u.inkChanged());
}
/** the page's renderer, or null */
export const inkRenderer = (): MaInkRenderer | null => page;
/** redraw `u` when the page's renderer changes, until forgetInk(u) */
export function useInk(u: InkUser) { users.add(u); }
export function forgetInk(u: InkUser) { users.delete(u); }

/** which renderer an element draws with: its own (null for none), else the page's */
export function rendererFor(own: MaInkRenderer | null | undefined): MaInkRenderer | null {
  return own === undefined ? page : own;
}
/** how long a renderer's ink settles after the pen lifts, s: its `settle`, from 0 to 2 */
export const settleOf = (r: MaInkRenderer | null | undefined): number => Math.min(2, Math.max(0, Number(r?.settle) || 0));
/** whether the page is in forced colours */
export const forcedColors = (): boolean => matchMedia('(forced-colors: active)').matches;
/** the theme an element is in, from its computed color-scheme (ma's tokens set one keyword) */
export function themeOf(el: Element): 'light' | 'dark' {
  const s = getComputedStyle(el).colorScheme;
  if (/\bdark\b/.test(s) && !/\blight\b/.test(s)) return 'dark';
  if (/\blight\b/.test(s) && !/\bdark\b/.test(s)) return 'light';
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

const isPixels = (v: unknown): v is InkPixels =>
  v instanceof HTMLCanvasElement || (typeof OffscreenCanvas !== 'undefined' && v instanceof OffscreenCanvas) || (typeof ImageBitmap !== 'undefined' && v instanceof ImageBitmap);
const isThenable = (v: unknown): v is PromiseLike<unknown> => !!v && typeof (v as PromiseLike<unknown>).then === 'function';

/** The level stroke a band or a progress stroke is drawn with, along `box` (a line's band), from ma's
    hand model: a strike through the middle, its ends inside the box. */
export function levelStroke(box: Box, item: string, start: number, min = .8): InkStroke {
  const inset = Math.min(box.height / 2, box.width / 4), unit = Math.max(box.height, 4);
  const tr = handMark('strike', { box: { x: box.x + inset, y: box.y, width: Math.max(1, box.width - inset * 2), height: box.height }, unit }, '', item);
  const pr = pressures(tr);
  return {
    points: tr.points.map((p, k) => ({ x: p.x, y: p.y, t: p.t, v: p.v, p: pr[k] })),
    start, duration: tr.duration, width: box.height, min: box.height * min, box, ...(tr.plan ? { plan: tr.plan } : {}),
  };
}
/** whether tokens.css has collapsed motion at `el` (its --ma-t4 under 20 ms) */
export function motionCollapsed(el: Element): boolean {
  const v = getComputedStyle(el).getPropertyValue('--ma-t4').trim(), s = v.endsWith('ms') ? parseFloat(v) / 1000 : parseFloat(v);
  return Number.isFinite(s) && s < .02;
}
/** The finished mark from a renderer as a CSS url() of PNG pixels (a data: URL, which ma's CSP
    guidance already allows), at once or later; null when the renderer gave nothing usable. */
export function inkImage(r: MaInkRenderer, mark: InkMark, signal?: AbortSignal): string | null | Promise<string | null> {
  const out = document.createElement('canvas');
  const url = (ok: boolean) => { if (!ok) return null; try { return `url("${out.toDataURL('image/png')}")`; } catch { return null; } };
  const res = inkFrame(r, mark, Infinity, out, { signal });
  return typeof res === 'boolean' ? url(res) : res.then(url);
}

/** One frame from a renderer, put into `out` (sized to the frame) only once it is whole. Returns true
    or false at once when the renderer answered at once, else a promise of the same; false when it
    threw, rejected, gave no pixels, took longer than its timeout or was aborted. */
export function inkFrame(r: MaInkRenderer, mark: InkMark, t: number, out: HTMLCanvasElement, { signal }: { signal?: AbortSignal } = {}): boolean | Promise<boolean> {
  const w = Math.max(1, Math.ceil(mark.width * mark.dpr)), h = Math.max(1, Math.ceil(mark.height * mark.dpr));
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
  const context = canvas.getContext('2d');
  if (!context) return false;
  context.setTransform(mark.dpr, 0, 0, mark.dpr, 0, 0);
  const abort = new AbortController();
  signal?.addEventListener('abort', () => abort.abort(), { once: true, signal: abort.signal });
  const show = (px: unknown) => {
    if (abort.signal.aborted || !isPixels(px)) return false;
    if (out.width !== w) out.width = w;
    if (out.height !== h) out.height = h;
    const c = out.getContext('2d');
    if (!c) return false;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h); c.drawImage(px, 0, 0, w, h);
    return true;
  };
  let got: unknown;
  try { got = r.frame(mark, { t, final: t >= mark.duration + settleOf(r), canvas, context, signal: abort.signal }); }
  catch { abort.abort(); return false; }
  if (!isThenable(got)) return show(got);
  const pending = Promise.resolve(got);
  return new Promise<boolean>(done => {
    const timer = setTimeout(() => { abort.abort(); done(false); }, r.timeout ?? 1000);
    abort.signal.addEventListener('abort', () => { clearTimeout(timer); done(false); }, { once: true });
    pending.then(px => { clearTimeout(timer); done(show(px)); }, () => { clearTimeout(timer); abort.abort(); done(false); });
  });
}
