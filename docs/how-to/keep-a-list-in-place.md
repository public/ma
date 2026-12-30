# Keep an open list item in place

A list refreshed in the background should not make someone lose the item they opened, or the
control they were using. Keep the open item's stable key in application state. Render it open again
after a refresh. If the item is gone, choose a meaningful focus fallback, such as the list heading
with `tabindex="-1"`. Tell the person in the page that the item is gone when that matters.

## What the browser does

[Scroll anchoring](https://developer.mozilla.org/en-US/docs/Web/CSS/overflow-anchor) can compensate
for changes above a visible anchor. Lit's keyed `repeat()` can retain nodes instead of rebuilding
them. Both help, but neither guarantees this outcome. In Chromium 156 at 320 and 1440 CSS pixels,
adding, removing or reordering rows above an open row at the top of the page moved that row; away
from the top, native anchoring kept it in the same place in the cases tried. Moving the open row
itself lost focus. Replacing the whole list lost focus and could move the row even away from the
top. The same cases were tried in an internal scroller. `repeat()` does not preserve the open state
for a new node: the application owns that state.

MDN browser-compat-data 8.1.14 (consulted 30 December 2026) lists `overflow-anchor` support from
Chrome 56, Firefox 66, Safari 27 and Safari iOS 27. These are compatibility-table entries, **not
browser tests**; only Chromium was tested for the cases above. Native anchoring is not a replacement
for checking the behaviour on the browsers the application supports.

## Around a redraw

`keepListPlace` is opt-in. Pass the open element before changing the list, a way to find that same
item afterwards, and the redraw. If a focused control may be rebuilt, find its equivalent too.
The redraw must finish rendering before its promise resolves. In a Lit element, look inside
`this.renderRoot`: `document.querySelector` cannot see into its shadow root and would skip the
helper. Await its `updateComplete` (and any child updates the item needs).

```js
import { keepListPlace } from 'ma/core/stable-list.js';

async refresh(items) { // a method on the Lit element that owns the list
  const key = openKey; // application state, not the row's position
  const findItem = () => this.renderRoot.querySelector(`#list [data-key="${CSS.escape(key)}"]`);
  const item = findItem();
  if (!item) { renderItems(items); await this.updateComplete; return; }

  await keepListPlace({
    item,
    // Omit for the page; use a getter if the nested scroll area may be replaced.
    scroller: () => this.renderRoot.querySelector('#list-scroller'),
    findItem,
    findFocus: (old, next) => old.dataset.focusKey
      ? next.querySelector(`[data-focus-key="${CSS.escape(old.dataset.focusKey)}"]`)
      : null,
    fallback: () => listHeading,
  }, async () => {
    renderItems(items); // render the item open again from openKey
    await this.updateComplete;
  });
}
```

The helper measures the item's viewport position before and after rendering, then scrolls the
chosen scroller by the difference. It does not disable native anchoring, so only the remaining
difference is corrected. If the focused descendant still exists, it is retained; otherwise the
app's `findFocus` locates its replacement. A text input's selection is restored where supported.
If the item or focused control is gone, `fallback` receives focus only when focus was in that item.
If another control has focus at the end of the redraw, the helper leaves that focus alone, but still
corrects the list position. The app must not return unrelated elements from its lookups.

This preserves position only where scrolling can reach it: at the top or bottom there may not be
enough scroll range. It handles one chosen scroller, not multiple nested scrollers moving at once.
For a scroller that can be replaced, pass a getter that finds the new element after the redraw;
if the getter returns null there is no correction. Do not overlap refreshes of the same list, and do
not use a long-running redraw: a person can scroll while it is pending, and the final correction
would undo that scroll. Fetch data before calling the helper. It follows focus through open shadow
roots, not closed ones or frames. An intentional blur to the page body is indistinguishable from
focus lost when the old control is removed, so the helper can restore focus after such a blur.
A redraw error is propagated and no restoration is attempted. If there is no corresponding control
or fallback, the helper cannot invent one. It does not announce a removal or manage open state.
Apps that do not call it are unchanged. See the [core reference](../reference/core.md#keep-list-place)
for the signature.
