import { expect } from '@open-wc/testing';
/* only the classes: no ma/elements/* module is loaded on this page */
import * as band from '../src/components/ma-band.js';
import * as button from '../src/components/ma-button.js';
import * as coachmark from '../src/components/ma-coachmark.js';
import * as field from '../src/components/ma-field.js';
import * as headline from '../src/components/ma-headline.js';
import * as history from '../src/components/ma-history.js';
import * as mark from '../src/components/ma-mark.js';
import * as meta from '../src/components/ma-meta.js';
import * as mix from '../src/components/ma-mix.js';
import * as moire from '../src/components/ma-moire.js';
import * as rail from '../src/components/ma-rail.js';
import * as ref from '../src/components/ma-ref.js';
import * as row from '../src/components/ma-row.js';
import * as status from '../src/components/ma-status.js';
import * as term from '../src/components/ma-term.js';
import * as tickRule from '../src/components/ma-tick-rule.js';

const modules = [band, button, coachmark, field, headline, history, mark, meta, mix, moire, rail, ref, row, status, term, tickRule];
const tags = ['ma-band', 'ma-button', 'ma-coachmark', 'ma-field', 'ma-headline', 'ma-history', 'ma-mark', 'ma-meta',
  'ma-mix', 'ma-moire', 'ma-note', 'ma-rail', 'ma-ref', 'ma-row', 'ma-status', 'ma-term', 'ma-tick-rule'];

describe('registration lives in ma/elements only', () => {
  it('importing every ma/components module defines no tag', () => {
    expect(modules.length).to.equal(16);
    expect(tags.filter(t => customElements.get(t))).to.deep.equal([]);
  });
});
