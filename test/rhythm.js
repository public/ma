/* Rhythm assertions: every height is a whole number of half-baselines, every left edge sits on a
   column line. These are what keep a large component set coherent. */
export function halfBaselinePx(el = document.documentElement) {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:absolute;visibility:hidden;height:var(--ma-h)';
  (el.shadowRoot ?? document.body).append(probe);
  const h = probe.getBoundingClientRect().height;
  probe.remove();
  return h;
}
export function onRhythm(el) {
  const h = halfBaselinePx();
  const height = el.getBoundingClientRect().height;
  const units = height / h;
  return { height, h, units, ok: Math.abs(units - Math.round(units)) < 0.01 && Math.round(units) > 0 };
}
