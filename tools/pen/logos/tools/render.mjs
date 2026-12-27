// node render.mjs <product> [slug-filter] [--quality ultra] [--out dir]
//   renders ideas from pen/logos/<product>.js into <out>/<product>/<slug>.png + .json (the source to re-render)
// node render.mjs --json file.json [...]   re-renders saved sources
import puppeteer from "puppeteer-core";
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const flag = (name, dflt) => { const i = args.indexOf(name); if (i < 0) return dflt; const v = args[i + 1]; args.splice(i, 2); return v; };
const quality = flag("--quality", "ultra");
const outRoot = flag("--out", (process.env.LOGOS_OUT ?? process.env.HOME + "/scratch/logos") + "/drafts");
const size = Number(flag("--size", "1800"));
const port = flag("--port", "4800");
const jsonMode = args[0] === "--json";

const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome", headless: "new",
  args: ["--no-sandbox", "--use-angle=vulkan", "--enable-features=Vulkan", "--ignore-gpu-blocklist", "--enable-gpu"],
});
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.log("pageerror:", e.message));
  page.on("console", (m) => { if (m.type() === "error") console.log("console:", m.text()); });
  await page.setViewport({ width: size, height: size, deviceScaleFactor: 1 });
  // The first page's on-screen context fails while the GPU process starts (no Vulkan surface headless); a reload gets a good one.
  await page.goto(`http://127.0.0.1:${port}/index.html#renderer=webgl`, { waitUntil: "domcontentloaded", timeout: 90000 });
  await new Promise((r) => setTimeout(r, 1500));
  await page.reload({ waitUntil: "domcontentloaded", timeout: 90000 });
  await page.addStyleTag({ content: `body{display:block!important;margin:0}.panel,.stage-foot,.light,#tip-outlines,#model-card{display:none!important}
    .stage{position:fixed!important;inset:0!important;width:${size}px!important;height:${size}px!important}
    #scene{position:absolute!important;inset:0!important;width:${size}px!important;height:${size}px!important}` });
  await page.waitForFunction(() => window.penPlayground, { timeout: 60000 });
  await page.evaluate(() => { const pg = window.penPlayground.playground; pg.page = pg.measurePage(); pg.settings.loop = false; });
  const gpu = await page.evaluate(async () => (await import("/logos/driver.js")).gpuName());
  if (await page.evaluate(() => window.penPlayground.playground.gl.isContextLost())) throw new Error("context lost");
  console.log("GPU:", gpu);
  if (!/GTX 1060/.test(gpu)) throw new Error("not on the GTX 1060: " + gpu);

  const jobs = [];
  if (jsonMode) {
    for (const file of args.slice(1)) jobs.push({ file, spec: JSON.parse(fs.readFileSync(file)) });
  } else {
    const [product, filter] = args;
    const slugs = await page.evaluate(async (product) => (await import(`/logos/${product}.js?v=${Date.now()}`)).IDEAS.map((i) => i.slug), product);
    for (const slug of slugs) if (!filter || filter.split(",").some((f) => slug.includes(f))) jobs.push({ product, slug });
  }

  for (const job of jobs) {
    const result = await page.evaluate(async (job, quality) => {
      const driver = await import("/logos/driver.js");
      let spec = job.spec;
      if (!spec) {
        const { IDEAS } = await import(`/logos/${job.product}.js?v=${window.__v ??= Date.now()}`);
        const lib = await import("/logos/lib.js");
        const idea = IDEAS.find((i) => i.slug === job.slug);
        lib.resetSeeds(idea.seed ?? 7);
        const paths = idea.draw(lib);
        const framing = driver.fit(paths, window.penPlayground.playground.page, { fill: idea.fill ?? 0.72 });
        spec = { product: job.product, slug: idea.slug, title: idea.title, line: idea.line, flat: idea.flat, materials: idea.materials,
          seed: idea.seed ?? 7, zoom: idea.zoom ?? framing.zoom, view: idea.view ?? framing.view, calligraphic: idea.calligraphic ?? false,
          settings: idea.settings, paths: driver.pathsToJson(paths) };
      }
      const r = await driver.render(spec, { quality: spec.quality ?? quality });
      return { spec, ...r };
    }, job, quality);
    const { spec, png, ...timing } = result;
    if (timing.lost) throw new Error(`context lost while rendering ${spec.slug}`);
    if (timing.stillWet) console.log(`WARNING ${spec.slug}: ink still changing after ${timing.driedSeconds}s of drying`);
    const dir = job.file ? path.dirname(job.file) : path.join(outRoot, job.product);
    fs.mkdirSync(dir, { recursive: true });
    const base = job.file ? job.file.replace(/\.json$/, "") : path.join(dir, spec.slug);
    fs.writeFileSync(base + ".png", Buffer.from(png.split(",")[1], "base64"));
    if (!job.file) fs.writeFileSync(base + ".json", JSON.stringify({ ...spec, quality, render: { gpu, ...timing } }));
    console.log(`${spec.product}/${spec.slug}: pen ${timing.penSeconds.toFixed(1)}s, dried ${timing.driedSeconds.toFixed(1)}s, render ${(timing.totalMs / 1000).toFixed(1)}s wall (pen ${(timing.penMs / 1000).toFixed(1)}s), pen changes ${timing.penChanges}, zoom ${spec.zoom.toFixed(2)}, canvas ${timing.canvas.join("x")}, cells ${timing.cells.join("x")}`);
  }
} finally {
  await browser.close();
}
