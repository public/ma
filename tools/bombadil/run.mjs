// Runs Bombadil against the docs pages of the built site (`node scripts/site.mjs --no-storybook`
// first). A night's pages and settings are chosen from the UTC date, so a night can be run again
// exactly with --date. In CI this is called once per share (see .mf/workflows/bombadil-nightly.yml).
//
// Night plan: 3 independent shares of 4 pages, each job capped at 15 minutes in the workflow
// (45 minutes of job time in all at most). Each page explores for up to 120 seconds and stops on
// the first finding, so a violation's trace can be replayed reliably; a page with no finding uses
// the full 120 seconds (an early non-repeat may leave later states unvisited). A violation is
// replayed up to 3 times; only a replay that itself completes with the property counts as
// repeated. A clean page has one 120-second run, so a clean share is about 8 minutes of
// exploration plus setup. Each job notes its start time before setup; the runner stops starting
// replays at 12 minutes from that start and keeps all work (including teardown) inside a 13-minute
// deadline, reserving the last 15 seconds for the durable report; that leaves two minutes for the
// report and traces to be uploaded before the 15-minute cap. A page that cannot start or finish
// its check inside the work deadline is reported as "not checked: no time left", never clean. A
// violation with no time left to replay is reported as "seen, not replayed: no time left" and
// keeps the job green. The night's planned light/dark theme is applied by the test server to the
// outer page theme scope of served HTML (explicit nested light/dark surfaces stay as authored) for
// both exploration and replay; the built site on disk is unchanged.
//
// Usage:
//   node tools/bombadil/run.mjs [--share 1/3] [--date YYYY-MM-DD] [--seconds 120] [--out DIR]
//        [--job-start UNIX_SECONDS]
//   node tools/bombadil/run.mjs --replay TRACE --page NAME --theme light|dark \
//        --width PX --height PX --pointer fine|coarse
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, relative } from 'node:path';
import { createInterface } from 'node:readline';
import { setTimeout as sleep } from 'node:timers/promises';
import { applyPageTheme } from './theme.mjs';
import { KILL_GRACE_MS, runBoundedChild } from './supervise.mjs';

const root = new URL('../..', import.meta.url).pathname;
const site = join(root, 'dist-site');
const spec = join(root, 'tools/bombadil/spec.ts');
const bombadil = join(root, 'tools/bombadil/node_modules/.bin/bombadil');
// Trace URLs carry this port, so the server for a run and for every replay of it uses this port.
const PORT = 43179;
const BASE = `http://127.0.0.1:${PORT}/docs/`;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.mjs': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.json': 'application/json',
  '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8',
};
const VIEWPORTS = {
  narrow: { width: 390, height: 844 },
  wide: { width: 1440, height: 900 },
};
const THEMES = ['light', 'dark'];
const POINTERS = ['fine', 'coarse'];
// 8 combinations: every theme, viewport and pointer; each night a page moves to the next one.
const COMBOS = [];
for (const theme of THEMES) for (const name of Object.keys(VIEWPORTS)) for (const pointer of POINTERS) {
  COMBOS.push({ theme, width: VIEWPORTS[name].width, height: VIEWPORTS[name].height, pointer });
}
const SHARES = 3;
const PAGE_SECONDS = 120;
const REPLAY_ATTEMPTS = 3;
// The workflow notes the job's start (setup included) in $MF_OUT/bombadil-job-start and passes it
// here. A local run without --job-start starts its clock when the runner starts.
const REPLAY_START_MINUTES = 12;
const JOB_DEADLINE_MINUTES = 13;
// A replay's recorded trace is up to `seconds` long (shorter if exploration stopped on a finding);
// allow startup, browser and trace-reading slack.
const REPLAY_OVERHEAD_SECONDS = 30;
const REPORT_RESERVE_SECONDS = 15;
const TRACE_INSPECT_TIMEOUT_MS = 30000;

const args = process.argv.slice(2);
const flag = (name, fallback = undefined) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : fallback;
};
const date = flag('--date', new Date().toISOString().slice(0, 10));
const seconds = Number(flag('--seconds', PAGE_SECONDS));
const jobStartArg = flag('--job-start', null);
const jobStartMs = jobStartArg ? Number(jobStartArg) * 1000 : Date.now();
if (!Number.isFinite(jobStartMs)) throw new Error(`--job-start must be Unix seconds, not ${jobStartArg}`);
const replayStartCutoffMs = jobStartMs + REPLAY_START_MINUTES * 60 * 1000;
const jobDeadlineMs = jobStartMs + JOB_DEADLINE_MINUTES * 60 * 1000;
const workDeadlineMs = jobDeadlineMs - REPORT_RESERVE_SECONDS * 1000;
const replayBudgetMs = Math.round((seconds + REPLAY_OVERHEAD_SECONDS) * 1000);
const shareArg = flag('--share', null);
const replayTrace = flag('--replay', null);
const outRoot = flag('--out', process.env.MF_OUT || join(root, 'bombadil-out'));
const artifactsDir = join(outRoot, 'artifacts');
const tracesDir = join(artifactsDir, 'traces');
const scratch = mkdtempSync(join(tmpdir(), 'ma-bombadil-'));

if (!existsSync(join(site, 'docs'))) {
  console.error('TOOL FAILURE: dist-site/docs is missing; run `node scripts/site.mjs --no-storybook` first');
  process.exit(1);
}
if (!existsSync(bombadil)) {
  console.error(`TOOL FAILURE: bombadil is not installed at ${bombadil}; run (cd tools/bombadil && npm ci --offline --ignore-scripts)`);
  process.exit(1);
}

const cleanEnv = () => {
  const env = { ...process.env };
  for (const k of ['http_proxy', 'https_proxy', 'HTTP_PROXY', 'HTTPS_PROXY', 'all_proxy', 'ALL_PROXY']) delete env[k];
  return env;
};
const isoTimestamp = () => new Date().toISOString();

