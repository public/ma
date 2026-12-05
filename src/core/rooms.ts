/* Rooms: moving between pages the way you move between rooms. Pair with styles/rooms.css.
   - Each page says how deep it is: <html data-ma-depth="1">. Deeper rises, back settles.
   - [data-ma-title] is the room's title: it carries only through a door. [data-ma-corridor] never moves.
   - Doors: any element with data-ma-door and an href (<a data-ma-door href>, <ma-row data-ma-door href>).
     Walking through one, its [data-ma-door-label] (or the element itself) becomes the next room's
     title; coming back, the title returns to it.
   Works across documents (cross-document view transitions) and inside a single-page app
   (transition()). Browsers without view transitions just navigate. */

const NAME = 'ma-title';
const depth = (doc: Document = document): number => Number(doc.documentElement.dataset.maDepth || 0);
const same = (a: string, b: string): boolean => { try { const x = new URL(a, location.href), y = new URL(b, location.href); return x.pathname === y.pathname && x.search === y.search; } catch { return false; } };

export function doorFor(url: string, root: ParentNode = document): HTMLElement | null {
  const link = [...root.querySelectorAll<HTMLElement>('[data-ma-door][href]')].find(a => same(a.getAttribute('href')!, url));
  return link ? link.querySelector<HTMLElement>('[data-ma-door-label]') ?? link : null;
}

/* hand the title's name to a door for the length of one transition */
export function lend(door: HTMLElement, root: ParentNode = document): () => void {
  const title = root.querySelector<HTMLElement>('[data-ma-title]');
  if (title) title.style.viewTransitionName = 'none';
  door.style.viewTransitionName = NAME;
  return () => { door.style.viewTransitionName = ''; if (title) title.style.viewTransitionName = ''; };
}

export type Direction = 'deeper' | 'back' | 'across';
export function directionFrom(from: number, to: number): Direction { return to > from ? 'deeper' : to < from ? 'back' : 'across'; }

/* single-page apps: run update() (which changes state and resolves when the DOM has settled)
   inside a transition of the given type */
export async function transition(update: () => unknown, { type = 'across', door }: { type?: string; door?: HTMLElement } = {}): Promise<void> {
  if (!document.startViewTransition) { await update(); return; }
  const giveBack = door ? lend(door) : null;
  const vt = document.startViewTransition({ update: async () => { giveBack?.(); await update(); }, types: [type] });
  await vt.finished.catch(() => {});
}

/* cross-document: installed on import.
   Titles only travel through doors. Moving between ordinary rooms, the whole room passes through
   the threshold; a morph between two unrelated titles (a long headline into a short word) reads
   as a glitch, so it is not done. Through a door, the label becomes the next room's title; going
   back out the same way, the title returns to the door. */
if (typeof window !== 'undefined' && 'onpagereveal' in window) {
  const key = (u: string): string => { const x = new URL(u, location.href); return x.pathname + x.search; };
  addEventListener('pageswap', e => {
    sessionStorage.setItem('ma-depth', String(depth()));
    sessionStorage.removeItem('ma-door');
    if (!e.viewTransition || !e.activation) return;
    const to = e.activation.entry.url!;
    const door = doorFor(to);
    if (door) { lend(door); sessionStorage.setItem('ma-door', 'in'); return; }
    const title = document.querySelector<HTMLElement>('[data-ma-title]');
    if (title && document.documentElement.dataset.maDoorFrom === key(to)) {
      title.style.viewTransitionName = NAME; sessionStorage.setItem('ma-door', 'out');
    }
  });
  addEventListener('pagereveal', e => {
    const how = sessionStorage.getItem('ma-door'); sessionStorage.removeItem('ma-door');
    const from = globalThis.navigation?.activation?.from?.url;
    if (how === 'in' && from) document.documentElement.dataset.maDoorFrom = key(from);
    if (!e.viewTransition) return;
    const stored = sessionStorage.getItem('ma-depth');
    e.viewTransition.types.add(directionFrom(stored === null ? depth() : Number(stored), depth()));
    let giveBack: (() => void) | null = null;
    if (how === 'in') {
      const title = document.querySelector<HTMLElement>('[data-ma-title]');
      if (title) { title.style.viewTransitionName = NAME; giveBack = () => { title.style.viewTransitionName = ''; }; }
    } else if (how === 'out' && from) {
      const door = doorFor(from);
      if (door) giveBack = lend(door);
    }
    if (giveBack) e.viewTransition.finished.finally(giveBack);
  });
}
