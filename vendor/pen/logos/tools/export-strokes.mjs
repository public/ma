// Exports a logo mark's pen strokes as public data, for ma to draw live with its own light ink (ma/ink/lite):
// for each layer (in stroke order) its colour role, colour and nib, and for each stroke the pen's own
// recorded motion from Wet Ink's hand: [x mm, y mm (up), t s from the stroke's start, pressure 0-1] every
// 4 ms, and when the stroke starts in the mark's time. Path data only: no Wet Ink code goes with it.
//
//   node vendor/pen/logos/tools/export-strokes.mjs [module] [slug] [--out assets/logos/ma/ma-red-bowl.json]
//   (defaults: r4 ma-red-bowl, primaries)
//
// Needs Chrome (/usr/bin/google-chrome); a GPU is used if there is one. Serves vendor/pen itself on a free
// local port and stops it after.
import puppeteer from "puppeteer-core";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import net from "node:net";

const here = path.dirname(new URL(import.meta.url).pathname);
const pen = path.resolve(here, "../..");
const repo = path.resolve(pen, "../..");
const args = process.argv.slice(2);
const flag = (name, dflt) => { const i = args.indexOf(name); if (i < 0) return dflt; const v = args[i + 1]; args.splice(i, 2); return v; };
const outFile = path.resolve(repo, flag("--out", "assets/logos/ma/ma-red-bowl.json"));
const [module = "r4", slug = "ma-red-bowl"] = args;
const SIZE = 1200;

const freePort = () => new Promise((resolve) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => resolve(port)); }); });
const port = await freePort();
const server = spawn("python3", ["-m", "http.server", String(port), "--bind", "127.0.0.1", "--directory", pen], { stdio: "ignore" });
await new Promise((r) => setTimeout(r, 800));
const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome", headless: "new",
  args: ["--no-sandbox", "--use-angle=vulkan", "--enable-features=Vulkan", "--ignore-gpu-blocklist", "--enable-gpu"],
});
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.log("pageerror:", e.message));
  await page.setViewport({ width: SIZE, height: SIZE, deviceScaleFactor: 1 });
  // The first page's on-screen context can fail while the GPU process starts; a reload gets a good one.
  await page.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: "domcontentloaded", timeout: 90000 });
  await new Promise((r) => setTimeout(r, 1500));
  await page.reload({ waitUntil: "domcontentloaded", timeout: 90000 });
  await page.waitForFunction(() => window.penPlayground, { timeout: 60000 });
  await page.evaluate(() => { const pg = window.penPlayground.playground; pg.page = pg.measurePage(); pg.settings.loop = false; });
  const data = await page.evaluate(async (module, slug) => (await import("/logos/tools/export-strokes-page.js")).exportStrokes(module, slug), module, slug);
  if (!data.ok) throw new Error("export-strokes: the pen-down runs did not match the paths");
  const json = {
    mark: slug, colourway: "primaries",
    about: "Pen strokes of the ma logo, layer by layer in stroke order. Units: mm, y up. Each point is [x, y, t, pressure]: t in s from the stroke's start, pressure 0-1, every 4 ms. A stroke's start is in the mark's time, s. nib: broad (an edge of width mm at angle degrees anticlockwise from horizontal) or round (width mm).",
    layers: data.layers,
  };
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  fs.writeFileSync(outFile, JSON.stringify(json) + "\n");
  console.log(`export-strokes: ${outFile} (${(fs.statSync(outFile).size / 1024).toFixed(1)} KB, ${data.layers.reduce((n, l) => n + l.strokes.length, 0)} strokes)`);
} finally {
  await browser.close();
  server.kill();
}
