import { fixture, html, expect } from '@open-wc/testing';
import type { TemplateResult } from 'lit';
import { emulateMedia, setViewport, sendKeys, sendMouse, resetMouse, executeServerCommand } from '@web/test-runner-commands';
import { onRhythm } from './rhythm.js';
import { rgb, over, contrast, token } from './contrast.js';
import { checkPage } from '../src/core/checks.js';
import '../src/elements/ma-coachmark.js';
import '../src/elements/ma-button.js';
import { setInkRenderer } from '../src/core/ink-renderer.js';
import { fake } from './ink.js';

const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
const settled = async (d: Element) => {
  for (let i = 0; i < 20; i++) {
    const running = d.getAnimations({ subtree: true }).filter(a => a.playState === 'running');
    if (!running.length) break;
    await Promise.all(running.map(a => a.finished.catch(() => {})));
  }
  await wait(30);
};
/* close (or reopen) and freeze the transition at a fixed fraction, so mid-movement checks don't race the clock */
const pauseTransition = async (d: HTMLDialogElement, trigger: () => void | Promise<void>, fraction = .4) => {
  const started = new Promise<Animation[]>(resolve => {
    d.addEventListener('transitionrun', function onRun() {
      d.removeEventListener('transitionrun', onRun);
      /* the dialog's own transitions and :root's delayed hold lift together */
      const anims = [...d.getAnimations({ subtree: true }), ...document.documentElement.getAnimations()];
      for (const a of anims) a.pause();
      resolve(anims);
    });
  });
  await trigger();
  const anims = await started;
  for (const a of anims) {
    const timing = a.effect?.getTiming();
    const duration = typeof timing?.duration === 'number' ? timing.duration : 0;
    if (duration > 0) a.currentTime = duration * fraction;
  }
  await new Promise(r => requestAnimationFrame(r));
  return async () => {
    const root = document.documentElement;
    const sheetAnims = anims.filter(a => (a.effect as KeyframeEffect | null)?.target !== root);
    const rootAnims = anims.filter(a => (a.effect as KeyframeEffect | null)?.target === root);
    const sheetEnd = Math.max(0, ...sheetAnims.filter(a => (a.effect as KeyframeEffect | null)?.target === d)
      .map(a => Number(a.effect?.getComputedTiming().endTime) || 0));
    for (const a of sheetAnims) if (a.playState === 'running' || a.playState === 'paused') a.finish();
    // Advance the page hold only to the instant the sheet finishes, not to the hold's own end.
    // Finishing the root transitions here hid a hold that lasted longer than the sheet.
    for (const a of rootAnims) {
      a.currentTime = sheetEnd;
      if (sheetEnd < Number(a.effect?.getComputedTiming().endTime)) a.play();
    }
    await settled(d);
  };
};
const sheet = (lines = 40, footer = html`<footer><button class="ma-quiet">Cancel</button><button>Rerun</button></footer>`) =>
  fixture<HTMLDialogElement>(html`<dialog class="ma-sheet"><header><h2>Rerun 4811 on fix/rhythm</h2></header>
  <div class="ma-sheet-body">${Array.from({ length: lines }, (_, i) => html`<p>line ${i}</p>`)}</div>
  ${footer}</dialog>`);
const alpha = (c: string) => rgb(c)[3];

