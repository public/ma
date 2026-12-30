import { expect } from '@open-wc/testing';
import { setViewport } from '@web/test-runner-commands';
import { html, render } from 'lit';
import { repeat } from 'lit/directives/repeat.js';
import { keepListPlace } from '../src/core/stable-list.js';

let host: HTMLElement;
let list: HTMLElement;
let scroller: HTMLElement | Window;
const rows = (ids: string[]) => ids.map(id => `<details data-id="${id}"${id === 'open' ? ' open' : ''}><summary>${id}</summary><input value="abcdef"></details>`).join('');
const open = () => list.querySelector<HTMLElement>('[data-id="open"]');
const input = () => open()!.querySelector<HTMLInputElement>('input')!;
const opts = () => ({ item: open()!, scroller, findItem: open, findFocus: (_old: HTMLElement, item: HTMLElement) => item.querySelector<HTMLInputElement>('input') });
const ids = ['a', 'b', 'c', 'd', 'open', 'e', 'f', 'g', 'h', 'i'];

async function setup(width: number, internal: boolean, offset = 0) {
  await setViewport({ width, height: 700 });
  host = document.createElement('div');
  host.innerHTML = `<style>.stable-scroller { ${internal ? 'height:450px; overflow:auto;' : ''} } .stable-list details { min-height:100px; box-sizing:border-box; } .stable-list summary { height:35px }</style><div class="stable-scroller"><div class="stable-list">${rows(ids)}</div></div><button class="outside">outside</button>`;
  document.body.append(host);
  list = host.querySelector('.stable-list')!;
  scroller = internal ? host.querySelector<HTMLElement>('.stable-scroller')! : window;
  input().focus({ preventScroll: true });
  scroller.scrollTo({ top: offset, behavior: 'instant' });
}
afterEach(() => { host?.remove(); window.scrollTo(0, 0); });
after(() => setViewport({ width: 800, height: 600 }));

for (const width of [320, 1440]) for (const internal of [false, true]) {
  for (const change of ['insert', 'remove', 'reorder', 'rebuild'] as const) {
    it(`${width}px ${internal ? 'internal scroller' : 'page'}: keeps position and focus after ${change}`, async () => {
      await setup(width, internal, change === 'remove' || change === 'reorder' ? 200 : 0);
      const before = open()!.getBoundingClientRect().top;
      input().setSelectionRange(2, 4, 'forward');
      await keepListPlace(opts(), () => {
        if (change === 'insert') list.insertAdjacentHTML('afterbegin', rows(['new']));
        if (change === 'remove') list.firstElementChild!.remove();
        if (change === 'reorder') list.insertBefore(open()!, open()!.previousElementSibling);
        if (change === 'rebuild') list.innerHTML = rows(['new', ...ids]);
      });
      expect(open()!.getBoundingClientRect().top).to.be.closeTo(before, 1);
      expect(document.activeElement).to.equal(input());
      expect([input().selectionStart, input().selectionEnd]).to.deep.equal([2, 4]);
    });
  }
}

it('retains focus and position when Lit keyed repeat moves the open node', async () => {
  await setup(320, true, 200);
  const draw = (keys: string[]) => render(html`${repeat(keys, k => k, k => html`<details data-id=${k} ?open=${k === 'open'} style="min-height:100px"><summary>${k}</summary><input value="abcdef"></details>`)}`, list);
  draw(ids); input().focus({ preventScroll: true });
  const before = open()!.getBoundingClientRect().top;
  const next = [...ids]; next.splice(4, 1); next.splice(3, 0, 'open');
  await keepListPlace(opts(), () => draw(next));
  expect(open()!.getBoundingClientRect().top).to.be.closeTo(before, 1);
  expect(document.activeElement).to.equal(input());
});

it('restores a focused control inside an open shadow root', async () => {
  await setup(320, true, 200);
  const item = open()!;
  const control = document.createElement('span');
  control.attachShadow({ mode: 'open' }).innerHTML = '<input value="abcdef">';
  item.append(control);
  const field = control.shadowRoot!.querySelector('input')!;
  field.focus({ preventScroll: true }); field.setSelectionRange(1, 3);
  await keepListPlace(opts(), () => list.insertBefore(item, item.previousElementSibling));
  expect(control.shadowRoot!.activeElement).to.equal(field);
  expect([field.selectionStart, field.selectionEnd]).to.deep.equal([1, 3]);
});

