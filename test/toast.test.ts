import { fixture, html, expect } from '@open-wc/testing';
import { setViewport, executeServerCommand, sendMouse, sendKeys } from '@web/test-runner-commands';
import { Toast, toastDuration, TOAST_MAX_LENGTH, type ToastClock } from '../src/core/toast.js';
import { onRhythm } from './rhythm.js';

function clock(): ToastClock & { advance(ms: number): void } {
  let now = 0, id = 0;
  const timers = new Map<number, { at: number; fn: () => void }>();
  return {
    now: () => now,
    set: (fn, ms) => { const key = ++id; timers.set(key, { at: now + ms, fn }); return key; },
    clear: key => { timers.delete(key); },
    advance(ms) { now += ms; for (const [key, t] of timers) if (t.at <= now) { timers.delete(key); t.fn(); } },
  };
}
const notice = (h: Element) => h.querySelector<HTMLElement>('.ma-toast')!;
const close = (h: Element) => h.querySelector<HTMLButtonElement>('button')!;
const message = (h: Element) => notice(h).querySelector('span')!.textContent;
const announced = () => new Promise<void>(r => requestAnimationFrame(() => requestAnimationFrame(() => r())));
let toast: Toast | undefined;
afterEach(() => { toast?.destroy(); toast = undefined; window.scrollTo(0, 0); });
after(() => setViewport({ width: 800, height: 600 }));

it('installs empty live regions before showing and times only ordinary text by length', async () => {
  const f = await fixture<HTMLDivElement>(html`<div><div class="ma-toast-host"></div><button>Keep focus</button></div>`);
  const host = f.querySelector<HTMLElement>('.ma-toast-host')!, button = f.querySelector('button')!;
  const t = clock(); toast = new Toast([host], host, t); button.focus();
  expect(host.querySelector('[role=status]')!.textContent).to.equal('');
  expect(host.querySelector('[role=alert]')!.textContent).to.equal('');
  toast.show('Saved');
  expect(document.activeElement).to.equal(button);
  await announced(); expect(host.querySelector('[role=status]')!.textContent).to.equal('Saved');
  expect(close(host).hidden).to.be.true;
  expect(toastDuration('x')).to.be.within(3000, 8000);
  expect(toastDuration('x'.repeat(400))).to.equal(8000);
  t.advance(toastDuration('Saved') - 1); expect(notice(host).hidden).to.be.false;
  t.advance(1); expect(notice(host).hidden).to.be.true;
});

it('pauses the remaining time on hover and focus, and resumes only when both leave', async () => {
  const host = await fixture<HTMLElement>(html`<div class="ma-toast-host"></div>`);
  const t = clock(); toast = new Toast([host], host, t); toast.show('Saved'); await announced();
  const n = notice(host), total = toastDuration('Saved'); t.advance(1000);
  const focusable = document.createElement('button'); n.append(focusable);
  n.dispatchEvent(new PointerEvent('pointerenter')); focusable.focus();
  t.advance(5000); expect(n.hidden).to.be.false;
  n.dispatchEvent(new PointerEvent('pointerleave')); t.advance(5000); expect(n.hidden).to.be.false;
  focusable.blur(); await Promise.resolve();
  t.advance(total - 1001); expect(n.hidden).to.be.false;
  t.advance(1); expect(n.hidden).to.be.true;
});

it('pauses a timed notice when Chromium tabs to its text on a short screen', async () => {
  await setViewport({ width: 320, height: 280 });
  try {
    const f = await fixture<HTMLDivElement>(html`<div><div class="ma-toast-host"></div><button>Next</button></div>`);
    const host = f.querySelector<HTMLElement>('.ma-toast-host')!, button = f.querySelector('button')!;
    const t = clock(); toast = new Toast([host], host, t); toast.show('Saved'); await announced();
    const n = notice(host), text = n.querySelector('span')!;
    expect(close(host).hidden).to.be.true;
    expect(n.hasAttribute('data-scroll')).to.be.false;
    button.focus();
    await sendKeys({ down: 'Shift' }); await sendKeys({ press: 'Tab' }); await sendKeys({ up: 'Shift' });
    expect(document.activeElement).to.equal(text);
    t.advance(10000); expect(n.hidden).to.be.false;
    button.focus(); await Promise.resolve(); t.advance(toastDuration('Saved'));
    expect(n.hidden).to.be.true;
  } finally { await setViewport({ width: 800, height: 600 }); }
});

