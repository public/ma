// The built site (dist-site/, from `npm run site`) works below a path as well as at a host's root:
// every link of its own is relative and leads to a file that is there,
// each page carries its CSP before anything the policy governs, and each opts in to view transitions
// (Chromium logs an error in a page without that, reached from one with it). Ma's own pages load
// their opt-in stylesheet immediately after the CSP, without requiring an inline-style exception.
// A page with a corridor marks its section's link there.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { parse } from 'parse5';
import { parse as parseJavaScript } from 'acorn';

const root = new URL('..', import.meta.url).pathname;
const site = resolve(process.env.MA_SITE_DIR ?? join(root, 'dist-site'));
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

// Check fragments in actual HTML links against parsed ids (including entity decoding).
const ids = new Map();
function walk(node, visit) {
  visit(node);
  for (const child of node.childNodes ?? []) walk(child, visit);
}
function anchor(file, href) {
  if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('//') || !href.includes('#')) return;
  const hash = href.indexOf('#');
  const path = href.slice(0, hash), fragment = href.slice(hash + 1);
  if (!fragment || fragment === 'top') return;
  let target = resolve(dirname(file), decodeURIComponent(path.split('?')[0]) || '.');
  if (!path || path.startsWith('?')) target = file;
  else if (existsSync(target) && statSync(target).isDirectory()) target = join(target, 'index.html');
  if (!target.startsWith(site + '/') || !target.endsWith('.html') || !existsSync(target)) return;
  if (!ids.has(target)) {
    const values = new Set();
    walk(parse(readFileSync(target, 'utf8')), node => {
      for (const attr of node.attrs ?? []) if (attr.name === 'id' || (node.tagName === 'a' && attr.name === 'name')) values.add(attr.value);
    });
    ids.set(target, values);
  }
  if (!ids.get(target).has(decodeURIComponent(fragment))) found.push(`${relative(site, file)}: no such anchor: ${href}`);
}

const jsImports = (file, js) => { for (const m of js.matchAll(/(?:\bfrom|\bimport)\s*\(?\s*["'](\.{0,2}\/[^"'\s]*)["']/g)) link(file, m[1]); };
const rootNavigation = (file, js) => {
  const property = (node, names) => node?.type === 'MemberExpression' && !node.computed && names.includes(node.property.name);
  const location = node => node?.type === 'Identifier' && node.name === 'location' ||
    property(node, ['location']) && node.object.type === 'Identifier' && /^(window|document|globalThis)$/.test(node.object.name);
  const locationProperty = (node, names) => property(node, names) && location(node.object);
  const check = node => {
    const value = node?.type === 'Literal' ? node.value : node?.type === 'TemplateLiteral' && node.expressions.length === 0 ? node.quasis[0].value.cooked : null;
    if (typeof value === 'string' && value.startsWith('/')) link(file, value);
  };
  const visit = node => {
    if (!node || typeof node !== 'object') return;
    if (node.type === 'AssignmentExpression' && node.operator === '=' &&
        (location(node.left) || locationProperty(node.left, ['href', 'pathname']))) check(node.right);
    if (node.type === 'CallExpression' && locationProperty(node.callee, ['assign', 'replace'])) check(node.arguments[0]);
    for (const value of Object.values(node)) if (Array.isArray(value)) value.forEach(visit); else if (value && typeof value === 'object') visit(value);
  };
  visit(parseJavaScript(js, { ecmaVersion: 'latest', sourceType: 'module', allowReturnOutsideFunction: true }));
};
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
    if (name.endsWith('.html') && !name.startsWith('storybook/')) walk(parse(text), node => {
      if (node.tagName === 'a') {
        const href = node.attrs?.find(a => a.name === 'href')?.value;
        if (href) anchor(file, href);
      }
    });
    for (const m of text.matchAll(/<script\b[^>]*>(.*?)<\/script>/gs)) {
      jsImports(file, m[1]);
      if (!name.startsWith('storybook/')) rootNavigation(file, m[1]);
    }
    for (const m of markup.matchAll(/<style\b[^>]*>(.*?)<\/style>/gs)) cssLinks(file, m[1]);
    if (name.endsWith('.html')) {
      pages++;
      const corridor = markup.match(/<header\b[^>]*\sdata-ma-corridor\b[^>]*>.*?<\/header>/s)?.[0];
      if (corridor && (corridor.match(/<a\b[^>]*\saria-current=/g) ?? []).length !== 1) found.push(`${name}: its corridor does not mark one link as current`);
      if (!/<head>\s*<meta http-equiv="Content-Security-Policy" content="default-src 'self'; [^"]+">/.test(text)) found.push(`${name}: no CSP at the start of its head`);
      // iframe.html is only ever a frame
      if (name === 'storybook/index.html') {
        if (!/<style>[^<]*@view-transition\s*\{\s*navigation:\s*auto/.test(text)) found.push(`${name}: does not opt in to view transitions`);
      } else if (!name.startsWith('storybook/')) {
        const [, policy, href] = text.match(/<head>\s*<meta [^>]*content="([^"]+)">\s*<link rel="stylesheet" href="([^"]+)">/) ?? [];
        const expected = relative(dirname(file), join(site, 'view-transition.css')).split('\\').join('/');
        if (href !== expected) found.push(`${name}: no early view-transition stylesheet after its CSP`);
        if (!policy || !/(?:^|;)\s*style-src 'self'\s*;/.test(policy)) found.push(`${name}: CSP must allow only same-origin styles`);
        if ([...markup.matchAll(/<[a-z][^<>]*>/gi)].some(([tag]) => /^<style\b/i.test(tag) || /\sstyle\s*=/i.test(tag))) found.push(`${name}: inline style violates a strict CSP`);
      }
    }
  } else if (name.endsWith('.css')) cssLinks(file, text);
  // the Storybook's own prebuilt manager holds sample code that only looks like imports
  else if (/js$/.test(name) && !name.startsWith('storybook/sb-')) {
    jsImports(file, text);
    // ma's own scripts name no path from the root (the Storybook's are its own build's)
    if (!name.startsWith('storybook/')) {
      for (const m of text.matchAll(/["'`](\/(?:assets|chunks|docs|skills|src|storybook)\b[^"'`\s]*)/g)) link(file, m[1]);
      // Navigation to / also escapes a site hosted below a path.
      rootNavigation(file, text);
    }
  }
}
const optIn = join(site, 'view-transition.css');
if (!existsSync(optIn) || !/@view-transition\s*\{\s*navigation:\s*auto\s*;?\s*\}/.test(readFileSync(optIn, 'utf8'))) {
  found.push('view-transition.css: no opt-in to view transitions');
}
for (const page of ['index.html', 'docs/index.html', 'storybook/index.html', 'storybook/iframe.html'])
  if (!existsSync(join(site, page))) found.push(`${page}: missing`);

if (found.length) {
  console.error(found.join('\n'));
  console.error(`check:site: ${found.length} problem(s)`);
  process.exit(1);
}
console.log(`check:site: ${pages} pages, ${links} links of their own, all relative and there`);