// ---- the static site on the fixed port ---------------------------------------------------------
// While a page or replay runs, the server rewrites only the outer page theme on served HTML; the
// built files on disk stay untouched. Exploration and replay set the same active theme.
let servedTheme = null;
const server = createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const file = join(site, pathname);
  if (!file.startsWith(site) || !existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404, { 'content-type': 'text/plain' }).end('not found');
    return;
  }
  let body = readFileSync(file);
  if (extname(file) === '.html' && servedTheme) {
    body = Buffer.from(applyPageTheme(body.toString('utf8'), servedTheme));
  }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' })
    .end(body);
});
const listen = () => new Promise((resolve, reject) => {
  server.once('error', reject);
  server.listen(PORT, '127.0.0.1', resolve);
});
try {
  await listen();
} catch (e) {
  console.error(`TOOL FAILURE: cannot serve the built site on 127.0.0.1:${PORT}: ${e.message}`);
  rmSync(scratch, { recursive: true, force: true });
  process.exit(1);
}

// ---- browser flags for the chosen settings -----------------------------------------------------
function browserFlags({ theme, pointer }) {
  const flags = [];
  if (theme === 'dark') flags.push('--force-dark-mode');
  // Headless Chromium otherwise reports no pointer at all (neither fine nor coarse). These map to
  // Blink's primary/available pointer and hover types: 4=fine, 2=coarse, hover 2=hover, 1=none.
  flags.push(pointer === 'coarse'
    ? '--blink-settings=primaryPointerType=2,availablePointerTypes=2,primaryHoverType=1,availableHoverTypes=1'
    : '--blink-settings=primaryPointerType=4,availablePointerTypes=4,primaryHoverType=2,availableHoverTypes=2');
  return flags;
}
const chromePath = process.env.CHROME_PATH || '/usr/bin/chromium';

async function launchChrome(settings, deadlineMs = workDeadlineMs) {
  if (Date.now() >= deadlineMs) {
    const e = new Error('no time left to start Chromium');
    e.workDeadline = true;
    throw e;
  }
  const free = createServer();
  await new Promise((resolve, reject) => { free.once('error', reject); free.listen(0, '127.0.0.1', resolve); });
  const devtoolsPort = free.address().port;
  await new Promise(resolve => free.close(resolve));
  const profile = mkdtempSync(join(scratch, 'chrome-'));
  const child = spawn(chromePath, [
    '--headless=new', '--no-sandbox', '--disable-gpu',
    `--remote-debugging-port=${devtoolsPort}`, '--remote-debugging-address=127.0.0.1',
    `--user-data-dir=${profile}`, '--disable-features=LocalNetworkAccessChecks',
    '--disable-frame-rate-limit', '--no-first-run', '--no-default-browser-check',
    '--disable-background-networking', '--disable-component-update', '--disable-sync',
    '--mute-audio', ...browserFlags(settings),
  ], { stdio: ['ignore', 'ignore', 'pipe'], env: cleanEnv() });
  let err = '';
  child.stderr.setEncoding('utf8');
  child.stderr.on('data', d => { err = (err + d).slice(-8000); });
  let exited = false;
  child.on('exit', () => { exited = true; });
  child.on('error', () => { exited = true; });
  const stop = async (graceMs, stopDeadlineMs = deadlineMs) => {
    if (exited) return true;
    try { child.kill('SIGTERM'); } catch {}
    const graceEnd = Math.min(Date.now() + graceMs, stopDeadlineMs);
    while (!exited && Date.now() < graceEnd) await sleep(Math.min(25, Math.max(0, graceEnd - Date.now())));
    if (!exited) {
      try { child.kill('SIGKILL'); } catch {}
      const settleEnd = Math.min(stopDeadlineMs, Date.now() + 500);
      while (!exited && Date.now() < settleEnd) await sleep(Math.min(25, Math.max(0, settleEnd - Date.now())));
    }
    return exited;
  };
  let ready = false;
  const readyDeadline = Math.min(Date.now() + 15000, deadlineMs);
  while (!exited && Date.now() < readyDeadline) {
    const remaining = readyDeadline - Date.now();
    if (remaining <= 0) break;
    try {
      const r = await fetch(`http://127.0.0.1:${devtoolsPort}/json/version`, { signal: AbortSignal.timeout(Math.max(1, Math.min(500, remaining))) });
      if (r.ok) { ready = true; break; }
    } catch {}
    const wait = readyDeadline - Date.now();
    if (wait > 0) await sleep(Math.min(100, wait));
  }
  if (!ready) {
    const deadlineLimited = Date.now() >= deadlineMs;
    await stop(500);
    rmSync(profile, { recursive: true, force: true });
    const message = `Chromium did not open its debugger at ${chromePath}: ${err.split('\n').filter(l => /error/i.test(l) && !/dbus|inotify|NETLINK|crashpad/i.test(l)).slice(-4).join(' | ') || 'no diagnostic'}`;
    const e = new Error(deadlineLimited ? `${message} (stopped at the work deadline)` : message);
    e.workDeadline = deadlineLimited;
    throw e;
  }
  return {
    port: devtoolsPort,
    async close(closeDeadlineMs = deadlineMs) {
      const closed = await stop(KILL_GRACE_MS, closeDeadlineMs);
      rmSync(profile, { recursive: true, force: true });
      return { deadlineHit: !closed || Date.now() >= closeDeadlineMs };
    },
  };
}

