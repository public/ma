import { fixture, html, expect, oneEvent } from '@open-wc/testing';
import '../src/elements/ma-field.js';
import '../src/elements/ma-button.js';
import { onRhythm } from './rhythm.js';
import type { MaField } from '../src/components/ma-field.js';

const type = async (field: MaField, text: string) => {
  const input = field.shadowRoot!.querySelector('input')!;
  input.value = text; input.dispatchEvent(new Event('input'));
  await field.updateComplete;
};

describe('ma-field', () => {
  it('is exactly seven half-baselines, with or without a message', async () => {
    const el = await fixture<MaField>(html`<ma-field label="Branch"></ma-field>`);
    expect(Math.round(onRhythm(el).units)).to.equal(7);
    el.refuse('Name a branch'); await el.updateComplete;
    expect(Math.round(onRhythm(el).units)).to.equal(7);
  });
  it('grows with --ma-control and stays on rhythm', async () => {
    const el = await fixture<MaField>(html`<ma-field label="Branch" style="--ma-control:4"></ma-field>`);
    expect(Math.round(onRhythm(el).units)).to.equal(8);
  });
  it('submits its value with the form', async () => {
    const form = await fixture<HTMLFormElement>(html`<form><ma-field name="branch" label="Branch"></ma-field></form>`);
    await type(form.querySelector('ma-field')!, 'feat/tokens');
    expect(new FormData(form).get('branch')).to.equal('feat/tokens');
  });
  it('a field with no pattern accepts any value', async () => {
    const form = await fixture<HTMLFormElement>(html`<form><ma-field name="n" label="Name"></ma-field></form>`);
    const f = form.querySelector('ma-field')!;
    await type(f, 'anything at all');
    expect(f.checkValidity()).to.be.true;
    expect(f.shadowRoot!.querySelector('input')!.hasAttribute('pattern')).to.be.false;
  });
  it('refuses an invalid submit: jolts, says why, and blocks the form', async () => {
    const form = await fixture<HTMLFormElement>(html`<form><ma-field name="b" label="Branch" required message-missing="Name a branch to run"></ma-field><ma-button type="submit">Run</ma-button></form>`);
    const field = form.querySelector('ma-field')!;
    let submitted = false; form.addEventListener('submit', e => { e.preventDefault(); submitted = true; });
    setTimeout(() => form.requestSubmit());
    const ev = await oneEvent(field, 'ma-refused');
    expect(ev.detail.message).to.equal('Name a branch to run');
    expect(submitted).to.be.false;
    expect(field.hasAttribute('refused')).to.be.true;
    expect(field.hasAttribute('data-jolt')).to.be.true;
  });
  it('clears the refusal as soon as you type', async () => {
    const el = await fixture<MaField>(html`<ma-field label="Branch" pattern="[a-z/]+"></ma-field>`);
    el.refuse('nope'); await el.updateComplete;
    await type(el, 'feat');
    expect(el.refused).to.be.false;
    expect(el.shadowRoot!.querySelector('.msg')!.textContent).to.equal('');
  });
  it('is accessible, including when refused', async () => {
    const el = await fixture<MaField>(html`<ma-field label="Branch"></ma-field>`);
    await expect(el).to.be.accessible();
    el.refuse('Name a branch'); await el.updateComplete;
    await expect(el).to.be.accessible();
  });
});

