// node render4.mjs [slug-filter] [--colourways a,b] [--animate slug --every 2 --dry 1.5 --size 1080]
// Renders round-3 marks from their layers in each colourway into r3/<product>/NN-slug-colourway.{png,json},
// the swatch sheet per colourway (r3/swatch-<colourway>.png/json), or a film's frames (r3/frames-<slug>/).
import puppeteer from "puppeteer-core";
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const flag = (name, dflt) => { const i = args.indexOf(name); if (i < 0) return dflt; const v = args[i + 1]; args.splice(i, 2); return v; };
const size = Number(flag("--size", "1800"));
const colourways = flag("--colourways", "primaries,swapped,dark").split(",");
const animate = flag("--animate", null);
const every = Number(flag("--every", "2"));
const drySeconds = Number(flag("--dry", "1.5"));
const filter = args[0];
const ROOT = (process.env.LOGOS_OUT ?? process.env.HOME + "/scratch/logos") + "/r5";

const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome", headless: "new",
  args: ["--no-sandbox", "--use-angle=vulkan", "--enable-features=Vulkan", "--ignore-gpu-blocklist", "--enable-gpu"],
});
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.log("pageerror:", e.message));
  await page.setViewport({ width: size, height: size, deviceScaleFactor: 1 });
  // The first page's on-screen context fails while the GPU process starts (no Vulkan surface headless); a reload gets a good one.
  await page.goto("http://127.0.0.1:4800/index.html#renderer=webgl", { waitUntil: "domcontentloaded", timeout: 90000 });
  await new Promise((r) => setTimeout(r, 1500));
  await page.reload({ waitUntil: "domcontentloaded", timeout: 90000 });
  await page.addStyleTag({ content: `body{display:block!important;margin:0}.panel,.stage-foot,.light,#tip-outlines,#model-card{display:none!important}
    .stage{position:fixed!important;inset:0!important;width:${size}px!important;height:${size}px!important}
    #scene{position:absolute!important;inset:0!important;width:${size}px!important;height:${size}px!important}` });
  await page.waitForFunction(() => window.penPlayground, { timeout: 60000 });
  await page.evaluate(() => { const pg = window.penPlayground.playground; pg.page = pg.measurePage(); pg.settings.loop = false; });
  const gpu = await page.evaluate(async () => (await import("/logos/driver.js")).gpuName());
  console.log("GPU:", gpu);
  if (!/GTX 1060/.test(gpu)) throw new Error("not on the GTX 1060: " + gpu);
  if (await page.evaluate(() => window.penPlayground.playground.gl.isContextLost())) throw new Error("context lost");

  let frameDir = null;
  await page.exposeFunction("__saveFrame", (i, url) => { fs.writeFileSync(path.join(frameDir, String(i).padStart(5, "0") + ".jpg"), Buffer.from(url.split(",")[1], "base64")); });

  const marks = await page.evaluate(async () => (await import(`/logos/r5.js?v=${Date.now()}`)).MARKS.map((m) => ({ slug: m.slug, product: m.product })));
  const jobs = [];
  if (animate) jobs.push({ slug: animate, colourway: colourways[0], animate: true });
  else if (filter === "swatch") for (const c of colourways) jobs.push({ slug: "swatch", colourway: c });
  else for (const m of marks) if (!filter || filter.split(",").some((f) => m.slug.includes(f))) for (const c of colourways) jobs.push({ ...m, colourway: c });

  for (const job of jobs) {
    if (job.animate) { frameDir = path.join(ROOT, `frames-${job.slug}`); fs.rmSync(frameDir, { recursive: true, force: true }); fs.mkdirSync(frameDir, { recursive: true }); }
    const result = await page.evaluate(async (job, opts) => {
      const driver = await import("/logos/driver.js");
      const r3 = await import(`/logos/r5.js?v=${window.__v ??= Date.now()}`);
      const { buildLayers } = await import(`/logos/r3-lib.js?v=${window.__v}`);
      const { PRACTISED } = await import("/logos/lib.js");
      const mark = job.slug === "swatch" ? r3.SWATCH : r3.MARKS.find((m) => m.slug === job.slug);
      const base = r3.COLOURWAYS[job.colourway];
      // A mark may reassign inks in one colourway where the plain swap would mix muddy (see the mark's own note).
      const way = mark.inks?.[job.colourway] ? { ...base, label: mark.inks[job.colourway].label, inks: { ...base.inks, ...mark.inks[job.colourway].inks } } : base;
      const seed = 7;
      const { paths, layers } = buildLayers(mark, way, seed);
      const framing = driver.fit(paths, window.penPlayground.playground.page, { fill: 0.72 });
      const spec = {
        slug: mark.slug, product: mark.product, title: mark.title, line: mark.line, spacing: mark.spacing, colourway: job.colourway, colourwayLabel: way.label,
        palette: way.inks, seed, zoom: framing.zoom, view: framing.view, calligraphic: false,
        settings: { ...PRACTISED, ...way.paper }, layers, paths: driver.pathsToJson(paths),
      };
      const r = await driver.render(spec, { quality: "finest", animate: opts.animate ? { every: opts.every, drySeconds: opts.drySeconds } : null });
      // Each layer's timing: from its first path's pen-down to its last path's lift.
      const ok = r.pathTimes.length === paths.length;
      for (const layer of spec.layers) {
        const [a, b] = layer.paths;
        layer.timing = ok && b > a ? { start: +r.pathTimes[a][0].toFixed(3), end: +r.pathTimes[b - 1][1].toFixed(3) } : null;
      }
      return { spec, ...r, timingOk: ok };
    }, job, { animate: Boolean(job.animate), every, drySeconds });
    const { spec, png, ...timing } = result;
    if (timing.lost) throw new Error(`context lost while rendering ${spec.slug}`);
    if (!timing.timingOk) console.log(`WARNING ${spec.slug}: ${timing.pathTimes.length} pen-down runs for ${spec.paths.length} paths; layer timings left null`);
    const meta = { ...spec, render: { gpu, quality: "finest", ...timing, pathTimes: undefined } };
    if (job.animate) {
      fs.writeFileSync(path.join(frameDir, "spec.json"), JSON.stringify(meta));
      console.log(`frames ${spec.slug}: ${timing.framesSaved} frames, every ${every}/60 s, wall ${(timing.totalMs / 1000).toFixed(1)}s`);
      continue;
    }
    const dir = job.slug === "swatch" ? ROOT : path.join(ROOT, spec.product);
    fs.mkdirSync(dir, { recursive: true });
    const base = path.join(dir, `${spec.slug}-${job.colourway}`);
    fs.writeFileSync(base + ".png", Buffer.from(png.split(",")[1], "base64"));
    fs.writeFileSync(base + ".json", JSON.stringify(meta));
    console.log(`${spec.slug}-${job.colourway}: pen ${timing.penSeconds.toFixed(1)}s dry ${timing.driedSeconds.toFixed(1)}s, wall ${(timing.totalMs / 1000).toFixed(1)}s, layers ${spec.layers.map((l) => `${l.name}@${l.timing ? l.timing.start.toFixed(1) : "?"}`).join(" ")}`);
  }
} finally {
  await browser.close();
}
