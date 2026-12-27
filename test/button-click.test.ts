import { fixture, html, expect } from '@open-wc/testing';
import { sendMouse, sendKeys, resetMouse } from '@web/test-runner-commands';
import '../src/elements/ma-button.js';
import '../src/elements/ma-field.js';

/* click() and a <label> reach an ma-button itself, not its inner button: they act as on a native one */
describe('ma-button under click() and a label', () => {
  const tags = ['button', 'ma-button'] as const;
  const undo: (() => void)[] = [];
  afterEach(async () => { undo.splice(0).forEach(f => f()); await resetMouse(); });
  const listen = (on: EventTarget, type: string, f: (e: Event) => void, capture = false) => {
    on.addEventListener(type, f, capture);
    undo.push(() => on.removeEventListener(type, f, capture));
  };
  const task = () => new Promise(r => setTimeout(r, 30));

  let n = 0;
  async function form(tag: typeof tags[number], type: string, around = (button: string, id: string) => `<label for="${id}">Do it</label>${button}`) {
    const box = await fixture<HTMLDivElement>(html`<div></div>`);
    const id = `b${n++}`;
    box.innerHTML = `<form><fieldset><input name="q" value="x">${around(`<${tag} id="${id}" type="${type}" name="action" value="go"><span>Go</span></${tag}>`, id)}</fieldset></form>`;
    const f = box.querySelector('form')!, button = f.querySelector<HTMLElement>(tag)!;
    await (button as { updateComplete?: Promise<unknown> }).updateComplete;
    /* what reaches the document: each click, and each submission with what it sends */
    const clicks: EventTarget[] = [], done: string[] = [];
    listen(document, 'click', e => { if ((e.target as Element).localName !== 'label') clicks.push(e.target!); }, true);
    listen(document, 'submit', e => { done.push(`submit ${new URLSearchParams(new FormData(e.target as HTMLFormElement, (e as SubmitEvent).submitter) as never)}`); e.preventDefault(); });
    listen(document, 'reset', () => done.push('reset'));
    return { f, button, label: f.querySelector('label')!, clicks, done };
  }
  const point = async (el: Element) => {
    const r = el.getBoundingClientRect();
    await sendMouse({ type: 'click', position: [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)] });
  };
  type Parts = Awaited<ReturnType<typeof form>>;
  const ways: [string, (p: Parts) => unknown][] = [
    ['click()', p => p.button.click()],
    ['a pointer on its label', p => point(p.label)],
    ['click() on its label', p => p.label.click()],
    ['a dispatched click', p => p.button.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true }))],
  ];

  for (const type of ['submit', 'reset', 'button']) {
    const once = { submit: ['submit q=x&action=go'], reset: ['reset'], button: [] }[type]!;
    for (const [way, press] of ways) {
      it(`${way}, type=${type}: one click, then what a native button does`, async () => {
        for (const tag of tags) {
          const p = await form(tag, type);
          await press(p); await task();
          expect(p.clicks, tag).to.deep.equal([p.button]);
          expect(p.done, tag).to.deep.equal(once);
          expect(new FormData(p.f).has('action'), tag).to.be.false;
          undo.splice(0).forEach(u => u());
        }
      });

      it(`${way}, type=${type}: preventDefault() stops it`, async () => {
        for (const where of ['button', 'window'] as const) for (const tag of tags) {
          const p = await form(tag, type);
          listen(where === 'button' ? p.button : window, 'click', e => { if ((e.target as Element).localName !== 'label') e.preventDefault(); });
          await press(p); await task();
          expect(p.done, `${tag} ${where}`).to.deep.equal([]);
          undo.splice(0).forEach(u => u());
        }
      });

      it(`${way}, type=${type}: nothing when disabled, by itself or a fieldset`, async () => {
        for (const by of ['button', 'fieldset']) for (const tag of tags) {
          const p = await form(tag, type);
          (by === 'button' ? p.button as HTMLButtonElement : p.f.querySelector('fieldset')!).disabled = true;
          await press(p); await task();
          expect(p.done, `${tag} ${by}`).to.deep.equal([]);
          undo.splice(0).forEach(u => u());
        }
      });
    }
  }

  it('closes a method=dialog form’s dialog with an empty returnValue, as the reference says', async () => {
    const d = await fixture<HTMLDialogElement>(html`<dialog><form method="dialog"><ma-button type="submit" name="a" value="yes">Yes</ma-button></form></dialog>`);
    const b = d.querySelector('ma-button')!; await b.updateComplete;
    d.show(); b.click();
    expect([d.open, d.returnValue]).to.deep.equal([false, '']);
    d.returnValue = 'before'; d.show(); b.click();
    expect(d.returnValue).to.equal('');
  });

  it('takes a dispatched click only as a MouseEvent, as a native button does', async () => {
    for (const make of [() => new Event('click', { bubbles: true, cancelable: true }), () => new CustomEvent('click', { bubbles: true, cancelable: true })]) {
      for (const tag of tags) {
        const p = await form(tag, 'submit');
        p.button.dispatchEvent(make()); await task();
        expect(p.done, tag).to.deep.equal([]);
        undo.splice(0).forEach(u => u());
      }
    }
  });

  it('click() acts at once, also on a button just enabled or given its type', async () => {
    for (const tag of tags) {
      const p = await form(tag, 'button');
      const b = p.button as HTMLButtonElement;
      b.disabled = true; await (b as { updateComplete?: Promise<unknown> }).updateComplete;
      b.disabled = false; b.type = 'submit';
      b.click();
      expect(p.done, tag).to.deep.equal(['submit q=x&action=go']);
      undo.splice(0).forEach(u => u());
    }
  });

  it('click() on a button that was never in the page still tells its listeners', () => {
    for (const tag of tags) {
      const b = document.createElement(tag);
      let n = 0;
      b.addEventListener('click', () => n++);
      b.click();
      expect(n, tag).to.equal(1);
    }
  });

  it('a click() from its own click listener does nothing more', async () => {
    for (const tag of tags) {
      const p = await form(tag, 'submit');
      listen(p.button, 'click', () => p.button.click());
      p.button.click(); await task();
      expect([p.clicks.length, p.done.length], tag).to.deep.equal([1, 1]);
      undo.splice(0).forEach(u => u());
    }
  });

  it('inside a label, a pointer on the button or beside it acts once', async () => {
    for (const where of ['button', 'text']) for (const tag of tags) {
      const p = await form(tag, 'submit', b => `<label><b>Do it</b> ${b}</label>`);
      await point(where === 'button' ? p.button : p.f.querySelector('b')!); await task();
      expect(p.done, `${tag} ${where}`).to.deep.equal(['submit q=x&action=go']);
      undo.splice(0).forEach(u => u());
    }
  });
});

