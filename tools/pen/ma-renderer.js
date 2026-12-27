// ma's ink renderer, drawn by Wet Ink's WebGL simulation (the wet-ink package, MIT; serve.mjs lays this
// folder over it, so ./src is Wet Ink's). Nothing in ma imports this file; the demo beside it installs
// it with setInkRenderer(wetInk()).
//
// One WebGL2 context and one InkSimulation serve every mark on the page. The simulation holds a
// single sheet, so marks take turns: each mark's whole life (its strokes on ma's clock, the drying,
// the finished picture) is simulated in one job, and jobs run one after another. A coachmark's
// reveal keeps a picture for every 1/60 s of its time; ma's frame(t) answers with the latest one at
// or before t, waiting for the job to get there. Bands and progress strokes are only ever asked for
// their finished picture, so only that is kept. When nothing has been drawn for a while the context
// is let go, and made again on the next mark.
import { DEFAULT_PARAMETERS } from "./src/presets/default-parameters.js";
import { createRandom } from "./src/random.js";
import { QUALITY_LEVELS } from "./src/presets/quality-levels.js";
import { describeScene } from "./src/renderer/scene-description.js";
import { SceneRenderer } from "./src/renderer/scene-renderer.js";
import { describeInkPhysics } from "./src/simulation/ink-properties.js";
import { InkSimulation } from "./src/simulation/ink-simulation.js";
import { FULLSCREEN_VERTEX, createProgram, createTexture, deleteTarget, setUniforms } from "./src/simulation/gl.js";
import { findFootprint, putPenDown } from "./src/simulation/pen-contact.js";
import { PENS } from "./src/simulation/pens.js";
import { HIGHLIGHTER_TIP } from "./src/simulation/felt-nib.js";
import { countSteps } from "./src/simulation/sheet-recording.js";
import { inkLite } from "/ma/dist/ink/lite.js";

/** Millimetres in a CSS pixel: Wet Ink works in real units, and a CSS pixel is 1/96 inch. */
const MM = 25.4 / 96;
/** Ma's frames are asked for on its own clock; the pen moves on the same clock, 60 steps a second. */
const FRAME_SECONDS = 1 / 60;
/** Drying after the pen has lifted goes in longer steps: only the dry picture is kept. */
const DRYING_STEP_SECONDS = 1 / 15;
/** How long ma is asked to keep showing a coachmark after its pen lifts, s: the drying, kept a picture a drying step (the renderer's `settle`). */
const SETTLE_SECONDS = 1;
/** Ink that has not dried by then is taken as it is. */
const LONGEST_DRYING_SECONDS = 20;
/** Work done in one go before giving the page a turn, ms. */
const SLICE_MS = 8;
/** The context is let go after this long with nothing to draw, ms. */
const IDLE_MS = 15000;
/** Samples a side to each device pixel. */
const SUPERSAMPLE = 1;
/** Sheets are sized to marks in steps of this many CSS px, so marks of about the same size share one. */
const SHEET_STEP = 32;
/** How many sheet sizes are kept at once. */
const SHEETS = 6;
/** The farthest the pen goes between two advances of the simulation, mm (four reference cells). */
const PEN_TRAVEL_MM = 4 * (148 / 2304);
/** The most advances a frame is cut into. */
const MOST_PARTS = 48;
/** Wet Ink's reference cell ("High", 2304 across an A6 sheet), mm: a mark's sheet is never coarser, so fibres, rims and pools keep their real size. */
const REFERENCE_CELL = 148 / 2304;
/** Lanes of a highlighter tip, apart, in half-widths: close enough that the ink between two lanes is as deep as on each (measured on the demo band). */
const LANE_SPACING = 1.7;
/** How much less ink a lane may hold than the fullest, as a worn tip's streaks. */
const STREAKS = 0.15;
/** ma's centreline is sampled in time (every 4 ms); a fast pen moves far between samples. It is filled in along a curve to this spacing, CSS px. */
const PATH_SPACING = 0.25;

