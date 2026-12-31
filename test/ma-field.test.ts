import { fixture, html, expect, oneEvent } from '@open-wc/testing';
import '../src/elements/ma-field.js';
import '../src/elements/ma-button.js';
import { sendKeys, setViewport } from '@web/test-runner-commands';
import { onRhythm } from './rhythm.js';
import type { MaField } from '../src/components/ma-field.js';

const type = async (field: MaField, text: string) => {
  const input = field.shadowRoot!.querySelector('input')!;
  input.value = text; input.dispatchEvent(new Event('input'));
  await field.updateComplete;
};

describe('ma-field', () => {
  it('fits its form column at 195 CSS px, including focused and refused states', async () => {
    await setViewport({ width: 195, height: 800 });
    const sheet = document.createElement('link'); sheet.rel = 'stylesheet'; sheet.href = '/src/ma.css';
    await new Promise<void>(done => { sheet.onload = () => done(); document.head.append(sheet); });
    try {
      const page = await fixture<HTMLElement>(html`<main class="ma-grid"><form class="ma-form">
        <ma-field name="branch" label="Branch" required></ma-field>
        <label for="target">Target</label><select id="target"><option>Staging</option></select>
        <label for="requester">Requested by</label><input id="requester">
        <div class="ma-form-actions"><button>Start run</button></div>
      </form></main>`);
      const field = page.querySelector('ma-field')!, input = field.shadowRoot!.querySelector('input')!;
      await field.updateComplete;
      const check = () => {
        expect(input.getBoundingClientRect().width).to.be.at.most(field.getBoundingClientRect().width + .1);
        expect(document.documentElement.scrollWidth).to.be.at.most(document.documentElement.clientWidth);
      };
      check();
      const start = document.createElement('button'); page.prepend(start); start.focus();
      await sendKeys({ press: 'Tab' });
      expect(input.matches(':focus-visible')).to.be.true;
      expect(getComputedStyle(input).outlineStyle).not.to.equal('none');
      check();
      field.refuse('Choose a different branch'); await field.updateComplete;
      expect(input.getAttribute('aria-invalid')).to.equal('true');
      expect(input.matches(':focus-visible')).to.be.true;
      check(); start.remove();
      const narrow = await fixture<HTMLElement>(html`<div style="width:128px"><ma-field label="Branch"></ma-field></div>`);
      const small = narrow.querySelector('ma-field')!; await small.updateComplete;
      expect(small.shadowRoot!.querySelector('input')!.getBoundingClientRect().width).to.be.at.most(128);
    } finally { sheet.remove(); await setViewport({ width: 800, height: 600 }); }
  });
  it('keeps its input within a narrow column even with a long unbroken label', async () => {
    const box = await fixture<HTMLElement>(html`<div style="width:128px"><ma-field label="Zweigbezeichnungsreferenzname"></ma-field></div>`);
    const field = box.querySelector('ma-field')!; await field.updateComplete;
    expect(field.shadowRoot!.querySelector('input')!.getBoundingClientRect().width).to.be.at.most(128);
  });
  it('keeps its intrinsic width beside long text in a wide flex row', async () => {
    const box = await fixture<HTMLElement>(html`<div style="display:flex;width:700px">
      <p style="flex:1 1 600px;min-width:0">A long paragraph beside a branch field</p>
      <ma-field label="Branch" value="release/next"></ma-field>
    </div>`);
    const field = box.querySelector('ma-field')!; await field.updateComplete;
    const measured = field.shadowRoot!.querySelector('input')!.getBoundingClientRect().width;
    const alone = await fixture<MaField>(html`<ma-field label="Branch" value="release/next" style="width:min-content"></ma-field>`);
    await alone.updateComplete;
    expect(measured).to.be.at.least(alone.shadowRoot!.querySelector('input')!.getBoundingClientRect().width - .5);
    expect(measured, 'ordinary field must retain intrinsic width').to.be.at.least(200);
    const table = await fixture<HTMLElement>(html`<table style="width:300px"><tr>
      <td style="width:100%">A long paragraph beside a branch field</td><td><ma-field label="Branch"></ma-field></td>
    </tr></table>`);
    const cellField = table.querySelector('ma-field')!; await cellField.updateComplete;
    expect(cellField.shadowRoot!.querySelector('input')!.getBoundingClientRect().width, 'table field keeps intrinsic width').to.be.at.least(200);
  });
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
