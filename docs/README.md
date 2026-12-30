# ma's docs

ma is a design system for Lit: one proportional scale, one baseline and one grid; three voices;
colour by role; motion only when something happens. Everything is a token, so it takes the fonts,
colours and proportions you give it.

These pages are sorted by what you need them for. New to ma? Start with the tutorial, then read
[the outcomes](explanation/outcomes.md).

## Tutorials: learn by building

- [Build your first screen on ma](tutorials/first-screen.md): a list of runs, a field that
  refuses with a reason, and a button, on ma's grid and baseline.

## How-to guides: get a task done

- [Building with ma](how-to/build-a-screen.md): where to start when you build a screen, for a
  person or an agent. It ships in the package.
- [Use ma in an app](how-to/use-ma-in-an-app.md): install or copy it, lead agents to its guide
  and review skill, run its page checks.
- [Configure ma's tokens](how-to/configure-tokens.md): fonts, colours, scale, grid, control size,
  light and dark, for a page or part of one.
- [Lay out a page](how-to/lay-out-a-page.md): the grid, subgrids, the two left edges and a
  deliberate break.
- [Build a mixed form](how-to/build-a-mixed-form.md): a field with native controls, submission
  and a server refusal.
- [Move between pages](how-to/move-between-pages.md): page transitions across documents, and in a
  single-page app.
- [Keep an open list item in place](how-to/keep-a-list-in-place.md): position and focus across a refresh.
- [Serve ma under a strict CSP](how-to/serve-under-a-strict-csp.md): no inline script or style.
- [Extend a component](how-to/extend-a-component.md): subclass one and register it under your own
  tag.
- [Add a part to ma](how-to/add-a-part-to-ma.md): decide it belongs, build it, test it, show it.
- [Say what couldn't be fetched](how-to/say-what-could-not-be-fetched.md): a section or a whole
  page, with what still works and how to try again.
- [Review a screen](how-to/review-a-screen.md): check a screen against ma before you ship it.
- [Develop ma](how-to/develop-ma.md): install, type check, build, test, the Storybook and the site.

## Reference: look something up

- [Tokens](reference/tokens.md): every custom property, its default and what it controls.
- [CSS](reference/css.md): every class, styled element and data attribute.
- [Components](reference/components.md): every element's attributes, properties, slots, parts and
  events.
- [Core](reference/core.md): the controllers and functions components share.
- [Light ink](reference/ink-lite.md): `ma/ink/lite`, the SVG-filter ink renderer an app can install for its marks.
- [The Storybook](https://public.github.io/ma/storybook/): every part in each of its states.

## Explanation: understand why

- [The outcomes](explanation/outcomes.md): what a screen should do for the person using it, and
  why ma starts there.
- [The foundation](explanation/foundation.md): scale, baseline and grid.
- [Voices and colour](explanation/voices-and-colour.md): who is speaking, and what colour means.
- [Motion](explanation/motion.md): what moves, when, and what it tells the person.
- [What belongs in ma](explanation/what-belongs-in-ma.md): the system, and what stays in an app.

Research notes:

- [Research supports ma's restraint, not its moving fields](explanation/research/01-design-ideas-overlapping-ma.md): design philosophies, HCI studies, design systems and portfolios that overlap with or argue against ma's ideas (2026-12-06).
- [Timing and verification decide whether assistance helps](explanation/research/02-contextual-ui-assistance.md): contextual UI assistance from Lumière to agent approvals, and what it means for ma (2026-12-06).
- [What an app needs before it can assist in context](explanation/research/03-contextual-assistance-architecture.md): a design note on the pieces (context, signals, policy, places, source), and where each lives: ma, a separate assistance package, or the app (2026-12-06).
- [Generate ma's coachmarks from sigma-lognormal strokes](explanation/research/04-stroke-humanisation.md): making hand-drawn marks feel human, from ABCurves to motor-control models, and a design for ma's stroke engine (2026-12-06).
- [Match ma's ink effects to the scale of each mark](explanation/research/05-pen-and-ink.md): pen marks, the highlighter band, large marks on display type and the ink-in-water field, each with what's worth simulating and what to avoid (2026-12-06).
- [Fix ma's lifecycles by hand; add no Lit package yet](explanation/research/06-advanced-lit.md): observer controllers, a theme controller, `@lit/task`, server rendering, `@lit/context`, signals, motion and directives, each spiked or weighed against ma's code, with the bugs the spikes found, what holds the homepage's first paint, and an ordered plan (2026-12-11).
- [A reading list for ma's design philosophy](explanation/research/07-reading-list.md): the books, essays and studies behind ma's ideas, grouped by the outcome or principle each underpins, with the arguments against it (2026-12-13).

## Examples

Pages built from ma, to try in a browser (on the site, or with `npm run serve`):
[reading](reading.html), [runs](runs.html), [configure it live](configure.html),
[parts](parts.html), [marks](marks.html), and a [section](fetch-section.html) or a
[whole page](fetch-page.html) that can't be fetched. [All of them](rooms.html).
