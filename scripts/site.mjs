// Builds ma's site into dist-site/: the homepage, the docs in docs/ and the Storybook in
// storybook/. Run it with `npm run site` (which builds dist/ first). The site is published below
// a path (package.json's "homepage"), so its own links are all relative: the same files work at
// a host's root too.
//
// Each page carries a CSP in a meta tag that allows no inline script and, on ma's own pages, one
// inline style (OPT_IN, by its hash), so the pages' scripts are bundled here (lit included) and the
// docs' import map, which only the development server needs, is taken out. `--no-storybook` leaves the Storybook out (it needs
// storybook/node_modules).
import { build } from 'esbuild';
import { marked } from 'marked';
import GithubSlugger from 'github-slugger';
import { parseFragment } from 'parse5';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = new URL('..', import.meta.url).pathname;
const out = join(root, 'dist-site');
const storybook = !process.argv.includes('--no-storybook');
const { homepage } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

// ma's pages opt in to view transitions in rooms.css, which can arrive after the parser has reached
// <body>; Chromium then skips the transition. So each page of the built site says it inline too.
const OPT_IN = '@view-transition{navigation:auto}';

// The policies. A meta tag can't say frame-ancestors, and governs only what comes after it.
const CSP = {
  // ma's own pages: no inline script, and no inline style but OPT_IN.
  pages: `default-src 'self'; script-src 'self'; style-src 'self' 'sha256-${createHash('sha256').update(OPT_IN).digest('base64')}'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'`,
  // Storybook's generated pages carry inline scripts and styles, and frame each other.
  storybook: "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'",
};
function withCsp(html, policy) {
  if (!html.includes('<head>')) throw new Error('site: a page without <head>');
  // the Storybook's pages opt in through its own head (storybook/.storybook/manager-head.html)
  const style = policy === CSP.pages ? `\n<style>${OPT_IN}</style>` : '';
  return html.replace('<head>', `<head>\n<meta http-equiv="Content-Security-Policy" content="${policy}">${style}`);
}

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
      let html = readFileSync(join(dir, f), 'utf8').replace(/<script type="importmap">.*?<\/script>\n?/s, '');
      // the homepage moves up from site/ to the root
      if (!to) html = html.replace(/(\s(?:href|src)=")\.\.\//g, '$1');
      if (/<script(?![^>]*\ssrc=)[^>]*>|\sstyle="/.test(html)) throw new Error(`site: ${from}/${f} has an inline script or style attribute`);
      writeFileSync(join(out, to, f), withCsp(html, CSP.pages));
    } else if (f.endsWith('.css') || f.endsWith('.svg')) cpSync(join(dir, f), join(out, to, f));
    else if (f.endsWith('.js')) entries.push({ in: join(dir, f), out: join(to, f.replace(/\.js$/, '')) });
  }
}
await build({
  entryPoints: entries, outdir: out, bundle: true, splitting: true, format: 'esm', minify: true,
  chunkNames: 'chunks/[name]-[hash]', target: 'es2022', legalComments: 'linked', logLevel: 'warning',
});
// Light ink makes its pictures in a worker it finds beside its own code (wet-ink's mark-worker.js, by
// new URL(…, import.meta.url)); bundled, that code may sit in any script folder, so the worker is in each.
// Without it light ink still draws, making its pictures on the main thread.
await build({
  entryPoints: [fileURLToPath(import.meta.resolve('wet-ink/svg/mark-worker.js'))], outfile: join(out, 'chunks', 'mark-worker.js'),
  bundle: true, format: 'esm', minify: true, target: 'es2022', legalComments: 'linked', logLevel: 'warning',
});
for (const to of ['', 'docs']) cpSync(join(out, 'chunks', 'mark-worker.js'), join(out, to, 'mark-worker.js'));

