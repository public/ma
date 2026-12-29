// What the two fetch examples share: a pretend server, and what was last known from it.
const WAIT = 900;   // how long the pretend server takes

export const clock = d => d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

/** The control that says what the server does next; ?server=down or none sets it on arrival. */
export function server(el) {
  let mode = new URLSearchParams(location.search).get('server') || 'answers';
  const buttons = [...el.querySelectorAll('button[value]')];
  const show = () => buttons.forEach(b => b.setAttribute('aria-pressed', String(b.value === mode)));
  buttons.forEach(b => b.addEventListener('click', () => { mode = b.value; show(); }));
  show();
  return rows => new Promise((done, fail) => setTimeout(() => {
    if (mode === 'down') fail(new Error('no answer'));
    else done(mode === 'none' ? [] : rows);
  }, WAIT));
}

/** Writes the rows, leaving the list alone when they are the ones it has: focus and selection stay. */
export function list(el, rows) {
  const key = JSON.stringify(rows);
  if (el.dataset.key === key) return;
  el.dataset.key = key;
  el.replaceChildren(...rows.map(([id, name, end, sub]) => {
    const li = document.createElement('li');
    for (const [cls, text] of [['ma-list-id', id], ['ma-list-name', name], ['ma-list-end', end], ['ma-list-sub', sub]]) {
      const cell = document.createElement('span'), inner = document.createElement('span');
      cell.className = cls; inner.textContent = text; cell.append(inner); li.append(cell);
    }
    return li;
  }));
}
