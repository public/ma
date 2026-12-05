---
name: ma-design-review
description: Use when you design, build or review any interface on ma, or one meant to be on ma (a page, a view, a component, a form, a restyle of an existing app), before you show it to anyone or merge it. It anchors the design in ma's principles, whatever ma is configured to (its fonts, colours, scale and grid are tokens): one grid and baseline, a job for every mark, the motion grammar, three voices, colour by role, rationed organic moments, rooms, and the architectural thinking they come from (space first). It has the checklist, how to check each item, the failure modes seen so far, and the review's output format.
---

# Reviewing a design against ma

ma is a design system for Lit. This skill is the bar every screen built on it must clear, in any
configuration. Run it on your own work before you show it. A screen that "uses ma's colours and
fonts" but keeps its own skeleton is **not** on ma; that is the most common failure (see the end).

## Space first

ma was designed the way a building is: from how a person moves through it, not from how a page
looks. The principles below are what that produced; this is where they come from, and where to go
when a screen passes every rule and still feels wrong. Every mark leads attention to where it needs
to go, or tells the person something that matters to them; nothing is there for its own sake.

- **Places, not pages.** A view is a room. Ask how someone arrives, where the threshold is, how deep
  inside they are, what they see from there, and how they get out. Moving between views is moving
  between rooms; going into something goes deeper, and coming back is felt as coming back.
- **Immersion has degrees.** Someone is rarely wholly inside a tool: they glance in, act, and leave.
  A place is either entered or not. When it is entered, the light changes at the threshold and what
  is outside recedes. When it is not, it stays part of the room around it. No half-in states, where
  the rest of the building shows at the edges of a room you are meant to be inside.
- **Compression and release** (Wright). Quiet and narrow before the thing that matters, open at
  it. The headline, the decision, the problem gets the room; what leads up to it is held back.
- **The interval** (*ma*, Isozaki). The space between things is a material, measured and placed like
  structure: the baseline is its unit. Pauses work the same way in time: things move, settle, then
  stop. An empty area is a decision, never a leftover.
- **Light is attention.** What you are looking at is lit; what you have left is dimmed, never put in
  the dark. You go into something by staying with it (dwell), not by passing over it.
- **Brutalism truly of the machine.** The structure is shown, not dressed: the grid you can feel,
  the machine's own output in its own voice, exact values rather than friendly paraphrase. No
  costumes and no imitation materials. Texture, where there is any, is the machine's own (a moiré
  from its patterns, grain from its noise).
- **A precise building on a living site.** A modernist house in a forest; an open room facing the
  sea. The structure is hard and exact; the natural, hand-made element is a window in it, rare and
  framed, at the one thing that matters most. It only works because it is scarce.
- **Scale beyond the frame.** What you can't see makes a place feel large: an edge that cuts
  something off, a pattern that is a glimpse of something huge passing behind. An infinite field,
  or everything fitted inside its box, has no scale.
