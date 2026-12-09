import { fixture, html, expect, oneEvent } from '@open-wc/testing';
import { setViewport, sendKeys } from '@web/test-runner-commands';
import '../src/elements/ma-rail.js';
import type { MaRail, MaRailMark, MaRailJumpDetail, MaRailViewDetail } from '../src/components/ma-rail.js';
import { onRhythm } from './rhythm.js';
import { contrast, token } from './contrast.js';

const LINE = 'font: 400 .8125rem / var(--ma-lh) var(--ma-mono)';
const lines = (n: number, wide = false) => Array.from({ length: n }, (_, i) => html`<div style=${LINE}>${i + 1} test case_${i + 1} ... ok${wide ? ' '.repeat(10) + 'x'.repeat(200) : ''}</div>`);
const MARKS: MaRailMark[] = [
  { line: 214, kind: 'problem', label: 'line 214: panicked' },
  { line: 342, kind: 'problem', label: 'line 342: mismatched types' },
  { line: 398, kind: 'problem', label: 'line 398: test result: FAILED' },
  { line: 204, to: 226, kind: 'read', weight: .9, label: 'jon read lines 204–226' },
  { line: 1, to: 18, kind: 'read', weight: 0, label: 'mira read lines 1–18' },
  { line: 330, to: 352, kind: 'own', label: 'you read lines 330–352' },
];
const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
async function rail(marks: MaRailMark[] = MARKS, n = 412, opts: { wide?: boolean; width?: string; theme?: string } = {}) {
  const wrap = await fixture(html`<div class=${opts.theme ?? ''} style="width:${opts.width ?? '900px'}"><ma-rail label="run log" .marks=${marks}>
    <p slot="head">#4191 feat/currency · test · failed in 7m 41s · ${n} lines</p>${lines(n, opts.wide)}</ma-rail></div>`);
  const el = wrap.querySelector('ma-rail') as MaRail;
  await el.updateComplete; await frame(); await el.updateComplete; await frame();
  return el;
}
const sr = (el: MaRail) => el.shadowRoot!;
const box = (e: Element) => e.getBoundingClientRect();

