#!/usr/bin/env node
/* Light-ink cost probe. Run after `npm run build`:
   CHROME_PATH=/usr/bin/chromium node scripts/measure-ink-lite.mjs [runs=5]
   Fresh browser contexts for each cold page; JSON output includes each sample and median/range.
   Rendering backend is not forced or detected: verify it separately before comparing machines. */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { cpus, hostname, platform, release } from 'node:os';
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';
import puppeteer from 'puppeteer-core';

const root = resolve(new URL('..', import.meta.url).pathname);
const runs = Number(process.argv[2] ?? 5);
if (!Number.isInteger(runs) || runs < 1) throw new Error('runs must be a positive integer');
const html = `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="/src/ma.css">
<script type="importmap">{"imports":{"lit":"/node_modules/lit/index.js","lit/":"/node_modules/lit/","lit-html":"/node_modules/lit-html/lit-html.js","lit-html/":"/node_modules/lit-html/","lit-element":"/node_modules/lit-element/lit-element.js","lit-element/":"/node_modules/lit-element/","@lit/reactive-element":"/node_modules/@lit/reactive-element/reactive-element.js","@lit/reactive-element/":"/node_modules/@lit/reactive-element/"}}</script>
<style>body{--ma-t4:0.001s} main{display:grid;grid-template-columns:repeat(4,max-content);gap:12px;padding:20px}</style></head><body><main></main><script type="module" src="/scripts/measure-ink-lite-page.js"></script></body></html>`;
const server = createServer(async (req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (pathname === '/') { res.setHeader('content-type', 'text/html'); res.end(html); return; }
  const file = resolve(root, `.${pathname}`);
  if (!file.startsWith(root + sep)) { res.writeHead(403).end(); return; }
  try {
    const data = await readFile(file);
    res.setHeader('content-type', ({ '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' })[extname(file)] ?? 'application/octet-stream');
    res.end(data);
  } catch { res.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
const bundled = async entry => {
  const out = await build({ entryPoints: [entry], bundle: true, minify: true, format: 'esm', platform: 'browser', write: false });
  const code = out.outputFiles[0].contents;
  return { minified: code.length, gzip: gzipSync(code, { level: 9 }).length };
};
const stats = values => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
  return { min: sorted[0], median, max: sorted.at(-1), samples: values };
};
let browser;
try {
  const sizes = { main: await bundled('src/ink/lite.ts'), worker: await bundled('src/ink/vendor/renderer/svg/mark-worker.js') };
  browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/chromium', headless: true, args: ['--no-sandbox'] });
  const raw = {};
  for (const theme of ['light', 'dark']) {
    raw[theme] = { single: [], sixty: [] };
    for (const [key, count] of [['single', 1], ['sixty', 60]]) {
      for (let i = 0; i < runs; i++) {
        const context = await browser.createBrowserContext();
        try {
          const page = await context.newPage();
          await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1 });
          await page.setCacheEnabled(false);
          page.on('pageerror', error => console.error('page error:', error));
          await page.goto(`${origin}/?theme=${theme}&count=${count}`, { waitUntil: 'load' });
          await page.waitForFunction(() => window.measurement || window.measurementError, { timeout: 120000 });
          const value = await page.evaluate(() => { if (window.measurementError) throw Error(window.measurementError); return window.measurement; });
          raw[theme][key].push(value);
          console.error(`${theme} ${key} ${i + 1}/${runs}: first ${value.first.toFixed(1)} ms; all ${value.all.toFixed(1)} ms; marks ${value.asked}; worker jobs ${value.workerJobs}`);
        } finally { await context.close(); }
      }
    }
  }
  const summary = {};
  for (const theme of ['light', 'dark']) {
    const one = raw[theme].single, many = raw[theme].sixty;
    summary[theme] = { coldFirstMarkMs: stats(one.map(x => x.first)), pictureReadyMs: stats(one.map(x => x.picture)), revealFrameMainThreadMs: stats(one.map(x => x.reveal)), sixtyFirstMs: stats(many.map(x => x.first)), sixtyAllMs: stats(many.map(x => x.all)), sixtyMarksAsked: stats(many.map(x => x.asked)), sixtyWorkerJobs: stats(many.map(x => x.workerJobs)) };
  }
  console.log(JSON.stringify({ machine: { host: hostname(), cpu: cpus()[0]?.model, cores: cpus().length, platform: `${platform()} ${release()}`, node: process.version, chromium: await browser.version(), dpr: 1, graphics: 'not detected; verify the browser rendering backend separately' }, runs, sizes, summary }, null, 2));
} finally { await browser?.close(); await new Promise(resolve => server.close(resolve)); }
