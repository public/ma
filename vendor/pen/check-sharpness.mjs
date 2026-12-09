// Private check (needs a GPU browser, so not in CI): every mark Wet Ink draws on the demo page must
// be at least as crisp as a plain anti-aliased path of the same centreline, size and dpr (drawn
// below), with visible ink detail inside it.
//   npm run build; serve the repository at its root; then
//   node vendor/pen/check-sharpness.mjs http://127.0.0.1:4792/vendor/pen/demo.html
// Passes when the median edge is no wider than the plain path's, its 90th percentile at most one
// pixel wider, and the detail inside clearly more than the plain path's.
import puppeteer from 'puppeteer-core';

const url = process.argv[2] ?? 'http://127.0.0.1:4792/vendor/pen/demo.html';
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist', '--enable-gpu'],
});
let failed = 0;
for (const dpr of (process.env.DPRS ?? '1,2').split(',').map(Number)) {
  const page = await browser.newPage();
  page.on('pageerror', e => console.error('page error:', e.message));
  page.on('console', m => { if (m.type() === 'error') console.error('console error:', m.text()); });
  await page.setViewport({ width: 1100, height: 1500, deviceScaleFactor: dpr });
  await page.goto(url);
  await page.waitForFunction('window.inkReport && window.inkReport() >= 12', { timeout: 60000 });
  const gpu = await page.evaluate(() => window.inkGPU());
  if (/swiftshader/i.test(gpu)) throw new Error(`check-sharpness: needs the GPU, got ${gpu}`);
  if (dpr === 1) console.log(`GPU: ${gpu}`);
  const rows = await page.evaluate(async () => {
    // the baseline: a plain anti-aliased path of the same centreline, each segment as wide as its pressure says
    const solidBrush = {
      frame(mark, { t, context: c, canvas }) {
        c.strokeStyle = mark.colour; c.lineCap = 'round';
        for (const s of mark.strokes) for (let i = 1; i < s.points.length && s.points[i].t <= t - s.start; i++) {
          const a = s.points[i - 1], b = s.points[i];
          c.lineWidth = s.min + (s.width - s.min) * b.p;
          c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
        }
        return canvas;
      },
    };
    // Edge: along every row and column, each run of ink is found, and at each of its ends the number
    // of pixels opacity takes to go from 10% to 90% of the run's median (0 or 1 for a hard,
    // anti-aliased edge; more for a soft, blurred or upscaled one); the median of them all.
    // Detail: the spread of lightness, as seen over the mark's surface, where opacity is at least 85%
    // of the mark's most (about 0 for a flat fill).
    const measure = (canvas, surface) => {
      const { width: w, height: h } = canvas;
      const alpha = canvas.getContext('2d').getImageData(0, 0, w, h).data;
      const seen = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d');
      seen.fillStyle = surface; seen.fillRect(0, 0, w, h); seen.drawImage(canvas, 0, 0);
      const d = seen.getImageData(0, 0, w, h).data;
      let most = 0;
      for (let i = 3; i < alpha.length; i += 4) most = Math.max(most, alpha[i]);
      const rises = [], inside = [];
      const scan = (count, at) => {
        let start = -1;
        for (let k = 0; k <= count; k++) {
          const v = k < count ? alpha[at(k) * 4 + 3] : 0;
          if (v > most * 0.05 && start < 0) start = k;
          if (v <= most * 0.05 && start >= 0) {
            const run = []; for (let j = start; j < k; j++) run.push(alpha[at(j) * 4 + 3]);
            // the run's own depth: its median, so a pool or a streak inside it does not count as its edge
            const top = [...run].sort((p, q) => p - q)[Math.floor(run.length / 2)];
            if (run.length >= 3 && top > most * 0.3) {
              const up = run.findIndex(v => v >= top * 0.9) - run.findIndex(v => v > top * 0.1);
              const back = [...run].reverse(), down = back.findIndex(v => v >= top * 0.9) - back.findIndex(v => v > top * 0.1);
              rises.push(up, down);
            }
            start = -1;
          }
        }
      };
      for (let y = 0; y < h; y++) scan(w, x => y * w + x);
      for (let x = 0; x < w; x++) scan(h, y => y * w + x);
      for (let i = 0; i < w * h; i++) if (alpha[i * 4 + 3] >= most * 0.85) inside.push(0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]);
      // Stripes across the line: each column's mean opacity, less the mean of the 21 columns around
      // it, as a share of the line's mean; the largest such bump (a seam between pen steps shows here).
      const columns = [];
      for (let x = 0; x < w; x++) { let total = 0; for (let y = 0; y < h; y++) total += alpha[(y * w + x) * 4 + 3]; columns.push(total / h); }
      const inked = columns.filter(v => v > most * 0.05 / 4);
      const level = inked.reduce((t, v) => t + v, 0) / Math.max(1, inked.length);
      let stripes = 0;
      for (let x = 10; x < w - 10; x++) {
        if (columns[x] < level * 0.5) continue;
        let around = 0; for (let k = -10; k <= 10; k++) around += columns[x + k];
        if (Math.min(...columns.slice(x - 10, x + 11)) < level * 0.5) continue;
        stripes = Math.max(stripes, Math.abs(columns[x] - around / 21) / level);
      }
      rises.sort((p, q) => p - q);
      const mean = inside.reduce((s, v) => s + v, 0) / Math.max(1, inside.length);
      const spread = Math.sqrt(inside.reduce((s, v) => s + (v - mean) ** 2, 0) / Math.max(1, inside.length));
      return { edge: rises[Math.floor(rises.length / 2)] ?? Infinity, softest: rises[Math.floor(rises.length * 0.9)] ?? Infinity, detail: spread, stripes };
    };
    const out = [];
    for (const mark of window.inkMarks) {
      const w = Math.ceil(mark.width * mark.dpr), h = Math.ceil(mark.height * mark.dpr);
      const wet = Object.assign(document.createElement('canvas'), { width: w, height: h });
      const bitmap = await window.wetInkRenderer.frame(mark, { t: Infinity, final: true, signal: new AbortController().signal });
      wet.getContext('2d').drawImage(bitmap, 0, 0, w, h);
      const plain = Object.assign(document.createElement('canvas'), { width: w, height: h });
      const context = plain.getContext('2d');
      context.setTransform(mark.dpr, 0, 0, mark.dpr, 0, 0);
      solidBrush.frame(mark, { t: Infinity, context, canvas: plain });
      out.push({ name: `${mark.theme} ${mark.kind}${mark.shape ? ' ' + mark.shape : ''}`, size: `${w}×${h}`, wet: measure(wet, mark.surface), plain: measure(plain, mark.surface) });
    }
    return out.sort((p, q) => p.name.localeCompare(q.name));
  });
  for (const r of rows) {
    const ok = r.wet.edge <= r.plain.edge && r.wet.softest <= r.plain.softest + 1 && r.wet.detail >= r.plain.detail + 2;
    if (!ok) failed++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} @${dpr}x ${r.name.padEnd(20)} ${r.size.padEnd(9)} edge ${r.wet.edge} px, 90th ${r.wet.softest} (plain ${r.plain.edge}, ${r.plain.softest})  detail ${r.wet.detail.toFixed(1)} (plain ${r.plain.detail.toFixed(1)})  stripes ${(r.wet.stripes * 100).toFixed(1)}% (plain ${(r.plain.stripes * 100).toFixed(1)}%)`);
  }
  await page.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
