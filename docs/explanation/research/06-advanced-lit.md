# Fix ma's lifecycles by hand; add no Lit package yet

Research note, 2026-12-11: which of Lit's more advanced features ma would gain from, measured
against ma's code at `1c3a99a`. Each candidate was tried on a spike branch (never merged), with
ma's tests and checks run on it, and compared with the smallest change that does the same without
a new package.

No candidate earns a dependency today. The spikes did find real bugs. Six elements leave an
observer attached to a detached element when they are removed in the task that added them. That
is held memory, not visible behaviour: the test shows them still observing, not firing. Two stop
following their size after a move. One row stays in the page's theme set for good and is
repainted on every theme change. A removed `ma-mark` keeps its renderer working on a frame no one
wants. The observer controllers fixed 2 of the first 9 of
these, and `@lit/task` fixed the last, but it broke two things that work today. Hand-written
changes of 6 and 3 lines fixed all 10, with no package. On the site, server rendering would not make the
homepage paint sooner. What holds the first paint (3.4 s on a slow connection) is the
render-blocking script that room transitions need (ma-k40), and server rendering does not remove
it. Where blocking is dropped, a five-line CSS rule does what server rendering does, without its
2.9 KB of hydration code. But dropping blocking costs the arrival transitions. `@lit/context` is the right shape for one
future need, the assistance context registry, and for nothing in ma now.

## How it was measured

- **Tests first, on main.** Each spike starts with a test that fails on main if the bug exists,
  then runs the same test on the spike. `test/lifecycle.test.ts` wraps `ResizeObserver` and
  `MutationObserver`, so it tracks every target each observer still observes, and the file and
  line that made it. Waiting for a callback proves nothing, because a removed element may never
  fire one. The fake renderer in `test/ink.ts` records every mark asked for and every mark
  released. `test/ink-frames.test.ts` covers the ink frames.
- **Size.** esbuild, minified and gzipped, of `src/elements/all.ts` with Lit bundled. On main this
  is 33,346 B. Line counts mislead in ma, because its lines are dense.
- **Speed.** The built homepage is served with the CSP header the site sent then (no inline script
  or style) and loaded in headless Chrome with CPU ×4 and a 1.6 Mbit/s, 150 ms network. Each figure is the
  median of 7 runs (`scripts/measure-home.mjs` on `agent/ma-lit-ssr`).
- **Packages.** Every package and its transitive dependencies were checked (table at the end).
  The Lit packages come from Lit's own repository. All are at least 7 days old except one
  dependency of `@lit-labs/ssr`, `tapable` 2.3.6, published 2026-12-05, 6 days ago. Another,
  `node-domexception`, is deprecated. The three packages spiked install offline after a first
  online install. None was in the npm cache before, so CI's `npm ci --offline` needs the cache
  filled first.

The survey that started this counted names, not sites. ma has **7 elements with a
`ResizeObserver`** (ma-mark, ma-row, ma-coachmark, ma-band, ma-rail, ma-history, ma-moire) and
**1 with a `MutationObserver`** (ma-mix). The theme is already watched **once per page**
(`src/components/ma-mark.ts:44-54`: one `MutationObserver` on `<html>` and two `matchMedia`
listeners) by **4 elements** (ma-mark, ma-row, ma-coachmark, ma-moire). Reduced motion is not a
media query in ma. `motionCollapsed()` reads `--ma-t4` (`src/core/ink-renderer.ts:145-148`), so
it follows the tokens, and it should stay that way.

## 1. Observer controllers (`@lit-labs/observers`): no

**What main gets wrong.** Main fails 9 of the 27 lifecycle tests.

- **Observing after removal (6 elements).** In six elements the first update, or the first frame,
  lands after a same-task removal and starts observing a detached element:
  - `ma-mark.ts:85`: a `requestAnimationFrame` paint, which creates its observer at `:127`.
  - `ma-row.ts:161-162`: in `updated()`.
  - `ma-band.ts:101`: in `updateComplete.then`.
  - `ma-rail.ts:185`: in `firstUpdated`.
  - `ma-history.ts:162`: in the first `updated()`.
  - ma-mix: through the ma-mark it contains.
