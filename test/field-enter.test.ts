import { fixture, html, expect, nextFrame } from '@open-wc/testing';
import { sendKeys } from '@web/test-runner-commands';
import '../src/elements/ma-field.js';
import '../src/elements/ma-button.js';
import type { MaField } from '../src/components/ma-field.js';

/* Enter in an ma-field does what it does in a native input of the same form. Each form is drawn twice,
   with a native input and with an ma-field where `field` stands, and both must do the same. */
type Draw = (field: unknown) => unknown;
const valid = (type: string) => type === 'number' ? '1' : type === 'email' ? 'a@b.co' : 'x';

async function press(draw: Draw, native: boolean, { type = 'text', before = (_: HTMLFormElement) => {} } = {}) {
  const form = await fixture<HTMLFormElement>(html`<form>${draw(native
    ? html`<input id="f" name="q" type=${type} value="1">` : html`<ma-field id="f" name="q" label="Q" type=${type}></ma-field>`)}</form>`);
  const field = form.querySelector<HTMLInputElement | MaField>('#f')!;
  if (!native) { field.value = valid(type); await (field as MaField).updateComplete; }
  else field.value = valid(type);
  await nextFrame();
  const log: string[] = [];
  form.addEventListener('submit', e => {
    e.preventDefault();
    const data = new FormData(form, (e as SubmitEvent).submitter);
    log.push(`submit ${data.get('go') ?? '-'}`);
  });
  form.addEventListener('click', e => log.push(`click ${(e.target as Element).id}`));
  before(form);
  field.focus();
  await sendKeys({ press: 'Enter' });
  return { log, form, field };
}

/* the same, both ways; returns what happened */
async function both(draw: Draw, options?: Parameters<typeof press>[2]) {
  const native = (await press(draw, true, options)).log;
  const ours = (await press(draw, false, options)).log;
  expect(ours).to.deep.equal(native);
  return ours;
}

