import { html, nothing } from 'lit';
import type { TemplateResult } from 'lit';
import type { MaInkRenderer } from '../../src/core/ink-renderer.js';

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
  args: { state: 'running', kind: '', progress: 40, total: 100, conflict: '', moire: 'beside', mark: false },
  argTypes: { kind: { control: 'select', options: ['', 'count', 'steps', 'estimate', 'held'] }, total: { control: { type: 'number', min: 1 } }, state: { control: 'select', options: ['running', 'needs-you', 'passed', 'failed', 'queued', 'skipped'] }, conflict: { control: 'select', options: ['', '#4812 is also deploying to eu-west'] }, moire: { control: 'select', options: ['beside', 'off'] }, progress: { control: { type: 'range', min: 0, max: 100 } } },
  render: (a: { state: string; kind: string; progress: number; total: number; conflict: string; moire: string; mark: boolean }) => html`<main class="ma-grid" style="padding-block: var(--ma-lh)"><div class="ma-sub" style="grid-column: 2 / -2">
    <ma-row state=${a.state} progress-kind=${a.kind || nothing} .progress=${a.progress} .total=${a.total} ?mark=${a.mark} conflict=${a.conflict || nothing} moire=${a.moire}><span slot="id">#4813</span>feat/lit-tokens<span slot="sub">eu-west · started 2 min ago</span><span slot="end">0:45</span></ma-row>
    <ma-row state="failed"><span slot="id">#4811</span>fix/rhythm<span slot="sub">staging · exit 1: baseline drift 2px</span><span slot="end">0:41</span></ma-row>
    <ma-row state="passed"><span slot="id">#4812</span>main<span slot="sub">eu-west</span><span slot="end">3:12</span></ma-row>
    <ma-row state="skipped"><span slot="id">#4810</span>docs/typo<span slot="sub">no code changed</span><span slot="end">–</span></ma-row>
  </div></main>`,
};

/** Progress takes the form of what is known, always on the rule: a count, steps, an estimate (under
 *  and over its usual time), held for a person (colour A only on the held step and its word), and a run once approved; the last row draws
 *  its fill by hand, the one run a person is waiting on. */
export const RowProgress = () => html`<main class="ma-grid" style="padding-block: var(--ma-lh)"><div class="ma-sub" style="grid-column: 2 / -2">
  <ma-row state="running" progress-kind="count" progress="212" total="330"><span slot="id">#5521</span>test (linux)<span slot="sub">212 of 330 tests · runner-1</span><span slot="end">4:10</span></ma-row>
  <ma-row state="running" progress-kind="steps" progress="2" total="5"><span slot="id">#5522</span>deploy → eu-west<span slot="sub">step 3 of 5: migrate</span><span slot="end">3:30</span></ma-row>
  <ma-row state="running" progress-kind="estimate" progress="9" total="11"><span slot="id">#5523</span>e2e (chrome)<span slot="sub">usually 11 · 9 min so far</span><span slot="end">9:02</span></ma-row>
  <ma-row state="running" progress-kind="estimate" progress="13" total="11"><span slot="id">#5520</span>e2e (firefox)<span slot="sub">usually 11 · 13 min so far</span><span slot="end">13:02</span></ma-row>
  <ma-row state="needs-you" progress-kind="held" progress="3" total="5"><span slot="id">#5524</span>main → production<span slot="sub">waits for your approval before roll out</span><span slot="end">–</span></ma-row>
  <ma-row state="running" progress-kind="steps" progress="3" total="5"><span slot="id">#5519</span>main → staging<span slot="sub">approved · step 4 of 5: roll out</span><span slot="end">5:12</span></ma-row>
  <ma-row state="running" progress-kind="count" progress="34" total="120" mark><span slot="id">#5525</span>fix/retry · e2e<span slot="sub">re-run by sam, who is waiting on it · 34 of 120</span><span slot="end">2:02</span></ma-row>
</div></main>`;

/** Two runs deploying to one target, with a run between them that does not conflict: one field
 *  beside both, its ends cut, forming once when the conflict starts (switch "conflict" off and on to
 *  see it form and fade), in each pattern; then moire="off", where the reason still shows. */
