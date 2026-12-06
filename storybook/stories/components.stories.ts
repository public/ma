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

/* ---- ma-rail: a CI run's test log, 412 lines, generated the same way every time ---- */
type RailMark = import('../../src/components/ma-rail.js').MaRailMark;
const seeded = (seed: number) => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const runLog = (n: number, errors: Record<number, string>) => {
  const r = seeded(4191), mods = ['ledger::export', 'currency::convert', 'currency::round', 'invoice::totals', 'retry::backoff', 'runner::pool', 'cache::keys', 'api::routes'];
  const tests = ['handles_empty', 'rounds_up', 'keeps_order', 'retries_three_times', 'parses_header', 'rejects_negative', 'caches_by_key', 'routes_v2'];
  const head = ['$ cargo test --workspace --locked', '   Compiling ledger v0.14.2', '   Compiling currency v0.9.0', '   Compiling api v1.31.0', '    Finished test [unoptimized + debuginfo] target(s) in 1m 52s', '     Running unittests src/lib.rs (target/debug/deps/ledger-3f1c0a)'];
  return Array.from({ length: n }, (_, k) => { const i = k + 1; return errors[i] ?? head[k] ?? `test ${mods[Math.floor(r() * 8)]}::${tests[Math.floor(r() * 8)]}_${i} ... ok`; });
};
const logStyle = html`<style>
  .log-line { font: 400 .8125rem / var(--ma-lh) var(--ma-mono); padding-inline: 0 var(--ma-r2); }
  .log-line b { display: inline-block; width: 5ch; padding-right: 1ch; text-align: right; font-weight: 400; color: var(--ma-fg-2); }
  .log-line[data-problem] b { color: var(--ma-a-text); font-weight: 600; }
  .run-facts { font: 400 .8125rem / var(--ma-lh) var(--ma-mono); color: var(--ma-fg-2); }
  .run-facts span { white-space: nowrap; }
</style>`;
const facts = (...f: string[]) => html`<span class="run-facts">${f.map((x, i) => html`${i ? ' · ' : ''}<span>${x}</span>`)}</span>`;
const logLines = (lines: string[], problems: number[]) => lines.map((t, k) => html`<div class="log-line" ?data-problem=${problems.includes(k + 1)}><b>${k + 1}</b>${t}</div>`);
const runErrors: Record<number, string> = {
  214: "thread 'ledger::export::writes_v1_header' panicked at src/export.rs:88:9", 215: '  left: "ledger,v1"  right: "ledger,v2"',
  342: 'error[E0308]: mismatched types: expected `Decimal`, found `f64` (src/round.rs:41)', 343: '    = note: rounding half-even needs an exact type',
  398: 'test result: FAILED. 611 passed; 2 failed; 4 ignored; finished in 41.07s',
};
const runMarks: RailMark[] = [
  { line: 214, kind: 'problem', label: "line 214: thread 'ledger::export::writes_v1_header' panicked at src/export.rs:88:9" },
  { line: 342, kind: 'problem', label: 'line 342: error[E0308]: mismatched types: expected `Decimal`, found `f64`' },
  { line: 398, kind: 'problem', label: 'line 398: test result: FAILED. 611 passed; 2 failed' },
  { line: 204, to: 226, kind: 'read', weight: .9, label: 'jon read lines 204–226 for 48 s, 1 h ago' },
  { line: 1, to: 18, kind: 'read', weight: .25, label: 'mira read lines 1–18 for 30 s, 9 d ago' },
  { line: 120, to: 141, kind: 'read', weight: .5, label: 'ana read lines 120–141 for 1 min 10 s, 2 d ago' },
  { line: 330, to: 352, kind: 'own', label: 'you read lines 330–352 for 1 min 35 s, 3 h ago' },
];
const railHead = html`<p slot="head">#4191 ${facts('feat/currency', 'test', 'failed in 7m 41s', '412 lines')}</p>`;
const railFrame = (body: TemplateResult) => html`${logStyle}<main class="ma-grid" style="padding-block: var(--ma-lh)"><div style="grid-column: 2 / -2; min-width: 0">${body}</div></main>`;

/** A run's log with its rail: three problems right of the line (numbers pushed apart, with leaders), reads left (darker: longer, more recent; yours in ink, wider). Point at a mark to name it; click it, or Next problem, to jump. The view is the thick part of the line, on a faint band. */
export const Rail = () => railFrame(html`<ma-rail label="run log" .marks=${runMarks}>${railHead}${logLines(runLog(412, runErrors), [214, 342, 398])}</ma-rail>`);

/** Problems crowded together and at both ends: the numbers push apart and stay off "line 1" and "line N"; the leaders show where each really is. */
export const RailCrowded = () => {
  const at = [1, 3, 150, 151, 153, 156, 160, 161, 409, 412];
  const errors = Object.fromEntries(at.map(l => [l, `error: test runner::pool::drains_${l} failed: worker exited with status 137`]));
  return railFrame(html`<ma-rail label="run log" .marks=${at.map(l => ({ line: l, kind: 'problem', label: `line ${l}: worker exited with status 137` }))}>
    <p slot="head">#4196 ${facts('main', 'test', 'failed', '412 lines')}</p>${logLines(runLog(412, errors), at)}</ma-rail>`);
};

/** A passed run, nothing marked: no problems, so there is no Next problem; lines fit, so there is no sideways strip. */
export const RailEmpty = () => railFrame(html`<ma-rail label="run log" .marks=${[]}>
  <p slot="head">#4197 ${facts('main', 'lint', 'passed', '120 lines')}</p>${logLines(runLog(120, {}).map(t => t.slice(0, 24)), [])}</ma-rail>`);

/** The app tracks reading, not the rail: it listens to ma-rail-view, and once the view has stayed put for two seconds marks those lines as your read. */
export const RailTracking = () => {
  let marks: RailMark[] = runMarks.filter(m => m.kind === 'problem'), still = 0;
  const seen = (e: CustomEvent<{ first: number; last: number }>) => {
    const rail = e.currentTarget as HTMLElement & { marks: RailMark[] }, { first, last } = e.detail;
    clearTimeout(still);
    still = window.setTimeout(() => {
      marks = [...marks.filter(m => m.kind !== 'own'), ...marks.filter(m => m.kind === 'own'), { line: first, to: last, kind: 'own', label: `you read lines ${first}–${last}, just now` }];
      rail.marks = marks;
    }, 2000);
  };
  return railFrame(html`<ma-rail label="run log" .marks=${marks} @ma-rail-view=${seen}>${railHead}${logLines(runLog(412, runErrors), [214, 342, 398])}</ma-rail>`);
};
