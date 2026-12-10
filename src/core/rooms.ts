/* Rooms: moving between pages the way you move between rooms. Pair with styles/rooms.css.
   - Each page says how deep it is: <html data-ma-depth="1">. Deeper rises, back settles.
   - [data-ma-title] is the room's title: it carries only through a door. [data-ma-corridor] never moves.
   - Doors: any element with data-ma-door and an href (<a data-ma-door href>, <ma-row data-ma-door href>).
     Walking through one, its [data-ma-door-label] (or the element itself) becomes the next room's
     title; coming back, the title returns to it.
   - Following: items carry data-ma-follow="<key>", the same key for the same thing at every depth.
     Going through one (a link or door in it), its key is remembered for that depth; in each view the
     item with the key you followed is marked data-ma-followed, and rooms.css draws the marker in the
     margin beside it. It moves to the same thing in the next view, and back to the item you went
     through when you return.
   Works across documents (cross-document view transitions) and inside a single-page app
   (transition()). Browsers without view transitions just navigate. */

const NAME = 'ma-title';
const TRAIL = 'ma-follow', KEYED = 'ma-follow-keyed';
const depth = (doc: Document = document): number => Number(doc.documentElement.dataset.maDepth || 0);
/* the same place: path, query and, for hash routes, the hash too */
const same = (a: string, b: string): boolean => { try { const x = new URL(a, location.href), y = new URL(b, location.href); return x.pathname === y.pathname && x.search === y.search && x.hash === y.hash; } catch { return false; } };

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

/* ── following ──
   The trail: for each depth, the key of the item you went through there (kept for the tab's
   session, so it survives moving between documents). */
export function trail(): (string | null)[] {
  try { const t: unknown = JSON.parse(sessionStorage.getItem(TRAIL) || '[]'); return Array.isArray(t) ? t : []; } catch { return []; }
}
/* the keys a view at depth `at` looks for, in order: the item you went through at this depth (you
   are coming back to it), then the ones you followed to get here, nearest first */
export function followed(at: number = depth()): string[] {
  const t = trail(), keys: string[] = [];
  for (let d = Math.min(at, t.length - 1); d >= 0; d--) if (typeof t[d] === 'string' && !keys.includes(t[d]!)) keys.push(t[d]!);
  return keys;
}
/* remember going through an item (or a key) at a depth: what you followed from deeper views is
   forgotten, since you have chosen something else here */
export function through(item: Element | string, at: number = depth()): string | null {
  const key = typeof item === 'string' ? item : item.closest('[data-ma-follow]')?.getAttribute('data-ma-follow') ?? null;
  if (key === null) return null;
  const t = trail().slice(0, at); while (t.length < at) t.push(null);
  t[at] = key; sessionStorage.setItem(TRAIL, JSON.stringify(t));
  return key;
}
const ours = new WeakSet<Element>();
function mark(el: Element | null, root: ParentNode): HTMLElement | null {
  for (const o of root.querySelectorAll('[data-ma-followed]')) if (o !== el) {
    o.removeAttribute('data-ma-followed');
    if (ours.has(o)) { o.removeAttribute('aria-current'); ours.delete(o); }
  }
  if (!el) return null;
  el.setAttribute('data-ma-followed', '');
  /* the marker is drawn, so it is hidden from assistive technology; this says it in words */
  if (!el.hasAttribute('aria-current')) { el.setAttribute('aria-current', 'true'); ours.add(el); }
  return el as HTMLElement;
}
/* mark the item this view should show as followed (at most one), and return it. Call it after a
   view renders its items; rooms calls it on arriving in a page and in transition(). */
export function follow(root: ParentNode = document, at: number = depth()): HTMLElement | null {
  const items = [...root.querySelectorAll('[data-ma-follow]')];
  for (const key of followed(at)) {
    const el = items.find(i => i.getAttribute('data-ma-follow') === key);
    if (!el) continue;
    const marked = mark(el, root);
    if (arrivedByKey) { arrivedByKey = false; void focusIn(marked); }
    return marked;
  }
  return mark(null, root);
}

