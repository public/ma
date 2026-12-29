# Say what couldn't be fetched

When something can't be fetched, say what failed, what still works and how to try again, and keep
what you already had. Every part here is ma's own. Try both cases:
[one section](https://public.github.io/ma/docs/fetch-section.html) and [a whole page](https://public.github.io/ma/docs/fetch-page.html); each has a control
that says what the server does next.

## What is known decides what you say

| What you know | Show |
|---|---|
| No answer yet | That you are fetching. No list and no count: not an empty one. |
| An answer with things in it | The things, and when they were fetched. |
| An answer with nothing in it | "No builds yet", as of when, and how one gets there. A count of 0. |
| It failed, and there was an answer before | The old content, unchanged, with the time it is from. |
| It failed, and there never was one | That you don't know. No list, no 0, no "none". |
| Trying again | That you are, with the old content still there. |

## One section of a page

The rest of the page keeps working, so the section says so itself.

- In its [`.ma-section-head`](../reference/css.md#ma-section-head): a
  [`.ma-chip`](../reference/css.md#ma-chip) with a shape and a word (an arc while asking; a
  triangle and "Stale" or "Unknown" after a failure). A settled section has no chip. Keep the word
  short, so the head stays on one line and the list doesn't move.
- The [`.ma-list`](../reference/css.md#ma-list) stays as it was.
- Under the list, the button to try again, where it doesn't move as the message changes.
- After the button, one status line, a plain `.ma-meta-line` while all is well. After a failure
  it is a [`.ma-callout`](../reference/css.md#ma-callout-and-ma-banner) with `data-tone="problem"`: "The
  build server didn't answer. These builds are from 14:02. Access keys still work. Refresh to
  try again." It comes after the list and button, so those don't move. Content below the message
  can move when the message changes.

Place the section inside a `.ma-grid`. Give its button and message the full subgrid width with app
CSS (rather than inline styles, so this also works under a strict CSP):

```css
.fetch-span { grid-column: 1 / -1; margin-top: var(--ma-h); }
```

```html
<section class="ma-sub" aria-labelledby="builds-title">
  <header class="ma-section-head">
    <h2 id="builds-title">Builds</h2>
    <span class="ma-chip" data-tone="problem" data-shape="triangle">Stale</span>
  </header>
  <ul class="ma-list" aria-labelledby="builds-title"><!-- what was fetched at 14:02 --></ul>
  <div class="ma-row-actions fetch-span"><button type="button">Refresh</button></div>
  <p class="ma-callout fetch-span" data-tone="problem" role="status">The build server didn’t answer.
    These builds are from 14:02. Access keys still work. Refresh to try again.</p>
</section>
```

## A whole page

One line, in a [`.ma-banner`](../reference/css.md#ma-callout-and-ma-banner): "No answer. As of
14:02; retrying." The page stays as it was, and it asks again by itself. An app should wait longer
between successive failures; the example uses a fixed short interval so the retry can be watched.
On the first request and after a failure, an [`<ma-status state="running">`](../reference/components.md#ma-status)
turns after the words, so it doesn't move them. The banner is there in every state, untoned when
all is well. Keep the messages short enough to fit at your supported widths so they don't push the
page down.

A banner sticks to the top of the window. If your app has a sticky bar there, give the banner a
`top` of the bar's height, or it will sit under or over it.

## What a screen reader hears, and where focus stays

- Put the words in an element with `role="status"` that is **in the page from the start**: one
  added with its words already in it is often not announced. It waits its turn; don't use
  `role="alert"`, which interrupts.
- Change its text only when the state changes. A page that retries by itself says "No answer" once,
  not on every attempt, and "Up to date again" once. Keep the turning mark outside
  that element and `aria-hidden`.
- Write times as clock times ("14:02"), not "3 minutes ago", which changes all the time.
- **Nothing moves focus.** A failure, a retry and a recovery leave it where the person put it.
- Keep the button to try again in every state, with one name. A button that disappears or is
  `disabled` under the person's finger drops their focus; while a request is out, ignore presses.
- Don't rebuild a list that hasn't changed: that throws away focus and selection inside it.

## What ma has no state for

- **A button that is waiting.** `button` and `<ma-button>` have `disabled`, and no state for "used,
  no answer yet". The chip and the status line say it instead.
- **The shape of what is coming.** No ma part draws a placeholder for a list that is loading. The
  chip and the status line say it instead.