it('starts timing only after announcement and pauses while the document is hidden', async () => {
  const host = await fixture<HTMLElement>(html`<div class="ma-toast-host"></div>`);
  const t = clock(); toast = new Toast([host], host, t);
  Object.defineProperty(document, 'hidden', { configurable: true, value: true });
  try {
    toast.show('Saved'); t.advance(10000); await announced();
    expect(notice(host).hidden).to.be.false;
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    document.dispatchEvent(new Event('visibilitychange'));
    t.advance(1000);
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange')); t.advance(10000);
    expect(notice(host).hidden).to.be.false;
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    document.dispatchEvent(new Event('visibilitychange')); t.advance(toastDuration('Saved') - 1000);
    expect(notice(host).hidden).to.be.true;
  } finally { Reflect.deleteProperty(document, 'hidden'); }
});

it('keeps an ordinary notice if resizing makes its text scrollable', async () => {
  const host = await fixture<HTMLElement>(html`<div class="ma-toast-host" style="width:600px"></div>`);
  const t = clock(); toast = new Toast([host], host, t);
  toast.show('W'.repeat(80)); await announced(); expect(close(host).hidden).to.be.true;
  host.style.width = '70px'; await announced();
  expect(close(host).hidden).to.be.false;
  expect(notice(host).querySelector('span')!.tabIndex).to.equal(0);
  t.advance(20000); expect(notice(host).hidden).to.be.false;
});

it('allows a problem to replace an unfocused notice persistent only because it overflowed', async () => {
  const host = await fixture<HTMLElement>(html`<div class="ma-toast-host" style="width:70px"></div>`);
  toast = new Toast([host], host, clock()); toast.show('W'.repeat(80)); await announced();
  expect(notice(host).hasAttribute('data-scroll')).to.be.true;
  expect(toast.show('A problem', { problem: true })).to.be.true;
  expect(message(host)).to.equal('A problem');
  expect(toast.show('Another problem', { problem: true })).to.be.false;
  toast.dismiss(); toast.show('W'.repeat(80)); await announced();
  notice(host).querySelector('span')!.focus();
  expect(toast.show('A problem', { problem: true })).to.be.false;
});

it('removes the scroll cue and keyboard stop when the message fits after a resize', async () => {
  const host = await fixture<HTMLElement>(html`<div class="ma-toast-host" style="width:70px"></div>`);
  toast = new Toast([host], host, clock()); toast.show('W'.repeat(80)); await announced();
  const text = notice(host).querySelector('span')!;
  expect(notice(host).hasAttribute('data-scroll')).to.be.true; expect(text.tabIndex).to.equal(0);
  host.style.width = '2000px'; await announced(); await announced();
  expect(notice(host).hasAttribute('data-scroll')).to.be.false; expect(text.hasAttribute('tabindex')).to.be.false;
  expect(close(host).hidden).to.be.false;
});

it('keeps problems and important messages until dismissed, replacing without stale timers', async () => {
  const host = await fixture<HTMLElement>(html`<div class="ma-toast-host"></div>`);
  const t = clock(); toast = new Toast([host], host, t);
  toast.show('Saved'); await announced(); t.advance(500); toast.show('Could not save', { problem: true }); t.advance(30000);
  expect(message(host)).to.equal('Could not save'); expect(notice(host).hidden).to.be.false;
  await announced(); expect(host.querySelector('[role=alert]')!.textContent).to.equal('Could not save');
  expect(host.querySelector('[role=status]')!.textContent).to.equal('');
  close(host).click(); expect(notice(host).hidden).to.be.true;
  toast.show('Important', { persistent: true }); t.advance(30000); expect(notice(host).hidden).to.be.false;
});

