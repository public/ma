# Voices, colour and shape

How does a screen built on ma tell a person who wrote something, what needs them, and what state
things are in, without decoration? This page explains ma's three voices, its colour roles, the
shapes that carry state, why content sits in ruled sections rather than boxes, and the one organic
moment a page allows.

## Three voices

ma uses three type voices, each for a different source of words. They are tokens, so an app can set
them to any fonts it likes; what stays fixed is what each voice is for.

- **The authored voice** (`--ma-serif`) is for what a person or an agent wrote: a reading
  headline, a quote, someone's reason for a change, the message on a commit.
- **The interface voice** (`--ma-sans`) is for the interface itself: labels, buttons, navigation,
  the words ma or the app uses to describe things.
- **The machine voice** (`--ma-mono`) is for what the machine reports: ids, hashes, timings,
  counts, the exact request that was made.

The reason is trust. ma is meant for screens where a person relies on a machine with real
decisions. They need to know, at a glance, whether a sentence is the system's own summary, a
colleague's words, or the exact value the machine holds. A friendly paraphrase of a value ("a recent
commit", "a few jobs failed") is pleasant to read but hides the thing they may need to
check. Setting machine values in their own voice, exactly as reported, makes the real value easy to
find and hard to confuse with prose. In the facts list, for instance, values are in the interface
voice unless marked `.ma-exact`, which switches that one value to the machine voice because it is
reported exactly.

The alternative, one typeface with weights and sizes for hierarchy, is simpler and common. It can
show what is important, but not where words came from. ma's three voices are not a hierarchy:
a quiet authored quote and a prominent machine id are both correct.

Counts are a small case of the same idea. ma puts a count after its word, in the machine voice
("Runners 1"), rather than in a coloured badge. A badge competes for attention whether or not the
number matters; a number in the machine voice is there to be read when wanted.

## Colour by role

ma has three colour roles, and each means one thing wherever it appears:

- **Colour A** (`--ma-a`): needs you, or a problem.
- **Colour B** (`--ma-b`): information, or something settled.
- **Live** (`--ma-live`): running, still happening, or wider than was asked for.

The values are tokens. ma ships two example pairs to show the roles are swappable, and an app can
use any colours it likes; what a reviewer checks is that each colour is used for its role. A colour
A button for an ordinary action, or colour B on something that needs attention, is a fault whatever
the palette.

Restricting colour to roles is a trade-off. It rules out colour as branding inside the interface
and rules out colour-coding categories (one colour per team, per service). In return, colour
becomes a signal: when colour A appears, something needs the person. If colour were also used for
decoration or categories, they would have to read every coloured thing to find out whether it
mattered. Note that refusing or removing is an ordinary choice in ma, not a problem: no button
takes colour A just because it deletes something.

Each role has a text form (`--ma-a-text`, `--ma-b-text`, `--ma-live-text`) that follows the
theme, because a colour that works as a fill on a light page is often too light, or too dark, to
read as text. Text always uses the `-text` forms; ma's own parts also use them for thin marks such
as a failure's marker and a progress rule.

## Never colour alone: a word and a shape

Every colour comes with a word, and every state with a shape. This matters for people who do not
see the colours as intended, but it also makes states readable at small sizes, in a screenshot, on
a projector, or after an app changes its palette. ma's shapes each mean one thing:

- **Squircle**: you can act on this. Buttons, checkboxes and filters use it, and so does a state
  that waits on the person (`needs-you`, in colour A).
- **Circle**: settled. A passed run, a finished state. An empty ring has not settled yet (queued);
  a dimmed ring crossed through never will (skipped: it never ran).
- **Triangle**: a problem. A failure, a risk.
- **Arc**: still happening. It turns while something runs, and stops when it finishes.

`<ma-status>` draws these, with the shape carrying the meaning and colour repeating it. Something
that never ran is not a problem, so it takes no problem colour: it is dimmed, as context is. Chips
carry a word and one of these shapes beside it, so a state or a risk is never shown by colour
alone.

A related failure is colouring a whole sentence by its state. Every coloured line then competes for
attention, and the sentence becomes harder to read. The colour goes on a shape and a word; the
sentence stays in the ordinary text colour.

## The contrast floor

Text must have at least 4.5:1 contrast against what it sits on, including tinted backgrounds, or a
higher floor if the app states one. This is a floor rule: it is never waived, whatever else a
screen does well. It is the main reason colour roles have separate text forms, and it is why a
review computes contrast as a table of every text role against every surface it appears on, from
the resolved colours, rather than judging it by eye. A tint that looks gentle can quietly push
secondary text under the floor.

## No islands: ruled sections

Content in ma sits on the page in ruled sections, not in floating rounded boxes with shadows. A
card in ma (`.ma-card`) is a section with a rule above it. Only a panel inside a section, or
something genuinely over the page such as a sheet, gets a surface of its own.

The usual alternative, a grid of raised cards, makes every piece of content look equally important
and equally separate, and the borders, radii and shadows are marks that tell the person nothing. It
also tends to bring its own spacing and edges, which break the grid. Ruled sections keep content on
the page's columns and rhythm, so the structure is visible and nothing needs a box to look
organised.

For sections, only problems are tinted. A routine section is plain; a section that holds a
problem is tinted with colour A. If every section were tinted by type, the tint would stop marking
anything. ma's cards, callouts and banners also accept quieter info and live tones, for the cases
that call for them, but the default for a page's sections is plain, and routine content is never
tinted.

## The one organic moment

The structure of an ma screen is exact: the grid, flat colour, the machine voice, squircles. Into
that, a page allows one organic touch: a band of grain behind a headline (`<ma-headline organic>`),
uneven colour coverage (`<ma-mix organic>`), or a hand-drawn highlighter stroke (`<ma-mark>`). It
goes once per page, at the thing that matters most.

The reason is that a screen made only of exact parts can feel indifferent, while a screen with
many soft touches stops meaning anything by them and becomes decoration. One touch, framed by an
otherwise precise screen, makes the page feel made by people and points at the thing it marks.

"Once per page" is a reflex rule, not a floor: it can be broken with a reason specific to the page
(see [outcomes](outcomes.md#floor-and-reflex)). `<ma-row mark>` keeps to it: it draws one row's
progress by hand, on the row's rule where every other row's progress is, and it is meant for one
row at a time, the run a person is waiting on. Drawn on every running row, it would stop pointing
at anything.

## Colour layers, only on display type

`<ma-mix>` sets display type as two colour layers that combine where they overlap; ma's principles
call this overprint. Settled, the layers coincide and read as one mixed colour; unsettled, they sit
slightly apart, which is how ma shows a draft or an unsaved edit (see
[motion](motion.md#settle-and-converge)).

This effect is only for display sizes, on light surfaces. Split or offset layers on small text do
not read as "unsettled"; they read as broken rendering, and they make the text harder to read. On
dark surfaces `<ma-mix>` shows plain text instead, because the way the layers combine does not work
there. Small text is always solid.

## Where to go next

- [Motion](motion.md): how state changes move, and why they are rare.
- [What belongs in ma](what-belongs-in-ma.md): which parts are ma's, and which are the app's.
- [Tokens](../reference/tokens.md): the voice, colour and surface tokens and their defaults.
- [Components](../reference/components.md) and [CSS](../reference/css.md): `<ma-status>`,
  `<ma-mix>`, `<ma-mark>`, chips, cards and callouts.
