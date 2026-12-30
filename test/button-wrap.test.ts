import { fixture, html, expect, nextFrame } from '@open-wc/testing';
import '../src/elements/ma-button.js';
import { onRhythm } from './rhythm.js';
import { sendKeys, setViewport } from '@web/test-runner-commands';

/* A button's label is one line, unless the app marks it: .ma-wrap on a native button, wrap on
   <ma-button>. A marked one wraps inside its container, on whole half-baselines */
describe('a button label that may wrap', () => {
  let sheet: HTMLLinkElement;
  beforeEach(async () => {
    sheet = document.createElement('link');
    sheet.rel = 'stylesheet'; sheet.href = '/src/ma.css';
    await new Promise(done => { sheet.onload = done; document.head.append(sheet); });
    await document.fonts.ready;
  });
  afterEach(() => sheet.remove());

  const long = 'A long label that wraps onto a second line when the space runs out';
  const word = 'feature/a-branch-name-with-no-space-in-it-anywhere-at-all-so-there';
  const text = 'words that go on and on '.repeat(12);
  const kinds = {
    'ma-button': (l: unknown, wrap: boolean) => html`<ma-button ?wrap=${wrap}>${l}</ma-button>`,
    'button': (l: unknown, wrap: boolean) => html`<button class=${wrap ? 'ma-wrap' : ''}>${l}</button>`,
    '.ma-btn': (l: unknown, wrap: boolean) => html`<a class="ma-btn ${wrap ? 'ma-wrap' : ''}" href="#x">${l}</a>`,
  };
  const find = (box: Element) => box.querySelector('ma-button, button, .ma-btn')!;
  /* what is drawn: <ma-button>'s is the button inside it */
  const drawn = (el: Element) => el.shadowRoot?.querySelector('button') ?? el;
  const rect = (el: Element) => el.getBoundingClientRect();
  const lines = (el: Element) => Math.round(onRhythm(el).units);
  const oneLine = 3;

  for (const [kind, draw] of Object.entries(kinds)) {
    it(`${kind} unmarked keeps one line in a narrower container`, async () => {
      const box = await fixture<HTMLDivElement>(html`<div style="width: 200px">${draw(long, false)}</div>`);
      await nextFrame();
      expect(lines(drawn(find(box)))).to.equal(oneLine);
      expect(rect(find(box)).width).to.be.greaterThan(200);
    });

    for (const [what, label] of [['words', long], ['one word', word]]) {
      for (const [where, style] of [['a block', ''], ['a wrapping row', 'display: flex; flex-wrap: wrap'], ['a grid', 'display: grid; justify-items: start'], ['a column', 'display: flex; flex-direction: column']]) {
        for (const width of [290, 160]) it(`${kind} marked, ${what} in ${where} of ${width}px, wraps inside it`, async () => {
          const box = await fixture<HTMLDivElement>(html`<div style="width: ${width}px; ${style}">${draw(label, true)}</div>`);
          await nextFrame();
          const el = drawn(find(box));
          expect(rect(el).width).to.be.at.most(width);
          expect(box.scrollWidth).to.be.at.most(width);
          expect(el.scrollWidth, 'the label spills out of the button').to.be.at.most(Math.ceil(rect(el).width));
          expect(rect(el).height).to.be.greaterThan(40);
          expect(onRhythm(el).ok, `height ${rect(el).height}`).to.be.true;
        });
      }
    }

    it(`${kind} marked, of two lines, is two baselines tall`, async () => {
      const box = await fixture<HTMLDivElement>(html`<div style="width: 200px">${draw('Rerun every failed job on this runner', true)}</div>`);
      await nextFrame();
      expect(lines(drawn(find(box)))).to.equal(4);
    });

    it(`${kind} marked keeps a short label on one line beside long text`, async () => {
      const box = await fixture<HTMLDivElement>(html`<div style="width: 290px; display: flex"><span>${text}</span>${draw('Rerun', true)}</div>`);
      await nextFrame();
      expect(lines(drawn(find(box)))).to.equal(oneLine);
      expect(box.scrollWidth).to.be.at.most(290);
    });

    it(`${kind} marked: two long ones share a row that doesn't wrap`, async () => {
      const box = await fixture<HTMLDivElement>(html`<div style="width: 290px; display: flex; gap: 8px">${draw(long, true)}${draw(long, true)}</div>`);
      await nextFrame();
      expect(box.scrollWidth).to.be.at.most(290);
    });

    it(`${kind} marked keeps its icon whole`, async () => {
      const icon = html`<svg width="16" height="16"></svg>`;
      const box = await fixture<HTMLDivElement>(html`<div style="width: 200px">${draw(html`${icon}${long}`, true)}</div>`);
      await nextFrame();
      expect(rect(box.querySelector('svg')!).width).to.equal(16);
    });
  }

  it('the documented opt-in fits long actions at 195 CSS px and keeps keyboard focus visible', async () => {
    await setViewport({ width: 195, height: 800 });
    try {
      const box = await fixture<HTMLDivElement>(html`<main class="ma-grid">
        <div class="ma-form-actions">
          <button class="ma-wrap">Rerun every failed job on this runner</button>
          <ma-button wrap>Rerun every failed job on this runner</ma-button>
          <button class="ma-wrap">Cancel</button>
        </div>
      </main>`);
      await nextFrame();
      expect(document.documentElement.scrollWidth).to.be.at.most(document.documentElement.clientWidth);
      const buttons = box.querySelectorAll('button, ma-button');
      for (const el of buttons) expect(drawn(el).scrollWidth).to.be.at.most(Math.ceil(rect(drawn(el)).width));
      expect(lines(buttons[0])).to.be.greaterThan(oneLine);
      expect(lines(drawn(buttons[1]))).to.be.greaterThan(oneLine);
      expect(lines(buttons[2])).to.equal(oneLine);
      /* Start before the actions, then use keyboard navigation rather than simulated focus. */
      const start = document.createElement('button'); start.textContent = 'Start';
      box.prepend(start); start.focus();
      try {
        for (const host of buttons) {
          await sendKeys({ press: 'Tab' });
          const target = drawn(host), style = getComputedStyle(target), bounds = rect(target);
          expect(target.matches(':focus-visible'), 'keyboard focus').to.be.true;
          expect(style.outlineStyle, 'visible outline').not.to.equal('none');
          expect(parseFloat(style.outlineWidth)).to.be.greaterThan(0);
          expect(bounds.left).to.be.at.least(0);
          expect(bounds.right).to.be.at.most(document.documentElement.clientWidth);
          expect(bounds.top).to.be.at.least(0);
          expect(bounds.bottom).to.be.at.most(window.innerHeight);
        }
      } finally { start.remove(); }
    } finally { await setViewport({ width: 800, height: 600 }); }
  });

  it('the property marks an ma-button as the attribute does', async () => {
    const el = await fixture<HTMLElement & { wrap: boolean; updateComplete: Promise<boolean> }>(html`<ma-button>${long}</ma-button>`);
    expect(el.wrap).to.be.false;
    el.wrap = true;
    await el.updateComplete;
    expect(el.hasAttribute('wrap')).to.be.true;
  });

  it('a filter, a row action and a link take nothing from the mark', async () => {
    const draw = (mark: string) => html`<div style="width: 120px">
      <button class="ma-filter ${mark}">${long}</button>
      <div class="ma-row-actions"><button class=${mark}>${long}</button></div>
      <button class="ma-link ${mark}">${long}</button></div>`;
    const sizes = async (mark: string) => [...(await fixture<HTMLDivElement>(draw(mark))).querySelectorAll('button')].map(b => [rect(b).width, rect(b).height]);
    /* the buttons' faces first: the first draw must not be measured in the stand-in font */
    await Promise.all(['500', '600'].map(w => document.fonts.load(`${w} 16px "IBM Plex Sans"`)));
    const plain = await sizes('');
    expect(await sizes('ma-wrap')).to.deep.equal(plain);
  });
});