it('does not announce or reveal a dismissed message after a quick close', async () => {
  const host = await fixture<HTMLElement>(html`<div class="ma-toast-host"></div>`);
  const t = clock(); toast = new Toast([host], host, t);
  toast.show('A problem', { problem: true }); toast.dismiss(); await announced(); t.advance(30000);
  expect(notice(host).hidden).to.be.true;
  expect(host.querySelector('[role=alert]')!.textContent).to.equal('');
});

it('does not discard a persistent problem for a newer notice or hide its focused dismiss button', async () => {
  const host = await fixture<HTMLElement>(html`<div class="ma-toast-host"></div>`);
  const t = clock(); toast = new Toast([host], host, t); toast.show('Problem', { problem: true });
  close(host).focus(); expect(toast.show('Saved')).to.be.false; t.advance(30000);
  expect(document.activeElement).to.equal(close(host)); expect(close(host).hidden).to.be.false;
  expect(notice(host).hidden).to.be.false; expect(message(host)).to.equal('Problem');
  close(host).click(); expect(toast.show('Saved')).to.be.true;
});

for (const width of [320, 1440]) it(`places the problem in an open modal at ${width}px without covering the focused field`, async () => {
  await setViewport({ width, height: 700 });
  const f = await fixture<HTMLDivElement>(html`<div>
    <header><div class="ma-toast-host" id="page"></div></header>
    <nav class="ma-nav"><button>Navigation</button></nav>
    <dialog class="ma-sheet"><header><h2>Settings</h2><div class="ma-toast-host" id="modal"></div></header>
      <div class="ma-sheet-body"><label>Limit <input value="4000"></label></div><footer><button>Close</button></footer></dialog>
  </div>`);
  const page = f.querySelector<HTMLElement>('#page')!, modal = f.querySelector<HTMLElement>('#modal')!;
  const d = f.querySelector('dialog')!, field = f.querySelector<HTMLInputElement>('input')!;
  const t = clock(); toast = new Toast([page, modal], page, t); d.showModal(); toast.use(modal); field.focus();
  toast.show('Could not save the setting.', { problem: true });
  await new Promise(requestAnimationFrame); const a = notice(modal).getBoundingClientRect(), b = field.getBoundingClientRect();
  expect(document.activeElement).to.equal(field); expect(a.bottom).to.be.at.most(b.top + .5);
  const body = d.querySelector('.ma-sheet-body')!.getBoundingClientRect();
  expect(b.top).to.be.at.least(body.top - .5); expect(b.bottom).to.be.at.most(body.bottom + .5);
  expect(modal.closest('dialog:modal')).to.equal(d); expect(notice(page).hidden).to.be.true;
  await announced(); expect(modal.querySelector('[role=alert]')!.textContent).to.equal('Could not save the setting.');
  await Promise.all(d.getAnimations().map(a => a.finished.catch(() => {})));
  expect(getComputedStyle(close(modal)).display).not.to.equal('none');
  const alerts = await executeServerCommand('ax', { role: 'alert' }) as string[];
  expect(alerts.length).to.be.greaterThan(0);
  const box = close(modal).getBoundingClientRect();
  await sendMouse({ type: 'click', position: [Math.round(box.left + box.width / 2), Math.round(box.top + box.height / 2)] });
  expect(notice(modal).hidden).to.be.true; d.close();
});