export const RowConflict = {
  args: { conflict: true, pattern: 'dots' },
  argTypes: { pattern: { control: 'select', options: ['dots', 'lines', 'rings'] } },
  render: (a: { conflict: boolean; pattern: string }) => html`<main class="ma-grid" style="padding-block: var(--ma-lh)">${(['beside', 'off'] as const).map(m => html`
    <p class="ma-meta-line" style="grid-column: 2 / -2">moire="${m}"${m === 'beside' ? html` moire-pattern="${a.pattern}"` : nothing}</p>
    <div class="ma-sub" style="grid-column: 2 / -2; margin-bottom: var(--ma-lh)">
      <ma-row state="running" progress="62" conflict=${a.conflict ? '#4812 is also deploying to eu-west' : nothing} moire=${m} moire-pattern=${a.pattern}><span slot="id">#4813</span>feat/lit-tokens<span slot="sub">→ eu-west · started 2 min ago</span><span slot="end">1:10</span></ma-row>
      <ma-row state="running" progress="30"><span slot="id">#4814</span>docs/runners<span slot="sub">→ staging</span><span slot="end">0:40</span></ma-row>
      <ma-row state="running" progress="80" conflict=${a.conflict ? '#4813 is also deploying to eu-west' : nothing} moire=${m} moire-pattern=${a.pattern}><span slot="id">#4812</span>main<span slot="sub">→ eu-west</span><span slot="end">4:02</span></ma-row>
    </div>`)}</main>`,
};

/** The three patterns side by side, each beside its own pair of conflicting runs. */
export const RowConflictPatterns = () => html`<main class="ma-grid" style="padding-block: var(--ma-lh)">${(['dots', 'lines', 'rings'] as const).map(p => html`
  <p class="ma-meta-line" style="grid-column: 2 / -2">moire-pattern="${p}"</p>
  <div class="ma-sub" style="grid-column: 2 / -2; margin-bottom: var(--ma-lh)">
    <ma-row state="running" progress="62" conflict="#4812 is also deploying to eu-west" moire-pattern=${p}><span slot="id">#4813</span>feat/lit-tokens<span slot="sub">→ eu-west</span><span slot="end">1:10</span></ma-row>
    <ma-row state="running" progress="80" conflict="#4813 is also deploying to eu-west" moire-pattern=${p}><span slot="id">#4812</span>main<span slot="sub">→ eu-west</span><span slot="end">4:02</span></ma-row>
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

/** Two things in conflict, on their own: the field forms once, then holds still. */
export const Moire = {
  args: { pattern: 'dots' },
  argTypes: { pattern: { control: 'select', options: ['dots', 'lines', 'rings'] } },
  render: (a: { pattern: string }) => html`<main class="ma-grid" style="padding-block: var(--ma-lh)"><div style="grid-column: 2 / 6; position: relative; height: calc(var(--ma-lh) * 6)"><ma-moire pattern=${a.pattern}></ma-moire></div></main>`,
};

export const RefAndNote = () => frame(html`<p style="max-width: 40rem">Logs are kept for 30 days<ma-ref for="n1"></ma-ref> after a run ends.</p><ma-note id="n1">Set for the whole service; a branch can only shorten it.</ma-note>`);

/* ── coachmarks: marks drawn by hand, on what a person did or must check ── */
const sec = (title: string, body: TemplateResult) => html`<section class="ma-sub" style="grid-column: 2 / -2; display: grid; grid-template-columns: subgrid; row-gap: var(--ma-h); align-content: start">
  <h3 style="grid-column: 1 / -1; margin: 0; font: 600 .875rem / var(--ma-lh) var(--ma-sans)">${title}</h3>${body}</section>`;
