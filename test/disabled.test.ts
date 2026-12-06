import { fixture, html, expect, nextFrame } from '@open-wc/testing';
import { sendMouse, resetMouse } from '@web/test-runner-commands';
import '../src/elements/ma-button.js';
import { contrast, token, over } from './contrast.js';
import { onRhythm } from './rhythm.js';

/* the control's surface (its fill, or the page where it has none), its edge, and its label */
function looks(el: Element, page: string) {
  const cs = getComputedStyle(el);
  const fill = cs.backgroundColor === 'rgba(0, 0, 0, 0)' ? page : over(cs.backgroundColor, page);
  const edge = cs.boxShadow.match(/rgba?\([^)]*\)/)?.[0];
  return { cs, fill, edge, label: cs.color };
}

describe('disabled controls', () => {
  for (const theme of ['ma-light', 'ma-dark']) {
    it(`${theme}: a disabled button is 3:1 against the page and its label 4.5:1, with no wash`, async () => {
      const f = await fixture(html`<div class=${theme} style="padding: 8px">
        <button disabled>Rerun</button><button class="ma-quiet" disabled>Cancel</button>
        <button class="ma-filter" disabled>Failed <span class="ma-n">3</span></button><button class="ma-filter" aria-pressed="true" disabled>Passed</button>
        <ma-button disabled>Deploy</ma-button><ma-button variant="quiet" disabled>Skip</ma-button></div>`);
      const page = token(f, '--ma-bg');
      const controls = [...f.querySelectorAll('button'), ...[...f.querySelectorAll('ma-button')].map(b => b.shadowRoot!.querySelector('button')!)];
      expect(controls.length).to.equal(6);
      for (const el of controls) {
        const { cs, fill, edge, label } = looks(el, page);
        const name = `${theme} ${el.outerHTML.slice(0, 60)}`;
        expect(cs.opacity, name).to.equal('1');
        expect(Math.max(contrast(fill, page), edge ? contrast(edge, page) : 0), name).to.be.at.least(3);
        expect(contrast(label, fill), name).to.be.at.least(4.5);
      }
      const n = f.querySelector('.ma-n')!;
      expect(getComputedStyle(n).opacity).to.equal('1');
    });
  }
  it('a disabled link-button keeps 4.5:1 on the page and takes no fill', async () => {
    for (const theme of ['ma-light', 'ma-dark']) {
      const f = await fixture(html`<div class=${theme}><button class="ma-link" disabled>Show all</button></div>`);
      const b = f.querySelector('button')!, page = token(f, '--ma-bg');
      expect(getComputedStyle(b).backgroundColor).to.equal('rgba(0, 0, 0, 0)');
      expect(contrast(getComputedStyle(b).color, page), theme).to.be.at.least(4.5);
    }
  });
  it('looks different from the enabled button, and keeps its height', async () => {
    const f = await fixture(html`<div><button>Rerun</button><button disabled>Rerun</button></div>`);
    const [on, off] = f.children;
    expect(getComputedStyle(on).backgroundColor).to.not.equal(getComputedStyle(off).backgroundColor);
    expect(Math.round(onRhythm(off).units)).to.equal(3);
  });
  it('a disabled checkbox shows its state without a wash', async () => {
    const f = await fixture(html`<div class="ma-light"><label><input type="checkbox" checked disabled> Keep logs</label></div>`);
    const box = f.querySelector('input')!;
    expect(getComputedStyle(box).opacity).to.equal('1');
    expect(getComputedStyle(box).backgroundColor).to.equal(token(f, '--ma-disabled-edge'));
    expect(getComputedStyle(f.querySelector('label')!).color).to.equal(token(f, '--ma-disabled-fg'));
  });
});

describe('filter hover', () => {
  afterEach(() => resetMouse());
  it('does not override the pressed fill', async () => {
    const f = await fixture(html`<div class="ma-filters"><button class="ma-filter" aria-pressed="true">Failed</button><button class="ma-filter" aria-pressed="false">Passed</button></div>`);
    const [on, off] = f.children as HTMLCollectionOf<HTMLElement>;
    const pressed = getComputedStyle(on).backgroundColor;
    for (const el of [on, off]) {
      const r = el.getBoundingClientRect();
      await sendMouse({ type: 'move', position: [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)] });
      await nextFrame();
    }
    await sendMouse({ type: 'move', position: [Math.round(on.getBoundingClientRect().left + 5), Math.round(on.getBoundingClientRect().top + 5)] });
    await new Promise(r => setTimeout(r, 450)); // past the hover transition
    expect(on.matches(':hover')).to.be.true;
    expect(getComputedStyle(on).backgroundColor).to.equal(pressed);
    expect(getComputedStyle(on).backgroundColor).to.equal(token(f, '--ma-fg'));
    expect(contrast(getComputedStyle(on).color, getComputedStyle(on).backgroundColor)).to.be.at.least(4.5);
  });
  it('still answers on an unselected chip', async () => {
    const f = await fixture(html`<div class="ma-filters"><button class="ma-filter" aria-pressed="false">Passed</button></div>`);
    const b = f.firstElementChild as HTMLElement, r = b.getBoundingClientRect();
    await sendMouse({ type: 'move', position: [Math.round(r.left + 5), Math.round(r.top + 5)] });
    await new Promise(res => setTimeout(res, 450));
    expect(getComputedStyle(b).backgroundColor).to.equal(token(f, '--ma-raised'));
  });
});
