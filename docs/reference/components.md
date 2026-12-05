# Components

This page lists every ma component: its tag, class and import paths, and its attributes and
properties, slots, CSS parts, events, the custom properties it reads, and its public methods. For
the tokens themselves see [Tokens](./tokens.md); for the global classes see [CSS](./css.md).

## Importing

ma ships each component twice: as a class, and as an entry point that registers the class under its
default tag.

| Import path | What it does |
| --- | --- |
| `ma/elements/<tag>.js` | Registers the default tag with [`define()`](./core.md#define) and re-exports the class. |
| `ma/elements/all.js` | Imports every `ma/elements/*` entry point, so every default tag is registered. |
| `ma/components/<tag>.js` | Exports the class only. Nothing is registered, except where noted under [ma-row](#ma-row). |

```js
import 'ma/elements/ma-button.js';                       // registers <ma-button>
import 'ma/elements/all.js';                             // registers every tag
import { MaButton } from 'ma/components/ma-button.js';   // the class, to subclass or register yourself
```

`define()` skips a tag that is already registered, so importing an entry point twice, or after an
app has registered its own class under the same tag, changes nothing. To subclass a component and
register it under another tag, see [Extend a component](../how-to/extend-a-component.md).

Each `ma/elements/*` entry point also adds its tag to TypeScript's `HTMLElementTagNameMap`.

Components read the global tokens, so a page loads `ma/ma.css` once (see [CSS](./css.md)).

All components are `LitElement` subclasses with a shadow root. In the tables below, "Reflects" means
the property is written back to its attribute.

| Tag | Class | Element entry point | Class module |
| --- | --- | --- | --- |
| `ma-button` | `MaButton` | `ma/elements/ma-button.js` | `ma/components/ma-button.js` |
| `ma-field` | `MaField` | `ma/elements/ma-field.js` | `ma/components/ma-field.js` |
| `ma-status` | `MaStatus` | `ma/elements/ma-status.js` | `ma/components/ma-status.js` |
| `ma-row` | `MaRow` | `ma/elements/ma-row.js` | `ma/components/ma-row.js` |
| `ma-meta` | `MaMeta` | `ma/elements/ma-meta.js` | `ma/components/ma-meta.js` |
| `ma-headline` | `MaHeadline` | `ma/elements/ma-headline.js` | `ma/components/ma-headline.js` |
| `ma-mix` | `MaMix` | `ma/elements/ma-mix.js` | `ma/components/ma-mix.js` |
| `ma-mark` | `MaMark` | `ma/elements/ma-mark.js` | `ma/components/ma-mark.js` |
| `ma-ref`, `ma-note` | `MaRef`, `MaNote` | `ma/elements/ma-ref.js` | `ma/components/ma-ref.js` |
| `ma-moire` | `MaMoire` | `ma/elements/ma-moire.js` | `ma/components/ma-moire.js` |

## ma-button

Something you can act on: a button whose height is `--ma-control` half-baselines.

- Class: `MaButton`
- Import: `ma/elements/ma-button.js` (registers `ma-button`), `ma/components/ma-button.js` (class)

**Form participation.** `MaButton` is form-associated (`static formAssociated = true`) and renders
a native `<button>` in its shadow root. The shadow root delegates focus. On a click, when the host
is in a form and not disabled, `type="submit"` calls `form.requestSubmit()` and `type="reset"` calls
`form.reset()`; `type="button"` does nothing to the form. The button has no `name` or `value`, so it
adds no entry to the submitted form data.

### Attributes and properties

| Property | Attribute | Type | Default | Reflects | Meaning |
| --- | --- | --- | --- | --- | --- |
| `variant` | `variant` | `'quiet' \| undefined` | `undefined` | yes | `quiet`: transparent, with an outline in `--ma-fg`. Unset: filled. |
| `type` | `type` | `'button' \| 'submit' \| 'reset'` | `'button'` | yes | What a click does to the owning form. |
| `disabled` | `disabled` | `boolean` | `false` | yes | Disables the native button, dims it and ignores clicks. |

### Slots

| Slot | Content |
| --- | --- |
| (default) | The button's label. |

### CSS parts

| Part | Element |
| --- | --- |
| `control` | The native `<button>`. |

### Events

None of its own. The native `<button>` fires `click`, which is composed and reaches the host.

### Custom properties read

| Property | Use |
| --- | --- |
| `--ma-control` | Height, in half-baselines (`--ma-h`). |
| `--ma-act-bg`, `--ma-act-fg`, `--ma-act-hover` | Filled background, text and hover background. |
| `--ma-fg`, `--ma-b` | Quiet variant: text and outline; hover tint. |

Also reads `--ma-h`, `--ma-r1`, `--ma-r2`, `--ma-r3`, `--ma-r4`, `--ma-sans`, `--ma-t1`, `--ma-t2`,
`--ma-glide` and `--ma-focus`.

### Methods

None beyond `LitElement`.

### Example

```html
<form>
  <ma-button type="submit">Run</ma-button>
  <ma-button variant="quiet" type="reset">Clear</ma-button>
</form>
```

## ma-field

A labelled text input that takes part in its form. It is a label line, the control, and a message
line that is always present, so a message never moves what is below it. A refusal jolts the control
and shows why.

- Class: `MaField`
- Import: `ma/elements/ma-field.js` (registers `ma-field`), `ma/components/ma-field.js` (class)

**Form participation.** `MaField` is form-associated (`static formAssociated = true`) and renders a
native `<input>` inside a `<label>` in its shadow root. The shadow root delegates focus. After every
update it sets the form value to `value` through `ElementInternals.setFormValue()` and copies the
native input's validity to the host with `setValidity()` (the native input is the validation
anchor). The native input receives `type`, `required`, `pattern` and `name`.

When the form validates the field and it is invalid, the host's `invalid` event calls
`refuse()` with a message chosen in this order:

1. Value missing: `message-missing`, else "`<label>` is needed" (or "This is needed" with no label).
2. Pattern or type mismatch: `message-mismatch`, else "“`<value>`” is not valid here".
3. Otherwise the native input's `validationMessage`, else "Not accepted".

On form reset (`formResetCallback`) `value` becomes `''` and any refusal is cleared. Typing clears a
refusal.

### Attributes and properties

| Property | Attribute | Type | Default | Reflects | Meaning |
| --- | --- | --- | --- | --- | --- |
| `label` | `label` | `string` | `''` | no | Label text, shown above the control. |
| `name` | `name` | `string \| undefined` | `undefined` | yes | Form field name; also set on the native input. |
| `value` | `value` | `string` | `''` | no | The current value; updated as you type. |
| `placeholder` | `placeholder` | `string` | `''` | no | Native placeholder. |
| `type` | `type` | `string` | `'text'` | no | Native input type. |
| `required` | `required` | `boolean` | `false` | yes | Native validation: a value is needed. |
| `pattern` | `pattern` | `string \| undefined` | `undefined` | no | Native validation pattern. Not set on the input when empty. |
| `messageMissing` | `message-missing` | `string \| undefined` | `undefined` | no | Message for a missing value. |
| `messageMismatch` | `message-mismatch` | `string \| undefined` | `undefined` | no | Message for a pattern or type mismatch. |
| `refused` | `refused` | `boolean` | `false` | yes | Set by `refuse()`, cleared by typing or reset. Colours the control and message. |
| `message` | (none, internal state) | `string` | `''` | no | The message line's text. |

The host also carries `data-jolt` while the jolt animation runs; it is removed on `animationend`.

### Read-only properties

| Property | Type | Value |
| --- | --- | --- |
| `form` | `HTMLFormElement \| null` | The owning form, from `ElementInternals`. |
| `validity` | `ValidityState` | The host's validity, from `ElementInternals`. |

### Slots

None.

### CSS parts

| Part | Element |
| --- | --- |
| `label` | The `<label>` that holds the label text and the input. |
| `input` | The native `<input>`. |
| `message` | The message line (`<p role="status" aria-live="polite">`). |

### Events

| Event | Detail | Bubbles | Composed | When |
| --- | --- | --- | --- | --- |
| `ma-refused` | `{ message: string }` | yes | yes | `refuse()` runs, from form validation or a direct call. |
| `input` | none (`Event`) | yes | yes | Re-dispatched from the host each time the value changes as you type. The native input's own `input` event, which is also composed, reaches host listeners as well. |

### Custom properties read

| Property | Use |
| --- | --- |
| `--ma-control` | Control height, in half-baselines (`--ma-h`). |
| `--ma-a-text` | Control outline and message colour while refused. |
| `--ma-t4`, `--ma-settle` | Jolt duration and curve. |

Also reads `--ma-h`, `--ma-lh`, `--ma-r1`, `--ma-r3`, `--ma-sans`, `--ma-mono`, `--ma-fg`,
`--ma-fg-2`, `--ma-raised`, `--ma-rule`, `--ma-t2`, `--ma-glide` and `--ma-focus`.

### Methods

| Method | Returns | Effect |
| --- | --- | --- |
| `refuse(message: string)` | `void` | Shows `message`, sets `refused`, restarts the jolt and fires `ma-refused`. Use it for refusals from a server too. |
| `checkValidity()` | `boolean` | `ElementInternals.checkValidity()`. |

### Example

```html
<form>
  <ma-field name="branch" label="Branch" required pattern="[a-z/]+"
            message-missing="Name a branch to run"></ma-field>
  <ma-button type="submit">Run</ma-button>
</form>
```

## ma-status

The state of something, as a shape; colour repeats it.

- Class: `MaStatus`
- Import: `ma/elements/ma-status.js` (registers `ma-status`), `ma/components/ma-status.js` (class)

| State | Shape | Colour |
| --- | --- | --- |
| `passed` | Filled circle | `--ma-b-text` |
| `failed` | Triangle | `--ma-a-text` |
| `running` | An arc that turns once per `--ma-spin` | `--ma-live-text`, else `--ma-live` |
| `queued` | Empty circle | `--ma-fg-2` |

After each update the host gets `role="img"` and `aria-label` set to `label`, or to the state when
`label` is empty.

### Attributes and properties

| Property | Attribute | Type | Default | Reflects | Meaning |
| --- | --- | --- | --- | --- | --- |
| `state` | `state` | `'passed' \| 'failed' \| 'running' \| 'queued'` | `'queued'` | yes | The state shown. |
| `label` | `label` | `string \| undefined` | `undefined` | no | What assistive technology announces. |

### Slots, parts, events, methods

None.

### Custom properties read

`--ma-a-text`, `--ma-b-text`, `--ma-fg-2`, `--ma-live`, `--ma-live-text`, `--ma-spin`. The shape is
`1em` square, so it follows the surrounding font size.

### Example

```html
<ma-status state="failed" label="Build failed"></ma-status>
```

## ma-row

One item in a list, laid on the page's own columns. A row is two baselines tall; a conflict adds
one. A failed row draws a marker in the gutter to its left.

- Class: `MaRow`
- Import: `ma/elements/ma-row.js` (registers `ma-row`), `ma/components/ma-row.js` (class)

`ma/components/ma-row.js` imports `ma/elements/ma-status.js` and `ma/elements/ma-moire.js`, so
loading the class also registers `ma-status` and `ma-moire` under their default tags. The row's
shadow root uses both.

**Layout.** The host spans `grid-column: 1 / -1` with `grid-template-columns: subgrid`, so put rows
in a subgrid container that spans the twelve columns, for example
`<div class="ma-sub" style="grid-column: 2 / -2">` (see [CSS](./css.md#layout)). The status shape
sits in the container's first column; the rule runs from column 2 to the second-to-last column.

**Link.** With `href` set, the host gets `role="link"` and `tabindex="0"`; a click or Enter calls
`location.assign(href)`. Without `href` both attributes are removed. Add `data-ma-door` to the row
to carry its label into the next page's title (see [rooms](./core.md#rooms)).

**Progress.** While `state` is `running`, the row shows progress (clamped to 0–100) as a bar that
fills the rule in `--ma-live-text`. With `mark` set it instead draws `ma-mark`'s stroke, in
`--ma-live`, behind the name, as wide as the progress. Both carry `role="progressbar"` with
`aria-valuenow`, `aria-valuemin="0"` and `aria-valuemax="100"`.

**Conflict.** With `conflict` set, the row draws an [`ma-moire`](#ma-moire) over itself and a line
"conflict: `<conflict>`" in a third baseline. When `conflict` changes, every `ma-row[conflict]` in
the same parent calls `place()` on its moiré on the next frame.

### Attributes and properties

| Property | Attribute | Type | Default | Reflects | Meaning |
| --- | --- | --- | --- | --- | --- |
| `state` | `state` | `'passed' \| 'failed' \| 'running' \| 'queued'` | `'queued'` | yes | Passed to the row's `ma-status`; `running` shows progress, `failed` the gutter marker. |
| `progress` | `progress` | `number` | `0` | no | 0–100, shown while running. |
| `mark` | `mark` | `boolean \| undefined` | `undefined` | yes | Show progress as a highlighter stroke behind the name instead of a bar. |
| `conflict` | `conflict` | `string \| undefined` | `undefined` | yes | Why this item clashes with another; shows the moiré and the reason. |
| `href` | `href` | `string \| undefined` | `undefined` | yes | Makes the row a link. |

### Slots

| Slot | Content | Placement |
| --- | --- | --- |
| (default) | The name. | `--ma-row-main`, first line; truncated with an ellipsis. |
| `id` | A short identifier. | `--ma-row-id`, first line. |
| `sub` | A second line under the name. | `--ma-row-main`, second line. |
| `end` | A value at the end of the row (a duration, a time). | `--ma-row-end`, first line, aligned to the end. |

### CSS parts

None.

### Events

None of its own.

### Custom properties read

| Property | Use |
| --- | --- |
| `--ma-row-id` | Columns of the `id` slot. |
| `--ma-row-main` | Columns of the name, the `sub` slot and the progress stroke. |
| `--ma-row-end` | Columns of the `end` slot. |
| `--ma-row-wide` | Columns of the conflict line. |
| `--ma-g` | Offset of the failure marker into the gutter. `.ma-grid` sets it from `--ma-gutter` for everything inside it; outside a `.ma-grid` it falls back to `--ma-r4`. |
| `--ma-live`, `--ma-live-text` | Progress colour. `--ma-live` is read once, when the stroke is first drawn. |
| `--ma-mark-blend`, `--ma-mark-opacity` | Blend mode and opacity of the progress stroke. |

Also reads `--ma-h`, `--ma-lh`, `--ma-sans`, `--ma-mono`, `--ma-fg`, `--ma-fg-2`, `--ma-a-text`,
`--ma-raised`, `--ma-rule`, `--ma-t2` and `--ma-glide`. The defaults of the placement tokens are
listed in [Tokens](./tokens.md).

### Methods

None beyond `LitElement`.

### Example

```html
<div class="ma-sub" style="grid-column: 2 / -2">
  <ma-row state="passed" href="run.html?id=7" data-ma-door>
    <span slot="id">#7</span><span data-ma-door-label>feat/tokens</span>
    <span slot="sub">a1b2c3d</span><span slot="end">4 min</span>
  </ma-row>
  <ma-row state="running" progress="40" mark>main</ma-row>
  <ma-row state="failed" conflict="b">a</ma-row>
</div>
```

## ma-meta

A band of dense facts in the mono voice, exactly two baselines tall (half a baseline of space, one
line, half a baseline of space), ruled above and below. It goes before an open headline.

- Class: `MaMeta`
- Import: `ma/elements/ma-meta.js` (registers `ma-meta`), `ma/components/ma-meta.js` (class)

### Attributes and properties

None.

### Slots

| Slot | Content |
| --- | --- |
| (default) | The facts, each in its own element. They wrap, with `--ma-r3` between them. |

### Parts, events, methods

None.

### Custom properties read

`--ma-h`, `--ma-lh`, `--ma-r3`, `--ma-mono`, `--ma-fg-2`, `--ma-rule`.

### Example

```html
<ma-meta><span>notes/014</span><span>6 min</span></ma-meta>
```

## ma-headline

A display heading on whole baselines.

- Class: `MaHeadline`
- Import: `ma/elements/ma-headline.js` (registers `ma-headline`), `ma/components/ma-headline.js` (class)

After each update the host gets `role="heading"`, `aria-level` set to `level`, a `data-ma-break`
attribute matching `break`, and an inline `--grain` property (a noise image when `organic` is set,
else `none`).

`break` and `organic` are each meant for one heading per page; see
[Voices and colour](../explanation/voices-and-colour.md) and [Foundation](../explanation/foundation.md).

### Attributes and properties

| Property | Attribute | Type | Default | Reflects | Meaning |
| --- | --- | --- | --- | --- | --- |
| `level` | `level` | `number` | `1` | no | Heading level for assistive technology (`aria-level`). |
| `size` | `size` | `'1' \| '2'` | `'1'` | yes | Which display size and line count to use. |
| `break` | `break` | `boolean` | `false` | yes | Place the heading at `--ma-break-column`. |
| `organic` | `organic` | `boolean` | `false` | yes | Draw a band of noise texture behind the heading, fading out above and below. |

### Slots

| Slot | Content |
| --- | --- |
| (default) | The heading text; may hold `ma-mix` and `ma-mark`. |

### Parts, events, methods

None.

### Custom properties read

| Property | Use |
| --- | --- |
| `--ma-display-1-size`, `--ma-display-1-lines` | Font size and height in baselines for `size="1"`. |
| `--ma-display-2-size`, `--ma-display-2-lines` | Font size and height in baselines for `size="2"`. |
| `--ma-break-column` | `grid-column` with `break` set. |

Also reads `--ma-lh` and `--ma-serif`. The defaults of these tokens, and their wide-screen values,
are listed in [Tokens](./tokens.md).

### Example

```html
<ma-headline break organic>
  <ma-mix organic>Build less. <ma-mark>Ship it.</ma-mark></ma-mix>
</ma-headline>
```

## ma-mix

Display type drawn as two colour layers, in `--ma-a` and `--ma-b`, that multiply where they overlap.
Settled, the layers coincide; unsettled, they sit apart. It is meant for display sizes (1.618rem and
up). Where `--ma-mix-layers` is `none` (dark surfaces, by default) it shows plain text.

- Class: `MaMix`
- Import: `ma/elements/ma-mix.js` (registers `ma-mix`), `ma/components/ma-mix.js` (class)

The slotted content stays in place (coloured `--ma-mix-src`) and each layer is a copy of it, marked
`aria-hidden="true"`. A `MutationObserver` re-copies the content when the children or text change.
In the copies, every `ma-mark` gets `bare` and every `id` is removed.

The distance between the layers is `--ma-off`: `0px` by default, `3px` with `unsettled`. An inline
`--ma-off` on the host, as [`SettleController`](./core.md#settlecontroller) sets, takes precedence
over both. The layers move with `--ma-t3` and `--ma-settle`.

### Attributes and properties

| Property | Attribute | Type | Default | Reflects | Meaning |
| --- | --- | --- | --- | --- | --- |
| `unsettled` | `unsettled` | `boolean` | `false` | yes | Set the layers apart. |
| `organic` | `organic` | `boolean` | `false` | yes | Mask each layer with uneven coverage (a different noise seed each). |

### Slots

| Slot | Content |
| --- | --- |
| (default) | The text, with any inline markup (`em`, `ma-mark`). |

### Parts, events, methods

None.

### Custom properties read

| Property | Use |
| --- | --- |
| `--ma-off` | Distance between the layers. |
| `--ma-a`, `--ma-b` | Layer colours. |
| `--ma-mix-layers` | `display` of the layers (`block` or `none`). |
| `--ma-mix-src` | Colour of the source text (`transparent` when the layers show). |
| `--ma-t3`, `--ma-settle` | Duration and curve of the layers' movement. |

### Example

```html
<ma-mix unsettled>Draft</ma-mix>
```

## ma-mark

An irregular highlighter stroke behind text, in colour A lightened toward white and opaque, so
overlapping pieces do not darken. The ends slant when the computed font style is italic.

- Class: `MaMark`
- Import: `ma/elements/ma-mark.js` (registers `ma-mark`), `ma/components/ma-mark.js` (class)

On connect it calls `paint()` on the next animation frame. `paint()` reads `--ma-a` (falling back
to `#ff48b0`) and the font style, and sets the inline properties `--b`, `--l` and `--r` on the host
to the stroke's body and end images.

### Attributes and properties

| Property | Attribute | Type | Default | Reflects | Meaning |
| --- | --- | --- | --- | --- | --- |
| (none) | `bare` | boolean attribute | absent | n/a | Same box, no stroke. `ma-mix` sets it on its copies. Styled only; there is no property. |

### Slots

| Slot | Content |
| --- | --- |
| (default) | The marked text. |

### Parts, events

None.

### Custom properties read

| Property | Use |
| --- | --- |
| `--ma-a` | Stroke colour, read by `paint()`. |
| `--ma-mark-blend` | Blend mode of the stroke; falls back to `multiply`. |

### Methods

| Method | Returns | Effect |
| --- | --- | --- |
| `paint()` | `void` | Redraws the stroke from the current `--ma-a` and font style. Call it after colour A changes. |

### Other exports

`ma/components/ma-mark.js` also exports:

```ts
export interface Strokes { b: string; l: string; r: string }
export function strokes(hex: string, italic: boolean): Strokes;
```

`strokes()` returns the stroke's body (`b`), left end (`l`) and right end (`r`) as CSS `url()`
images in `hex` (a `#rrggbb` colour) lightened toward white. Results are cached per colour and
slant. `ma-row` uses it for its progress stroke.

### Example

```html
<p>We <em><ma-mark>build less</ma-mark></em>.</p>
```

## ma-ref and ma-note

A reference in the text and its side note. Pointing at either, or focusing the reference, gives both
the same background tint.

- Classes: `MaRef`, `MaNote`
- Import: `ma/elements/ma-ref.js` (registers `ma-ref` and `ma-note`), `ma/components/ma-ref.js`
  (both classes)

`MaRef` renders `<a href="#<for>" aria-describedby="<for>">`. On pointer enter or focus it sets the
`lit` attribute on itself and on the element with id `for` in the same root; on pointer leave or
blur it removes it. `MaNote` sets `role="note"` and, on pointer enter and leave, toggles `lit` on
itself and on every `ma-ref[for="<its id>"]` in the same root. Notes are placed beside their
paragraph on the subgrid by the page.

### ma-ref attributes and properties

| Property | Attribute | Type | Default | Reflects | Meaning |
| --- | --- | --- | --- | --- | --- |
| `for` | `for` | `string \| undefined` | `undefined` | yes | The id of the note. |
| (none) | `lit` | boolean attribute | absent | n/a | Set while the pair is pointed at or focused. |

### ma-note attributes and properties

| Property | Attribute | Type | Default | Reflects | Meaning |
| --- | --- | --- | --- | --- | --- |
| `n` | `n` | `string \| undefined` | `undefined` | no | The number shown in bold before the note. |
| (none) | `id` | string | none | n/a | Matched by `ma-ref[for]`. |
| (none) | `lit` | boolean attribute | absent | n/a | Set while the pair is pointed at or focused. |

### Slots

| Element | Slot | Content |
| --- | --- | --- |
| `ma-ref` | (default) | The reference mark, for example `1`. |
| `ma-note` | (default) | The note text. |

### Parts, events, methods

None.

### Custom properties read

`ma-ref`: `--ma-b`, `--ma-b-text`, `--ma-fg`, `--ma-focus`, `--ma-sans`, `--ma-t2`, `--ma-glide`.
`ma-note`: `--ma-b`, `--ma-b-text`, `--ma-fg`, `--ma-fg-2`, `--ma-lh`, `--ma-r2`, `--ma-r3`,
`--ma-sans`, `--ma-t2`, `--ma-glide`.

### Example

```html
<p>Rows lay themselves on the subgrid.<ma-ref for="n1">1</ma-ref></p>
<ma-note id="n1" n="1">Any container with class ma-sub.</ma-note>
```

## ma-moire

Two overlapping grids of dots, one in `--ma-live` and one in `--ma-a-light`. The second grid turns about a
point far outside the frame and ends at one straight diagonal edge. `ma-row` uses it to show a
conflict.

- Class: `MaMoire`
- Import: `ma/elements/ma-moire.js` (registers `ma-moire`), `ma/components/ma-moire.js` (class)

The host is `position: absolute; inset: 0`, so it fills its nearest positioned ancestor, and is
`pointer-events: none`. On connect it sets `aria-hidden="true"`.

**Shared field.** Geometry is computed in a container's coordinates: when the element is in a shadow
root, the shadow host's parent (for `ma-row`, the list); otherwise its `offsetParent`, else its
parent. Every `ma-moire` under the same container draws the same field, so neighbouring instances
show one continuous slice of it. A `ResizeObserver` on the container calls `place()`.

**Sweep.** One shared 100 ms timer turns every connected instance. The angle goes from 15° to 35°
and back over `--ma-drift`; with `--ma-drift` at `0s` (reduced motion) it stays still.

### Attributes and properties

None public. The internal state `_g` holds a `MoireGeometry` (or `null` before the first
`place()`).

### Slots, parts, events

None.

### Custom properties read

| Property | Use | Default |
| --- | --- | --- |
| `--ma-moire-angle` | Direction of the diagonal edge, in degrees. | `60` |
| `--ma-moire-reach` | Distance to the turning centre, in container widths. | `2.5` |
| `--ma-drift` | One sweep there and back (`s` or `ms`). | `0` when unset or not a number |
| `--ma-live`, `--ma-a-light` | Dot colours. | none |

### Methods

| Method | Returns | Effect |
| --- | --- | --- |
| `place()` | `void` | Recomputes the geometry from the container's and the element's boxes, then calls `turn()`. Call it after the container's contents move. |
| `turn(now: number)` | `void` | Sets the turning grid's angle for time `now` (milliseconds, as `performance.now()`). |

### Other exports

```ts
export interface MoireGeometry { ox: number; oy: number; w: number; h: number; cx: number; cy: number; cut: string }
```

`ox`, `oy`: the element's offset in the container. `w`, `h`: the container's size. `cx`, `cy`: the
turning centre. `cut`: the polygon that clips the turning grid.

### Example

```html
<div style="position: relative; height: 3rem">
  <ma-moire></ma-moire>
</div>
```

## See also

- [Core](./core.md): `define()`, the controllers and rooms.
- [Motion](../explanation/motion.md): settling, jolts and drift.
- [Outcomes](../explanation/outcomes.md).
