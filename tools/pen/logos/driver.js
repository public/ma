// Page-side driver: renders one logo spec in Wet Ink's own playground, pen motion to dry ink.
// A spec: { settings, seed, zoom, view:{x,y}, calligraphic, paths:[pen paths as from createPenPath] }.
import { performPaths, joinPerformances, createTremor, SAMPLES_PER_SECOND } from "../src/hand/pen-motion.js";
import { DEFAULT_SETTINGS } from "../src/playground/settings.js";
import { forPen } from "./pen-settings.js";

/** The farthest the pen may go between two advances of the simulation, mm. */
const MOST_TRAVEL_MM = 0.24;
const FRAME = 1 / 60;
const DRY_STEP = 1 / 15;
const LONGEST_DRYING_S = 90;

export function gpuName() {
  const { gl } = window.penPlayground.playground;
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
}

/** Pen paths as plain JSON and back. */
export function pathsToJson(paths) {
  return paths.map((p) => ({ ...p, xs: Array.from(p.xs, (v) => Math.round(v * 1000) / 1000), ys: Array.from(p.ys, (v) => Math.round(v * 1000) / 1000) }));
}
/** Tools are compared by identity (a new object is a change of pen), so equal ones are made one object again. */
export function pathsFromJson(paths, convert = (tool) => tool) {
  const tools = new Map();
  return paths.map((p) => {
    let tool = p.tool ?? null;
    if (tool) {
      const key = JSON.stringify(tool);
      if (!tools.has(key)) tools.set(key, convert(tool));
      tool = tools.get(key);
    }
    return { ...p, tool, xs: Float32Array.from(p.xs), ys: Float32Array.from(p.ys) };
  });
}

/** Zoom and view that fit the paths with a margin (share of the frame left around the mark). */
export function fit(paths, page, { fill = 0.72, nib = 2 } = {}) {
  let l = Infinity, r = -Infinity, b = Infinity, t = -Infinity;
  for (const p of paths) for (let i = 0; i < p.xs.length; i += 1) { l = Math.min(l, p.xs[i]); r = Math.max(r, p.xs[i]); b = Math.min(b, p.ys[i]); t = Math.max(t, p.ys[i]); }
  const span = Math.max(r - l, t - b) + nib;
  return { zoom: Math.min(6, Math.max(1, (Math.min(page.width, page.height) * fill) / span)), view: { x: (l + r) / 2, y: (b + t) / 2 } };
}

