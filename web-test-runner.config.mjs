import { chromeLauncher } from '@web/test-runner-chrome';
import { esbuildPlugin } from '@web/dev-server-esbuild';

/* emulated forced colours stay on the page's own CDP session until reset, so the test runner
   command can return while the emulation is still in force */
const forcedColourClients = new WeakMap();
/* the reader's default text size and pointer also stay on the page's CDP session: Chromium's
   em/rem media queries and (pointer: coarse) follow these, unlike a root style override */
const readingModeClients = new WeakMap();

/* Tests load the global stylesheet first, as a page would. CHROME_PATH picks the browser. */
export default {
  /* tests and sources are TypeScript, served through esbuild (types stripped, not checked:
     npm run typecheck checks them) */
  files: 'test/**/*.test.ts',
  plugins: [esbuildPlugin({ ts: true, target: 'es2022', tsconfig: 'tsconfig.json' }),
    /* what is on screen in a box of the test's page, as a base64 PNG (test/pixels.ts): for what only
       the painted result can say */
    { name: 'pixels', async executeCommand({ command, payload, session }) {
      if (command === 'pixels') return session.browser.getPage(session.id).screenshot({ clip: payload, encoding: 'base64' });
    } },
    /* Switch to another tab and back to exercise actual document focus transitions. */
    { name: 'switch-tab', async executeCommand({ command, session }) {
      if (command !== 'switch-tab') return undefined;
      const page = session.browser.getPage(session.id), other = await page.browser().newPage();
      try {
        await other.bringToFront();
        const inactive = await page.evaluate(() => !document.hasFocus());
        await page.bringToFront();
        return inactive;
      } finally { await other.close(); }
    } },
    /* the reader's default text size and coarse pointer through CDP, for enlarged-text layouts
       whose em/rem breakpoints and pointer media queries must follow the same setting; set only the
       standard font so Chromium's separate fixed/monospace default stays untouched */
    { name: 'reading-mode', async executeCommand({ command, payload, session }) {
      if (command !== 'reading-mode') return undefined;
      const page = session.browser.getPage(session.id);
      let client = readingModeClients.get(page);
      if (!client) { client = await page.createCDPSession(); readingModeClients.set(page, client); }
      await client.send('Page.setFontSizes', { fontSizes: { standard: payload.fontSize } });
      await client.send('Emulation.setTouchEmulationEnabled', payload.coarse ? { enabled: true, maxTouchPoints: 1 } : { enabled: false });
      return true;
    } },
    /* emulated device safe-area insets (a phone on its side), for testing env(safe-area-inset-*) */
    { name: 'safe-area', async executeCommand({ command, payload, session }) {
      if (command !== 'safe-area') return undefined;
      const client = await session.browser.getPage(session.id).createCDPSession();
      try { await client.send('Emulation.setSafeAreaInsetsOverride', { insets: payload }); }
      finally { await client.detach(); }
      return true;
    } },
    /* forced colours through CDP (the runner's emulateMedia ignores forcedColors on Chrome), for
       shapes that must stay apart when the system replaces colours */
    { name: 'forced-colors', async executeCommand({ command, payload, session }) {
      if (command !== 'forced-colors') return undefined;
      const page = session.browser.getPage(session.id);
      let client = forcedColourClients.get(page);
      if (!client) { client = await page.createCDPSession(); forcedColourClients.set(page, client); }
      await client.send('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: payload }] });
      return true;
    } },
    /* accessible names of nodes by role, from Chromium's accessibility tree: for the sheet's name */
    { name: 'ax', async executeCommand({ command, payload, session }) {
      if (command !== 'ax') return undefined;
      const client = await session.browser.getPage(session.id).createCDPSession();
      try {
        const { nodes } = await client.send('Accessibility.getFullAXTree');
        return nodes.filter(n => n.role?.value === payload.role && !n.ignored).map(n => n.name?.value ?? '');
      } finally { await client.detach(); }
    } }],
  nodeResolve: true,
  /* one page at a time: Chrome pauses requestAnimationFrame in background pages, which
     fixtures and ma-mark rely on (the flags below are not enough on their own) */
  concurrency: 1,
  /* tests that wait for a transition or a frame run in real time: on a loaded CI box mocha's 2 s
     default times them out though nothing is wrong (follow, ma-row, ma-ref did so at load 25) */
  testFramework: { config: { timeout: 10000 } },
  browsers: [chromeLauncher({ launchOptions: {
    executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--headless=new',
      /* test pages run side by side; keep requestAnimationFrame running in each */
      '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'],
  } })],
  testRunnerHtml: testFramework => `<!doctype html><html><head>
    <link rel="stylesheet" href="/src/ma.css"></head>
    <body><script type="module" src="${testFramework}"></script></body></html>`,
};
