import { LitElement, html, css } from 'lit';
import type { PropertyValues } from 'lit';
import { base } from '../core/shared.js';
import { timeOf, spanOf, given } from '../core/events.js';
import type { TimedEvent } from '../core/events.js';

/**
 * <ma-history> — a heading with the history behind it: a dot per event, a column per period
 * (a day, by default), newest at the right. A period's failures sit at the bottom of its column in
 * colour A, so a bad day is a column of colour and a quiet one is short. The field starts where the
 * history starts (or off the window's left edge, when it is longer than the room) and ends at an
 * angled cut at the host's inline end, which is the end of the last period ("now"). It is drawn
 * low-contrast, behind the heading, so the heading stays what you read; on narrow screens it is a
 * one-line band under the heading instead (placement tokens).
 *
 * The marks are aria-hidden: say what they show in text beside the heading (a count, the worst
 * day). Nothing is random: the same data draws the same field. Drawn once per change of data, and
 * again only when the band's height or the device pixel ratio changes. Data shows at once when nothing
 * was drawn before; a change over a drawn field fades the new in over the old (--ma-productive).
 *
 * Compose: <ma-history .events=${runs} to="2026-12-07T00:00Z"><ma-headline size="2">Runs</ma-headline></ma-history>
 * @prop {HistoryEvent[]} events - {time, state} per event; state "failed" draws in colour A
 * @prop {HistoryPeriod[]} periods - instead of events: {count, failed} per period, oldest first,
 *   the last one ending at `to`
 * @attr to - the end of the last period (ms since the epoch or an ISO date); default the newest event
 * @attr period - the length of a column, in ms (default one day, 86400000)
 * @slot - the heading
 * @csspart field - the layer the history is drawn in
 * @cssprop --ma-history-inset - where the field sits (placement token: a band under the heading on
 *   phones, behind it on wide screens)
 * @cssprop --ma-history-space - the room left under the heading for the band (placement token)
 * @cssprop --ma-history-pitch - the distance between columns (default half of --ma-r1)
 * @cssprop --ma-history-angle - the angle of the cut at "now", in degrees from upright (default 22)
 * @cssprop --ma-history-ok - colour of an event that did not fail
 * @cssprop --ma-history-failed - colour of a failure
 */

/** One event: {time, state}; the same as TimedEvent in core/events. */
export type HistoryEvent = TimedEvent;
export interface HistoryPeriod { count: number; failed: number }
export interface HistoryGeometry {
  /** the band's height, CSS px */ height: number;
  /** distance between columns, CSS px */ pitch: number;
  /** horizontal run of the cut from top to bottom, CSS px */ slant: number;
  /** device pixels per CSS px, to put marks on whole device pixels */ dpr?: number;
}
export interface HistoryPaths { ok: string; failed: string; width: number; height: number; cut: string }

const DAY = 86_400_000;

export { timeOf };

/** Events counted into periods of `period` ms ending at `to`, oldest first. An event at exactly a
 *  boundary belongs to the earlier period; events after `to` are left out. */
export function periodsOf(events: readonly HistoryEvent[], to: number, period = DAY): HistoryPeriod[] {
  const back: HistoryPeriod[] = [];
  for (const e of events) {
    const t = timeOf(e.time);
    if (!(t <= to) || !(period > 0)) continue;
    const k = Math.max(0, Math.ceil((to - t) / period) - 1);
    for (let i = back.length; i <= k; i++) back.push({ count: 0, failed: 0 });
    back[k].count++;
    if (e.state === 'failed') back[k].failed++;
  }
  return back.reverse();
}

/** The field as two SVG paths (ok and failed dots), its width and the polygon of its cut.
 *  Columns are right-aligned to the cut, the newest whole at the bottom; a column taller than the
 *  band, or reaching past the cut, is clipped by the band's top and the cut. Pure: the same input
 *  always gives the same strings. */
