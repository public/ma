import { fixture, html, expect } from '@open-wc/testing';
import '../src/elements/ma-headline.js';
import '../src/elements/ma-ref.js';
import '../src/elements/ma-row.js';
import '../src/elements/ma-band.js';
import '../src/elements/ma-term.js';
import { MaStatus } from '../src/components/ma-status.js';

class CountStatus extends MaStatus {
  updates = 0;
  override updated() { super.updated(); this.updates++; }
}
customElements.define('test-ssr-status', CountStatus);

describe('server state and ordinary browser updates', () => {
  it('retains role, label and attribute ordering semantics without extra updates', async () => {
    const status = await fixture<CountStatus>(html`<test-ssr-status id="s" state="failed" role="presentation" aria-label="supplied"></test-ssr-status>`);
    expect(status.updates).to.equal(1);
    expect(status.getAttribute('role')).to.equal('img');
    expect(status.getAttribute('aria-label')).to.equal('failed');
    expect([...status.attributes].map(a => a.name)).to.deep.equal(['id', 'state', 'role', 'aria-label']);
    status.setAttribute('role', 'presentation'); status.setAttribute('aria-label', 'app');
    await Promise.resolve(); expect(status.updates).to.equal(1);
    expect(status.getAttribute('aria-label')).to.equal('app');
    status.state = 'passed'; await status.updateComplete;
    expect(status.updates).to.equal(2);
    expect(status.getAttribute('role')).to.equal('img'); expect(status.getAttribute('aria-label')).to.equal('passed');
  });

  it('a note sets role on connection, not on every update', async () => {
    const note = await fixture(html`<ma-note role="presentation" n="1"></ma-note>`);
    expect(note.getAttribute('role')).to.equal('note');
    note.setAttribute('role', 'complementary'); note.setAttribute('n', '2'); await (note as Element & { updateComplete: Promise<unknown> }).updateComplete;
    expect(note.getAttribute('role')).to.equal('complementary');
  });

  it('uses server fallback values without an inline style attribute', async () => {
    const wrap = await fixture(html`<div style="width:400px">
      <ma-term start="2020-01-01" end="2020-01-11" now="2020-01-06"></ma-term>
      <ma-band value="2" total="4"></ma-band>
      <ma-row state="running" progress="50"></ma-row>
    </div>`);
    const term = wrap.querySelector('ma-term')!, band = wrap.querySelector('ma-band')!, row = wrap.querySelector('ma-row')!;
    await Promise.all([term.updateComplete, band.updateComplete, row.updateComplete]);
    term.setAttribute('data-ssr-at', '0.5'); term.style.removeProperty('--at');
    band.setAttribute('data-ssr-x', '-50%'); band.style.removeProperty('--x');
    row.setAttribute('data-ssr-p', '0.5'); row.style.removeProperty('--p');
    expect(term.shadowRoot!.querySelector('.used')!.getBoundingClientRect().width).to.be.closeTo(200, .5);
    expect(getComputedStyle(band).getPropertyValue('--x').trim()).to.equal('-50%');
    expect(getComputedStyle(row.shadowRoot!.querySelector('.bar i')!).transform).to.match(/^matrix\(0\.5,/);
  });
});
