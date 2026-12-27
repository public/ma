import { fixture, html, expect } from '@open-wc/testing';
import { sendMouse, sendKeys, resetMouse } from '@web/test-runner-commands';
import '../src/elements/ma-button.js';
import '../src/elements/ma-field.js';

/* What a click on an ma-button does to its form, beside a native button in the same test */
describe('a click on ma-button is cancelled as a native button’s', () => {
  const tags = ['button', 'ma-button'] as const;
  const undo: (() => void)[] = [];
  afterEach(async () => { undo.splice(0).forEach(f => f()); await resetMouse(); });
  const listen = (on: EventTarget, type: string, f: (e: Event) => void, capture = false) => {
    on.addEventListener(type, f, capture);
    undo.push(() => on.removeEventListener(type, f, capture));
  };

  async function form(tag: typeof tags[number], type: string, fields = '<input name="q" value="x">') {
    const box = await fixture<HTMLDivElement>(html`<div></div>`);
    box.innerHTML = `<form><div>${fields}<${tag} type="${type}" name="action" value="go"><span>Go</span></${tag}></div></form>`;
    const f = box.querySelector('form')!, button = f.querySelector<HTMLElement>(tag)!;
    await (button as { updateComplete?: Promise<unknown> }).updateComplete;
    /* what reaches the document: each submission with what it sends, and each reset */
    const done: string[] = [];
    listen(document, 'submit', e => { done.push(`submit ${new URLSearchParams(new FormData(e.target as HTMLFormElement, (e as SubmitEvent).submitter) as never)}`); e.preventDefault(); });
    listen(document, 'reset', () => done.push('reset'));
    return { f, button, done };
  }
  const click = async (el: Element) => {
    const r = el.getBoundingClientRect();
    await sendMouse({ type: 'click', position: [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)] });
  };
  const inner = (b: HTMLElement) => b.shadowRoot?.querySelector('button') ?? b;
  /* a pointer on the button, a pointer on its slotted content, the keys, and a script */
  const ways: [string, (b: HTMLElement) => unknown][] = [
    ['pointer', b => click(b)],
    ['pointer on the content', b => click(b.querySelector('span')!)],
    ['Enter', async b => { b.focus(); await sendKeys({ press: 'Enter' }); }],
    ['Space', async b => { b.focus(); await sendKeys({ press: 'Space' }); }],
    ['click()', b => inner(b).click()],
  ];

  for (const type of ['submit', 'reset']) {
    const once = type === 'submit' ? 'submit q=x&action=go' : 'reset';
    for (const [way, press] of ways) it(`acts once on ${way}, type=${type}`, async () => {
      for (const tag of tags) {
        const { f, button, done } = await form(tag, type);
        await press(button);
        /* a native submit button's name and value, as sent */
        expect(done, tag).to.deep.equal([once]);
        expect(new FormData(f).has('action'), tag).to.be.false;
      }
    });

    for (const spot of ['button', 'ancestor', 'form', 'document', 'window']) for (const capture of [true, false]) {
      it(`${type}: ${spot}, ${capture ? 'capture' : 'bubble'}`, async () => {
        for (const [call, expected] of [['preventDefault', []], ['stopPropagation', [once]], ['stopImmediatePropagation', [once]]] as const) {
          for (const tag of tags) for (const [way, press] of [ways[0]!, ways[4]!]) {
            const { f, button, done } = await form(tag, type);
            const on = { button, ancestor: f.firstElementChild!, form: f, document, window }[spot]!;
            listen(on, 'click', e => e[call](), capture);
            await press(button);
            expect(done, `${tag} ${way} ${call}`).to.deep.equal(expected);
            undo.splice(0).forEach(u => u());
          }
        }
      });
    }

    it(`${type}: a disabled button or fieldset does nothing`, async () => {
      for (const tag of tags) {
        const { f, button, done } = await form(tag, type, '<fieldset></fieldset>');
        button.setAttribute('disabled', '');
        await (button as { updateComplete?: Promise<unknown> }).updateComplete;
        await click(button); inner(button).click();
        button.removeAttribute('disabled');
        const set = f.querySelector('fieldset')!; set.append(button); set.disabled = true;
        await (button as { updateComplete?: Promise<unknown> }).updateComplete;
        await click(button); inner(button).click();
        expect(done, tag).to.deep.equal([]);
      }
    });

    /* what a click listener changes counts, as for a native button */
    const changes: [string, (b: HTMLElement, f: HTMLFormElement) => void][] = [
      ['disables the button', b => { (b as HTMLButtonElement).disabled = true; }],
      ['removes it', b => b.remove()],
      ['removes the form', (_, f) => f.remove()],
    ];
    for (const [what, change] of changes) it(`${type}: nothing after a listener ${what}`, async () => {
      for (const tag of tags) for (const [way, press] of [ways[0]!, ways[4]!]) {
        const { f, button, done } = await form(tag, type);
        listen(button, 'click', () => change(button, f));
        await press(button);
        expect(done, `${tag} ${way}`).to.deep.equal([]);
        undo.splice(0).forEach(u => u());
      }
    });
  }

  for (const [field, markup] of [['an ma-field', '<ma-field name="q" label="Q" value="x"></ma-field>'], ['a native field', '<input name="q" value="x">']]) {
    it(`Enter in ${field} submits once; in an ma-field, stopping the click stops it`, async () => {
      const { f, done } = await form('ma-button', 'submit', markup);
      const el = f.querySelector<HTMLElement>('input, ma-field')!;
      await (el as { updateComplete?: Promise<unknown> }).updateComplete;
      el.focus(); await sendKeys({ press: 'Enter' });
      /* Enter in a native field makes no click on an ma-button: the browser submits the form itself */
      expect(done).to.deep.equal([field === 'an ma-field' ? 'submit q=x&action=go' : 'submit q=x']);
      if (field !== 'an ma-field') return;
      listen(window, 'click', e => e.preventDefault());
      await sendKeys({ press: 'Enter' });
      expect(done.length).to.equal(1);
    });
  }
});
