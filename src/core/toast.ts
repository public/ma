/* One notice at a time, in an app-chosen page or dialog host. */

/** A clock can be supplied by a test or an app with its own scheduler. */
export interface ToastClock {
  now(): number;
  set(fn: () => void, ms: number): number;
  clear(id: number): void;
}
export interface ToastOptions {
  /** Problems interrupt and stay until dismissed. */
  problem?: boolean;
  /** Keep any notice until dismissed, even if it is not a problem. */
  persistent?: boolean;
}

const clock: ToastClock = {
  now: () => Date.now(), set: (fn, ms) => window.setTimeout(fn, ms), clear: id => window.clearTimeout(id),
};

/** Longer information belongs in the page, where it can stay in context. */
export const TOAST_MAX_LENGTH = 80;
/** Reading time for a short, non-actionable notice, between three and eight seconds. */
export function toastDuration(text: string): number { return Math.min(8000, Math.max(3000, 3000 + [...text].length * 65)); }

type Host = { root: HTMLElement; status: HTMLElement; alert: HTMLElement; notice: HTMLElement; text: HTMLElement; close: HTMLButtonElement; previous: HTMLElement | null };

function active(doc: Document): HTMLElement | null {
  let el: Element | null = doc.activeElement;
  while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
  return el instanceof HTMLElement ? el : null;
}

function composedContains(ancestor: Element, descendant: Element): boolean {
  let node: Element | null = descendant;
  while (node) {
    if (ancestor.contains(node)) return true;
    const root: Node = node.getRootNode();
    node = root instanceof ShadowRoot ? root.host : null;
  }
  return false;
}

function scrollParent(el: HTMLElement): HTMLElement | Window | null {
  const view = el.ownerDocument.defaultView;
  if (!view) return null;
  let node: Element | null = el;
  while (node) {
    const root: Node = node.getRootNode();
    node = node.parentElement ?? (root instanceof ShadowRoot ? root.host : null);
    if (node instanceof HTMLElement && /(auto|scroll)/.test(view.getComputedStyle(node).overflowY) && node.scrollHeight > node.clientHeight) return node;
    // A modal is in the top layer: scrolling the page behind it cannot move its contents.
    if (node instanceof HTMLDialogElement && node.matches(':modal')) return null;
  }
  return view;
}

/** Keep an already focused control in view when the in-flow host grows, or when focus moves under a sticky notice. */
function keepVisible(host: Host, el: HTMLElement | null, previousTop?: number): void {
  if (!el?.isConnected || el === el.ownerDocument.body || el === el.ownerDocument.documentElement || host.notice.contains(el)) return;
  const scroller = scrollParent(el);
  if (!scroller) return;
  if (previousTop !== undefined) scroller.scrollBy({ top: el.getBoundingClientRect().top - previousTop, behavior: 'instant' });
  const a = host.notice.getBoundingClientRect(), b = el.getBoundingClientRect();
  const bottom = scroller instanceof Window ? scroller.innerHeight : scroller.getBoundingClientRect().bottom;
  // A control taller than the visible space cannot be uncovered this way; scrolling to its top
  // would instead lose the person's place inside a tall editor or a route-focused main element.
  if (!host.notice.hidden && b.height <= bottom - a.bottom && b.left < a.right && b.right > a.left && b.top < a.bottom && b.bottom > a.top) {
    scroller.scrollBy({ top: b.top - a.bottom, behavior: 'instant' });
  }
}

/** Owns one message shared by a page host and any dialog hosts. Register empty hosts up front so
 * their live regions exist before messages. The app switches hosts when opening or closing a modal. */
export class Toast {
  #hosts = new Map<HTMLElement, Host>();
  #active!: Host;
  #clock: ToastClock;
  #events = new AbortController();
  #resize?: ResizeObserver;
  #timer: number | undefined;
  #deadline = 0;
  #remaining = 0;
  #hover = false;
  #focus = false;
  #message = '';
  #problem = false;
  #persistent = false;
  #overflowOnly = false;
  #announcement = 0;
  #announced = false;
  #destroyed = false;
  #lastOutside: HTMLElement | null = null;
  #shadowRoots = new WeakSet<ShadowRoot>();

