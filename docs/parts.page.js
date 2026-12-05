// The parts page's own script (kept out of the page, which the site serves with a CSP that allows no inline script).
const s = document.getElementById('sheet');
for (const id of ['open', 'open2']) document.getElementById(id).onclick = () => s.showModal();
document.getElementById('cancel').onclick = () => s.close();
if (location.hash === '#sheet') s.showModal();
