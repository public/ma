import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../..', import.meta.url));
const runnerSource = join(repo, 'tools/bombadil/run.mjs');
const themeSource = join(repo, 'tools/bombadil/theme.mjs');
const superviseSource = join(repo, 'tools/bombadil/supervise.mjs');

const preloadSource = String.raw`
import { readFileSync } from 'node:fs';
const base = Number(process.env.FAKE_CLOCK_BASE);
const file = process.env.FAKE_CLOCK_FILE;
const realNow = Date.now.bind(Date);
const realStart = realNow();
Date.now = () => base + (realNow() - realStart) + Number(readFileSync(file, 'utf8'));
`;

const fakeBombadilSource = String.raw`#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';

const argv = process.argv.slice(2);
const clockFile = process.env.FAKE_CLOCK_FILE;
const logFile = process.env.FAKE_LOG;
const mode = process.env.TEST_MODE || 'scenario';
const advance = ms => {
  const current = Number(readFileSync(clockFile, 'utf8'));
  writeFileSync(clockFile, String(current + ms));
};
const log = line => writeFileSync(logFile, line + '\n', { flag: 'a' });
const arg = name => {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : undefined;
};

if (argv[0] === 'trace') {
  if (mode === 'late-trace') advance(Number(process.env.TEST_TRACE_JUMP_MS || 0));
  const data = JSON.parse(readFileSync(argv[1], 'utf8'));
  const count = data.states || 1;
  for (let i = 0; i < count; i++) {
    const state = { state: i };
    if (i === count - 1 && data.kind === 'violation') {
      state.metadata = { violations: (data.names || []).map(name => ({ name })) };
    }
    console.log(JSON.stringify(state));
  }
  process.exit(0);
}

const page = /\/docs\/([^/]+)\.html/.exec(arg('--allow-url') || '')?.[1] || 'unknown';
const tracePath = arg('--output-path');
const replay = argv.includes('--reproduce');
const reportBefore = existsSync(join(process.env.TEST_OUT, 'artifacts/report-share-1.json')) ? 'yes' : 'no';
const pageUrl = (arg('--allow-url') || '').replace(/\*$/, '');
const html = await (await fetch(pageUrl)).text();
const htmlHash = createHash('sha256').update(html).digest('hex').slice(0, 16);
const bodyClass = /<body[^>]*\bclass="([^"]*)"/.exec(html)?.[1] || '';
log((replay ? 'replay' : 'explore') + ' ' + page + ' report-before=' + reportBefore + ' html=' + htmlHash + ' body=' + bodyClass);

const writeTrace = data => {
  mkdirSync(dirname(tracePath), { recursive: true });
  writeFileSync(tracePath, JSON.stringify(data));
};
const violation = names => ({ kind: 'violation', states: 1, names });

if (replay) {
  if (mode === 'replay-late' && page === 'page-01') advance(Number(process.env.TEST_REPLAY_JUMP_MS || 0));
  if (mode === 'scenario' && page === 'page-07') advance(100000);
  else if (mode !== 'replay-late') advance(100000);
  console.log('Error: reproduction and original test diverged!');
  process.exit(1);
}

if (mode === 'teardown' && page === 'page-01') {
  advance(120000);
  writeTrace(violation(['noOverflow']));
  console.log('noOverflow was violated:');
  process.exit(2);
}
if (mode === 'replay-late' && page === 'page-01') {
  advance(120000);
  writeTrace(violation(['noOverflow']));
  console.log('noOverflow was violated:');
  process.exit(2);
}
if (mode === 'scenario' && page === 'page-07') {
  advance(90000);
  writeTrace(violation(['noOverflow']));
  console.log('noOverflow was violated:');
  process.exit(2);
}
if (mode === 'teardown') advance(120000);
else if (mode === 'late-trace' || mode === 'replay-late') advance(120000);
else advance(120000);
writeTrace({ kind: 'clean', states: 3 });
process.exit(0);
`;

const fakeChromeSource = String.raw`#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';

const portArg = process.argv.find(a => a.startsWith('--remote-debugging-port='));
const port = Number(portArg.split('=')[1]);
const server = createServer((req, res) => {
  res.writeHead(200, { 'content-type': 'application/json' });
  res.end(JSON.stringify({ Browser: 'TestChrome/1.0' }));
});
server.listen(port, '127.0.0.1');
const stop = () => {
  const jump = Number(process.env.TEST_TERM_JUMP_MS || 0);
  if (jump) {
    const file = process.env.FAKE_CLOCK_FILE;
    writeFileSync(file, String(Number(readFileSync(file, 'utf8')) + jump));
  }
  process.exit(0);
};
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
`;

