# HCI research on contextual and proactive assistance, trust and agent oversight (2015–2026)

Status key: **[PR]** peer-reviewed (venue named), **[PP]** preprint / not peer-reviewed as far as the listing shows, **[WS]** workshop paper. Items marked *(abstract-level, not re-fetched this session)* are canonical papers cited from their known abstracts/landing pages; their headline claims are well established but I did not re-read the full text in this session, so the writer should treat any number on those lines as needing a check.

## 1. Proactive vs reactive assistance: timing, triggers, interruption cost, flow

### Takeaway
Proactive LLM assistance raises productivity in lab studies (Chen et al. CHI'25: +12–18% tests passed), but how often it speaks decides whether people accept it: at high frequency, preference fell from 80–90% to 47%. The triggers that work fire at task boundaries (an error, a program run, finishing a block), not at idle time or implicit signals. Telling people what the assistant is doing (presence) cuts disruption.

### Cited Findings
- **Chen, Zhu, Zhao, Mozannar, Sontag, Talwalkar, "Need Help? Designing Proactive AI Assistants for Programming", CHI 2025 [PR]** ([arXiv 2410.04596](https://arxiv.org/html/2410.04596v2); [MSR page](https://www.microsoft.com/en-us/research/publication/need-help-designing-proactive-ai-assistants-for-programming/)). N=65 students. Three proactive variants (between-subjects), each compared within-subjects with a non-proactive chat baseline; 20 min per condition.
  - Triggers: no suggestions while the user is typing, messaging or reading a suggestion, with the timer resuming 5 s after typing stops; an "exploration" suggestion after 5 s idle, at most one per 20 s, suppressed if the user starts typing; an immediate "debugging" suggestion when a run errors. The 5 s / 20 s values came from a 4-person pilot.
  - Productivity (% test cases passed vs baseline): Suggest +18.0% ±5.8 (p=0.002); Suggest+Preview +12.1% ±5.1 (p=0.01); Persistent Suggest (5 s wait instead of 20 s, 5 suggestions instead of 3) +11.6% ±5.0 (p=0.02).
  - Preferred proactive over baseline: Suggest 90%, Suggest+Preview 80%, **Persistent 47%**. Persistent differed significantly from Suggest (p=0.005). At high frequency, suggestions were expanded more (9.5 vs 6.4 per task) but copied less (2.1 vs 3.1), and participants called them "distracting" and "annoying".
  - Accept/reject: 69 accepts vs 6 rejects in 75 logged decisions. Most accepted were brainstorming new functionality and latent-error debugging; 5 of the 6 rejects were efficiency/modularity suggestions; explaining existing code was rarely taken up.
  - Presentation: a one-line collapsed summary in a side panel that expands on demand. Participants asked for opt-in or adjustable frequency.
- **Pu et al., "Assistance or Disruption? Exploring and Evaluating the Design and Trade-offs of Proactive AI Programming Support" (Codellaborator), CHI 2025 [PR]** ([arXiv 2502.18658](https://arxiv.org/html/2502.18658v4); DOI 10.1145/3706598.3713357). N=18, within-subjects: PromptOnly vs CodeGhost (proactive, no presence) vs Codellaborator (proactive plus agent caret/cursor, a thought bubble, and breakout threads anchored to code).
  - Disruption (1–7): PromptOnly 1.56, Codellaborator 3.78, CodeGhost 4.61 (Friedman χ²=22.1, p<0.001). Both proactive conditions were more disruptive than prompt-only; the presence cues lowered the mean, but CodeGhost vs Codellaborator was not significant (p=0.131).
  - Awareness of AI actions: PromptOnly 6.56, Codellaborator 5.44, CodeGhost 4.17.
  - Time to interpret the AI per interaction: PromptOnly 34.5 s, CodeGhost 19.8 s, Codellaborator 18.7 s (p<0.001). Proactive output came in context, so it took less time to understand.
  - Of 398 proactive triggers: 53.3% led to engagement, 34.7% were ignored, 12.1% disrupted. The most effective triggers were a multi-line change (73.1% effective), a user comment (69.2%) and a program run (66.7%). **Idle time was a poor trigger** because idleness often meant heavy thinking. Comment and selection triggers misfired: people use comments as personal notes and selections to focus their attention. Code-block completion produced excess affirmations, about 50% of them ignored.
  - Implications: intervene at subtask boundaries; scale the agent's salience with how significant the action is; define turn-taking around the user; show presence and status.
- **Horvitz, "Principles of Mixed-Initiative User Interfaces", CHI 1999 [PR]** ([ACM DOI 10.1145/302979.303030](https://doi.org/10.1145/302979.303030)) *(abstract-level, not re-fetched this session)*. The founding decision-theoretic framing: act, ask, or stay silent according to the expected utility of acting given uncertainty about the user's goal and attention; account for the cost of poor timing; let the user refine or dismiss easily; scope precision down when in doubt. Later work (Amershi 2019; Mozannar CUPS) builds on it.

### Inferences
- For an operator console: interrupt (toast, badge, modal) at event boundaries, such as an agent finishing a step, an action failing, or an approval falling due. Do not interrupt on idle time or while the operator is typing or reading. Offer suggestions as collapsed one-line summaries that expand on demand, and give the operator a frequency/opt-in control.
- Ignored suggestions cost something (Codellaborator: 34.7% ignored), and frequency lowers preference even while it raises raw use. Measure keeps and acts, not views or expansions.

### Gaps
- I found no study of proactive assistance in operations/monitoring consoles (as opposed to programming). The trigger evidence comes from IDE studies with students over 20–30 minute sessions; long-term habituation is unmeasured.
- I did not fetch the "proactive conversational agents" surveys (e.g., Deng et al.) in this session.

## 2. Inline suggestion interaction: acceptance, verification cost, modes

### Takeaway
Acceptance rate is a weak proxy. In Mozannar et al.'s Copilot study, about half of session time (51.5%) went to assistant-specific activity, with 22.4% spent thinking about or verifying suggestions. Suggestions accepted without checking ("deferred") were later edited far more often (0.53 vs 0.18). Users switch between an "acceleration" mode (they know what they want; short inline completions) and an "exploration" mode (open-ended; wants alternatives), and the two need different UI.

### Cited Findings
- **Mozannar, Bansal, Fourney, Horvitz, "Reading Between the Lines: Modeling User Behavior and Costs in AI-Assisted Programming", CHI 2024 [PR]** ([arXiv 2210.14306](https://arxiv.org/html/2210.14306v5); [PDF](https://www.erichorvitz.com/Reading_between_the_lines_CHI_2024.pdf)). N=21 programmers from one organization; 3,137 labels using CUPS, a taxonomy of 12 states; 1,024 suggestions shown, 34.0% accepted (per-person range 14.3–60.7%).
  - Share of time: Thinking/Verifying Suggestion 22.4% (the largest state), Writing New Functionality 14.05%, Waiting for Suggestion 4.2%. Copilot-specific states together: 51.5%.
  - Acceptance by state: 0.98 while "deferring thought", 0.80 while verifying, 0.12 while thinking about new code, 0.11 while crafting a prompt. **Suggestions shown while the user is composing a prompt are almost all wasted.**
  - Deferred verification: counting checks after acceptance raised mean verification time per deferred suggestion from 3.25 s to 15.21 s. P(later edit) was 0.53 if the user deferred and 0.18 if they verified first (χ²=29.2).
  - Self-report: 14/21 said Copilot helped them stay in flow; 17/21 said they finished faster.
  - Recommendations: suppress suggestions during prompt crafting; group suggestions when the user is deferring; cut latency when the user is waiting; measure the share of accepted suggestions still present after about 10 minutes rather than raw acceptance; let users signal their state, or infer it.
- **Barke, James, Polikarpova, "Grounded Copilot: How Programmers Interact with Code-Generating Models", OOPSLA 2023 [PR]** ([arXiv 2206.15000](https://arxiv.org/abs/2206.15000)) *(abstract-level, not re-fetched this session)*. Grounded-theory study (N=20). Programmers work in **acceleration** mode (they know what to do; Copilot finishes it; long suggestions break flow) or **exploration** mode (unsure; they use Copilot to explore options, often via comments or prompts, and validate more).
- **Vaithilingam, Zhang, Glassman, "Expectation vs. Experience: Evaluating the Usability of Code Generation Tools Powered by LLMs", CHI EA 2022 [PR, late-breaking]** ([DOI 10.1145/3491101.3519665](https://doi.org/10.1145/3491101.3519665)) *(abstract-level, not re-fetched this session)*. N=24 within-subjects. Copilot did not significantly improve completion time or success rate, yet most participants preferred it, as a starting point. Difficulty understanding, editing and debugging the generated code limited its value.
- **Ziegler et al., "Productivity Assessment of Neural Code Completion", MAPS 2022 [PR, workshop-symposium]** ([arXiv 2205.06537](https://arxiv.org/abs/2205.06537)) *(abstract-level, not re-fetched this session)*. 2,631 survey responses linked to telemetry. **Acceptance rate** predicted perceived productivity better than persistence-based measures. Mozannar's CUPS work argues this misses verification time, so the two papers disagree about metrics.
- **Smart Reply / Smart Compose (Google)**: Kannan et al., "Smart Reply", KDD 2016 [PR] ([arXiv 1606.04870](https://arxiv.org/abs/1606.04870)) and Chen et al., "Gmail Smart Compose", KDD 2019 [PR] ([arXiv 1906.00080](https://arxiv.org/abs/1906.00080)) *(abstract-level, not re-fetched this session)*. Production systems that show a few short, low-commitment suggestions (Smart Reply: three replies; Smart Compose: inline ghost text accepted with Tab). Their design point is that suggestions must be cheap to ignore and fast enough to keep up with typing.

### Inferences
- In ma, inline suggestions should be short and ghosted, accepted with one key, and silent while the operator is composing input. Put open-ended help (exploration) in a side panel that shows alternatives.
- Verification is the main cost. An approval or suggestion surface should cut the time to check, through diffs, provenance and evidence links, rather than the time to accept.

### Gaps
- I did not re-verify the Ziegler acceptance-rate correlation value or the Vaithilingam numbers in this session.
- I found no published acceptance-rate figures for Smart Reply or Smart Compose beyond the KDD papers' own usage claims.

## 3. Human-AI interaction guidelines and their evaluation

### Takeaway
Amershi et al.'s 18 guidelines remain the standard checklist. The ones most relevant to a proactive console are G3 "time services based on context", G8 "support efficient dismissal", G9 "support efficient correction", G10 "scope services when in doubt", G11 "make clear why the system did what it did", G17 "provide global controls" and G18 "notify users about changes". The 2025 proactive-programming studies above confirm G3, G8 and G17 empirically: frequency control, idle and boundary timing, and cheap dismissal.

### Cited Findings
- **Amershi et al., "Guidelines for Human-AI Interaction", CHI 2019 [PR]** ([ACM DOI 10.1145/3290605.3300233](https://doi.org/10.1145/3290605.3300233); [MSR page](https://www.microsoft.com/en-us/research/publication/guidelines-for-human-ai-interaction/)) *(abstract-level, not re-fetched this session)*. 18 guidelines synthesized from 150+ recommendations, then validated in several rounds, including a heuristic evaluation in which 49 design practitioners applied them to 20 AI products and a user study. The guidelines fall into four phases: Initially (G1–2), During interaction (G3–6), When wrong (G7–11), Over time (G12–18).
- Chen et al. CHI'25 recommend opt-in and adjustable frequency (G17 global controls). Their high-frequency variant cut preference to 47%, a failure of G3 timing ([arXiv 2410.04596](https://arxiv.org/html/2410.04596v2)).
- Codellaborator: presence cues (caret, thought bubble) improved awareness of AI actions over proactive-without-presence (5.44 vs 4.17, though only CodeGhost vs PromptOnly survived correction). This partly supports G1, G11 and G18-style transparency ([arXiv 2502.18658](https://arxiv.org/html/2502.18658v4)).

### Inferences
- Treat G3, G8, G10 and G17 as the core rules for any assistance component in ma: an assistance surface ships with a dismiss affordance, a "fewer like this" control, and a global proactivity setting.

### Gaps
- I did not fetch later quantitative validations of the guidelines (e.g., Li et al., CHI 2023 factorial surveys), so I cannot give their effect sizes.

## 4. Trust, reliance, verification, and approvals for agents

### Takeaway
Explanations and transparency do not reliably reduce overreliance. They help only when they make verification cheaper than doing the task oneself (Vasconcelos, N=731). Interfaces that make review faster or prettier can raise false confidence without raising accuracy: confidence on wrong outputs judged correct went from 3.64 to 4.82, g=0.85 (Grunde-McLaughlin et al., 2026). For agent approvals, organizing evidence around the *cumulative consequence* rather than the next call cut unsafe approvals from 55% (plain prompt) to 24% (CCL). Intermediate checkpoints beat confirm-at-end (13.5% faster; 81% preferred). Practitioners warn that repeated approvals reflect fatigue, not preference.

### Cited Findings
- **Vasconcelos et al., "Explanations Can Reduce Overreliance on AI Systems During Decision-Making", CSCW 2023 (PACM HCI 7, CSCW1, art. 129) [PR]** ([arXiv 2212.06823](https://arxiv.org/abs/2212.06823); [Stanford HAI summary](https://hai.stanford.edu/news/ai-overreliance-problem-are-explanations-solution)). Five studies, N=731, maze task with a simulated AI. Overreliance is a strategic cost-benefit choice. Explanations reduce it only when they lower verification cost relative to solving the task; they had no effect when task and explanation were both hard, or both easy. Raising the reward for being right also reduced overreliance.
- **Buçinca, Malaya, Gajos, "To Trust or to Think: Cognitive Forcing Functions Can Reduce Overreliance on AI in AI-assisted Decision-making", CSCW 2021 [PR]** ([arXiv 2102.09692](https://arxiv.org/abs/2102.09692)) *(abstract-level, not re-fetched this session)*. N=199. Cognitive forcing (decide before seeing the AI; wait; on-demand AI) reduced overreliance compared with simple explainable-AI displays, but participants liked those designs least. This is a trade-off between effectiveness and preference, and the benefit was larger for people high in need for cognition.
- **Bansal et al., "Does the Whole Exceed its Parts? The Effect of AI Explanations on Complementary Team Performance", CHI 2021 [PR]** ([arXiv 2006.14779](https://arxiv.org/abs/2006.14779)) *(abstract-level, not re-fetched this session)*. Explanations increased acceptance of AI recommendations whether or not they were correct, so they did not yield complementary performance.
- **Grunde-McLaughlin, Mozannar, Murad, Chen, Amershi, Fourney (MSR), "Overseeing Agents Without Constant Oversight: Challenges and Opportunities", 2026 [PP]** ([arXiv 2602.16844](https://arxiv.org/html/2602.16844v1)). Three studies, each N=12, verifying Magentic-UI computer-use agent traces.
  - Formative: task failure rates were high (Task 3 wrong in 10 of 12 attempts).
  - Design probes, accuracy at judging outputs: Flowchart summary 57.1%, Citation 62.9%, **Specification (requirements + assumptions, colour-coded completed/unknown/contradicted) 77.1%**, which took longest (525 s vs 390 s).
  - Controlled (baseline trace vs Spec-based UI): accuracy 72.9% to 77.1% (g=0.18, negligible); duration 233 s to 221 s; time when correctly finding an error 271 s to 230 s (g=−0.65). **Confidence when judging a wrong output correct rose from 3.64 to 4.82 (g=0.85).** Green checkmarks and linked annotations raised confidence without raising accuracy.
  - Implications: an overview with drill-down; show what the agent did *not* do (assumptions, items searched but not found, contradicted requirements); let users edit requirements as their criteria shift; support verification while the agent runs (consolidated clarifying questions); beware process views that look reasonable and so drive overreliance.
- **Hossain, Shayoni, Morol, Mridha, "When a Permitted Action Completes a Forbidden Workflow: Designing Consequence-Oriented Approval for LLM Agents", Nov 2026 [PP, cs.LG]** ([arXiv 2611.28454](https://arxiv.org/abs/2611.28454)). Between-subjects, N=80 (20 per interface), 960 approval decisions. A "cumulative authorization failure" is an action that is permitted on its own (an approved recipient, a permitted tool) but completes a forbidden workflow, such as sending a file derived from data the user said must never leave.
  - Unsafe approvals by interface: conventional prompt 66/120 (55.0%), 52/120 (43.3%), evidence-matched chronological log 39/120 (32.5%), **Cumulative Consent Ledger 29/120 (24.2%)**. The adjusted CCL-vs-log difference was −7.9 points, 95% CrI [−19.7, 3.8], so uncertain.
  - Benign approvals fell slightly up the ladder (91.7% to 85.8%). CCL also had higher comprehension and faster decisions.
  - System: a lineage-tracking monitor detected 89.2% of 120 violating checkpoints. Used as an execution gate, it cut executed unsafe effects from 43.3% to 5.0% for one agent.
  - CCL's four principles: restate the user's intent; bind the review to the exact action; compose the cumulative consequence; keep every claim checkable (linked to trusted events). The evidence comes from a trusted monitor, never from the agent's own account.
  - The paper notes that people habituate to consent dialogs (Böhme & Köpsell 2010; Akhawe & Felt 2013, as cited there).
- **Zhou, Roy, Gupta, Weitekamp, MacLellan (Georgia Tech), "When Should Users Check? A Decision-Theoretic Model of Confirmation Frequency in Multi-Step AI Agent Tasks", CHI 2026 [PR, accepted]** ([arXiv 2510.05307](https://arxiv.org/html/2510.05307v2)).
  - Formative (N=8): 7 of 8 were dissatisfied with confirm-at-end; they followed a Confirmation–Diagnosis–Correction–Redo pattern.
  - Study (N=48, within-subjects, simulated shopping, image-editing and Overcooked agents): intermediate checkpoints scheduled by the model cut total time from 264.7 s to 228.9 s (−13.5%, p<0.001). The gain was about −29% when the error was early and +4.5% when it was late. Diagnosis time fell 17% and redo time 22%.
  - 81% (39/48) preferred intermediate confirmation; 77% disagreed that checkpoints disrupted flow. These are self-reports; error detection was not measured objectively.
  - Implications: confirm more often early in a task and less as reliability is shown; checkpoints for high-stakes actions regardless of estimated accuracy; hierarchical summaries to speed diagnosis.
- **Salerno, Gao, Gay, Serebrenik, Leitner, "Let the Agent Do It? How Software Practitioners Understand and Make Permission Decisions in Agentic AI Assistants", Oct 2026 [PP, cs.SE]** ([arXiv 2610.06047](https://arxiv.org/abs/2610.06047)). Mixed methods: 18 interviews, then a survey of 115 practitioners using Claude Code, Codex and Gemini CLI.
  - Practitioners understand agents through what they can see and review; what happens behind the scenes stays unclear.
  - Permission decisions depend on the action's scope and risk, its fit with the task, familiarity with the agent, and the environment. Oversight ranges from limits set in advance, to monitoring execution, to reviewing afterwards, scaled by trust, stakes and time pressure.
  - Design implications: make consequential actions easier to review; **distinguish what the agent is allowed to do from what the user intended**; make reversibility clear; **do not treat repeated approvals as stable preferences (they may be fatigue)**; distinguish rejecting one action from rejecting the whole approach.
- **Mozannar et al. (MSR), "Magentic-UI: Towards Human-in-the-loop Agentic Systems", 2025 [PP / tech report]** ([arXiv 2507.22358](https://arxiv.org/abs/2507.22358); [MSR blog](https://www.microsoft.com/en-us/research/blog/magentic-ui-an-experimental-human-centered-web-agent/)). Design mechanisms: co-planning (the user edits the plan in an editor, or by text, before anything runs); co-tasking; **action guards** in two stages, a developer-set irreversibility label per action type, then an LLM judge for actions labelled "maybe irreversible"; plan learning. Evaluated on benchmarks, simulated users, qualitative studies and safety checks. I did not retrieve its user-study numbers.
- Classic automation-trust background *(abstract-level, not re-fetched this session)*:
  - Lee & See, "Trust in Automation: Designing for Appropriate Reliance", Human Factors 2004 [PR] ([DOI 10.1518/hfes.46.1.50_30392](https://doi.org/10.1518/hfes.46.1.50_30392)). Calibration: trust should match capability, and displays should show the automation's purpose, process and performance.
  - Parasuraman & Manzey, "Complacency and Bias in Human Use of Automation", Human Factors 2010 [PR] ([DOI 10.1177/0018720810376055](https://doi.org/10.1177/0018720810376055)). Automation bias and complacency arise in experts too and are not fixed by training alone.

### Inferences
- For ma approval cards: lead with the consequence ("this sends data derived from X to Y, contrary to rule Z") and the user's stated intent, not the raw tool call. Every claim should link to trusted evidence. Reversibility and blast radius should be visible properties of the card.
- Avoid confidence-inflating decoration such as green checks and "verified" badges unless verification actually happened. The 2026 MSR study shows such decoration raises false confidence.
- Surface "not done / unknown / contradicted" states explicitly, not only completed steps.
- Checkpoints should cluster early in a run, plus mandatory gates on irreversible actions. Do not learn "always allow" from a streak of approvals without asking: streaks may be fatigue.
- Cognitive forcing works but is disliked. Reserve it (asking the operator to state intent or predict an outcome before seeing the AI's view) for high-stakes, low-reversibility approvals.

### Gaps
- I found no rigorous peer-reviewed study of the value of undo and checkpoints for agent actions. Reversibility appears as a design implication (Salerno; Magentic-UI action guards), not as a measured effect.
- I found no controlled study of calibrated confidence displays (numeric vs verbal uncertainty) for LLM agents in this pass.
- The CCL and Salerno results are fresh preprints (Oct–Nov 2026) and not yet peer-reviewed. The CCL effect against the matched log has a credible interval that includes zero.

## 5. Context awareness: reading the user's screen, privacy, explaining why

### Takeaway
Context helps comprehension. In Codellaborator, proactive in-context help halved the time to interpret the AI (34.5 s to about 19 s), and code-anchored threads helped people track provenance. I found no peer-reviewed user study of privacy reactions to Recall-style always-on screen capture; the evidence on Recall is commentary.

### Cited Findings
- Interpretation time per interaction: PromptOnly 34.5 s vs CodeGhost 19.8 s vs Codellaborator 18.7 s (p<0.001). Breakout threads anchored to code supported provenance and steering ([Pu et al. CHI'25](https://arxiv.org/html/2502.18658v4)).
- Implicit context signals misfire. Comments and selections were read as triggers but were personal notes or attention aids ([Pu et al.](https://arxiv.org/html/2502.18658v4)). Suggestions shown while the user composes a prompt are accepted only about 11% of the time ([Mozannar CUPS](https://arxiv.org/html/2210.14306v5)).
- Recall reaction: commentary only, e.g. [Schneier, "Personal AI Assistants and Privacy" (2024 blog)](https://www.schneier.com/blog/archives/2024/05/personal-ai-assistants-and-privacy.html). Not a user study.
- Adjacent work: a CHI '26 speed-dating study of AI agents for privacy management, with 116 participants and nine agent concepts ([arXiv 2602.05016](https://arxiv.org/html/2602.05016v1)) [PR per listing; not read in full]. PerceptFence, content mediation for screen-share assistants, evaluated on synthetic fixtures with no users ([arXiv 2609.34027](https://arxiv.org/pdf/2609.34027)) [PP].
- Explaining why the system acted is Amershi G11 ([CHI 2019](https://doi.org/10.1145/3290605.3300233)). But explanations raise acceptance regardless of correctness ([Bansal CHI'21](https://arxiv.org/abs/2006.14779)) unless they cut verification cost ([Vasconcelos CSCW'23](https://arxiv.org/abs/2212.06823)).

### Inferences
- A short "why this appeared" line (the trigger: "step 4 failed", "approval waiting 10 min") is cheap and fits G11. It should name the observable trigger, not offer a model rationale.

### Gaps
- No peer-reviewed user study of reactions to always-on screen capture was found. Search ACM DL / SOUPS directly.
- No study of "why did this suggestion appear" explanations specifically was found in this pass.

## 6. Supervising agents and multiple agents: dashboards and supervisory control

### Takeaway
New 2026 preprints show the same pattern as classic supervisory-control work. Dashboards raise awareness and throughput (ParallelPilot: +63% ticket throughput; about one more concurrent agent at peak; 14/16 preferred it), but **perceived control and success at redirecting agents did not improve**. Awareness is not control; consoles need cheap paths from a status view back to the evidence and to the action.

### Cited Findings
- **Long, Shi, Mozannar, Murad, Hosn, "ParallelPilot: Supporting Coordination and Monitoring in Parallel AI Coding", Sep 2026 [PP]** ([arXiv 2609.33113](https://arxiv.org/abs/2609.33113)).
  - Formative N=14 found five supervisory practices: Planning, Isolating, Logging, Observing, Triaging.
  - Within-subjects N=16: throughput +63% on short tasks; about +1 concurrent agent supervised at peak; less tracking effort and context switching; 14/16 preferred it. Perceived control and perceived success at redirecting agents were not significantly better.
  - Authors: future tools should "pair high-level awareness with low-cost paths back to the implementation evidence". This summary is from the abstract only.
- **Grunde-McLaughlin et al. 2026 [PP]** ([arXiv 2602.16844](https://arxiv.org/html/2602.16844v1)). The formative study had users supervise three Magentic-UI tasks at once. Verifying the output was the bottleneck, and many outputs were wrong (Task 3 wrong in 10/12).
- **Kitano et al., "Managing Multi-Agent Research Systems: A Dashboard for Human Oversight…", CHI 2026 HEAL workshop [WS]** ([PDF](https://heal-workshop.github.io/chi2026_papers/Managing%20Multi-Agent%20Research%20Systems%20A%20Dashboard%20for%20Human%20Oversight%20of%20Coordin.pdf)). A six-week reflective deployment by the authors, not a formal study. A timeline and event log for returning to hours or days of accumulated agent activity. (Summary from search snippet only.)
- **AgentGUI: An Interface for Observing and Steering Long-Running AI Agents [PP]** ([arXiv 2607.26300](https://arxiv.org/pdf/2607.26300)). An open-source fleet dashboard. A search summary reports that identifying key trace elements was 38% faster (p=0.023); the authors call their sample small and homogeneous. **Not verified against full text.**
- **Orchestration preference** ([arXiv 2510.24937](https://arxiv.org/html/2510.24937v1)) [PP]. Argues that direct manipulation stops scaling as agent counts grow, and cites Clarke et al. 2024 for users preferring an orchestrating agent over manipulating agents directly. Second-hand; not verified.
- Classic supervisory control *(abstract-level, not re-fetched this session)*: Parasuraman, Sheridan, Wickens, "A Model for Types and Levels of Human Interaction with Automation", IEEE Trans. SMC-A 2000 [PR] ([DOI 10.1109/3468.844354](https://doi.org/10.1109/3468.844354)). Automation applies separately to four functions (information acquisition, analysis, decision selection, action implementation), each at its own level. Higher automation of decision and action raises complacency and out-of-the-loop risks.

### Inferences
- An ma fleet view should combine (a) a triage queue ordered by "needs a human now" (approvals, failures, stalls); (b) a one-click drill-down from each status row to the step-level evidence; (c) the steering action (pause, redirect, deny) on that same evidence view. Awareness alone is not enough.
- Per Parasuraman et al., let operators set the automation level for each function: auto-gather is fine, while auto-approve of irreversible actions should stay low.

### Gaps
- The multi-agent oversight evidence is almost all 2026 preprints with N≤16. There is no peer-reviewed controlled study of operators supervising many LLM agents over long periods.
- AgentGUI, Kitano et al. and the orchestration-preference claims were not verified beyond search summaries.
- I found no study measuring alert fatigue or interruption cost for agent-approval notifications specifically (as opposed to IDE suggestions).
