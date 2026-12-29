import { expect, fixture, html, nextFrame } from '@open-wc/testing';
import { setViewport } from '@web/test-runner-commands';
import '../src/elements/ma-row.js';
import { halfBaselinePx } from './rhythm.js';

/* Text in the machine voice and in the interface voice, side by side, stands on one baseline, at
   every size, to the pixel Chrome rounds a box's baseline to. Not measured, being centred on purpose:
   a count in its pill beside a label. */

/* where an element's first text stands: an empty inline box put before it sits on the baseline */
function baseline(el: Element) {
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let text = walk.nextNode() as Text | null;
  while (text && !text.textContent!.trim()) text = walk.nextNode() as Text | null;
  const wrap = document.createElement('span'), probe = document.createElement('i');
  probe.style.cssText = 'display:inline-block;width:0;height:0';
  text!.replaceWith(wrap); wrap.append(probe, text!);
  return probe.getBoundingClientRect().bottom;
}
const SIZES = ['lede', 'large', 'body', 'control', 'label', 'small', 'micro', 'tiny'];
const page = () => html`<div>
  <p>Run <code class="ma-id">b-9fx1</code> failed at <code class="ma-id">4e1d0c3</code></p>
  ${SIZES.map(s => html`<div data-size=${s} style="font: var(--ma-size-${s}) / var(--ma-lh) var(--ma-sans)"><span>main</span> <span style="font-family: var(--ma-mono)">4e1d0c3</span></div>`)}
  <dl class="ma-facts"><dt>Branch</dt><dd>main</dd><div><dt>Commit</dt><dd class="ma-exact">4e1d0c3</dd></div></dl>
  <dl class="ma-facts" id="facts-lead"><dt>State</dt><dd><span class="ma-chip ma-in-text" data-tone="problem" data-shape="triangle">Needs you</span> waiting for a runner to take the run</dd><dt>Branch</dt><dd><code class="ma-id">feat/a-long-branch-name-for-review</code> waiting on a review</dd><dt>Job</dt><dd><code class="ma-id">job-9fx1c02e77a4d1</code> queued behind two runs on a busy runner</dd></dl>
  <div class="ma-meta-line"><span class="ma-chip" data-shape="circle">Passed</span><span>eu-west</span></div>
  <ma-row state="passed"><span slot="id">#5525</span><span class="name">deploy</span><span slot="end">12s</span></ma-row>
  <div class="ma-grid"><ul class="ma-list"><li><span class="ma-list-id">#5525</span><span class="ma-list-name">feat/invoice</span><span class="ma-list-end"><span>1m 02s</span></span></li></ul></div>
  <span class="ma-stat-figure">2 <small>of 3 up</small></span>
</div>`;

describe('mono and sans share a baseline', () => {
  afterEach(() => setViewport({ width: 800, height: 600 }));

  for (const width of [390, 1280]) it(`at every size, at ${width}`, async () => {
    await setViewport({ width, height: 900 });
    const el = await fixture<HTMLElement>(page());
    await Promise.all([...document.fonts].filter(f => f.family.includes('IBM Plex')).map(f => f.load()));
    await nextFrame(); await nextFrame();
    const q = (s: string) => el.querySelector(s)!;
    const facts = q('dl'), factsHeight = facts.getBoundingClientRect().height;
    expect(factsHeight, 'facts: two rows, a line each').to.be.closeTo(4 * halfBaselinePx(), .1);
    const same = (name: string, a: Element, b: Element) => expect(baseline(b), name).to.be.closeTo(baseline(a), .75);
    for (const id of q('p').querySelectorAll('.ma-id')) same('an id in a sentence', q('p'), id);
    for (const d of el.querySelectorAll('[data-size]')) same(`in a line at --ma-size-${d.getAttribute('data-size')}`, d.children[0], d.children[1]);
    const dt = el.querySelectorAll('dt'), dd = el.querySelectorAll('dd');
    same('a fact', dt[0], dd[0]);
    same('an exact fact', dt[1], dd[1]);
    const lead = el.querySelector('#facts-lead')!;
    const leadDt = lead.querySelectorAll('dt'), leadDd = lead.querySelectorAll('dd');
    same('a fact that starts with a chip', leadDt[0], leadDd[0]);
    same('a fact that starts with an id', leadDt[1], leadDd[1]);
    same('a fact with an id and a wrapped value', leadDt[2], leadDd[2]);
    same('a meta line with a chip', q('.ma-meta-line .ma-chip'), q('.ma-meta-line .ma-chip + span'));
    same('a row\'s id and name', q('ma-row .name'), q('ma-row [slot=id]'));
    same('a row\'s name and end', q('ma-row .name'), q('ma-row [slot=end]'));
    /* a phone gives a list row's name a line of its own */
    if (width === 1280) { same('a list\'s id and name', q('.ma-list-name'), q('.ma-list-id')); same('a list\'s name and end', q('.ma-list-name'), q('.ma-list-end span')); }
    same('a stat figure and its words', q('.ma-stat-figure'), q('.ma-stat-figure small'));
  });
});
