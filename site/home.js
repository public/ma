// The homepage: ma's parts, and a few runs that start, move and settle, as a sample of a system at work.
import './corridor.js';
import '../dist/elements/ma-headline.js';
import '../dist/elements/ma-mark.js';
import '../dist/elements/ma-row.js';
import '../dist/core/rooms.js';
import { setInkRenderer } from '../dist/core/ink-renderer.js';
import { inkLite } from '../dist/ink/lite.js';
import { drawLogo } from './logo.js';
import logo from '../assets/logos/ma/ma-red-bowl.json';

/* ma's components draw no ink themselves: these pages install light ink (ma/ink/lite) so their marks show */
setInkRenderer(inkLite());

/* the logo leads the page: drawn live, once, by the same light ink */
const mark = document.querySelector('[data-ma-logo]');
if (mark) drawLogo(mark, logo);

const runs = [
  { id: 4812, branch: 'feat/tokens', to: 'staging', took: 0, total: 41, end: 'passed' },
  { id: 4811, branch: 'fix/rhythm', to: 'staging', took: 18, total: 26, end: 'failed', why: 'rhythm: ma-field is 3.5 half-baselines' },
  { id: 4810, branch: 'main', to: 'eu-west', took: 64, total: 64, end: 'passed' },
];
const list = document.getElementById('runs');
const rows = runs.map(r => {
  const e = document.createElement('ma-row');
  e.innerHTML = `<span slot="id">#${r.id}</span><span>${r.branch}</span><span slot="sub"></span><span slot="end"></span>`;
  list.append(e);
  return e;
});
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function draw() {
  runs.forEach((r, i) => {
    const e = rows[i], done = r.took >= r.total;
    e.state = done ? r.end : 'running';
    e.progress = Math.min(100, r.took / r.total * 100);
    e.querySelector('[slot=sub]').textContent = done && r.why ? r.why : '→ ' + r.to;
    e.querySelector('[slot=end]').textContent = fmt(r.took);
  });
}
draw();
// One second of the sample is a second of the runs; when every run has settled, after a pause, a
// new one starts at the top.
setInterval(() => {
  runs.forEach(r => { if (r.took < r.total) r.took = Math.min(r.total, r.took + 1); });
  if (runs.every(r => r.took >= r.total) && (runs.pause = (runs.pause || 0) + 1) > 6) {
    runs.pause = 0;
    const n = runs[0].id + 1, last = runs.pop(), row = rows.pop();
    runs.unshift({ id: n, branch: last.branch, to: last.to, took: 0, total: 20 + (n * 7) % 40, end: n % 3 ? 'passed' : 'failed', why: n % 3 ? null : last.why || 'rhythm: ma-field is 3.5 half-baselines' });
    rows.unshift(row); row.querySelector('[slot=id]').textContent = '#' + n; list.prepend(row);
  }
  draw();
}, 1000);