it('lets the keyboard reach and dismiss a persistent notice in the modal', async () => {
  const f = await fixture<HTMLDivElement>(html`<div><dialog><header><div class="ma-toast-host"></div></header><input></dialog></div>`);
  const dialog = f.querySelector('dialog')!, host = f.querySelector<HTMLElement>('.ma-toast-host')!, field = f.querySelector('input')!;
  toast = new Toast([host], host, clock()); dialog.showModal(); field.focus();
  toast.show('Could not save.', { problem: true });
  expect(document.activeElement).to.equal(field);
  await sendKeys({ down: 'Shift' }); await sendKeys({ press: 'Tab' }); await sendKeys({ up: 'Shift' });
  expect(document.activeElement).to.equal(close(host));
  await sendKeys({ press: 'Enter' }); expect(notice(host).hidden).to.be.true;
  expect(document.activeElement).to.equal(field); dialog.close();
});

it('keeps the bottom navigation usable with a page notice at 320px', async () => {
  await setViewport({ width: 320, height: 700 });
  const f = await fixture<HTMLDivElement>(html`<div><header><div class="ma-toast-host"></div></header>
    <label>Search <input></label><nav class="ma-nav"><button>Navigation</button></nav></div>`);
  const host = f.querySelector<HTMLElement>('.ma-toast-host')!, input = f.querySelector('input')!, nav = f.querySelector<HTMLButtonElement>('nav button')!;
  toast = new Toast([host], host, clock()); input.focus(); toast.show('A problem needs attention.', { problem: true });
  expect(document.activeElement).to.equal(input);
  expect(notice(host).getBoundingClientRect().bottom).to.be.at.most(input.getBoundingClientRect().top + .5);
  expect(notice(host).getBoundingClientRect().bottom).to.be.below(nav.getBoundingClientRect().top);
  let clicks = 0; nav.addEventListener('click', () => clicks++);
  await Promise.all(document.documentElement.getAnimations().map(a => a.finished.catch(() => {})));
  const box = nav.getBoundingClientRect();
  await sendMouse({ type: 'click', position: [Math.round(box.left + box.width / 2), Math.round(box.top + box.height / 2)] });
  expect(clicks).to.equal(1);
});

it('rejects blank and overlong text without losing an existing problem', async () => {
  const host = await fixture<HTMLElement>(html`<div class="ma-toast-host">  </div>`);
  const t = clock(); toast = new Toast([host], host, t); toast.show('Problem', { problem: true });
  expect(toast.show('', { problem: true })).to.be.false;
  expect(toast.show('x'.repeat(TOAST_MAX_LENGTH + 1))).to.be.false;
  expect(message(host)).to.equal('Problem');
  toast.dismiss(); expect(toast.show('x'.repeat(TOAST_MAX_LENGTH))).to.be.true;
  expect(toast.show('✓'.repeat(TOAST_MAX_LENGTH))).to.be.true;
  expect(toast.show('😀'.repeat(TOAST_MAX_LENGTH))).to.be.true;
  toast.destroy(); expect(toast.show('Saved')).to.be.false;
});

for (const width of [320, 1440]) it(`keeps the notice on rhythm at ${width}px`, async () => {
  await setViewport({ width, height: 700 });
  const host = await fixture<HTMLElement>(html`<div class="ma-toast-host" style="width:100%"></div>`);
  toast = new Toast([host], host, clock());
  toast.show('Saved'); expect(onRhythm(notice(host)).ok).to.be.true;
  toast.show('The settings could not be saved. Try again.', { problem: true });
  expect(onRhythm(notice(host)).ok, `${onRhythm(notice(host)).units} half-baselines`).to.be.true;
});

it('provides a temporary page focus fallback when no other control exists', async () => {
  const f = await fixture<HTMLDivElement>(html`<div><div class="ma-toast-host"></div></div>`);
  const host = f.querySelector<HTMLElement>('.ma-toast-host')!;
  toast = new Toast([host], host, clock()); toast.show('Problem', { problem: true });
  close(host).focus(); close(host).click();
  expect(document.activeElement).to.equal(f); expect(f.classList.contains('ma-toast-fallback')).to.be.true;
  const button = document.createElement('button'); f.append(button); button.focus();
  expect(f.hasAttribute('tabindex')).to.be.false; expect(f.classList.contains('ma-toast-fallback')).to.be.false;
});

