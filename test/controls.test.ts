import { fixture, html, expect } from '@open-wc/testing';
import { sendMouse, resetMouse, sendKeys, executeServerCommand } from '@web/test-runner-commands';
import { onRhythm, halfBaselinePx } from './rhythm.js';

const units = (el: Element) => Math.round(onRhythm(el).units);

describe('native controls on the baseline', () => {
  it('buttons, inputs and selects are --ma-control half-baselines', async () => {
    const f = await fixture(html`<div><button>Rerun</button><input type="text" value="x"><input type="search"><select><option>a</option></select><button class="ma-quiet">Cancel</button></div>`);
    for (const el of f.children) expect(units(el), el.outerHTML).to.equal(3);
  });
  it('and four for a finger', async () => {
    const f = await fixture(html`<div style="--ma-control:4"><button>Rerun</button><input><select><option>a</option></select></div>`);
    for (const el of f.children) expect(units(el)).to.equal(4);
  });
  it('a label and its control sit on whole half-baselines', async () => {
    const l = await fixture(html`<label class="ma-label">Name<input></label>`);
    expect(onRhythm(l).ok).to.be.true;
    expect(units(l)).to.equal(5);
  });
  it('textareas keep their lines on the baseline', async () => {
    const t = await fixture(html`<textarea rows="6">a</textarea>`);
    const h = halfBaselinePx();
    expect(onRhythm(t).ok).to.be.true;
    expect(parseFloat(getComputedStyle(t).lineHeight)).to.be.closeTo(h * 2, .05); // subpixel rounding
  });
  it('checkbox and radio lines are a control tall, with the words as the target', async () => {
    const f = await fixture(html`<div><label><input type="checkbox"> Select</label><label><input type="radio" name="r"> Once</label></div>`);
    for (const l of f.children) expect(units(l)).to.equal(3);
  });
  it('a checked checkbox draws its mark; a checked radio card is outlined', async () => {
    const f = await fixture(html`<div><input type="checkbox" checked><label class="ma-choice"><input type="radio" name="s" checked><span>Rerun the failed jobs</span><small>Passed jobs are kept</small></label></div>`);
    expect(getComputedStyle(f.querySelector('input[type=checkbox]')!, '::before').content).to.not.equal('none');
    expect(getComputedStyle(f.querySelector('.ma-choice')!).boxShadow).to.contain('1.5px');
    expect(onRhythm(f.querySelector('.ma-choice')!).ok).to.be.true;
  });
  it('refused controls are marked by aria-invalid, and stay native', async () => {
    const form = await fixture(html`<form><input name="b" aria-invalid="true" required></form>`);
    const i = form.querySelector('input')!;
    expect(getComputedStyle(i).boxShadow).to.match(/1\.5px/);
    expect(i.checkValidity()).to.be.false;
  });
  for (const theme of ['light', 'dark']) for (const pair of ['a', 'b']) for (const variant of ['', 'ma-quiet', 'ma-link']) {
    it(`disabled link ${variant || 'filled'} keeps its resting fill on hover in ${theme} ${pair}`, async () => {
      document.documentElement.dataset.maPair = pair;
      const f = await fixture(html`<div class=${'ma-' + theme}><a href="#" class=${'ma-btn ' + variant} aria-disabled="true">Disabled</a></div>`);
      const a = f.querySelector('a')!;
      try {
        await resetMouse(); const rest = getComputedStyle(a).backgroundColor;
        const r = a.getBoundingClientRect(); await sendMouse({ type: 'move', position: [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)] });
        document.getAnimations().forEach(anim => anim.finish());
        expect(a.matches(':hover')).to.be.true;
        expect(getComputedStyle(a).backgroundColor).to.equal(rest);
        await sendKeys({ press: 'Tab' }); a.focus(); expect(document.activeElement === a).to.be.true;
        await executeServerCommand('forced-colors', 'active');
        expect(getComputedStyle(a).outlineStyle).not.to.equal('none');
      } finally {
        await executeServerCommand('forced-colors', 'none'); await resetMouse(); delete document.documentElement.dataset.maPair;
      }
    });
  }
  it('enabled link still changes on hover while a native disabled button does not', async () => {
    const f = await fixture(html`<div><a href="#" class="ma-btn">Enabled</a><button disabled>Disabled</button></div>`);
    const a = f.querySelector('a')!, b = f.querySelector('button')!;
    const hover = async (el: Element) => {
      const r = el.getBoundingClientRect(); await sendMouse({ type: 'move', position: [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)] });
      document.getAnimations().forEach(anim => anim.finish());
      return getComputedStyle(el).backgroundColor;
    };
    try {
      await resetMouse(); const linkRest = getComputedStyle(a).backgroundColor, buttonRest = getComputedStyle(b).backgroundColor;
      expect(await hover(a)).not.to.equal(linkRest);
      expect(await hover(b)).to.equal(buttonRest);
    } finally { await resetMouse(); }
  });
  it('an app rule wins over ma without !important (layers, zero specificity)', async () => {
    const st = document.createElement('style'); st.textContent = 'button.app { background: rgb(1, 2, 3); }'; document.head.append(st);
    const b = await fixture(html`<button class="app">x</button>`);
    expect(getComputedStyle(b).backgroundColor).to.equal('rgb(1, 2, 3)');
    st.remove();
  });
});