/** A smooth notebook page: the ink keeps a clean edge at the size of a UI mark. From Wet Ink's "Smooth notebook". */
const PAPER = { absorbency: 0.12, feathering: 0.01, wicking: 0.01, scatter: 0.01, pressing: 1, mottle: 0.75, fibres: 0.15, ruling: "none", strands: 0, laid: 0 };
/** Ink that dries in a second or two, as UI marks must; Wet Ink's own inks take 4 to 13 s. */
const QUICK = { fountain: 1.5, ball: 1, highlighter: 1 };

/**
 * Dye at Wet Ink's usual strength dries to its colour in a normal line; ma's marks are slow and
 * thin-nibbed, so their ink lies deeper and came out much darker than the role colour. This brings
 * the dry line back to about the role's colour (measured on the demo page).
 */
const DYE_STRENGTH = 0.6;

/* ── colours ── */

let probe;
/** Any CSS colour as #rrggbb, as Wet Ink's colour settings want it. */
function toHex(colour) {
  probe ??= document.createElement("canvas").getContext("2d");
  probe.fillStyle = "#000000";
  probe.fillStyle = colour;
  const value = String(probe.fillStyle);

  if (/^#[0-9a-f]{6}$/i.test(value)) {
    return value;
  }

  const channels = value.match(/[\d.]+/g)?.slice(0, 3).map(Number) ?? [0, 0, 0];

  return "#" + channels.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
}

/* ── which pen draws which mark ── */

/**
 * Wet Ink's settings for a mark: pen, ink, paper and light. Dye ink is a filter, so on a dark surface
 * a light colour in dye would not show; there the pens carry pigment that covers what is under it,
 * as a white gel pen does on black paper.
 */
function describeMark(mark) {
  const dark = mark.theme === "dark";
  const colour = toHex(mark.colour);
  const widest = Math.max(...mark.strokes.map((s) => s.width)) * MM;
  const narrowest = Math.min(...mark.strokes.map((s) => s.min)) * MM;
  const middle = (widest + narrowest) / 2;
  const base = { ...DEFAULT_PARAMETERS, ...PAPER, paperColor: toHex(mark.surface), surface: "web" };
  const covering = { pen: "gel", opacity: 1, skipping: 0.1, strength: 1, sheen: 0.35, edgeDarkening: 0.25, dyeSplit: 0, recedingAngle: 0, spreading: 0, soaking: 0.8, flow: 0.3 };

  // Forced colours: one system colour, fully covering, and never over text.
  if (mark.forcedColors) {
    const width = mark.kind === "band" ? 1.5 * MM : Math.max(middle, 0.3);

    return { settings: { ...base, ...covering, inkColor: colour, opacity: 1, sheen: 0, edgeDarkening: 0, nibWidth: width, dryingTime: QUICK.ball }, medium: PENS.gel, under: mark.kind === "band" };
  }

  if (mark.kind === "band") {
    // A chisel-tipped highlighter as tall as the band. On dark, its ink covers. Wet Ink's tip
    // touches less over the outer 18% of its half-width, so a tip as tall as a headline's band
    // would leave an edge a millimetre soft. The tip is made of narrow lanes side by side instead,
    // each soft over at most half a device pixel, whose soft edges overlap so the ink between them is as deep as on them.
    // (never narrower than 0.35 mm: more lanes cost more than a 4x screen can show)
    const half = Math.min(widest / 2, Math.max(0.35, MM / mark.dpr / 0.36));
    const lanes = widest <= 2 * half ? 1 : Math.ceil((widest - 2 * half) / (LANE_SPACING * half)) + 1;
    const spacing = lanes > 1 ? (widest - 2 * half) / (lanes - 1) : 0;
    // A worn felt tip leaves streaks along the line. Wet Ink draws them across its own tip, so on
    // lanes they would repeat lane by lane; instead each lane holds a little less or more ink.
    const random = createRandom(mark.seed);
    const lanePaths = Array.from({ length: lanes }, (_, k) => ({ offset: (k - (lanes - 1) / 2) * spacing, dwell: 1 - STREAKS * random.next() }));
    const settings = { ...base, pen: "highlighter", highlightColor: colour, highlightWidth: widest, nibWidth: widest, ...HIGHLIGHTER_TIP, fluorescence: dark ? 0 : 0.8, smearing: 0, dryingTime: QUICK.highlighter, soaking: 1 };
    const felt = dark ? coveringHighlighter(colour) : PENS.highlighter;
    // Each lane keeps the whole tip's length along the line, so it holds the paper as long and lays as much ink.
    const medium = {
      ...felt,
      footprint: (values, pressure) => ({ ...felt.footprint(values, pressure), across: half }),
      delivery: (values) => ({ ...felt.delivery(values), streaks: 0 }),
    };

    return { settings, medium, under: false, lanes: lanePaths };
  }

  if (mark.kind === "progress") {
    // A rollerball: even, the same width either way it goes, quick to dry.
    const ball = { pen: "rollerball", inkColor: colour, strength: DYE_STRENGTH, sheen: 0, dyeSplit: 0, recedingAngle: 0, soaking: 1.6, flow: 0.4, nibWidth: middle, dryingTime: QUICK.ball };

    return dark
      ? { settings: { ...base, ...ball, ...covering, inkColor: colour, sheenColor: colour }, medium: PENS.gel, under: false }
      : { settings: { ...base, ...ball }, medium: PENS.rollerball, under: false };
  }

  // A coachmark: a fountain pen whose flexible nib spreads with ma's pressure from its narrowest to its widest.
  const flex = Math.min(1.35, Math.max(0, (widest - narrowest) / Math.max(widest + narrowest, 1e-3) / 1.1));
  const nib = { nibWidth: middle, flex, dryingTime: QUICK.fountain, inkColor: colour, strength: DYE_STRENGTH, sheen: 0.25 };

  return dark
    ? { settings: { ...base, ...nib, ...covering, inkColor: colour, sheenColor: colour, nibWidth: middle * 0.9 }, medium: PENS.gel, under: false }
    : { settings: { ...base, ...nib }, medium: PENS["fountain-pen"], under: false };
}

