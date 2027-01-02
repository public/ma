import { fixture, html, expect, nextFrame } from '@open-wc/testing';
import { setViewport, sendMouse, resetMouse, executeServerCommand, sendKeys } from '@web/test-runner-commands';
import { pixelsIn, differ } from './pixels.js';
import { checkPage } from '../src/core/checks.js';
import '../src/elements/ma-row.js';
import '../src/elements/ma-button.js';
import { halfBaselinePx, onRhythm } from './rhythm.js';
import type { TemplateResult } from 'lit';

/* An id and an end are exact values: never cut; whole on one line at the usual lengths, else wrapped. */
const page = (rows: TemplateResult) => fixture<HTMLElement>(html`<main class="ma-grid"><div class="ma-sub" style="grid-column: 2 / -2">${rows}</div></main>`);
const frames = async () => { await nextFrame(); await nextFrame(); await nextFrame(); };
const part = (row: Element, name: string) => row.shadowRoot!.querySelector<HTMLElement>(`[part=${name}]`)!;
/* focus b and count changed pixels in the middle of each edge just outside its box: a ring cut
   at top and bottom leaves the two vertical sides, so counting anywhere on a side would miss it */
async function ringAround(b: HTMLElement, focus?: () => Promise<void>) {
  (document.activeElement as HTMLElement | null)?.blur();
  await frames();
  const r = b.getBoundingClientRect();
  const x = Math.max(0, Math.floor(r.left - 8)), y = Math.max(0, Math.floor(r.top - 8));
  const w = Math.min(window.innerWidth - x, Math.ceil(r.width) + 16), h = Math.ceil(r.height) + 16;
  const before = await pixelsIn(x, y, w, h);
  if (focus) await focus(); else b.focus({ focusVisible: true } as FocusOptions);
  await frames();
  expect(b.matches(':focus-visible'), 'focus is keyboard-visible').to.be.true;
  const after = await pixelsIn(x, y, w, h);
  const sides = { left: 0, right: 0, top: 0, bottom: 0 };
  const midX1 = r.left + r.width * .25, midX2 = r.left + r.width * .75;
  const midY1 = r.top + r.height * .25, midY2 = r.top + r.height * .75;
  for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
    const i = (py * w + px) * 4;
    const d = Math.abs(after[i]! - before[i]!) + Math.abs(after[i + 1]! - before[i + 1]!) + Math.abs(after[i + 2]! - before[i + 2]!);
    if (d <= 30) continue;
    const ax = x + px, ay = y + py;
    if (ax < r.left - 1 && ax >= r.left - 8 && ay >= midY1 && ay <= midY2) sides.left++;
    if (ax > r.right + 1 && ax <= r.right + 8 && ay >= midY1 && ay <= midY2) sides.right++;
    if (ay < r.top - 1 && ay >= r.top - 8 && ax >= midX1 && ax <= midX2) sides.top++;
    if (ay > r.bottom + 1 && ay <= r.bottom + 8 && ax >= midX1 && ax <= midX2) sides.bottom++;
  }
  return sides;
}
/* the edge pixels of an already focused control; its outline is turned off for the second picture
   so the difference is the ring itself, sampled just outside the box (outline offset 1-3px) */
