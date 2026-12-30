import type { ReactiveController, ReactiveControllerHost } from 'lit';

/* A resolution query stops matching when DPR changes. Rearm it for the new value before refitting,
   and remove it with the host; a resize observer alone need not fire when only DPR changes. */
export class DprController implements ReactiveController {
  #query?: MediaQueryList;
  constructor(host: ReactiveControllerHost, private refit: () => void) { host.addController(this); }
  hostConnected() { this.#watch(); }
  hostDisconnected() { this.#query?.removeEventListener('change', this.#changed); this.#query = undefined; }
  #changed = () => { this.#watch(); this.refit(); };
  #watch() {
    this.#query?.removeEventListener('change', this.#changed);
    this.#query = matchMedia(`(resolution: ${devicePixelRatio || 1}dppx)`);
    this.#query.addEventListener('change', this.#changed);
  }
}
