// No page of the built site's docs (dist-site/docs/, from `npm run site`) scrolls sideways on a
// phone, and its corridor shows every link: in a page 320px wide, and in one 305px wide, what a
// classic scrollbar leaves of a 320px window. Tables and code blocks scroll in their own boxes.
// CHROME_PATH picks the browser.
import { createServer } from 'node:http';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import puppeteer from 'puppeteer-core';

const site = new URL('../dist-site/', import.meta.url).pathname;
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json' };
const server = createServer((req, res) => {
  const file = join(site, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!file.startsWith(site) || !existsSync(file) || !statSync(file).isFile()) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
});
await new Promise(done => server.listen(0, '127.0.0.1', done));

const pages = readdirSync(join(site, 'docs'), { recursive: true }).filter(f => f.endsWith('.html')).sort();
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const found = [];
try {
  const page = await browser.newPage();
  for (const name of pages) {
    await page.setViewport({ width: 320, height: 700 });
    await page.goto(`http://127.0.0.1:${server.address().port}/docs/${name}`, { waitUntil: 'load' });
    for (const width of [320, 305]) {
      await page.setViewport({ width, height: 700 });
      found.push(...await page.evaluate(async (at) => {
        await document.fonts.ready;
        /* ma keeps a gutter for the scrollbar (scrollbar-gutter: stable), so a page's width would
           hang on the browser's scrollbar and on the page's height, and clientWidth would not say:
           without it the page is as wide as the window, on every page */
        document.documentElement.style.scrollbarGutter = 'auto';
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        const page = document.documentElement, out = [];
        /* any other width would not be the one the check speaks of */
        if (page.clientWidth !== at.width) out.push(`the page is ${page.clientWidth}px wide`);
        if (page.scrollWidth > page.clientWidth) out.push(`scrolls sideways: ${page.scrollWidth}px in ${page.clientWidth}px`);
        for (const link of document.querySelectorAll('.corridor a')) {
          const box = link.getBoundingClientRect(), nav = link.closest('nav')?.getBoundingClientRect();
          if (box.left < 0 || box.right > page.clientWidth || (nav && (box.left < nav.left - .5 || box.right > nav.right + .5)))
            out.push(`the corridor cuts off "${link.textContent}"`);
        }
        return out.map(why => `${at.name} at ${at.width}px: ${why}`);
      }, { name, width }));
    }
  }
} finally {
  await browser.close();
  server.close();
}

if (found.length) {
  console.error(found.join('\n'));
  console.error(`check:width: ${found.length} problem(s)`);
  process.exit(1);
}
console.log(`check:width: ${pages.length} pages fit 320px and 305px`);
