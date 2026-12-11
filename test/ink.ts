/* A fake ink renderer for tests: it records what it is asked and draws the centreline up to t with a
   solid round brush, in the colour it is given. */
import type { MaInkRenderer, InkMark, InkFrame } from '../src/core/ink-renderer.js';

export function solid(c: CanvasRenderingContext2D, mark: InkMark, t: number) {
  c.strokeStyle = mark.colour; c.lineCap = 'round'; c.lineJoin = 'round';
  for (const s of mark.strokes) {
    const pts = s.points.filter(p => p.t <= t - s.start);
    if (pts.length < 2) continue;
    c.lineWidth = s.width; c.beginPath(); c.moveTo(pts[0].x, pts[0].y);
    for (const p of pts.slice(1)) c.lineTo(p.x, p.y);
    c.stroke();
  }
}
export interface Fake extends MaInkRenderer { frames: { t: number; final: boolean; mark: InkMark }[]; marks: InkMark[]; released: InkMark[] }
export function fake(answer: (mark: InkMark, f: InkFrame) => unknown = (m, f) => { solid(f.context, m, f.t); return f.canvas; }, timeout?: number): Fake {
  const r: Fake = {
    frames: [], marks: [], released: [], timeout,
    frame(mark, f) { r.frames.push({ t: f.t, final: f.final, mark }); if (!r.marks.includes(mark)) r.marks.push(mark); return answer(mark, f) as never; },
    release(mark) { r.released.push(mark); },
  };
  return r;
}
/** the latest mark a renderer was given for an element */
export const markOf = (r: Fake, el: Element) => r.marks.filter(m => m.element === el).at(-1);
/** whether a canvas has any ink */
export const inked = (c: HTMLCanvasElement) => { const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) if (d[i]) return true; return false; };
/** a coachmark's centreline points in the viewport, from its shown canvas or SVG and its latest mark */
export function inkPoints(r: Fake, el: Element) {
  const m = markOf(r, el)!, c = (el.shadowRoot!.querySelector('[part=ink]:not([hidden])') ?? el.shadowRoot!.querySelector('canvas')!).getBoundingClientRect();
  return m.strokes.map(s => s.points.map(p => ({ x: c.left + p.x, y: c.top + p.y })));
}
export function bbox(pts: { x: number; y: number }[]) {
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
}
