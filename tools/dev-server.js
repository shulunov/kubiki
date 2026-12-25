// Локальный сервер: файлы игры и тестовая база рекордов в памяти.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
const root = new URL('..', import.meta.url).pathname;
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const db = {};
http.createServer(async (q, r) => {
  const path = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  const json = (c, v) => { r.writeHead(c, { 'content-type': 'application/json' }); r.end(JSON.stringify(v)); };
  if (path === '/db/scores.json') return json(200, db);
  const m = path.match(/^\/db\/scores\/(\w+)\.json$/);
  if (m) {
    if (q.method === 'GET') return json(200, db[m[1]] ?? null);
    let b = ''; for await (const c of q) b += c;
    if (db[m[1]]) return json(401, { error: 'Permission denied' });
    db[m[1]] = { ...JSON.parse(b), at: Date.now() };
    return json(200, db[m[1]]);
  }
  try {
    const f = join(root, normalize(path === '/' ? '/index.html' : path));
    const body = await readFile(f);
    r.writeHead(200, { 'content-type': `${TYPE[extname(f)] || 'text/plain'}; charset=utf-8`, 'cache-control': 'no-store' }); r.end(body);
  } catch { r.writeHead(404); r.end(); }
}).listen(4180, '127.0.0.1', () => console.log('http://localhost:4180'));
