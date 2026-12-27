// Page side of export-strokes.mjs: draws a logo mark in Wet Ink's playground and returns the pen's own recorded
// motion, stroke by stroke (where the tip was, when, how hard), with each layer's ink role and nib, as plain data.
import * as driver from "../driver.js";
import { buildLayers } from "../r3-lib.js";
import { PRACTISED } from "../lib.js";
import { SAMPLES_PER_SECOND } from "../../src/hand/pen-motion.js";

export async function exportStrokes(module, slug, colourway = "primaries") {
  const { MARKS, COLOURWAYS } = await import(`../${module}.js`);
  const pg = window.penPlayground.playground;
  const mark = MARKS.find((m) => m.slug === slug);
  const way = COLOURWAYS[colourway];
  const { paths, layers } = buildLayers(mark, way, 7);
  const framing = driver.fit(paths, pg.page, { fill: 0.72 });
  const spec = { slug, seed: 7, zoom: framing.zoom, view: framing.view, settings: { ...PRACTISED, ...way.paper }, layers, paths: driver.pathsToJson(paths) };
  const r = await driver.render(spec, { quality: "low", png: false });
  const perf = pg.performance;
  // pen-down runs of the performance, in path order, sampled every 4 ms (as ma's own hand is)
  const step = Math.round(SAMPLES_PER_SECOND * 0.004);
  const strokes = r.pathTimes.map(([a, b]) => {
    const i0 = Math.round(a * SAMPLES_PER_SECOND), i1 = Math.round(b * SAMPLES_PER_SECOND), pts = [];
    for (let i = i0; i <= i1; i += step) pts.push([+perf.x[i].toFixed(3), +perf.y[i].toFixed(3), +((i - i0) / SAMPLES_PER_SECOND).toFixed(3), +perf.pressure[i].toFixed(3)]);
    if ((i1 - i0) % step) pts.push([+perf.x[i1].toFixed(3), +perf.y[i1].toFixed(3), +((i1 - i0) / SAMPLES_PER_SECOND).toFixed(3), +perf.pressure[i1].toFixed(3)]);
    return { start: +a.toFixed(3), points: pts };
  });
  const toolOf = (i) => paths[i].tool ?? {};
  return {
    ok: r.pathTimes.length === paths.length,
    layers: layers.map((l) => {
      const t = toolOf(l.paths[0]);
      const nib = t.stub === 1 ? { shape: "broad", width: t.nibWidth, angle: t.nibAngle } : { shape: "round", width: t.nibWidth };
      return { name: l.name, role: l.role, ink: l.ink, colour: l.colour, nib, strokes: strokes.slice(l.paths[0], l.paths[1]) };
    }),
  };
}