it('scrolls a fallback into view if the previous control was removed', async () => {
  await setViewport({ width: 320, height: 568 });
  const f = await fixture<HTMLDivElement>(html`<div><button>Earlier</button><div class="ma-toast-host" style="--ma-toast-position:sticky;--ma-toast-inset:0 auto auto"></div>
    <div style="height:1000px"></div><input><div style="height:600px"></div></div>`);
  const host = f.querySelector<HTMLElement>('.ma-toast-host')!, field = f.querySelector('input')!, fallback = f.querySelector('button')!;
  toast = new Toast([host], host, clock()); field.scrollIntoView(); field.focus();
  toast.show('Problem', { problem: true }); close(host).focus(); field.remove(); close(host).click(); await announced();
  const rect = fallback.getBoundingClientRect(); expect(document.activeElement).to.equal(fallback);
  expect(rect.top).to.be.at.least(0); expect(rect.bottom).to.be.at.most(innerHeight);
});

it('returns Dismiss focus to the previous control inside an open shadow root', async () => {
  const f = await fixture<HTMLDivElement>(html`<div><div id="shadow"></div><div class="ma-toast-host"></div></div>`);
  const root = f.querySelector('#shadow')!.attachShadow({ mode: 'open' });
  const input = document.createElement('input'); root.append(input);
  const host = f.querySelector<HTMLElement>('.ma-toast-host')!;
  toast = new Toast([host], host, clock()); input.focus(); toast.show('Problem', { problem: true });
  close(host).focus(); close(host).click(); expect(root.activeElement).to.equal(input);
});

it('shows an accepted long problem in full at an ordinary phone height', async () => {
  await setViewport({ width: 320, height: 700 });
  const f = await fixture<HTMLDivElement>(html`<div><div class="ma-toast-host" style="width:260px"></div></div>`);
  const host = f.querySelector<HTMLElement>('.ma-toast-host')!;
  toast = new Toast([host], host, clock());
  for (const message of ['The settings could not be saved. Check your connection and try again.', 'W'.repeat(80)]) {
    toast.dismiss(); expect(toast.show(message, { problem: true })).to.be.true;
    const text = notice(host).querySelector('span')!;
    expect(text.scrollHeight).to.be.at.most(text.clientHeight + 1);
    expect(notice(host).hasAttribute('data-scroll')).to.be.false;
    expect(onRhythm(notice(host)).ok).to.be.true;
  }
});

it('keeps the focused field in a long modal body when a notice is shown', async () => {
  await setViewport({ width: 320, height: 568 });
  const f = await fixture<HTMLDivElement>(html`<div><dialog class="ma-sheet"><header><h2>Settings</h2><div class="ma-toast-host"></div></header>
    <div class="ma-sheet-body">${Array.from({ length: 12 }, (_, i) => html`<label style="display:block;height:60px">Field ${i}<input></label>`)}</div>
    <footer><button>Close</button></footer></dialog></div>`);
  const d = f.querySelector('dialog')!, host = f.querySelector<HTMLElement>('.ma-toast-host')!, body = f.querySelector<HTMLElement>('.ma-sheet-body')!;
  toast = new Toast([host], host, clock()); d.showModal(); await new Promise(requestAnimationFrame);
  await Promise.all(d.getAnimations().map(a => a.finished.catch(() => {})));
  body.scrollTop = 240; const inputs = [...body.querySelectorAll('input')];
  const edge = body.getBoundingClientRect(); const field = inputs.filter(x => x.getBoundingClientRect().bottom <= edge.bottom).at(-1)!;
  field.focus({ preventScroll: true }); const before = field.getBoundingClientRect().top;
  toast.show('The settings could not be saved. Try again.', { problem: true });
  const after = field.getBoundingClientRect(), bounds = body.getBoundingClientRect();
  expect(document.activeElement).to.equal(field); expect(after.bottom).to.be.at.most(bounds.bottom + .5);
  expect(after.top).to.be.closeTo(before, 1);
  toast.dismiss(); body.scrollTop = body.scrollHeight; const last = inputs.at(-1)!;
  last.focus({ preventScroll: true }); const lastTop = last.getBoundingClientRect().top;
  toast.show('The settings could not be saved. Try again.', { problem: true });
  expect(last.getBoundingClientRect().top).to.be.closeTo(lastTop, 1);
  expect(last.getBoundingClientRect().bottom).to.be.at.most(body.getBoundingClientRect().bottom + .5); d.close();
});

