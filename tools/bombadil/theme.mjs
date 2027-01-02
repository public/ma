// Test-harness-only page theme rotation for the nightly runner.
//
// Chromium's `prefers-color-scheme` only changes the system preference. The docs pages pin their
// outer page theme with `.ma-light` / `.ma-dark` on `<body>` (and ma supports those on `<html>`
// too), so a page would keep its authored theme while its nested surfaces stay as authored.
// For a nightly run, rewrite only the first `<html>` and `<body>` start tags: replace any outer
// `ma-light` / `ma-dark` class with the planned theme. Explicit nested light/dark surfaces (for
// example the dark corridor header on a light page) are left alone, and the site files on disk
// are never changed.
const OUTER_THEME = new Set(['ma-light', 'ma-dark']);

function setOuterTheme(tag, theme) {
  const wanted = `ma-${theme}`;
  const classAttr = /(\sclass\s*=\s*)(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i;
  const match = tag.match(classAttr);
  if (match) {
    const value = match[2] ?? match[3] ?? match[4] ?? '';
    const classes = value.split(/\s+/).filter(Boolean).filter(name => !OUTER_THEME.has(name));
    classes.push(wanted);
    return tag.replace(classAttr, ` class="${classes.join(' ')}"`);
  }
  return tag.replace(/(\s*\/?>)$/, ` class="${wanted}"$1`);
}

export function applyPageTheme(html, theme) {
  if (theme !== 'light' && theme !== 'dark') {
    throw new Error(`theme must be light or dark, not ${theme}`);
  }
  return html
    .replace(/<html\b[^>]*>/i, tag => setOuterTheme(tag, theme))
    .replace(/<body\b[^>]*>/i, tag => setOuterTheme(tag, theme));
}
