import { expect } from '@open-wc/testing';
import { readFile } from '@web/test-runner-commands';
import { designMd } from './design-md.js';

describe('DESIGN.md', () => {
  it('is what the tokens make: run npm run design-md after changing them', async () => {
    expect(await readFile({ path: '../DESIGN.md' })).to.equal(designMd());
  });
});
