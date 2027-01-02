/* Server output contains the state that does not need layout, even without connectedCallback or updated. */
import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { render } from '@lit-labs/ssr';
import { collectResultSync } from '@lit-labs/ssr/lib/render-result.js';
import { html } from 'lit';

for (const tag of ['headline', 'status', 'ref', 'row', 'band', 'term', 'field', 'moire', 'mix']) {
  await import(`../../dist/elements/ma-${tag}.js`);
}
const output = template => collectResultSync(render(template));
const host = (text, tag) => text.match(new RegExp(`<${tag}\\b[^>]*>`))[0];

test('headline and status give the same semantics as a browser update, including overrides', () => {
  const headline = host(output(html`<ma-headline level="3" break role="presentation" aria-level="6"></ma-headline>`), 'ma-headline');
  assert.match(headline, /role="heading"/); assert.match(headline, /aria-level="3"/); assert.match(headline, /data-ma-break/);
  assert.match(host(output(html`<ma-headline organic></ma-headline>`), 'ma-headline'), /data-ssr-grain/);
  const status = host(output(html`<ma-status state="needs-you" aria-label="custom" role="presentation"></ma-status>`), 'ma-status');
  assert.match(status, /role="img"/); assert.match(status, /aria-label="needs you"/);
  assert.match(host(output(html`<ma-status state="failed" label="bad build"></ma-status>`), 'ma-status'), /aria-label="bad build"/);
});

test('a note, not its reference link, has role note', () => {
  assert.match(host(output(html`<ma-note role="presentation"></ma-note>`), 'ma-note'), /role="note"/);
  assert.doesNotMatch(host(output(html`<ma-ref></ma-ref>`), 'ma-ref'), /role=/);
});

test('row link semantics follow href and replace app-provided values as they do after update', () => {
  const yes = host(output(html`<ma-row href="/run" role="presentation" tabindex="5"></ma-row>`), 'ma-row');
  assert.match(yes, /role="link"/); assert.match(yes, /tabindex="0"/);
  const no = host(output(html`<ma-row role="link" tabindex="2"></ma-row>`), 'ma-row');
  assert.doesNotMatch(no, /(?:role|tabindex)=/);
});

test('band overflow and term position are present before measurement', () => {
  const band = output(html`<ma-band value="6" total="4"></ma-band>`);
  assert.match(host(band, 'ma-band'), /data-over/);
  assert.match(band, /data-ssr-x="0%"/);
  const term = output(html`<ma-term start="2020-01-01" end="2020-01-11" now="2020-01-06"></ma-term>`);
  assert.match(host(term, 'ma-term'), /data-ssr-at="0\.5"/);
  assert.doesNotMatch(host(term, 'ma-term'), /\sstyle=/);
  assert.match(host(output(html`<ma-term state="expired"></ma-term>`), 'ma-term'), /data-ssr-at="1"/);
  assert.match(host(output(html`<ma-band value="0" total="4"></ma-band>`), 'ma-band'), /data-ssr-empty/);
});

test('row progress has a position without inline CSS', () => {
  const row = host(output(html`<ma-row state="running" progress="50"></ma-row>`), 'ma-row');
  assert.match(row, /data-ssr-p="0\.5"/);
  assert.doesNotMatch(row, /\sstyle=/);
});

test('ma-mix shows plain source text before hydration and leaves its layers empty', () => {
  const mix = output(html`<ma-mix>Build less.</ma-mix>`);
  assert.match(host(mix, 'ma-mix'), /data-ssr-plain/);
  assert.match(mix, /<span class="src"><slot><\/slot><\/span>/);
  assert.match(mix, /<span class="layer a" aria-hidden="true"><!--lit-part--><!--\/lit-part--><\/span>/);
  assert.match(mix, /<span class="layer b" aria-hidden="true"><!--lit-part--><!--\/lit-part--><\/span>/);
});

test('moire is hidden from assistive technology', () => {
  assert.match(host(output(html`<ma-moire aria-hidden="false"></ma-moire>`), 'ma-moire'), /aria-hidden="true"/);
});

test('field renders its input state without server-side form internals', () => {
  const field = output(html`<ma-field type="email" value="a@b.test" required disabled refused></ma-field>`);
  const input = field.match(/<input\b[^>]*>/)[0];
  for (const pattern of [/type="email"/, /value="a@b.test"/, /\brequired\b/, /\bdisabled\b/, /aria-invalid="true"/]) assert.match(input, pattern);
});
