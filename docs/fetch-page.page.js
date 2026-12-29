// A whole page that can't be fetched (kept out of the page, which the site serves with a CSP that
// allows no inline script). The server is pretend; it is asked again by itself.
import { server, list, clock } from './fetch.js';

const $ = id => document.getElementById(id);
const ROWS = [
  ['d-4813', 'feat/lit-tokens to eu-west', 'passed', '3 min 12 s'],
  ['d-4812', 'main to eu-west', 'passed', '3 min 20 s'],
];
const AGAIN = 5000;   // short, so it can be watched; an app waits longer, and longer each time
const ask = server($('server'));
const banner = document.querySelector('.ma-banner');
let known;            // the last answer: { rows, at }
let failed = false;
let timer, turn = 0;

function show() {
  const none = $('none');
  $('count').hidden = !known;
  $('count').textContent = known ? known.rows.length : '';
  list($('list'), known?.rows ?? []);
  none.hidden = !!known?.rows.length;
  none.textContent = known ? `No deploys today, as of ${clock(known.at)}. The first one shows here.`
    : failed ? 'We don’t know whether there have been deploys today.' : '';
}

/* The banner's words change only when the state does, so retries say nothing new. */
function say(text, tone) {
  if ($('said').textContent !== text) $('said').textContent = text;
  if (tone) banner.dataset.tone = tone; else delete banner.dataset.tone;
}

async function fetchPage() {
  clearTimeout(timer);
  const mine = ++turn;
  $('trying').hidden = !!known && !failed;
  try {
    const rows = await ask(ROWS);
    if (mine !== turn) return;
    const at = new Date(), back = failed;
    known = { rows, at }; failed = false;
    // no time here: it would be new words, and read out, every time the minute turned
    if (back) say('Up to date again.');
    else if ($('said').textContent !== 'Up to date again.') say('Up to date.');
  } catch {
    if (mine !== turn) return;
    failed = true;
    say(known ? `No answer. As of ${clock(known.at)}; retrying.`
      : 'No answer. No data yet; retrying.', 'problem');
  }
  $('trying').hidden = true;
  show();
  // asks again after a failure, and now and then anyway, so that "up to date" stays true
  timer = setTimeout(fetchPage, AGAIN);
}
function start() { say('Fetching this page.'); show(); fetchPage(); }
$('forget').addEventListener('click', () => { known = undefined; failed = false; start(); });
start();
