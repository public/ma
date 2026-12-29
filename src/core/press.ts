/* What handles its own press inside a link-like host: a linked <ma-row>, or a door or followed
   item. Kept in one place so a row and rooms agree on what is interactive.

   A native control or link, a label, a summary, an editable element, anything with a tabindex,
   and an element with an interactive ARIA role all count. An app's own custom element can use an
   interactive role or a tabindex; otherwise it can call preventDefault() on the event. */

const SELECTOR = [
  'a[href]', 'area[href]', 'button', 'input', 'select', 'textarea', 'option',
  'summary', 'label', 'audio[controls]', 'video[controls]', 'iframe', 'object', 'embed',
  'ma-button', 'ma-field',
  '[contenteditable]:not([contenteditable="false"])', '[tabindex]',
].join(', ');

/* Widget roles that handle their own press; a plain landmark or structural role does not. */
const ROLES = new Set([
  'button', 'link', 'checkbox', 'radio', 'switch', 'tab', 'menuitem', 'menuitemcheckbox',
  'menuitemradio', 'option', 'slider', 'spinbutton', 'textbox', 'searchbox', 'combobox',
  'treeitem', 'scrollbar', 'gridcell',
]);

/** Whether el is something that takes its own press. */
export function isInteractive(el: Element): boolean {
  if (el.matches(SELECTOR)) return true;
  const role = el.getAttribute('role');
  return role !== null && role.split(/\s+/).some(r => ROLES.has(r));
}

/** Whether the event's path passes an interactive element inside host, before reaching host. */
export function insideInteractive(event: Event, host: Element): boolean {
  const path = event.composedPath();
  const at = path.indexOf(host);
  return at > 0 && path.slice(0, at).some(n => n instanceof Element && isInteractive(n));
}

/** The link (href, data-ma-door or role=link) an event goes through, or undefined when an
    interactive element inside it takes the press first. */
export function pressLink(event: Event): Element | undefined {
  for (const n of event.composedPath()) {
    if (!(n instanceof Element)) continue;
    if (n.hasAttribute('href') || n.hasAttribute('data-ma-door') || n.getAttribute('role') === 'link') return n;
    if (isInteractive(n)) return undefined;
  }
  return undefined;
}
