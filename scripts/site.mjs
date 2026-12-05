// Builds ma's site (ma.prol.etari.at) into dist-site/: the homepage at /, the docs at /docs/ and
// the Storybook at /storybook/. Run it with `npm run site` (which builds dist/ first).
//
// The site is served with a CSP that allows no inline script or style, so the pages' scripts are
// bundled here (lit included) and the docs' import map, which only the development server needs,
// is taken out. `--no-storybook` leaves the Storybook out (it needs storybook/node_modules).
import { build } from 'esbuild';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const out = join(root, 'dist-site');
const storybook = !process.argv.includes('--no-storybook');

if (!existsSync(join(root, 'dist/elements'))) throw new Error('site: no dist/: run `npm run build` first');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

// ma's styles and fonts, where the pages' links expect them.
for (const p of ['src/ma.css', 'src/styles', 'src/fonts']) cpSync(join(root, p), join(out, p), { recursive: true });

// The pages: the homepage (site/) and the docs (docs/), each script bundled on its own.
const pages = [['site', ''], ['docs', 'docs']];
const entries = [];
for (const [from, to] of pages) {
  const dir = join(root, from);
  mkdirSync(join(out, to), { recursive: true });
  for (const f of readdirSync(dir)) {
    if (f.endsWith('.html')) {
      const html = readFileSync(join(dir, f), 'utf8').replace(/<script type="importmap">.*?<\/script>\n?/s, '');
      if (/<script(?![^>]*\ssrc=)[^>]*>|\sstyle="/.test(html)) throw new Error(`site: ${from}/${f} has an inline script or style attribute`);
      writeFileSync(join(out, to, f), html);
    } else if (f.endsWith('.css') || f.endsWith('.svg')) cpSync(join(dir, f), join(out, to, f));
    else if (f.endsWith('.js')) entries.push({ in: join(dir, f), out: join(to, f.replace(/\.js$/, '')) });
  }
}
await build({
  entryPoints: entries, outdir: out, bundle: true, splitting: true, format: 'esm', minify: true,
  chunkNames: 'chunks/[name]-[hash]', target: 'es2022', legalComments: 'linked', logLevel: 'warning',
});

if (storybook) {
  execFileSync('npm', ['run', 'build', '--', '--quiet'], { cwd: join(root, 'storybook'), stdio: 'inherit' });
  cpSync(join(root, 'storybook/dist'), join(out, 'storybook'), { recursive: true });
}
console.log(`site: dist-site/ (${storybook ? 'with' : 'without'} the Storybook)`);