async function ringOutsideFocused(b: HTMLElement) {
  const r = b.getBoundingClientRect();
  const x = Math.max(0, Math.floor(r.left - 8)), y = Math.max(0, Math.floor(r.top - 8));
  const w = Math.min(window.innerWidth - x, Math.ceil(r.width) + 16), h = Math.ceil(r.height) + 16;
  const before = await pixelsIn(x, y, w, h);
  const style = document.createElement('style');
  style.textContent = ':where(a):focus-visible { outline: none !important; }';
  document.head.append(style);
  try {
    await frames();
    const after = await pixelsIn(x, y, w, h);
    const sides = { left: 0, right: 0, top: 0, bottom: 0 };
    const midX1 = r.left + r.width * .25, midX2 = r.left + r.width * .75;
    const midY1 = r.top + r.height * .25, midY2 = r.top + r.height * .75;
    for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
      const i = (py * w + px) * 4;
      const d = Math.abs(after[i]! - before[i]!) + Math.abs(after[i + 1]! - before[i + 1]!) + Math.abs(after[i + 2]! - before[i + 2]!);
      if (d <= 30) continue;
      const ax = x + px, ay = y + py;
      if (ax < r.left && ax >= r.left - 8 && ay >= midY1 && ay <= midY2) sides.left++;
      if (ax > r.right && ax <= r.right + 8 && ay >= midY1 && ay <= midY2) sides.right++;
      if (ay < r.top && ay >= r.top - 8 && ax >= midX1 && ax <= midX2) sides.top++;
      if (ay > r.bottom && ay <= r.bottom + 8 && ax >= midX1 && ax <= midX2) sides.bottom++;
    }
    return sides;
  } finally {
    style.remove();
    await frames();
  }
}
/* how many pixels differ from the region's dominant colour */
function inkPixels(p: Uint8ClampedArray) {
  const counts = new Map<number, number>();
  for (let i = 0; i < p.length; i += 4) {
    const key = (p[i]! << 16) | (p[i + 1]! << 8) | p[i + 2]!;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  let mode = 0, most = 0;
  for (const [key, n] of counts) if (n > most) { most = n; mode = key; }
  const r = (mode >> 16) & 255, g = (mode >> 8) & 255, b = mode & 255;
  let ink = 0;
  for (let i = 0; i < p.length; i += 4) {
    if (Math.abs(p[i]! - r) + Math.abs(p[i + 1]! - g) + Math.abs(p[i + 2]! - b) > 30) ink++;
  }
  return ink;
}
/* where the text of a slot is drawn, and on how many lines */
function text(row: Element, slot: string) {
  const range = document.createRange(); range.selectNodeContents(row.querySelector(`[slot=${slot}]`)!);
  const rects = [...range.getClientRects()], box = range.getBoundingClientRect();
  return { left: box.left, right: box.right, lines: new Set(rects.map(r => Math.round(r.top))).size };
}
const nameAt = (row: Element) => part(row, 'name').getBoundingClientRect();
const overlaps = (a: DOMRect, b: DOMRect) => a.left < b.right - .5 && a.right > b.left + .5 && a.top < b.bottom - .5 && a.bottom > b.top + .5;
/* the id and end whole, clear of the name and of each other, inside the row */
function whole(row: Element, lines = 1) {
  const id = text(row, 'id'), end = text(row, 'end'), name = nameAt(row), box = row.getBoundingClientRect();
  if (lines) { expect(id.lines, 'id lines').to.equal(lines); expect(end.lines, 'end lines').to.equal(lines); }
  expect(id.right, 'id clear of the name').to.be.at.most(name.left - 1);
  expect(end.left, 'end clear of the name').to.be.at.least(name.right + 1);
  expect(end.right, 'end inside the row').to.be.at.most(box.right + .5);
  for (const p of ['id', 'name', 'end']) expect(getComputedStyle(part(row, p)).overflowY).to.not.equal('scroll');
  expect(onRhythm(row).ok, 'rhythm').to.be.true;
}
const row = (id: string, end: string, name = 'feat/invoice-currency') => html`<ma-row state="passed"><span slot="id">${id}</span>${name}<span slot="sub">eu-west</span><span slot="end">${end}</span></ma-row>`;

describe('ma-row on a narrow screen', () => {
  afterEach(() => setViewport({ width: 800, height: 600 }));

  /* what fits whole at each width: the ids and ends of usual length */
  for (const [width, id, end] of [[320, '#5525', 'runner-3'], [360, '#5525', '1m 02s'], [390, '#10234', 'runner-3'], [1440, '#10234', 'runner-3']] as const) {
    it(`shows ids and ends whole, names lined up, at ${width}`, async () => {
      await setViewport({ width, height: 800 });
      const g = await page(html`${row('#7', '12s')}${row(id, end)}`);
      await frames();
      const rows = [...g.querySelectorAll('ma-row')];
      rows.forEach(r => whole(r));
      expect(new Set(rows.map(r => nameAt(r).left)).size, 'names lined up').to.equal(1);
      for (const r of rows) expect(onRhythm(r).units).to.be.closeTo(4, .1);
      expect(document.documentElement.scrollWidth).to.be.at.most(width);
    });
  }

  it('gives the end a column from the name only under 360px', async () => {
    const main = async (width: number) => {
      await setViewport({ width, height: 800 });
      const g = await page(row('#1', '12s'));
      return getComputedStyle(part(g.querySelector('ma-row')!, 'end')).gridColumnStart;
    };
    expect(await main(359)).to.equal('9');
    expect(await main(360)).to.equal('10');
  });

  for (const width of [320, 360, 390]) it(`wraps a value too long for its box, never cut or over the name, at ${width}`, async () => {
    await setViewport({ width, height: 800 });
    const hash = 'd6a066f6930601b2c3d4e5f60718293a4b5c6d7e';
    for (const [id, end] of [[hash, '12s'], ['#5525', hash], ['#1234567', '3 minutes ago']]) {
      const g = await page(html`${row(id!, end!)}${row('#1', '1s')}`);
      await frames();
      const [a, b] = g.querySelectorAll('ma-row');
      whole(a!, 0);
      expect(a!.getBoundingClientRect().bottom).to.be.at.most(b!.getBoundingClientRect().top + .5);
      for (const slot of ['id', 'end']) expect(part(a!, slot).getBoundingClientRect().bottom).to.be.at.most(part(a!, 'sub').getBoundingClientRect().top + 2.5);
      expect(nameAt(a!).left, 'the list stays lined up').to.equal(nameAt(b!).left);
      expect(document.documentElement.scrollWidth).to.be.at.most(width);
    }
  });

  for (const width of [320, 390]) it(`reads a failed row's reason in full at ${width}: it wraps to the row's end, or to a word there`, async () => {
    await setViewport({ width, height: 800 });
    const why = 'staging · exit 1: baseline drift 2px in the header, on the second run too';
    const g = await page(html`<ma-row state="failed"><span slot="id">#4811</span>fix<span slot="sub">${why}</span><span slot="end">0:41</span></ma-row>
      <ma-row state="failed" progress-kind="held" progress="1" total="3"><span slot="id">#4812</span>main<span slot="sub">${why}</span></ma-row>
      <ma-row state="failed"><span slot="id">#4813</span>x<span slot="sub">exit 1</span></ma-row>`);
    await frames();
    const [a, held, short] = g.querySelectorAll('ma-row');
    for (const r of [a, held]) {
      const sub = part(r, 'sub');
      expect(text(r, 'sub').lines).to.be.above(1);
      expect(sub.scrollWidth).to.be.at.most(sub.clientWidth);
      expect(text(r, 'sub').left).to.equal(nameAt(r).left);
      expect(onRhythm(r).ok).to.be.true;
    }
    expect(part(a, 'sub').getBoundingClientRect().right).to.be.closeTo(a.getBoundingClientRect().right, .5);
    expect(text(held, 'sub').right).to.be.at.most(part(held, 'progress-word').getBoundingClientRect().left);
    expect(part(a, 'sub').getBoundingClientRect().bottom).to.be.at.most(part(a, 'rule').getBoundingClientRect().top + .5);
    expect(part(held, 'sub').getBoundingClientRect().bottom).to.be.at.most(part(held, 'progress').getBoundingClientRect().top + .5);
    expect(onRhythm(short).units).to.be.closeTo(4, .01);
    expect(a.getBoundingClientRect().height).to.be.above(short.getBoundingClientRect().height + halfBaselinePx(a) - 1);
  });

  /* the fonts are tokens: a pair whose baselines sit elsewhere in their line must not move the rhythm
     (the metrics stand in for Menlo, a JetBrains-like face and a tall sans) */
  for (const [monoA, monoD, sansA] of [[93, 24, 97], [102, 30, 97], [83, 30, 105]] as const) {
    it(`keeps the rhythm, and the mark by the name, in fonts of metrics ${monoA}/${monoD} and ${sansA}/25`, async () => {
      const faces = ([['t-mono', 'Mono', monoA, monoD], ['t-sans', 'Sans', sansA, 25]] as const).map(([name, face, a, d]) => new FontFace(name,
        `url(/src/fonts/IBMPlex${face}-Regular-Latin1.woff2)`, { ascentOverride: `${a}%`, descentOverride: `${d}%`, lineGapOverride: '0%' }));
      for (const f of faces) document.fonts.add(await f.load());
      const root = document.documentElement.style;
      root.setProperty('--ma-mono', 't-mono'); root.setProperty('--ma-sans', 't-sans');
      try {
        for (const width of [320, 1440]) {
          await setViewport({ width, height: 800 });
          const g = await page(html`${row('#5525', '12s')}${row('d6a066f6930601b2c3d4e5f6', '12s')}${row('#1', 'runner-30010 runner-30010')}`);
          await frames();
          const [fits, ...wrapped] = g.querySelectorAll('ma-row');
          expect(onRhythm(fits!).units, `fits at ${width}`).to.be.closeTo(4, .02);
          for (const r of wrapped) expect(onRhythm(r).ok, `wrapped at ${width}`).to.be.true;
          /* and the app's own span, set in ma's shorthand */
          for (const r of [fits!, ...wrapped]) for (const slot of ['id', 'end']) {
            const e = r.querySelector<HTMLElement>(`[slot=${slot}]`)!;
            e.style.font = '400 var(--ma-size-small) / var(--ma-lh) var(--ma-mono)';
          }
          await frames();
          expect(onRhythm(fits!).units, `own font fits at ${width}`).to.be.closeTo(4, .02);
          for (const r of wrapped) expect(onRhythm(r).ok, `own font wrapped at ${width}`).to.be.true;
          const mid = (e: Element) => { const b = e.getBoundingClientRect(); return b.top + Math.min(b.height, halfBaselinePx(fits!) * 2) / 2; };
          for (const r of [fits!, ...wrapped]) expect(mid(part(r, 'state')), `mark at ${width}`).to.be.closeTo(mid(part(r, 'name')), .5);
        }
      } finally {
        root.removeProperty('--ma-mono'); root.removeProperty('--ma-sans');
        for (const f of faces) document.fonts.delete(f);
      }
    });
  }

  /* what a page puts there besides bare text keeps its own box, and adds nothing to a row it fits */
  const parts: [string, string, number][] = [  // markup, its height in baselines (0: a line of text)
    ['<span class="ma-chip" data-tone="problem" data-shape="triangle">Failed</span>', '.ma-chip', 1],
    ['<span class="ma-chip" data-tone="info" data-shape="ring">Queued</span>', '.ma-chip', 1],
    ['<span class="ma-chip" data-tone="live" data-shape="check">Live</span>', '.ma-chip', 1],
    ['<span class="ma-chip" data-shape="circle">Passed</span>', '.ma-chip', 1],
    ['<span><span class="ma-chip" data-shape="check">ok</span></span>', '.ma-chip', 1],
    ['<span class="ma-count">3</span>', '.ma-count', .5],
    ['<span class="ma-count" data-tone="problem">12</span>', '.ma-count', .5],
    ['<span class="ma-n">24</span>', '.ma-n', 0],
    ['<span class="ma-id">b9f</span>', '.ma-id', 0],
    ['<button type="button" class="ma-id">b9f</button>', 'button', 1],
    ['<a href="#x">b9f</a>', 'a', 0],
    ['<button type="button" class="ma-btn ma-quiet">Go</button>', 'button', 1.5],
    ['<ma-button variant="quiet">Go</ma-button>', 'ma-button', 1.5],
    ['<span style="display:inline-block; line-height:var(--ma-h); border:1px solid">own</span>', 'span', 0],
    ['<span style="font: 400 var(--ma-size-small) / var(--ma-lh) var(--ma-mono)">own</span>', 'span', 0],
    ['<span style="line-height: var(--ma-lh)">own</span>', 'span', 0],
  ];
  for (const width of [320, 1440]) for (const [markup, selector, tall] of parts) {
    it(`leaves ${markup} its box, and the row its height, at ${width}`, async () => {
      await setViewport({ width, height: 800 });
      const g = await page(html`${row('#1', '1s')}${row('#2', '2s')}`);
      const rows = [...g.querySelectorAll('ma-row')];
      const put = ['id', 'end'].map((slot, i) => {
        const t = document.createElement('template'); t.innerHTML = markup;
        const e = t.content.firstElementChild as HTMLElement; e.slot = slot;
        rows[i]!.querySelector(`[slot=${slot}]`)!.replaceWith(e);
        return e;
      });
      await frames();
      for (const [i, e] of put.entries()) {
        expect(onRhythm(rows[i]!).units, 'row').to.be.closeTo(4, .02);
        const inner = e.matches(selector) ? e : e.querySelector<HTMLElement>(selector)!;
        if (tall) expect(inner.getBoundingClientRect().height, 'box').to.be.closeTo(halfBaselinePx(rows[i]!) * 2 * tall, .5);
        if (inner.matches('.ma-chip')) expect(getComputedStyle(inner).display).to.equal('inline-flex');
        if (inner.matches('.ma-count')) expect(getComputedStyle(inner).display).to.equal('inline-grid');
      }
    });
  }

  /* the app's own box around a value too long for it: its lines never print over each other */
  for (const style of ['display: inline-block', 'display: block', 'display: inline-block; line-height: var(--ma-lh)', 'font: 400 var(--ma-size-small) / var(--ma-lh) var(--ma-mono)']) {
    it(`keeps a value's lines apart, its element styled "${style}"`, async () => {
      await setViewport({ width: 320, height: 800 });
      const own = (slot: string, value: string) => Object.assign(document.createElement('span'), { slot, textContent: value, style });
      const g = await page(html`${row('#1', '1s')}${row('#2', '2s')}`);
      const [long, next] = g.querySelectorAll('ma-row');
      long!.querySelector('[slot=id]')!.replaceWith(own('id', 'd6a066f6930601b2c3d4'));
      long!.querySelector('[slot=end]')!.replaceWith(own('end', 'runner-30010 runner-30010'));
      await frames();
      for (const slot of ['id', 'end']) {
        const range = document.createRange(); range.selectNodeContents(long!.querySelector(`[slot=${slot}]`)!);
        const tops = [...new Set([...range.getClientRects()].map(b => Math.round(b.top)))];
        expect(tops.length, slot).to.be.above(1);
        for (let k = 1; k < tops.length; k++) expect(tops[k]! - tops[k - 1]!, `${slot} lines apart`).to.be.at.least(halfBaselinePx(long!) - 1);
      }
      if (style.startsWith('font') && CSS.supports('height', 'calc-size(auto, size)')) expect(onRhythm(long!).ok, 'rhythm').to.be.true;
      expect(long!.getBoundingClientRect().bottom, 'the row grows around it').to.be.at.most(next!.getBoundingClientRect().top + .5);
      expect(part(long!, 'id').getBoundingClientRect().bottom).to.be.at.most(part(long!, 'sub').getBoundingClientRect().top + 2.5);
    });
  }

  /* buttons are taller for fingers (--ma-control: 4): a row they fit keeps its height, and where the
     row writes under its end, the button doesn't cover it */
  const why = 'staging · exit 1: npm ERR! E403 you do not have permission to publish with the token in the runner';
  for (const control of [3, 4]) for (const width of [320, 390, 1440]) {
    it(`keeps buttons to the first line, or clear of what is under them, at ${width} with --ma-control ${control}`, async () => {
      document.documentElement.style.setProperty('--ma-control', String(control));
      try {
        await setViewport({ width, height: 800 });
        const b = html`<button slot="end" type="button" class="ma-btn ma-quiet">Retry</button>`;
        const g = await page(html`
          <ma-row state="passed"><button slot="id" type="button" class="ma-btn ma-quiet">Go</button>x<span slot="sub">eu</span>${b}</ma-row>
          <ma-row state="passed"><span slot="id">#1</span>x<ma-button slot="end" variant="quiet">Retry</ma-button></ma-row>
          <ma-row state="failed"><span slot="id">#2</span>x<span slot="sub">${why}</span>${b}</ma-row>
          <ma-row state="running" conflict=${why}><span slot="id">#3</span>x<span slot="sub">eu</span>${b}</ma-row>
          <ma-row state="running" progress-kind="held" progress="1" total="3"><span slot="id">#4</span>x<span slot="sub">eu</span>${b}</ma-row>
          <ma-row state="running" progress-kind="estimate" progress="13" total="11"><span slot="id">#5</span>x<span slot="sub">eu</span>${b}</ma-row>`);
        await frames();
        const [a, c, ...under] = g.querySelectorAll('ma-row');
        for (const r of [a!, c!]) expect(onRhythm(r).units, 'fitting row').to.be.closeTo(4, .02);
        for (const r of under) {
          const button = r.querySelector('[slot=end]')!.getBoundingClientRect();
          const below = [...r.shadowRoot!.querySelectorAll<HTMLElement>('[part=sub], [part=progress-word], [part=conflict]')]
            .filter(p => { const q = p.getBoundingClientRect(); return q.left < button.right - .5 && q.right > button.left + .5; });
          for (const p of below) expect(p.getBoundingClientRect().top, `${p.part} under the button`).to.be.at.least(button.bottom - .5);
          expect(onRhythm(r).ok, 'rhythm').to.be.true;
        }
      } finally { document.documentElement.style.removeProperty('--ma-control'); }
    });
  }

  it('cuts a box too wide for the id at its edge, not over the name', async () => {
    await setViewport({ width: 320, height: 800 });
    const g = await page(html`<ma-row state="passed"><span slot="id" class="ma-chip" data-tone="info" data-shape="ring">Queued</span>x<span slot="end">2s</span></ma-row>`);
    const r = g.querySelector('ma-row')!;
    expect(getComputedStyle(part(r, 'id')).overflowX).to.equal('clip');
    expect(part(r, 'id').getBoundingClientRect().right).to.be.at.most(nameAt(r).left - 1);
  });

  /* reviewer must-fix 1: end content other than one short button also stays inside the row */
  for (const width of [320, 390, 195]) {
    it(`keeps long end text and several end buttons inside the row at ${width}`, async () => {
      await setViewport({ width, height: 1400 });
      const g = await page(html`
        <ma-row state="failed"><span slot="id">#1</span>fix<span slot="sub">${why}</span><span slot="end">waiting on alex@example.com since 12:04 <button type="button" class="ma-btn ma-quiet">Nudge</button></span></ma-row>
        <ma-row state="needs-you"><span slot="id">#2</span>fix<span slot="sub">eu</span><span slot="end"><button type="button" class="ma-btn ma-quiet">Deny</button> <button type="button" class="ma-btn ma-quiet">Edit</button> <button type="button" class="ma-btn ma-quiet">Approve</button></span></ma-row>
        <ma-row state="needs-you"><span slot="id">#3</span>fix<span slot="sub">eu</span><span slot="end"><button type="button" class="ma-btn ma-quiet">Deny</button> <button type="button" class="ma-btn ma-quiet">Approve</button></span></ma-row>
        <ma-row state="needs-you"><span slot="id">#4</span>fix<span slot="sub">eu</span><span slot="end"><ma-button variant="quiet">Approve</ma-button></span></ma-row>`);
      await frames();
      for (const r of g.querySelectorAll('ma-row')) {
        const box = r.getBoundingClientRect(), end = part(r, 'end').getBoundingClientRect(), name = nameAt(r), sub = part(r, 'sub').getBoundingClientRect();
        expect(end.left, 'end inside the row').to.be.at.least(box.left - .5);
        expect(end.right, 'end inside the row').to.be.at.most(box.right + .5);
        expect(end.bottom, 'end inside the row').to.be.at.most(box.bottom + .5);
        if (r.hasAttribute('data-end-split')) {
          expect(overlaps(end, name), 'wrapped end over the name').to.be.false;
          expect(end.bottom, 'wrapped end clear of the sub line').to.be.at.most(sub.top + .5);
        }
        for (const b of r.querySelectorAll<HTMLElement>('[slot=end] button, [slot=end] ma-button')) {
          const q = b.getBoundingClientRect();
          expect(q.left, 'control inside the row').to.be.at.least(box.left - .5);
          expect(q.right, 'control inside the row').to.be.at.most(box.right + .5);
          expect(q.bottom, 'control inside the row').to.be.at.most(box.bottom + .5);
        }
        expect(onRhythm(r).ok, `rhythm ${onRhythm(r).units}`).to.be.true;
      }
      expect(checkPage(g).map(f => f.detail)).to.deep.equal([]);
      expect(document.documentElement.scrollWidth).to.be.at.most(width);
    });
  }

  /* reviewer must-fix 2: focusing a long value clips it to its column, not over neighbours or the page */
  for (const width of [320, 390]) {
    it(`keeps a focused long value from running the page sideways at ${width}`, async () => {
      await setViewport({ width, height: 1400 });
      const long = 'a very long line that keeps going and going and going and going and going and going and going';
      const g = await page(html`
        <ma-row state="passed"><button slot="id" type="button" class="ma-id">b-9fx1c02e77a4</button>release<span slot="sub">${long}</span><span slot="end">2s</span></ma-row>
        <ma-row state="passed"><span slot="id">#2</span><a href="#x">${long}</a><span slot="sub">${long}</span><span slot="end">2s</span></ma-row>
        <ma-row state="passed"><span slot="id">#3</span>release<span slot="sub"><button type="button" class="ma-id">b-9fx1c02e77a4</button> ${long}</span><span slot="end">2s</span></ma-row>`);
      await frames();
      const controls = [...g.querySelectorAll<HTMLElement>('button, a')];
      for (const c of controls) {
        c.focus({ focusVisible: true });
        await frames();
        const slot = c.closest('[slot]')?.getAttribute('slot') ?? 'name';
        const cell = c.closest('ma-row')!.shadowRoot!.querySelector<HTMLElement>(slot === 'name' ? '.name' : `.${slot}`)!;
        expect(getComputedStyle(cell).overflowX, `focused ${slot} column clips sideways`).to.not.equal('visible');
        expect(document.documentElement.scrollWidth, `${c.textContent?.slice(0, 12)} at ${width}`).to.be.at.most(width);
      }
      expect(document.documentElement.scrollWidth).to.be.at.most(width);
    });
  }

  /* reviewer must-fix 3: rows with no end button keep their height when sub is an app box */
  for (const width of [320, 390, 195, 1280]) {
    it(`leaves rows without end buttons their height when sub holds a chip or blocks at ${width}`, async () => {
      await setViewport({ width, height: 900 });
      const g = await page(html`
        <ma-row state="passed"><span slot="id">#1</span>plain<span slot="sub">eu-west</span></ma-row>
        <ma-row state="passed"><span slot="id">#2</span>chip<span slot="sub"><span class="ma-chip" data-tone="info" data-shape="ring">Queued</span></span></ma-row>
        <ma-row state="passed"><span slot="id">#3</span>blocks<span slot="sub"><div>one</div><div>two</div></span></ma-row>`);
      await frames();
      const [plain, chip, blocks] = g.querySelectorAll('ma-row');
      const h = plain!.getBoundingClientRect().height;
      expect(chip!.getBoundingClientRect().height, 'chip in sub').to.be.closeTo(h, 1);
      expect(blocks!.getBoundingClientRect().height, 'blocks in sub').to.be.closeTo(h, 1);
      for (const r of [plain!, chip!, blocks!]) expect(onRhythm(r).ok, `rhythm ${onRhythm(r).units}`).to.be.true;
    });
  }

  it('shows the focus ring all round a control in id, name, sub and end', async () => {
    await setViewport({ width: 390, height: 900 });
    const g = await fixture<HTMLElement>(html`<main class="ma-grid"><div class="ma-sub" style="grid-column: 2 / -2">
      <ma-row state="passed"><button slot="id" type="button" class="ma-id">b-9fx1</button>feat/invoice-currency<span slot="sub">eu-west</span><span slot="end">2s</span></ma-row>
      <ma-row state="passed"><span slot="id">#1</span><button type="button" class="ma-btn ma-quiet">Rename</button><span slot="sub">eu-west</span><span slot="end">2s</span></ma-row>
      <ma-row state="passed"><span slot="id">#2</span>feat/invoice-currency<button slot="sub" type="button" class="ma-id">b-9fx1</button><span slot="end">2s</span></ma-row>
      <ma-row state="passed"><span slot="id">#3</span>feat/invoice-currency<span slot="sub">eu-west</span><button slot="end" type="button" class="ma-btn ma-quiet">Retry</button></ma-row>
    </div></main>`);
    await frames();
    const buttons = [...g.querySelectorAll<HTMLButtonElement>('button')];
    expect(buttons, 'four rows').to.have.length(4);
    for (const b of buttons) {
      const sides = await ringAround(b);
      expect(sides.left, `left of ${b.className} in slot ${b.getAttribute('slot') || 'name'}`).to.be.above(0);
      expect(sides.right, 'right').to.be.above(0);
      expect(sides.top, 'top').to.be.above(0);
      expect(sides.bottom, 'bottom').to.be.above(0);
    }
  });

  /* ma-af9d: a collapsed list id's button is clipped at left, top and bottom by the cell's overflow
     hidden; Tab and Shift+Tab into it must show the whole ring without moving the row or widening the
     page, leave the unfocused cell clipping as it was, and leave open and direct forms alone */
  for (const width of [195, 320, 390, 1280]) {
    it(`shows a collapsed list id button's whole focus ring by Tab and Shift+Tab at ${width}`, async () => {
      await setViewport({ width, height: 1000 });
      const full = 'b-9fx1c02e77a4';
      const open = html`<button type="button" class="ma-id" data-full=${full} aria-expanded="false" title=${full}><span>b-9fx1</span></button>`;
      const g = await fixture<HTMLElement>(html`<main class="ma-grid">
        <button id="before" type="button">before</button>
        <ul class="ma-list" id="list">
          <li id="row"><span class="ma-list-id" id="cell">${open}</span><span class="ma-list-name">Nightly build</span><span class="ma-list-end"><span class="ma-chip" data-shape="circle">Passed</span></span><span class="ma-list-sub"><span>main</span><span>3 min</span></span></li>
          <li id="long"><span class="ma-list-id" id="long-id">b-9fx1c02e77a4</span><span class="ma-list-name">Long id row</span><span class="ma-list-end"><span>ok</span></span></li>
          <li id="after"><span class="ma-list-id">k-41aa</span><span class="ma-list-name">next row</span><span class="ma-list-end"><span>ok</span></span></li>
        </ul>
        <button id="after-button" type="button">after</button>
      </main>`);
      await frames();
      const button = g.querySelector<HTMLButtonElement>('#cell button')!;
      const cell = g.querySelector<HTMLElement>('#cell')!;
      const longId = g.querySelector<HTMLElement>('#long-id')!;
      expect(cell.matches(':focus-within'), 'cell starts unfocused').to.be.false;
      expect(getComputedStyle(cell).padding, 'unfocused cell has no focus room').to.equal('0px');
      expect(getComputedStyle(cell).overflowX, 'unfocused cell clips').to.equal('hidden');
      expect(getComputedStyle(longId).overflowX, 'unfocused long id clips').to.equal('hidden');
      expect(longId.scrollWidth, 'unfocused long id stays inside its cell').to.be.at.most(longId.clientWidth + 1);
      const before = {
        button: button.getBoundingClientRect(), row: g.querySelector('#row')!.getBoundingClientRect(),
        name: g.querySelector('#row .ma-list-name')!.getBoundingClientRect(),
        long: longId.getBoundingClientRect(), after: g.querySelector('#after')!.getBoundingClientRect(),
        scroll: document.documentElement.scrollWidth,
      };
      for (const dir of ['forward', 'reverse'] as const) {
        const sides = await ringAround(button, async () => {
          if (dir === 'forward') {
            g.querySelector<HTMLElement>('#before')!.focus();
            await frames();
            await sendKeys({ press: 'Tab' });
          } else {
            g.querySelector<HTMLElement>('#after-button')!.focus();
            await frames();
            await sendKeys({ down: 'Shift' });
            await sendKeys({ press: 'Tab' });
            await sendKeys({ up: 'Shift' });
          }
        });
        expect(document.activeElement, `${dir}: focus reached the collapsed id`).to.equal(button);
        for (const side of ['left', 'right', 'top', 'bottom'] as const) expect(sides[side], `${dir}: ${side} ring`).to.be.above(0);
        expect(g.querySelector('#row')!.getBoundingClientRect().height, 'row height').to.be.closeTo(before.row.height, .5);
        expect(g.querySelector('#row')!.getBoundingClientRect().top, 'row top').to.be.closeTo(before.row.top, .5);
        expect(button.getBoundingClientRect().left, 'button left').to.be.closeTo(before.button.left, .5);
        expect(button.getBoundingClientRect().top, 'button top').to.be.closeTo(before.button.top, .5);
        expect(g.querySelector('#row .ma-list-name')!.getBoundingClientRect().left, 'name left').to.be.closeTo(before.name.left, .5);
        expect(g.querySelector('#row .ma-list-name')!.getBoundingClientRect().top, 'name top').to.be.closeTo(before.name.top, .5);
        expect(longId.getBoundingClientRect().top, 'long row stays').to.be.closeTo(before.long.top, .5);
        expect(g.querySelector('#after')!.getBoundingClientRect().top, 'adjacent row stays').to.be.closeTo(before.after.top, .5);
        expect(overlaps(button.getBoundingClientRect(), g.querySelector('#row .ma-list-name')!.getBoundingClientRect()), 'button clear of name').to.be.false;
        expect(overlaps(button.getBoundingClientRect(), g.querySelector('#row .ma-list-end')!.getBoundingClientRect()), 'button clear of end').to.be.false;
        expect(overlaps(button.getBoundingClientRect(), g.querySelector('#after')!.getBoundingClientRect()), 'button clear of the next row').to.be.false;
        expect(document.documentElement.scrollWidth, 'no new sideways scroll').to.equal(before.scroll);
        expect(document.documentElement.scrollWidth).to.be.at.most(width);
      }
      // Open and direct-button forms keep their own layout and focus room.
      const openFull = html`<button type="button" class="ma-id" data-full=${full} aria-expanded="true" title=${full}><span>b-9fx1</span></button>`;
      const direct = html`<button type="button" class="ma-list-id ma-id" data-full=${full} aria-expanded="false" title=${full}><span>b-9fx1</span></button>`;
      const other = await fixture<HTMLElement>(html`<main class="ma-grid"><section class="ma-sub" style="grid-column: 2 / -2"><ul class="ma-list">
        <li id="open-row"><span class="ma-list-id">${openFull}</span><span class="ma-list-name">Open</span><span class="ma-list-end"><span>ok</span></span></li>
        <li id="direct-row">${direct}<span class="ma-list-name">Direct</span><span class="ma-list-end"><span>ok</span></span></li>
      </ul></section></main>`);
      await frames();
      for (const id of ['#open-row', '#direct-row'] as const) {
        const row = other.querySelector<HTMLElement>(id)!;
        const b = row.querySelector<HTMLButtonElement>('button.ma-id')!;
        const holder = id === '#open-row' ? b.parentElement! : b;
        const style = getComputedStyle(holder);
        expect(style.padding, `${id} unfocused padding`).to.equal('0px');
        const beforeFocus = { row: row.getBoundingClientRect(), button: b.getBoundingClientRect(), grid: style.gridColumn, overflow: style.overflow };
        b.focus({ focusVisible: true } as FocusOptions);
        await frames();
        expect(b.matches(':focus-visible'), `${id} focus visible`).to.be.true;
        expect(getComputedStyle(holder).padding, `${id} focus adds no focus room`).to.equal('0px');
        expect(getComputedStyle(holder).gridColumn, `${id} grid column stays`).to.equal(beforeFocus.grid);
        expect(getComputedStyle(holder).overflow, `${id} overflow stays`).to.equal(beforeFocus.overflow);
        expect(row.getBoundingClientRect().height, `${id} row height stays`).to.be.closeTo(beforeFocus.row.height, .5);
        expect(b.getBoundingClientRect().left, `${id} button left stays`).to.be.closeTo(beforeFocus.button.left, .5);
      }
      expect(document.documentElement.scrollWidth).to.be.at.most(width);
    });
  }

  /* a realistic long closed id (a 10-character prefix) overflows the narrow id column at 1280;
     focusing it clamps the button to the cell for the ring without unclipping the label or moving
     the row */
  it('keeps the ring whole for a realistic long collapsed id at 1280 while it stays clipped unfocused', async () => {
    await setViewport({ width: 1280, height: 900 });
    const full = 'b-9fx1c02e77a4';
    const label = 'b-9fx1c02e';
    const g = await fixture<HTMLElement>(html`<main class="ma-grid">
      <button id="before" type="button">before</button>
      <ul class="ma-list">
        <li id="row"><span class="ma-list-id" id="cell"><button type="button" class="ma-id" data-full=${full} aria-expanded="false" title=${full}><span>${label}</span></button></span><span class="ma-list-name">Build</span><span class="ma-list-end"><span class="ma-chip" data-shape="circle">Passed</span></span></li>
        <li id="after"><span class="ma-list-id">k-41aa</span><span class="ma-list-name">next row</span><span class="ma-list-end"><span>ok</span></span></li>
      </ul>
      <button id="after-button" type="button">after</button>
    </main>`);
    await frames();
    const cell = g.querySelector<HTMLElement>('#cell')!;
    const button = cell.querySelector<HTMLButtonElement>('button')!;
    const unfocused = {
      button: button.getBoundingClientRect(), cell: cell.getBoundingClientRect(),
      row: g.querySelector('#row')!.getBoundingClientRect(), name: g.querySelector('#row .ma-list-name')!.getBoundingClientRect(),
      end: g.querySelector('#row .ma-list-end')!.getBoundingClientRect(), after: g.querySelector('#after')!.getBoundingClientRect(),
      scroll: document.documentElement.scrollWidth,
    };
    expect(getComputedStyle(cell).overflowX, 'unfocused cell clips').to.equal('hidden');
    expect(button.getBoundingClientRect().right, 'unfocused label runs past the cell before clipping').to.be.above(unfocused.cell.right + .5);
    expect(cell.scrollWidth, 'unfocused cell has clipped overflow').to.be.above(cell.clientWidth);
    const sides = await ringAround(button, async () => {
      g.querySelector<HTMLElement>('#before')!.focus();
      await frames();
      await sendKeys({ press: 'Tab' });
    });
    for (const side of ['left', 'right', 'top', 'bottom'] as const) expect(sides[side], `${side} ring`).to.be.above(0);
    expect(button.getBoundingClientRect().width, 'focused button takes the cell width').to.be.at.most(unfocused.cell.width + .5);
    expect(button.getBoundingClientRect().left, 'button left stays').to.be.closeTo(unfocused.button.left, .5);
    expect(button.getBoundingClientRect().height, 'button height stays').to.be.closeTo(unfocused.button.height, .5);
    expect(button.scrollWidth, 'label still clipped inside the focused button').to.be.above(button.clientWidth);
    expect(g.querySelector('#row')!.getBoundingClientRect().height, 'row height stays').to.be.closeTo(unfocused.row.height, .5);
    expect(g.querySelector('#row .ma-list-name')!.getBoundingClientRect().left, 'name left stays').to.be.closeTo(unfocused.name.left, .5);
    expect(g.querySelector('#row .ma-list-end')!.getBoundingClientRect().left, 'end left stays').to.be.closeTo(unfocused.end.left, .5);
    expect(g.querySelector('#after')!.getBoundingClientRect().top, 'next row stays').to.be.closeTo(unfocused.after.top, .5);
    expect(overlaps(button.getBoundingClientRect(), g.querySelector('#row .ma-list-name')!.getBoundingClientRect()), 'button clear of name').to.be.false;
    expect(overlaps(button.getBoundingClientRect(), g.querySelector('#row .ma-list-end')!.getBoundingClientRect()), 'button clear of end').to.be.false;
    expect(document.documentElement.scrollWidth, 'no new scroll').to.equal(unfocused.scroll);
  });

  /* RTL moves the cell's end to the physical left, so the focused clip-path must swap start and
     end; a documented 6-character collapsed id keeps its ring whole in both Tab directions */
  for (const width of [195, 320, 390, 1280]) {
    it(`shows a collapsed list id button's whole focus ring in RTL by Tab and Shift+Tab at ${width}`, async () => {
      await setViewport({ width, height: 1000 });
      const full = 'b-9fx1c02e77a4';
      const open = html`<button type="button" class="ma-id" data-full=${full} aria-expanded="false" title=${full}><span>b-9fx1</span></button>`;
      const g = await fixture<HTMLElement>(html`<main class="ma-grid" dir="rtl">
        <button id="before" type="button">before</button>
        <ul class="ma-list" id="list">
          <li id="row"><span class="ma-list-id" id="cell">${open}</span><span class="ma-list-name">Nightly build</span><span class="ma-list-end"><span class="ma-chip" data-shape="circle">Passed</span></span><span class="ma-list-sub"><span>main</span><span>3 min</span></span></li>
          <li id="long"><span class="ma-list-id" id="long-id">b-9fx1c02e77a4</span><span class="ma-list-name">Long id row</span><span class="ma-list-end"><span>ok</span></span></li>
          <li id="after"><span class="ma-list-id">k-41aa</span><span class="ma-list-name">next row</span><span class="ma-list-end"><span>ok</span></span></li>
        </ul>
        <button id="after-button" type="button">after</button>
      </main>`);
      await frames();
      const button = g.querySelector<HTMLButtonElement>('#cell button')!;
      const cell = g.querySelector<HTMLElement>('#cell')!;
      const longId = g.querySelector<HTMLElement>('#long-id')!;
      expect(cell.matches(':focus-within'), 'cell starts unfocused').to.be.false;
      expect(getComputedStyle(cell).padding, 'unfocused cell has no focus room').to.equal('0px');
      expect(getComputedStyle(cell).overflowX, 'unfocused cell clips').to.equal('hidden');
      expect(getComputedStyle(longId).overflowX, 'unfocused long id clips').to.equal('hidden');
      const before = {
        button: button.getBoundingClientRect(), row: g.querySelector('#row')!.getBoundingClientRect(),
        name: g.querySelector('#row .ma-list-name')!.getBoundingClientRect(),
        long: longId.getBoundingClientRect(), after: g.querySelector('#after')!.getBoundingClientRect(),
        scroll: document.documentElement.scrollWidth,
      };
      for (const dir of ['forward', 'reverse'] as const) {
        const sides = await ringAround(button, async () => {
          if (dir === 'forward') {
            g.querySelector<HTMLElement>('#before')!.focus();
            await frames();
            await sendKeys({ press: 'Tab' });
          } else {
            g.querySelector<HTMLElement>('#after-button')!.focus();
            await frames();
            await sendKeys({ down: 'Shift' });
            await sendKeys({ press: 'Tab' });
            await sendKeys({ up: 'Shift' });
          }
        });
        expect(document.activeElement, `${dir}: focus reached the collapsed id`).to.equal(button);
        for (const side of ['left', 'right', 'top', 'bottom'] as const) expect(sides[side], `${dir}: ${side} ring`).to.be.above(0);
        expect(g.querySelector('#row')!.getBoundingClientRect().height, 'row height').to.be.closeTo(before.row.height, .5);
        expect(g.querySelector('#row')!.getBoundingClientRect().top, 'row top').to.be.closeTo(before.row.top, .5);
        expect(button.getBoundingClientRect().left, 'button left').to.be.closeTo(before.button.left, .5);
        expect(button.getBoundingClientRect().top, 'button top').to.be.closeTo(before.button.top, .5);
        expect(g.querySelector('#row .ma-list-name')!.getBoundingClientRect().left, 'name left').to.be.closeTo(before.name.left, .5);
        expect(g.querySelector('#row .ma-list-name')!.getBoundingClientRect().top, 'name top').to.be.closeTo(before.name.top, .5);
        expect(longId.getBoundingClientRect().top, 'long row stays').to.be.closeTo(before.long.top, .5);
        expect(g.querySelector('#after')!.getBoundingClientRect().top, 'adjacent row stays').to.be.closeTo(before.after.top, .5);
        expect(overlaps(button.getBoundingClientRect(), g.querySelector('#row .ma-list-name')!.getBoundingClientRect()), 'button clear of name').to.be.false;
        expect(overlaps(button.getBoundingClientRect(), g.querySelector('#row .ma-list-end')!.getBoundingClientRect()), 'button clear of end').to.be.false;
        expect(overlaps(button.getBoundingClientRect(), g.querySelector('#after')!.getBoundingClientRect()), 'button clear of the next row').to.be.false;
        expect(document.documentElement.scrollWidth, 'no new sideways scroll').to.equal(before.scroll);
        expect(document.documentElement.scrollWidth).to.be.at.most(width);
      }
    });
  }

  /* the ring must not depend on overflow-clip-margin (not in Safari): forcing it to zero leaves
     the wrapper's visible overflow and clip-path to paint all four sides in LTR and RTL */
  for (const dir of ['ltr', 'rtl'] as const) {
    it(`shows a collapsed list id button's ring without overflow-clip-margin in ${dir} at 320`, async () => {
      await setViewport({ width: 320, height: 900 });
      const style = document.createElement('style');
      style.textContent = ':where(.ma-list-id) { overflow-clip-margin: 0 !important; }';
      document.head.append(style);
      try {
        const full = 'b-9fx1c02e77a4';
        const g = await fixture<HTMLElement>(html`<main class="ma-grid" dir=${dir}>
          <button id="before" type="button">before</button>
          <ul class="ma-list"><li><span class="ma-list-id" id="cell"><button type="button" class="ma-id" data-full=${full} aria-expanded="false" title=${full}><span>b-9fx1</span></button></span><span class="ma-list-name">Nightly build</span><span class="ma-list-end"><span class="ma-chip" data-shape="circle">Passed</span></span></li></ul>
          <button id="after-button" type="button">after</button>
        </main>`);
        await frames();
        const cell = g.querySelector<HTMLElement>('#cell')!;
        const button = cell.querySelector<HTMLButtonElement>('button')!;
        const sides = await ringAround(button, async () => {
          g.querySelector<HTMLElement>('#before')!.focus();
          await frames();
          await sendKeys({ press: 'Tab' });
        });
        expect(cell.matches(':focus-within'), 'wrapper is focused').to.be.true;
        expect(getComputedStyle(cell).overflowY, 'focused wrapper opens overflow').to.equal('visible');
        for (const side of ['left', 'right', 'top', 'bottom'] as const) expect(sides[side], `${side} ring`).to.be.above(0);
        expect(document.documentElement.scrollWidth).to.be.at.most(320);
      } finally { style.remove(); }
    });
  }

  /* reviewer round-4 must-fix 1 and 2: an open id (in id, with or without Retry) and a closed or
     open id button in name show their rings all round, in both themes, without moving their rows */
  for (const theme of ['ma-light', 'ma-dark']) for (const width of [320, 390, 195, 1280]) {
    it(`shows the ring all round an open id and a closed id in name at ${width}, ${theme}`, async () => {
      const root = document.documentElement, was = root.className;
      root.className = theme;
      document.body.style.paddingTop = '16px';
      try {
        await setViewport({ width, height: 1200 });
        const full = 'b-9fx1c02e77a4';
        const openId = html`<button slot="id" type="button" class="ma-id" data-full=${full} aria-expanded="true" title=${full}><span>b-9fx1</span></button>`;
        const openName = html`<button type="button" class="ma-id" data-full=${full} aria-expanded="true" title=${full}><span>b-9fx1</span></button>`;
        const g = await page(html`
          <ma-row state="passed">${openId}feat/invoice-currency<span slot="sub">eu-west</span><span slot="end">2s</span></ma-row>
          <ma-row state="passed">${openId}feat/invoice-currency<span slot="sub">eu-west</span><button slot="end" type="button" class="ma-btn ma-quiet">Retry</button></ma-row>
          <ma-row state="passed"><span slot="id">#1</span><button type="button" class="ma-id">b-9fx1</button><span slot="sub">eu-west</span><span slot="end">2s</span></ma-row>
          <ma-row state="passed"><span slot="id">#2</span><button type="button" class="ma-id" data-full=${full} aria-expanded="false" title=${full}><span>b-9fx1</span></button><span slot="sub">eu-west</span><span slot="end">2s</span></ma-row>
          <ma-row state="passed"><span slot="id">#3</span>${openName}<span slot="sub">eu-west</span><span slot="end">2s</span></ma-row>`);
        await frames();
        const rows = [...g.querySelectorAll('ma-row')];
        const heights = rows.map(r => r.getBoundingClientRect().height);
        const tops = rows.map(r => r.getBoundingClientRect().top);
        const buttons = [...g.querySelectorAll<HTMLElement>('button.ma-id')];
        expect(buttons, 'five id buttons').to.have.length(5);
        for (const [i, b] of buttons.entries()) {
          const sides = await ringAround(b);
          const where = `button ${i} at ${width} ${theme}`;
          expect(sides.left, `left of ${where}`).to.be.above(0);
          expect(sides.right, `right of ${where}`).to.be.above(0);
          expect(sides.top, `top of ${where}`).to.be.above(0);
          expect(sides.bottom, `bottom of ${where}`).to.be.above(0);
          expect(rows[i]!.getBoundingClientRect().height, `row height for ${where}`).to.be.closeTo(heights[i]!, .5);
          expect(rows[i]!.getBoundingClientRect().top, `row top for ${where}`).to.be.closeTo(tops[i]!, .5);
        }
        expect(document.documentElement.scrollWidth).to.be.at.most(width);
      } finally {
        (document.activeElement as HTMLElement | null)?.blur();
        root.className = was;
        document.body.style.removeProperty('padding-top');
      }
    });
  }

  /* reviewer round-5 must-fix: a button directly in id hangs below the line; its focused column
     must not cut the button or its ring at control 3 and 4, keyboard or pointer focus */
  const bottomStrip = (b: HTMLElement) => {
    const r = b.getBoundingClientRect();
    return pixelsIn(Math.ceil(r.left + r.width * .3), Math.floor(r.bottom - 4), Math.max(1, Math.floor(r.width * .4)), 4);
  };
  for (const width of [390, 1280]) for (const control of [3, 4]) {
    it(`keeps a button directly in id whole when focused at ${width} with --ma-control ${control}`, async () => {
      const root = document.documentElement;
      root.style.setProperty('--ma-control', String(control));
      try {
        await setViewport({ width, height: 1000 });
        const g = await page(html`
          <ma-row state="passed"><button slot="id" type="button" class="ma-btn ma-quiet">Log</button>feat/invoice-currency<span slot="sub">eu-west</span><span slot="end">2s</span></ma-row>
          <div style="grid-column: 1 / -1; height: 20px"></div>
          <ma-row state="passed"><button slot="id" type="button">Log</button>plain button<span slot="sub">eu-west</span><span slot="end">2s</span></ma-row>
          <div style="grid-column: 1 / -1; height: 20px"></div>
          <ma-row state="passed"><ma-button slot="id" variant="quiet">Log</ma-button>button element<span slot="sub">eu-west</span><span slot="end">2s</span></ma-row>`);
        await Promise.all([...g.querySelectorAll('ma-button')].map(b => (b as HTMLElement & { updateComplete: Promise<unknown> }).updateComplete));
        await frames();
        const settle = async (el: HTMLElement) => {
          await frames();
          for (const a of el.getAnimations({ subtree: true })) { try { a.finish(); } catch { /* idle */ } }
          await frames();
        };
        const controls = [...g.querySelectorAll<HTMLElement>('button[slot=id], ma-button[slot=id]')];
        expect(controls, 'three controls in id').to.have.length(3);
        for (const [i, el] of controls.entries()) {
          const target = el.localName === 'ma-button' ? el.shadowRoot!.querySelector<HTMLElement>('button')! : el;
          const row = el.closest('ma-row')!;
          (document.activeElement as HTMLElement | null)?.blur();
          await frames();
          const before = { rowH: row.getBoundingClientRect().height, rowTop: row.getBoundingClientRect().top, rect: target.getBoundingClientRect(), strip: await bottomStrip(target) };
          const sides = await ringAround(target);
          const where = `control ${i} at ${width}/${control}`;
          expect(sides.bottom, `ring bottom ${where}`).to.be.above(0);
          if (width === 1280) {
            expect(sides.left, `ring left ${where}`).to.be.above(0);
            expect(sides.right, `ring right ${where}`).to.be.above(0);
            expect(sides.top, `ring top ${where}`).to.be.above(0);
          }
          expect(differ(before.strip, await bottomStrip(target)), `button bottom paints while keyboard-focused ${where}`).to.be.at.most(10);
          expect(row.getBoundingClientRect().height, `row height ${where}`).to.be.closeTo(before.rowH, .5);
          expect(row.getBoundingClientRect().top, `row top ${where}`).to.be.closeTo(before.rowTop, .5);
          expect(target.getBoundingClientRect().bottom, `button bottom position ${where}`).to.be.closeTo(before.rect.bottom, .5);
          (document.activeElement as HTMLElement | null)?.blur();
          await frames();
          const pre = { strip: await bottomStrip(target), rowH: row.getBoundingClientRect().height, rowTop: row.getBoundingClientRect().top, rect: target.getBoundingClientRect() };
          await sendMouse({ type: 'click', position: [Math.round(pre.rect.left + pre.rect.width / 2), Math.round(pre.rect.top + pre.rect.height / 2)] });
          expect(el.matches(':focus-within'), `pointer focus ${where}`).to.be.true;
          await resetMouse();
          await settle(target);
          expect(differ(pre.strip, await bottomStrip(target)), `button bottom paints while pointer-focused ${where}`).to.be.at.most(10);
          expect(row.getBoundingClientRect().height, `row height pointer ${where}`).to.be.closeTo(pre.rowH, .5);
          expect(row.getBoundingClientRect().top, `row top pointer ${where}`).to.be.closeTo(pre.rowTop, .5);
          expect(target.getBoundingClientRect().bottom, `button bottom position pointer ${where}`).to.be.closeTo(pre.rect.bottom, .5);
        }
        expect(document.documentElement.scrollWidth).to.be.at.most(width);
      } finally {
        (document.activeElement as HTMLElement | null)?.blur();
        root.style.removeProperty('--ma-control');
        await resetMouse();
      }
    });
  }

  for (const width of [320, 390, 195]) for (const control of [3, 4]) {
    it(`keeps an end button clear of the name in failed and needs-you rows at ${width} with --ma-control ${control}`, async () => {
      document.documentElement.style.setProperty('--ma-control', String(control));
      try {
        await setViewport({ width, height: 900 });
        const g = await page(html`
          <ma-row state="failed"><span slot="id">#4811</span>fix<span slot="sub">${why}</span><button slot="end" type="button" class="ma-btn ma-quiet">Retry</button></ma-row>
          <ma-row state="needs-you"><span slot="id">#4812</span>fix<span slot="sub">eu-west</span><button slot="end" type="button" class="ma-btn ma-quiet">Approve</button></ma-row>
          <ma-row state="failed"><span slot="id">#4813</span>fix<span slot="sub">${why}</span><ma-button slot="end" variant="quiet">Retry</ma-button></ma-row>
          <ma-row state="needs-you"><span slot="id">#4814</span>fix<span slot="sub">eu-west</span><ma-button slot="end" variant="quiet">Approve</ma-button></ma-row>`);
        await frames();
        for (const r of g.querySelectorAll('ma-row')) {
          const button = r.querySelector('[slot=end]')!.getBoundingClientRect();
          const name = part(r, 'name').getBoundingClientRect(), sub = part(r, 'sub').getBoundingClientRect();
          const box = r.getBoundingClientRect();
          expect(button.left, 'button inside the row').to.be.at.least(box.left - .5);
          expect(button.right, 'button inside the row').to.be.at.most(box.right + .5);
          expect(overlaps(button, name), 'button over the name').to.be.false;
          if (r.hasAttribute('data-end-split')) {
            expect(overlaps(button, sub), 'wrapped button over the sub line').to.be.false;
            expect(button.bottom, 'wrapped button inside the row').to.be.at.most(box.bottom + .5);
            expect(sub.top - button.bottom, 'wrapped button clear of the sub line').to.be.at.least(halfBaselinePx(r) - .5);
          }
          expect(onRhythm(r).ok, `rhythm ${onRhythm(r).units}`).to.be.true;
        }
        expect(checkPage(g).map(f => f.detail)).to.deep.equal([]);
        expect(document.documentElement.scrollWidth).to.be.at.most(width);
      } finally { document.documentElement.style.removeProperty('--ma-control'); }
    });
  }

  it('keeps held and overrun clear of the sub line at 195, the word wrapping in its own column', async () => {
    await setViewport({ width: 195, height: 900 });
    const g = await page(html`
      <ma-row state="needs-you" progress-kind="held" progress="1" total="3"><span slot="id">#1</span>deploy<span slot="sub">eu-west</span><span slot="end">0:41</span></ma-row>
      <ma-row state="running" progress-kind="estimate" progress="13" total="11"><span slot="id">#2</span>deploy<span slot="sub">eu-west</span><span slot="end">0:41</span></ma-row>`);
    await frames();
    const [held, overrun] = g.querySelectorAll('ma-row');
    for (const r of [held!, overrun!]) {
      const word = part(r, 'progress-word').getBoundingClientRect(), sub = part(r, 'sub').getBoundingClientRect(), end = part(r, 'end').getBoundingClientRect(), box = r.getBoundingClientRect();
      expect(word.left, 'word clear of the sub line').to.be.at.least(sub.right - .5);
      expect(overlaps(word, sub), 'word over the sub line').to.be.false;
      expect(overlaps(word, end), 'word over the end value').to.be.false;
      expect(word.right, 'word inside the row').to.be.at.most(box.right + .5);
      expect(word.left, 'word inside the row').to.be.at.least(box.left - .5);
      expect(onRhythm(r).ok, `rhythm ${onRhythm(r).units}`).to.be.true;
      expect(r.scrollWidth, 'row not cut sideways').to.be.at.most(r.clientWidth + 1);
    }
    const wordLines = (r: Element) => {
      const range = document.createRange(); range.selectNodeContents(r.shadowRoot!.querySelector('[part=progress-word]')!);
      return new Set([...range.getClientRects()].map(q => Math.round(q.top))).size;
    };
    expect(wordLines(held!)).to.equal(1);
    expect(wordLines(overrun!)).to.be.above(1);
    expect(overrun!.getBoundingClientRect().height).to.be.above(held!.getBoundingClientRect().height);
    expect(checkPage(g).map(f => f.detail)).to.deep.equal([]);
  });

  /* reviewer round-2 must-fix 3: a button in the id column wraps inside it, ring whole at 320 and 195 */
  for (const width of [320, 390, 195, 1280]) {
    it(`shows a wrapped id button's focus ring all round, with the name on the first line, at ${width}`, async () => {
      await setViewport({ width, height: 900 });
      await fixture<HTMLElement>(html`<main class="ma-grid"><div class="ma-sub" style="grid-column: 2 / -2">
        <ma-row state="passed"><button slot="id" type="button" class="ma-id">b-9fx1c02e77a4</button>release<span slot="sub">eu-west</span><span slot="end">2s</span></ma-row>
      </div></main>`);
      await frames();
      const row = document.querySelector('ma-row')!;
      const button = row.querySelector<HTMLElement>('button.ma-id')!;
      const idRect = part(row, 'id').getBoundingClientRect(), name = nameAt(row), box = row.getBoundingClientRect();
      const range = document.createRange(); range.selectNodeContents(button);
      expect(new Set([...range.getClientRects()].map(q => Math.round(q.top))).size, 'button wraps').to.be.above(1);
      expect(button.getBoundingClientRect().left, 'button inside the row').to.be.at.least(box.left - .5);
      expect(button.getBoundingClientRect().right, 'button clear of the name').to.be.at.most(name.left - 1);
      expect(idRect.right, 'id column clear of the name').to.be.at.most(name.left - 1);
      expect(name.top, 'name on the state mark line').to.be.closeTo(part(row, 'state').getBoundingClientRect().top, 1);
      expect(onRhythm(row).ok, `rhythm ${onRhythm(row).units}`).to.be.true;
      expect(checkPage(document.body).map(f => f.detail)).to.deep.equal([]);
      const sides = await ringAround(button);
      expect(sides.left, 'left ring').to.be.above(0);
      expect(sides.right, 'right ring').to.be.above(0);
      expect(sides.top, 'top ring').to.be.above(0);
      expect(sides.bottom, 'bottom ring').to.be.above(0);
      expect(document.documentElement.scrollWidth).to.be.at.most(width);
    });
  }

  /* reviewer round-2 must-fix 2 / round-3 A: focusing a link past an ellipsis paints it, in name and sub */
  for (const width of [320, 390, 195]) {
    it(`scrolls and paints a focused link past the ellipsis in name and sub at ${width}`, async () => {
      await setViewport({ width, height: 900 });
      const textBefore = 'feat/invoice-currency-conversion-for-european-customers-and-more-words-to-overflow';
      const g = await page(html`<ma-row state="passed"><span slot="id">#1</span>${textBefore} <a href="#x">open run</a><span slot="sub">${textBefore} <a href="#s">open sub</a></span><span slot="end">2s</span></ma-row>`);
      await frames();
      const row = g.querySelector('ma-row')!;
      for (const [slot, selector] of [['name', 'a[href="#x"]'], ['sub', 'a[href="#s"]']] as const) {
        (document.activeElement as HTMLElement | null)?.blur();
        await frames();
        const cell = part(row, slot), link = row.querySelector<HTMLElement>(selector)!;
        expect(link.getBoundingClientRect().left, `${slot} link starts past its box`).to.be.above(cell.getBoundingClientRect().right);
        link.focus({ focusVisible: true });
        await frames();
        expect(cell.scrollLeft, `${slot} scrolled to the link`).to.be.above(0);
        expect(getComputedStyle(cell).textOverflow, `${slot} ellipsis is off while focused`).to.equal('clip');
        const c = cell.getBoundingClientRect(), l = link.getBoundingClientRect();
        const visible = Math.min(c.right, l.right) - Math.max(c.left, l.left);
        expect(visible, `${slot} link visible in its box`).to.be.above(Math.min(l.width, c.width) - 8);
        expect(document.activeElement, `${slot} link focused`).to.equal(link);
        expect(getComputedStyle(link).outlineStyle, `${slot} focused link shows its outline`).to.not.equal('none');
        /* pixels inside the link's visible box: its text paints, not just its box scrolling */
        const x1 = Math.max(Math.ceil(l.left) + 2, Math.ceil(c.left) + 2), x2 = Math.min(Math.floor(l.right) - 2, Math.floor(c.right) - 2);
        const y1 = Math.max(Math.ceil(l.top) + 2, Math.ceil(c.top) + 2), y2 = Math.min(Math.floor(l.bottom) - 2, Math.floor(c.bottom) - 2);
        expect(x2 - x1, `${slot} sampled width`).to.be.above(4);
        expect(y2 - y1, `${slot} sampled height`).to.be.above(4);
        const ink = inkPixels(await pixelsIn(x1, y1, x2 - x1, y2 - y1));
        expect(ink, `${slot} link text paints`).to.be.above(10);
        expect(document.documentElement.scrollWidth).to.be.at.most(width);
      }
    });
  }

  /* ma-r2gw: a long name scrolled to its link must not paint over id, and the link and its ring
     must stay whole by Tab and Shift+Tab in both writing directions */
  for (const dir of ['ltr', 'rtl'] as const) for (const width of [195, 320] as const) {
    it(`keeps a scrolled name link clear of the id, with its ring whole, in ${dir} at ${width}`, async () => {
      await setViewport({ width, height: 900 });
      const g = await fixture<HTMLElement>(html`<div>
        <button id="before" type="button">before</button>
        <main class="ma-grid" dir=${dir}><div class="ma-sub" style="grid-column: 2 / -2">
          <ma-row state="passed"><span slot="id">#4811</span>feat/invoice-currency-conversion-for-european-customers-and-more-words-to-overflow <a href="#x">open run</a><span slot="end">2s</span></ma-row>
        </div></main>
        <button id="after" type="button">after</button>
      </div>`);
      await frames();
      const row = g.querySelector('ma-row')!, cell = part(row, 'name'), link = row.querySelector<HTMLElement>('a')!;
      const before = {
        row: row.getBoundingClientRect(), id: part(row, 'id').getBoundingClientRect(),
        sub: part(row, 'sub').getBoundingClientRect(), end: part(row, 'end').getBoundingClientRect(),
        name: cell.getBoundingClientRect(), scroll: document.documentElement.scrollWidth,
      };
      const ir = before.id, ix = Math.floor(ir.left), iy = Math.floor(ir.top);
      const iw = Math.ceil(ir.right) - ix, ih = Math.ceil(ir.bottom) - iy;
      for (const how of ['forward', 'reverse'] as const) {
        (document.activeElement as HTMLElement | null)?.blur(); await frames();
        const idBefore = await pixelsIn(ix, iy, iw, ih);
        g.querySelector<HTMLElement>(how === 'forward' ? '#before' : '#after')!.focus(); await frames();
        if (how === 'forward') await sendKeys({ press: 'Tab' });
        else { await sendKeys({ down: 'Shift' }); await sendKeys({ press: 'Tab' }); await sendKeys({ up: 'Shift' }); }
        await frames();
        expect(document.activeElement, `${how}: link focused`).to.equal(link);
        expect(link.matches(':focus-visible'), `${how}: focus visible`).to.be.true;
        expect(differ(idBefore, await pixelsIn(ix, iy, iw, ih)), `${how}: name ink paints over the id`).to.be.at.most(10);
        const c = cell.getBoundingClientRect(), l = link.getBoundingClientRect();
        expect(l.left - c.left, `${how}: link left clear`).to.be.at.least(4.5);
        expect(c.right - l.right, `${how}: link right clear`).to.be.at.least(4.5);
        expect(l.top - c.top, `${how}: link top clear`).to.be.at.least(4.5);
        expect(c.bottom - l.bottom, `${how}: link bottom clear`).to.be.at.least(4.5);
        const sides = await ringOutsideFocused(link);
        for (const side of ['left', 'right', 'top', 'bottom'] as const) expect(sides[side], `${how}: ${side} ring`).to.be.above(0);
        expect(row.getBoundingClientRect().height, `${how}: row height`).to.be.closeTo(before.row.height, .5);
        expect(row.getBoundingClientRect().top, `${how}: row top`).to.be.closeTo(before.row.top, .5);
        for (const slot of ['id', 'sub', 'end'] as const) {
          expect(part(row, slot).getBoundingClientRect().left, `${how}: ${slot} left`).to.be.closeTo(before[slot].left, .5);
          expect(part(row, slot).getBoundingClientRect().right, `${how}: ${slot} right`).to.be.closeTo(before[slot].right, .5);
        }
        expect(document.documentElement.scrollWidth, `${how}: page scroll`).to.equal(before.scroll);
      }
      g.querySelector<HTMLElement>('#before')!.focus(); await frames();
      expect(cell.scrollLeft, 'name resets after focus leaves').to.equal(0);
      expect(cell.hasAttribute('data-scrolled'), 'focus state clears').to.be.false;
      expect(cell.getBoundingClientRect().left, 'unfocused name left').to.be.closeTo(before.name.left, .5);
      expect(cell.getBoundingClientRect().right, 'unfocused name right').to.be.closeTo(before.name.right, .5);
    });
  }

  /* reviewer ma-r2gw: the focus room must stop at occupied end content, not print over a real end value */
  for (const dir of ['ltr', 'rtl'] as const) for (const width of [195, 320] as const) {
    it(`keeps a focused long name clear of a real end value in ${dir} at ${width}`, async () => {
      await setViewport({ width, height: 900 });
      const beforeText = 'feat/invoice-currency-conversion-for-european-customers-and-more-words-to-overflow';
      const afterText = ' trailing words after the link that keep the name long enough to scroll too';
      const g = await fixture<HTMLElement>(html`<div>
        <button id="before" type="button">before</button>
        <main class="ma-grid" dir=${dir}><div class="ma-sub" style="grid-column: 2 / -2">
          <ma-row state="passed"><span slot="id">#4811</span>${beforeText} <a href="#x">open run</a>${afterText}<span slot="sub">production</span><span slot="end">25 minutes</span></ma-row>
        </div></main>
      </div>`);
      await frames();
      const row = g.querySelector('ma-row')!, cell = part(row, 'name'), link = row.querySelector<HTMLElement>('a')!;
      const end = row.querySelector<HTMLElement>('[slot=end]')!;
      const before = {
        row: row.getBoundingClientRect(), id: part(row, 'id').getBoundingClientRect(),
        sub: part(row, 'sub').getBoundingClientRect(), end: end.getBoundingClientRect(),
        name: cell.getBoundingClientRect(), scroll: document.documentElement.scrollWidth,
      };
      const idR = before.id, ix = Math.floor(idR.left), iy = Math.floor(idR.top);
      const iw = Math.ceil(idR.right) - ix, ih = Math.ceil(idR.bottom) - iy;
      const endR = before.end, ex = Math.floor(endR.left), ey = Math.floor(endR.top);
      const ew = Math.ceil(endR.right) - ex, eh = Math.ceil(endR.bottom) - ey;
      const idBefore = await pixelsIn(ix, iy, iw, ih);
      const endBefore = await pixelsIn(ex, ey, ew, eh);
      g.querySelector<HTMLElement>('#before')!.focus(); await frames();
      await sendKeys({ press: 'Tab' });
      await frames();
      expect(document.activeElement, 'link focused').to.equal(link);
      expect(differ(idBefore, await pixelsIn(ix, iy, iw, ih)), 'name ink over the id').to.be.at.most(10);
      expect(differ(endBefore, await pixelsIn(ex, ey, ew, eh)), 'name ink over the end value').to.be.at.most(10);
      const c = cell.getBoundingClientRect(), er = end.getBoundingClientRect();
      if (dir === 'ltr') expect(c.right, 'name clip stops before the end value').to.be.at.most(er.left + .5);
      else expect(c.left, 'name clip stops before the end value').to.be.at.least(er.right - .5);
      if (width === 320) {
        const l = link.getBoundingClientRect();
        expect(l.left - c.left, 'link left clear').to.be.at.least(4.5);
        expect(c.right - l.right, 'link right clear').to.be.at.least(4.5);
        const sides = await ringOutsideFocused(link);
        for (const side of ['left', 'right', 'top', 'bottom'] as const) expect(sides[side], `${side} ring`).to.be.above(0);
      }
      expect(row.getBoundingClientRect().height, 'row height').to.be.closeTo(before.row.height, .5);
      expect(row.getBoundingClientRect().top, 'row top').to.be.closeTo(before.row.top, .5);
      for (const slot of ['id', 'sub'] as const) {
        expect(part(row, slot).getBoundingClientRect().left, `${slot} left`).to.be.closeTo(before[slot].left, .5);
        expect(part(row, slot).getBoundingClientRect().right, `${slot} right`).to.be.closeTo(before[slot].right, .5);
      }
      expect(end.getBoundingClientRect().left, 'end left').to.be.closeTo(before.end.left, .5);
      expect(end.getBoundingClientRect().right, 'end right').to.be.closeTo(before.end.right, .5);
      expect(document.documentElement.scrollWidth, 'page scroll').to.equal(before.scroll);
      g.querySelector<HTMLElement>('#before')!.focus(); await frames();
      expect(cell.scrollLeft, 'name resets after focus leaves').to.equal(0);
      expect(cell.hasAttribute('data-scrolled'), 'focus state clears').to.be.false;
      expect(cell.getBoundingClientRect().left, 'unfocused name left').to.be.closeTo(before.name.left, .5);
      expect(cell.getBoundingClientRect().right, 'unfocused name right').to.be.closeTo(before.name.right, .5);
    });
  }

  /* reviewer ma-r2gw: a same-line end control keeps the line split, row and sub geometry when the name focuses */
  for (const dir of ['ltr', 'rtl'] as const) {
    it(`keeps a same-line end control and the row split put when a long name link focuses in ${dir} at 320`, async () => {
      await setViewport({ width: 320, height: 900 });
      const beforeText = 'feat/invoice-currency-conversion-for-european-customers-and-more-words-to-overflow';
      const afterText = ' trailing words after the link that keep the name long enough to scroll too';
      const g = await fixture<HTMLElement>(html`<div>
        <button id="before" type="button">before</button>
        <main class="ma-grid" dir=${dir}><div class="ma-sub" style="grid-column: 2 / -2">
          <ma-row id="row" state="passed"><span slot="id">#4811</span>${beforeText} <a href="#x">open run</a>${afterText}<span slot="sub">production</span><button slot="end" type="button" class="ma-btn ma-quiet">Cancel</button></ma-row>
          <ma-row id="next" state="passed"><span slot="id">#4812</span>next row<span slot="sub">main</span><span slot="end">2s</span></ma-row>
        </div></main>
      </div>`);
      await frames();
      const row = g.querySelector<HTMLElement>('#row')!, next = g.querySelector<HTMLElement>('#next')!;
      const cell = part(row, 'name'), link = row.querySelector<HTMLElement>('a')!;
      const endButton = row.querySelector<HTMLButtonElement>('button[slot=end]')!;
      const before = {
        row: row.getBoundingClientRect(), nextTop: next.getBoundingClientRect().top,
        id: part(row, 'id').getBoundingClientRect(), sub: part(row, 'sub').getBoundingClientRect(),
        end: endButton.getBoundingClientRect(), name: cell.getBoundingClientRect(),
        split: row.hasAttribute('data-end-split'), scroll: document.documentElement.scrollWidth,
      };
      expect(before.end.top, 'Cancel starts on the name line').to.be.below(before.name.bottom);
      const endR = before.end, ex = Math.floor(endR.left), ey = Math.floor(endR.top);
      const ew = Math.ceil(endR.right) - ex, eh = Math.ceil(endR.bottom) - ey;
      const idR = before.id, ix = Math.floor(idR.left), iy = Math.floor(idR.top);
      const iw = Math.ceil(idR.right) - ix, ih = Math.ceil(idR.bottom) - iy;
      const idBefore = await pixelsIn(ix, iy, iw, ih);
      const endBefore = await pixelsIn(ex, ey, ew, eh);
      g.querySelector<HTMLElement>('#before')!.focus(); await frames();
      await sendKeys({ press: 'Tab' });
      await frames();
      expect(document.activeElement, 'link focused').to.equal(link);
      expect(differ(idBefore, await pixelsIn(ix, iy, iw, ih)), 'name ink over the id').to.be.at.most(10);
      expect(differ(endBefore, await pixelsIn(ex, ey, ew, eh)), 'name ink over Cancel').to.be.at.most(10);
      expect(row.hasAttribute('data-end-split'), 'line split stays put').to.equal(before.split);
      expect(row.getBoundingClientRect().height, 'row height stays').to.be.closeTo(before.row.height, .5);
      expect(row.getBoundingClientRect().top, 'row top stays').to.be.closeTo(before.row.top, .5);
      expect(next.getBoundingClientRect().top, 'row below stays').to.be.closeTo(before.nextTop, .5);
      expect(part(row, 'sub').getBoundingClientRect().left, 'sub left stays').to.be.closeTo(before.sub.left, .5);
      expect(part(row, 'sub').getBoundingClientRect().right, 'sub right stays').to.be.closeTo(before.sub.right, .5);
      expect(part(row, 'sub').getBoundingClientRect().top, 'sub top stays').to.be.closeTo(before.sub.top, .5);
      expect(endButton.getBoundingClientRect().left, 'end left stays').to.be.closeTo(before.end.left, .5);
      expect(endButton.getBoundingClientRect().top, 'end top stays').to.be.closeTo(before.end.top, .5);
      const c = cell.getBoundingClientRect(), l = link.getBoundingClientRect(), er = endButton.getBoundingClientRect();
      if (dir === 'ltr') expect(c.right, 'name clip stops before Cancel').to.be.at.most(er.left + .5);
      else expect(c.left, 'name clip stops before Cancel').to.be.at.least(er.right - .5);
      expect(l.left - c.left, 'link left clear').to.be.at.least(4.5);
      expect(c.right - l.right, 'link right clear').to.be.at.least(4.5);
      const sides = await ringOutsideFocused(link);
      for (const side of ['left', 'right', 'top', 'bottom'] as const) expect(sides[side], `${side} ring`).to.be.above(0);
      expect(document.documentElement.scrollWidth, 'page scroll').to.equal(before.scroll);
      g.querySelector<HTMLElement>('#before')!.focus(); await frames();
      expect(cell.scrollLeft, 'name resets after focus leaves').to.equal(0);
      expect(row.getBoundingClientRect().height, 'row height stays after blur').to.be.closeTo(before.row.height, .5);
      expect(next.getBoundingClientRect().top, 'row below stays after blur').to.be.closeTo(before.nextTop, .5);
      expect(cell.getBoundingClientRect().left, 'unfocused name left').to.be.closeTo(before.name.left, .5);
    });
  }

  /* reviewer ma-r2gw round 3: an already-focused name must refresh its end room when live end content grows */
  for (const dir of ['ltr', 'rtl'] as const) for (const how of ['forward', 'reverse'] as const) {
    it(`refreshes the name end room when a focused end value grows in ${dir} by ${how}`, async () => {
      await setViewport({ width: 320, height: 900 });
      const beforeText = 'feat/invoice-currency-conversion-for-european-customers-and-more-words-to-overflow';
      const afterText = ' trailing words after the link that keep the name long enough to scroll too';
      const g = await fixture<HTMLElement>(html`<div>
        <button id="before" type="button">before</button>
        <main class="ma-grid" dir=${dir}><div class="ma-sub" style="grid-column: 2 / -2">
          <ma-row id="row" state="passed"><span slot="id">#4811</span>${beforeText} <a href="#x">open run</a>${afterText}<span slot="sub">production</span><span slot="end" id="end">2s</span></ma-row>
          <ma-row id="next" state="passed"><span slot="id">#4812</span>next row<span slot="sub">main</span><span slot="end">2s</span></ma-row>
        </div></main>
        <button id="after" type="button">after</button>
      </div>`);
      await frames();
      const row = g.querySelector<HTMLElement>('#row')!, next = g.querySelector<HTMLElement>('#next')!;
      const cell = part(row, 'name'), link = row.querySelector<HTMLElement>('a')!;
      const end = row.querySelector<HTMLElement>('#end')!;
      const before = {
        row: row.getBoundingClientRect(), nextTop: next.getBoundingClientRect().top,
        id: part(row, 'id').getBoundingClientRect(), sub: part(row, 'sub').getBoundingClientRect(),
        name: cell.getBoundingClientRect(), scroll: document.documentElement.scrollWidth,
        split: row.hasAttribute('data-end-split'),
      };
      g.querySelector<HTMLElement>(how === 'forward' ? '#before' : '#after')!.focus(); await frames();
      if (how === 'forward') await sendKeys({ press: 'Tab' });
      else { await sendKeys({ down: 'Shift' }); await sendKeys({ press: 'Tab' }); await sendKeys({ up: 'Shift' }); }
      await frames();
      expect(document.activeElement, 'link focused before the end changes').to.equal(link);
      expect(getComputedStyle(cell).getPropertyValue('--ma-name-end-room').trim(), 'initial end room').to.equal('24px');
      end.textContent = '25 minutes';
      for (let i = 0; i < 10; i++) await nextFrame();
      expect(document.activeElement, 'focus stays on the link as the end grows').to.equal(link);
      expect(link.matches(':focus-visible'), 'focus stays visible').to.be.true;
      expect(parseFloat(getComputedStyle(cell).getPropertyValue('--ma-name-end-room')), 'end room refreshed').to.be.below(24);
      const c = cell.getBoundingClientRect(), er = end.getBoundingClientRect(), l = link.getBoundingClientRect();
      if (dir === 'ltr') expect(c.right, 'name clip stops before grown end').to.be.at.most(er.left + .5);
      else expect(c.left, 'name clip stops before grown end').to.be.at.least(er.right - .5);
      expect(l.left - c.left, 'link left clear').to.be.at.least(4.5);
      expect(c.right - l.right, 'link right clear').to.be.at.least(4.5);
      const sides = await ringOutsideFocused(link);
      for (const side of ['left', 'right', 'top', 'bottom'] as const) expect(sides[side], `${side} ring`).to.be.above(0);
      expect(row.hasAttribute('data-end-split'), 'line split stays put').to.equal(before.split);
      expect(row.getBoundingClientRect().height, 'row height stays').to.be.closeTo(before.row.height, .5);
      expect(next.getBoundingClientRect().top, 'row below stays').to.be.closeTo(before.nextTop, .5);
      for (const slot of ['id', 'sub'] as const) {
        expect(part(row, slot).getBoundingClientRect().left, `${slot} left stays`).to.be.closeTo(before[slot].left, .5);
        expect(part(row, slot).getBoundingClientRect().right, `${slot} right stays`).to.be.closeTo(before[slot].right, .5);
      }
      expect(document.documentElement.scrollWidth, 'page scroll stays').to.equal(before.scroll);
      const ex = Math.floor(er.left), ey = Math.floor(er.top);
      const ew = Math.ceil(er.right) - ex, eh = Math.ceil(er.bottom) - ey;
      const idR = before.id, ix = Math.floor(idR.left), iy = Math.floor(idR.top);
      const iw = Math.ceil(idR.right) - ix, ih = Math.ceil(idR.bottom) - iy;
      const endFocused = await pixelsIn(ex, ey, ew, eh), idFocused = await pixelsIn(ix, iy, iw, ih);
      g.querySelector<HTMLElement>('#before')!.focus(); await frames();
      expect(differ(endFocused, await pixelsIn(ex, ey, ew, eh)), 'grown end paints unchanged').to.be.at.most(10);
      expect(differ(idFocused, await pixelsIn(ix, iy, iw, ih)), 'id paints unchanged').to.be.at.most(10);
      expect(cell.scrollLeft, 'name resets after focus leaves').to.equal(0);
      expect(cell.hasAttribute('data-scrolled'), 'focus state clears').to.be.false;
      expect(getComputedStyle(cell).getPropertyValue('--ma-name-end-room').trim(), 'end room clears').to.equal('');
      expect(cell.getBoundingClientRect().left, 'unfocused name left').to.be.closeTo(before.name.left, .5);
    });
  }

  for (const width of [320, 390, 1280]) {
    it(`restores the painted start of a scrolled name and sub after focus leaves at ${width}`, async () => {
      await setViewport({ width, height: 900 });
      const before = 'Beginning of this very long line '.repeat(20);
      const g = await page(html`<button id="outside">Outside</button><ma-row state="passed"><span slot="id">#1</span>${before}<a href="#name">Name link</a><span slot="sub">${before}<a href="#sub">Sub link</a></span><span slot="end">2s</span></ma-row>`);
      const row = g.querySelector('ma-row')!;
      for (const slot of ['name', 'sub'] as const) {
        const cell = part(row, slot), link = row.querySelector<HTMLElement>(`a[href="#${slot}"]`)!;
        link.focus(); await frames();
        expect(cell.scrollLeft, `${slot} scrolled`).to.be.above(0);
        g.querySelector<HTMLElement>('#outside')!.focus(); await frames();
        expect(cell.scrollLeft, `${slot} reset`).to.equal(0);
        const c = cell.getBoundingClientRect();
        const ink = inkPixels(await pixelsIn(Math.ceil(c.left) + 2, Math.ceil(c.top) + 2, Math.min(90, Math.floor(c.width) - 4), Math.floor(c.height) - 4));
        expect(ink, `${slot} start paints`).to.be.above(10);
      }
    });
  }

  for (const width of [320, 390, 1280]) {
    it(`keeps focused name and sub links visible across a tab switch at ${width}`, async () => {
      await setViewport({ width, height: 900 });
      const before = 'Beginning of this very long line '.repeat(20);
      const g = await page(html`<button id="outside">Outside</button><ma-row state="passed"><span slot="id">#1</span>${before}<a href="#name">Name link</a><span slot="sub">${before}<a href="#sub">Sub link</a></span><span slot="end">2s</span></ma-row>`);
      const row = g.querySelector('ma-row')!;
      for (const slot of ['name', 'sub'] as const) {
        const cell = part(row, slot), link = row.querySelector<HTMLElement>(`a[href="#${slot}"]`)!;
        link.focus(); await frames();
        const scroll = cell.scrollLeft;
        expect(scroll, `${slot} scrolled`).to.be.above(0);
        expect(await executeServerCommand<boolean, object>('switch-tab', {}), 'tab became inactive').to.be.true;
        await frames();
        expect(document.activeElement, `${slot} still focused`).to.equal(link);
        expect(cell.scrollLeft, `${slot} remains scrolled to focus`).to.equal(scroll);
        const c = cell.getBoundingClientRect(), l = link.getBoundingClientRect();
        expect(Math.min(c.right, l.right) - Math.max(c.left, l.left), `${slot} visible`).to.be.above(4);
        g.querySelector<HTMLElement>('#outside')!.focus(); await frames();
        expect(cell.scrollLeft, `${slot} reset on leaving`).to.equal(0);
      }
    });
  }

  /* reviewer round-3 B: focusing a control in a failed row's sub line does not move the row */
  for (const width of [320, 390, 195, 1280]) {
    it(`keeps a failed row's height when a control in its sub line has focus at ${width}`, async () => {
      await setViewport({ width, height: 900 });
      const why = 'staging · exit 1: baseline drift 2px in the header, on the second run too';
      const g = await page(html`
        <ma-row state="failed"><span slot="id">#4811</span>fix<span slot="sub"><a href="#why">open log</a> ${why}</span><span slot="end">0:41</span></ma-row>
        <ma-row state="passed"><span slot="id">#4812</span>next<span slot="sub">eu-west</span><span slot="end">1s</span></ma-row>`);
      await frames();
      const [row, next] = g.querySelectorAll('ma-row');
      const before = { h: row!.getBoundingClientRect().height, top: next!.getBoundingClientRect().top };
      row!.querySelector<HTMLElement>('a')!.focus({ focusVisible: true });
      await frames();
      expect(row!.getBoundingClientRect().height, 'failed row height').to.be.closeTo(before.h, .5);
      expect(next!.getBoundingClientRect().top, 'row below stays put').to.be.closeTo(before.top, .5);
      expect(onRhythm(row!).ok, `rhythm ${onRhythm(row!).units}`).to.be.true;
    });
  }

  /* reviewer round-3 D: focusing an open id leaves its width alone */
  for (const width of [320, 390, 195, 1280]) {
    it(`keeps an open id's width when it has focus at ${width}`, async () => {
      await setViewport({ width, height: 900 });
      const full = 'b-9fx1c02e77a4';
      const g = await page(html`<ma-row state="passed"><button slot="id" type="button" class="ma-id" data-full=${full} aria-expanded="true" title=${full}><span>${full.slice(0, 6)}</span></button>feat/invoice-currency<span slot="sub">eu-west</span><span slot="end">2s</span></ma-row>`);
      await frames();
      const row = g.querySelector('ma-row')!, id = part(row, 'id'), button = row.querySelector<HTMLElement>('button')!;
      const contentWidth = () => { const s = getComputedStyle(id); return id.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight); };
      const before = { content: contentWidth(), button: button.getBoundingClientRect().width, rowW: row.getBoundingClientRect().width, rowH: row.getBoundingClientRect().height };
      button.focus({ focusVisible: true });
      await frames();
      expect(contentWidth(), 'open id content width').to.be.closeTo(before.content, .5);
      expect(button.getBoundingClientRect().width, 'open id button width').to.be.closeTo(before.button, 1.5);
      expect(row.getBoundingClientRect().width, 'row width').to.be.closeTo(before.rowW, .5);
      expect(row.getBoundingClientRect().height, 'row height').to.be.closeTo(before.rowH, .5);
      expect(document.documentElement.scrollWidth).to.be.at.most(width);
    });
  }

  /* reviewer round-2 must-fix 1: mounting a list measures once in a frame, not once per row */
  it('mounts many rows without measuring styles or boxes synchronously', async () => {
    const host = document.createElement('div');
    host.className = 'ma-grid';
    document.body.append(host);
    const originalStyle = window.getComputedStyle, originalRect = Element.prototype.getBoundingClientRect;
    try {
      const t = document.createElement('template');
      t.innerHTML = '<ma-row state="passed"><span slot="id">#1</span>feat/invoice-currency<span slot="sub">eu-west</span><span slot="end">2s</span></ma-row>';
      const rows = Array.from({ length: 100 }, () => t.content.firstElementChild!.cloneNode(true) as HTMLElement & { updateComplete: Promise<boolean> });
      let styles = 0, rects = 0;
      window.getComputedStyle = ((...args: Parameters<typeof window.getComputedStyle>) => { styles++; return originalStyle.apply(window, args); }) as typeof window.getComputedStyle;
      Element.prototype.getBoundingClientRect = function (this: Element) { rects++; return originalRect.call(this); };
      try {
        host.append(...rows);
        await Promise.all(rows.map(r => r.updateComplete));
        expect(styles, 'style reads while mounting').to.equal(0);
        expect(rects, 'box reads while mounting').to.equal(0);
        expect(rows.every(r => !r.hasAttribute('data-end-split')), 'split not written before the frame').to.be.true;
        await frames();
      } finally {
        window.getComputedStyle = originalStyle;
        Element.prototype.getBoundingClientRect = originalRect;
      }
    } finally { host.remove(); }
  });

  for (const width of [320, 390, 1280]) {
    it(`balances wrapped IDs and widens only a split action's sub line at ${width}`, async () => {
      await setViewport({ width, height: 1000 });
      const g = await page(html`
        <ma-row state="passed"><span slot="id">9fx1c2a</span>Release candidate<span slot="sub">eu-west · asked by the release service yesterday</span><button slot="end" class="ma-quiet">Review deployment</button></ma-row>
        <ma-row state="passed"><span slot="id">b-9fx1c02e77a4</span>Service update<span slot="sub">eu-west · asked by the release service yesterday</span><span slot="end">2s</span></ma-row>
        <ma-row state="passed"><button slot="id" class="ma-id">9fx1c2a</button>Update<span slot="sub">eu-west</span><span slot="end">2s</span></ma-row>
        <ma-row state="passed"><span slot="id">${'x'.repeat(61)}</span>Long value<span slot="sub">eu-west</span><span slot="end">2s</span></ma-row>
        <ul class="ma-list"><li><span class="ma-list-id">b-9fx1c02e77a4</span><span class="ma-list-name">Service update</span><span class="ma-list-end">2s</span></li></ul>`);
      await frames();
      const rows = [...g.querySelectorAll('ma-row')];
      for (const id of [rows[0]!.querySelector('[slot=id]')!, rows[1]!.querySelector('[slot=id]')!, rows[2]!.querySelector('[slot=id]')!, rows[3]!.querySelector('[slot=id]')!, g.querySelector('.ma-list-id')!]) {
        const node = id.firstChild!; const lines = new Map<number, number>();
        for (let i = 0; i < node.textContent!.length; i++) {
          const r = document.createRange(); r.setStart(node, i); r.setEnd(node, i + 1);
          const y = Math.round(r.getBoundingClientRect().top); lines.set(y, (lines.get(y) ?? 0) + 1);
        }
        if (lines.size > 1) for (const n of lines.values()) expect(n, `${id.textContent} at ${width} has no solitary character`).to.be.at.least(2);
      }
      const [action, plain] = rows, actionSub = part(action!, 'sub'), plainSub = part(plain!, 'sub');
      if (width < 400) {
        expect(action!.hasAttribute('data-end-split'), 'action wraps').to.be.true;
        expect(actionSub.getBoundingClientRect().width, 'split facts use full line').to.be.closeTo(part(action!, 'name').getBoundingClientRect().width, 1);
        expect(actionSub.getBoundingClientRect().width, 'no action leaves the old column').to.be.above(plainSub.getBoundingClientRect().width + 10);
      } else {
        expect(action!.hasAttribute('data-end-split')).to.be.false;
        expect(actionSub.getBoundingClientRect().width).to.be.closeTo(plainSub.getBoundingClientRect().width, 1);
      }
      expect(document.documentElement.scrollWidth).to.be.at.most(width);
    });
  }

  it('leaves a hidden value hidden', async () => {
    const g = await page(html`<ma-row state="passed"><span slot="id" hidden>#1</span>x<div slot="end" hidden>2s</div></ma-row>`);
    for (const slot of ['id', 'end']) expect(getComputedStyle(g.querySelector(`[slot=${slot}]`)!).display).to.equal('none');
  });
});
