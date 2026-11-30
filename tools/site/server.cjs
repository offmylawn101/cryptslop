// Production static server for cryptslop.com (runs on the Linux box behind the Cloudflare tunnel).
// Same cross-origin isolation headers as Wavedash. Listens on 127.0.0.1 only; cloudflared reaches it locally.
const http = require('http');
const fs = require('fs');
const path = require('path');
const root = path.resolve(process.env.WEB_ROOT || path.join(__dirname, 'web'));
const port = Number(process.env.PORT || 8787);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.css': 'text/css', '.gltf': 'model/gltf+json', '.glb': 'model/gltf-binary', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ico': 'image/x-icon', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  let url;
  try { url = decodeURIComponent((req.url || '/').split('?')[0]); } catch { res.writeHead(400); return res.end(); }
  const file = path.normalize(path.join(root, url.endsWith('/') ? url + 'index.html' : url));
  if (file !== root && !file.startsWith(root + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    const headers = {
      'Cross-Origin-Embedder-Policy': 'require-corp',
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Resource-Policy': 'same-origin',
      'X-Content-Type-Options': 'nosniff',
      // HTML always fresh so a new build shows up at once; assets cached briefly
      'Cache-Control': path.extname(file) === '.html' || path.basename(file) === 'main.bundle.js' ? 'no-cache' : 'public, max-age=3600',
    };
    if (err) { res.writeHead(404, headers); return res.end('not found'); }
    res.writeHead(200, { ...headers, 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Content-Length': data.length });
    res.end(req.method === 'HEAD' ? undefined : data);
  });
});
// co-op: lobbies + message relay at wss://cryptslop.com/net (relay.cjs), for both the site and Wavedash
const relay = require('./relay.cjs').attach(server);
setInterval(() => { const s = relay.stats(); if (s.conns) console.log(`co-op: ${s.conns} connected, ${s.lobbies} lobbies, ${s.players} in lobbies`); }, 600000).unref();
server.listen(port, process.env.HOST || '127.0.0.1', () => console.log(`cryptslop.com server on ${port}, serving ${root}`));
