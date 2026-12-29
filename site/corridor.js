/* A section link must clear the bar on both the homepage and the docs, even when it wraps. */
const bar = document.querySelector('.corridor');
if (bar) {
  const clear = () => {
    document.documentElement.style.scrollPaddingTop = getComputedStyle(bar).position === 'sticky'
      ? `calc(${bar.offsetHeight}px + var(--ma-h))` : '';
  };
  clear();
  new ResizeObserver(clear).observe(bar);
  // The bar can change from sticky to static at a height breakpoint without changing its size.
  window.addEventListener('resize', clear);
}
