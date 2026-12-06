import { expect } from '@open-wc/testing';
import { emulateMedia } from '@web/test-runner-commands';

const root = () => getComputedStyle(document.documentElement);
const tok = (n: string) => root().getPropertyValue(n).trim();
const seconds = (v: string) => v.endsWith('ms') ? parseFloat(v) / 1000 : parseFloat(v);
/* the y values of a cubic-bezier(): above 1 or below 0 means it overshoots */
const ys = (v: string) => { const m = v.match(/cubic-bezier\(([^)]*)\)/); if (!m) throw new Error(`not a cubic-bezier: ${v}`); const n = m[1].split(',').map(Number); return [n[1], n[3]]; };

describe('motion tokens by frequency', () => {
  afterEach(() => emulateMedia({ reducedMotion: 'no-preference' }));

  it('productive is shorter than expressive', () => {
    expect(seconds(tok('--ma-productive'))).to.be.below(seconds(tok('--ma-expressive')));
  });
  it('effects curves never overshoot; only expressive spatial movement may', () => {
    for (const n of ['--ma-productive-effects', '--ma-expressive-effects', '--ma-productive-spatial'])
      for (const y of ys(tok(n))) expect(y, n).to.be.within(0, 1);
    expect(Math.max(...ys(tok('--ma-expressive-spatial')))).to.be.above(1);
  });
  it('reduced motion collapses the durations but keeps the afterglow, a fade', async () => {
    const glow = tok('--ma-afterglow');
    await emulateMedia({ reducedMotion: 'reduce' });
    expect(seconds(tok('--ma-productive'))).to.be.at.most(.001);
    expect(seconds(tok('--ma-expressive'))).to.be.at.most(.001);
    expect(tok('--ma-afterglow')).to.equal(glow);
    expect(seconds(glow)).to.be.at.least(1);
  });
});
