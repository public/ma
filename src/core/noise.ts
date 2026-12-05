/* Uneven coverage for organic moments: a fractal-noise alpha mask, as a CSS url(). */
export const coverage = (seed: number): string => `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'><filter id='m'><feTurbulence type='fractalNoise' baseFrequency='1.1' numOctaves='2' seed='${seed}'/><feColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -2.4 2.15'/></filter><rect width='100%' height='100%' filter='url(%23m)'/></svg>`
).replace(/%2523/g, '%23')}")`;
