import { expect, fixture, html, nextFrame } from '@open-wc/testing';
import { setViewport } from '@web/test-runner-commands';
import { nothing } from 'lit';
import '../src/elements/ma-row.js';
import '../src/elements/ma-button.js';
import { onRhythm, halfBaselinePx } from './rhythm.js';

/* The list row's parts keep clear gaps from the header and from each other, a wrapped end is
   compact like its facts, an id is exact and never cut, and a narrow row stacks its end without
   colliding with its id. Stacked controls in a row or list end keep a clear gap. */

async function settle() {
  await Promise.all([...document.fonts].filter(f => f.family.includes('IBM Plex')).map(f => f.load()));
  await nextFrame(); await nextFrame();
}
const box = (e: Element) => e.getBoundingClientRect();
function lineTops(el: Element): number[] {
  const r = document.createRange(); r.selectNodeContents(el);
  const rects = [...r.getClientRects()].filter(x => x.width > .5 && x.height > .5).sort((a, b) => a.top - b.top);
  const tops: number[] = [];
  for (const x of rects) if (!tops.length || Math.abs(x.top - tops[tops.length - 1]) > 6) tops.push(x.top);
  return tops;
}
const pitch = (tops: number[]) => tops.slice(1).map((t, i) => t - tops[i]);
/** where a text node's line has its baseline */
function baseline(text: Node): number {
  const probe = document.createElement('i');
  probe.style.cssText = 'display:inline-block;width:0;height:0';
  text.parentNode!.insertBefore(probe, text);
  const y = probe.getBoundingClientRect().bottom;
  probe.remove();
  return y;
}
/** two controls are half a baseline apart when stacked, and do not touch side by side */
function expectApart(one: DOMRect, two: DOMRect, what: string, h: number) {
  if (two.top > one.bottom - .5) expect(two.top - one.bottom, `${what}: stacked gap`).to.be.closeTo(h, .75);
  else expect(two.left - one.right, `${what}: gap on the line`).to.be.greaterThan(h / 4);
}

const section = () => html`<main class="ma-grid"><section class="ma-sub">
  <header class="ma-section-head" id="head"><h2>Builds</h2><span class="ma-n">4</span><span class="ma-chip" data-tone="problem" data-shape="triangle">1 problem</span><div class="ma-row-actions"><button>Pause all</button></div></header>
  <ul class="ma-list" id="list">
    <li id="a"><span class="ma-list-id">b-7k2q</span><span class="ma-list-name">Nightly build</span><span class="ma-list-end"><span class="ma-chip" data-tone="problem" data-shape="triangle">Needs you</span></span><span class="ma-row-actions"><button>Open</button><button>Stop</button></span></li>
    <li id="g" data-tone="problem"><span class="ma-list-id">b-9fx1</span><span class="ma-list-name">Release candidate, waiting for someone to approve publishing it to the package registry</span><span class="ma-list-end"><span class="ma-chip" data-tone="problem" data-shape="triangle">Needs you</span></span><span class="ma-list-sub"><span>manual</span><span>12 min</span><span>54 of 300 steps</span></span><span class="ma-row-actions"><button>Open</button><button>Stop</button></span></li>
    <li id="b"><span class="ma-list-id">k-03fe</span><span class="ma-list-name">Publishing key for releases</span><span class="ma-list-end"><span id="bend">ends in 20 hours</span></span><span class="ma-list-sub" id="bsub"><span>created by a long automation name that wraps around the line and keeps going and going</span><span>20 hours</span></span><span class="ma-row-actions"><button>Renew</button><button>Revoke</button></span></li>
    <li id="d"><span class="ma-list-id" id="did">b-7k2q</span><span class="ma-list-name">Six letter id row</span><span class="ma-list-end"><span class="ma-chip" data-shape="circle">Passed</span></span><span class="ma-list-sub"><span>on push</span><span>3 min</span></span></li>
    <li id="f"><span class="ma-list-id" id="longid">b-9fx1c02e77a4</span><span class="ma-list-name">Long id row</span><span class="ma-list-end"><span class="ma-chip" data-shape="circle">Passed</span></span><span class="ma-list-sub"><span>on push</span><span>3 min</span></span></li>
    <li id="e"><span class="ma-list-id" id="eid">b-9fx1</span><span class="ma-list-name">Item with controls</span><span class="ma-list-end" id="eend"><button class="ma-btn">Approve</button><button class="ma-btn">Deny</button></span><span class="ma-row-actions"><button>Open</button></span></li>
  </ul></section></main>`;

