// The follow pages' own script: three levels of a CI service (runs, a run's jobs, a job's log),
// one script for the three pages. Each item carries data-ma-follow: the same key for the same
// thing at every depth (a failed run, the job where it failed, the line that says why). rooms
// marks the one you followed; this script only renders and calls follow() once it has.
import { follow } from '../dist/core/rooms.js';

const runs = [
  { id: 4184, state: 'running', branch: 'fix/invoice-lock', target: 'staging', time: '1m 04s', progress: 40 },
  { id: 4183, state: 'passed', branch: 'main', target: 'staging', time: '6m 12s' },
  { id: 4182, state: 'failed', branch: 'feat/invoice-currency', target: 'eu-west', time: '12m 40s', failedAt: 'migrate' },
  { id: 4180, state: 'passed', branch: 'main', target: 'eu-west', time: '7m 41s' },
];
const jobsOf = r => [
  ['build', 'cargo build --release', '2m 11s'], ['test', '1,204 passed', '3m 02s'],
  ['migrate', r.failedAt === 'migrate' ? '0042_invoice_currency: lock timeout' : '2 migrations applied', r.failedAt ? '10m 27s' : '0m 31s'],
  ['deploy', r.failedAt ? 'skipped: needs migrate' : `→ ${r.target}`, r.failedAt ? '–' : '0m 48s'],
].map(([name, sub, time], i) => ({ name, sub, time, state: r.state === 'running' && i === 1 ? 'running' : r.state === 'running' && i > 1 ? 'queued' : r.failedAt === name ? 'failed' : r.failedAt && i === 3 ? 'skipped' : 'passed' }));
const logOf = (r, job) => job.state === 'failed'
  ? [[210, 'applying 0041_invoice_index ... ok (0.4 s)'], [211, 'applying 0042_invoice_currency'], [212, '  ALTER TABLE invoices ADD COLUMN currency char(3)'],
     [213, '  waiting for lock on table invoices (held by pid 81233)'], [214, 'error: lock timeout after 600 s on table invoices', true], [215, 'migrate failed: 1 of 2 migrations applied'], [216, 'exit status 1']]
  : [[1, `${job.name}: started on ci-vm-2`], [2, job.sub], [3, job.state === 'running' ? '…' : 'exit status 0']];

const q = new URLSearchParams(location.search), level = document.body.dataset.level;
const run = runs.find(r => r.id === Number(q.get('id'))) ?? runs[2];
const job = jobsOf(run).find(j => j.name === q.get('job')) ?? jobsOf(run).find(j => j.state === 'failed') ?? jobsOf(run)[0];
const $ = id => document.getElementById(id), el = (tag, props = {}, text) => Object.assign(document.createElement(tag), props, text === undefined ? {} : { textContent: text });
const row = ({ state, id, name, sub, end, href, key, label }) => {
  const r = el('ma-row'); r.state = state; if (href) { r.href = href; r.dataset.maDoor = ''; }
  if (state === 'running') r.progress = run.progress ?? 40;
  r.dataset.maFollow = key;
  const idEl = el('span', { slot: 'id' }, id), nameEl = el('span', {}, name);
  (label === 'id' ? idEl : nameEl).dataset.maDoorLabel = '';
  r.append(idEl, nameEl, el('span', { slot: 'sub' }, sub), el('span', { slot: 'end' }, end));
  return r;
};

const trail = level === 'list' ? [] : [['Runs', 'follow.html']];
if (level !== 'list') trail.push(['#' + run.id, `follow-run.html?id=${run.id}`]);
if (level === 'log') trail.push([job.name, '']);
$('trail').append(...trail.flatMap(([t, href], i) => {
  const here = i === trail.length - 1 ? el('span', { ariaCurrent: 'page' }, t) : el('a', { href }, t);
  return i ? [el('span', { ariaHidden: 'true' }, ' › '), here] : [here];
}));

const items = $('items');
if (level === 'list') {
  $('title').textContent = 'Runs';
  $('meta').textContent = 'open a run, then a job: the dots in the margin stay on what you followed';
  items.append(...runs.map(r => row({ state: r.state, id: '#' + r.id, name: r.branch, sub: `→ ${r.target}` + (r.failedAt ? ` · stopped at ${r.failedAt}` : ''), end: r.time, href: `follow-run.html?id=${r.id}`, key: String(r.id), label: 'id' })));
} else if (level === 'run') {
  $('title').textContent = '#' + run.id;
  $('meta').textContent = `${run.branch} → ${run.target} · ${run.state}`;
  /* the job where the run failed continues the run you followed: it carries the run's key */
  items.append(...jobsOf(run).map((j, i) => row({ state: j.state, id: String(i + 1), name: j.name, sub: j.sub, end: j.time, href: `follow-log.html?id=${run.id}&job=${j.name}`, key: j.state === 'failed' ? String(run.id) : `${run.id}/${j.name}`, label: 'name' })));
} else {
  $('title').textContent = job.name;
  $('meta').textContent = `#${run.id} · ${job.name} · ${job.state}`;
  items.classList.add('lines'); items.setAttribute('role', 'log');
  /* the line that says why carries the run's key too */
  items.append(...logOf(run, job).map(([n, t, why]) => {
    const line = el('p'); line.dataset.maFollow = why ? String(run.id) : `${run.id}/${job.name}/${n}`;
    if (why) line.dataset.state = 'failed';
    line.append(el('span', { className: 'ln' }, String(n)), el('span', { className: 'tx' }, t));
    return line;
  }));
}
follow();
