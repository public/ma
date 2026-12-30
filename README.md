<picture><source media="(prefers-color-scheme: dark)" srcset="assets/logos/ma/ma-dark.svg"><img src="assets/logos/ma/ma.svg" alt="ma" width="200"></picture>

# ma

ma is a design system for people building Lit apps, especially screens where people make
decisions about a running system. It provides a proportional scale, baseline, grid, components,
colour by role and motion that responds to events. Its fonts, colours, scale and grid are tokens
an app can configure. [See the runs screen](https://public.github.io/ma/docs/runs.html) for an
example.

ma is early software (0.x); check the release notes when updating because APIs may change. Its
automated browser tests run in Chromium.

**Docs:** [docs/README.md](docs/README.md), or on the web with the examples and the Storybook at
https://public.github.io/ma/docs/.

## Quick start

You need Node.js 22 or later and a recent Chrome, Edge or other Chromium browser. Open
[ma's releases](https://github.com/public/ma/releases), choose a release, and copy the download
link for its `ma-<version>.tgz` asset (not a source archive). In an empty folder, replace the
placeholder with that URL:

```sh
npm init -y
echo 'allow-remote=root' >> .npmrc
MA_ASSET_URL='paste-release-asset-URL-here'
npm install "$MA_ASSET_URL" lit
npm install --save-dev @web/dev-server
```

The release tarball holds ma's built JavaScript,
styles, fonts and [Wet Ink](https://github.com/public/pen), which draws ma's light ink. Its elements
are built on `lit`. npm 12 fetches it only with that `.npmrc` line; commit it and the lockfile.
npm may warn that ma's `prepare` script was blocked: the release already includes `dist/`, so
you do not need to approve or run that script.

**Updating from 0.2.0?** Its bundled update guide contains an old command that downgrades ma to
0.1.0. Use the [current online update guide](https://public.github.io/ma/docs/how-to/use-ma-in-an-app.html#update-an-installed-release), not the bundled command.

Save this as `index.html`:

```html
<!doctype html>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Runs</title>
<link rel="stylesheet" href="node_modules/ma/src/ma.css">
<script type="module">import 'ma/elements/all.js';</script>
<main class="ma-grid">
  <ma-headline>Runs</ma-headline>
  <ma-row state="running" progress="40"><span slot="id">#4812</span>feat/tokens</ma-row>
</main>
```

Run a server that finds `ma` and `lit` in `node_modules`, and open http://localhost:8000/:

```sh
npx web-dev-server --node-resolve --watch
```

[Build your first screen on ma](docs/tutorials/first-screen.md) walks through it properly;
[Use ma in an app](docs/how-to/use-ma-in-an-app.md) covers updating, copying and checks.

**Building a screen**, yourself or with an agent: [Building with ma](docs/how-to/build-a-screen.md).

## What is here

- `src/` — `ma.css`, `styles/`, `components/`, `elements/` (registering tags) and `core/`.
  [Reference](docs/README.md#reference-look-something-up).
- `docs/`, `storybook/` — the docs, the example pages and every part in each of its states.
- `site/`, `scripts/site.mjs` — the site.
- `skills/ma-design-review/` — the review every screen on ma clears, as an agent skill.
- `test/` — rhythm, foundation and component tests (`npm test`).

[Develop ma](docs/how-to/develop-ma.md) or [add a part to it](docs/how-to/add-a-part-to-ma.md).

Licence: MIT ([LICENSE](LICENSE)). The fonts in `src/fonts` are under the SIL Open Font License 1.1.
