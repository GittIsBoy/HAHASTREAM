import http from 'node:http';
import crypto from 'node:crypto';
import { WebSocketServer } from 'ws';

const PORT = Number(process.env.HAHASTREAM_PORT || 47821);
const HOST = '127.0.0.1';
let activeToken = process.env.HAHASTREAM_TOKEN || crypto.randomBytes(12).toString('base64url');
let latestSnapshot = null;
const clients = new Set();

function isValidToken(token) {
  if (!token || !activeToken) return false;
  const a = Buffer.from(String(token));
  const b = Buffer.from(String(activeToken));
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', `http://${HOST}:${PORT}`);
  res.setHeader('Cache-Control', 'no-store');

  if (url.pathname === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, bindHost: HOST, port: PORT, clients: clients.size }));
    return;
  }

  if (url.pathname === '/api/overlay/state' && req.method === 'GET') {
    if (!isValidToken(url.searchParams.get('token'))) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Invalid or revoked token' }));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ type: 'state_update', payload: latestSnapshot }));
    return;
  }

  if (url.pathname === '/api/local/state' && req.method === 'POST') {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      try {
        const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (body.snapshot) {
          latestSnapshot = body.snapshot;
          const msg = JSON.stringify({
            type: body.eventType || 'state_update',
            payload: latestSnapshot,
            sentAt: new Date().toISOString(),
          });
          for (const ws of clients) {
            if (ws.readyState === 1) ws.send(msg);
          }
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ accepted: true, clients: clients.size }));
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid JSON' }));
      }
    });
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Not found' }));
});

const wss = new WebSocketServer({ noServer: true });
server.on('upgrade', (req, socket, head) => {
  const url = new URL(req.url || '/', `http://${HOST}:${PORT}`);
  if (url.pathname !== '/ws/overlay') {
    socket.destroy();
    return;
  }
  if (!isValidToken(url.searchParams.get('token'))) {
    socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
    socket.destroy();
    return;
  }
  wss.handleUpgrade(req, socket, head, (ws) => {
    clients.add(ws);
    ws.on('close', () => clients.delete(ws));
    if (latestSnapshot) {
      ws.send(JSON.stringify({ type: 'state_update', payload: latestSnapshot, sentAt: new Date().toISOString() }));
    }
  });
});

server.listen(PORT, HOST, () => {
  console.log(`HAHASTREAM local overlay server running on http://${HOST}:${PORT}`);
  console.log(`Active read-only token: ${activeToken}`);
});
