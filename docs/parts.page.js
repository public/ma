// The parts page's own script (kept out of the page, which the site serves with a CSP that allows no inline script).
import { copyIds } from '../dist/core/ids.js';
copyIds();
/* Enlarged text can wrap Parts' fixed bottom nav past two rows: measure its actual height so focused
   controls keep their ring clear of it. Ordinary two rows keep the CSS fallback; static nav clears it. */
const nav = document.querySelector('nav.ma-nav');
if (nav) {
  const clear = () => {
    if (getComputedStyle(nav).position === 'fixed')
      document.documentElement.style.setProperty('--ma-parts-nav-measured', `${nav.getBoundingClientRect().height}px`);
    else document.documentElement.style.removeProperty('--ma-parts-nav-measured');
  };
  clear();
  new ResizeObserver(clear).observe(nav);
  // The nav can switch between fixed and static at a width breakpoint without changing its size.
  window.addEventListener('resize', clear);
}
const s = document.getElementById('sheet');
for (const id of ['open', 'open2']) document.getElementById(id).onclick = () => s.showModal();
document.getElementById('cancel').onclick = () => s.close();
if (location.hash === '#sheet') s.showModal();
// the search form shows the layout only: it goes nowhere
document.getElementById('find').onsubmit = e => e.preventDefault();