  constructor(hosts: HTMLElement[], initial: HTMLElement, timers: ToastClock = clock) {
    this.#clock = timers;
    const doc = initial.ownerDocument;
    if (new Set(hosts).size !== hosts.length || hosts.some(root => root.ownerDocument !== doc || [...root.childNodes].some(n => n.nodeType !== Node.TEXT_NODE || n.textContent?.trim()))) {
      throw new Error('Toast hosts must be distinct, empty, and in one document');
    }
    for (const root of hosts) {
      root.replaceChildren();
      const doc = root.ownerDocument;
      const status = doc.createElement('span'), alert = doc.createElement('span');
      status.className = alert.className = 'ma-toast-live';
      status.setAttribute('role', 'status'); alert.setAttribute('role', 'alert');
      const notice = doc.createElement('div'), text = doc.createElement('span'), close = doc.createElement('button');
      notice.className = 'ma-toast'; notice.hidden = true;
      close.type = 'button'; close.className = 'ma-toast-dismiss'; close.textContent = 'Dismiss';
      notice.append(text, close); root.append(status, alert, notice);
      const host: Host = { root, status, alert, notice, text, close, previous: null }; this.#hosts.set(root, host);
      const signal = this.#events.signal;
      close.addEventListener('click', () => this.dismiss(), { signal });
      text.addEventListener('blur', () => { if (!notice.hasAttribute('data-scroll')) text.removeAttribute('tabindex'); }, { signal });
      text.addEventListener('keydown', event => {
        if (!notice.hasAttribute('data-scroll') || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return;
        const line = Number.parseFloat(doc.defaultView?.getComputedStyle(text).lineHeight ?? '');
        if (!Number.isFinite(line) || line <= 0) return;
        event.preventDefault();
        const next = Math.round(text.scrollTop / line) + (event.key === 'ArrowDown' ? 1 : -1);
        text.scrollTo({ top: next * line, behavior: 'instant' });
      }, { signal });
      notice.addEventListener('pointerenter', () => { if (this.#active === host) { this.#hover = true; this.#pause(); } }, { signal });
      notice.addEventListener('pointerleave', () => { if (this.#active === host) { this.#hover = false; this.#resume(); } }, { signal });
      notice.addEventListener('focusin', event => {
        if (this.#active === host) {
          if (event.relatedTarget instanceof HTMLElement && !notice.contains(event.relatedTarget)) {
            host.previous = this.#lastOutside && composedContains(event.relatedTarget, this.#lastOutside) ? this.#lastOutside : event.relatedTarget;
          }
          this.#focus = true; this.#pause();
        }
      }, { signal });
      notice.addEventListener('focusout', () => queueMicrotask(() => {
        if (this.#active === host) { this.#focus = host.notice.matches(':focus-within'); this.#resume(); }
      }), { signal });
    }
    const selected = this.#hosts.get(initial);
    if (!selected) { this.destroy(); throw new Error('The initial toast host must be registered'); }
    this.#active = selected; this.#lastOutside = active(doc);
    if (typeof ResizeObserver !== 'undefined') {
      this.#resize = new ResizeObserver(() => {
        doc.defaultView?.requestAnimationFrame(() => { if (this.#message && !this.#destroyed) this.#checkOverflow(this.#active); });
      });
      for (const host of this.#hosts.values()) this.#resize.observe(host.text);
    }
    doc.defaultView?.addEventListener('resize', () => { if (this.#message) this.#checkOverflow(this.#active); }, { signal: this.#events.signal });
    doc.fonts?.addEventListener('loadingdone', () => { if (this.#message) this.#checkOverflow(this.#active); }, { signal: this.#events.signal });
    doc.addEventListener('visibilitychange', () => { if (doc.hidden) this.#pause(); else this.#resume(); }, { signal: this.#events.signal });
    doc.addEventListener('focusin', () => this.#focusMoved(doc), { signal: this.#events.signal });
    this.#focusMoved(doc);
  }

  /** Show short plain text. Returns false for empty/long text, after destroy, or while a persistent notice is present. */
  show(message: string, options: ToastOptions = {}): boolean {
    const canInterruptOverflow = !!options.problem && this.#overflowOnly && !this.#active.notice.matches(':focus-within');
    if (this.#destroyed || !message.trim() || [...message].length > TOAST_MAX_LENGTH || (this.#message && this.#persistent && !canInterruptOverflow)) return false;
    this.#pause();
    const focused = active(this.#active.root.ownerDocument);
    const keepFocus = this.#active.notice.matches(':focus-within');
    if (focused && !keepFocus && focused !== focused.ownerDocument.body) this.#active.previous = focused;
    const top = focused && !keepFocus ? focused.getBoundingClientRect().top : undefined;
    this.#message = message;
    this.#problem = !!options.problem;
    // A replacement must not remove the close button under someone's focus.
    this.#persistent = !!options.problem || !!options.persistent || keepFocus;
    this.#overflowOnly = false;
    this.#remaining = toastDuration(message);
    this.#paint(); keepVisible(this.#active, focused, top); this.#resume();
    return true;
  }

  /** Move the same notice to a registered host as the app opens or closes a modal. */
  use(root: HTMLElement): void {
    const next = this.#hosts.get(root);
    if (!next) throw new Error('Toast host is not registered');
    if (next === this.#active) return;
    this.#pause(); this.#returnFocus(this.#active);
    const old = this.#active, oldFocus = active(old.root.ownerDocument), oldTop = oldFocus?.getBoundingClientRect().top;
    this.#clear(old); keepVisible(old, oldFocus, oldTop); this.#active = next;
    this.#hover = false; this.#focus = false;
    if (this.#message) {
      const focused = active(next.root.ownerDocument), top = focused?.getBoundingClientRect().top;
      if (focused && focused !== focused.ownerDocument.body) next.previous = focused;
      this.#paint(); keepVisible(next, focused, top); this.#resume();
    }
  }

  /** Dismiss the notice; if focus was in it, return focus to the previous control. */
  dismiss(): void {
    if (this.#destroyed) return;
    this.#pause(); this.#returnFocus(this.#active);
    const focused = active(this.#active.root.ownerDocument), top = focused?.getBoundingClientRect().top;
    this.#message = ''; this.#clear(this.#active); keepVisible(this.#active, focused, top);
    this.#hover = false; this.#focus = false;
  }

  /** Stop timers and listeners, and remove the children installed in each host. */
  destroy(): void {
    if (this.#destroyed) return;
    this.#pause();
    if (this.#active) this.#returnFocus(this.#active);
    this.#destroyed = true; this.#announcement++; this.#events.abort(); this.#resize?.disconnect();
    for (const host of this.#hosts.values()) host.root.replaceChildren();
    this.#hosts.clear(); this.#message = '';
  }

  #focusMoved(doc: Document): void {
    // focusin within one shadow root is not dispatched to document. Watch every open root on the
    // current focus path so subsequent Tab/Shift+Tab moves there are also kept clear of a toast.
    let el: Element | null = doc.activeElement;
    while (el?.shadowRoot) {
      const root: ShadowRoot = el.shadowRoot;
      if (!this.#shadowRoots.has(root)) {
        this.#shadowRoots.add(root);
        root.addEventListener('focusin', () => this.#focusMoved(doc), { signal: this.#events.signal });
      }
      el = root.activeElement;
    }
    const focused = active(doc);
    if (focused && !this.#active.notice.contains(focused)) this.#lastOutside = focused;
    doc.defaultView?.requestAnimationFrame(() => {
      if (!this.#destroyed && this.#message) keepVisible(this.#active, active(doc));
    });
  }

  #returnFocus(host: Host): void {
    const doc = host.root.ownerDocument;
    if (!host.notice.contains(active(doc))) return;
    const modal = doc.querySelector<HTMLDialogElement>('dialog:modal');
    const usable = (el: HTMLElement | null): el is HTMLElement => !!el?.isConnected && !!el.getClientRects().length && !el.matches(':disabled') && !el.closest('[inert]') && (!modal || composedContains(modal, el));
    const previous = host.previous;
    const alternative = [...(modal ?? doc).querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')]
      .find(el => !host.notice.contains(el) && usable(el));
    for (const target of [usable(previous) ? previous : null, alternative, modal]) {
      if (!target) continue;
      target.focus();
      const now = active(doc);
      if (now && composedContains(target, now)) return;
    }
    // A page with no other control still needs a visible focus destination after Dismiss.
    const fallback = host.root.parentElement ?? host.root, hadTabindex = fallback.hasAttribute('tabindex');
    const hadClass = fallback.classList.contains('ma-toast-fallback');
    if (!hadTabindex) fallback.tabIndex = -1;
    fallback.classList.add('ma-toast-fallback');
    fallback.addEventListener('blur', () => {
      if (!hadClass) fallback.classList.remove('ma-toast-fallback');
      if (!hadTabindex) fallback.removeAttribute('tabindex');
    }, { once: true });
    fallback.focus();
  }

  #clear(host: Host): void { this.#announcement++; this.#announced = false; host.notice.hidden = true; host.notice.removeAttribute('data-scroll'); host.text.textContent = ''; host.status.textContent = ''; host.alert.textContent = ''; }

  #checkOverflow(h: Host): void {
    if (h.notice.hidden) return;
    const overflowing = h.text.scrollHeight > h.text.clientHeight + 1;
    if (!overflowing) {
      h.notice.removeAttribute('data-scroll');
      if (active(h.root.ownerDocument) !== h.text) h.text.removeAttribute('tabindex');
      return;
    }
    if (h.notice.hasAttribute('data-scroll')) return;
    const focused = active(h.root.ownerDocument), top = focused?.getBoundingClientRect().top;
    // A message that needs its own scroller must not expire while someone is reading it.
    this.#pause(); this.#overflowOnly ||= !this.#persistent; this.#persistent = true;
    h.close.hidden = false; h.text.tabIndex = 0; h.notice.setAttribute('data-scroll', '');
    keepVisible(h, focused, top);
  }

  #paint(): void {
    const h = this.#active;
    h.text.textContent = this.#message; h.close.hidden = !this.#persistent; h.text.removeAttribute('tabindex'); h.notice.removeAttribute('data-scroll');
    h.notice.toggleAttribute('data-problem', this.#problem); h.notice.toggleAttribute('data-long', [...this.#message].length > 45); h.notice.hidden = false;
    this.#checkOverflow(h);
    h.status.textContent = ''; h.alert.textContent = ''; this.#announced = false;
    const sequence = ++this.#announcement, message = this.#message, live = this.#problem ? h.alert : h.status;
    // Give a newly opened modal time to expose its already-mounted live regions before the update.
    const view = h.root.ownerDocument.defaultView;
    const announce = () => { if (sequence === this.#announcement) { live.textContent = message; this.#announced = true; this.#resume(); } };
    if (view) view.requestAnimationFrame(() => view.requestAnimationFrame(announce));
    else announce();
  }
  #pause(): void {
    if (this.#timer !== undefined) {
      this.#clock.clear(this.#timer); this.#timer = undefined;
      this.#remaining = Math.max(0, this.#deadline - this.#clock.now());
    }
  }
  #resume(): void {
    if (!this.#message || !this.#announced || this.#active.root.ownerDocument.hidden || this.#persistent || this.#hover || this.#focus || this.#timer !== undefined) return;
    this.#deadline = this.#clock.now() + this.#remaining;
    this.#timer = this.#clock.set(() => { this.#timer = undefined; this.dismiss(); }, this.#remaining);
  }
}
