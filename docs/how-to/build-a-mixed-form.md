# Build a mixed form

This small run request combines an `<ma-field>` with native controls. It can sit in a page's
`.ma-grid`; link `node_modules/ma/src/ma.css` and import `ma/elements/ma-field.js` as in the
[first-screen tutorial](../tutorials/first-screen.md). The app adds a baseline of clearance before
the form and the following section, not a new grid:

```html
<main class="ma-grid">
  <h2>Start a run</h2>
  <form class="ma-form run-form" id="run-form">
    <ma-field name="branch" label="Branch" required message-missing="Name a branch"></ma-field>
    <label for="target">Target</label>
    <select id="target" name="target"><option value="staging">Staging</option><option value="production">Production</option></select>
    <label for="requester">Requested by</label>
    <input id="requester" name="requester" required>
    <div class="ma-form-actions"><button type="submit">Start run</button></div>
    <p class="run-result" role="status"></p>
  </form>
  <section class="runs"><h2>Recent runs</h2></section>
</main>
```

```css
.run-form, .runs { margin-top: var(--ma-lh); }
.run-result { font-family: var(--ma-sans); min-height: var(--ma-lh); overflow-wrap: anywhere; }
```

```js
import 'ma/elements/ma-field.js';

const form = document.querySelector('#run-form');
const branch = form.querySelector('ma-field');
const result = form.querySelector('.run-result');
let pending = false, interactedWhilePending = false, refusedBranch = null;
// Do not move focus after the user has started doing something else, even if focus returns.
for (const event of ['pointerdown', 'keydown', 'focusin', 'input']) {
  document.addEventListener(event, () => { if (pending) interactedWhilePending = true; }, true);
}
form.addEventListener('input', () => {
  if (!pending) result.textContent = '';
});
branch.addEventListener('input', () => { refusedBranch = null; });

// Stand-in for a server response: replace with your request.
async function startRun(data) {
  return data.get('branch') === 'main' ? { accepted: false } : { accepted: true };
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (pending || branch.value === refusedBranch) return;
  pending = true;
  interactedWhilePending = false;
  const sent = branch.value, focused = document.activeElement;
  result.textContent = 'Requesting run…';
  try {
    const response = await startRun(new FormData(form));
    if (!response.accepted) {
      if (branch.value === sent) {
        refusedBranch = sent;
        branch.refuse('Choose a different branch');
        if (!interactedWhilePending && document.activeElement === focused) branch.focus();
        result.textContent = '';
      } else result.textContent = `Branch ${sent} was refused`;
      return;
    }
    result.textContent = `Run requested for ${sent}`;
  } catch {
    result.textContent = `Could not confirm run for ${sent}. Check runs before retrying.`;
  } finally {
    pending = false;
  }
});
```

The browser checks `required` before firing `submit`. Try submitting empty, then enter `main`,
choose a target and fill **Requested by**: the simulated server refuses the branch. Typing in the
field clears the visible refusal; another valid branch reaches **Run requested**. `refuse()` shows
a message but **does not change validity**: the app must stop the refused operation, and the real
server must validate each request. This example also stops repeat submission of the refused branch
until it is edited. If nothing has been touched while the request is pending, the refused field
receives focus; otherwise the example leaves the user's current focus and caret alone. The field's
live message still explains the refusal. It reports the outcome for the submitted branch even if
the form changed while waiting; after a network failure, check whether the run started before retrying.
For native validation, focus can land on a later invalid native control;
[the field reference](../reference/components.md#ma-field) describes that behaviour.

The repeat guard is this app's policy, not browser validity: it compares only the exact branch value.
Changing **Target** or **Requested by** does not clear it, and a repeat submit with the same refused
branch returns without sending a request or updating the result. The field's refusal remains visible,
but if the person has moved elsewhere it can look as if **Start run** did nothing. In an app that
keeps this policy, use the existing status region to explain the next step (for example, "Choose a
different branch before requesting another run").

If the server refuses a combination of inputs rather than the branch alone, compare the values sent
for all inputs relevant to that refusal, including when a delayed response arrives. Consider reporting
that combination's refusal in the status region instead of calling `branch.refuse()`: the field keeps
its refusal message until the person types in it or resets the form. Clearing only the guard when a
different input changes can otherwise leave a stale field refusal beside a later success. The server
must still validate each new request.

The native submit button is important when native text inputs and `ma-field` share a form: it gives
Enter in either a native input or the field a native submit target. Labels and controls have matching
`for` and `id`; `ma-field` carries its own label. On wide screens native labels sit beside their
controls while the field's label stays above it; on phones all labels are above. See
[form layout](../reference/css.md#ma-form), [field validation and Enter](../reference/components.md#ma-field),
and [native controls](../reference/css.md#controls).