export function historyPaths(periods: readonly HistoryPeriod[], g: HistoryGeometry): HistoryPaths {
  /* worked in whole device pixels, so every dot is a dot at 1x as at 2x */
  const dpr = g.dpr ?? 1, f = (v: number) => +v.toFixed(3), css = (dp: number) => f(dp / dpr);
  const pitch = Math.max(2, Math.round(g.pitch * dpr)), h = Math.floor(g.height * dpr + .01), slant = Math.max(0, Math.round(g.slant * dpr));
  const width = periods.length * pitch + slant;
  let most = 1; for (const p of periods) if (p.count > most) most = p.count;
  /* rows fill the band on the busiest period, within half to twice the column pitch */
  const row = Math.max(1, Math.min(pitch * 2, Math.max(Math.ceil(pitch / 2), Math.round(h / most))));
  const d = Math.max(1, Math.round(Math.min(pitch, row) * .72));
  /* a failure a pixel larger where its cell leaves a gap around it, so it stays a dot */
  const df = Math.max(d, Math.min(d + 1, pitch - 1, row - 1));
  /* a dot of diameter dd (device px) in the cell whose top-left is (x, y), cell size w by v */
  const dot = (x: number, y: number, w: number, v: number, dd: number) => {
    const l = x + Math.floor((w - dd) / 2), t = y + Math.floor((v - dd) / 2), r = css(dd / 2);
    /* two device pixels or less, a round dot only blurs: fill its pixels */
    if (dd <= 2) return `M${css(l)} ${css(t)}h${css(dd)}v${css(dd)}h${css(-dd)}z`;
    return `M${css(l)} ${css(t + dd / 2)}a${r} ${r} 0 1 0 ${css(dd)} 0a${r} ${r} 0 1 0 ${css(-dd)} 0`;
  };
  let ok = '', failed = '';
  const rows = Math.floor(h / row);
  for (let c = 0; c < periods.length; c++) {
    const p = periods[periods.length - 1 - c], x = width - pitch * (c + 1);
    const n = Math.min(p.count, rows), bad = Math.min(p.failed, n);
    for (let i = 0; i < n; i++) {
      const y = h - row * (i + 1);
      if (i < bad) failed += dot(x, y, pitch, row, df); else ok += dot(x, y, pitch, row, d);
    }
  }
  /* the cut leans back from the bottom: failures at the foot of the newest columns stay whole */
  const cut = `0,0 ${css(width - slant)},0 ${css(width)},${css(h)} 0,${css(h)}`;
  return { ok, failed, width: css(width), height: css(h), cut };
}

let uid = 0;

export class MaHistory extends LitElement {
  static properties = {
    events: { attribute: false }, periods: { attribute: false },
    to: {}, period: { type: Number },
  };
  static styles = [base, css`
    :host { display: block; position: relative; isolation: isolate; padding-bottom: var(--ma-history-space, 0px); }
    .field { position: absolute; inset: var(--ma-history-inset, calc(var(--ma-h) * -1) 0 0 0); z-index: -1; pointer-events: none; }
    .probe { position: absolute; visibility: hidden; width: var(--ma-history-pitch, calc(var(--ma-r1) / 2)); height: 0; }
    svg {
      position: absolute; top: var(--nudge-y, 0px); right: var(--nudge-x, 0px); display: block; overflow: hidden;
      opacity: 0; transition: opacity var(--ma-productive) var(--ma-productive-effects);
    }
    svg.on { opacity: 1; }
    .ok { fill: var(--ma-history-ok, color-mix(in srgb, var(--ma-b-text) 30%, transparent)); }
    .failed { fill: var(--ma-history-failed, color-mix(in srgb, var(--ma-a-text) 50%, transparent)); }
    @media (forced-colors: active) { .ok { fill: GrayText; } .failed { fill: CanvasText; } }
  `];
  declare events: HistoryEvent[];
  declare periods: HistoryPeriod[] | undefined;
  declare to: number | string | Date | undefined;
  declare period: number;

  #id = `h${uid++}`;
  #front = 0;
  #drawn = false;
  #marked = false;   /* whether the shown layer has any marks: a fade needs something to fade from */
  #height = -1;
  #ro?: ResizeObserver;
  #dpr: MediaQueryList | null = null;
  #onDpr = () => { this.#watchDpr(); this.draw(false); };

