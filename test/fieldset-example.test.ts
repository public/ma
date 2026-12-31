import { expect, nextFrame } from '@open-wc/testing';
import { executeServerCommand, sendKeys, setViewport } from '@web/test-runner-commands';
import { checkPage, halfBaselinePx } from '../src/core/checks.js';

/* Exercise the exact native group and app CSS published in the form-layout reference. */
describe('the documented fieldset in a form', () => {
  let host: HTMLElement, style: HTMLStyleElement;
  beforeEach(async () => {
    const md = await (await fetch('/docs/reference/css.md')).text();
    const section = md.split('A `fieldset` is placed in the field columns')[1]!.split('## Rooms')[0]!;
    const markup = section.match(/```html\n([\s\S]*?)```/)![1]!;
    const css = section.match(/```css\n([\s\S]*?)```/)![1]!;
    style = document.createElement('style'); style.textContent = css; document.head.append(style);
    host = document.createElement('main'); host.className = 'ma-grid';
    host.innerHTML = `<form class="ma-form">${markup}<div class="ma-form-actions"><button>Save</button></div></form>`;
    document.body.append(host);
    await document.fonts.ready; await nextFrame(); await nextFrame();
  });
  afterEach(async () => { host.remove(); style.remove(); await executeServerCommand('switch-tab'); });

  for (const width of [390, 1280]) for (const size of [3, 4]) it(`keeps the native group on rhythm at ${width}px, control ${size}`, async () => {
    await setViewport({ width, height: 900 });
    host.querySelector('form')!.style.setProperty('--ma-control', String(size));
    await nextFrame(); await nextFrame();
    const group = host.querySelector('fieldset')!, labels = [...group.querySelectorAll('label')];
    expect(group.querySelector('legend')!.textContent).to.equal('Digest');
    expect([...group.querySelectorAll('input')].map(x => x.name)).to.deep.equal(['digest', 'digest']);
    const boxes = labels.map(x => x.getBoundingClientRect());
    expect(boxes[0]!.top, 'choices align').to.be.closeTo(boxes[1]!.top, .5);
    expect(boxes[1]!.left, 'choices do not overlap').to.be.at.least(boxes[0]!.right);
    expect(boxes[0]!.height, 'full control-height target').to.be.closeTo(halfBaselinePx() * size, .75);
    expect(host.querySelector('.ma-form-actions')!.getBoundingClientRect().top - Math.max(...boxes.map(b => b.bottom)), 'normal form gap after choices').to.be.closeTo(halfBaselinePx(), .75);
    expect(checkPage(host).map(f => f.detail)).to.deep.equal([]);
    const names = await executeServerCommand('ax', { role: 'group' }) as string[];
    expect(names).to.include('Digest');
  });

  it('wraps choices in a narrow field without overlapping', async () => {
    const group = host.querySelector('fieldset')!;
    group.style.width = '110px';
    await nextFrame();
    const [first, second] = [...group.querySelectorAll('label')].map(label => label.getBoundingClientRect());
    expect(second!.top - first!.bottom, 'wrapped targets stay apart').to.be.closeTo(halfBaselinePx(), .75);
    expect(host.querySelector('.ma-form-actions')!.getBoundingClientRect().top - second!.bottom, 'normal gap after wrapped choice').to.be.closeTo(halfBaselinePx(), .75);
  });

  it('keeps native arrow selection, focus and Tab out of the group', async () => {
    await setViewport({ width: 390, height: 900 });
    const [daily, weekly] = [...host.querySelectorAll<HTMLInputElement>('input[type=radio]')];
    daily!.focus();
    expect(document.activeElement).to.equal(daily);
    await sendKeys({ press: 'ArrowRight' });
    expect(weekly!.checked).to.equal(true);
    expect(document.activeElement).to.equal(weekly);
    expect(getComputedStyle(weekly!).outlineStyle).not.to.equal('none');
    await sendKeys({ press: 'Tab' });
    expect(document.activeElement).to.equal(host.querySelector('button'));
  });
});