/** A highlighter whose ink covers: the same chisel and felt, with pigment in the colour given. */
function coveringHighlighter(colour) {
  const { highlighter } = PENS;
  const rgb = [1, 3, 5].map((i) => (parseInt(colour.slice(i, i + 2), 16) / 255) ** 2.2);

  return {
    ...highlighter,
    delivery(settings) {
      return { ...highlighter.delivery(settings), cover: { color: rgb, opacity: 0.9 } };
    },
  };
}

/**
 * How fine the sheet is and how it is drawn. Ink cells are Wet Ink's reference cell (64 µm, its
 * "High"), so fibres, rims and pools keep their real size at any dpr: 4 cells to a CSS pixel, 2 to a
 * device pixel at 2x. The picture is drawn at device pixels; Wet Ink's renderer reads the ink
 * through mipmaps, so each pixel already averages the cells under it. SUPERSAMPLE draws more
 * samples a side and filters them down, where that is ever needed.
 */
function chooseQuality(mark) {
  const level = QUALITY_LEVELS.high;

  // The paper here scatters light only 0.01 mm (PAPER.scatter), under a cell: four samples of it are as many as can show.
  return { detail: level.detail, steps: level.steps, scatterTaps: 4, supersample: SUPERSAMPLE, cell: REFERENCE_CELL };
}

/**
 * ma's centreline, filled in: a Catmull-Rom curve through its samples, every PATH_SPACING px, with
 * time and pressure in between. Straight pieces between far samples would show as corners in the
 * edge and as steps in the tone (each piece gets one speed).
 */