/* a person's approval says who and when in words, and the tick stands in the end column */
const deploys = (ticks: boolean) => html`<div class="ma-sub" style="grid-column: 1 / -1" data-deploys>
  <ma-row state="needs-you" id="dep-419"><span slot="id">#419</span>api · main<span slot="sub">→ production · waits for a person</span><span slot="end">–</span></ma-row>
  <ma-row state="passed"><span slot="id">#418</span>api · main<span slot="sub">→ staging · by policy staging-auto</span><span slot="end">13:51</span></ma-row>
  <ma-row state="passed"><span slot="id">#417</span>web · main<span slot="sub">approved by sam at 13:20 → production</span>${ticks ? html`<ma-coachmark slot="end" shape="tick" person="sam" seed="dep-417"></ma-coachmark>` : html`<span slot="end">13:20</span>`}</ma-row>
  <ma-row state="passed"><span slot="id">#416</span>docs · main<span slot="sub">approved by kim at 12:58 → production</span>${ticks ? html`<ma-coachmark slot="end" shape="tick" person="kim" seed="dep-416"></ma-coachmark>` : html`<span slot="end">12:58</span>`}</ma-row>
</div>`;
const request = (loop: boolean) => html`<div style="grid-column: 1 / -1">
  <p class="ma-meta-line" style="margin: 0"><span>request r-5521</span><span>from deploy-bot</span><span>2 min ago</span></p>
  <dl class="ma-facts">
    <dt>Branch</dt><dd>main</dd><dt>Commit</dt><dd class="ma-exact">4e1d0c3</dd>
    <dt style="padding-block: var(--ma-h)">Migration</dt><dd style="padding-block: var(--ma-h)">${loop ? html`<ma-coachmark shape="loop" person="ola" seed="r-5521">drops users.legacy_email</ma-coachmark>` : 'drops users.legacy_email'} <span style="margin-inline-start: var(--ma-r3); white-space: nowrap; color: var(--ma-a-text); font: 500 .764rem / var(--ma-lh) var(--ma-sans)">check before you allow</span></dd>
    <dt>Rollback</dt><dd>automatic, 10 min</dd>
  </dl></div>`;
const token = (strike: boolean) => html`<p style="grid-column: 1 / -1; margin: 0">Token ${strike ? html`<ma-coachmark shape="strike" person="kim" seed="tok-rt-7f3a"><span class="ma-exact" style="font: 400 .8125rem / var(--ma-lh) var(--ma-mono)">tok-rt-7f3a</span></ma-coachmark>` : html`<span style="font: 400 .8125rem / var(--ma-lh) var(--ma-mono)">tok-rt-7f3a</span>`} <span style="color: var(--ma-fg-2)">${strike ? 'revoked by kim at 12:40' : 'active, for runner-3'}</span></p>`;
const tests = (under: boolean) => html`<div class="ma-sub" style="grid-column: 1 / -1" data-tests>
  <ma-row state="failed"><span slot="id">e2e</span>checkout_retries_once<span slot="sub">flaky · failed 6 of the last 20</span><span slot="end">runner-3</span></ma-row>
  <ma-row state="passed"><span slot="id">unit</span>parse_branch_names<span slot="sub">passed</span><span slot="end">runner-1</span></ma-row>
  ${under
    ? html`<ma-row state="failed"><span slot="id">unit</span>migrate_drops_legacy<span slot="sub" id="t-4-why">new · first failure, on #2210</span><span slot="end">runner-2</span><ma-coachmark shape="under" for="t-4-why" seed="t-4"></ma-coachmark></ma-row>`
    : html`<ma-row state="running" progress="70"><span slot="id">unit</span>migrate_drops_legacy<span slot="sub">running</span><span slot="end">runner-2</span></ma-row>`}
</div>`;

/** The four coachmarks where they belong: a loop round the one value to check (colour A), ticks the height of a row on deploys a person approved (colour B), a strike through a revoked token, and a line under the one new failure. The words carry the meaning; the marks are aria-hidden. */
export const Coachmarks = () => html`<main class="ma-grid" style="padding-block: var(--ma-lh); row-gap: calc(var(--ma-lh) * 2)">
  ${sec('Deploy api #419 to production?', request(true))}
  ${sec('Deploys', deploys(true))}
  ${sec('Tokens', token(true))}
  ${sec('Run #2210 · tests', tests(true))}