describe('ma-field as a form control', () => {
  const inner = (f: Element) => f.shadowRoot!.querySelector('input')!;
  it('fires one input event per change, the input\'s own', async () => {
    const f = await fixture<MaField>(html`<ma-field label="Branch"></ma-field>`);
    let n = 0; f.addEventListener('input', () => n++);
    const i = inner(f); i.value = 'a';
    i.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true }));   /* as the browser fires it */
    expect(n).to.equal(1);
    expect(f.value).to.equal('a');
  });
  it('fires change on itself when its input commits', async () => {
    const f = await fixture<MaField>(html`<ma-field label="Branch"></ma-field>`);
    setTimeout(() => inner(f).dispatchEvent(new Event('change', { bubbles: true })));   /* not composed, as the browser's */
    expect(await oneEvent(f, 'change')).to.exist;
  });
  it('a form reset returns it to its initial value', async () => {
    const form = await fixture<HTMLFormElement>(html`<form><ma-field name="b" label="Branch" value="main"></ma-field></form>`);
    const f = form.querySelector('ma-field')!;
    await type(f, 'feat/x');
    form.reset(); await f.updateComplete;
    expect(f.value).to.equal('main');
    expect(inner(f).value).to.equal('main');
  });
  it('is disabled by its attribute or a disabled fieldset, and then neither submitted nor validated', async () => {
    const form = await fixture<HTMLFormElement>(html`<form><fieldset disabled><ma-field name="b" label="Branch" value="main" required></ma-field></fieldset><ma-field name="c" label="C" value="x" disabled></ma-field></form>`);
    const [a, c] = [...form.querySelectorAll('ma-field')]; await a.updateComplete;
    expect(inner(a).disabled).to.be.true;
    expect(inner(c).disabled).to.be.true;
    expect(a.willValidate).to.be.false;
    expect([...new FormData(form).keys()]).to.deep.equal([]);
  });
  it('reportValidity says why in its message line, with no browser bubble, and takes focus', async () => {
    const form = await fixture<HTMLFormElement>(html`<form><ma-field name="b" label="Branch" required message-missing="Name a branch"></ma-field></form>`);
    const f = form.querySelector('ma-field')!; await f.updateComplete;
    let prevented: boolean | undefined;
    f.addEventListener('invalid', e => { prevented = e.defaultPrevented; });
    expect(f.willValidate).to.be.true;
    expect(f.reportValidity()).to.be.false;
    expect(prevented).to.be.true;
    expect(f.refused).to.be.true;
    expect(f.message).to.equal('Name a branch');
    expect(document.activeElement).to.equal(f);
  });
  it('an invalid submit focuses the first refused field', async () => {
    const form = await fixture<HTMLFormElement>(html`<form><ma-field name="a" label="A" required></ma-field><ma-field name="b" label="B" required></ma-field></form>`);
    const [a] = form.querySelectorAll('ma-field'); await a.updateComplete;
    form.requestSubmit();
    expect(document.activeElement).to.equal(a);
  });

  /* in a form: the browser fires 'invalid' on each refused control, and focuses one */
  for (const how of ['requestSubmit', 'reportValidity', 'checkValidity'] as const) {
    for (const [name, body, first] of [
      ['one field', html`<form><ma-field name="a" required></ma-field></form>`, 'a'],
      ['two fields', html`<form><ma-field name="a" required></ma-field><ma-field name="b" required></ma-field></form>`, 'a'],
      /* the browser focuses the first control whose 'invalid' nobody cancelled: here the native one */
      ['a field before a native input', html`<form><ma-field name="a" required></ma-field><input name="n" required></form>`, how === 'checkValidity' ? 'a' : 'n'],
      ['a native input before a field', html`<form><input name="n" required><ma-field name="a" required></ma-field></form>`, how === 'checkValidity' ? '' : 'n'],
    ] as const) {
      it(`${how}() on a form with ${name}, all empty, refuses each field once`, async () => {
        const form = await fixture<HTMLFormElement>(body);
        (document.activeElement as HTMLElement | null)?.blur();
        const refused: string[] = [];
        form.addEventListener('ma-refused', e => refused.push((e.target as MaField).name!));
        if (how === 'requestSubmit') form.requestSubmit();
        else expect(form[how]()).to.be.false;
        await new Promise(r => setTimeout(r));
        expect(refused).to.deep.equal([...form.querySelectorAll('ma-field')].map(f => f.name));
        expect((document.activeElement as HTMLInputElement).name ?? '').to.equal(first);
      });
    }
  }
  it('an app\'s checkValidity() and reportValidity() on a field answer for it and refuse it once', async () => {
    const form = await fixture<HTMLFormElement>(html`<form><ma-field name="a" required></ma-field><ma-field name="b" required></ma-field></form>`);
    const field = form.querySelectorAll('ma-field')[1] as MaField;
    let refusals = 0; field.addEventListener('ma-refused', () => refusals++);
    expect(field.checkValidity()).to.be.false;
    expect(field.reportValidity()).to.be.false;
    expect(refusals).to.equal(2);
    await type(field, 'x');
    expect(field.checkValidity()).to.be.true;
    expect(field.reportValidity()).to.be.true;
  });
  it('leaves the focus where an app puts it: after the call, or in its ma-refused listener', async () => {
    const form = await fixture<HTMLFormElement>(html`<form><ma-field name="a" required></ma-field><input name="n" required></form>`);
    const field = form.querySelector('ma-field')!, input = form.querySelector('input')!;
    field.reportValidity(); input.focus();
    await new Promise(r => setTimeout(r));
    expect(document.activeElement).to.equal(input);
    input.blur();
    field.addEventListener('ma-refused', () => input.focus());
    field.checkValidity();
    await new Promise(r => setTimeout(r));
    expect(document.activeElement).to.equal(input);
  });
  it('passes over a disabled field and a disabled fieldset, and takes focus from inside a fieldset', async () => {
    const form = await fixture<HTMLFormElement>(html`<form><ma-field name="off" required disabled></ma-field>
      <fieldset disabled><ma-field name="shut" required></ma-field></fieldset><fieldset><ma-field name="a" required></ma-field></fieldset></form>`);
    const refused: string[] = [];
    form.addEventListener('ma-refused', e => refused.push((e.target as MaField).name!));
    expect(form.reportValidity()).to.be.false;
    expect(refused).to.deep.equal(['a']);
    expect((document.activeElement as MaField).name).to.equal('a');
  });
  it('refuses once and takes focus without a form', async () => {
    const field = await fixture<MaField>(html`<ma-field name="a" required></ma-field>`);
    let refusals = 0; field.addEventListener('ma-refused', () => refusals++);
    expect(field.reportValidity()).to.be.false;
    expect(refusals).to.equal(1);
    expect(document.activeElement).to.equal(field);
  });
});
