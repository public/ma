// Fails if docs/reference/components.md leaves out anything a component declares: each component
// in src/components/, and every attribute or property, slot, CSS part and custom property its
// JSDoc (@attr, @slot, @csspart, @cssprop) or its Lit properties name. Agents building pages read
// the reference instead of ma's source, so it has to be whole.
//   node scripts/check-reference.mjs
import { readFileSync, readdirSync } from 'node:fs';

const root = new URL('..', import.meta.url).pathname;
const doc = readFileSync(root + 'docs/reference/components.md', 'utf8');
const found = [];
for (const f of readdirSync(root + 'src/components').filter(f => f.endsWith('.ts')).sort()) {
  const s = readFileSync(root + 'src/components/' + f, 'utf8'), name = f.slice(0, -3);
  if (!doc.includes(`## ${name}`)) { found.push(`${name}: no section`); continue; }
  const items = [
    ...[...s.matchAll(/(\w+):\s*\{\s*type\b/g)].map(m => ['property', m[1]]),
    ...[...s.matchAll(/@attr\s+([\w-]+)/g)].map(m => ['attribute', m[1]]),
    ...[...s.matchAll(/@slot\s+([\w-]+)/g)].map(m => ['slot', m[1]]),
    ...[...s.matchAll(/@csspart\s+([\w-]+)/g)].map(m => ['part', m[1]]),
    ...[...s.matchAll(/@cssprop\s+(--[\w-]+)/g)].map(m => ['custom property', m[1]]),
  ];
  for (const [kind, it] of items) if (!doc.includes('`' + it) && !doc.includes(it + '`')) found.push(`${name}: ${kind} ${it} is not in the reference`);
}
if (found.length) { console.error(`check-reference: ${found.length} gap(s)\n` + found.join('\n')); process.exit(1); }
console.log('check-reference: every component, attribute, slot, part and custom property is in the reference');
