// The reading page's own script (kept out of the page, which the site serves with a CSP that allows no inline script).
const hed = document.getElementById('hed'), edit = document.getElementById('edit'), state = document.getElementById('state');
let saved = edit.value;
edit.addEventListener('input', () => { hed.firstChild.textContent = edit.value + ' Ship '; hed.unsettled = edit.value !== saved; state.textContent = hed.unsettled ? 'unsaved' : 'settled'; });
document.getElementById('save').onclick = () => { saved = edit.value; hed.unsettled = false; state.textContent = 'saved ' + new Date().toISOString().slice(11, 19) + 'Z'; };
document.getElementById('undo').onclick = () => { edit.value = saved; edit.dispatchEvent(new Event('input')); };
