import { expect } from '@open-wc/testing';
import { sendKeys, sendMouse, resetMouse } from '@web/test-runner-commands';

/* docs/configure.html: a value its token can't take is refused on its field, saved nowhere and
   applied to no page; one saved before is ignored everywhere. Pages load in a frame, which shares
   this page's storage. */
const KEY = 'ma-docs-token';
type Field = HTMLElement & { value: string; refused: boolean };

let frame: HTMLIFrameElement;
const loaded = () => new Promise<void>(done => frame.addEventListener('load', () => done(), { once: true }));
async function open(page: string): Promise<Document> {
  frame?.remove();
  frame = document.createElement('iframe');
  frame.style.cssText = 'width:390px;height:700px';
  document.body.append(frame);
  const load = loaded();
  frame.src = `/docs/${page}.html`;
  await load;
  return frame.contentDocument!;
}
const field = (doc: Document, name: string) => doc.querySelector<Field>(`[data-token="${name}"]`)!;
const settle = () => new Promise(r => setTimeout(r, 30));
/* as the browser does it: an input event for each keystroke, a change when the value is finished */
async function type(f: Field, value: string, finish = true) {
  const input = f.shadowRoot!.querySelector('input')!;
  input.value = value;
  input.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true }));
  if (finish) input.dispatchEvent(new Event('change'));
  await settle();
}
const message = (f: Field) => f.shadowRoot!.querySelector('.msg')!.textContent!.trim();
const applied = (doc: Document, name: string) => doc.documentElement.style.getPropertyValue(name);
const clear = () => Object.keys(localStorage).filter(k => k.startsWith(KEY)).forEach(k => localStorage.removeItem(k));

const REFUSED: Record<string, [string, string[]]> = {
  '--ma-ratio': ['Use a number from 1 to 1.8', ['garbage', '0', '-1.5', '40', '1.5px', 'inherit', 'var(--ma-ratio)']],
  '--ma-unit': ['Use a length from 0.5rem to 1.5rem, or 8px to 24px', ['garbage', '0', '-1rem', '400px', '15', '15%', '100%', 'initial', 'var(--ma-r3)', '1rem !important']],
  '--ma-columns': ['Use a whole number from 6 to 16', ['garbage', '0', '-12', '1000', '12.5', '12px', 'unset']],
  '--ma-a': ['Use a CSS colour, such as #ff48b0', ['garbage', '12', '#ff48b', 'inherit', 'var(--nothing)', 'var(--ma-a)', 'var(--ma-focus)', 'var(--ma-a, red)', 'var(--ma-b, var(--ma-a))']],
};
const TAKEN: Record<string, string[]> = {
  '--ma-ratio': ['1', '1.25', '1.8', 'calc(1 + 0.5)'],
  '--ma-unit': ['8px', '15px', '1rem', '1.2em', 'calc(1rem + 2px)', 'clamp(14px, 4vw, 18px)', '12pt'],
  '--ma-columns': ['6', '12', '16', 'calc(6 + 6)'],
  '--ma-a': ['red', '#0a7', 'rgb(10 20 30 / .5)', 'oklch(60% .2 20)', 'var(--ma-b)'],
};

