# Pen and ink simulation: real-time, browser-capable implementations

Scope: for "ma" (Lit design system). Its coachmarks are drawn from a sigma-lognormal pen model, outlined with perfect-freehand, a few per page, 0.5–1 s each, through one shared WebGL2 context. Research date 2026-12-06. About 20 search and fetch calls, so coverage is broad but shallow in places (see each Gaps section). "Demo" means a showcase or example. "Library" means a packaged, versioned dependency.

## WebGL/WebGPU ink and watercolour: libraries, shaders, demos, licences

### Takeaway
Nothing on the web is a ready-made production library for "ink from a pen". What exists is demos (Fluid Paint, watercolour stylisation ports, SDF ink-wash examples) and image-filter libraries (glfx.js ink, luma.gl shader passes). The best fit for ma is a small single-pass fragment shader over a baked SDF of the stroke, using the techniques those demos show. Mixbox is the only real pigment library, and its CC BY-NC licence rules it out for a commercial or free-to-reuse design system unless a licence is bought.

### Cited Findings
- **Fluid Paint (David Li)**: repo `dli/paint`, described as "Fluid Paint - http://david.li/paint". MIT licence, 11 commits, about 3.0k stars. It is a WebGL demo with `shaders/`, `simulator.js` and `wrappedgl.js` files, not a library. — [github.com/dli/paint](https://github.com/dli/paint); Boing Boing coverage dated 2019-09 says the author published the source — [boingboing.net](https://boingboing.net/2019/09/09/fluid-paint-simulation-on-the.html)
- Fluid Paint's README does not describe its simulation method or performance. The method is inferred only from the file names (a shader-based simulator). — [github.com/dli/paint](https://github.com/dli/paint)
- **Mixbox (Secret Weapons)**: pigment-based colour mixing with a GLSL integration (`#include mixbox.glsl`, plus `mixbox_lut.png` bound as a `sampler2D`). Licence: **CC BY-NC 4.0, non-commercial only**. Commercial use needs a separate licence, which the site says you buy "when you are ready to launch". — [github.com/scrtwpns/mixbox](https://github.com/scrtwpns/mixbox); [scrtwpns.com/mixbox](https://scrtwpns.com/mixbox); [docs](https://scrtwpns.com/mixbox/docs/). A KDE bug report calls the non-commercial licence "a bit vague as far as software licensing goes" — [bugs.kde.org #446759](https://bugs.kde.org/show_bug.cgi?id=446759)
- **Real-time watercolour shader (Alexander Hong / c-chen99)**: GLSL with Three.js and several render passes, based on Luft & Deussen (2003). No performance figures and no licence stated. Page last updated 2022-11-11. A student project, so a demo. — [alexanderhong.github.io/articles/watercolor](https://alexanderhong.github.io/articles/watercolor)
- **Luft & Deussen 2005**: imitate edge darkening "using the filtered ID-layer" and modulate colour-layer transparency by the smooth intensity of that layer. In other words, blur the coverage mask and use the difference to darken the rim. — [poster PDF](https://graphics.uni-konstanz.de/publikationen/Luft2005InteractiveWatercolorAnimations/Luft2005InteractiveWatercolorAnimations_Poster.pdf)
- **Lei & Chang real-time watercolour**: uses a Sobel filter to simulate edge darkening. — [pcm2004.pdf](https://www.cs.nthu.edu.tw/~chunfa/pcm2004.pdf)
- **MNPR (Montesdeoca, NTU)**: open source under MIT "through the publication" (as a fork's README states). Real-time, filter-based stylisation inside Maya, so not web. It covers hand tremors, pigment turbulence, colour bleeding, edge darkening (with "edge intensity" and "edge width" controls), paper distortion and granulation. MNPRX is the maintained successor. — [github.com/Monastery/MNPR](https://github.com/Monastery/MNPR); [fork README](https://github.com/zhjzhjxzhl/mnpr); NPAR 2017 "Edge- and substrate-based effects for watercolor stylization" — [diglib.eg.org](https://diglib.eg.org/handle/10.2312/npar2017a02)
- **glfx.js `ink` filter (Evan Wallace)**: per pixel, it averages a 5×5 neighbourhood and a 5-tap plus shape. It subtracts the squared, clamped difference times strength (strength is raised to the 5th power in JS). The result is dark "ink outline" edges. One parameter, 0–1; negative values give white edges. It is an image filter (difference of blurs), not SDF-based. — [glfx.js ink.js](https://github.com/evanw/glfx.js/blob/master/src/filters/fun/ink.js); [glfx.js docs](https://evanw.github.io/glfx.js/docs)
- **luma.gl** documents an `ink` shader pass under shadertools. The fetched page returned 404, so its contents are not verified. — [luma.gl ink pass](https://luma.gl/next/docs/api-reference/shadertools/shader-passes/ink)
- **Maxime Heckel, "On Crafting Painterly Shaders" (2024-10-29)**: Kuwahara → Papari 8-sector → polynomial weighting → anisotropic Kuwahara using a Sobel structure tensor, then a paper texture blended over the output. The Gaussian-weighted version "cost many frames". Polynomial weighting with Papari is the author's quality/cost balance. Target close to 60 fps; no ms figures. These are full-screen post-process filters, overkill for marks. — [blog.maximeheckel.com](https://blog.maximeheckel.com/posts/on-crafting-painterly-shaders)
- **Shadertoy**: searches turned up no fountain-pen or feathering shader, only a JFA "truly signed distance field" shader, which is relevant for computing an SDF on the GPU. — [shadertoy.com/view/ct2cDV](https://www.shadertoy.com/view/ct2cDV)
- **Physical reference for feathering**: ink wicks sideways along paper fibres into fine branching threads. Bleed-through is ink reaching the back of the sheet. More pressure and a broader nib put down more ink and increase both. — [scriveiner.com](https://scriveiner.com/blogs/scriveiner-blog/why-fountain-pen-ink-bleeds-through-paper-and-how-to-fix-it); [Wikipedia: Fountain pen ink](https://en.wikipedia.org/wiki/Fountain_pen_ink)

### Inferences
- Fluid-paint and watercolour simulations (grid fluid, many passes per frame) cost far more than ma needs and run continuously while active. ma needs one evaluation per animation frame for 0.5–1 s over a small quad, then a frozen result.
- Mixbox matters only if marks blend colours. Single-colour ink doesn't need pigment mixing, and the CC BY-NC licence is a blocker anyway.
- The edge-darkening recipes reduce to one idea: darkness rises near the coverage boundary. Luft blurs the mask, Lei & Chang use Sobel, glfx uses a difference of blurs. With an SDF of the stroke this is a closed-form function of distance and needs no blur passes.

### Gaps
- No published frame-time numbers for any of these demos.
- WebGPU-specific ink or watercolour implementations were not found in this pass.
- Fluid Paint's algorithm (from the author's description) was not verified.
- Whether luma.gl's `ink` pass ports glfx's is not verified (404).

## Variable ink density along a stroke; SDF ink rendering of perfect-freehand outlines

### Takeaway
perfect-freehand gives an outline polygon and per-point pressure and running length (`getStrokePoints`). It gives no density. Density along the stroke (pooling at slow points and corners, thinning when fast) has to come from ma's own sigma-lognormal velocity profile, passed as a per-vertex or per-arc-length attribute. The rim, grain and dry-brush terms are cheapest as functions of a signed distance to the outline. The axelwp WebGL2 ink-wash example (Oct 2026) is the closest public reference for exactly this.

### Cited Findings
- **perfect-freehand options**: `size` (8), `thinning` (0.5; negative means thinner with pressure), `smoothing` (0.5), `streamline` (0.5), `easing`, `simulatePressure` (true, meaning pressure is simulated from velocity), `start`/`end` `{cap, taper, easing}`, `last`. — [README](https://cdn.jsdelivr.net/gh/steveruizok/perfect-freehand@main/README.md)
- `getStroke` returns an outline polygon. `getStrokePoints` returns `{point, pressure, vector, distance, runningLength}`, which supplies arc length per point for density lookup. Fill the shape rather than stroking it. The outline can self-intersect; the README suggests `polygon-clipping` `union` to remove crossings. MIT; the author asks commercial users to consider sponsoring (not a licence term). — [README](https://cdn.jsdelivr.net/gh/steveruizok/perfect-freehand@main/README.md)
- **axelwp/bezier-sdf PR #4, "ink-wash shading driven by the baked SDF"** (opened and closed 2026-10-10, unmerged, moved to `axelwp/flora-ink#1`): bakes the mark into an RGBA16F texture (R = signed distance, G = per-path ink tone, B = per-path brush direction). **Wet edge**: density rises exponentially toward d = 0. **Blotching**: domain-warped noise on the lookup. **Dry-brush**: streaks oriented by the baked brush angle; the PR notes that a single straight axis per path cuts across curves. **Bleed** halo gated on coverage measured before dry-brush, so gaps aren't refilled. **Paper**: zoom-adaptive fbm down to pixel scale, anchored in paper space. Cost: re-baking at 1024² every frame was too slow, so it bakes at 512² while animating and doesn't re-bake static marks. No timings; verified only on SwiftShader. Licence not shown. — [github.com/axelwp/bezier-sdf/pull/4](https://github.com/axelwp/bezier-sdf/pull/4)
- **InkField tutorial (real-time feedback shader, about 60 fps)**: `applyEdgeEffect` samples 4 directions at 1.5–2.3 px with jitter, darkens only where `smoothstep(0.85, 0.95, edgeMask)`, and blends toward black by 0.3–0.7. A noise mask confines the ring to about 40% of the edge so it is not uniform. Diffusion is `min(original, offset)`, so ink spreads but never appears from nowhere. Granulation stacks 4 hash-noise octaves (about 25–620 "Hz" at 0.15 down to 0.08 amplitude). No drying stage. — [ileivoivm.github.io/inkField](https://ileivoivm.github.io/inkField/tech/en/ink-effects.html)
- **SDF strokes and antialiasing**: a stroke is the band of distances counted as opaque. Antialias with a smoothstep over a pixel-aware width, using the same width on both edges so thin strokes don't flicker. — [mortoray.com](https://mortoray.com/2015/06/05/quickly-drawing-a-rounded-rectangle-with-a-gl-shader/); [shadergif AA guide](https://shadergif.com/guides/anti-aliasing-basics/)
- A GPU route to an SDF from a rasterised mask is the jump-flood algorithm (JFA). — [Shadertoy ct2cDV](https://www.shadertoy.com/view/ct2cDV)
- **Procreate's model (for comparison)**: strokes are stamps of a shape texture with a grain texture along a path. Spacing, scatter and up to 16 stamps per point. "Moving" grain drags with the stroke; "Texturized" grain stays fixed like a stencil. Dynamics respond to speed and jitter. Wet Mix sets paint load and mixing. — [Procreate Handbook: Brush Studio settings](https://help.procreate.com/procreate/handbook/brushes/brush-studio-settings)

### Inferences
- For ma's 20–60 px marks a full SDF bake is cheap. Two routes:
  - (a) Rasterise the perfect-freehand polygon into a small R8 mask, then JFA (log2(size) passes, once per mark).
  - (b) Analytic: distance to the centreline polyline minus local half-width. Evaluate it in the fragment shader over a quad, or bake it once on the CPU into a tiny texture.

  Route (b) also gives arc-length `s` at the nearest point for free, and `s` indexes the lognormal speed profile.
- **Density model**: deposit ∝ 1 / speed(s), clamped, from the sigma-lognormal velocity ma already computes. Pooling at stroke start, end and corners follows naturally because lognormal speed goes to zero there. Add a gentle exponential rim, `1 + k·exp(-|d|/w)`, inside the stroke (the axelwp wet-edge term) and low-amplitude paper-anchored fbm for grain. Anchoring noise to paper space, not stroke space (as axelwp and Procreate's "Texturized" grain do), stops the texture swimming as the stroke reveals.
- Dry-brush breakup should be tied to high speed (low deposit) and applied sparingly. On a 1–3 px-wide pen line it reads as aliasing, so it may be best left out for a pen (as opposed to a brush).
- Self-intersections in perfect-freehand output (loops are a ma mark type) double-count if rendered as a filled path with alpha. The SDF route, or a union before raster, avoids darkened overlaps unless they are wanted. Real ink does darken where a stroke crosses itself, which could be a deliberate, cheap touch.

### Gaps
- No public benchmark of per-fragment SDF ink cost on mobile GPUs was found.
- No source documents Procreate's or Adobe Fresco's internal "live brush" (Fresco oil/watercolour) algorithms beyond Procreate's user-facing settings.

## Animating ink: wet reveal, drying, blotting, rest, reduced motion

### Takeaway
No web source was found that animates a stroke "wetting then drying". The pieces exist (time-gated SDF reveal, rim formation, feedback diffusion), but the drying animation has to be designed. InkField has no drying stage. axelwp shows that animating means avoiding re-bakes. The cheap design is a closed-form shader of (distance, arc length, time since that arc point was deposited). It is evaluated only while any mark is animating; then the final frame is cached and the render loop stops.

### Cited Findings
- InkField runs its feedback shader every frame (about 60 fps) and documents no drying effect. Feedback simulations never naturally "rest". — [InkField](https://ileivoivm.github.io/inkField/tech/en/ink-effects.html)
- axelwp re-baked 1024² per frame during animation, found it too slow, dropped to 512² while animating, and stopped re-baking static marks. — [PR #4](https://github.com/axelwp/bezier-sdf/pull/4)
- Physical basis of the rim: pigment migrates to the boundary of a wet region as it dries, which is the edge darkening that the watercolour papers model. — [Lei & Chang, pcm2004.pdf](https://www.cs.nthu.edu.tw/~chunfa/pcm2004.pdf); [Luft 2005 poster](https://graphics.uni-konstanz.de/publikationen/Luft2005InteractiveWatercolorAnimations/Luft2005InteractiveWatercolorAnimations_Poster.pdf)
- Rough Notation (MIT, built on RoughJS) animates hand-drawn annotations with configurable duration and a flag to turn animation off. Production prior art for "draw once, then rest" coachmarks with no ink effects. — [github.com/AnimatJS/rough-notation](https://github.com/AnimatJS/rough-notation); [cssscript listing (MIT)](https://www.cssscript.com/rough-text-annotation/)
- Reduced motion is signalled with the `prefers-reduced-motion` media query. — [MDN prefers-reduced-motion](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion)

### Inferences
- **Wet then dry, per fragment, closed form**: `age = t − t_dep(s)`, where `t_dep(s)` is when the pen passed arc length `s` (known from the lognormal model).
  - Revealed: `age > 0`.
  - Wet phase (age < τ, τ ≈ 150–300 ms): slightly glossier and lighter overall, rim weak.
  - Drying: rim term `k(age)` ramps from 0 to its final value and interior density drops slightly. Pigment moves to the rim, so overall darkness is conserved.
  - Final: fixed.

  This costs one quad per mark per frame for under about 1.5 s, then the result is cached to a texture (or the canvas simply stops redrawing). No ping-pong buffers.
- **Blotting** (pressing blotting paper on wet ink) would be a one-shot uniform lightening plus slight softening of the rim. Visually subtle, and probably not worth the motion for coachmarks. Physical plausibility: blotting removes surface ink, so the line lightens and the rim weakens.
- **Reduced motion**: render the final dried state directly at t = ∞, with no reveal and no drying. The shader then runs once.
- **Resting**: with one shared WebGL2 context, schedule redraws with requestAnimationFrame only while any mark's `t < t_end + τ_dry`. Afterwards the canvas holds its last frame (keep `preserveDrawingBuffer`, or redraw cached textures only on resize, theme change or DPR change).

### Gaps
- No measured per-frame cost for any ink-drying animation on the web.
- No source on what drying time "reads" as believable at UI scale. Physical fountain-pen dry times are seconds to tens of seconds, far longer than a coachmark should animate.

## Drawing apps as references

### Takeaway
Production whiteboard tools (tldraw, Excalidraw, Rough Notation) deliberately use plain filled outlines with no ink texture. tldraw's "draw" dash is just perfect-freehand's width variation, and its hand-drawn look comes from engineered geometric imperfection, not shading. The open-source web painting apps found (Klecks, MIT) are stamp-based brush engines, not pen-ink simulators.

### Cited Findings
- **tldraw**: draw-shape dash styles are draw, solid, dashed and dotted. Only "draw" runs the full freehand algorithm; the others are uniform-width. Points carry `z` (pressure), defaulting to 0.5 in the API example. — [tldraw.dev draw shape](https://tldraw.dev/sdk-features/draw-shape); [TLDrawShape.ts](https://unpkg.com/@tldraw/tlschema@5.0.1/src/shapes/TLDrawShape.ts)
- tldraw adds hand-drawn character to geometric shapes through deliberately built-in imperfections in the geometry. — [tldraw blog: engineering imperfection with draw shapes](https://tldraw.dev/blog/engineering-imperfection-with-draw-shapes)
- **Rough Notation**: MIT, RoughJS-based, hand-drawn sketchy annotations with animation. — [github.com/AnimatJS/rough-notation](https://github.com/AnimatJS/rough-notation)
- **Kleki / Klecks (bitbof)**: Klecks is open source under MIT. The "Kleki" name and the hosted app are licensed separately. Its "sketchy" brush is inspired by Harmony. — [github.com/bitbof/klecks](https://github.com/bitbof/klecks); [kleki.com/about](https://kleki.com/about/)
- **Procreate**: shape and grain stamping, speed dynamics, Wet Mix (see the previous section). — [Procreate Handbook](https://help.procreate.com/procreate/handbook/brushes/brush-studio-settings)
- **@hyrious/ink**: an npm package surfaced in searches; not evaluated. — [npmjs.com/package/@hyrious/ink](https://www.npmjs.com/package/@hyrious/ink)
- **PixiJS discussion** "Best way to draw virtual ink with different pressure?" exists as community prior art; not read. — [pixijs discussions #10372](https://www.github.com/pixijs/pixijs/discussions/10372)

### Inferences
- Whiteboards avoid ink effects plausibly for reasons that match ma's "subtle" brief: vector export (SVG), crisp zoom at any scale, theming (dark mode recolours a flat fill trivially), and cost with thousands of shapes. None of the fetched sources states their reasoning, so this is inference. ma has only a few marks per page, so the cost reason doesn't apply. The theming and crispness reasons do.
- Stamp engines (Procreate, Klecks) are for painting. For a fine pen line at 20–60 px, stamp texture is mostly invisible. Density and rim variation are what carry the "real ink" read.

### Gaps
- Excalidraw's freedraw implementation (believed to use perfect-freehand) and its stated reasons for avoiding texture were not checked.
- miniPaint and "lazy-brush" were not researched in this pass (lazy-brush is a pointer-smoothing library, not an ink renderer, from general knowledge; unverified).
- Adobe Fresco live-brush internals: no public technical source found.

## Practical constraints: DPR, small marks, antialiasing, light and dark themes, forced colours

### Takeaway
At 20–60 CSS px, effects must be sized in device pixels: rim width and grain frequency scale with devicePixelRatio, and AA comes from a smoothstep over the SDF's screen-space derivative. Forced-colours mode does not restyle canvas or WebGL pixels (not confirmed by a fetched source), so ma must read `CanvasText` and `Canvas` itself and drop all texture.

### Cited Findings
- SDF antialiasing: a smoothstep over a pixel-aware width, the same on both edges, so thin strokes don't flicker. — [shadergif AA guide](https://shadergif.com/guides/anti-aliasing-basics/)
- axelwp's paper fbm is zoom-adaptive, adding octaves down to pixel scale. This is the right approach for varying DPR and zoom. — [PR #4](https://github.com/axelwp/bezier-sdf/pull/4)
- `forced-colors` detects modes such as Windows High Contrast. Authors should use `<system-color>` keywords (`CanvasText`, `Canvas`, …). One suggested pattern defines colour tokens on `:root` and overrides them in `@media (forced-colors: active)`. — [MDN forced-colors](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/forced-colors); [MDN system-color](https://developer.mozilla.org/en-US/docs/Web/CSS/system-color); [Firefox HCM docs](https://firefox-source-docs.mozilla.org/accessible/HCMMediaQueries.html)
- In Firefox, SVG `currentColor` is forced to the CanvasText/WindowText colour. An SVG fallback for marks would adapt automatically; canvas output does not. — [Firefox HCM docs](https://firefox-source-docs.mozilla.org/accessible/HCMMediaQueries.html)

### Inferences
- **Small marks**: a 1–3 device-px rim is the most a 2–4 px-wide pen line can carry. Rim width should be about max(0.75, 0.15·width) device px, else it vanishes at DPR 1 or swamps the line. Grain amplitude should stay low (under about 5–8% luminance), or it reads as noise or JPEG artefacts.
- **Ink on dark themes**: real dye or pigment ink is subtractive. On black paper, ordinary ink is nearly invisible. Visible marks on dark grounds are physically white, metallic or opaque gel pens, which are opaque, with little rim darkening; gel pens show edge sheen instead. A plausible dark-theme mapping is "opaque light gel ink": invert the density meaning (pooling = more opaque or brighter), weaken or remove the dark rim, and keep grain. Simply inverting the light-theme shader makes the rim glow, which reads as the 2000s filter look. This is reasoning, not sourced; no source was found.
- **Forced colours**: render a flat `CanvasText` fill (resolved via getComputedStyle on a probe element) with no rim or grain, or swap to an SVG path fill with `currentColor`.
- **Contrast**: the average density of the finished mark (not the darkest pixel) must meet contrast against the background, because pooling and rim make the darkest pixels unrepresentative.

### Gaps
- No fetched source confirms how canvas or WebGL pixels behave under forced colours (believed untouched).
- No source on physically plausible "ink on dark" rendering in UI; the above is first-principles inference.
- devicePixelRatio handling guidance (canvas backing-store sizing) was not fetched (MDN `Window.devicePixelRatio` is the standard reference).