function fillIn(points) {
  const out = [points[0]];

  for (let i = 1; i < points.length; i += 1) {
    const p0 = points[Math.max(0, i - 2)];
    const p1 = points[i - 1];
    const p2 = points[i];
    const p3 = points[Math.min(points.length - 1, i + 1)];
    const pieces = Math.max(1, Math.ceil(Math.hypot(p2.x - p1.x, p2.y - p1.y) / PATH_SPACING));

    for (let k = 1; k <= pieces; k += 1) {
      const u = k / pieces;
      const u2 = u * u;
      const u3 = u2 * u;
      const curve = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (-a + 3 * b - 3 * c + d) * u3);

      out.push({
        x: curve(p0.x, p1.x, p2.x, p3.x),
        y: curve(p0.y, p1.y, p2.y, p3.y),
        t: p1.t + (p2.t - p1.t) * u,
        p: p1.p + (p2.p - p1.p) * u,
      });
    }
  }

  return out;
}

/**
 * Wet Ink's own way of drawing over a web page: its "ink" layer multiplies the page and its "light"
 * layer adds to it (sheen, the glow of highlighter, pigment that covers). ma shows plain pixels, so
 * this puts the two together over the mark's surface, which ma gives, as colour and opacity that
 * come out the same over it, filters any supersamples down to device pixels and dithers, so no
 * gradient bands. It writes into the top left of the canvas, which is then taken as an ImageBitmap
 * on the GPU: nothing is read back.
 */
const OVER_SURFACE = `#version 300 es
precision highp float;

uniform sampler2D u_ink;
uniform sampler2D u_light;
uniform vec3 u_surface;
uniform int u_supersample;
// the output's height in device pixels, and where its bottom row is in the canvas
uniform int u_height;
uniform int u_bottom;
out vec4 o_color;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

void main() {
  // Rows counted from the top of the mark, in output pixels and then in drawn ones (bottom first in the textures).
  ivec2 pixel = ivec2(int(gl_FragCoord.x), u_height - 1 - (int(gl_FragCoord.y) - u_bottom));
  int drawnHeight = textureSize(u_ink, 0).y;
  vec3 ink = vec3(0.0);
  vec3 light = vec3(0.0);

  for (int y = 0; y < u_supersample; y++) {
    for (int x = 0; x < u_supersample; x++) {
      ivec2 at = ivec2(pixel.x * u_supersample + x, drawnHeight - 1 - (pixel.y * u_supersample + y));
      ink += texelFetch(u_ink, at, 0).rgb;
      light += texelFetch(u_light, at, 0).rgb;
    }
  }

  float samples = float(u_supersample * u_supersample);
  vec3 seen = clamp(u_surface * ink / samples + light / samples, 0.0, 1.0);
  vec3 surface = u_surface;
  // The least opacity that reaches the colour seen from the surface, in every channel.
  vec3 needed = max((seen - surface) / max(1.0 - surface, 1e-3), (surface - seen) / max(surface, 1e-3));
  float opacity = clamp(max(needed.r, max(needed.g, needed.b)), 0.0, 1.0);
  vec3 color = opacity > 0.0 ? clamp((seen - (1.0 - opacity) * surface) / opacity, 0.0, 1.0) : vec3(0.0);

  if (opacity > 1.0 / 255.0) {
    float noise = (hash(gl_FragCoord.xy) - 0.5) / 255.0;
    color = clamp(color + noise, 0.0, 1.0);
    opacity = clamp(opacity + noise, 0.0, 1.0);
  }

  // The canvas holds premultiplied colour.
  o_color = vec4(color * opacity, opacity);
}`;

const toUnit = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

/* ── the shared engine ── */