it('uses the stated fallback when the item disappears', async () => {
  await setup(320, true);
  const fallback = host.querySelector<HTMLButtonElement>('.outside')!;
  await keepListPlace({ ...opts(), fallback: () => fallback }, () => open()!.remove());
  expect(document.activeElement).to.equal(fallback);
});

it('does not steal focus after it moves during an asynchronous redraw', async () => {
  await setup(320, true);
  const other = host.querySelector<HTMLButtonElement>('.outside')!;
  await keepListPlace(opts(), async () => {
    open()!.remove();
    other.focus({ preventScroll: true });
    await Promise.resolve();
    list.insertAdjacentHTML('afterbegin', rows(['new', 'open']));
  });
  expect(document.activeElement).to.equal(other);
});

it('does not steal focus from another control in the same open shadow root', async () => {
  await setup(320, true);
  const container = document.createElement('div');
  const shadow = container.attachShadow({ mode: 'open' });
  shadow.innerHTML = '<div class="item"><input class="old"></div><button>Other</button>';
  list.append(container);
  const item = shadow.querySelector<HTMLElement>('.item')!;
  const old = shadow.querySelector<HTMLInputElement>('.old')!;
  const other = shadow.querySelector<HTMLButtonElement>('button')!;
  old.focus({ preventScroll: true });
  await keepListPlace({ item, findItem: () => item, scroller }, async () => {
    await Promise.resolve(); other.focus({ preventScroll: true });
  });
  expect(old.isConnected).to.be.true;
  expect(shadow.activeElement).to.equal(other);
});

for (const focus of ['replacement', 'outside'] as const) {
  it(`corrects position when the redraw focuses the ${focus} itself`, async () => {
    await setup(320, true);
    const before = open()!.getBoundingClientRect().top;
    const other = host.querySelector<HTMLButtonElement>('.outside')!;
    if (focus === 'outside') other.focus({ preventScroll: true });
    await keepListPlace(opts(), () => {
      list.innerHTML = rows(['new', ...ids]);
      (focus === 'outside' ? other : input()).focus({ preventScroll: true });
    });
    expect(open()!.getBoundingClientRect().top).to.be.closeTo(before, 1);
    expect(document.activeElement).to.equal(focus === 'outside' ? other : input());
  });
}

it('finds a replacement nested scroller after the whole container is rebuilt', async () => {
  await setup(320, true, 200);
  const before = open()!.getBoundingClientRect().top;
  await keepListPlace({ ...opts(), scroller: () => host.querySelector<HTMLElement>('.stable-scroller') }, () => {
    const old = host.querySelector<HTMLElement>('.stable-scroller')!;
    const next = document.createElement('div'); next.className = 'stable-scroller';
    next.innerHTML = `<div class="stable-list">${rows(ids)}</div>`;
    old.replaceWith(next); list = next.querySelector('.stable-list')!;
  });
  expect(open()!.getBoundingClientRect().top).to.be.closeTo(before, 1);
  expect(document.activeElement).to.equal(input());
});

it('uses the fallback if the item survives but its focused control disappears', async () => {
  await setup(320, true);
  const fallback = host.querySelector<HTMLButtonElement>('.outside')!;
  await keepListPlace({ ...opts(), fallback: () => fallback }, () => input().remove());
  expect(document.activeElement).to.equal(fallback);
});

it('allows scrolling to clamp when retaining the old position is impossible', async () => {
  await setup(320, true);
  const before = open()!.getBoundingClientRect().top;
  await keepListPlace(opts(), () => list.prepend(open()!));
  expect((scroller as HTMLElement).scrollTop).to.equal(0);
  expect(open()!.getBoundingClientRect().top).to.be.below(before);
  expect(document.activeElement).to.equal(input());
});

it('leaves a page alone when not called and propagates redraw errors', async () => {
  await setup(320, true);
  const before = open()!.getBoundingClientRect().top;
  list.insertAdjacentHTML('afterbegin', rows(['new']));
  expect(open()!.getBoundingClientRect().top).to.be.greaterThan(before);
  let failed = false;
  try { await keepListPlace(opts(), () => { throw new Error('redraw failed'); }); } catch { failed = true; }
  expect(failed).to.be.true;
});
