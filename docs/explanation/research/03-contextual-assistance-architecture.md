# What an app needs before it can assist in context

Design note, 2026-12-06. Builds on [02, contextual UI assistance](02-contextual-ui-assistance.md)
and [01, design ideas overlapping ma](01-design-ideas-overlapping-ma.md). It is a proposal for
discussion: nothing here is built yet.

Contextual assistance does not come out of the box with a web framework. Frameworks model state in
order to render it, and the DOM records what something looks like, not what it means. An assistant
needs to know what the person is looking at and trying to do, what it is allowed to say or do about
it, and when to speak. This note sets out the pieces, where each lives (ma, a separate assistance package
beside it, or the app), and what already exists in ma and in wicket's console.

Two kinds of assistance need the same foundations:

- **Help using the software**, the kind Microsoft's Lumière researched: noticing that someone is
  stuck or working inefficiently and offering an explanation, a tip, or the feature they were
  looking for. Nothing acts on the person's behalf.
- **Agents acting**: proposing or taking actions that the person previews, approves, steers or
  undoes.

Most of the hard parts are common to both: knowing the context, deciding when to speak, and having
somewhere to say it.

## The pieces

### 1. Context with meaning

Each view and component declares what it shows, in the app's own terms: the kind and id of what is
on screen, the exact values, what is selected or focused, and what is pending. "Run #4127, the
approval of image `4e1d 0c3a…`, changed since #4119" rather than a screenshot or a DOM dump. The
accessibility tree is the nearest thing browsers have, which is why browser agents read it, but it
describes controls, not meaning.

Components publish their context upward and a view combines it, so the context at any moment is
the path from the page to the focused part.

### 2. Events at task boundaries

Assistance should appear on events, not on time: something finished, failed, was refused,
submitted, came due, or was dismissed. Lumière's evidence that someone needs help was also made of
events: a pause after activity (not idleness), undo straight after a command, a dialog opened and
closed unused, the same refusal repeated, a long way round to something one command does,
searching back and forth.

Raw DOM events can't express these. Components emit them, in a common vocabulary:
`refused` (with the reason), `retried`, `opened-unused`, `undone`, `dwelt` (sustained attention on
one thing), `completed`, `failed`. The app adds its own: a run finished, an approval came due.

### 3. A map of what the app can do

Help has to name features: what a command is called, how to reach it (control, shortcut, menu),
what it needs first, which errors it can produce. Agents need the same map, typed, to propose
actions: each action's arguments, its consequence, whether it can be undone, and who may approve
it. Most web apps have no such registry; their features are event handlers spread through
components.

### 4. A model of the person

Lumière kept a persistent profile of what each user already knew, so help faded for what they had
mastered and appeared for what they had never touched. The profile stays with the person, is
visible and can be reset; being profiled without seeing it is what people object to.

### 5. A policy that decides whether to speak

Separate from whatever infers what the person wants (rules, a Bayesian model, a language model),
one layer decides whether anything is shown, and when:

- a threshold and a maximum frequency per kind of assistance, with one control for the person to
  turn it up or down (Lumière's "volume");
- a dismissal is one action and is remembered against the inputs that caused it, so the same thing
  doesn't come back until something material changes;
- queue by default, interrupt only for what is time-critical, and say which is which;
- save what isn't urgent for the next natural pause (Lumière's "backgrounder").

Without this layer the result is the Office Assistant, however good the inference is. With it, a
weak inference does little harm.

### 6. Places to say it

Assistance needs places designed into the components, not another layer floating over the page:
a line beside the field that keeps refusing, an explanation after sustained attention on a control,
a command search, a queue the person draws from. Components expose anchor points for these, and
the same layout rules apply as to everything else: nothing stacks on the tab bar or on another
overlay.

### 7. Source on every piece of text

Text carries where it came from: recorded by the system, said by the agent (or the help system),
or read from somewhere by the agent. Then each is shown in its voice (the machine voice for
recorded values, the authored voice for what someone or something said, always attributed) and
claims link to the evidence. Help text is attributed too: "wicket's docs", not a disembodied
voice.

### 8. Actions as typed commands

For agents: a proposal is a command the app can preview, check against permissions, execute,
record and, where possible, undo, with its consequence and reversibility declared. Never UI
automation around the app. For help: the same commands are what "do it for me" or "show me where"
point at.

### 9. Checkpoints and undo

