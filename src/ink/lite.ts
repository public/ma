import type { InkMark, MaInkRenderer } from '../core/ink-renderer.js';
import { inkLite as penInkLite } from './vendor/renderer/svg/lite.js';

/* Light ink: ma's ink renderer made of SVG filters, with no WebGL. It is a copy of Wet Ink's light ink
   (MIT), set to ma's marks: bands and progress strokes are only ever their finished picture. Plain
   TypeScript, no Lit; no ma component imports it. An app installs it with setInkRenderer(inkLite()).

   Each mark's picture is made once (its SVG; in canvas output off the main thread, where a worker is
   available), and a coachmark's reveal is that finished picture masked to the part of each stroke the pen has reached, with
   the newest ink still wet. It answers in one of two ways (output):
   - 'canvas' (the default): pixels composited on a canvas from the kept picture, which ma's inkImage can read;
   - 'svg': every frame is SVG and no canvas is made: the picture an image, the reveal and the wet ink masks.
   Under forced colours a mark is a plain line in its colour; under reduced motion, its finished picture.
   Under a Content Security Policy, light ink needs img-src data: (its pictures are data: images) and, for
   canvas output to make them off the main thread, its worker script from the page's origin (worker-src, or script-src,
   'self'); without the worker it makes them on the main thread. */

/** Light ink's options. */
export interface InkLiteOptions {
  /** what each frame is: 'canvas' (the default), pixels composited on a canvas from the kept picture; or
      'svg', SVG with no canvas, the picture frozen as an image and the reveal and wet ink as masks */
  output?: 'canvas' | 'svg';
}
/** A light ink renderer: one per page is enough (each mark's picture is kept while the mark is shown). */
export interface InkLite extends MaInkRenderer {
  /** what its frames are */
  readonly output: 'canvas' | 'svg';
  /** how long the mark's finished picture took, ms (once drawn) */
  timings(mark: InkMark): { ms: number } | null;
  /** the mark's finished picture as SVG, for inspection */
  svgOf(mark: InkMark): string;
}

/** Light ink as ma's ink renderer: `setInkRenderer(inkLite())`, or `inkLite({ output: 'svg' })` for SVG frames. */
export function inkLite({ output = 'canvas' }: InkLiteOptions = {}): InkLite {
  return penInkLite({ output, still: ['band', 'progress'], images: 'data' }) as InkLite;
}
