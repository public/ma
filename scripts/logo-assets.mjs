// Builds ma's flat logo files from the mark's recorded pen strokes (assets/logos/ma/ma-red-bowl.json):
// each letter stroke drawn at its nib's width with round ends, the red bowl as the filled disc its
// spiral covers. Writes assets/logos/ma/: ma.svg (light), ma-dark.svg, ma-mono.svg (currentColor),
// icon.svg (square: the a alone, for favicons) and icon-ma.svg (square: the whole word), both following
// the reader's colour scheme.
//   node scripts/logo-assets.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const dir = new URL('../assets/logos/ma/', import.meta.url);
const data = JSON.parse(readFileSync(new URL('ma-red-bowl.json', dir), 'utf8'));
/* the two colourways' inks, by role: as on ma's light and dark pages */
const INKS = { light: { ink: '#1b1b20', red: '#e8401c' }, dark: { ink: '#f3f1ea', red: '#ff7048' } };

const f = n => +n.toFixed(2);
let l = Infinity, r = -Infinity, b = Infinity, t = -Infinity;
const shapes = data.layers.map(layer => {
  const w = layer.nib.width;
  if (layer.role === 'accent') {
    /* the spiral fills a disc: its centre is the mean of its points, its radius the farthest point plus half the nib */
    const pts = layer.strokes.flatMap(s => s.points);
    const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
    const rad = Math.max(...pts.map(p => Math.hypot(p[0] - cx, p[1] - cy))) + w / 2;
    l = Math.min(l, cx - rad); r = Math.max(r, cx + rad); b = Math.min(b, cy - rad); t = Math.max(t, cy + rad);
    return { ink: layer.ink, disc: [cx, cy, rad] };
  }
  const paths = layer.strokes.map(s => {
    for (const [x, y] of s.points) { l = Math.min(l, x - w / 2); r = Math.max(r, x + w / 2); b = Math.min(b, y - w / 2); t = Math.max(t, y + w / 2); }
    /* every recorded point, joined by quadratic curves through the midpoints, so curves stay curves */
    const q = s.points.map(([x, y]) => [x, -y]);
    let d = `M${f(q[0][0])} ${f(q[0][1])}`;
    for (let i = 1; i < q.length - 1; i++) d += `Q${f(q[i][0])} ${f(q[i][1])} ${f((q[i][0] + q[i + 1][0]) / 2)} ${f((q[i][1] + q[i + 1][1]) / 2)}`;
    return d + `L${f(q.at(-1)[0])} ${f(q.at(-1)[1])}`;
  });
  return { ink: layer.ink, w, paths };
});
const W = r - l, H = t - b;

function body(colour) {
  return shapes.map(s => s.disc
    ? `<circle cx="${f(s.disc[0])}" cy="${f(-s.disc[1])}" r="${f(s.disc[2])}" fill="${colour(s.ink)}"/>`
    : `<path d="${s.paths.join('')}" fill="none" stroke="${colour(s.ink)}" stroke-width="${s.w}" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
}
const box = (pad = 0) => `${f(l - pad)} ${f(-t - pad)} ${f(W + 2 * pad)} ${f(H + 2 * pad)}`;
const svg = (inner, vb, extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" role="img" aria-label="ma"${extra}>${inner}</svg>\n`;

writeFileSync(new URL('ma.svg', dir), svg(body(k => INKS.light[k]), box()));
writeFileSync(new URL('ma-dark.svg', dir), svg(body(k => INKS.dark[k]), box()));
writeFileSync(new URL('ma-mono.svg', dir), svg(body(() => 'currentColor'), box()));
/* the icon: square, the mark centred with a margin, inks by the reader's colour scheme */
function square(only) {
  let L = Infinity, R = -Infinity, B = Infinity, T = -Infinity;
  for (const [k, s] of shapes.entries()) {
    if (only && !only(k)) continue;
    if (s.disc) { const [x, y, rr] = s.disc; L = Math.min(L, x - rr); R = Math.max(R, x + rr); B = Math.min(B, y - rr); T = Math.max(T, y + rr); continue; }
    for (const st of data.layers[k].strokes) for (const [x, y] of st.points) { L = Math.min(L, x - s.w / 2); R = Math.max(R, x + s.w / 2); B = Math.min(B, y - s.w / 2); T = Math.max(T, y + s.w / 2); }
  }
  const side = Math.max(R - L, T - B) * 1.12;
  return { vb: `${f(L - (side - (R - L)) / 2)} ${f(-T - (side - (T - B)) / 2)} ${f(side)} ${f(side)}`, only };
}
const style = `<style>.i{fill:${INKS.light.ink};stroke:${INKS.light.ink}}.a{fill:${INKS.light.red}}@media (prefers-color-scheme:dark){.i{fill:${INKS.dark.ink};stroke:${INKS.dark.ink}}.a{fill:${INKS.dark.red}}}</style>`;
const iconBody = (only) => shapes.map((s, k) => only && !only(k) ? '' : s.disc
  ? `<circle class="a" cx="${f(s.disc[0])}" cy="${f(-s.disc[1])}" r="${f(s.disc[2])}"/>`
  : `<path class="i" d="${s.paths.join('')}" fill="none" style="fill:none" stroke-width="${s.w}" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
/* small sizes: the a alone (its red bowl and stem), which still reads at 16 px; the whole word from about 48 px */
const isA = k => data.layers[k].name.startsWith('a ');
writeFileSync(new URL('icon.svg', dir), svg(style + iconBody(isA), square(isA).vb));
writeFileSync(new URL('icon-ma.svg', dir), svg(style + iconBody(null), square(null).vb));
console.log(`logo-assets: ${f(W)} x ${f(H)} mm; wrote ma.svg, ma-dark.svg, ma-mono.svg, icon.svg`);