// Run a child with a wall-clock watchdog. Returns { code, signal, timedOut, deadlineHit, output }
// where output keeps only the lines that are not Bombadil's per-action progress lines.
async function watch(cmd, argv, { timeoutMs, deadlineMs = workDeadlineMs, keepLines = 220 }) {
  const lines = [];
  const keep = (line) => {
    if (/^\d\d:\d\d\.\d{3} /.test(line)) return;
    if (line.length > 1000) line = line.slice(0, 1000) + '…';
    lines.push(line);
    if (lines.length > keepLines) lines.splice(0, lines.length - keepLines);
  };
  const result = await runBoundedChild(cmd, argv, { timeoutMs, deadlineMs, env: cleanEnv(), onStdoutLine: keep, onStderrLine: keep });
  return { ...result, lines, output: lines.join('\n') };
}

// ---- reading a trace ---------------------------------------------------------------------------
// `bombadil trace <file> --json` writes one JSON object per captured state. A run with no states is
// not a pass; it is a tool failure. Violated property names are in metadata.violations. Reading
// the trace is bounded by the same work deadline as the run.
async function inspectTrace(trace, { deadlineMs = workDeadlineMs } = {}) {
  if (Date.now() >= deadlineMs) {
    return { ok: false, why: 'no time left to read the trace', states: 0, violations: [], deadlineHit: true };
  }
  if (!existsSync(trace) || !statSync(trace).isFile() || statSync(trace).size === 0) {
    return { ok: false, why: 'missing or empty trace', states: 0, violations: [], deadlineHit: false };
  }
  let states = 0;
  const violations = new Set();
  let bad = null;
  let stderr = '';
  const result = await runBoundedChild(bombadil, ['trace', trace, '--json'], {
    timeoutMs: TRACE_INSPECT_TIMEOUT_MS,
    deadlineMs,
    env: cleanEnv(),
    onStdoutLine: line => {
      if (!line.trim()) return;
      try {
        const o = JSON.parse(line);
        states++;
        for (const v of o?.metadata?.violations ?? []) if (v?.name) violations.add(v.name);
      } catch (e) {
        bad ??= `trace output was not JSON: ${e.message}`;
      }
    },
    onStderrLine: line => { stderr = (stderr + line + '\n').slice(-4000); },
  });
  if (result.deadlineHit) {
    return { ok: false, why: 'trace inspection stopped at the work deadline', states, violations: [...violations], deadlineHit: true };
  }
  if (result.error) {
    return { ok: false, why: `could not run bombadil trace: ${result.error.message}`, states, violations: [...violations], deadlineHit: false };
  }
  if (result.timedOut) {
    return { ok: false, why: `trace inspection watchdog stopped bombadil after ${Math.round(TRACE_INSPECT_TIMEOUT_MS / 1000)}s`, states, violations: [...violations], deadlineHit: false };
  }
  if (result.code !== 0) {
    return { ok: false, why: `bombadil trace exited ${result.code}${stderr ? `: ${stderr.trim().split('\n').slice(-2).join(' | ')}` : ''}`, states, violations: [...violations], deadlineHit: false };
  }
  if (bad) return { ok: false, why: bad, states, violations: [...violations], deadlineHit: false };
  if (states === 0) return { ok: false, why: 'the trace has no states (the run checked nothing)', states: 0, violations: [], deadlineHit: false };
  return { ok: true, states, violations: [...violations], deadlineHit: false };
}
function violatedNames(output) {
  const names = new Set();
  for (const m of output.matchAll(/^([A-Za-z_$][\w$]*) was violated:$/gm)) names.add(m[1]);
  return [...names];
}

