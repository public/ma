// Builds ma's site (ma.prol.etari.at) into dist-site/: the homepage at /, the docs at /docs/ and
// the Storybook at /storybook/. Run it with `npm run site` (which builds dist/ first).
//
// The site is served with a CSP that allows no inline script or style, so the pages' scripts are
// bundled here (lit included) and the docs' import map, which only the development server needs,
// is taken out. `--no-storybook` leaves the Storybook out (it needs storybook/node_modules).
import { build } from 'esbuild';
import { marked } from 'marked';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, relative, dirname } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const out = join(root, 'dist-site');
const storybook = !process.argv.includes('--no-storybook');

if (!existsSync(join(root, 'dist/elements'))) throw new Error('site: no dist/: run `npm run build` first');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

// ma's styles and fonts, where the pages' links expect them, and its public assets (the logo's pen strokes).
for (const p of ['src/ma.css', 'src/styles', 'src/fonts', 'assets']) cpSync(join(root, p), join(out, p), { recursive: true });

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

// The docs' Markdown (docs/**/*.md) as pages on ma, beside the examples: README.md is the docs'
// index. Links between .md files become links between pages; headings get GitHub's ids, so links
// to a section work on the site as on the forge.
const slug = t => t.toLowerCase().replace(/<[^>]+>/g, '').replace(/[^\p{L}\p{N}\s-]/gu, '').trim().replace(/\s/g, '-');
marked.use({
  gfm: true,
  renderer: {
    heading({ tokens, depth }) { const t = this.parser.parseInline(tokens); return `<h${depth} id="${slug(t)}">${t}</h${depth}>\n`; },
    link({ href, title, tokens }) {
      const text = this.parser.parseInline(tokens);
      if (!/^[a-z]+:|^#|^\//i.test(href)) href = href.replace(/(^|\/)README\.md(?=#|$)/, '$1index.html').replace(/\.md(?=#|$)/, '.html');
      return `<a href="${href}"${title ? ` title="${title}"` : ''}>${text}</a>`;
    },
  },
});
const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');
function markdown(dir) {
  for (const f of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, f.name);
    if (f.isDirectory()) { markdown(p); continue; }
    if (!f.name.endsWith('.md')) continue;
    const md = readFileSync(p, 'utf8').replace(/^---\n[\s\S]*?\n---\n/, ''), rel = relative(join(root, 'docs'), p);
    const title = (md.match(/^# (.+)$/m) || [, 'ma'])[1].replace(/[`*]/g, '');
    const kind = rel.startsWith('../skills/') ? 'skill' : rel.split('/').length > 1 ? rel.split('/')[0].replace('-', ' ') : 'docs';
    const out_ = join(out, 'docs', rel.replace(/README\.md$/, 'index.html').replace(/\.md$/, '.html'));
    mkdirSync(dirname(out_), { recursive: true });
    writeFileSync(out_, `<!doctype html>
<html lang="en" data-ma-depth="${rel === 'README.md' ? 1 : 2}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · ma</title>
<link rel="icon" href="/assets/logos/ma/icon.svg" type="image/svg+xml"><link rel="icon" href="/assets/logos/ma/icon-32.png" sizes="32x32"><link rel="apple-touch-icon" href="/assets/logos/ma/icon-180.png">
<link rel="stylesheet" href="/src/ma.css">
<link rel="stylesheet" href="/src/styles/rooms.css">
<link rel="stylesheet" href="/docs/docs.css">
<script type="module" src="/docs/docs.js" blocking="render"></script>
</head>
<body class="ma-light">
<header class="corridor" data-ma-corridor><b><a href="/">ma</a></b><nav><a href="/docs/"${rel === 'README.md' ? ' aria-current=page' : ''}>docs</a><a href="/docs/rooms.html">examples</a><a href="/storybook/">storybook</a></nav><span></span></header>
<main class="ma-grid">
<article class="doc ma-sub"><p class="eyebrow">${esc(kind)}</p>
${marked.parse(md)}</article>
</main>
</body>
</html>
`);
  }
}
markdown(join(root, 'docs'));
markdown(join(root, 'skills'));   // the docs link the review skill: /skills/…

if (storybook) {
  execFileSync('npm', ['run', 'build', '--', '--quiet'], { cwd: join(root, 'storybook'), stdio: 'inherit' });
  cpSync(join(root, 'storybook/dist'), join(out, 'storybook'), { recursive: true });
}
console.log(`site: dist-site/ (${storybook ? 'with' : 'without'} the Storybook)`);

// Nothing private (vendor/: no licence to publish it) may be in what the site serves.
execFileSync('node', [join(root, 'scripts/check-private.mjs'), '--site'], { stdio: 'inherit' });
