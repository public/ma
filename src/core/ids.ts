/* Ids that copy: a click on a <button class="ma-id" data-full="…"> copies its full id, marks it
   data-ma-copied for a moment (the part shows "copied"), and says so to a screen reader. Plain
   functions, no Lit: any page can use them. */

/** How long "copied" shows after a copy, ms. */
export const COPIED_MS = 1600;

let live: HTMLElement | null = null;
/** One polite live region for the page, made on first use. */
function say(text: string, doc: Document) {
  if (!live || !live.isConnected) {
    live = doc.createElement('span');
    live.setAttribute('role', 'status');
    live.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap';
    doc.body.append(live);
  }
  live.textContent = '';
  live.textContent = text;
}

/** Copies one id element's full id (its data-full, else its text); resolves true if it was copied. */
export async function copyId(el: HTMLElement): Promise<boolean> {
  const full = el.dataset.full || el.textContent?.trim() || '';
  let ok = false;
  try { await navigator.clipboard.writeText(full); ok = true; } catch { ok = false; }
  el.dataset.maCopied = ok ? '' : 'failed';
  say(ok ? `Copied ${full}` : `Couldn't copy ${full}`, el.ownerDocument);
  setTimeout(() => { delete el.dataset.maCopied; }, COPIED_MS);
  return ok;
}

/** Makes every <button class="ma-id" data-full> under root copy its id on a click, now and later
    (one listener on root). Returns a function that stops it. */
export function copyIds(root: Document | HTMLElement = document): () => void {
  const click = (e: Event) => {
    const el = (e.target as Element | null)?.closest?.('button.ma-id[data-full]') as HTMLElement | null;
    if (el && (root === document || (root as HTMLElement).contains(el))) void copyId(el);
  };
  root.addEventListener('click', click);
  return () => root.removeEventListener('click', click);
}
