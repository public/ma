import { html, render } from 'lit';
import type { TemplateResult } from 'lit';
import { transition, follow, directionFrom } from '../../src/core/rooms.js';

export default { title: 'Rooms' };

type Run = { id: number; state: string; branch: string; target: string; time: string; failedAt?: string };
const runs: Run[] = [
  { id: 4184, state: 'running', branch: 'fix/invoice-lock', target: 'staging', time: '1m 04s' },
  { id: 4183, state: 'passed', branch: 'main', target: 'staging', time: '6m 12s' },
  { id: 4182, state: 'failed', branch: 'feat/invoice-currency', target: 'eu-west', time: '12m 40s', failedAt: 'migrate' },
  { id: 4180, state: 'passed', branch: 'main', target: 'eu-west', time: '7m 41s' },
];
const jobs = (r: Run) => [
  { name: 'build', sub: 'cargo build --release', time: '2m 11s' },
  { name: 'test', sub: '1,204 passed', time: '3m 02s' },
  { name: 'migrate', sub: r.failedAt ? '0042_invoice_currency: lock timeout' : '2 migrations applied', time: r.failedAt ? '10m 27s' : '0m 31s' },
  { name: 'deploy', sub: r.failedAt ? 'skipped: needs migrate' : `→ ${r.target}`, time: r.failedAt ? '–' : '0m 48s' },
].map((j, i) => ({ ...j, state: r.state === 'running' ? (i === 0 ? 'passed' : i === 1 ? 'running' : 'queued') : r.failedAt === j.name ? 'failed' : r.failedAt && i === 3 ? 'skipped' : 'passed' }));
const lines = (failed: boolean, name: string, sub: string): [number, string, boolean?][] => failed
  ? [[211, 'applying 0042_invoice_currency'], [212, '  ALTER TABLE invoices ADD COLUMN currency char(3)'], [213, '  waiting for lock on table invoices (held by pid 81233)'],
     [214, 'error: lock timeout after 600 s on table invoices', true], [215, 'migrate failed: 1 of 2 migrations applied'], [216, 'exit status 1']]
  : [[1, `${name}: started on ci-vm-2`], [2, sub], [3, 'exit status 0']];

const trail = (steps: [string, string][]) => html`<nav aria-label="where you are" style="grid-column: 1 / -1; font: 400 .8125rem / var(--ma-lh) var(--ma-mono); color: var(--ma-fg-2)">${steps.map(([t, href], i) => html`${i ? html`<span aria-hidden="true"> › </span>` : ''}${i === steps.length - 1 ? html`<span aria-current="page">${t}</span>` : html`<a href=${href} style="color: var(--ma-fg)">${t}</a>`}`)}</nav>`;
const title = (t: string) => html`<h2 data-ma-title style="grid-column: 1 / -1; margin: var(--ma-lh) 0 0; font: 400 var(--ma-r5) / calc(var(--ma-lh) * 2) var(--ma-serif)">${t}</h2>`;
const list = (rows: TemplateResult[]) => html`<div class="ma-sub" style="grid-column: 1 / -1; margin-top: var(--ma-lh); box-shadow: inset 0 1px var(--ma-rule)">${rows}</div>`;

