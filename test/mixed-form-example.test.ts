import { expect } from '@open-wc/testing';
import { sendKeys } from '@web/test-runner-commands';
import '../src/elements/ma-field.js';
import type { MaField } from '../src/components/ma-field.js';

/* Exercise the published example itself, with its stand-in response held until the test releases it. */
describe('mixed form example while awaiting a response', () => {
  let form: HTMLFormElement, branch: MaField, input: HTMLInputElement, requester: HTMLInputElement, button: HTMLButtonElement;
  let finish: (response: { accepted: boolean }) => void;
  beforeEach(async () => {
    const md = await (await fetch('/docs/how-to/build-a-mixed-form.md')).text();
    const markup = md.match(/```html\n([\s\S]*?)```/)![1];
    let script = md.match(/```js\n([\s\S]*?)```/)![1].replace("import 'ma/elements/ma-field.js';", '');
    script = script.replace(/async function startRun\(data\) \{[\s\S]*?\n\}/, 'function startRun(data) { return new Promise(resolve => { window.finishMixedForm = resolve; }); }');
    const host = document.createElement('div'); host.id = 'fixture-mixed'; host.innerHTML = markup; document.body.append(host);
    form = host.querySelector('form')!; branch = form.querySelector('ma-field') as MaField; requester = form.querySelector('#requester')!; button = form.querySelector('button')!;
    await branch.updateComplete; input = branch.shadowRoot!.querySelector('input')!;
    new Function(script)();
    finish = response => (window as unknown as { finishMixedForm: (r: { accepted: boolean }) => void }).finishMixedForm(response);
    branch.value = 'main'; requester.value = 'Someone'; await branch.updateComplete;
  });
  afterEach(() => document.querySelector('#fixture-mixed')?.remove());
  const settle = () => new Promise(resolve => setTimeout(resolve, 0));
  it('focuses Branch when nobody interacts while waiting', async () => {
    button.focus(); form.requestSubmit(); finish({ accepted: false }); await settle();
    expect(document.activeElement === branch, 'Branch gets focus').to.equal(true); expect(branch.refused).to.equal(true);
  });
  for (const action of ['pointer', 'keyboard', 'focus'] as const) it(`does not steal focus after ${action} movement away and back`, async () => {
    button.focus(); form.requestSubmit();
    if (action === 'pointer') requester.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, composed: true }));
    if (action === 'keyboard') requester.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, composed: true }));
    requester.focus(); button.focus();
    finish({ accepted: false }); await settle();
    expect(document.activeElement === button, 'button retains focus').to.equal(true); expect(branch.refused).to.equal(true);
  });
  it('reports the submitted branch when the user edits it while waiting', async () => {
    button.focus(); form.requestSubmit(); branch.value = 'next'; await branch.updateComplete;
    input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    finish({ accepted: false }); await settle();
    expect(form.querySelector('.run-result')!.textContent).to.equal('Branch main was refused');
    expect(branch.refused).to.equal(false);
  });
  it('reports an accepted request for the submitted branch', async () => {
    button.focus(); form.requestSubmit(); finish({ accepted: true }); await settle();
    expect(form.querySelector('.run-result')!.textContent).to.equal('Run requested for main');
  });
  it('keeps native required validation, Enter submission and the refused-branch guard', async () => {
    requester.value = ''; button.focus(); form.requestSubmit();
    expect(document.activeElement === requester, 'native invalid control receives focus').to.equal(true);
    requester.value = 'Someone'; branch.focus();
    await sendKeys({ press: 'Enter' });
    expect(form.querySelector('.run-result')!.textContent).to.equal('Requesting run…');
    finish({ accepted: false }); await settle();
    expect(branch.refused).to.equal(true);
    form.requestSubmit();
    expect(form.querySelector('.run-result')!.textContent).to.equal('');
  });
  it('preserves the caret after arrow movement on the Branch field', async () => {
    branch.focus(); form.requestSubmit(); input.setSelectionRange(1, 1);
    let refocuses = 0; const focus = branch.focus.bind(branch);
    branch.focus = (...args) => { refocuses++; focus(...args); };
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, composed: true }));
    finish({ accepted: false }); await settle();
    expect(document.activeElement === branch, 'Branch retains focus').to.equal(true); expect(input.selectionStart).to.equal(1); expect(refocuses).to.equal(0);
  });
});
