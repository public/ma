# ABCurves (human mouse-motion generation) as a source of human-feeling coachmark strokes for ma

Source of record: local clone a local clone of ABCurves, commit `e197441` ("ABCurves 2.0 Extra Polish"), release 2.0.0. Repository paths below are relative to that clone (abbreviated `AB/`). Tags: **[read]** = taken from files or pages; **[ran]** = I ran it here.

Run conditions for every [ran] item: Python 3.14.4 venv at a local virtual environment with numpy 2.5.5, numba 0.68.1 (llvmlite 0.50.0) and scipy 1.18.1. These versions are newer than the tested set in `AB/constraints-tested.txt` (numpy 2.4.6, numba 0.66.0, scipy 1.17.1, Python 3.13). The venv is 285 MB. The Continuous Planner ran via `PYTHONPATH` with `kernel_backend="numpy"`, one run per seed, on Linux. The probe scripts and saved `.npy` traces are in a local probe script (not published). I did **not** run the Renderer, the Static Planner (it needs PyTorch) or the C runtime. I did not attempt a Linux build of the C runtime; only a Windows DLL ships, at `AB/abcurves/_native/abcurves_renderer.dll`.

---

## 1. Architecture: Continuous Planner, Static Planner, Renderer, ProDMP, and what "same hand" means

### Takeaway
ABCurves is a two-scale system. A *planner* produces smooth intent at 1 ms resolution: the Continuous Planner follows a stream of timed targets, and the Static Planner finishes a movement a human began. A separate global *Renderer* turns smooth intent into integer 1 kHz mouse reports that carry packet texture. Neither part has a learned per-person style embedding. "Same hand" is implemented as **conditioning on observed history**: 160 ms of prefix for the Static Planner, an optional 160-sample history for the Continuous Planner, and a 256-report texture profile for the Renderer. Both planners use ProDMP as a deterministic curve basis with 16 winner-takes-all heads. ABCurves does not use the probabilistic (Gaussian-over-weights) side of ProDMP.

