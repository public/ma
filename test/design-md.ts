/* ma's DESIGN.md, made from its tokens as this page resolves them: the colours of both surfaces, the
   three voices and the type sizes, the spacing scale and the radii, in the frontmatter format
   impeccable's detector reads (https://github.com/pbakaus/impeccable). The detector then flags a
   colour, font, size or radius in an app that isn't one of these. */
import { rgb } from '../src/core/checks.js';

const COLOURS = ['bg', 'fg', 'fg-2', 'rule', 'raised', 'a', 'a-ink', 'a-light', 'b', 'b-ink', 'b-light', 'live', 'live-ink'];
const SURFACE = ['bg', 'fg', 'fg-2', 'rule', 'raised'];
const SIZES = ['tiny', 'micro', 'small', 'label', 'control', 'body', 'large', 'lede'];
const SCALE = ['h', 'lh', 'r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7', 'b2', 'b3', 'b4', 'b5', 'b6'];

const hex = (c: string) => '#' + rgb(c).slice(0, 3).map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
const rem = (px: number) => `${+(px / parseFloat(getComputedStyle(document.documentElement).fontSize)).toFixed(4)}rem`;

function probe(within: Element, style: Partial<CSSStyleDeclaration>, read: (c: CSSStyleDeclaration) => string): string {
  const p = document.createElement('div');
  Object.assign(p.style, style); within.append(p);
  const v = read(getComputedStyle(p)); p.remove();
  return v;
}
const colour = (on: Element, name: string) => hex(probe(on, { color: `var(--ma-${name})` }, c => c.color));
const length = (name: string) => rem(parseFloat(probe(document.body, { width: `var(--ma-${name})` }, c => c.width)));
const family = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(`--ma-${name}`).trim();

export function designMd(): string {
  const light = document.createElement('div'), dark = document.createElement('div');
  light.className = 'ma-light'; dark.className = 'ma-dark'; document.body.append(light, dark);
  const colours = [
    ...COLOURS.map(n => `  ${n}: "${colour(light, n)}"`),
    ...SURFACE.map(n => `  dark-${n}: "${colour(dark, n)}"`),
  ];
  light.remove(); dark.remove();
  const size = (n: string) => rem(parseFloat(probe(document.body, { fontSize: `var(--ma-size-${n})` }, c => c.fontSize)));
  const display = (n: string) => rem(parseFloat(probe(document.body, { fontSize: `var(--ma-${n})` }, c => c.fontSize)));
  const role = (name: string, props: Record<string, string | number>) =>
    [`  ${name}:`, ...Object.entries(props).map(([k, v]) => `    ${k}: ${typeof v === 'number' ? v : `'${v}'`}`)];
  const weight = (n: string) => Number(getComputedStyle(document.documentElement).getPropertyValue(`--ma-${n}`));
  const scaled = (v: string) => `${+(parseFloat(v) * Number(family('display-scale'))).toFixed(4)}rem`;
  const type = [
    ...role('authored', { fontFamily: family('serif'), fontSize: size('body'), fontWeight: weight('weight') }),
    ...role('interface', { fontFamily: family('sans'), fontSize: size('control'), fontWeight: weight('weight-medium') }),
    ...role('machine', { fontFamily: family('mono'), fontSize: size('small'), fontWeight: weight('weight') }),
    /* display type takes r5 on phones and up to r7 on wide screens, each times
       --ma-display-scale (--ma-display-1-size, -2-size) */
    ...['r5', 'r6', 'r7'].flatMap(n => role(`display-${n}`, { fontFamily: family('serif'), fontSize: scaled(display(n)), fontWeight: weight('display-weight'), letterSpacing: family(`display-${n === 'r5' ? 1 : 2}-spacing`) })),
    ...SIZES.flatMap(n => role(`size-${n}`, { fontSize: size(n) })),
  ];
  return `---
name: ma
description: A design system for Lit. Hard structure, rare organic moments; colour by role, three voices, one baseline.
colors:
${colours.join('\n')}
typography:
${type.join('\n')}
rounded:
  none: "0"
  r1: "${length('r1')}"
  r2: "${length('r2')}"
  r3: "${length('r3')}"
  round: "50%"
spacing:
${SCALE.map(n => `  ${n}: "${length(n)}"`).join('\n')}
---
# ma

Generated from \`src/styles/tokens.css\` by \`npm run design-md\`; don't edit it by hand. These are ma's
default values. An app that sets its own tokens makes its own copy: run the same script with the app's
stylesheet loaded after ma's.

In an app on ma, every colour, font, size, gap and radius comes from a token (\`var(--ma-…)\`), so a
literal value is drift even when it equals one of these. impeccable's detector flags literals that
aren't in this file:

\`\`\`sh
npx impeccable detect --json <your styles>
\`\`\`

Put this file at the app's root (or in its \`docs/\`): the detector looks for a DESIGN.md above the
files it checks. If its \`overused-font\` rule flags one of ma's default faces, that's ma's configuration, not a
finding: tell it once with \`npx impeccable ignores add-value overused-font "<the font>"\` (written
to \`.impeccable/config.json\`).

How to judge a screen on ma is in \`skills/ma-design-review/SKILL.md\`.
`;
}
