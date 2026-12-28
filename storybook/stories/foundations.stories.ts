import { html } from 'lit';
import type { TemplateResult } from 'lit';

export default { title: 'Foundations' };

const page = (body: TemplateResult) => html`<main class="ma-grid" style="padding-block: var(--ma-lh)">${body}</main>`;

/** The three voices: what a person wrote, the interface, and what the machine reports. */
export const Voices = () => page(html`
  <div class="ma-sub">
    <p style="grid-column: 1 / -1; font: 400 var(--ma-r5)/calc(var(--ma-lh) * 2) var(--ma-serif)">“Bump the lockfile and rerun the rhythm tests”</p>
    <p style="grid-column: 1 / -1; font: 400 var(--ma-r3)/var(--ma-lh) var(--ma-sans)">Rerun only the failed jobs; the passed ones are kept</p>
    <p style="grid-column: 1 / -1; font: 400 var(--ma-r2)/var(--ma-lh) var(--ma-mono)">run 4811 · commit 9f2c41ab · ci-vm-2 · exit 1</p>
  </div>`);

/** The scale: every size comes from --ma-unit and --ma-ratio. */
export const Scale = () => page(html`
  <div style="grid-column: 2 / -2">
    ${['r7', 'r6', 'r5', 'r4', 'r3', 'r2', 'r1'].map(r => html`<p style="font: 400 var(--ma-${r}) / calc(var(--ma-lh) * 2) var(--ma-sans); margin: 0">--ma-${r} <span style="font: var(--ma-r1)/1 var(--ma-mono); color: var(--ma-fg-2)">ma ma ma</span></p>`)}
  </div>`);

/** Colour by role, never alone: each with its word and its shape. */
export const ColourRoles = () => page(html`
  <div style="grid-column: 2 / -2; display: grid; gap: var(--ma-lh)">
    <p><ma-status state="failed"></ma-status> <b style="color: var(--ma-a-text)">Colour A</b>: needs you, or a problem</p>
    <p><ma-status state="passed"></ma-status> <b style="color: var(--ma-b-text)">Colour B</b>: information, settled</p>
    <p><ma-status state="running"></ma-status> <b style="color: var(--ma-live-text)">Live</b>: running, or wider than asked</p>
    <p><ma-status state="queued"></ma-status> <b>Ink</b>: everything else</p>
  </div>`);

/** Turn on Structure in the toolbar to see the columns and baselines. */
export const GridAndBaseline = () => page(html`
  <h1 style="font: 400 var(--ma-r5) / calc(var(--ma-lh) * 2) var(--ma-serif)">The section edge</h1>
  <p style="grid-column: 4 / -2">The reading edge, where running text starts. Every line sits on a baseline, and every gap is a whole number of half-baselines.</p>`);

/** Motion by frequency: press each to see it once. Productive is short with no overshoot; expressive is longer and its movement overshoots a little; the afterglow only fades, and reduced motion keeps it. */
export const MotionByFrequency = () => {
  const play = (e: Event) => {
    const row = (e.target as Element).closest('.demo')!;
    const dot = row.querySelector<HTMLElement>('.dot')!;
    if (row.hasAttribute('data-glow')) { dot.classList.remove('lit'); void dot.offsetWidth; dot.classList.add('lit'); return; }
    dot.classList.toggle('there');
  };
  const demo = (label: string, note: string, style: string, glow = false) => html`
    <div class="demo" ?data-glow=${glow} style="grid-column: 2 / -2; display: grid; grid-template-columns: 9rem 1fr; grid-auto-rows: minmax(var(--ma-lh), auto); gap: 0 var(--ma-r3); align-items: center; margin-bottom: var(--ma-lh)">
      <button class="ma-quiet" @click=${play}>${label}</button>
      <div style="position: relative; height: var(--ma-lh)"><span class="dot" style=${style}></span></div>
      <span style="grid-column: 1 / -1; font: 400 .8125rem / var(--ma-lh) var(--ma-mono); color: var(--ma-fg-2)">${note}</span>
    </div>`;
  return page(html`
    <style>
      .dot { position: absolute; left: 0; top: 0; width: var(--ma-lh); height: var(--ma-lh); border-radius: 50%; background: var(--ma-b-text); }
      .dot.there { left: calc(100% - var(--ma-lh)); }
      [data-glow] .dot { left: 0; width: 100%; border-radius: 0; background: var(--ma-raised); opacity: 0; }
      [data-glow] .dot.lit { animation: ma-story-glow var(--ma-afterglow) var(--ma-productive-effects); }
      @keyframes ma-story-glow { from { opacity: 1; } to { opacity: 0; } }
    </style>
    ${demo('Productive', '--ma-productive, --ma-productive-spatial: met often, so short, no overshoot', 'transition: left var(--ma-productive) var(--ma-productive-spatial)')}
    ${demo('Expressive', '--ma-expressive, --ma-expressive-spatial: a rare moment, longer, comes to rest', 'transition: left var(--ma-expressive) var(--ma-expressive-spatial)')}
    ${demo('Afterglow', '--ma-afterglow: stays lit and fades; opacity only, kept under reduced motion', '', true)}`);
};
