import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { transformSync } from 'esbuild';

const checker = resolve('scripts/check-site.mjs');
const style = '@view-transition{navigation:auto}';
const hash = createHash('sha256').update(style).digest('base64');
const head = `<head><meta http-equiv="Content-Security-Policy" content="default-src 'self'; style-src 'self' 'sha256-${hash}';"><style>${style}</style></head>`;
const storyHead = `<head><meta http-equiv="Content-Security-Policy" content="default-src 'self'; style-src 'self';"><style>@view-transition { navigation: auto }</style></head>`;

test('rendered apostrophe heading has the GitHub fragment', () => {
  const html = readFileSync('dist-site/docs/how-to/use-ma-in-an-app.html', 'utf8');
  assert.match(html, /id="show-the-skill-in-an-agents-skill-list"/);
});

test('site checker catches missing anchors and root navigation', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ma-site-check-'));
  try {
    mkdirSync(join(dir, 'docs')); mkdirSync(join(dir, 'storybook'));
    const put = (name, data) => writeFileSync(join(dir, name), data);
    const run = () => spawnSync(process.execPath, [checker], { env: { ...process.env, MA_SITE_DIR: dir }, encoding: 'utf8' });
    put('index.html', `${head}<a href="docs/#agents-skill">link</a><script src="site.js"></script>`);
    put('docs/index.html', `${head}<h1 id="agents-skill">Agent&#39;s skill</h1>`);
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
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
