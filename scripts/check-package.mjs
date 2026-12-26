// Fails unless a fresh checkout packs into a usable package: npm pack's prepack script builds dist/
// (which is not in the repository), and every path package.json exports, the stylesheet ma/ma.css
// above all, is a file in the package. Packs a copy of the checkout without dist/, so it checks
// what npm pack or npm publish makes from a fresh clone, not this checkout's own build. (An install
// straight from a git URL runs prepare, which builds dist/ too.)
// The guide for building screens with ma, the design review skill and "Use ma in an app" must be in
// the package too, and every relative link in them must lead to something the package has; so must
// the licence of the text the skill adapts, which it names without a link.
//   node scripts/check-package.mjs
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, posix } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const copy = mkdtempSync(join(tmpdir(), 'ma-pack-'));
const guide = 'docs/how-to/build-a-screen.md';
const skill = 'skills/ma-design-review/SKILL.md';
const inApps = 'docs/how-to/use-ma-in-an-app.md';
const notice = 'skills/ma-design-review/LICENSE-impeccable';
const failures = [];
try {
  /* the checkout's files (tracked, and new ones not ignored, vendor/ included, as a clone has it),
     without dist/ or node_modules/ */
  const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean);
  for (const f of files) {
    if (/^(dist|node_modules)\//.test(f)) continue;
    mkdirSync(join(copy, dirname(f)), { recursive: true });
    try { cpSync(join(root, f), join(copy, f)); } catch { /* deleted in the working tree */ }
  }
  symlinkSync(join(root, 'node_modules'), join(copy, 'node_modules'));
  /* with scripts: prepack runs, as it does for npm pack and npm publish */
  const [pack] = JSON.parse(execFileSync('npm', ['pack', '--dry-run', '--json'], { cwd: copy, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }));
  const packed = new Set(pack.files.map(f => f.path));
  if (!packed.has('dist/elements/all.js')) failures.push('dist/ is not in the package: prepack must build it');
  for (const p of packed) if (/(^|\/)vendor(\/|$)/.test(p)) failures.push(`${p} is in the package: vendor/ is left out of it, for its size`);
  if (pkg.exports['./ma.css'] !== './src/ma.css') failures.push(`ma/ma.css must export ./src/ma.css (the <link> path the docs give), not ${pkg.exports['./ma.css']}`);
  for (const [name, target] of Object.entries(pkg.exports)) {
    const path = target.replace(/^\.\//, '');
    const ok = path.includes('*') ? [...packed].some(p => p.startsWith(path.slice(0, path.indexOf('*')))) : packed.has(path);
    if (!ok) failures.push(`export ${name} (${target}) is not a file in the package`);
  }
  if (!packed.has(notice)) failures.push(`${notice} is not in the package: the skill adapts Apache-2.0 text`);
  for (const doc of [guide, skill, inApps]) {
    if (!packed.has(doc)) { failures.push(`${doc} is not in the package`); continue; }
    for (const [, link] of readFileSync(join(copy, doc), 'utf8').matchAll(/\]\(([^)\s]+)[^)]*\)/g)) {
      /* other sites, and headings on the same page, are not the package's to have */
      if (/^([a-z]+:|#)/i.test(link)) continue;
      const path = posix.join(posix.dirname(doc), link.split('#')[0]);
      const ok = path.endsWith('/') ? [...packed].some(p => p.startsWith(path)) : packed.has(path);
      if (!ok) failures.push(`${doc} links to ${link}, which is not in the package`);
    }
  }
  /* pi reads the frontmatter as strict YAML and drops a skill it can't parse: ': ' or ' #' in an
     unquoted value is the way prose breaks it */
  if (/^description: (?![>|"'])[^\n]*(: | #)/m.test(readFileSync(join(copy, skill), 'utf8'))) failures.push(`${skill}: quote or fold the description, it is not valid YAML`);
  console.log(`check-package: npm package from a fresh checkout, ${packed.size} files`);
} finally { rmSync(copy, { recursive: true, force: true }); }
if (failures.length) { console.error(`check-package:\n  ${failures.join('\n  ')}`); process.exit(1); }
console.log('check-package: prepack builds dist/, every export is in the package, and so are the guide and the skill with what they link');