// The docs' Markdown (docs/**/*.md) as pages on ma, beside the examples: README.md is the docs'
// index. Links between .md files become links between pages; headings get GitHub's ids, so links
// to a section work on the site as they do in the repository.
let base;   // from the Markdown page being written to the site's root: '../', '../../', …
const slugger = new GithubSlugger();
// Parse the rendered inline HTML to get the heading's text, including decoded entities.
const headingText = node => node.nodeName === '#text' ? node.value : (node.childNodes ?? []).map(headingText).join('');
marked.use({
  gfm: true,
  renderer: {
    heading({ tokens, depth }) {
      const t = this.parser.parseInline(tokens);
      // a line may break after a slash between words (typography/layout), outside tags
      const text = t.replace(/<[^>]*>|(?<=\w)\/(?=\w)/g, m => m === '/' ? '/<wbr>' : m);
      return `<h${depth} id="${slugger.slug(headingText(parseFragment(t)))}">${text}</h${depth}>\n`;
    },
    link({ href, title, tokens }) {
      const text = this.parser.parseInline(tokens);
      // the site's own address, which Markdown needs on GitHub, stays on the site that serves the page
      if (href.startsWith(homepage)) href = base + href.slice(homepage.length);
      else if (!/^[a-z]+:|^#|^\//i.test(href)) href = href.replace(/(^|\/)README\.md(?=#|$)/, '$1index.html').replace(/\.md(?=#|$)/, '.html');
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
    slugger.reset();
    const title = (md.match(/^# (.+)$/m) || [, 'ma'])[1].replace(/[`*]/g, '');
    const kind = rel.startsWith('../skills/') ? 'skill' : rel.split('/').length > 1 ? rel.split('/')[0].replace('-', ' ') : 'docs';
    const out_ = join(out, 'docs', rel.replace(/README\.md$/, 'index.html').replace(/\.md$/, '.html'));
    mkdirSync(dirname(out_), { recursive: true });
    base = `${relative(dirname(out_), out) || '.'}/`;
    writeFileSync(out_, withCsp(`<!doctype html>
<html lang="en" data-ma-depth="${rel === 'README.md' ? 1 : 2}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · ma</title>
<link rel="icon" href="${base}assets/logos/ma/icon.svg" type="image/svg+xml"><link rel="icon" href="${base}assets/logos/ma/icon-32.png" sizes="32x32"><link rel="apple-touch-icon" href="${base}assets/logos/ma/icon-180.png">
<link rel="stylesheet" href="${base}src/ma.css">
<link rel="stylesheet" href="${base}src/styles/rooms.css">
<link rel="stylesheet" href="${base}docs/docs.css">
<script type="module" src="${base}docs/docs.js" blocking="render"></script>
</head>
<body class="ma-light">
<header class="corridor ma-dark" data-ma-corridor><b><a href="${base}">ma</a></b><nav><a href="${base}docs/" aria-current=${rel === 'README.md' ? 'page' : 'true'}>docs</a><a href="${base}docs/rooms.html">examples</a><a href="${base}storybook/">storybook</a></nav><span></span></header>
<main class="ma-grid">
<article class="doc ma-sub"><p class="eyebrow">${esc(kind)}</p>
${marked.parse(md)}</article>
</main>
</body>
</html>
`, CSP.pages));
  }
}
markdown(join(root, 'docs'));
markdown(join(root, 'skills'));   // the docs link the review skill: /skills/…

if (storybook) {
  execFileSync('npm', ['run', 'build', '--', '--quiet'], { cwd: join(root, 'storybook'), stdio: 'inherit' });
  cpSync(join(root, 'storybook/dist'), join(out, 'storybook'), { recursive: true });
  for (const f of ['index.html', 'iframe.html']) {
    const p = join(out, 'storybook', f);
    writeFileSync(p, withCsp(readFileSync(p, 'utf8'), CSP.storybook));
  }
}
console.log(`site: dist-site/ (${storybook ? 'with' : 'without'} the Storybook)`);
