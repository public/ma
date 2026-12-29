// A section that can't be fetched (kept out of the page, which the site serves with a CSP that
// allows no inline script). The server is pretend; the states are what an app's section has.
import { server, list, clock } from './fetch.js';

const $ = id => document.getElementById(id);
const ROWS = [
  ['b-7k2q', 'Nightly build on main', 'passed', 'scheduled · 6 min'],
  ['b-9fx1', 'Release candidate', 'passed', 'manual · 12 min'],
];
const ask = server($('server'));
let known;          // the last answer: { rows, at }; undefined until there has been one
let asking = false;
let turn = 0;       // "Start over" drops the answer to an older question

/* Writes only what changed, so the status line is announced once for each thing it says. */
const set = (el, text) => { if (el.textContent !== text) el.textContent = text; };

/* The chip's words, tone and shape; a settled section has none. */
function chip(failed) {
  if (asking) return [known || failed ? 'Asking' : 'Loading', 'live', 'arc'];
  if (failed) return [known ? 'Stale' : 'Unknown', 'problem', 'triangle'];
}

/* The status line: what is known, and after a failure what still works and how to try again. */
function words(failed) {
  const old = known && (known.rows.length ? `These builds are from ${clock(known.at)}.` : `There were none at ${clock(known.at)}.`);
  if (asking) return known ? `Trying again. ${old}` : failed ? 'Trying again.' : 'Fetching builds.';
  if (failed) return `The build server didn’t answer. ${old || 'We don’t know whether there are any builds.'} Access keys still work. Refresh to try again.`;
  return known.rows.length ? `Fetched at ${clock(known.at)}.` : `No builds yet, as of ${clock(known.at)}. A push to any branch starts one.`;
}

function show(failed) {
  const state = $('state'), said = $('said'), count = $('count'), shown = chip(failed);
  state.hidden = !shown;
  if (shown) [state.textContent, state.dataset.tone, state.dataset.shape] = shown;
  // a count only when there is an answer to count: 0 means the server said none
  count.hidden = !known;
  set(count, known ? String(known.rows.length) : '');
  list($('list'), known?.rows ?? []);

  const bad = failed && !asking;
  said.classList.toggle('ma-callout', bad);
  said.classList.toggle('ma-meta-line', !bad);
  if (bad) said.dataset.tone = 'problem'; else delete said.dataset.tone;
  set(said, words(failed));
}

let failed = false;
async function fetchBuilds() {
  if (asking) return;   // not disabled while it waits: a disabled button would drop the focus
  asking = true;
  const mine = turn;
  show(failed);
  try {
    const rows = await ask(ROWS);
    if (mine !== turn) return;
    known = { rows, at: new Date() }; failed = false;
  } catch {
    if (mine !== turn) return;
    failed = true;
  }
  asking = false;
  show(failed);
}
$('refresh').addEventListener('click', fetchBuilds);
$('forget').addEventListener('click', () => { turn++; asking = false; known = undefined; failed = false; fetchBuilds(); });
fetchBuilds();
