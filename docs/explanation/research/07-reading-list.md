# A reading list for ma's design philosophy

Research note, 2026-12-13: the books, essays and studies behind ma's ideas, grouped by the outcome or
principle each one underpins ([outcomes](../outcomes.md), [foundation](../foundation.md),
[motion](../motion.md), [voices and colour](../voices-and-colour.md)). Each entry says what to read in it
and what ma takes from it, or where ma departs from it. Sources marked **(01)** were checked in
[research note 01](01-design-ideas-overlapping-ma.md), whose notes quote them and link copies; the rest
are standard books and papers, listed by author, title and year.

## Start here

Six readings that cover most of ma, in the order to read them:

1. Mark Weiser and John Seely Brown, *Designing Calm Technology* (Xerox PARC, 1995). Short. The idea
   behind "glance in, act and leave": information that moves from the periphery to the centre of
   attention and back. **(01)**
2. Josef Müller-Brockmann, *Grid Systems in Graphic Design* (1981). The grid as a way of placing things by
   objective criteria, and the source of ma's one grid and its two left edges. **(01)**
3. Kenya Hara, *White* (Lars Müller, 2010). Emptiness as a receptacle rather than an absence: the closest
   statement of what *ma* (間) means for a screen. **(01)** for his "emptiness is a creative receptacle".
4. Edward Tufte, *The Visual Display of Quantitative Information* (1983), chapters on data-ink and
   chartjunk. Behind "nothing is there for its own sake" and the machine voice; read with its critics
   (below). **(01)**
5. Lyn Bartram, Colin Ware and Tom Calvert, "Moticons: detection, distraction and task" (*International
   Journal of Human-Computer Studies*, 2003). The measured case for motion only on events, and for
   travelling motion being the most distracting kind. **(01)**
6. Bill Hollifield, Dana Oliver, Ian Nimmo and Eddie Habibi, *The High Performance HMI Handbook* (2008),
   with the ANSI/ISA-101.01-2015 standard it fed. Grey displays where only problems carry colour: the
   nearest precedent for ma's colour by role. **(01)** for ISA-101 and the ASM Consortium papers.

## Space is part of the message: *ma*, emptiness, restraint

- Arata Isozaki, *MA: Space-Time in Japan* (exhibition and catalogue, Paris 1978, New York 1979). Where
  the word comes from as a design idea: the interval between things, in space and in time. **(01)**
- Kenya Hara, *Designing Design* (Lars Müller, 2007). Emptiness distinguished from simplicity and
  minimalism; the design side of *White*.
- Jun'ichirō Tanizaki, *In Praise of Shadows* (1933). Dimness and what it does to attention: the feeling
  behind ma's dimming what you leave rather than darkening it.
- Dieter Rams, "Ten principles for good design". No. 10, "less, but better", is ma's "remove before
  adding" almost word for word; no. 5, unobtrusive, is its restraint. **(01)**
- Christopher Alexander, *The Nature of Order*, book 1, *The Phenomenon of Life* (2002). "Levels of scale"
  and "the void": a calm empty centre among smaller centres, which is how ma treats the one thing that
  matters on a page. **(01)**

## One grid, one baseline, one scale

- Karl Gerstner, *Designing Programmes* (1964). Design as a programme of rules rather than a fixed
  layout: the idea behind ma's tokens, where a configuration is not a finding.
- Robert Bringhurst, *The Elements of Typographic Style* (1992), chapters 2 ("Rhythm and Proportion")
  and 8 ("Shaping the Page"). Vertical rhythm, measure, and scales built from ratios: where ma's
  half-baseline unit and its geometric type scale come from.
- Le Corbusier, *The Modulor* (1950). One proportional system for every size, and a warning: he often
  couldn't apply it. **(01)**
- Tim Brown, "More Meaningful Typography" (*A List Apart*, 2011). The modular scale brought to the web:
  sizes from one unit and one ratio, as ma's `--ma-ratio` does. **(01)**
- Jan Tschichold, *The New Typography* (1928). Asymmetric, functional typography; the root of ma's
  section edge and reading edge, and of breaking the grid only for the thing to see.

## Attention lands on the one thing first

- Anne Treisman and Garry Gelade, "A feature-integration theory of attention" (*Cognitive Psychology*,
  1980). Why one strong mark among quiet ones is found at once, and five are not. **(01)**
- Christopher Healey and James Enns, "Attention and visual memory in visualization and computer graphics"
  (*IEEE TVCG*, 2012). A survey of preattentive features and their limits, for choosing what makes the
  one thing stand out. **(01)**
- Colin Ware, *Information Visualization: Perception for Design* (4th edition, 2020), chapters on
  preattentive processing and colour. The working handbook for the same questions.
- Jennifer Mankoff and others, "Heuristic evaluation of ambient displays" (CHI 2003), and Tara Matthews's
  glanceability work (Berkeley, 2006 and 2007). What a display read at a glance must do. **(01)**
