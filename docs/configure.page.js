// The configure page's own script (kept out of the page, which the site serves with a CSP that allows no inline script).
import { applyTokens, saveToken } from './docs.js';
document.querySelectorAll('[data-token]').forEach(f => {
  const v = localStorage.getItem('ma-docs-token' + f.dataset.token); if (v) f.value = v;
  f.addEventListener('input', () => { saveToken(f.dataset.token, f.value.trim()); applyTokens(); document.querySelectorAll('ma-mark').forEach(m => m.paint()); });
});
document.getElementById('reset').onclick = () => { Object.keys(localStorage).filter(k => k.startsWith('ma-docs-token')).forEach(k => localStorage.removeItem(k)); location.reload(); };