class Engine {
  constructor() {
    this.canvas = new OffscreenCanvas(1, 1);
    this.lost = false;
    this.canvas.addEventListener("webglcontextlost", () => { this.lost = true; });
    const gl = this.canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true });

    if (!gl) {
      throw new Error("ma-renderer: no WebGL2");
    }

    this.gl = gl;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    this.gpu = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    this.simulation = new InkSimulation(gl);
    this.renderer = new SceneRenderer(gl, () => {});
    this.overSurface = createProgram(gl, FULLSCREEN_VERTEX, OVER_SURFACE);
    this.emptyArray = gl.createVertexArray();
    /** sheets by size, least recently used first; each mark is drawn on one, in its top left corner */
    this.sheets = new Map();
  }

  /** Waits for the room photo, so the first picture already reflects it. */
  async ready(scene) {
    this.renderer.reflectedRoom.update(scene.uniforms);
    await this.renderer.reflectedRoom.loading;
  }

  /**
   * A sheet the mark's size (to the next SHEET_STEP CSS px), cleared, with the canvas sized to it.
   * Up to SHEETS sizes are kept, each with its textures and paper, so marks of a size seen before
   * reuse one; the least recently used is resized for a new size. Returns { page, simulation }.
   */
  prepare(mark, quality, settings, covers) {
    const { canvas } = this;
    const scale = mark.dpr * quality.supersample;
    const width = Math.ceil(mark.width / SHEET_STEP) * SHEET_STEP;
    const height = Math.ceil(mark.height / SHEET_STEP) * SHEET_STEP;
    // Ink that covers needs one more optics texture; a sheet that switched between the two would
    // make its optics again each time (a quarter of a second on a band-sized sheet).
    const key = `${scale} ${width}×${height}${covers ? " covering" : ""}`;
    let sheet = this.sheets.get(key);

    if (sheet) {
      this.sheets.delete(key);
    } else {
      // In mm, exactly the canvas's size, so a CSS pixel of the mark falls on whole drawn pixels.
      const page = { width: (Math.round(width * scale) / scale) * MM, height: (Math.round(height * scale) / scale) * MM };
      let simulation;

      if (this.sheets.size >= SHEETS) {
        const [oldest, kept] = this.sheets.entries().next().value;

        this.sheets.delete(oldest);
        simulation = kept.simulation;
      } else {
        simulation = this.simulation ?? new InkSimulation(this.gl);
        this.simulation = null;
      }

      simulation.setSheet(page, quality.detail);
      simulation.makePaper(settings);
      sheet = { page, simulation, canvasWidth: Math.round(width * scale), canvasHeight: Math.round(height * scale) };
    }

    // Most recently used last.
    this.sheets.set(key, sheet);

    if (canvas.width !== sheet.canvasWidth || canvas.height !== sheet.canvasHeight) {
      canvas.width = sheet.canvasWidth;
      canvas.height = sheet.canvasHeight;
    }

    sheet.simulation.clear();

    return sheet;
  }

  /** The mark's picture, in the canvas's top left, over `surface` (#rrggbb), as an ImageBitmap on the GPU. */
  picture(width, height, supersample, surface) {
    const { gl, renderer, canvas } = this;
    const bottom = canvas.height - height;

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, bottom, width, height);
    gl.disable(gl.BLEND);
    gl.useProgram(this.overSurface.program);
    setUniforms(gl, this.overSurface, {
      u_ink: renderer.pictures.get("ink").target.textures[0],
      u_light: renderer.pictures.get("light").target.textures[0],
      u_surface: toUnit(surface),
      u_supersample: supersample,
      u_height: height,
      u_bottom: bottom,
    });
    gl.bindVertexArray(this.emptyArray);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    return createImageBitmap(canvas, 0, 0, width, height);
  }

  dispose() {
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
    this.lost = true;
  }
}

/** What run() says when the context went while it worked. */
const LOST = Symbol("lost");

/**
 * The fallback: ma's own light ink (SVG filters, no WebGL) draws a mark when Wet Ink cannot. That is every
 * mark once WebGL2 is missing or only a software renderer is there, and any one mark whose context was lost
 * past the retries, that otherwise failed, or that has no picture shortly before ma's frame timeout.
 */
const SOFTWARE_GPU = /swiftshader|llvmpipe|softpipe|software|basic render/i;
/** ms before ma's timeout at which a mark still waiting is drawn by light ink instead */
const FALLBACK_MARGIN_MS = 2000;
/** how long ma waits for one frame before it counts the mark failed (the renderer's `timeout`) */
const TIMEOUT_MS = 30000;

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