- **Geometry, not ornament.** Shapes come from a rule (the superellipse, one proportion carried
  through every size, as Le Corbusier's Modulor did), and asymmetry is weighted, never random.
  A curve or a break of the box is there because a force asks for it (Hadid's flow, Gehry's breaks,
  Gaudí's structure from natural form), and only a few are: the box's straight lines are what make
  them visible.

The architects ma draws on, for what each one gives it: Wright (compression and release, inside and
outside), Isozaki (*ma*, the interval), Le Corbusier (proportion from one measure), Hadid (flow
through a space), Gehry (the deliberate break), Gaudí (structure that grows from natural form),
Piano (lightness and structure in plain sight), Pei (pure geometry and light). They are a way of
reasoning, never a theme: nothing on screen should look like a building, a blueprint or a material.

## Configuration is not a finding

ma's fonts, colours, surfaces, scale, grid and motion are tokens (`src/styles/tokens.css`), and an
app may set them to anything. Review a screen against the values it is configured with, never
against ma's defaults or your taste: a different typeface, palette, ratio or column count is not a
finding. A value that bypasses the tokens is: a hard-coded colour, size, gap, duration, font or
breakpoint, or a token used for a role it isn't (an act colour on information).

## Principles

1. **Remove before adding.** Answer a problem by deleting something or changing a value, before
   inventing a mechanism. A review that ends with more parts than it started with needs a reason
   for each.
2. **Every mark has a job.** Every colour, texture, shape, line, motion and gap must say what it
   tells the user. If it can't, it goes. No decoration, no "flair" without a purpose.
3. **One grid, one baseline.**
   - Everything sits on `.ma-grid` (`--ma-columns` columns) and subgrids of it (`.ma-sub`, which
     works through shadow roots).
   - Two left edges: the section edge, and the reading edge where running text starts (the row
     and display placement tokens set where). No third edge.
   - Every height, gap, padding and line height is a whole number of `--ma-h` (half the baseline,
     `--ma-lh`). Quarter steps, one-and-a-half steps and fixed px heights are off the unit. Touch
     size comes from `--ma-control`, not a px minimum. It is a count of half-baselines, not a
     length: `calc(var(--ma-h) * var(--ma-control))`; used as a length it is silently ignored.
   - Sizes come from the scale (`--ma-r1`…`--ma-r7`, `--ma-b2`…`--ma-b6`, made from `--ma-unit` and
     `--ma-ratio`). No other sizes.
4. **Breaks are deliberate and rare.** Something leaves the grid only because it is the thing to
   see: a page's headline hanging to the section edge, a failure's mark in the gutter. Breaks only
   read as breaks when everything else is strictly on the grid.
5. **Edges imply scale.** Patterns and textures stop at a deliberate, slightly off-grid edge rather
   than filling their box, so they read as a glimpse of something larger. An infinite pattern has
   no scale.
6. **Hard structure, rare organic moments.** The structure is precise (grid, flat colour, the
   machine voice, squircles). Organic touches (a hand-drawn mark, uneven colour coverage, grain)
   appear once per page, at the thing that matters most, framed by the structure.
7. **No islands.** Content sits on the page in ruled sections, not in floating rounded boxes with
   shadows. Only a panel inside a section, or something genuinely over the page (a sheet), gets a
   surface of its own. Only problems are tinted.
8. **Three voices**, whatever fonts they are set to. The authored voice (`--ma-serif`) for what a
   person or an agent wrote: reading headlines, quotes, someone's reason. The interface voice
   (`--ma-sans`) for the interface. The machine voice (`--ma-mono`) for what the machine reports:
   ids, hashes, timings, counts, exact requests.
9. **Colour by role, never alone.** Colour A (`--ma-a`): needs you, or a problem. Colour B
   (`--ma-b`): information, settled. Live (`--ma-live`): running, or wider than asked. Text uses
   the `-text` forms, which follow the theme. Every colour comes with a word, and a state with a
   shape: squircle = act on it, circle = settled, triangle = a problem, arc = still happening. Text
   at least 4.5:1 on what it sits on, tints included, or the app's own stated floor if higher.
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
    - Durations and easings come from tokens only; reduced motion is handled in `tokens.css` and
      nowhere else.
11. **Overprint only on display type** (the display sizes), on light surfaces. Small text is solid.
12. **No metaphors on screen.** Don't dress the design as print, optics, paper or film, or explain
    it that way: describe behaviour. Architecture (above) is how ma reasons about space and movement,
    not a look to imitate.
13. **Configurable, composable, extendable.** Values are tokens; layout changes come from tokens
    (no breakpoints inside components); native controls stay native (ids, forms, accessibility);
    app CSS can always override ma (layers, zero specificity).

## Two kinds of rule

- **Floor: never waived.** Text contrast, rhythm (whole half-baselines), native controls with ids
  and labels, reduced motion handled in tokens, no sideways scroll, no console error, no CSP
  violation. A screen that fails one is not shippable, whatever else it does well.
- **Reflex: waivable, with a written reason.** Everything else in the principles (one organic
  moment per page, where a break goes, which voice, a sheet versus a section). Break one only with
  a reason specific to this page, and record it in the review. The same rule waived three times on
  different screens means the rule is wrong: raise it against ma instead of waiving it again.

## Two passes, in this order

1. **Judge first.** Look at the screenshots (the screens below) and form the verdict before you
   read the code or run any tool. The judgement is about the screen as a person meets it: does it
   read as a place (where am I, how deep, how do I get out), is it on ma, is the thing that matters
   most the thing you see first, is anything there without a job.
   Best done by a reviewer who did not build it (a fresh subagent given only the screenshots and
   this skill). If you built it and judge it yourself, say so in the output: **self-reviewed**.
2. **Then the evidence.** The checks below, and the tools after them. Evidence can overturn a
   judgement (a contrast number, a rhythm failure); it never replaces one. A screen that passes
   every tool can still be generic, crowded or off the grid.

## How to check

Do all of these on the real screen, not on the code alone.

1. **Structure overlay.** Add `data-ma-structure` to `<html>` and screenshot. Every left edge is on
   the section edge or the reading edge; every text line sits on a baseline; every break is
   outlined and intended.
2. **Rhythm in tests.** Each component or part has a test that its height is a whole number of
   half-baselines (`test/rhythm.js` in ma: `onRhythm(el)`), at each `--ma-control` the app uses.
3. **Screens.** The narrowest phone the app supports and a wide desktop, on each side of the
   configured breakpoint, in each theme it offers, with scrollbars visible (a scrollbar that comes
   and goes shifts the page; headless shots with hidden scrollbars miss it). No sideways scroll, no
   console errors, no CSP violation.
4. **The spatial pass.** Before any detail: name the rooms and how deep each is, the corridor
   that stays put, the doors between them and what carries through each, the threshold where the
   light changes, the interval around the thing that matters most, and the one window (the organic
   moment). Then look for a half-in state, a room with no way out, or a door with nothing to carry.
5. **The purpose pass.** For each mark on the screen, say its job in one line. Delete what has none.
6. **The island pass.** Count borders, radii and shadows. Each must be a panel, a control, or
   something over the page. The rest go.
7. **The token pass.** Search the app's styles for values that bypass the tokens: colours, sizes,
   gaps, radii without `corner-shape`, durations, font families, breakpoints.
8. **Contrast, as a matrix.** Rows: every text role used (body, secondary, colour A text, colour B
   text, live, machine). Columns: every surface it appears on (page, panel, sheet, each tint,
   selected control). One table per theme, each cell a ratio; any cell under the floor is a
   finding. Compute it from the resolved colours, not by eye.
9. **Motion, with how often.** List every animation as a row: what moves, the event that starts
   it, how often a person meets it, and why it moves. How often decides: something met a hundred
   times a day (opening a row, switching a tab, filtering) moves little or not at all; keyboard
   actions never animate; rare events (a refusal, a first approval, entering a new room) can carry
   more. None start on load or on a timer unless something is really happening; loops only while
   it is. When you change motion, give a Before / After / Why table.
10. **Controls.** One control style per job. Filters are chips (`--ma-chip`), selected = filled;
   counts in the machine voice after the word, not badges. Segmented choices are the same chips,
   not a bordered strip.
11. **Genericity.** Cover the logo and the words. Could this screen belong to any product? If so,
    name what makes it ma (the two edges, the three voices, colour by role, the one organic moment)
    and where it is missing. ma's own marks (ruled sections, the machine voice for machine values,
    an authored headline) are not themselves "generic tells": judge by ma's principles, not by
    another skill's list of clichés.

## Tools to use, not to copy

Measure with these rather than restating their advice here; their rules change faster than ma's.
Use what they find as evidence in the second pass. Where one conflicts with ma's principles (a
spacing rule, a "generic" flag on a ruled section), ma wins and the review says so.