/* keyboard focus follows the marker when the person is moving by keyboard. No tab stop is added:
   an item that is not focusable gets tabindex="-1". */
let keyed = false, arrivedByKey = false;
const FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"]), [href][role="link"]';
async function focusIn(el: HTMLElement | null): Promise<void> {
  if (!el) return;
  if (el.localName.includes('-')) { await customElements.whenDefined(el.localName); await (el as HTMLElement & { updateComplete?: Promise<unknown> }).updateComplete; }
  const target = el.matches(FOCUSABLE) || el.tabIndex >= 0 ? el : el.querySelector<HTMLElement>(FOCUSABLE) ?? el;
  if (target === el && el.tabIndex < 0 && !el.hasAttribute('tabindex')) el.tabIndex = -1;
  target.focus();
}

/* single-page apps: run update() (which changes state and resolves when the DOM has settled)
   inside a transition of the given type. The followed item is marked again after update(); when
   update() leaves data-ma-depth as it was, a 'deeper' or 'back' transition moves it one step. */
export async function transition(update: () => unknown, { type = 'across', door, to }: { type?: string; door?: HTMLElement; to?: () => HTMLElement | null } = {}): Promise<void> {
  const before = depth(), byKey = keyed;
  const run = async () => {
    await update();
    if (depth() === before && (type === 'deeper' || type === 'back')) document.documentElement.dataset.maDepth = String(Math.max(0, before + (type === 'deeper' ? 1 : -1)));
    return follow();
  };
  let el: HTMLElement | null = null;
  if (!document.startViewTransition) el = await run();
  else {
    /* through a door: the door is the title in the old view; in the new, `to` (by default the new
       view's [data-ma-title]; going back, pass the door the title returns to) */
    const giveBack = door ? lend(door) : null;
    let title: HTMLElement | null = null;
    const vt = document.startViewTransition({ update: async () => {
      giveBack?.(); el = await run();
      if (door) { title = to ? to() : document.querySelector<HTMLElement>('[data-ma-title]'); if (title) title.style.viewTransitionName = NAME; }
    }, types: [type] });
    await vt.finished.catch(() => {});
    (title as HTMLElement | null)?.style.setProperty('view-transition-name', '');
  }
  if (byKey) await focusIn(el);
}

/* going through an item: a primary click, or Enter, on a link (or a door, or a row with an href)
   inside an item with data-ma-follow. Its key is remembered and it is marked at once, so the
   marker starts from it when the room changes. */
function went(e: Event): void {
  if (e instanceof MouseEvent && (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) return;
  if (e instanceof KeyboardEvent && (e.key !== 'Enter' || e.defaultPrevented)) return;
  const path = e.composedPath().filter((n): n is Element => n instanceof Element);
  const at = path.findIndex(n => n.hasAttribute('href') || n.hasAttribute('data-ma-door') || n.getAttribute('role') === 'link');
  if (at < 0) return;
  const item = path.slice(at).find(n => n.hasAttribute('data-ma-follow'));
  if (!item || !item.isConnected) return;
  through(item); mark(item, document);
}
if (typeof window !== 'undefined') {
  /* a page reached by keyboard focuses the followed item when it is first marked, which may be
     after the page's own script has drawn its items; any input first cancels that */
  addEventListener('keydown', e => { keyed = true; arrivedByKey = false; if (e.key === 'Enter') went(e); }, true);
  addEventListener('pointerdown', () => { keyed = false; arrivedByKey = false; }, true);
  addEventListener('click', went, true);
  if (sessionStorage.getItem(KEYED)) { sessionStorage.removeItem(KEYED); keyed = arrivedByKey = true; }
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', () => follow(), { once: true }); else follow();
  addEventListener('pageswap', () => { if (keyed) sessionStorage.setItem(KEYED, '1'); else sessionStorage.removeItem(KEYED); });
  addEventListener('pageshow', e => { if (e.persisted) follow(); });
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
    follow();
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
