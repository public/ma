// Serves a caller-provided Wet Ink checkout with this folder laid over it for the logo tools.
//   node tools/pen/serve.mjs /path/to/pen [port]      (default 4800; prints the URL)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const ma = path.resolve(here, '../..');
const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.hdr': 'application/octet-stream', '.woff2': 'font/woff2', '.wasm': 'application/wasm',
};

/** the file a URL path names: under /ma/ in ma, else in this folder, else in Wet Ink */
function fileOf(urlPath, pen) {
  const rel = path.normalize(decodeURIComponent(urlPath)).replace(/^([/\\])+/, '');
  if (rel.startsWith('..')) return null;
  const candidates = rel.startsWith('ma/') ? [path.join(ma, rel.slice(3))] : [path.join(here, rel), path.join(pen, rel)];
  return candidates.find(f => fs.existsSync(f) && fs.statSync(f).isFile()) ?? null;
}

/** Starts the server on `port` (0 for a free one); resolves to its port and a close(). */
export function serve(penPath, port = 0) {
  if (!penPath) throw new Error('Provide the path to a Wet Ink checkout');
  const pen = path.resolve(penPath);
  if (!fs.existsSync(path.join(pen, 'index.html'))) throw new Error(`No Wet Ink playground at ${pen}`);
  const server = http.createServer((req, res) => {
    const file = fileOf(new URL(req.url, 'http://x').pathname.replace(/\/$/, '/index.html'), pen);
    if (!file) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(resolve => server.listen(port, '127.0.0.1', () => resolve({ port: server.address().port, close: () => server.close() })));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const pen = process.argv[2];
  const { port } = await serve(pen, Number(process.argv[3] ?? 4800));
  console.log(`tools/pen: http://127.0.0.1:${port}/ (Wet Ink from ${path.resolve(pen)})`);
}
