# Design systems and web typography/layout practice that overlap with or contradict ma

ma idea numbers used below: (1) rooms, cross-document View Transitions, link label animating into the next title; (2) one proportional scale, baseline rhythm, 12-col grid with two left edges, subgrid across shadow roots, deliberate grid breaks; (3) three voices serif/sans/mono; (4) colour by role always with a word, state as shape, no cards, only problems tinted; (7) motion only on events, motion tokens, frequency decides amount, reduced motion in one place; (9) everything is a token.

Method note: 19 tool calls. Several official pages (m3.material.io, Apple HIG HTML) render client-side and returned no body; Apple HIG was read via its JSON data endpoint. Material 3 Expressive specifics come only from third-party ports (flagged). Items with no fetched source are in Gaps.

## IBM Carbon (motion, colour, type, grid)

### Takeaway
Carbon is the closest published precedent for ma (7): it splits motion into "productive" (frequent, subtle) and "expressive" (rare, significant), each with its own easing tokens, plus six named duration tokens. That is ma's "how often a person meets a motion decides how much it moves", stated as a token system.

### Cited Findings
- Productive: "Productive motion creates a sense of efficiency and responsiveness, while remaining subtle and out of the way" — used for button states, dropdowns, data table rendering. Expressive: "Use expressive motion for significant moments such as opening a new page." Frequency rule: "Reserve expressive motion for occasional, important moments." — [Carbon Motion overview](https://carbondesignsystem.com/elements/motion/overview/)
- Duration tokens: `duration-fast-01` 70ms, `duration-fast-02` 110ms, `duration-moderate-01` 150ms, `duration-moderate-02` 240ms, `duration-slow-01` 400ms, `duration-slow-02` 700ms (background dimming). Carbon notes "dynamic duration" is planned; custom values from its Motion Generator. — [Carbon Motion overview](https://carbondesignsystem.com/elements/motion/overview/)
- Easing tokens, each with productive/expressive variants: standard (element stays visible) productive `cubic-bezier(0.2, 0, 0.38, 0.9)` / expressive `cubic-bezier(0.4, 0.14, 0.3, 1)`; entrance `cubic-bezier(0, 0, 0.38, 0.9)` / `(0, 0, 0.3, 1)`; exit ("The element speeds up as it exits from view") `cubic-bezier(0.2, 0, 1, 0.9)` / `(0.4, 0.14, 1, 1)`. Side panels that stay nearby use standard rather than exit. — [Carbon Motion overview](https://carbondesignsystem.com/elements/motion/overview/)
- Reduced motion: "Always provide alternatives for interface state transitions"; "Make sure there is always a way to communicate similar messages statically." — [Carbon Motion overview](https://carbondesignsystem.com/elements/motion/overview/)

### Inferences
- Overlap with ma (7): strong. Carbon's productive/expressive axis is ma's frequency rule; Carbon tokenises it as easing x duration. Difference: Carbon's "expressive" example is "opening a new page", which matches ma (1) rooms-as-moves; Carbon does not prescribe cross-document transitions.
- Carbon's reduced-motion guidance is per-component ("provide alternatives"), not "handled in one place" as ma (7) wants — mild contrast.

### Gaps
- Carbon 2x grid, colour/status tokens and IBM Plex (Sans/Serif/Mono — directly relevant to ma (3)) pages were not fetched in this pass. IBM Plex having Serif, Sans and Mono families is common knowledge but unverified here.

## Material Design 3 (motion, Expressive 2025, shape, status)

### Takeaway
M3 Expressive (announced Google I/O, May 2025) replaced duration/easing-centric motion with spring "motion physics" tokens split into spatial vs effects, each fast/default/slow. That is token-ised motion (ma 7, 9) but with the opposite temperament: more bounce and personality, not "motion only on events".

### Cited Findings
- Google's codelab lists "Motion physics" as "an easier-to-implement motion system for more customizable transitions—powered by tokens" as part of M3 Expressive. — [M3 Expressive codelab](https://codelabs.developers.google.com/codelabs/mdc-102-objc)
- Spring tokens come in two categories, spatial (position, size, layout) and effects (opacity, colour), each fast/default/slow (six tokens); Compose exposes `MotionScheme.expressive()`. Example community-port values: default spatial stiffness 380, damping 0.8; default effects stiffness 1600, damping 1. UNVERIFIED against Google's spec (third-party sources only). — [MaterialSpringMotion (pub.dev)](https://pub.dev/documentation/flutter_floating_bottom_bar/latest/flutter_floating_bottom_bar/MaterialSpringMotion-class.html); [m3e motion docs](https://matraic.github.io/m3e/styles/motion.html)
- Official reference (did not render for fetch): [m3.material.io motion overview](https://m3.material.io/styles/motion/overview/how-it-works)

### Inferences
- Overlap with ma (9): motion as named tokens. Conflict with ma (7): M3 Expressive optimises for "emotion" and springiness across frequent interactions; ma restricts motion to events and rations it by frequency. M3's spatial/effects split is a useful precedent for ma separating "moving between rooms" (spatial) from "state change" (effects).
- M3's spatial distinction between "effects" (no overshoot) and "spatial" (may overshoot) maps naturally onto ma's need to keep state changes calm.

### Gaps
- Could not fetch M3 container transform / shared axis / emphasized easing text or the M3 Expressive shape scale (35 shapes, shape morphing) from official pages; m3.material.io is client-rendered. Status colours in M3 (only an "error" role, no success/warning roles) unverified here.

## Apple HIG (motion, reduced motion)

### Takeaway
Apple explicitly says frequent interactions should generally not get motion — the same rule as ma (7) — and that motion must never be the only carrier of information.

### Cited Findings
- "Add motion purposefully, supporting the experience without overshadowing it." "Don't add motion for the sake of adding motion. Gratuitous or excessive animation can distract people and may make them feel disconnected or physically uncomfortable." — [Apple HIG: Motion](https://developer.apple.com/design/human-interface-guidelines/motion)
- "In apps, generally avoid adding motion to UI interactions that occur frequently." "...avoid making people spend extra time paying attention to unnecessary motion every time they interact with it." — [Apple HIG: Motion](https://developer.apple.com/design/human-interface-guidelines/motion)
- "Make motion optional": "it's essential to avoid using it as the only way to communicate important information." "Aim for brevity and precision in feedback animations." — [Apple HIG: Motion](https://developer.apple.com/design/human-interface-guidelines/motion)

### Inferences
- Strong overlap with ma (7) "how often a person meets a motion decides how much it moves" — Apple's version is the extreme end (frequent → none). Also aligns with ma (4) "always with a word": motion, like colour, is never the sole signal.

### Gaps
- SF Mono usage guidance and Apple status/colour guidance not fetched. Apple continuous corners / Figma squircle article not fetched.

## Microsoft Fluent 2 (motion)

### Takeaway
Fluent 2 states motion principles (functional, natural, consistent, appealing) and asks for a "no motion" setting, but its public motion page lists no token values and no frequency rule — weaker overlap with ma (7) than Carbon.

### Cited Findings
- "Motion is applied with purpose and intent to serve the functionality of an experience." Natural motion follows "physical laws such as inertia, gravity, weight and velocity." "Give larger elements more time to animate than smaller elements." Linear easing only for constant-rate cases "like rotations." — [Fluent 2 Motion](https://fluent2.microsoft.design/motion)
- Accessibility: include a "no motion" setting (WCAG); keep motion constrained to the focused element; use ARIA live regions to convey what animation would communicate. Container transform = "changing the layout or position of a container element." — [Fluent 2 Motion](https://fluent2.microsoft.design/motion)

### Inferences
- "Larger elements get more time" is a size-based duration rule; ma's is frequency-based. These are complementary and could both be tokenised.
- Fluent's "ARIA live regions instead of animation" supports ma's word-with-every-state stance.

### Gaps
- Older Windows/UWP "connected animations" docs (the closest analogue to ma (1) label-to-title morph) not fetched.

## GitHub Primer and Shopify Polaris (status colour roles)

### Takeaway
Both name colours by role, not hue, and Polaris explicitly says pick a tone by meaning, not to reproduce a colour — consonant with ma (4) and (9). But both have many more status roles than ma's three, and tint many non-problem states (success, done, open).

### Cited Findings
- Primer: semantic colours "are typically used to communicate status, action, or emphasis." Roles: accent ("Links, selected, active, and focus states, and neutral information"), success, attention ("Warning states, active processes such as queued PRs and tests in progress"), danger, done, open, closed, sponsors. Emphasis backgrounds are "always combined with `fgColor-onEmphasis` tokens for text and icons." — [Primer color usage](https://primer.style/product/getting-started/foundations/color-usage/)
- Polaris `<s-badge>` tones: auto, neutral, info, success, caution, warning, critical. Caution: statuses "that have stalled or have not started, but are not blocked due to errors". Critical/info roles "will only have a selection of tokens defined, as these roles are usually applied to specific, smaller and more specialized components like badges or banners." Migration: "Choose the new tone from the status meaning; don't use a value only to reproduce the previous color." — [Polaris palettes and roles](https://polaris.shopify.com/design/colors/palettes-and-roles); [shopify.dev Badge](https://shopify.dev/docs/api/app-home/polaris-web-components/feedback-and-status-indicators/badge); [Migrate Badge](https://shopify.dev/docs/apps/build/app-home/migrate-from-polaris-react/badge)

### Inferences
- Conflict with ma (4) "only problems tinted": Primer colours "attention" for in-progress states and "success"/"done" for settled ones; ma would render running as live (shape/word) and settled as untinted information. Primer's "attention = active process" conflates ma's live/running with needs-you, which ma keeps distinct.
- Polaris "tone by meaning" is a direct precedent for ma's role-first colour.

### Gaps
- Primer's guidance on monospace for SHAs and on icon+colour pairing for status was not in the fetched text. Atlassian lozenge/appearance tokens not fetched.

## GOV.UK Design System

### Takeaway
GOV.UK uses named colour variables tied to roles ("error", "success") and forbids copying hex values — a strong precedent for ma (9) "everything is a token".

### Cited Findings
- "Always use the GOV.UK colour palette." "Do not copy the specific hexadecimal (hex) colour values." "...your service will always use the most recent colour palette whenever you update." "Only use the variables in the context they're designed for." — [GOV.UK Colour](https://design-system.service.gov.uk/styles/colour/)

### Inferences
- Overlap with ma (9) and (4). GOV.UK's "plain, do less" ethos aligns with ma's "no cards, ruled sections".

### Gaps
- The colour page did not state "never colour alone"; GOV.UK's "do less" principle page was not fetched.

## High-performance HMI (ISA-101) — the industrial precedent for "only problems tinted"

### Takeaway
ISA-101 / ASM high-performance HMI practice is the strongest external precedent for ma (4): grey displays, colour used only when something is abnormal, alarms carried by distinct shapes plus descriptive text. I found no mainstream web design system that formally adopts it; it appears in SCADA vendor docs (Inductive Automation Ignition).

### Cited Findings
- High-performance HMIs "typically use gray-scale colors rather than the traditional graphics and bright colors"; the Alarm Indicator works because "color is only used when there is a problem"; it "represents different levels of alarm with different shapes, color, and descriptive text"; recommends "incorporating alarm indicators in unique shapes" and "the use of descriptive text with color," e.g. "Motor 1 is Faulted." — [Inductive Automation: High Performance HMI Techniques](https://docs.inductiveautomation.com/docs/7.9/visualization-and-dashboards/understanding-components/high-performance-hmi-techniques)
- ANSI/ISA-101.01-2015 builds on the ASM Consortium's high-performance HMI methodology; overview articles: [Control.com "Going Gray"](https://control.com/technical-articles/going-gray/); [ISA blog](https://blog.isa.org/the-high-performance-hmi). A study guide gives a light grey background (Munsell N7–N8, ~#D0D0D0) — single secondary source, unverified.

### Inferences
- Near-exact match for ma (4): colour reserved for abnormal, always with words, state as shape. ma diverges in having a "live/running" colour role; strict HPHMI would leave normal running states grey.

### Gaps
- The ISA-101 standard itself is paywalled; quotes are from vendor documentation. No web design system (Carbon, Primer, etc.) found that cites ISA-101.

## Baseline rhythm, modular scales and fluid type

### Takeaway
Tim Brown's modular scale (2011) is the origin of ma (2)'s "one proportional scale" applied to type and layout. Utopia fluidises this between two viewport scales. Baseline grids on the web are contested; `text-box-trim` (Chrome 133, Safari 18.2; Firefox not yet) is the CSS feature that finally makes baseline alignment tractable.

### Cited Findings
- Tim Brown, "More Meaningful Typography", A List Apart, 3 May 2011: a modular scale is numbers from a base and a ratio (e.g. 1:1.618); meaningful ratios give harmony that "arbitrary, conventional, or easily divisible numbers" can't; start from body size; apply to type sizes, line heights, measures, margins, column widths; numbers are suggestions to round or break. — [A List Apart](https://alistapart.com/article/more-meaningful-typography/)
- Utopia: rather than many breakpoints, "design a system within which elements scale proportionally and fluidly"; define type/space scales at a small and large viewport and interpolate (defaults 1.2 at 360px, 1.25 at 1240px). — [Utopia](https://utopia.fyi/)
- `text-box-trim`/`text-box`: shipped Chrome 133 and Safari 18.2; Firefox not supported (disabled-by-default in recent builds per caniuse). Trims space above/below text so padding values mean what they say. — [Chrome for Developers: CSS text-box-trim](https://developer.chrome.com/blog/css-text-box-trim); [caniuse](https://caniuse.com/css-text-box-trim)
- Critique: Zell Liew finds web baselines break rhythm (e.g. around h1) and questions the effort; later argues repetition matters more than strict baseline multiples. Imperavi: a baseline grid "does not automatically create a good vertical rhythm" — prefers a spacing scale. Smashing (2012) asks whether baseline is worth the hassle. — [zellwk: web typography broken](https://zellwk.com/blog/web-typography-broken/); [zellwk: wrong about vertical rhythm](https://zellwk.com/blog/wrong-about-vertical-rhythm/); [Imperavi: Vertical rhythm](https://imperavi.com/books/ui-typography/principles/vertical-rhythm/); [Smashing: CSS Baseline](https://www.smashingmagazine.com/2012/12/css-baseline-the-good-the-bad-and-the-ugly)

### Inferences
- ma (2) sits with Brown (one scale) but against Utopia's two-ratio fluid scale (Utopia uses different ratios at each end — not "one" scale). ma's half-baseline units are the usual answer to the critics' "h1 breaks the rhythm" complaint.
- `text-box-trim` makes ma's baseline rhythm cheaper in Chromium/WebKit; Firefox fallback needed.

### Gaps
- `line-height-step` (CSS Rhythmic Sizing) status not verified (believed abandoned; unconfirmed). Every Layout, Josh Comeau and Jan Dittmar pages not fetched. modularscale.com not fetched.

## CSS subgrid, grid-breaking and editorial layout

### Takeaway
Subgrid lets nested grids share parent lines and names, the basis of ma's shared 12-column grid. No source found addresses subgrid across shadow DOM boundaries.

### Cited Findings
- A subgridded axis's lines match the parent grid's lines, with track sizes from the parent; parent line names carry into the subgrid; without subgrid nested alignment is fragile. — [CSS Grid Level 2 WD](https://www.w3.org/TR/2018/WD-css-grid-2-20180804); [Rachel Andrew, Responsive patterns with subgrid](https://conffab.com/presentation/responsive-patterns-with-subgrid/)

### Inferences
- Layout follows the flattened tree, so a shadow host that is a grid item and declares `display: grid; grid-template-columns: subgrid` should let its shadow children sit on the page's columns; each nesting level must itself be a subgrid. ma's "subgrid across shadow roots" therefore looks workable, but I found no published guidance on it (inference, not verified).

### Gaps
- Jen Simmons "Intrinsic Web Design" and editorial/art-directed layout articles not fetched.

## View Transitions and spatial navigation

### Takeaway
Cross-document View Transitions (ma 1) opt in with `@view-transition { navigation: auto; }` on both pages; support now spans Chrome/Edge 126, Safari 18.2 and Firefox (badge lists 162). Element morphs (link label → title) use `view-transition-name`, set in `pageswap`/`pagereveal`.

### Cited Findings
- Opt-in CSS on both same-origin pages; skipped for address-bar navigation, bookmarks, reloads; Chrome skips with `TimeoutError` after 4 s. Support badges: Chrome 126, Edge 126, Firefox 162, Safari 18.2. `pageswap` fires on the old page before its last frame; `pagereveal` on the new page before first render; set and remove `view-transition-name`s there. `<link rel="expect" blocking="render" href="#id">` blocks render until an element exists — "use cautiously". The page does not cover reduced motion. — [Chrome for Developers: Cross-document view transitions](https://developer.chrome.com/docs/web-platform/view-transitions/cross-document)

### Inferences
- ma (1)'s label-to-title morph is exactly the documented pattern (name the clicked link in `pageswap`, the heading in `pagereveal`). ma must add its own `prefers-reduced-motion` handling in one place (ma 7), since the API doc does not.

### Gaps
- Jake Archibald and Bramus articles not fetched.

## Squircles / corner-shape

### Takeaway
`corner-shape: squircle` (= `superellipse(2)`) shipped in Chrome 139 (2025); Safari only in Technology Preview, Firefox from 163 per caniuse.

### Cited Findings
- `squircle` equals `superellipse(2)`; `round` = `superellipse(1)`; negative values concave; `superellipse(infinity)` = square. — [MDN corner-shape](https://developer.mozilla.org/docs/Web/CSS/Reference/Properties/corner-shape)
- Chrome 139+ support; Blink notes border/shadow rendering issues for some concave values. — [Chrome: implementing corner-shape](https://developer.chrome.com/blog/implementing-corner-shape); [caniuse superellipse](https://caniuse.com/mdn-css_types_corner-shape-value_superellipse); [Smashing, March 2026](https://www.smashingmagazine.com/2026/03/beyond-border-radius-css-corner-shape-property-ui/)

### Inferences
- Relevant to ma (4) "state as shape" only if corner shape is a token; progressive enhancement (falls back to round).

### Gaps
- Figma's squircle article not fetched.

## Design token standards (W3C DTCG)

### Takeaway
The W3C Design Tokens Community Group published its first stable spec, 2025.10, on 28 Oct 2025 (Format, Color, Resolver modules). The Resolver handles multiple contexts (e.g. light/dark), supporting ma (9) "everything is a token; configuration is not a flaw".

### Cited Findings
- First stable version 2025.10, 28 Oct 2025; three modules (Format, Color, Resolver). — [W3C DTCG announcement](https://w3.org/community/design-tokens/2025/10/28/design-tokens-specification-reaches-first-stable-version/); [Format Module 2025.10](https://www.w3.org/community/reports/design-tokens/CG-FINAL-format-20251028/); [designtokens.org TR 2025.10](https://www.designtokens.org/tr/2025.10/)
- Resolver Module "is not a W3C Standard nor is it on the W3C Standards Track." The Resolver text gives conflicting version dates (2025-10-01 vs 2025-11-01). — [Resolver Module 2025.10](https://www.w3.org/community/reports/design-tokens/CG-FINAL-resolver-20251028/)

### Inferences
- ma tokens (including motion and type voices) could be exported in DTCG format; DTCG has duration and cubicBezier types, which would fit Carbon-style motion tokens (type list not verified in this pass).

### Gaps
- Verification of DTCG's exact token type list (duration, cubicBezier, typography) not done.
