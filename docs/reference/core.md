# Core

This page lists the modules in `ma/core/`: `define()`, `SettleController`, `Dwell` and
`DwellController`, rooms, the shared `base` style, the noise mask, the event-time helpers and the stroke engine. Each entry gives the
TypeScript signature, parameters, return value, side effects and an example. Components use these
modules, and an app's own components can use them too.

| Import path | Exports |
| --- | --- |
| `ma/core/define.js` | `define` |
| `ma/core/settle.js` | `SettleController`, `SettleHost` (type) |
| `ma/core/dwell.js` | `Dwell`, `DwellController`, `Timers`, `DwellOptions`, `DwellHost`, `DwellControllerOptions` (types) |
| `ma/core/rooms.js` | `transition`, `doorFor`, `lend`, `directionFrom`, `follow`, `followed`, `through`, `trail`, `Direction` (type) |
| `ma/core/shared.js` | `base` |
| `ma/core/noise.js` | `coverage` |
| `ma/core/events.js` | `timeOf`, `spanOf`, `given`, `TimedEvent` (type) |
| `ma/core/hand.js` | `mark`, `trace`, `handOf`, `fromPath`, `pressures`, `ink`, `tickWidth`, `hash`, `prng`, `erf`, `MIN_WIDTH`, and the types `Shape`, `Box`, `Fit`, `Lognormal`, `Sample`, `Trace`, `Hand`, `PathPoint`, `InkOptions` |

## define

```ts
function define<T extends CustomElementConstructor>(
  tag: string,
  cls: T,
  registry: CustomElementRegistry = customElements,
): T;
```

Registers `cls` under `tag` in `registry`, unless `registry.get(tag)` already returns a class, in
which case it does nothing. A taken tag keeps its first class.

| Parameter | Meaning |
| --- | --- |
| `tag` | The custom element name. |
| `cls` | The element class. |
| `registry` | The registry to define into. Defaults to the global `customElements`; pass a scoped registry to register there. |

Returns `cls`. Every `ma/elements/*` entry point calls `define()` with its default tag.

```js
import { MaButton } from 'ma/components/ma-button.js';
import { define } from 'ma/core/define.js';
import { css } from 'lit';

class LoudButton extends MaButton {
  static styles = [...MaButton.styles, css`button { text-transform: uppercase; }`];
}
define('my-loud-button', LoudButton);
```

See [Extend a component](../how-to/extend-a-component.md).

## SettleController

```ts
type SettleHost = ReactiveControllerHost & HTMLElement;

class SettleController implements ReactiveController {
  host: SettleHost;
  apart: string;
  settled: boolean;
  constructor(host: SettleHost, options?: { apart?: string });
  hostConnected(): void;
  unsettle(): void;
  settle(): void;
  jolt(): void;
}
```

A Lit reactive controller that holds whether its host is settled, and writes that state to the
host as an attribute and a custom property. The host's own styles decide what the state looks like,
typically by reading `--ma-off` and transitioning with `--ma-settle`. See
[Motion](../explanation/motion.md).

### Constructor

| Parameter | Meaning |
| --- | --- |
| `host` | A Lit element. The controller adds itself with `host.addController()`. |
| `options.apart` | The `--ma-off` value while unsettled. Default `'3px'`. |

### Members

| Member | Effect |
| --- | --- |
| `settled` | `true` when settled. Set on connect, from whether the host has `data-unsettled`. |
| `hostConnected()` | Called by Lit. Sets `settled` to `!host.hasAttribute('data-unsettled')`. |
| `unsettle()` | Sets `settled = false`, adds `data-unsettled` to the host, sets the host's inline `--ma-off` to `apart`. |
| `settle()` | Sets `settled = true`, removes `data-unsettled`, sets the host's inline `--ma-off` to `0px`. |
| `jolt()` | Removes `data-jolt`, forces a reflow, adds `data-jolt` again, and removes it on the host's next `animationend`. It does not change `settled` or `--ma-off`; the host's styles animate `[data-jolt]`. |

None of the methods request a Lit update.

### Example

