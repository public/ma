# Building with ma

ma is a design system for Lit. If you are building pages or an app on ma, you should not need to
read ma's source: the reference says everything a part offers. Read these, in this order, and open
`src/` only to change ma itself.

1. [docs/reference/tokens.md](docs/reference/tokens.md): every token (colours by role, the grid,
   the baseline unit, type sizes and weights, motion) with its defaults on phones and wide screens.
2. [docs/reference/css.md](docs/reference/css.md): the stylesheet's classes and parts (`.ma-grid`,
   `.ma-sub`, `.ma-form`, cards, chips, callouts, filters…), what each is for, and the attributes
   they read.
3. [docs/reference/components.md](docs/reference/components.md): each component's import path,
   attributes and properties, slots, CSS parts, events, the tokens it reads, and an example.
4. [docs/reference/core.md](docs/reference/core.md): controllers and helpers (rooms and page
   transitions, settle, dwell, the ink renderer hook); [ink-lite.md](docs/reference/ink-lite.md)
   for the light ink renderer.

Before you show a screen, review it against ma's rules: [skills/ma-design-review/SKILL.md](skills/ma-design-review/SKILL.md)
(one grid and baseline, every mark has a job, colour by role, motion only on events). Why ma works
the way it does is in [docs/explanation/](docs/explanation/); task guides are in [docs/how-to/](docs/how-to/).

In an app that installed ma, the same files are in `node_modules/ma/`: `AGENTS.md`,
`docs/reference/` and `skills/`.

Changing ma itself: [docs/how-to/develop-ma.md](docs/how-to/develop-ma.md) has the build, the
tests and every check CI runs. A new attribute, slot, part or token on a component goes into
docs/reference/components.md in the same change; `npm run check:reference` fails otherwise.
