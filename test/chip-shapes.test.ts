import { fixture, html, expect } from '@open-wc/testing';
import { emulateMedia, executeServerCommand } from '@web/test-runner-commands';
import { pixels, differ } from './pixels.js';

const SHAPES = ['circle', 'arc', 'ring', 'triangle'] as const;
/* forced colours through the runner's CDP command: its emulateMedia ignores forcedColors */
const forcedColours = (value: 'active' | 'none') => executeServerCommand('forced-colors', value);
const shapeOf = (el: Element) => {
  const cs = getComputedStyle(el, '::before');
  return [cs.borderRadius, cs.clipPath, cs.boxShadow, cs.backgroundImage, cs.maskImage, cs.animationName].join('|');
};
/* four equal boxes, each with one empty chip centred in the same colour, so only the shape
   separates them (and grayscale leaves them as they are) */
const board = (grayscale = true) => html`<div style="display: flex; gap: 8px${grayscale ? '; filter: grayscale(1)' : ''}">${SHAPES.map(s =>
  html`<span style="display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 24px"><span class="ma-chip" data-shape=${s}></span></span>`)}</div>`;
const channel = (v: number) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; };
const luminance = (r: number, g: number, b: number) => .2126 * channel(r) + .7152 * channel(g) + .0722 * channel(b);
/* ink pixels and the best contrast of any pixel against the ground at the box's corner */
const measure = (shot: Uint8ClampedArray) => {
  const [br, bg, bb] = shot, ground = luminance(br, bg, bb);
  let ink = 0, most = 1;
  for (let k = 0; k < shot.length; k += 4) {
    if (Math.max(Math.abs(shot[k] - br), Math.abs(shot[k + 1] - bg), Math.abs(shot[k + 2] - bb)) > 20) ink++;
    const l = luminance(shot[k], shot[k + 1], shot[k + 2]);
    most = Math.max(most, (Math.max(l, ground) + .05) / (Math.min(l, ground) + .05));
  }
  return { ink, most };
};
/* the ink's bounding box centre and count, in the box's own pixels */
const inkBounds = (shot: Uint8ClampedArray) => {
  const [br, bg, bb] = shot, side = Math.sqrt(shot.length / 4);
  let ink = 0, minX = side, maxX = -1, minY = side, maxY = -1;
  for (let k = 0; k < shot.length; k += 4) {
    if (Math.max(Math.abs(shot[k] - br), Math.abs(shot[k + 1] - bg), Math.abs(shot[k + 2] - bb)) <= 20) continue;
    ink++;
    const p = k / 4, x = p % side, y = Math.floor(p / side);
    minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  return { ink, x: (minX + maxX) / 2, y: (minY + maxY) / 2 };
};

describe('chip state shapes', () => {
  afterEach(async () => { await forcedColours('none'); await emulateMedia({ reducedMotion: 'no-preference' }); });

  it('draws four state shapes in CSS, distinguishable without colour', async () => {
    const f = await fixture<HTMLDivElement>(board());
    const chips = [...f.querySelectorAll<HTMLElement>('.ma-chip')];
    const cs = Object.fromEntries(chips.map(c => [c.dataset.shape, getComputedStyle(c, '::before')]));
    expect(cs.circle.borderRadius).to.equal('50%');
    expect(cs.circle.backgroundImage).to.equal('none');
    expect(cs.ring.borderRadius).to.equal('50%');
    expect(cs.ring.boxShadow).to.include('inset');
    expect(cs.triangle.clipPath).to.include('polygon');
    expect(cs.arc.borderRadius).to.equal('50%');
    expect(cs.arc.backgroundImage).to.include('conic-gradient');
    expect(cs.arc.backgroundImage).to.include('75%');
    expect(cs.arc.maskImage).to.include('radial-gradient');
    expect(cs.arc.animationName).to.equal('ma-chip-turn');
    expect(new Set(chips.map(shapeOf)).size).to.equal(SHAPES.length);
    const shots = await Promise.all([...f.children].map(box => pixels(box)));
    for (let i = 0; i < shots.length; i++) for (let j = i + 1; j < shots.length; j++)
      expect(differ(shots[i], shots[j]), `${SHAPES[i]} vs ${SHAPES[j]}`).to.be.above(20);
  });

  it('holds the running arc as a long, centred mark apart from the ring', async () => {
    await emulateMedia({ reducedMotion: 'reduce' });
    const f = await fixture<HTMLDivElement>(board());
    const shots = await Promise.all([...f.children].map(box => pixels(box)));
    const [circle, arc, ring] = shots.map(inkBounds);
    expect(arc.ink, 'arc is more than half the ring').to.be.above(ring.ink * .65);
    expect(arc.ink, 'arc leaves a clear gap in the ring').to.be.below(ring.ink);
    expect(Math.abs(arc.x - ring.x), 'arc centred like the ring').to.be.at.most(1);
    expect(Math.abs(arc.y - ring.y), 'arc centred like the ring').to.be.at.most(1);
    expect(Math.abs(arc.x - circle.x), 'arc centred like the circle').to.be.at.most(1);
    expect(differ(shots[1], shots[2]), 'held arc vs ring').to.be.above(20);
  });

  it('keeps the four shapes when forced colours are active, on either page theme', async () => {
    await forcedColours('active');
    expect(matchMedia('(forced-colors: active)').matches).to.be.true;
    const cases: [string, () => Promise<HTMLDivElement>][] = [
      ['default theme', () => fixture<HTMLDivElement>(board(false))],
      ['mismatched .ma-dark', () => fixture<HTMLDivElement>(html`<div class="ma-dark">${board(false)}</div>`)],
    ];
    for (const [theme, mount] of cases) {
      const f = await mount();
      const boxes = [...f.querySelectorAll<HTMLElement>('.ma-chip')].map(c => c.parentElement!);
      const shots = await Promise.all(boxes.map(box => pixels(box)));
      for (const [i, shot] of shots.entries()) {
        const { ink, most } = measure(shot);
        expect(ink, `${theme} ${SHAPES[i]} ink pixels in forced colours`).to.be.above(8);
        expect(most, `${theme} ${SHAPES[i]} contrast against the forced ground`).to.be.at.least(3);
      }
      for (let i = 0; i < shots.length; i++) for (let j = i + 1; j < shots.length; j++)
        expect(differ(shots[i], shots[j]), `${theme} ${SHAPES[i]} vs ${SHAPES[j]} in forced colours`).to.be.above(20);
    }
  });

  it('lets an app clip its own shape on the same chip box', async () => {
    const f = await fixture<HTMLDivElement>(html`<div><style>.my-shape::before { width: var(--ma-r2); height: var(--ma-r2); clip-path: polygon(50% 0, 100% 50%, 50% 100%, 0 50%); }</style><span class="ma-chip my-shape" data-shape="own">Paused</span></div>`);
    const cs = getComputedStyle(f.querySelector('.my-shape')!, '::before');
    expect(cs.content).to.not.equal('none');
    expect(cs.clipPath).to.include('polygon');
    expect(cs.width).to.not.equal('0px');
    expect(cs.backgroundColor).to.not.equal('rgba(0, 0, 0, 0)');
  });

  it('turns only the running arc, and holds it still with reduced motion', async () => {
    const f = await fixture<HTMLDivElement>(html`<div>${SHAPES.map(s => html`<span class="ma-chip" data-shape=${s}>${s}</span>`)}</div>`);
    for (const c of f.querySelectorAll<HTMLElement>('.ma-chip')) {
      const cs = getComputedStyle(c, '::before');
      expect(cs.animationName, c.dataset.shape).to.equal(c.dataset.shape === 'arc' ? 'ma-chip-turn' : 'none');
    }
    const arc = f.querySelector<HTMLElement>('[data-shape="arc"]')!;
    expect(getComputedStyle(arc, '::before').animationDuration).to.not.equal('0s');
    const turning = await pixels(arc);
    await new Promise(r => setTimeout(r, 200));
    expect(differ(turning, await pixels(arc)), 'arc turns over 200ms').to.be.above(10);
    await emulateMedia({ reducedMotion: 'reduce' });
    expect(getComputedStyle(arc, '::before').animationDuration).to.equal('0s');
    const a = await pixels(arc);
    await new Promise(r => setTimeout(r, 150));
    expect(differ(a, await pixels(arc))).to.be.at.most(2);
  });
});
