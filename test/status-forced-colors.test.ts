import { fixture, html, expect, nextFrame } from '@open-wc/testing';
import { emulateMedia, executeServerCommand } from '@web/test-runner-commands';
import { pixels, differ } from './pixels.js';
import '../src/elements/ma-status.js';
import '../src/elements/ma-button.js';
import '../src/elements/ma-field.js';

const forced = (value: 'active' | 'none') => executeServerCommand('forced-colors', value);
const states = ['passed', 'failed', 'running', 'queued', 'needs-you', 'skipped'];
const inkCount = (p: Uint8ClampedArray) => {
  let n = 0;
  for (let i = 0; i < p.length; i += 4) if (Math.max(Math.abs(p[i]! - p[0]!), Math.abs(p[i + 1]! - p[1]!), Math.abs(p[i + 2]! - p[2]!)) > 30) n++;
  return n;
};

describe('status and controls in forced colours', () => {
  afterEach(async () => { await forced('none'); await emulateMedia({ reducedMotion: 'no-preference', colorScheme: 'light' }); });
  it('keeps every status shape painted, and the running arc distinct from the ring', async () => {
    await forced('active'); await emulateMedia({ reducedMotion: 'reduce' });
    for (const theme of ['ma-light', 'ma-dark']) {
      const board = await fixture<HTMLDivElement>(html`<div class=${theme} style="display:flex; gap:10px">${states.map(s => html`<span style="display:grid;place-items:center;width:32px;height:32px"><ma-status state=${s}></ma-status></span>`)}</div>`);
      await nextFrame();
      const pictures = await Promise.all([...board.children].map(pixels));
      pictures.forEach((p, i) => expect(inkCount(p), `${theme} ${states[i]}`).to.be.above(5));
      expect(differ(pictures[2]!, pictures[3]!), `${theme} running vs queued`).to.be.above(20);
    }
  });
  it('shows which radio is chosen and retains sheet and button edges', async () => {
    await forced('active');
    const board = await fixture<HTMLDivElement>(html`<div><input type="radio" name="test-radio" checked><input type="radio" name="test-radio"><button class="ma-quiet">Cancel</button><button class="ma-filter" aria-pressed="true">Failed</button><ma-button variant="quiet">Review</ma-button><input type="text"><ma-field label="Branch"></ma-field><dialog class="ma-sheet"><p>Settings</p></dialog></div>`);
    const [chosen, other] = [...board.querySelectorAll<HTMLInputElement>('input')];
    const chosenPixels = await pixels(chosen!), otherPixels = await pixels(other!);
    expect(differ(chosenPixels, otherPixels), 'chosen radio differs').to.be.above(20);
    expect(inkCount(chosenPixels), 'radio paints').to.be.above(5);
    chosen!.focus({ focusVisible: true } as FocusOptions);
    const system = document.createElement('span'); system.style.color = 'Highlight'; board.append(system);
    expect(getComputedStyle(chosen!).outlineColor, 'radio focus uses system highlight').to.equal(getComputedStyle(system).color);
    const native = board.querySelector<HTMLButtonElement>('button')!;
    const button = board.querySelector('ma-button')!.shadowRoot!.querySelector('button')!;
    expect(getComputedStyle(native).borderTopWidth).to.equal('1px');
    const filter = board.querySelector<HTMLButtonElement>('.ma-filter')!;
    expect(getComputedStyle(filter).borderTopWidth).to.equal('1px');
    expect(getComputedStyle(filter).backgroundColor).to.equal(getComputedStyle(system).color);
    expect(getComputedStyle(button).borderTopWidth).to.equal('1px');
    const text = board.querySelector<HTMLInputElement>('input[type=text]')!;
    const field = board.querySelector('ma-field')!.shadowRoot!.querySelector('input')!;
    expect(getComputedStyle(text).borderTopWidth).to.equal('1px');
    expect(getComputedStyle(field).borderTopWidth).to.equal('1px');
    field.focus({ focusVisible: true } as FocusOptions);
    expect(getComputedStyle(field).outlineColor, 'field focus uses system highlight').to.equal(getComputedStyle(system).color);
    const dialog = board.querySelector('dialog')!; dialog.showModal();
    expect(getComputedStyle(dialog).borderTopWidth).to.equal('1px');
    dialog.close();
  });
  it('keeps system-colour edges across mismatched page and system themes without changing textarea height', async () => {
    await emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
    const board = await fixture<HTMLDivElement>(html`<div class="ma-dark" style="--ma-t2:0s">
      <input type="radio" name="chosen" checked><input type="radio" name="chosen">
      <button disabled>Disabled</button><input type="text" disabled><textarea rows="3">Notes</textarea>
    </div>`);
    const textarea = board.querySelector('textarea')!, height = textarea.getBoundingClientRect().height;
    await forced('active'); await nextFrame();
    const colour = (name: string) => { const el = document.createElement('span'); el.style.color = name; board.append(el); return getComputedStyle(el).color; };
    const canvasText = colour('CanvasText'), grayText = colour('GrayText');
    const [chosen, other] = [...board.querySelectorAll<HTMLInputElement>('input[type=radio]')];
    expect(getComputedStyle(chosen!).boxShadow, 'checked ring uses system text').to.include(canvasText);
    other!.focus();
    expect(getComputedStyle(other!).boxShadow, 'focused ring uses system text').to.include(canvasText);
    expect(getComputedStyle(board.querySelector('button')!).borderTopColor, 'disabled button edge').to.equal(grayText);
    expect(getComputedStyle(board.querySelector('input[type=text]')!).borderTopColor, 'disabled field edge').to.equal(grayText);
    expect(textarea.getBoundingClientRect().height, 'textarea stays on its rhythm').to.be.closeTo(height, .01);
  });
  it('uses the chip running arc geometry', async () => {
    await emulateMedia({ reducedMotion: 'reduce' });
    const board = await fixture<HTMLDivElement>(html`<div><ma-status state="running"></ma-status><span class="ma-chip" data-shape="arc">Running</span></div>`);
    const status = getComputedStyle(board.querySelector('ma-status')!.shadowRoot!.querySelector('i')!);
    const chip = getComputedStyle(board.querySelector('.ma-chip')!, '::before');
    expect(status.backgroundImage).to.include('225deg');
    expect(status.backgroundImage).to.include('75%');
    expect(status.maskImage).to.equal(chip.maskImage);
    expect(status.animationDuration).to.equal(chip.animationDuration);
  });
});
