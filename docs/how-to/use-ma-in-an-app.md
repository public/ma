# Use ma in an app

Put ma in an app, lead the app's agents to it, and run ma's page checks in the app's tests. ma
offers these; the app decides which it takes.

## Install it, or copy it

**Install** it with npm, from a commit on ma's `package` branch, or from a packed `ma-<version>.tgz`
(`npm pack` in a clone of ma). After a push to main, a GitHub Action packs ma and commits exactly
the package's content to the `package` branch of [public/ma](https://github.com/public/ma); the
archive of a commit on that branch already has `dist/`, the styles, fonts, docs, skills, licences
and the bundled Wet Ink. Installing it needs no build, no git and no SSH. If GitHub replaces a
waiting run when another push arrives, that push may have no package commit of its own; the newest
main still gets packed.

Find the newest commit to pin on https://github.com/public/ma/commits/package, or with:

```sh
git ls-remote https://github.com/public/ma.git refs/heads/package
```

Install that full commit id's archive (never `main` or the branch name: they move). npm 12 and later
refuse to fetch a package from a URL unless the app's `.npmrc` has `allow-remote=root`; npm 11
accepts the line too. Commit that line in the app's `.npmrc`:

```sh
echo 'allow-remote=root' >> .npmrc
npm install "https://codeload.github.com/public/ma/tar.gz/<package commit>"
# or a packed checkout: npm install ./ma-<version>.tgz
```

The scripts `prepare` and `prepack` stay in the package's `package.json`, but npm does not run them
when it installs an archive, with or without `--ignore-scripts`; `dist/` is already in it. npm may
warn that ma's install scripts were blocked (`prepare: npm run build`); that is expected and needs
no approval, since `dist/` is in the archive.

How far behind main an install is: `node_modules/ma/package.json` has `gitHead`, the main commit it
was packed from. Compare it with main on GitHub at
`https://github.com/public/ma/compare/<gitHead>...main` (put the `gitHead` value in place of
`<gitHead>`), or in a clone of ma:

```sh
git fetch origin main
git rev-list --count <gitHead>..origin/main
```

If `npm ci` fails on the archive's checksum (`EINTEGRITY`), GitHub does not promise that an archive
stays the same byte for byte, and npm records the archive's checksum in `package-lock.json`. A
checksum failure can also mean the content changed, so first compare the archive's files with the
commit you pinned; only if they are equal, renew ma's entry in the lock. Put the package commit from
your `package.json` URL in `COMMIT` and compare:

```sh
COMMIT=<package commit>
CHECK=$(mktemp -d)
git clone --filter=blob:none --no-checkout --single-branch --branch package https://github.com/public/ma.git "$CHECK/ma-check"
git -C "$CHECK/ma-check" checkout "$COMMIT" -- .
mkdir "$CHECK/archive"
curl -L -o "$CHECK/ma.tar.gz" "https://codeload.github.com/public/ma/tar.gz/$COMMIT"
tar -xzf "$CHECK/ma.tar.gz" -C "$CHECK/archive" --strip-components=1
diff -r --exclude=.git "$CHECK/ma-check" "$CHECK/archive"   # no output means the files are equal
```

If `diff` shows differences, stop and do not install. If it prints nothing, renew only ma's entry in
`package-lock.json` (remove that entry and let npm write it again), then install:

```sh
node -e "const fs=require('fs'),p='package-lock.json',l=JSON.parse(fs.readFileSync(p));delete l.packages['node_modules/ma'];fs.writeFileSync(p,JSON.stringify(l,null,2)+'\n')"
npm install --package-lock-only
npm ci
```

The other entries in the lock stay as they were. Check that
`node_modules/ma/package.json`'s `gitHead` is still the main commit you meant.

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
