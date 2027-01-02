import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyPageTheme } from './theme.mjs';

const repo = fileURLToPath(new URL('../..', import.meta.url));
const docsDir = join(repo, 'docs');
const pages = readdirSync(docsDir).filter(name => name.endsWith('.html')).sort();

const htmlTag = html => html.match(/<html\b[^>]*>/i)?.[0] ?? '';
const bodyTag = html => html.match(/<body\b[^>]*>/i)?.[0] ?? '';
const classes = tag => {
  const match = tag.match(/\bclass\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
  return (match?.[1] ?? match?.[2] ?? match?.[3] ?? '').split(/\s+/).filter(Boolean);
};
const allTags = html => html.match(/<[a-z][^>]*>/gi) ?? [];

test('every docs page gets the planned outer theme and keeps nested surfaces', () => {
  assert.equal(pages.length, 12);
  for (const name of pages) {
    const original = readFileSync(join(docsDir, name), 'utf8');
    for (const theme of ['light', 'dark']) {
      const transformed = applyPageTheme(original, theme);
      const wanted = `ma-${theme}`;
      assert.deepEqual(classes(htmlTag(transformed)).filter(c => c === 'ma-light' || c === 'ma-dark'), [wanted], `${name} html ${theme}`);
      assert.deepEqual(classes(bodyTag(transformed)).filter(c => c === 'ma-light' || c === 'ma-dark'), [wanted], `${name} body ${theme}`);
      assert.equal(applyPageTheme(transformed, theme), transformed, `${name} transform is idempotent for ${theme}`);

      // Only the first html and body start tags may differ; explicit nested light/dark surfaces
      // (the corridor header in docs pages) and every other byte stay exactly as authored.
      const before = allTags(original);
      const after = allTags(transformed);
      assert.equal(after.length, before.length);
      for (let i = 0; i < before.length; i++) {
        if (/^<(?:html|body)\b/i.test(before[i])) continue;
        assert.equal(after[i], before[i], `${name}: nested tag ${before[i]} changed`);
      }
      assert.match(transformed, /<header class="corridor ma-dark\b/, `${name}: corridor header should stay dark`);
    }
  }
});

test('pinned-light and pinned-dark docs pages follow both turns', () => {
  for (const name of ['parts.html', 'run.html', 'fetch-page.html', 'fetch-section.html', 'follow-log.html']) {
    const original = readFileSync(join(docsDir, name), 'utf8');
    for (const theme of ['light', 'dark']) {
      const transformed = applyPageTheme(original, theme);
      assert.deepEqual(classes(bodyTag(transformed)).filter(c => /^ma-(?:light|dark)$/.test(c)), [`ma-${theme}`]);
      assert.match(transformed, /<header class="corridor ma-dark\b/, `${name}: nested dark surface must stay intact`);
    }
  }
  const followLog = readFileSync(join(docsDir, 'follow-log.html'), 'utf8');
  assert.match(applyPageTheme(followLog, 'dark'), /<body class="ma-dark" data-level="log">/);
  const parts = readFileSync(join(docsDir, 'parts.html'), 'utf8');
  assert.match(applyPageTheme(parts, 'dark'), /<html lang="en" data-ma-depth="1" data-ma-parts class="ma-dark">/);
  assert.match(applyPageTheme(parts, 'dark'), /<body class="ma-dark">/);
});

test('transform only rewrites outer theme classes and keeps explicit nested surfaces', () => {
  const html = `<html class="ma-dark page"><body data-x="1" class="ma-light shell"><header class="corridor ma-dark"><span class="ma-light">inner</span></header></body></html>`;
  const dark = applyPageTheme(html, 'dark');
  assert.match(dark, /<html class="page ma-dark">/);
  assert.match(dark, /<body data-x="1" class="shell ma-dark">/);
  assert.match(dark, /<header class="corridor ma-dark"><span class="ma-light">inner<\/span><\/header>/);
  const light = applyPageTheme(html, 'light');
  assert.match(light, /<html class="page ma-light">/);
  assert.match(light, /<body data-x="1" class="shell ma-light">/);
  assert.match(light, /<header class="corridor ma-dark"><span class="ma-light">inner<\/span><\/header>/);
  assert.throws(() => applyPageTheme(html, 'sepia'), /light or dark/);
});
