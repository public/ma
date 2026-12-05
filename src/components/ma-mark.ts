import { LitElement, html, css } from 'lit';

/**
 * <ma-mark> — a hand-drawn highlighter stroke behind text: wandering edges, faint streaks, rounded
 * ends that slant with italic text. An organic moment: once per page, at the claim that matters.
 * The stroke is drawn in colour A, lightened and opaque, so overlapping pieces never darken.
 * @attr bare - same box, no stroke (ma-mix uses it in its colour layers)
 */
const cache = new Map<string, Strokes>();
export interface Strokes { b: string; l: string; r: string }
/* The stroke's three pieces (body, left and right ends) as CSS images, in a colour lightened toward
   white; ma-row draws progress with them too. */
export function strokes(hex: string, italic: boolean): Strokes {
  const key = hex + italic;
  if (cache.has(key)) return cache.get(key)!;
  const c = '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * .66 + 255 * .34).toString(16).padStart(2, '0')).join('');
  const filt = (seed: number) => `<filter id='f' x='-10%' y='-25%' width='120%' height='150%'><feTurbulence type='fractalNoise' baseFrequency='0.006 0.3' numOctaves='2' seed='${seed}' result='t'/><feDisplacementMap in='SourceGraphic' in2='t' scale='5' xChannelSelector='R' yChannelSelector='G' result='d'/><feTurbulence type='fractalNoise' baseFrequency='0.012 0.8' seed='${seed + 5}' result='s'/><feColorMatrix in='s' values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 0.6 -0.24' result='w'/><feComposite in='w' in2='d' operator='atop'/></filter>`;
  const svg = (vb: string, d: string, seed: number) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='${vb}' preserveAspectRatio='none'>${filt(seed)}<path filter='url(#f)' fill='${c}' d='${d}'/></svg>`)}")`;
  const ends = italic
    ? ['M30 12 L24 11 C16 10 12 14 10 24 L3 86 C2 94 7 95 14 93 L30 91 Z', 'M0 7 L19 8 C27 9 29 13 28 21 L22 82 C21 89 16 91 9 92 L0 92 Z']
    : ['M30 12 L20 11 C12 11 8 16 8 30 L7 80 C7 90 12 93 20 92 L30 91 Z', 'M0 7 L14 8 C22 9 25 14 25 26 L24 78 C24 88 19 91 10 92 L0 92 Z'];
  const v: Strokes = {
    b: svg('0 0 1000 100', 'M0 12 C180 8 340 15 520 9 S860 6 1000 7 L1000 92 C820 95 640 87 470 93 S150 89 0 91 Z', 3),
    l: svg('0 0 30 100', ends[0], 7),
    r: svg('0 0 30 100', ends[1], 11),
  };
  cache.set(key, v);
  return v;
}

export class MaMark extends LitElement {
  static styles = css`
    :host { display: inline; }
    span {
      padding: 0 .08em; mix-blend-mode: var(--ma-mark-blend, multiply);
      -webkit-box-decoration-break: clone; box-decoration-break: clone;
      background-image: var(--l), var(--r), var(--b); background-repeat: no-repeat;
      background-size: .15em 38%, .15em 38%, calc(100% - .24em) 38%;
      background-position: 0 81%, 100% 81%, 50% 81%;
    }
    :host([bare]) span { background: none; mix-blend-mode: normal; }
  `;
  connectedCallback() { super.connectedCallback(); requestAnimationFrame(() => this.paint()); }
  /* call again if colour A changes (e.g. a different colour pair) */
  paint() {
    const cs = getComputedStyle(this);
    const v = strokes(cs.getPropertyValue('--ma-a').trim() || '#ff48b0', cs.fontStyle === 'italic');
    for (const k of ['b', 'l', 'r'] as const) this.style.setProperty('--' + k, v[k]);
  }
  render() { return html`<span><slot></slot></span>`; }
}
