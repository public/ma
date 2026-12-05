# Tokens

This page lists every custom property ma defines or reads: its name, its default value as written
in `src/styles/tokens.css` (with the light and dark values where they differ), and what it controls.
It also lists the media conditions and classes that change token values. To change a token, see
[Configure tokens](../how-to/configure-tokens.md). For why the scale, voices, colours and motion are
as they are, see [Foundation](../explanation/foundation.md),
[Voices and colour](../explanation/voices-and-colour.md) and [Motion](../explanation/motion.md).

All tokens are declared in the `ma.tokens` cascade layer. Every one can be set on `:root` or on any
element, and then applies to that element's subtree.

```html
<section style="--ma-columns: 8">…</section>
```

## Scale and baseline

Two tokens make the whole scale. The series and the baseline are computed from them.

| Token | Default | Controls |
|---|---|---|
| `--ma-unit` | `1rem` | The base step of the scale (`--ma-r3`). |
| `--ma-ratio` | `1.618` | The ratio between neighbouring steps. |

The series. Red steps (`r`) are powers of the ratio times the unit; blue steps (`b`) are double a red
step. The rem values are those at the default unit and ratio, rounded.

| Token | Default (as written) | At the defaults |
|---|---|---|
| `--ma-r1` | `calc(var(--ma-unit) * pow(var(--ma-ratio), -2))` | 0.382rem |
| `--ma-r2` | `calc(var(--ma-unit) / var(--ma-ratio))` | 0.618rem |
| `--ma-r3` | `var(--ma-unit)` | 1rem |
| `--ma-r4` | `calc(var(--ma-unit) * var(--ma-ratio))` | 1.618rem |
| `--ma-r5` | `calc(var(--ma-unit) * pow(var(--ma-ratio), 2))` | 2.618rem |
| `--ma-r6` | `calc(var(--ma-unit) * pow(var(--ma-ratio), 3))` | 4.236rem |
| `--ma-r7` | `calc(var(--ma-unit) * pow(var(--ma-ratio), 4))` | 6.854rem |
| `--ma-b2` | `calc(var(--ma-r1) * 2)` | 0.764rem |
| `--ma-b3` | `calc(var(--ma-r2) * 2)` | 1.236rem |
| `--ma-b4` | `calc(var(--ma-r3) * 2)` | 2rem |
| `--ma-b5` | `calc(var(--ma-r4) * 2)` | 3.236rem |
| `--ma-b6` | `calc(var(--ma-r5) * 2)` | 5.236rem |

The baseline.

| Token | Default | Controls |
|---|---|---|
| `--ma-lh` | `var(--ma-r4)` | The baseline: the line height of body text (1.618rem at the defaults). |
| `--ma-h` | `calc(var(--ma-lh) / 2)` | The half-baseline, the vertical unit. Line heights, gaps, paddings and control heights are whole numbers of it. |

### `.ma-scale`

The series and the baseline are declared on `:root, .ma-scale`. A custom property is computed where
it is declared, so a different `--ma-unit` or `--ma-ratio` on part of a page takes effect only where
the element also has the class `ma-scale`. `.ma-scale` redeclares `--ma-r1` to `--ma-r7`,
`--ma-b2` to `--ma-b6`, `--ma-lh` and `--ma-h`. Tokens that `:root` sets from those
(`--ma-margin`, `--ma-gutter`, `--ma-chip`, `--ma-display-*-size`, `--ma-sheet-radius`) are not
redeclared there and keep their `:root` values.

```html
<section class="ma-scale" style="--ma-ratio: 1.5">…</section>
```

## Grid

| Token | Default | Wide (min-width: 56rem) | Controls |
|---|---|---|---|
| `--ma-columns` | `12` | | Number of columns in `.ma-grid`. |
| `--ma-margin` | `var(--ma-r3)` | `var(--ma-r5)` | Width of the outer margin columns of `.ma-grid`. |
| `--ma-gutter` | `var(--ma-r2)` | `var(--ma-r4)` | Gap between columns of `.ma-grid`; also the column gap of `.ma-stats`. |
| `--ma-measure` | `none` | | Maximum width of `.ma-grid`. `none`: the window's width. When it stops growing, the grid is centred. |