- **Chrome DevTools MCP** (Google): drives a real Chrome for accessibility trees, Lighthouse
  audits, performance traces, console errors and CSP violations. Install once:
  `claude mcp add chrome-devtools --scope user -- npx chrome-devtools-mcp@latest --no-usage-statistics --no-performance-crux`.
- **modern-web-guidance** (Google Chrome): whether a CSS or web feature is usable and how to use
  it, and a scan for legacy patterns. As a plugin
  (`/plugin marketplace add GoogleChrome/modern-web-guidance`, then
  `/plugin install modern-web-guidance@googlechrome`) or one-off with
  `npx -y modern-web-guidance@latest search <feature>`.
- **Impeccable's detector**, optional: `npx impeccable detect <file|dir|url> --json` lints for
  common design faults. Untested on Lit and shadow roots; ignore its monotonous-spacing rule (ma's
  rhythm is meant to be regular).
- **Vercel's web-design-guidelines** and **Addy Osmani's web-quality skills**, optional lint passes
  for interaction and quality details. Take findings, not taste.

Don't take from any of them: font CDNs or preconnects (ma self-hosts its fonts),
`'unsafe-inline'`, inline styles or scripts (CSP and Trusted Types), React or Tailwind specifics,
hover lifts and card grids, or decorative motion.

