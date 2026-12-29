/* Checks an app can run on its own pages, the same ones ma's tests use: whole half-baselines,
   text contrast, and nothing running off the page sideways. Run them in a browser test, or paste
   `(await import('/node_modules/ma/dist/core/checks.js')).checkPage()` into the console of a page.
   They measure what the page renders, so they catch what reading the code misses (a part clipped at
   the window's edge, text below its contrast floor on one tint). */

/** the half-baseline (--ma-h) in px, as the page resolves it */
export function halfBaselinePx(el: Element = document.documentElement): number {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:absolute;visibility:hidden;height:var(--ma-h)';
  (el.shadowRoot ?? document.body).append(probe);
  const h = probe.getBoundingClientRect().height;
  probe.remove();
  return h;
}

/** whether an element's height is a whole number of half-baselines */
export function onRhythm(el: Element): { height: number; h: number; units: number; ok: boolean } {
  const h = halfBaselinePx();
  const height = el.getBoundingClientRect().height;
  const units = height / h;
  /* layout rounds each line, and the measured --ma-h, to 1/64 px: allow half a pixel, and 1/64 px
     more for each half-baseline, so a tall heading isn't failed by rounding alone */
  const n = Math.round(units);
  return { height, h, units, ok: Math.abs(height - n * h) < 0.5 + n / 64 && n > 0 };
}

/** a CSS colour in any space the browser reads (oklab(), lch(), color(display-p3 …), a name) as sRGB
    [r, g, b, alpha], 0 to 255 and 0 to 1; one outside sRGB is clipped to it, as an sRGB screen shows it.
    Throws on what is no colour: an unread colour must not pass a check. */
export function rgb(c: string): [number, number, number, number] {
  const known = read.get(c);
  if (known) return [...known];
  /* the browser converts, by relative colour syntax: the computed value is color(srgb …), unrounded.
     A value that only turns out invalid once computed (var(--nope)) inherits the wrapper's black,
     which isn't color(srgb …), so it can't pass for a colour that was read */
  const wrap = document.createElement('div'), probe = document.createElement('div');
  wrap.style.color = '#000'; probe.style.color = `color(from ${c} srgb r g b / alpha)`;
  wrap.append(probe); document.body.append(wrap);
  const v = probe.style.color && getComputedStyle(probe).color; wrap.remove();
  if (!v.startsWith('color(srgb ')) throw new Error(`ma: can't read the colour "${c}"`);
  /* `none` reads as 0 */
  const [r, g, b, a = 1] = v.slice('color(srgb '.length, -1).split(/[\s/]+/).map(n => Math.min(1, Math.max(0, Number(n) || 0)));
  const byte = (x: number) => Math.round(x * 255000) / 1000;
  const out: [number, number, number, number] = [byte(r), byte(g), byte(b), a];
  if (LITERAL.test(c)) read.set(c, out);
  return [...out];
}
/* a page check reads the same few colours thousands of times, and each reading makes the browser
   restyle. Kept only for a colour written out in numbers: var(), currentcolor or a system colour can
   mean something else next time */
