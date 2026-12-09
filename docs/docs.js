import '../dist/elements/ma-button.js';
import '../dist/elements/ma-field.js';
import '../dist/elements/ma-row.js';
import '../dist/elements/ma-meta.js';
import '../dist/elements/ma-ref.js';
import '../dist/elements/ma-headline.js';
import '../dist/elements/ma-mix.js';
import '../dist/elements/ma-mark.js';
import '../dist/core/rooms.js';
import { setInkRenderer } from '../dist/core/ink-renderer.js';
import { inkLite } from '../dist/ink/lite.js';

/* ma's components draw no ink themselves: these pages install light ink (ma/ink/lite) so their marks show */
setInkRenderer(inkLite());

const $ = s => document.querySelector(s);
const html = document.documentElement;

/* corridor controls: colour pair and structure overlay, remembered across rooms */
const pref = (k, v) => v === undefined ? localStorage.getItem('ma-docs-' + k) : localStorage.setItem('ma-docs-' + k, v);
if (pref('pair') === 'b') html.dataset.maPair = 'b';
if (pref('structure') === '1') html.setAttribute('data-ma-structure', '');
$('#pair')?.addEventListener('click', () => {
  const b = html.dataset.maPair !== 'b';
  if (b) html.dataset.maPair = 'b'; else delete html.dataset.maPair;
  pref('pair', b ? 'b' : 'a');
  document.querySelectorAll('ma-mark').forEach(m => m.paint());
});
$('#structure')?.addEventListener('click', () => pref('structure', html.toggleAttribute('data-ma-structure') ? '1' : '0'));

/* runs: kept for the session, so the machine keeps working while you are in another room */
export const Runs = {
  key: 'ma-docs-runs',
  all() {
    let r = JSON.parse(sessionStorage.getItem(this.key) || 'null');
    if (!r) {
      const now = Date.now();
      r = [
        { id: 4813, branch: 'feat/lit-tokens', target: 'eu-west', start: now, total: 45000, log: [['k', 'queued on ci-vm-2']] },
        { id: 4812, branch: 'main', target: 'eu-west', start: now - 400000, total: 192000, log: [['k', 'queued'], ['k', 'exit 0']], ended: true },
        { id: 4811, branch: 'fix/rhythm', target: 'staging', start: now - 500000, total: 41000, log: [['k', 'queued'], ['e', 'exit 1: baseline drift 2px']], ended: true },
      ];
      this.save(r);
    }
    return r;
  },
  save(r) { sessionStorage.setItem(this.key, JSON.stringify(r)); },
  fails: r => /(^|\/)fix/.test(r.branch),
  ms: r => Math.min(Date.now() - r.start, r.total),
  state(r) { return Date.now() - r.start < r.total ? 'running' : this.fails(r) ? 'failed' : 'passed'; },
  start(branch, target, total) {
    const all = this.all();
    const r = { id: Math.max(...all.map(x => x.id)) + 1, branch, target, start: Date.now(), total: total || 9000 + Math.random() * 4000, log: [['k', 'queued on ci-vm-2']] };
    all.unshift(r); this.save(all); return r;
  },
  settle() {
    const all = this.all(); let changed = false;
    for (const r of all) if (!r.ended && this.state(r) !== 'running') {
      r.ended = true; changed = true;
      r.log.push(this.fails(r) ? ['e', 'exit 1: baseline drift 2px in rhythm.test'] : ['k', 'exit 0']);
    }
    if (changed) this.save(all);
    return all;
  },
};
export const fmt = ms => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`; };

/* configure: token overrides chosen in the configure room apply in every room */
export function saveToken(name, value) { const k = 'ma-docs-token' + name; value ? localStorage.setItem(k, value) : localStorage.removeItem(k); }
export function applyTokens() {
  for (const k of Object.keys(localStorage).filter(k => k.startsWith('ma-docs-token'))) html.style.setProperty(k.slice('ma-docs-token'.length), localStorage.getItem(k));
  for (const n of ['--ma-ratio', '--ma-unit', '--ma-columns', '--ma-a']) if (!localStorage.getItem('ma-docs-token' + n)) html.style.removeProperty(n);
}
applyTokens();
