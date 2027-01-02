import test from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runBoundedChild } from './supervise.mjs';

const posix = process.platform !== 'win32';
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

const wrapperSource = `#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
writeFileSync(process.env.WRAPPER_PID_FILE, String(process.pid));
const result = spawnSync(process.execPath, [process.env.NATIVE_SCRIPT], { stdio: 'inherit' });
process.exit(result.status ?? 1);
`;

const nativeSource = `import { appendFileSync, closeSync, writeFileSync } from 'node:fs';
const events = process.env.NATIVE_EVENTS;
const originalPpid = process.ppid;
const closeStdio = process.env.NATIVE_CLOSE_STDIO === '1';
const append = line => appendFileSync(events, line + '\\n');
writeFileSync(process.env.NATIVE_PID_FILE, String(process.pid));
let orphaned = false;
let ticks = 0;
const tickMs = 20;
process.on('SIGTERM', () => append('sigterm ' + Date.now()));
if (closeStdio) { closeSync(1); closeSync(2); }
setInterval(() => {
  ticks++;
  const now = Date.now();
  append('tick ' + ticks + ' ' + now);
  if (!orphaned && process.ppid !== originalPpid) {
    orphaned = true;
    append('orphan ' + now);
  }
  if (!closeStdio) { try { process.stdout.write('TICK ' + ticks + '\\n'); } catch {} }
}, tickMs);
setTimeout(() => append('late-write ' + Date.now()), Number(process.env.NATIVE_LATE_MS || 1600));
setInterval(() => {}, 1000);
`;

function makeFixture(extraEnv = {}) {
  const root = mkdtempSync(join(tmpdir(), 'ma-bombadil-supervise-'));
  const wrapper = join(root, 'wrapper.mjs');
  const native = join(root, 'native.mjs');
  const events = join(root, 'events.log');
  const nativePidFile = join(root, 'native.pid');
  const wrapperPidFile = join(root, 'wrapper.pid');
  writeFileSync(wrapper, wrapperSource);
  writeFileSync(native, nativeSource);
  chmodSync(wrapper, 0o755);
  writeFileSync(events, '');
  const env = {
    ...process.env,
    NATIVE_SCRIPT: native,
    NATIVE_EVENTS: events,
    NATIVE_PID_FILE: nativePidFile,
    WRAPPER_PID_FILE: wrapperPidFile,
    ...extraEnv,
  };
  return { root, wrapper, events, nativePidFile, wrapperPidFile, env };
}

function readEvents(file) {
  return readFileSync(file, 'utf8').trim().split('\n').filter(Boolean);
}

function eventTime(events, prefix) {
  const line = events.find(e => e.startsWith(prefix + ' '));
  return line ? Number(line.split(' ').at(-1)) : null;
}

async function gone(pid, withinMs = 1000) {
  const end = Date.now() + withinMs;
  do {
    try { process.kill(pid, 0); } catch (e) { if (e.code === 'ESRCH') return true; }
    await sleep(20);
  } while (Date.now() < end);
  return false;
}

function pidFrom(file) {
  try { return Number(readFileSync(file, 'utf8')); } catch { return null; }
}

function cleanup(fixture) {
  for (const file of [fixture.nativePidFile, fixture.wrapperPidFile]) {
    const pid = pidFrom(file);
    if (pid) { try { process.kill(pid, 'SIGKILL'); } catch {} }
  }
  rmSync(fixture.root, { recursive: true, force: true });
}

test('process-group timeout stops a spawnSync wrapper and SIGTERM-ignoring native descendant', { skip: !posix }, async () => {
  const fixture = makeFixture();
  try {
    const lines = [];
    const start = Date.now();
    const result = await runBoundedChild(fixture.wrapper, [], {
      timeoutMs: 300,
      deadlineMs: start + 5000,
      killGraceMs: 400,
      env: fixture.env,
      onStdoutLine: line => lines.push({ line, at: Date.now() }),
    });
    const resolvedAt = Date.now();
    assert.equal(result.timedOut, true);
    assert.equal(result.limitedByDeadline, false);
    assert.equal(result.deadlineHit, false);
    assert.ok(resolvedAt - start >= 250, `returned too early: ${resolvedAt - start}ms`);

    const events = readEvents(fixture.events);
    assert.ok(events.some(e => e.startsWith('sigterm ')), events.join('\n'));
    const orphanAt = eventTime(events, 'orphan');
    assert.ok(orphanAt, 'descendant never outlived the wrapper: ' + events.join('\n'));
    assert.ok(orphanAt < resolvedAt, 'orphan marker was not recorded before resolution');
    assert.ok(events.some(e => e.startsWith('tick ') && Number(e.split(' ').at(-1)) > orphanAt),
      'descendant did no work after wrapper exit: ' + events.join('\n'));
    assert.ok(lines.length > 0, 'descendant never wrote inherited stdout');
    assert.ok(!events.some(e => e.startsWith('late-write ')));

    const lineCount = lines.length;
    await sleep(200);
    assert.deepEqual(readEvents(fixture.events), events, 'descendant kept working after supervisor resolved');
    assert.equal(lines.length, lineCount, 'descendant wrote stdout after supervisor resolved');
    assert.ok(!existsSync(fixture.events) || !readEvents(fixture.events).some(e => e.startsWith('late-write ')));
    const nativePid = pidFrom(fixture.nativePidFile);
    assert.ok(nativePid && await gone(nativePid), `native descendant ${nativePid} still alive`);
  } finally {
    cleanup(fixture);
  }
});