```js
import { LitElement, css } from 'lit';
import { SettleController } from 'ma/core/settle.js';
import { base } from 'ma/core/shared.js';

class Draft extends LitElement {
  static styles = [base, css`
    :host { display: block; translate: var(--ma-off, 0px) 0; transition: translate var(--ma-t3) var(--ma-settle); }
  `];
  settle = new SettleController(this, { apart: '4px' });
}

draft.settle.unsettle();   // data-unsettled, --ma-off: 4px
draft.settle.settle();     // --ma-off: 0px
```

## Dwell

```ts
interface Timers {
  setTimeout(handler: () => void, ms: number): number;
  clearTimeout(id: number | null | undefined): void;
}

interface DwellOptions {
  dwell?: number;
  leave?: number;
  cursor?: boolean;
  onChange?: (inside: boolean) => void;
  timers?: Timers;
}

class Dwell {
  dwell: number;
  leave: number;
  onChange: (inside: boolean) => void;
  timers: Timers;
  centred: boolean;
  over: boolean;
  inside: boolean;
  t: number | null;
  constructor(options?: DwellOptions);
  get ready(): boolean;
  update(): void;
  setCentred(v: boolean): void;
  setOver(v: boolean): void;
  scrolled(): void;
}
```

The state machine behind `DwellController`, with no DOM access. It is inside once it has been
`ready` (centred and, where there is a cursor, the cursor over it) for `dwell` milliseconds with no
scroll; it leaves once it has not been `ready` for `leave` milliseconds.

### Options

| Option | Default | Meaning |
| --- | --- | --- |
| `dwell` | `500` | Milliseconds of being ready before going inside. |
| `leave` | `300` | Milliseconds of not being ready before leaving. |
| `cursor` | `true` | Whether the cursor must be over the target. With `false`, `over` starts `true`. |
| `onChange` | no-op | Called with the new `inside` value each time it changes. |
| `timers` | `globalThis` | The `setTimeout` and `clearTimeout` to use; pass fake timers in tests. |

### Members

| Member | Effect |
| --- | --- |
| `ready` | `centred && over`. |
| `update()` | When ready and not inside, arms a `dwell` timer to go inside. When not ready and inside, arms a `leave` timer to leave. When not ready and not inside, clears the pending timer. When ready and inside, does nothing. A timer changes `inside` only if `ready` still matches its target when it fires. |
| `setCentred(v)` | Sets `centred`, then `update()`. |
| `setOver(v)` | Sets `over`, then `update()`. |
| `scrolled()` | When ready and not inside, restarts the `dwell` timer. |
| `centred`, `over`, `inside`, `t` | Current inputs, output, and pending timer id. |

### Example

```js
import { Dwell } from 'ma/core/dwell.js';

const d = new Dwell({ dwell: 500, leave: 300, cursor: false, onChange: inside => console.log(inside) });
d.setCentred(true);   // logs true after 500 ms, unless scrolled() restarts the wait
d.setCentred(false);  // logs false after 300 ms, unless it is centred again first
```

## DwellController

```ts
type DwellHost = ReactiveControllerHost & HTMLElement;

interface DwellControllerOptions {
  target?: () => Element;
  rootMargin?: string;
}

class DwellController implements ReactiveController {
  host: DwellHost;
  target: () => Element;
  rootMargin: string;
  state: Dwell;
  io: IntersectionObserver;
  enter: () => void;    // pointerenter listener: state.setOver(true)
  exit: () => void;     // pointerleave listener: state.setOver(false)
  scroll: () => void;   // window scroll listener: state.scrolled()
  constructor(host: DwellHost, options?: DwellControllerOptions);
  hostConnected(): void;
  hostDisconnected(): void;
}
```

A Lit reactive controller that connects a `Dwell` to the page.

### Constructor

| Parameter | Default | Meaning |
| --- | --- | --- |
| `host` | none | A Lit element. The controller adds itself with `host.addController()`. |
| `options.target` | `() => host` | The element watched for position and cursor. |
| `options.rootMargin` | `'-40% 0px -40% 0px'` | `IntersectionObserver` root margin: by default the target counts as centred while it crosses the middle fifth of the viewport. |

### On connect

- Reads `--ma-dwell` and `--ma-leave` from the target's computed style (values in `ms` or `s`;
  otherwise 500 and 300).
