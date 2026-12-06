import { fixture, html, expect, nextFrame } from '@open-wc/testing';
import '../src/elements/ma-tick-rule.js';
import { MaTickRule, tickPaths } from '../src/components/ma-tick-rule.js';
import { onRhythm } from './rhythm.js';
import { contrast, token } from './contrast.js';

const H = 3_600_000, FROM = Date.UTC(2026, 10, 23), TO = Date.UTC(2026, 11, 7);
const deploys = [{ time: FROM + 34 * H }, { time: FROM + 200 * H, state: 'failed' }, { time: FROM + 210 * H }, { time: TO - 2 * H }];

const mount = () => fixture<MaTickRule>(html`<ma-tick-rule style="width: 700px" .events=${deploys} from=${new Date(FROM).toISOString()} to=${String(TO)}>
  <span slot="start">23 Nov</span><span slot="end">today</span></ma-tick-rule>`);

describe('ma-tick-rule', () => {
  it('puts a tick at each event\'s time; a failure stands taller', () => {
    const p = tickPaths(deploys, FROM, TO);
    expect(p.ok).to.equal(`M${+(34 / 336 * 1000).toFixed(2)} 1V.4M${+(210 / 336 * 1000).toFixed(2)} 1V.4M${+(334 / 336 * 1000).toFixed(2)} 1V.4`);
    expect(p.failed).to.equal(`M${+(200 / 336 * 1000).toFixed(2)} 1V.05`);
    expect(tickPaths([{ time: TO + 1 }], FROM, TO)).to.deep.equal({ ok: '', failed: '' });
  });

  it('is two baselines tall: the ticks on the rule, the axis labels under it', async () => {
    const el = await mount();
    expect(Math.round(onRhythm(el).units)).to.equal(4);
    expect(onRhythm(el).ok).to.be.true;
    const s = el.shadowRoot!.querySelector('slot[name=start]') as HTMLSlotElement, e = el.shadowRoot!.querySelector('slot[name=end]') as HTMLSlotElement;
    const start = s.assignedElements()[0].getBoundingClientRect(), end = e.assignedElements()[0].getBoundingClientRect();
    expect(start.left).to.be.closeTo(el.getBoundingClientRect().left, .5);
    expect(end.right).to.be.closeTo(el.getBoundingClientRect().right, .5);
    expect(getComputedStyle(s.assignedElements()[0]).fontFamily).to.equal(getComputedStyle(document.documentElement).getPropertyValue('--ma-mono').trim());
  });

  it('draws the ticks where the events happened, across its width', async () => {
    const el = await mount();
    const box = el.getBoundingClientRect();
    const failed = el.shadowRoot!.querySelector('g.on .failed') as SVGPathElement;
    expect(failed.getBoundingClientRect().left + failed.getBoundingClientRect().width / 2 - box.left).to.be.closeTo(200 / 336 * box.width, 1.5);
    const ok = el.shadowRoot!.querySelector('g.on .ok') as SVGPathElement;
    expect(failed.getBoundingClientRect().height).to.be.above(ok.getBoundingClientRect().height);
  });

  it('ticks are graphics at 3:1 or more in both themes; a failure is colour A', async () => {
    for (const theme of ['ma-light', 'ma-dark']) {
      const wrap = await fixture(html`<div class=${theme}><ma-tick-rule .events=${deploys}></ma-tick-rule></div>`);
      const el = wrap.querySelector('ma-tick-rule')!; await el.updateComplete;
      const bg = token(wrap, '--ma-bg');
      const ok = getComputedStyle(el.shadowRoot!.querySelector('.ok')!).stroke, bad = getComputedStyle(el.shadowRoot!.querySelector('.failed')!).stroke;
      expect(contrast(ok, bg), theme).to.be.at.least(3);
      expect(contrast(bad, bg), theme).to.be.at.least(3);
      expect(bad).to.equal(token(el, '--ma-a-text'));
    }
  });

  it('hides its ticks from assistive tech; the labels are text', async () => {
    const el = await mount();
    expect(el.shadowRoot!.querySelector('svg')!.getAttribute('aria-hidden')).to.equal('true');
    await expect(el).to.be.accessible();
  });

  it('shows the first data at once and fades later data in over it', async () => {
    const el = await mount();
    const groups = [...el.shadowRoot!.querySelectorAll('g')];
    expect(groups[0].classList.contains('on')).to.be.true;
    el.events = deploys.slice(1); await el.updateComplete; await nextFrame();
    expect(groups[1].classList.contains('on')).to.be.true;
    expect(groups[0].classList.contains('on')).to.be.false;
    expect(groups[1].querySelector('.ok')!.getAttribute('d')).to.not.contain(`M${+(34 / 336 * 1000).toFixed(2)} `);
    expect(getComputedStyle(groups[1]).transitionProperty).to.equal('opacity');
  });

  it('shows data that arrives after the first render at once, with no fade from nothing', async () => {
    const el = await fixture<MaTickRule>(html`<ma-tick-rule></ma-tick-rule>`);
    el.events = deploys; await el.updateComplete;
    const groups = el.shadowRoot!.querySelectorAll('g');
    expect(groups[0].classList.contains('on')).to.be.true;
    expect(groups[0].querySelector('.ok')!.getAttribute('d')).to.not.equal('');
  });
});
