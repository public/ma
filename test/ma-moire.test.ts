import { fixture, html, expect } from '@open-wc/testing';
import '../src/elements/ma-row.js';
import { MaMoire, MOIRE } from '../src/components/ma-moire.js';
import { contrast, token } from './contrast.js';

const frames = (n = 2) => new Promise<void>(r => { const go = (k: number) => k ? requestAnimationFrame(() => go(k - 1)) : r(); go(n); });
const pixels = (m: MaMoire) => { const c = m.shadowRoot!.querySelector('canvas')!; return { W: c.width, H: c.height, d: c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data }; };

/* How much the screens beat against the pixel grid: blur away the screens themselves (a Gaussian
   wide enough to remove a 4px period in any direction, so lines at an angle too) and see how much
   is left; a screen that samples cleanly leaves a flat field, a beat leaves its own slow ripple.
   Measured on the coverage (alpha), away from the cut ends, as a share of its mean. */
function beat(W: number, H: number, alpha: (x: number, y: number) => number, sigma: number, margin: number): number {
  const r = Math.ceil(sigma * 3), k = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * sigma * sigma)));
  const sum = k.reduce((a, b) => a + b, 0), kn = k.map(v => v / sum);
  const a = new Float64Array(W * H), t = new Float64Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) a[y * W + x] = alpha(x, y);
  for (let y = 0; y < H; y++) for (let x = r; x < W - r; x++) { let s = 0; for (let i = -r; i <= r; i++) s += a[y * W + x + i] * kn[i + r]; t[y * W + x] = s; }
  const out: number[] = [];
  for (let y = margin + r; y < H - margin - r; y++) for (let x = 2 * r; x < W - 2 * r; x++) { let s = 0; for (let i = -r; i <= r; i++) s += t[(y + i) * W + x] * kn[i + r]; out.push(s); }
  const mean = out.reduce((p, q) => p + q, 0) / out.length;
  return Math.sqrt(out.reduce((p, q) => p + (q - mean) ** 2, 0) / out.length) / mean;
}
const lin = (v: number) => (v /= 255, v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
const lum = (c: number[]) => .2126 * lin(c[0]) + .7152 * lin(c[1]) + .0722 * lin(c[2]);

describe('ma-moire', () => {
  it('fills its parent and is hidden from assistive tech', async () => {
    const p = await fixture(html`<div style="position:relative;width:200px;height:60px"><ma-moire></ma-moire></div>`);
    const m = p.querySelector('ma-moire')!;
    expect(m.getAttribute('aria-hidden')).to.equal('true');
    expect(m.getBoundingClientRect().width).to.equal(200);
  });

  it('conflicting rows draw one field, beside both, spanning them, its ends cut', async () => {
    const g = await fixture(html`<main class="ma-grid" style="width:1200px"><div class="ma-sub" style="grid-column:2/-2">
      <ma-row state="running" conflict="#2 is also deploying to eu-west">a</ma-row><ma-row state="passed">between</ma-row><ma-row state="running" conflict="#1 is also deploying to eu-west">b</ma-row></div></main>`);
    await frames(3);
    const rows = [...g.querySelectorAll('ma-row')], [m1, m2] = [rows[0], rows[2]].map(r => r.shadowRoot!.querySelector('ma-moire')!);
    expect(rows[1].shadowRoot!.querySelector('ma-moire'), 'nothing beside the row between them').to.be.null;
    const [a, b] = [m1.geometry!, m2.geometry!];
    expect([a.fx, a.fy, a.fw, a.fh]).to.deep.equal([b.fx, b.fy, b.fw, b.fh]);
    expect(a.centre).to.deep.equal(b.centre);
    expect(a.fh).to.be.closeTo(rows[2].getBoundingClientRect().bottom - rows[0].getBoundingClientRect().top, 1);
    expect(a.cut, 'half a baseline').to.be.greaterThan(8);
    /* the cut: at the top of the first row, transparent at the left, drawn at the right */
    await m1.formed;
    const { W, d } = pixels(m1), at = (x: number, y: number) => d[(y * W + x) * 4 + 3];
    const top = (x0: number, x1: number) => Math.max(...Array.from({ length: x1 - x0 }, (_, i) => Math.max(...[0, 1, 2, 3].map(y => at(x0 + i, y)))));
    expect(top(0, 4), 'cut at the top left').to.equal(0);
    expect(top(W - 8, W), 'open at the top right').to.be.greaterThan(0);
  });

  it('forms once, smoothly, then holds still: no timer, nothing running at rest', async () => {
    /* The turn and the fade run in real time, so where frames are slow they can be over before a
       test looks. Both are held as they start and moved along by hand. */
    const p = await fixture(html`<div style="position:relative;width:120px;height:120px"></div>`);
    const m = document.createElement('ma-moire');
    const turns: Animation[] = [], fades: Animation[] = [];
    const animate = m.animate.bind(m);
    m.animate = (k, o) => { const a = animate(k, o); a.pause(); fades.push(a); return a; };
    const Real = window.Animation;
    window.Animation = class extends Real { play() { super.play(); this.pause(); turns.push(this); } };
    try {
      p.append(m);
      await frames(2);
    } finally { window.Animation = Real; }
    expect([turns.length, fades.length], 'one turn and one fade started').to.deep.equal([1, 1]);
    const [turn] = turns, [fade] = fades, ms = (a: Animation) => Number(a.effect!.getComputedTiming().duration);
    expect(Math.min(ms(turn), ms(fade)), 'neither is instant').to.be.above(100);

    /* early in the turn: its easing overshoots 1 later on */
    const ks: number[] = [], drawn = new Set<string>();
    for (const at of [.05, .1, .15, .2]) {
      turn.currentTime = at * ms(turn); await frames(2);
      ks.push(m.geometry!.k); drawn.add(pixels(m).d.join());
    }
    expect(new Set(ks.filter(k => k > 0 && k < 1)).size, `turns over several frames: ${ks.map(k => k.toFixed(2))}`).to.equal(4);
    expect(drawn.size, 'each step is drawn').to.equal(4);

    expect((fade.effect as KeyframeEffect).getKeyframes().map(k => Number(k.opacity)), 'fades in').to.deep.equal([0, 1]);
    fade.currentTime = ms(fade) / 4;
    expect(m.getAnimations(), 'fading in').to.include(fade);
    expect(Number(getComputedStyle(m).opacity), 'part way in').to.be.above(0).and.below(1);

    turn.finish(); fade.finish();
    await m.formed; await new Promise(r => setTimeout(r, 700));
    expect(m.geometry!.k).to.equal(1);
    expect(getComputedStyle(m).opacity).to.equal('1');
    expect(m.getAnimations(), 'at rest').to.have.length(0);
    const before = pixels(m).d.join();
    m.place(); m.requestUpdate(); await m.updateComplete; await frames(3);
    expect(m.geometry!.k, 'placing again does not replay the turn').to.equal(1);
    expect(pixels(m).d.join()).to.equal(before);
  });

  it('under reduced motion it is formed at once', async () => {
    const p = await fixture(html`<div style="position:relative;width:120px;height:60px;--ma-expressive:1ms"><ma-moire></ma-moire></div>`);
    const m = p.querySelector('ma-moire')!;
    await frames(4); await m.formed;
    expect(m.geometry!.k).to.equal(1);
  });

  it('fades out when leaving, then says it has gone', async () => {
    const p = await fixture(html`<div style="position:relative;width:120px;height:60px"><ma-moire></ma-moire></div>`);
    const m = p.querySelector('ma-moire')!;
    await frames(2); await m.formed;
    const gone = new Promise(r => m.addEventListener('ma-moire-gone', r, { once: true }));
    m.leaving = true; await m.updateComplete; await frames(4);
    const o = Number(getComputedStyle(m).opacity);
    expect(o).to.be.below(1);
    await gone;
    expect(Number(getComputedStyle(m).opacity)).to.equal(0);
  });

  it('is low contrast: where the screens coincide, under 2:1 on the page, light and dark', async () => {
    for (const theme of ['ma-light', 'ma-dark']) {
      const p = await fixture(html`<div class=${theme} style="position:relative;width:160px;height:120px;background:var(--ma-bg)"><ma-moire></ma-moire></div>`);
      const m = p.querySelector('ma-moire')!;
      await frames(2); await m.formed;
      const { d } = pixels(m), bg = token(p, '--ma-bg'), page = bg.match(/[\d.]+/g)!.map(Number), lp = lum(page);
      let worst = 1;
      for (let o = 0; o < d.length; o += 4) if (d[o + 3]) {
        const a = d[o + 3] / 255, l = lum([0, 1, 2].map(i => d[o + i] * a + page[i] * (1 - a)));
        worst = Math.max(worst, (Math.max(l, lp) + .05) / (Math.min(l, lp) + .05));
      }
      expect(worst, theme).to.be.within(1.3, 2);
      expect(contrast(bg, token(p, '--ma-fg'))).to.be.above(4.5);
    }
  });

  it('repaints in the new colours when the page\'s theme changes', async () => {
    const p = await fixture(html`<div style="position:relative;width:80px;height:80px"><ma-moire></ma-moire></div>`);
    const m = p.querySelector('ma-moire')!;
    await frames(2); await m.formed;
    const before = pixels(m).d.join();
    document.documentElement.classList.add('ma-dark');
    try { await frames(3); expect(pixels(m).d.join()).to.not.equal(before); }
    finally { document.documentElement.classList.remove('ma-dark'); await frames(2); }
  });

  it('keeps pitch and fringe out of 1.5-7 cycles per degree at 60 cm', () => {
    const pxPerDegree = 600 * Math.tan(Math.PI / 180) / (25.4 / 96);
    expect(pxPerDegree / MOIRE.pitch).to.be.above(7);
    expect(pxPerDegree / MOIRE.fringe).to.be.below(1.5);
  });

  for (const dpr of [1, 2]) it(`does not beat against the pixel grid at ${dpr}x, where a crisp turned dot screen does`, async function () {
    this.timeout(30000);
    const saved = Object.getOwnPropertyDescriptor(window, 'devicePixelRatio');
    Object.defineProperty(window, 'devicePixelRatio', { configurable: true, get: () => dpr });
    let worst = 0;
    try {
      for (const pattern of ['dots', 'lines', 'rings']) {
        const p = await fixture(html`<div style="position:relative;width:240px;height:200px"><ma-moire pattern=${pattern}></ma-moire></div>`);
        const m = p.querySelector('ma-moire')!;
        await frames(2); await m.formed;
        const { W, H, d } = pixels(m);
        expect(W).to.equal(240 * dpr);
        const ours = beat(W, H, (x, y) => d[(y * W + x) * 4 + 3], 3 * dpr, Math.ceil(m.geometry!.cut * dpr) + 2);
        console.log(`beat ${dpr}x ${pattern}: ${ours.toFixed(4)}`);
        expect(ours, `${pattern}: what is left after blurring away the screen`).to.be.below(.002);
        worst = Math.max(worst, ours);
      }
      /* the form research-h H4 measured: crisp 3px dots, the second screen turned 4° */
      const c = new OffscreenCanvas(240 * dpr, 200 * dpr), x = c.getContext('2d')!;
      x.scale(dpr, dpr); x.globalCompositeOperation = 'lighter'; x.fillStyle = 'rgba(255,0,0,.35)';
      for (const turn of [0, 4]) {
        x.save(); x.translate(120, 100); x.rotate(turn * Math.PI / 180); x.translate(-120, -100);
        for (let i = -60; i < 140; i++) for (let j = -60; j < 120; j++) { x.beginPath(); x.arc(i * 3 + 1.5, j * 3 + 1.5, .8, 0, 2 * Math.PI); x.fill(); }
        x.restore();
      }
      const d = x.getImageData(0, 0, c.width, c.height).data;
      const crisp = beat(c.width, c.height, (px, py) => d[(py * c.width + px) * 4 + 3], 3 * dpr, 4);
      console.log(`beat ${dpr}x crisp 3px turned 4°: ${crisp.toFixed(4)}`);
      expect(crisp, 'the crisp screen beats, many times more').to.be.above(worst * (dpr === 1 ? 10 : 2));
    } finally {
      if (saved) Object.defineProperty(window, 'devicePixelRatio', saved); else delete (window as { devicePixelRatio?: number }).devicePixelRatio;
    }
  });

  it('draws each pattern differently', async () => {
    const seen = new Set<string>();
    for (const pattern of ['dots', 'lines', 'rings']) {
      /* the patterns are compared, not the turn into them: with the expressive duration at 0 the field
         forms at once, so the test doesn't wait out three turns (on a slow runner, past mocha's 2 s) */
      const p = await fixture(html`<div style="position:relative;width:80px;height:80px;--ma-expressive:0s"><ma-moire pattern=${pattern}></ma-moire></div>`);
      const m = p.querySelector('ma-moire')!;
      await frames(2); await m.formed;
      seen.add(pixels(m).d.join());
    }
    expect(seen.size).to.equal(3);
  });
});