## Controls

| Token | Default | Coarse pointer | Controls |
|---|---|---|---|
| `--ma-control` | `3` | `4` | Height of a control in half-baselines (`calc(var(--ma-h) * var(--ma-control))`): buttons, text inputs, selects, the line of a checkbox or radio, `label.ma-choice`, nav links, `<ma-button>`, `<ma-field>`. |
| `--ma-chip` | `var(--ma-lh)` | `calc(var(--ma-h) * 4)` | Height of `button.ma-filter`. |

## Voices

The three font stacks. Fraunces and Instrument Sans are self-hosted by `src/styles/fonts.css` (see
[CSS: fonts](css.md#fonts)).

| Token | Default | Voice |
|---|---|---|
| `--ma-serif` | `Fraunces, Georgia, serif` | A person wrote this. Body text, `.ma-quote`, `<ma-headline>`. |
| `--ma-sans` | `"Instrument Sans", system-ui, sans-serif` | You operate this. Controls, labels, parts. |
| `--ma-mono` | `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` | The machine reports this. Inputs, counts, figures, `.ma-exact`, `.ma-meta-line`. |

## Colour roles

Colour A needs you, colour B informs, live means running. Each role has a base colour, an `-ink`
form for text and marks on a light surface, and (for A and B) a `-light` form for a dark surface.
The surface tokens `--ma-a-text`, `--ma-b-text` and `--ma-live-text` pick the right form for the
current surface (see [Surfaces](#surfaces)).

| Token | Default | Pair `b` | Controls |
|---|---|---|---|
| `--ma-a` | `#ff48b0` | `#ff6c2f` | Colour A: problems, refusals, the focus ring on light. |
| `--ma-a-ink` | `#c2006f` | `#a8380a` | Colour A for text and marks on light. |
| `--ma-a-light` | `#ff7cc8` | `#ff9a66` | Colour A for text and marks on dark. |
| `--ma-b` | `#0078bf` | `#00838a` | Colour B: information, links, passed. |
| `--ma-b-ink` | `#005f99` | `#006a70` | Colour B for text and marks on light. |
| `--ma-b-light` | `#5cb8ff` | `#4fd1c5` | Colour B for text and marks on dark. |
| `--ma-live` | `#ffd23f` | | Live: running. |
| `--ma-live-ink` | `#8a6200` | | Live for text and marks on light. |

### `data-ma-pair`

`[data-ma-pair="b"]` on any element sets the "Pair `b`" values above for its subtree. `b` is the only
pair defined. It does not change the live colours.

```html
<html data-ma-pair="b">
```

## Surfaces

The page follows the system's light or dark setting (`prefers-color-scheme`). The class `ma-light`
or `ma-dark` forces one, on the page or on any part of it; `base.css` also sets `background` and
`color` on those elements. Light values are declared on `:root, .ma-light`; dark values on
`.ma-dark` and, under `prefers-color-scheme: dark`, on `:root:not(.ma-light)`.

| Token | Light | Dark | Controls |
|---|---|---|---|
| `--ma-bg` | `#fafaf7` | `#121217` | Page background. |
| `--ma-fg` | `#1d1b36` | `#e9e6dd` | Main text. |
| `--ma-fg-2` | `#5a566b` | `#9a98a6` | Secondary text: labels, notes, meta. |
| `--ma-rule` | `#dedde3` | `#2c2c36` | Rules and control outlines. |
| `--ma-raised` | `#f0efea` | `#1b1b22` | Raised surfaces: input fills, hovered rows, a chosen `label.ma-choice`. |
| `--ma-act-bg` | `var(--ma-fg)` | `var(--ma-fg)` | Filled button background. |
| `--ma-act-fg` | `var(--ma-bg)` | `var(--ma-bg)` | Filled button text. |
| `--ma-act-hover` | `var(--ma-a-text)` | `var(--ma-live)` | Filled button background on hover. |
| `--ma-a-text` | `var(--ma-a-ink)` | `var(--ma-a-light)` | Colour A for text and marks on the current surface. |
| `--ma-b-text` | `var(--ma-b-ink)` | `var(--ma-b-light)` | Colour B for text and marks on the current surface. |
| `--ma-live-text` | `var(--ma-live-ink)` | `var(--ma-live)` | Live for text and marks on the current surface. |
| `--ma-focus` | `var(--ma-a)` | `var(--ma-a-light)` | Focus ring colour. |
| `--ma-mix-layers` | `block` | `none` | `display` of the two colour layers in `<ma-mix>`: shown on light, hidden on dark. |
| `--ma-mix-src` | `transparent` | `currentColor` | Colour of the source text in `<ma-mix>`: hidden under the layers on light, plain text on dark. |
| `--ma-mark-blend` | `multiply` | `normal` | `mix-blend-mode` of the hand-drawn stroke (`<ma-mark>`, the progress stroke of `<ma-row mark>`). |
| `--ma-mark-opacity` | `1` | `.38` | Opacity of the progress stroke of `<ma-row mark>`. |

Each surface block also sets `color-scheme` (`light` or `dark`), so the browser's own controls and
scrollbars match.

```html
<aside class="ma-dark">…</aside>
```

## Motion

| Token | Default | Reduced motion | Controls |
|---|---|---|---|
| `--ma-settle` | `cubic-bezier(.34, 1.32, .5, 1)` | | Curve for things coming to rest: the jolt, `<ma-mix>` layers. |
| `--ma-glide` | `cubic-bezier(.22, .68, .16, 1)` | | Curve for movement and colour changes: buttons, the sheet, rooms. |
| `--ma-t1` | `.236s` | `1ms` | Shortest duration: a button's press. |
| `--ma-t2` | `.382s` | `1ms` | Hover, focus and state changes. |
| `--ma-t3` | `.618s` | `1ms` | The sheet and its backdrop, `<ma-mix>` layers. |
| `--ma-t4` | `1s` | `1ms` | The jolt (`.ma-jolt`, `<ma-field>`). |
| `--ma-through` | `.7s` | `1ms` | Moving between rooms (`rooms.css`). |
| `--ma-dim` | `brightness(.72) saturate(.85)` | | `filter` on a room as it leaves and as the next one enters. |
| `--ma-spin` | `1.2s` | `0s` | One turn of the running indicator (`<ma-status state="running">`). |
| `--ma-drift` | `24s` | `0s` | One sweep of `<ma-moire>`, there and back. |
| `--ma-dwell` | `.5s` | | How long scrolling must stop before `Dwell` counts an element as inside. |
| `--ma-leave` | `.3s` | | How long `Dwell` waits before counting an element as left. |

Under `prefers-reduced-motion: reduce`, `:root` sets `--ma-t1` to `--ma-t4` and `--ma-through` to
`1ms`, and `--ma-spin` and `--ma-drift` to `0s`, which stops anything that loops. The curves,
`--ma-dim`, `--ma-dwell` and `--ma-leave` do not change. This is the only place ma handles reduced
motion.

## Placement and size

Components have no breakpoints of their own; they read these tokens.

| Token | Default | Wide (min-width: 56rem) | Read by | Controls |
|---|---|---|---|---|
| `--ma-display-1-size` | `var(--ma-r5)` | `var(--ma-r7)` | `<ma-headline>` | Font size of a size 1 headline. |
| `--ma-display-1-lines` | `2` | `4` | `<ma-headline>` | Line height of a size 1 headline, in baselines. |
| `--ma-display-2-size` | `var(--ma-r5)` | `var(--ma-r6)` | `<ma-headline size="2">` | Font size of a size 2 headline. |
| `--ma-display-2-lines` | `2` | `3` | `<ma-headline size="2">` | Line height of a size 2 headline, in baselines. |
| `--ma-break-column` | `auto` | `2 / 12` | `<ma-headline break>` | `grid-column` of a headline with `break`. |
| `--ma-row-id` | `2 / 4` | `2 / 3` | `<ma-row>` | `grid-column` of the id slot. |
| `--ma-row-main` | `4 / 10` | `3 / 10` | `<ma-row>` | `grid-column` of the name, the sub line and the progress stroke. |
| `--ma-row-end` | `10 / 13` | | `<ma-row>` | `grid-column` of the end slot. |
| `--ma-row-wide` | `4 / -1` | `3 / -1` | `<ma-row>` | `grid-column` of the conflict line. |

## Sheet

Read by `dialog.ma-sheet` (see [CSS: the sheet](css.md#the-sheet)).

| Token | Default | Wide (min-width: 56rem) | Controls |
|---|---|---|---|
| `--ma-sheet-inset` | `auto 0 0 0` | `0 calc(100% - 100vw) 0 auto` | `inset` of the sheet: along the bottom, or along the right edge out over the scrollbar's gutter. |
| `--ma-sheet-width` | `100%` | `480px` | Width. |
| `--ma-sheet-height` | `auto` | `100dvh` | Height. |
| `--ma-sheet-max-height` | `85dvh` | `100dvh` | Maximum height. |
| `--ma-sheet-radius` | `var(--ma-r4) var(--ma-r4) 0 0` | `0` | `border-radius`. |
| `--ma-sheet-from` | `0 100%` | `100% 0` | `translate` it opens from: below, or from the right. |
| `--ma-sheet-handle` | `block` | `none` | `display` of the grab handle. |

## Place nav

Read by `nav.ma-nav` (see [CSS: place nav](css.md#place-nav)).

| Token | Default | Wide (min-width: 56rem) | Controls |
|---|---|---|---|
| `--ma-nav-position` | `fixed` | `static` | `position`: a bar fixed to the bottom, or in the flow. |
| `--ma-nav-inset` | `auto 0 0 0` | `auto` | `inset`. |
| `--ma-nav-justify` | `space-around` | `flex-start` | `justify-content` of the links. |

## Component tokens

Tokens read only by components, with no value in `tokens.css`. The default is the component's own.

| Token | Default | Read by | Controls |
|---|---|---|---|
| `--ma-moire-angle` | `60` (degrees) | `<ma-moire>` | Direction of the diagonal edge. |
| `--ma-moire-reach` | `2.5` (container widths) | `<ma-moire>` | How far away the turning centre is. |

Which tokens each component and shared module reads. The `@cssprop` column lists the tokens the
component's source documents with `@cssprop`; the others it reads without documenting.

| Component or module | `@cssprop` | Also reads |
|---|---|---|
| `<ma-button>` | `--ma-control` | `--ma-h`, `--ma-r2`, `--ma-r4`, `--ma-sans`, `--ma-act-bg`, `--ma-act-fg`, `--ma-act-hover`, `--ma-fg`, `--ma-b`, `--ma-t1`, `--ma-t2`, `--ma-glide` |
| `<ma-field>` | | `--ma-control`, `--ma-h`, `--ma-lh`, `--ma-r3`, `--ma-sans`, `--ma-mono`, `--ma-fg`, `--ma-fg-2`, `--ma-raised`, `--ma-rule`, `--ma-a-text`, `--ma-t2`, `--ma-t4`, `--ma-glide`, `--ma-settle` |
| `<ma-headline>` | `--ma-display-1-size`, `--ma-display-1-lines`, `--ma-display-2-size`, `--ma-display-2-lines`, `--ma-break-column` | `--ma-lh`, `--ma-serif` |
| `<ma-mark>` | | `--ma-a` (read once by script to draw the stroke; fallback `#ff48b0`; call `paint()` after it changes), `--ma-mark-blend` (fallback `multiply`) |
| `<ma-meta>` | | `--ma-h`, `--ma-lh`, `--ma-r3`, `--ma-mono`, `--ma-fg-2`, `--ma-rule` |
| `<ma-mix>` | | `--ma-a`, `--ma-b`, `--ma-mix-layers`, `--ma-mix-src`, `--ma-t3`, `--ma-settle`, `--ma-off` |
| `<ma-moire>` | `--ma-moire-angle`, `--ma-moire-reach` | `--ma-drift`, `--ma-live`, `--ma-a-light` |
| `<ma-ref>`, `<ma-note>` | | `--ma-lh`, `--ma-r2`, `--ma-r3`, `--ma-sans`, `--ma-fg`, `--ma-fg-2`, `--ma-b`, `--ma-b-text`, `--ma-focus`, `--ma-t2`, `--ma-glide` |
| `<ma-row>` | `--ma-row-id`, `--ma-row-main`, `--ma-row-end`, `--ma-row-wide` | `--ma-h`, `--ma-lh`, `--ma-r4`, `--ma-sans`, `--ma-mono`, `--ma-fg`, `--ma-fg-2`, `--ma-raised`, `--ma-rule`, `--ma-a-text`, `--ma-live`, `--ma-live-text`, `--ma-mark-blend`, `--ma-mark-opacity`, `--ma-t2`, `--ma-glide`, `--ma-g` (fallback `--ma-r4`) |
| `<ma-status>` | | `--ma-spin`, `--ma-fg-2`, `--ma-a-text`, `--ma-b-text`, `--ma-live`, `--ma-live-text` |
| `base` fragment (`core/shared.js`) | | `--ma-r1`, `--ma-r3`, `--ma-focus` |
| `Dwell` (`core/dwell.js`) | | `--ma-dwell` (fallback 500ms), `--ma-leave` (fallback 300ms) |

## Internal properties

Set and read inside ma. They are not configuration; overriding them is not supported.

| Property | Set by | Read by | Holds |
|---|---|---|---|
| `--ma-m` | `.ma-grid` (`var(--ma-margin)`) | `.ma-grid`, the structure overlay | The grid's margin. |
| `--ma-g` | `.ma-grid` (`var(--ma-gutter)`) | `.ma-grid`, the structure overlay, `<ma-row>` | The grid's gutter. |
| `--ma-tone` | `.ma-stat[data-tone]` | `.ma-stat` | The tone's text colour (`--ma-a-text`, `--ma-live-text` or `--ma-b-text`). |
| `--ma-off` | `<ma-mix>` (`0px`; `3px` with `unsettled`), `SettleController` | `<ma-mix>` | How far apart the two colour layers sit. |
| `--p` | `<ma-row>` (from `progress`) | `<ma-row>` | Progress as a fraction from 0 to 1. |
| `--grain` | `<ma-headline>` (from `organic`) | `<ma-headline>` | The grain image, or `none`. |
| `--l`, `--r`, `--b` | `<ma-mark>` | `<ma-mark>` | The stroke's left end, right end and body images. |

## Media conditions

| Condition | Where | Changes |
|---|---|---|
| `min-width: 56rem` | `tokens.css` | The one breakpoint for tokens: `--ma-margin`, `--ma-gutter`, `--ma-display-*`, `--ma-break-column`, `--ma-row-id`, `--ma-row-main`, `--ma-row-wide`, `--ma-sheet-*`, `--ma-nav-*` (see the Wide columns above). |
| `min-width: 64rem` | `base.css` | `html { font-size: 112.5% }`: every rem-based value, and so the whole scale, grows by an eighth. |
| `pointer: coarse` | `tokens.css` | `--ma-control: 4`, `--ma-chip: calc(var(--ma-h) * 4)`. |
| `prefers-color-scheme: dark` | `tokens.css` | Dark surface values on `:root:not(.ma-light)`. |
| `prefers-reduced-motion: reduce` | `tokens.css` | Durations to `1ms`; `--ma-spin` and `--ma-drift` to `0s`. |

The breakpoint and pointer rules set values on `:root` only; setting the same tokens on an element
overrides them for its subtree.