it('does not scroll the page behind a modal whose body cannot scroll', async () => {
  await setViewport({ width: 1440, height: 900 });
  const f = await fixture<HTMLDivElement>(html`<div style="height:2500px"><dialog class="ma-sheet"><header><h2>Settings</h2><div class="ma-toast-host"></div></header>
    <div class="ma-sheet-body"><input></div><footer><button>Close</button></footer></dialog></div>`);
  const dialog = f.querySelector('dialog')!, host = f.querySelector<HTMLElement>('.ma-toast-host')!, field = f.querySelector('input')!;
  toast = new Toast([host], host, clock()); window.scrollTo(0, 800); dialog.showModal();
  await Promise.all(dialog.getAnimations().map(a => a.finished.catch(() => {})));
  field.focus({ preventScroll: true }); const before = window.scrollY;
  toast.show('Settings saved.'); await announced(); expect(window.scrollY).to.equal(before);
  toast.dismiss(); await announced(); expect(window.scrollY).to.equal(before);
  dialog.close(); await announced(); expect(window.scrollY).to.equal(before);
});

for (const tag of ['textarea', 'main']) it(`does not jump a tall focused ${tag} to its top`, async () => {
  await setViewport({ width: 390, height: 700 });
  const f = await fixture<HTMLDivElement>(html`<div><div class="ma-toast-host" style="--ma-toast-position:sticky;--ma-toast-inset:0 auto auto"></div><div id="holder"></div><div style="height:900px"></div></div>`);
  const host = f.querySelector<HTMLElement>('.ma-toast-host')!, el = document.createElement(tag);
  el.tabIndex = 0; el.style.cssText = 'display:block;height:2000px;width:100%;box-sizing:border-box'; f.querySelector('#holder')!.append(el);
  toast = new Toast([host], host, clock()); el.focus({ preventScroll: true }); window.scrollTo(0, 900); await announced();
  const before = el.getBoundingClientRect().top; toast.show('Draft saved.'); await announced();
  expect(document.activeElement).to.equal(el); expect(el.getBoundingClientRect().top).to.be.closeTo(before, 1);
  expect(window.scrollY).to.be.greaterThan(800);
});

it('keeps an 80-character problem and dismissal reachable in a short 320px sheet', async () => {
  await setViewport({ width: 320, height: 256 });
  const f = await fixture<HTMLDivElement>(html`<div><dialog class="ma-sheet"><header><h2>Settings</h2><div class="ma-toast-host"></div></header>
    <div class="ma-sheet-body"><label>Limit <input></label></div><footer><button>Close</button></footer></dialog></div>`);
  const d = f.querySelector('dialog')!, host = f.querySelector<HTMLElement>('.ma-toast-host')!;
  toast = new Toast([host], host, clock()); d.showModal(); await new Promise(requestAnimationFrame);
  await Promise.all(d.getAnimations().map(a => a.finished.catch(() => {})));
  const field = f.querySelector('input')!, body = f.querySelector<HTMLElement>('.ma-sheet-body')!;
  field.focus({ preventScroll: true });
  expect(toast.show('A setting could not be saved. Please review your information and try again now.', { problem: true })).to.be.true;
  const r = close(host).getBoundingClientRect(), fr = field.getBoundingClientRect(), br = body.getBoundingClientRect();
  expect(r.top).to.be.at.least(0); expect(r.bottom).to.be.at.most(256);
  expect(fr.top).to.be.at.least(br.top - .5); expect(fr.bottom).to.be.at.most(br.bottom + .5);
  toast.dismiss(); expect(toast.show('W'.repeat(80), { problem: true })).to.be.true;
  const text = notice(host).querySelector('span')!;
  expect(text.scrollHeight).to.be.greaterThan(text.clientHeight); expect(text.tabIndex).to.equal(0);
  expect(notice(host).hasAttribute('data-scroll')).to.be.true;
  expect(getComputedStyle(notice(host), '::after').content).to.contain('Scroll');
  text.focus(); await sendKeys({ press: 'ArrowDown' });
  expect(text.scrollTop).to.be.closeTo(parseFloat(getComputedStyle(text).lineHeight), 1);
  const worst = field.getBoundingClientRect(), bounds = body.getBoundingClientRect();
  expect(worst.top).to.be.at.least(bounds.top - .5); expect(worst.bottom).to.be.at.most(bounds.bottom + .5);
  expect(worst.bottom).to.be.at.most(f.querySelector('footer')!.getBoundingClientRect().top + .5);
  expect(worst.bottom).to.be.at.most(256); d.close();
});

