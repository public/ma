import { fixture, html, expect } from '@open-wc/testing';
import { checkPage, backdrop, contrast, rgb } from '../src/core/checks.js';

describe('checks (ma/core/checks.js)', () => {
  it('passes a page on ma: contrast, rhythm and nothing past the window', async () => {
    const el = await fixture(html`<main class="ma-grid"><p style="grid-column:2/-2">Plain text on the page</p>
      <div class="ma-sub" style="grid-column:2/-2"><span class="ma-chip">chip</span></div></main>`);
    expect(checkPage(el).map(f => f.detail)).to.deep.equal([]);
  });
  it('finds text under the contrast floor against what is behind it', async () => {
    const el = await fixture(html`<div style="background:#fff"><p style="color:#bbb">faint</p></div>`);
    const f = checkPage(el).filter(f => f.check === 'contrast');
    expect(f).to.have.length(1);
    expect(f[0].detail).to.match(/faint|p:/);
  });
  it('takes what a component\'s own box clips or scrolls, through a slot, as not reaching past the window', async () => {
    const el = await fixture<HTMLDivElement>(html`<div><div class="host"><span style="white-space:nowrap">${'a long line '.repeat(200)}</span></div></div>`);
    const root = el.querySelector('.host')!.attachShadow({ mode: 'open' });
    root.innerHTML = '<div style="overflow:clip"><slot></slot></div>';
    expect(checkPage(el).map(f => f.detail)).to.deep.equal([]);
    /* the same line in a box that lets it through is found */
    (root.firstElementChild as HTMLElement).style.overflow = 'visible';
    expect(checkPage(el).some(f => f.check === 'overflow' && f.element?.tagName === 'SPAN')).to.be.true;
  });
  it('takes a text node slotted straight into a component as sitting in the component\'s own box', async () => {
    const el = await fixture<HTMLDivElement>(html`<div><div class="host" style="width:120px">${'a long line '.repeat(200)}</div></div>`);
    const root = el.querySelector('.host')!.attachShadow({ mode: 'open' });
    root.innerHTML = '<div class="line" style="overflow:hidden;white-space:nowrap"><slot></slot></div>';
    expect(checkPage(el).filter(f => f.check === 'overflow').map(f => f.detail)).to.deep.equal([]);
    (root.querySelector('.line') as HTMLElement).style.overflow = 'visible';
    expect(checkPage(el).some(f => f.check === 'overflow' && /text touches the window's edge/.test(f.detail))).to.be.true;
  });
  it('skips wholly transparent text, whose words something else draws', async () => {
    const el = await fixture(html`<div style="background:#fff"><p style="color:transparent">drawn elsewhere</p></div>`);
    expect(checkPage(el).map(f => f.detail)).to.deep.equal([]);
  });
  it('measures visible text inside aria-hidden: it is hidden from a screen reader, not the eye', async () => {
    const el = await fixture(html`<div style="background:#fff;padding:8px"><pre aria-hidden="true"><span style="color:#bbb">faint</span></pre></div>`);
    expect(checkPage(el).map(f => [f.check, f.element!.textContent])).to.deep.equal([['contrast', 'faint']]);
  });
  it('measures a code editor\'s coloured <pre aria-hidden> over its textarea of transparent text', async () => {
    const editor = (colour: string) => html`<div style="background:#fff;position:relative;height:60px"><textarea style="color:transparent;background:none;position:absolute;inset:0">let x</textarea>
      <pre aria-hidden="true" style="position:absolute;inset:0;margin:0"><span style="color:${colour}">let</span></pre></div>`;
    expect(checkPage(await fixture(editor('#bbb'))).filter(f => f.check === 'contrast').map(f => f.element!.textContent)).to.deep.equal(['let']);
    expect(checkPage(await fixture(editor('#a00'))).filter(f => f.check === 'contrast').map(f => f.detail)).to.deep.equal([]);
  });
  it('skips text faded out through an ancestor, across shadow roots too', async () => {
    const el = await fixture(html`<div style="background:#fff"><div style="opacity:0"><p style="color:#bbb">faded</p></div><div class="host" style="opacity:0"></div></div>`);
    el.querySelector('.host')!.attachShadow({ mode: 'open' }).innerHTML = '<p style="color:#bbb">faded in a shadow</p>';
    expect(checkPage(el).map(f => f.detail)).to.deep.equal([]);
  });
  it('measures layers that multiply by the colour the eye sees', async () => {
    const layer = (colour: string, shift = 0, words = 'Printed') => html`<span aria-hidden="true" style="position:absolute;inset:0;translate:${shift}px;mix-blend-mode:multiply;color:${colour}"><em>${words}</em></span>`;
    const found = async (ground: string, layers: unknown) => checkPage(await fixture(html`<div style="background:${ground};position:relative;height:40px">${layers}</div>`)).filter(f => f.check === 'contrast');
    /* pink on white is 2.95:1, but blue lies over it */
    expect((await found('#fff', [layer('#ff48b0'), layer('#0078bf', 2)])).map(f => f.detail)).to.deep.equal([]);
    expect(await found('#fff', layer('#ff48b0'))).to.have.length(1);
    expect(await found('#fff', [layer('#ffaacc'), layer('#aaddff')])).to.have.length(2);
    /* a copy set too far off, or other words, cover nothing */
    expect(await found('#fff', [layer('#ff48b0'), layer('#0078bf', 30)])).to.have.length(1);
    expect(await found('#fff', [layer('#ff48b0'), layer('#0078bf', 0, 'Other')])).to.have.length(1);
    /* multiplied into a dark ground, light ink all but vanishes */
    expect(await found('#121217', layer('#eee'))).to.have.length(1);
  });
  it('measures a multiplying highlighter or chip by its own colours, not twice over its background', async () => {
    const found = async (tag: unknown) => checkPage(await fixture(html`<div style="background:#fff">${tag}</div>`)).filter(f => f.check === 'contrast');
    const chip = (bg: string, fg: string) => html`<div style="mix-blend-mode:multiply;background:${bg}"><span style="color:${fg}">chip</span></div>`;
    expect(await found(html`<span style="mix-blend-mode:multiply;background:#fd0;color:#666">marked</span>`)).to.have.length(1);
    expect(await found(chip('#ddd', '#707070'))).to.have.length(1);
    expect((await found(chip('#036', '#fff'))).map(f => f.detail)).to.deep.equal([]);
    expect((await found(chip('#222', '#eee'))).map(f => f.detail)).to.deep.equal([]);
  });
  it('measures the rhythm of an ma part that is aria-hidden, and lets its decoration hang past the edge', async () => {
    const el = await fixture(html`<div><div class="ma-card" aria-hidden="true" style="height:70px;position:relative;left:-40px"></div></div>`);
    expect(checkPage(el).map(f => f.check)).to.deep.equal(['rhythm']);
  });
  it('lays translucent backgrounds over the opaque one behind them', async () => {
    const el = await fixture(html`<div style="background:#000"><div style="background:rgba(255,255,255,.5)"><span>x</span></div></div>`);
    const b = backdrop(el.querySelector('span')!);
    expect(contrast(b, 'rgb(128, 128, 128)')).to.be.below(1.1);
  });
  it('finds an ma part off the half-baseline rhythm', async () => {
    const el = await fixture(html`<div><div class="ma-card" style="height:70px">off rhythm</div></div>`);
    expect(checkPage(el).filter(f => f.check === 'rhythm')).to.have.length(1);
  });
  it('finds something reaching past the window, unless it is a deliberate break', async () => {
    const el = await fixture(html`<div><p style="position:relative;left:-40px">clipped</p><p data-ma-bleed style="position:relative;left:-40px">hung on purpose</p></div>`);
    const f = checkPage(el).filter(f => f.check === 'overflow');
    expect(f).to.have.length(1);
    expect(f[0].detail).to.match(/^p/);
  });
  it('finds a section head and list directly in .ma-grid touching the window, and names the likely cause', async () => {
    const el = await fixture(html`<main class="ma-grid">
      <header class="ma-section-head"><h2>Saved configurations</h2></header>
      <ul class="ma-list"><li data-tone="problem"><span class="ma-list-id">b-9fx1</span><span class="ma-list-name">Release candidate</span><span class="ma-list-end"><span class="ma-chip" data-tone="problem" data-shape="triangle">Needs you</span></span></li></ul>
    </main>`);
    const found = checkPage(el).filter(f => f.check === 'overflow' && /text touches the window's edge/.test(f.detail));
    expect(found.map(f => f.element?.tagName)).to.include('H2');
    for (const f of found) {
      expect(f.detail).to.match(/text touches the window's edge \(.*\); give it the page's margin; if a section head or list sits directly in \.ma-grid, put it in a \.ma-sub/);
      expect(f.detail.endsWith(" (ma's docs/how-to/build-a-screen.md; skill ma-design-review)")).to.be.true;
    }
  });
  it('passes the complete head and list inside a .ma-sub in .ma-grid', async () => {
    const el = await fixture(html`<main class="ma-grid"><section class="ma-sub">
      <header class="ma-section-head"><h2>Saved configurations</h2></header>
      <ul class="ma-list"><li data-tone="problem"><span class="ma-list-id">b-9fx1</span><span class="ma-list-name">Release candidate</span><span class="ma-list-end"><span class="ma-chip" data-tone="problem" data-shape="triangle">Needs you</span></span></li></ul>
    </section></main>`);
    expect(checkPage(el).map(f => `${f.check}: ${f.detail}`)).to.deep.equal([]);
  });
  it('finds text touching the right edge of the window', async () => {
    const el = await fixture(html`<main class="ma-grid"><p style="position:fixed;top:0;right:0;margin:0">at the right edge</p></main>`);
    const found = checkPage(el).filter(f => f.check === 'overflow' && /text touches the window's edge/.test(f.detail));
    expect(found).to.have.length(1);
    expect(found[0].detail).to.match(/text touches the window's edge \(.*\); give it the page's margin; if a section head or list sits directly in \.ma-grid, put it in a \.ma-sub/);
  });
  it('skips text its own box cuts with an ellipsis, even when the uncut line passes the window edge', async () => {
    const el = await fixture(html`<div><p style="margin:0 24px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">${'A long title cut with an ellipsis inside its own box '.repeat(10)}</p></div>`);
    expect(checkPage(el).filter(f => f.check === 'overflow').map(f => f.detail)).to.deep.equal([]);
  });
  it('keeps the window edge when page CSS styles divs', async () => {
    const style = document.createElement('style');
    style.textContent = 'html > div { margin: 0 40px; }';
    document.head.append(style);
    try {
      const el = await fixture(html`<div><p style="margin:0 0 0 735px">safe</p></div>`);
      expect(checkPage(el).filter(f => f.check === 'overflow').map(f => f.detail)).to.deep.equal([]);
    } finally {
      style.remove();
    }
  });
  it('measures text below the first screen when body hides overflow-x with html and body at full height', async () => {
    const root = document.documentElement, body = document.body;
    const oldRoot = root.getAttribute('style'), oldBody = body.getAttribute('style');
    root.style.height = '100%';
    body.style.height = '100%';
    body.style.overflowX = 'hidden';
    try {
      const el = await fixture(html`<div><div style="height:150vh"></div><p style="margin:0">below the first screen with full-height body</p></div>`);
      const found = checkPage(el).filter(f => f.check === 'overflow' && /text touches the window's edge/.test(f.detail));
      expect(found.map(f => f.element?.textContent)).to.deep.equal(['below the first screen with full-height body']);
    } finally {
      if (oldRoot === null) root.removeAttribute('style'); else root.setAttribute('style', oldRoot);
      if (oldBody === null) body.removeAttribute('style'); else body.setAttribute('style', oldBody);
    }
  });
  it('still skips text wholly outside a body that really clips because html is not visible', async () => {
    const root = document.documentElement, body = document.body;
    const oldRoot = root.getAttribute('style'), oldBody = body.getAttribute('style');
    root.style.height = '100%';
    root.style.overflowX = 'hidden';
    body.style.height = '100%';
    body.style.overflow = 'hidden';
    try {
      const el = await fixture(html`<div><div style="height:150vh"></div><p style="margin:0">clipped by a body that really clips</p></div>`);
      expect(checkPage(el).filter(f => f.check === 'overflow').map(f => f.detail)).to.deep.equal([]);
    } finally {
      if (oldRoot === null) root.removeAttribute('style'); else root.setAttribute('style', oldRoot);
      if (oldBody === null) body.removeAttribute('style'); else body.setAttribute('style', oldBody);
    }
  });
  it('finds below-the-fold text in a scrolling main that hides overflow-x', async () => {
    const el = await fixture(html`<main style="height:100vh;overflow:hidden auto"><div style="height:150vh"></div><p style="margin:0">below the fold in a hidden-overflow-x scrolling main</p></main>`);
    const found = checkPage(el).filter(f => f.check === 'overflow' && /text touches the window's edge/.test(f.detail));
    expect(found.map(f => f.element?.textContent)).to.deep.equal(['below the fold in a hidden-overflow-x scrolling main']);
  });
  it('finds below-the-fold text in a fixed scrolling main that hides overflow-x', async () => {
    const el = await fixture(html`<main style="position:fixed;inset:0;overflow:hidden auto"><div style="height:150vh"></div><p style="margin:0">below the fold in a fixed hidden-overflow-x scrolling main</p></main>`);
    const found = checkPage(el).filter(f => f.check === 'overflow' && /text touches the window's edge/.test(f.detail));
    expect(found.map(f => f.element?.textContent)).to.deep.equal(['below the fold in a fixed hidden-overflow-x scrolling main']);
  });
  it('finds below-the-fold text in a scrolling body under a clipped html', async () => {
    const root = document.documentElement, body = document.body;
    const oldRoot = root.getAttribute('style'), oldBody = body.getAttribute('style');
    root.style.height = '100%';
    root.style.overflow = 'hidden';
    body.style.height = '100%';
    body.style.overflow = 'hidden auto';
    try {
      const el = await fixture(html`<div><div style="height:150vh"></div><p style="margin:0">below the fold in a scrolling body under clipped html</p></div>`);
      const found = checkPage(el).filter(f => f.check === 'overflow' && /text touches the window's edge/.test(f.detail));
      expect(found.map(f => f.element?.textContent)).to.deep.equal(['below the fold in a scrolling body under clipped html']);
    } finally {
      if (oldRoot === null) root.removeAttribute('style'); else root.setAttribute('style', oldRoot);
      if (oldBody === null) body.removeAttribute('style'); else body.setAttribute('style', oldBody);
    }
  });
  it('finds below-the-fold text in a clipped app shell around a scrolling main', async () => {
    const el = await fixture(html`<div style="height:100vh;overflow:hidden"><main style="height:100%;overflow:auto"><div style="height:150vh"></div><p style="margin:0">below the fold inside a clipped app shell</p></main></div>`);
    const found = checkPage(el).filter(f => f.check === 'overflow' && /text touches the window's edge/.test(f.detail));
    expect(found.map(f => f.element?.textContent)).to.deep.equal(['below the fold inside a clipped app shell']);
  });
  it('finds text touching the window edge below the first screen', async () => {
    const el = await fixture(html`<div><div style="height:150vh"></div><p style="margin:0">below the first screen</p></div>`);
    const found = checkPage(el).filter(f => f.check === 'overflow' && /text touches the window's edge/.test(f.detail));
    expect(found.map(f => f.element?.textContent)).to.deep.equal(['below the first screen']);
  });
  it('finds text at the edge inside a vertically scrolling main, including below its visible box', async () => {
    const el = await fixture(html`<main style="height:40px;overflow-y:auto">
      <p style="margin:0">at the top of the scrolling main</p>
      <div style="height:400px"></div>
      <p style="margin:0">below the scrolling main's visible box</p>
    </main>`);
    const found = checkPage(el).filter(f => f.check === 'overflow' && /text touches the window's edge/.test(f.detail));
    expect(found.map(f => f.element?.textContent).sort()).to.deep.equal([
      'at the top of the scrolling main',
      "below the scrolling main's visible box",
    ]);
  });
  it('finds text at the edge when body hides overflow-x', async () => {
    const old = document.body.style.overflowX;
    document.body.style.overflowX = 'hidden';
    try {
      const el = await fixture(html`<div><p style="margin:0">at the edge with body overflow hidden</p></div>`);
      const found = checkPage(el).filter(f => f.check === 'overflow' && /text touches the window's edge/.test(f.detail));
      expect(found.map(f => f.element?.textContent)).to.deep.equal(['at the edge with body overflow hidden']);
    } finally {
      document.body.style.overflowX = old;
    }
  });
  it('does not flag text at the edge of a narrower, inset html', async () => {
    const root = document.documentElement;
    const old = root.getAttribute('style');
    root.style.cssText = 'max-width:200px;margin:0 20px';
    try {
      const el = await fixture(html`<div><p style="margin:0;width:200px;text-align:right">at the narrower html's edge</p></div>`);
      expect(checkPage(el).filter(f => f.check === 'overflow').map(f => f.detail)).to.deep.equal([]);
    } finally {
      if (old === null) root.removeAttribute('style'); else root.setAttribute('style', old);
    }
  });
  it('leaves rules, tints and pictures at the window edge alone', async () => {
    const el = await fixture(html`<div style="height:40px;background:#000;box-shadow:inset 0 0 0 2px #000"><svg width="100%" height="20" role="img" aria-label="decor"></svg><div style="height:2px;background:#000"></div></div>`);
    expect(checkPage(el).map(f => `${f.check}: ${f.detail}`)).to.deep.equal([]);
  });
  it('skips text scrolled out of sight, clipped, visually hidden or in a closed part', async () => {
    const el = await fixture(html`<div>
      <div style="overflow:auto;height:40px;width:100px"><p style="margin-left:-80px">scrolled sideways</p></div>
      <p style="position:fixed;left:-999px;top:0;margin:0">off screen</p>
      <div style="overflow:hidden;width:10px;height:10px"><p>clipped</p></div>
      <p style="opacity:0">faded</p>
      <p style="visibility:hidden">invisible</p>
      <p hidden>not rendered</p>
      <details><summary style="margin-left:20px">Closed</summary><p>closed content at the edge</p></details>
      <dialog><p>closed dialog at the edge</p></dialog>
      <p style="position:fixed;left:0;top:calc(100% + 20px);margin:0">below the window</p>
    </div>`);
    expect(checkPage(el).filter(f => f.check === 'overflow').map(f => f.detail)).to.deep.equal([]);
  });
});
describe('checks: where to read on', () => {
  it('ends each finding with the guide and the review skill', async () => {
    const el = await fixture(html`<div style="background:#fff"><p style="color:#bbb">faint</p><div class="ma-card" style="height:70px">off</div><p style="position:relative;left:-40px">clipped</p></div>`);
    const found = checkPage(el);
    expect([...new Set(found.map(f => f.check))].sort()).to.deep.equal(['contrast', 'overflow', 'rhythm']);
    for (const f of found) expect(f.detail.endsWith(" (ma's docs/how-to/build-a-screen.md; skill ma-design-review)"), f.detail).to.be.true;
  });
});
describe('checks: what is by design', () => {
  it('skips a glyph in a line of text and anything inside a box that scrolls sideways', async () => {
    const el = await fixture(html`<div style="padding:8px"><p>text <span class="ma-chip" style="display:inline-block;height:13px">g</span></p>
      <div style="overflow-x:auto;width:100px"><code style="display:block;width:900px">a long line of code</code></div></div>`);
    expect(checkPage(el).map(f => f.detail)).to.deep.equal([]);
  });
});
describe('checks: colours in any space', () => {
  /* sRGB red and green as CSS Color 4's conversions write them in each space */
  const red = ['#ff0000', 'color(srgb 1 0 0)', 'oklab(0.627955 0.224863 0.125846)', 'oklch(0.627955 0.257683 29.2339)',
    'lab(54.2905 80.8049 69.891)', 'lch(54.2905 106.837 40.8577)', 'color(display-p3 0.917488 0.200287 0.138561)'];
  const green = ['#008000', 'oklab(0.51975 -0.140303 0.107676)', 'oklch(0.51975 0.17686 142.4953)', 'lab(46.2775 -47.5621 48.5837)'];
  it('gives the ratio of the colour the space names, for text and for backgrounds', () => {
    for (const [list, ratio] of [[red, 4], [green, 5.14]] as const) {
      for (const c of list) {
        expect(contrast(c, '#fff'), c).to.be.closeTo(ratio, .01);
        expect(contrast('#fff', c), c).to.be.closeTo(ratio, .01);
      }
    }
  });
  it('clips a colour outside sRGB to it', () => {
    expect(rgb('color(display-p3 0 1 0)')).to.deep.equal([0, 255, 0, 1]);
  });
  it('lays a colour with alpha over its background', async () => {
    /* half black on white is rgb(127.5 …): 3.98:1, where black is 21:1 */
    for (const c of ['rgb(0 0 0 / .5)', 'oklab(0 0 0 / .5)', 'color(srgb 0 0 0 / .5)']) expect(contrast(c, '#fff'), c).to.be.closeTo(3.98, .01);
    const el = await fixture(html`<div style="background:#fff"><p style="color:rgb(0 0 0 / .4)">faint</p></div>`);
    expect(checkPage(el).map(f => f.detail).join()).to.contain('text 2.8');
  });
  it('reads backgrounds in any space, translucent ones too', async () => {
    const el = await fixture(html`<div style="background:oklch(0.627955 0.257683 29.2339)"><div style="background:oklab(0 0 0 / .5)"><span style="color:#fff">x</span></div></div>`);
    const [r, g, b] = rgb(backdrop(el.querySelector('span')!));
    expect(r).to.be.closeTo(127.5, .6); expect(g).to.be.closeTo(0, .6); expect(b).to.be.closeTo(0, .6);
  });
  it('throws on what is no colour, rather than giving a ratio', () => {
    for (const c of ['junk', '', 'var(--no-such-token)']) expect(() => contrast(c, '#fff'), c).to.throw("can't read the colour");
  });
  /* the same mix, read back from a canvas's pixel: another way to the sRGB value */
  const painted = (css: string) => {
    const g = document.createElement('canvas').getContext('2d')!;
    g.fillStyle = css; g.fillRect(0, 0, 1, 1);
    return `rgb(${[...g.getImageData(0, 0, 1, 1).data.slice(0, 3)].join(' ')})`;
  };
  /* a status green mixed into the theme's text colour on light, into its page on dark */
  for (const [theme, under, over] of [
    ['ma-light', 'var(--ma-fg) 30%', 'var(--ma-fg) 60%'], ['ma-dark', 'var(--ma-bg) 60%', 'var(--ma-bg) 10%']] as const) {
    it(`judges color-mix(in oklab, …) text under and over the floor on ${theme}`, async () => {
      const el = await fixture(html`<div class=${theme} style="background:var(--ma-bg)">
        <p style="color:color-mix(in oklab, ${under}, #58c98b)">faint</p>
        <p style="color:color-mix(in oklab, ${over}, #58c98b)">clear</p></div>`);
      const [faint, clear] = [...el.querySelectorAll('p')].map(p => getComputedStyle(p).color);
      expect(faint).to.match(/^oklab\(/);
      const bg = getComputedStyle(el).backgroundColor, ratio = (c: string) => contrast(painted(c), bg);
      expect(ratio(faint)).to.be.below(4.5);
      expect(ratio(clear)).to.be.above(4.5);
      const found = checkPage(el).filter(f => f.check === 'contrast');
      expect(found.map(f => f.element!.textContent)).to.deep.equal(['faint']);
      expect(Number(/text ([\d.]+):1/.exec(found[0].detail)![1])).to.be.closeTo(ratio(faint), .05);
    });
  }
});
