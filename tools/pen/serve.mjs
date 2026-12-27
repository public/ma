// Serves Wet Ink (the wet-ink package in node_modules) with this folder laid over it, so the logo tools
// and the WebGL demo find Wet Ink's playground and code where they always have: /index.html, /src/…,
// /rooms/…, and this folder's own files at their names (/logos/…, /demo.html). ma itself is at /ma/
// (its dist/ and node_modules/), for the demo's ma elements.
//
//   node tools/pen/serve.mjs [port]      (default 4800; prints the URL)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const ma = path.resolve(here, '../..');
// the package's root: its light ink is at src/renderer/svg/lite.js
const pen = path.resolve(path.dirname(fileURLToPath(import.meta.resolve('wet-ink/svg'))), '../../..');
const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.hdr': 'application/octet-stream', '.woff2': 'font/woff2', '.wasm': 'application/wasm',
};

/** the file a URL path names: under /ma/ in ma, else in this folder, else in Wet Ink */
function fileOf(urlPath) {
  const rel = path.normalize(decodeURIComponent(urlPath)).replace(/^([/\\])+/, '');
  if (rel.startsWith('..')) return null;
  const candidates = rel.startsWith('ma/') ? [path.join(ma, rel.slice(3))] : [path.join(here, rel), path.join(pen, rel)];
  return candidates.find(f => fs.existsSync(f) && fs.statSync(f).isFile()) ?? null;
}

/** Starts the server on `port` (0 for a free one); resolves to its port and a close(). */
export function serve(port = 0) {
  const server = http.createServer((req, res) => {
    const file = fileOf(new URL(req.url, 'http://x').pathname.replace(/\/$/, '/index.html'));
    if (!file) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(resolve => server.listen(port, '127.0.0.1', () => resolve({ port: server.address().port, close: () => server.close() })));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const { port } = await serve(Number(process.argv[2] ?? 4800));
  console.log(`tools/pen: http://127.0.0.1:${port}/ (Wet Ink from ${path.relative(ma, pen) || pen})`);
}
