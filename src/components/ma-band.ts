import { LitElement, html, svg, css, nothing, isServer } from 'lit';
import type { PropertyValues } from 'lit';
import { base } from '../core/shared.js';

let made = 0;   /* numbers each band's dot patterns */
const FAR = 16384;   /* how far left the dots are drawn: past any window's edge */

/** How the band is coloured: a count that informs (no state), moving, or complete. */
export type MaBandState = 'moving' | 'complete';

/**
 * <ma-band> — a count against a limit, as a band of dots coming in from the window's left edge:
 * one countable step per unit (jobs waiting, runners updated), a slanted front, and a cut at the
 * end that is the limit. Past the limit the band holds at the cut, the cut turns colour A and the
 * words say how many over. The figure is always said in words above the band; the band itself is
 * aria-hidden.
 *   6 jobs waiting · sized for 24
 *   ::::::::|:::|:::|:::/        /   <- the cut
 * Colour: B (a count that informs) with no state; live while moving; quiet once complete.
 * It moves by transform only, and comes to rest on a step.
 * @attr value - how many (a whole number, at least 0)
 * @attr total - the limit: what the track holds, and where the cut is (at least 1)
 * @attr {"moving"|"complete"} state - live while it moves; quiet once complete; none: a count (B)
 * @attr {"productive"|"expressive"} motion - how the band moves: productive (the default) for a
 *   count that changes many times an hour, expressive for a rare one (a rollout's steps)
 * @attr over-label - the word after the count past the limit (default "over": "· 6 over")
 * @slot - the words after the figure: "jobs waiting · sized for 24"
 * @csspart words - the line of words    @csspart value - the figure    @csspart over - the count over
 * @csspart track - the band's track    @csspart cut - the limit's cut
 * @cssprop --ma-b-text @cssprop --ma-live-text @cssprop --ma-a-text - a count, a band that moves, the count over
 * @cssprop --ma-productive @cssprop --ma-expressive - how long it moves, by motion (with their -spatial and -effects curves)
 */
export class MaBand extends LitElement {
  static properties = {
    value: { type: Number }, total: { type: Number }, state: { reflect: true }, motion: { reflect: true },
    overLabel: { attribute: 'over-label' },
  };
  static styles = [base, css`
    :host { display: block; color: var(--ma-fg-2);
      --t: var(--ma-productive); --move: var(--ma-productive-spatial); --fade: var(--ma-productive-effects); }
    :host([motion="expressive"]) { --t: var(--ma-expressive); --move: var(--ma-expressive-spatial); --fade: var(--ma-expressive-effects); }
    .words { margin: 0; font: var(--ma-weight-medium) var(--ma-size-label) / var(--ma-lh) var(--ma-sans); }
    .value { font: var(--ma-weight-medium) var(--ma-size-body) / 1 var(--ma-mono); font-variant-numeric: tabular-nums; color: var(--ma-fg); }
    .over { color: var(--ma-a-text); white-space: nowrap; }
    /* the track: three half-baselines, half a baseline under the words */
    .track { position: relative; height: calc(var(--ma-h) * 3); margin-top: var(--ma-h); pointer-events: none; }
    /* What the band shows through: the track and everything to its left, out to the window's edge.
       It stays still; the last dot column of every step on the track is left out (a comb), and the
       last one before the track, so the steps can be counted, and the band slides beneath it. The
       gap ends each step, so the slanted front cuts into the gap rather than the step's dots. Left
       of the track the band is faint: it comes from beyond the frame, and is not counted. */
    .window { position: absolute; inset: 0 0 0 -100vw; overflow: clip;
      -webkit-mask: var(--comb) 100% 0 / calc(100% - 100vw) 100% no-repeat, linear-gradient(rgb(0 0 0 / .35) 0 0) 0 0 / calc(100vw - var(--gap, 0px)) 100% no-repeat;
      mask: var(--comb) 100% 0 / calc(100% - 100vw) 100% no-repeat, linear-gradient(rgb(0 0 0 / .35) 0 0) 0 0 / calc(100vw - var(--gap, 0px)) 100% no-repeat; }
    .window { --comb: linear-gradient(#000 0 0); }
    :host([data-steps]) .window { --gap: var(--cell); --comb: repeating-linear-gradient(90deg, #000 0 calc(var(--step) - var(--cell)), transparent calc(var(--step) - var(--cell)) var(--step)); }
    /* the band: as wide as the window, its front (its right edge) a whole number of steps along
       the track. None: wholly off the window's left edge. */
    :host([data-ssr-x]) { --x: attr(data-ssr-x type(<percentage>)); }
    :host([data-ssr-empty]) { --x: calc(-100% - 100vw - var(--ma-h)); }
    .band { position: absolute; top: 0; bottom: 0; right: 0; width: calc(100% - 100vw); transform: translateX(var(--x)); }
    :host([data-ready]) .band { transition: transform var(--t) var(--move); }
    /* the dots: an SVG pattern from the band's left edge (a whole number of steps from the track's
       at rest), drawn on out to the window's edge; SVG keeps a fractional pitch exact, where a
       repeated CSS background would round it and drift off the steps */
    .band svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; color: var(--dot);
      clip-path: polygon(-100vw 0, 100% 0, calc(100% - var(--ma-h)) 100%, -100vw 100%); }
    .band circle { fill: currentColor; }
    :host([data-ready]) .band svg { transition: opacity var(--t) var(--fade); }
    .base { --dot: var(--ma-b-text); }
    :host([state="complete"]) .base, :host([state="moving"]) .base { --dot: var(--ma-fg-2); }
    .live { --dot: var(--ma-live-text); }
    .band .live { opacity: 0; }
    :host([state="moving"]) .band .live { opacity: 1; }
    :host([state="moving"]) .band .base { opacity: 0; }
    /* the cut: the limit, slanted as the front is, so a full band meets it exactly */
    .probe { position: absolute; width: var(--ma-r1); height: 0; visibility: hidden; }
    .cut { position: absolute; top: 0; right: 0; width: var(--ma-h); height: 100%; overflow: visible; }
    .cut line { stroke: var(--ma-fg-2); stroke-width: 1px; }
    :host([data-over]) .cut line { stroke: var(--ma-a-text); stroke-width: 2px; }
    :host([data-ready]) .cut line { transition: stroke var(--t) var(--fade); }
    @media (forced-colors: active) {
      .base, .live { --dot: CanvasText; }
      .cut line { stroke: CanvasText; }
      :host([data-over]) .cut line { stroke: Highlight; }
    }
  `];
  declare value: number;
  declare total: number;
  declare state: MaBandState | undefined;
  declare motion: 'productive' | 'expressive' | undefined;
  declare overLabel: string;
  #dots_: { w: number; h: number; cell: number; row: number } | null = null;
  #id = `ma-band-${++made}`;
  #ro?: ResizeObserver;
  constructor() { super(); this.value = 0; this.total = 1; this.overLabel = 'over'; }