function writeExecutable(path, source) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, source);
  chmodSync(path, 0o755);
}

function makeFixture(mode, extraEnv = {}) {
  const root = mkdtempSync(join(tmpdir(), 'ma-bombadil-runner-'));
  mkdirSync(join(root, 'tools/bombadil/node_modules/.bin'), { recursive: true });
  mkdirSync(join(root, 'dist-site/docs'), { recursive: true });
  copyFileSync(runnerSource, join(root, 'tools/bombadil/run.mjs'));
  copyFileSync(themeSource, join(root, 'tools/bombadil/theme.mjs'));
  copyFileSync(superviseSource, join(root, 'tools/bombadil/supervise.mjs'));
  writeFileSync(join(root, 'tools/bombadil/spec.ts'), '// test spec placeholder\n');
  for (let n = 1; n <= 12; n++) {
    const page = `page-${String(n).padStart(2, '0')}`;
    writeFileSync(join(root, 'dist-site/docs', `${page}.html`),
      `<!doctype html><html><body><ma-x></ma-x></body></html>\n`);
  }
  const out = join(root, 'out');
  const clockFile = join(root, 'clock');
  const logFile = join(root, 'fake.log');
  writeFileSync(clockFile, '0');
  writeFileSync(logFile, '');
  const preload = join(root, 'fake-clock.mjs');
  writeFileSync(preload, preloadSource);
  const fakeBombadil = join(root, 'tools/bombadil/node_modules/.bin/bombadil');
  writeExecutable(fakeBombadil, fakeBombadilSource);
  const fakeChrome = join(root, 'fake-chrome.mjs');
  writeExecutable(fakeChrome, fakeChromeSource);
  const base = Date.now();
  // The job started 90 seconds ago (setup), matching the reviewer's scenario.
  const jobStart = String(Math.floor((base - 90000) / 1000));
  const env = {
    ...process.env,
    CHROME_PATH: fakeChrome,
    FAKE_CLOCK_BASE: String(base),
    FAKE_CLOCK_FILE: clockFile,
    FAKE_LOG: logFile,
    TEST_MODE: mode,
    TEST_OUT: out,
    ...extraEnv,
  };
  return { root, out, clockFile, logFile, preload, base, jobStart, env };
}

function runFixture(fixture) {
  const result = spawnSync(process.execPath, [
    '--import', fixture.preload,
    join(fixture.root, 'tools/bombadil/run.mjs'),
    '--share', '1/3', '--date', '2027-01-02', '--seconds', '120',
    '--out', fixture.out, '--job-start', fixture.jobStart,
  ], { cwd: fixture.root, env: fixture.env, encoding: 'utf8', timeout: 30000 });
  assert.equal(result.error, undefined, result.error?.message);
  assert.equal(result.signal, null, `runner killed by ${result.signal}`);
  return result;
}

function readReport(fixture) {
  return JSON.parse(readFileSync(join(fixture.out, 'artifacts/report-share-1.json'), 'utf8'));
}

function readLog(fixture) {
  return readFileSync(fixture.logFile, 'utf8').trim().split('\n').filter(Boolean);
}

