import { fixture, html, expect } from '@open-wc/testing';
import { sendMouse, sendKeys, resetMouse } from '@web/test-runner-commands';
import '../src/elements/ma-row.js';
import '../src/elements/ma-button.js';
import '../src/elements/ma-field.js';
import { copyIds } from '../src/core/ids.js';
import { doorFor, trail } from '../src/core/rooms.js';
import type { MaRow } from '../src/components/ma-row.js';

/* A linked row follows a press anywhere in the row, except a press on something interactive inside it:
   that element acts, and the row stays. */
describe('presses inside a linked ma-row', () => {
  let box: HTMLElement;
  let list: HTMLElement;
  const stops: (() => void)[] = [];
  const realCopy = navigator.clipboard.writeText;
  const base = () => location.pathname + location.search;
  const task = (ms = 15) => new Promise(r => setTimeout(r, ms));
  const reset = () => {
    history.replaceState(null, '', base());
    window.scrollTo(0, 0);
    sessionStorage.removeItem('ma-follow'); sessionStorage.removeItem('ma-follow-keyed');
    document.documentElement.dataset.maDepth = '1';
  };
  const point = async (el: Element) => {
    el.scrollIntoView({ block: 'center' });
    const r = el.getBoundingClientRect();
    await sendMouse({ type: 'click', position: [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)] });
  };
  const rowWith = async (content: string, attrs = '') => {
    list.innerHTML = `<ma-row state="passed" href="#row-go" data-ma-door data-ma-follow="row-go" ${attrs}>${content}</ma-row>`;
    const row = list.querySelector<MaRow>('ma-row')!;
    await row.updateComplete;
    for (const el of row.querySelectorAll<HTMLElement>('ma-button, ma-field')) {
      await (el as HTMLElement & { updateComplete: Promise<unknown> }).updateComplete;
    }
    return row;
  };
  beforeEach(async () => {
    reset();
    Object.defineProperty(navigator.clipboard, 'writeText', { configurable: true, value: async () => {} });
    box = await fixture<HTMLElement>(html`<main class="ma-grid" style="width:900px;padding:1rem"><div class="ma-sub" id="list" style="grid-column:2/-2"></div></main>`);
    list = box.querySelector('#list')!;
  });
  afterEach(async () => {
    stops.splice(0).forEach(s => s());
    reset();
    Object.defineProperty(navigator.clipboard, 'writeText', { configurable: true, value: realCopy });
    await resetMouse();
  });

  it('still follows a press on plain text in the name, sub and end', async () => {
    for (const [where, markup, sel] of [
      ['name', 'build', 'ma-row'],
      ['sub', 'build<span slot="sub">job 7</span>', '[slot="sub"]'],
      ['end', 'build<span slot="end">12s</span>', '[slot="end"]'],
    ] as const) {
      reset();
      const row = await rowWith(markup);
      const target = sel === 'ma-row' ? row : row.querySelector<HTMLElement>(sel)!;
      target.click(); await task();
      expect(location.hash, where).to.equal('#row-go');
    }
  });

  it('follows Enter on the row itself, and a pointer anywhere else in it', async () => {
    const row = await rowWith('build<span slot="sub">job 7</span><span slot="end">12s</span>');
    row.focus();
    await sendKeys({ press: 'Enter' }); await task();
    expect(location.hash, 'Enter on row').to.equal('#row-go');
    reset();
    const sub = row.querySelector<HTMLElement>('[slot="sub"]')!;
    await point(sub); await task();
    expect(location.hash, 'pointer on sub text').to.equal('#row-go');
  });

  it('does not follow when a listener calls preventDefault() on click or Enter, even late', async () => {
    const row = await rowWith('build<span id="sub" slot="sub">job 7</span>');
    const sub = row.querySelector<HTMLElement>('#sub')!;
    /* on the row itself, after ma-row's own listener was added */
    const stopClick = (e: Event) => e.preventDefault();
    row.addEventListener('click', stopClick);
    sub.click(); await task();
    expect(location.hash, 'row preventDefault click').to.equal('');
    row.removeEventListener('click', stopClick);

    /* on the document, after the event has bubbled through the row */
    let saw = 0;
    const onDoc = (e: Event) => { saw++; if ((e.target as Element).closest?.('ma-row')) e.preventDefault(); };
    document.addEventListener('click', onDoc);
    sub.click(); await task();
    document.removeEventListener('click', onDoc);
    expect(saw, 'document saw the click').to.equal(1);
    expect(location.hash, 'document preventDefault click').to.equal('');

    /* Enter on the row, stopped on the document after the row */
    row.focus();
    const onKey = (e: KeyboardEvent) => { saw++; if (e.key === 'Enter') e.preventDefault(); };
    document.addEventListener('keydown', onKey);
    await sendKeys({ press: 'Enter' }); await task();
    document.removeEventListener('keydown', onKey);
    expect(location.hash, 'document preventDefault Enter').to.equal('');
  });

  it('does not follow a press an app stopped with stopPropagation before it reached the row', async () => {
    const row = await rowWith('build<span id="sub" slot="sub">job 7</span>');
    const sub = row.querySelector<HTMLElement>('#sub')!;
    const stop = (e: Event) => e.stopPropagation();
    sub.addEventListener('click', stop);
    sub.click(); await task();
    sub.removeEventListener('click', stop);
    expect(location.hash, 'stopped propagation drops the press for the row').to.equal('');
  });

  describe('leaves a click or tap on an interactive element to that element', () => {
    const cases: [string, string, string, string?][] = [
      ['button', '<button id="target">Act</button>', '#target'],
      ['button.ma-id, pressed on its inner span', '<button type="button" class="ma-id" data-full="b-9fx1c02e77a4" title="b-9fx1c02e77a4"><span id="target">b-9fx1</span></button>', '#target'],
      ['ma-button', '<ma-button id="target">Act</ma-button>', 'ma-button', 'shadow'],
      ['ma-field', '<ma-field label="Name" id="target"></ma-field>', 'ma-field', 'shadow'],
      ['a href', 'build <a id="target" href="#inner-link">link</a>', '#target', 'link'],
      ['input', 'build <input id="target" type="text" value="x">', '#target'],
      ['select', 'build <select id="target"><option>a</option><option>b</option></select>', '#target'],
      ['summary', 'build <details id="target"><summary>more</summary><p>body</p></details>', 'summary'],
      ['label', '<label id="target" for="cb">Pick</label><input id="cb" type="checkbox">', '#target', 'label'],
      ['role=button', '<div id="target" role="button" tabindex="0">Act</div>', '#target'],
      ['tabindex', '<span id="target" tabindex="0">Act</span>', '#target'],
    ];
    for (const [name, markup, sel, kind] of cases) {
      it(name, async () => {
        const row = await rowWith(markup);
        if (markup.includes('class="ma-id"')) stops.push(copyIds(row));
        let clicks = 0;
        const target = row.querySelector<HTMLElement>(sel)!;
        target.addEventListener('click', () => { clicks++; });
        if (kind === 'shadow') {
          const inner = target.shadowRoot!.querySelector<HTMLElement>('button, input')!;
          inner.click();
        } else if (kind === 'link') {
          let during = '';
          const snap = () => { during = location.hash; };
          document.addEventListener('click', snap);
          target.click(); await task();
          document.removeEventListener('click', snap);
          expect(during, 'row did not navigate before the link').to.not.equal('#row-go');
          expect(location.hash, 'link followed its own href').to.equal('#inner-link');
        } else if (kind === 'label') {
          target.click(); await task();
          expect((row.querySelector('#cb') as HTMLInputElement).checked, 'label acted on its control').to.be.true;
        } else if (name === 'summary') {
          (row.querySelector('details') as HTMLDetailsElement).open = false;
          target.click(); await task();
          expect((row.querySelector('details') as HTMLDetailsElement).open, 'summary toggled details').to.be.true;
        } else if (name === 'button.ma-id, pressed on its inner span') {
          await point(target); await task(30);
          const b = row.querySelector<HTMLButtonElement>('button.ma-id')!;
          expect(b.hasAttribute('data-ma-copied'), 'id copied').to.be.true;
          expect(location.hash, 'row did not follow the id press').to.not.equal('#row-go');
          return;
        } else {
          target.click(); await task();
        }
        expect(clicks, `${name} click`).to.be.at.least(1);
        expect(location.hash, `${name} did not follow row`).to.not.equal('#row-go');
      });
    }
  });

  it('leaves a pointer tap on a button and on an ma-button to them', async () => {
    for (const [markup, sel] of [['<button id="b">Act</button>', '#b'], ['<ma-button id="b">Act</ma-button>', 'ma-button']] as const) {
      reset(); stopIds();
      const row = await rowWith(markup);
      let clicks = 0;
      row.querySelector(sel)!.addEventListener('click', () => { clicks++; });
      const target = row.querySelector<HTMLElement>(sel)!;
      await point(target);
      await task();
      expect(clicks, markup).to.be.at.least(1);
      expect(location.hash, markup).to.not.equal('#row-go');
    }
  });

  it('leaves Enter to each focusable element inside the row, never the row', async () => {
    const focusable: [string, string, string][] = [
      ['button', '<button id="target">Act</button>', '#target'],
      ['button.ma-id', '<button type="button" class="ma-id" data-full="b-9fx1c02e77a4" title="b-9fx1c02e77a4"><span>b-9fx1</span></button>', 'button.ma-id'],
      ['ma-button', '<ma-button id="target">Act</ma-button>', 'ma-button'],
      ['ma-field', '<ma-field label="Name" id="target"></ma-field>', 'ma-field'],
      ['a href', 'build <a id="target" href="#inner-link">link</a>', '#target'],
      ['input', 'build <input id="target" type="text" value="x">', '#target'],
      ['select', 'build <select id="target"><option>a</option><option>b</option></select>', '#target'],
      ['summary', 'build <details><summary id="target">more</summary><p>body</p></details>', '#target'],
    ];
    for (const [name, markup, sel] of focusable) {
      reset(); stopIds();
      const row = await rowWith(markup);
      if (markup.includes('class="ma-id"')) stops.push(copyIds(row));
      let clicks = 0;
      const target = row.querySelector<HTMLElement>(sel)!;
      target.addEventListener('click', () => { clicks++; });
      if (name === 'ma-field') {
        const input = target.shadowRoot!.querySelector('input')!;
        target.focus();
        await sendKeys({ type: 'hi' });
        await sendKeys({ press: 'Enter' }); await task();
        expect(input.value, name).to.equal('hi');
        expect(location.hash, name).to.not.equal('#row-go');
        continue;
      }
      if (name === 'a href') {
        let during = '';
        const snap = (e: KeyboardEvent) => { if (e.key === 'Enter') during = location.hash; };
        document.addEventListener('keydown', snap);
        target.focus();
        await sendKeys({ press: 'Enter' }); await task();
        document.removeEventListener('keydown', snap);
        expect(during, 'row did not navigate before the link').to.not.equal('#row-go');
        expect(clicks, name).to.be.at.least(1);
        expect(location.hash, name).to.equal('#inner-link');
        continue;
      }
      if (name === 'summary') {
        (row.querySelector('details') as HTMLDetailsElement).open = false;
        target.focus();
        await sendKeys({ press: 'Enter' }); await task();
        expect((row.querySelector('details') as HTMLDetailsElement).open, name).to.be.true;
        expect(clicks, name).to.be.at.least(1);
        expect(location.hash, name).to.not.equal('#row-go');
        continue;
      }
      if (name === 'select') {
        target.focus();
        await sendKeys({ press: 'ArrowDown' });
        await sendKeys({ press: 'Enter' }); await task();
        expect((target as HTMLSelectElement).selectedIndex, name).to.equal(1);
      } else {
        target.focus();
        await sendKeys({ press: 'Enter' }); await task();
      }
      if (name === 'button.ma-id') {
        expect(row.querySelector<HTMLButtonElement>('button.ma-id')!.hasAttribute('data-ma-copied'), name).to.be.true;
      }
      if (name === 'button' || name === 'ma-button') {
        expect(clicks, name).to.be.at.least(1);
      } else if (name === 'input') {
        expect((target as HTMLInputElement).value, name).to.equal('x');
      }
      expect(location.hash, name).to.not.equal('#row-go');
    }
  });

  it('leaves Space to a button and an ma-button', async () => {
    for (const [markup, sel] of [['<button id="target">Act</button>', '#target'], ['<ma-button id="target">Act</ma-button>', 'ma-button']] as const) {
      reset(); stopIds();
      const row = await rowWith(markup);
      let clicks = 0;
      const target = row.querySelector<HTMLElement>(sel)!;
      target.addEventListener('click', () => { clicks++; });
      target.focus();
      await sendKeys({ press: 'Space' }); await task();
      expect(clicks, markup).to.be.at.least(1);
      expect(location.hash, markup).to.not.equal('#row-go');
    }
  });

  it('takes role, tabindex and contenteditable as interactive, and a plain custom element through preventDefault()', async () => {
    for (const [name, markup, sel] of [
      ['role=button', '<div id="t" role="button" tabindex="0">Act</div>', '#t'],
      ['role=checkbox', '<span id="t" role="checkbox" tabindex="0">Pick</span>', '#t'],
      ['tabindex', '<my-widget id="t" tabindex="0">Widget</my-widget>', '#t'],
      ['contenteditable', '<div id="t" contenteditable="true">Edit</div>', '#t'],
    ] as const) {
      reset(); stopIds();
      const row = await rowWith(markup);
      const target = row.querySelector<HTMLElement>(sel)!;
      let clicks = 0;
      target.addEventListener('click', () => { clicks++; });
      target.click(); await task();
      expect(clicks, name).to.equal(1);
      expect(location.hash, name).to.not.equal('#row-go');
      if (name !== 'contenteditable') {
        target.focus();
        await sendKeys({ press: 'Enter' }); await task();
        expect(location.hash, name + ' Enter').to.not.equal('#row-go');
      }
    }

    reset(); stopIds();
    let row = await rowWith('<my-widget id="t">Widget</my-widget>');
    let widget = row.querySelector<HTMLElement>('#t')!;
    widget.addEventListener('click', e => e.preventDefault());
    widget.click(); await task();
    expect(location.hash, 'plain custom element with preventDefault').to.not.equal('#row-go');

    reset(); stopIds();
    row = await rowWith('<my-widget id="t">Widget</my-widget>');
    widget = row.querySelector<HTMLElement>('#t')!;
    widget.click(); await task();
    expect(location.hash, 'plain custom element without role, tabindex or preventDefault follows the row').to.equal('#row-go');
  });

  it('keeps doors and following from the row working, and an inner button starts neither', async () => {
    reset();
    let row = await rowWith('<span slot="id" data-ma-door-label>#7</span>build');
    row.click(); await task();
    expect(doorFor('#row-go', list), 'door label found').to.equal(row.querySelector('[data-ma-door-label]'));
    expect(trail()[1], 'plain row follows').to.equal('row-go');
    expect(row.hasAttribute('data-ma-followed'), 'plain row marked').to.be.true;

    reset();
    row = await rowWith('<span slot="id" data-ma-door-label>#7</span>build<button id="b">Act</button>');
    let clicks = 0;
    row.querySelector('#b')!.addEventListener('click', () => { clicks++; });
    row.querySelector<HTMLElement>('#b')!.click(); await task();
    expect(clicks, 'inner button acted').to.equal(1);
    expect(location.hash, 'inner button did not navigate').to.not.equal('#row-go');
    expect(trail()[1], 'inner button did not start following').to.equal(undefined);
    expect(row.hasAttribute('data-ma-followed'), 'inner button did not mark the row').to.be.false;

    reset();
    row = await rowWith('<span slot="id" data-ma-door-label>#7</span>build<button id="b">Act</button>');
    const b = row.querySelector<HTMLElement>('#b')!;
    b.focus();
    await sendKeys({ press: 'Enter' }); await task();
    expect(location.hash, 'Enter on inner button did not navigate').to.not.equal('#row-go');
    expect(trail()[1], 'Enter on inner button did not start following').to.equal(undefined);
    expect(row.hasAttribute('data-ma-followed'), 'Enter on inner button did not mark the row').to.be.false;
  });

  function stopIds() { stops.splice(0).forEach(s => s()); }
});