## Failure modes seen so far

- **Repaint, not rebuild.** An app's own class names given ma's tokens: it looks a bit like ma but
  keeps its own grid, cards, spacing and buttons. The fix is in the templates: ma's grid and parts,
  and the old CSS deleted. Measure it: the app's stylesheet should get shorter.
- **Values beside the tokens.** Radii, sizes and gaps left in px from before the port: round
  corners next to squircles, a quarter-step margin that pushes every line off the baseline.
- **Colour on paragraphs.** A whole sentence coloured by its state, so every line competes. The
  colour goes on a shape and a word; the sentence stays in ink.
- **Small text, stacked.** Small text on a full baseline, line after line, reads as double-spaced.
  Text that is read as a list or a paragraph is body size; small text is for one-line labels.
- **Tiles that stretch.** A row of stat tiles where one long message makes every tile tall. Tiles
  align to the top and keep their own height.
- **Mixed control styles.** A segmented strip next to big outlined buttons next to badges, three
  heights in one form.
- **Pills and badges.** Fully rounded pills and count badges. Use squircles (`corner-shape`) and
  counts in the machine voice.
- **A class doing two jobs.** Removing a surface from a shared class made another element that
  carries it (a sheet) see-through. Check every element that carries a class you restyle.
- **Unreviewed views.** A token change restyles every view at once; review each one, or move one
  view at a time.
- **Decoration added as "flair".** Extra blur, glows, infinite patterns. Gone on review.
- **Effects on small text.** Overprint and splits below display size just look broken.

## The review's output

1. **Verdict** first, one word and one line: **ship** (on ma), **fix** (on ma once the findings
   are done), **rebuild** (repainted, not rebuilt: the skeleton has to change), or **recapture**
   (the screenshots don't show what needs judging; take them again). Add **self-reviewed** if you
   built it.
2. **Must not be diluted:** one line naming what is working and must survive the fixes.
3. **Findings**, at most eight, ranked by what they cost the person using the screen. Each: what,
   where (selector or file:line), which principle, floor or reflex, and the smallest fix (prefer a
   deletion or a token). More than eight means the verdict is rebuild.
4. **Waivers:** each reflex rule broken on purpose, with its page-specific reason.
5. **Checks run**, with their result: overlay, rhythm tests, the screens, the token pass, the
   contrast matrix, the motion table, any tools.
6. **What you did not check**, and why.

Show the screenshots alongside, not instead of, the findings.
