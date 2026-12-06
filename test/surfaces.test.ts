import { expect } from '@open-wc/testing';
import { emulateMedia } from '@web/test-runner-commands';

const ROLES = ['--ma-bg', '--ma-fg', '--ma-fg-2', '--ma-rule', '--ma-raised', '--ma-a-text', '--ma-b-text', '--ma-focus', '--ma-mix-layers', '--ma-mix-src', '--ma-mark-opacity', '--ma-disabled-bg', '--ma-disabled-fg', '--ma-disabled-edge'];
const roles = (el: Element) => ROLES.map(r => getComputedStyle(el).getPropertyValue(r).trim());
const mount = (cls: string) => { const d = document.createElement('div'); d.className = cls; document.body.append(d); return d; };

describe('surfaces', () => {
  afterEach(async () => { document.querySelectorAll('body > div').forEach(d => d.remove()); await emulateMedia({ colorScheme: 'light' }); });

  it('follow the system setting: light, then dark', async () => {
    await emulateMedia({ colorScheme: 'light' });
    const light = roles(document.documentElement);
    await emulateMedia({ colorScheme: 'dark' });
    const dark = roles(document.documentElement);
    expect(dark[0]).to.not.equal(light[0]);
    expect(getComputedStyle(document.documentElement).colorScheme).to.equal('dark');
  });
  it('.ma-dark gives exactly the values the dark system setting gives', async () => {
    await emulateMedia({ colorScheme: 'dark' });
    const system = roles(document.documentElement);
    await emulateMedia({ colorScheme: 'light' });
    expect(roles(mount('ma-dark'))).to.deep.equal(system);
  });
  it('.ma-light forces light inside a dark page', async () => {
    await emulateMedia({ colorScheme: 'light' });
    const light = roles(document.documentElement);
    await emulateMedia({ colorScheme: 'dark' });
    expect(roles(mount('ma-light'))).to.deep.equal(light);
  });
});