// ---- replaying a trace -------------------------------------------------------------------------
// Replays a trace with the same settings and port. Returns a classified attempt:
//   { outcome: 'violated'|'clean'|'diverged'|'no-time'|'tool-failure', names, message, trace, seconds }
async function replayOnce({ trace, page, settings, attempt, keepReplayTrace = false, deadlineMs = workDeadlineMs }) {
  const start = Date.now();
  const replayTracePath = join(scratch, `replay-${page.replace(/[^\w.-]+/g, '_')}-${attempt}.bin`);
  if (start >= deadlineMs) {
    return { outcome: 'no-time', names: [], message: 'no time left to start this replay', seconds: 0 };
  }
  const previousTheme = servedTheme;
  servedTheme = settings.theme;
  let chrome;
  try {
    try {
      chrome = await launchChrome(settings, deadlineMs);
    } catch (e) {
      if (e.workDeadline) return { outcome: 'no-time', names: [], message: 'no time left to start Chromium for this replay', seconds: (Date.now() - start) / 1000 };
      return { outcome: 'tool-failure', names: [], message: `Chromium for replay failed: ${e.message}`, seconds: (Date.now() - start) / 1000 };
    }
    const url = `${BASE}${page}.html`;
    const argv = ['browser', 'test-external', '--remote-debugger', `http://127.0.0.1:${chrome.port}`,
      '--create-target', '--no-screenshots',
      '--width', String(settings.width), '--height', String(settings.height),
      '--allow-url', `${url}*`, '--reproduce', trace,
      '--output-path', replayTracePath, '--output-path-overwrite', url, spec];
    const normalTimeoutMs = Math.round((seconds + REPLAY_OVERHEAD_SECONDS) * 1000);
    const res = await watch(bombadil, argv, { timeoutMs: normalTimeoutMs, deadlineMs });
    const elapsed = (Date.now() - start) / 1000;
    if (res.timedOut) {
      if (res.limitedByDeadline || res.deadlineHit) {
        return { outcome: 'no-time', names: [], message: 'stopped at the work deadline before this replay finished', seconds: elapsed };
      }
      return { outcome: 'tool-failure', names: [], message: `replay watchdog stopped bombadil after ${Math.round(elapsed)}s`, seconds: elapsed };
    }
    if (res.deadlineHit) {
      return { outcome: 'no-time', names: [], message: 'this replay finished after the work deadline', seconds: elapsed };
    }
    if (res.error) return { outcome: 'tool-failure', names: [], message: `could not run bombadil: ${res.error.message}`, seconds: elapsed };
    if (res.code === null) return { outcome: 'tool-failure', names: [], message: `replay killed by signal ${res.signal}`, seconds: elapsed };
    if (res.code === 2 || res.code === 0) {
      const info = await inspectTrace(replayTracePath, { deadlineMs });
      if (info.deadlineHit) {
        return { outcome: 'no-time', names: [], message: 'stopped at the work deadline while reading this replay trace', seconds: (Date.now() - start) / 1000 };
      }
      const names = new Set(violatedNames(res.output));
      for (const n of info.violations) names.add(n);
      if (res.code === 2) {
        if (!info.ok) return { outcome: 'tool-failure', names: [...names], message: `replay violated but its trace is missing: ${info.why}`, seconds: elapsed };
        if (names.size === 0) return { outcome: 'tool-failure', names: [], message: 'replay exited 2 but neither its trace nor its output names a violated property', seconds: elapsed };
        return { outcome: 'violated', names: [...names], message: `finding ${names.size} violation(s): ${[...names].join(', ')}`, trace: replayTracePath, seconds: elapsed };
      }
      if (!info.ok) return { outcome: 'tool-failure', names: [...names], message: `replay finished clean but its trace is missing: ${info.why}`, seconds: elapsed };
      return { outcome: 'clean', names: [...names], message: 'reproduction finished without a violation', trace: keepReplayTrace ? replayTracePath : undefined, seconds: elapsed };
    }
    if (res.code === 1) {
      const text = res.output;
      if (/no match for original|reproduction and original test diverged/i.test(text)) {
        return { outcome: 'diverged', names: [], message: text.split('\n').filter(Boolean).slice(-2).join(' | '), seconds: elapsed };
      }
      return { outcome: 'tool-failure', names: [], message: `replay exited 1: ${text.split('\n').filter(Boolean).slice(-3).join(' | ')}`, seconds: elapsed };
    }
    return { outcome: 'tool-failure', names: [], message: `replay exited ${res.code}: ${res.output.split('\n').filter(Boolean).slice(-3).join(' | ')}`, seconds: elapsed };
  } finally {
    try {
      if (chrome) await chrome.close(deadlineMs);
    } finally {
      servedTheme = previousTheme;
    }
  }
}
// ---- one page: explore, then replay its violations up to three times ---------------------------
async function runPage({ page, settings, outTraces, report }) {
  const start = Date.now();
  const elapsedNow = () => (Date.now() - start) / 1000;
  const notChecked = (why, states = 0, elapsed = elapsedNow()) => ({
    page, settings, status: 'not-checked', notChecked: why, violations: [], states, seconds: elapsed,
  });
  if (workDeadlineMs - start < replayBudgetMs) {
    return notChecked('no time left to start this page', 0, 0);
  }
  const tracePath = join(scratch, `run-${page.replace(/[^\w.-]+/g, '_')}.bin`);
  const traceReady = () => existsSync(tracePath) && statSync(tracePath).isFile() && statSync(tracePath).size > 0;
  const previousTheme = servedTheme;
  servedTheme = settings.theme;
  let chrome;
  let res = null;
  let info = null;
  let closeInfo = { deadlineHit: false };
  let launchError = null;
  try {
    try {
      chrome = await launchChrome(settings, workDeadlineMs);
    } catch (e) {
      launchError = e;
    }
    if (chrome) {
      try {
        const url = `${BASE}${page}.html`;
        const argv = ['browser', 'test-external', '--remote-debugger', `http://127.0.0.1:${chrome.port}`,
          '--create-target', '--no-screenshots',
          '--width', String(settings.width), '--height', String(settings.height),
          '--time-limit', `${seconds}s`, '--exit-on-violation', '--allow-url', `${url}*`,
          '--output-path', tracePath, '--output-path-overwrite', url, spec];
        res = await watch(bombadil, argv, { timeoutMs: Math.round(seconds * 1000 + 30000), deadlineMs: workDeadlineMs });
        if (!res.timedOut && res.code !== null && !res.error && !res.deadlineHit) {
          info = await inspectTrace(tracePath, { deadlineMs: workDeadlineMs });
        }
      } finally {
        if (chrome) closeInfo = await chrome.close(workDeadlineMs);
      }
    }
  } finally {
    servedTheme = previousTheme;
  }
  const elapsed = elapsedNow();
  if (launchError) {
    if (launchError.workDeadline) return notChecked('no time left to start Chromium for this page', 0, elapsed);
    return { page, settings, status: 'tool-failure', toolFailure: `Chromium did not start: ${launchError.message}`, violations: [], states: 0, seconds: elapsed };
  }
  if (!res) {
    return { page, settings, status: 'tool-failure', toolFailure: 'the exploration produced no result', violations: [], states: 0, seconds: elapsed };
  }
  if (res.timedOut) {
    if (res.limitedByDeadline || res.deadlineHit) return notChecked('no time left to finish exploring this page', 0, elapsed);
    return { page, settings, status: 'tool-failure', toolFailure: `run watchdog stopped bombadil after ${Math.round(elapsed)}s`, violations: [], states: 0, seconds: elapsed };
  }
  if (res.error) {
    return { page, settings, status: 'tool-failure', toolFailure: `could not run bombadil: ${res.error.message}`, violations: [], states: 0, seconds: elapsed };
  }
  if (res.code === null) {
    return { page, settings, status: 'tool-failure', toolFailure: `bombadil was killed by signal ${res.signal} (exit code null is not a pass)`, violations: [], states: 0, seconds: elapsed };
  }

  const outputNames = violatedNames(res.output);
  const buildFinding = async ({ names, states, seconds, skipReplays = false }) => {
    const result = { page, settings, status: 'violations', violations: [], states, seconds };
    // Every violated property keeps its original trace under artifacts/traces/.
    const artifactTrace = `artifacts/traces/${page.replace(/[^\w.-]+/g, '_')}--${names.join('+')}.bin`;
    mkdirSync(tracesDir, { recursive: true });
    copyFileSync(tracePath, join(outRoot, artifactTrace));
    const replayCommand = (trace = '<trace>') =>
      `node tools/bombadil/run.mjs --replay ${trace} --page ${page} --theme ${settings.theme} --width ${settings.width} --height ${settings.height} --pointer ${settings.pointer}`;
    for (const property of names) {
      result.violations.push({
        property, trace: artifactTrace, replayCommand: replayCommand(),
        attempts: [], status: 'pending',
      });
    }
    if (skipReplays) {
      for (const v of result.violations) v.status = 'seen, not replayed: no time left';
      result.status = 'not-replayed';
      return result;
    }
    // Up to three replays of the run's trace. Stop as soon as every violated property has repeated
    // (the job fails anyway); otherwise keep going up to three attempts for a "seen once" verdict.
    // Never start a replay after 12 minutes from the job's start, when its recorded budget does not
    // fit before the job deadline, or once the work deadline has been reached. A replay that hits
    // the work deadline is a no-time attempt; findings already completed on the page are kept.
    const repeated = new Set();
    let replayFailed = false;
    const canStartReplay = () => {
      const now = Date.now();
      return now < replayStartCutoffMs && now + replayBudgetMs <= jobDeadlineMs &&
        workDeadlineMs - now > KILL_GRACE_MS;
    };
    for (let attempt = 1; attempt <= REPLAY_ATTEMPTS; attempt++) {
      if (!canStartReplay()) break;
      const r = await replayOnce({ trace: tracePath, page, settings, attempt, deadlineMs: workDeadlineMs });
      const record = { attempt, outcome: r.outcome, message: r.message, seconds: Math.round(r.seconds * 10) / 10 };
      // A replay that itself completed with a violation keeps its own trace as evidence.
      if (r.outcome === 'violated' && r.trace) {
        const replayArtifact = `artifacts/traces/${page.replace(/[^\w.-]+/g, '_')}--${names.join('+')}--replay-${attempt}.bin`;
        copyFileSync(r.trace, join(outRoot, replayArtifact));
        record.trace = replayArtifact;
      }
      for (const v of result.violations) {
        v.attempts.push({ ...record, violated: r.names.includes(v.property) });
      }
      if (r.outcome === 'tool-failure') {
        replayFailed = true;
        result.toolFailure = `replay ${attempt} of ${page} failed: ${r.message}`;
        break;
      }
      if (r.outcome === 'no-time') break;
      for (const name of r.names) if (names.includes(name)) repeated.add(name);
      for (const v of result.violations) if (repeated.has(v.property)) v.status = 'repeated';
      if (repeated.size === names.length) break;
    }
    for (const v of result.violations) {
      if (repeated.has(v.property)) v.status = 'repeated';
      else if (v.attempts.some(a => a.outcome === 'violated' || a.outcome === 'clean' || a.outcome === 'diverged')) {
        v.status = 'seen once, not repeated';
      } else {
        v.status = replayFailed ? 'seen, not replayed: replay failed' : 'seen, not replayed: no time left';
      }
    }
    if (replayFailed) result.status = 'tool-failure';
    else if (result.violations.some(v => v.status === 'repeated')) result.status = 'repeated';
    else if (result.violations.every(v => v.status === 'seen, not replayed: no time left')) result.status = 'not-replayed';
    else if (result.violations.some(v => v.status === 'seen, not replayed: no time left')) result.status = 'mixed';
    else result.status = 'seen-once';
    return result;
  };

  // Exploration itself must finish by the work deadline to count; a page that did not finish is
  // not checked, never clean. If exploration completed and its trace read or teardown later hit
  // the deadline, an already completed violation (exit 2 with its output names and trace) is kept
  // as seen-but-not-replayed; a clean result is never inferred without completing its check.
  if (res.deadlineHit) return notChecked('no time left to finish exploring this page', 0, elapsed);
  if (!info) {
    return { page, settings, status: 'tool-failure', toolFailure: `run exited ${res.code}, but its trace was not read`, violations: [], states: 0, seconds: elapsed, output: res.output };
  }
  if (info.deadlineHit) {
    const names = [...new Set([...info.violations, ...outputNames])];
    if (res.code === 2 && names.length > 0) {
      if (!traceReady()) {
        return { page, settings, status: 'tool-failure', toolFailure: `run exited ${res.code}, but its trace is missing or empty`, violations: [], states: info.states, seconds: elapsed, output: res.output };
      }
      return buildFinding({ names, states: info.states, seconds: elapsed, skipReplays: true });
    }
    return notChecked('no time left to finish checking this page', info.states, elapsed);
  }
  if (!info.ok) {
    return { page, settings, status: 'tool-failure', toolFailure: `run exited ${res.code}, but ${info.why}`, violations: [], states: info.states, seconds: elapsed, output: res.output };
  }
  if (res.code === 1 || res.code === 0 && res.output.includes('was violated')) {
    // A stall is exit 1; a property violation is exit 2. Anything else unexpected is a tool failure.
    return { page, settings, status: 'tool-failure', toolFailure: `run exited ${res.code}${res.code === 1 ? ' (stalled or stopped by the tool)' : ''}: ${res.output.split('\n').filter(Boolean).slice(-3).join(' | ')}`, violations: [], states: info.states, seconds: elapsed };
  }
  if (res.code !== 0 && res.code !== 2) {
    return { page, settings, status: 'tool-failure', toolFailure: `run exited ${res.code}: ${res.output.split('\n').filter(Boolean).slice(-3).join(' | ')}`, violations: [], states: info.states, seconds: elapsed };
  }
  const names = [...new Set([...info.violations, ...outputNames])];
  if (res.code === 2 && names.length === 0) {
    return { page, settings, status: 'tool-failure', toolFailure: 'run exited 2 but neither its trace nor its output names a violated property', violations: [], states: info.states, seconds: elapsed, output: res.output };
  }
  if (closeInfo.deadlineHit) {
    if (names.length > 0) {
      return buildFinding({ names, states: info.states, seconds: elapsed, skipReplays: true });
    }
    return notChecked('no time left to finish this page after exploration', info.states, elapsed);
  }
  if (names.length === 0) {
    return { page, settings, status: 'clean', violations: [], states: info.states, seconds: elapsed };
  }
  return buildFinding({ names, states: info.states, seconds: elapsed });
}
// ---- night selection ---------------------------------------------------------------------------
function pagesWithComponents() {
  const found = [];
  const walk = dir => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, entry.name);
      if (entry.isDirectory()) { walk(p); continue; }
      if (!entry.name.endsWith('.html')) continue;
      const html = readFileSync(p, 'utf8');
      if (/<ma-[a-z0-9-]+\b/i.test(html)) found.push(relative(join(site, 'docs'), p).replace(/\.html$/, '').split('\\').join('/'));
    }
  };
  walk(join(site, 'docs'));
  return found.sort();
}
function dayNumber(isoDate) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate) || Number.isNaN(Date.parse(`${isoDate}T00:00:00Z`))) {
    throw new Error(`not a UTC date (YYYY-MM-DD): ${isoDate}`);
  }
  return Math.floor(Date.parse(`${isoDate}T00:00:00Z`) / 86400000);
}
function nightPlan(date) {
  const pages = pagesWithComponents();
  if (pages.length === 0) throw new Error('no docs page under dist-site/docs has a ma component');
  const day = dayNumber(date);
  const plan = pages.map((page, i) => ({
    page, index: i + 1, total: pages.length,
    settings: COMBOS[((day + i) % COMBOS.length + COMBOS.length) % COMBOS.length],
    share: (i % SHARES) + 1,
  }));
  return { pages, day, plan };
}

