import { fixture, html, expect, oneEvent } from '@open-wc/testing';
import '../src/elements/ma-button.js';
import { onRhythm } from './rhythm.js';

describe('ma-button', () => {
  it('is exactly three half-baselines tall', async () => {
    const el = await fixture(html`<ma-button>Run</ma-button>`);
    const r = onRhythm(el);
    expect(r.ok, `height ${r.height}px is ${r.units} half-baselines`).to.be.true;
    expect(Math.round(r.units)).to.equal(3);
  });

  it('is four half-baselines where the pointer is a finger (--ma-control: 4)', async () => {
    const el = await fixture(html`<ma-button style="--ma-control:4">Run</ma-button>`);
    expect(Math.round(onRhythm(el).units)).to.equal(4);
    expect(el.getBoundingClientRect().height).to.be.at.least(44 * parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 * 0.9);
  });
  it('stays on rhythm when quiet and with long labels', async () => {
    const el = await fixture(html`<ma-button variant="quiet">Deploy main to eu-west</ma-button>`);
    expect(onRhythm(el).ok).to.be.true;
  });

  it('submits its form when type=submit', async () => {
    const form = await fixture(html`<form><ma-button type="submit">Go</ma-button></form>`);
    form.addEventListener('submit', e => e.preventDefault());
    setTimeout(() => form.querySelector('ma-button')!.shadowRoot!.querySelector('button')!.click());
    const ev = await oneEvent(form, 'submit');
    expect(ev).to.exist;
  });

  it('does nothing when disabled', async () => {
    const form = await fixture(html`<form><ma-button type="submit" disabled>Go</ma-button></form>`);
    let submitted = false;
    form.addEventListener('submit', e => { e.preventDefault(); submitted = true; });
    form.querySelector('ma-button')!.shadowRoot!.querySelector('button')!.click();
    await new Promise(r => setTimeout(r, 50));
    expect(submitted).to.be.false;
  });

  it('is accessible', async () => {
    const el = await fixture(html`<ma-button>Run</ma-button>`);
    await expect(el).to.be.accessible();
  });
});

describe('ma-button in a form', () => {
  const press = (f: Element) => f.querySelector('ma-button')!.shadowRoot!.querySelector('button')!.click();
  it('a disabled fieldset disables it, without touching its own attribute', async () => {
    const form = await fixture(html`<form><fieldset disabled><ma-button type="submit">Go</ma-button></fieldset></form>`);
    let submitted = false;
    form.addEventListener('submit', e => { e.preventDefault(); submitted = true; });
    const b = form.querySelector('ma-button')!; await b.updateComplete;
    expect(b.shadowRoot!.querySelector('button')!.disabled).to.be.true;
    expect(b.hasAttribute('disabled')).to.be.false;
    press(form);
    await new Promise(r => setTimeout(r, 50));
    expect(submitted).to.be.false;
    form.querySelector('fieldset')!.disabled = false; await b.updateComplete;
    expect(b.shadowRoot!.querySelector('button')!.disabled).to.be.false;
  });
  it('sends its name and value with the submission it makes, and only that one', async () => {
    const form = await fixture<HTMLFormElement>(html`<form><input name="q" value="x"><ma-button type="submit" name="action" value="rerun">Rerun</ma-button></form>`);
    let data: FormData | undefined;
    form.addEventListener('submit', e => { e.preventDefault(); data = new FormData(form); });
    press(form);
    expect(data!.get('action')).to.equal('rerun');
    expect(new FormData(form).has('action')).to.be.false;
  });
});