it('keeps a scrolled page notice visible and the focused field clear of bottom navigation', async () => {
  await setViewport({ width: 320, height: 568 });
  const f = await fixture<HTMLDivElement>(html`<div><div class="ma-toast-host" style="--ma-toast-position:sticky;--ma-toast-inset:0 auto auto"></div>
    ${Array.from({ length: 18 }, (_, i) => html`<p style="height:50px">Line ${i}</p>`)}<input><div style="height:600px"></div>
    <nav class="ma-nav"><button>Nav</button></nav></div>`);
  const host = f.querySelector<HTMLElement>('.ma-toast-host')!, field = f.querySelector('input')!, nav = f.querySelector('nav')!;
  toast = new Toast([host], host, clock()); window.scrollTo(0, field.getBoundingClientRect().top + window.scrollY - 440);
  field.focus({ preventScroll: true }); const before = field.getBoundingClientRect().top;
  toast.show('The settings could not be saved. Try again.', { problem: true });
  expect(notice(host).getBoundingClientRect().top).to.be.at.least(0);
  expect(notice(host).getBoundingClientRect().bottom).to.be.below(568);
  expect(field.getBoundingClientRect().top).to.be.closeTo(before, 1);
  expect(field.getBoundingClientRect().bottom).to.be.below(nav.getBoundingClientRect().top);
});

it('moves a newly focused control clear of the sticky notice after scrolling', async () => {
  await setViewport({ width: 320, height: 568 });
  const f = await fixture<HTMLDivElement>(html`<div><div class="ma-toast-host" style="--ma-toast-position:sticky;--ma-toast-inset:0 auto auto"></div>
    ${Array.from({ length: 18 }, (_, i) => html`<div style="height:70px"><input value=${String(i)}></div>`)}</div>`);
  const host = f.querySelector<HTMLElement>('.ma-toast-host')!;
  toast = new Toast([host], host, clock()); toast.show('The settings could not be saved.', { problem: true });
  const field = f.querySelectorAll('input')[10];
  window.scrollTo(0, field.getBoundingClientRect().top + window.scrollY - 10);
  field.focus({ preventScroll: true }); await new Promise(requestAnimationFrame);
  expect(document.activeElement).to.equal(field);
  expect(field.getBoundingClientRect().top).to.be.at.least(notice(host).getBoundingClientRect().bottom - .5);
});

