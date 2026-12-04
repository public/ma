import { chromeLauncher } from '@web/test-runner-chrome';

/* Tests load the global stylesheet first, as a page would. CHROME_PATH picks the browser. */
export default {
  files: 'test/**/*.test.js',
  nodeResolve: true,
  browsers: [chromeLauncher({ launchOptions: {
    executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
    args: ['--no-sandbox', '--headless=new'],
  } })],
  testRunnerHtml: testFramework => `<!doctype html><html><head>
    <link rel="stylesheet" href="/src/ma.css"></head>
    <body><script type="module" src="${testFramework}"></script></body></html>`,
};
