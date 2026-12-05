import type { ReactiveController, ReactiveControllerHost } from 'lit';

/* SettleController: a host is either settled or not. While it is not, it carries
   [data-unsettled] and the --ma-off custom property its styles use to set colour layers apart;
   settling animates --ma-off back to 0 with the settle curve. A refusal (jolt) sets it apart
   and lets it settle again. Components declare state; this controller owns how it moves. */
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
  /* something you did was refused: jump apart, then settle */
  jolt() {
    const el = this.host;
    el.removeAttribute('data-jolt');
    void el.offsetWidth;
    el.setAttribute('data-jolt', '');
    el.addEventListener('animationend', () => el.removeAttribute('data-jolt'), { once: true });
  }
}

export type SettleHost = ReactiveControllerHost & HTMLElement;
