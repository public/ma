import type { ReactiveController, ReactiveControllerHost } from 'lit';

/* The page's theme, watched once for the whole page: the system's light or dark, forced colours,
   and a class, colour pair or style on <html>. Every mark whose colour follows the theme (each
   ma-mark, ma-row's [mark], ma-coachmark through a renderer, ma-moire) is repainted when it
   changes. A theme or pair set on part of a page needs paint() called there. */
export interface Paintable { paint(): void }
const marks = new Set<Paintable>();
let watching = false;
/** repaint `p` whenever the page's theme changes, until unwatchTheme(p) */
export function watchTheme(p: Paintable) { marks.add(p); listen(); }
export function unwatchTheme(p: Paintable) { marks.delete(p); }
function listen() {
  if (watching) return;
  watching = true;
  const repaint = () => requestAnimationFrame(() => marks.forEach(m => m.paint()));
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', repaint);
  matchMedia('(forced-colors: active)').addEventListener('change', repaint);
  new MutationObserver(repaint).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-ma-pair', 'style'] });
}

/** ThemeController: calls `repaint` when the page's theme changes, while its host is connected. */
export class ThemeController implements ReactiveController {
  #p: Paintable;
  constructor(host: ReactiveControllerHost, repaint: () => void) { this.#p = { paint: repaint }; host.addController(this); }
  hostConnected() { watchTheme(this.#p); }
  hostDisconnected() { unwatchTheme(this.#p); }
}
