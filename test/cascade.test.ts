import { fixture, html, expect } from '@open-wc/testing';
import { sendMouse, resetMouse } from '@web/test-runner-commands';
import '../src/elements/ma-row.js';

/* a colour token as the browser resolves it, through a probe */
async function colour(name: string) {
  const p = await fixture(html`<i style="color: var(${name})"></i>`);
  return getComputedStyle(p).color;
}

describe('where ma\'s own rules meet', () => {
  afterEach(() => resetMouse());

  it('a toned banner keeps its coloured stripe as well as its rule below', async () => {
    const a = await colour('--ma-a-text'), rule = await colour('--ma-rule');
    const b = await fixture(html`<div class="ma-banner" data-tone="problem">Stale</div>`);
    const shadow = getComputedStyle(b).boxShadow;
    expect(shadow).to.contain(a);
    expect(shadow).to.contain(rule);
  });
  it('an untoned banner is ruled below, with no stripe; a callout keeps its stripe', async () => {
    const rule = await colour('--ma-rule'), fg2 = await colour('--ma-fg-2');
    const b = await fixture(html`<div class="ma-banner">Offline</div>`);
    expect(getComputedStyle(b).boxShadow).to.contain(rule);
    expect(getComputedStyle(b).boxShadow).to.not.contain(fg2);
    const c = await fixture(html`<div class="ma-callout">Rerun it</div>`);
    expect(getComputedStyle(c).boxShadow).to.contain(fg2);
  });
  it('a button that looks like a link takes no fill under the pointer', async () => {
    const b = await fixture<HTMLButtonElement>(html`<button class="ma-link">Show all</button>`);
    const r = b.getBoundingClientRect();
    await sendMouse({ type: 'move', position: [Math.round(r.left + r.width / 2), Math.round(r.top + r.height / 2)] });
    expect(b.matches(':hover')).to.be.true;
    b.getAnimations().forEach(a => a.finish());   /* the fill's transition, run to its end */
    expect(getComputedStyle(b).backgroundColor).to.equal('rgba(0, 0, 0, 0)');
  });
  it('reset and image inputs are not styled as text inputs', async () => {
    const f = await fixture(html`<div><input type="text"><input type="reset"><input type="image" alt="Go"></div>`);
    const [text, reset, image] = [...f.children].map(e => getComputedStyle(e).boxShadow);
    expect(text).to.not.equal('none');
    expect(reset).to.equal('none');
    expect(image).to.equal('none');
  });
  it('hidden hides a part, a subgrid and a component, though each sets its own display', async () => {
    const f = await fixture(html`<div class="ma-grid"><div class="ma-sub" hidden></div><span class="ma-chip" hidden>x</span><ma-row hidden>r</ma-row><div hidden="until-found">found</div></div>`);
    const [sub, chip, row, found] = f.children;
    for (const el of [sub, chip, row]) expect(getComputedStyle(el).display, el.outerHTML).to.equal('none');
    expect(getComputedStyle(found).display).to.not.equal('none');
  });
  it('text sizes follow a local ratio under .ma-scale, as the steps do', async () => {
    const root = parseFloat(getComputedStyle(await fixture(html`<p style="font-size: var(--ma-size-lede)">x</p>`)).fontSize);
    const s = await fixture(html`<div class="ma-scale" style="--ma-ratio: 1.25"><p style="font-size: var(--ma-size-lede)">x</p></div>`);
    const local = parseFloat(getComputedStyle(s.firstElementChild!).fontSize);
    const unit = parseFloat(getComputedStyle(document.documentElement).fontSize);
    expect(local).to.be.closeTo(unit * 1.25 ** .5, .1);
    expect(local).to.be.below(root);
  });
});