export async function render(spec, { quality = "ultra", png = true, animate = null } = {}) {
  const { playground: pg } = window.penPlayground;
  const started = performance.now();
  const paths = pathsFromJson(spec.paths, (tool) => forPen({ ...spec.settings, ...tool }));

  pg.playing = false;
  Object.assign(pg.settings, DEFAULT_SETTINGS, { loop: false, follow: false, content: "sketch", quality, highlightWords: false, surface: "paper" }, forPen(spec.settings ?? {}), { zoom: spec.zoom ?? 1 });
  pg.seed = spec.seed ?? 7;
  pg.planPerformance = function () {
    const writing = performPaths(paths, this.settings, this.page, this.seed, { calligraphic: Boolean(spec.calligraphic) });
    const steady = { ...this.settings, pace: this.settings.pace * 0.6, pressureVariation: 0, looseness: 0 };
    this.performance = joinPerformances(writing, performPaths([], steady, this.page, this.seed + 1));
    this.tremor = createTremor(this.seed);
  };
  pg.applyQuality();
  pg.applySurface();
  pg.view = { x: spec.view?.x ?? 0, y: spec.view?.y ?? 0 };
  pg.shownView = { ...pg.view, zoom: pg.settings.zoom };
  pg.lastTool = null;
  pg.tool = null;
  pg.restart({ fade: false });
  pg.playing = false;

  const perf = pg.performance;
  let simFrame = 0;
  let saved = 0;
  // The playground holds the pen's touches back until its shaders are compiled: draw nothing before that.
  await pg.ready;
  const clockAtStart = pg.simulation.clock;
  let given = 0;
  const advance = (seconds) => { pg.advance(seconds); given += seconds * pg.settings.speed; };
  // A frame for the film every `animate.every` simulated 60ths of a second, drawn by Wet Ink's own renderer.
  async function snap() {
    simFrame += 1;
    if (simFrame % animate.every !== 0) return;
    pg.draw();
    await window.__saveFrame(saved, pg.canvas.toDataURL("image/jpeg", 0.93));
    saved += 1;
  }
  const end = pg.playedDuration;
  const at = (t) => Math.min(perf.x.length - 1, Math.max(0, Math.round(t * SAMPLES_PER_SECOND)));
  let advances = 0;
  // The pen, on its own clock; each frame is cut so no deposit between two advances spans more than MOST_TRAVEL_MM.
  for (let t = 0; t < end; t += FRAME) {
    let travel = 0;
    for (let i = at(t); i < at(t + FRAME); i += 1) {
      if (perf.height[i] === 0 || perf.height[i + 1] === 0) travel += Math.hypot(perf.x[i + 1] - perf.x[i], perf.y[i + 1] - perf.y[i]);
    }
    const parts = Math.min(96, Math.max(1, Math.ceil(travel / MOST_TRAVEL_MM)));
    for (let k = 0; k < parts; k += 1) {
      advance(FRAME / parts);
      advances += 1;
    }
    if (animate) await snap();
    if (advances % 400 === 0) await new Promise((r) => setTimeout(r, 0));
  }
  const penMs = performance.now() - started;
  // Then the ink dries.
  let dried = 0;
  let still = 0;
  if (animate) {
    for (let t = 0; t < animate.drySeconds; t += FRAME) { advance(FRAME); await snap(); }
    dried += animate.drySeconds;
  }
  for (; dried < LONGEST_DRYING_S && still < 3; dried += DRY_STEP) {
    pg.needsDrawing = false;
    advance(DRY_STEP);
    still = pg.needsDrawing ? 0 : still + 1;
    if (Math.round(dried / DRY_STEP) % 60 === 0) await new Promise((r) => setTimeout(r, 0));
  }
  // Ink that was held back makes a wrong picture: refuse it. The simulation's clock moves only when ink does,
  // and it counts the touches that haven't reached the paper.
  const moved = pg.simulation.clock - clockAtStart;
  const waiting = pg.simulation.stampCount;
  if (waiting > 0 || moved < given * 0.99 - 0.5) {
    throw new Error(`${spec.slug ?? spec.title ?? "mark"}: the ink was held back, so the picture is wrong: ${waiting} touches not on the paper, ink moved on ${moved.toFixed(1)}s of ${given.toFixed(1)}s (drying ${dried.toFixed(1)}s)`);
  }
  pg.redrawAll = true;
  pg.moveCamera(30);
  pg.draw();
  pg.gl.finish();
  const totalMs = performance.now() - started;
  const lost = pg.gl.isContextLost();
  // When each path was drawn: the performance's pen-down runs, in path order.
  const runs = [];
  for (let i = 1; i < perf.height.length; i += 1) {
    const down = perf.height[i] === 0 && perf.height[i - 1] === 0;
    if (down && (runs.length === 0 || runs.at(-1).end !== i - 1)) runs.push({ start: i - 1, end: i });
    else if (down) runs.at(-1).end = i;
  }
  const pathTimes = runs.map((r) => [r.start / SAMPLES_PER_SECOND, r.end / SAMPLES_PER_SECOND]);
  const out = { pathTimes, framesSaved: saved, lost, penChanges: perf.tools.length, stillWet: still < 3, penSeconds: end, driedSeconds: dried, penMs, totalMs, canvas: [pg.canvas.width, pg.canvas.height], page: pg.page, cells: [pg.simulation.width, pg.simulation.height] };
  if (png) out.png = pg.canvas.toDataURL("image/png");
  return out;
}