- Piotr Adamczyk and Brian Bailey, "If not now, when?" (CHI 2004), and Shamsi Iqbal and Brian Bailey
  (CHI 2005). Interruptions cost least at task boundaries: behind ma's motion and assistance timing.
  **(01)**

## They always know where they are: places and rooms

- Kevin Lynch, *The Image of the City* (1960). Paths, edges, districts, nodes and landmarks: how people
  keep a map of where they are. Behind "going deeper feels like going deeper, coming back feels like
  coming back".
- Christopher Alexander, Sara Ishikawa and Murray Silverstein, *A Pattern Language* (1977). Rooms,
  thresholds and the sequence of spaces; read for the corridor and the room ma's page transitions borrow.

## They see what the machine says: the machine voice

- Edward Tufte, *Envisioning Information* (1990), "Micro/Macro Readings" and "Layering and Separation".
  Exact values shown plainly, structure visible, layers kept apart.
- Scott Bateman and others, "Useful junk? The effects of visual embellishment on comprehension and
  memorability of charts" (CHI 2010), with Andrew Gelman's and Stephen Few's critiques. The best argument
  against pure restraint, and why ma keeps one organic moment rather than none. **(01)**
- Jacques Bertin, *Semiology of Graphics* (1967). The visual variables, and which ones carry order or
  category: the basis for "a word and a shape, never colour alone". **(01)**
- Bret Victor, "Magic Ink: Information Software and the Graphical Interface" (2006). Information software
  should show, not ask; interaction is the last resort. **(01)**

## Colour by role, never alone

- Josef Albers, *Interaction of Color* (1963). Colour changes with what surrounds it: why ma checks
  contrast as a matrix of every text role on every surface, not colour by colour.
- ASM Consortium, "Why gray backgrounds for DCS operating displays" (2011), and Control.com, "Going Gray".
  The industrial reasoning for quiet displays where colour means a problem. **(01)**
- W3C, WCAG 2.2, success criterion 1.4.1 (Use of Color) and 1.4.3 (Contrast). The floor ma never waives.

## Motion only on events, and it means something

- Bay-Wei Chang and David Ungar, "Animation: from cartoons to the user interface" (UIST 1993). Solidity,
  exaggeration and reinforcement from animation, applied to interfaces: the root of motion that means
  something. **(01)**
- Frank Thomas and Ollie Johnston, *The Illusion of Life: Disney Animation* (1981), the twelve principles.
  Anticipation, follow-through and slow-in/slow-out: what "settle", "jolt once" and "come together"
  borrow.
- Barbara Tversky, Julie Morrison and Mireille Bétrancourt, "Animation: can it facilitate?"
  (*International Journal of Human-Computer Studies*, 2002). Animation often doesn't help understanding;
  the case for using it sparingly. **(01)**
- Jeffrey Heer and George Robertson, "Animated transitions in statistical data graphics" (*IEEE TVCG*,
  2007). When a transition helps people follow a change. **(01)**
- Arnold Wilkins, *Visual Stress* (1995). Pattern glare from stripes near 3 cycles per degree: the
  evidence against ma's moiré and moving fields, and why the research supports only a small, low-contrast,
  event-bound version. **(01)**

## It feels made by people, but only just: the organic moment

- Leonard Koren, *Wabi-Sabi for Artists, Designers, Poets & Philosophers* (1994). Imperfection,
  impermanence and incompleteness as values: one touch of the hand in an exact screen.
- The ensō, the Zen circle drawn in one brushstroke. A single unrepeatable mark that shows a person was
  there; see ma's [pen and ink note](05-pen-and-ink/art-perception.md) for museum sources.
- Jo Wood, Petra Isenberg, Tobias Isenberg, Jason Dykes, Nadia Boukhelifa and Aidan Slingsby, "Sketchy
  rendering for information visualization" (*IEEE TVCG*, 2012). How a hand-drawn look changes what
  people read into a chart and how they engage with it: the closest study of a sketchy mark as
  information, not decoration.
- Don Norman, *Emotional Design* (2004). Attractive things are perceived as working better; why warmth is
  allowed at all. **(01)**

## It feels part of something larger

- Arata Isozaki and Kenya Hara again, on the interval that runs beyond the frame; and Alexander's
  *Nature of Order* on boundaries that belong to more than one centre. Behind ma's edges that cut patterns
  off rather than fill their box.
- The flexible identities in [research note 01](01-design-ideas-overlapping-ma/generative-identity.md)
  (MIT Media Lab, Casa da Música, Visit Nordkyn): systems whose every instance is a glimpse of one larger
  pattern.

## Arguments against ma

Read these to keep ma honest:

- Bateman and others (above): embellishment can aid memory.
- Tversky and others (above): animation rarely teaches; ma's motion must earn its place.
- Wilkins (above): moving periodic patterns cause discomfort.
- The ASM Consortium's later papers on high-performance HMI failure modes **(01)**: quiet displays can make
  real problems too quiet.
- The Cornell INFO 3312 critique of Tufte **(01)**: many of his rules lack empirical evidence; treat them
  as craft, not science.
