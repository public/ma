# tools/pen: ma's marks and logos in Wet Ink

[Wet Ink](https://github.com/public/pen) (the `wet-ink` package, MIT) simulates pen, ink and paper. ma's
light ink ([`ma/ink/lite`](../../docs/reference/ink-lite.md)) is Wet Ink's light ink; these tools use the
rest of it: its WebGL simulation and its playground. None of this is in ma's npm package or site.

`node tools/pen/serve.mjs [port]` (default 4800) serves Wet Ink from `node_modules/wet-ink` with this
folder laid over it, and ma itself at `/ma/`. Run `npm run build` first for the demo.

- `ma-renderer.js`: `wetInk()`, ma's ink renderer drawn by Wet Ink's WebGL simulation. Install it with
  `setInkRenderer(wetInk())`.
- `demo.html`, `demo.js`, `demo.css`: every kind of mark, light and dark, in Wet Ink. Open
  `/demo.html` on the server.
- `check-sharpness.mjs`: every mark on the demo page, at 1x and 2x, against a plain anti-aliased path of
  the same centreline. Needs a GPU browser, so it is run by hand.
- `time-marks.mjs`: what each mark on the demo page costs per frame, on the GPU or (`--swiftshader`) the CPU.
- `logos/`: the wicket, ma, microforge and footprint logo marks (2026-12-09), drawn by Wet Ink's hand and
  playground. `logos/*.js` are the designs (pen paths in mm, layers with roles, palette), `logos/specs/rN/`
  the saved render of every mark, `logos/tools/` the renderers (`render*.mjs`, GPU only; they expect the
  server on port 4800) and contrast, kerning and sheet tools. Output goes to `$LOGOS_OUT` (default
  `~/scratch/logos`). Picks: wicket r5 stumps on the crease; footprint r5 stencil fp and r4 fp constructed;
  ma r4 red bowl and triangle a; microforge r4 mf on the queue.
- `logos/tools/export-strokes.mjs`: a mark's recorded pen strokes as public data for light ink, as
  `assets/logos/ma/ma-red-bowl.json` was made. It starts the server itself.

The logos were drawn with Wet Ink at commit 6f467c1; `export-strokes.mjs` gives the same strokes from
the current package.
