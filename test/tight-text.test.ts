import { expect, fixture, html, nextFrame } from '@open-wc/testing';
import { setViewport } from '@web/test-runner-commands';
import { onRhythm, halfBaselinePx } from './rhythm.js';
import '../src/elements/ma-row.js';

/* Wrapped lines in the small parts (facts, meta lines, list rows) are set closer than a full baseline,
   one and a half half-baselines (1.5 --ma-h), while a whole item still ends on a half-baseline and a
   wrapped item is separated from the next by more than its own lines. Everything here is measured:
   line boxes by Range, boxes by getBoundingClientRect. */

async function settle() {
  await Promise.all([...document.fonts].filter(f => f.family.includes('IBM Plex')).map(f => f.load()));
  await nextFrame(); await nextFrame();
}
/** text top of each line in an element, one per printed line (rects of one line may differ by a pixel) */
function lineTops(el: Element): number[] {
  const r = document.createRange(); r.selectNodeContents(el);
  const rects = [...r.getClientRects()].filter(x => x.width > .5 && x.height > .5).sort((a, b) => a.top - b.top);
  const tops: number[] = [];
  for (const x of rects) if (!tops.length || Math.abs(x.top - tops[tops.length - 1]) > 6) tops.push(x.top);
  return tops;
}
const pitch = (tops: number[]) => tops.slice(1).map((t, i) => t - tops[i]);
/** first text baseline from the element's box top, for a line at a time */
function baselineFromTop(el: Element): number {
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let text = walk.nextNode() as Text | null;
  while (text && !text.textContent!.trim()) text = walk.nextNode() as Text | null;
  const wrap = document.createElement('span'), probe = document.createElement('i');
  probe.style.cssText = 'display:inline-block;width:0;height:0';
  text!.replaceWith(wrap); wrap.append(probe, text!);
  return probe.getBoundingClientRect().bottom - el.getBoundingClientRect().top;
}
function lengthOf(el: Element, name: string): number {
  const p = document.createElement('div');
  p.style.cssText = `position:absolute;visibility:hidden;width:var(--${name})`;
  el.append(p); const w = p.getBoundingClientRect().width; p.remove();
  return w;
}
async function resize(width: number) {
  await setViewport({ width, height: 900 });
  await settle();
}

const facts = () => html`<dl class="ma-facts" id="facts">
  <dt>Branch</dt><dd id="f-plain">feature/a-rather-long-branch-name-that-keeps-going-for-checking-how-values-wrap-on-a-phone-and-in-a-sheet-and-then-some-more-words-to-be-sure-it-wraps-on-wide-screens-too</dd>
  <dt>Commit</dt><dd class="ma-exact" id="f-exact">4e1d0c3b2a19f8e7d6c5b4a39281706f5e4d3c2b9a0f1e2d3c4b5a69788796</dd>
  <dt>State</dt><dd id="f-chip"><span class="ma-chip ma-in-text" data-tone="problem" data-shape="triangle">Needs you</span> waiting for someone to take the run before it can start again and then some more words so it wraps on a wide screen too</dd>
  <dt>Job</dt><dd id="f-id"><code class="ma-id">job-9fx1c02e77a4d1b2c3d4e5f60718293a</code> waiting for review after it was queued on a busy runner and then some more words so it wraps on a wide screen too</dd>
  <dt>Took</dt><dd id="f-short">3 min 12 s</dd>
</dl>`;

const meta = () => html`
  <div class="ma-meta-line" id="meta-one"><span class="ma-chip" data-shape="circle">Passed</span><span>main</span><span>4 min ago</span></div>
  <div class="ma-meta-line" id="meta-wrap"><span>main</span><span id="meta-long">feature/a-rather-long-branch-name-that-keeps-going-for-checking-how-meta-lines-wrap-on-a-phone-and-on-a-wide-screen-and-then-some-more-words-so-it-wraps-at-every-width-tested-here</span><span>4 min ago</span></div>
  <div style="width:200px"><div class="ma-meta-line" id="meta-two"><span>Passed state</span><span>4 minutes ago</span></div></div>`;

