# tools/pen: logos in Wet Ink

The `logos/` designs use [Wet Ink](https://github.com/public/pen)'s playground; these tools are not part of ma's package. Supply a separate Wet Ink checkout: `node tools/pen/serve.mjs /path/to/pen [port]` (default 4800). The logo renderers expect that server on port 4800. Output goes to `$LOGOS_OUT` (default `~/scratch/logos`).

`logos/tools/export-strokes.mjs --pen /path/to/pen` starts its own server and exports recorded strokes for ma's light ink. The retained tools were tried with Wet Ink commit `d99177d27cdf2eceef25412976dfe6e8f7389dd5decb7b5f2707b768ac7c2551`. The designs were originally drawn with `6f467c1`, which predates files needed by the current tools; results from other revisions may differ.

`logos/*.js` hold the designs, `logos/specs/rN/` the saved renders, and `logos/tools/` the render, contrast, kerning and sheet tools. Picks: wicket r5 stumps on the crease; footprint r5 stencil fp and r4 fp constructed; ma r4 red bowl and triangle a; microforge r4 mf on the queue.
