# ma

A design system for Lit, built foundation first: one proportional scale, one baseline, one
12-column grid, and motion that means something. Components stand on that foundation; there is no
limit on how many, and every one is tested against it.

## What is here

- `src/ma.css` — everything global, as cascade layers: tokens, base, layout. Import it once per page.
- `src/styles/tokens.css` — the scale (phi steps), the baseline and its half (`--ma-h`), the
  three voices (serif, sans, system mono), colour roles, surfaces and motion. Reduced motion is
  handled here and nowhere else.
- `src/styles/layout.css` — `.ma-grid` and `.ma-sub` (subgrid). `<html data-ma-structure>` draws the
  columns and baselines.
- `src/core/` — behaviour shared by components (Lit reactive controllers). `SettleController`:
  unsettled things sit apart, settled things come together, refusals jolt.
- `src/components/` — components. So far: `<ma-button>`.

## Rules every component keeps

1. Heights are whole numbers of half-baselines; edges sit on columns (tests check both).
2. Components declare state; shared controllers decide how it moves.
3. Durations come from tokens only.
4. Organic touches (grain, uneven colour, the hand-drawn stroke) appear once per page, at the thing
   that matters most.

## Develop

```sh
npm install
npm test        # web-test-runner in headless Chrome (CHROME_PATH to choose the binary)
npm run serve   # docs/ with live reload
```
