/* The painted pixels of an element's box, RGBA, through the runner's `pixels` command
   (web-test-runner.config.mjs). The element must be in the viewport.
   Only whole pixels inside it: one on a fractional edge is part of what lies beyond. */
import { executeServerCommand } from '@web/test-runner-commands';

export async function pixelsIn(x: number, y: number, width: number, height: number): Promise<Uint8ClampedArray> {
  const img = new Image();
  img.src = `data:image/png;base64,${await executeServerCommand<string, object>('pixels', { x, y, width, height })}`;
  await img.decode();
  const c = new OffscreenCanvas(img.width, img.height).getContext('2d')!;
  c.drawImage(img, 0, 0);
  return c.getImageData(0, 0, img.width, img.height).data;
}

export async function pixels(el: Element): Promise<Uint8ClampedArray> {
  const r = el.getBoundingClientRect(), x = Math.ceil(r.left), y = Math.ceil(r.top);
  return pixelsIn(x, y, Math.floor(r.right) - x, Math.floor(r.bottom) - y);
}

/** the largest difference of one channel between two pictures of the same size */
export function differ(a: Uint8ClampedArray, b: Uint8ClampedArray): number {
  if (a.length !== b.length) throw new Error(`pictures of different sizes: ${a.length / 4} and ${b.length / 4} pixels`);
  return a.reduce((most, v, i) => Math.max(most, Math.abs(v - b[i])), 0);
}
