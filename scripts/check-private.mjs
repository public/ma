// Fails if anything private is in what ma publishes: its npm package (npm pack's file list) and,
// with --site, the built site (dist-site/, the Storybook included). vendor/ holds code ma may use
// in private but has no licence to publish (vendor/pen/VENDOR.md), so neither its paths nor any of
// the strings below may appear. The strings are ones a minifier keeps: file names, text and shader
// source, not JavaScript names.
//   node scripts/check-private.mjs          the package (run after npm run build)
//   node scripts/check-private.mjs --site   the package and dist-site/ (run after npm run site)
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const PATHS = [/(^|\/)vendor(\/|$)/, /wet-?ink/i, /brown_photostudio/];
const STRINGS = ['Wet Ink', 'vendor/pen', 'ma-renderer', 'brown_photostudio', 'InkSimulation', 'SceneRenderer', 'wettedShare', 'sinkingFlow', 'touchingShare', 'u_scatterTaps'];

/** what is wrong with one published file, if anything */
function problems(name, bytes) {
  const found = PATHS.filter(p => p.test(name)).map(p => `its path matches ${p}`);
  const text = bytes.toString('latin1');
  for (const s of STRINGS) if (text.includes(s)) found.push(`it contains "${s}"`);
  return found.map(f => `${name}: ${f}`);
}

function walk(dir) {
  return readdirSync(dir).flatMap(f => { const p = join(dir, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
}

const failures = [];

// The package: exactly the files npm would pack.
const [pack] = JSON.parse(execFileSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }));
for (const { path } of pack.files) failures.push(...problems(`package/${path}`, readFileSync(join(root, path))));
console.log(`check-private: npm package, ${pack.files.length} files`);

if (process.argv.includes('--site')) {
  const site = join(root, 'dist-site');
  if (!existsSync(site)) throw new Error('check-private: no dist-site/: run `npm run site` first');
  const files = walk(site);
  for (const f of files) failures.push(...problems(`dist-site/${relative(site, f)}`, readFileSync(f)));
  console.log(`check-private: dist-site, ${files.length} files`);
}

if (failures.length) {
  console.error(`check-private: private code would be published:\n  ${failures.join('\n  ')}`);
  process.exit(1);
}
console.log('check-private: nothing private');
