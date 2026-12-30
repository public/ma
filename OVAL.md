# Project direction: ma

What is worth doing here, and how to trade it off. Building with ma: `docs/how-to/build-a-screen.md`.

## Purpose and outcomes (the operator's)

- A design system for Lit: one scale, one baseline, one grid, colour by role, motion only when something happens.
- Apps take what they share from ma: parts come in from wicket and mf where they are general.
- Somebody who has never seen ma finds out what it is, installs it, gets a first result and goes on alone.
- ma works in the current Chromium, Firefox and Safari. (assumed)

## Policy and limits (the operator's)

- Remove before adding. Every shape, size, position and gap carries meaning. No decoration, no metaphors.
- ma offers, the app decides: a part comes in on its second use, in plain terms, without an app's words.
- Small visible changes (spacing, a size, a mark, a wrap, a wording, a fixed fault in a known page) go in on the design review alone.
- The operator's yes, from one before/after pair: a new page or part, a page that clearly looks or works differently, a changed way of doing something, anything that takes something away, and what is public for the first time. In doubt, ship it and show it in the summary.
- Public on GitHub, installed from its releases. Not wanted: an npm registry.
- Not wanted: a second (WebGL2) renderer for the light ink; it is too big. Improve the SVG one. (assumed)
- Not now: rendering ma's own site on a server; changing pen's design.
