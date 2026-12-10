// Fails if any of ma's styles sets type outside the type tokens: a raw font weight or size, or a font
// variation setting (which pins axes such as optical size). Weights come from the role tokens
// (--ma-weight, --ma-weight-medium, --ma-weight-strong, --ma-display-weight) and optical size
// always follows the type's size, so a typeface swapped in through the tokens behaves everywhere.
// @font-face rules are exempt: their font-weight is the range a font file covers.
//   node scripts/check-type.mjs
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const DIRS = ['src', 'docs', 'site'];
/* the tokens themselves are where the values live */
const EXEMPT = [/src\/styles\/tokens\.css$/];
const RULES = [
  [/font-variation-settings\s*:/, 'a font-variation-settings (pins variation axes; leave optical size to follow the size)'],
  [/font-optical-sizing\s*:\s*none/, 'optical sizing turned off'],
  [/font\s*:\s*(\d{3}|bold|lighter|bolder)\b/, 'a raw weight in a font shorthand (use a weight token)'],
  [/font-weight\s*:\s*(\d{3}|bold|lighter|bolder)\b/, 'a raw font-weight (use a weight token)'],
  [/font-size\s*:\s*[\d.]+(px|r?em|pt|%)/, 'a raw font-size (use a size token)'],
  [/font\s*:\s*(var\([^)]*\)|\S+)\s+[\d.]+(px|r?em|pt|%)/, 'a raw size in a font shorthand (use a size token)'],
];

function* files(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (name === 'node_modules' || name.startsWith('.')) continue;
    if (statSync(p).isDirectory()) yield* files(p);
    else if (/\.(css|ts|js)$/.test(name) && !/\.d\.ts$/.test(name)) yield p;
  }
}

const found = [];
for (const d of DIRS) for (const f of files(join(root, d))) {
  if (EXEMPT.some(e => e.test(f))) continue;
  readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
    if (/@font-face/.test(line)) return;
    for (const [re, why] of RULES) if (re.test(line)) found.push(`${relative(root, f)}:${i + 1}: ${why}`);
  });
}
if (found.length) { console.error(`check-type: ${found.length} problem(s)\n` + found.join('\n')); process.exit(1); }
console.log('check-type: every weight and size is a token; no variation axis is pinned');
