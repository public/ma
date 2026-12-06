# Contextual UI assistance, 1985–2020: Lumière to the end of the pre-LLM era

Notes for ma (operator consoles where people supervise AI agents and approve their actions).
Labels: **[V]** = verified by reading the primary source text in this session (quote or close paraphrase);
**[S]** = from a secondary source, abstract page or search summary, not checked against the full text.
Researched 2026-12-06.

## Lumière and the Office Assistant (Clippy): what was inferred, what shipped, why it failed

### Takeaway
Lumière (research, 1993–1998) inferred *both* what a user needed and *whether they needed help at all right now*. It offered help on its own only above a user-adjustable probability threshold, timed out with an apology, and did not offer the same help again until the inferred topic changed. The Office 97 Assistant shipped a much thinner version. It had no user profile, no reasoning about competence, and only a small queue of recent atomic events. The Bayesian part ran only when the user asked for help. A "relatively simple rule-based system" decided when the character came forward with tips. In short, the part that decided when to interrupt was the part that was *not* shipped, and that is where users' anger landed.

### Cited Findings
**What Lumière inferred and from what [V]** ([Horvitz et al., UAI 1998, arXiv:1301.7385](https://arxiv.org/abs/1301.7385); full text [PDF](https://arxiv.org/pdf/1301.7385))
- Timeline: the project began in 1993. The Lumière/Excel prototype was demoed to the Office division in January 1994. "In January 1997, a derivative of Lumiere research shipped as the Office Assistant in Microsoft Office '97" [V].
- It inferred a probability distribution over the user's needs/goals, plus a separate probability "that a user needs assistance at the present moment". The second number controlled whether help appeared on its own [V].
- Evidence classes came from Wizard-of-Oz studies with Excel users [V]:
  - **Search**: repetitive scanning, such as exploring several menus, scrolling, or clicking non-active regions.
  - **Focus of attention**: selecting or dwelling on objects or parts of the document.
  - **Introspection**: "A sudden pause after a period of activity or a significant slowing of the rate of interaction."
  - **Undesired effects**: undo, or closing a dialog soon after opening it without using it.
  - **Inefficient command sequences.**
  - **Domain-specific content.**
- The Lumière Events Language had temporal operators such as `Seq`, `TightSeq` and `Dwell(t)` ("no user action for at least t seconds"). Durations were scaled to the user's rate of working [V].
- When the user typed a free-text query, word evidence was combined with event evidence by "weighted multiplication" [V].
- A persistent **Profile** variable modelled expertise, which changes slowly across sessions [V].

**Wizard-of-Oz findings, directly relevant to agent supervision [V]** ([same paper](https://arxiv.org/pdf/1301.7385))
- Human experts watching "through the 'keyhole' of the interface" could infer goals, but "were typically uncertain". Recognition often came with an "Aha!" after a period of confusion.
- "poor advice could be quite costly to users". Subjects took advice seriously even when it was wrong, "would often become distracted by the advice and begin to experiment with features described by the wizard". That gave the experts "false confirmation" and pushed the user "down a distracting path".
- Over time the experts learned to be "conservative with offering advice", to use conditional phrasing ("if you are trying to do x, then..."), and to break advice into small steps.

**When Lumière offered help [V]** ([same paper](https://arxiv.org/pdf/1301.7385))
- "A user-specified probability threshold is used to control the autonomous assistance."
- The autonomous-help window had a "volume control" for that threshold.
- If the user did not hover over or interact with the window, it would "timeout and disappear after a brief apology for the potential distraction".
- After that, "the autonomous help will not be offered again until there is a change in the most likely topics."
- The authors also tried a cost-benefit analysis to set the threshold from the user's preferences about alerts.
- The **help backgrounder** deferred help instead of interrupting. It tracked how often each need crossed the threshold in a session and recommended topics "for offline perusal at the end of a session".

**What shipped in Office 97 versus the research [V]** ([same paper, §7](https://arxiv.org/pdf/1301.7385))
- "the Office team committed to a character-based front end".
- The shipped models were "broader but shallower", covering up to thousands of goals per application, with rich context variables about the current view and document.
- "the system does not employ persistent user profile information and does not reason about competency". It "does not use rich combinations of events over time", has "a small event queue", and analyses words and events separately.
- "the automated facility of providing assistance based on the likelihood that a user may need assistance or on the expected utility of such autonomous action was not employed. Rather, the results of inference are available only when the user requests assistance explicitly."

**Horvitz's own project page [V]** ([erichorvitz.com/lum.htm](https://erichorvitz.com/lum.htm), undated; mentions events up to Office 2003)
- The Office Assistant "was based in spirit on the Lumiere" work and on the earlier Answer Wizard research.
- The Office team used "a relatively simple rule-based system on top of the Bayesian query analysis system" to bring the agent forward with tips. Horvitz worried this "would be distracting to users".
- The Bayesian IR component (Answer Wizard) "was shipped in all of the Office '95 products".

**Retirement, 2001 [S]**
- On 11 April 2001 Microsoft announced that the Assistant would be off by default in Office XP (launched 31 May 2001). Product manager Lisa Gurry: "Office XP is so easy to use that Clippy is no longer necessary, or useful." The announcement came with the mock OfficeClippy.com campaign, including a résumé and Flash movies of Clippy trying to keep his job ([Microsoft News Center](https://news.microsoft.com/?p=11621); [eWeek](https://www.eweek.com/mobile/microsoft-gives-clippy-the-ax/); [InternetNews](https://internetnews.com/marketing/microsoft-promoting-office-xps-usability-with-web-campaign)).
- Commentary notes that the framing blamed Office's difficulty rather than Clippy's interruptions ([Office Watch, 2026](https://office-watch.com/2026/microsoft-clippy-history-copilot/)).

**Swartz thesis [S]**
- Luke Swartz, *Why People Hate the Paperclip: Labels, Appearance, Behavior, and Social Responses to User Interface Agents*, Stanford (undergraduate honors thesis, c. 2003; the date and degree are not confirmed here).
- It used theoretical, qualitative and quantitative studies. Labels ("internal cognitive labels or explicit system-provided labels") influence how users perceive agents. Appearance (character or not) and behaviour (social etiquette, jokes) affect responses, "especially in interaction with labels" ([abstract reproduced by Jerz, 2005](https://jerz.setonhill.edu/?p=1399)). Original page: http://xenon.stanford.edu/~lswartz/paperclip/ (not fetched).
- Stanford's Byron Reeves was involved in the social-interface design behind the Office Assistant ([The New Stack](https://thenewstack.io/humanity-vs-clippy-lessons-from-microsofts-failed-virtual-assistant/)) [S].

### Inferences
- Clippy's failure was mostly a failure of *timing and initiative policy*. The research had threshold control, a user-set volume, timeout with apology, no repeated offers, and end-of-session deferral. The product replaced that with simple rules and a persistent character. For ma: the decision about *when to show* assistance is the part that matters most, and it must be under the user's control.
- The Wizard-of-Oz finding (wrong advice is taken seriously, distracts, and creates false confirmation) matters directly for approval UIs. A suggestion near an approval button will be followed even when it is wrong. Suggestions should be phrased conditionally and kept small.
- Swartz's work on labels suggests that how an assistance surface is *named and framed* changes how its errors are received.

### Gaps
- Horvitz's later interviews (e.g. podcasts, or Microsoft Research blog retrospectives) were not fetched. Only his project page is cited.
- I did not read Swartz's full thesis text (survey Ns, specific results). The 2003 date is from the brief, not verified.
- No primary Microsoft data on Office Assistant usage or disable rates was found.

## Horvitz 1999, "Principles of Mixed-Initiative User Interfaces" (CHI '99), and LookOut

### Takeaway
The paper lists twelve critical factors and formalises a decision among three options: do nothing, ask (dialog), or act. Each option has an expected utility as a function of p(goal | evidence). The threshold probabilities between them move with context-dependent costs. Timing is modelled separately: the system waits for a learned dwell time before offering service. Under uncertainty the precision of the service degrades gracefully.

### Cited Findings
All from the paper text [V] ([Horvitz, CHI '99, PDF](https://erichorvitz.com/chi99horvitz.pdf)).

**The twelve "critical factors for the effective integration of automated services with direct manipulation interfaces"** (verbatim headings, with short glosses)
1. "Developing significant value-added automation." Services must add "genuine value over solutions attainable with direct manipulation."
2. "Considering uncertainty about a user's goals."
3. "Considering the status of a user's attention in the timing of services."
4. "Inferring ideal action in light of costs, benefits, and uncertainties."
5. "Employing dialog to resolve key uncertainties." Dialog must weigh "the costs of potentially bothering a user".
6. "Allowing efficient direct invocation and termination."
7. "Minimizing the cost of poor guesses about action and timing." This includes "appropriate timing out and natural gestures for rejecting attempts at service."
8. "Scoping precision of service to match uncertainty, variation in goals." There is "A preference for 'doing less' but doing it correctly under uncertainty".
9. "Providing mechanisms for efficient agent−user collaboration to refine results." Users "may often wish to complete or refine an analysis provided by an agent."
10. "Employing socially appropriate behaviors for agent−user interaction." Agents should have "tasteful default behaviors and courtesies that match social expectations for a benevolent assistant."
11. "Maintaining working memory of recent interactions."
12. "Continuing to learn by observing."

**The decision model**
- There are four utilities: u(A,G), u(A,¬G), u(¬A,G) and u(¬A,¬G).
- The expected-utility lines for acting and not acting cross at a threshold p*. The system acts if p(G|E) > p*.
- "p* can be influenced by context-dependent changes of the utilities". For example, an appointment window that "obscures items at a user's focus of attention" raises the cost of acting when the action is not wanted.
- Adding dialog gives two thresholds: p*¬A,D (inaction to dialog) and p*D,A (dialog to action). Together they give "an instant index into whether to act, to engage the user in dialog, or to do nothing".

**Timing**
- Users' dwell time on a message before they are ready for service, plotted against message length, is approximated by a sigmoid. It was fitted from one user's data (Fig. 7).
- LookOut ships a default timing model from user studies but can learn a per-user one by watching email reading.
- "we can use timing information separately to defer service until a user is likely ready to receive it."

**LookOut** (an Outlook scheduling agent)
- It parses the email in focus for an implied date and time and pre-fills an appointment that the user edits and saves.
- **Manual mode:** hovering over the tray icon shows LookOut's guess, and clicking invokes it.
- **Graceful degradation:** if it cannot find a specific time, it "degrades its goal to identifying a span of time" and opens the calendar scoped to that span.
- **Social-agent mode:** speech and a character. At high confidence it acts. At lower confidence it asks.
  - Declines ("no", "not now", "go away", or just closing the message) make the agent nod and disappear.
  - "The amount of time the system waits before timing out is a function of the inferred probability that a user desires the service."
  - It dwells longer if it hears "hmmm…" or "uh…".
  - The design goal was "an intuitive, courteous butler".

### Inferences
- An approval UI is a fixed "dialog" point in Horvitz's terms. The same framework says the *cost of being wrong* should set how prominent or autonomous assistance is, and that cost differs per action (e.g. reading logs vs. approving a deploy).
- Principle 8 (do less but correctly) and LookOut's fall-back to "a span of time" map onto assistance that narrows the view (scope a list, highlight candidates) rather than taking action when confidence is low.
- Principles 6 and 7 imply cheap dismissal and a timeout. A dismissed suggestion should not return until something material changes, as Lumière did.

### Gaps
- No measured user-study outcome for LookOut appears in the CHI paper beyond the timing-model data. Separate LookOut evaluations were not found.

## Interruption and attention research tied to assistance

### Takeaway
Interrupting at coarse task boundaries (breakpoints) measurably reduces annoyance and frustration and increases perceived respect. When interruptions are negotiated (the user chooses when to take them), people do best overall, except when small differences in timeliness are critical. Microsoft Research (Priorities, Notification Platform, BusyBody) learned per-user models of the cost of interruption and weighed it against the value of the information.

### Cited Findings
- **Adamczyk & Bailey, CHI 2004, "If Not Now, When?"** [V] ([PDF](https://hci.rwth-aachen.de/materials/conferences/CHI2004/1p271.pdf))
  - 25 participants did editing, searching and media tasks. Interruptions came at predicted best, predicted worst or random moments, chosen from event-perception task models.
  - Predicted best points (boundaries between coarse subtasks) "consistently produced less annoyance, frustration, and time pressure, required less mental effort, and were deemed by the user more respectful".
  - Annoyance at the best moment was 56% lower than at the worst and 43% lower than random. Respect was 43% higher than worst and 27% higher than random.
- **Iqbal & Bailey** [S]: the cost of interruption is lower at breakpoints and depends on breakpoint granularity (fine vs. coarse). Statistical models can detect breakpoints with "reasonably high accuracy" ([Iqbal dissertation, IDEALS](https://www.ideals.illinois.edu/items/11289); [Iqbal & Bailey CHI 2005 PDF](https://www.interruptions.net/literature/Iqbal-CHI05-p1489-iqbal.pdf)). Detailed numbers from the 2006 and 2008 papers were not verified.
- **McFarlane 2002** [S]: *Comparison of Four Primary Methods for Coordinating the Interruption of People in HCI*, Human-Computer Interaction 17(1):63–139.
  - It compares four methods: immediate, negotiated, mediated and scheduled. N = 36.
  - "negotiation support is the best overall solution except where small differences in the timeliness of handling interruptions is critical and then immediate is best" ([PDF](https://www.interruptions.net/literature/McFarlane-HCI02_2.pdf); [dblp](https://dblp.dagstuhl.de/rec/journals/hhci/McFarlane02.html)).
- **Horvitz attention work** [S] ([MSR: Attention-Sensitive Alerting](https://www.microsoft.com/en-us/research/publication/attention-sensitive-alerting/); [BusyBody page](https://erichorvitz.com/busybody_cscw.htm); [CACM 2003 "Models of Attention…"](https://erichorvitz.com/cacm-attention.htm))
  - **Priorities** was fielded internally in 1998. It used ML for email prioritisation, alerting and routing.
  - **Attention-Sensitive Alerting** (Horvitz, Jacobs, Hovel, UAI '99) uses utility-directed alerting procedures.
  - **Notification Platform** was built to balance "the value of information awareness and cost of interruption". It predicted activity, location and attention from multimodal streams.
  - **BusyBody** (Horvitz, Apacible, Koch, CSCW 2004) learns personal models of interruption cost from desktop activity, conversation and location, with onboard supervised learning.

### Inferences
- For a console where agents raise approvals, McFarlane's result argues for *negotiated* interruption by default: a visible queue or badge that the operator pulls from. Immediate interruption should be reserved for time-critical items. That matches the "deferral" idea in Lumière and LookOut.
- Breakpoints in an operator's work (finishing a review, closing a record) are natural moments to show batched assistance.

### Gaps
- BusyBody accuracy figures and Notification Platform evaluation numbers were not read.
- Bailey & Iqbal's later work (e.g. 2008 TOCHI, the OASIS notification system) was not verified.

## The agents debate: Maes, Shneiderman, Norman, Knowledge Navigator, Bob, Letizia, tutoring systems

### Takeaway
The 1997 debate set *predictability, control and responsibility* (Shneiderman) against *delegation under overload* (Maes). Both agreed the agent itself needs a good direct-manipulation interface, and that users must understand what the agent does and keep control. Shneiderman cited Bob and the Knowledge Navigator as evidence that anthropomorphic interfaces fail. He conceded that adaptive algorithms "below the table" might help, as long as the visible interface stays predictable.

### Cited Findings
**Shneiderman & Maes, "Direct manipulation vs. interface agents"** [V] (Interactions 4(6), Nov/Dec 1997; [PDF](https://www.cs.umd.edu/users/ben/papers/Shn-Maes-v4n6-1997.pdf)). The text is a transcript of the IUI 97 and CHI 97 debates.

Shneiderman:
- His goal is environments "where users comprehend the display, where they feel in control, where the system is predictable, and where they are willing to take responsibility for their actions. To me, responsibility will be the central issues in this debate."
- He cites "the Postal Buddy or the proposed Knowledge Navigator of Apple's 1988 video. Microsoft's playful attempt at a social interface in BOB is also a failed product… the anthropomorphic or social interface is not to be the future of computing."
- His concession: "two levels: the user interface level, which users want to be predictable and controllable… and the level below the table, where there may be some interesting algorithms such as collaborative filtering."

Maes:
- "whenever workload or information load gets too high, there is a point where a person has to delegate. There is no other solution than to delegate."
- Agents are "extra eyes or extra ears" and "extra hands or extra brains".
- On misconceptions: agents are not necessarily anthropomorphised, and successful ones rely on user programming or machine learning rather than classic AI. You "still need a very good direct manipulation interface".
- "the true challenge lies is in designing the right user-agent interface… understanding and control… the user can understand and trust the agent… users must never feel out of control", and the user must understand "what the agent does and what its limitations are."

Related sources:
- Maes, "Agents that Reduce Work and Information Overload", CACM 37(7), July 1994, DOI [10.1145/176789.176792](https://www.doi.org/10.1145/176789.176792) [S: bibliographic only]. It is described as about learning personal-assistant agents that adapt to the user ([CACM July 1994 issue](https://cacm.acm.org/issue/july-1994)).
- Norman, "How might people interact with agents", in the same CACM issue ([issue page](https://cacm.acm.org/issue/july-1994)) [S: bibliographic only; content not verified].
- **Knowledge Navigator:** the brief says 1987, while Shneiderman calls it "Apple's 1988 video" ([debate PDF](https://www.cs.umd.edu/users/ben/papers/Shn-Maes-v4n6-1997.pdf)). The concept video is usually dated 1987. Treat the date as conflicting between sources.

### Inferences
- The debate's common ground matches ma's setting: agents act, and the person supervises through a predictable direct-manipulation surface. Assistance should explain "what the agent does and what its limitations are" (Maes) and leave responsibility clearly with the operator (Shneiderman).
- Shneiderman's "two levels" concession is a usable rule. Adaptivity may *rank or select* what is shown, but the visible layout and controls stay stable.

### Gaps
- Not researched in this session (no sources fetched):
  - Lieberman's Letizia (IJCAI 1995).
  - Microsoft Bob (1995) launch and retirement details beyond Shneiderman's remark.
  - Intelligent tutoring systems' help timing: Aleven & Koedinger's help-seeking and "help abuse" work in the Cognitive Tutor, and the Andes physics tutor (VanLehn et al. 2005).
  - Norman 1994's argument.

  These need primary sources before they are used.

## Other pre-LLM contextual help: tooltips, Autodesk learnability work, proactive cards, Smart Compose

### Takeaway
The most successful forms of contextual help put assistance on the user's own gesture or at negligible cost. ToolClips appear on a 400 ms hover and grow on request. Smart Compose shows inline grey text that is accepted with a key and ignored by simply typing on. CommunityCommands made recommendations the user consults. These are pull or near-zero-cost surfaces rather than interruptions.

### Cited Findings
**ToolClips** (Grossman & Fitzmaurice, CHI 2010) [V] ([PDF](https://research.autodesk.com/app/uploads/2023/03/toolclips-an-investigation-of.pdf_recbnW20cbxDanglq.pdf))
- ToolClips "augment traditional tooltips" with text and video. They "fade in when the cursor dwells over an associated visual user interface component for 400ms", start compact, and place themselves so that other icons are not hidden.
- Video and text expand only on click, into a movable, persistent window. A dwell is needed to activate a new clip, so the cursor can cross intermediate icons.
- Clips are 10–25 s, based on preliminary evaluations.
- Study 1 used 16 participants on Paint.NET: users "integrated ToolClip usage into the flow of their primary tasks". Tooltips were used on average 8.87 times per task.
- Study 2 used AutoCAD, 10 participants and 6 unfamiliar tasks. Completion was 10% with the commercial online help (3 of 30 tasks) and 70% with ToolClips (F1,9 = 25.1, p < .001), described as "7 times as many". The improvement held a week later, when tasks were "significantly faster".

**CommunityCommands** (Matejka, Li, Grossman, Fitzmaurice, UIST 2009) [S]
- Collaborative-filtering command recommendations inside AutoCAD.
- The TOCHI 2011 follow-up found that "unique commands issued significantly increased".
- It was deployed as a public plug-in, with more than 1,100 users over one year ([AI Magazine 2015 case study](https://aaai.org/ojs/index.php/aimagazine/article/view/2600); [Autodesk page](https://www-int.autodesk.com/research/publications/design-and-evaluation-of)).

**Ambient Help** (Matejka, Grossman, Fitzmaurice, CHI 2011, pp. 2751–2760) [S: bibliographic only] ([Autodesk PDF](https://research.autodesk.com/app/uploads/2023/03/ambient-help.pdf_recdxgDIEWhYal4JV.pdf), not read). Findings were not verified.

**Gmail Smart Compose** (Chen et al., KDD 2019; [arXiv:1906.00080](https://arxiv.org/abs/1906.00080)) [V from PDF text]
- Real-time suggestions as the user types. "The system requires the 90th percentile latency to be under 60ms", citing 0.1 s as the limit for feeling instantaneous.
- Suggestions are shown only when a length-normalised log-probability confidence passes a "triggering threshold based on a target triggering frequency/coverage".
- "Each week, the system saves users over one billion characters of typing". Gmail has more than 1.5 billion users.
- The paper text extracted here does not describe the Tab or ignore interaction itself. That the suggestion is accepted with Tab and dismissed by typing on is common knowledge but **not verified in this session**.

### Inferences
- Smart Compose's confidence threshold tuned to a *target coverage* is a production version of Lumière's p*. The cost of a wrong suggestion is made almost zero by letting the user ignore it simply by continuing to type, which lets the threshold be lower.
- ToolClips show a progressive-disclosure ladder (hover, then compact tip, then expanded media on click) that adds help without interrupting. That fits ma's preference for removing rather than adding.

### Gaps
- Not researched (no sources fetched):
  - Google Now cards (2012) and its proactive-assistance design and evaluation.
  - Cortana's proactivity (2014+).
  - Office "Tell Me" (Office 2016).
  - "Help in context" and tooltip research before 2009 (e.g. balloon help in Mac System 7, 1991; Farkas on embedded help).

  These should not be cited without sources.
