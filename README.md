# ma

A design system for Lit, built foundation first: one proportional scale, one baseline, one
12-column grid, and motion that means something. Components stand on that foundation; there is no
limit on how many, and every one is tested against it.

## What is here

- `src/ma.css` — everything global, as cascade layers: fonts, tokens, base, layout. Import it once per page.
- `src/fonts/` — Fraunces and Instrument Sans, self-hosted Latin subsets (~160 KB, SIL OFL); `scripts/fonts.sh` rebuilds them.
- `src/styles/tokens.css` — the scale (phi steps), the baseline and its half (`--ma-h`), the
  three voices (serif, sans, system mono), colour roles, surfaces and motion. Reduced motion is
  handled here and nowhere else.
- `src/styles/controls.css` — the browser's own controls on the baseline, no new elements: buttons
  (filled, `.ma-quiet`, `.ma-link`), text inputs, selects, textareas, checkboxes,
  radios and radio cards (`label.ma-choice`), `label.ma-label`, refusal via `aria-invalid` and
  `.ma-jolt`. Native form behaviour, accessibility and ids stay; app CSS always wins.
- `src/styles/parts.css` — what pages draw again and again, as classes: the sheet (a native
  `<dialog class="ma-sheet">`: bottom sheet on phones, 480 px panel on wide screens, placed by
  `--ma-sheet-*` tokens); cards (ruled sections, tinted only for problems), quotes (`.ma-quote`), facts
  (`dl.ma-facts`, label and value lines, `.ma-exact` for a value the machine reports exactly), chips (a
  word and a shape), callouts and banners, the place nav with counts (bottom bar on phones),
  `details.ma-details`, stats and filters. The docs' parts room and Storybook show them.
- `src/styles/layout.css` — `.ma-grid` and `.ma-sub` (subgrid). `<html data-ma-structure>` draws the
  columns and baselines.
- `src/core/` — behaviour shared by components:
  - `settle.ts` — `SettleController`: unsettled things sit apart, settled things come together, refusals jolt.
  - `dwell.ts` — `Dwell` / `DwellController`: going "inside" needs you to settle (centred, still, cursor over).
  - `rooms.ts` (+ `styles/rooms.css`) — moving between pages as between rooms: the threshold dim,
    direction by `data-ma-depth`, doors (`data-ma-door`) that carry into the next page's
    `data-ma-title`. `transition()` does the same inside a single-page app.
- `src/components/`:
  - `<ma-button>`, `<ma-field>` — act on it; a field refuses with a jolt and says why.
  - `<ma-status>` — state as a shape (circle, triangle, turning arc, ring).
  - `<ma-row>` — a list item on the page's own columns; progress, conflict (moiré), failure in the gutter, doors.
  - `<ma-meta>` — the compression band before an open headline.
  - `<ma-headline>` — display heading on whole baselines, with the page's one break and one organic moment.
  - `<ma-mix>` (display type as two colour layers), `<ma-mark>` (hand-drawn highlighter).
  - `<ma-ref>` + `<ma-note>` — a reference and its side note, lit together.
  - `<ma-moire>` — conflict, as two drifting dot screens.
- `docs/` — the docs site, built as rooms from ma itself: home, reading, runs (and a run), configure
  (change the scale, grid and colour live), marks. It runs from any static server: an import map
  points at `node_modules`, so no build step.

## Configure, compose, extend

**Configure with tokens.** Every value is a custom property, overridable on `:root` or on any
element (applying to that subtree):

- Scale: `--ma-unit` and `--ma-ratio` make the whole series (`--ma-r1`…`--ma-r7`, `--ma-b2`…`--ma-b6`)
  and the baseline (`--ma-lh`, `--ma-h`). On part of a page, add the `ma-scale` class where you
  change them, so the series is recomputed there.
- Grid: `--ma-columns`, `--ma-margin`, `--ma-gutter`.
- Controls: `--ma-control`, how many half-baselines a control is tall: 3, or 4 where the pointer
  is a finger (`pointer: coarse`), which keeps touch targets above 44 px on the baseline.
