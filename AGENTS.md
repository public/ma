# Changing ma itself

[OVAL.md](OVAL.md) records the operator's project direction and trade-offs.

This file is for changing ma's own repository. To build a screen with ma, here or in an app, read
[Building with ma](docs/how-to/build-a-screen.md): what a screen must do, the order to build it in,
what Alex wants and how to check a page. What ma adds or changes is held to it too.

## Build, test and check

You need Node.js 22 or later, and Chrome or Chromium for the tests.

```sh
npm install         # also builds dist/
npm run typecheck
npm test            # set CHROME_PATH if Chrome isn't /usr/bin/google-chrome
```

[docs/how-to/develop-ma.md](docs/how-to/develop-ma.md) has the build, the tests and every check CI
runs. A new attribute, slot, part or token on a component goes into the components reference in the
same change, and into its JSDoc (what it is for, what it is not for); `npm run check:reference`
fails otherwise.

## The maintainers' tools

A visitor can skip this: nothing above needs it. The maintainers track issues in Beads and use mf,
their forge's client, and fp. Once per clone (a new worktree shares its clone's), and safe to run
again:

```sh
mf setup            # credentials, Beads, the hooks that run mf prime, the microforge skill
fp install-hooks    # fp's advice when a branch for an issue starts, and before each commit
```

Before changing files, `fp plan FILE...` says *consider refactoring first* or *fine to change*,
which files usually change with them, and where to test; before a commit, the pre-commit hook
prints `fp review`'s advice. Both are advice, not rules: act on them within your task, or say why
not in the issue.