const list = () => html`<ul class="ma-list" id="list">
  <li id="li1"><span class="ma-list-id">b-7k2q</span><span class="ma-list-name">Nightly build on main</span><span class="ma-list-end"><span class="ma-chip" data-tone="live" data-shape="ring">Running</span></span><span class="ma-list-sub"><span>scheduled</span><span>6 min</span><span>2 CPUs · 4 GB</span></span></li>
  <li data-tone="problem" id="li2"><span class="ma-list-id">b-9fx1</span><span class="ma-list-name">Release candidate, waiting for someone to approve publishing it to the package registry</span><span class="ma-list-end"><span class="ma-chip" data-tone="problem" data-shape="triangle">Needs you</span></span><span class="ma-list-sub"><span>manual</span><span>12 min</span><span>54 of 300 steps</span></span></li>
  <li id="li3"><span class="ma-list-id">k-41aa</span><span class="ma-list-name">Read-only key</span><span class="ma-list-end"><span>ends in 6 days</span></span><span class="ma-row-actions"><button>Renew</button><button>Revoke</button></span></li>
  <li id="li4"><span class="ma-list-id">k-03fe</span><span class="ma-list-name">Publishing key for releases</span><span class="ma-list-end"><span>ends in 20 hours</span></span><span class="ma-list-sub"><span>created by a long automation name that wraps around the line and keeps going and going and going and going and going so it wraps at every width tested here</span><span>20 hours</span></span><span class="ma-row-actions"><button>Renew</button><button>Revoke</button></span></li>
  <li id="li5"><span class="ma-list-id">b-2b0c</span><span class="ma-list-name">Docs site</span><span class="ma-list-end"><span class="ma-chip" data-shape="circle">Passed</span></span><span class="ma-list-sub"><span>on push</span><span>3 days ago</span></span></li>
</ul>`;

const facts8 = () => html`<dl class="ma-facts" id="facts8">
  <div id="p1"><dt>Branch</dt><dd>feature/a-long-branch-name-for-the-release-candidate</dd></div>
  <div id="p2"><dt>Commit</dt><dd class="ma-exact">4e1d0c3b2a19f8e7d6c5b4a39</dd></div>
  <div id="p3"><dt>State</dt><dd><span class="ma-chip ma-in-text" data-tone="problem" data-shape="triangle">Needs you</span> waiting for a runner</dd></div>
  <div id="p4"><dt>Job</dt><dd><code class="ma-id">job-9fx1c02e77a4d1</code> queued behind two others</dd></div>
  <div id="p5"><dt>Started by</dt><dd>a push to main from the release branch</dd></div>
  <div id="p6"><dt>Took</dt><dd>3 min 12 s, on ci-vm-2</dd></div>
  <div id="p7"><dt>Runner</dt><dd>the next free runner in the pool</dd></div>
  <div id="p8"><dt>Logs kept</dt><dd class="ma-exact">30 days</dd></div>
</dl>`;

