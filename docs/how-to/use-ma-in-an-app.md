# Use ma in an app

Put ma in an app, lead the app's agents to it, and run ma's page checks in the app's tests. ma
offers these; the app decides which it takes.

## Install it, or copy it

**Install** a [versioned release](https://github.com/public/ma/releases) with npm. Choose a
release and copy the download link for its `ma-<version>.tgz` asset, not a source archive.
The versioned tarball includes built JavaScript, styles, fonts, docs, skills, licences and bundled
Wet Ink; installing it needs no build, git or SSH. Add `allow-remote=root` to the app's `.npmrc`
and commit that file. npm 12.2.3 refuses URL packages without it; npm 11.20.0 accepts it too.

Replace the placeholder with the copied asset URL:

```sh
MA_ASSET_URL='paste-release-asset-URL-here'
npm install "$MA_ASSET_URL"
```

Commit `package-lock.json` and keep the integrity line npm writes for ma: it checks that later
installs receive the same bytes. If `npm ci` reports an integrity error, stop and investigate rather
than replacing the checksum blindly. npm may warn that ma's install scripts were blocked; the
release already has `dist/`, so they need no approval. Check the release page for newer versions
and their migration notes before updating.

## Update an installed release

**Using ma 0.2.0?** Its bundled copy of this guide contains an old 0.1.0 update command that
would downgrade ma. Do not run it. Use this [current online update guide](https://public.github.io/ma/docs/how-to/use-ma-in-an-app.html#update-an-installed-release) instead.

1. In your app, check the installed version directly rather than relying on `npm outdated` for a URL dependency:

   ```sh
   node -p "require('./node_modules/ma/package.json').version"
   ```

   Open [ma's releases](https://github.com/public/ma/releases), compare the version with the latest
   published release, and read its notes and those of any releases you are skipping. They say what
   changed, what breaks and what the app needs to change. Choose that release's versioned
   `ma-<version>.tgz` asset and copy its download link; don't use a source-code archive.
2. Save `package.json` and `package-lock.json` before changing them. In a Git app, commit them
   with no uncommitted edits (`git status --short`); otherwise make backup copies outside the app.
   Replace the placeholder below with the asset URL you copied, keeping the quotes:

   ```sh
   npm install '<paste-release-asset-URL-here>'
   ```

   Check the installed version again with the command in step 1. Keep `.npmrc` and the updated
   lockfile, including the new integrity line. Apply any app changes the release notes call for.
   Run the app's tests and build, then check affected screens and interactions in a browser.
   Commit the update when those checks pass if the app uses Git.
3. To roll back, restore both files from the saved copies (or, in a clean Git app, run
   `git restore --source=HEAD -- package.json package-lock.json`), then run `npm ci`. This replaces
   `node_modules` and overwrites changes to those files. Undo app-code changes separately and rerun
   the checks. After committing an update, restore the files from the earlier commit instead.

## Or copy it

**Or copy** the stylesheet, fonts, page checks and docs into a folder of the app. The elements and
components (`<ma-row>` and the rest) need the install. In a clone of ma at the commit you want, run
`npm install` (it builds `dist/`), then copy:

- `src/ma.css`, `src/styles/` and `src/fonts/` to `ma.css`, `styles/` and `fonts/` at the top of
  your folder;
- `dist/core/checks.js` (and `checks.d.ts`, for TypeScript) to `core/`;
- `docs/reference/`, `docs/how-to/`, `docs/tutorials/`, `docs/explanation/*.md`, `skills/`,
  `LICENSE` and `DESIGN.md` to the same places as in ma.

An app that copies ma's built files and uses light ink must copy `dist/ink/` intact, including its vendor directory and licence. The unbundled worker and its imports remain beside the renderer there. A bundled app must separately bundle the worker beside its output; see [Light ink](../reference/ink-lite.md#content-security-policy). No renderer import-map entry is needed.

Write down the commit you copied (`git rev-parse HEAD`). To see how far the copy is behind, in an
up-to-date clone of ma:

```sh
git rev-list --count <commit>..origin/main
```

## Lead the app's agents to it

Put this line in the app's `AGENTS.md`. For a copy, write your folder in place of
`node_modules/ma/`.

```markdown
UI here is built on ma, in `node_modules/ma/`: before you build or change a screen read its `docs/how-to/build-a-screen.md`, and before you show it review it with its design review skill, `skills/ma-design-review/SKILL.md`.
```

## Show the skill in an agent's skill list

Link ma's skill into the app's skills folder; don't copy it, so that its links keep working and it
stays as new as your ma. Claude Code looks for a repository's skills in `.claude/skills`, pi in
`.agents/skills` (and `.pi/skills`), once you trust the project. From the app's root, for whichever
you use, with your folder in place of `node_modules/ma` for a copy:

```sh
mkdir -p .claude/skills .agents/skills
ln -s ../../node_modules/ma/skills/ma-design-review .claude/skills/
ln -s ../../node_modules/ma/skills/ma-design-review .agents/skills/
```

## Run the page checks in your tests

In a browser test, render the screen with `ma.css` loaded, at 390 px and at a wide width:

```js
import { checkPage } from 'ma/core/checks.js';   // a copy: the path to its core/checks.js
expect(checkPage().map(f => f.detail)).to.deep.equal([]);
```

What it checks and how to mark a deliberate break: [core reference](../reference/core.md).