- Colour roles: `--ma-a`, `--ma-b` (each with `-ink` for text on light and `-light` for dark),
  `--ma-live`. Surfaces: `--ma-bg`, `--ma-fg`, `--ma-fg-2`, `--ma-rule`, `--ma-raised`. The page
  follows the system's light or dark setting; `.ma-light` or `.ma-dark` forces one, on the page or
  any part of it.
- Motion: `--ma-t1`…`--ma-t4`, `--ma-through`, `--ma-spin`, `--ma-drift`, `--ma-dwell`, `--ma-leave`,
  the curves `--ma-settle` and `--ma-glide`.
- Placement and size: components have no breakpoints of their own; they read tokens such as
  `--ma-row-main` or `--ma-display-1-size`. The one breakpoint is in `tokens.css`; change layout
  by setting these tokens, globally or on a container.

Each component lists the tokens it reads (`@cssprop`), its parts (`@csspart`) and slots in its
source.

**Compose.** Components are made to nest (`<ma-headline><ma-mix><ma-mark>`), rows lay themselves
on any subgrid container, and the behaviour is in controllers you can use in your own components:
`SettleController`, `DwellController`, rooms (`transition()`, doors), plus the `base` style
fragment from `core/shared.js`.

**Extend.** Classes and registration are separate:

```js
import { MaButton } from 'ma/components/ma-button.js';
import { define } from 'ma/core/define.js';
class LoudButton extends MaButton {
  static styles = [...MaButton.styles, css`button { text-transform: uppercase; }`];
}
define('my-loud-button', LoudButton);
```

`import 'ma/elements/ma-button.js'` registers the default tag; `ma/elements/all.js` registers them
all. `define()` skips a tag that is already taken, and accepts a registry.

## What belongs in ma

ma holds the system: tokens, the browser's controls, and parts any app draws again and again. A part
shaped by one app (its decision cards, its own wording, its domain's states) lives in that app, built
from ma's tokens and parts, and comes into ma only once a second use shows what is general about it,
renamed and described in plain terms. Examples, docs and stories use neutral content (a CI service's
runs), not any one app's.

## Rules every component keeps

1. Heights are whole numbers of half-baselines; edges sit on columns (tests check both).
2. Components declare state; shared controllers decide how it moves.
3. Durations come from tokens only.
4. Organic touches (grain, uneven colour, the hand-drawn stroke) appear once per page, at the thing
   that matters most.

## Reviewing a design

`skills/ma-design-review/SKILL.md` is the bar every screen built on ma clears: the principles, how
to check each, the failure modes seen so far, and the review's output. Copy the directory into a
project's `.claude/skills/` to give its sessions the skill.

## Develop

ma's sources are TypeScript. `npm run build` compiles them to JavaScript with their types in
`dist/`, which is what apps import and what the docs load, so an app needs no TypeScript of its own.

```sh
npm install
npm run typecheck   # type checks the sources, tests and stories
npm run build       # src/ to dist/: JavaScript and .d.ts types, for apps and the docs
npm test            # web-test-runner in headless Chrome (CHROME_PATH to choose the binary)
npm run serve       # builds, then docs/ with live reload
```

## See every part in its states (Storybook)

`storybook/` shows each component and part in its states, in both themes, at phone and desktop
widths, for people to look at and for design reviews to screenshot. The toolbar switches the theme,
touch size (`--ma-control` 4) and the structure overlay (columns and baselines). It has its own
`package.json`, so ma's own install, tests and CI don't need it.

```sh
cd storybook
npm install
npm run storybook   # http://localhost:6006
npm run build       # a static copy in storybook/dist
```

A new part or a new state gets a story in `storybook/stories/`.

## The site

https://ma.prol.etari.at is ma's homepage, its docs and its Storybook, built by `npm run site` and
put live from main: see [deploy/site/README.md](deploy/site/README.md).
