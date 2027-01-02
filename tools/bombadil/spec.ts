// What must always hold on ma's pages, whatever is clicked, typed or resized (ma-hjk6).
import { always, next } from '@antithesishq/bombadil';
import { actions, extract } from '@antithesishq/bombadil/browser';
import { checkPage } from '../../dist/core/checks.js';

// no console errors, uncaught exceptions, unhandled rejections or HTTP errors; clicks, typing,
// scrolling, navigation and resizing to the page's own media query widths
export * from '@antithesishq/bombadil/browser/defaults';

const key = (code: number, shift = false) => ({ PressKey: { code, shift } });
const [TAB, ENTER, ESCAPE, SPACE] = [9, 13, 27, 32];
export const keys = actions(() => [key(TAB), key(TAB, true), key(ENTER), key(ESCAPE), key(SPACE)]);
// any size, not only the widths beside a media query
export const anySize = actions(() => [{ SetViewport: { width: [320, 1600], height: [480, 1000] } }]);

// a blocked style or script reaches neither console.error nor an exception
const csp = extract((state) => {
  const w = state.window as any;
  if (!w.__csp) {
    const seen: string[] = w.__csp = [];
    const take = (reports: any[]) => reports.forEach(r => seen.push(`${r.body.effectiveDirective} ${r.body.blockedURL}`));
    const observer = new w.ReportingObserver(take, { types: ['csp-violation'], buffered: true });
    observer.observe();
    w.__cspTake = () => take(observer.takeRecords());
  }
  w.__cspTake();
  return w.__csp as string[];
});
export const noCspViolation = always(() => csp.current.length === 0);

// A state is captured whenever the page settles for the driver, which can be halfway through a sheet's
// slide or a view transition. Layout is judged at rest; spinners that never end don't count.
// A view transition's overlay spans the scrollbar's gutter, and lasts a little past its animations.
const moving = (d: Document) => d.getAnimations().some(a =>
  (a.effect as KeyframeEffect | null)?.pseudoElement?.startsWith('::view-transition') ||
  (a.playState === 'running' && a.effect?.getComputedTiming().iterations !== Infinity));

const layout = extract((state) => {
  if (moving(state.document)) return [];
  const width = state.document.documentElement.clientWidth;
  // name what is wide, so a report says more than the two widths
  const wide = [...state.document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > width + 1)
    .slice(0, 4).map(e => `<${e.localName} class="${e.className}"> ends at ${Math.round(e.getBoundingClientRect().right)}px`);
  return checkPage(state.document.body).filter(f => f.check === 'overflow')
    .map(f => f.detail.slice(0, 160) + (f.element ? '' : ` ${wide.join(', ')}`));
});
export const nothingPastTheWindow = always(() => layout.current.length === 0);

// a control in view that something else is painted over at its centre; corridors and toasts that
// float over scrolled content are left out
const covered = extract((state) => {
  const { document: d, window: w } = state;
  if (moving(d)) return [];
  const top = d.querySelector('dialog:modal');
  return [...(top ?? d.body).querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, summary')].flatMap(el => {
    if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return [];
    const box = el.getClientRects()[0];
    if (!box || box.width < 2 || box.height < 2) return [];
    const x = box.left + box.width / 2, y = box.top + box.height / 2;
    if (x < 0 || y < 0 || x >= w.innerWidth || y >= w.innerHeight) return [];
    const hit = d.elementFromPoint(x, y);
    if (!hit || el.contains(hit) || hit.contains(el) || (hit as HTMLElement).closest('label')?.control === el) return [];
    for (let e: Element | null = hit; e && e !== d.body; e = e.parentElement)
      if (['fixed', 'sticky'].includes(w.getComputedStyle(e).position) && !e.contains(el)) return [];
    return [`<${el.localName}> "${(el.textContent || el.getAttribute('name') || '').trim().slice(0, 30)}" is under <${hit.localName} class="${hit.className}">`];
  });
});
export const noControlCovered = always(() => covered.current.length === 0);

const focused = extract((state) => state.document.activeElement !== null && state.document.activeElement !== state.document.body);
// one number per loaded document: a link followed by keyboard starts the next page with focus on its body
const page = extract((state) => ((state.window as any).__page ??= Math.random()) as number);
const keyUsed = extract((state) => {
  const a = state.lastAction;
  return typeof a === 'object' && a !== null && 'PressKey' in a ? a.PressKey.code : null;
});
// Enter, Escape and Space act on what has focus (Tab may leave the page for the browser's own bar)
export const keyboardKeepsFocus = always(() => {
  if (!focused.current) return true;
  const here = page.current;
  return next(() => page.current !== here || ![ENTER, ESCAPE, SPACE].includes(keyUsed.current ?? 0) || focused.current);
});

const dialogs = extract((state) => state.document.querySelectorAll('dialog:modal').length);
export const escapeClosesADialog = always(() => {
  const open = dialogs.current;
  return open === 0 || next(() => keyUsed.current !== ESCAPE || dialogs.current < open);
});
