# Develop ma

Set up a checkout of ma and run everything its CI runs: install, type check, build, the tests in
headless Chrome, the docs with live reload, the Storybook and the site. At the end you can change
ma and know the change passes before you push it.

## Before you start

You need Node.js 22 or later, and Chrome or Chromium for the tests.

## Install

```sh
npm install
```

Light ink comes from the `wet-ink` package, pinned in `package.json` to a commit of
[Wet Ink](https://github.com/public/pen). The pin is the full id of a commit on `main` of
[public/pen](https://github.com/public/pen) on GitHub. It keeps installing while that `main` contains the
commit, however far `main` moves on. Don't pin another copy of the repository: it uses SHA-256 object names,
and npm fails to fetch (`mismatched algorithms`) a commit that only a ref other than a branch or tag points
at, as some copies add to each merged commit.

The Storybook has its own `package.json`; install it only when you need it (see below).

## Type check

```sh
npm run typecheck
```

This checks the sources (`src/`), the tests (`test/`) and the stories (`storybook/stories/`). It
emits nothing.

## Build

```sh
npm run build
```

This compiles `src/` into `dist/`: JavaScript with `.d.ts` types, which is what apps import
(`ma/elements/…`, `ma/components/…`, `ma/core/…`) and what the docs pages load. `dist/` is not
committed to main. Run the build again after changing a `.ts` file. `npm pack` builds it first (the
`prepack` script), so a package file always has `dist/`; so does `npm install` here (the `prepare`
script), and a plain `npm install` in this checkout builds too (CI installs with `--ignore-scripts`).
Apps do not run those scripts: the `package` branch's commits are made from `npm pack`'s content, so
`dist/` is already in the archive they install.

The stylesheets and fonts are not built: apps use `src/ma.css`, `src/styles/` and `src/fonts/`
as they are.

Wet Ink is a git dependency pinned to a commit in `package.json` here, and is bundled into the
package (`bundledDependencies`), with its `LICENSE`, so an app installing ma's archive needs neither
git nor a second fetch. An app still installs ma from the `package` branch's archive, not from a git
URL: see [Use ma in an app](use-ma-in-an-app.md) for installing, pinning and checking how far behind
main it is.

## Test

```sh
npm test
```

The tests run in headless Chrome with web-test-runner, from the TypeScript sources, with
`ma.css` loaded first as on a page. They expect Chrome at `/usr/bin/google-chrome`; point
`CHROME_PATH` at another Chrome or Chromium binary:

```sh
CHROME_PATH=/path/to/chromium npm test
```

The console shows "Lit is in dev mode" once; that is expected. Every other line of browser output
is worth reading.

After changing a token's value, regenerate `DESIGN.md` (ma's tokens in the format impeccable's
detector reads; a test fails until it matches):

```sh
npm run design-md
```

## Serve the docs

```sh
npm run serve
```

This builds, then serves the repository and opens `docs/` in your browser. The example pages
built from ma start at `docs/rooms.html`; the configure page (`docs/configure.html`) changes the
scale, grid and colours live. The pages load `dist/` (and Lit through an import map), so after
changing a `.ts` file run `npm run build` and reload the page. The server does not reload the page
for you.

## Run the Storybook

```sh
cd storybook
npm install
npm run storybook   # http://localhost:6006
```

The toolbar switches the theme (system, light, dark), touch size (`--ma-control: 4`) and the
structure overlay; the viewport menu has the phone (390) and desktop (1440) widths a review uses.
The stories import ma straight from `../src`, so they need no build.

For a static copy in `storybook/dist`:

```sh
npm run build
```

## Build the site

```sh
npm run site
```

This builds `dist/`, then `scripts/site.mjs` writes the homepage, the docs (the example pages and
these Markdown pages) and the Storybook into `dist-site/`, with every page's script bundled and a
strict CSP in every page. ma's own pages also opt in to view transitions in an inline `<style>`,
which the CSP allows by its hash. It needs the Storybook installed; leave the Storybook out with:

```sh
npm run site -- --no-storybook
```

The build stops with an error if a page in `site/` or `docs/` has an inline script or a `style`
attribute. To look at the result, serve `dist-site/` with any static server:

```sh
npx web-dev-server --root-dir dist-site
```

The site's own links are relative, so it works at a host's root and below a path. Check the built
site (with the Storybook in it) with:

```sh
npm run check:site
```

It fails on a link to `/` or out of the site, a link to a file that isn't there, a page without
its CSP, and a page that doesn't opt in to view transitions (ma's own pages inline, under a CSP that
allows it).

```sh
npm run check:width
```

This one opens every page of the built site's docs in Chromium (`CHROME_PATH`) 320px wide, and
305px wide, what a classic scrollbar leaves of a 320px window. It fails on a page that scrolls sideways and on a
corridor that cuts off a link.

## How the site goes live

A push to main runs `.github/workflows/pages.yml` on GitHub, which builds the site, checks it and
publishes it at https://public.github.io/ma/. It can also be run by hand there.

GitHub Pages sends no headers of ours, so the CSP is a `<meta>` tag that `scripts/site.mjs` writes
into each page. Without headers:

- a meta tag can't say `frame-ancestors`, so any site may frame these pages;
- there is no `X-Content-Type-Options: nosniff`;
- the hashed files get no long cache;
- `'self'` means all of `public.github.io`, not only `/ma/`, and the pages share that origin's
  storage.

## How the package branch is built