### Cited Findings
**Overall split**
- [read] "A Planner chooses an ongoing smooth trajectory for Continuous, or a complete B→C finish for Static… The global Renderer gives that plan the packet texture of the person and setup it follows." The reason given is that "Asking one small model to learn both at once blurred them together." — [AB/README.md](https://github.com/optima-manent/ABCurves/blob/e197441/README.md) ("Shape, choice, and texture")
- [read] Two planners. **Continuous** (the default) suits "following changing targets, repeated corrections, acquisition and settling"; you keep one stream alive and send timestamped target observations. **Static** suits "completing a target-directed gesture from a real human beginning": you supply the observed A→B movement and a fixed target, and it returns one B→C finish. — [AB/README.md](https://github.com/optima-manent/ABCurves/blob/e197441/README.md) ("Two ways to plan")

**Continuous Planner (motor, selector, activity and braking)**
- [read] The deployed system is "a sixteen-head ProDMP motor, a learned coherent selector, learned stop/restart hazards, and finite C2 braking trajectories. Movement, braking and holding are persistent policy states." Its internal history is 640 ms. It is internally called "B2-23". — [AB/docs/INTEGRATION.md](https://github.com/optima-manent/ABCurves/blob/e197441/docs/INTEGRATION.md) ("Continuous stream")
- [read] The motor uses a 640 ms history, sixteen 128 ms ProDMP proposals and a width-96 GRU encoder. Its inputs are 70×9 coarse, 54 fine and 8 dynamics features. Each plan commits 32 ms. — [AB/docs/TRAINING_AND_INFERENCE.md](https://github.com/optima-manent/ABCurves/blob/e197441/docs/TRAINING_AND_INFERENCE.md) ("Physical preparation")
- [read] Motor training runs five chained stages, teacher → feedback → settling → prior → motor, for 20,000 + 3,000 + 3,500 + 2,500 + 600 AdamW updates. The losses are RWTA position, velocity and acceleration, plus generated-history rollout, terminal control and a human-prior/quiet objective. The guide notes that "a single endpoint-error objective was not sufficient." — [AB/docs/TRAINING_AND_INFERENCE.md](https://github.com/optima-manent/ABCurves/blob/e197441/docs/TRAINING_AND_INFERENCE.md) ("Motor training")
- [read] The **selector** is trained on 16 connected 32 ms steps (11,302 sequences). **Hazards** (stop/restart) and the **C2 brake** are trained on 239,271 transition rows and 9,757 brake rows. "Quiet is motion norm at most 0.01 common units/ms for at least 32 ms." — [AB/docs/TRAINING_AND_INFERENCE.md](https://github.com/optima-manent/ABCurves/blob/e197441/docs/TRAINING_AND_INFERENCE.md) ("Hazards, coherent choice and final brake")
- [read] The runtime loop has three modes: 0 = move, 1 = brake, 2 = hold. In mode 0, the motor produces 16 head proposals, and the selector scores them with the previous choice and actual step as inputs. One head is sampled categorically. A stop hazard accumulates as an integrated hazard against an exponential random budget, and crossing the budget triggers a C2 brake curve (head-sampled duration and coefficients). After the brake, the system holds. A restart hazard accumulates only when a new target arrives ("innovation"). — [AB/abcurves/_continuous/planner.py](https://github.com/optima-manent/ABCurves/blob/e197441/abcurves/_continuous/planner.py) (`Planner.plan`, `_motor`)
- [read] The Continuous bundle has 182,708 learned parameters. It ships as six ONNX graphs (opset 17) plus `weights.npz`, and the native path in NumPy/Numba is the default. — [AB/docs/TRAINING_AND_INFERENCE.md](https://github.com/optima-manent/ABCurves/blob/e197441/docs/TRAINING_AND_INFERENCE.md) ("Export and inference"); [AB/models/continuous/manifest.json](https://github.com/optima-manent/ABCurves/blob/e197441/models/continuous/manifest.json) (`parameter_count: 182708`)

**Static Planner**
- [read] It takes the last 160 raw 1 ms bins plus a validity mask and 62 causal movement/target features. The network is a width-96, 3-block causal TCN. Output is 16 heads × 43 values: 20 ProDMP forcing weights plus a goal coefficient per axis, plus a log-duration. Maximum future is 1,000 ms; it has 369,904 parameters. "At runtime, one head is sampled uniformly. There is no ensemble, best-of-K search, or reranking." — [AB/docs/TRAINING_AND_INFERENCE.md](https://github.com/optima-manent/ABCurves/blob/e197441/docs/TRAINING_AND_INFERENCE.md) ("Static Planner representation and objective"); [AB/models/README.md](https://github.com/optima-manent/ABCurves/blob/e197441/models/README.md)
- [read] The loss weights are endpoint 1.0, path 0.6, speed 0.5, duration 0.75, initial direction 0.8 and excess turning 0.3. Duration-conditioned p95 turning limits are 0.38, 0.84 and 0.71 for durations under 150 ms, 150–250 ms and 250 ms or more. — [AB/docs/TRAINING_AND_INFERENCE.md](https://github.com/optima-manent/ABCurves/blob/e197441/docs/TRAINING_AND_INFERENCE.md) ("Planner optimizer and loss")
- [read] There are sixteen heads because "the average number of statistically equivalent finish modes I found in the human data" is about sixteen. Relaxed winner-takes-all training keeps the heads from averaging into "a dull curve that no person actually drew." — [AB/README.md](https://github.com/optima-manent/ABCurves/blob/e197441/README.md) ("A curve is easier to learn as a curve")
- [read] Handoff point B: `BTrigger.recommended()` triggers at 90% *edge* progress, `dot(m,u)/(|g|-r)`, and needs at least 24 ms observed and 8 counts outside the target edge. "Short movements can have no valid 90% handoff." — [AB/docs/INTEGRATION.md](https://github.com/optima-manent/ABCurves/blob/e197441/docs/INTEGRATION.md) ("The static handoff"); [AB/docs/FAQ.md](https://github.com/optima-manent/ABCurves/blob/e197441/docs/FAQ.md)

**Renderer**
- [read] One width-80 GRU with 20 causal inputs decides at each tick whether to emit and which of 121 joint integer offsets (radius 5) to emit. A hysteretic delta-sigma accumulator carries fractional motion "so texture does not quietly destroy the path through rounding." It has 34,362 learned scalars and a 44,484-byte quantised image (39,512 base + 4,972 rank-16 handoff). Each generated tick costs 33,760 int8 MACs. — [AB/models/README.md](https://github.com/optima-manent/ABCurves/blob/e197441/models/README.md); [AB/README.md](https://github.com/optima-manent/ABCurves/blob/e197441/README.md)
- [read] The Renderer is trained self-supervised: a 3- or 5-tap smoothed view of real reports is the input "plan" and the raw reports are the target. Training uses 81,737 windows from 54 sessions and 45 participants. It "sees no target, outcome, success, A, B, or C label." — [AB/docs/FAQ.md](https://github.com/optima-manent/ABCurves/blob/e197441/docs/FAQ.md); [AB/models/README.md](https://github.com/optima-manent/ABCurves/blob/e197441/models/README.md)

**ProDMP**
- [read] Paper: Ge Li, Zeqi Jin, Michael Volpp, Fabian Otto, Rudolf Lioutikov and Gerhard Neumann, "ProDMP: A Unified Perspective on Dynamic and Probabilistic Movement Primitives", IEEE Robotics and Automation Letters 8(4):2325–2332, 2023, DOI 10.1109/LRA.2023.3248443 (arXiv:2210.01531). — [Uni Tübingen record](https://publikationen.uni-tuebingen.de/xmlui/handle/10900/143747); [arXiv](https://arxiv.org/abs/2210.01531)
- [read] The abstract says the work unifies DMPs (smooth motion from any initial state, with a goal attractor) and ProMPs (trajectory distributions) "by solving the ODE underlying the DMPs", and that it converts "expensive online numerical integration of DMPs into basis functions that can be computed offline." It also embeds the model in a deep network trained end to end. I read only the abstract, not the full paper. — [arXiv abstract](https://arxiv.org/abs/2210.01531); [KIT ALR page](https://alr.iar.kit.edu/472.php); reference code at [ALRhub/ProDMP_RAL](https://github.com/ALRhub/ProDMP_RAL) and [mp_pytorch](https://github.com/alrhub/mp_pytorch)
- [read] ABCurves' own reading of the maths: the trajectory is `y(t) = xi1(t)·y_b + xi2(t)·ẏ_b + H(t)·w_g`. The boundary position and velocity at B are built in, giving "exact velocity continuity at the seam — no hand-tuned blending". The forcing weights set the shape, and the goal coefficient gives convergence. "A whole curve… compresses to ~40 numbers plus a duration." The damping is critical (β = α/4). In Static, α = 25 and phase α = 3. — [AB/abcurves/prodmp.py](https://github.com/optima-manent/ABCurves/blob/e197441/abcurves/prodmp.py) (module docstring); [AB/docs/TRAINING_AND_INFERENCE.md](https://github.com/optima-manent/ABCurves/blob/e197441/docs/TRAINING_AND_INFERENCE.md)
- [read] Why ABCurves uses ProDMP: "Every planner we trained directly on delta streams either blurred into an average or fell apart on speed/acceleration profiles." The README calls the change of representation "the breakthrough that made the Static finish learnable." — [AB/abcurves/prodmp.py](https://github.com/optima-manent/ABCurves/blob/e197441/abcurves/prodmp.py); [AB/README.md](https://github.com/optima-manent/ABCurves/blob/e197441/README.md)
- [read] `prodmp.py` is "intentionally standalone — it imports nothing from the rest of abcurves… so it can be… reused as a planner backbone in other projects." It is pure NumPy, 543 lines. — [AB/abcurves/prodmp.py](https://github.com/optima-manent/ABCurves/blob/e197441/abcurves/prodmp.py)
- [read] A grep of `AB/abcurves/planner.py` finds no predicted sigma, covariance or log-variance. Diversity comes from 16 RWTA heads sampled uniformly (Static) or by a learned selector (Continuous), not from a Gaussian over ProDMP weights. — grep of `AB/abcurves/planner.py`; [AB/docs/FAQ.md](https://github.com/optima-manent/ABCurves/blob/e197441/docs/FAQ.md) ("Why does the Static Planner keep sixteen answers?")

**What "same hand" means technically**
- [read] Static: "The first half is information. It reveals the current speed, direction, correction pattern, hand, mouse, sensitivity, and packet rhythm… A real A→B prefix lets the finish inherit them." The channel is the 160-bin prefix encoder plus the ProDMP boundary state at B. — [AB/README.md](https://github.com/optima-manent/ABCurves/blob/e197441/README.md) ("The idea behind A → B → C")
- [read] Continuous: the optional human start takes exactly 160 filtered 1 ms displacements (164 raw values through a `[1,2,3,2,1]/9` filter). "History chiefly helped the early continuation"; correct history improved initial error in 113 of 144 paired cases, and "final error did not improve uniformly." Keeping the instance alive preserves "selector memory, hazard state, seed streams and the 640 ms internal history." — [AB/docs/INTEGRATION.md](https://github.com/optima-manent/ABCurves/blob/e197441/docs/INTEGRATION.md) ("Optional human-history start"; "Continuous stream")
- [read] Renderer: "`RendererProfile`… is a reusable texture state. The rank-16 handoff compresses one representative 256-report sample into the Renderer's initial recurrent state… without a user identity or a person's earlier events." — [AB/docs/FAQ.md](https://github.com/optima-manent/ABCurves/blob/e197441/docs/FAQ.md) ("Is RendererProfile a personalization model?")
- [read] The FAQ says "Like the same human" is "a measured comparison, not a statement that generated and human movement are literally identical." — [AB/docs/FAQ.md](https://github.com/optima-manent/ABCurves/blob/e197441/docs/FAQ.md)

### Inferences
- For ma, "same hand" across the few marks on a page would have to come from the same mechanisms: one persistent Continuous stream per page or session (one seed, carried selector and hazard state), or one shared Renderer profile. There is no style vector to pick a "hand" with. A fixed seed per installation would give repeatable but not stylistically controlled output.
- The architectural idea that transfers best is the representation. A short smooth curve is a ProDMP built from a boundary state, ~20 forcing weights per axis and a goal. Several heads cover the modes, and one is sampled rather than averaged. That idea is separable from the mouse-trained weights.

### Gaps
- I read only the ProDMP abstract and the docstring maths in `prodmp.py`, not the full paper. I did not check whether ABCurves' basis matches the paper equation for equation; the docstring claims it does.
- No ablation in the repo isolates how much the selector, as opposed to the motor alone, contributes to the visual "coherence" of a single drawn stroke.

---

## 2. Data, privacy and the detection study

### Takeaway
The data is raw USB HID mouse reports at 1 kHz, captured with USBPcap on Windows plus Windows cursor and frame witnesses. Most of it comes from an aim-trainer ("static", 116 sessions, 101 participants), and a little from continuous tracking (7 sessions, 6 participants). It is released under CC BY 4.0 with pseudonymous installation and participant IDs kept. The detection study is the author's own test of whether generated **Static + Renderer** movement can be told apart from human movement. Its framing is that of making automated input pass as human. That is dual-use, though the repo states no intended or prohibited uses.

### Cited Findings
- [read] Static collection: "116 sessions from 101 participants". Tracking collection: "7 sessions from 6 participants". Both are released as the original session ZIPs on GitHub Releases. "Installation IDs identify participants, so multiple sessions can belong to the same person." — [AB/docs/DATASET.md](https://github.com/optima-manent/ABCurves/blob/e197441/docs/DATASET.md) ("Raw release downloads")
- [read] Capture is the sister project [ABCurves-Capture](https://github.com/optima-manent/ABCurves-Capture). It builds on Windows 10/11 x64 only, and "USBPcap is needed for live capture". Static sessions use protocol `abcurves.capture-trainer.protocol-v3` ("static gameplay"); tracking uses `abcurves.tracking.protocol-v1`. — [AB/docs/DATASET.md](https://github.com/optima-manent/ABCurves/blob/e197441/docs/DATASET.md)
- [read] What is recorded: "Native USB evidence, Windows Raw Input/applied-cursor witnesses and rendered-frame target observations". It also records sensitivity, origin and Y direction. Exports contain `mouse_1ms.csv` (dense dx, dy) and `trainer_events.csv` (targets, radii, clicks, outcomes, `user_id`, `session_id`). — [AB/docs/DATASET.md](https://github.com/optima-manent/ABCurves/blob/e197441/docs/DATASET.md) ("Clocks, coordinates and causal targets"; "Source form 1")
- [read] Licence and privacy: the raw collections and their "prepared numerical derivatives" are CC BY 4.0 with attribution to "ABCurves and its author, Optima Manent". "Session names, participant IDs, source journals and checksum inventories are preserved as evidence." — [AB/DATASET_LICENSE.md](https://github.com/optima-manent/ABCurves/blob/e197441/DATASET_LICENSE.md)
- [read] Grepping all `*.md` files for privacy, consent, anonymisation, ethics, misuse, anti-bot, captcha, cheat and terms of service found **no** consent, privacy, ethics or acceptable-use statement. The only "game" hit is "static gameplay". — grep over the clone at e197441
- [read] The README credits "More than 100 people [who] took time to run ABCurves Capture and share real sessions". — [AB/README.md](https://github.com/optima-manent/ABCurves/blob/e197441/README.md)

**Detection study**
- [read] There are three hand-built judge feature sets. Trajectory14 measures duration, speed, deceleration, reversals, jerk, straightness, overshoot and landing. Texture19 measures zeros, run lengths, packet sizes, sign flips, spacing, autocorrelation, entropy and spectrum. Full49 is both plus 16 join and landing features. They are implemented in `abcurves/judges.py` and `abcurves/texture.py`. — [AB/DETECTION.md](https://github.com/optima-manent/ABCurves/blob/e197441/DETECTION.md)
- [read] Renderer-only test (smoothed true human path in, texture judged): Texture19 distance from the Renderer to the matching human is **0.263**. For comparison: real vs real in the same session 0.150, the same person in another session 0.240, the closest different person 0.280, and the average different person 0.639. — [AB/DETECTION.md](https://github.com/optima-manent/ABCurves/blob/e197441/DETECTION.md) (§1)
- [read] Cold test (the person is never seen; full Static → Renderer pipeline): judges that made no human accusations caught 0 of 1,280 generated trials. A broader search caught 6 of 40 fully generated groups but flagged 2 of 6 unseen humans. — [AB/DETECTION.md](https://github.com/optima-manent/ABCurves/blob/e197441/DETECTION.md) (§2)
- [read] Warm test (a clean reference from the same session): it caught 90% (36 of 40) of fully generated groups and flagged 2 of 40 held human groups. Catching every generated group raised the human false-positive rate to 20%. — [AB/DETECTION.md](https://github.com/optima-manent/ABCurves/blob/e197441/DETECTION.md)
- [read] Scope limits, as stated: the B80 handoff on a ten-session panel; "descriptive point estimates… without confidence intervals"; "No universal impossibility theorem is claimed." The study covers the Static Planner and Renderer, **not** the Continuous Planner. — [AB/DETECTION.md](https://github.com/optima-manent/ABCurves/blob/e197441/DETECTION.md) ("Exact boundary of the numbers"); [AB/docs/FAQ.md](https://github.com/optima-manent/ABCurves/blob/e197441/docs/FAQ.md); [AB/README.md](https://github.com/optima-manent/ABCurves/blob/e197441/README.md) ("These measurements use the Static Planner at 80% target-edge progress")
- [read] The framing is explicitly adversarial: "I could build judges whose only job was to find the difference… can a judge catch the generated movement without also accusing real people?" The conclusion is "I found no reliable, realistic way to catch ABCurves while keeping false accusations of human movement acceptably low." The README notes the C Renderer could be "experimentally ported to ESP32-class devices" with USB integration left to the developer. — [AB/DETECTION.md](https://github.com/optima-manent/ABCurves/blob/e197441/DETECTION.md); [AB/README.md](https://github.com/optima-manent/ABCurves/blob/e197441/README.md)

### Inferences
- The project's stated goal is synthetic input that passes as real input from a hardware device, and its main headline is a measure of undetectability. Microcontroller (HID-emulation) deployment is in scope. The plausible uses therefore include evading bot detection or anti-cheat as well as testing, accessibility and animation. A design system adopting it would inherit that association, even though ma's use (decorative marks, never sent as input events) is benign.
- The detection numbers are about raw 1 kHz report texture and target-directed kinematics. Most of that signal, especially Texture19's zero runs and integer packet sizes, is invisible in a rendered ink stroke. The study therefore says little about whether a drawn coachmark "looks hand-drawn".
- The training data is aim-trainer and target-tracking motion: point-to-point acquisitions and pursuit, not drawing, writing or marking gestures. It contains no ticks, loops or underlines as gestures.

### Gaps
- No public statement of participant consent or data-protection basis was found in the repo. ABCurves-Capture's own documentation, which may contain one, was not read.
- I did not inspect the actual contents of the release ZIPs, so I cannot say whether they contain anything beyond motion and event logs, such as machine names or screen details.

---

## 3. Runtimes, model sizes, latency, integration API, browser export, offline pre-generation

### Takeaway
The Continuous Planner is about 1,700 lines of NumPy/Numba plus 182,708 float parameters, with ONNX exports available. It ran here in about 3 s cold start and generated 1.4–3 s of motion in 17–100 ms on Linux. A browser port is plausible but unproven: either onnxruntime-web for the six graphs plus a JS port of the physical kernels and policy loop, or the C99 Renderer compiled to WASM. None of this exists upstream; the "live demo" plays back frozen outputs. **Offline pre-generation of a gesture library is the cheapest route.** It works today in Python and its output is just arrays of points.

### Cited Findings
**Sizes**
- [read] `AB/models/`: Static planners are 1.50 MB each (`planner_seed7.pt`, `planner_seed23.pt`). The Renderer image is 44,484 B, its float checkpoint 144 KB and its adapter 4,972 B. `models/continuous/` holds `motor.onnx` (552 KB), `brake.onnx` (127 KB), `events.onnx` (145 KB), `choice.onnx` (45 KB), `choice_split.onnx` (43 KB), `hazard.onnx` (18 KB) and `weights.npz` (838 KB). The whole `models/` directory is 5.7 MB. — `ls -la` / `du -sh` of [AB/models](https://github.com/optima-manent/ABCurves/blob/e197441/models)
- [read] The C runtime is C99 with no heap. On Windows x64 it uses a 208-byte model view and 5,088 bytes of state per stream. "Profile preparation uses double-precision summary math and the rank-16 profile adapter uses float32 and `tanhf`." — [AB/runtime/c/README.md](https://github.com/optima-manent/ABCurves/blob/e197441/runtime/c/README.md)

**Dependencies**
- [read] The core depends on numba ≥ 0.61, numpy ≥ 1.26 and scipy ≥ 1.14. The `static` extra adds torch; the `onnx` extra adds onnxruntime. — [AB/pyproject.toml](https://github.com/optima-manent/ABCurves/blob/e197441/pyproject.toml)
- [read] `abcurves/_continuous/native.py` imports `numba.njit` unconditionally. `_continuous/` totals 1,685 lines (planner 229, runtime 325, kernels 225, native 264, neural_native 366, rng 138, backend 119). — `wc -l` / grep of [AB/abcurves/_continuous](https://github.com/optima-manent/ABCurves/blob/e197441/abcurves/_continuous)
- [ran] Without scipy, both `quickstart.py` and `kernel_backend="numpy"` fail at Numba compile time with "scipy 0.16+ is required for linear algebra". The native neural backend uses Numba linalg even when the physical kernels are NumPy. With scipy installed, it runs. — run log, a local probe script (not published)

**Latency**
- [read] Upstream benchmark on a Ryzen 7 9800X3D under Windows 11, CPU only:
  - Continuous fresh call with the motor evaluated: median 209 µs, p95 307 µs.
  - Buffered 1 ms output: 3.6 µs.
  - Continuous + Renderer fresh call: 234 µs; buffered 25.5 µs.
  - Static plan: 133–201 µs.
  - Static complete plan + render: about 2.1–2.3 ms median.
  - Warm-cache load + prewarm: about 530 ms (Continuous); cold Numba compile 5.3–6.0 s.
  - Static imports (torch): about 1.34 s.

  — [AB/docs/PERFORMANCE.md](https://github.com/optima-manent/ABCurves/blob/e197441/docs/PERFORMANCE.md)
- [ran] On this Linux host: `abcurves.load(..., kernel_backend="numpy")` took **3.05 s** including load and prewarm. Generating a 1.4 s, two-target "tick" stream took **17–45 ms** wall time across four seeds. A 3 s circular-tracking stream (target receipts every 16 ms) took **63–100 ms**. — a local probe script (not published), `loop.py`

**Integration API**
- [read] `movement = abcurves.load(seed=…, initial_xy=…)`, then `movement.update_target((x,y), timestamp_us=…)`, then `movement.advance(t_us)`. `advance` returns `{"time_us": int64[N], "xy": float64[N,2]}` with absolute positions at closed 1 ms endpoints, X right and Y up, in "common angular counts" (1 count = 0.000350949 rad). Target receipts must be non-decreasing. "Stored future trajectory knots are not target input." — [AB/docs/INTEGRATION.md](https://github.com/optima-manent/ABCurves/blob/e197441/docs/INTEGRATION.md)
- [read] `StaticPipeline.from_pretrained(model_seed=7|23)` exposes `.generate(raw_prefix_from_A, renderer_profile, target_rel_at_B, target_radius, progress_center, seed)`. `StaticPlanner` alone returns smooth deltas (an `Intent` with `smooth_dxdy`). The Renderer is used as `PortableRendererModel(...).prepare_context(256 reports)`, then `.begin_stream(seed)`, then `.step(delta)`. — [AB/docs/INTEGRATION.md](https://github.com/optima-manent/ABCurves/blob/e197441/docs/INTEGRATION.md); [AB/abcurves/planner.py](https://github.com/optima-manent/ABCurves/blob/e197441/abcurves/planner.py)
- [read] The Renderer profile must be exactly 256 genuine chronological integer hardware reports. The runtime will not pad or slice. — [AB/docs/FAQ.md](https://github.com/optima-manent/ABCurves/blob/e197441/docs/FAQ.md)

**Browser and export**
- [read] The ONNX graphs are described as "a numerical/portability reference"; the native backend is the default. Across 84 matched-seed streams, ONNX matched every movement choice and mode signature, with position RMS 7.6e-5 counts. — [AB/docs/TRAINING_AND_INFERENCE.md](https://github.com/optima-manent/ABCurves/blob/e197441/docs/TRAINING_AND_INFERENCE.md) ("Accepted inference arithmetic")
- [read] A grep of `planner.py`, `pipeline.py` and `tools/` found **no ONNX export for the Static Planner**; only `tools/export_continuous.py` exists. The Static Planner ships only as PyTorch `.pt` files. — grep at e197441
- [read] The live demo is **playback**: "The build… needs no model weights… The page is rebuilt from frozen demonstration outputs" (50 examples: 24 static, 18 continuous, 8 renderer). It uses Canvas and `DecompressionStream`. — [AB/web/README.md](https://github.com/optima-manent/ABCurves/blob/e197441/web/README.md); [project page](https://optima-manent.github.io/ABCurves/) (my fetch of the page itself was inconclusive, so web/README is the authority here)
- [read] "The models use 1 ms bins. Other polling rates need the documented causal binning contract." — [AB/docs/FAQ.md](https://github.com/optima-manent/ABCurves/blob/e197441/docs/FAQ.md)

### Inferences
- **Offline library (recommended if ABCurves is used at all).** Run the Continuous Planner in Python at design-system build time over a scripted set of target sequences (tick, loop, strike, underline) × N seeds. Keep each trace as a polyline (decimated from 1 kHz to perhaps 60–120 points) and ship a JSON or SVG-path library of a few KB per mark. At runtime ma picks a variant and affinely fits it to the target box. That avoids all ML in the browser, as well as Numba, scipy and torch.
- **Live in the browser.** The six Continuous ONNX graphs total about 930 KB plus a 838 KB `weights.npz`; ONNX probably carries the same weights, so about 1 MB of graphs would be needed. They could run under onnxruntime-web (several MB of WASM), but the policy loop, feature kernels, C2 brake and RNG (about 1,700 lines of Python) would need porting to JS. Pyodide is unlikely to work, because Numba is imported unconditionally and is not available in Pyodide. Static would need its own ONNX export, and none exists. All of this is untested.
- The C99 Renderer should compile to WASM easily (no heap, 44 KB model). Its output is integer mouse counts, though, which matter only if marks are animated at native-count scale. See §4.
- Per-mark generation cost (tens of ms per stroke in Python) is irrelevant offline. In a browser, live generation for "a few marks per page" would be affordable if ported, but it adds megabytes for a decorative effect.

### Gaps
- No browser build, WASM build or onnxruntime-web test was attempted. Whether the ONNX graphs alone are sufficient, or whether `weights.npz` holds kernel constants ONNX lacks, is unverified.
- The C runtime was not built on Linux, and the Renderer and Static paths were not run (torch was not installed, as instructed).

---

## 4. Fit for coachmark strokes: mouse motion vs pen ink, and shape targeting

### Takeaway
ABCurves outputs **pointer kinematics only**: positions or deltas at 1 kHz, with no pressure, tilt, width or pen-up/pen-down. It is trained on target acquisition, not drawing. It can be steered into a shape only by feeding it a sequence of target points (Continuous) or a hand-made beginning plus a target (Static). When driven that way, it produced believable human acquisition behaviour: reaction delay, overshoot, correction, settling, wobbly tracking. But it is not geometrically controllable. Endpoint misses of 3–17 units on a 230-unit stroke and overshoot hooks would draw as visible artefacts. Width, pressure and ink would all have to be added by ma.

### Cited Findings
- [read] Output contract: Continuous returns absolute `xy`. Static returns smooth deltas. The pipelines return signed integer `(dx, dy)` reports. "ABCurves returns motion to the caller. It does not open a USB device…" — [AB/docs/FAQ.md](https://github.com/optima-manent/ABCurves/blob/e197441/docs/FAQ.md) ("What exactly comes out?")
- [read] "The model is not an exact point-landing or deadline controller. For example, one 800-count synthetic acquisition took about 7.87 seconds to settle within 5.10 counts." — [AB/docs/INTEGRATION.md](https://github.com/optima-manent/ABCurves/blob/e197441/docs/INTEGRATION.md) ("State, reset and failure")
- [read] Known trouble: "The Static Planner can struggle with very small targets, and short movements often have no eligible late handoff. The Continuous Planner can hesitate or settle slowly." — [AB/docs/FAQ.md](https://github.com/optima-manent/ABCurves/blob/e197441/docs/FAQ.md) ("What still gives the system trouble?")
- [read] Before any target, "the stream returns stationary motion". A new target does not rewrite the committed 32 ms block. — [AB/docs/INTEGRATION.md](https://github.com/optima-manent/ABCurves/blob/e197441/docs/INTEGRATION.md)
- [read] The training data keeps the imperfections: "hesitation, corrections, overshoot, stopping and reacquisition are not discarded merely for looking imperfect." — [AB/docs/DATASET.md](https://github.com/optima-manent/ABCurves/blob/e197441/docs/DATASET.md)

**Probe: "tick" as two targets**
- [ran] The stroke starts at (0,0), with target (60,−60) at t=0 and target (200,120) at t=400 ms. Units are common counts; the stroke spans about 230. Results by seed:

  | Seed | First motion (ms) | Last motion (ms) | Max overshoot past final target (counts) | Final endpoint error (counts) | Peak speed (counts/ms) |
  |---:|---:|---:|---:|---:|---:|
  | 2026 | 255 | 887 | 93 | 17.2 | 5.35 |
  | 7 | 95 | 600 | 9.6 | 13.4 | 3.1 |
  | 8 | 63 | 1398 | 21.9 | 6.2 | 3.22 |
  | 9 | 191 | 666 | 81.6 | 2.8 | 4.9 |

  Seed 2026 passed through about (223,160) and drifted back to (212.7,131.6). How closely it approached the first (via) point depended on the hard-coded 400 ms switch: seed 2026 came within 6.6 at 401 ms, seed 8 within 5.1 at 189 ms, and seed 9 never got closer than 10. That proximity is **not** a precision measure. — a local probe script (not published), `analyse.py`, `tick_*.npy`
- [ran] The overshoot figure is the largest projection past the final target along the via→target direction. It mixes true overshoot with the approach geometry, so read it only as "large vs small hook". — `analyse.py`

**Probe: "loop" as a moving target**
- [ran] The target went round a radius-100 circle in 1.5 s, with receipts every 16 ms, starting at (100,0). Every seed began moving at 127 ms and swept 355–361°. Radius (min/median/max) was 88/111/121 (seed 1), 88/106/127 (seed 2) and 88/118/122 (seed 3). The closure gap between start and final rest was 14.6, 5.3 and 17.8 counts. — a local probe script (not published), `loop_*.npy`

**Shape-targeting mechanisms available**
- [read] Continuous: only timed target receipts. There is no via-point or path constraint, and feeding future path knots is explicitly not the input contract. — [AB/docs/INTEGRATION.md](https://github.com/optima-manent/ABCurves/blob/e197441/docs/INTEGRATION.md)
- [read] Static "finish a begun movement": it needs at least 24 ms of a real (or synthetic) A→B prefix in native counts, plus a target vector and radius. The finish duration is at most 1,000 ms, and it is one target-directed segment. — [AB/docs/INTEGRATION.md](https://github.com/optima-manent/ABCurves/blob/e197441/docs/INTEGRATION.md); [AB/models/README.md](https://github.com/optima-manent/ABCurves/blob/e197441/models/README.md)

### Inferences
**Mapping to marks**
- Tick: Continuous with two targets (down stroke, then a long up stroke). This works but produces reaction pauses and end hooks. Trim the leading still samples and the settling tail, then fit to the box. Static could produce only the second segment, given a synthetic first segment as the "prefix". That is outside its training distribution (prefixes are real human A→B acquisitions) and untested.
- Loop around a box: a moving target on an ellipse works and gives organic radius wobble (about ±10–20% here) and an unclosed end, which reads as hand-drawn. It also gives a ~127 ms lag and corner-cutting. Tight radii relative to the motor's position scale (81.7 in `TRAINING_AND_INFERENCE.md`) are untested.
- Strike or underline: a single target. This is the native use case (acquisition), but it brings overshoot and correction at the end. For an underline, the start and end need to land on the text extent; a fit-to-endpoints affine warp would fix landing at the cost of distorting the hook.

**Post-processing ma would need (all outside ABCurves)**
1. Drop the still prefix and settled tail (speed below a threshold such as 0.05 counts/ms) and the hold periods.
2. Resample by arc length, or keep time samples for animation timing; the 1 kHz timing gives a natural speed profile for a stroke-reveal animation.
3. Affine- or similarity-fit to the target geometry (box corners or text baseline), possibly with endpoint pinning.
4. Derive width from speed, for example `w = w0·clamp(1 − k·v/vmax)`, so that fast is thin and slow is thick, mimicking ink pooling. Add a pressure envelope with taper-in and taper-out over the first and last ~10% of arc length.
5. Render as a variable-width SVG path or canvas polygon, with optional ink texture.

None of these are in ABCurves; other notes cover stroke and ink models.

**What not to use**
- The Renderer's value is integer packet texture at ±1–5 counts per ms. After scaling a 230-count stroke to a 40–200 px mark and smoothing for ink, that texture is probably sub-pixel or would read as jitter. The Renderer is likely irrelevant to coachmarks; this is untested.
- Pen strokes and mouse acquisitions differ in kinematics. Pen ticks are fast, ballistic and often have a sharp cusp; mouse moves are dominated by target acquisition with corrective sub-movements. ABCurves' "human feel" is the feel of aiming a mouse. Its overshoot-and-correct signature may read as hesitation rather than confident marking.
- **Ideas-only option.** Reuse `prodmp.py` (pure NumPy, standalone, MIT) or the ProDMP formulation directly. Build a tiny hand-authored set of 16 "heads" per mark (forcing-weight vectors) with a boundary state, sample one, and add small random perturbations to the weights. That gives smooth, velocity-continuous, goal-converging strokes with a few dozen numbers per mark, deterministic placement and no learned model. It keeps ABCurves' key insight (curve-as-basis-weights plus discrete modes) without its mouse-specific behaviour or its association with evasion.

### Gaps
- No pen or stylus data was compared. Whether ABCurves traces "look hand-drawn" once inked was not evaluated visually; I made no renderings.
- Probe scale sensitivity is unknown: strokes of 100–250 counts against a motor position scale of 81.7. Small or large drawings may behave differently.
- Each probe was a single run per seed (4 tick seeds, 3 loop seeds), with no statistics.
- Whether Static accepts synthetic prefixes gracefully is untested; torch was not installed.

---

## 5. Licence and restrictions for shipping generated paths or models in an open design system

### Takeaway
The code is MIT. The datasets "and derived examples", including "prepared numerical derivatives", are CC BY 4.0, which requires attribution. The repo does not say whether the released **model weights** count as MIT software or as CC BY derivatives of the data. Output paths generated by the model are not addressed either. Neither licence restricts use, so there is no field-of-use clause. The prudent position for ma is to credit ABCurves (MIT notice plus the CC BY attribution line) if weights or pre-generated paths are shipped. Using only the ProDMP *idea*, or re-implementing it, carries no obligation beyond citation courtesy.

### Cited Findings
- [read] `LICENSE`: MIT, "Copyright (c) 2026 Optima Manent". — [AB/LICENSE](https://github.com/optima-manent/ABCurves/blob/e197441/LICENSE)
- [read] `DATASET_LICENSE.md`: "The raw Capture collections and their prepared numerical derivatives are licensed under… CC BY 4.0". It requires credit to "ABCurves and its author, Optima Manent", a link and licence, and identification of changes. The suggested line is "Uses ABCurves movement datasets by Optima Manent, licensed under CC BY 4.0. https://github.com/optima-manent/ABCurves". It asks: "Please include this credit in public projects and model cards that use the data." It ends: "The project's software remains under the MIT License." — [AB/DATASET_LICENSE.md](https://github.com/optima-manent/ABCurves/blob/e197441/DATASET_LICENSE.md)
- [read] README: "Code is released under the MIT License, and datasets and derived examples under CC BY 4.0." — [AB/README.md](https://github.com/optima-manent/ABCurves/blob/e197441/README.md)
- [read] `CITATION.cff`: type software, licence MIT, version 2.0.0, author "Optima Manent". It asks: "If ABCurves helps your work, please cite the software repository." The README also asks users to cite ProDMP (Li et al.). — [AB/CITATION.cff](https://github.com/optima-manent/ABCurves/blob/e197441/CITATION.cff); [AB/README.md](https://github.com/optima-manent/ABCurves/blob/e197441/README.md)
- [read] Example fixtures carry `"license": "CC-BY-4.0"` (for example `examples/data/human_start.json`). No licence field was found in `models/manifest.json`, `models/README.md` or `web/README.md`. — grep at e197441
- [read] "ABCurves will always stay free and open source." The repo has no acceptable-use or ethical-use clause (see §2 grep). — [AB/README.md](https://github.com/optima-manent/ABCurves/blob/e197441/README.md)
- [read] Licence of ProDMP's own reference code: not checked. ABCurves' `prodmp.py` is its own MIT implementation, "pure NumPy", importing nothing from the rest of abcurves. — [AB/abcurves/prodmp.py](https://github.com/optima-manent/ABCurves/blob/e197441/abcurves/prodmp.py)

### Inferences
- Shipping a **pre-generated path library**: the paths are outputs of MIT code run on weights trained from CC BY data. Whether model outputs are "derivatives" of the data under CC BY is legally unsettled. The obligation is only attribution in any case, and a one-line credit in ma's NOTICE or docs discharges it cheaply.
- Shipping **weights** (for in-browser generation): include the MIT notice, and since the weights are arguably "prepared numerical derivatives", the CC BY credit and a note that the data was not changed. CC BY 4.0 is compatible with redistribution in an open design system under any licence, provided attribution is kept.
- Shipping only a **ProDMP-style generator** with hand-authored heads (no ABCurves weights or data): no licence obligation. Vendoring `prodmp.py` itself requires keeping the MIT notice.
- The non-legal risk is reputational. ABCurves' headline claim is undetectable synthetic mouse input, which is a natural fit for bot and anti-cheat evasion. Depending on it, even offline, ties ma's supply chain to that project. The ideas-only route avoids this.

### Gaps
- No explicit statement on whether model weights fall under MIT or CC BY, and none on generated outputs.
- The licence of the ALRhub ProDMP reference implementations ([ProDMP_RAL](https://github.com/ALRhub/ProDMP_RAL), [mp_pytorch](https://github.com/alrhub/mp_pytorch)) was not checked. It matters only if code is taken from them rather than from ABCurves.
- I could find no consent or privacy terms for the CC BY data release (see §2). That might matter to an organisation with strict data-provenance policies, even though ma would not ship the raw data.
