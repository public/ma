// The runs page's own script (kept out of the page, which the site serves with a CSP that allows no inline script).
import { Runs, fmt } from './docs.js';
const list = document.getElementById('runs'), els = new Map();
function render() {
  const all = Runs.settle(), live = all.filter(r => Runs.state(r) === 'running');
  all.forEach((r, i) => {
    let e = els.get(r.id);
    if (!e) {
      e = document.createElement('ma-row'); e.href = 'run.html?id=' + r.id; e.dataset.maDoor = '';
      e.innerHTML = `<span slot="id" data-ma-door-label>#${r.id}</span><span class="n"></span><span slot="sub"></span><span slot="end"></span>`;
      els.set(r.id, e);
    }
    e.state = Runs.state(r); e.progress = Runs.ms(r) / r.total * 100;
    const other = live.find(o => o !== r && o.target === r.target);
    e.conflict = e.state === 'running' && other ? `#${other.id} is also deploying to ${r.target}` : null;
    e.querySelector('.n').textContent = r.branch;
    e.querySelector('[slot=sub]').textContent = '→ ' + r.target;
    e.querySelector('[slot=end]').textContent = fmt(Runs.ms(r));
    if (list.children[i] !== e) list.insertBefore(e, list.children[i] || null);
  });
}
render(); setInterval(render, 250);
const form = document.getElementById('deploy');
form.addEventListener('submit', e => { e.preventDefault(); const f = form.querySelector('ma-field'); Runs.start(f.value, 'staging'); f.value = ''; render(); });
document.getElementById('clash').onclick = () => { Runs.start('main', 'eu-west', 30000); render(); };
