import '../site/corridor.js';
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
/* both are toggles: each says whether it is on */
const pressed = (id, on) => $(id)?.setAttribute('aria-pressed', String(on));
pressed('#pair', html.dataset.maPair === 'b');
pressed('#structure', html.hasAttribute('data-ma-structure'));
$('#pair')?.addEventListener('click', () => {
  const b = html.dataset.maPair !== 'b';
  if (b) html.dataset.maPair = 'b'; else delete html.dataset.maPair;
  pref('pair', b ? 'b' : 'a');
  pressed('#pair', b);
  document.querySelectorAll('ma-mark').forEach(m => m.paint());
});
$('#structure')?.addEventListener('click', () => {
  const on = html.toggleAttribute('data-ma-structure');
  pref('structure', on ? '1' : '0');
  pressed('#structure', on);
});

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

/* configure: token overrides chosen in the configure room apply in every room. A custom property
   takes any text, so a value is read back as a real property of the token's type, then held to
   limits the example pages stay usable within */
const key = name => 'ma-docs-token' + name;
const computed = (property, value) => {
  const around = html.appendChild(document.createElement('i')), probe = around.appendChild(document.createElement('i'));
  around.style.color = 'rgb(1, 2, 3)'; probe.style[property] = value;
  const result = getComputedStyle(probe)[property];
  around.remove();
  return result;
};
/* var() is out for numbers: the scale is made from them, so one could refer to itself */
const between = (property, value, min, max) => { const n = parseFloat(computed(property, value)); return !/var\(/i.test(value) && n >= min && n <= max; };
/* rem follows the reader's text size, so the unit's limits are half to one and a half times the
   root size, or 8px to 24px */
const unit = v => { const root = parseFloat(getComputedStyle(html).fontSize); return between('scrollMarginTop', v, Math.min(8, root / 2), Math.max(24, root * 1.5)); };
const TOKENS = {
  '--ma-ratio': ['Use a number from 1 to 1.8', v => between('flexGrow', v, 1, 1.8)],
  '--ma-unit': ['Use 0.5–1.5rem, or 8–24px', unit],
  '--ma-columns': ['Use a whole number from 6 to 16', v => between('zIndex', v, 6, 16)],
  /* a var() that leads nowhere is read back as the colour around it; one that leads back to
     --ma-a (itself, or the light --ma-focus, which is mixed from it) would leave no colour at all */
  '--ma-a': ['Use a colour, like #ff48b0', v => CSS.supports('color', v) && !/^(initial|inherit|unset|revert|revert-layer)$/i.test(v)
    && !/var\(\s*--ma-(a|focus)\s*[,)]/i.test(v)
    && !(/var\(/i.test(v) && computed('color', v) === 'rgb(1, 2, 3)')],
};
/** why the token can't take the value, or '' when it can; empty means the default */
export const refusal = (name, value) => !value || TOKENS[name][1](value) ? '' : TOKENS[name][0];
export const savedToken = name => localStorage.getItem(key(name));
export function saveToken(name, value) { value ? localStorage.setItem(key(name), value) : localStorage.removeItem(key(name)); }
export function applyTokens() {
  for (const name of Object.keys(TOKENS)) {
    const v = savedToken(name);
    if (v && !refusal(name, v)) html.style.setProperty(name, v); else html.style.removeProperty(name);
  }
}
applyTokens();
