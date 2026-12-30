// The built pages also work when their host sends the strict header from the CSP guide. A meta
// policy cannot relax that header: an inline view-transition opt-in used to be refused on both pages.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import puppeteer from 'puppeteer-core';

const site = resolve('dist-site');
const policy = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' };

test('built home and reading pages have no strict-header violations and still transition', async () => {
  const server = createServer((req, res) => {
    const pathname = new URL(req.url, 'http://localhost').pathname;
    if (!pathname.startsWith('/ma/')) return res.writeHead(404).end();
    const rel = pathname.slice(4) || 'index.html';
    const file = resolve(site, rel);
    if (!file.startsWith(site + sep)) return res.writeHead(403).end();
    try {
      const data = readFileSync(file);
      res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Content-Security-Policy': policy, 'Cache-Control': 'no-store' });
      // Exercise a late stylesheet on both documents, not just a warm-cache navigation.
      if (rel === 'view-transition.css') setTimeout(() => res.end(data), 250);
      else res.end(data);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/chromium', headless: true, args: ['--no-sandbox'] });
    const page = await browser.newPage();
    const events = [];
    await page.exposeFunction('siteProbeEvent', value => events.push(value));
    await page.evaluateOnNewDocument(() => {
      addEventListener('securitypolicyviolation', e => window.siteProbeEvent({ type: 'csp', directive: e.effectiveDirective, blocked: e.blockedURI }));
      for (const type of ['pageswap', 'pagereveal']) addEventListener(type, e => window.siteProbeEvent({ type, transition: !!e.viewTransition }));
    });
    const root = `http://127.0.0.1:${server.address().port}/ma/`;
    await page.goto(root, { waitUntil: 'networkidle0' });
    await page.evaluate(() => {
      const a = document.createElement('a'); a.href = 'docs/reading.html'; a.id = 'probe-link'; a.textContent = 'Reading'; document.body.append(a);
    });
    await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.click('#probe-link')]);
    assert.deepEqual(events.filter(e => e.type === 'csp'), [], 'both documents must obey the strict header');
    assert.ok(events.some(e => e.type === 'pageswap' && e.transition), 'leaving home creates a cross-document view transition');
    assert.ok(events.some(e => e.type === 'pagereveal' && e.transition), 'reading receives the cross-document view transition');

    // Follow a real section link as a first-time reader at a narrow width, not a synthetic hash.
    await page.setViewport({ width: 390, height: 900 });
    await page.goto(`${root}docs/reference/core.html`, { waitUntil: 'networkidle0' });
    await page.click('a[href="#follow"]');
    const section = await page.evaluate(() => {
      const bar = document.querySelector('.corridor'), heading = document.querySelector('#follow');
      return { hash: location.hash, position: getComputedStyle(bar).position,
        barBottom: bar.getBoundingClientRect().bottom, top: heading.getBoundingClientRect().top,
        bottom: heading.getBoundingClientRect().bottom, height: innerHeight };
    });
    assert.equal(section.hash, '#follow');
    assert.equal(section.position, 'sticky');
    assert.ok(section.top >= section.barBottom - .5, `heading clears sticky bar: ${JSON.stringify(section)}`);
    assert.ok(section.bottom <= section.height, `heading remains in view: ${JSON.stringify(section)}`);
  } finally {
    await browser?.close();
    await new Promise(resolve => server.close(resolve));
  }
});
