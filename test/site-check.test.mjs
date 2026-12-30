import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { transformSync } from 'esbuild';

const checker = resolve('scripts/check-site.mjs');
const headFor = prefix => `<head><meta http-equiv="Content-Security-Policy" content="default-src 'self'; style-src 'self';"><link rel="stylesheet" href="${prefix}view-transition.css"></head>`;
const head = headFor('');
const storyHead = `<head><meta http-equiv="Content-Security-Policy" content="default-src 'self'; style-src 'self';"><style>@view-transition { navigation: auto }</style></head>`;

test('rendered apostrophe heading has the GitHub fragment', () => {
  const html = readFileSync('dist-site/docs/how-to/use-ma-in-an-app.html', 'utf8');
  assert.match(html, /id="show-the-skill-in-an-agents-skill-list"/);
});

test('the skill page carries impeccable’s licence beside it, unchanged', () => {
  const dir = 'skills/ma-design-review';
  const html = readFileSync(join('dist-site', dir, 'SKILL.html'), 'utf8');
  assert.match(html, /LICENSE-impeccable.*beside this file/s);
  assert.deepEqual(readFileSync(join('dist-site', dir, 'LICENSE-impeccable')), readFileSync(join(dir, 'LICENSE-impeccable')));
});

test('site checker catches missing anchors and root navigation', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ma-site-check-'));
  try {
    mkdirSync(join(dir, 'docs')); mkdirSync(join(dir, 'storybook'));
    const put = (name, data) => writeFileSync(join(dir, name), data);
    const run = () => spawnSync(process.execPath, [checker], { env: { ...process.env, MA_SITE_DIR: dir }, encoding: 'utf8' });
    put('index.html', `${head}<a href="docs/#agents-skill">link</a><script src="site.js"></script>`);
    put('docs/index.html', `${headFor('../')}<h1 id="agents-skill">Agent&#39;s skill</h1>`);
    put('view-transition.css', '@view-transition { navigation: auto; }');
    put('storybook/index.html', storyHead); put('storybook/iframe.html', storyHead);
    put('site.js', "location.href='./docs/'");
    let result = run(); assert.equal(result.status, 0, result.stderr);
    put('index.html', `${head}<a href="docs/#missing">link</a>`);
    result = run(); assert.notEqual(result.status, 0); assert.match(result.stderr, /no such anchor.*#missing/);
    put('index.html', `${head}<script src="site.js"></script>`); put('site.js', "location.href='/'");
    result = run(); assert.notEqual(result.status, 0); assert.match(result.stderr, /a link to \/: \//);
    put('site.js', transformSync("window.location.pathname = '/'", { minify: true }).code);
    result = run(); assert.notEqual(result.status, 0); assert.match(result.stderr, /a link to \/: \//);
    put('site.js', 'console.log("location.href=\'/\'")');
    result = run(); assert.equal(result.status, 0, result.stderr);
    put('index.html', `${head}<a href="#missing">link</a><template><h2 id="missing">inert</h2></template>`);
    result = run(); assert.notEqual(result.status, 0); assert.match(result.stderr, /no such anchor.*#missing/);
    put('index.html', `${head}<a href="#known#typo">link</a><h2 id="known">Known</h2>`);
    result = run(); assert.notEqual(result.status, 0); assert.match(result.stderr, /no such anchor.*#known#typo/);
    put('index.html', `${head}<a href="#top">top</a>`);
    result = run(); assert.equal(result.status, 0, result.stderr);
    put('index.html', `${head.replace('<link rel="stylesheet" href="view-transition.css">', '<style>@view-transition{navigation:auto}</style>')}<a href="#top">top</a>`);
    result = run(); assert.notEqual(result.status, 0); assert.match(result.stderr, /no early view-transition stylesheet|inline style/);
    put('index.html', head);
    put('view-transition.css', 'body { color: black }');
    result = run(); assert.notEqual(result.status, 0); assert.match(result.stderr, /no opt-in to view transitions/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
