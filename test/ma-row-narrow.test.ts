import { fixture, html, expect, nextFrame } from '@open-wc/testing';
import { setViewport } from '@web/test-runner-commands';
import '../src/elements/ma-row.js';
import { halfBaselinePx, onRhythm } from './rhythm.js';
import type { TemplateResult } from 'lit';

/* An id and an end are exact values: never cut; whole on one line at the usual lengths, else wrapped. */
const page = (rows: TemplateResult) => fixture<HTMLElement>(html`<main class="ma-grid"><div class="ma-sub" style="grid-column: 2 / -2">${rows}</div></main>`);
const frames = async () => { await nextFrame(); await nextFrame(); await nextFrame(); };
const part = (row: Element, name: string) => row.shadowRoot!.querySelector<HTMLElement>(`[part=${name}]`)!;
/* where the text of a slot is drawn, and on how many lines */
function text(row: Element, slot: string) {
  const range = document.createRange(); range.selectNodeContents(row.querySelector(`[slot=${slot}]`)!);
  const rects = [...range.getClientRects()], box = range.getBoundingClientRect();
  return { left: box.left, right: box.right, lines: new Set(rects.map(r => Math.round(r.top))).size };
}
const nameAt = (row: Element) => part(row, 'name').getBoundingClientRect();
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
      const faces = [['t-mono', monoA, monoD], ['t-sans', sansA, 25]].map(([name, a, d]) => new FontFace(name as string,
        'url(/src/fonts/InstrumentSans.woff2)', { ascentOverride: `${a}%`, descentOverride: `${d}%`, lineGapOverride: '0%' }));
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
          const mid = (e: Element) => { const b = e.getBoundingClientRect(); return b.top + Math.min(b.height, halfBaselinePx(fits!) * 2) / 2; };
          for (const r of [fits!, ...wrapped]) expect(mid(part(r, 'state')), `mark at ${width}`).to.be.closeTo(mid(part(r, 'name')), .5);
        }
      } finally {
        root.removeProperty('--ma-mono'); root.removeProperty('--ma-sans');
        for (const f of faces) document.fonts.delete(f);
      }
    });
  }

  /* the app's own element holds the value, styled as it likes */
  for (const style of ['display: inline-block', 'display: block', 'line-height: var(--ma-lh)', 'font: 400 var(--ma-size-small) / var(--ma-lh) var(--ma-mono)']) {
    it(`keeps a value's lines apart and on the rhythm, its element styled "${style}"`, async () => {
      await setViewport({ width: 320, height: 800 });
      const own = (slot: string, value: string) => Object.assign(document.createElement('span'), { slot, textContent: value, style: style });
      const g = await page(html`${row('#1', '1s')}${row('#2', '2s')}`);
      const [fits, long] = g.querySelectorAll('ma-row');
      for (const [r, id, end] of [[fits!, '#5525', '12s'], [long!, 'd6a066f6930601b2c3d4', 'runner-30010']] as const) {
        r.querySelector('[slot=id]')!.replaceWith(own('id', id));
        r.querySelector('[slot=end]')!.replaceWith(own('end', end));
      }
      await frames();
      expect(onRhythm(fits!).units).to.be.closeTo(4, .02);
      expect(onRhythm(long!).ok).to.be.true;
      for (const slot of ['id', 'end']) {
        const range = document.createRange(); range.selectNodeContents(long!.querySelector(`[slot=${slot}]`)!);
        const tops = [...new Set([...range.getClientRects()].map(b => Math.round(b.top)))];
        expect(tops.length, slot).to.be.above(1);
        for (let k = 1; k < tops.length; k++) expect(tops[k]! - tops[k - 1]!, `${slot} lines apart`).to.be.above(halfBaselinePx(long!));
      }
    });
  }

  it('leaves a hidden value hidden', async () => {
    const g = await page(html`<ma-row state="passed"><span slot="id" hidden>#1</span>x<span slot="end" hidden>2s</span></ma-row>`);
    for (const slot of ['id', 'end']) expect(getComputedStyle(g.querySelector(`[slot=${slot}]`)!).display).to.equal('none');
  });
});
