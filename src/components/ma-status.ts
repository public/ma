import { LitElement, html, css } from 'lit';

/**
 * <ma-status> — the state of something, as a shape. Shape carries the meaning; colour repeats it.
 *   settled / passed: circle (colour B)   failed / problem: triangle (colour A)
 *   running: an arc that turns while it runs (live)   queued: an empty circle
 * @attr {"passed"|"failed"|"running"|"queued"} state
 * @attr label - what to announce (defaults to the state)
 */
export class MaStatus extends LitElement {
  static properties = { state: { reflect: true }, label: {} };
  static styles = css`
    :host { display: inline-grid; place-items: center; width: 1em; height: 1em; vertical-align: -.125em; }
    i { display: block; }
    :host([state="passed"]) i { width: .7em; height: .7em; border-radius: 50%; background: var(--ma-b-text); }
    :host([state="failed"]) i { width: .8em; height: .7em; clip-path: polygon(50% 0, 100% 100%, 0 100%); background: var(--ma-a-text); }
    :host([state="queued"]) i { width: .7em; height: .7em; border-radius: 50%; box-shadow: inset 0 0 0 1.5px var(--ma-fg-2); }
    :host([state="running"]) i {
      width: .8em; height: .8em; border-radius: 50%;
      background: conic-gradient(var(--ma-live-text, var(--ma-live)) 0 30%, transparent 30%);
      -webkit-mask: radial-gradient(circle, transparent 45%, #000 47%); mask: radial-gradient(circle, transparent 45%, #000 47%);
      animation: turn var(--ma-spin) linear infinite;
    }
    @keyframes turn { to { rotate: 1turn; } }
  `;
  declare state: 'passed' | 'failed' | 'running' | 'queued';
  declare label: string | undefined;
  constructor() { super(); this.state = 'queued'; }
  updated() {
    this.setAttribute('role', 'img');
    this.setAttribute('aria-label', this.label || this.state);
  }
  render() { return html`<i></i>`; }
}
