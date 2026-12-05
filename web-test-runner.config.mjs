import { chromeLauncher } from '@web/test-runner-chrome';
import { esbuildPlugin } from '@web/dev-server-esbuild';

/* Tests load the global stylesheet first, as a page would. CHROME_PATH picks the browser. */
export default {
  /* tests and sources are TypeScript, served through esbuild (types stripped, not checked:
     npm run typecheck checks them) */
  files: 'test/**/*.test.ts',
  plugins: [esbuildPlugin({ ts: true, target: 'es2022', tsconfig: 'tsconfig.json' })],
  nodeResolve: true,
  /* one page at a time: Chrome pauses requestAnimationFrame in background pages, which
     fixtures and ma-mark rely on (the flags below are not enough on their own) */
  concurrency: 1,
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