describe('ma-sheet (native dialog)', () => {
  afterEach(async () => {
    document.querySelectorAll('dialog').forEach(d => d.close());
    document.documentElement.classList.remove('ma-light', 'ma-dark');
    await resetMouse();
    window.scrollTo(0, 0);
    await emulateMedia({ reducedMotion: 'no-preference' });
    await setViewport({ width: 800, height: 600 });
  });

  it('moves in from the edge, then rests', async () => {
    await setViewport({ width: 390, height: 844 });
    const d = await sheet(); d.showModal();
    expect(d.getBoundingClientRect().top).to.be.above(844 * .5);
    await settled(d);
    expect(Math.round(d.getBoundingClientRect().bottom)).to.equal(844);
  });
  it('on a phone: a bottom sheet, at most 85% high, its footer in view, no grab handle', async () => {
    await setViewport({ width: 390, height: 844 });
    const d = await sheet(); d.showModal(); await settled(d);
    const r = d.getBoundingClientRect();
    expect(Math.round(r.bottom)).to.equal(844);
    expect(r.height).to.be.at.most(844 * .85 + 1);
    const foot = d.querySelector('footer')!.getBoundingClientRect();
    expect(foot.bottom).to.be.at.most(844 + .5);
    /* nothing listens for a drag, so there is no handle promising one */
    expect(getComputedStyle(d, '::before').content).to.equal('none');
  });
  it('on a wide screen: a 480px panel at the right, full height, no grab handle', async () => {
    await setViewport({ width: 1440, height: 900 });
    const d = await sheet(); d.showModal(); await settled(d);
    const r = d.getBoundingClientRect();
    /* out to the window's edge, over the scrollbar's gutter the page keeps */
    expect([Math.round(r.right), Math.round(r.width), Math.round(r.height)]).to.deep.equal([1440, 480, 900]);
    expect(getComputedStyle(d, '::before').content).to.equal('none');
  });
  it('is modal: focus moves in, the page behind does not scroll; closing restores both', async () => {
    const opener = await fixture<HTMLButtonElement>(html`<button>Review and allow…</button>`); opener.focus();
    const d = await sheet(); d.showModal();
    expect(d.contains(document.activeElement)).to.be.true;
    expect(getComputedStyle(document.documentElement).overflow).to.equal('hidden');
    d.close();
    await settled(d);
    expect(document.activeElement).to.equal(opener);
    expect(getComputedStyle(document.documentElement).overflow).to.not.equal('hidden');
  });
  it('its body scrolls on its own and its footer sits on the rhythm', async () => {
    const d = await sheet(); d.showModal();
    const body = d.querySelector('.ma-sheet-body')!;
    expect(body.scrollHeight).to.be.above(body.clientHeight);
    expect(onRhythm(d.querySelector('footer')!).ok).to.be.true;
  });

  it('closing on a phone moves the sheet out and fades the dimming, with header and footer in place until it is gone', async () => {
    await setViewport({ width: 390, height: 844 });
    const d = await sheet(); d.showModal(); await settled(d);
    const header = d.querySelector('header')!, footer = d.querySelector('footer')!, body = d.querySelector('.ma-sheet-body')!;
    const rest = d.getBoundingClientRect(), restFoot = footer.getBoundingClientRect(), restBody = body.getBoundingClientRect();
    const restHeader = header.getBoundingClientRect();
    expect(alpha(getComputedStyle(d, '::backdrop').backgroundColor)).to.be.closeTo(.4, .02);

    const finish = await pauseTransition(d, () => d.close());
    expect(d.open).to.be.false;
    const moving = d.getBoundingClientRect(), foot = footer.getBoundingClientRect(), bodyNow = body.getBoundingClientRect();
    /* it is still painted, moving out the way it came, and the dimming is fading with it */
    expect(getComputedStyle(d).display).to.equal('grid');
    expect(moving.top).to.be.above(rest.top + 20);
    expect(getComputedStyle(d).translate).to.not.equal('0px');
    const dim = alpha(getComputedStyle(d, '::backdrop').backgroundColor);
    expect(dim).to.be.below(.39);
    expect(dim).to.be.above(0);
    /* the grid never drops: header stays at the top, footer at the bottom, the body keeps its box */
    expect(foot.bottom).to.be.closeTo(moving.bottom, 1);
    expect(header.getBoundingClientRect().bottom).to.be.closeTo(moving.top + restHeader.bottom - rest.top, 1);
    expect(bodyNow.height).to.be.closeTo(restBody.height, 1);
    expect(foot.height).to.be.closeTo(restFoot.height, 1);

    await finish();
    expect(getComputedStyle(d).display).to.equal('none');
    expect(alpha(getComputedStyle(d, '::backdrop').backgroundColor)).to.equal(0);
  });

  it('closing on a wide screen moves the panel out to the right and fades the dimming, footer in place', async () => {
    await setViewport({ width: 1440, height: 900 });
    const d = await sheet(); d.showModal(); await settled(d);
    const footer = d.querySelector('footer')!;
    const rest = d.getBoundingClientRect(), restFoot = footer.getBoundingClientRect();
    const finish = await pauseTransition(d, () => d.close());
    const moving = d.getBoundingClientRect();
    expect(moving.left).to.be.above(rest.left + 20);
    expect(alpha(getComputedStyle(d, '::backdrop').backgroundColor)).to.be.below(.39);
    expect(footer.getBoundingClientRect().bottom).to.be.closeTo(moving.bottom, 1);
    expect(footer.getBoundingClientRect().height).to.be.closeTo(restFoot.height, 1);
    await finish();
    expect(getComputedStyle(d).display).to.equal('none');
    expect(alpha(getComputedStyle(d, '::backdrop').backgroundColor)).to.equal(0);
  });

  it('closing with Escape moves out, and cancel reaches the app first and can be stopped', async () => {
    await setViewport({ width: 390, height: 844 });
    /* a real tap first, as opening the sheet from a button is */
    await sendMouse({ type: 'click', position: [10, 10] });
    const d = await sheet(); d.showModal(); await settled(d);
    const rest = d.getBoundingClientRect(), seen: string[] = [];
    let stop = true;
    d.addEventListener('cancel', e => { seen.push('cancel'); if (stop) e.preventDefault(); });
    d.addEventListener('close', () => seen.push('close'));
    await sendKeys({ press: 'Escape' });
    await wait(50);
    expect(seen).to.deep.equal(['cancel']);
    expect(d.open).to.be.true;
    expect(d.getBoundingClientRect().top).to.be.closeTo(rest.top, .5);
    expect(d.getAnimations({ subtree: true }).filter(a => a.playState === 'running')).to.deep.equal([]);

    stop = false;
    const finish = await pauseTransition(d, () => sendKeys({ press: 'Escape' }));
    expect(seen).to.deep.equal(['cancel', 'cancel', 'close']);
    expect(d.open).to.be.false;
    expect(d.getBoundingClientRect().top).to.be.above(rest.top + 20);
    await finish();
  });

  it('a form for the footer closes the sheet natively and it moves out', async () => {
    await setViewport({ width: 390, height: 844 });
    const d = await sheet(40, html`<footer><form method="dialog"><button class="ma-quiet" value="cancel">Cancel</button><button name="action" value="rerun">Rerun</button></form></footer>`);
    d.showModal(); await settled(d);
    const rest = d.getBoundingClientRect();
    const rerun = d.querySelector('button[value="rerun"]') as HTMLButtonElement;
    const finish = await pauseTransition(d, () => rerun.click());
    expect(d.open).to.be.false;
    expect(d.returnValue).to.equal('rerun');
    expect(d.getBoundingClientRect().top).to.be.above(rest.top + 20);
    await finish();
  });

  it('keeps a tap beside doing nothing, and during the way out swallows taps: neither the sheet controls nor the page below receive them', async () => {
    await setViewport({ width: 390, height: 844 });
    const f = await fixture<HTMLDivElement>(html`<div>
      <button id="under" style="position: fixed; inset: 0; width: 100%; height: 100%">Under</button>
      <dialog class="ma-sheet"><header><h2>Rerun</h2></header>
        <div class="ma-sheet-body">${Array.from({ length: 40 }, (_, i) => html`<p>line ${i}</p>`)}</div>
        <footer><button class="ma-quiet" id="cancel">Cancel</button><button id="ok">Rerun</button></footer></dialog>
    </div>`);
    const d = f.querySelector('dialog')!, under = f.querySelector('#under')!, cancel = f.querySelector('#cancel')!, ok = f.querySelector('#ok')!;
    const clicks: string[] = [];
    under.addEventListener('click', () => clicks.push('under'));
    cancel.addEventListener('click', () => clicks.push('cancel'));
    ok.addEventListener('click', () => clicks.push('ok'));
    d.showModal(); await settled(d);
    /* a tap beside the open sheet does nothing, on purpose */
    await sendMouse({ type: 'click', position: [10, 10] });
    expect(clicks).to.deep.equal([]);
    expect(d.open).to.be.true;
    const box = cancel.getBoundingClientRect();
    const finish = await pauseTransition(d, () => d.close());
    /* while it is still drawn and leaving, a tap where its button was is swallowed */
    await sendMouse({ type: 'click', position: [Math.round(box.left + box.width / 2), Math.round(box.top + box.height / 2)] });
    await sendMouse({ type: 'click', position: [100, 400] });
    expect(clicks).to.deep.equal([]);
    await finish();
    /* once it is gone, the page is the page again */
    await sendMouse({ type: 'click', position: [100, 400] });
    expect(clicks).to.deep.equal(['under']);
  });

  it('opens again while it is leaving', async () => {
    await setViewport({ width: 390, height: 844 });
    const d = await sheet(); d.showModal(); await settled(d);
    const rest = d.getBoundingClientRect();
    const finishClose = await pauseTransition(d, () => d.close());
    const leaving = d.getBoundingClientRect();
    expect(leaving.top).to.be.above(rest.top + 20);
    const finishOpen = await pauseTransition(d, () => d.showModal(), .2);
    expect(d.open).to.be.true;
    expect(d.getBoundingClientRect().top).to.be.below(leaving.top);
    await finishOpen();
    await finishClose();
    expect(Math.round(d.getBoundingClientRect().bottom)).to.equal(844);
    expect(d.getBoundingClientRect().top).to.be.closeTo(rest.top, .5);
  });

  it('reduced motion: opens and closes at once, with the come-and-go state still set', async () => {
    await setViewport({ width: 390, height: 844 });
    await emulateMedia({ reducedMotion: 'reduce' });
    const d = await sheet(); d.showModal();
    await settled(d);
    expect(Math.round(d.getBoundingClientRect().bottom)).to.equal(844);
    expect(getComputedStyle(d).translate).to.equal('0px');
    d.close();
    await settled(d);
    expect(getComputedStyle(d).display).to.equal('none');
    expect(getComputedStyle(d).translate).to.equal('0px 100%');
    const durations = getComputedStyle(d).transitionDuration.split(',').map(s => parseFloat(s) * (s.trim().endsWith('ms') ? .001 : 1));
    expect(Math.max(...durations)).to.be.at.most(.001);
    expect(d.getAnimations({ subtree: true }).filter(a => a.playState === 'running')).to.deep.equal([]);
  });

  it('placing tokens can be changed while open without the way in playing again, and the way out follows them', async () => {
    await setViewport({ width: 390, height: 844 });
    const d = await sheet(); d.showModal(); await settled(d);
    const before = d.getBoundingClientRect();
    expect(d.getAnimations({ subtree: true }).filter(a => a.playState === 'running')).to.deep.equal([]);
    /* pin it to the top of the phone, as an app does when a system prompt rises from below */
    d.style.setProperty('--ma-sheet-inset', '0 20px auto 20px');
    d.style.setProperty('--ma-sheet-width', 'calc(100% - 40px)');
    d.style.setProperty('--ma-sheet-from', '0 -100%');
    await wait(60);
    expect(d.getAnimations({ subtree: true }).filter(a => a.playState === 'running')).to.deep.equal([]);
    expect(getComputedStyle(d).translate).to.equal('0px');
    const top = d.getBoundingClientRect();
    expect(top.top).to.be.closeTo(0, 1);
    expect(top.left).to.be.closeTo(20, 1);
    expect(top.bottom).to.be.below(before.bottom);
    const finish = await pauseTransition(d, () => d.close());
    expect(d.getBoundingClientRect().top).to.be.below(top.top - 20);
    await finish();
  });

  it('content redrawn while open leaves the open state, focus and scroll alone', async () => {
    await setViewport({ width: 390, height: 844 });
    const d = await sheet(); d.showModal(); await settled(d);
    const body = d.querySelector('.ma-sheet-body')!;
    const button = d.querySelector('footer button') as HTMLButtonElement;
    const feed = document.createElement('div');
    body.append(feed);
    body.scrollTop = 200;
    button.focus();
    await wait(20);
    const scroll = body.scrollTop, rest = d.getBoundingClientRect();
    expect(scroll).to.equal(200);
    for (let i = 0; i < 3; i++) {
      await wait(40);
      feed.replaceChildren(...Array.from({ length: 12 }, (_, n) => Object.assign(document.createElement('p'), { textContent: `redrawn ${i} ${n}` })));
      expect(d.open).to.be.true;
      expect(document.activeElement).to.equal(button);
      expect(body.scrollTop).to.equal(scroll);
      expect(d.getBoundingClientRect().top).to.equal(rest.top);
      expect(d.getAnimations({ subtree: true }).filter(a => a.playState === 'running')).to.deep.equal([]);
    }
    const finish = await pauseTransition(d, () => d.close());
    expect(d.getBoundingClientRect().top).to.be.above(rest.top + 20);
    await finish();
  });

  it('closing does not scroll the page when the opener has moved', async () => {
    await setViewport({ width: 390, height: 844 });
    const f = await fixture<HTMLDivElement>(html`<div style="position: relative; height: 4000px">
      <button id="moved-opener" style="position: absolute; top: 600px; left: 10px">Open</button></div>`);
    const opener = f.querySelector('#moved-opener') as HTMLButtonElement;
    window.scrollTo(0, 500);
    opener.focus({ preventScroll: true });
    expect(Math.round(window.scrollY)).to.equal(500);
    const d = await sheet(); d.showModal(); await settled(d);
    const rest = d.getBoundingClientRect();
    opener.style.top = '1600px';
    expect(document.activeElement).to.not.equal(opener);
    const finish = await pauseTransition(d, () => d.close());
    expect(d.getBoundingClientRect().top).to.be.above(rest.top + 20);
    expect(window.scrollY).to.equal(500);
    expect(document.activeElement).to.equal(opener);
    await finish();
  });

  it('opened from script, the scrolling body takes focus and shows ma\'s focus ring, not the browser\'s dark one', async () => {
    await setViewport({ width: 390, height: 844 });
    const opener = await fixture<HTMLButtonElement>(html`<button>Open the sheet</button>`);
    /* arrive by keyboard, without leaving the page, as a script opening the sheet during keyboard use does */
    await sendKeys({ press: 'Tab' });
    expect(document.activeElement).to.equal(opener);
    const d = await sheet(); d.showModal();
    const body = d.querySelector('.ma-sheet-body')!;
    expect(document.activeElement).to.equal(body);
    expect(body.matches(':focus-visible')).to.be.true;
    const cs = getComputedStyle(body);
    expect(cs.outlineStyle).to.equal('solid');
    expect(cs.outlineWidth).to.equal('2px');
    expect(cs.outlineColor).to.equal(token(body, '--ma-focus'));
  });

  it('a busy body is not faded: it shows progress, and every text role stays at 4.5:1 on its surfaces, chips and disabled controls', async () => {
    await setViewport({ width: 390, height: 844 });
    const d = await fixture<HTMLDialogElement>(html`<dialog class="ma-sheet">
      <header><h2>Rerun</h2></header>
      <div class="ma-sheet-body" aria-busy="true">
        <p>Plain words</p>
        <p class="ma-meta-line">Meta words</p>
        <span class="ma-chip" data-tone="problem" data-shape="triangle">Problem</span>
        <span class="ma-chip" data-tone="info" data-shape="circle">Info</span>
        <span class="ma-chip" data-tone="live" data-shape="ring">Running</span>
        <p class="ma-callout" data-tone="live">Live message</p>
        <button disabled>Disabled</button>
      </div>
      <footer><p role="status" class="ma-callout"><ma-status state="running" label="Waiting"></ma-status> Waiting for a runner…</p><button class="ma-quiet">Close</button></footer>
    </dialog>`);
    d.showModal(); await settled(d);
    const body = d.querySelector('.ma-sheet-body')!;
    expect(getComputedStyle(body).opacity).to.equal('1');
    expect(getComputedStyle(body).cursor).to.equal('progress');
    for (const theme of ['ma-light', 'ma-dark']) {
      document.documentElement.classList.remove('ma-light', 'ma-dark');
      document.documentElement.classList.add(theme);
      for (const a of d.getAnimations({ subtree: true })) a.finish();
      await wait(20);
      const bg = token(body, '--ma-bg'), raised = token(body, '--ma-raised');
      for (const role of ['--ma-fg', '--ma-fg-2', '--ma-a-text', '--ma-b-text', '--ma-live-text'])
        for (const under of [bg, raised])
          expect(contrast(token(body, role), under), `${theme} ${role} on ${under}`).to.be.at.least(4.5);
      expect(contrast(token(body, '--ma-disabled-fg'), token(body, '--ma-disabled-bg')), `${theme} disabled`).to.be.at.least(4.5);
      expect(checkPage(d).filter(f => f.check === 'contrast').map(f => f.detail), theme).to.deep.equal([]);
    }
  });

  it('holds taps off the page during the way out without touching an app\'s body::before, even above z-index 30', async () => {
    await setViewport({ width: 390, height: 844 });
    const app = document.createElement('style');
    app.textContent = 'body::before { content: "app"; position: absolute; top: 0; left: 0; width: 1px; height: 1px; }';
    document.head.append(app);
    try {
      const f = await fixture<HTMLDivElement>(html`<div>
        <button id="high" style="position: fixed; inset: 0; width: 100%; height: 100%; z-index: 10000">High</button>
        <dialog class="ma-sheet"><header><h2>Rerun</h2></header>
          <div class="ma-sheet-body">${Array.from({ length: 40 }, (_, i) => html`<p>line ${i}</p>`)}</div>
          <footer><button class="ma-quiet" id="cancel">Cancel</button></footer></dialog>
      </div>`);
      const d = f.querySelector('dialog')!, high = f.querySelector('#high')!, cancel = f.querySelector('#cancel')!;
      let highClicks = 0, sheetClicks = 0;
      high.addEventListener('click', () => highClicks++);
      cancel.addEventListener('click', () => sheetClicks++);
      expect(getComputedStyle(document.body, '::before').content).to.equal('"app"');
      d.showModal(); await settled(d);
      expect(getComputedStyle(document.documentElement).pointerEvents).to.equal('none');
      await sendMouse({ type: 'click', position: [200, 400] });
      expect(highClicks).to.equal(0);
      const finish = await pauseTransition(d, () => d.close());
      await sendMouse({ type: 'click', position: [200, 400] });
      expect(highClicks).to.equal(0);
      expect(sheetClicks).to.equal(0);
      await finish();
      expect(getComputedStyle(document.documentElement).pointerEvents).to.not.equal('none');
      await sendMouse({ type: 'click', position: [200, 400] });
      expect(highClicks).to.equal(1);
      expect(getComputedStyle(document.body, '::before').content).to.equal('"app"');
    } finally { app.remove(); }
  });

  it('the transition helper does not finish a page hold that outlasts the sheet', async () => {
    const app = document.createElement('style');
    app.textContent = ':root:has(dialog.ma-sheet) { transition: overflow 0s allow-discrete 2s, pointer-events 0s allow-discrete 2s; }';
    try {
      const d = await sheet(); d.showModal(); await settled(d);
      document.head.append(app);
      const finish = await pauseTransition(d, () => d.close());
      await finish();
      expect(getComputedStyle(d).display, 'sheet is gone').to.equal('none');
      expect(getComputedStyle(document.documentElement).pointerEvents, 'late page hold is not forced finished').to.equal('none');
    } finally {
      app.remove();
      for (const a of document.documentElement.getAnimations()) a.cancel();
    }
  });

  it('an app\'s own transition on html wins and is not replaced, releasing the page at once', async () => {
    await setViewport({ width: 390, height: 844 });
    const app = document.createElement('style');
    app.textContent = 'html { transition: color 123ms linear; }';
    document.head.append(app);
    try {
      const d = await sheet(); d.showModal(); await settled(d);
      const root = getComputedStyle(document.documentElement);
      expect(root.transitionProperty).to.equal('color');
      expect(root.transitionDuration).to.equal('0.123s');
      /* ma's hold while open has no transition to delay it, so on close it lifts at once */
      expect(root.overflow).to.equal('hidden');
      expect(root.pointerEvents).to.equal('none');
      const finish = await pauseTransition(d, () => d.close());
      expect(getComputedStyle(d).display).to.equal('grid');
      expect(getComputedStyle(document.documentElement).overflow).to.equal('visible');
      expect(getComputedStyle(document.documentElement).pointerEvents).to.equal('auto');
      await finish();
    } finally { app.remove(); }
  });

  it('an app\'s dialog opened over an open sheet stays tappable', async () => {
    await setViewport({ width: 390, height: 844 });
    const f = await fixture<HTMLDivElement>(html`<div>
      <dialog class="ma-sheet"><header><h2>Sheet</h2></header><div class="ma-sheet-body"><p>x</p></div><footer><button>Sheet</button></footer></dialog>
      <dialog id="app-d"><button>App action</button></dialog>
    </div>`);
    const sheetD = f.querySelector('dialog.ma-sheet') as HTMLDialogElement;
    const appD = f.querySelector('#app-d') as HTMLDialogElement;
    let clicks = 0;
    appD.querySelector('button')!.addEventListener('click', () => clicks++);
    sheetD.showModal(); await settled(sheetD);
    appD.showModal(); await wait(30);
    const box = appD.querySelector('button')!.getBoundingClientRect();
    await sendMouse({ type: 'click', position: [Math.round(box.left + box.width / 2), Math.round(box.top + box.height / 2)] });
    expect(clicks).to.equal(1);
    expect(appD.open).to.be.true;
  });

  it('a sheet opened with show() or the open attribute leaves the page tappable', async () => {
    await setViewport({ width: 390, height: 844 });
    for (const how of ['show', 'attribute']) {
      const f = await fixture<HTMLDivElement>(html`<div>
        <button id="page-btn" style="position: fixed; top: 10px; left: 10px">Page action</button>
        <dialog class="ma-sheet"><header><h2>Sheet</h2></header><div class="ma-sheet-body"><p>x</p></div><footer><button>Sheet</button></footer></dialog>
      </div>`);
      const d = f.querySelector('dialog') as HTMLDialogElement;
      let pageClicks = 0;
      const pageBtn = f.querySelector('#page-btn') as HTMLButtonElement;
      pageBtn.addEventListener('click', () => pageClicks++);
      if (how === 'show') d.show(); else d.setAttribute('open', '');
      await wait(30);
      const box = pageBtn.getBoundingClientRect();
      await sendMouse({ type: 'click', position: [Math.round(box.left + box.width / 2), Math.round(box.top + box.height / 2)] });
      expect(pageClicks, how).to.equal(1);
      f.remove();
    }
  });

  it('a dialog or popover opened while the sheet leaves can be tapped', async () => {
    await setViewport({ width: 390, height: 844 });
    for (const kind of ['modal-dialog', 'dialog', 'popover', 'popover-auto']) {
      const f = await fixture<HTMLDivElement>(html`<div>
        <dialog class="ma-sheet"><header><h2>Sheet</h2></header><div class="ma-sheet-body"><p>x</p></div><footer><button>Sheet</button></footer></dialog>
        <dialog id="next-d"><button>Confirmation</button></dialog>
        <div id="next-p" popover="manual"><button>Toast action</button></div>
        <div id="next-pa" popover="auto"><button>Auto toast action</button></div>
      </div>`);
      const sheetD = f.querySelector('dialog.ma-sheet') as HTMLDialogElement;
      const nextD = f.querySelector('#next-d') as HTMLDialogElement;
      const nextP = (kind === 'popover-auto' ? f.querySelector('#next-pa') : f.querySelector('#next-p')) as HTMLDivElement;
      const target = kind.startsWith('popover') ? nextP : nextD;
      const btn = target.querySelector('button')!;
      let clicks = 0;
      btn.addEventListener('click', () => clicks++);
      sheetD.showModal(); await settled(sheetD);
      const finish = await pauseTransition(sheetD, () => {
        sheetD.close();
        if (kind === 'modal-dialog') nextD.showModal();
        else if (kind === 'dialog') nextD.show();
        else nextP.showPopover();
      });
      await wait(20);
      const box = btn.getBoundingClientRect();
      await sendMouse({ type: 'click', position: [Math.round(box.left + box.width / 2), Math.round(box.top + box.height / 2)] });
      expect(clicks, kind).to.equal(1);
      await finish();
      f.remove();
    }
  });

  it('a popover over an open modal sheet stays inert', async () => {
    await setViewport({ width: 390, height: 844 });
    for (const kind of ['manual', 'auto']) {
      const f = await fixture<HTMLDivElement>(html`<div>
        <dialog class="ma-sheet"><header><h2>Sheet</h2></header><div class="ma-sheet-body"><p>x</p></div><footer><button>Sheet</button></footer></dialog>
        <div id="toast" popover=${kind}><button>Toast action</button></div>
      </div>`);
      const sheetD = f.querySelector('dialog.ma-sheet') as HTMLDialogElement;
      const toast = f.querySelector('#toast') as HTMLDivElement;
      let clicks = 0;
      toast.querySelector('button')!.addEventListener('click', () => clicks++);
      sheetD.showModal(); await settled(sheetD);
      toast.showPopover();
      await wait(20);
      const box = toast.querySelector('button')!.getBoundingClientRect();
      await sendMouse({ type: 'click', position: [Math.round(box.left + box.width / 2), Math.round(box.top + box.height / 2)] });
      expect(clicks, kind).to.equal(0);
      f.remove();
    }
  });

  it('a wrapped ma-coachmark does not open a hole in the tap hold during the way out', async () => {
    await setViewport({ width: 390, height: 844 });
    setInkRenderer(fake());
    try {
      const f = await fixture<HTMLDivElement>(html`<div>
        <ma-coachmark shape="loop" person="sam" seed="r-1"><button id="wrapped">Wrapped action</button></ma-coachmark>
        <dialog class="ma-sheet"><header><h2>Sheet</h2></header><div class="ma-sheet-body"><p>x</p></div><footer><button>Sheet</button></footer></dialog>
      </div>`);
      const d = f.querySelector('dialog') as HTMLDialogElement;
      const btn = f.querySelector('#wrapped') as HTMLButtonElement;
      let clicks = 0;
      btn.addEventListener('click', () => clicks++);
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      expect(f.querySelector('ma-coachmark')!.hasAttribute('data-wraps')).to.be.true;
      d.showModal(); await settled(d);
      const finish = await pauseTransition(d, () => d.close());
      const box = btn.getBoundingClientRect();
      await sendMouse({ type: 'click', position: [Math.round(box.left + box.width / 2), Math.round(box.top + box.height / 2)] });
      expect(clicks).to.equal(0);
      await finish();
      await sendMouse({ type: 'click', position: [Math.round(box.left + box.width / 2), Math.round(box.top + box.height / 2)] });
      expect(clicks).to.equal(1);
    } finally { setInkRenderer(null); }
  });

  it('does not make an open dialog tappable inside an app\'s pointer-events:none layer when there is no sheet', async () => {
    await setViewport({ width: 390, height: 844 });
    const f = await fixture<HTMLDivElement>(html`<div style="pointer-events: none">
      <dialog open style="position: fixed; inset: 40px"><button>App action</button></dialog>
    </div>`);
    const btn = f.querySelector('button') as HTMLButtonElement;
    let clicks = 0;
    btn.addEventListener('click', () => clicks++);
    const box = btn.getBoundingClientRect();
    await sendMouse({ type: 'click', position: [Math.round(box.left + box.width / 2), Math.round(box.top + box.height / 2)] });
    expect(clicks).to.equal(0);
  });

  it('puts footer buttons side by side at the end with the part gap, after any leading words', async () => {
    await emulateMedia({ reducedMotion: 'reduce' });
    const mount = async (footer: TemplateResult) => {
      const wrap = await fixture<HTMLDivElement>(html`<div><dialog class="ma-sheet">
        <header><h2>Sheet</h2></header><div class="ma-sheet-body"><p>x</p></div>${footer}</dialog></div>`);
      const d = wrap.querySelector('dialog')!;
      d.showModal(); await settled(d);
      const edge = () => {
        const body = d.querySelector('.ma-sheet-body')!;
        const r = body.getBoundingClientRect(), cs = getComputedStyle(body);
        return { left: r.left + parseFloat(cs.paddingLeft), right: r.right - parseFloat(cs.paddingRight) };
      };
      return { d, wrap, edge };
    };
    for (const width of [320, 390, 1440]) {
      await setViewport({ width, height: 900 });
      /* two buttons only: side by side at the end, the part's gap between them */
      {
        const { d, wrap, edge } = await mount(html`<footer><button class="ma-quiet" id="b1">Cancel</button><button id="b2">Rerun</button></footer>`);
        const footer = d.querySelector('footer')!, gap = parseFloat(getComputedStyle(footer).columnGap);
        const a = d.querySelector('#b1')!.getBoundingClientRect(), b = d.querySelector('#b2')!.getBoundingClientRect();
        expect(b.left - a.right, `two buttons gap at ${width}`).to.be.closeTo(gap, .6);
        expect(b.left - a.right, `two buttons gap >= r2 at ${width}`).to.be.at.least(gap - .6);
        expect(b.right, `last button at the end at ${width}`).to.be.closeTo(edge().right, .6);
        wrap.remove();
      }
      /* ma-button counts as a button too: one Close ends the row, two sit together at the end */
      {
        const { d, wrap, edge } = await mount(html`<footer><ma-button class="ma-quiet" id="b1">Close</ma-button></footer>`);
        const b = d.querySelector('#b1')!.getBoundingClientRect();
        expect(b.right, `one ma-button at the end at ${width}`).to.be.closeTo(edge().right, .6);
        wrap.remove();
      }
      {
        const { d, wrap, edge } = await mount(html`<footer><ma-button class="ma-quiet" id="b1">Cancel</ma-button><ma-button id="b2">Rerun</ma-button></footer>`);
        const footer = d.querySelector('footer')!, gap = parseFloat(getComputedStyle(footer).columnGap);
        const a = d.querySelector('#b1')!.getBoundingClientRect(), b = d.querySelector('#b2')!.getBoundingClientRect();
        expect(b.left - a.right, `two ma-buttons gap at ${width}`).to.be.closeTo(gap, .6);
        expect(b.right, `two ma-buttons last at the end at ${width}`).to.be.closeTo(edge().right, .6);
        wrap.remove();
      }
      /* a count takes the start; the two buttons stay side by side at the end */
      {
        const { d, wrap, edge } = await mount(html`<footer><span class="ma-meta-line" id="c">2 runs queued ahead</span><button class="ma-quiet" id="b1">Cancel</button><button id="b2">Rerun</button></footer>`);
        const footer = d.querySelector('footer')!, gap = parseFloat(getComputedStyle(footer).columnGap);
        const c = d.querySelector('#c')!.getBoundingClientRect(), a = d.querySelector('#b1')!.getBoundingClientRect(), b = d.querySelector('#b2')!.getBoundingClientRect();
        expect(c.left, `count at the start at ${width}`).to.be.closeTo(edge().left, .6);
        expect(a.top, `count buttons share a top at ${width}`).to.be.closeTo(b.top, .6);
        expect(b.left - a.right, `button gap with count at ${width}`).to.be.closeTo(gap, .6);
        expect(b.left - a.right, `button gap >= r2 with count at ${width}`).to.be.at.least(gap - .6);
        expect(b.right, `last button at the end with count at ${width}`).to.be.closeTo(edge().right, .6);
        wrap.remove();
      }
      /* An empty live region does not reserve a separate leading row. */
      {
        const without = await mount(html`<footer><button class="ma-quiet">Cancel</button><button>Rerun</button></footer>`);
        const height = without.d.querySelector('footer')!.getBoundingClientRect().height;
        without.wrap.remove();
        const withEmpty = await mount(html`<footer><span role="status"></span><button class="ma-quiet">Cancel</button><button>Rerun</button></footer>`);
        expect(withEmpty.d.querySelector('footer')!.getBoundingClientRect().height, `empty status adds no row at ${width}`).to.be.closeTo(height, .6);
        withEmpty.wrap.remove();
      }
      /* a long status wraps first; two buttons still share a top at the end */
      {
        const { d, wrap, edge } = await mount(html`<footer><p role="status" class="ma-callout" data-tone="live">Waiting for a runner to take the run and tell the app when it starts…</p><button class="ma-quiet" id="b1">Cancel</button><button id="b2">Rerun</button></footer>`);
        const footer = d.querySelector('footer')!, gap = parseFloat(getComputedStyle(footer).columnGap);
        const p = d.querySelector('[role=status]')!.getBoundingClientRect(), a = d.querySelector('#b1')!.getBoundingClientRect(), b = d.querySelector('#b2')!.getBoundingClientRect();
        expect(b.top, `wrapped status at ${width}`).to.be.at.least(p.bottom - .5);
        expect(a.top, `long status buttons share a top at ${width}`).to.be.closeTo(b.top, .6);
        expect(b.left - a.right, `long status button gap at ${width}`).to.be.closeTo(gap, .6);
        expect(b.right, `long status last button at the end at ${width}`).to.be.closeTo(edge().right, .6);
        wrap.remove();
      }
      /* a long status wraps before the one button; the button still ends the row */
      {
        const { d, wrap, edge } = await mount(html`<footer><p role="status" class="ma-callout" data-tone="live">Waiting for a runner to take the run and tell the app when it starts…</p><button class="ma-quiet" id="b1">Close</button></footer>`);
        const p = d.querySelector('[role=status]')!.getBoundingClientRect(), b = d.querySelector('#b1')!.getBoundingClientRect();
        expect(b.top, `wrapped status at ${width}`).to.be.at.least(p.bottom - .5);
        expect(b.right, `button ends after long status at ${width}`).to.be.closeTo(edge().right, .6);
        wrap.remove();
      }
      /* one native button ends the row */
      {
        const { d, wrap, edge } = await mount(html`<footer><button class="ma-quiet" id="b1">Close</button></footer>`);
        const b = d.querySelector('#b1')!.getBoundingClientRect();
        expect(b.right, `one button at the end at ${width}`).to.be.closeTo(edge().right, .6);
        wrap.remove();
      }
    }
    // An empty live status is still exposed, but its flex gap must not wrap the actions.
    for (const width of [240, 265, 268, 273, 320, 390, 1280]) {
      await setViewport({ width, height: 900 });
      const without = await mount(html`<footer><button class="ma-quiet">Cancel</button><button>Rerun</button></footer>`);
      const baseline = without.d.querySelector('footer')!.getBoundingClientRect().height;
      without.wrap.remove();
      for (const status of [html`<span role="status"></span>`, html`<p role="status"></p>`, html`<div role="status"></div>`, html`<output></output>`]) {
        const withEmpty = await mount(html`<footer>${status}<button class="ma-quiet">Cancel</button><button>Rerun</button></footer>`);
        const footer = withEmpty.d.querySelector('footer')!, lead = footer.firstElementChild!;
        expect(getComputedStyle(lead).display, `live region remains rendered at ${width}`).not.to.equal('none');
        expect(footer.getBoundingClientRect().height, `empty status height at ${width}`).to.be.closeTo(baseline, .6);
        withEmpty.wrap.remove();
      }
    }
    // :empty also matches replaced and shadow-DOM elements: they must keep their visible gap.
    for (const width of [390, 1280]) {
      await setViewport({ width, height: 900 });
      for (const lead of [
        html`<progress value="0.4"></progress>`,
        html`<ma-status state="running"></ma-status>`,
        html`<p role="status" class="ma-callout" data-tone="live"></p>`,
      ]) {
        const { d, wrap, edge } = await mount(html`<footer>${lead}<button class="ma-quiet">Cancel</button><button>Rerun</button></footer>`);
        const footer = d.querySelector('footer')!, item = footer.firstElementChild!, first = footer.querySelector('button')!;
        expect(item.getBoundingClientRect().left, `leading item starts at edge at ${width}`).to.be.closeTo(edge().left, .6);
        if (width === 390) expect(first.getBoundingClientRect().top).to.be.at.least(item.getBoundingClientRect().bottom - .5);
        else expect(first.getBoundingClientRect().left).to.be.at.least(item.getBoundingClientRect().right + 1);
        wrap.remove();
      }
      const { d, wrap } = await mount(html`<footer><button aria-label="First"></button><button>Rerun</button></footer>`);
      const footer = d.querySelector('footer')!, [first, second] = [...footer.querySelectorAll('button')];
      expect(second.getBoundingClientRect().left - first.getBoundingClientRect().right).to.be.closeTo(parseFloat(getComputedStyle(footer).columnGap), .6);
      wrap.remove();
    }
    /* at 195 the two buttons themselves wrap: each ends the row, with at least --ma-r2 between them */
    await setViewport({ width: 195, height: 422 });
    {
      const { d, wrap, edge } = await mount(html`<footer><button class="ma-quiet" id="b1">Cancel</button><button id="b2">Rerun</button></footer>`);
      const footer = d.querySelector('footer')!, r2 = parseFloat(getComputedStyle(footer).columnGap);
      const a = d.querySelector('#b1')!.getBoundingClientRect(), b = d.querySelector('#b2')!.getBoundingClientRect();
      expect(b.top, 'buttons wrap at 195').to.be.at.least(a.bottom - .5);
      expect(b.top - a.bottom, 'wrapped gap >= r2').to.be.at.least(r2 - .6);
      expect(a.right, 'first button at the end at 195').to.be.closeTo(edge().right, .6);
      expect(b.right, 'second button at the end at 195').to.be.closeTo(edge().right, .6);
      wrap.remove();
    }
  });

  it('a sheet made as in the example is named by its heading', async () => {
    await setViewport({ width: 390, height: 844 });
    const d = await fixture<HTMLDialogElement>(html`<dialog class="ma-sheet" aria-labelledby="sheet-title">
      <header><h2 id="sheet-title">Rerun 4811 on fix/rhythm</h2></header>
      <div class="ma-sheet-body"><p>x</p></div>
      <footer><button class="ma-quiet">Cancel</button><button>Rerun</button></footer>
    </dialog>`);
    d.showModal(); await settled(d);
    const names = await executeServerCommand('ax', { role: 'dialog' }) as string[];
    expect(names).to.include('Rerun 4811 on fix/rhythm');
  });

  it('leaves room at the sides for a phone on its side, clear of the notch, from env() safe areas', async () => {
    await setViewport({ width: 844, height: 390 });
    const d = await sheet(); d.showModal(); await settled(d);
    try {
      await executeServerCommand('safe-area', { top: 0, left: 44, bottom: 0, right: 32 });
      await wait(30);
      for (const el of [d.querySelector('header')!, d.querySelector('.ma-sheet-body')!, d.querySelector('footer')!]) {
        const cs = getComputedStyle(el);
        expect(cs.paddingLeft).to.equal('44px');
        expect(cs.paddingRight).to.equal('32px');
      }
      /* with the emulation cleared, side padding is back to --ma-r4 */
      await executeServerCommand('safe-area', { top: 0, left: 0, bottom: 0, right: 0 });
      await wait(30);
      const probe = document.createElement('div');
      probe.style.cssText = 'position:absolute;width:var(--ma-r4);height:1px';
      d.append(probe);
      const r4 = probe.getBoundingClientRect().width;
      probe.remove();
      for (const el of [d.querySelector('header')!, d.querySelector('.ma-sheet-body')!, d.querySelector('footer')!])
        expect(parseFloat(getComputedStyle(el).paddingLeft)).to.be.closeTo(r4, .05);
    } finally {
      await executeServerCommand('safe-area', { top: 0, left: 0, bottom: 0, right: 0 });
    }
  });
});