describe('list rows, headers and stacked end controls', () => {
  afterEach(() => setViewport({ width: 800, height: 600 }));

  for (const width of [320, 390, 896, 1440]) it(`keeps a clear gap after the section head and after a row's state, at ${width}`, async () => {
    await setViewport({ width, height: 1400 });
    const g = await fixture<HTMLElement>(section());
    await settle();
    const h = halfBaselinePx();
    const q = (s: string) => g.querySelector(s)!;
    const head = q('#head'), list = q('#list'), li = list.querySelector('li')!;
    const kids = [...head.children].map(box);
    const contentBottom = Math.max(...kids.map(k => k.bottom));
    const headRuleGap = box(li).top - contentBottom;
    expect(headRuleGap, 'head content to the first row rule').to.be.closeTo(h, .75);
    expect(headRuleGap).to.be.greaterThan(0);
    const chip = box(q('#head .ma-chip')), acts = box(q('#head .ma-row-actions'));
    if (acts.top > chip.bottom + .5) expect(acts.top - chip.bottom, 'between wrapped head lines').to.be.closeTo(h, .75);
    const a = q('#a'), end = box(a.querySelector('.ma-list-end')!), endChip = box(a.querySelector('.ma-chip')!);
    const actions = box(a.querySelector('.ma-row-actions')!), name = box(a.querySelector('.ma-list-name')!);
    if (width >= 896) expect(actions.top - end.bottom, 'state to its actions when they sit under it').to.be.closeTo(h, .75);
    else expect(name.top, 'the name follows the state').to.be.at.least(end.bottom - .5);
    expect(actions.top - endChip.bottom, 'state chip to its actions').to.be.greaterThan(h * .9);
    const gRow = q('#g'), gEnd = box(gRow.querySelector('.ma-list-end')!), gChip = box(gRow.querySelector('.ma-chip')!), gSub = box(gRow.querySelector('.ma-list-sub')!), gActs = box(gRow.querySelector('.ma-row-actions')!);
    expect(gActs.top - gChip.bottom, 'state chip to actions with facts between them in the document').to.be.greaterThan(h * .9);
    if (width >= 896) {
      expect(gActs.top - gEnd.bottom, 'state to actions with facts between them').to.be.at.least(h - .75);
      expect(gActs.top, 'actions stay on the facts line').to.be.closeTo(gSub.top, 1);
    }
    expect(onRhythm(head).ok, 'head rhythm').to.be.true;
    for (const row of list.children) expect(onRhythm(row).ok, `row ${row.id} rhythm`).to.be.true;
    expect(document.documentElement.scrollWidth).to.be.at.most(width);
  });

  for (const width of [320, 195]) it(`sets a wrapped end as tightly as the row's facts, at ${width}`, async () => {
    await setViewport({ width, height: 1400 });
    const g = await fixture<HTMLElement>(section());
    await settle();
    const h = halfBaselinePx();
    const end = g.querySelector('#b .ma-list-end')!, text = g.querySelector('#bend')!, facts = g.querySelector('#bsub > span:first-child')!;
    const endLines = lineTops(text), factLines = lineTops(facts);
    expect(endLines.length, 'the end wraps').to.be.greaterThan(1);
    expect(factLines.length, 'the facts wrap').to.be.greaterThan(1);
    for (const p of pitch(endLines)) expect(p, 'lines inside a wrapped end').to.be.closeTo(h * 1.5, .75);
    expect(pitch(endLines)[0], 'end pitch matches facts pitch').to.be.closeTo(pitch(factLines)[0], .75);
    expect(onRhythm(end).ok, `end box ${onRhythm(end).units}`).to.be.true;
    expect(onRhythm(facts.closest('.ma-list-sub')!).ok, 'facts rhythm').to.be.true;
  });

  for (const width of [896, 1280, 1440]) it(`shows a six-letter id whole and keeps it clear of the name, at ${width}`, async () => {
    await setViewport({ width, height: 1400 });
    const g = await fixture<HTMLElement>(section());
    await settle();
    const id = g.querySelector<HTMLElement>('#did')!, name = box(g.querySelector('#d .ma-list-name')!);
    const cs = getComputedStyle(id);
    expect(cs.textOverflow, 'no ellipsis').to.equal('clip');
    expect(cs.whiteSpace).to.equal('normal');
    const lines = lineTops(id);
    expect(lines.length, 'six letters on one line').to.equal(1);
    expect(id.scrollWidth, 'the id is not cut').to.be.at.most(id.clientWidth + 1);
    expect(box(id).right, 'id clear of the name').to.be.at.most(name.left - 1);
  });

  for (const width of [896, 1280]) it(`wraps a longer id in full rather than cutting it, at ${width}`, async () => {
    await setViewport({ width, height: 1400 });
    const g = await fixture<HTMLElement>(section());
    await settle();
    const id = g.querySelector<HTMLElement>('#longid')!, name = box(g.querySelector('#f .ma-list-name')!);
    expect(id.textContent, 'the whole id stays in the DOM').to.equal('b-9fx1c02e77a4');
    expect(getComputedStyle(id).textOverflow).to.equal('clip');
    expect(lineTops(id).length, 'the id wraps').to.be.greaterThan(1);
    expect(id.scrollWidth).to.be.at.most(id.clientWidth + 1);
    expect(box(id).right, 'id clear of the name').to.be.at.most(name.left - 1);
    expect(onRhythm(id.closest('li')!).ok, 'row rhythm').to.be.true;
  });

  for (const width of [320, 390, 195]) it(`stacks the list end controls with a clear gap and no id overlap, at ${width}`, async () => {
    await setViewport({ width, height: 1400 });
    const g = await fixture<HTMLElement>(section());
    await settle();
    const h = halfBaselinePx();
    const row = g.querySelector('#e')!, id = box(g.querySelector('#eid')!), end = box(g.querySelector('#eend')!), r = box(row);
    const [one, two] = [...row.querySelectorAll('#eend button')].map(box);
    expect(one, 'both controls').to.be.ok;
    expect(two, 'both controls').to.be.ok;
    expect(two!.top, 'controls stack at this width').to.be.greaterThan(one!.bottom - .5);
    expect(two!.top - one!.bottom, 'clear gap between stacked controls').to.be.closeTo(h, .75);
    for (const b of [one!, two!]) {
      expect(b.left, 'control inside the row').to.be.at.least(r.left - .5);
      expect(b.right, 'control inside the row').to.be.at.most(r.right + .5);
      expect(b.bottom, 'control inside the row').to.be.at.most(r.bottom + .5);
    }
    if (width === 195) {
      expect(end.top, 'the end sits under the id with a gap').to.be.at.least(id.bottom);
      expect(end.right, 'end inside the row').to.be.at.most(r.right + .5);
      expect(id.right, 'id inside the row').to.be.at.most(r.right + .5);
    } else {
      expect(end.top, 'id and state share the first line').to.be.closeTo(id.top, 1);
      expect(id.right, 'id clear of the end box').to.be.at.most(end.left + .5);
    }
    expect(getComputedStyle(row).display, 'row stays a grid').to.equal('grid');
    expect(onRhythm(row).ok, `row ${onRhythm(row).units}`).to.be.true;
    expect(document.documentElement.scrollWidth).to.be.at.most(width);
  });

  it('keeps a wrapped end tight without calc-size() rounding', async () => {
    await setViewport({ width: 320, height: 1400 });
    const style = document.createElement('style');
    style.textContent = ':where(.ma-list-end) { height: auto !important; }';
    document.head.append(style);
    try {
      const g = await fixture<HTMLElement>(section());
      await settle();
      const h = halfBaselinePx();
      const end = g.querySelector('#b .ma-list-end')!, text = g.querySelector('#bend')!;
      const lines = lineTops(text);
      expect(lines.length).to.be.greaterThan(1);
      for (const p of pitch(lines)) expect(p).to.be.closeTo(h * 1.5, .75);
      expect(box(end).height, 'wrapped end fallback height').to.be.closeTo((lines.length * 1.5 + .5) * h, .75);
    } finally { style.remove(); }
  });

  for (const width of [320, 390, 1280, 1440]) it(`keeps a row's own id, name and facts tight, at ${width}`, async () => {
    await setViewport({ width, height: 1400 });
    const g = await fixture<HTMLElement>(section());
    await settle();
    const h = halfBaselinePx();
    const row = g.querySelector('#d')!, name = box(g.querySelector('#d .ma-list-name')!), sub = box(g.querySelector('#d .ma-list-sub')!);
    const id = box(g.querySelector('#d .ma-list-id')!);
    expect(row.getBoundingClientRect().height, 'one-line row with facts is 6h wide, 8h on phones').to.be.closeTo(h * (width < 896 ? 8 : 6), .75);
    expect(sub.top - name.bottom, 'name to facts stays tight').to.be.closeTo(0, .75);
    if (width < 896) expect(name.top - id.bottom, 'id to name stays tight').to.be.closeTo(0, .75);
    expect(onRhythm(row).ok, 'row rhythm').to.be.true;
  });

  it('keeps failed, held and conflicting rows clear under two direct end buttons', async () => {
    for (const width of [320, 390, 896, 1280]) {
      await setViewport({ width, height: 1600 });
      const g = await fixture<HTMLElement>(html`<main class="ma-grid"><div class="ma-sub" style="grid-column: 2 / -2">
        <ma-row id="failed" state="failed"><span slot="id">#1</span>fix<span slot="sub">exit 1</span><button slot="end" type="button" class="ma-btn ma-quiet">Deny</button><button slot="end" type="button" class="ma-btn ma-quiet">Approve</button></ma-row>
        <ma-row id="held" state="needs-you" progress-kind="held" progress="1" total="3"><span slot="id">#2</span>deploy<span slot="sub">eu</span><button slot="end" type="button" class="ma-btn ma-quiet">Deny</button><button slot="end" type="button" class="ma-btn ma-quiet">Approve</button></ma-row>
        <ma-row id="conflict" state="running" conflict="#9 also deploying"><span slot="id">#3</span>deploy<span slot="sub">eu</span><button slot="end" type="button" class="ma-btn ma-quiet">Deny</button><button slot="end" type="button" class="ma-btn ma-quiet">Approve</button></ma-row>
      </div></main>`);
      await settle();
      await Promise.all([...g.querySelectorAll('ma-row')].map(r => r.updateComplete));
      await nextFrame(); await nextFrame();
      const h = halfBaselinePx();
      for (const row of g.querySelectorAll('ma-row')) {
        const buttons = [...row.querySelectorAll('button')].map(box);
        const lowest = Math.max(...buttons.map(b => b.bottom));
        const sub = box(row.shadowRoot!.querySelector('.sub')!);
        const word = row.shadowRoot!.querySelector('.word') ? box(row.shadowRoot!.querySelector('.word')!) : null;
        const why = row.shadowRoot!.querySelector('.why') ? box(row.shadowRoot!.querySelector('.why')!) : null;
        const nextTop = Math.min(sub.top, word?.top ?? 1e9, why?.top ?? 1e9);
        expect(nextTop - lowest, `${row.id} at ${width}: clear baseline under its controls`).to.be.at.least(h - .75);
        expectApart(buttons[0]!, buttons[1]!, `${row.id} at ${width}`, h);
        const mark = box(row.shadowRoot!.querySelector('ma-status')!);
        const name = box(row.shadowRoot!.querySelector('.name')!);
        expect((name.top + name.bottom) / 2, `${row.id} at ${width}: name level with state mark`).to.be.closeTo((mark.top + mark.bottom) / 2, .75);
        expect(onRhythm(row).ok, `${row.id} at ${width}: ${onRhythm(row).units}`).to.be.true;
      }
    }
  });

  it('keeps failed rows clear with finger-sized (control 4) stacked direct end buttons', async () => {
    await setViewport({ width: 320, height: 1400 });
    const style = document.createElement('style');
    style.textContent = ':root { --ma-control: 4; --ma-chip: calc(var(--ma-h) * 4); }';
    document.head.append(style);
    try {
      const g = await fixture<HTMLElement>(html`<main class="ma-grid"><div class="ma-sub" style="grid-column: 2 / -2">
        <ma-row state="failed"><span slot="id">#1</span>fix<span slot="sub">exit 1</span><button slot="end" type="button" class="ma-btn ma-quiet">Deny</button><button slot="end" type="button" class="ma-btn ma-quiet">Approve</button></ma-row>
      </div></main>`);
      await settle();
      const row = g.querySelector('ma-row')!;
      await row.updateComplete; await nextFrame(); await nextFrame();
      const h = halfBaselinePx();
      const buttons = [...row.querySelectorAll('button')].map(box);
      const sub = box(row.shadowRoot!.querySelector('.sub')!);
      expect(buttons[1]!.top - buttons[0]!.bottom, 'controls keep a gap').to.be.at.least(h - .5);
      expect(sub.top - Math.max(...buttons.map(b => b.bottom)), 'reason line stays clear').to.be.at.least(h - .75);
      expect(onRhythm(row).ok, `row rhythm ${onRhythm(row).units}`).to.be.true;
    } finally { style.remove(); }
  });

  it('keeps wrapped and direct action pairs equally clear of following content', async () => {
    const style = document.createElement('style');
    document.head.append(style);
    try {
      for (const width of [195, 320, 390, 640, 1280]) for (const size of [3, 4]) {
        await setViewport({ width, height: 1600 });
        style.textContent = `:root { --ma-control: ${size}; }`;
        const g = await fixture<HTMLElement>(html`<main class="ma-grid"><div class="ma-sub" style="grid-column: 2 / -2">
          ${['failed', 'running', 'needs-you'].flatMap(state => [false, true].map(wrapped => html`
            <ma-row state=${state} conflict=${state === 'running' ? 'waiting for runner' : nothing} progress-kind=${state === 'needs-you' ? 'held' : nothing} progress="1" total="3">
              <span slot="id">#1</span>deploy<span slot="sub">${state === 'failed' ? 'exit 1' : 'eu-west'}</span>
              ${wrapped ? html`<span slot="end"><button class="ma-btn ma-quiet">Deny</button> <button class="ma-btn ma-quiet">Approve</button></span>` : html`<button slot="end" class="ma-btn ma-quiet">Deny</button><button slot="end" class="ma-btn ma-quiet">Approve</button>`}
            </ma-row>`))}
        </div></main>`);
        await settle();
        const rows = [...g.querySelectorAll('ma-row')];
        await Promise.all(rows.map(row => row.updateComplete));
        await nextFrame(); await nextFrame();
        const h = halfBaselinePx();
        for (let i = 0; i < rows.length; i += 2) {
          const [direct, wrapped] = [rows[i]!, rows[i + 1]!];
          for (const row of [direct, wrapped]) {
            const buttons = [...row.querySelectorAll('button')].map(box);
            const next = ['.sub', '.word', '.why'].map(s => row.shadowRoot!.querySelector(s)).filter((e): e is Element => !!e).map(box);
            const gap = Math.min(...next.map(r => r.top)) - Math.max(...buttons.map(r => r.bottom));
            expect(gap, `${row.state} ${width}px control ${size}, ${row === wrapped ? 'wrapped' : 'direct'} clearance`).to.be.at.least(h - .75);
            expectApart(buttons[0]!, buttons[1]!, `${row.state} ${width}px control ${size}`, h);
            expect(onRhythm(row).ok, `${row.state} ${width}px control ${size} rhythm`).to.be.true;
          }
          expect(box(wrapped).height, `${direct.state} ${width}px control ${size}: wrapped and direct density`).to.be.closeTo(box(direct).height, .75);
        }
        g.remove();
      }
    } finally { style.remove(); }
  });

  it('clears an estimate word below div-wrapped ma-button actions and keeps focus', async () => {
    const style = document.createElement('style');
    style.textContent = ':root { --ma-control: 4; }';
    document.head.append(style);
    try {
      for (const width of [320, 640, 1280]) {
        await setViewport({ width, height: 1200 });
        const g = await fixture<HTMLElement>(html`<main class="ma-grid"><div class="ma-sub" style="grid-column: 2 / -2">
          <ma-row state="running" progress-kind="estimate" progress="12" total="10"><span slot="id">#1</span>deploy<span slot="sub">eu</span><div slot="end"><ma-button variant="quiet">Deny</ma-button> <ma-button variant="quiet">Approve</ma-button></div></ma-row>
          <ma-row state="running" progress-kind="estimate" progress="12" total="10"><span slot="id">#1</span>deploy<span slot="sub">eu</span><ma-button slot="end" variant="quiet">Deny</ma-button><ma-button slot="end" variant="quiet">Approve</ma-button></ma-row>
        </div></main>`);
        await settle();
        const [wrapped, direct] = [...g.querySelectorAll('ma-row')];
        await Promise.all([wrapped!.updateComplete, direct!.updateComplete]);
        const actions = [...wrapped!.querySelectorAll('ma-button')];
        await Promise.all(actions.map(action => action.updateComplete));
        await nextFrame(); await nextFrame();
        actions[1]!.focus();
        await nextFrame();
        const lowest = Math.max(...actions.map(action => box(action).bottom));
        const word = box(wrapped!.shadowRoot!.querySelector('.word')!);
        expect(word.top - lowest, `${width}px overrun clears actions`).to.be.at.least(halfBaselinePx() - .75);
        expect(box(wrapped!).height, `${width}px div matches direct action density`).to.be.closeTo(box(direct!).height, .75);
        expect(actions[1]!.shadowRoot!.activeElement, `${width}px focus remains in Approve`).to.equal(actions[1]!.shadowRoot!.querySelector('button'));
        g.remove();
      }
    } finally { style.remove(); }
  });

  it('keeps text and two direct end buttons on one line when they fit and on the grid always', async () => {
    for (const width of [320, 390, 1280, 1440]) {
      await setViewport({ width, height: 1400 });
      const g = await fixture<HTMLElement>(html`<main class="ma-grid"><div class="ma-sub" style="grid-column: 2 / -2">
        <ma-row state="passed"><span slot="id">#3</span>deploy<span slot="sub">eu</span><span slot="end">2 left</span><button slot="end" type="button" class="ma-btn ma-quiet">Deny</button><button slot="end" type="button" class="ma-btn ma-quiet">Approve</button></ma-row>
      </div></main>`);
      await settle();
      const row = g.querySelector('ma-row')!;
      await row.updateComplete; await nextFrame(); await nextFrame();
      const h = halfBaselinePx();
      const buttons = [...row.querySelectorAll('button')].map(box);
      const text = box(row.querySelector('span[slot="end"]')!);
      if (width >= 1280) {
        expect(buttons[1]!.top, 'buttons share a line').to.be.closeTo(buttons[0]!.top, .5);
        expect(text.top, 'text shares the line').to.be.closeTo(buttons[0]!.top, 1);
        const name = [...row.childNodes].find(n => n.nodeType === 3 && n.textContent!.trim())!;
        expect(baseline(row.querySelector('span[slot="end"]')!.firstChild!), `text on the name's baseline at ${width}`).to.be.closeTo(baseline(name), .75);
      } else {
        expectApart(buttons[0]!, buttons[1]!, `text row at ${width}`, h);
      }
      expect(onRhythm(row).ok, `row rhythm at ${width}: ${onRhythm(row).units}`).to.be.true;
      expect(box(row).bottom).to.be.at.least(buttons[1]!.bottom - .5);
    }
  });

  for (const width of [320, 390, 195, 1280]) it(`keeps a clear gap between stacked controls in an ma-row's end, and one line when they fit, at ${width}`, async () => {
    await setViewport({ width, height: 1400 });
    const g = await fixture<HTMLElement>(html`<main class="ma-grid"><div class="ma-sub" style="grid-column: 2 / -2">
      <ma-row id="wrap" state="needs-you"><span slot="id">#1</span>fix<span slot="sub">eu</span><span slot="end"><button type="button" class="ma-btn ma-quiet">Deny</button> <button type="button" class="ma-btn ma-quiet">Approve</button></span></ma-row>
      <ma-row id="direct" state="needs-you"><span slot="id">#2</span>fix<span slot="sub">eu</span><button slot="end" type="button" class="ma-btn ma-quiet">Deny</button><button slot="end" type="button" class="ma-btn ma-quiet">Approve</button></ma-row>
    </div></main>`);
    await settle();
    await Promise.all([...g.querySelectorAll('ma-row')].map(r => r.updateComplete));
    await nextFrame(); await nextFrame();
    const h = halfBaselinePx();
    const heights: number[] = [];
    for (const row of g.querySelectorAll('ma-row')) {
      const r = box(row), buttons = [...row.querySelectorAll('button')].map(box);
      expect(buttons.length, 'both controls').to.equal(2);
      if (width === 1280) {
        expect(buttons[1]!.top, `${row.id}: controls share a line`).to.be.closeTo(buttons[0]!.top, .5);
        expect(buttons[1]!.left, `${row.id}: controls apart on the line`).to.be.at.least(buttons[0]!.right - .5);
      } else {
        /* at 390 an end wrapped under the name has room for both on one line */
        if (width < 390) expect(buttons[1]!.top, `${row.id}: controls stack`).to.be.greaterThan(buttons[0]!.bottom - .5);
        expectApart(buttons[0]!, buttons[1]!, row.id, h);
      }
      for (const b of buttons) {
        expect(b.left, `${row.id}: control inside the row`).to.be.at.least(r.left - .5);
        expect(b.right, `${row.id}: control inside the row`).to.be.at.most(r.right + .5);
        expect(b.bottom, `${row.id}: control inside the row`).to.be.at.most(r.bottom + .5);
      }
      const mark = box(row.shadowRoot!.querySelector('ma-status')!);
      const name = box(row.shadowRoot!.querySelector('.name')!);
      expect((name.top + name.bottom) / 2, `${row.id}: name level with state mark`).to.be.closeTo((mark.top + mark.bottom) / 2, .75);
      expect(getComputedStyle(row).display, `${row.id}: row stays a grid`).to.equal('grid');
      expect(onRhythm(row).ok, `${row.id}: ${onRhythm(row).units}`).to.be.true;
      heights.push(r.height);
    }
    if (width === 1280) expect(heights[0]!, 'wrapped and direct ends make the same row height').to.be.closeTo(heights[1]!, .5);
    expect(document.documentElement.scrollWidth).to.be.at.most(width);
  });
});