/* one view per hash: #runs (depth 1), #run/<id> (2), #run/<id>/<job> (3) */
function view(hash: string): { depth: number; body: TemplateResult } {
  const [, id, job] = hash.replace(/^#/, '').split('/');
  const run = runs.find(r => String(r.id) === id);
  if (!run) return { depth: 1, body: html`${trail([['Runs', '#runs']])}${title('Runs')}${list(runs.map(r => html`
    <ma-row state=${r.state} progress="40" href="#run/${r.id}" data-ma-follow=${r.id}><span slot="id">#${r.id}</span>${r.branch}<span slot="sub">→ ${r.target}${r.failedAt ? ` · stopped at ${r.failedAt}` : ''}</span><span slot="end">${r.time}</span></ma-row>`))}` };
  const js = jobs(run), j = js.find(x => x.name === job);
  /* the job where a run failed continues the run you followed, so it carries the run's key */
  if (!j) return { depth: 2, body: html`${trail([['Runs', '#runs'], [`#${run.id}`, '']])}${title(`#${run.id}`)}${list(js.map((x, i) => html`
    <ma-row state=${x.state} progress="40" href="#run/${run.id}/${x.name}" data-ma-follow=${x.state === 'failed' ? run.id : `${run.id}/${x.name}`}><span slot="id">${i + 1}</span>${x.name}<span slot="sub">${x.sub}</span><span slot="end">${x.time}</span></ma-row>`))}` };
  /* and so does the line that says why */
  return { depth: 3, body: html`${trail([['Runs', '#runs'], [`#${run.id}`, `#run/${run.id}`], [j.name, '']])}${title(j.name)}
    <div class="ma-sub" role="log" style="grid-column: 1 / -1; margin-top: var(--ma-lh); padding-top: var(--ma-h); box-shadow: inset 0 1px var(--ma-rule)">${lines(j.state === 'failed', j.name, j.sub).map(([n, t, why]) => html`
      <p data-ma-follow=${why ? run.id : `${run.id}/${j.name}/${n}`} class="ma-sub" style="grid-column: 1 / -1; font: 400 .8125rem / var(--ma-lh) var(--ma-mono); color: ${why ? 'var(--ma-a-text)' : 'var(--ma-fg-2)'}"><span style="grid-column: var(--ma-row-id)">${n}</span><span style="grid-column: var(--ma-row-wide); white-space: pre-wrap; overflow-wrap: anywhere">${t}</span></p>`)}</div>` };
}

let onHash: (() => void) | null = null;
/** Follow one thing three rooms deep, in a single-page app with transition(): open run #4182, then its failed job. The dots in the margin move to the same thing in each room (the failed run, the job where it failed, the line that says why) and back to the item you went through when you return, by the trail or the browser's back. Open a passed run: its jobs have nothing that continues it, so there is no marker until you come back. By keyboard, focus goes with the marker. */
export const Follow = () => {
  const main = document.createElement('main');
  main.className = 'ma-grid';
  main.style.paddingBlock = 'var(--ma-lh)';
  const host = document.createElement('div');
  host.className = 'ma-sub';
  host.style.gridColumn = '2 / -2';
  main.append(host);
  const show = (hash: string) => { const v = view(hash); document.documentElement.dataset.maDepth = String(v.depth); render(v.body, host); };
  sessionStorage.removeItem('ma-follow');
  show('#runs');
  if (onHash) removeEventListener('hashchange', onHash);
  onHash = () => {
    if (!main.isConnected) return;
    const from = Number(document.documentElement.dataset.maDepth || 1), to = view(location.hash).depth;
    void transition(() => show(location.hash), { type: directionFrom(from, to) });
  };
  addEventListener('hashchange', onHash);
  requestAnimationFrame(() => follow());
  return main;
};

/** The marker's states, still: beside a failed row (its own bar caps the dots), beside a passed row, and beside a line of a log (no bar: the dots end where one would hang). Three at once only to compare them, so none is named for a room change. */
export const FollowMarker = () => html`<style>.ma-follow-still [data-ma-followed]::after { view-transition-name: none; }</style>
<main class="ma-grid ma-follow-still" style="padding-block: var(--ma-lh); row-gap: var(--ma-lh)">
  <div class="ma-sub" style="grid-column: 2 / -2; box-shadow: inset 0 1px var(--ma-rule)">
    <ma-row state="failed" data-ma-followed aria-current="true"><span slot="id">#4182</span>feat/invoice-currency<span slot="sub">→ eu-west · stopped at migrate</span><span slot="end">12m 40s</span></ma-row>
    <ma-row state="passed"><span slot="id">#4180</span>main<span slot="sub">→ eu-west</span><span slot="end">7m 41s</span></ma-row>
  </div>
  <div class="ma-sub" style="grid-column: 2 / -2; box-shadow: inset 0 1px var(--ma-rule)">
    <ma-row state="passed"><span slot="id">#4184</span>fix/invoice-lock<span slot="sub">→ staging</span><span slot="end">1m 04s</span></ma-row>
    <ma-row state="passed" data-ma-followed aria-current="true"><span slot="id">#4183</span>main<span slot="sub">→ staging</span><span slot="end">6m 12s</span></ma-row>
  </div>
  <div class="ma-sub" style="grid-column: 2 / -2; padding-top: var(--ma-h); box-shadow: inset 0 1px var(--ma-rule)">
    <p class="ma-sub" style="grid-column: 1 / -1; font: 400 .8125rem / var(--ma-lh) var(--ma-mono); color: var(--ma-fg-2)"><span style="grid-column: var(--ma-row-id)">213</span><span style="grid-column: var(--ma-row-wide)">waiting for lock on table invoices (held by pid 81233)</span></p>
    <p class="ma-sub" data-ma-followed aria-current="true" style="grid-column: 1 / -1; font: 400 .8125rem / var(--ma-lh) var(--ma-mono); color: var(--ma-a-text)"><span style="grid-column: var(--ma-row-id)">214</span><span style="grid-column: var(--ma-row-wide)">error: lock timeout after 600 s on table invoices</span></p>
  </div>
</main>`;