it('keeps focus visible when Shift+Tab moves within the same open shadow root', async () => {
  await setViewport({ width: 320, height: 568 });
  const f = await fixture<HTMLDivElement>(html`<div><div class="ma-toast-host" style="--ma-toast-position:sticky;--ma-toast-inset:0 auto auto"></div>
    <div style="height:800px"></div><div id="shadow"></div><div style="height:800px"></div></div>`);
  const root = f.querySelector('#shadow')!.attachShadow({ mode: 'open' });
  root.innerHTML = '<input><div style="height:70px"></div><input>';
  const [first, second] = [...root.querySelectorAll('input')];
  const host = f.querySelector<HTMLElement>('.ma-toast-host')!;
  toast = new Toast([host], host, clock()); toast.show('The settings could not be saved.', { problem: true });
  window.scrollTo(0, first.getBoundingClientRect().top + window.scrollY - 10);
  second.focus({ preventScroll: true }); await announced();
  // Recreate the partly covered first field after the first focus has installed root listeners.
  window.scrollTo(0, first.getBoundingClientRect().top + window.scrollY - 10);
  await sendKeys({ down: 'Shift' }); await sendKeys({ press: 'Tab' }); await sendKeys({ up: 'Shift' }); await announced();
  expect(root.activeElement).to.equal(first);
  expect(first.getBoundingClientRect().top).to.be.at.least(notice(host).getBoundingClientRect().bottom - .5);
});

it('does not autofocus a timed notice when a modal closes and reopens in one task', async () => {
  const f = await fixture<HTMLDivElement>(html`<div><button>Open</button><dialog><header><div class="ma-toast-host"></div></header><input></dialog></div>`);
  const d = f.querySelector('dialog')!, host = f.querySelector<HTMLElement>('.ma-toast-host')!;
  toast = new Toast([host], host, clock()); d.showModal(); toast.show('Saved');
  d.close(); d.showModal();
  expect(document.activeElement).to.equal(f.querySelector('input')); d.close();
});

it('keeps dialog autofocus on the field on same-task reopen when the app moves a problem out first', async () => {
  const f = await fixture<HTMLDivElement>(html`<div><button>Open</button><div id="page" class="ma-toast-host"></div>
    <dialog><header><div id="modal" class="ma-toast-host"></div></header><input></dialog></div>`);
  const d = f.querySelector('dialog')!, page = f.querySelector<HTMLElement>('#page')!, modal = f.querySelector<HTMLElement>('#modal')!;
  toast = new Toast([page, modal], page, clock()); d.showModal(); toast.use(modal); toast.show('Problem', { problem: true });
  d.close(); toast.use(page); d.showModal(); toast.use(modal);
  expect(document.activeElement).to.equal(f.querySelector('input')); expect(message(modal)).to.equal('Problem'); d.close();
});

it('keeps dialog autofocus on an autofocus field on same-task reopen with a problem', async () => {
  const f = await fixture<HTMLDivElement>(html`<div><button>Open</button><dialog><header><div class="ma-toast-host"></div></header><input autofocus></dialog></div>`);
  const d = f.querySelector('dialog')!, host = f.querySelector<HTMLElement>('.ma-toast-host')!;
  toast = new Toast([host], host, clock()); d.showModal(); toast.show('Problem', { problem: true });
  d.close(); d.showModal();
  expect(document.activeElement).to.equal(f.querySelector('input')); d.close();
});

it('moves one notice with the app as the dialog opens and closes, with no stale copies', async () => {
  const f = await fixture<HTMLDivElement>(html`<div><div id="p" class="ma-toast-host"></div><dialog><div id="d" class="ma-toast-host"></div></dialog></div>`);
  const page = f.querySelector<HTMLElement>('#p')!, modal = f.querySelector<HTMLElement>('#d')!, d = f.querySelector('dialog')!;
  const t = clock(); toast = new Toast([page, modal], page, t); toast.show('Problem', { problem: true });
  d.showModal(); toast.use(modal); expect(notice(page).hidden).to.be.true; expect(notice(modal).hidden).to.be.false;
  d.close(); toast.use(page); d.showModal(); toast.use(modal); d.close(); toast.use(page);
  expect(notice(page).hidden).to.be.false; expect(notice(modal).hidden).to.be.true; expect(message(page)).to.equal('Problem');
  await announced();
  expect(modal.querySelector('[role=alert]')!.textContent).to.equal('');
  expect(page.querySelector('[role=alert]')!.textContent).to.equal('Problem');
});