- **Lost after a move (2 elements).** ma-row with `mark` and ma-coachmark stop following their
  size after a move with no property change:
  - ma-row clears its observer on disconnect (`ma-row.ts:142`) and re-observes only in `updated()`.
  - ma-coachmark makes a fresh observer on connect (`ma-coachmark.ts:116`) with nothing to watch
    until something refits it.

  `site/home.js:49` moves rows this way (`list.prepend`). Its rows have no `mark`, so the homepage
  does not show the bug.
- **Kept in the theme set (ma-row).** A ma-row with `mark` that is removed before its first
  update stays in the page-level theme set for good. It is repainted on every theme change after
  that.

**The spike** (`agent/ma-lit-observers`, commit `310e4ca`) puts `ResizeController` or
`MutationController` in all 7 elements.

| | main | controllers | hand-written |
|---|---|---|---|
| Lifecycle tests red | 9 | 7 | 0 |
| src lines +/− | | +37 −34 | +7 −6 |
| Bundle, gz | 33,346 B | 34,204 B (+858) | 33,369 B (+23) |
| Host updates per 5 resizes, rail / history / row / mark | 0 / 0 / 0 / 0 | 5 / 5 / 5 / 5 | 0 / 0 / 0 / 0 |

ma-band updates 5 times in all three, by design: it re-renders its dots when its size changes.

