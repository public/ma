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
