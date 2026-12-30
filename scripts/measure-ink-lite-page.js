/* Browser half of measure-ink-lite.mjs: real coachmarks, then synchronous reveal work. */
import { inkLite } from '../dist/ink/lite.js';
import { setInkRenderer, inkFrame } from '../dist/core/ink-renderer.js';
import { mark as handMark, pressures } from '../dist/core/hand.js';
import '../dist/elements/ma-coachmark.js';

const params = new URLSearchParams(location.search), count = Number(params.get('count'));
const theme = params.get('theme') === 'dark' ? 'dark' : 'light';
document.body.className = `ma-${theme}`;
const renderer = inkLite(), asked = new WeakSet(), readyElements = new WeakSet();
let totalAsked = 0, workerJobs = 0, completed = 0, first = null, picture = null, resolveDone;
const post = Worker.prototype.postMessage;
Worker.prototype.postMessage = function (message, ...args) {
  if (message && typeof message === 'object' && 'mark' in message) workerJobs++;
  return post.call(this, message, ...args);
};
const done = new Promise(resolve => { resolveDone = resolve; });
setInkRenderer({
  timeout: renderer.timeout, settle: renderer.settle,
  frame(mark, frame) {
    if (!asked.has(mark)) { asked.add(mark); totalAsked++; }
    const answer = renderer.frame(mark, frame);
    return Promise.resolve(answer).then(value => {
      if (value && !frame.signal.aborted) {
        const readyMs = renderer.timings(mark)?.ms ?? null;
        // ma displays the resolved picture in subsequent microtasks. Two frames let it paint;
        // an abandoned/refitted mark must not count as visible.
        requestAnimationFrame(() => requestAnimationFrame(() => {
          const canvas = mark.element.shadowRoot?.querySelector('canvas');
          if (frame.signal.aborted || !canvas || canvas.hidden || readyElements.has(mark.element)) return;
          readyElements.add(mark.element); completed++;
          if (first === null) { first = performance.now(); picture = readyMs; }
          if (completed === count) resolveDone(performance.now());
        }));
      }
      return value;
    });
  },
  release(mark) { renderer.release(mark); },
});

try {
  await document.fonts.ready;
  const main = document.querySelector('main');
  for (let i = 0; i < count; i++) {
    const item = document.createElement('ma-coachmark');
    item.setAttribute('shape', 'loop'); item.setAttribute('person', 'sam'); item.setAttribute('seed', `run-${i}`);
    item.textContent = 'deploy-gate on main'; main.append(item);
  }
  const all = await Promise.race([done, new Promise((_, reject) => setTimeout(() => reject(Error(`only ${completed}/${count} pictures`)), 90000))]);
  const jobsAtCompletion = workerJobs;
  // A single ma-like hand-model loop at dpr 1. inkFrame includes allocation, reveal and copying
  // the pixels into the shown canvas; warm up before sampling 100 synchronous calls.
  const box = { x: 14, y: 10, width: 120, height: 26 }, trace = handMark('loop', { box, unit: 13 }, 'sam', 'r-1'), pr = pressures(trace);
  const stroke = { points: trace.points.map((p, i) => ({ ...p, p: pr[i] })), start: 0, duration: trace.duration, width: 3.2, min: 1.5, box };
  const mark = { element: document.body, kind: 'stroke', shape: 'loop', tone: 'check', colour: theme === 'dark' ? 'rgb(255, 124, 200)' : 'rgb(194, 0, 111)', surface: theme === 'dark' ? '#121217' : '#fafaf7', strokes: [stroke], duration: trace.duration, width: 240, height: 64, dpr: 1, theme, reducedMotion: false, forcedColors: false, seed: 1234 };
  const out = document.createElement('canvas');
  await inkFrame(renderer, mark, mark.duration / 2, out);
  for (let i = 0; i < 5; i++) inkFrame(renderer, mark, mark.duration / 2, out);
  const start = performance.now();
  for (let i = 0; i < 100; i++) inkFrame(renderer, mark, mark.duration * (.25 + .5 * i / 99), out);
  const reveal = (performance.now() - start) / 100;
  window.measurement = { first, picture, all, asked: totalAsked, workerJobs: jobsAtCompletion, reveal };
} catch (error) { window.measurementError = String(error?.stack ?? error); }
