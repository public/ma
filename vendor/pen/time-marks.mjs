// Private: what each mark on the demo page costs, per frame, on the real GPU (default) or on
// SwiftShader (--swiftshader). Serve the repository at its root first (see VENDOR.md).
//   node vendor/pen/time-marks.mjs [url] [--swiftshader] [--dpr=2]
import puppeteer from 'puppeteer-core';

const swift = process.argv.includes('--swiftshader');
const dpr = Number(process.argv.find(a => a.startsWith('--dpr='))?.slice(6) ?? 2);
const url = (process.argv.slice(2).find(a => !a.startsWith('--')) ?? 'http://127.0.0.1:4792/vendor/pen/demo.html') + '?measure=1';
export const GPU_ARGS = ['--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist', '--enable-gpu'];
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', headless: 'new', protocolTimeout: 1200000,
  args: ['--no-sandbox', ...(swift ? ['--enable-unsafe-swiftshader'] : GPU_ARGS)],
});
const page = await browser.newPage();
page.on('pageerror', e => console.error('page error:', e.message));
await page.setViewport({ width: 1100, height: 1500, deviceScaleFactor: dpr });
await page.goto(url);
// On SwiftShader a mark can take longer than ma waits for it; those that finished are reported.
const waited = await page.waitForFunction('window.inkReport && window.inkReport() >= 12', { timeout: swift ? 300000 : 60000, polling: 2000 }).then(() => true, () => false);
if (!waited) console.log('not every mark finished in time');
const gpu = await page.evaluate(() => window.inkGPU());
if (!swift && /swiftshader/i.test(gpu)) throw new Error(`time-marks: asked for the GPU but got ${gpu}`);
console.log(`GPU: ${gpu}\n` + await page.evaluate(() => (window.inkReport(), document.getElementById('timings').textContent)));
await browser.close();
