// The private demo: ma's marks with Wet Ink installed as the page's ink renderer, light and dark.
import '../../dist/elements/ma-headline.js';
import '../../dist/elements/ma-mark.js';
import '../../dist/elements/ma-row.js';
import '../../dist/elements/ma-coachmark.js';
import { setInkRenderer } from '../../dist/core/ink-renderer.js';
import { wetInk } from './ma-renderer.js';

// ?idle=ms lets the context go sooner, to see a mark drawn again on a fresh one
const query = new URLSearchParams(location.search);
// ?measure=1 waits for the GPU after every frame, so the timings are what each frame costs
const ink = wetInk({ idleMs: Number(query.get('idle')) || undefined, measure: query.has('measure') });
const pair = document.querySelector('.pair');
const panel = document.getElementById('panel');
for (const theme of ['light', 'dark']) {
  const copy = panel.content.cloneNode(true);
  const section = copy.querySelector('section');
  section.classList.add(`ma-${theme}`);
  section.querySelector('.eyebrow').textContent = theme;
  // the under mark names the line it goes under
  const why = section.querySelector('.why');
  why.id = `why-${theme}`;
  section.querySelector('[shape="under"]').setAttribute('for', why.id);
  pair.append(copy);
}

// Every frame ink gives is counted, so the page can say when everything is drawn.
const asked = new Set();
setInkRenderer({
  timeout: ink.timeout,
  frame(mark, f) { asked.add(mark); return ink.frame(mark, f); },
  release(mark) { asked.delete(mark); ink.release(mark); },
});

document.getElementById('again').addEventListener('click', () => {
  // every coachmark at once: they share one simulation and take turns
  for (const c of document.querySelectorAll('ma-coachmark')) c.draw();
});

const report = () => {
  const lines = [...asked].map(m => {
    const t = ink.timings(m);
    const where = m.element.closest('section')?.classList.contains('ma-dark') ? 'dark' : 'light';
    return t?.total ? `${where} ${m.kind}${m.shape ? ' ' + m.shape : ''} ${Math.round(m.width)}×${Math.round(m.height)} px @${m.dpr}x: ${t.quality}; pen ${t.penFrameMs.toFixed(2)} ms/frame, drying ${t.dryFrameMs.toFixed(2)} ms/step, final ${t.finalMs.toFixed(2)} ms; ${t.steps} frames, work ${t.workMs.toFixed(0)} ms, wall ${t.total.toFixed(0)} ms (set-up ${t.setUp.toFixed(0)}), ${t.revealFrames} reveal frames, context ${t.context}` : null;
  }).filter(Boolean).sort();
  document.getElementById('timings').textContent = lines.join('\n');
  return lines.length;
};
window.inkReport = report;
window.inkMarks = asked;
window.wetInkRenderer = ink;
window.inkGPU = () => [...asked].map(m => ink.timings(m)?.gpu).find(Boolean);
setInterval(report, 500);
