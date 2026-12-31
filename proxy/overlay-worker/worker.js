const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...CORS_HEADERS,
    },
  });
}

function normalizeGame(raw) {
  const clean = String(raw || '').trim().toLowerCase();
  if (clean.startsWith('valorant') || clean === 'val') return 'valorant';
  return 'mlbb';
}

function isValidToken(token) {
  return typeof token === 'string' && /^[a-zA-Z0-9_-]{8,64}$/.test(token);
}

export class OverlayRoom {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
  }

  async fetch(request) {
    const url = new URL(request.url);

    if (request.method === 'POST' && url.pathname === '/publish') {
      let body;
      try {
        body = await request.json();
      } catch {
        return json({ ok: false, error: 'Invalid JSON body' }, 400);
      }

      const gameType = normalizeGame(body?.gameType || body?.payload?.gameType);
      const eventType = body?.eventType === 'test_ping' ? 'test_ping' : 'state_update';
      const payload = body?.payload;
      if (!payload || typeof payload !== 'object') {
        return json({ ok: false, error: 'Missing payload' }, 400);
      }

      const envelope = JSON.stringify({
        type: eventType,
        gameType,
        payload,
        sentAt: new Date().toISOString(),
      });

      await this.ctx.storage.put(`snapshot:${gameType}`, envelope);

      const sockets = this.ctx.getWebSockets(gameType);
      for (const ws of sockets) {
        try {
          ws.send(envelope);
        } catch {
          try {
            ws.close(1011, 'Send failed');
          } catch {
            // ignore
          }
        }
      }

      return json({ ok: true, gameType, clients: sockets.length });
    }

    if (request.method === 'GET' && url.pathname === '/state') {
      const gameType = normalizeGame(url.searchParams.get('game'));
      const saved = await this.ctx.storage.get(`snapshot:${gameType}`);
      if (!saved) {
        return json({ error: 'No overlay state published yet' }, 404);
      }
      return new Response(saved, {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
          ...CORS_HEADERS,
        },
      });
    }

    if (request.method === 'GET' && url.pathname === '/ws') {
      const upgrade = request.headers.get('Upgrade');
      if (upgrade !== 'websocket') {
        return new Response('Expected WebSocket upgrade', { status: 426 });
      }

      const gameType = normalizeGame(url.searchParams.get('game'));
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair);

      this.ctx.acceptWebSocket(server, [gameType]);

      const saved = await this.ctx.storage.get(`snapshot:${gameType}`);
      if (saved) {
        try {
          server.send(saved);
        } catch {
          // ignore
        }
      }

      return new Response(null, { status: 101, webSocket: client });
    }

    return json({ error: 'Not found' }, 404);
  }

  webSocketMessage(ws, message) {
    // Heartbeat response
    if (typeof message === 'string' && message.includes('"ping"')) {
      try {
        ws.send(JSON.stringify({ type: 'pong', at: Date.now() }));
      } catch {
        // ignore
      }
    }
  }

  webSocketClose() {
    // Handled automatically by Hibernation API
  }
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);

    if (url.pathname === '/health') {
      return json({ ok: true, service: 'hahastream-overlay-relay' });
    }

    if (request.method === 'POST' && url.pathname === '/api/publish') {
      let body;
      try {
        body = await request.json();
      } catch {
        return json({ ok: false, error: 'Invalid JSON body' }, 400);
      }

      const token = String(body?.token || '').trim();
      if (!isValidToken(token)) {
        return json({ ok: false, error: 'Invalid overlay token' }, 400);
      }

      const id = env.OVERLAY_ROOMS.idFromName(token);
      const stub = env.OVERLAY_ROOMS.get(id);
      return stub.fetch(
        new Request('https://room.internal/publish', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        })
      );
    }

    if (request.method === 'GET' && url.pathname === '/api/overlay/state') {
      const token = String(url.searchParams.get('token') || '').trim();
      if (!isValidToken(token)) {
        return json({ error: 'Invalid overlay token' }, 401);
      }

      const gameType = normalizeGame(url.searchParams.get('game'));
      const id = env.OVERLAY_ROOMS.idFromName(token);
      const stub = env.OVERLAY_ROOMS.get(id);
      return stub.fetch(new Request(`https://room.internal/state?game=${gameType}`));
    }

    if (request.method === 'GET' && url.pathname === '/ws/overlay') {
      const token = String(url.searchParams.get('token') || '').trim();
      if (!isValidToken(token)) {
        return new Response('Unauthorized', { status: 401 });
      }

      const gameType = normalizeGame(url.searchParams.get('game'));
      const id = env.OVERLAY_ROOMS.idFromName(token);
      const stub = env.OVERLAY_ROOMS.get(id);
      return stub.fetch(
        new Request(`https://room.internal/ws?game=${gameType}`, {
          headers: request.headers,
        })
      );
    }

    return json({ error: 'Not found' }, 404);
  },
};