/** Wet Ink as ma's ink renderer. One per page is enough; it shares one context between all marks. */
export function wetInk({ idleMs = IDLE_MS, measure = false } = {}) {
  const lite = inkLite();
  /** no usable GPU on this page: every mark goes to light ink */
  let noGpu = false;
  let saidNoGpu = false;
  /** marks light ink has taken over */
  const fellBack = new WeakSet();
  /** mark → { frames: [{ t, bitmap }], final, done, waiting, cancelled, timings } */
  const states = new WeakMap();
  let engine = null;
  let queue = Promise.resolve();
  let pending = 0;
  let idleTimer = 0;
  let contexts = 0;

  function engineFor() {
    if (!engine || engine.lost) {
      try {
        engine = new Engine();
      } catch (error) {
        noGpu = true;
        throw error;
      }

      if (SOFTWARE_GPU.test(engine.gpu)) {
        noGpu = true;
        engine.dispose();
        engine = null;
        throw new Error("ma-renderer: software rendering only");
      }

      contexts += 1;
    }

    return engine;
  }

  function settle(state) {
    for (const waiter of state.waiting.splice(0)) {
      waiter();
    }
  }

  /** Simulates the mark from its first touch to dry, keeping the pictures ma will ask for. */
  async function run(mark, state) {
    const started = performance.now();
    const own = engineFor();
    const { gl, renderer } = own;
    const quality = chooseQuality(mark);
    const { settings, medium, under, lanes = [{ offset: 0, dwell: 1 }] } = describeMark(mark);
    const physics = describeInkPhysics(settings);
    const delivery = medium.delivery(settings);
    const scene = describeScene(settings, { view: { x: 0, y: 0, zoom: 1 }, scatterTaps: quality.scatterTaps });
    const device = { width: Math.max(1, Math.round(mark.width * mark.dpr)), height: Math.max(1, Math.round(mark.height * mark.dpr)) };

    await own.ready(scene);
    const { page, simulation } = own.prepare(mark, quality, settings, Boolean(delivery.cover));
    const setUp = performance.now() - started;
    // Each frame's work, ms: with `measure`, the GPU is waited for, so this is what the frame costs.
    const frameMs = [];
    const endFrame = (from) => {
      if (measure) {
        gl.finish();
      }

      frameMs.push(performance.now() - from);
    };

    const surface = toHex(mark.surface);
    const paths = mark.strokes.map((s) => fillIn(s.points));
    const toSheet = (p, s) => ({ x: p.x * MM - page.width / 2, y: page.height / 2 - (under ? s.box.y + s.box.height : p.y) * MM });
    const keepsReveal = mark.kind === "stroke" && !mark.reducedMotion;
    let redrawAll = true;
    let changedArea = null;
    const draw = () => {
      const changed = redrawAll || !changedArea ? null : simulation.measureArea(changedArea);

      simulation.updateOptics(redrawAll ? null : changedArea, settings);
      renderer.draw(simulation, scene, "light", changed);
      renderer.draw(simulation, scene, "ink", changed);
      redrawAll = false;
      changedArea = null;
    };
    const keep = async () => {
      draw();
      return own.picture(device.width, device.height, quality.supersample, surface);
    };

    // The pen, on ma's clock: every piece of centreline that ends within this step goes down.
    const cursors = mark.strokes.map(() => 1);
    let slice = performance.now();
    let frames = 0;

    for (let time = 0; time < mark.duration + FRAME_SECONDS; time += FRAME_SECONDS) {
      if (state.cancelled || own.lost) {
        return own.lost ? LOST : undefined;
      }

      const from = performance.now();
      const end = time + FRAME_SECONDS;
      const pieces = [];

      mark.strokes.forEach((s, i) => {
        const points = paths[i];

        while (cursors[i] < points.length && s.start + points[cursors[i]].t <= end) {
          const a = points[cursors[i] - 1];
          const b = points[cursors[i]];
          const pressure = Math.max(0.05, Math.min(1, b.p));

          const from = toSheet(a, s);
          const to = toSheet(b, s);

          pieces.push({ footprint: findFootprint(medium, settings, pressure, 0), from, to, seconds: Math.max(1e-4, b.t - a.t), pressure, at: s.start + b.t, length: Math.hypot(to.x - from.x, to.y - from.y) });
          cursors[i] += 1;
        }
      });

      // A fast pen goes millimetres in a frame; put down all at once, that would be one piece of ink
      // with a seam where the next frame's starts. So the frame is cut into as many advances as it
      // takes for the pen to go at most PEN_TRAVEL_MM in each, sharing the frame's steps between them.
      const travel = pieces.reduce((total, piece) => total + piece.length, 0);
      const parts = Math.min(MOST_PARTS, Math.max(1, Math.ceil(travel / PEN_TRAVEL_MM)));
      const steps = Math.max(1, Math.ceil(countSteps(quality, FRAME_SECONDS) / parts));
      let changed = null;
      let next = 0;

      for (let part = 1; part <= parts; part += 1) {
        const until = time + (FRAME_SECONDS * part) / parts;
        let last = next;

        while (last < pieces.length && (pieces[last].at <= until || part === parts)) {
          last += 1;
        }

        // Lane by lane, so Wet Ink follows each as one line (it watches each line for where ink draws back).
        for (const { offset, dwell } of lanes) {
          for (let k = next; k < last; k += 1) {
            const { footprint, from, to, seconds, pressure } = pieces[k];

            putPenDown(simulation, { ...footprint, dwell: footprint.dwell * dwell }, { x: from.x, y: from.y + offset }, { x: to.x, y: to.y + offset }, seconds, pressure);
          }
        }

        next = last;
        changed = simulation.advance(FRAME_SECONDS / parts, steps, physics, delivery) ?? changed;
      }

      frames += 1;

      if (changed) {
        changedArea = changed;
      }

      if (keepsReveal) {
        const picture = keep();

        endFrame(from);
        state.frames.push({ t: time, bitmap: await picture });
        settle(state);
      } else {
        endFrame(from);
      }

      if (performance.now() - slice > SLICE_MS) {
        await tick();
        slice = performance.now();
      }
    }

    state.timings.pen = performance.now() - started;

    // Then it dries, faster than ma's clock. For a reveal, a picture is kept every step for the first
    // SETTLE_SECONDS, so ma can show the drying after the pen lifts; then only the dry picture is wanted.
    for (let dried = 0; dried < LONGEST_DRYING_SECONDS; dried += DRYING_STEP_SECONDS) {
      if (state.cancelled || own.lost) {
        return own.lost ? LOST : undefined;
      }

      const from = performance.now();
      const changed = simulation.advance(DRYING_STEP_SECONDS, countSteps(quality, DRYING_STEP_SECONDS), physics, delivery);
      frames += 1;

      if (changed) {
        changedArea = changed;
      }

      if (keepsReveal && dried < SETTLE_SECONDS) {
        const picture = keep();

        endFrame(from);
        state.frames.push({ t: mark.duration + dried + DRYING_STEP_SECONDS, bitmap: await picture });
        settle(state);
      } else {
        endFrame(from);
      }

      if (!changed) {
        break;
      }

      if (performance.now() - slice > SLICE_MS) {
        await tick();
        slice = performance.now();
      }
    }

    redrawAll = true;
    const lastFrom = performance.now();
    const finalPicture = keep();

    endFrame(lastFrom);
    const final = await finalPicture;

    // A context lost while drawing leaves an empty picture.
    if (own.lost) {
      final.close();
      return LOST;
    }

    state.final = final;
    state.timings.total = performance.now() - started;
    state.timings.steps = frames;
    state.timings.quality = `${device.width}×${device.height} device px, ${(quality.cell * 1000).toFixed(0)} µm cells, sheet ${simulation.width}×${simulation.height} cells, ${quality.supersample} sample a side`;
    state.timings.setUp = setUp;
    state.timings.gpu = own.gpu;
    const penFrames = frameMs.slice(0, Math.ceil(mark.duration / FRAME_SECONDS) + 1);
    const sum = (list) => list.reduce((total, v) => total + v, 0);
    state.timings.penFrameMs = sum(penFrames) / penFrames.length;
    state.timings.dryFrameMs = sum(frameMs.slice(penFrames.length, -1)) / Math.max(1, frameMs.length - penFrames.length - 1);
    state.timings.finalMs = frameMs.at(-1);
    state.timings.workMs = sum(frameMs);
    state.timings.revealFrames = state.frames.length;
    state.timings.context = contexts;
  }

  function start(mark) {
    const state = { frames: [], final: null, done: false, failed: null, waiting: [], cancelled: false, timings: {} };

    states.set(mark, state);
    pending += 1;
    clearTimeout(idleTimer);
    queue = queue
      .then(async () => {
        // A lost context (a GPU reset, or the browser taking it back) is made again, and the mark simulated again from the start.
        for (let attempt = 0; attempt < 3 && !state.cancelled; attempt += 1) {
          if ((await run(mark, state)) !== LOST) {
            return;
          }

          state.frames.forEach((f) => f.bitmap.close());
          state.frames.length = 0;
        }
      })
      .catch((error) => {
        state.failed = error;

        // without a usable GPU every mark fails the same way, and light ink draws them: say so once
        if (!noGpu || !saidNoGpu) {
          saidNoGpu = noGpu;
          console.error("ma-renderer:", error);
        }
      })
      .finally(() => {
        state.done = true;
        settle(state);
        pending -= 1;

        if (pending === 0) {
          idleTimer = setTimeout(() => {
            engine?.dispose();
            engine = null;
          }, idleMs);
        }
      });

    return state;
  }

  /** The picture for t, once the job has got that far. */
  function pick(state, t, final) {
    if (final || state.done) {
      if (state.final) {
        return final ? state.final : latest(state, t) ?? state.final;
      }

      return state.done ? null : undefined;
    }

    return latest(state, t);
  }

  function latest(state, t) {
    const { frames } = state;

    if (frames.length === 0 || frames.at(-1).t + FRAME_SECONDS < t) {
      return state.done ? frames.at(-1)?.bitmap ?? null : undefined;
    }

    let found = frames[0];

    for (const frame of frames) {
      if (frame.t > t) {
        break;
      }

      found = frame;
    }

    return found.bitmap;
  }

  return {
    // The first mark compiles Wet Ink's shaders and waits for the room photo, and marks queue behind each
    // other: on a page of twelve at 4x the last waits several seconds.
    timeout: TIMEOUT_MS,
    settle: SETTLE_SECONDS,

    frame(mark, frame) {
      const { t, final, signal } = frame;

      if (noGpu || fellBack.has(mark)) {
        return lite.frame(mark, frame);
      }

      const state = states.get(mark) ?? start(mark);

      return new Promise((resolve) => {
        const fallBack = () => {
          clearTimeout(timer);
          fellBack.add(mark);
          // the simulation of this mark is not needed any more
          state.cancelled = true;
          resolve(lite.frame(mark, frame));
        };
        const timer = setTimeout(fallBack, TIMEOUT_MS - FALLBACK_MARGIN_MS);
        const answer = () => {
          if (!signal.aborted && fellBack.has(mark)) {
            fallBack();
            return;
          }

          if (signal.aborted || state.cancelled) {
            clearTimeout(timer);
            resolve(null);
            return;
          }

          const got = pick(state, t, final);

          if (got === undefined) {
            state.waiting.push(answer);
          } else if (got === null) {
            fallBack();
          } else {
            clearTimeout(timer);
            resolve(got);
          }
        };

        answer();
      });
    },

    release(mark) {
      lite.release(mark);
      const state = states.get(mark);

      if (!state) {
        return;
      }

      state.cancelled = true;
      states.delete(mark);
      // Ma has already drawn what it was given, so the pictures can go.
      setTimeout(() => {
        state.frames.forEach((f) => f.bitmap.close());
        state.final?.close();
      }, 0);
    },

    /** How long each mark took, for the demo page. */
    timings(mark) {
      return states.get(mark)?.timings;
    },
  };
}
