import { expect, nextFrame } from '@open-wc/testing';
import { emulateMedia, setViewport } from '@web/test-runner-commands';
import { render, nothing } from 'lit';
import { checkPage } from '../src/core/checks.js';
import type { Finding } from '../src/core/checks.js';
import { setInkRenderer } from '../src/core/ink-renderer.js';
import { inkLite } from '../src/ink/lite.js';
import '../src/elements/all.js';
import * as components from '../storybook/stories/components.stories.js';
import * as foundations from '../storybook/stories/foundations.stories.js';
import * as parts from '../storybook/stories/parts.stories.js';
import * as rooms from '../storybook/stories/rooms.stories.js';

/* Every Storybook story passes ma's page checks, light and dark, at 320px and wide: rendered here
   as storybook/.storybook/preview.ts sets it up (ma's global CSS, its elements, light ink), without
   building the Storybook. One test file a width (stories-<width>.test.ts): all of them in one file
   take longer than the runner gives a file on CI. */
type Args = Record<string, unknown>;
type Story = ((args: Args) => unknown) | { args?: Args; render: (args: Args) => unknown };

/* Known and filed: two things that don't fit a narrow window yet, each let through for one element of
   one story and nothing else. The change that fixes one removes its line. */
const known = [
  /* ma-button keeps its label on one line, so this story's long one runs past the window */
  { story: 'components ButtonSet', element: (root: Element) => [...root.querySelectorAll('ma-button')].at(-1)! },
  /* four links with two counts don't fit nav.ma-nav's bar at 320px */
  { story: 'parts Nav', element: (root: Element) => root.querySelector('nav.ma-nav a:last-child')! },
];

/* checkPage's findings on a story. A known element is checked for contrast and rhythm, then taken out
   and the story checked again for overflow, so whatever else runs past the window is still found */
function check(name: string, root: Element): Finding[] {
  const out = known.find(k => k.story === name)?.element(root) as HTMLElement | undefined;
  if (!out) return checkPage(root);
  const found = checkPage(root).filter(f => f.check !== 'overflow');
  const display = out.style.display;
  out.style.display = 'none';
  found.push(...checkPage(root).filter(f => f.check === 'overflow'));
  out.style.display = display;
  return found;
}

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

export function checkStories(width: number) {
  describe(`ma's stories pass its page checks at ${width}`, function (this: { timeout(ms: number): void }) {
    this.timeout(100000);
    const html = document.documentElement;
    let sheet: HTMLLinkElement;
    beforeEach(async () => {
      sheet = document.createElement('link');
      sheet.rel = 'stylesheet'; sheet.href = '/src/styles/rooms.css';
      await new Promise(done => { sheet.onload = done; document.head.append(sheet); });
      document.body.style.margin = '0';
      setInkRenderer(inkLite());
      await emulateMedia({ reducedMotion: 'reduce' });
    });
    afterEach(async () => {
      sheet.remove(); document.body.style.margin = ''; html.classList.remove('ma-light', 'ma-dark');
      setInkRenderer(null);
      await emulateMedia({ reducedMotion: 'no-preference' });
    });

      /* each story is drawn once and checked in both themes: drawing is most of the time */
    it('light and dark', async () => {
      await setViewport({ width, height: 900 });
      const found: string[] = [];
      for (const story of stories) {
        const root = document.createElement('div');
        document.body.append(root);
        render(story.draw() as Parameters<typeof render>[0], root);
        await document.fonts.ready;
        for (const theme of ['light', 'dark']) {
          html.classList.remove('ma-light', 'ma-dark'); html.classList.add(`ma-${theme}`);
          /* components measure themselves over a few frames */
          await nextFrame(); await nextFrame(); await new Promise(r => setTimeout(r, 30));
          settle(html);
          found.push(...check(story.name, root).map(f => `${story.name}, ${theme}: ${f.check}: ${f.detail}`));
        }
        render(nothing, root); root.remove();
      }
      expect(found).to.deep.equal([]);
    });
  });
}
