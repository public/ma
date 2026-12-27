import { expect } from '@open-wc/testing';

const mount = (markup: string) => { const d = document.createElement('div'); d.innerHTML = markup; document.body.append(d); return d.firstElementChild!; };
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
    const a = g.querySelector('#ref')!.getBoundingClientRect();
    const b = g.querySelector('t-row')!.shadowRoot!.getElementById('c')!.getBoundingClientRect();
    expect([b.left, b.width]).to.deep.equal([a.left, a.width]);
  });

  it('dark surface swaps role values, not names', async () => {
    const el = mount('<div class="ma-dark"><span>t</span></div>');
    const light = getComputedStyle(document.body).getPropertyValue('--ma-bg').trim();
    const dark = getComputedStyle(el).getPropertyValue('--ma-bg').trim();
    expect(dark).to.not.equal(light);
  });
});

describe('root size', () => {
  it('is a token with a value of its own below the wide step, not an unset fallback', () => {
    const v = getComputedStyle(document.documentElement).getPropertyValue('--ma-root-size').trim();
    expect(v).to.equal(matchMedia('(min-width: 64rem)').matches ? '112.5%' : '100%');
  });
});

describe('measure', () => {
  it('--ma-measure caps the grid and centres it; none leaves it the window\'s width', async () => {
    const w = mount('<div style="width:1400px"><main class="ma-grid" style="--ma-measure:60rem">x</main><main class="ma-grid">y</main></div>');
    const [capped, full] = w.querySelectorAll('main');
    expect(capped.getBoundingClientRect().width).to.be.closeTo(parseFloat(getComputedStyle(document.documentElement).fontSize) * 60, 1);
    expect(capped.getBoundingClientRect().left - w.getBoundingClientRect().left).to.be.greaterThan(0);
    expect(full.getBoundingClientRect().width).to.be.closeTo(1400, 1);
  });
});

describe('fonts', () => {
  it('are self-hosted and load: IBM Plex Serif (with italic), Sans and Mono', async () => {
    const wanted = ['400 20px "IBM Plex Serif"', 'italic 400 20px "IBM Plex Serif"', '700 20px "IBM Plex Serif"', '500 20px "IBM Plex Sans"', '600 20px "IBM Plex Mono"'];
    for (const font of wanted) {
      const faces = await document.fonts.load(font);
      expect(faces.map(f => f.status), font).to.deep.equal(['loaded']);
    }
  });

  /* arrows are in a file of their own, taken in Regular only and declared for every weight, so no
     browser fakes a bold or a slant of one, and none falls to the next font */
  it('draw an arrow from Plex at every weight and style, never faked', async () => {
    for (const font of ['400 20px "IBM Plex Sans"', '600 20px "IBM Plex Sans"', '500 20px "IBM Plex Mono"', 'italic 400 20px "IBM Plex Serif"']) {
      const faces = await document.fonts.load(font, '\u2192');
      expect(faces.map(f => f.status), font).to.deep.equal(['loaded']);
      expect(faces[0]!.unicodeRange, font).to.include('2190-2199');
    }
    const width = (weight: number) => {
      const e = mount(`<span style="font: ${weight} 100px 'IBM Plex Sans'">\u2192\u2197</span>`);
      return e.getBoundingClientRect().width;
    };
    expect(width(600)).to.equal(width(400));
  });
});
