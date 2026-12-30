# Light ink (ma/ink/lite)

Light ink is an ink renderer for ma's hand-drawn marks: the coachmarks' strokes (`ma-coachmark`),
the highlighter band (`ma-mark`) and a row's progress stroke (`ma-row mark`). It is made of SVG
filters, with no WebGL, and answers with pixels from a 2D canvas (the default) or with SVG. It is
a copy of the light ink of [Wet Ink](https://github.com/public/pen) (MIT), owned by ma and set to ma's marks: bands and progress strokes are only ever their finished picture. No ma
component imports it. An app installs it once, for every mark on the page:

```js
import { setInkRenderer } from 'ma/core/ink-renderer.js';
import { inkLite } from 'ma/ink/lite';
setInkRenderer(inkLite());
```

The renderer and its licence live in ma's `dist/ink/vendor/`. The modules use relative imports, so a page without a bundler serves that directory intact; it needs no extra import-map entry for the renderer. A bundler must also arrange the worker as described below.

It implements `MaInkRenderer` (see [Core: ink-renderer](core.md#ink-renderer)), so any renderer an
app has can hand a mark to it instead, for example when its own needs a GPU the page does not have.

## What it draws

Each mark is drawn with one pen, chosen by its kind and sized from ma's widest and narrowest line:

| Kind | Pen | Width |
| --- | --- | --- |
| `stroke` (light surface) | fountain pen, dye ink | nib at the middle of ma's range, flexing with ma's pressure across it |
| `stroke` (dark surface) | gel pen, covering ink | 0.9 of that nib, barely changing with pressure |
| `band` | chisel highlighter, as tall as the band | the same height whatever the pressure, laid as narrow lanes |
| `progress` | rollerball (gel pen on dark) | the nib, barely changing with pressure |

Ink on a light surface is a dye: a filter over the surface, so a thin pass shifts hue as dye does
and thick ink goes deeper. On a dark surface the ink covers, as a pigment pen's does. Every colour
comes from the mark's `colour` (its role's colour) and `surface`; light ink has no colours of its own.

Inside a line: shading that follows the pen (deeper where it slows, presses, starts, stops or
crosses the line; paler where it runs fast), a dried ring where a fountain pen lifts, texture that
runs along the stroke, grain at one or two device pixels, sparse darker specks, and the paper's
grain lit from one side. A band has fine streaks along it, each lane holding a little less or more
ink, and a darker block at each end where the tip rested. The edge follows the paper, a device
pixel or two wide, with a faint halo where ink wicked into it and a rim where dye collected.

While a coachmark is drawn in, the newest ink is wet: deeper than it will dry, by a share of its
own density. Thin, fast film dries within a few tenths of a second behind the pen; thick ink stays
wet while the pen moves. After the pen lifts the ink settles: it stays wet for about a quarter of a
second and is dry by about 0.6 s. Light ink's `settle` is 1 s, so ma goes on asking for frames that long and the
finished frame follows on from the last of them. Covering ink on a dark surface looks the same wet.

In forced colours a mark is a plain line in the system colour, with no texture, and a band is a
thin line under its text. With reduced motion ma asks only for the finished mark.

## Options

`inkLite({ output })`:

| Option | Values | Default | What it does |
| --- | --- | --- | --- |
| `output` | `'canvas'`, `'svg'` | `'canvas'` | What each frame is: pixels composited on a canvas from the mark's kept picture, or SVG with no canvas. |

Both outputs draw the same picture (one builder makes it) and reveal and settle it the same way;
they differ in where the work is done:

- **`'canvas'`**: the mark's SVG is made in a worker (on the main thread where there is none), and,
  at the frame's device-pixel size, goes through an `<img>` (a `data:` URL) into a canvas once,
  which is kept. Each reveal frame masks that picture to the part of each stroke the
  pen has reached, on a canvas, and multiplies the wet ink in pixel by pixel. The browser only shows
  the finished pixels.
- **`'svg'`**: every frame is SVG and no canvas is made. Each stroke's picture is an `<image>` of its
  own SVG (a `data:` URL); the reveal is a mask of paths along the drawn-so-far centreline, one per
  stroke (so a later stroke cannot show early); the wet ink is a copy of what is shown, its colour
  multiplied by more of the same dye (a colour matrix), in place of it where the wet runs are (each
  pixel the runs touch, as on the canvas). A coachmark is answered with one `<svg>` element per mark,
  changed in place each frame; a band or progress stroke with its picture's SVG markup. The browser
  draws the filters when it paints the frame.

One renderer is enough for a page: it keeps each mark's picture while the mark is shown, and lets
it go when ma calls `release(mark)`.

The returned renderer also has `output`, `timings(mark)`, how long the mark's picture took
(`{ ms }`, once made), and `svgOf(mark)`, the mark's picture as SVG, for inspection.

## Cost

Measured in a wicket box on node **local**, gVisor Linux x86-64, 8 reported CPUs (model unknown),
Node 26.13.1 and headless Chromium 156, at dpr 1: **software rendering, no graphics card**. Each
figure is the median and range of five runs on the same node. Times are milliseconds, not a
prediction for another machine:

| Measurement | Light / dark |
| --- | --- |
| Cold page to first shown mark | 250 (222–322) / 232 (219–291) |
| One picture ready, from its request | 145 (127–175) / 129 (117–156) |
| Main-thread work per reveal frame | 0.98 (0.89–1.09) / 0.50 (0.49–0.55) |
| 60 marks, first shown | 3,741 (3,224–3,976) / 3,063 (2,959–3,211) |
| 60 marks, all shown | 5,860 (5,148–6,076) / 4,780 (4,502–4,919) |
| 60 marks, worker pictures requested | 180 / 180 |
| Bundled, minified, gzip: main / worker | 12,515 / 8,278 bytes |

The page measures 60 real coachmark loops, with their animation collapsed so the finished pictures
are requested at once. "Shown" waits until ma has put a picture on the canvas and two animation
frames have passed; it includes page loading, fitting, worker queueing and image decoding. Picture
ready is the renderer's time for the first shown mark. For the 60-mark page, "all shown" counts the
first visible picture for each element; a later font-load refit may replace it. Reveal work is a
separate 100-frame loop on the main thread, including ma's canvas copy; it excludes browser paint and
worker time. Bundled sizes are measured separately with esbuild and gzip, not by summing source
files. The probe does not force or detect a rendering backend; verify the browser's backend
separately before comparing results, especially on a machine with a graphics card. To measure a
build, run:

```sh
npm run build
CHROME_PATH=/usr/bin/chromium node scripts/measure-ink-lite.mjs 1
```

For the table this was repeated five times on the same node. This page asks for 180 worker pictures
for 60 marks: the initial fit, an identical refit, and a font-load refit after the text's geometry
changes. The extra pictures are not an indication that every page will make the same number.

`'canvas'` remains the default. `'svg'` avoids a canvas, but the browser may rasterise its filtered
picture again as the reveal mask changes; its raster work and a real GPU were not measured here.
Use SVG when a canvas is not wanted and marks are mostly still.

`timeout` is 3000 ms. The pictures are made one after another, and the time starts again as each arrives, so a page
of many marks fills in as they are made; a mark fails only when light ink has answered nothing for 3000 ms. Before its first answer, which waits for the
worker file to download and start, it has 60 s. The first mark on a page takes longer while the browser warms up. With
software rendering a large mark can take several times as long.

## Content Security Policy

Light ink needs `img-src data:`: the picture is a `data:` image, drawn into a canvas
(`'canvas'`) or shown as an SVG `<image>` (`'svg'`, which uses no `style` attributes). Images from
`data:` URLs do not taint a canvas, so ma's `inkImage` (which the band uses) can read it. The
`'canvas'` output's worker is a script from the page's own origin (`worker-src`, or else `script-src`, `'self'`); a
bundler must bundle `node_modules/ma/dist/ink/vendor/renderer/svg/mark-worker.js` as an ES module named `mark-worker.js` beside each output module containing light ink (ma's site does); copying that worker alone is insufficient because it imports other files. Without a bundler, serve `dist/ink/vendor/` intact so the worker and its relative imports remain beside the renderer. Where the worker cannot load, pictures are made on the main thread. See [Serve under a strict CSP](../how-to/serve-under-a-strict-csp.md).

## Limits

- Nothing flows. Shading, pools and rims follow the pen's speed and pressure; ink does not run
  into corners or bridge gaps, and a crossing is darkened where the line truly crosses itself.
- The wet ink is a deeper colour only: there is no shine, and nothing runs while it is wet.
- There is no light beyond the paper's grain: no gloss, no light through the sheet, no fluorescence.
- One ink per mark: a band over another mark does not mix with it.