// ---- output: summary.md, annotations.jsonl, report JSON, console -------------------------------
const results = [];
let annotations = [];
const fmtSettings = s => `theme=${s.theme} width=${s.width}x${s.height} pointer=${s.pointer}`;
const esc = s => String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
const resultLabel = r => {
  if (r.status === 'tool-failure') return 'TOOL FAILURE';
  if (r.status === 'repeated') return 'REPEATED VIOLATION';
  if (r.status === 'seen-once') return 'seen once, not repeated';
  if (r.status === 'not-replayed') return 'seen, not replayed: no time left';
  if (r.status === 'not-checked') return 'not checked: no time left';
  if (r.status === 'mixed') return 'seen once, not repeated; seen, not replayed: no time left';
  return r.status;
};
const violationHeading = v => {
  if (v.status === 'repeated') return 'Repeated';
  if (v.status === 'seen once, not repeated') return 'Seen once, not repeated';
  if (v.status === 'seen, not replayed: no time left') return 'Seen, not replayed: no time left';
  if (v.status === 'seen, not replayed: replay failed') return 'Seen, not replayed: replay failed';
  return 'Seen once, not repeated';
};

function writeOutputs({ date, plan, share, fatal, quiet = false }) {
  mkdirSync(artifactsDir, { recursive: true });
  const shareResults = results;
  const allViolations = shareResults.flatMap(r => (r.violations || []).map(v => ({ ...v, page: r.page, settings: r.settings })));
  const failed = fatal || shareResults.some(r => r.status === 'repeated' || r.status === 'tool-failure');
  const seen = shareResults.flatMap(r => (r.violations || []).filter(v => v.status === 'seen once, not repeated'));
  const notReplayed = shareResults.flatMap(r => (r.violations || []).filter(v => v.status === 'seen, not replayed: no time left'));
  const notChecked = shareResults.filter(r => r.status === 'not-checked');
  const expectedSharePages = plan.filter(p => p.share === share).length;
  const complete = shareResults.length >= expectedSharePages;
  const statusParts = [];
  if (seen.length) statusParts.push('seen once, not repeated');
  if (notReplayed.length) statusParts.push('seen, not replayed: no time left');
  if (notChecked.length) statusParts.push('not checked: no time left');
  const heading = failed
    ? `Bombadil ${date} share ${share}: FAILED`
    : !complete
      ? `Bombadil ${date} share ${share}: partial report (${shareResults.length}/${expectedSharePages} pages)`
      : statusParts.length
        ? `Bombadil ${date} share ${share}: ${statusParts.join('; ')}`
        : `Bombadil ${date} share ${share}: clean`;
  const lines = [`# ${heading}`, ''];
  if (fatal) lines.push(`**Tool failure:** ${fatal}`, '');
  if (!complete) lines.push(`**Partial report:** ${shareResults.length} of ${expectedSharePages} share pages recorded so far; the runner has not finished this share.`);
  lines.push(`Night: ${date} UTC; share ${share} of ${SHARES}; every page explores for up to ${seconds}s ` +
    `and exploration stops on the first finding (a page with no finding uses the full ${seconds}s; ` +
    `an early non-repeat may leave later states unvisited). ` +
    `Limits: each job has 15 minutes; the ${SHARES} shares are independent jobs; each job stops starting ` +
    `replays after ${REPLAY_START_MINUTES} minutes and keeps all work (including teardown) inside ` +
    `${JOB_DEADLINE_MINUTES} minutes from its start, reserving the last ${REPORT_RESERVE_SECONDS} seconds for the report ` +
    `(2 minutes left for its report and traces); ${SHARES * 15} minutes of job time in all at most. ` +
    `A page that cannot start or finish its check inside that work budget is reported as ` +
    `"not checked: no time left", never clean.`);
  lines.push(`Settings: the planned light/dark theme is applied to each page's outer theme scope by the test server ` +
    `(explicit nested light/dark surfaces stay as authored; prefers-color-scheme follows the planned theme); ` +
    `width narrow=${VIEWPORTS.narrow.width}x${VIEWPORTS.narrow.height} ` +
    `wide=${VIEWPORTS.wide.width}x${VIEWPORTS.wide.height}; pointer fine/coarse via Chromium's pointer media feature.`);
  lines.push('', `## Night plan (${plan.length} docs pages with ma components)`, '',
    '| page | share | theme | viewport | pointer |', '|---|---|---|---|---|');
  for (const p of plan) lines.push(`| ${p.page} | ${p.share} | ${p.settings.theme} | ${p.settings.width}x${p.settings.height} | ${p.settings.pointer} |`);
  lines.push('', '## This share', '', '| page | settings | result | states | time |', '|---|---|---|---|---|');
  if (shareResults.length === 0) lines.push('| — | — | not started | — | — |');
  for (const r of shareResults) {
    lines.push(`| ${r.page} | ${fmtSettings(r.settings)} | ${resultLabel(r)} | ${r.states} | ${Math.round(r.seconds)}s |`);
  }
  if (shareResults.some(r => r.toolFailure)) {
    lines.push('', '## Tool failures', '');
    for (const r of shareResults) if (r.toolFailure) lines.push(`- **${r.page || 'runner'}**: ${r.toolFailure}`);
  }
  if (notChecked.length) {
    lines.push('', '## Not checked', '');
    for (const r of notChecked) {
      lines.push(`- **${r.page}** [${fmtSettings(r.settings)}]: not checked: no time left — ${r.notChecked || 'the page did not finish before the work deadline'}`);
    }
  }
  if (allViolations.length) {
    lines.push('', '## Violations', '');
    for (const v of allViolations) {
      lines.push(`### ${violationHeading(v)}: ${v.property} on ${v.page}`, '',
        `- page: \`${v.page}\``, `- property: \`${v.property}\``,
        `- settings: ${fmtSettings(v.settings)}`,
        `- trace: \`${v.trace}\` (download it from the run's artifacts as \`trace.bin\`)`,
        `- replay: \`${v.replayCommand.replace('<trace>', 'trace.bin')}\``);
      if (v.attempts.length === 0) {
        if (v.status === 'seen, not replayed: no time left') lines.push('- replay: not started — seen, not replayed: no time left');
      }
      for (const a of v.attempts) {
        const outcome = a.outcome === 'no-time' ? 'no time left' : a.outcome;
        const replayTrace = a.trace ? `; replay trace: \`${a.trace}\`` : '';
        lines.push(`- replay ${a.attempt}: ${outcome}${a.violated ? ' (this property repeated)' : ''} — ${a.message}${a.seconds ? ` (${a.seconds}s)` : ''}${replayTrace}`);
      }
      lines.push('');
    }
  }
  if (!failed && !fatal && complete && allViolations.length === 0 && notChecked.length === 0) lines.push('', 'Every page in this share ran, captured states and found no violation.');
  const finishedStamp = isoTimestamp();
  lines.push('', `Report written ${finishedStamp}.`);
  const summary = lines.join('\n') + '\n';
  writeFileSync(join(outRoot, 'summary.md'), summary);
  writeFileSync(join(artifactsDir, `report-share-${share}.json`), JSON.stringify({
    date, share, shares: SHARES, seconds, stamp: finishedStamp,
    jobStart: new Date(jobStartMs).toISOString(),
    replayStartCutoff: new Date(replayStartCutoffMs).toISOString(),
    workDeadline: new Date(workDeadlineMs).toISOString(),
    jobDeadline: new Date(jobDeadlineMs).toISOString(),
    reportReserveSeconds: REPORT_RESERVE_SECONDS,
    fatal: fatal || null, complete, plan, results,
  }, null, 2) + '\n');
  writeFileSync(join(outRoot, 'annotations.jsonl'), annotations.map(a => JSON.stringify(a)).join('\n') + (annotations.length ? '\n' : ''));
  if (!quiet) console.log(summary);
  return failed;
}

