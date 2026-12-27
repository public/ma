import { expect, nextFrame } from '@open-wc/testing';
import { emulateMedia, setViewport } from '@web/test-runner-commands';
import { render, nothing } from 'lit';
import { checkPage } from '../src/core/checks.js';
import { setInkRenderer } from '../src/core/ink-renderer.js';
import '../src/elements/all.js';
import * as components from '../storybook/stories/components.stories.js';
import * as foundations from '../storybook/stories/foundations.stories.js';
import * as parts from '../storybook/stories/parts.stories.js';
import * as rooms from '../storybook/stories/rooms.stories.js';

/* Every Storybook story passes ma's page checks, light and dark, at 320px and wide: rendered here
   as storybook/.storybook/preview.ts sets it up (ma's global CSS and its elements), without building
   the Storybook. A test a story and theme, so a failure names them, and each width's stories are split
   over SHARDS files (stories-<width>-<shard>.test.ts): the runner gives a file two minutes, which a
   slow CI node can't fit a whole width into. */
const SHARDS = 4, WIDTHS = [320, 1440];
type Args = Record<string, unknown>;
type Story = ((args: Args) => unknown) | { args?: Args; render: (args: Args) => unknown };

/* A theme switch starts colour transitions, short under reduced motion but not over until a frame
   says so, which a loaded machine can leave late: finish them, in shadow roots too, before reading.
   Asking for an element's animations brings its style up to date first, so none is still to start */
function settle(el: Element) {
  for (const a of el.getAnimations()) if (a instanceof CSSTransition) a.finish();
  for (const child of [...el.children, ...el.shadowRoot?.children ?? []]) settle(child);
}

const stories = Object.entries({ components, foundations, parts, rooms }).flatMap(([file, module]) =>
  Object.entries(module as Record<string, unknown>).filter(([name]) => name !== 'default').map(([name, s]) => {
    const story = s as Story;
    return { name: `${file} ${name}`, draw: () => typeof story === 'function' ? story({}) : story.render(story.args ?? {}) };
  }));

export function checkStories(width: number, shard: number) {
  describe(`ma's stories pass its page checks at ${width}`, () => {
    const html = document.documentElement;
    let sheet: HTMLLinkElement, root: HTMLDivElement;
    before(async () => {
      sheet = document.createElement('link');
      sheet.rel = 'stylesheet'; sheet.href = '/src/styles/rooms.css';
      await new Promise(done => { sheet.onload = done; document.head.append(sheet); });
      document.body.style.margin = '0';
      /* the preview draws light ink; here the renderer shows the canvas without painting it. The page
         checks read no pixels and ma sizes the canvas itself, while painting a page of marks takes
         seconds, more than one test has on a slow node (the ink has its own tests) */
      setInkRenderer({ frame: (_mark, f) => f.canvas });
      await emulateMedia({ reducedMotion: 'reduce' });
      await setViewport({ width, height: 900 });
    });
    after(async () => {
      sheet.remove(); document.body.style.margin = ''; html.classList.remove('ma-light', 'ma-dark');
      setInkRenderer(null);
      await emulateMedia({ reducedMotion: 'no-preference' });
    });

    /* a shard without its file would leave its stories unchecked and nothing else would say so: every
       file looks for all of them */
    it('every shard of the stories has its test file', async () => {
      for (const w of WIDTHS) for (let n = 1; n <= SHARDS; n++) {
        const file = `stories-${w}-${n}.test.ts`, res = await fetch(new URL(file, import.meta.url));
        expect(res.ok ? (await res.text()).split('\n//#')[0] : 'no file', file).to.include(`checkStories(${w}, ${n})`);
      }
    });

    /* each story is drawn once, then checked in both themes */
    for (const story of stories.filter((_, i) => i % SHARDS === shard - 1)) describe(story.name, () => {
      before(async () => {
        html.classList.remove('ma-light', 'ma-dark'); html.classList.add('ma-light');
        root = document.createElement('div');
        document.body.append(root);
        render(story.draw() as Parameters<typeof render>[0], root);
        await document.fonts.ready;
      });
      after(() => { render(nothing, root); root.remove(); });
      for (const theme of ['light', 'dark']) it(`${theme}`, async () => {
        html.classList.remove('ma-light', 'ma-dark'); html.classList.add(`ma-${theme}`);
        /* components measure themselves over a few frames */
        await nextFrame(); await nextFrame(); await new Promise(r => setTimeout(r, 30));
        settle(html);
        expect(checkPage(root).map(f => `${f.check}: ${f.detail}`)).to.deep.equal([]);
      });
    });
  });
}
