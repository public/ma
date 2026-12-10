import type { ReactiveController, ReactiveControllerHost } from 'lit';

/* SettleController: a host is either settled or not. While it is not, it carries
   [data-unsettled] and the --ma-off custom property its styles use to set colour layers apart;
   settling sets --ma-off back to 0, which the host's styles move with the settle curve. A refusal
   (jolt) marks the host [data-jolt] for the length of one animation, which the host's styles shake
   it with; the mark goes when that animation ends, in the host or in its shadow root. ma-mix's
   unsettled and ma-field's refusal move through it. Components declare state; this controller
   owns how it moves. */
export class SettleController implements ReactiveController {
  host: SettleHost;
  apart: string;
  declare settled: boolean;
  constructor(host: SettleHost, { apart = '3px' }: { apart?: string } = {}) {
    this.host = host;
    this.apart = apart;
    host.addController(this);
  }
  hostConnected() { this.settled = !this.host.hasAttribute('data-unsettled'); }
  unsettle() {
    this.settled = false;
    this.host.setAttribute('data-unsettled', '');
    this.host.style.setProperty('--ma-off', this.apart);
  }
  settle() {
    this.settled = true;
    this.host.removeAttribute('data-unsettled');
    this.host.style.setProperty('--ma-off', '0px');
  }
  /* something you did was refused: [data-jolt] for one animation (restarted if one is running) */
  #joltEnd?: AbortController;
  jolt() {
    const el = this.host;
    this.#joltEnd?.abort();
    el.removeAttribute('data-jolt');
    void el.offsetWidth;
    el.setAttribute('data-jolt', '');
    const end = this.#joltEnd = new AbortController();
    const done = () => { end.abort(); el.removeAttribute('data-jolt'); };
    /* the animation may run on the host or on an element in its shadow root, whose animationend
       does not leave the shadow root */
    for (const t of new Set<EventTarget>([el, (el as SettleHost & { renderRoot?: EventTarget }).renderRoot ?? el])) t.addEventListener('animationend', done, { signal: end.signal });
  }
}

export type SettleHost = ReactiveControllerHost & HTMLElement;