test('early wrapper close does not cancel escalation for a SIGTERM-ignoring descendant', { skip: !posix }, async () => {
  const fixture = makeFixture({ NATIVE_CLOSE_STDIO: '1' });
  try {
    const start = Date.now();
    const result = await runBoundedChild(fixture.wrapper, [], {
      timeoutMs: 250,
      deadlineMs: start + 5000,
      killGraceMs: 350,
      env: fixture.env,
    });
    const elapsed = Date.now() - start;
    assert.equal(result.timedOut, true);
    assert.equal(result.limitedByDeadline, false);
    assert.equal(result.deadlineHit, false);
    assert.ok(elapsed >= 450, `resolved on early wrapper close instead of waiting for escalation: ${elapsed}ms`);

    const events = readEvents(fixture.events);
    assert.ok(events.some(e => e.startsWith('sigterm ')), events.join('\n'));
    const orphanAt = eventTime(events, 'orphan');
    assert.ok(orphanAt, 'descendant did not outlive early wrapper close: ' + events.join('\n'));
    assert.ok(events.some(e => e.startsWith('tick ') && Number(e.split(' ').at(-1)) > orphanAt),
      'descendant did no work after wrapper close: ' + events.join('\n'));
    assert.ok(!events.some(e => e.startsWith('late-write ')));

    await sleep(200);
    assert.deepEqual(readEvents(fixture.events), events, 'descendant kept working after supervisor resolved');
    const nativePid = pidFrom(fixture.nativePidFile);
    assert.ok(nativePid && await gone(nativePid), `native descendant ${nativePid} still alive`);
  } finally {
    cleanup(fixture);
  }
});

test('deadline-derived SIGTERM cutoff is classified as deadline-limited, not watchdog failure', async () => {
  const child = ['-e', 'setInterval(() => {}, 1000)'];

  const boundaryStart = Date.now();
  const boundary = await runBoundedChild(process.execPath, child, {
    timeoutMs: 155,
    deadlineMs: boundaryStart + 190,
    killGraceMs: 80,
  });
  assert.equal(boundary.timedOut, true);
  assert.equal(boundary.limitedByDeadline, true);
  assert.equal(boundary.deadlineHit, true);

  const normalStart = Date.now();
  const normal = await runBoundedChild(process.execPath, child, {
    timeoutMs: 155,
    deadlineMs: normalStart + 3000,
    killGraceMs: 80,
  });
  assert.equal(normal.timedOut, true);
  assert.equal(normal.limitedByDeadline, false);
  assert.equal(normal.deadlineHit, false);
});

test('work deadline kills a SIGTERM-ignoring child at the deadline and reports no time left', { skip: !posix }, async () => {
  const root = mkdtempSync(join(tmpdir(), 'ma-bombadil-deadline-'));
  const pidFile = join(root, 'child.pid');
  const code = "require('fs').writeFileSync(process.env.DEADLINE_PID, String(process.pid)); process.on('SIGTERM', () => {}); setInterval(() => {}, 1000);";
  try {
    const start = Date.now();
    const result = await runBoundedChild(process.execPath, ['-e', code], {
      timeoutMs: 5000,
      deadlineMs: start + 190,
      killGraceMs: 80,
      env: { ...process.env, DEADLINE_PID: pidFile },
    });
    assert.equal(result.timedOut, true);
    assert.equal(result.limitedByDeadline, true);
    assert.equal(result.deadlineHit, true);
    assert.ok(Date.now() - start < 1500, 'work-deadline kill took too long');
    const pid = pidFrom(pidFile);
    assert.ok(pid && await gone(pid), `deadline child ${pid} still alive`);
  } finally {
    const pid = pidFrom(pidFile);
    if (pid) { try { process.kill(pid, 'SIGKILL'); } catch {} }
    rmSync(root, { recursive: true, force: true });
  }
});
