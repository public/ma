# Move between pages

Give your pages ma's page transitions: the page you leave dims and fades, the next comes up,
rising when you go deeper and settling when you go back; a header you mark stays still; and the
label of the link you followed becomes the next page's title. At the end this works between
separate HTML documents, and inside a single-page app on navigation.

The attributes and functions are in the [core reference](../reference/core.md#rooms); what each
movement means is in [motion](../explanation/motion.md#moving-between-pages).

## Before you start

- The pages are on the same origin. Cross-document transitions need a browser with cross-document
  view transitions (Chromium-based browsers, today); other browsers navigate as usual.
- Reduced motion needs nothing from you: ma's tokens make the transition almost instant.

## Between separate pages

1. **Load the styles and the script on every page.** `rooms.css` is not part of `ma.css`. The
   script installs itself when imported.

   ```html
   <link rel="stylesheet" href="node_modules/ma/src/ma.css">
   <link rel="stylesheet" href="node_modules/ma/src/styles/rooms.css">
   <script type="module" src="app.js"></script>
   ```

   ```js
   // app.js
   import 'ma/core/rooms.js';
   ```

2. **Give each page its depth** on `<html>`. Going to a higher number is deeper, a lower number is
   back, the same number is across.

   ```html
   <!-- runs.html: the list -->
   <html lang="en" data-ma-depth="1">
   <!-- run.html: one run -->
   <html lang="en" data-ma-depth="2">
   ```

3. **Mark what stays still.** Put `data-ma-corridor` on the header that is the same on every page.
   It does not move during the transition.

   ```html
   <header data-ma-corridor>…</header>
   ```

4. **Mark each page's title** with `data-ma-title`:

   ```html
   <ma-headline size="2" data-ma-title>#4812</ma-headline>
   ```

5. **Mark the links that carry their label into the next page's title.** Add `data-ma-door` to a
   link with an `href` (an `<a>` or an `<ma-row href>`). Put `data-ma-door-label` on the part that
   becomes the title; without it, the whole link does.

   ```html
   <ma-row state="passed" href="run.html?id=4812" data-ma-door>
     <span slot="id" data-ma-door-label>#4812</span>main
   </ma-row>
   ```

   Going back the same way (the back button, or a link to the same URL), the title returns into
   the label. Titles move only through these links: between other pages the whole page changes and
   titles don't move.

## In a single-page app

Use `transition()` when the app changes view on navigation: going into an item, coming back out,
switching places. Never use it for a data refresh, a filter or a sort.

1. **Load `rooms.css`** as above, and keep `data-ma-corridor` on the header.
2. **Wrap the view change in `transition()`**, with the direction as `type` (`'deeper'`, `'back'`
   or `'across'`). The update function changes the DOM; return a promise if the change is
   asynchronous (for example a Lit element's `updateComplete`).

   ```js
   import { transition } from 'ma/core/rooms.js';

   await transition(() => showSettings(), { type: 'across' });
   ```

3. **To carry a label into the new view's title**, pass the label as `door`, and name the new
   title `ma-title` inside the update. `transition()` names the label in the old view; the new
   element is yours to name. A small helper does both directions:

   ```js
   import { transition } from 'ma/core/rooms.js';

   // from: the element in the current view; to: finds its counterpart in the new view
   async function go(update, { type, from, to }) {
     let named;
     await transition(() => {
       update();
       named = to();
       if (named) named.style.viewTransitionName = 'ma-title';
     }, { type, door: from });
     if (named) named.style.viewTransitionName = '';
   }

   // Into a run: the row's label becomes the run's title.
   const openRun = id => go(() => showRun(id), {
     type: 'deeper',
     from: view.querySelector(`ma-row[href="#${id}"] [data-ma-door-label]`),
     to: () => view.querySelector('[data-ma-title]'),
   });

   // Back to the list: the title goes back into the row's label.
   const backToList = id => go(showList, {
     type: 'back',
     from: view.querySelector('[data-ma-title]'),
     to: () => view.querySelector(`ma-row[href="#${id}"] [data-ma-door-label]`),
   });
   ```

   `showRun` and `showList` are your own functions that render the view. If they render
   asynchronously, make `update` async and await them before calling `to()`.

## Check it worked

1. Follow a link marked `data-ma-door`. The page you leave dims and fades, the next rises a little
   as it comes up, the marked header stays still, and the link's label moves into the title.
2. Go back. The new page settles down from above, and the title moves back into the label.
3. To watch slowly, open DevTools, **More tools**, **Animations**, and set the speed to 10%.
4. In the console of a page you reached through such a link,
   `document.documentElement.dataset.maDoorFrom` is the path you came from.
5. With **Emulate CSS media feature prefers-reduced-motion** set to `reduce` (DevTools,
   **Rendering**), the change is immediate.
