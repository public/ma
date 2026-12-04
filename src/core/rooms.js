/* Rooms: moving between pages the way you move between rooms. Pair with styles/rooms.css.
   - Each page says how deep it is: <html data-ma-depth="1">. Deeper rises, back settles.
   - [data-ma-title] is the thing that carries between rooms; [data-ma-corridor] never moves.
   - Doors: any element with data-ma-door and an href (<a data-ma-door href>, <ma-row data-ma-door href>).
     Walking through one, its [data-ma-door-label] (or the element itself) becomes the next room's
     title; coming back, the title returns to it.
   Works across documents (cross-document view transitions) and inside a single-page app
   (transition()). Browsers without view transitions just navigate. */

const NAME = 'ma-title';
const depth = (doc = document) => Number(doc.documentElement.dataset.maDepth || 0);
const same = (a, b) => { try { const x = new URL(a, location.href), y = new URL(b, location.href); return x.pathname === y.pathname && x.search === y.search; } catch { return false; } };

export function doorFor(url, root = document) {
  const link = [...root.querySelectorAll('[data-ma-door][href]')].find(a => same(a.getAttribute('href'), url));
  return link ? link.querySelector('[data-ma-door-label]') ?? link : null;
}

/* hand the title's name to a door for the length of one transition */
export function lend(door, root = document) {
  const title = root.querySelector('[data-ma-title]');
  if (title) title.style.viewTransitionName = 'none';
  door.style.viewTransitionName = NAME;
  return () => { door.style.viewTransitionName = ''; if (title) title.style.viewTransitionName = ''; };
}

export function directionFrom(from, to) { return to > from ? 'deeper' : to < from ? 'back' : 'across'; }

/* single-page apps: run update() (which changes state and resolves when the DOM has settled)
   inside a transition of the given type */
export async function transition(update, { type = 'across', door } = {}) {
  if (!document.startViewTransition) { await update(); return; }
  const giveBack = door ? lend(door) : null;
  const vt = document.startViewTransition({ update: async () => { giveBack?.(); await update(); }, types: [type] });
  await vt.finished.catch(() => {});
}

/* cross-document: installed on import */
if (typeof window !== 'undefined' && 'onpagereveal' in window) {
  addEventListener('pageswap', e => {
    sessionStorage.setItem('ma-depth', depth());
    if (!e.viewTransition || !e.activation) return;
    const door = doorFor(e.activation.entry.url);
    if (door) lend(door);
  });
  addEventListener('pagereveal', e => {
    if (!e.viewTransition) return;
    const stored = sessionStorage.getItem('ma-depth');
    e.viewTransition.types.add(directionFrom(stored === null ? depth() : Number(stored), depth()));
    const from = globalThis.navigation?.activation?.from?.url;
    const door = from && doorFor(from);
    if (door) { const giveBack = lend(door); e.viewTransition.finished.finally(giveBack); }
  });
}
