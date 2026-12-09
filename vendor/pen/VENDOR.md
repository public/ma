# Wet Ink, vendored (private)

**Licence: none.** Upstream has no licence file, and parts of it were fitted to data that is for
non-commercial research only. This copy is for private use in ma until Alex settles the licence.
It is not shipped in ma's npm package (`package.json` `files` leaves `vendor/` out) and not in ma's
public site: `scripts/check-private.mjs` fails `npm run check:private` (CI) and `npm run site` if
any of it, or any of its identifying strings, would be published. Nothing in ma's `src/`, `docs/`,
`site/` or `storybook/` imports it.

- Upstream: <https://github.com/public/pen> ("Wet Ink: Real-Time Simulation of Pen, Ink and Paper
  in the Browser", Alex Stapleton)
- Commit: `6f467c1d246aac3dcd5c7341e51b1184e5493152e6a9a861e2a5631e288aef95`
  (2026-12-08, "Merge embossing-tool: emboss paper, light through dark paper, calligraphy for
  written text, and no lines in overwritten ink")
- Vendored: 2026-12-09, unchanged, keeping upstream's layout (`src/renderer/reflected-room.js`
  loads `../../rooms/` relative to itself).

## Included

| Path | What |
|---|---|
| `src/simulation/` | ink, paper and pens: the film, soaking, drying, mixing, pen contact |
| `src/renderer/` | light, reflections and the picture (GGX, the room photo) |
| `src/presets/` | default parameters, pen and paper presets, quality levels |
| `src/random.js` | the seeded generator the paper uses |
| `rooms/brown_photostudio_02.hdr` | the room the light reflects (see below) |

## Excluded

`src/hand/` (the hand model, handwriting, PenGPT and its weights, learned hands, the
DifferSketching-fitted error model), `src/playground/`, `index.html`, `style.css`, `figures/`,
`artifact/`, `references/`, `visual-tests/`. ma's own hand model (`src/core/hand.ts`) moves the pen.

## ma's own files here

- `ma-renderer.js`: the adapter, `wetInk()`, ma's ink renderer (`src/core/ink-renderer.ts`) drawn
  by Wet Ink. Install it with `setInkRenderer(wetInk())`.
- `demo.html`, `demo.js`, `demo.css`: a private page with every kind of mark, light and dark.
  Serve the repository (`npm run build`, then any static server at its root) and open
  `/vendor/pen/demo.html`.
- `check-sharpness.mjs`: compares every mark on the demo page, at 1x and 2x, with a plain
  anti-aliased path of the same centreline (edge width in device pixels, detail inside). It needs
  a browser with a GPU, so it is run by hand, not in CI.
- `time-marks.mjs`: what each mark on the demo page costs per frame, on the GPU (it fails if the
  browser fell back to SwiftShader) or, with `--swiftshader`, on the CPU.

## Room photo

"Brown Photostudio 02" by Poly Haven, <https://polyhaven.com/a/brown_photostudio_02>, CC0 (public
domain), made smaller upstream by `visual-tests/shrink-room-photo.js`.
