import { html } from 'lit';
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

export const Status = () => frame(html`${['passed', 'failed', 'running', 'queued'].map(s => html`<p><ma-status state=${s}></ma-status> ${s}</p>`)}`);

export const Row = {
  args: { state: 'running', progress: 0.4, conflict: '' },
  argTypes: { state: { control: 'select', options: ['running', 'passed', 'failed', 'queued'] }, conflict: { control: 'select', options: ['', 'yes'] } },
  render: (a: { state: string; progress: number; conflict: string }) => html`<main class="ma-grid" style="padding-block: var(--ma-lh)"><div class="ma-sub" style="grid-column: 1 / -1">
    <ma-row state=${a.state} .progress=${a.progress} conflict=${a.conflict || ''}><span slot="id">#4813</span>feat/lit-tokens<span slot="sub">eu-west · started 2 min ago</span><span slot="end">0:45</span></ma-row>
    <ma-row state="failed"><span slot="id">#4811</span>fix/rhythm<span slot="sub">staging · exit 1: baseline drift 2px</span><span slot="end">0:41</span></ma-row>
    <ma-row state="passed"><span slot="id">#4812</span>main<span slot="sub">eu-west</span><span slot="end">3:12</span></ma-row>
  </div></main>`,
};

export const Headline = {
  args: { text: 'Run 4811 failed on fix/rhythm', size: '1', break: false, organic: false },
  argTypes: { size: { control: 'select', options: ['1', '2'] } },
  render: (a: { text: string; size: string; break: boolean; organic: boolean }) => html`<main class="ma-grid" style="padding-block: var(--ma-lh)"><ma-headline style="grid-column: 1 / -1" size=${a.size} ?break=${a.break} ?organic=${a.organic}>${a.text}</ma-headline></main>`,
};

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
