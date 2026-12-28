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

An app installs ma from a packed commit on the `package` branch of
https://github.com/public/ma, pinned to a full commit id. Put `allow-remote=root` in the app's
`.npmrc` and commit it: npm 12 and later refuse to install a package from a URL without it (npm 11
accepts the line too). Then install:

```sh
echo 'allow-remote=root' >> .npmrc
npm install "https://codeload.github.com/public/ma/tar.gz/<package commit>"
```

The archive already holds `dist/`, the styles and fonts, and the bundled Wet Ink, so installing
it needs no build, no git and no SSH. npm may warn that ma's install scripts were blocked; that is
expected and needs no approval, since `dist/` is already in the archive. Each run of the Action on
main packs ma into one new commit on `package` and records the main commit in the package's
`package.json` as `gitHead`; the newest commit to pin is at
https://github.com/public/ma/commits/package (`git ls-remote
https://github.com/public/ma.git refs/heads/package` prints it too).

To copy it instead, to see how far behind main your install is, to update the checksum in a
lockfile and to lead the app's agents to it and run its page checks:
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
