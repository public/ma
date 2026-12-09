// Every story gets ma's global CSS, its elements and light ink as the ink renderer, and the toolbar's three switches: the theme,
// touch size (--ma-control 4, as on a coarse pointer) and the structure overlay (columns and
// baselines). Phone and desktop viewports are the two widths a review looks at.
import '../../src/ma.css';
import '../../src/styles/rooms.css';
import '../../src/elements/all.js';
import { setInkRenderer } from '../../src/core/ink-renderer.js';
import { inkLite } from '../../src/ink/lite.js';

/* ma's components draw no ink themselves: the Storybook installs light ink (ma/ink/lite) so the hand-drawn marks show */
setInkRenderer(inkLite());

const html = document.documentElement;
const withSwitches = (story: () => unknown, { globals }: { globals: Record<string, string> }) => {
  html.classList.toggle('ma-light', globals.theme === 'light');
  html.classList.toggle('ma-dark', globals.theme === 'dark');
  html.style.setProperty('--ma-control', globals.touch === 'on' ? '4' : '');
  if (globals.structure === 'on') html.setAttribute('data-ma-structure', ''); else html.removeAttribute('data-ma-structure');
  return story();
};

export default {
  decorators: [withSwitches],
  globalTypes: {
    theme: { description: 'Surface', toolbar: { title: 'Theme', icon: 'mirror', items: ['system', 'light', 'dark'], dynamicTitle: true } },
    touch: { description: 'Touch size', toolbar: { title: 'Touch', icon: 'grow', items: ['off', 'on'], dynamicTitle: true } },
    structure: { description: 'Columns and baselines', toolbar: { title: 'Structure', icon: 'grid', items: ['off', 'on'], dynamicTitle: true } },
  },
  initialGlobals: { theme: 'system', touch: 'off', structure: 'off' },
  parameters: {
    layout: 'fullscreen',
    viewport: { options: {
      phone: { name: 'Phone (390)', styles: { width: '390px', height: '844px' } },
      desktop: { name: 'Desktop (1440)', styles: { width: '1440px', height: '900px' } },
    } },
    controls: { expanded: true },
  },
};
