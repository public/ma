import { html, nothing } from 'lit';
import type { TemplateResult } from 'lit';

export default { title: 'Components' };
const frame = (body: TemplateResult) => html`<main class="ma-grid" style="padding-block: var(--ma-lh)"><div style="grid-column: 2 / -2; display: grid; gap: var(--ma-lh); justify-items: start">${body}</div></main>`;

export const Button = {
  args: { label: 'Rerun', variant: '', disabled: false },
  argTypes: { variant: { control: 'select', options: ['', 'quiet'] } },
  render: ({ label, variant, disabled }: { label: string; variant: string; disabled: boolean }) => frame(html`<ma-button variant=${variant} ?disabled=${disabled}>${label}</ma-button>`),
};
export const ButtonSet = () => frame(html`
  <div style="display: flex; gap: var(--ma-h); flex-wrap: wrap">
    <ma-button>Rerun</ma-button><ma-button variant="quiet">Cancel</ma-button><ma-button disabled>Queued…</ma-button>
  </div>
  <ma-button>A long label that wraps onto a second line when the space runs out, as on a phone</ma-button>`);

export const Field = {
  args: { label: 'Display name', value: '', placeholder: 'lowercase letters, digits and -', required: true, pattern: '[a-z0-9-]+' },
  render: (a: { label: string; value: string; placeholder: string; required: boolean; pattern: string }) => frame(html`<ma-field label=${a.label} .value=${a.value} placeholder=${a.placeholder} ?required=${a.required} pattern=${a.pattern} message-missing="Give it a name" message-mismatch="Only lowercase letters, digits and -"></ma-field>`),
};

/** Every state, with its word: squircle act on it, circle settled, triangle a problem, arc happening; skipped never ran. */
export const Status = () => frame(html`${[['needs-you', 'needs you'], ['failed', 'failed'], ['running', 'running'], ['queued', 'queued'], ['passed', 'passed'], ['skipped', 'skipped']].map(([s, w]) => html`<p><ma-status state=${s}></ma-status> ${w}</p>`)}`);

/** A list of runs on the page's columns: one running (its rule fills), one failed, one passed, one skipped. */
export const Row = {
  args: { state: 'running', progress: 40, conflict: '', moire: 'over', mark: false },
  argTypes: { state: { control: 'select', options: ['running', 'needs-you', 'passed', 'failed', 'queued', 'skipped'] }, conflict: { control: 'select', options: ['', '#4812 is also deploying to eu-west'] }, moire: { control: 'select', options: ['over', 'beside', 'off'] }, progress: { control: { type: 'range', min: 0, max: 100 } } },
  render: (a: { state: string; progress: number; conflict: string; moire: string; mark: boolean }) => html`<main class="ma-grid" style="padding-block: var(--ma-lh)"><div class="ma-sub" style="grid-column: 2 / -2">
    <ma-row state=${a.state} .progress=${a.progress} ?mark=${a.mark} conflict=${a.conflict || nothing} moire=${a.moire}><span slot="id">#4813</span>feat/lit-tokens<span slot="sub">eu-west · started 2 min ago</span><span slot="end">0:45</span></ma-row>
    <ma-row state="failed"><span slot="id">#4811</span>fix/rhythm<span slot="sub">staging · exit 1: baseline drift 2px</span><span slot="end">0:41</span></ma-row>
    <ma-row state="passed"><span slot="id">#4812</span>main<span slot="sub">eu-west</span><span slot="end">3:12</span></ma-row>
    <ma-row state="skipped"><span slot="id">#4810</span>docs/typo<span slot="sub">no code changed</span><span slot="end">–</span></ma-row>
  </div></main>`,
};

/** Two runs in conflict, the moiré over the rows, beside them, and off: the reason shows in each. */
export const RowConflict = () => html`<main class="ma-grid" style="padding-block: var(--ma-lh)">${(['over', 'beside', 'off'] as const).map(m => html`
  <p class="ma-meta-line" style="grid-column: 2 / -2">moire="${m}"</p>
  <div class="ma-sub" style="grid-column: 2 / -2; margin-bottom: var(--ma-lh)">
    <ma-row state="running" progress="62" conflict="#4812 is also deploying to eu-west" moire=${m}><span slot="id">#4813</span>feat/lit-tokens<span slot="sub">eu-west · started 2 min ago</span><span slot="end">1:10</span></ma-row>
    <ma-row state="needs-you" conflict="#4813 is also deploying to eu-west" moire=${m}><span slot="id">#4812</span>main<span slot="sub">waiting for an approval</span><span slot="end">4:02</span></ma-row>
  </div>`)}</main>`;

/** An app styling the row's parts from outside, keeping the roles: a thicker bar, a stronger rule, no end column. */
export const RowParts = () => html`<style>
  .styled::part(progress) { height: 6px; } .styled::part(rule) { background: var(--ma-fg-2); }
  .styled::part(end) { display: none; }
</style><main class="ma-grid" style="padding-block: var(--ma-lh)"><div class="ma-sub" style="grid-column: 2 / -2">
  <ma-row class="styled" state="running" progress="35"><span slot="id">#4813</span>feat/lit-tokens<span slot="sub">eu-west</span><span slot="end">0:20</span></ma-row>
  <ma-row class="styled" state="passed"><span slot="id">#4812</span>main<span slot="sub">eu-west</span><span slot="end">3:12</span></ma-row>
</div></main>`;

export const Headline = {
  args: { text: 'Run 4811 failed on fix/rhythm', size: '1', break: false, organic: false },
  argTypes: { size: { control: 'select', options: ['1', '2'] } },
  render: (a: { text: string; size: string; break: boolean; organic: boolean }) => html`<main class="ma-grid" style="padding-block: var(--ma-lh)"><ma-headline style="grid-column: 1 / -1" size=${a.size} ?break=${a.break} ?organic=${a.organic}>${a.text}</ma-headline></main>`,
};

/** The mark on a list of claims, each with its own seed, so no two strokes are alike; switch the theme to see it faint on dark. */
export const MarkSeeds = () => frame(html`
  ${[0, 1, 2, 3].map(seed => html`<p style="font: 400 var(--ma-r4)/calc(var(--ma-lh) * 2) var(--ma-serif)">seed ${seed}: <ma-mark seed=${seed}>the runner came back</ma-mark></p>`)}
  <p style="font: italic 400 var(--ma-r5)/calc(var(--ma-lh) * 2) var(--ma-serif)"><ma-mark seed="7">Ship the part that matters.</ma-mark></p>`);

export const MetaAndMark = () => frame(html`
  <ma-meta>fix/rhythm · ci-vm-2 · 17 min ago</ma-meta>
  <p>The one claim that matters gets <ma-mark>a hand-drawn mark</ma-mark>, once per page.</p>`);

export const Mix = {
  args: { unsettled: true },
  render: (a: { unsettled: boolean }) => html`<main class="ma-grid" style="padding-block: var(--ma-lh)"><ma-mix style="grid-column: 1 / -1; font: 300 var(--ma-r6)/calc(var(--ma-lh) * 3) var(--ma-serif)" ?unsettled=${a.unsettled}>Waiting for a runner</ma-mix></main>`,
};

/** Two things in conflict: the field moves only while the conflict lasts. */
export const Moire = () => html`<div style="position: relative; height: 60vh"><ma-moire style="position: absolute; inset: 0"></ma-moire></div>`;

export const RefAndNote = () => frame(html`<p style="max-width: 40rem">Logs are kept for 30 days<ma-ref for="n1"></ma-ref> after a run ends.</p><ma-note id="n1">Set for the whole service; a branch can only shorten it.</ma-note>`);