A push to main on public/ma also runs `.github/workflows/package.yml` on GitHub
(`scripts/publish-package.mjs`). A read-only build job (`contents: read`) runs `npm ci
--ignore-scripts`, packs ma with `npm pack` and uploads the tarball; a separate publish job
(`contents: write`, `needs: build`) checks out ma for the script and its history, downloads the
tarball, checks the tarball's sha256 from the build job, and runs `scripts/publish-package.mjs
--tarball ...` with no npm install and no build. The publish job's checkout is only for the script
(which imports only Node's built-in modules) and ma's history; nothing out of the tarball runs. The
script unpacks the tarball itself, accepting only regular files and directories under `package/`
(no `.git` entry or symlinks), and keeps its bare git repository outside that tree with hooks
disabled. It
commits exactly the package's content as one new commit on top of the `package` branch, naming the
main commit in its message and in `package.json`'s `gitHead`. Both jobs use `github.sha`, the commit
the push triggered on. The first run creates the branch; it is never force-pushed or deleted, and
main is never written. Only the write jobs (publish and release) have `contents: write`, their
actions are pinned to full commit ids, and the workflow runs only in `public/ma`. The script refuses
to run `npm pack` while `GITHUB_TOKEN` or `GH_TOKEN` is set, so the build job never sees the write
token.

The workflow has one concurrency group that does not cancel a running job: GitHub keeps at most one
waiting run, so a push that replaces a waiting one may skip that main commit's run, which is fine as
long as the newest main ends up packed. The script also checks history: if an older run reaches the
push after a newer main is already on the branch, it leaves the branch alone instead of putting an
older ma on top; if two pushes race, the loser re-reads the branch and adds its commit on top.

## How a release is made

A maintainer with write access to main releases ma by merging a commit that changes the version in
`package.json` to a plain `x.y.z` version (no pre-release) and adds short notes in
`releases/<version>.md` (what is new, what breaks, what to change in an app). Do that when main has
something apps should pick up, not on every merge; a fix is a new version, never a replacement.
`0.0.0` never makes a release.

The release job in `.github/workflows/package.yml` runs `scripts/publish-release.mjs` with the
tarball the read-only build job packed (no npm, and nothing out of the tarball runs). It checks
whether the version in main's `package.json` already has a published release: if so it leaves it
untouched and passes, so a push without a version change makes no release. Otherwise it fails if
the version is not plain `x.y.z` or has no notes, deletes any leftover draft release with tag
`v<version>` (a draft was never public), makes a fresh draft release at the built commit, uploads
the tarball, checks its sha256, then publishes it with GitHub's legacy latest-release selection (GitHub
chooses by creation date and version). GitHub makes the tag when the draft is published, and immutable releases
need the file before publishing; after publishing, the script fails unless GitHub's answer reports
`immutable: true`, naming the setting. A run that breaks off leaves nothing public, and the next
run deletes its draft and makes the version's release. If publishing answers with an error, the
script reads the release again and ends green when the tag and file are right, so it never tells
anyone to delete a live release. A published release and its file are never changed; a tag pointing
at another commit stops the run and says to delete the tag and run the workflow on main
(`workflow_dispatch`), since tags never move and re-running an old commit's run fails after the
workflow changes on main. `check:package` also fails before merge if a version other than `0.0.0`
has no non-empty `releases/<version>.md`.

Release immutability must be on in GitHub's settings (Settings > General > Releases) before a
version is released.

## CI

CI runs `.mf/workflows/ci.yml` with Node and a headless Chromium. It installs offline, from the
lockfile:

```sh
npm ci --offline --ignore-scripts
npm run typecheck
npm run build
npm run check:reference
npm run check:type
npm run check:package
npm test
(cd storybook && npm ci --offline --ignore-scripts)
node scripts/site.mjs
npm run check:site
npm run check:width
```

`check:reference` fails if docs/reference/components.md leaves out a component or anything one
declares (an attribute or property, slot, CSS part or custom property). `check:package` packs a
fresh copy of the checkout and fails unless `dist/` and every exported path, `ma/ma.css` and the
styles, fonts and compiled modules among them, are in the package, with the [guide to building with
ma](build-a-screen.md), the design review skill, [use ma in an app](use-ma-in-an-app.md) and
everything they link. It also installs the packed package into an empty app project offline, with
git and ssh unavailable, by `npm install` and by `npm ci --ignore-scripts`, imports every JS export
and resolves every CSS and font export, and checks that ma's bundled Wet Ink (with its `LICENSE`)
resolves and that an app's own `wet-ink` does no harm. It also runs `publish-package.mjs` against a
throwaway bare repository (the first run creates `package`, the next adds one commit on top, an
older main changes nothing, main is untouched) and checks that it refuses to run `npm pack` while a
GitHub token is set (the workflow packs in a read-only job). `publish-release.mjs` is run against a
stand-in GitHub API for a new version, no version change, an existing published release (with a
stray draft beside it), missing notes, a version that is not `x.y.z`, wrong checksums, a run that
broke off after the draft (its draft is replaced), a tag pointing at another commit, a publish
error after the release went out, a release not reported immutable, a 422's code and message, and a
tarball that tries to run something.
Run the same commands before you push.

## Check it worked

- `npm run typecheck` prints nothing after its command line.
- `npm test` ends with "all tests passed" and `0 failed`.
- With `npm run serve` running, `docs/runs.html` shows rows moving and a field that refuses an
  empty branch.

When you add something to ma, see [Add a part to ma](add-a-part-to-ma.md).
