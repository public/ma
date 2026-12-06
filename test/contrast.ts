/* WCAG contrast between two computed colours (rgb() or rgba() over an opaque backdrop). */
export function rgb(c: string): [number, number, number, number] {
  const probe = document.createElement('div');
  probe.style.color = c; document.body.append(probe);
  const v = getComputedStyle(probe).color; probe.remove();
  const m = v.match(/[\d.]+/g)!.map(Number);
  if (v.startsWith('color(srgb')) return [m[0] * 255, m[1] * 255, m[2] * 255, m[3] ?? 1];
  return [m[0], m[1], m[2], m[3] ?? 1];
}
/* a colour with alpha laid over an opaque one */
export function over(top: string, under: string): string {
  const [r, g, b, a] = rgb(top), [R, G, B] = rgb(under);
  return `rgb(${r * a + R * (1 - a)}, ${g * a + G * (1 - a)}, ${b * a + B * (1 - a)})`;
}
const lin = (v: number) => (v /= 255, v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
export const luminance = (c: string) => { const [r, g, b] = rgb(c); return .2126 * lin(r) + .7152 * lin(g) + .0722 * lin(b); };
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + .05) / (y + .05);
}
/* the colour a custom property resolves to on an element */
export function token(el: Element, name: string): string {
  const probe = document.createElement('div');
  probe.style.color = `var(${name})`; (el.shadowRoot ?? el).append(probe);
  const v = getComputedStyle(probe).color; probe.remove();
  return v;
}