</main>`;

/** Three people, each with one way of moving, over several items each: every mark is the same on every load, no two alike, and one person's marks share a hand. */
export const CoachmarkHands = () => {
  const people = ['sam', 'kim', 'ola'], items = ['4810', '4811', '4812', '4813', '4814'];
  const set = (gap: string, body: unknown) => html`<div style="grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: ${gap} var(--ma-r5); font: 400 .8125rem / var(--ma-lh) var(--ma-mono)">${body}</div>`;
  return html`<main class="ma-grid" style="padding-block: var(--ma-lh); row-gap: var(--ma-lh)">${people.map(p => html`
    <section class="ma-sub" style="grid-column: 2 / -2; row-gap: var(--ma-lh)">
      <h3 style="grid-column: 1 / -1; margin: 0; font: 600 .875rem / var(--ma-lh) var(--ma-sans)">${p}</h3>
      ${set('0px', items.map(i => html`<span style="height: calc(var(--ma-lh) * 2); display: inline-flex; align-items: center; gap: var(--ma-h)">#${i}<ma-coachmark shape="tick" person=${p} seed=${'run-' + i}></ma-coachmark></span>`))}
      ${set('var(--ma-lh)', items.map(i => html`<span style="padding: var(--ma-h) var(--ma-h) 0"><ma-coachmark shape="loop" tone="check" person=${p} seed=${'run-' + i}>#${i}</ma-coachmark></span>`))}
      ${set('var(--ma-h)', items.map(i => html`<ma-coachmark shape="strike" person=${p} seed=${'run-' + i}>tok-${i}</ma-coachmark>`))}
      ${set('var(--ma-h)', items.map(i => html`<ma-coachmark shape="under" person=${p} seed=${'run-' + i}>runner-${i.slice(-1)}</ma-coachmark>`))}
    </section>`)}</main>`;
};

/** The reveal: each button is the event a mark records, and the mark is drawn once, at the pen's speed, then stays still (under reduced motion it appears at once). Reset puts the screen back. */
export const CoachmarkReveal = () => {
  const root = () => document.querySelector<HTMLElement>('[data-reveal]')!;
  const act = (what: 'approve' | 'revoke' | 'fail' | 'ask') => {
    const r = root();
    if (what === 'approve') {
      const row = r.querySelector<HTMLElement & { state: string }>('#dep-419')!;
      row.state = 'passed'; row.querySelector('[slot=sub]')!.textContent = 'approved by ola just now → production';
      const m = document.createElement('ma-coachmark'); Object.assign(m, { shape: 'tick', person: 'ola', seed: 'dep-419' }); m.slot = 'end';
      row.querySelector('[slot=end]')!.replaceWith(m); m.draw();
    }
    if (what === 'revoke') {
      const p = r.querySelector('[data-token]')!, v = p.querySelector('[data-value]')!;
      const m = document.createElement('ma-coachmark'); Object.assign(m, { shape: 'strike', person: 'kim', seed: 'tok-rt-7f3a' });
      v.replaceWith(m); m.append(v); p.querySelector('[data-say]')!.textContent = 'revoked by kim just now'; m.draw();
    }
    if (what === 'fail') {
      const row = r.querySelector<HTMLElement & { state: string }>('[data-tests] ma-row:last-child')!;
      row.state = 'failed'; const why = row.querySelector('[slot=sub]')!; why.textContent = 'new · first failure, on #2210'; why.id = 't-4-why';
      const m = document.createElement('ma-coachmark'); Object.assign(m, { shape: 'under', seed: 't-4', for: 't-4-why' }); row.append(m); m.draw();
    }
    if (what === 'ask') r.querySelector<HTMLElementTagNameMap['ma-coachmark']>('ma-coachmark[shape=loop]')?.draw();
  };
  const reset = () => location.reload();
  return html`<main class="ma-grid" style="padding-block: var(--ma-lh); row-gap: calc(var(--ma-lh) * 2)" data-reveal>
    <div style="grid-column: 2 / -2; display: flex; flex-wrap: wrap; gap: var(--ma-h)">
      <ma-button variant="quiet" @click=${() => act('ask')}>request r-5521 arrives</ma-button>
      <ma-button variant="quiet" @click=${() => act('approve')}>ola approves #419</ma-button>
      <ma-button variant="quiet" @click=${() => act('revoke')}>kim revokes a token</ma-button>
      <ma-button variant="quiet" @click=${() => act('fail')}>run #2210 finishes</ma-button>
      <ma-button variant="quiet" @click=${reset}>reset</ma-button>
    </div>
    ${sec('Deploy api #419 to production?', request(true))}
    ${sec('Deploys', deploys(true))}
    ${sec('Tokens', html`<p style="grid-column: 1 / -1; margin: 0" data-token>Token <span data-value style="font: 400 .8125rem / var(--ma-lh) var(--ma-mono)">tok-rt-7f3a</span> <span data-say style="color: var(--ma-fg-2)">active, for runner-3</span></p>`)}
    ${sec('Run #2210 · tests', tests(false))}
  </main>`;
};

const failing: MaInkRenderer = { frame() { throw new Error('the renderer lost its context'); } };

/** ma draws no ink: every hand-drawn mark goes through the app's ink renderer, here the example one the Storybook installs (a solid round brush along ma's centreline, docs/example-ink.js): the four coachmarks, the highlighter band and a row's progress stroke. "none" (renderer = null) and "failing" show what a page without a working renderer shows: the words, and no marks. "draw" replays the coachmarks' reveal, asking the renderer for each frame. */
export const InkRenderer = {
  args: { renderer: 'brush' },
  argTypes: { renderer: { control: { type: 'select', labels: { brush: 'the page\'s (example brush)', none: 'none', failing: 'failing' } }, options: ['brush', 'none', 'failing'] } },
  render: (a: { renderer: string }) => {
    const r = a.renderer === 'brush' ? undefined : a.renderer === 'failing' ? failing : null;
    const draw = () => document.querySelectorAll<HTMLElementTagNameMap['ma-coachmark']>('[data-ink-story] ma-coachmark').forEach(m => m.draw());
    return html`<main class="ma-grid" style="padding-block: var(--ma-lh); row-gap: calc(var(--ma-lh) * 2)" data-ink-story>
      <div style="grid-column: 2 / -2; display: flex; gap: var(--ma-h)"><ma-button variant="quiet" @click=${draw}>draw</ma-button></div>
      ${sec('Coachmarks', html`<div class="ma-sub" style="grid-column: 1 / -1">
        <ma-row state="passed"><span slot="id">#419</span>api → production<span slot="sub">approved by ola</span><ma-coachmark slot="end" shape="tick" person="ola" seed="dep-419" .renderer=${r}></ma-coachmark></ma-row>
        <ma-row state="failed"><span slot="id">unit</span>migrate_drops_legacy<span slot="sub" id="ink-why">new · first failure, on #2210</span><span slot="end">runner-2</span><ma-coachmark shape="under" for="ink-why" seed="t-4" .renderer=${r}></ma-coachmark></ma-row>
      </div>
      <p style="grid-column: 1 / -1; margin: 0">Migration <ma-coachmark shape="loop" person="sam" seed="r-5521" .renderer=${r}><span style="font: 400 .8125rem / var(--ma-lh) var(--ma-mono)">drops users.legacy_email</span></ma-coachmark> · token <ma-coachmark shape="strike" person="kim" seed="tok-rt-7f3a" .renderer=${r}><span style="font: 400 .8125rem / var(--ma-lh) var(--ma-mono)">tok-rt-7f3a</span></ma-coachmark> revoked by kim</p>`)}
      ${sec('Highlighter', html`<p style="grid-column: 1 / -1; margin: 0; font: 400 var(--ma-r4)/calc(var(--ma-lh) * 2) var(--ma-serif)">The one claim that matters: <ma-mark seed="3" .renderer=${r}>the runner came back, and every queued run started again</ma-mark>.</p>`)}
      ${sec('Progress', html`<div class="ma-sub" style="grid-column: 1 / -1"><ma-row state="running" progress-kind="count" progress="34" total="120" mark .renderer=${r}><span slot="id">#5525</span>fix/retry · e2e<span slot="sub">re-run by sam, who is waiting on it · 34 of 120</span><span slot="end">2:02</span></ma-row></div>`)}
    </main>`;
  },
};

/* A CI service's history, the same on every load: a seeded generator and a fixed "now" (midnight
   ending Sunday 6 December). Work hours are busy, nights and weekends quiet; Tuesday 1 December
   went bad. */
const NOW = new Date(2026, 11, 7).getTime(), HOUR = 3_600_000, DAY = 24 * HOUR;
function ciRuns(days: number, badDay: number | null) {
  const r = seeded(7), runs: { time: number; state: string }[] = [];
  for (let d = days - 1; d >= 0; d--) for (let h = 0; h < 24; h++) {
    if (d === 0 && h > 14) continue;
    const weekend = d % 7 === 0 || d % 7 === 1, work = h >= 9 && h <= 18;
    const rate = weekend ? (work ? .9 : .1) : work ? 3.4 : h >= 7 && h <= 21 ? 1 : .08;
    const p = d === badDay ? (h >= 10 && h <= 16 ? .55 : .15) : .035;
    for (let n = Math.floor(rate * (.4 + r() * 1.4)); n > 0; n--) runs.push({ time: NOW - (d + 1) * DAY + h * HOUR + r() * HOUR, state: r() < p ? 'failed' : 'passed' });
  }
  return runs;
}
function ciDeploys(badDay: number | null) {
  const r = seeded(11), out: { time: number; state: string }[] = [];
  for (let d = 13; d >= 1; d--) { if (d % 7 === 0 || d % 7 === 1) continue; for (let i = 0, k = d === badDay ? 3 : 1 + Math.floor(r() * 3.2); i < k; i++) out.push({ time: NOW - (d + 1) * DAY + (d === badDay ? 10 + i * 4 : 10 + r() * 8) * HOUR, state: d === badDay && i < 2 ? 'failed' : 'passed' }); }
  out.push({ time: NOW - DAY + 11.5 * HOUR, state: 'passed' });   // a Sunday hotfix this morning
  return out;
}
const summary = (runs: { time: number; state: string }[]) => {
  const today = runs.filter(x => x.time > NOW - DAY), failed = (xs: typeof runs) => xs.filter(x => x.state === 'failed').length;
  const tue = runs.filter(x => x.time > NOW - 6 * DAY && x.time <= NOW - 5 * DAY);
  return `${runs.length.toLocaleString('en')} runs since 12 March · ${failed(today)} of ${today.length} failed today · Tuesday 1 Dec: ${failed(tue)} of ${tue.length} failed`;
};
const detailsCss = html`<style>
  .details { grid-column: 2 / -2; display: grid; row-gap: calc(var(--ma-lh) * 2); padding-block: var(--ma-lh); }
  .details > section { display: grid; }
  .details h3 { margin: 0; font: 600 1rem / var(--ma-lh) var(--ma-sans); }
  @media (min-width: 56rem) { .details { grid-column: 2 / 10; } }
</style>`;

/** Every run since March behind the page's heading: a column a day, failures at the foot in colour A, cut at now; a band under the heading on phones. bad-day redraws with Tuesday 1 December failing (the new field fades in). */
export const History = {
  args: { badDay: true },
  render: (a: { badDay: boolean }) => { const runs = ciRuns(269, a.badDay ? 5 : null); return html`${detailsCss}<main class="ma-grid"><div class="details"><section>
    <ma-history .events=${runs} to=${String(NOW)}><ma-headline size="2">Runs</ma-headline></ma-history>
    <p class="ma-meta-line">${summary(runs)}</p>
  </section></div></main>`; },
};

/** A section rule ticked at each deploy of the last two weeks: a quiet weekend is bare, the two rolled back on Tuesday stand taller in colour A. */
export const TickRule = {
  args: { badDay: true },
  render: (a: { badDay: boolean }) => { const deploys = ciDeploys(a.badDay ? 5 : null); return html`${detailsCss}<main class="ma-grid"><div class="details"><section>
    <h3>Deploys</h3>
    <ma-tick-rule .events=${deploys} from=${String(NOW - 14 * DAY)} to=${String(NOW)}><span slot="start">23 Nov</span><span slot="end">6 Dec</span></ma-tick-rule>
    <p class="ma-meta-line">${deploys.length} in the last 14 days · none on weekends but this morning's hotfix${a.badDay ? ' · 2 rolled back on Tuesday' : ''}</p>
  </section></div></main>`; },
};

/** The two together on a page, as an app would place them: the history under the page's heading, the rule under a section's. */
export const DataDetails = () => { const runs = ciRuns(269, 5), deploys = ciDeploys(5); return html`${detailsCss}<main class="ma-grid"><div class="details">
  <section><ma-history .events=${runs} to=${String(NOW)}><ma-headline size="2">Runs</ma-headline></ma-history>
    <p class="ma-meta-line">${summary(runs)}</p></section>
  <section><h3>Deploys</h3>
    <ma-tick-rule .events=${deploys} from=${String(NOW - 14 * DAY)} to=${String(NOW)}><span slot="start">23 Nov</span><span slot="end">6 Dec</span></ma-tick-rule>
    <p class="ma-meta-line">${deploys.length} in the last 14 days · 2 rolled back on Tuesday</p></section>
</div></main>`; };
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

const bands = (body: TemplateResult) => html`<main class="ma-grid" style="padding-block: var(--ma-lh)"><div style="grid-column: 2 / -2; display: grid; row-gap: var(--ma-lh)">${body}</div></main>`;

/** A band from the window's edge: one step per unit against a limit, live while moving, quiet once complete. */
export const Band = {
  args: { value: 6, total: 24, state: '', motion: 'productive' },
  argTypes: { state: { control: 'select', options: ['', 'moving', 'complete'] }, motion: { control: 'select', options: ['productive', 'expressive'] }, value: { control: { type: 'range', min: 0, max: 40 } }, total: { control: { type: 'range', min: 1, max: 40 } } },
  render: (a: { value: number; total: number; state: string; motion: string }) => bands(html`<ma-band .value=${a.value} .total=${a.total} state=${a.state || nothing} motion=${a.motion}>jobs waiting for linux-8cpu · sized for ${a.total}</ma-band>`),
};

/** Every state: a queue under its limit, a queue past it (held at the cut, the cut in colour A, the count over in words), a rollout moving, a rollout complete, nothing waiting. */
export const BandStates = () => bands(html`
  <ma-band value="6" total="24">jobs waiting for linux-8cpu · sized for 24</ma-band>
  <ma-band value="31" total="24">jobs waiting for linux-8cpu · sized for 24</ma-band>
  <ma-band value="3" total="6" state="moving" motion="expressive">of 6 runners on image 2026.12</ma-band>
  <ma-band value="6" total="6" state="complete" motion="expressive">of 6 runners on image 2026.12</ma-band>
  <ma-band value="0" total="24">jobs waiting for linux-arm</ma-band>`);

/** A queue and a rollout, together: updating a runner takes it out of the pool, so the queue grows as the rollout moves. */
export const BandStory = () => {
  const N = 6, CAP = 24;
  let gen = 0;
  const q = () => document.querySelector<HTMLElement & { value: number }>('#band-queue')!;
  const r = () => document.querySelector<HTMLElement & { value: number; state?: string }>('#band-roll')!;
  const wait = (ms: number) => new Promise(res => setTimeout(res, ms));
  const roll = async () => {
    const g = ++gen; r().value = 0; r().state = 'moving';
    for (let i = 1; i <= N; i++) {
      q().value += 2; await wait(700); if (g !== gen) return;
      r().value = i; q().value = Math.max(0, q().value - 1); await wait(500); if (g !== gen) return;
    }
    r().state = 'complete';
  };
  const reset = () => { gen++; q().value = 6; r().value = 0; r().state = undefined; };
  return bands(html`
    <div style="display: flex; gap: var(--ma-h); flex-wrap: wrap">
      <button class="ma-filter" @click=${roll}>roll out image 2026.12</button>
      <button class="ma-filter" @click=${() => { q().value += 12; }}>12 jobs arrive</button>
      <button class="ma-filter" @click=${reset}>reset</button>
    </div>
    <ma-band id="band-queue" value="6" total=${CAP}>jobs waiting for linux-8cpu · sized for ${CAP}</ma-band>
    <ma-band id="band-roll" value="0" total=${N} motion="expressive">of ${N} runners on image 2026.12</ma-band>`);
};

const terms = (body: TemplateResult) => html`<main class="ma-grid" style="padding-block: var(--ma-lh)">${body}</main>`;
const term = (title: string, t: TemplateResult) => html`<section style="grid-column: 2 / -2; display: grid; margin-bottom: var(--ma-lh)"><p class="ma-meta-line"><span>Runner tokens</span><span>${title}</span></p>${t}</section>`;

/** A term's lifetime: still running, ran out on its date, and stopped early by a person, each said in words. */
export const TermStates = () => terms(html`
  ${term('rt-5b1e · runner-2', html`<ma-term state="active" start="2026-11-20" end="2026-12-20" now="2026-12-06"></ma-term>`)}
  ${term('rt-21c9 · runner-5', html`<ma-term state="expired" start="2026-09-01" end="2026-12-01"></ma-term>`)}
  ${term('rt-7f3a · runner-3', html`<ma-term state="stopped" verb="revoked" by="dana" start="2026-11-02" stop="2026-12-04" end="2026-12-12"></ma-term>`)}
  ${term('rt-0c44 · runner-1', html`<ma-term state="stopped" verb="revoked" by="dana" start="2026-11-02" stop="2026-11-04" end="2026-12-12"></ma-term>`)}`);

export const Term = {
  args: { state: 'stopped', start: '2026-11-02', end: '2026-12-12', stop: '2026-12-04', now: '2026-12-06', by: 'dana', verb: 'revoked' },
  argTypes: { state: { control: 'select', options: ['active', 'expired', 'stopped'] } },
  render: (a: { state: string; start: string; end: string; stop: string; now: string; by: string; verb: string }) => terms(term('rt-7f3a · runner-3', html`<ma-term state=${a.state} start=${a.start} end=${a.end} stop=${a.stop} now=${a.now} by=${a.by} verb=${a.verb}></ma-term>`)),
};
