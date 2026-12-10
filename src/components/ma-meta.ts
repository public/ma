import { LitElement, html, css } from 'lit';

/**
 * <ma-meta> — the compression band: dense facts in the machine's voice, exactly two baselines
 * (a half-baseline of air, one line, a half-baseline of air), ruled above and below. It sits
 * before an open headline so the eye is released into space after it.
 * Put each fact in its own element: <ma-meta><span>notes/014</span><span>6 min</span></ma-meta>
 * @cssprop --ma-mono @cssprop --ma-fg-2 @cssprop --ma-rule - its voice, its colour and its rule
 */
export class MaMeta extends LitElement {
  static styles = css`
    :host {
      display: flex; flex-wrap: wrap; gap: 0 var(--ma-r3); padding: var(--ma-h) 0;
      font: var(--ma-weight) var(--ma-size-micro) / var(--ma-lh) var(--ma-mono); color: var(--ma-fg-2);
      box-shadow: inset 0 1px var(--ma-rule), inset 0 -1px var(--ma-rule);
    }
  `;
  render() { return html`<slot></slot>`; }
}
