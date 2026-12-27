// The configure page's own script (kept out of the page, which the site serves with a CSP that allows no inline script).
import { applyTokens, refusal, savedToken, saveToken } from './docs.js';
/* a value is taken when it is finished (Enter, or leaving the field), so that the "1" on the way to
   "12" is neither refused nor applied. Only a change saves: passing through a field stores nothing */
document.querySelectorAll('[data-token]').forEach(f => {
  const name = f.dataset.token, saved = savedToken(name);
  const check = () => { const why = refusal(name, f.value.trim()); if (why) f.refuse(why); return !why; };
  /* one saved before is shown refused, without the jolt: nothing moves on load */
  if (saved) { f.value = saved; if (!check()) f.removeAttribute('data-jolt'); }
  f.addEventListener('change', () => {
    if (!check()) return;
    saveToken(name, f.value.trim()); applyTokens(); document.querySelectorAll('ma-mark').forEach(m => m.paint());
  });
  /* a refused value retyped and put back fires no change, but typing has cleared its refusal */
  f.addEventListener('focusout', () => { if (!f.refused) check(); });
});
const reset = document.getElementById('reset');
/* a pressed mouse leaves the field focused: taking its value now could move the button from under
   the click */
reset.onmousedown = e => e.preventDefault();
reset.onclick = () => { Object.keys(localStorage).filter(k => k.startsWith('ma-docs-token')).forEach(k => localStorage.removeItem(k)); location.reload(); };
