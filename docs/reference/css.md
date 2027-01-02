# CSS

This page lists every class, element selector, data attribute and ARIA attribute that ma's style
sheets style: what each is for, the attributes and variants it takes, and a minimal example. The
tokens these rules read are listed in [Tokens](tokens.md). For what belongs in ma and what stays in
an app, see [What belongs in ma](../explanation/what-belongs-in-ma.md).

## Files and layers

| File | Layer | Contents |
|---|---|---|
| `src/ma.css` | | Declares the layer order and imports the files below, except `rooms.css`. |
| `src/styles/fonts.css` | none | `@font-face` rules. |
| `src/styles/tokens.css` | `ma.tokens` | Custom properties. |
| `src/styles/base.css` | `ma.base` | Box sizing, the page surface, text on the baseline, forced-colours ink for shape marks. |
| `src/styles/layout.css` | `ma.layout` | `.ma-grid`, `.ma-sub`, the structure overlay. |
| `src/styles/controls.css` | `ma.controls` | The browser's form controls. |
| `src/styles/parts.css` | `ma.parts` | Classes for parts pages draw again and again. |
| `src/styles/rooms.css` | `ma.rooms` | View transitions between pages. Not imported by `ma.css`. |

`ma.css` declares the layers in this order:

```css
@layer ma.tokens, ma.base, ma.layout, ma.controls, ma.parts, ma.rooms;
```

Import `ma.css` once per page, and `rooms.css` on every page that uses rooms:

```html
<link rel="stylesheet" href="node_modules/ma/src/ma.css">
<link rel="stylesheet" href="node_modules/ma/src/styles/rooms.css">
```

The package exports them as `ma/ma.css` and `ma/styles/rooms.css`, for a bundler or a CSS `@import`
that follows `exports`. Both stylesheet paths are stable: `node_modules/ma/src/ma.css` for a
`<link>` and `ma/ma.css` through the exports name the same file, and `npm run check:package` fails
if either changes.

### Specificity

Styles in a cascade layer lose to styles in no layer, whatever their specificity, so an app's own
unlayered CSS overrides any of ma's rules.

In `controls.css` and `parts.css`, selectors are wrapped in `:where()`, so their base specificity is
zero and any app selector wins even inside a layer of its own. Pseudo-classes and attribute
selectors written after the `:where()` add specificity: for example
`:where(button, .ma-btn):hover:not(:disabled)` and `:where(input, select, textarea)[aria-invalid="true"]`.
`:root:has(dialog.ma-sheet…)` rules are not wrapped. `base.css`, `layout.css`, `tokens.css` and
`rooms.css` use plain selectors.

## Toast

