// The run page's own script (kept out of the page, which the site serves with a CSP that allows no inline script).
import { Runs, fmt } from './docs.js';
const id = Number(new URLSearchParams(location.search).get('id')) || 4812;
const find = () => Runs.settle().find(r => r.id === id);
function show() {
  const r = find(); if (!r) { document.getElementById('meta').textContent = 'no such run'; return; }
  const st = Runs.state(r);
  document.getElementById('t').textContent = '#' + r.id;
  document.getElementById('meta').textContent = `${r.branch} → ${r.target} · ${st} · ${fmt(Runs.ms(r))}`;
  const bar = document.getElementById('bar'); bar.hidden = st !== 'running'; bar.style.setProperty('--p', Runs.ms(r) / r.total);
  document.getElementById('log').innerHTML = r.log.map(([c, t]) => `<span class="${c}">${t}</span>`).join('\n');
}
show(); setInterval(show, 250);
document.getElementById('rerun').onclick = () => { const r = find(); if (r) Runs.start(r.branch, r.target); location.href = 'runs.html'; };
document.getElementById('back').onclick = () => { location.href = 'runs.html'; };