describe('the configure page', function (this: { timeout(ms: number): void }) {
  this.timeout(30000);
  beforeEach(clear);
  afterEach(() => { clear(); frame.remove(); });

  for (const [name, [why, values]] of Object.entries(REFUSED)) it(`refuses what ${name} can't take`, async () => {
    const doc = await open('configure'), f = field(doc, name);
    for (const value of values) {
      await type(f, value);
      expect([value, f.refused, message(f)]).to.deep.equal([value, true, why]);
      expect(localStorage.getItem(KEY + name), value).to.equal(null);
      expect(applied(doc, name), value).to.equal('');
    }
  });

  for (const [name, values] of Object.entries(TAKEN)) it(`takes what ${name} can`, async () => {
    const doc = await open('configure'), f = field(doc, name);
    for (const value of values) {
      await type(f, value);
      expect([value, f.refused, localStorage.getItem(KEY + name), applied(doc, name)]).to.deep.equal([value, false, value, value]);
    }
    await type(f, '');
    expect([f.refused, localStorage.getItem(KEY + name), applied(doc, name)]).to.deep.equal([false, null, '']);
  });

  /* the root size follows the reader's text size, and steps up on a wide window */
  for (const root of [16, 18, 27, 36]) it(`judges the unit by a ${root}px root size`, async () => {
    const doc = await open('configure'), f = field(doc, '--ma-unit');
    doc.documentElement.style.fontSize = `${root}px`;
    for (const name of Object.keys(TAKEN)) {
      const input = field(doc, name).shadowRoot!.querySelector('input')!;
      input.dispatchEvent(new FocusEvent('focusout', { bubbles: true, composed: true }));
      await settle();
      expect([name, field(doc, name).refused]).to.deep.equal([name, false]);
    }
    for (const value of ['1rem', '1.5rem', '0.5rem', '15px']) {
      await type(f, value);
      expect([value, f.refused, applied(doc, '--ma-unit')]).to.deep.equal([value, false, value]);
    }
    for (const value of ['0', '5rem', '400px']) {
      await type(f, value);
      expect([value, f.refused]).to.deep.equal([value, true]);
    }
  });

  it('says nothing and changes nothing while a value is being typed', async () => {
    const doc = await open('configure'), f = field(doc, '--ma-columns');
    for (const value of ['', '1']) {
      await type(f, value, false);
      expect([f.refused, localStorage.getItem(KEY + '--ma-columns'), applied(doc, '--ma-columns')]).to.deep.equal([false, null, '']);
    }
  });

  it('stores nothing when each field is only focused and left', async () => {
    const doc = await open('configure');
    for (const name of Object.keys(TAKEN)) {
      const f = field(doc, name);
      f.focus();
      f.blur();
      f.shadowRoot!.querySelector('input')!.dispatchEvent(new FocusEvent('focusout', { bubbles: true, composed: true }));
      await settle();
      expect([name, f.refused, localStorage.getItem(KEY + name), applied(doc, name)]).to.deep.equal([name, false, null, '']);
    }
  });

  it('says why again on leaving a refused value that was edited and put back', async () => {
    const doc = await open('configure'), f = field(doc, '--ma-columns');
    await type(f, '100');
    await type(f, '1000', false);
    await type(f, '100', false);
    f.shadowRoot!.querySelector('input')!.dispatchEvent(new FocusEvent('focusout', { bubbles: true, composed: true }));
    await settle();
    expect([f.refused, localStorage.getItem(KEY + '--ma-columns')]).to.deep.equal([true, null]);
  });

  it('ignores a bad value saved before, on every page, and shows it refused', async () => {
    localStorage.setItem(KEY + '--ma-unit', 'garbage');
    localStorage.setItem(KEY + '--ma-columns', '8');
    const rooms = await open('rooms');
    expect([applied(rooms, '--ma-unit'), applied(rooms, '--ma-columns')]).to.deep.equal(['', '8']);
    const doc = await open('configure'), f = field(doc, '--ma-unit');
    await settle();
    expect(f.hasAttribute('data-jolt')).to.equal(false);
    expect([f.value, f.refused, message(f), applied(doc, '--ma-unit')]).to.deep.equal(['garbage', true, 'Use a length from 0.5rem to 1.5rem, or 8px to 24px', '']);
  });

  it('Reset works by mouse while a changed value is still in its field', async () => {
    const doc = await open('configure'), f = field(doc, '--ma-unit');
    frame.style.cssText = 'width:390px;height:700px;position:fixed;left:0;top:0;border:0;z-index:1';
    f.focus();
    f.shadowRoot!.querySelector('input')!.select();
    await sendKeys({ type: '24px' });
    doc.getElementById('reset')!.scrollIntoView({ block: 'center' });
    const box = doc.getElementById('reset')!.getBoundingClientRect();
    let reloaded = false;
    loaded().then(() => { reloaded = true; });
    await sendMouse({ type: 'click', position: [Math.round(box.x + box.width / 2), Math.round(box.y + box.height / 2)] });
    await new Promise(r => setTimeout(r, 1000));
    await resetMouse();
    expect([reloaded, localStorage.getItem(KEY + '--ma-unit')]).to.deep.equal([true, null]);
  });

  it('Reset drops what was saved', async () => {
    const doc = await open('configure');
    await type(field(doc, '--ma-unit'), '15px');
    const load = loaded();
    doc.getElementById('reset')!.click();
    await load;
    expect(localStorage.getItem(KEY + '--ma-unit')).to.equal(null);
    expect([field(frame.contentDocument!, '--ma-unit').value, applied(frame.contentDocument!, '--ma-unit')]).to.deep.equal(['1rem', '']);
  });
});