The controllers re-observe on reconnect, which fixes the two moves. They do not fix the six
same-task leaks, because `observe()` does not check whether the host is connected. The fix there
is still an `isConnected` guard. They also cost something ma does not want. Every callback calls
`host.requestUpdate()` (`resize-controller.js`, in its observer callback), so four elements that
never re-rendered on resize now run a full update per resize. ma-row's `updated()` repaints
conditions and writes styles. Elements that observe something other than themselves (ma-mark's
parent, ma-moire's container) still have to unobserve the old target by hand. Otherwise the
controller re-observes the old one on reconnect.

The hand-written fix (commit `13e7d8c`) is an `isConnected` guard in five places, plus a
re-observe on reconnect in ma-row and ma-coachmark. All 358 tests pass.

The one real advantage of the controllers was that they skip construction on the server. At the
time of this research five elements couldn't be rendered in Node because they constructed an
observer in a class field (see 4). Those observers are now constructed lazily without the package.

**Recommendation:** land the hand-written fix and `test/lifecycle.test.ts`. Add no package.
Cost: about one hour.

## 2. A theme controller in `src/core`: yes, small, after 1

**The spike** (`agent/ma-lit-theme`, `cd38fb7`):

- Moves the page-level watcher from `ma-mark.ts` into `src/core/theme.ts`.
- Adds a 7-line `ThemeController` that registers on `hostConnected` and unregisters on
  `hostDisconnected`.
- Ports the 4 users. ma-coachmark's proxy object and ma-row's conditional watch become callbacks.

`watchTheme` and `unwatchTheme` are public (`docs/reference/components.md:666`), so ma-mark still
re-exports them.

Results:

- src: +50 −29 lines, of which 16 moved and about 20 are new.
- Bundle: +14 B gz.
- All 331 existing tests pass.
- It fixes the theme-set leak, because registration now follows connection, not `updated()`.
- The 8 observer tests stay red; that is candidate 1's job.

It goes with Lit's grain: `SettleController` (`src/core/settle.ts`) is already the pattern. It
needs no package.

One choice to make: today only rows with a `mark` stroke are watched. The controller watches every
connected row, and its callback checks for a stroke. That is one `querySelector` per row per theme
change.

**Recommendation:** worth landing after 1. It removes the four hand-paired watch and unwatch calls
that let the leak in. Leave the other `matchMedia` sites alone:

- `dwell.ts:67` reads hover and pointer once.
- `ma-history.ts:149` follows the device pixel ratio for one element.
- `ink-renderer.ts:120,126` are reads, not watches.

Cost: about one hour, plus a line in `docs/reference/core.md`.

## 3. `@lit/task` for ink frames: no

Main passes 4 of the 5 ink-frame tests. A removed `ma-mark` never aborts its frame. It passes no
signal (`ma-mark.ts:113`), so a slow renderer works on until its timeout.

**The spike** (`agent/ma-lit-task`, `4e0254f`) runs ma-mark's band and ma-coachmark's frames
through a `Task`. Reading Task's source and running the tests settled three questions:

- **No frame in the same task.** `run()` always `await`s the task. A renderer that answers at once
  (`inkFrame` returns a boolean, `ink-renderer.ts:181`) is now shown a microtask later. The test
  "shown in the same task" goes red.
- **A slow reveal is starved.** Task aborts the run in flight whenever a new one starts. During a
  reveal a new time is wanted every frame. With a renderer that takes 40 ms a frame:
  - On main, 13 of 14 in-progress frames were shown. ma-coachmark keeps one frame in flight and
    queues the latest time behind it (`ma-coachmark.ts:243-265`).
  - With Task, 0 of 35 were shown. Each one was aborted by the next.
- **No abort on disconnect.** Task has no `hostDisconnected`, so it never aborts when its host is
  removed. The spike had to call `abort()` itself.

Task also requests two host updates per run: 67 updates for a 34-frame reveal, against 0 on main.
It adds 604 B gz (973 B for the package alone, Lit external).

It does replace the generation counters: −17 lines in ma-coachmark and −2 in ma-mark. But it gives
up the two behaviours the ink design depends on.

The hand-written fix (`e2618a5`, +3 −2 lines) gives ma-mark a signal and aborts it on drop, the
way ma-row already does (`ma-row.ts:189-192`). All 5 tests pass.

**Recommendation:** land the 3-line fix and `test/ink-frames.test.ts`. The `AbortController` in
`inkFrame` stays in any case: it has no host.

## 4. Server rendering (`@lit-labs/ssr`) for ma's site: no; the first paint waits for room transitions, not rendering

**Update:** ma's components now all render in Node, and their unmeasured first frames and semantics
are covered by `test/ssr/`. Roles and other host state needed on the server are set before rendering;
form value and validity still need the browser. The figures and limitations below describe the
original spike, not today's component output. See [Components: server rendering](../../reference/components.md#server-rendering).

**Which elements rendered in Node at the time.** `scripts/ssr-probe.mjs` renders each element with
`@lit-labs/ssr`:

- 11 of 16 render.
- ma-band, ma-history, ma-moire and ma-rail fail with "ResizeObserver is not defined", and ma-mix
  with "MutationObserver is not defined". All five construct the observer as a class field.

Elements that measure themselves would at best render their unmeasured first frame. Once their
observers are made lazily, that includes ma-rail, ma-moire, ma-band and ma-history; ma-row,
ma-coachmark and ma-mark's band already render that way. Rendering at build time helps only the
elements that do not measure themselves: ma-headline, ma-meta, ma-status, ma-term, ma-ref,
ma-tick-rule, ma-button and ma-field. None of these calls `getBoundingClientRect`. Four of them
set something in `updated()` that a server render leaves out (next paragraph).

**What the server output lacks.** It runs no `updated()`. So without JS:

- ma-headline has no `role="heading"` or `aria-level`.
- ma-status has no `role` or `aria-label`.
- ma-term has no `--at`.
- ma-field is not synced (`ma-field.ts:104`).

Those were missing from that spike's output. ma now sets the server's host state before rendering;
`render()` itself cannot set host attributes.

**CSP.** Lit's server output puts each shadow root's styles in a `<style>` element. The site's CSP
(`style-src 'self'`) refuses them: 2 violations on the homepage, and the headline is unstyled
without JS. Replacing each `<style>` with a `<link>` to an extracted file (`--ssr-links`) passes
the CSP.

**The homepage measured** (`agent/ma-lit-ssr`). Today the page's script is `blocking="render"`
(`site/index.html:13`), so nothing paints until all of its JS has loaded.

| Homepage | FCP, JS on | Layout shift (CLS) | Styled without JS | Page JS, gz |
|---|---|---|---|---|
| main (`blocking="render"`) | 3,444 ms | 0.032 | no | 40,393 B |
| main without `blocking` | 876 ms | 0.051 | no | 40,393 B |
| SSR headline, `<style>` | 824 ms | 0.051 (CSP refuses its styles) | no | 43,306 B |
| SSR headline, `<link>` | 932 ms | 0.022 | yes | 43,306 B |
| no SSR: `ma-headline:not(:defined)` rule, no `blocking` | 872 ms | 0.022 | yes | 40,393 B |
| as above, but `rooms.js` alone blocking | 928 ms | 0.022 | yes | 40,393 B |

**Why the script blocks rendering.** Commit `eb08084` (ma-k40) made the page scripts
render-blocking so that `src/core/rooms.ts` registers its `pagereveal` handler before the first
frame. That handler gives each arrival its direction and moves a door's label into the title.
`docs/how-to/move-between-pages.md:94-99` asks apps to do the same.

`scripts/arrive-home.mjs` navigates from /docs/ to the homepage with every script delayed 400 ms
and checks whether the arrival's view transition got its direction:

| Homepage | Arrivals with their direction |
|---|---|
| main (blocking) | 6 of 6 |
| nothing blocking (the CSS-rule variant) | 0 of 6 |
| only `rooms.js` blocking, the rest not (`50f0f0f`) | 3 of 6 |
| only `rooms.js` blocking, as one self-contained bundle | 4 of 6 |

In the failures there was no view transition at all, not just no direction. Why the split loses
some is not known. The split keeps the paint at 928 ms and CLS 0.022.

**What the SSR spike costs:**

- 15 lockfile entries: `@lit-labs/ssr`, ssr-client, parse5 7.3.0 twice, enhanced-resolve,
  tapable (6 days old), node-fetch and its polyfills (`node-domexception` is deprecated).
- `@types/node` drops from 26 to 24, because of ssr's peer range.
- A hydration module of +2.9 KB gz on the page.
- A post-processing step for the CSP.

And it needs the script to stop blocking, which is what costs the transitions.

**The alternative without SSR** (`5f2dacc`):

- Drop `blocking="render"`.
- Give `ma-headline:not(:defined)` the five declarations its `:host` already has, in `home.css`.

It matches SSR's paint and layout shift, and the headline is readable and styled without JS.
Neither approach makes the headline a heading without JS. Both lose the arrival transitions.

**Recommendation:** no server rendering. Keep `blocking="render"` for now: the transitions are
part of ma's design, and the slow first paint is their price on a slow connection, measured here
for the first time. If that price matters, the next step is to find out why a blocking `rooms.js`
alone keeps only 3–4 of 6 arrivals. If it can keep 6 of 6, the rest of the script can stop
blocking, with the `:not(:defined)` rule for the headline. Keep such rules in the site, not in
`ma.css`: an app may define the elements differently. Cost of that investigation: a few hours.

The observer and server-state work has since been done without adding a server renderer to ma.
How to allow the resulting shadow styles through a strict CSP remains an app's choice, not a
change to ma's site.

## 5. `@lit/context`: only for the assistance registry, later

`@lit/context` is 1,062 B gz with Lit external. Its protocol is plain DOM events, so a provider
and a consumer need not share a Lit version. Three places were considered:

- **Per-subtree ink renderer.** No. The page's renderer (`setInkRenderer`) plus each element's own
  `renderer` property already cover a page and an element. No page has asked for a subtree. A
  context would add a provider element and an event per mark on connect.
- **Local scale.** No. Scale is tokens. A subtree already gets its own scale from custom properties
  that inherit through shadow roots, with no script. Script-side readers such as
  `motionCollapsed()` read the computed token at the element, which already sees the subtree's
  value.
- **The assistance context registry** (research 03, "Context with meaning" and its first open
  question). Yes, when that package exists. "Components publish their context upward and a view
  combines it" is a subtree-scoped provider and consumer. The context protocol fits better than a
  page-level registry when two views are on screen at once, for example a list and a detail beside
  it.

  The design: each view is a `ContextProvider` for an `assistanceContext` key. Components
  `consume` it and `publish` their own part to it. The provider combines the parts along the path
  to the focused element.

  It belongs in the assistance package, not in ma. Research 03 keeps assistance beside ma, and the
  two must never import each other. Using the protocol there costs ma nothing.

No spike: nothing in ma would use it today.

## 6. Brief verdicts

- **Signals (`@lit-labs/signals` 0.3.0, plus `signal-polyfill`).** No. 4,032 B gz, about a
  seventh of all of ma's elements (27,787 B gz with Lit external), for shared reactive state that ma does not have. ma's state is per element and
  arrives as properties. The theme and the renderer are two page-level values with their own small
  sets. It is also pre-1.0, on a polyfill for a TC39 proposal.
- **`@lit-labs/motion`** (2,598 B gz, plus `wobble`, a spring library last published 2022-05-24).
  No. `animate()` runs FLIP animations on springs or its own durations. ma's motion comes only from
  its tokens (`--ma-t1`…`--ma-t4`, `--ma-productive`, `--ma-expressive`) as CSS transitions. Those
  collapse under reduced motion by the tokens alone (`src/styles/tokens.css:187`). The one place
  that moves things between positions, rows re-placing their moiré, already does it with CSS and a
  measured `place()`.
- **`repeat`, `classMap`, `styleMap`** (part of `lit`, no new package). Not needed:
  - No element renders a list that is keyed and reordered. ma-row's steps are an index-keyed
    `Array.from`, and plain mapping is right for that.
  - `classMap` would replace one-word class expressions that are already short.
  - Most of ma's 20 `.style.` writes set custom properties on the host or on elements outside a
    template (for example `--ink`, `--p`, `--grain`). `styleMap` can't reach those, and moving them
    into templates would add inline `style` attributes, which a strict CSP refuses on the site
    (`scripts/site.mjs` rejects them).

  Use one when it removes code, not before. They are already in `lit`.

## Plan, in order

1. Land the lifecycle fixes and their tests: candidate 1's hand-written fix (+7 −6) and
   candidate 3's (+3 −2), with `test/lifecycle.test.ts` and `test/ink-frames.test.ts`. That fixes
   10 bugs with no package: 6 hold memory, and 4 change what the person sees or what the renderer
   does.
2. Move the theme watcher into `src/core/theme.ts` with a `ThemeController`. Port the 4 users and
   document it in `docs/reference/core.md`.
3. On the site, keep `blocking="render"`. Optionally, find out why a blocking `rooms.js` alone
   keeps only some arrivals. If it can keep them all, the rest of the script stops blocking, with
   `:not(:defined)` rules for the first screen (FCP 3.4 s → 0.9 s at CPU ×4 and 1.6 Mbit/s).
4. Done: construct observers lazily so all 16 elements can render in Node; a separate Node test
   now checks them.
5. When the assistance package starts, give its context registry the context protocol
   (`@lit/context` in that package, not in ma).

Not planned: `@lit-labs/observers`, `@lit/task`, `@lit-labs/ssr`, signals, motion.

## Spike branches

These were never merged, and their commits are not part of main. Each branch's first commit holds
its tests, run red on main.

- `agent/ma-lit-observers`:
  - `f50330e` the lifecycle tests.
  - `310e4ca` the controllers.
  - `13e7d8c` the hand-written fix.
- `agent/ma-lit-theme`: `cd38fb7`.
- `agent/ma-lit-task`:
  - `1cf2d02` the ink-frame tests.
  - `4e0254f` Task.
  - `e2618a5` the hand-written fix.
- `agent/ma-lit-ssr`:
  - `8d43d4c` the SSR probe, the site variants and the measuring script.
  - `5f2dacc` the CSS rule.
  - `50f0f0f` the rooms split and `scripts/arrive-home.mjs`.

**Packages checked** (version, last published):

| Package | Version | Published |
|---|---|---|
| `@lit-labs/observers` | 2.1.0 | 2025-12-23 |
| `@lit/task` | 1.0.3 | 2025-07-11 |
| `@lit/context` | 1.1.6 | 2025-07-11 |
| `@lit-labs/ssr` | 4.1.0 | 2026-05-14 |
| `@lit-labs/ssr-client` | 1.1.8 | 2025-12-23 |
| `@lit-labs/signals` | 0.3.0 | 2026-05-14 |
| `@lit-labs/motion` | 1.1.0 | 2025-12-23 |
| `parse5` (via ssr) | 7.3.0 | 2025-04-22 |
| `enhanced-resolve` (via ssr) | 5.27.2 | 2026-12-04 |
| `tapable` (via enhanced-resolve) | 2.3.6 | 2026-12-05, under 7 days |
| `node-fetch` (via ssr) | 3.3.2 | 2023-11-30 |
| `node-domexception` (via node-fetch) | 1.0.0 | 2021-05-27, deprecated |
| `signal-polyfill` (via signals) | 0.2.3 | 2026-11-16 |
| `wobble` (via motion) | 1.5.1 | 2022-05-24 |
