/* Keep one open list item in place across an app's redraw. Nothing is installed until called. */

/** The app identifies the same open item and, if it was rebuilt, its focused control. */
export interface StableListOptions {
  item: HTMLElement;
  findItem: () => HTMLElement | null;
  findFocus?: (oldFocus: HTMLElement, newItem: HTMLElement) => HTMLElement | null;
  fallback?: () => HTMLElement | null;
  /** The scrolling element, a getter if it may be replaced, or the item's window (the default). */
  scroller?: HTMLElement | Window | (() => HTMLElement | Window | null);
}

function deepActive(doc: Document): Element | null {
  let active: Element | null = doc.activeElement;
  while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
  return active;
}

function inside(item: HTMLElement, el: Element | null): boolean {
  while (el) {
    if (item.contains(el)) return true;
    const root: Node = el.getRootNode();
    el = root instanceof ShadowRoot ? root.host : null;
  }
  return false;
}

/** Redraw, then retain the open item's screen position and its focused descendant where possible.
 * The caller must redraw the open state and supply stable identity lookups. This does not install
 * observers or alter other lists. See the guide for asynchronous redraws and scroll limits. */
export async function keepListPlace<T>(options: StableListOptions, redraw: () => T | Promise<T>): Promise<T> {
  const { item, findItem, findFocus, fallback } = options;
  const doc = item.ownerDocument;
  const view = doc.defaultView;
  if (!view) return await redraw();
  const top = item.getBoundingClientRect().top;
  const active = deepActive(doc);
  const focused = active instanceof HTMLElement && inside(item, active) ? active : null;
  const text = focused instanceof HTMLInputElement || focused instanceof HTMLTextAreaElement ? focused : null;
  const selection = text && text.selectionStart !== null
    ? [text.selectionStart, text.selectionEnd!, text.selectionDirection ?? undefined] as const : null;
  const result = await redraw();
  const next = findItem();
  if (focused) {
    const current = deepActive(doc);
    // A removed focused node leaves focus on body. Keep a different active control, if any.
    const vacant = !current || current === doc.body || current === doc.documentElement;
    if (vacant || current === focused) {
      const replacement = next
        ? (focused.isConnected && inside(next, focused) ? focused : findFocus?.(focused, next))
        : null;
      const target = replacement ?? fallback?.();
      if (target && current !== target) {
        target.focus({ preventScroll: true });
        if (target === replacement && selection && (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement)) {
          try { target.setSelectionRange(...selection); } catch { /* The replacement may be a different input type. */ }
        }
      }
    }
  }
  const scroller = typeof options.scroller === 'function' ? options.scroller() : options.scroller ?? view;
  if (next?.isConnected && scroller) {
    const delta = next.getBoundingClientRect().top - top;
    if (delta) scroller.scrollBy({ top: delta, behavior: 'instant' });
  }
  return result;
}