describe('tight text in small parts', () => {
  afterEach(() => setViewport({ width: 800, height: 600 }));

  for (const width of [320, 390, 1280]) it(`facts: wrapped lines are tight inside and a gap separates items, at ${width}`, async () => {
    await resize(width);
    const f = await fixture<HTMLElement>(html`<main class="ma-grid"><section style="grid-column: 2 / -2">${facts()}</section></main>`);
    const h = halfBaselinePx();
    const q = (s: string) => f.querySelector(s)!;
    expect(onRhythm(q('#facts')).ok, `facts ${onRhythm(q('#facts')).units}`).to.be.true;
    for (const dd of f.querySelectorAll('dd')) expect(onRhythm(dd).ok, `${dd.id}: ${onRhythm(dd).units}`).to.be.true;

    const plain = lineTops(q('#f-plain'));
    expect(plain.length, 'the branch wraps').to.be.greaterThan(1);
    for (const p of pitch(plain)) expect(p, 'lines inside a fact').to.be.closeTo(h * 1.5, .75);
    const exact = lineTops(q('#f-exact'));
    const gap = exact[0] - plain[plain.length - 1];
    expect(gap, 'a gap between a wrapped fact and the next label').to.be.greaterThan(h * 1.5 + h * .4);

    const mixed = lineTops(q('#f-id'));
    expect(mixed.length, 'the mixed fact wraps').to.be.greaterThan(1);
    for (const p of pitch(mixed)) expect(p, 'lines inside a mixed-voice fact').to.be.closeTo(h * 1.5, .75);
    expect(getComputedStyle(q('#f-id code')).fontFamily).to.not.equal(getComputedStyle(q('#f-id')).fontFamily);
    expect(parseFloat(getComputedStyle(q('#f-id code')).fontSize)).to.be.closeTo(parseFloat(getComputedStyle(q('#f-id')).fontSize), .05);

    const chipped = lineTops(q('#f-chip'));
    expect(chipped.length, 'the chipped fact wraps').to.be.greaterThan(1);
    for (const p of pitch(chipped)) expect(p, 'lines inside a fact with a chip').to.be.closeTo(h * 1.5, .75);
    const chip = q('#f-chip .ma-chip')!;
    expect(getComputedStyle(chip, '::before').content).to.not.equal('none');
    expect(chip.getBoundingClientRect().height, 'chip in a fact is 1.5 half-baselines').to.be.closeTo(h * 1.5, .5);
    expect(getComputedStyle(chip).backgroundColor).to.not.equal('rgba(0, 0, 0, 0)');

    expect(q('#f-short').getBoundingClientRect().height, 'a one-line fact is unchanged: two half-baselines').to.be.closeTo(h * 2, .5);
    expect(baselineFromTop(q('#f-short')), 'a fact keeps its first baseline where main had it').to.be.closeTo(width === 1280 ? 21 : 18, .75);
  });

  for (const width of [320, 390, 1280]) it(`meta lines: wrapped lines are tight inside and one row stays two half-baselines, at ${width}`, async () => {
    await resize(width);
    const f = await fixture<HTMLElement>(html`<main class="ma-grid"><section style="grid-column: 2 / -2">${meta()}</section></main>`);
    const h = halfBaselinePx();
    const one = f.querySelector('#meta-one')!, wrapLine = f.querySelector('#meta-wrap')!, long = f.querySelector('#meta-long')!;
    expect(one.getBoundingClientRect().height, 'a one-row meta line').to.be.closeTo(h * 2, .5);
    expect(one.querySelector('.ma-chip')!.getBoundingClientRect().height, 'a chip in a meta line is 1.5 half-baselines tall').to.be.closeTo(h * 1.5, .5);
    expect(onRhythm(wrapLine).ok, `wrapped meta ${onRhythm(wrapLine).units}`).to.be.true;
    expect(wrapLine.getBoundingClientRect().height, 'a wrapped meta line is taller than one row').to.be.greaterThan(h * 2 + .5);
    const lines = lineTops(long);
    expect(lines.length, 'the long meta span wraps').to.be.greaterThan(1);
    for (const p of pitch(lines)) expect(p, 'lines inside a meta item').to.be.closeTo(h * 1.5, .75);
    expect(baselineFromTop(wrapLine), 'a meta line keeps its first baseline where main had it').to.be.closeTo(width === 1280 ? 20 : 17, .75);
    /* the chip and the time after the span are on the meta line's columns: the first after it sits below the last line */
    const time = [...wrapLine.children].at(-1)!;
    const timeTop = lineTops(time)[0];
    expect(timeTop - lines[lines.length - 1], 'a gap after a wrapped meta item').to.be.greaterThan(h * 1.5 + h * .4);
    expect(f.querySelector('#meta-two')!.getBoundingClientRect().height, 'two rows of a meta line').to.be.closeTo(h * 4, .5);
  });

  it('a meta line keeps its trailing gap after two and four wrapped lines of one span', async () => {
    await resize(390);
    const long = 'feature/a-rather-long-branch-name-for-checking-wrap-on-a-narrow-box';
    const f = await fixture<HTMLElement>(html`<div>
      <div style="width:300px">
        <div class="ma-meta-line" id="meta-even2"><span id="m2-long">${long}</span></div>
        <div class="ma-meta-line" id="meta-even2-next"><span>next</span></div>
      </div>
      <div style="width:160px">
        <div class="ma-meta-line" id="meta-even4"><span id="m4-long">${long}</span></div>
        <div class="ma-meta-line" id="meta-even4-next"><span>next</span></div>
      </div>
    </div>`);
    const h = halfBaselinePx();
    for (const [n, id, units] of [[2, 'even2', 4], [4, 'even4', 7]] as const) {
      const meta = f.querySelector(`#meta-${id}`)!;
      const lines = lineTops(f.querySelector(`#m${n}-long`)!);
      expect(lines.length, `span wraps to ${n} lines`).to.equal(n);
      expect(meta.getBoundingClientRect().height, `${n}-line meta rounds up to ${units}h`).to.be.closeTo(h * units, .5);
      expect(onRhythm(meta).ok, `even meta ${onRhythm(meta).units}`).to.be.true;
      const nextTop = lineTops(f.querySelector(`#meta-${id}-next span`)!)[0];
      expect(nextTop - lines[lines.length - 1], `gap after a ${n}-line meta item is larger than inside`).to.be.greaterThan(h * 1.5 + h * .4);
    }
  });

  for (const width of [320, 390, 1280]) it(`list rows: wrapped names and facts are tight, one-line rows keep their height, at ${width}`, async () => {
    await resize(width);
    const f = await fixture<HTMLElement>(html`<main class="ma-grid"><section class="ma-sub" style="grid-column: 2 / -2">${list()}</section></main>`);
    const h = halfBaselinePx();
    const q = (s: string) => f.querySelector(s)!;
    const li2 = q('#li2');
    const name = q('#li2 .ma-list-name'), sub = q('#li2 .ma-list-sub');
    expect(onRhythm(li2).ok, `li2 ${onRhythm(li2).units}`).to.be.true;
    expect(onRhythm(name).ok, `name ${onRhythm(name).units}`).to.be.true;
    const nameLines = lineTops(name);
    expect(nameLines.length, 'the name wraps').to.be.greaterThan(1);
    for (const p of pitch(nameLines)) expect(p, 'lines inside a list name').to.be.closeTo(h * 1.5, .75);
    const subTop = lineTops(sub)[0];
    expect(subTop - nameLines[nameLines.length - 1], 'a gap between a name and its facts').to.be.greaterThan(h * 1.5 + h * .4);

    const longSub = q('#li4 .ma-list-sub > span:first-child');
    const subLines = lineTops(longSub);
    expect(subLines.length, 'the facts wrap').to.be.greaterThan(1);
    for (const p of pitch(subLines)) expect(p, 'lines inside list facts').to.be.closeTo(h * 1.5, .75);
    expect(onRhythm(q('#li4 .ma-list-sub')).ok, `facts ${onRhythm(q('#li4 .ma-list-sub')).units}`).to.be.true;

    const expected = width === 1280 ? 6 : 8;
    const expectedActions = width === 1280 ? 7 : 8;
    expect(q('#li1').getBoundingClientRect().height, 'a one-line row with facts').to.be.closeTo(h * expected, .75);
    expect(q('#li3').getBoundingClientRect().height, 'a one-line row with actions').to.be.closeTo(h * expectedActions, .75);
    for (const b of q('#li3').querySelectorAll('button')) expect(b.getBoundingClientRect().height, 'row action is chip height').to.be.closeTo(h * 2, .5);
  });

  it('row actions keep their touch target height when compact text is on', async () => {
    await resize(390);
    const f = await fixture<HTMLElement>(html`<main class="ma-grid"><section class="ma-sub" style="grid-column: 2 / -2; --ma-chip: calc(var(--ma-h) * 4)">${list()}</section></main>`);
    const h = halfBaselinePx();
    for (const b of f.querySelectorAll('#li3 button')) expect(b.getBoundingClientRect().height, 'coarse row action').to.be.closeTo(h * 4, .5);
    expect(onRhythm(f.querySelector('#li3')!).ok).to.be.true;
  });

  it('a list lines up with <ma-row> on wide screens', async () => {
    await resize(1280);
    const f = await fixture<HTMLElement>(html`<main class="ma-grid"><section class="ma-sub" style="grid-column: 2 / -2">
      ${list()}
      <ma-row state="passed"><span slot="id">#5525</span><span class="name">deploy</span><span slot="end">12s</span></ma-row>
    </section></main>`);
    await f.querySelector('ma-row')!.updateComplete;
    const row = f.querySelector('ma-row')!;
    const rowName = row.shadowRoot!.querySelector('.name')!.getBoundingClientRect();
    const listName = f.querySelector('#li1 .ma-list-name')!.getBoundingClientRect();
    expect(listName.left, 'name starts at the reading edge').to.be.closeTo(rowName.left, .75);
    expect(f.querySelector('.ma-list-end')!.getBoundingClientRect().right, 'end at the row end').to.be.closeTo(row.shadowRoot!.querySelector('.end')!.getBoundingClientRect().right, .75);
  });

  it('a chip alone in a fact keeps the fact one line baseline tall', async () => {
    for (const width of [320, 390, 1280]) {
      await resize(width);
      const f = await fixture<HTMLElement>(html`<main class="ma-grid"><section style="grid-column: 2 / -2"><dl class="ma-facts"><dt>State</dt><dd><span class="ma-chip ma-in-text" data-tone="problem" data-shape="triangle">Needs you</span></dd></dl></section></main>`);
      const h = halfBaselinePx();
      const dd = f.querySelector('dd')!;
      expect(dd.getBoundingClientRect().height, `chip fact at ${width} is ${(dd.getBoundingClientRect().height / h).toFixed(2)}h`).to.be.closeTo(h * 2, .5);
      expect(onRhythm(f.querySelector('dl')!).ok).to.be.true;
      f.remove();
    }
  });

  it('wraps a long chip inside compact facts at 195px, including a toned card, and keeps it one line at 320px', async () => {
    const card = (tone?: string) => html`<main class="ma-grid"><div style="grid-column: 2 / -2"><article class="ma-card" data-tone=${tone}><dl class="ma-facts">
      <div><dt>State</dt><dd id="state"><span class="ma-chip ma-in-text" data-tone="problem" data-shape="triangle">Needs a runner</span> while the queue stays busy for a few more minutes</dd></div>
      <div><dt>Started by</dt><dd>a push to main</dd></div>
    </dl></article></div></main>`;
    const ink = (chip: Element) => {
      const walk = document.createTreeWalker(chip, NodeFilter.SHOW_TEXT), out: DOMRect[] = [];
      for (let t = walk.nextNode() as Text | null; t; t = walk.nextNode() as Text | null) {
        for (let i = 0; i < t.length; i++) {
          const r = document.createRange(); r.setStart(t, i); r.setEnd(t, i + 1);
          const box = r.getBoundingClientRect(); if (box.width > .1 && box.height > .1) out.push(box);
        }
      }
      return out;
    };
    await resize(195);
    for (const [name, tone] of [['untinted', undefined], ['toned', 'problem']] as const) {
      const f = await fixture<HTMLElement>(card(tone));
      const dd = f.querySelector('#state')!, chip = dd.querySelector('.ma-chip')!;
      const cr = chip.getBoundingClientRect(), dr = dd.getBoundingClientRect();
      expect(cr.right, `${name}: the chip stays inside the value cell`).to.be.at.most(dr.right + .5);
      expect(chip.scrollWidth, `${name}: the chip paints no horizontal overflow`).to.be.at.most(chip.clientWidth + 1);
      const rects = ink(chip);
      expect(rects.length, `${name}: the chip has label ink`).to.be.greaterThan(0);
      for (const r of rects) {
        expect(r.left, `${name}: label ink starts inside the chip`).to.be.at.least(cr.left - .5);
        expect(r.right, `${name}: label ink ends inside the chip`).to.be.at.most(cr.right + .5);
      }
      expect(lineTops(chip).length, `${name}: the chip label wraps inside the cell`).to.be.greaterThan(1);
      expect(document.documentElement.scrollWidth, `${name}: no sideways page scroll at 195px`).to.be.at.most(195);
      f.remove();
    }
    await resize(320);
    const h = halfBaselinePx();
    for (const [name, tone] of [['untinted', undefined], ['toned', 'problem']] as const) {
      const f = await fixture<HTMLElement>(card(tone));
      const chip = f.querySelector('#state .ma-chip')!;
      expect(chip.getBoundingClientRect().height, `${name}: one-line chip height at 320px`).to.be.closeTo(h * 1.5, .5);
      expect(lineTops(chip).length, `${name}: one line at 320px`).to.equal(1);
      f.remove();
    }
    expect(document.documentElement.scrollWidth, 'no sideways page scroll at 320px').to.be.at.most(320);
  });

  it('leaves nested meta lines and rows inside facts values alone, and keeps two-column facts', async () => {
    const nested = await fixture<HTMLElement>(html`<main class="ma-grid"><div style="grid-column: 2 / -2"><article class="ma-card"><dl class="ma-facts">
      <div><dt>State</dt><dd><p class="ma-meta-line" id="meta"><span class="ma-chip" data-tone="problem" data-shape="triangle">Failed</span> build</p></dd></div>
      <div><dt>Row</dt><dd><ul class="ma-list" id="list"><li><span class="ma-list-name">Nested row</span><span class="ma-list-end"><span class="ma-chip" id="row-chip" data-tone="problem" data-shape="triangle">Needs you</span></span></li></ul></dd></div>
    </dl></article></div></main>`);
    for (const width of [320, 390, 1280]) {
      await resize(width);
      const h = halfBaselinePx();
      for (const sel of ['#meta .ma-chip', '#row-chip']) {
        const chip = nested.querySelector(sel)!;
        expect(getComputedStyle(chip).whiteSpace, `${sel} keeps its nowrap chip`).to.equal('nowrap');
        expect(chip.getBoundingClientRect().height, `${sel} keeps its one-line height at ${width}`).to.be.closeTo(h * 1.5, .5);
      }
    }
    nested.remove();

    const two = await fixture<HTMLElement>(html`<main class="ma-grid"><div style="grid-column: 2 / -2"><dl class="ma-facts" id="two" style="--ma-facts-columns: 2">
      <div><dt>State</dt><dd id="two-dd"><span class="ma-chip ma-in-text" data-tone="problem" data-shape="triangle">Needs a runner</span> while the queue stays busy</dd></div>
      <div><dt>Branch</dt><dd>feature/a-rather-long-branch-name</dd></div>
      <div><dt>Commit</dt><dd class="ma-exact">9f2c41ab</dd></div>
      <div><dt>Took</dt><dd>3 min 12 s</dd></div>
    </dl></div></main>`);
    for (const width of [390, 1280]) {
      await resize(width);
      const dl = two.querySelector('#two')!, dd = two.querySelector('#two-dd')!, chip = dd.querySelector('.ma-chip')!;
      expect(getComputedStyle(dl).gridTemplateColumns.split(' ').length, `two columns at ${width}`).to.equal(4);
      expect(chip.getBoundingClientRect().right, `chip inside cell at ${width}`).to.be.at.most(dd.getBoundingClientRect().right + .5);
      expect(chip.scrollWidth, `chip internal width at ${width}`).to.be.at.most(chip.clientWidth + 1);
    }
  });

  describe('facts in two columns', () => {
    const factsFor = (pairs: [string, string][]) => pairs.map(([label, value]) => html`<div><dt>${label}</dt><dd>${value}</dd></div>`);
    const flatFor = (pairs: [string, string][]) => pairs.map(([label, value]) => html`<dt>${label}</dt><dd>${value}</dd>`);
    const pairs: [string, string][] = [['Branch', 'feature/release'], ['Commit', '4e1d0c3b2a19'], ['Took', '3 min 12 s'], ['Runner', 'the next free one']];

    it('div pairs stay in one column unless the app sets --ma-facts-columns', async () => {
      const f = await fixture<HTMLElement>(html`<main class="ma-grid"><section style="grid-column: 2 / -2">${facts8()}</section></main>`);
      const dl = f.querySelector('#facts8') as HTMLElement;
      const columns = () => getComputedStyle(dl).gridTemplateColumns.split(' ').length;
      const tops = () => [...dl.querySelectorAll(':scope > div')].map(d => d.getBoundingClientRect().top);
      const lefts = () => [...dl.querySelectorAll(':scope > div')].map(d => d.getBoundingClientRect().left);
      for (const width of [320, 390, 895, 896, 1280]) {
        await resize(width);
        expect(columns(), `one pair column without the token at ${width}`).to.equal(2);
        const t = tops();
        expect(t[1], `pair 2 below pair 1 at ${width}`).to.be.greaterThan(t[0] + halfBaselinePx());
        expect(lefts()[1], `pair 2 at the same left at ${width}`).to.be.closeTo(lefts()[0], .75);
        expect(onRhythm(dl).ok, `facts8 at ${width}: ${onRhythm(dl).units}`).to.be.true;
      }
      await resize(1280);
      dl.style.setProperty('--ma-facts-columns', '2');
      await settle();
      expect(columns(), 'two columns at 1280 when the app asks').to.equal(4);
      expect(tops()[1], 'pair 2 beside pair 1').to.be.closeTo(tops()[0], .75);
      const [p1, p2] = ['#p1', '#p2'].map(s => f.querySelector(s)!);
      const gap = lineRect(p2.querySelector('dt')!).left - p1.querySelector('dd')!.getBoundingClientRect().right;
      expect(gap, 'clear gap between fact pairs').to.be.closeTo(lengthOf(dl, 'ma-r4'), .75);
      const labelGap = p1.querySelector('dd')!.getBoundingClientRect().left - p1.querySelector('dt')!.getBoundingClientRect().right;
      expect(labelGap, 'label sits one step from its value').to.be.closeTo(lengthOf(dl, 'ma-r3'), 1);
      for (const dd of dl.querySelectorAll('dd')) expect(onRhythm(dd).ok, `${dd.textContent}: ${onRhythm(dd).units}`).to.be.true;
      expect(onRhythm(dl).ok, `facts8 two columns: ${onRhythm(dl).units}`).to.be.true;
      dl.style.setProperty('--ma-facts-columns', '1');
      await settle();
      expect(columns(), 'one column at 1280 when the app forces it').to.equal(2);
      expect(tops()[1]).to.be.greaterThan(tops()[0] + halfBaselinePx());
    });

    it('an app may set two columns on a phone where its container fits', async () => {
      const f = await fixture<HTMLElement>(html`<main class="ma-grid"><section style="grid-column: 2 / -2">${facts8()}</section></main>`);
      const dl = f.querySelector('#facts8') as HTMLElement;
      const columns = () => getComputedStyle(dl).gridTemplateColumns.split(' ').length;
      await resize(390);
      expect(columns()).to.equal(2);
      dl.style.setProperty('--ma-facts-columns', '2');
      await settle();
      expect(columns(), 'two columns on a phone when asked').to.equal(4);
      const pairs = [...dl.querySelectorAll(':scope > div')];
      expect(pairs[1].getBoundingClientRect().top).to.be.closeTo(pairs[0].getBoundingClientRect().top, .75);
      expect(onRhythm(dl).ok).to.be.true;
    });

    it('div pairs without the token look like a flat dl at 1280 and in a sheet', async () => {
      await resize(1280);
      const f = await fixture<HTMLElement>(html`<main class="ma-grid"><section style="grid-column: 2 / -2">
        <dl class="ma-facts" id="wrapped">${factsFor(pairs)}</dl>
        <dl class="ma-facts" id="flat">${flatFor(pairs)}</dl>
      </section></main>`);
      const wrapped = f.querySelector<HTMLElement>('#wrapped')!;
      const flat = f.querySelector<HTMLElement>('#flat')!;
      const oneColumn = (dl: HTMLElement) => getComputedStyle(dl).gridTemplateColumns.split(' ').length === 2;
      expect(oneColumn(wrapped), 'wrapped facts one column at 1280 without the token').to.be.true;
      expect(oneColumn(flat), 'flat facts one column').to.be.true;
      expect(onRhythm(wrapped).ok).to.be.true;
      expect(wrapped.getBoundingClientRect().height).to.be.closeTo(flat.getBoundingClientRect().height, .75);
      for (const tag of ['dt', 'dd']) {
        const a = wrapped.querySelectorAll(tag), b = flat.querySelectorAll(tag);
        for (let i = 0; i < a.length; i++) {
          const ra = a[i].getBoundingClientRect(), rb = b[i].getBoundingClientRect();
          expect([ra.left, ra.top - wrapped.getBoundingClientRect().top, ra.width, ra.height], `${tag} ${i} matches flat`).to.deep.equal([rb.left, rb.top - flat.getBoundingClientRect().top, rb.width, rb.height]);
        }
        expect(getComputedStyle(a[0]).font, `${tag} font matches flat`).to.equal(getComputedStyle(b[0]).font);
        expect(getComputedStyle(a[0]).lineHeight, `${tag} line height matches flat`).to.equal(getComputedStyle(b[0]).lineHeight);
      }

      const d = await fixture<HTMLDialogElement>(html`<dialog class="ma-sheet" aria-labelledby="sheet-test-title">
        <header><h2 id="sheet-test-title">Rerun 4811</h2></header>
        <div class="ma-sheet-body">
          <dl class="ma-facts" id="sheet-wrapped">${factsFor(pairs)}</dl>
          <dl class="ma-facts" id="sheet-flat">${flatFor(pairs)}</dl>
        </div>
      </dialog>`);
      d.showModal();
      await settle();
      try {
        expect(Math.round(d.getBoundingClientRect().width), 'sheet is 480px wide at 1280').to.equal(480);
        const sw = d.querySelector<HTMLElement>('#sheet-wrapped')!, sf = d.querySelector<HTMLElement>('#sheet-flat')!;
        expect(oneColumn(sw), 'wrapped facts one column in a 480px sheet without the token').to.be.true;
        expect(oneColumn(sf), 'flat facts one column in a sheet').to.be.true;
        expect(sw.querySelectorAll(':scope > div')[1].getBoundingClientRect().top, 'pairs stack in the sheet').to.be.greaterThan(sw.querySelectorAll(':scope > div')[0].getBoundingClientRect().top + halfBaselinePx());
        expect(sw.getBoundingClientRect().height).to.be.closeTo(sf.getBoundingClientRect().height, .75);
        for (const tag of ['dt', 'dd']) {
          const a = sw.querySelectorAll(tag), b = sf.querySelectorAll(tag);
          for (let i = 0; i < a.length; i++) {
            const ra = a[i].getBoundingClientRect(), rb = b[i].getBoundingClientRect();
            expect([ra.top - sw.getBoundingClientRect().top, ra.width, ra.height], `sheet ${tag} ${i} matches flat`).to.deep.equal([rb.top - sf.getBoundingClientRect().top, rb.width, rb.height]);
          }
        }
      } finally { d.close(); }
    });

    it('flat markup and a mix of direct and wrapped facts stay one column', async () => {
      await resize(1280);
      const f = await fixture<HTMLElement>(html`<main class="ma-grid"><section style="grid-column: 2 / -2">
        <dl class="ma-facts" id="flat"><dt>Branch</dt><dd>main</dd><dt>Commit</dt><dd class="ma-exact">4e1d0c3</dd></dl>
        <dl class="ma-facts" id="mixed"><div><dt>Branch</dt><dd>feature/release</dd></div><dt>Took</dt><dd>3 min</dd></dl>
      </section></main>`);
      for (const id of ['#flat', '#mixed']) {
        const dl = f.querySelector(id)!;
        expect(getComputedStyle(dl).gridTemplateColumns.split(' ').length, `${id} one column`).to.equal(2);
        expect(onRhythm(dl).ok, id).to.be.true;
      }
      expect(getComputedStyle(f.querySelector('#mixed > div')!).display).to.equal('contents');
    });
  });

  describe('without calc-size() rounding (fallback)', () => {
    const noRounding = () => {
      const style = document.createElement('style');
      style.textContent = ':where(.ma-meta-line), :where(dl.ma-facts) :where(dd), :where(.ma-list-name), :where(.ma-list-sub), :where(.ma-list-end) { height: auto !important; }';
      document.head.append(style);
      return () => style.remove();
    };

    for (const width of [320, 390, 1280]) it(`tight lines, one-line items at 2h and a larger gap after a wrapped item, at ${width}`, async () => {
      await resize(width);
      const done = noRounding();
      try {
        const f = await fixture<HTMLElement>(html`<main class="ma-grid">
          <section style="grid-column: 2 / -2">
            ${facts()}
            <div class="ma-meta-line" id="m-one"><span>main</span><span>4 min ago</span></div>
            <div class="ma-meta-line" id="m-chip-one"><span class="ma-chip" data-shape="circle">Passed</span><span>main</span><span>4 min ago</span></div>
            <div class="ma-meta-line" id="m-wrap"><span id="m-long">feature/a-rather-long-branch-name-that-keeps-going-for-checking-how-meta-lines-wrap-on-a-phone-and-on-a-wide-screen-and-then-some-more-words-so-it-wraps-at-every-width-tested-here</span><span>4 min ago</span></div>
          </section>
          <section class="ma-sub" style="grid-column: 2 / -2">${list()}</section>
        </main>`);
        const h = halfBaselinePx();
        const q = (sel: string) => f.querySelector(sel)!;

        expect(q('#f-short').getBoundingClientRect().height, 'one-line fact stays 2h').to.be.closeTo(h * 2, .75);
        const plain = lineTops(q('#f-plain'));
        expect(plain.length, 'the branch wraps').to.be.greaterThan(1);
        for (const p of pitch(plain)) expect(p, 'lines inside a fact').to.be.closeTo(h * 1.5, .75);
        expect(q('#f-plain').getBoundingClientRect().height, 'wrapped fact is n*1.5 + 0.5 half-baselines').to.be.closeTo((plain.length * 1.5 + .5) * h, .75);
        expect(lineTops(q('#f-exact'))[0] - plain[plain.length - 1], 'gap after a wrapped fact is larger than inside').to.be.greaterThan(h * 1.5 + h * .4);

        expect(q('#m-one').getBoundingClientRect().height, 'one-line meta stays 2h').to.be.closeTo(h * 2, .75);
        expect(q('#m-chip-one').getBoundingClientRect().height, 'one-line meta with a chip stays 2h').to.be.closeTo(h * 2, .75);
        expect(q('#m-chip-one .ma-chip').getBoundingClientRect().height, 'chip in a meta line is 1.5 half-baselines').to.be.closeTo(h * 1.5, .5);
        const mlines = lineTops(q('#m-long'));
        expect(mlines.length, 'the meta span wraps').to.be.greaterThan(1);
        for (const p of pitch(mlines)) expect(p, 'lines inside a meta item').to.be.closeTo(h * 1.5, .75);
        const mtime = [...q('#m-wrap').children].at(-1)!;
        expect(lineTops(mtime)[0] - mlines[mlines.length - 1], 'gap after a wrapped meta item is larger than inside').to.be.greaterThan(h * 1.5 + h * .4);

        const expected = width === 1280 ? 6 : 8;
        const expectedActions = width === 1280 ? 7 : 8;
        expect(q('#li1').getBoundingClientRect().height, 'one-line list row stays its height').to.be.closeTo(h * expected, .75);
        expect(q('#li3').getBoundingClientRect().height, 'one-line list row with actions stays its height').to.be.closeTo(h * expectedActions, .75);
        const nameLines = lineTops(q('#li2 .ma-list-name'));
        expect(nameLines.length, 'the list name wraps').to.be.greaterThan(1);
        for (const p of pitch(nameLines)) expect(p, 'lines inside a list name').to.be.closeTo(h * 1.5, .75);
        expect(q('#li2 .ma-list-name').getBoundingClientRect().height, 'wrapped name is n*1.5 + 0.5 half-baselines').to.be.closeTo((nameLines.length * 1.5 + .5) * h, .75);
        const subTop = lineTops(q('#li2 .ma-list-sub'))[0];
        expect(subTop - nameLines[nameLines.length - 1], 'gap between a name and its facts is larger than inside').to.be.greaterThan(h * 1.5 + h * .4);
        const longSub = lineTops(q('#li4 .ma-list-sub > span:first-child'));
        expect(longSub.length, 'list facts wrap').to.be.greaterThan(1);
        for (const p of pitch(longSub)) expect(p, 'lines inside list facts').to.be.closeTo(h * 1.5, .75);
      } finally { done(); }
    });
  });
});

/** the first printed rect of an element's first text line */
function lineRect(el: Element) {
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let t = w.nextNode() as Text | null;
  while (t && !t.textContent!.trim()) t = w.nextNode() as Text | null;
  const r = document.createRange(); r.selectNodeContents(t!);
  const rect = [...r.getClientRects()].find(x => x.width > .5 && x.height > .5)!;
  return { left: rect.left, right: rect.right, top: rect.top };
}
