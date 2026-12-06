# Stroke humanisation for coachmarks: UI practice, perception, animation, implementation, accessibility

Scope: how hand-drawn marks are perceived and used in UIs and information design, and the web techniques for drawing them. The target is "ma" coachmarks: a tick on what was approved, a loop around the one value to check, a strike through a revocation, and an underline under the one new failure. Each mark is drawn once, on the event, at human speed, unique per item and consistent per person.
Labels: **[evidence]** = empirical study or measured result; **[doc]** = product or library documentation (fact about a tool); **[opinion]** = guidance or design writing without its own data; **[inference]** = my reasoning, not from a source.
Research date: 2026-12-06. Dates are given for each source where the page showed one.

## Perception: does a hand-drawn look change trust, perceived uncertainty or attention?

### Takeaway
Sketchiness is a working cue for imprecision and uncertainty. It also lowers how accurately people judge areas, and it makes people more willing to annotate and critique. So a hand-drawn mark reads as "human, provisional, commentary", not as data. That suits marks that record what a *person* did. It is wrong for marks that state system facts with precision. Direct evidence on attention capture by circling, and on trust in hand-drawn versus geometric marks, is thin.

### Cited Findings
- **[evidence]** Wood, P. Isenberg, T. Isenberg, Dykes, Boukhelifa and Slingsby, "Sketchy Rendering for Information Visualization", IEEE TVCG 18(12):2749–2758, Dec 2012 (InfoVis 2012). Sketchy rendering compromises relative area judgement, and how much depends on the shape. People can judge the degree of sketchiness on an ordinal scale, but their judgements vary strongly between individuals. Where a visualization is clearly sketchy, engagement may rise and people are more willing to annotate and critique it. — [IEEE VIS 2012 abstract page](https://ieeevis.org/year/2012/paper/infovis/sketchy-rendering-information-visualization); [City Research Online record](https://openaccess.city.ac.uk/id/eprint/1274/) (the full-text PDF was behind a bot wall when fetched, so details beyond the abstract are not verified)
- **[evidence]** Boukhelifa, Bezerianos, T. Isenberg and Fekete, "Evaluating Sketchiness as a Visual Variable for the Depiction of Qualitative Uncertainty", IEEE TVCG 18(12):2769–2778, Dec 2012, DOI 10.1109/TVCG.2012.220. It compared blur, dashing, grayscale and sketchiness on lines. Sketchiness is about as intuitive as blur for uncertainty, and a sketchier line reads as a more uncertain connection. Participants *preferred* dashing subjectively. — [IEEE VIS 2012 page](https://ieeevis.org/year/2012/paper/infovis/evaluating-sketchiness-visual-variable-depiction-qualitative-uncertainty); [AVIZ project page](https://aviz.fr/Research/UncertaintySketchy); [HAL record](https://hal-universite-paris-saclay.archives-ouvertes.fr/LISN/hal-00717441)
- **[opinion / critique]** A Utah study-group discussion (17 Sep 2012) questioned how "uncertainty" and "qualitative" were defined, raised methodological issues, and asked whether sketchiness appeals through its style or its novelty. — [Uncertainty Visualization Study Group notes](https://users.cs.utah.edu/~miriah/uncertainty/uncertainty_9_17_12.html)
- **[evidence, survey]** Rahman, Doppalapudi, Quadri and Rosen, "A Survey on Annotations in Information Visualization: Empirical Insights, Applications, and Challenges", arXiv 2410.05579v1, 8 Oct 2024. It reports the following findings from the literature it reviews (the surveyed authors are cited by reference number only):
  - Annotations "capture attention and aid memory encoding".
  - Colour highlights and clear headlines direct focus and improve recall.
  - Graphical annotations such as highlighted comparisons build confidence with limited effect on accuracy.
  - Overly simplistic annotations can seem patronising and lower trust.
  - Sketchy styles can encourage exploratory interaction.
  - Hand-drawn annotations help collaborative discovery.
  - Participants often *prefer* heavily annotated charts, which sits in tension with clutter.
  - Misleading annotations are a major source of visualization misinformation.

  — [arXiv HTML](https://arxiv.org/html/2410.05579v1)
- **[evidence/taxonomy]** Kong and Agrawala, "Graphical Overlays: Using Layered Elements to Aid Chart Reading", IEEE TVCG 18(12):2631–2638, 2012, DOI 10.1109/TVCG.2012.229. It defines five overlay types: reference structures, highlights (for example *outlines around important marks*), redundant encodings, summary statistics, and annotations. Overlays are layers on top of an existing chart, not changes to it. A later survey frames this as *internal* cues (changing colour or opacity of existing marks) versus *external* cues (arrows and outlines added on top). — [IEEE VIS 2012 page](https://ieeevis.org/year/2012/paper/infovis/graphical-overlays-using-layered-elements-aid-chart-reading); [Kong dissertation, Berkeley EECS-2013-212](https://www2.eecs.berkeley.edu/Pubs/TechRpts/2013/EECS-2013-212.html); [later survey summary, arXiv 2306.06043](https://arxiv.org/html/2306.06043v2)

### Inferences
- **[inference]** Because sketchiness reads as uncertainty (Boukhelifa 2012), a wobbly loop around "the one value to check" adds a second meaning, "this is uncertain", on top of "look here". That is acceptable only if the wobble is low and constant across items. Roughness must not vary with any data property, or people will read it as a variable. Wood 2012 found people rank sketchiness ordinally but inconsistently, so a varying roughness would be noisy as well as misleading.
- **[inference]** The marks record a *person's* act (approved, revoked). The hand-drawn register fits that, because it signals human authorship, much as Wood 2012's annotation and critique finding suggests. Marks the system makes (computed status, health) should stay geometric, so that "hand-drawn = a human did this" holds as a rule.
- **[inference]** The loop and the underline add a mark over the element (an external cue in Kong and Agrawala's terms). They do not restyle the element, so the underlying value stays legible and its own colour roles are untouched.

### Gaps
- No controlled study was found on whether a *hand-drawn* circle or underline captures attention better or worse than a geometric outline in a UI. The survey reports attention benefits of annotations in general.
- No study was found on trust in system output when shown with a hand-drawn versus a typeset mark.
- Giorgia Lupi's "Data Humanism" (an essay and manifesto, so **[opinion]**) was not fetched, and is not cited here.

## Coachmark and annotation practice in products, and when it becomes a cliché

### Takeaway
NN/g recommends a handwritten feel for coach marks specifically, so people do not confuse a hint with a real control. Its main failures are chains of tips, wordiness, and overlays polished enough to pass for UI. Tools that draw by hand (tldraw, Excalidraw, Rough Notation) all keep each shape's wobble *stable* by seeding a random generator from an identity.

### Cited Findings
- **[opinion, with observed users]** Aurora Harley, NN/g, "Instructional Overlays and Coach Marks for Mobile Apps", 16 Feb 2014:
  - Focus each mark "on a single interaction" and keep marks "as short as possible".
  - Fonts and illustrations with "a handwritten feel" work because they "strongly signal that these are interface annotations for the user, rather than a polished part of the app".
  - Failures it names: chains of tips, which overload working memory and make the app seem "overly complicated and daunting"; Wimbledon's overlay, "perhaps too polished", which users tried to interact with; and Ness, whose coach marks shared the style of real gesture features, so users could not "distinguish between help and actual interface widgets".

  — [NN/g](https://www.nngroup.com/articles/mobile-instructional-overlay/)
- **[evidence]** NN/g's tutorial study (70 users): people who read deck-of-cards tutorials rated tasks *harder* than those who skipped them (mean SEQ 4.92 vs 5.49). NN/g reports the same effect with coach marks. — [NN/g, Mobile Tutorials: Wasted Effort or Efficiency Boost?](https://www.nngroup.com/articles/mobile-tutorials/) (search-result summary; page not fetched in full); see also [Onboarding Tutorials vs. Contextual Help](https://www.nngroup.com/articles/onboarding-tutorials/)
- **[doc / opinion]** Adobe Spectrum documents a "coach mark" component that can be chained into a tour, with a quiet "Skip tour" button. — [Spectrum: Coach mark](https://spectrum.adobe.com/page/coach-mark). UI-Patterns says coachmarks do not fix a badly composed interface and that other patterns should be tried first. — [ui-patterns.com](https://ui-patterns.com/patterns/coachmarks). Chameleon recommends sequences of 3–4 at most. — [chameleon.io](https://chameleon.io/patterns/coachmarks)
- **[doc]** Rough Notation (built on RoughJS, 3.83 kB gzipped):
  - Annotation types: underline, box, circle, highlight, strike-through, crossed-off, bracket.
  - Defaults: `animationDuration` 800 ms, `strokeWidth` 1, `padding` 5 px, two `iterations` (a double pass), colour `currentColor`.
  - It inserts a sibling SVG, which its README warns causes problems inside `<table>`.
  - The README says nothing about reduced motion or accessibility.

  — [rough-notation 0.5.1 README](https://cdn.jsdelivr.net/npm/rough-notation@0.5.1/README.md); [repo](https://github.com/AnimatJS/rough-notation)
- **[doc]** Steve Ruiz, "Engineering imperfection with draw shapes", tldraw blog, 6 Feb 2026:
  - Shapes carry "intentionally designed imperfections".
  - Calling `Math.random()` at render time makes shapes jitter on every React re-render. Instead, a seeded generator `rng(seed)` is warmed up for `seed.length + 64` iterations and seeded from the shape's stable **ID**, so a clone (new ID) wobbles differently.
  - Each path is drawn in **two passes** by default, `rng(seed + pass)`, for texture.
  - Corners are rounded with quadratic Béziers, scaled by corner angle (full at 90°, none at 180°). Rounding is capped at a quarter of each segment's length so it cannot eat a short segment.
  - Known flaw: independent x and y offsets make a square field, so points cluster toward the corners. The proposed fix is a random direction times a random magnitude, which gives a circular field.

  — [tldraw blog](https://tldraw.dev/blog/engineering-imperfection-with-draw-shapes)
- **[doc]** tldraw applies the full freehand algorithm only when the dash style is "draw". Other dash styles get uniform-width strokes. — [tldraw Draw shape docs](https://tldraw.dev/sdk-features/draw-shape)
- **[doc, secondary]** Excalidraw stores a per-element `seed` ("stable rendering seed") and renders every shape through roughjs with it. `versionNonce` is for reconciling changes, not for rendering. Common roughness values are 0, 1 and 2. — [Excalidraw+ scene schema](https://plus.excalidraw.com/docs/api/scene-content-schema)

### Inferences
- **[inference]** Mapped to ma, the handwritten register is the documented way to tell "a note to you" from "a control". So the marks must never be the click target, and must not look like a selection or focus ring.
- **[inference]** The cliché risk is the generic "marker highlight" on marketing copy: decoration with no event behind it. Rough Notation's defaults (a double pass, every type available) invite that. Each ma mark is tied to one event and one record, and there is at most one loop or underline per screen, which follows NN/g's "single interaction" rule. NN/g's chains-of-tips failure maps to "many marks at once".
- **[inference]** "Unique per item, consistent per person": seed the shape from the item ID, as tldraw does. Take the *hand* (pressure curve, slant, overshoot, speed) from the person's ID. The same record then always looks the same, and one person's marks share a style.

### Gaps
- No primary source was found on Apple Markup, Notability or Figma comments rendering; they are not cited.
- No study was found on editorial marker highlights or on hand-drawn marks wearing out with repetition. The cliché point is my inference only.

## Animation: drawing a stroke over time, human timing and easing, reduced motion

### Takeaway
A plain stroke is revealed by animating `stroke-dashoffset`, with `pathLength` normalising the length. A variable-width (perfect-freehand) outline is a filled polygon, so it has to be revealed another way: a mask driven by a centreline, or re-outlining the stroke from the first points over time. Human pen motion follows the two-thirds power law (slower on tight curves), and minimum-jerk models fit its velocity profiles. I found no source for typical tick or circle durations in milliseconds; 800 ms is a library default, not a measurement. In ma's design, marks are triggered by events, so reduced motion must show the final mark at once.

### Cited Findings
- **[doc]** The dash reveal: set `stroke-dasharray` to at least the path length, set `stroke-dashoffset` to that length, animate the offset to 0, and keep the end state with `fill-mode: forwards`. Get the length with `path.getTotalLength()`. Commenters note that browsers measure lengths slightly differently and suggest a `pathLength` attribute. — [Chris Coyier, CSS-Tricks, 18 Feb 2014](https://css-tricks.com/svg-line-animation-works/)
- **[doc]** `pathLength` scales every distance calculation by `pathLength`/(computed length). The dash pattern then treats the path as running from 0 to `pathLength`. It has a CSS counterpart, `path-length`, which wins if both are set. — [MDN pathLength, last modified 12 Nov 2026](https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Attribute/pathLength)
- **[evidence]** The two-thirds power law (Lacquaniti, Terzuolo and Viviani 1983): in handwriting and drawing, angular velocity is proportional to curvature^(2/3). Equivalently, tangential speed is proportional to the cube root of the radius of curvature, so the pen slows on tight turns. The law breaks near inflections, where curvature is near zero. — [Lacquaniti et al. 1983 PDF](https://www.ece.uvic.ca/~bctill/papers/mocap/Lacquaniti_etal_1983.pdf); [Viviani & Schneider 1991](https://ece.uvic.ca/~bctill/papers/mocap/Viviani_Schneider_1991.pdf)
- **[evidence]** Richardson and Flash: only minimum jerk (and to a lesser extent minimum snap) fits the measured velocity profiles, and it predicts an exponent of about 0.33. — [Richardson & Flash, Warwick PDF](https://www2.warwick.ac.uk/fac/sci/systemsbiology/staff/richardson/publications/humanoids.pdf)
- **[evidence/model]** The Kinematic Theory (Plamondon's sigma-lognormal model) treats complex movements as overlapping strokes, each with a lognormal (asymmetric bell) velocity profile. σ sets the response time, and so the duration. — [Ferrer et al., iDeLog, arXiv 2401.15473](https://www.arxiv.org/pdf/2401.15473); [Berio et al., Lognormality 2017](https://eprints-gro.gold.ac.uk/20616/1/lognormality_2017.pdf)
- **[doc]** Rough Notation's default draw time is 800 ms, and its only motion control is `animate: false`. — [README](https://cdn.jsdelivr.net/npm/rough-notation@0.5.1/README.md)
- **[doc]** perfect-freehand's `getStrokePoints` returns points with `runningLength`; the total length is the last point's `runningLength`. With `last: false` the end of the line trails slightly behind the last input point, which is meant for strokes still in progress. Pressure can be simulated (the README describes the basis as both point distance and velocity). — [perfect-freehand 1.2.3 README](https://cdn.jsdelivr.net/npm/perfect-freehand@1.2.3/README.md)
- **[doc]** WCAG 2.3.3, Animation from Interactions (AAA): "Motion animation triggered by interaction can be disabled, unless the animation is essential". Animation that starts without the user's action falls under 2.2.2 Pause, Stop, Hide. Techniques C39 (CSS `prefers-reduced-motion`) and SCR40 (the same in JavaScript). — [W3C Understanding 2.3.3](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html)

### Inferences
- **[inference]** Easing: a single cubic ease-in-out roughly matches a minimum-jerk *straight* stroke. For curves, set speed along the path from curvature (slower where the radius is small, per the 2/3 law). In practice, precompute a time-to-arc-length table from the curvature and drive `stroke-dashoffset`, or the outline, from it. A tick is two strokes with a short dwell at the vertex, where curvature peaks. A lognormal per stroke gives the fast-start, long-tail feel.
- **[inference]** Variable-width reveal, two options:
  - (a) Render the perfect-freehand outline as a filled path, masked by a same-shape centreline `<path>` with a wide stroke whose dashoffset animates. Cheap, and runs in CSS.
  - (b) On each frame, call `getStroke(points.slice(0, k), {last: false})` and set `d`. This is exact, and the taper grows naturally, but it needs JavaScript per frame. It is acceptable because one mark is drawn once.
- **[inference]** Duration: no measured tick or circle durations were found. Use Rough Notation's 800 ms as an upper reference point from industry and tune empirically. Scale with path length, not one fixed time, so a long loop does not look rushed and a short tick does not drag.
- **[inference]** Reduced motion: these marks start from an event, which may be another person's action arriving over a live update. They may therefore fall under 2.2.2 rather than 2.3.3. Either way, under `prefers-reduced-motion: reduce`, render the final mark with no reveal. The mark keeps its meaning; only the motion goes.
- **[inference]** Cost: one SVG path per mark, animated once, then static. Avoid `requestAnimationFrame` loops after the draw ends, and avoid re-randomising on re-render, which is tldraw's jitter lesson.

### Gaps
- I found no source with measured durations for a person drawing a tick, a circle or an underline. The sigma-lognormal review (PMC3867641) was behind a captcha.
- No browser-performance measurements were found comparing animated dashoffset, masks and per-frame regenerated `d`.

## Implementation libraries and techniques

### Takeaway
perfect-freehand gives tapered, variable-width outlines from point arrays with simulated pressure, under the MIT licence. rough.js gives sketchy geometric primitives with a numeric `seed`. Both depend on seeding for determinism. For ma's four marks, generating the centreline yourself (a closed loop with overlap, a two-segment tick, a straight-ish line with bow) and outlining it with perfect-freehand fits better than rough.js's multi-stroke "sketchy" look.

### Cited Findings
- **[doc]** perfect-freehand `getStroke(points, options)`:
  - Defaults: `size` 8, `thinning` 0.5, `smoothing` 0.5, `streamline` 0.5, `simulatePressure` true, `easing` t⇒t, `start`/`end` {`cap` true, `taper` 0}, `last` true.
  - `taper: true` tapers over the whole length, and `cap` is ignored when `taper` > 0.
  - The output is outline points. The README supplies a `getSvgPathFromStroke` helper (not exported) that turns them into `d`; render it as a filled `<path>` or a `Path2D`.
  - Licence MIT.

  — [README 1.2.3](https://cdn.jsdelivr.net/npm/perfect-freehand@1.2.3/README.md)
- **[doc]** rough.js options and defaults: `roughness` 1, `bowing` 1, `seed` (0 or unset means unseeded; valid 1..2^31; "useful for reproducing the same shape"), `preserveVertices` false, `curveFitting` 0.95, `curveStepCount` 9, `strokeWidth` 1, and multi-stroke on unless `disableMultiStroke`. — [rough.js wiki](https://github.com/rough-stuff/rough/wiki)
- **[doc]** tldraw uses perfect-freehand for its pen and for the "draw" style of geometric shapes, and seeds from the shape ID. — [tldraw draw shape docs](https://tldraw.dev/sdk-features/draw-shape); [tldraw blog 2026-02-06](https://tldraw.dev/blog/engineering-imperfection-with-draw-shapes)
- **[doc]** tldraw's offsets fall in a square field and cluster at the corners; the fix it proposes is polar sampling. — [tldraw blog](https://tldraw.dev/blog/engineering-imperfection-with-draw-shapes)

### Inferences
- **[inference]** Loop around a box: make a superellipse, |x/a|^n + |y/b|^n = 1 with n of about 2.5–4, sized to the target box plus padding. Start at an angle drawn from the seed, run through 360° plus 15–40° so the end passes the start (the natural overlap of a hand-drawn circle), and drift the radius slowly (low-frequency noise, not per-point jitter). Sample about 24–48 points, then let perfect-freehand's `streamline` and `smoothing` and a Catmull-Rom pass make the curve. A simple form for the closing: the second lap sits slightly inside or outside the first.
- **[inference]** Tick: a short down-stroke, a sharp vertex, then a longer up-stroke at about 2–3× the length, each slightly bowed, with taper on the end. Strike: one nearly straight line with a slight rise or fall and bow, tapered at both ends. Underline: the same, plus an optional small hook at the end. Everything above comes from two seeds: per item (geometry jitter) and per person (slant, pressure curve, overshoot, speed).
- **[inference]** Use a small seeded PRNG (mulberry32 or sfc32) on a hash of the IDs. Never call `Math.random`. Use polar offsets, per the tldraw note. Avoid rough.js's default double stroke and hachure, which read as "sketchy diagram" more than "a pen mark", and which the Wood and Boukhelifa results tie to imprecision.

### Gaps
- No library was found that generates a loop around a box with natural overlap. The superellipse approach is my own proposal, not sourced.
- The Excalidraw details come from secondary docs (the Excalidraw+ schema), not its source code.
- The internals of paper.js smoothing and roughViz were not researched.

## Accessibility: decoration with meaning in words, thin-stroke contrast, forced colours, motion

### Takeaway
The mark should be `aria-hidden` decoration, with the meaning (approved, revoked, check this, new failure) in visible or accessible text. That also exempts the mark from WCAG 1.4.11. Thin tapered strokes are faint because of anti-aliasing, so keep them well above 3:1. In forced-colours mode, SVG `fill` and `stroke` are overridden, so map the marks to a system colour explicitly. Reduced motion means drawing the final state with no animation.

### Cited Findings
- **[doc]** WCAG 1.4.11 Non-text Contrast requires at least 3:1 against adjacent colours for parts of graphics "required to understand the content". Graphics that are purely decorative, or whose information is also given in text, are exempt. Anti-aliasing can make thin lines much fainter than their nominal colour, so authors are advised to "avoid particularly thin lines" or to exceed 3:1. — [W3C Understanding 1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)
- **[doc]** In forced-colors mode, listed properties, including SVG `fill` and `stroke`, are treated as if no author value were set, and system colours are used instead. `forced-color-adjust: none` opts an element out. A system colour the author specifies is used rather than forced. — [MDN forced-colors, last modified 20 Apr 2026](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/forced-colors)
- **[doc]** For reduced motion, see the WCAG 2.3.3 and 2.2.2 findings and techniques C39 and SCR40 in the animation section. — [W3C 2.3.3](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html)
- **[opinion]** NN/g: coach marks must be distinguishable from real widgets. — [NN/g 2014](https://www.nngroup.com/articles/mobile-instructional-overlay/)

### Inferences
- **[inference]** Put the meaning in words in the record's own row: "Approved by Alex 14:02", "Revoked", "Check: egress host", "New failure". Mark the SVG `aria-hidden="true"` with `pointer-events: none`. A screen reader then gets the words, and the mark never takes focus or clicks, which also meets NN/g's "not a widget".
- **[inference]** Since the mark is redundant with text, 1.4.11 does not strictly apply. Still, a mark meant to draw the eye needs contrast to work. Use a minimum width at the tapered ends (perfect-freehand's taper can thin to nearly zero) and aim for contrast well above 3:1.
- **[inference]** Forced colours: perfect-freehand marks are *filled* paths, so the override hits `fill`. Set `fill: CanvasText` (or `Highlight` / `Mark` for the loop) under `@media (forced-colors: active)`, or use `forced-color-adjust: none` together with `currentColor`. Test that the mark does not vanish or turn into a solid block.
- **[inference]** A strike through revoked content must not make the text unreadable. Keep the strike thin and partly transparent, and say "revoked" in words. A strike alone is invisible to assistive technology.

### Gaps
- No user study was found on hand-drawn marks and people with low vision or vestibular disorders specifically.
- MDN's full list of system colours (`Mark`, `Highlight`, `AccentColor`) was not fetched in this session. Check it on [MDN system-color](https://developer.mozilla.org/en-US/docs/Web/CSS/system-color).
