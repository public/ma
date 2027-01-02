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

Light ink is maintained in `src/ink/vendor/`, copied from [Wet Ink](https://github.com/public/pen); its origin and licence are beside it. The build copies those files into `dist/ink/vendor/`.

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
Apps do not need those scripts: the release tarball is made by `npm pack`, so `dist/` is already in it.

The stylesheets and fonts are not built: apps use `src/ma.css`, `src/styles/` and `src/fonts/`
as they are.

The light ink copy and its licence ship in `dist/`. See [Use ma in an app](use-ma-in-an-app.md) for installing a versioned release and [Light ink](../reference/ink-lite.md) for serving its worker.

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
is worth reading. The isolated server-rendering test uses its own test-only dependencies and the
built `dist/`; after the build, run `(cd test/ssr && npm ci && npm test)`. It runs in Node without
a browser DOM or observers.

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

## Nightly browser checks

Once a night, the schedule-only workflow `.mf/workflows/bombadil-nightly.yml` runs
[Bombadil](https://github.com/antithesishq/bombadil) over the built docs site: every docs page
that renders a `<ma-…>` element, checking the browser and the properties in
`tools/bombadil/spec.ts`. It is not part of ordinary CI; Bombadil has its own package and offline
cache under `tools/bombadil/`.

The runner is `tools/bombadil/run.mjs`. Each page explores for up to 120 seconds and stops on the
first finding, so a violation's trace can be replayed reliably; a page with no finding uses the
full 120 seconds. An early non-repeat may leave later states unvisited. A night is three
independent jobs of four pages each (at most 45 minutes of job time; the jobs may run side by
side), and each job keeps all work (including teardown) inside a 13-minute deadline, reserving the
last 15 seconds for its durable report so its report and traces upload before the 15-minute cap.
Pages and settings come from the UTC date: light or dark, 390 × 844 or 1440 × 900, and fine or
coarse pointer, eight combinations that rotate over eight nights. During exploration and replay
the runner's test server applies the planned light/dark theme to the page's outer theme scope
(explicit nested light/dark surfaces keep their authored theme, and the built site is unchanged).
Repeat a night with `node tools/bombadil/run.mjs --date YYYY-MM-DD --share N/3`.

Bombadil's browser defaults plus the properties in `tools/bombadil/spec.ts` run on every page:
console errors, uncaught exceptions, unhandled promise rejections, HTTP error responses, CSP
violations, content past the window, a control covered by something painted over it, keyboard
focus kept on Enter/Escape/Space, and Escape closing a modal dialog.

### Read the report

The job summary is the report; `report-share-<n>.json` in the run's artifacts has the same data:
the **Night plan** table, the **This share** table (result, captured states, time) and
**Violations** (page, property, settings, original trace and replay command).

| result | meaning | job |
|---|---|---|
| `clean` | the page ran its full budget, captured states and violated nothing | passes |
| `seen once, not repeated` | the original run violated a property and no replay completed with that same violation; the replay attempts are listed, including a `diverged` outcome | passes, with a warning |
| `seen, not replayed: no time left` | the original run completed with a violation, but no replay completed before the work deadline (including when a later replay or teardown hit the work budget); its trace is kept | passes, with a warning |
| `not checked: no time left` | the page could not start or finish its check inside the work deadline (including startup, reading the trace and teardown); it is never counted as clean | passes, with a warning |
| `REPEATED VIOLATION` | a replay itself completed with the same property violated; its replay trace is kept | fails |
| `TOOL FAILURE` | a crash, a signal (no exit code is not a pass), exit 1, a missing trace, a trace with no states, a failed replay or a watchdog timeout | fails |

A violation gets up to 3 replays, started only if the recorded trace plus overhead fits before
the 13-minute deadline and before 12 minutes from the job's start. Only a replay that itself
completes with the same property counts as repeated. A divergent replay never counts as repeating
or as clean; its `diverged` outcome stays visible in the report. A violation with no time left is
listed as `seen, not replayed: no time left`, not `seen once, not repeated`, and keeps its trace.
A job stays green when it only has seen-once or no-time entries.

### Replay a trace

Download the trace named in the violation to `trace.bin` in the checkout, build the docs site,
and replay it with the page and settings from the report:

```sh
node scripts/site.mjs --no-storybook
node tools/bombadil/run.mjs --replay trace.bin \
  --page runs --theme dark --width 1440 --height 900 --pointer coarse
```

Install Bombadil first if needed: `(cd tools/bombadil && npm ci --ignore-scripts)`. Set
`CHROME_PATH` if Chromium is not at `/usr/bin/chromium`. The runner serves the built site on the
same fixed port as the original run (`127.0.0.1:43179`), applies the same planned page theme, and
starts Chromium with the same settings, so recorded URLs and media features match. It exits 2
when the replay itself completes with the violation, 0 when the replay finishes without it, and
1 when reproduction diverges or the replay fails; it prints the outcome and any violated property
names. You can also run a whole share locally with
`node tools/bombadil/run.mjs --share 1/3 --seconds 10` (without `--job-start`, the 12- and
13-minute clocks start when the runner starts).

The runner's fast fake-clock and real-timer deadline tests, process-supervision tests and
theme-transform tests run directly with Node and need no build or browser:
`node --test tools/bombadil/*.test.mjs`. On POSIX, Bombadil runs in its own process group so a
timeout stops both the CLI wrapper and the native process it spawns; on Windows only the direct
child is signalled (nightly CI is POSIX).

### Add a property

Properties live in `tools/bombadil/spec.ts`. Export a formula with a name that says what contract
it checks; Bombadil reports violations by export name. Keep helpers unexported, and do not export
an action twice (the browser defaults already export `defaultActions`; this spec adds `keys` and
`anySize`). Use `extract` to read observable state and temporal operators from
`@antithesishq/bombadil`:

```ts
import { always } from '@antithesishq/bombadil';
import { extract } from '@antithesishq/bombadil/browser';

const brokenImages = extract((state) =>
  [...state.document.images].filter((img) => !img.complete || img.naturalWidth === 0).length);
// Contract: every image the page shows loaded (a broken image shows a broken icon).
export const imagesLoad = always(() => brokenImages.current === 0);
```

Read the installed API in `tools/bombadil/node_modules/@antithesishq/bombadil/dist/` for the
exact generators and operators: `always`, `next`, `eventually`, `now`, `.implies`, `.and`, `.or`,
`.not` and `.within(…)` are available. Extractors must only observe; they must not click, type or
mutate the page. Ground each property in a contract the page or ma documents, and make sure the
actions can reach the state that violates it. Before trusting a new property, check it against a
throwaway page that breaks it, and type-check the spec after building `dist/`:

```sh
npm run build
./node_modules/.bin/tsc --noEmit --ignoreConfig --target es2022 --module nodenext \
  --moduleResolution nodenext --lib es2022,dom --skipLibCheck tools/bombadil/spec.ts
```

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
(cd test/ssr && npm ci --offline --ignore-scripts && npm test)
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
and resolves every CSS and font export, and checks that ma's light ink and its worker and licence are included. `publish-release.mjs` is run against a
stand-in GitHub API for a new version, no version change, an existing published release (with a
stray draft beside it), missing notes, a version that is not `x.y.z`, wrong checksums, a run that
broke off after the draft (its draft is replaced), a tag pointing at another commit, a publish
error after the release went out, a release not reported immutable, a 422's code and message, and a
tarball that tries to run something.

## Check it worked

- `npm run typecheck` prints nothing after its command line.
- `npm test` ends with "all tests passed" and `0 failed`.
- With `npm run serve` running, `docs/runs.html` shows rows moving and a field that refuses an
  empty branch.

When you add something to ma, see [Add a part to ma](add-a-part-to-ma.md).
