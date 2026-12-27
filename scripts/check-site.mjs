// The built site (dist-site/, from `npm run site`) works below a path as well as at a host's root:
// every link of its own is relative and leads to a file that is there,
// each page carries its CSP before anything the policy governs, and each opts in to view transitions
// (Chromium logs an error in a page without that, reached from one with it). ma's own pages do so
// inline too, where a late stylesheet can't be too late for it, under a CSP that allows that style.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const site = join(root, 'dist-site');
const home = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).homepage;

const found = [];
let links = 0;
function link(file, url) {
  const bad = why => found.push(`${relative(site, file)}: ${why}: ${url}`);
  if (url.startsWith(home)) return bad('the site\'s own link is not relative');
  if (/^[a-z][a-z0-9+.-]*:/i.test(url) || /^(#|\?|$)/.test(url)) return;
  if (url.startsWith('/')) return bad('a link to /');
  links++;
  let to = resolve(dirname(file), decodeURIComponent(url.split(/[?#]/)[0]));
  if (to !== site && !to.startsWith(site + '/')) return bad('leads out of the site');
  if (existsSync(to) && statSync(to).isDirectory()) to = join(to, 'index.html');
  if (!existsSync(to)) bad('no such file');
}

const jsImports = (file, js) => { for (const m of js.matchAll(/(?:\bfrom|\bimport)\s*\(?\s*["'](\.{0,2}\/[^"'\s]*)["']/g)) link(file, m[1]); };
const cssLinks = (file, css) => { for (const m of css.matchAll(/url\(\s*["']?([^"')]*)["']?\s*\)|@import\s*["']([^"']+)["']/g)) link(file, m[1] ?? m[2]); };

let pages = 0;
for (const name of readdirSync(site, { recursive: true })) {
  const file = join(site, name);
  if (!/\.(html|css|js|mjs|svg|json)$/.test(name)) continue;
  const text = readFileSync(file, 'utf8');
  if (/\.(html|svg)$/.test(name)) {
    // what a script or a comment holds is not a tag of the page
    const markup = text.replace(/<!--.*?-->/gs, '').replace(/(<script\b[^>]*>).*?<\/script>/gs, '$1');
    for (const [tag] of markup.matchAll(/<[a-z][^<>]*>/gi))
      for (const m of tag.matchAll(/\s(?:xlink:)?(?:href|src|action|poster)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) link(file, m[1] ?? m[2]);
    for (const m of text.matchAll(/<script\b[^>]*>(.*?)<\/script>/gs)) jsImports(file, m[1]);
    for (const m of markup.matchAll(/<style\b[^>]*>(.*?)<\/style>/gs)) cssLinks(file, m[1]);
    if (name.endsWith('.html')) {
      pages++;
      if (!/<head>\s*<meta http-equiv="Content-Security-Policy" content="default-src 'self'; [^"]+">/.test(text)) found.push(`${name}: no CSP at the start of its head`);
      // iframe.html is only ever a frame
      if (name === 'storybook/index.html') {
        if (!/<style>[^<]*@view-transition\s*\{\s*navigation:\s*auto/.test(text)) found.push(`${name}: does not opt in to view transitions`);
      } else if (!name.startsWith('storybook/')) {
        const [, policy, style] = text.match(/<head>\s*<meta [^>]*content="([^"]+)">\s*<style>(@view-transition\{navigation:auto\})<\/style>/) ?? [];
        if (!style) found.push(`${name}: no inline opt-in to view transitions after its CSP`);
        else if (!policy.includes(`style-src 'self' 'sha256-${createHash('sha256').update(style).digest('base64')}';`)) found.push(`${name}: its CSP does not allow its inline style`);
      }
    }
  } else if (name.endsWith('.css')) cssLinks(file, text);
  // the Storybook's own prebuilt manager holds sample code that only looks like imports
  else if (/js$/.test(name) && !name.startsWith('storybook/sb-')) {
    jsImports(file, text);
    // ma's own scripts name no path from the root (the Storybook's are its own build's)
    if (!name.startsWith('storybook/')) for (const m of text.matchAll(/["'`](\/(?:assets|chunks|docs|skills|src|storybook)\b[^"'`\s]*)/g)) link(file, m[1]);
  }
}
for (const page of ['index.html', 'docs/index.html', 'storybook/index.html', 'storybook/iframe.html'])
  if (!existsSync(join(site, page))) found.push(`${page}: missing`);

if (found.length) {
  console.error(found.join('\n'));
  console.error(`check:site: ${found.length} problem(s)`);
  process.exit(1);
}
console.log(`check:site: ${pages} pages, ${links} links of their own, all relative and there`);
