// Zero-dependency local static server for Flickline (Node 18+).
// Run: node server.mjs (or npm start) -> http://127.0.0.1:8765/index.html
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
let PORT = Number(process.env.PORT) || 8765;
const HOST = '127.0.0.1';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.csv': 'text/csv; charset=utf-8',
};

const server = http.createServer((req, res) => {
  const reqPath = (req.url || '/').split('?')[0];
  const rel = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
  const fullPath = path.resolve(ROOT, rel);
  if (!fullPath.startsWith(ROOT)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }
  fs.readFile(fullPath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(data);
  });
});

let portTries = 0;
function startServer() {
  server.listen(PORT, HOST, () => {
    console.log('Flickline running at http://' + HOST + ':' + PORT + '/index.html');
    console.log('Booth mode:          http://' + HOST + ':' + PORT + '/index.html?booth=1');
    console.log('Second screen board: http://' + HOST + ':' + PORT + '/board.html');
  });
}

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE' && portTries < 10) {
    portTries += 1;
    PORT += 1;
    console.log('Port busy, trying http://' + HOST + ':' + PORT + '/index.html');
    startServer();
    return;
  }
  console.error('Flickline could not start: ' + error.message);
  process.exitCode = 1;
});

startServer();
