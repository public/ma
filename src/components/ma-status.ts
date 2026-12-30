import { LitElement, html, css, isServer } from 'lit';

/** The states ma-status draws. ma-row takes the same set. */
export type MaState = 'passed' | 'failed' | 'running' | 'queued' | 'needs-you' | 'skipped';

/* what each state says when announced: the attribute value, in words */
const WORDS: Record<MaState, string> = { passed: 'passed', failed: 'failed', running: 'running', queued: 'queued', 'needs-you': 'needs you', skipped: 'skipped' };

/**
 * <ma-status> — the state of something, as a shape. Shape carries the meaning; colour repeats it.
 * The shapes are ma's: squircle = act on it, circle = settled, triangle = a problem, arc = happening.
 *   needs-you: a filled squircle (colour A): someone has to act
 *   passed: a filled circle (colour B)   failed: a triangle (colour A)
 *   running: an arc that turns while it runs (live)   queued: an empty circle, waiting
 *   skipped: a dimmed ring crossed through: it never ran (not a problem, so no problem colour)
 * Put the state's word next to it (a label, a row's text): the shape is small, and skipped and
 * queued are both quiet rings.
 * @attr {"passed"|"failed"|"running"|"queued"|"needs-you"|"skipped"} state
 * @attr label - what to announce (defaults to the state, in words: "needs you")
 * @cssprop --ma-a-text @cssprop --ma-b-text @cssprop --ma-live @cssprop --ma-live-text @cssprop --ma-fg-2 - the shapes' colours
 * @cssprop --ma-spin - one turn of the running arc (0s with reduced motion: it stops)
 */
export class MaStatus extends LitElement {
  static properties = { state: { reflect: true }, label: {} };
  static styles = css`
    :host { display: inline-grid; place-items: center; width: 1em; height: 1em; vertical-align: -.125em; }
    i { display: block; }
    :host([state="passed"]) i { width: .7em; height: .7em; border-radius: 50%; background: var(--ma-b-text); }
    :host([state="failed"]) i { width: .8em; height: .7em; clip-path: polygon(50% 0, 100% 100%, 0 100%); background: var(--ma-a-text); }
    :host([state="needs-you"]) i { width: .72em; height: .72em; border-radius: 50%; corner-shape: squircle; background: var(--ma-a-text); }
    @supports not (corner-shape: squircle) { :host([state="needs-you"]) i { border-radius: 28%; } }
    :host([state="queued"]) i { width: .7em; height: .7em; border-radius: 50%; box-shadow: inset 0 0 0 1.5px var(--ma-fg-2); }
    /* dimmed toward the surface, but still 3:1 against it, so the shape is seen */
    :host([state="skipped"]) i {
      --c: color-mix(in srgb, var(--ma-fg-2) 72%, var(--ma-bg));
      width: .7em; height: .7em; border-radius: 50%; box-shadow: inset 0 0 0 1.5px var(--c);
      background: linear-gradient(135deg, transparent calc(50% - .5px), var(--c) calc(50% - .5px) calc(50% + .5px), transparent calc(50% + .5px));
    }
    :host([state="running"]) i {
      width: .8em; height: .8em; border-radius: 50%;
      color: var(--ma-live-text, var(--ma-live));
      background: conic-gradient(from 225deg, currentColor 0 75%, transparent 75%);
      -webkit-mask: radial-gradient(farthest-side, transparent calc(100% - 2px), #000 calc(100% - 2px));
      mask: radial-gradient(farthest-side, transparent calc(100% - 2px), #000 calc(100% - 2px));
      animation: turn var(--ma-spin) linear infinite;
    }
    /* Preserve the shapes rather than letting forced colours erase gradients and shadows. */
    @media (forced-colors: active) {
      i { forced-color-adjust: none; }
      :host([state="passed"]) i, :host([state="failed"]) i, :host([state="needs-you"]) i { background: CanvasText; }
      :host([state="queued"]) i { box-shadow: inset 0 0 0 1.5px CanvasText; }
      :host([state="skipped"]) i { --c: CanvasText; }
      :host([state="running"]) i { color: CanvasText; }
    }
    @keyframes turn { to { rotate: 1turn; } }
  `;
  declare state: MaState;
  declare label: string | undefined;
  constructor() { super(); this.state = 'queued'; }
  willUpdate() { if (isServer) this.#semantics(); }
  #semantics() {
    this.setAttribute('role', 'img');
    this.setAttribute('aria-label', this.label || WORDS[this.state] || this.state);
  }
  updated() { this.#semantics(); }
  render() { return html`<i></i>`; }
}
