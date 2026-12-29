# Use ma in an app

Put ma in an app, lead the app's agents to it, and run ma's page checks in the app's tests. ma
offers these; the app decides which it takes.

## Install it, or copy it

**Install** the [0.1.0 release](https://github.com/public/ma/releases/tag/v0.1.0) with npm.
The versioned tarball includes built JavaScript, styles, fonts, docs, skills, licences and bundled
Wet Ink; installing it needs no build, git or SSH. Add `allow-remote=root` to the app's `.npmrc`
and commit that file. npm 12.2.3 refuses URL packages without it; npm 11.20.0 accepts it too.

```sh
npm install https://github.com/public/ma/releases/download/v0.1.0/ma-0.1.0.tgz
```

Commit `package-lock.json` and keep the integrity line npm writes for ma: it checks that later
installs receive the same bytes. If `npm ci` reports an integrity error, stop and investigate rather
than replacing the checksum blindly. npm may warn that ma's install scripts were blocked; the
release already has `dist/`, so they need no approval. Check the release page for newer versions
and their migration notes before updating.

## Update an installed release

1. Open [ma's releases](https://github.com/public/ma/releases). Read the new release's notes:
   they say what changed, what breaks and what the app needs to change. Choose its versioned
   `ma-<version>.tgz` asset and copy its download link; don't use a source-code archive. The only
   release today is [0.1.0](https://github.com/public/ma/releases/tag/v0.1.0).
2. In the app, start with `package.json` and `package-lock.json` committed and without uncommitted
   edits. This gives you a known version to return to. Check with:

   ```sh
   git status --short
   ```

   Install the selected asset using the same npm URL install as above, replacing the URL below
   with the one you copied. This command uses the real 0.1.0 file until you replace it:

   ```sh
   npm install https://github.com/public/ma/releases/download/v0.1.0/ma-0.1.0.tgz
   ```

   Keep `.npmrc` and the updated lockfile, including the new integrity line. Apply any app changes
   the release notes call for. Run the app's tests and build, then check its affected screens and
   interactions in a browser. Commit the update when those checks pass.
3. If it fails and you want to return to the last committed dependencies, discard the update to
   those two files and reinstall from the old lockfile:

   ```sh
   git restore --source=HEAD -- package.json package-lock.json
   npm ci
   ```

   This overwrites **all** uncommitted changes to those two files and `npm ci` replaces
   `node_modules`. Undo any app-code changes made for the update separately, then rerun the app's
   checks. Don't use this rollback after committing the update: restore the files from the earlier
   commit instead.

## Or copy it

**Or copy** the stylesheet, fonts, page checks and docs into a folder of the app. The elements and
components (`<ma-row>` and the rest) need the install. In a clone of ma at the commit you want, run
`npm install` (it builds `dist/`), then copy:

- `src/ma.css`, `src/styles/` and `src/fonts/` to `ma.css`, `styles/` and `fonts/` at the top of
  your folder;
- `dist/core/checks.js` (and `checks.d.ts`, for TypeScript) to `core/`;
- `docs/reference/`, `docs/how-to/`, `docs/tutorials/`, `docs/explanation/*.md`, `skills/`,
  `LICENSE` and `DESIGN.md` to the same places as in ma.

An app that copies ma's built files and uses light ink (`ma/ink/lite`) must also copy Wet Ink's `src/` folder
and `LICENSE` to a folder of their own, and map `wet-ink/svg` (in its import map or bundler) to that
folder's `src/renderer/svg/lite.js`. In a clone of ma, Wet Ink is at `node_modules/wet-ink/`; in an
app that installed ma, it is bundled inside ma's folder at `node_modules/ma/node_modules/wet-ink/`
(npm keeps the bundled copy there, and ma's `ma/ink/lite` uses it even if the app installs a
`wet-ink` of its own). Light ink's worker is `src/renderer/svg/mark-worker.js` in the same folder.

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
