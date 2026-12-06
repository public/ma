# Stroke synthesis for hand-drawn coachmarks (ticks, loops, strikes, underlines)

Scope: models and techniques for making short synthetic strokes feel human, for "ma" (Lit design
system): a few marks per page, each drawn once at human speed on an event, unique per item, same
"hand" per person. Source status tags: **[PR]** peer-reviewed, **[PP]** preprint, **[BLOG]**
blog/README, **[MEM]** stated from background knowledge and not re-verified this session (treat as
lower confidence). Research done 2026-12-06.

## Motor-control models: Kinematic Theory / sigma-lognormal, minimum-jerk, two-thirds power law, isochrony, overshoot

### Takeaway
The sigma-lognormal (ΣΛ) model is the strongest fit for ma: a mark is a short "action plan" of 1-4
virtual targets, each stroke has a closed-form lognormal speed profile and circular-arc direction,
position has a closed form (erf, no numeric integration), and time overlap between strokes controls
smoothness, so overshoot/undershoot and corner rounding fall out of the model rather than being
faked. Per-person "hand" maps naturally onto fixed ranges for μ, σ, overlap and curvature δ; per-item
uniqueness onto small perturbations of targets and timings.

### Cited Findings
- ΣΛ describes a trajectory as "the vectorial superimposition of N_S time shifted stroke primitives", each an "aiming drawing gesture" toward a vertex of a "scaffold-like action plan" ("virtual targets"); varying parameters gives "more or less smooth, more or less reaching the various aiming vertices" traces. Based on Plamondon's Kinematic Theory (Plamondon 1995) and the ΣΛ model (Plamondon et al. 2014) — [Berio, Leymarie & Plamondon, "Kinematics Reconstruction of Static Calligraphic Traces from Curvilinear Shape Features", ch. 11 in *The Lognormality Principle and its Applications in e-Security, e-Learning and e-Health*, author's copy dated 2021-04-08, PR book chapter](https://www.doc.gold.ac.uk/autograff/post/papers/Berio-Lognormality2021.pdf)
- Speed profile of stroke i: Λ_i(t) = 1/(σ_i√(2π)(t−t0_i)) · exp(−(ln(t−t0_i)−μ_i)²/(2σ_i²)); t0 is the time of the central command; μ and σ are "stroke delay and response time in a logarithmic scale" and "determine the shape and asymmetry of the lognormal profile" (eq. 6) — [Berio et al. 2021](https://www.doc.gold.ac.uk/autograff/post/papers/Berio-Lognormality2021.pdf)
- Circular-arc assumption: because handwriting is mostly wrist/elbow rotation, each stroke's direction is φ_i(t) = θ_i − δ_i/2 + δ_i·w_i(t), where w_i is the lognormal CDF (an erf), θ the stroke direction and δ the arc's internal angle; velocity is Σ D_i Λ_i(t)(cos φ_i, sin φ_i), and planar displacement has a closed form via erf "not requiring the numerical integration" (eqs. 7–15). Acceleration and curvature are also analytic (eqs. 11–14) — [Berio et al. 2021](https://www.doc.gold.ac.uk/autograff/post/papers/Berio-Lognormality2021.pdf)
- "The degree of time overlap between lognormal components is used to characterise the degree of smoothness of the trajectory … a greater overlap results in a smoother trajectory"; the model "easily overshoot[s] the original trace" near curvature maxima, and targets act like spline control points ("Moving targets play a role similar to control points in spline analysis") — [Berio et al. 2021](https://www.doc.gold.ac.uk/autograff/post/papers/Berio-Lognormality2021.pdf)
- Parameter extraction from static geometry: segment the trace at curvature extrema found via local symmetry axes, then iteratively fit ΣΛ parameters; reconstructions are ">15 dB SNR"; μ and σ "are currently experimentally set and kept constant", and how inferred kinematics "are perceived by human observers" is left as future work (i.e. no perception study) — [Berio et al. 2021](https://www.doc.gold.ac.uk/autograff/post/papers/Berio-Lognormality2021.pdf)
- Uses of ΣΛ for stylisation: parameter variations "generate traces that resemble the ones seen in real instances of human made calligraphy and graffiti"; a brush model with "paint deposited … inversely proportional to the speed" and width "inversely proportional to speed" that "accentuates the perceived dynamism of the trace"; trajectories editable "in real time" in a CAD-like UI — [Berio et al. 2021](https://www.doc.gold.ac.uk/autograff/post/papers/Berio-Lognormality2021.pdf)
- Earlier: Berio & Leymarie, "Computational Models for the Analysis and Synthesis of Graffiti Tag Strokes", Computational Aesthetics 2015 (Istanbul), uses ΣΛ for "interactive design of curves resembling graffiti strokes", "stylising and beautifying input point sequences" and "generating multiple synthetic tag instances from a single example" — [Goldsmiths page, PR](https://doc.gold.ac.uk/autograff/post/papers/strokes/); [PDF](https://doc.gold.ac.uk/autograff/post/papers/Berio-CAE2015.pdf)
- Related Berio work: ΣΛ + RNN for learning calligraphic stylisation from a single example (MOCO 2017) — [Goldsmiths eprint](https://eprints-gro.gold.ac.uk/20759/1/berio-moco2017-rnn.pdf); ΣΛ adapted to the differentiable vector renderer DiffVG for robot graffiti (RO-MAN 2025) — [arXiv 2507.03166, PP/PR conference](https://arxiv.org/abs/2507.03166v1); [Konstanz page](https://graphics.uni-konstanz.de/publikationen/Berio2025ImagedrivenRobot/index.html)
- I did not find a paper literally titled "Sigma-lognormal as an alternative to Bézier"; the closest stated claim is the chapter's "targets play a role similar to control points in spline analysis" and its reconstruction of "vector input initially built with piecewise Bézier curves" (Fig. 9) — [Berio et al. 2021](https://www.doc.gold.ac.uk/autograff/post/papers/Berio-Lognormality2021.pdf)
- Minimum jerk (Flash & Hogan 1985): hand movements minimise integrated squared jerk, predicting straight point-to-point paths with bell-shaped speed profiles — summarised in [Todorov & Jordan 1998, J Neurophysiol, PR](https://homes.cs.washington.edu/%7Etodorov/papers/TodorovJNeurophys98.pdf); original: Flash & Hogan, J Neurosci 5(7):1688 (1985) [MEM link](https://www.jneurosci.org/content/5/7/1688)
- Two-thirds power law: Lacquaniti, Terzuolo & Viviani 1983 gave a power law between tangential velocity and curvature (v ∝ κ^(−1/3), equivalently angular velocity ∝ curvature^(2/3)), and explained it via superposition of two orthogonal harmonic oscillators — [Lacquaniti et al. 1983 PDF, Acta Psychologica, PR](https://www.ece.uvic.ca/~bctill/papers/mocap/Lacquaniti_etal_1983.pdf); Viviani & Schneider 1991 found the adult exponent very close to 2/3 and gave the quantitative form of isochrony (movement time roughly independent of path length) — [Viviani & Schneider 1991 PDF, PR](https://ece.uvic.ca/~bctill/papers/mocap/Viviani_Schneider_1991.pdf). Berio et al. use v = κ^(−1/3) to rescale stroke timing — [Berio et al. 2021](https://www.doc.gold.ac.uk/autograff/post/papers/Berio-Lognormality2021.pdf)
- Minimum jerk does not by itself imply the power law (Viviani & Flash 1995, vs. Wann et al. 1988's suggestion); min-jerk targets discrete point-to-point moves while the power law describes continuous movement — summarised in [PMC review](https://pmc.ncbi.nlm.nih.gov/articles/PMC6573701) (from search snippet; not read in full)
- Meraj et al. 2008 "Mimicking Hand-Drawn Pencil Lines" base a line on an empirically fitted arm-motion polynomial, but note it alone "adds too little deviation"; they add noisy secondary control points, denser near line ends "since humans make more mistakes when starting and stopping", rendered as quadratic splines; a JS port exists (npm "humanlines") — [rmarcus blog 2017-10-23, BLOG](https://rmarcus.info/blog/2017/10/23/humanlines.html)

### Inferences
- For a tick: 2 lognormal strokes (down-short, up-long) with ~30–50% time overlap gives the rounded vertex and a natural speed-up on the long arm; a loop around a value: 3–5 strokes on a scaffold around the bounding box with the last target past the start (overshoot/closure miss); underline/strike: 1–2 strokes with slight δ curvature and a terminal lognormal tail. All evaluable in closed form per frame, so cost is trivially small (tens of erf/exp calls per sample) and suits requestAnimationFrame drawing at "human speed".
- "Same hand" = per-person seed fixing μ/σ ranges, overlap, δ bias, slant (θ offset), pressure/width curve; "unique per item" = per-item seed jittering targets and t0 within small bounds. This is cheaper and more controllable than any learned model.
- Minimum-jerk is a reasonable single-stroke fallback (quintic polynomial), but it is symmetric (bell) whereas lognormals are asymmetric (fast rise, long tail), which is part of what reads as human.

### Gaps
- No perception study found that validates ΣΛ-synthesised marks as more human than spline/jitter marks; Berio et al. explicitly list it as future work.
- Typical human μ, σ values for short gestures were not extracted here (Plamondon's papers would give ranges).
- Plamondon 1995 (Biological Cybernetics) and Plamondon et al. 2014 were not fetched directly; cited via Berio et al.

## Learned models: Graves 2013, SketchRNN, Haines et al. 2016, diffusion, few-shot style, browser-weight versions

### Takeaway
Learned models capture shape distribution and personal style well, but they are trained on text or
object sketches, need a model download and inference, and give little direct control over the
geometry of "a loop around this value". For a handful of fixed mark types, they are overkill;
their useful lessons are (a) a sampling "bias"/temperature knob trades variety for neatness, (b)
style can be a small latent vector per writer.

### Cited Findings
- Graves 2013: LSTM predicting one pen point at a time, extended to synthesis by conditioning on text; "able to generate highly realistic cursive handwriting in a wide variety of styles" — [arXiv 1308.0850, 2013-08-04, PP (widely cited, never journal-published)](https://arxiv.org/abs/1308.0850). [MEM] Outputs are a mixture density (bivariate Gaussians + end-of-stroke Bernoulli); a "bias" parameter sharpens sampling to make writing neater, and priming with a person's strokes imitates their style.
- SketchRNN (Ha & Eck 2017): RNN (seq2seq VAE) generating stroke-based vector drawings of common objects, trained on "thousands of crude human-drawn images representing hundreds of classes" — [arXiv 1704.03477, 2017-04-11, PP; ICLR 2018](https://arxiv.org/abs/1704.03477). [MEM] It ran in-browser via Magenta.js with a temperature knob.
- DeepWriting (Aksan et al., CHI 2018): generative network "disentangling style from content" in digital ink, enabling style transfer and word-level editing — [arXiv 1801.08379, PR at CHI 2018](https://arxiv.org/abs/1801.08379)
- Haines, Mac Aodha & Brostow, "My Text in Your Handwriting", ACM TOG 35(3) 2016: glyph-based offline (scanned image) synthesis that learns an author's character choices, ligatures and pen-line texture/colour; samples take ~30 minutes to write out — [author PDF, PR](https://reality.tf.fau.de/projects/haines/haines16handwriting.pdf); [DOI](https://doi.org/10.1145/2886099)
- Luhman & Luhman 2020, "Diffusion models for Handwriting Generation": diffusion that takes writer style "directly from image data", no recognition/adversarial losses — [arXiv 2011.06704, PP](https://arxiv.org/abs/2011.06704)
- ChiroDiff (Das et al. 2023): non-autoregressive DDPM over "chirographic data" (handwriting, sketches), robust to higher temporal sampling rates — [arXiv 2304.03785, PP; ICLR 2023](https://arxiv.org/abs/2304.03785)
- SketchKnitter (Wang et al., ICLR 2023 spotlight): diffusion over stroke points from random scatter; recognisability-guided shortcut gives "better quality sketches with fewer sampling steps"; MIT-licensed PyTorch, trained on QuickDraw — [ICLR poster](https://iclr.cc/virtual/2023/poster/11832); [code](https://www.github.com/wangqiang9/SketchKnitter)
- Few-shot style, 2024–2025: DiffusionPen (5-shot, latent diffusion, offline images) — [arXiv 2409.04004, PP](https://arxiv.org/pdf/2409.04004v1); One-DM (one-shot, ECCV 2024, offline) — [ECCV PDF, PR](https://www.ecva.net/papers/eccv_2024/papers_ECCV/papers/07598.pdf); DiffInk (latent diffusion Transformer for full-line *online* handwriting, CASIA-OLHWDB, reported ICLR 2026) — [arXiv 2509.23624, PP](https://arxiv.org/html/2509.23624v3)

### Inferences
- None of these models is trained on coachmark gestures (ticks, circles around numbers, underlines); using them would need new data. SketchRNN-scale RNNs are the only family plausibly cheap enough for the browser; diffusion needs many denoising steps per mark.
- The design idea worth borrowing is a per-writer style vector: in ma it can be a hand-tuned parameter set seeded per person rather than a learned latent.

### Gaps
- No browser benchmark (latency, model size) was found for any of these models this session.
- The Luhman abstract describes image-based style input and "images of handwritten text"; whether the output is pen-trajectory or raster was not confirmed.

## Stroke rendering: width from speed/pressure, brush and ink models, perfect-freehand, outlines, small-size antialiasing

### Takeaway
Render the trajectory as a filled variable-width polygon; width from simulated pressure (inverse
speed), with tapered ends. perfect-freehand (MIT, zero dependencies) does exactly this from points
and is the obvious drop-in; feed it the ΣΛ samples (whose spacing already encodes speed).

### Cited Findings
- perfect-freehand: `getStroke(points, options)` returns outline points forming a polygon around the input; options `size`, `thinning` (.5, "effect of pressure on the stroke's size"), `smoothing`, `streamline`, `simulatePressure` (true, "simulate pressure based on velocity"; README elsewhere: "based on the distance between input points"), `easing`, `start`/`end` `taper`, `last`; real pressure can be passed as the third number of each point — [npm README, v1.2.3, MIT, first published 2021-02-19, BLOG/README](https://registry.npmjs.org/perfect-freehand); repo [github.com/steveruizok/perfect-freehand](https://github.com/steveruizok/perfect-freehand). npm metadata lists no runtime dependencies.
- Berio's brush: deposit and width inversely proportional to speed, texture swept along the path — [Berio et al. 2021](https://www.doc.gold.ac.uk/autograff/post/papers/Berio-Lognormality2021.pdf)
- Strassmann, "Hairy brushes", ACM SIGGRAPH Computer Graphics, 1986 — bristle-based brush model (each bristle carries ink, deposit varies along the stroke) — [Crossref DOI 10.1145/15886.15911, PR](https://doi.org/10.1145/15886.15911) (bibliographic data verified; content description [MEM])
- Haines et al. model pen-line texture and colour from scans (graph-cut texturing) — [Haines et al. 2016](https://reality.tf.fau.de/projects/haines/haines16handwriting.pdf)
- Meraj et al. 2008 model pencil texture statistically from scanned pencil marks; data unpublished — [rmarcus blog](https://rmarcus.info/blog/2017/10/23/humanlines.html)

### Inferences
- For ma-sized marks (tens of px), filled SVG paths with browser antialiasing are adequate; bristle/ink-diffusion models add cost for detail below pixel scale. Speed-dependent width (thick at slow ends, thin in fast middle) plus taper does most of the perceptual work.
- Animate drawing by growing the point list per frame and re-running getStroke (cheap for <200 points), or reveal a precomputed path with a dash/clip mask; the former keeps pen-down thickening correct.

### Gaps
- Chinese calligraphy brush models and ink diffusion papers were not researched this session.
- No source found on antialiasing/hinting specifically for thin variable-width strokes at small sizes.

## Non-photorealistic "sketchy" rendering: Wood et al. 2012, rough.js, xkcd lines, why naive jitter reads fake

### Takeaway
Sketchy renderers (Handy, rough.js, xkcd-style) perturb geometry with uniform random offsets and
bowing; they read as "sketchy" but carry no kinematics. Studies show sketchiness is perceived (on a
noisy ratio scale), lowers precision of area judgement, can raise engagement, and reads as
uncertainty, a semantic ma must not apply to a confirmation tick.

### Cited Findings
- Wood, Isenberg, Isenberg, Dykes, Boukhelifa & Slingsby, "Sketchy Rendering for Information Visualization", IEEE TVCG 18(12):2749–2758, 2012; Handy library for Processing — [accepted PDF, PR](https://openaccess.city.ac.uk/id/eprint/1274/1/wood_sketchy_2012.pdf)
- Handy's line: endpoints perturbed uniformly within radius r; a vertex ~75% along offset orthogonally within r, a midpoint "bowed" within 0.5% of length; joined with a Catmull-Rom spline — [Wood et al. 2012](https://openaccess.city.ac.uk/id/eprint/1274/1/wood_sketchy_2012.pdf)
- Results (80 participants, 5,760 responses): sketchiness can be perceived on a ratio scale but imprecisely (r² = .23, RMS error 30%, individual r² 0.0–0.9); sketchiness significantly increased error in relative area judgement (circles p < .001, rectangles p = .019); "where a visualization is clearly sketchy, engagement may be increased" — [Wood et al. 2012](https://openaccess.city.ac.uk/id/eprint/1274/1/wood_sketchy_2012.pdf)
- Wood et al. note Boukhelifa et al. "found that users generally did not intuitively associate line sketchiness with measurement accuracy" — [Wood et al. 2012](https://openaccess.city.ac.uk/id/eprint/1274/1/wood_sketchy_2012.pdf); Boukhelifa et al. found sketchiness "a viable alternative for the visualization of uncertainty in lines" and "as intuitive as blur" — [IEEE VIS 2012 page, PR](https://ieeevis.org/year/2012/paper/infovis/evaluating-sketchiness-visual-variable-depiction-qualitative-uncertainty); [INRIA report](https://hal-universite-paris-saclay.archives-ouvertes.fr/LISN/hal-00682965v1)
- rough.js (Preet Shihn, post 2020-04-29) credits Wood et al.: endpoints randomised within `roughness`, extra random points near 50% and 75% for bowing (damped on long lines), each line drawn twice "to make it feel more sketchy", curves normalised to cubic Béziers with randomised control points — [shihn.ca, BLOG](https://shihn.ca/posts/2020/roughjs-algorithms/)
- xkcd-style lines: Jake VanderPlas's `xkcd_line` adds jitter to lines (the matplotlib xkcd lineage) — [notebook, BLOG](https://nbviewer.hrz.uni-marburg.de/format/script/url/jakevdp.github.io/downloads/notebooks/XKCD_plots.ipynb); Wolfram's 2012 "Automating xkcd Diagrams" — [Wolfram blog, BLOG](https://blog.wolfram.com/2012/10/05/automating-xkcd-diagrams-transforming-serious-to-funny). I found no source for a "Ralph's xkcd-style lines" algorithm.

### Inferences
- Why jitter reads fake: uniform, isotropic noise has no temporal structure (no speed–curvature coupling, no lognormal asymmetry, no end-weighted errors), it is time-independent so an animated reveal has constant speed, and double-stroking/bowing is the same at every scale. Meraj's end-weighting and the ΣΛ overshoot both address this.
- Semantic risk: a sketchy tick may read as "uncertain"; ma's marks should look fluent (fast, confident, smooth) rather than rough.

### Gaps
- No controlled study found comparing kinematic synthesis with rough.js-style jitter for perceived humanness.

## What makes a stroke read as human vs synthetic (perception/Turing-style evaluations)

### Takeaway
Turing-style tests of synthetic handwriting land near chance when glyph shapes and connections are
right; the giveaways are local defects (bad ligatures, odd gaps), not global shape. There is little
direct evidence for short single gestures.

### Cited Findings
- Haines et al. 2016: paper questionnaire, 170 participants, 10 sentences each (50% real); mean correct identification 53.75% for their algorithm vs 60.68% for a "random selection" baseline (chance 50%); took ~5 minutes per participant; the easiest fakes were betrayed by "a bad ligature" and "a long gap" — fewer than 20% detected the best fakes, 80% the worst — [Haines et al. 2016, PR](https://reality.tf.fau.de/projects/haines/haines16handwriting.pdf)
- Lake, Salakhutdinov & Tenenbaum, "Human-level concept learning through probabilistic program induction", Science 2015: a "visual Turing test" on handwritten characters drawn by humans vs the model — [DOI 10.1126/science.aab3050, PR](https://doi.org/10.1126/science.aab3050) (bibliographic data verified; [MEM] judges were near chance, ~52% correct)
- Sketchiness level itself is perceived only noisily (RMS error 30%) — [Wood et al. 2012](https://openaccess.city.ac.uk/id/eprint/1274/1/wood_sketchy_2012.pdf)
- "the perfect version of something is too perfect" (motivation for imperfection) — [rmarcus blog, BLOG](https://rmarcus.info/blog/2017/10/23/humanlines.html)

### Inferences
- For marks drawn live, motion is a cue static tests ignore: a constant-speed reveal is likely the strongest "synthetic" tell; lognormal timing (fast middle, slow ends, a brief pause between strokes) should matter more than geometric noise.
- Repetition is a tell too: identical marks across items look stamped; per-item seeds solve it.

### Gaps
- No perception study found on animated (time-revealed) synthetic strokes or on short gestures like ticks/underlines.
- The Lake et al. exact percentage and the Graves/SketchRNN details marked [MEM] were not re-verified.
