// Run a child with a wall-clock watchdog and an absolute work deadline. A normal timeout gets
// SIGTERM then SIGKILL; when the work deadline is the limit, SIGTERM is sent early enough for the
// kill grace to finish inside the deadline, and the promise resolves at the deadline even if the
// child has not closed.
//
// On POSIX the child starts in its own process group (detached), so signals reach both the
// supported Bombadil CLI wrapper and the native process it spawns with inherited stdio. On
// platforms without POSIX process groups (Windows), only the direct child is signalled; descendants
// of a non-forwarding wrapper are not covered there. Nightly CI is POSIX.
import { spawn } from 'node:child_process';

export const KILL_GRACE_MS = 2000;

export async function runBoundedChild(cmd, argv, {
  timeoutMs,
  deadlineMs = Infinity,
  killGraceMs = KILL_GRACE_MS,
  env = process.env,
  onStdoutLine,
  onStderrLine,
}) {
  const start = Date.now();
  const deadline = Math.max(start, deadlineMs);
  const posixGroup = process.platform !== 'win32';
  const child = spawn(cmd, argv, {
    stdio: ['ignore', 'pipe', 'pipe'],
    env,
    detached: posixGroup,
  });
  const pgid = posixGroup && child.pid ? child.pid : null;
  // A process group can still contain descendants after the direct child (the npm CLI wrapper)
  // has exited. Check and signal the group, not just the wrapper.
  const groupAlive = () => {
    if (!pgid) return false;
    try { process.kill(-pgid, 0); return true; } catch (e) { return e.code === 'EPERM'; }
  };
  const signalTree = signal => {
    if (pgid) {
      try { process.kill(-pgid, signal); return; } catch {}
    }
    try { child.kill(signal); } catch {}
  };

  let settled = false;
  let timedOut = false;
  let spawnError = null;
  let childClosed = false;
  let childResult = null;
  let resolveDone;
  const done = new Promise(resolve => { resolveDone = resolve; });
  let termTimer, killTimer, hardTimer;
  const clearTimers = () => {
    if (termTimer) clearTimeout(termTimer);
    if (killTimer) clearTimeout(killTimer);
    if (hardTimer) clearTimeout(hardTimer);
  };
  const finish = result => {
    if (settled) return;
    settled = true;
    clearTimers();
    resolveDone(result);
  };
  child.on('close', (code, signal) => {
    childClosed = true;
    childResult = { code, signal, error: spawnError };
    // A timeout can kill the wrapper before a descendant that ignores SIGTERM; do not resolve and
    // cancel escalation while any process in the child's group is still alive.
    if (timedOut && groupAlive()) return;
    finish(childResult);
  });
  child.on('error', error => { spawnError = error; finish({ code: null, signal: null, error }); });

  const wire = (stream, onLine) => {
    if (!onLine) { stream.resume(); return; }
    stream.setEncoding('utf8');
    let buf = '';
    stream.on('data', d => {
      buf += d;
      const parts = buf.split('\n');
      buf = parts.pop();
      for (const line of parts) onLine(line.replace(/\r$/, ''));
    });
    stream.on('end', () => { if (buf) onLine(buf.replace(/\r$/, '')); });
  };
  wire(child.stdout, onStdoutLine);
  wire(child.stderr, onStderrLine);

  const normalEnd = start + Math.max(0, timeoutMs);
  // Use the same deadline-derived cutoff for both when SIGTERM is scheduled and the reason.
  const deadlineTermAt = deadline - killGraceMs;
  const limitedByDeadline = deadlineTermAt < normalEnd;
  const termAt = Math.min(normalEnd, Math.max(start, deadlineTermAt));
  termTimer = setTimeout(() => {
    if (settled) return;
    timedOut = true;
    signalTree('SIGTERM');
    const now = Date.now();
    const killAt = Math.min(now + killGraceMs, deadline);
    killTimer = setTimeout(() => {
      if (settled) return;
      signalTree('SIGKILL');
      if (childClosed) finish(childResult);
    }, Math.max(0, killAt - now));
    const settleAt = Math.min(deadline, now + killGraceMs + 500);
    hardTimer = setTimeout(() => {
      if (settled) return;
      signalTree('SIGKILL');
      finish({ code: null, signal: null, timedOut: true, error: null, forced: true });
    }, Math.max(0, settleAt - now));
  }, Math.max(0, termAt - start));
  const result = await done;
  const finishedAt = Date.now();
  return {
    ...result,
    timedOut,
    limitedByDeadline,
    deadlineHit: (timedOut && limitedByDeadline) || (deadlineMs !== Infinity && finishedAt >= deadlineMs),
  };
}