/* disabled on and off, by property, by attribute and by a fieldset: what is inside follows */
describe('a disabled ma-button or ma-field enabled again', () => {
  type Control = HTMLElement & { disabled: boolean; updateComplete: Promise<unknown>; value: string };
  type By = (el: Control, on: boolean) => void;
  const property: By = (el, on) => { el.disabled = on; };
  const attribute: By = (el, on) => { el.toggleAttribute('disabled', on); };

  for (const tag of ['ma-button', 'ma-field']) {
    async function make(before?: (el: Control) => void) {
      const form = await fixture<HTMLFormElement>(html`<form><fieldset></fieldset></form>`);
      const el = document.createElement(tag) as Control;
      if (tag === 'ma-button') el.setAttribute('type', 'submit');
      else { el.setAttribute('name', 'q'); el.setAttribute('required', ''); }
      const set = form.querySelector('fieldset')!;
      before?.(el);
      set.append(el);
      await el.updateComplete;
      const inner = () => el.shadowRoot!.querySelector<HTMLInputElement>('button, input')!;
      const off = async () => { await el.updateComplete; await new Promise(r => setTimeout(r)); return inner().disabled; };
      return { form, set, el, inner, off };
    }
    /* enabled, the control inside does its work */
    async function works({ form, el, inner }: Awaited<ReturnType<typeof make>>) {
      expect(el.matches(':disabled')).to.be.false;
      if (tag === 'ma-button') {
        let sent = 0;
        form.addEventListener('submit', e => { e.preventDefault(); sent++; });
        inner().click();
        expect(sent).to.equal(1);
      } else {
        expect(form.checkValidity(), 'empty and required').to.be.false;
        inner().focus();
        await sendKeys({ type: 'hi' });
        await el.updateComplete;
        expect(new FormData(form).get('q')).to.equal('hi');
        expect(form.checkValidity()).to.be.true;
      }
    }

    for (const [name, on, off] of [['property, property', property, property], ['attribute, attribute', attribute, attribute],
      ['property, attribute', property, attribute], ['attribute, property', attribute, property]] as const) {
      it(`${tag}: disabled and enabled by ${name}`, async () => {
        const p = await make();
        on(p.el, true); expect(await p.off()).to.be.true;
        off(p.el, false); expect(await p.off()).to.be.false;
        expect(p.el.hasAttribute('disabled')).to.be.false;
        await works(p);
      });
    }

    /* no value is not disabled, as for a native control */
    for (const none of [undefined, null]) it(`${tag}: disabled = ${none} is enabled`, async () => {
      for (const when of ['enabled', 'disabled by property', 'disabled by attribute', 'not yet rendered']) {
        const p = await make(when === 'not yet rendered' ? el => { el.disabled = none as never; } : undefined);
        if (when === 'disabled by property') p.el.disabled = true;
        if (when === 'disabled by attribute') p.el.setAttribute('disabled', '');
        await p.off();
        p.el.disabled = none as never;
        expect(await p.off(), when).to.be.false;
        expect(p.el.hasAttribute('disabled'), when).to.be.false;
      }
      await works(await make(el => { el.disabled = none as never; }));
    });

    for (const own of [false, true]) it(`${tag}: in a fieldset disabled and enabled again, ${own ? 'disabled itself too' : 'not disabled itself'}`, async () => {
      const p = await make();
      if (own) p.el.disabled = true;
      p.set.disabled = true; expect(await p.off()).to.be.true;
      p.set.disabled = false; expect(await p.off()).to.equal(own);
      if (own) {
        /* and the other way round: its own goes first, the fieldset still holds it */
        p.set.disabled = true; p.el.disabled = false; expect(await p.off()).to.be.true;
        p.set.disabled = false; expect(await p.off()).to.be.false;
      }
      await works(p);
    });
  }
});
