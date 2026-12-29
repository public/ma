import { LitElement, html, css, nothing, isServer } from 'lit';
import type { TemplateResult } from 'lit';
import { base } from '../core/shared.js';

/** Where a term stands: running, ran to its end, or stopped early by a person. */
export type MaTermState = 'active' | 'expired' | 'stopped';

const DAY = 864e5;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/* "1 Dec": the day in UTC, so a date reads the same in every time zone */
const dayMonth = (d: Date) => `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;

/**
 * <ma-term> — the lifetime of something with a term (a token, a grant, a lease), from its start to
 * its set end, said in words as well as drawn. Three lines, six half-baselines:
 *   active:   "8 days left" at today       ━━━━━━━━━━━━──────────┃   started 2 Nov … ends 12 Dec
 *   expired:  "expired" at end            ━━━━━━━━━━━━━━━━━━━━━━┃   started 1 Sep … ended 1 Dec, as set
 *             (the whole term filled, dimmed: it ran out on its own)
 *   stopped:  "revoked 4 Dec by dana · 8 days unused" at the cut
 *                                         ━━━━━━━━━━━━┃▭▭▭▭▭▭▭▭▭┃  started 2 Nov … would end 12 Dec
 *             (cut short in colour B, a person's act; the days it never used left empty)
 * The bar is aria-hidden; the words carry the meaning.
 * @attr {"active"|"expired"|"stopped"} state
 * @attr start - when the term began (an ISO date)    @attr end - its set end (an ISO date)
 * @attr stop - when a person stopped it (state="stopped")    @attr by - who stopped it
 * @attr verb - the word for stopping it (default "stopped"; "revoked" for a token)
 * @attr now - today, for an active term (an ISO date; default the current date when it renders)
 * @prop format - (date: Date) => string, how dates are written (default "1 Dec", in UTC)
 * @csspart note - the line above the bar    @csspart bar - the bar
 * @csspart start - the start's words    @csspart end - the end's words
 * @cssprop --ma-fg @cssprop --ma-fg-2 @cssprop --ma-b-text - its colours    @cssprop --ma-sans @cssprop --ma-mono - its voices
 */
export class MaTerm extends LitElement {
  static properties = {
    state: { reflect: true }, start: {}, end: {}, stop: {}, by: {}, verb: {}, now: {}, format: { attribute: false },
  };
  static styles = [base, css`
    :host { display: block; font: var(--ma-weight) var(--ma-size-small) / var(--ma-lh) var(--ma-sans); color: var(--ma-fg-2); }
    :host([data-ssr-at]) { --at: attr(data-ssr-at type(<number>)); }
    .v { font: var(--ma-weight) var(--ma-size-micro) / 1 var(--ma-mono); font-variant-numeric: tabular-nums; }
    /* the note sits at its point on the bar: ending there when the point is past halfway, starting
       there before it; it moves off the point rather than out of the box when it is long */
    .note { display: grid; }
    .note .say { display: block; min-width: fit-content; }
    .note[data-side="before"] .say { justify-self: start; width: calc(var(--at) * 100%); text-align: end; }
    .note[data-side="after"] .say { justify-self: end; width: calc((1 - var(--at)) * 100%); text-align: start; }
    :host([state="stopped"]) .act { color: var(--ma-b-text); }
    .bar { position: relative; height: var(--ma-lh); }
    .bar i { position: absolute; top: calc(50% - 2px); height: 4px; }
    /* what has run: ink while it runs, dimmed once the term has run out */
    .used { left: 0; width: calc(var(--at) * 100%); background: var(--ma-fg); }
    :host([state="expired"]) .used { background: var(--ma-fg-2); }
    /* still to come (active): the term's own line */
    .bar .rest { left: calc(var(--at) * 100%); right: 0; top: calc(50% - .5px); height: 1px; background: var(--ma-fg-2); }
    /* never used (stopped): left empty */
    .unused { left: calc(var(--at) * 100%); right: 0; box-shadow: inset 0 0 0 1px var(--ma-fg-2); }
    .bar b { position: absolute; top: 0; bottom: 0; width: 2px; }
    .end-tick { right: 0; background: var(--ma-fg-2); }
    .cut { left: calc(var(--at) * 100% - 1px); background: var(--ma-b-text); }
    :host(:not([state="active"])) .rest, :host(:not([state="stopped"])) :is(.unused, .cut) { display: none; }
    .ends { display: flex; flex-wrap: wrap; justify-content: space-between; column-gap: var(--ma-r3); }
    @media (forced-colors: active) {
      .used, .rest, .end-tick { background: CanvasText; }
      .unused { box-shadow: inset 0 0 0 1px CanvasText; }
      .cut { background: Highlight; }
    }
  `];
  declare state: MaTermState;
  declare start: string | undefined;
  declare end: string | undefined;
  declare stop: string | undefined;
  declare by: string | undefined;
  declare verb: string;
  declare now: string | undefined;
  declare format: (d: Date) => string;
  constructor() { super(); this.state = 'active'; this.verb = 'stopped'; this.format = dayMonth; }

  #date(v: string | undefined): Date | null { if (!v) return null; const d = new Date(v); return isNaN(+d) ? null : d; }
  /** Where the bar's mark stands, from 0 (the start) to 1 (the set end). */
  get at(): number {
    const s = this.#date(this.start), e = this.#date(this.end);
    if (this.state === 'expired') return 1;
    const p = this.state === 'stopped' ? this.#date(this.stop) : this.#date(this.now) ?? new Date();
    if (!s || !e || !p || +e <= +s) return 0;
    return Math.max(0, Math.min(1, (+p - +s) / (+e - +s)));
  }

  /* the words: the interface's voice, with the machine's values (dates, counts) in its own */
  #words(): { note: TemplateResult; start: TemplateResult; end: TemplateResult } {
    const s = this.#date(this.start), e = this.#date(this.end), f = (d: Date | null) => html`<span class="v">${d ? this.format(d) : '–'}</span>`;
    const start = html`started ${f(s)}`;
    if (this.state === 'expired') return { note: html`expired`, start, end: html`ended ${f(e)}, as set` };
    if (this.state === 'stopped') {
      const p = this.#date(this.stop), unused = p && e ? Math.max(0, Math.round((+e - +p) / DAY)) : 0;
      /* colour B on the person's act only: who stopped it, and when */
      return { note: html`<span class="act">${this.verb} ${f(p)}${this.by ? html` by ${this.by}` : nothing}</span>${unused ? html` · <span class="v">${unused}</span> ${unused === 1 ? 'day' : 'days'} unused` : nothing}`, start, end: html`would end ${f(e)}` };
    }
    const now = this.#date(this.now) ?? new Date(), left = e ? Math.ceil((+e - +now) / DAY) : 0;
    return { note: left > 0 ? html`<span class="v">${left}</span> ${left === 1 ? 'day' : 'days'} left` : html`ends today`, start, end: html`ends ${f(e)}` };
  }

  willUpdate() { if (isServer) this.setAttribute('data-ssr-at', String(this.at)); }
  updated() { this.style.setProperty('--at', String(this.at)); }

  render() {
    const w = this.#words();
    return html`
      <div class="note" part="note" data-side=${this.at >= .5 ? 'before' : 'after'}><span class="say">${w.note}</span></div>
      <div class="bar" part="bar" aria-hidden="true"><i class="used"></i><i class="rest"></i><i class="unused"></i><b class="end-tick"></b><b class="cut"></b></div>
      <div class="ends"><span part="start">${w.start}</span><span part="end">${w.end}</span></div>`;
  }
}
