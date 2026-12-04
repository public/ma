import { expect } from '@open-wc/testing';

const mount = markup => { const d = document.createElement('div'); d.innerHTML = markup; document.body.append(d); return d.firstElementChild; };
afterEach(() => { document.querySelectorAll('body > div').forEach(d => d.remove()); });
import { halfBaselinePx } from './rhythm.js';

/* The design depends on these browser behaviours; if a browser breaks one, this says so. */
describe('foundation', () => {
  it('half-baseline is half of 1.618rem', () => {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    expect(halfBaselinePx()).to.be.closeTo(rem * 1.618 / 2, 0.01);
  });

  it('subgrid reaches into a shadow root: a component lines up with the page grid', async () => {
    if (!customElements.get('t-row')) customElements.define('t-row', class extends HTMLElement {
      constructor() {
        super();
        this.attachShadow({ mode: 'open' }).innerHTML =
          '<style>:host{display:grid;grid-template-columns:subgrid;grid-column:1/-1}#c{grid-column:4/7;height:4px}</style><div id="c"></div>';
      }
    });
    const g = mount('<div style="display:grid;grid-template-columns:repeat(12,1fr);column-gap:20px;width:1200px"><div id="ref" style="grid-column:4/7;height:4px"></div><t-row></t-row></div>');
    const a = g.querySelector('#ref').getBoundingClientRect();
    const b = g.querySelector('t-row').shadowRoot.getElementById('c').getBoundingClientRect();
    expect([b.left, b.width]).to.deep.equal([a.left, a.width]);
  });

  it('dark surface swaps role values, not names', async () => {
    const el = mount('<div class="ma-dark"><span>t</span></div>');
    const light = getComputedStyle(document.body).getPropertyValue('--ma-bg').trim();
    const dark = getComputedStyle(el).getPropertyValue('--ma-bg').trim();
    expect(dark).to.not.equal(light);
  });
});

describe('fonts', () => {
  it('are self-hosted and load: Fraunces (roman and italic) and Instrument Sans', async () => {
    await Promise.all([
      document.fonts.load('400 20px Fraunces'), document.fonts.load('italic 400 20px Fraunces'), document.fonts.load('500 20px "Instrument Sans"'),
    ]);
    expect(document.fonts.check('400 20px Fraunces')).to.be.true;
    expect(document.fonts.check('italic 400 20px Fraunces')).to.be.true;
    expect(document.fonts.check('500 20px "Instrument Sans"')).to.be.true;
    const loaded = [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/"/g, ''));
    expect(loaded).to.include.members(['Fraunces', 'Instrument Sans']);
  });
});
