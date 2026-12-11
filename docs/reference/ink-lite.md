# Light ink (ma/ink/lite)

Light ink is an ink renderer for ma's hand-drawn marks: the coachmarks' strokes (`ma-coachmark`),
the highlighter band (`ma-mark`) and a row's progress stroke (`ma-row mark`). It is made of SVG
filters and a 2D canvas, with no WebGL. No ma component imports it. An app installs it once, for
every mark on the page:

```js
import { setInkRenderer } from 'ma/core/ink-renderer.js';
import { inkLite } from 'ma/ink/lite';
setInkRenderer(inkLite());
```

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

`inkLite()` takes none. One renderer is enough for a page: it keeps each mark's finished
picture while the mark is shown, and lets it go when ma calls `release(mark)`.

The returned renderer also has `timings(mark)`, how long the mark's finished picture took
(`{ ms }`, once drawn), and `svgOf(mark)`, the mark's picture as SVG, for inspection.

## Cost

Each mark is drawn once: its SVG, at the frame's device-pixel size, goes through an `<img>` into a
canvas, which is kept. On a desktop GPU a mark takes a few milliseconds (a headline's band at 2x,
the largest, about 40 to 50 ms); the first mark on a page takes longer while the browser warms up.
Reveal and settle frames after the first are drawn at once from the kept picture, in about 1 to 3 ms
with wet ink (a line at 2x) and under 1 ms without.
`timeout` is 3000 ms. A mark of more than one stroke also keeps each stroke's own picture, made in the same pass, and a reveal uncovers each stroke from its own: where a later stroke starts on an earlier one, its ink shows only once its pen gets there.

The SVG filters are drawn by the browser; with software rendering a large mark can take several
times as long.

## Content Security Policy

Light ink needs `img-src data:` and nothing else: the picture is a `data:` image drawn into a
canvas. Images from `data:` URLs do not taint a canvas, so ma's `inkImage` (which the band uses)
can read it. See [Serve under a strict CSP](../how-to/serve-under-a-strict-csp.md).

## Limits

- Nothing flows. Shading, pools and rims follow the pen's speed and pressure; ink does not run
  into corners or bridge gaps, and a crossing is darkened where the line truly crosses itself.
- The wet ink is a deeper colour only: there is no shine, and nothing runs while it is wet.
- There is no light beyond the paper's grain: no gloss, no light through the sheet, no fluorescence.
- One ink per mark: a band over another mark does not mix with it.