const LITERAL = /^(?:(?:rgba?|oklab|oklch|lab|lch)\(|color\([a-z0-9-]+ )[\d\s.,%/e+-]*\)$/;
const read = new Map<string, [number, number, number, number]>();
/** a colour with alpha laid over an opaque one */
export function over(top: string, under: string): string {
  const [r, g, b, a] = rgb(top), [R, G, B] = rgb(under);
  return `rgb(${r * a + R * (1 - a)}, ${g * a + G * (1 - a)}, ${b * a + B * (1 - a)})`;
}
const lin = (v: number) => (v /= 255, v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
export const luminance = (c: string): number => { const [r, g, b] = rgb(c); return .2126 * lin(r) + .7152 * lin(g) + .0722 * lin(b); };
/** WCAG contrast of a colour (text, an edge) on a background; alpha counts: the background is laid over
    white and the colour over that */
export function contrast(a: string, b: string): number {
  /* white written in numbers, not '#fff': only that is cached, and reading it anew restyles the page */
  const under = over(b, 'rgb(255, 255, 255)');
  const [x, y] = [luminance(over(a, under)), luminance(under)].sort((p, q) => q - p);
  return (x + .05) / (y + .05);
}
/** the colour a custom property resolves to on an element */
export function token(el: Element, name: string): string {
  const probe = document.createElement('div');
  probe.style.color = `var(${name})`; (el.shadowRoot ?? el).append(probe);
  const v = getComputedStyle(probe).color; probe.remove();
  return v;
}

/** the colour behind an element: its own and its ancestors' backgrounds laid over each other */
export function backdrop(el: Element): string {
  const layers: string[] = [];
  for (let e: Element | null = el; e; e = e.parentElement ?? ((e.getRootNode() as ShadowRoot).host ?? null)) {
    const bg = getComputedStyle(e).backgroundColor;
    if (rgb(bg)[3] > 0) { layers.push(bg); if (rgb(bg)[3] >= 1) break; }
  }
  let colour = 'rgb(255, 255, 255)';
  for (const c of layers.reverse()) colour = rgb(c)[3] >= 1 ? c : over(c, colour);
  return colour;
}

export interface Finding { check: 'contrast' | 'rhythm' | 'overflow'; element: Element | null; detail: string }
/* ends each finding's detail: where to read on, as paths in ma's folder, wherever an app has it */
const READ_ON = " (ma's docs/how-to/build-a-screen.md; skill ma-design-review)";

/* every element under root, shadow roots included */
function* walk(root: Element | ShadowRoot): Generator<Element> {
  for (const el of Array.from(root.children)) {
    yield el;
    if (el.shadowRoot) yield* walk(el.shadowRoot);
    yield* walk(el);
  }
}
/* as the page is laid out: slotted content sits in its slot, so a component's own box can clip it */
const up = (e: Element): Element | null => e.assignedSlot ?? e.parentElement ?? ((e.getRootNode() as ShadowRoot).host ?? null);
/* inside a box that scrolls or clips sideways (a code block, a corridor that scrolls): reaching past the window there is by design */
function inScroller(el: Element): boolean {
  for (let e = up(el); e && e !== document.documentElement; e = up(e)) {
    if (/auto|scroll|hidden|clip/.test(getComputedStyle(e).overflowX)) return true;
  }
  return false;
}
/* a scrolling or clipping box (the element or an ancestor) hides text, or cuts it sideways, when it
   has practically no size (visually hidden or collapsed), the line reaches past its left or right
   edge, or it clips and the line lies wholly outside it on a clipped axis. Text that merely has to
   be scrolled to vertically is not hidden: a vertical scroller below a clipping box keeps the line
   reachable. Overflow on html, or on body while html's overflow is visible, applies to the window,
   not to that box. */
function hiddenByAncestor(el: Element, r: DOMRect): boolean {
  const root = getComputedStyle(document.documentElement);
  const bodyToWindow = root.overflowX === 'visible' && root.overflowY === 'visible';
  let verticalScroller = false;
  for (let e: Element | null = el; e && e !== document.documentElement; e = up(e)) {
    if (e === document.body && bodyToWindow) continue;
    const cs = getComputedStyle(e);
    const clips = /auto|scroll|hidden|clip/;
    if (!clips.test(cs.overflowX) && !clips.test(cs.overflowY)) continue;
    const box = e.getBoundingClientRect();
    if (box.width <= 1 || box.height <= 1) return true;
    if (r.left < box.left - 1 || r.right > box.right + 1) return true;
    const clipX = /hidden|clip/.test(cs.overflowX);
    const clipY = /hidden|clip/.test(cs.overflowY);
    if (clipX && (r.right <= box.left || r.left >= box.right)) return true;
    if (clipY && !verticalScroller && (r.bottom <= box.top || r.top >= box.bottom)) return true;
    if (/auto|scroll/.test(cs.overflowY)) verticalScroller = true;
  }
  return false;
}
/* a vertical scroll ancestor can bring a line below its visible box into view */
function scrollsVertically(el: Element): boolean {
  for (let e = up(el); e; e = up(e)) {
    if (/auto|scroll/.test(getComputedStyle(e).overflowY)) return true;
  }
  return false;
}
/* the fixed ancestor a line sits in, if any: fixed content doesn't scroll with the document */
function fixedAt(el: Element): Element | null {
  for (let e: Element | null = el; e; e = up(e)) if (getComputedStyle(e).position === 'fixed') return e;
  return null;
}
/* the window's content box: a fixed probe leaves out a reserved scrollbar gutter, without taking the
   root element's own width or margin for the window's edge */
function windowBox(): DOMRect {
  const probe = document.createElement('div');
  probe.style.cssText = 'all:initial;position:fixed;inset:0;visibility:hidden;pointer-events:none';
  document.documentElement.append(probe);
  const box = probe.getBoundingClientRect();
  probe.remove();
  return box;
}
const label = (el: Element) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.classList.length ? '.' + [...el.classList].join('.') : '');

/* the colour the eye reads text in: its own, unless it is printed in a layer that multiplies (ma-mix's
   two colours). Then it darkens what is under it (on a dark ground it all but vanishes), and where a
   copy of the words lies over it, that copy's colour darkens it too */
function inkOf(el: Element, under: string): string {
  const own = getComputedStyle(el), path: number[] = [];
  let layer: Element | null = el;
  for (; layer && getComputedStyle(layer).mixBlendMode !== 'multiply'; layer = layer.parentElement) {
    path.unshift(Array.prototype.indexOf.call(layer.parentNode?.children ?? [], layer));
  }
  if (!layer?.parentNode) return own.color;
  /* a background inside the layer (a highlighter, a chip) is multiplied into the ground along with the
     ink, so it can't be what the ink is multiplied into: such text is measured by its own colours */
  for (let e: Element | null = el; e && e !== layer.parentElement; e = e.parentElement) {
    if (rgb(getComputedStyle(e).backgroundColor)[3] > 0) return own.color;
  }
  /* a copy set within a quarter of the type's size is taken to lie over the words, as ma-mix's do,
     settled or not: an estimate, not a test of the strokes */
  const at = layer.getBoundingClientRect(), near = parseFloat(own.fontSize) / 4;
  const inks = [own.color];
  for (const twin of Array.from(layer.parentNode.children)) {
    if (twin === layer || twin.textContent !== layer.textContent || getComputedStyle(twin).mixBlendMode !== 'multiply') continue;
    const box = twin.getBoundingClientRect();
    const covers = Math.abs(box.x - at.x) <= near && Math.abs(box.y - at.y) <= near && Math.abs(box.width - at.width) <= 1 && Math.abs(box.height - at.height) <= 1;
    const same = path.reduce<Element | undefined>((e, i) => e?.children[i], twin);
    if (covers && same?.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) inks.push(getComputedStyle(same).color);
  }
  /* multiply: each channel darkens what is under by its own share, as far as the ink is opaque */
  const seen = inks.reduce((c, ink) => {
    const [r, g, b, a] = rgb(ink);
    return [c[0] * (1 - a + a * r / 255), c[1] * (1 - a + a * g / 255), c[2] * (1 - a + a * b / 255)];
  }, rgb(under).slice(0, 3));
  return `rgb(${seen.join(' ')})`;
}

/**
 * Checks a page as rendered and returns what fails, empty when it passes:
 * - contrast: every element with its own visible text against its backdrop, under `floor` (4.5),
 *   aria-hidden or not; wholly transparent text, its own or an ancestor's, isn't measured;
 * - rhythm: every block-level ma component (ma-*) and ma part (class .ma-*) whose height isn't a
 *   whole number of half-baselines (a part an app marks data-ma-free is exempt);
 * - overflow: the page scrolls sideways, an element reaches past the window's edge (not inside a
 *   box that scrolls sideways itself, not one marked data-ma-bleed, and not aria-hidden decoration,
 *   which hangs past the edge by design; if it makes the page scroll, that is still found), or
 *   visible text touches the left or right edge of the window (text only; not decoration, text
 *   hidden or in a closed part, cut sideways or hidden by an ancestor, or fixed content outside the
 *   window; text below the first screen is measured too).
 */
export function checkPage(root: Element = document.body, { floor = 4.5 } = {}): Finding[] {
  const found: Finding[] = [];
  const width = document.documentElement.clientWidth;
  const view = windowBox();
  const docHeight = Math.max(document.documentElement.scrollHeight, document.body?.scrollHeight ?? 0);
  const fail = (check: Finding['check'], element: Element | null, detail: string) => found.push({ check, element, detail: detail + READ_ON });
  if (document.documentElement.scrollWidth > width + 1) fail('overflow', null, `the page scrolls sideways: ${document.documentElement.scrollWidth}px wide in a ${width}px window`);
  for (const el of walk(root)) {
    const cs = getComputedStyle(el);
    /* aria-hidden hides from a screen reader, not from the eye: it is measured like the rest */
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const box = el.getBoundingClientRect();
    if (!box.width || !box.height) continue;
    const textNodes = Array.from(el.childNodes).filter((n): n is Text => n.nodeType === Node.TEXT_NODE && !!n.textContent!.trim());
    const text = textNodes.length > 0;
    /* wholly transparent text shows nothing itself: something else draws the words (ma-mix's colour layers) */
    if (text && el.checkVisibility({ checkOpacity: true }) && rgb(cs.color)[3] > 0) {
      const under = backdrop(el), ratio = contrast(inkOf(el, under), under);
      if (ratio < floor) fail('contrast', el, `${label(el)}: text ${ratio.toFixed(2)}:1, under ${floor}:1`);
    }
    const ours = el.tagName.startsWith('MA-') || [...el.classList].some(c => c.startsWith('ma-') && c !== 'ma-grid' && c !== 'ma-sub' && c !== 'ma-light' && c !== 'ma-dark');
    /* block-level boxes only: a glyph or chip set in a line of text (inline, inline-block…) sits on the line's rhythm */
    /* block-level boxes a line or more tall: a glyph shorter than a line (a status shape) sits on its line */
    if (ours && !el.hasAttribute('data-ma-free') && !cs.display.startsWith('inline') && cs.display !== 'contents' && box.height >= 2 * halfBaselinePx() - .5) {
      const r = onRhythm(el);
      if (!r.ok) fail('rhythm', el, `${label(el)}: ${r.height.toFixed(1)}px is ${r.units.toFixed(2)} half-baselines`);
    }
    let past = false;
    if ((box.left < -1 || box.right > width + 1) && !el.closest('[aria-hidden="true"]')) {
      const clipped = cs.position !== 'fixed' && !el.closest('[data-ma-bleed]') && !inScroller(el);
      if (clipped) { fail('overflow', el, `${label(el)} reaches past the window: ${Math.round(box.left)}..${Math.round(box.right)}px of ${width}px`); past = true; }
    }
    /* visible text touching the window's side: measured on the text's own line boxes, so rules and
       pictures that run to the edge are left alone. Hidden text, closed parts, text cut sideways or
       hidden by an ancestor, text outside the document and fixed text outside the window are skipped;
       text below the first screen and text scrolled to vertically are measured. 1px allows for layout
       rounding. */
    if (!past && text && rgb(cs.color)[3] > 0 && el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) && !el.closest('[data-ma-bleed]')) {
      for (const node of textNodes) {
        /* a text node slotted into a component sits in its slot first, where the component may clip it */
        const at = node.assignedSlot ?? el;
        const fixed = fixedAt(at), vertical = scrollsVertically(at);
        const range = document.createRange(); range.selectNodeContents(node);
        let hit: DOMRect | null = null;
        for (const r of Array.from(range.getClientRects())) {
          if (r.width <= 0 || r.height <= 0 || r.right <= view.left || r.left >= view.right) continue;
          if (fixed) {
            const box = fixed.getBoundingClientRect();
            if (box.bottom <= view.top || box.top >= view.bottom) continue;
            if (!vertical && (r.bottom <= view.top || r.top >= view.bottom)) continue;
          } else if (!vertical) {
            const top = r.top + window.scrollY, bottom = r.bottom + window.scrollY;
            if (bottom <= view.top || top >= docHeight) continue;
          }
          if (hiddenByAncestor(at, r)) continue;
          if (r.left <= view.left + 1 || r.right >= view.right - 1) { hit = r; break; }
        }
        if (hit) {
          fail('overflow', el, `${label(el)}: text touches the window's edge (${Math.round(hit.left)}..${Math.round(hit.right)}px of ${Math.round(view.width)}px); give it the page's margin; if a section head or list sits directly in .ma-grid, put it in a .ma-sub`);
          break;
        }
      }
    }
  }
  return found;
}
