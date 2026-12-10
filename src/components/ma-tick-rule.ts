import { LitElement, html, svg, css } from 'lit';
import type { PropertyValues } from 'lit';
import { base } from '../core/shared.js';
import { timeOf, spanOf, given } from '../core/events.js';
import type { TimedEvent } from '../core/events.js';

/**
 * <ma-tick-rule> — a section rule whose ticks are real events, each at the time it happened
 * between `from` and `to`: a busy week is dense, a quiet weekend is bare. A failed event's tick is
 * taller and in colour A, so a bad day shows before anyone reads a number. Under the rule, the two
 * ends of the time axis are labelled in the machine voice (slots, so the app formats its dates).
 *
 * Two baselines tall: the ticks on the first, standing on the rule; the labels on the second.
 * The ticks are aria-hidden: say what they show in text nearby. Data shows at once when no ticks
 * were drawn before; a change over drawn ticks fades the new in over the old (--ma-productive).
 *
 * Compose: <ma-tick-rule .events=${deploys} from="2026-11-23" to="2026-12-07"><span slot="start">23 Nov</span><span slot="end">today</span></ma-tick-rule>
 * @prop {TimedEvent[]} events - {time, state} per event; state "failed" draws taller, in colour A
 * @attr from - the start of the axis (ms since the epoch or an ISO date); default the oldest event
 * @attr to - the end of the axis; default the newest event
 * @slot start - the label at the start of the axis    @slot end - the label at its end
 * @csspart ticks - the line of ticks, with the rule    @csspart axis - the line of labels
 * @cssprop --ma-tick-rule-ok - colour of an event's tick (default --ma-fg-2)
 * @cssprop --ma-tick-rule-failed - colour of a failure's tick (default --ma-a-text)
 */

export interface TickPaths { ok: string; failed: string }

/** The ticks as two SVG paths in a box 1000 wide and 1 tall (x is time, y is down), standing on
 *  y = 1: an event 0.6 tall, a failure 0.95. Events outside [from, to] are left out. Pure. */
export function tickPaths(events: readonly TimedEvent[], from: number, to: number): TickPaths {
  let ok = '', failed = '';
  const span = to - from;
  for (const e of events) {
    const t = timeOf(e.time);
    if (!(t >= from && t <= to)) continue;
    const x = +(span > 0 ? (t - from) / span * 1000 : 500).toFixed(2);
    if (e.state === 'failed') failed += `M${x} 1V.05`; else ok += `M${x} 1V.4`;
  }
  return { ok, failed };
}

export class MaTickRule extends LitElement {
  static properties = { events: { attribute: false }, from: {}, to: {} };
  static styles = [base, css`
    :host { display: block; }
    .ticks { position: relative; height: var(--ma-lh); box-shadow: inset 0 -1px var(--ma-rule); }
    svg { position: absolute; inset: 0; width: 100%; height: 100%; display: block; overflow: visible; }
    g { opacity: 0; transition: opacity var(--ma-productive) var(--ma-productive-effects); }
    g.on { opacity: 1; }
    path { fill: none; vector-effect: non-scaling-stroke; shape-rendering: crispEdges; }
    .ok { stroke: var(--ma-tick-rule-ok, var(--ma-fg-2)); stroke-width: 1px; }
    .failed { stroke: var(--ma-tick-rule-failed, var(--ma-a-text)); stroke-width: 2px; }
    .axis {
      display: flex; justify-content: space-between; gap: var(--ma-r3); height: var(--ma-lh); overflow: hidden;
      font: var(--ma-weight) var(--ma-b2) / var(--ma-lh) var(--ma-mono); color: var(--ma-fg-2); white-space: nowrap;
    }
    @media (forced-colors: active) {
      .ticks { box-shadow: inset 0 -1px GrayText; }
      .ok { stroke: CanvasText; } .failed { stroke: Highlight; }
    }
  `];
  declare events: TimedEvent[];
  declare from: number | string | Date | undefined;
  declare to: number | string | Date | undefined;

  #layers: [TickPaths, TickPaths] = [{ ok: '', failed: '' }, { ok: '', failed: '' }];
  #front = 0;

  constructor() { super(); this.events = []; }

  willUpdate(changed: PropertyValues<this>) {
    if (!changed.has('events') && !changed.has('from') && !changed.has('to')) return;
    const span = spanOf(this.events), from = given(this.from) ?? span?.from, to = given(this.to) ?? span?.to;
    const p = from !== undefined && to !== undefined ? tickPaths(this.events, from, to) : { ok: '', failed: '' };
    /* data shows at once when nothing was drawn before; later data fades in over the ticks before */
    const shown = this.#layers[this.#front];
    if (shown.ok || shown.failed) this.#front = 1 - this.#front;
    this.#layers[this.#front] = p;
  }

  render() {
    const layer = (i: number) => svg`<g class=${i === this.#front ? 'on' : ''}><path class="ok" d=${this.#layers[i].ok}/><path class="failed" d=${this.#layers[i].failed}/></g>`;
    return html`<div class="ticks" part="ticks"><svg viewBox="0 0 1000 1" preserveAspectRatio="none" aria-hidden="true">${layer(0)}${layer(1)}</svg></div>
      <div class="axis" part="axis"><slot name="start"></slot><slot name="end"></slot></div>`;
  }
}
