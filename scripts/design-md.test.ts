/* npm run design-md: writes DESIGN.md from the tokens (test/design-md.ts), in a browser so every
   calc() and var() is resolved as a page resolves it. test/design-md.test.ts checks it stays so. */
import { writeFile } from '@web/test-runner-commands';
import { designMd } from '../test/design-md.js';

it('writes DESIGN.md', async () => { await writeFile({ path: '../DESIGN.md', content: designMd() }); });