  constructor() { super(); this.events = []; this.period = DAY; }

  connectedCallback() {
    super.connectedCallback();
    this.#watchDpr();
    if (this.hasUpdated) this.#observe();
  }
  disconnectedCallback() { super.disconnectedCallback(); this.#ro?.disconnect(); this.#dpr?.removeEventListener('change', this.#onDpr); }
  #watchDpr() {
    this.#dpr?.removeEventListener('change', this.#onDpr);
    this.#dpr = matchMedia(`(resolution: ${devicePixelRatio}dppx)`);
    this.#dpr.addEventListener('change', this.#onDpr);
  }
  #field() { return this.renderRoot.querySelector<HTMLElement>('.field'); }
  #observe() {
    this.#ro ??= new ResizeObserver(() => { const f = this.#field(); if (!f) return; if (f.clientHeight !== this.#height) this.draw(false); else this.#align(f); });
    this.#ro.observe(this.#field()!);
  }

  /** The data as periods, oldest first. */
  get history(): HistoryPeriod[] {
    if (this.periods) return this.periods;
    const to = given(this.to) ?? spanOf(this.events)?.to;
    return to !== undefined && Number.isFinite(to) ? periodsOf(this.events, to, this.period || DAY) : [];
  }

  updated(changed: PropertyValues<this>) {
    if (!this.#drawn) { if (this.isConnected) this.#observe(); this.draw(false); return; }
    if (changed.has('events') || changed.has('periods') || changed.has('to') || changed.has('period')) this.draw(true);
  }

  /* the host's end and top may fall between device pixels: move the drawing onto them, so its
     dots stay sharp (a fraction of a pixel; layout is untouched) */
  #align(field: HTMLElement) {
    const dpr = devicePixelRatio || 1, b = field.getBoundingClientRect(), frac = (v: number) => ((v * dpr - Math.floor(v * dpr)) / dpr).toFixed(3) + 'px';
    field.style.setProperty('--nudge-x', frac(b.right));
    field.style.setProperty('--nudge-y', '-' + frac(b.top));
  }

  /** Draws the field from the current data. With fade, the new field fades in over the old one. */
  draw(fade: boolean) {
    const field = this.#field(); if (!field) return;
    const layers = [...field.querySelectorAll('svg')];
    const height = field.getBoundingClientRect().height; this.#height = field.clientHeight;
    const pitch = field.querySelector<HTMLElement>('.probe')!.getBoundingClientRect().width;
    const a = parseFloat(getComputedStyle(this).getPropertyValue('--ma-history-angle')), angle = Number.isFinite(a) ? a : 22;
    fade &&= this.#marked;
    const into = fade ? 1 - this.#front : this.#front, svg = layers[into];
    const dpr = devicePixelRatio || 1;
    this.#align(field);
    const p = historyPaths(this.history, { height, pitch, slant: height * Math.tan(angle * Math.PI / 180), dpr });
    svg.setAttribute('width', String(p.width));
    svg.setAttribute('height', String(p.height));
    svg.setAttribute('viewBox', `0 0 ${p.width} ${p.height || 1}`);
    svg.querySelector('polygon')!.setAttribute('points', p.cut);
    svg.querySelector('.ok')!.setAttribute('d', p.ok);
    svg.querySelector('.failed')!.setAttribute('d', p.failed);
    if (fade) { layers[this.#front].classList.remove('on'); svg.classList.add('on'); this.#front = into; }
    this.#marked = !!(p.ok || p.failed);
    this.#drawn = true;
  }

  render() {
    const layer = (i: number) => html`<svg class=${i === 0 ? 'on' : ''} aria-hidden="true">
      <clipPath id="${this.#id}-${i}"><polygon/></clipPath>
      <g clip-path="url(#${this.#id}-${i})"><path class="ok"/><path class="failed"/></g></svg>`;
    return html`<div class="field" part="field" aria-hidden="true"><i class="probe"></i>${layer(0)}${layer(1)}</div><slot></slot>`;
  }
}
