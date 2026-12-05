/* Rhythm assertions: every height is a whole number of half-baselines, every left edge sits on a
   column line. These are what keep a large component set coherent. */
export function halfBaselinePx(el: Element = document.documentElement): number {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:absolute;visibility:hidden;height:var(--ma-h)';
  (el.shadowRoot ?? document.body).append(probe);
  const h = probe.getBoundingClientRect().height;
  probe.remove();
  return h;
}
export function onRhythm(el: Element): { height: number; h: number; units: number; ok: boolean } {
  const h = halfBaselinePx();
  const height = el.getBoundingClientRect().height;
  const units = height / h;
  /* layout rounds each line to 1/64 px, so allow half a pixel overall, however many lines */
  return { height, h, units, ok: Math.abs(height - Math.round(units) * h) < 0.5 && Math.round(units) > 0 };
}