// ---- main --------------------------------------------------------------------------------------
let exitCode = 0;
try {
  if (args.includes('--plan')) {
    const { day, plan } = nightPlan(date);
    console.log(`Bombadil night ${date} (day ${day}): ${plan.length} docs pages with ma components`);
    for (const p of plan) console.log(`share ${p.share}: ${p.page} [${fmtSettings(p.settings)}]`);
    server.close();
    rmSync(scratch, { recursive: true, force: true });
    process.exit(0);
  }
  if (replayTrace) {
    // A single replay for a person: `--replay trace.bin --page runs --theme light --width 390 ...
    // --height 844 --pointer fine`. It uses the same fixed server port as the original run.
    const page = flag('--page');
    const theme = flag('--theme');
    const pointer = flag('--pointer');
    const width = Number(flag('--width'));
    const height = Number(flag('--height'));
    if (!page || !['light', 'dark'].includes(theme) || !['fine', 'coarse'].includes(pointer) || !width || !height) {
      throw new Error('--replay needs --page, --theme light|dark, --width, --height and --pointer fine|coarse');
    }
    const settings = { theme, width, height, pointer };
    const r = await replayOnce({ trace: replayTrace, page, settings, attempt: 1, keepReplayTrace: false });
    console.log(`replay ${page} [${fmtSettings(settings)}]: ${r.outcome} — ${r.message}${r.seconds ? ` (${r.seconds}s)` : ''}`);
    exitCode = r.outcome === 'violated' ? 2 : r.outcome === 'clean' ? 0 : r.outcome === 'diverged' ? 1 : 1;
    server.close();
    rmSync(scratch, { recursive: true, force: true });
    process.exit(exitCode);
  }

  const { day, plan } = nightPlan(date);
  let share = 1;
  if (shareArg) {
    const m = /^(\d+)\/(\d+)$/.exec(shareArg);
    if (!m) throw new Error(`--share must be N/M, not ${shareArg}`);
    const n = Number(m[1]), total = Number(m[2]);
    if (total !== SHARES || n < 1 || n > SHARES) throw new Error(`this night has ${SHARES} shares; use --share 1/${SHARES}..${SHARES}/${SHARES}`);
    share = n;
  }
  const mine = plan.filter(p => p.share === share);
  // For a local one-off, --share with no pages is still valid; report what the night planned.
  console.log(`Bombadil night ${date} (day ${day}), share ${share}/${SHARES}: ${mine.map(p => `${p.page} [${fmtSettings(p.settings)}]`).join(', ') || 'no pages'}`);
  const planSet = new Set(plan.map(p => `${p.page}`));
  for (const entry of mine) {
    if (!planSet.has(entry.page)) throw new Error(`page not in night plan: ${entry.page}`);
    console.log(`→ ${entry.page} [${fmtSettings(entry.settings)}]`);
    let r;
    try {
      r = await runPage({ page: entry.page, settings: entry.settings, outTraces: artifactsDir, report: null });
    } catch (e) {
      r = { page: entry.page, settings: entry.settings, status: 'tool-failure', toolFailure: `runner error: ${e.stack || e.message}`, violations: [], states: 0, seconds: 0 };
    }
    results.push(r);
    if (r.toolFailure) {
      console.log(`TOOL FAILURE on ${entry.page}: ${r.toolFailure}`);
      annotations.push({ level: 'error', title: `Tool failure: ${entry.page}`, message: `${entry.page} [${fmtSettings(entry.settings)}]: ${r.toolFailure}` });
    } else if (r.status === 'clean') {
      console.log(`clean ${entry.page}: ${r.states} states in ${Math.round(r.seconds)}s`);
    } else if (r.status === 'not-checked') {
      console.log(`not checked: no time left on ${entry.page}: ${r.notChecked}`);
      annotations.push({ level: 'warning', title: `Not checked: ${entry.page}`, message: `${entry.page} [${fmtSettings(entry.settings)}]: not checked: no time left — ${r.notChecked}` });
    } else {
      for (const v of r.violations) {
        if (v.status === 'repeated') {
          const replayTrace = v.attempts.find(a => a.violated && a.trace)?.trace;
          annotations.push({ level: 'error', title: `Repeated violation: ${v.property}`, message: `${entry.page} [${fmtSettings(entry.settings)}]: ${v.property} completed with the same violation in replay${replayTrace ? `; replay trace ${replayTrace}` : ''}; trace ${v.trace}; ${v.replayCommand.replace('<trace>', 'trace.bin')}` });
        } else if (v.status === 'seen once, not repeated') {
          const outcomes = v.attempts.map(a => a.outcome === 'no-time' ? 'no time left' : a.outcome).join(', ');
          console.log(`seen once, not repeated: ${v.property} on ${entry.page} [${fmtSettings(entry.settings)}] (${outcomes}) trace ${v.trace}`);
          annotations.push({ level: 'warning', title: `Seen once, not repeated: ${v.property}`, message: `${entry.page} [${fmtSettings(entry.settings)}]: ${v.property} did not repeat in ${v.attempts.length} replay(s) (${outcomes}); trace ${v.trace}; ${v.replayCommand.replace('<trace>', 'trace.bin')}` });
        } else if (v.status === 'seen, not replayed: no time left') {
          console.log(`seen, not replayed: no time left: ${v.property} on ${entry.page} [${fmtSettings(entry.settings)}] trace ${v.trace}`);
          annotations.push({ level: 'warning', title: `Seen, not replayed: no time left: ${v.property}`, message: `${entry.page} [${fmtSettings(entry.settings)}]: ${v.property} seen, not replayed: no time left; trace ${v.trace}; ${v.replayCommand.replace('<trace>', 'trace.bin')}` });
        } else if (v.status === 'seen, not replayed: replay failed') {
          console.log(`seen, not replayed: replay failed: ${v.property} on ${entry.page} [${fmtSettings(entry.settings)}] trace ${v.trace}`);
        }
      }
      if (r.status === 'repeated') {
        console.log(`REPEATED VIOLATION on ${entry.page}`);
        for (const v of r.violations) {
          console.log(`  page=${entry.page} property=${v.property} status=${v.status} settings=${fmtSettings(entry.settings)}`);
          console.log(`  trace=${v.trace}`);
          console.log(`  replay=${v.replayCommand}`);
        }
      }
    }
    // Persist after every page so a later failure or the job deadline still leaves a usable report.
    writeOutputs({ date, plan, share, quiet: true });
  }
  const failed = writeOutputs({ date, plan, share });
  exitCode = failed ? 1 : 0;
  // The last lines of a failing job name every repeated violation with page, property, settings
  // and replay command (the full report is in summary.md and report-share-N.json).
  if (failed) {
    const repeated = results.flatMap(r => (r.violations || []).filter(v => v.status === 'repeated').map(v => ({ ...v, page: r.page, settings: r.settings })));
    if (repeated.length) {
      for (const v of repeated) {
        console.log(`REPEATED: page=${v.page} property=${v.property} settings=${fmtSettings(v.settings)}`);
        console.log(`REPEATED: trace=${v.trace}`);
        console.log(`REPEATED: replay=${v.replayCommand.replace('<trace>', 'trace.bin')}`);
      }
    } else {
      const fails = results.filter(r => r.toolFailure);
      for (const r of fails) console.log(`TOOL FAILURE: page=${r.page} settings=${fmtSettings(r.settings)} — ${r.toolFailure}`);
    }
  }
} catch (e) {
  console.error(`TOOL FAILURE: ${e?.stack || e}`);
  try {
    writeOutputs({ date, plan: nightPlan(date).plan, share: shareArg ? Number(shareArg.split('/')[0]) : 1, fatal: `runner error: ${e?.message || e}` });
  } catch {}
  exitCode = 1;
} finally {
  server.close();
  rmSync(scratch, { recursive: true, force: true });
}
process.exit(exitCode);