`.ma-toast-host` is an empty, app-placed home for one notice. The `Toast` controller in
[`ma/core/toast.js`](core.md#toast) creates its live regions and `.ma-toast` inside the host. The
host is in flow by default. For a page that scrolls, put it directly after the header in the page's
scrolling container, with `--ma-toast-position: sticky; --ma-toast-inset: 0 auto auto`: a host inside
a short header cannot remain visible as the page scrolls. The app owns placement and must keep
usable navigation and focused controls visible.

For a modal sheet, put a second host **inside its header** and tell the controller which host is
active when opening or closing it. A popover outside a modal may look above it but remains inert.
If a page sets a positioned host globally, override its placement tokens in the sheet so the modal
host remains in flow. The in-flow host can occupy the rectangle of a page navigation bar already
hidden and inert behind a modal; it must not cover usable navigation. It takes space in the sheet rather than covering its
field. The app must keep the field and dismiss button reachable, including on a short phone sheet.
No toast animation is added, including under reduced motion.

A `role="status"` region announces ordinary text; a `role="alert"` region announces a problem.
Both are installed empty up front. Only a problem or explicitly persistent message has a Dismiss
button; timed notices contain no action. Problems and persistent messages never expire. The
controller pauses a timed notice while hovered, focused or the document is hidden, and does not focus
it on show. It preserves a focused control's place when possible and returns focus after a focused
Dismiss button is used. On a very short screen a long message may need to scroll: it gets a visible
scroll cue, can receive keyboard focus, and stays until dismissed. The `20rem` height guard reserves
space for the sheet body on unusually short screens, not a change in page layout at normal sizes.
An engine without CSS `round()` keeps the eight-line limit even on very short screens, so check the
sheet in the browsers you support. Messages over 80 characters are refused; show a longer explanation
in the page.
For information that belongs to a section or must remain beside its context, prefer a line in the
page rather than a toast. See the core reference for setup, modal switching,
and the limits of screen-reader testing.

| Selector | Styles |
|---|---|
| `.ma-toast-host` | Host placement via `--ma-toast-position` and `--ma-toast-inset`. |
| `.ma-toast-live` | Visually hidden, still exposed to assistive technology. |
| `.ma-toast` | Full-width, ruled notice with wrapped plain text; hidden when `[hidden]`. |
| `.ma-toast[data-problem]` | Adds a problem triangle as well as the message. |

## Fonts

`fonts.css` self-hosts one typeface family in three cuts, one for each voice, all with
`font-display: swap`. The files in `src/fonts` are IBM's own, unaltered, from the `@ibm/plex-serif`,
`@ibm/plex-sans` and `@ibm/plex-mono` npm packages; `scripts/fonts.sh` fetches them. They are under
the SIL Open Font Licence (`src/fonts/IBMPlex-OFL.txt`) with the Reserved Font Name "Plex": a file you
cut or otherwise change must not keep the name.

| `font-family` | Faces (file: `src/fonts/IBMPlex<family>-<name>-Latin1.woff2`) | Also |
|---|---|---|
| `IBM Plex Serif` | 400 `Regular`, 400 italic `Italic`, 700 `Bold` | `IBMPlexSerif-Regular-Pi.woff2` |
| `IBM Plex Sans` | 400 `Regular`, 500 `Medium`, 600 `SemiBold` | `IBMPlexSans-Regular-Pi.woff2` |
| `IBM Plex Mono` | 400 `Regular`, 500 `Medium`, 600 `SemiBold` | `IBMPlexMono-Regular-Pi.woff2` |

A browser fetches a file only for text that needs it (`unicode-range`). "Latin1" is the text. "Pi"
is arrows and other signs; it comes in Regular only and is declared for every weight and style, so an
arrow is never a faked bold or slant. No file has ▸ (U+25B8), which comes from the device, nor
accented letters beyond Latin-1 (Polish, Czech, Vietnamese), which do too. The voices are
`--ma-serif`, `--ma-sans` and `--ma-mono` ([Tokens: voices](tokens.md#voices)).

`fonts.css` also declares stand-ins (`ma serif Georgia`, `ma sans Arial`, `ma mono Menlo` and so on):
fonts a device has, scaled to Plex's width, ascent and descent. The tokens list them after Plex, so
text waiting for a file, or left without one, breaks and sits nearly as it will.

### Serving the fonts

`fonts.css` finds the files at `../fonts/` from itself. Serve `ma/styles/fonts.css` and
`ma/fonts/` (the package exports both) as they are, at fixed paths beside each other, and link
`fonts.css` from every page, including a page bundled on its own. A bundler that renames files by
their content breaks the relative path: keep the font files out of the bundle, or copy them and
`fonts.css` together to one fixed place. The faces are the same on every page that links them, so
the browser downloads them once.

## Base

| Selector | Styles |
|---|---|
| `*, *::before, *::after` | `box-sizing: border-box`. |
| `html` | `-webkit-text-size-adjust: 100%`; `scrollbar-gutter: stable`, so the page does not shift sideways between long and short views. `font-size: var(--ma-root-size)`: 100%, and 112.5% from `min-width: 64rem`. |
| `body` | No margin; `--ma-bg` background, `--ma-fg` text; `var(--ma-weight) var(--ma-size-body) / var(--ma-lh) var(--ma-serif)`; `text-wrap: var(--ma-wrap-text)` (pretty), which every element inherits, into components too. |
| `.ma-dark`, `.ma-light` | `--ma-bg` background and `--ma-fg` text, so a forced surface paints itself. |
| `:where(html, .ma-dark, .ma-light)` | `caret-color: var(--ma-caret)`, `accent-color: var(--ma-accent)`, `scrollbar-color: var(--ma-scrollbar) transparent`, on each surface, so a dark part of a light page has dark ones. |
| `::selection`, `::placeholder` | Selected text in `--ma-selection-bg` and `--ma-selection-fg`; placeholders in `--ma-placeholder` at full opacity. The `base` fragment repeats both inside components. |
| `:where(a:any-link)` | `--ma-link` text, the underline `from-font` thick and `.2em` below the text. A browser's default link blue is under the contrast floor on dark. |
| `:where(h1, h2, h3, h4, p, blockquote, figure)` | `margin: 0`. |
| `:where(h1, h2, h3, h4, h5, h6)` | `text-wrap: var(--ma-wrap-heading)` (balance): a heading's words are shared evenly between its lines. |
| `:where(h2)`, `:where(h3)`, `:where(h4)` | Headings below the page's title (an `<ma-headline>`), in the interface voice, one baseline each: `h2` a section (`--ma-weight-strong`, `--ma-h2-size`), `h3` a group in it (`--ma-weight-strong`, `--ma-h3-size`), `h4` an item (`--ma-weight-medium`, `--ma-h4-size`). A heading never falls back to body text or the machine voice. |
| `:where([hidden]:not([hidden="until-found"]))` | `display: none !important`, so `hidden` hides an element even where a part, `.ma-sub` or a component's `:host` sets `display`. |

`tokens.css` also defines three classes and one attribute that set token values only:
`.ma-light` and `.ma-dark` force a surface, `.ma-scale` recomputes the series where `--ma-unit` or
`--ma-ratio` changes, and `data-ma-pair` swaps the colour pair. See [Tokens](tokens.md).

## Layout

### `.ma-grid`

The page's grid: a margin column, `--ma-columns` columns and a margin column, with `--ma-gutter`
between them. `max-width` is `--ma-measure`; the grid is centred when it stops growing. Children
span the content columns (`grid-column: 2 / -2`) unless they set their own; a child with a `break`
attribute (`<ma-headline break>`) takes `--ma-break-column` instead. It is
`position: relative` and aligns items to the start.

```html
<main class="ma-grid">…</main>
```

### `.ma-sub`

A child that takes its columns from its parent grid (`grid-template-columns: subgrid`). Subgrid
works across shadow roots, so components inside take the page's columns. As a direct child of
`.ma-grid` it spans the content columns (`2 / -2`, as every child does); inside another `.ma-sub`,
give it a `grid-column` (`1 / -1` for the full width).

```html
<main class="ma-grid">
  <section class="ma-sub"><ma-row>…</ma-row></section>
</main>
```

### `data-ma-structure`

On an ancestor (usually `<html>`), draws an overlay over each `.ma-grid`: its columns (colour A),
its baselines and its half-baselines (colour B). It also outlines every element with
`data-ma-break` in colour A. `<ma-headline break>` sets `data-ma-break` on itself.

```html
<html data-ma-structure>
```

## Controls

ma styles the browser's own controls. There are no new elements; native form behaviour,
accessibility and ids stay. Heights come from `--ma-control`.

### All controls

| Selector | Styles |
|---|---|
| `button`, `input`, `select`, `textarea` | Inherit font and colour; no margin. |
| the same, `:focus-visible` | A 2px `--ma-focus` outline, offset 3px. |
| the same, `:disabled` | Text in `--ma-disabled-fg`; `cursor: not-allowed`. No opacity: the words stay at least 4.5:1 on what they sit on. Inputs, selects and textareas keep their fill and outline. |

### Buttons

`button` and `.ma-btn` (for a link or other element that acts as a button): filled with
`--ma-act-bg`, text `--ma-act-fg`, squircle corners (`border-radius: var(--ma-r3)`, or
`var(--ma-r1)` where `corner-shape` is not supported), a control tall, sans 600 at `--ma-size-label`. Hover
(when not disabled) fills it with `--ma-act-hover`; pressing scales it to 97%. A `.ma-link` takes
neither.

| Variant | Effect |
|---|---|
| `.ma-quiet` | Outlined: transparent with a 1.5px `--ma-fg` inset outline; hover tints it with colour B. |
| `.ma-link` | Looks like a link: no background, `--ma-b-text`, underlined, no padding, auto height, weight 500. |

A disabled `button` (or a `.ma-btn` with `aria-disabled="true"`), filled or quiet, is drawn the
same way: `--ma-disabled-bg`, a 1.5px `--ma-disabled-edge` inset outline, label in
`--ma-disabled-fg`, no hover and no press. The default tokens keep the outline at least 3:1 on the
page and the label at least 4.5:1 on the fill, on light and dark. A disabled `.ma-link` (native
disabled or a `.ma-btn` with `aria-disabled="true"`) keeps no fill or outline, only the
`--ma-disabled-fg` label; in forced colours it takes GrayText, as a native disabled control does.

At rest, no button variant takes colour A, including for actions that refuse or remove something.

With the default tokens, a filled button's hover background is `--ma-a-text` in light themes and
`--ma-live` in dark themes. A native button's keyboard focus ring is `--ma-focus` in both; a
link styled as a button keeps its browser focus ring. These colours show interaction, not a problem. Explain a refusal in text, as [`ma-field`](components.md#ma-field) does.

```html
<button>Rerun</button>
<button class="ma-quiet">Cancel</button>
<a class="ma-btn" href="/runs/new">New run</a>
<button class="ma-link">Show all</button>
```

#### A label that may wrap

A button's label is one line. Add `.ma-wrap` (on [`<ma-button>`](components.md#ma-button), the `wrap`
attribute) where it may be longer than a phone is wide, such as a label with a name in it; a shorter
label is the first choice. CSS can't tell how much room a button has, so the app says.

A marked button is at least `8rem` wide and no wider than its container. Its label wraps, centred,
and a word too long for a line breaks; the button is at least a control tall, and two lines are two
baselines (with three or more, the height is rounded up to whole half-baselines where the browser
has `calc-size()`). A label with markup of its own (a name in `code`, a count) goes in one `span`,
or each part wraps as a column of its own. Other content beside it can squeeze it down to `8rem`, so
a label longer than that may wrap while there looks to be room; in a container narrower than `8rem`,
set `min-width: 0` as well. `.ma-wrap` does nothing on a filter, a row action or a `.ma-link`.

### `label.ma-label`

A label around a control: its words on one baseline line in sans 500 at `--ma-size-micro` and `--ma-fg-2`,
the control under it.

```html
<label class="ma-label">Branch <input name="branch"></label>
```

### Text inputs and selects

`input` of any type except `checkbox`, `radio`, `range`, `color`, `file`, `hidden`, `submit`,
`button`, `reset` and `image`, and `select`: a control tall, `--ma-raised` fill with a 1px `--ma-rule` inset outline,
mono 400 at `--ma-size-control`, squircle corners. `:focus` changes the outline to 1.5px `--ma-fg-2`.

`select` also drops the native arrow (`appearance: none`) and draws its own in `--ma-fg-2`.

```html
<input name="commit" placeholder="4e1d0c3">
<select name="branch"><option>main</option></select>
```

### `textarea`

Block, at least two controls tall, resizes vertically. Lines are mono 400 at `--ma-size-small` on the
baseline, with a quarter-baseline of padding above and below. Same fill and outline as inputs;
corners `var(--ma-r2)`.

```html
<textarea name="note"></textarea>
```

### `aria-invalid` and `.ma-jolt`

`aria-invalid="true"` on an `input`, `select` or `textarea` gives it a 1.5px `--ma-a-text` inset
outline. The class `ma-jolt` on any element shakes it sideways once (`ma-jolt` keyframes,
`--ma-t4`, `--ma-settle`). Remove the class on `animationend` so it can run again.

```html
<input name="branch" aria-invalid="true" class="ma-jolt">
```

### Checkboxes and radios

`input[type=checkbox]` and `input[type=radio]` are redrawn at 1.125rem: a checkbox as a squircle box
(filled `--ma-fg` with a tick when checked), a radio as a circle (a dot when checked).

A `label` with a checkbox or radio as a direct child is a control tall, inline-flex, sans 400 at
`--ma-size-control`, so the whole line is the target. Disabled, the box's outline (and a checked box's fill or a
radio's dot) is `--ma-disabled-edge`, and the label's words are `--ma-disabled-fg`.

```html
<label><input type="checkbox" name="notify"> Notify me</label>
```

### `label.ma-choice`

A radio card: a choice with what it means under it. The input sits in the first column; every
other child sits in the second. A `small` inside is the description, in sans 400 at `--ma-size-small` and
`--ma-fg-2`. It has a 1px `--ma-rule` outline; when its input is checked, a 1.5px `--ma-fg` outline
and the `--ma-raised` fill.

```html
<label class="ma-choice"><input type="radio" name="when" value="now"> Now <small>Starts at once.</small></label>
```

## Parts

### The sheet

`dialog.ma-sheet`: a native `<dialog>` opened with `showModal()`. The browser traps focus, closes it
on Escape, makes the page behind inert and returns focus. On narrow screens it is a sheet along the
bottom with rounded top corners and at most 85% of the viewport high; at `min-width: 56rem`, a
full-height 480px panel at the right. The `--ma-sheet-*` tokens place it
([Tokens: sheet](tokens.md#sheet)). Give the dialog an accessible name: `aria-labelledby` pointing at
its heading. There is no grab handle: nothing listens for a drag, so a handle would promise one.

It comes in from `--ma-sheet-from` over `--ma-t3` and leaves the way it came over `--ma-t2`, fading
the dimming with it; under reduced motion both happen at once. `close()`, Escape and a form with
`method="dialog"` all close the native dialog, so the way out is native too. The three-row grid is on
`dialog.ma-sheet` itself, not only `[open]`, so during the way out the header and the footer stay in
place and the body keeps its box until the sheet is gone. The native `cancel` event reaches the app
before closing and can be stopped with `preventDefault()`. In Chromium, after a `cancel` listener
prevents one Escape, a second Escape with no interaction in between is not cancelable and closes the
sheet anyway. Calling `showModal()` while the sheet is still leaving brings it back.

Sides keep clear of a notch through `env(safe-area-inset-left/right)`: the header, body and footer
use `max(--ma-r4, env(safe-area-inset-left/right))` as their side padding, and the footer uses
`max(--ma-h, env(safe-area-inset-bottom))` at the bottom. In the footer, buttons (`button`, `.ma-btn` or `ma-button`) are
direct children: the footer puts any leading count or status line at the start and the buttons side
by side at the end with its gap; below `56rem` the leading words take a row of their own so the
buttons stay together, and at `min-width: 56rem` they share a row when they fit. An empty leading
`span`, `p` or `div` with `role="status"`, or an empty `output`, does not reserve a row; a
callout-styled status or one containing whitespace still does. A wrapper around the buttons is one
item there and gives its buttons no gap.

While a modal sheet is open and until the way out ends, `:root` holds the page still: `overflow:
hidden` while open and `pointer-events: none` while modal, both released after `--ma-t2` by delayed
discrete transitions (a removed sheet releases at once). Only while a ma sheet is in the page, open
dialogs (`dialog:modal`, `dialog[open]`) and popovers (`:popover-open`) get `pointer-events: auto`
back, so an app dialog or a dialog/popover opened during the way out can be tapped; a popover over
an open modal sheet stays inert because the modal makes it so. A sheet opened with `show()` or the
`open` attribute leaves the page live.

What an app must know: the `:root` transition and hold exist on any page that has a `dialog.ma-sheet`
in its DOM, even an unopened one; they scope their `pointer-events: auto` rule to that page as well.
While any sheet is in the DOM, a change to `:root`'s `overflow` or `pointer-events` — including an
app setting its own inline value — waits `--ma-t2` to apply. An unlayered app `transition` on `:root`
or `html` replaces ma's (app CSS is unlayered and wins); a layered one wins or loses by layer order.
In an app transition on `:root`, include `overflow` and `pointer-events` or leave `:root`'s
transition to ma. An element that sets `pointer-events: auto` itself is not held during the way out. A tap beside the open sheet does nothing, on purpose: the sheet stays open. A tap that is
swallowed during the way out still may move focus from the returned opener to the page body, as a
tap outside any control can; closing itself returns focus to the opener.

| Selector | Styles |
|---|---|
| `dialog.ma-sheet` | Fixed, placed by the sheet tokens, `--ma-bg` background, 1px `--ma-rule` outline; `display: none` at rest and a grid of three rows (header, body taking the rest, footer) whenever it is shown. Translated to `--ma-sheet-from`; transitions `translate`, `overlay` and `display` over `--ma-t2` (leaving). |
| `dialog.ma-sheet[open]` | Shown (`display: grid`), translated to `0 0`, `pointer-events: auto`; transitions over `--ma-t3` (arriving); opens from `--ma-sheet-from` via `@starting-style`. |
| `dialog.ma-sheet::backdrop` | Transparent at rest; black at 40% while open, fading out over `--ma-t2` and in over `--ma-t3` with the sheet. |
| `dialog.ma-sheet > header` | Padding: a baseline above; sides `max(--ma-r4, env(safe-area-inset-left/right))`. |
| `.ma-sheet-body` | The body: scrolls, with `overscroll-behavior: contain`; side padding `max(--ma-r4, env(safe-area-inset-left/right))`. `:focus-visible` draws ma's 2px `--ma-focus` outline inset (opened from script in Chromium, a scrolling body takes focus rather than a dark browser ring). |
| `.ma-sheet-body[aria-busy="true"]` | No opacity fade: any fade takes live text, chips or disabled controls under 4.5:1 in light. It sets `cursor: progress`; put a `role="status"` line with `<ma-status state="running">` and words in the header or footer, outside the busy body. |
| `dialog.ma-sheet > footer` | Stays in view; flex, wrapping, its leading words at the start and direct-child buttons (`button`, `.ma-btn`, `ma-button`) side by side at the end with the part's gap, the leading words on their own row below `56rem`; ruled above; side padding `max(--ma-r4, env(safe-area-inset-left/right))` and bottom `max(--ma-h, env(safe-area-inset-bottom))`. |
| `:root:has(dialog.ma-sheet) :where(dialog:modal, dialog[open], :popover-open)` | `pointer-events: auto`, scoped to pages with a ma sheet: open app dialogs stay tappable over a modal sheet or while one leaves; a popover opened while a modal sheet is open stays inert; a popover opened during the way out is tappable. |
| `:root:has(dialog.ma-sheet)` | While a sheet is in the page, sets a delayed `transition` on overflow and pointer-events, and holds the page behind still: `overflow: hidden` while open, `pointer-events: none` while modal, released only after the way out (`--ma-t2`). An app `transition` on `:root`/`html` wins or waits as above, and an element with its own `pointer-events: auto` is not held. |

```html
<dialog class="ma-sheet" aria-labelledby="sheet-title">
  <header><h2 id="sheet-title">Rerun 4811 on fix/rhythm</h2></header>
  <div class="ma-sheet-body">…</div>
  <footer><button class="ma-quiet">Cancel</button><button>Rerun</button></footer>
</dialog>

<!-- busy: no fade; the status line sits outside the aria-busy body -->
<dialog class="ma-sheet" aria-labelledby="busy-sheet-title">
  <header><h2 id="busy-sheet-title">Rerun 4811</h2></header>
  <div class="ma-sheet-body" aria-busy="true">…</div>
  <footer>
    <p role="status" class="ma-callout" data-tone="live"><ma-status state="running"></ma-status> Waiting for a runner…</p>
    <button class="ma-quiet">Close</button>
  </footer>
</dialog>
```

Changing the placing tokens (`--ma-sheet-inset`, `--ma-sheet-width`, `--ma-sheet-height`,
`--ma-sheet-from` and the rest) while the sheet is open moves it without playing the arrival again:
only `translate`, `display` and `overlay` move it.

Tested in Chromium 156 only. Firefox and Safari are not tested: without `overlay` or
`transition-behavior: allow-discrete`, the way out and the held page may differ.

### `.ma-card`

A ruled section of the page: a grid with half-baseline row gaps, a baseline of padding above and
below, ruled above. A direct child `h3` or `.ma-headline` is sans 600 at `--ma-size-large`.

| Attribute | Effect |
|---|---|
| `data-tone="problem"` | Colour A tint. |
| `data-tone="live"` | Live tint. |
| `data-tone="info"` | Colour B tint. |

Any `data-tone` drops the rule and adds side padding and rounded corners.

```html
<article class="ma-card"><h3>Runner pool</h3>…</article>
<article class="ma-card" data-tone="problem"><h3>Deploy failed</h3>…</article>
```

### `.ma-quote`

What a person wrote: serif 400 at `--ma-size-body`, `--ma-fg-2`, upright, between curly quotation marks drawn by
`::before` and `::after`. Do not type the marks.

```html
<p class="ma-quote">Ship the part that matters.</p>
```

### `.ma-meta-line`

A line of metadata: flex, wrapping, `--ma-r3` apart, mono 400 at `--ma-size-micro`, `--ma-fg-2`.
A wrapped line is 1.5 `--ma-h` from the line above it, with a quarter-baseline of padding above and
below, and the element is rounded up to a whole number of `--ma-h`, with a half-baseline row gap
between wrapped rows, so it is tight inside and clearly apart from the next item. A chip in a meta
line is one and a half `--ma-h` tall, as tall as its line, so a one-line meta line with or without
one is two half-baselines tall, as before.

```html
<div class="ma-meta-line"><span>fix/rhythm</span><span>12 min ago</span></div>
```

### `dl.ma-facts` and `.ma-exact`

Label and value lines in two columns: `dt` in sans 500 at `--ma-size-micro` and `--ma-fg-2`, `dd` in sans 400
at `--ma-size-body`. `dd.ma-exact` is a value the machine reports exactly (an id, a hash, a command), in mono 400
at `--ma-size-small`. A label stands on its value's baseline; its own line is half a baseline, so a row is its
value's height and a label is one line. A `div` wrapping a `dt` and its `dd` groups a pair; when every child is
such a `div`, the pairs can flow into two columns (below). A mixed `dl` with direct and wrapped children stays in
one column, with each `div` `display: contents`.

Plain values keep the value's voice for markup inside them. A machine id sits in `<code class="ma-id">` inside a
plain `dd` (mono at the value's own size and baseline), and a state or risk is a `.ma-chip.ma-in-text` with its
tone and shape. Inside a fact the chip is sized to the value's line, so it wraps with the words and never
stretches a one-line value; use `dd.ma-exact` only for a value that is entirely machine output.

```html
<dl class="ma-facts">
  <dt>State</dt><dd><span class="ma-chip ma-in-text" data-tone="problem" data-shape="triangle">Failed</span> on <code class="ma-id">4e1d0c3</code></dd>
  <dt>Branch</dt><dd>main</dd>
  <dt>Commit</dt><dd class="ma-exact">4e1d0c3b2a19</dd>
</dl>
```

Values, meta lines and list names and facts are set tighter than running text: wrapped lines inside one item
are `1.5 --ma-h` apart, not a whole baseline, so a wrapped fact reads as one item instead of double-spaced
paragraphs. Each item keeps a quarter-baseline of padding above and below its lines, half a baseline in
all, so a one-line value is still two half-baselines tall and the next item is clearly apart; where the browser
has `height: calc-size()` the item's height is rounded up to a whole `--ma-h`, so it ends on the grid. Without
`calc-size()`, an item of n lines is `1.5n + 0.5 --ma-h` tall, so an even number of lines ends half a `--ma-h`
off the grid. This is the one exception to ma's whole-baseline line-height rule. The label and value still
share a baseline; only wrapped values get shorter. An open id in compact text (`dl.ma-facts`, `.ma-meta-line`,
`.ma-list-name`, `.ma-list-sub`, `.ma-list-end`) takes that text's 1.5 `--ma-h` line; elsewhere an open id keeps `--ma-lh`.

#### Facts in two columns

Up to eight facts in an open row fit compactly in two pair columns, as an app's choice. Put each label and
value in a `div`; a `dl.ma-facts` made only of `div` pairs lays them out in `--ma-facts-columns` pair columns
(`1` by default everywhere; a flat `dl`, or one mixing direct and wrapped children, always stays one column).
Set `--ma-facts-columns: 2` on the `dl` or an ancestor where its container has room, with the app's own media
or container query; `1` forces one column. The label and value are `--ma-r3` apart and the two pairs in a row
are `--ma-r4` apart. At the default scale two pairs fit from 896 px (56 rem): each value column is 264 px and
each label column 81 px; at 768 px they do not fit, and at 1024, 1152 and 1280 px the value columns are 306,
370 and 434 px. The token is in [Tokens](tokens.md#placement-and-size).

```css
@media (min-width: 56rem) { .wide-facts { --ma-facts-columns: 2; } }
/* or, for a container instead of the window: */
@container (min-width: 56rem) { .wide-facts { --ma-facts-columns: 2; } }
```

```html
<dl class="ma-facts wide-facts">
  <div><dt>State</dt><dd><span class="ma-chip ma-in-text" data-tone="problem" data-shape="triangle">Stale</span></dd></div>
  <div><dt>Branch</dt><dd>feature/a-long-branch-name-that-wraps-onto-a-second-line</dd></div>
  <div><dt>Commit</dt><dd><code class="ma-id">4e1d0c3b2a19</code></dd></div>
  <div><dt>Took</dt><dd>3 min 12 s, on ci-vm-2</dd></div>
</dl>
```

### `.ma-chip`

A state or a risk, as a word and a shape. One baseline tall, sans 600 at `--ma-size-micro`. With no
tone it is the default state (settled, passed): just its shape and word, no tint, so a tint always
means a state that isn't the default. A tone adds its tint and padding.

| Attribute | Effect |
|---|---|
| `data-tone="problem"` | Colour A tint, `--ma-a-text` text. |
| `data-tone="info"` | Colour B tint, `--ma-b-text` text. |
| `data-tone="live"` | Live tint. |
| `data-shape="circle"` | A filled circle: passed, settled. |
| `data-shape="arc"` | A long arc, about three quarters of a circle and open at the bottom, that turns once per `--ma-spin` (`0s` under reduced motion): running, still happening. |
| `data-shape="ring"` | An empty ring: waiting. |
| `data-shape="triangle"` | A filled triangle: needs attention, a problem (`<ma-status>`'s failed mark). |
| `data-shape="check"` | A tick. |
| `data-shape` with any other value | A filled square. |

The four state shapes are a circle, arc, ring and triangle; they carry the state without colour, so
they are told apart in greyscale and in forced colours. Circle, arc and ring match `<ma-status>`'s
passed, running and queued; the triangle is its failed mark, so it means a problem (something needing
attention), while `<ma-status>` draws `needs-you` as a squircle. The running arc uses the `--ma-spin`
token and holds still when reduced motion sets it to `0s`. Shapes take the chip's text colour, and
in forced colours the system's text colour from a rule in `base.css`: a page that loads only
`parts.css` must set `CanvasText` itself, and an app shape with a background of its own sets its own
colour in forced colours too. Choose the shape with the `data-shape` attribute rather
than a new part; an app that needs another shape keeps the chip and clips the same `::before` box
with a class of its own, sizing it from ma's tokens if it must:

```html
<span class="ma-chip my-shape" data-shape="own">Paused</span>
```
```css
.my-shape::before { width: var(--ma-r2); height: var(--ma-r2); clip-path: polygon(50% 0, 100% 50%, 50% 100%, 0 50%); }
```

The base `data-shape` rule gives the box its `currentColor` fill and forced-colours behaviour; an
unrecognised shape starts as a filled square.

A chip is a baseline tall, so in a line of running text it can make the line a few pixels taller and
take what follows off the half-baseline. Give such a chip the class `ma-in-text` (in a paragraph, a
list item, a quote, a callout or a banner, also inside a link, emphasis or another inline wrapper
there): the line stays a baseline and the chip's word sits on the text's baseline. Leave it off a
chip that is a flex or grid item (in a meta line, a section head, a row or a layout of your own):
the class would move it up.

```html
<p>The deploy is <span class="ma-chip ma-in-text" data-tone="problem" data-shape="triangle">Stale</span> since noon.</p>
```

```html
<span class="ma-chip" data-tone="problem" data-shape="triangle">Pushes code</span>
```

On a tinted surface (any `.ma-callout` or `.ma-banner`, and a toned `.ma-card`) a toned chip takes no tint of its own, whatever the two tones: two tints stacked would take the chip's words under their contrast floor. Its shape, word and colour stay; with no tint it takes no padding. There a chip is told by its shape and word, so one that must stand out on a tinted surface takes a `data-shape`.

### `.ma-callout` and `.ma-banner`

A callout is a tinted panel that says what happened and what to do: sans 400 at `--ma-size-label`, a faint
`--ma-fg` tint and a 3px `--ma-fg-2` stripe at the left. A banner is the same across the page, for
the state of the whole page (stale, offline): it is sticky at the top (`z-index: 20`) and ruled
below; untoned it has no stripe. A banner is opaque, its tint mixed into `--ma-bg`, so nothing of the
page that scrolls under it shows; a callout isn't, its tint lets through what it sits on. A tone sets the stripe's colour (`--ma-stripe`), so a toned
banner has its stripe and its rule.

| Attribute | Effect |
|---|---|
| `data-tone="problem"` | Colour A tint and an `--ma-a-text` stripe. |
| `data-tone="live"` | Live tint and an `--ma-live-text` stripe. |
| `data-tone="info"` | Colour B tint and a `--ma-b-text` stripe. |

```html
<div class="ma-callout" data-tone="problem">The runner went offline. Rerun the job.</div>
<div class="ma-banner" data-tone="info">Showing results from 5 minutes ago.</div>
```

### Place nav

`nav.ma-nav`: places with counts. On narrow screens a bar fixed to the bottom; at `min-width: 56rem`
in the flow (in the top bar). The `--ma-nav-*` tokens place it
([Tokens: place nav](tokens.md#place-nav)). It has `z-index: 25`, the `--ma-bg` background, a rule
above, and padding for the bottom safe area.

Keep the bottom bar to what fits one row of a 320px phone. A link takes about 12px, 7.5px a letter
and 32px a count: four links of about seven letters each, at most 27 together, two of them counted,
just fit. Links that don't fit go on a second row, so none is cut off; that also happens to such a full bar in a 320px
window that keeps room for a scrollbar, or in a wider fallback font. The page has to leave the room
under its content: one row is a control tall (about 39px with a fine pointer, 52px with a coarse one),
two rows are twice that (78px, 104px), plus the bottom safe area in each case.

| Selector | Styles |
|---|---|
| `nav.ma-nav a` | A control tall, sans 500 at `--ma-size-label`, `--ma-fg-2`, no underline. |
| `nav.ma-nav a:hover` | `--ma-fg`. |
| `nav.ma-nav a[aria-current]` | `--ma-fg` with a 2px rule below: the current place. |
| `.ma-count` | A count: mono 600 at `--ma-size-tiny`, `--ma-bg` on `--ma-fg`, half a baseline tall, at least a baseline wide. |
| `.ma-count[data-tone="problem"]` | `--ma-a-text` background. `problem` is the only tone. |

```html
<nav class="ma-nav">
  <a href="#runs" aria-current="page">Runs <span class="ma-count">3</span></a>
  <a href="#failed">Failed <span class="ma-count" data-tone="problem">1</span></a>
</nav>
```

### `details.ma-details`

A disclosure on the baseline. The `summary` is at least a baseline tall, sans 500 at `--ma-size-label`,
`--ma-fg-2`, with the native marker replaced by a triangle that turns 90 degrees when open.

```html
<details class="ma-details"><summary>Details</summary><p>…</p></details>
```

A `details.ma-details` with nothing but its summary says so: the summary is plain words followed by
"none", without its marker, and a click does nothing. Better still, don't draw an empty one.

### `.ma-stats`

A strip of figures that flow on the grid: tiles at least 12rem wide, a baseline apart vertically and
`--ma-gutter` apart horizontally. Each tile keeps its own height.

| Selector | Styles |
|---|---|
| `.ma-stat` | One tile, ruled above. |
| `.ma-stat-label` | Its label: sans 600 at `--ma-size-micro`, `--ma-fg-2`. |
| `.ma-stat-figure` | The figure: mono 400 at `--ma-r4`, three half-baselines tall, tabular numbers. A `small` inside is a unit or qualifier in sans 500 at `--ma-size-label`. |
| `.ma-stat-note` | A note: sans 400 at `--ma-size-small`, `--ma-fg-2`. |

| Attribute on `.ma-stat` | Effect |
|---|---|
| `data-tone="problem"` | A 2px `--ma-a-text` rule above, and a triangle before the label. |
| `data-tone="live"` | A 2px `--ma-live-text` rule, and a circle before the label. |
| `data-tone="info"` | A 2px `--ma-b-text` rule, and a circle before the label. |

```html
<div class="ma-stats">
  <div class="ma-stat" data-tone="problem">
    <span class="ma-stat-label">Runners</span>
    <span class="ma-stat-figure">2 <small>of 3 up</small></span>
    <p class="ma-stat-note">One runner has not reported for 10 minutes.</p>
  </div>
</div>
```

### `.ma-filters`

One style for every filter and every choice of one (a time range).

| Selector | Styles |
|---|---|
| `.ma-filters` | A wrapping row, half a baseline apart vertically. Consecutive `.ma-filters` rows are half a baseline apart. |
| `button.ma-filter` | `--ma-chip` tall, sans 500 at `--ma-size-small`, a 1px `--ma-rule` outline, corners `--ma-r1`. Hover fills an unselected chip with `--ma-raised`; a selected chip keeps its fill under the pointer. |
| `button.ma-filter[aria-pressed="true"]`, `button.ma-filter[aria-checked="true"]` | Selected: `--ma-bg` on `--ma-fg`, no outline. |
| `button.ma-filter:disabled` | `--ma-disabled-fg` on `--ma-disabled-bg` with a 1px `--ma-disabled-edge` outline; selected and disabled, `--ma-disabled-bg` on `--ma-disabled-edge`. Its count is at full opacity. |
| `.ma-n` | A count after the word: mono 400 at `--ma-size-micro`, 70% opacity, tabular numbers. |

```html
<div class="ma-filters">
  <button class="ma-filter" aria-pressed="true">Failed <span class="ma-n">3</span></button>
  <button class="ma-filter" aria-pressed="false">Passed <span class="ma-n">41</span></button>
</div>
```

### `.ma-section-head`

What separates one group from the next (a project, a place, a day): its heading, a count, an optional
state chip and its actions. Put it with its `.ma-list` in a `.ma-sub` inside `.ma-grid` (see the
complete section under `.ma-list`); directly in `.ma-grid` it takes the two margin columns too and
its rule runs to the window's edge.

| Selector | Styles |
|---|---|
| `.ma-section-head` | Across its `.ma-sub`'s columns; a wrapping row, one baseline tall at least, a baseline above it, half a baseline of air inside its top and bottom and half a baseline between wrapped lines, ruled above with 2px of `--ma-fg`: stronger than the rules between rows, so groups read apart. |
| `.ma-section-head > .ma-n` | The count, at `--ma-size-small` in `--ma-fg-2`. |
| `.ma-section-head > .ma-row-actions` | The actions, pushed to the end. |

### `.ma-list`

A list of records (builds, keys, files, people) as rows on the page's columns. It is a subgrid: put
it with its `.ma-section-head` in a `.ma-sub` inside `.ma-grid`, not directly in `.ma-grid` (there
the head and list also take the two margin columns, so their rules run to the window's edge). On
wide screens a row's places are an `<ma-row>`'s, so the two line up, and the first column holds the
triangle of a row that needs someone, so ids start one column in; on phones its id and state share
the first line and its name, facts and actions each take the width under them (`--ma-list-*`
tokens).

| Selector | Styles |
|---|---|
| `.ma-list` | A subgrid across its container, no bullets. |
| `.ma-list[data-no-id]` | For rows without an id: the name and facts start at the list's edge, and the problem triangle is omitted. Say any important state in words or a labelled shape instead. The places are `--ma-list-no-id-name`, `--ma-list-no-id-end`, `--ma-list-no-id-sub` and `--ma-list-no-id-actions`. Below 20rem the name and end each take the full width. |
| `.ma-list-more` | A list item containing native `<details><summary>` and a nested `.ma-list`, or a link to a separate page. The nested rows keep the first rows' columns. |
| `.ma-list > li` | A row: a subgrid, its cells at the top of their line (each starts on a whole half-baseline; a wrapped name, fact or end is 1.5 `--ma-h` a line with a quarter-baseline of padding above and below and rounded up to a whole `--ma-h`), half a baseline above and below, ruled above with 1px of `--ma-rule`. A name and its facts take a quarter-baseline of padding so their first baseline meets the id, state and actions beside them. Cells fill gaps (`grid-auto-flow: row dense`), so the actions sit beside the facts on wide screens. |
| `.ma-list > li[data-tone="problem"]` | A triangle in `--ma-a-text` in the first column, as `<ma-row>` marks one. |
| `.ma-list-id` | `--ma-list-id`; the machine voice at `--ma-size-small` in `--ma-fg-2`; exact, never cut or ellipsised: long values wrap anywhere onto `--ma-lh` lines and the cell may reach three quarters of the gutter into the gap beside it. When an id button in it is open, the cell takes the row's columns (`2 / -1`), keeps no reach and shows the id whole: normal wrapping, a `--ma-lh` line each. Under 20rem it takes the row's full width (`2 / -1`). |
| `.ma-list-name` | `--ma-list-name`; sans 500 at `--ma-size-control`; long words wrap onto the next 1.5 `--ma-h` line rather than widen the page, and the box stays a whole number of `--ma-h` tall. |
| `.ma-list-end` | `--ma-list-end`, its cell stretched across the column with the contents at the end; the machine voice at `--ma-size-small` in `--ma-fg-2`, for a state chip or a time. Wrapped lines are 1.5 `--ma-h` apart with a quarter-baseline of padding above and below, the box a whole number of `--ma-h` tall; a chip in it is 1.5 `--ma-h` tall, and long words wrap anywhere. Controls wrap onto further lines with half a baseline between them, lines starting at the top of the rounded box; a second control or chip never touches the one above. When the row has actions, the cell keeps half a baseline below it on wide screens (`--ma-list-end-gap`), so the actions sit clear under it; on phones it keeps none, as the actions take their own line. Under 20rem the cell takes the row's full width on its own line under the id, before the name (`--ma-list-end-row: 2`). |
| `.ma-list-sub` | `--ma-list-sub`; the row's facts as a wrapping line, sans at `--ma-size-small` in `--ma-fg-2`; wrapped lines are 1.5 `--ma-h` apart, with quarter-baseline padding above and below, and the box is a whole number of `--ma-h` tall, with a half baseline between wrapped rows of facts. |
| `.ma-list > li > .ma-row-actions` | `--ma-list-actions`, aligned by `--ma-list-actions-justify`; beside the facts on wide screens and under the state or time, which keeps `--ma-list-end-gap` below it when the row has actions. |

A complete section, head and list together, inside the page's grid:

```html
<main class="ma-grid">
  <section class="ma-sub">
    <header class="ma-section-head">
      <h2>Builds</h2><span class="ma-n">2</span>
      <span class="ma-chip" data-tone="problem" data-shape="triangle">1 problem</span>
      <div class="ma-row-actions"><button>Pause all</button></div>
    </header>
    <ul class="ma-list">
      <li><span class="ma-list-id">b-7k2q</span><span class="ma-list-name">Nightly build</span>
        <span class="ma-list-end"><span class="ma-chip" data-shape="circle">Passed</span></span>
        <span class="ma-list-sub"><span>on push</span><span>3 min 12 s</span></span></li>
      <li data-tone="problem"><span class="ma-list-id">b-9fx1</span><span class="ma-list-name">Release candidate</span>
        <span class="ma-list-end"><span class="ma-chip" data-tone="problem" data-shape="triangle">Needs attention</span></span>
        <span class="ma-list-sub"><span>manual</span><span>12 min</span></span>
        <span class="ma-row-actions"><button>Open</button><button>Stop</button></span></li>
    </ul>
  </section>
</main>
```

To show a few rows first without a script, put the remaining rows in a nested list inside native
`details`. The summary is keyboard-operable and reports its expanded state to assistive technology;
keep its count in the text. If the full list is long, use a link instead. The app supplies the
count, the first rows and the destination. `data-no-id` is optional and also applies to nested rows.

```html
<ul class="ma-list" data-no-id>
  <li><span class="ma-list-name">Shared workspace</span><span class="ma-list-end">4 items</span></li>
  <!-- up to five rows -->
  <li class="ma-list-more"><details>
    <summary>3 more</summary>
    <ul class="ma-list">
      <li><span class="ma-list-name">Travel plans</span><span class="ma-list-end">2 items</span></li>
      <!-- two more rows -->
    </ul>
  </details></li>
</ul>
<!-- For a long list, use a link as the last item instead: -->
<ul class="ma-list" data-no-id>
  <li><span class="ma-list-name">Shared workspace</span></li>
  <li class="ma-list-more"><a href="/collections">See all collections</a></li>
</ul>
```

In browsers without `::details-content`, the nested list recreates ma-grid's equal columns and
gutters. Keep the list in a `.ma-sub` spanning those columns for that fallback. MDN browser-compat
data 8.1.14 (30 December 2026) lists `::details-content` from Chromium 131, Firefox 143, and
Safari 18.4; those version numbers are from the table, not a test of each browser. The disclosure
and its columns were tested in Chromium 156 only; the older-browser fallback was simulated there.

### `.ma-row-actions`

What can be done to one row (Open, Renew, Revoke): small and quiet, so they never outweigh what the
row says. Removing is an ordinary choice: no action takes colour A for it.

| Selector | Styles |
|---|---|
| `.ma-row-actions` | A wrapping row at the end, half a baseline apart vertically. |
| `.ma-row-actions > button`, `.ma-row-actions > .ma-btn` | `--ma-chip` tall, sans 500 at `--ma-size-small`, no fill, a 1px `--ma-rule` outline, corners `--ma-r1`; `--ma-raised` under the pointer. The same for every action. |
| the same, `:disabled` or `.ma-btn[aria-disabled="true"]` | `--ma-disabled-bg` fill, `--ma-disabled-fg` label and a 1px `--ma-disabled-edge` outline; unchanged under the pointer, and GrayText in forced colours. |

### `.ma-id`

What the machine calls a thing (a run, a commit, a key): short, in the machine voice at the size of
the line it sits in, never a smaller monospace inside larger text. A button with `data-full` copies
its id on a press ([`copyIds()`](core.md#ids)); add `aria-expanded="false"` and put the short text
in an element, usually a span, to let it open in place too. Without the span CSS cannot hide the
bare short text, so both values show.

```html
<code class="ma-id" title="4e1d0c3b2a19">4e1d0c3</code>
<button type="button" class="ma-id" data-full="b-9fx1c02e77a4" title="b-9fx1c02e77a4">b-9fx1</button>
<button type="button" class="ma-id" data-full="b-9fx1c02e77a4d1" aria-expanded="false"
  title="b-9fx1c02e77a4d1"><span>b-9fx1</span></button>
```

| What the app writes | What it gets |
|---|---|
| `.ma-id` | `--ma-mono` at the line's own size and weight, in the line's colour; breaks anywhere rather than widen its line. |
| `button.ma-id` (closed, with or without `aria-expanded="false"`) | No fill or edge, the line's own size, a dotted underline and a copy cursor; a click copies. |
| `button.ma-id[data-full][aria-expanded="true"]` (open) | The full value from `data-full` shown by `::before` in place, with its child elements hidden; text starts at the left (`text-align: start`), each line is the line's own line-height (`--ma-lh` normally, 1.5 `--ma-h` in compact facts, meta lines and list name/sub/end) and the first line keeps the line's baseline (`baseline-source: first`), so an underline never runs into the next line and the id does not move when it opens. Long ids break between characters. Its first press also copies. |
| `.ma-id[data-ma-copied]` | " copied" after the id, in the interface voice, set off by a `.3em` start margin (for every copying id, opt-in or not); `[data-ma-copied="failed"]`: " not copied". |
| `ma-row:has(> button.ma-id[slot="id"][data-full][aria-expanded="true"], > [slot="id"] button.ma-id[data-full][aria-expanded="true"])` | An open id in a row takes a line of its own across the row; name and end move under it, sub and progress word under them, conflict above the rule, rule last. Rows grow by whole half-baselines, and the gap from the id's last line to the name is the same however many lines it takes. |

An open id wraps where it sits: running text and `dl.ma-facts` keep the label on its first line
(in facts the label stands on the first line's baseline, not the last); `.ma-list` gives the cell
the row's full columns (`2 / -1`) without its reach into the gap, stops clipping it
(`overflow: visible`) and puts the id on its own line; `ma-row` gives an id in the `id` slot a
line of its own, and an id in the `sub` line (wrapped in an element or the button itself) keeps the
row's places and lets that line grow; with both open, the sub line grows under the id and the rule
stays last. An open id with text around it in the `name` or `sub` line wraps with that text instead
of showing an ellipsis. Put an id that opens first in a `name` or `sub` line, since closed lines
are cut at the end and an id behind the cut cannot be pressed. A 64-character id stays within the line at 320 and 390 and takes a line of its own across `ma-row`
and `.ma-list` (three `--ma-lh` lines at 320, two at 390). An open id in `ma-row`'s `id` slot (the
button itself or inside it), in `.ma-list`'s id cell, or in `dl.ma-facts` keeps " copied"'s hidden
place so showing and clearing it does not change the height again; a name, sub or end line, other
list cells, and running text keep no hidden room, so " copied" comes and goes there.

### `.ma-usage`

How much of a limit is used: its words, its numbers and a bar, the browser's own `<meter>`, so its
value, its limits and its good or bad range are native and read out. Set `high` and `optimum` on the
meter: colour B while it is well within the limit, colour A from its high mark. Say it in words too
when it matters (a chip beside it).

| Selector | Styles |
|---|---|
| `.ma-usage` | Two columns, each cell one baseline at the top of its line: the label, then the figure at the end; the bar under both. |
| `.ma-usage-label` | Sans 500 at `--ma-size-label` in `--ma-fg-2`. |
| `.ma-usage-figure` | `--ma-mono` at `--ma-size-small`, tabular numbers; its `small` (the total) in `--ma-fg-2`. |
| `.ma-usage > meter` | Full width, half a baseline tall; the bar a third of that, `--ma-rule`; the fill `--ma-b-text`, or `--ma-a-text` past the meter's `high`. |

```html
<div class="ma-usage"><span class="ma-usage-label">Build minutes this month</span>
  <span class="ma-usage-figure">54 <small>of 300</small></span>
  <meter min="0" max="300" high="270" optimum="0" value="54">54 of 300</meter></div>
```

### `.ma-form`

A form on the page's columns. The form is a subgrid: in `.ma-grid` it takes the content columns,
as any child does; in a `.ma-sub` it spans the sub (`grid-column: 1 / -1`); elsewhere give it a
`grid-column`. Its children are placed by three tokens, with no breakpoint of its own:

| Selector | Styles |
|---|---|
| `.ma-form` | `display: grid; grid-template-columns: subgrid`; items aligned to the start; no margin. |
| `.ma-form > label[for]` | `grid-column: var(--ma-form-label)`. Sans 500 at `--ma-size-micro` in `--ma-fg-2`, on the baseline, as `label.ma-label`. At least `--ma-control` half-baselines tall times `--ma-form-beside`, its words centred: beside a control it is level with the control's words; a label that wraps starts level with its control. |
| `.ma-form > *` (everything else) | `grid-column: var(--ma-form-field)`: a control, an `<ma-field>`, a label around a checkbox or radio, a `fieldset`, the actions. |
| `.ma-form > :not(label[for], :last-child)` | Half a baseline below each field. |
| `.ma-form-actions` | The form's buttons: a wrapping row, half a baseline apart vertically and `--ma-r2` across. |

On phones (`--ma-form-label` and `--ma-form-field` both `1 / -1`) each label is above its field,
both across the form. On wide screens the label is at the section edge (`1 / 3`) and the field
starts at the reading edge (`3 / 10`), where `<ma-row>` names start, so a form above a list of rows
shares its edges. The line numbers count the form's own columns, the twelve of a page-wide sub; in
a narrower container, or a page whose reading edge is elsewhere, set the tokens on the form (all
three where labels move between beside and above). Every height is a whole number of half-baselines.

The controls are the browser's, styled by [Controls](#controls) and nothing here: `.ma-form` only
places them. Pair each `label` with its control by `for` and `id`; `<ma-field>` carries its own
label, above its control, in the field columns.

```html
<form class="ma-form">
  <label for="branch">Branch</label><input id="branch" name="branch" required>
  <label for="runner">Runner</label><select id="runner" name="runner"><option>the next free one</option></select>
  <label><input type="checkbox" name="failed"> Only the failed jobs</label>
  <div class="ma-form-actions"><button>Start run</button><button type="reset" class="ma-quiet">Clear</button></div>
</form>
```

A `fieldset` is placed in the field columns, but `.ma-form` does not style its border, legend or
arrangement of choices. Browser defaults can put the form off the half-baseline rhythm. For example,
this app-owned style groups two native radios without changing their shared name or removing their
legend. The options wrap when there is less room; each label remains a full control-height target:

```html
<fieldset class="digest">
  <legend>Digest</legend>
  <div class="digest-options">
    <label><input type="radio" name="digest" value="daily" checked> Daily</label>
    <label><input type="radio" name="digest" value="weekly"> Weekly</label>
  </div>
</fieldset>
```

```css
.digest { border: 0; padding: 0; margin-inline: 0; min-width: 0; }
.digest legend {
  padding: 0;
  font: var(--ma-weight-medium) var(--ma-size-micro) / var(--ma-lh) var(--ma-sans);
  color: var(--ma-fg-2);
}
.digest-options { display: flex; flex-wrap: wrap; gap: var(--ma-h) var(--ma-r3); }
```

Put the fieldset directly in the `.ma-form` and keep the native `legend` and shared radio `name`:
Tab enters the group and arrow keys select an option. This is app CSS, not another ma component or
a reset for every fieldset. Test the actual choices and available width, especially when text or
control size changes; the form's grid placement alone does not guarantee the group's rhythm.

## Rooms

`rooms.css` turns on cross-document view transitions (`@view-transition { navigation: auto; }`).
Leaving a page, it dims (`--ma-dim`) and fades out; the next page fades in from the same dim,
overlapping a little, over `--ma-through` with `--ma-glide`. `core/rooms.js` adds the direction and
moves the title. Browsers without view transitions navigate as usual.

### Attributes

| Attribute | On | Read by | Effect |
|---|---|---|---|
| `data-ma-depth` | `<html>` | `core/rooms.js` | How deep the page is (a number; default 0). Going to a deeper page adds the transition type `deeper`; to a shallower one, `back`; otherwise `across`. |
| `data-ma-title` | the page's title | `core/rooms.js` | The page's title. It is given the `ma-title` transition name only when a door is used, so titles do not move between ordinary pages. |
| `data-ma-door` | an element with `href` | `core/rooms.js` | A door: following its link carries its label into the next page as that page's `data-ma-title`; coming back, the title returns to it. |
| `data-ma-door-label` | inside a door | `core/rooms.js` | The part of the door that carries over. Without it, the whole door does. |
| `data-ma-door-from` | `<html>` | `core/rooms.js` | Set by script on arrival through a door: the page it came from. Not for authors. |
| `data-ma-corridor` | any element | `rooms.css` | Stays in place during a transition (transition name `ma-corridor`, not animated). |
| `data-ma-follow` | any item | `core/rooms.js` | Something you can follow, with its key. See [Core: following](core.md#following). |
| `data-ma-followed` | one item | `rooms.css` | Set by script on the item you followed: draws the marker beside it. |

```html
<html data-ma-depth="1">
<header data-ma-corridor>…</header>
<ma-headline data-ma-title>Runs</ma-headline>
<a data-ma-door href="run.html"><span data-ma-door-label>Run 4812</span> passed</a>
```

### The follow marker

`[data-ma-followed]::after` draws the marker: one baseline (`--ma-lh`) of dots in colour B, from
the page's edge to one dot (`--ma-r1`) short of where a failure's bar hangs, a gutter
(`--ma-g`, else `--ma-gutter`) left of the item. So beside a failed `ma-row`, the row's own bar caps
the dots, and nothing is drawn behind the bar, the state shape or the text. The dots are
`color-mix(in srgb, var(--ma-b-text) 72%, transparent)` (at least 3:1 on the page in both themes),
`--ma-r1` apart across and `--ma-h / 2` apart down, laid from the end nearest the item so a whole
column meets the gap. Leftward it reaches back a margin and a gutter (`--ma-m` and `--ma-g` from
`.ma-grid`, else `--ma-margin` and `--ma-gutter`): from an item on the section edge, to the page's
edge, which is the window's unless the page has a `--ma-measure`. Its transition name is
`ma-follow`. In forced colours the dots are `CanvasText`.

| Selector | Styles |
|---|---|
| `[data-ma-followed]::after` | The marker, absolutely positioned: `top: var(--ma-follow-top, 0px)`, `height: var(--ma-lh)`, `left: calc((var(--ma-m, var(--ma-margin)) + var(--ma-g, var(--ma-gutter))) * -1)`, `right: calc(100% + var(--ma-g, var(--ma-gutter)) + var(--ma-r1))`. |
| `:where([data-ma-followed]:not(ma-row))` | `position: relative`, so the marker is placed against the item. Zero specificity: an item's own position wins. |
| `:where(ma-row)` | `--ma-follow-top: var(--ma-h)`: on a row, the marker sits on the row's middle, where its bar is. |
| `:where([data-ma-followed])` | `--ma-follow-ink`: the dots' colour. |
| `ma-row[conflict][moire="beside"][data-ma-followed]::after` | `display: none`: a row whose conflict moiré fills the same margin keeps the moiré, the more urgent signal; `aria-current` still says it is followed. |

| Custom property | Default | Meaning |
|---|---|---|
| `--ma-follow-top` | `0px`; `var(--ma-h)` on `ma-row` | How far below the item's top the marker starts: its first line. Keep it a whole number of `--ma-h`. |
| `--ma-follow-ink` | `color-mix(in srgb, var(--ma-b-text) 72%, transparent)` | The dots' colour. Keep it at 3:1 or more on the page. |

The marker is only as wide as the margin less one dot: on a phone at ma's default scale, about one
and a half dot columns. It lives in the margin by design; a page that wants more of it widens
`--ma-margin`.

`rooms.css` is a document stylesheet, so it draws the marker only on items in the document's own
tree, not inside a component's shadow root. Keep followable items in light DOM (slotted content
is), or adopt these rules into the shadow root and call `follow(this.renderRoot)` after it renders.

The item's `::after` is the marker's, so an item that draws its own `::after` needs an element
inside it, or around it, to carry `data-ma-follow` instead.

```html
<ma-row state="failed" href="run.html?id=4182" data-ma-door data-ma-follow="4182">
  <span slot="id" data-ma-door-label>#4182</span>feat/invoice-currency
</ma-row>
```

### View transition rules

| Selector | Animation |
|---|---|
| `::view-transition-old(root)` | `ma-leave`, over 55% of `--ma-through`. |
| `::view-transition-new(root)` | `ma-enter`, over 60% of `--ma-through`, starting at 40%. |
| `html:active-view-transition-type(deeper)::view-transition-new(root)` | `ma-enter-deeper`: rises half a baseline as it enters. |
| `html:active-view-transition-type(back)::view-transition-new(root)` | `ma-enter-back`: comes down half a baseline as it enters. |
| `::view-transition-group(ma-title)` | Moves over `--ma-through` with `--ma-glide`. |
| `::view-transition-old(ma-title)`, `::view-transition-new(ma-title)` | Full height, `object-fit: contain`. |
| `::view-transition-group(ma-corridor)`, `::view-transition-new(ma-corridor)` | Not animated. |
| `::view-transition-old(ma-corridor)` | Hidden. |
| `::view-transition-group(ma-follow)` | Moves over `--ma-through` with `--ma-productive-spatial`, so the marker arrives as the room does and never overshoots. With a marker in only one of the two rooms, it fades with the room. Under reduced motion it is simply there. |

## Keyframes

| Name | File | Movement |
|---|---|---|
| `ma-jolt` | `controls.css` | A sideways shake that dies away: -4px, 3px, -2px, 1px. |
| `ma-leave` | `rooms.css` | To `--ma-dim` and transparent. |
| `ma-enter` | `rooms.css` | From `--ma-dim` and transparent. |
| `ma-enter-deeper` | `rooms.css` | As `ma-enter`, from half a baseline lower. |
| `ma-enter-back` | `rooms.css` | As `ma-enter`, from half a baseline higher. |

## Attribute index

| Attribute | Values | Styled on |
|---|---|---|
| `data-tone` | `problem`, `live`, `info` | `.ma-card`, `.ma-chip`, `.ma-callout`, `.ma-banner`, `.ma-stat`; `problem` only on `.ma-count` |
| `data-shape` | `circle`, `arc`, `ring`, `triangle`, `check`, other | `.ma-chip` |
| `data-ma-structure` | present | any ancestor of `.ma-grid` |
| `data-ma-break` | present | any element, under `data-ma-structure` |
| `data-ma-pair` | `b` | any element ([Tokens](tokens.md#data-ma-pair)) |
| `data-ma-corridor` | present | any element (`rooms.css`) |
| `data-ma-depth`, `data-ma-title`, `data-ma-door`, `data-ma-door-label`, `data-ma-door-from`, `data-ma-follow` | see [Rooms](#attributes) | read by `core/rooms.js`, not by CSS |
| `data-ma-followed` | present | any element (`rooms.css`): the follow marker |
| `aria-invalid` | `true` | `input`, `select`, `textarea` |
| `aria-current` | any | `nav.ma-nav a` |
| `aria-pressed`, `aria-checked` | `true` | `button.ma-filter` |
| `open` | present | `dialog.ma-sheet`, `details.ma-details` |
