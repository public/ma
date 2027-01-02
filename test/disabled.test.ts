import { fixture, html, expect, nextFrame } from '@open-wc/testing';
import { sendMouse, resetMouse, executeServerCommand } from '@web/test-runner-commands';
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

describe('disabled row actions', () => {
  const forced = (value: 'active' | 'none') => executeServerCommand('forced-colors', value);
  afterEach(async () => { await forced('none'); await resetMouse(); delete document.documentElement.dataset.maPair; });
  for (const theme of ['ma-light', 'ma-dark']) for (const pair of ['a', 'b']) {
    it(`${theme} pair ${pair}: disabled actions stand apart at rest and keep their look on hover`, async () => {
      document.documentElement.dataset.maPair = pair;
      const f = await fixture(html`<div class=${theme}><div class="ma-row-actions">
        <button id="enabled">Renew</button><button id="native" disabled>Renew</button>
        <button id="aria-btn" class="ma-btn" aria-disabled="true">Renew</button>
        <a id="aria-link" class="ma-btn" href="#" aria-disabled="true">Renew</a>
      </div></div>`);
      const page = token(f, '--ma-bg'), els = [...f.querySelectorAll('button, a')] as HTMLElement[];
      const [on, nat, abtn, alink] = els;
      const box = (e: Element) => e.getBoundingClientRect();
      for (const e of els) {
        expect(Math.round(box(e).height), e.outerHTML).to.equal(Math.round(box(on).height));
        expect(getComputedStyle(e).padding, e.outerHTML).to.equal(getComputedStyle(on).padding);
      }
      const rest = els.map(e => { const cs = getComputedStyle(e); return { bg: cs.backgroundColor, color: cs.color, shadow: cs.boxShadow }; });
      expect(rest[0]!.bg).to.equal('rgba(0, 0, 0, 0)');
      expect(rest[0]!.color).to.equal(token(f, '--ma-fg'));
      expect(rest[0]!.shadow).to.contain(token(f, '--ma-rule'));
      for (const i of [1, 2, 3]) {
        const r = rest[i]!, name = `${theme} ${pair} ${els[i]!.outerHTML}`;
        expect(r.bg, name).to.equal(token(f, '--ma-disabled-bg'));
        expect(r.color, name).to.equal(token(f, '--ma-disabled-fg'));
        expect(r.shadow, name).to.contain(token(f, '--ma-disabled-edge'));
        expect(r.bg, name).to.not.equal(rest[0]!.bg);
        expect(r.color, name).to.not.equal(rest[0]!.color);
        expect(r.shadow, name).to.not.equal(rest[0]!.shadow);
        const fill = over(r.bg, page);
        expect(contrast(r.color, fill), `${name} label`).to.be.at.least(4.5);
        const edge = r.shadow.match(/rgba?\([^)]*\)/)?.[0];
        expect(edge && contrast(edge, fill), `${name} edge`).to.be.at.least(3);
      }
      for (const [i, e] of els.entries()) {
        const r = box(e);
        await sendMouse({ type: 'move', position: [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)] });
        document.getAnimations().forEach(a => a.finish());
        expect(e.matches(':hover'), e.outerHTML).to.be.true;
        const cs = getComputedStyle(e), name = `${theme} ${pair} hover ${e.outerHTML}`;
        if (i === 0) expect(cs.backgroundColor, name).to.equal(token(f, '--ma-raised'));
        else {
          expect(cs.backgroundColor, name).to.equal(rest[i]!.bg);
          expect(cs.color, name).to.equal(rest[i]!.color);
          expect(cs.boxShadow, name).to.equal(rest[i]!.shadow);
        }
      }
      await resetMouse();
      alink!.focus({ focusVisible: true } as FocusOptions);
      expect(document.activeElement, 'aria-disabled link stays focusable').to.equal(alink);
      expect(alink!.matches(':focus-visible'), 'keyboard focus').to.be.true;
      expect(getComputedStyle(alink!).outlineStyle, 'focus ring').not.to.equal('none');
      await forced('active');
      document.getAnimations().forEach(a => a.finish());
      const system = document.createElement('span'); system.style.color = 'GrayText'; f.append(system);
      const gray = getComputedStyle(system).color;
      for (const e of [nat, abtn, alink]) expect(getComputedStyle(e!).color, e!.outerHTML).to.equal(gray);
      expect(getComputedStyle(on!).color, 'enabled action keeps its role').not.to.equal(gray);
      expect(getComputedStyle(alink!).backgroundColor, 'disabled link takes no forced fill').to.equal(getComputedStyle(nat!).backgroundColor);
      alink!.focus({ focusVisible: true } as FocusOptions);
      expect(getComputedStyle(alink!).outlineStyle, 'forced-colour focus ring').not.to.equal('none');
    });
  }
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
