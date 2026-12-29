<picture><source media="(prefers-color-scheme: dark)" srcset="assets/logos/ma/ma-dark.svg"><img src="assets/logos/ma/ma.svg" alt="ma" width="200"></picture>

# ma

A design system for Lit, built foundation first: one proportional scale, one baseline, one grid,
three voices, colour by role, and motion only when something happens. Its fonts, colours, scale and
grid are tokens, so it takes whatever you give it. Components stand on that foundation, and every
one is tested against it.

**Docs:** [docs/README.md](docs/README.md), sorted by what you need: a tutorial, how-to guides,
reference and explanation. On the web at https://public.github.io/ma/docs/, with the examples and the
Storybook.

## Quick start

```sh
npm install
npm run build       # src/ (TypeScript) to dist/: JavaScript and .d.ts types
npm run serve       # the example pages, with live reload
npm pack            # builds dist/ and makes ma-<version>.tgz
```

An app can install the [0.1.0 release](https://github.com/public/ma/releases/tag/v0.1.0).
In the app, add `allow-remote=root` to `.npmrc` and install the versioned file:

```sh
npm install https://github.com/public/ma/releases/download/v0.1.0/ma-0.1.0.tgz
```

The file holds built JavaScript, styles, fonts and bundled Wet Ink. Keep npm's integrity line in
the lockfile. For updating or copying ma and running its checks, see
[Use ma in an app](docs/how-to/use-ma-in-an-app.md).

In a page:

```html
<link rel="stylesheet" href="node_modules/ma/src/ma.css">
<script type="module">import 'ma/elements/all.js';</script>
<main class="ma-grid">
  <ma-headline>Runs</ma-headline>
  <ma-row state="running" progress="40"><span slot="id">#4812</span>feat/tokens</ma-row>
</main>
```

[Build your first screen on ma](docs/tutorials/first-screen.md) walks through it properly.

**Building a screen with ma**, yourself or with an agent: start at
[Building with ma](docs/how-to/build-a-screen.md).

## What is here

- `src/` — the system: `ma.css` and `styles/` (tokens, base, layout, the browser's controls,
  parts, page transitions), `components/` (classes), `elements/` (registering tags), `core/`
  (shared controllers). [Reference](docs/README.md#reference-look-something-up).
- `docs/` — the docs (Markdown) and the example pages.
- `storybook/` — every part in each of its states.
- `site/`, `scripts/site.mjs` — the site at https://public.github.io/ma/.
- `skills/ma-design-review/` — the review every screen on ma clears, as an agent skill.
- `test/` — rhythm, foundation and component tests (`npm test`).

Developing ma: [docs/how-to/develop-ma.md](docs/how-to/develop-ma.md). Adding to it:
[docs/how-to/add-a-part-to-ma.md](docs/how-to/add-a-part-to-ma.md).

Licence: MIT ([LICENSE](LICENSE)). The fonts in `src/fonts` are under the SIL Open Font License 1.1.
