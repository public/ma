/* The server test owns its renderer dependency; no DOM or observer is installed. */
import { strict as assert } from 'node:assert';
import { readdir } from 'node:fs/promises';
import { test } from 'node:test';
import { render } from '@lit-labs/ssr';
import { collectResultSync } from '@lit-labs/ssr/lib/render-result.js';
import { html, unsafeStatic } from 'lit/static-html.js';

const sources = new URL('../../src/components/', import.meta.url);
const elements = new URL('../../dist/elements/', import.meta.url);
const tags = (await readdir(sources)).filter(f => /^ma-.*\.ts$/.test(f)).map(f => f.slice(0, -3)).sort();
assert.ok(tags.length >= 16, 'discover every component, including the original 16');
assert.equal(typeof globalThis.document, 'undefined', 'run without a browser DOM');
for (const name of ['ResizeObserver', 'MutationObserver', 'IntersectionObserver']) {
  assert.equal(typeof globalThis[name], 'undefined', `run without ${name}`);
}

for (const tag of tags) {
  test(`${tag} renders in Node`, async () => {
    await import(new URL(`${tag}.js`, elements));
    const name = unsafeStatic(tag);
    const output = collectResultSync(render(html`<${name}>words</${name}>`));
    assert.match(output, /<template shadowroot(?:mode)?="open"/, 'declarative shadow root');
  });
}

test('rail renders an unmeasured view with and without explicit lines', async () => {
  const text = result => collectResultSync(result).replace(/<!--[\s\S]*?-->/g, '');
  const fallback = text(render(html`<ma-rail></ma-rail>`));
  const explicit = text(render(html`<ma-rail lines="42"></ma-rail>`));
  assert.match(fallback, /class="end bottom"[^>]*>line 1<\/span>/);
  assert.match(explicit, /class="end bottom"[^>]*>line 42<\/span>/);
});