- Sets `cursor` from `matchMedia('(hover: hover) and (pointer: fine)')`.
- Creates `state`, a new `Dwell` with those values.
- Observes the target with an `IntersectionObserver` that calls `state.setCentred()`.
- With a cursor, listens for `pointerenter` and `pointerleave` on the target (`state.setOver()`).
- Listens for `scroll` on `window` (passive) and calls `state.scrolled()`.

On disconnect it disconnects the observer and removes the listeners.

### Effects on the host

| Effect | When |
| --- | --- |
| `data-inside` attribute toggled | Each time `inside` changes. |
| `ma-inside` event, `detail: { inside: boolean }`, bubbles, composed | Each time `inside` changes. |

### Example

```js
import { LitElement, html } from 'lit';
import { DwellController } from 'ma/core/dwell.js';

class Panel extends LitElement {
  dwell = new DwellController(this);
  render() { return html`<slot></slot>`; }
}
// CSS: x-panel[data-inside] { ... }
panel.addEventListener('ma-inside', e => console.log(e.detail.inside));
```

## rooms

`ma/core/rooms.js` moves between pages with view transitions, in the direction given by page depth,
and gives a door's label the view transition name of the next page's title, so the label moves into the title's place. Pair it with `ma/styles/rooms.css` (see
[CSS](./css.md#rooms)), which defines the animations. Browsers without view transitions navigate
without them. See [Move between pages](../how-to/move-between-pages.md).

### Data attributes

| Attribute | On | Meaning |
| --- | --- | --- |
| `data-ma-depth="<n>"` | `<html>` | The page's depth, a number. Missing means `0`. |
| `data-ma-title` | one element | The page's title. It takes the view transition name `ma-title` only in a navigation that starts from, or returns to, a door. |
| `data-ma-door` | any element with `href` | A door: an `<a>` or an `ma-row`. Matched to a URL by pathname and search. |
| `data-ma-door-label` | inside a door | The part of the door that becomes the next page's title. Without one, the door element itself. |
| `data-ma-corridor` | any element | Read by `rooms.css`, not by the script: named `ma-corridor`, it does not animate. |
| `data-ma-door-from` | `<html>` | Written by the script after a navigation that started from a door: the pathname and search of the page the navigation came from. |
| `data-ma-follow="<key>"` | any item | Something you can follow. Give the same key to the same thing at every depth: a failed run in the list, the job where it failed, the line of its log that says why. |
| `data-ma-followed` | one item | Written by the script on the item with the key you followed (see [follow](#follow)). `rooms.css` draws the marker beside it. |
| `aria-current="true"` | the followed item | Written by the script with `data-ma-followed`, unless the item already has an `aria-current`; taken away again when the marker moves on. |

### Direction

```ts
type Direction = 'deeper' | 'back' | 'across';
function directionFrom(from: number, to: number): Direction;
```

Returns `'deeper'` when `to > from`, `'back'` when `to < from`, and `'across'` when they are equal.
Across documents, `from` is the depth of the page left and `to` the depth of the page arriving; the
result is added to the view transition's types. `transition()` does not compute a direction: the
caller passes it as `type`.

### Following

Going deeper from an item, a marker in the margin moves to the same thing in the next view, and
back to the item you went through when you return. The script keeps a trail: for each depth, the
key of the item you went through there. An item is gone through by a primary click, or Enter, on a
link inside it (an `<a href>`, a door, an element with `role="link"`, or the item itself, such as
an `<ma-row href>`): its key is stored for the current depth, the trail below that depth is
forgotten, and the item is marked at once, so the marker starts from it when the room changes.
Clicks with a modifier key or another button are ignored. Going back (the back button, a trail
link outside any item) leaves the trail as it is.

In each view, the marker goes to the first item whose key is, in order: the key you went through
at this depth (you are coming back), then the keys you went through at shallower depths, nearest
first (you are going deeper, and the view has the same thing). With no match there is no marker.
The trail is kept in `sessionStorage` under `ma-follow`, so it lasts for the tab's session and
across documents.

Keyboard focus follows: when the navigation was made by keyboard, the followed item is focused when
it is marked (or its first focusable descendant; an item that cannot take focus gets
`tabindex="-1"`, so no tab stop is added). After a pointer navigation focus is not moved. The
module listens for `keydown`, `pointerdown` and `click` on `window` in the capture phase, and
uses one more `sessionStorage` key, `ma-follow-keyed`, to carry a keyboard navigation to the next
document.

Items inside a shadow root are not seen by the automatic calls, which look in `document`: keep
followable items in light DOM, or call `follow(root)` with the shadow root (see
[CSS: the follow marker](css.md#the-follow-marker)).

### follow

```ts
function follow(root: ParentNode = document, at: number = depth()): HTMLElement | null;
```

Marks the item in `root` that the view at depth `at` shows as followed: sets `data-ma-followed` and
`aria-current="true"` on it, takes them off any other item in `root`, and returns it, or `null`
when no item matches (any marks are then taken off). At most one item is marked. If the page was
reached by keyboard and nothing has been focused since, it focuses the item. The module calls it on
import, on `DOMContentLoaded`, on `pagereveal`, on a page restored from the back-forward cache, and
in `transition()`. Call it yourself after a view draws its items outside those moments.

```js
import { follow } from 'ma/core/rooms.js';
renderJobs(run);   // your own rendering
follow();
```

### followed

```ts
function followed(at: number = depth()): string[];
```

The keys a view at depth `at` looks for, in the order `follow()` tries them.

### through

```ts
function through(item: Element | string, at: number = depth()): string | null;
```

Records going through `item` at depth `at`: its key (the `data-ma-follow` of the item or its
nearest ancestor with one, or the string itself) is stored at `at`, and the trail below `at` is
dropped. Returns the key, or `null` (recording nothing) when the element has no key. The module
calls it on clicks; call it when your app moves deeper some other way.

### trail

```ts
function trail(): (string | null)[];
```

The stored trail: index `n` is the key gone through at depth `n`, or `null`.

### transition

```ts
function transition(
  update: () => unknown,
  options?: { type?: string; door?: HTMLElement },
): Promise<void>;
```

Runs `update` inside a same-document view transition, for single-page apps.

| Parameter | Default | Meaning |
| --- | --- | --- |
| `update` | none | Changes the page. It is awaited, so it may return a promise that resolves once the DOM has changed. |
| `options.type` | `'across'` | The view transition type: `'deeper'`, `'back'`, `'across'` or any other string `rooms.css` or the app styles. |
| `options.door` | none | A door element. It is lent the title's name (`lend()`) for the old snapshot; the name is given back before `update` runs. |

After `update` it marks the followed item (`follow()`); when `update` left `data-ma-depth` as it
was, a `'deeper'` transition raises it by one and a `'back'` transition lowers it by one (not
below `0`), so the trail matches the view. If the transition was started by keyboard, the followed
item is focused once it has finished.

Returns a promise that resolves when the transition has finished. A failed or skipped transition
does not reject. Without `document.startViewTransition`, it awaits `update()` and returns.

```js
import { transition, doorFor } from 'ma/core/rooms.js';

link.addEventListener('click', async e => {
  e.preventDefault();
  await transition(() => showRun(7), { type: 'deeper', door: doorFor('run.html?id=7') });
});
```

### doorFor

```ts
function doorFor(url: string, root: ParentNode = document): HTMLElement | null;
```

Returns the first `[data-ma-door][href]` in `root` whose `href` has the same pathname and search as
`url` (both resolved against `location.href`): its `[data-ma-door-label]` if it has one, else the
door itself. Returns `null` when there is no match.

### lend

```ts
function lend(door: HTMLElement, root: ParentNode = document): () => void;
```

Sets the `[data-ma-title]` element's `view-transition-name` to `none` and the door's to `ma-title`.
Returns a function that clears both inline names.

```js
const giveBack = lend(doorFor('run.html?id=7'));
// ... take the snapshot ...
giveBack();
```

### Cross-document behaviour

Importing the module installs `pageswap` and `pagereveal` listeners on `window` when the browser
supports `onpagereveal`. It dispatches no events of its own. It uses two `sessionStorage` keys,
`ma-depth` and `ma-door`.

| Event | What the module does |
| --- | --- |
| `pageswap` (page left) | Stores the page's depth in `ma-depth`. If the destination URL has a door on this page, lends it the title name and stores `ma-door = in`. Otherwise, if the destination is the page recorded in `data-ma-door-from`, names this page's title `ma-title` and stores `ma-door = out`. |
| `pagereveal` (page arriving) | Marks the followed item (`follow()`). Adds `directionFrom(stored depth, this depth)` to the transition's types (with no stored depth, `across`). When `ma-door` is `in` (the navigation started from a door): sets `data-ma-door-from` on `<html>` to the previous page's pathname and search, and names this page's title `ma-title`. When `ma-door` is `out` (navigating back to the page that holds the door): lends the name to the door whose `href` matches the previous page. Clears the names when the transition finishes. |

Between pages with no door involved, no element is named `ma-title`, so titles do not morph.

## base

```ts
const base: CSSResult;   // from ma/core/shared.js
```

A Lit `css` fragment for a component's `static styles`:

| Rule | Effect |
| --- | --- |
| `:host { box-sizing: border-box }` and `*, *::before, *::after { box-sizing: inherit }` | Border-box sizing in the shadow root. |
| `.sq` | Squircle corners: `border-radius: var(--ma-r3)` with `corner-shape: squircle`; `var(--ma-r1)` radius where `corner-shape` is not supported. Marks something you can act on. |
| `:focus-visible` | `2px` outline in `--ma-focus`, offset `3px`. |

`ma-button` and `ma-field` start from it.

```js
import { LitElement, css } from 'lit';
import { base } from 'ma/core/shared.js';

class Chip extends LitElement {
  static styles = [base, css`:host { display: inline-block; }`];
}
```

## coverage

```ts
const coverage: (seed: number) => string;   // from ma/core/noise.js
```

Returns a CSS `url()` holding an SVG fractal-noise alpha mask (120 by 120 pixels), for
uneven coverage. Different seeds give different patterns. `ma-mix` uses seeds 3 and 11 for its
`organic` layers.

```js
import { coverage } from 'ma/core/noise.js';
el.style.mask = coverage(5);
```

## hand

ma's stroke engine, which [`ma-coachmark`](./components.md#ma-coachmark) draws with. Plain
TypeScript, no Lit; it depends on [perfect-freehand](https://github.com/steveruizok/perfect-freehand)
(MIT) for the outline.

A mark is one to five pen strokes in the sigma-lognormal form of Plamondon's kinematic theory, as
Berio, Leymarie and Plamondon use it for drawing. Stroke *i* aims from one virtual target to the
next, laid on the target's box. Its speed is a lognormal in time and its direction turns along a
circular arc:

```text
w(t)  = ½ (1 + erf((ln(t − t0) − μ) / (σ √2)))      the share of the stroke done
φ(t)  = θ + δ · w(t)                                 the direction now
v(t)  = D / (σ √(2π) (t − t0)) · exp(−(ln(t − t0) − μ)² / (2σ²))
p(t)  = p0 + Σ (D/δ) · (sin φ − sin θ, cos θ − cos φ)    (D · w · (cos θ, sin θ) as δ → 0)
```

The position is in closed form, so nothing is integrated or smoothed. A stroke between two targets
a chord *L* apart at angle *α* has `D = L · (δ/2) / sin(δ/2)` and `θ = α − δ/2`, so once every
stroke is done the pen is exactly on the last target; overlapping strokes (each starts before the
last has stopped) round the corners between. Longer strokes take longer, but much less than in
proportion (`μ` grows with `0.3 · ln L`).

| Set by the person (`handOf(person)`) | Set by the item (`seed`) |
| --- | --- |
| Speed (`mu`) and sharpness (`sigma`) of every stroke | The exact targets, within small offsets |
| Overlap between strokes (`gap`): smooth or angular joins | Each stroke's start time and delay, within the person's range |
| Curvature (`bow`) and slant | A loop's start angle, closure and radius drift |
| Overshoot, lead-ins and flicks | The small arc and rise of a strike or underline |
| A tick's proportions; a loop's strokes, direction and squareness | |
| Pressure ramps and weight | |

The four marks, fitted to a `Fit` (`{ box, unit }`, where `unit` is `--ma-h` in pixels):

- **tick**: a short stroke down and a long one up, sometimes with a lead-in or a flick, drawn at a
  unit size and scaled whole (never stretched) into a square as tall as the box, at its start.
- **loop**: three to five strokes round a unit circle, each an exact arc, starting at an angle from
  the item and ending 15–40° past the start; laid on a superellipse that clears the box's corners,
  drifting outward so the end passes outside the start. The stretch slows the pen on the tight ends
  and speeds it along the long sides, as a hand does (the two-thirds power law), so the speed is
  measured again from the mapped positions.
- **strike** and **under**: one stroke (two on a long line) across the text's middle, or along the
  box's bottom edge, a little past both ends. The model reaches its last target only as time runs
  out, so the end is corrected onto it by a shear that grows smoothly over the last stretch.

Each mark is checked against a keep-out (a loop must not cross the box, a strike must stay in its
line, an underline must stay under the text). A mark that fails is drawn again from the next
variation of the item (`item#1`, `item#2`…, and for a loop a little wider), so the result is still
the same every time. Nothing calls `Math.random`.

### Functions

```ts
function mark(shape: Shape, fit: Fit, person: string, item: string): Trace;
function trace(strokes: Lognormal[], start?: [number, number], dt?: number): Trace;   // dt default 1/240 s
function handOf(person: string): Hand;
function fromPath(path: PathPoint[], fit: Fit): Trace;
function pressures(tr: Trace, hand?: Pick<Hand, 'rampIn' | 'rampOut'>): number[];
function ink(tr: Trace, options: InkOptions, upto?: number): string;
function tickWidth(height: number, unit: number): number;
function hash(s: string): number;           // FNV-1a
function prng(seed: number): () => number;  // mulberry32, warmed up
function erf(x: number): number;
const MIN_WIDTH = 1.5;
```

| Function | Returns |
| --- | --- |
| `mark` | The pen's path for a shape in a box: `{ points: { x, y, t, v }[], duration }`, sampled every 1/240 s, with position in CSS pixels, time in seconds and speed in pixels a second. The same inputs always give the same trace. |
| `trace` | The path of a list of strokes from a start point, in closed form. |
| `handOf` | The hand a person seed fixes. |
| `fromPath` | A trace from an outside path (a learned model's, a recorded gesture's): `[x, y, t?, p?]` with `x` and `y` as shares of the box and `t` in seconds (default 120 points a second). Speed is measured from the positions; `p`, where given, is used as the pressure. |
| `pressures` | A pressure from 0 to 1 at each sample: slow is heavy, fast is light, rising as the pen lands and falling as it lifts (`rampIn`, `rampOut`, as shares of the mark's time). A sample's own `p` wins. |
| `ink` | The mark as an SVG path `d`: perfect-freehand's outline of the samples up to `upto` seconds (default all), with the pressures above, `simulatePressure: false`, `streamline: 0` and no taper (the tapers are in the pressures). `width` is the widest the line gets; it is never narrower than `min` or `MIN_WIDTH`. An unfinished prefix leaves its end open, as a pen still moving. Returns `''` for fewer than two samples. |
| `tickWidth` | How wide a tick in a box this tall is, so a host can make room for it. |

```js
import { mark, ink } from 'ma/core/hand.js';
const tr = mark('loop', { box: { x: 0, y: 0, width: 160, height: 26 }, unit: 13 }, 'sam', 'r-5521');
path.setAttribute('d', ink(tr, { width: 3 }));
```

## events

Events in time, as `<ma-history>` and `<ma-tick-rule>` take them.

```ts
interface TimedEvent { time: number | string | Date; state?: string }
function timeOf(t: number | string | Date): number
function spanOf(events: readonly TimedEvent[]): { from: number; to: number } | null
function given(v: number | string | Date | undefined): number | undefined
```

- `timeOf()` turns a time into ms since the epoch: a number as it is, a numeric string as a number,
  an ISO date or a `Date` through `Date`.
- `spanOf()` gives the earliest and latest event times, or `null` for no events. It loops, so it
  takes any number of events.
- `given()` is `timeOf()` for an optional attribute: `undefined` when it is unset or empty.

```js
import { spanOf } from 'ma/core/events.js';
spanOf([{ time: '2026-12-01T10:00Z' }, { time: 1764583200000 }]);   // { from: …, to: … }
```

## See also

- [Components](./components.md)
- [Motion](../explanation/motion.md)
- [Foundation](../explanation/foundation.md)