Snapshots or inverse commands, with what undo cannot reach stated before acting.

### 10. A consent boundary

Which context may leave the page, per view, with redaction, and the security policy allowing only
the endpoints that receive it. Help that runs locally needs none of this; anything sent to a model
does.

### 11. Outcomes and tests

Measure whether assistance led to the task succeeding: time to decide, rework, reverted actions,
help followed by success. Not acceptance or open counts. Test with deterministic scenarios, so
assistance can be checked without a live model.

## Where each piece lives

ma is primarily a design system (Alex, 2026-12-06), so the line is: ma owns what something looks
like and how it behaves on screen; anything that decides what to say, or when, lives elsewhere.
That gives three layers.

**ma, the design system.** Parts, with no logic about assistance:

| ma | |
|---|---|
| Places | Anchor points in components, a help-line part beside a field, a queue part, laid out by the same rules as everything else (6). They don't know what fills them. |
| Rendering by source | A text part that renders `recorded`, `said` or `read` in the right voice, attributed, with a link to evidence (7). ma renders the source it is given; it never works one out. |
| States | "Needs you", "unknown" and "not done" as states with their own word and shape, beside ma's existing ones. |
| Component events | Each component documents the events it emits about itself, in one shared vocabulary (2): `ma-field`'s refusal, `Dwell`'s sustained attention, and so on. Emitting them is part of a component's API; collecting them is not ma's job. |

**The assistance package**, a second package in ma's repository with its own entry point, docs
and tests. ma never imports it and it never imports ma; the only contract between them is DOM
events, attributes and slots. It should not need Lit.

| Assistance package | |
|---|---|
| Context registry | Components and views publish context; a view reads the combined context (1). |
| Signal collector | Turns component and app events into signals at task boundaries (2). |
| Feature map schema | The shape of an app's map of features and commands (3). |
| Person model | The optional, local, visible profile of what the person already knows (4). |
| Policy controller | Thresholds, frequency caps, remembered dismissals, queue or interrupt, the backgrounder, one person-facing control (5). The app supplies the rules. |
| Consent helpers | Marking which context may leave the page, with redaction (10). |

**The app** provides what only it knows: what its views mean (its context), its own events, its
feature and command map and help content, its inference, its typed commands and undo (8, 9), and
what context may leave the page.

The dependency rule that keeps ma a design system: the app uses ma and the assistance package;
they never use each other.

## What exists already

In ma:

- `ma-field` emits a composed `ma-refused` event with the reason: the first signal (2).
- The `Dwell` controller emits `ma-inside` on sustained, still attention: the basis of `dwelt` and
  of explanation on sustained attention (6).
- The three voices: the rendering half of source (7).

In wicket's console:

- A typed, previewed, audited action layer: `/api/action/begin` returns the action, `describe()`
  puts it in wicket's words, the passkey signs exactly that, then `finish` (8).
- Activity's "why?" (`/api/explain`): an explanation tied to one record, asked for, not pushed.
- The audit stream: the app's own events (2), for the operator's actions and the agents'.

Missing everywhere: the context registry (1), the feature map as data (3), a person model (4), the
policy layer (5), places in ma's components (6), and source on every piece of text (7).

## A first slice

The smallest piece that exercises the whole path, with no model involved:

1. `ma-field` keeps emitting `ma-refused`; the assistance package's policy controller counts refusals per field.
2. On the second identical refusal, the policy fills ma's help-line part beside the field with one line: the field's help
   from the app's feature map ("Branch names allow letters, digits, `.`, `-`, `_` and `/`", with
   where the rule comes from).
3. Dismissing it is one action and is remembered until the field's rule or the input changes.

Then the same path for an agent: on an approval, the context controller supplies the last approval
of the same kind, and the policy shows the one value that changed (exploration demo H1), queued in
the approval rather than interrupting.

## Open questions

- Whether the context registry uses the context protocol Lit popularised (scoped to a subtree, plain DOM events, so no Lit needed) or a page-level registry (simpler, global).
- The assistance package's name.
- How much of the person model is worth keeping at all, given the privacy cost.
- Whether help content belongs in ma's docs format (Markdown keyed by feature) or in the app.
- Emerging standards for sites to expose their actions to in-browser agents, and on-device model
  APIs in browsers, cover parts of (8) and the inference; none covers (1), (2), (5) or (6).