describe('Enter in an ma-field', () => {
  it('submits a form of one field', async () => {
    expect(await both(f => f)).to.deep.equal(['submit -']);
  });

  it('goes through the first submit button in tree order, sending its name and value', async () => {
    expect(await both(f => html`${f}<button id="r" type="button">R</button><button id="a" name="go" value="a">A</button>
      <button id="b" name="go" value="b">B</button>`)).to.deep.equal(['click a', 'submit a']);
    expect(await both(f => html`<input type="submit" id="a" name="go" value="a">${f}<button id="b">B</button>`))
      .to.deep.equal(['click a', 'submit a']);
    expect(await both(f => html`${f}<input type="image" id="a" alt="Go"><button id="b" name="go" value="b">B</button>`))
      .to.deep.equal(['click a', 'submit -']);
  });

  it('takes a button that names the form from outside it', async () => {
    const box = await fixture<HTMLDivElement>(html`<div><button form="outer" name="go" value="o">O</button>
      <form id="outer"><ma-field label="Q"></ma-field><button name="go" value="i">I</button></form></div>`);
    let sent = '';
    box.querySelector('form')!.addEventListener('submit', e => { e.preventDefault(); sent = ((e as SubmitEvent).submitter as HTMLButtonElement).value; });
    box.querySelector('ma-field')!.focus();
    await sendKeys({ press: 'Enter' });
    expect(sent).to.equal('o');
  });

  it('goes through an ma-button, sending its name and value once', async () => {
    const { log } = await press(f => html`${f}<input name="other"><ma-button id="a" type="submit" name="go" value="a">A</ma-button>
      <button id="b" name="go" value="b">B</button>`, false);
    expect(log).to.deep.equal(['submit a', 'click a']);
  });

  it('does nothing when that button is disabled, by itself or by a fieldset', async () => {
    expect(await both(f => html`${f}<button disabled>A</button><button>B</button>`)).to.deep.equal([]);
    expect(await both(f => html`${f}<fieldset disabled><button>A</button></fieldset><button>B</button>`)).to.deep.equal([]);
    for (const disabled of [html`<ma-button type="submit" disabled>A</ma-button>`, html`<fieldset disabled><ma-button type="submit">A</ma-button></fieldset>`])
      expect((await press(f => html`${f}${disabled}<button>B</button>`, false)).log).to.deep.equal([]);
  });

  it('with no submit button, submits only when no second field blocks it', async () => {
    for (const other of [html`<input>`, html`<input disabled>`, html`<input type="password">`, html`<ma-field label="Other"></ma-field>`])
      expect((await press(f => html`${f}${other}`, false)).log).to.deep.equal([]);
    expect(await both(f => html`${f}<input type="checkbox"><textarea></textarea><select></select><button type="button">R</button>`))
      .to.deep.equal(['submit -']);
  });

  for (const type of ['search', 'password', 'number', 'email']) it(`submits from type=${type}`, async () => {
    const draw: Draw = f => html`${f}<button id="a">A</button>`;
    const log = (await press(draw, false, { type })).log;
    expect(log).to.deep.equal(['click a', 'submit -']);
  });

  it('validates as a click would, the refused field taking focus; novalidate skips it', async () => {
    const form = await fixture<HTMLFormElement>(html`<form><ma-field label="A" required></ma-field><ma-field label="B"></ma-field><button>Go</button></form>`);
    const [a, b] = form.querySelectorAll('ma-field');
    let sent = 0;
    form.addEventListener('submit', e => { e.preventDefault(); sent++; });
    b!.focus();
    await sendKeys({ press: 'Enter' });
    expect(sent).to.equal(0);
    expect(a!.refused).to.be.true;
    expect(document.activeElement).to.equal(a);
    form.noValidate = true;
    await sendKeys({ press: 'Enter' });
    expect(sent).to.equal(1);
  });

  it('is stopped by preventDefault on keydown, on the field, the form or the document', async () => {
    const stop = (e: Event) => e.preventDefault();
    for (const at of ['field', 'form', 'document']) {
      const draw: Draw = f => html`${f}<button>Go</button>`;
      const log = await both(draw, { before: form => (at === 'document' ? document : at === 'form' ? form : form.querySelector('#f')!)
        .addEventListener('keydown', stop, { once: true }) });
      expect(log, at).to.deep.equal([]);
    }
  });

  it('repeats for a held key, one submission a press', async () => {
    const { log, field } = await press(f => f, false);
    expect(log).to.deep.equal(['submit -']);
    field.focus();
    await sendKeys({ down: 'Enter' }); await sendKeys({ down: 'Enter' }); await sendKeys({ up: 'Enter' });
    expect(log).to.have.length(3);
  });

  it('takes Shift+Enter, and not Control+Enter, as a native input does', async () => {
    for (const modifier of ['Shift', 'Control'] as const) {
      const logs = [];
      for (const native of [true, false]) {
        const { log, field } = await press(f => f, native);
        log.length = 0; field.focus();
        await sendKeys({ down: modifier }); await sendKeys({ press: 'Enter' }); await sendKeys({ up: modifier });
        logs.push(log.length);
      }
      expect(logs[1], modifier).to.equal(logs[0]);
    }
  });

  it('does nothing outside a form, when disabled, or for a key a script made', async () => {
    const lone = await fixture<MaField>(html`<ma-field label="Q"></ma-field>`);
    lone.focus();
    await sendKeys({ press: 'Enter' });
    const { log, field } = await press(f => f, false);
    log.length = 0;
    field.shadowRoot!.querySelector('input')!.dispatchEvent(new KeyboardEvent('keypress', { key: 'Enter', charCode: 13 } as KeyboardEventInit));
    field.disabled = true; await (field as MaField).updateComplete;
    field.focus();
    await sendKeys({ press: 'Enter' });
    expect(log).to.deep.equal([]);
  });
});