describe('ma-rail', () => {
  afterEach(() => setViewport({ width: 800, height: 600 }));

  it('is a whole number of half-baselines, with and without the sideways strip', async () => {
    for (const wide of [false, true]) {
      const el = await rail(MARKS, 412, { wide });
      expect(sr(el).querySelector<HTMLElement>('.sideways')!.hidden, `wide ${wide}`).to.equal(!wide);
      expect(onRhythm(el).ok, `wide ${wide}: ${onRhythm(el).units}`).to.be.true;
      expect(onRhythm(sr(el).querySelector('.body')!).ok).to.be.true;
    }
  });

  it('names its ends: line 1 and line N, from the content', async () => {
    const el = await rail(MARKS, 412);
    const ends = [...sr(el).querySelectorAll('.end')].map(e => e.textContent!.trim());
    expect(ends).to.deep.equal(['line 1', 'line 412']);
  });

  it('shares one triangle between problems closer than a triangle', async () => {
    const el = await rail([150, 151, 190].map(line => ({ line, kind: 'problem' as const, label: `line ${line}` })), 412);
    expect([...sr(el).querySelectorAll('.problem')].map(b => b.classList.contains('joined'))).to.deep.equal([false, true, false]);
  });

  it('pushes crowded problem numbers apart and keeps them off the ends', async () => {
    const at = [1, 2, 3, 150, 151, 152, 153, 160, 410, 411, 412];
    const el = await rail(at.map(line => ({ line, kind: 'problem', label: `line ${line}` })), 412);
    const nums = [...sr(el).querySelectorAll('.problem:not(.bare) .ln')].map(box);
    expect(nums.length).to.equal(at.length);
    const [top, bottom] = [...sr(el).querySelectorAll('.end')].map(box);
    nums.forEach((r, i) => {
      expect(r.top, `${at[i]} below line 1`).to.be.at.least(top.bottom - .5);
      expect(r.bottom, `${at[i]} above line N`).to.be.at.most(bottom.top + .5);
      if (i) expect(r.top, `${at[i]} clear of ${at[i - 1]}`).to.be.at.least(nums[i - 1].bottom - .5);
    });
    /* each triangle still points at its own line, whatever its number was pushed to */
    const track = box(sr(el).querySelector('.track')!), tris = [...sr(el).querySelectorAll('.problem .tri')].map(box);
    expect(sr(el).querySelectorAll('.problem.joined').length).to.be.greaterThan(0);
    const y = (line: number) => track.top + (line - .5) / 412 * track.height;
    tris.forEach((t, i) => expect(t.top + t.height / 2, String(at[i])).to.be.closeTo(y(at[i]), 1.5));
  });

  it('puts the numbers on the rail\'s far side, clear of the content', async () => {
    const el = await rail();
    const content = box(sr(el).querySelector('.scroll')!), track = box(sr(el).querySelector('.track')!);
    for (const n of sr(el).querySelectorAll('.problem .ln')) expect(box(n).left).to.be.greaterThan(track.right + 8).and.greaterThan(content.right);
    for (const r of sr(el).querySelectorAll('.read i')) { expect(box(r).right).to.be.at.most(track.left); expect(box(r).left).to.be.at.least(content.right); }
  });

  it('jumps: fires ma-rail-jump, centres the line and lights it with the afterglow', async () => {
    const el = await rail();
    const b = sr(el).querySelectorAll<HTMLElement>('.problem')[1];
    setTimeout(() => b.click());
    const e = await oneEvent(el, 'ma-rail-jump') as CustomEvent<MaRailJumpDetail>;
    expect(e.detail).to.include({ line: 342, to: 342, via: 'mark' });
    expect(e.detail.mark!.label).to.equal('line 342: mismatched types');
    const target = el.children[342] as HTMLElement, s = box(sr(el).querySelector('.scroll')!), t = box(target);
    expect(t.top + t.height / 2).to.be.closeTo(s.top + s.height / 2, t.height);
    expect(target.hasAttribute('data-ma-rail-hit')).to.be.true;
    const cs = getComputedStyle(target);
    expect(cs.animationName).to.equal('ma-rail-glow');
    expect(cs.animationDuration).to.equal(getComputedStyle(el).getPropertyValue('--ma-afterglow').trim());
    await el.updateComplete;
    expect(sr(el).querySelector('.say')!.textContent).to.contain('mismatched types');
    expect(getComputedStyle(sr(el).querySelector('.say')!).fontFamily).to.equal(getComputedStyle(el).getPropertyValue('--ma-mono').trim());
  });

  it('a read jumps to its whole range; an app can cancel a jump', async () => {
    const el = await rail();
    el.addEventListener('ma-rail-jump', e => e.preventDefault(), { once: true });
    const before = sr(el).querySelector('.scroll')!.scrollTop;
    sr(el).querySelector<HTMLElement>('.own')!.click();
    expect(sr(el).querySelector('.scroll')!.scrollTop).to.equal(before);
    sr(el).querySelector<HTMLElement>('.own')!.click();
    expect(el.children[330].hasAttribute('data-ma-rail-hit')).to.be.true;
    expect(el.children[352].hasAttribute('data-ma-rail-hit')).to.be.true;
    expect(el.children[353].hasAttribute('data-ma-rail-hit')).to.be.false;
  });

  it('next problem goes down from the middle of the view and wraps round', async () => {
    const el = await rail();
    expect(el.next()).to.equal(214);
    expect(el.next()).to.equal(342);
    expect(el.next()).to.equal(398);
    expect(el.next()).to.equal(214);
    await el.updateComplete;
    expect(sr(el).querySelector('.say')!.textContent).to.contain('1 of 3');
  });

  it('with no problems, Next problem is not shown and the head keeps its height', async () => {
    const el = await rail([{ line: 3, to: 9, kind: 'read', label: 'jon read lines 3–9' }], 40);
    expect(sr(el).querySelector('ma-button')!.hidden).to.be.true;
    expect(onRhythm(el).ok).to.be.true;
    expect(el.next()).to.equal(null);
  });

  it('shows the view on the line and tells the app what is in view', async () => {
    const el = await rail();
    const s = sr(el).querySelector('.scroll')!;
    setTimeout(() => { s.scrollTop = s.scrollHeight / 2; });
    const e = await oneEvent(el, 'ma-rail-view') as CustomEvent<MaRailViewDetail>;
    expect(e.detail.lines).to.equal(412);
    expect(e.detail.first).to.be.closeTo(207, 2);
    expect(e.detail.last - e.detail.first + 1).to.be.closeTo(16, 1);
    const view = box(sr(el).querySelector('.view')!), track = box(sr(el).querySelector('.track')!);
    expect((view.top - track.top) / track.height).to.be.closeTo(.5, .02);
    expect(view.height / track.height).to.be.closeTo(16 / 412, .01);
  });

  it('is one tab stop; arrow keys move between marks in line order; Enter jumps', async () => {
    const el = await rail();
    const bs = [...sr(el).querySelectorAll<HTMLElement>('.rail button')];
    expect(bs.filter(b => b.tabIndex === 0).length).to.equal(1);
    expect(bs.map(b => b.getAttribute('aria-label'))).to.deep.equal(['mira read lines 1–18', 'jon read lines 204–226', 'line 214: panicked', 'you read lines 330–352', 'line 342: mismatched types', 'line 398: test result: FAILED']);
    bs[0].focus();
    await sendKeys({ press: 'ArrowDown' }); await sendKeys({ press: 'ArrowDown' });
    expect(sr(el).activeElement).to.equal(bs[2]);
    await el.updateComplete;
    expect(sr(el).querySelector('.say')!.textContent).to.contain('line 214');
    await sendKeys({ press: 'Enter' });
    expect(el.children[214].hasAttribute('data-ma-rail-hit')).to.be.true;
    await el.updateComplete;
    expect(bs.filter(b => b.tabIndex === 0)).to.deep.equal([bs[2]]);
  });

  it('marks and ends say what they are in words; it passes an accessibility check', async function () {
    /* axe scans the whole rail, every mark and its shadow root: seconds on CI's slower runner */
    this.timeout(15000);
    const el = await rail();
    for (const e of sr(el).querySelectorAll('.end, .track, .view, .sideways')) expect(e.getAttribute('aria-hidden')).to.equal('true');
    expect(sr(el).querySelector('.scroll')!.getAttribute('aria-label')).to.equal('run log');
    await expect(el).to.be.accessible();
  });

  it('at 390 the head wraps instead of being cut off, and nothing runs off the page', async () => {
    await setViewport({ width: 390, height: 844 });
    const el = await rail(MARKS, 412, { width: '358px', wide: true });
    const head = el.querySelector('[slot=head]') as HTMLElement;
    expect(head.scrollWidth).to.be.at.most(head.clientWidth + 1);
    expect(box(head).right).to.be.at.most(box(el).right + .5);
    expect(box(sr(el).querySelector('ma-button')!).right).to.be.at.most(box(el).right + .5);
    expect(onRhythm(el).ok).to.be.true;
    expect(document.documentElement.scrollWidth).to.be.at.most(390);
  });

  it('shows that wide content scrolls sideways, and the strip follows it', async () => {
    const el = await rail(MARKS, 60, { wide: true });
    const strip = sr(el).querySelector<HTMLElement>('.sideways')!;
    expect(strip.hidden).to.be.false;
    expect(strip.textContent).to.contain('scrolls sideways');
    const s = sr(el).querySelector('.scroll')!;
    s.scrollLeft = s.scrollWidth; await frame();
    const t = box(sr(el).querySelector('.htrack')!), v = box(sr(el).querySelector('.hview')!);
    expect(v.right).to.be.closeTo(t.right, 1);
    const narrow = await rail(MARKS, 60);
    expect(sr(narrow).querySelector<HTMLElement>('.sideways')!.hidden).to.be.true;
  });

  it('reads stay 3:1 at their lightest, below the viewer\'s own; problems are colour A text, in both themes', async () => {
    for (const theme of ['ma-light', 'ma-dark']) {
      const el = await rail(MARKS, 412, { theme });
      const bg = token(el.parentElement!, '--ma-bg');
      const light = getComputedStyle(sr(el).querySelectorAll('.read i')[0]).backgroundColor;
      const heavy = getComputedStyle(sr(el).querySelectorAll('.read i')[1]).backgroundColor;
      const own = getComputedStyle(sr(el).querySelector('.own i')!).backgroundColor;
      expect(contrast(light, bg), `${theme} lightest read`).to.be.at.least(3);
      expect(contrast(heavy, bg), `${theme} heavier read`).to.be.greaterThan(contrast(light, bg));
      expect(contrast(own, bg), `${theme} own`).to.be.greaterThan(contrast(heavy, bg));
      const ln = sr(el).querySelector('.problem .ln')!;
      expect(getComputedStyle(ln).color).to.equal(token(el, '--ma-a-text'));
      expect(contrast(getComputedStyle(ln).color, bg), `${theme} number`).to.be.at.least(4.5);
    }
  });
});
