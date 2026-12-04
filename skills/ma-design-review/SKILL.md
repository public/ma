---
name: ma-design-review
description: Use when you design, build or review any interface on ma, or one meant to be on ma (a page, a view, a component, a form, a restyle of an existing app such as the wicket console), before you show it to anyone or merge it. It anchors the design in ma's principles: one grid and baseline, a job for every mark, the motion grammar, three voices, colour by role, rationed organic moments, rooms. It has the checklist, how to check each item, the failure modes seen so far, and the review's output format.
---

# Reviewing a design against ma

ma is Alex's design system for Lit (repo `ma` on the forge). This skill is the bar every screen built
on it must clear. Run it on your own work before you show it. A screen that "uses ma's colours and
fonts" but keeps its own skeleton is **not** on ma; that is the most common failure (see the end).

## Principles

1. **Remove before adding.** Answer a problem by deleting something or changing a value, before
   inventing a mechanism. A review that ends with more parts than it started with needs a reason
   for each.
2. **Every mark has a job.** Every colour, texture, shape, line, motion and gap must say what it
   tells the user. If it can't, it goes. No decoration, no "flair" without a purpose.
3. **One grid, one baseline.**
   - Everything sits on `.ma-grid` (12 columns) and subgrids of it (`.ma-sub`, which works through
     shadow roots).
   - Left edges: column 1 for section-level things, column 4 for reading text. No third edge.
   - Every height, gap, padding and line height is a whole number of `--ma-h` (half a baseline).
     Quarter steps, 1.5-step paddings, and fixed px heights (44px) are off the unit. Touch size
     comes from `--ma-control` (4 half-baselines on a coarse pointer), not a px minimum.
   - The scale is the phi series (`--ma-r1`…`--ma-r7`, `--ma-b2`…`--ma-b6`). No other sizes.
4. **Breaks are deliberate and rare.** Something leaves the grid only because it is the thing to
   see: a page's headline hanging to column 1, a failure's mark in the gutter, a risky request's
   mark. Breaks only read as breaks when everything else is strictly on the grid.
5. **Edges imply scale.** Patterns and textures stop at a deliberate, slightly off-grid edge rather
   than filling their box, so they read as a glimpse of something larger. An infinite pattern has
   no scale.
6. **Hard structure, rare organic moments.** The structure is precise (grid, flat colour, mono,
   squircles). Organic touches (the hand-drawn stroke, uneven colour coverage, grain) appear once
   per page, at the thing that matters most, framed by the structure. A window in a concrete wall.
7. **No islands.** Content sits on the page in ruled sections, not in floating rounded boxes with
   shadows. Only a panel inside a section, or something genuinely over the page (a sheet), gets a
   surface of its own. Only problems are tinted.
8. **Three voices.** Fraunces for what a person or an agent wrote (headlines of reading pages,
   quotes, an agent's reason). Instrument Sans for the interface. The system monospace for what the
   machine reports (ids, hashes, timings, counts, exact requests).
9. **Colour by role, never alone.** Colour A: needs you, or a problem. Colour B: information,
   settled. Live yellow: running, or wider than asked. Every colour comes with a word, and a state
   with a shape: squircle = act on it, circle = settled, triangle = a problem, arc = still happening.
   Text at least 4.5:1 on what it sits on (5.2:1 where the app promises it), tints included.
10. **Motion only on events, and it means something.**
    - Unsettled things sit apart; settled things come together (`ma-mix`, `SettleController`).
    - A refusal jolts once and says why.
    - Two things in conflict: moiré, moving only while the conflict lasts.
    - Going inside something needs dwell (centred, still, and the cursor over it), never scroll
      position alone. What you leave behind is dimmed, not darkened.
    - Moving between places is moving between rooms: the corridor stays put, the room you leave
      dims, the next comes up out of the dim; deeper rises, back settles; a door's label becomes the
      next room's title. Cross-document view transitions for separate pages; `transition()` (same
      document) for a single-page app on navigation only, never on a data refresh.
    - Durations come from tokens only; reduced motion is handled in `tokens.css` and nowhere else.
11. **Overprint only on display type**, 1.618rem and up, on light surfaces. Small text is solid.
12. **No metaphors.** Don't explain the design as print, optics, paper or film. Describe behaviour.
13. **Configurable, composable, extendable.** Values are tokens; layout changes come from tokens
    (no breakpoints inside components); native controls stay native (ids, forms, accessibility);
    app CSS can always override ma (layers, zero specificity).

## How to check

Do all of these on the real screen, not on the code alone.

1. **Structure overlay.** Add `data-ma-structure` to `<html>` and screenshot. Every left edge is on
   column 1 or 4; every text line sits on a baseline; every break is outlined and intended.
2. **Rhythm in tests.** Each component or part has a test that its height is a whole number of
   half-baselines (`test/rhythm.js` in ma: `onRhythm(el)`), at `--ma-control` 3 and 4.
3. **Screens.** Phone (390 px) and desktop (1440 px), light and dark, with scrollbars visible (a
   scrollbar that comes and goes shifts the page; headless shots with hidden scrollbars miss it).
   No sideways scroll, no console errors, no CSP violation.
4. **The purpose pass.** For each mark on the screen, say its job in one line. Delete what has none.
5. **The island pass.** Count borders, radii and shadows. Each must be a panel, a control, or
   something over the page. The rest go.
6. **Contrast.** Compute text on every surface it sits on, tints included, in both themes.
7. **Motion.** List every animation and the event that starts it. None start on load or on a
   timer unless something is really happening; loops only while it is.
8. **Controls.** One control style per job. Filters are chips one baseline tall, selected =
   filled; counts in mono after the word, not badges. Segmented choices are the same chips, not a
   bordered strip.

## Failure modes seen so far

- **Repaint, not rebuild.** An app's own class names given ma's tokens: it looks a bit like ma but
  keeps its own grid, cards, spacing and buttons. The fix is in the templates: ma's grid and parts,
  and the old CSS deleted. Measure it: the app's stylesheet should get shorter.
- **Tiles that stretch.** A row of stat tiles where one long message makes every tile tall. Tiles
  align to the top and keep their own height; the long text stays (it is the next step), the tile
  doesn't grow its siblings.
- **Mixed control styles.** A segmented strip next to big outlined buttons next to badges, three
  heights in one form.
- **Pills and badges.** Fully rounded pills and count badges. Use squircles (`corner-shape`) and
  mono counts.
- **A class doing two jobs.** Removing the card surface made the signing sheet (also a `.card`)
  see-through. Check every element that carries a class you restyle.
- **Unreviewed views.** A token change restyles every view at once; review each one, or move one
  view at a time.
- **Decoration added as "flair".** Bokeh, extra blur, glows, infinite patterns. Gone on review.
- **Effects on small text.** Overprint and splits below display size just look broken.
- **Beige.** Warm off-white paper with warm grain read as beige. The default surface is a near
  white (`#fafaf7`) with neutral grain, or none.

## The review's output

1. **Verdict** in one line: on ma, nearly, or not yet.
2. **Findings**, most important first, each: what, where (selector or file:line), which principle,
   and the smallest fix (prefer a deletion or a token).
3. **Checks run**, with their result: overlay, rhythm tests, the four screens, contrast numbers,
   motion list.
4. **What you did not check**, and why.

Show the screenshots (phone and desktop, light and dark) alongside, not instead of, the findings.