  /** The count shown: a whole number from 0 up. */
  get count(): number { return Math.max(0, Math.round(Number(this.value) || 0)); }
  /** The limit: a whole number from 1 up. */
  get limit(): number { return Math.max(1, Math.round(Number(this.total) || 1)); }

  connectedCallback() { super.connectedCallback(); this.updateComplete.then(() => { const t = this.renderRoot.querySelector('.track'); if (t && this.isConnected) (this.#ro ??= new ResizeObserver(() => this.#measure())).observe(t); }); }
  disconnectedCallback() { super.disconnectedCallback(); this.#ro?.disconnect(); this.removeAttribute('data-ready'); }

  /* the dot pitch: each step a whole number of dot columns (two at least: a gap and a dot), so at
     rest the band's columns line up with the comb's; rows fill the track's height exactly */
  #measure() {
    const t = this.renderRoot.querySelector<HTMLElement>('.track'); if (!t) return;
    const { width: w, height: h } = t.getBoundingClientRect(); if (!w || !h) return;
    const r1 = this.renderRoot.querySelector('.probe')!.getBoundingClientRect().width || 6;
    const step = w / this.limit, k = Math.round(step / r1);
    const steps = k >= 2;   // narrower than two dot columns, a step can't be shown; the band is plain dots
    const cell = steps ? step / k : r1;
    const row = h / Math.max(1, Math.round(h / r1));
    this.toggleAttribute('data-steps', steps);
    this.style.setProperty('--step', `${step}px`);
    this.style.setProperty('--cell', `${cell}px`);
    const d = this.#dots_;
    if (!d || d.w !== w || d.h !== h || d.cell !== cell || d.row !== row) { this.#dots_ = { w, h, cell, row }; this.requestUpdate(); }
    /* nothing moves until it has been laid out once: the first value is where it starts */
    if (!this.hasAttribute('data-ready')) requestAnimationFrame(() => requestAnimationFrame(() => this.isConnected && this.toggleAttribute('data-ready', true)));
  }

  willUpdate() {
    if (isServer) {
      const n = this.count, of = this.limit;
      this.toggleAttribute('data-over', n > of);
      if (n > 0) this.setAttribute('data-ssr-x', `${(Math.min(n, of) - of) / of * 100}%`);
      else this.setAttribute('data-ssr-empty', '');
    }
  }
  updated(changed: PropertyValues<this>) {
    const n = this.count, of = this.limit;
    this.toggleAttribute('data-over', n > of);
    /* the front n steps along the track, held at the cut; none: off the window, past its slant */
    this.style.setProperty('--x', n > 0 ? `${(Math.min(n, of) - of) / of * 100}%` : 'calc(-100% - 100vw - var(--ma-h))');
    if (changed.has('total')) this.updateComplete.then(() => this.#measure());
  }

  #dots(layer: 'base' | 'live') {
    const d = this.#dots_; if (!d) return nothing;
    const id = `${this.#id}-${layer}`;
    return html`<svg class=${layer}>${svg`<defs><pattern id=${id} width=${d.cell} height=${d.row} patternUnits="userSpaceOnUse"><circle cx=${d.cell / 2} cy=${d.row / 2} r=${Math.min(d.cell, d.row) * .24}></circle></pattern></defs><rect x=${-FAR} y="0" width=${FAR + d.w} height=${d.h} fill="url(#${id})"></rect>`}</svg>`;
  }

  render() {
    const n = this.count, of = this.limit;
    return html`
      <p class="words" part="words"><span class="value" part="value">${n}</span> <slot></slot>${n > of ? html`<span class="over" part="over"> · ${n - of} ${this.overLabel}</span>` : nothing}</p>
      <div class="track" part="track" aria-hidden="true">
        <div class="window"><div class="band">${this.#dots('base')}${this.#dots('live')}</div></div>
        <i class="probe"></i>
        <svg class="cut" part="cut" viewBox="0 0 1 1" preserveAspectRatio="none"><line x1="1" y1="0" x2="0" y2="1" vector-effect="non-scaling-stroke"></line></svg>
      </div>`;
  }
}
