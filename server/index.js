import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { Rooms, handle } from '../shared/net/room.js';

const DIST = fileURLToPath(new URL('../dist', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.png': 'image/png', '.glb': 'model/gltf-binary' };

/** Start de server: serveert de gebouwde game en verzorgt de kamers via WebSockets op /ws. */
export function startServer(port = 8787) {
  const rooms = new Rooms();
  const http = createServer(async (req, res) => {
    let path; try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
    if (path === '/health') { res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' }).end(JSON.stringify({ ok: true, rooms: rooms.map.size })); return; }
    const file = normalize(join(DIST, path === '/' ? 'index.html' : path));
    if (!file.startsWith(DIST + sep) || path.includes('\0')) { res.writeHead(404).end(); return; }
    const info = await stat(file).catch(() => null);
    if (!info?.isFile()) { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Niet gevonden. Bouw de game eerst met: npm run build'); return; }
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'content-length': info.size, 'cache-control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' });
    if (req.method === 'HEAD') res.end(); else createReadStream(file).pipe(res);
  });

  const wss = new WebSocketServer({ server: http, path: '/ws', maxPayload: 4096 });
  wss.on('connection', (ws) => {
    ws.alive = true; ws.budget = 80; ws.seat = null;
    ws.on('pong', () => { ws.alive = true; });
    ws.on('error', () => {});
    ws.on('close', () => ws.seat?.room.leave(ws.seat.side, ws));
    ws.on('message', (raw) => {
      if (--ws.budget < 0) { if (ws.budget < -200) ws.close(4008, 'te veel berichten'); return; }
      handle(rooms, ws, raw);
    });
  });

  let last = performance.now();
  const loop = setInterval(() => { const now = performance.now(), dt = Math.min(0.5, (now - last) / 1000); last = now; rooms.tick(dt); }, 50);
  const refill = setInterval(() => { for (const ws of wss.clients) ws.budget = Math.min(80, ws.budget + 40); }, 1000);
  const heart = setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 15000);
  return new Promise((resolve) => http.listen(port, () => resolve({ port: http.address().port, rooms, close: () => { [loop, refill, heart].forEach(clearInterval); wss.clients.forEach((c) => c.terminate()); http.close(); } })));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) startServer(Number(process.env.PORT ?? 8787)).then(({ port }) => console.log(`Truck tegen Truck draait op http://localhost:${port}`));