test('reviewer scenario: a fourth page never starts and is not checked, report is durable', () => {
  const fixture = makeFixture('scenario');
  try {
    const result = runFixture(fixture);
    assert.equal(result.status, 0, result.stderr + '\n' + result.stdout);
    const report = readReport(fixture);
    assert.deepEqual(report.results.map(r => r.page), ['page-01', 'page-04', 'page-07', 'page-10']);
    assert.equal(report.results[0].status, 'clean');
    assert.equal(report.results[1].status, 'clean');
    assert.equal(report.results[2].status, 'seen-once');
    assert.equal(report.results[2].violations[0].property, 'noOverflow');
    assert.deepEqual(report.results[2].violations[0].attempts.map(a => a.outcome), ['diverged', 'diverged', 'diverged']);
    assert.equal(report.results[3].status, 'not-checked');
    assert.match(report.results[3].notChecked, /no time left/);
    assert.ok(existsSync(join(fixture.out, 'artifacts/traces/page-07--noOverflow.bin')));
    assert.ok(existsSync(join(fixture.out, 'summary.md')));
    assert.ok(existsSync(join(fixture.out, 'annotations.jsonl')));
    const summary = readFileSync(join(fixture.out, 'summary.md'), 'utf8');
    assert.match(summary, /not checked: no time left/);
    assert.match(summary, /## Not checked/);
    assert.match(summary, /\*\*page-10\*\*/);
    assert.doesNotMatch(summary, /Bombadil .* share 1: clean/);
    const annotations = readFileSync(join(fixture.out, 'annotations.jsonl'), 'utf8');
    assert.match(annotations, /Not checked: page-10/);
    const log = readLog(fixture);
    assert.ok(!log.some(line => line.includes('page-10')), log.join('\n'));
    const explore07 = log.find(line => line.startsWith('explore page-07 '));
    const replays07 = log.filter(line => line.startsWith('replay page-07 '));
    assert.ok(explore07, log.join('\n'));
    assert.equal(replays07.length, 3);
    const hash = line => / html=([0-9a-f]+)/.exec(line)?.[1];
    assert.ok(hash(explore07));
    for (const line of replays07) assert.equal(hash(line), hash(explore07), 'replay HTML must match exploration HTML for the same settings');
    assert.match(explore07, / body=ma-(?:light|dark)\b/);
    assert.ok(log.some(line => line.startsWith('explore page-04 ') && line.includes('report-before=yes')), log.join('\n'));
  } finally {
    rmSync(fixture.root, { recursive: true, force: true });
  }
});

test('teardown over the work budget preserves a completed violation and skips the rest', () => {
  const fixture = makeFixture('teardown', { TEST_TERM_JUMP_MS: '600000' });
  try {
    const result = runFixture(fixture);
    assert.equal(result.status, 0, result.stderr + '\n' + result.stdout);
    const report = readReport(fixture);
    const first = report.results[0];
    assert.equal(first.page, 'page-01');
    assert.equal(first.status, 'not-replayed');
    assert.equal(first.violations[0].status, 'seen, not replayed: no time left');
    assert.deepEqual(first.violations[0].attempts, []);
    assert.ok(existsSync(join(fixture.out, first.violations[0].trace)));
    for (const r of report.results.slice(1)) assert.equal(r.status, 'not-checked');
    assert.ok(!readLog(fixture).some(line => line.startsWith('replay ')), readLog(fixture).join('\n'));
    const summary = readFileSync(join(fixture.out, 'summary.md'), 'utf8');
    assert.match(summary, /seen, not replayed: no time left; not checked: no time left/);
    assert.match(summary, /## Not checked/);
  } finally {
    rmSync(fixture.root, { recursive: true, force: true });
  }
});

test('trace inspection crossing the work deadline is not checked, never clean', () => {
  const fixture = makeFixture('late-trace', { TEST_TRACE_JUMP_MS: '600000' });
  try {
    const result = runFixture(fixture);
    assert.equal(result.status, 0, result.stderr + '\n' + result.stdout);
    const report = readReport(fixture);
    assert.equal(report.results.length, 4);
    for (const r of report.results) assert.equal(r.status, 'not-checked');
    assert.match(report.results[0].notChecked, /no time left/);
    assert.match(report.results[1].notChecked, /no time left to start/);
    assert.match(readFileSync(join(fixture.out, 'summary.md'), 'utf8'), /not checked: no time left/);
    assert.ok(!report.results.some(r => r.status === 'clean'));
  } finally {
    rmSync(fixture.root, { recursive: true, force: true });
  }
});

test('a replay crossing the work deadline keeps the completed finding as not replayed', () => {
  const fixture = makeFixture('replay-late', { TEST_REPLAY_JUMP_MS: '600000' });
  try {
    const result = runFixture(fixture);
    assert.equal(result.status, 0, result.stderr + '\n' + result.stdout);
    const report = readReport(fixture);
    const first = report.results[0];
    assert.equal(first.page, 'page-01');
    assert.equal(first.status, 'not-replayed');
    assert.equal(first.violations[0].attempts[0].outcome, 'no-time');
    assert.equal(first.violations[0].status, 'seen, not replayed: no time left');
    assert.ok(existsSync(join(fixture.out, first.violations[0].trace)));
    for (const r of report.results.slice(1)) assert.equal(r.status, 'not-checked');
  } finally {
    rmSync(fixture.root, { recursive: true, force: true });
  }
});
