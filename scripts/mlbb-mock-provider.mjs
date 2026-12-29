import http from 'node:http';
import crypto from 'node:crypto';

/**
 * Local-only MLBB OTP mock provider for development testing.
 * Implements the exact 3-step contract expected by HAHASTREAM's /api/sync/mlbb/* proxy:
 *   POST /mlbb/request-code  { userId, serverId }
 *   POST /mlbb/verify        { userId, serverId, code }
 *   GET  /mlbb/rank?userId=...&serverId=...   (Authorization: Bearer <sessionToken>)
 *
 * Binds strictly to 127.0.0.1. NOT for production or real Moonton accounts.
 */
const HOST = '127.0.0.1';
const PORT = Number(process.env.MLBB_MOCK_PORT || 47900);

const pendingOtps = new Map(); // `${userId}:${serverId}` -> { code, expiresAt }
const sessions = new Map(); // token -> { userId, serverId, state }

function readJson(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(data));
}

function generateOtp() {
  return String(crypto.randomInt(100000, 999999));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${HOST}:${PORT}`);

  if (url.pathname === '/health' && req.method === 'GET') {
    return sendJson(res, 200, { ok: true, mode: 'local-mock-provider', host: HOST, port: PORT });
  }

  if (url.pathname === '/mlbb/request-code' && req.method === 'POST') {
    try {
      const body = await readJson(req);
      const userId = String(body?.userId || '').trim();
      const serverId = String(body?.serverId || '').trim();
      if (!userId || !serverId) {
        return sendJson(res, 400, { ok: false, error: 'userId dan serverId wajib diisi.' });
      }
      const code = generateOtp();
      const key = `${userId}:${serverId}`;
      pendingOtps.set(key, { code, expiresAt: Date.now() + 5 * 60_000 });
      console.log(`[MLBB-MOCK] OTP untuk ID ${userId} (${serverId}) => ${code} (berlaku 5 menit)`);
      return sendJson(res, 200, {
        ok: true,
        expiresInSec: 300,
        message: 'Kode OTP lokal dibuat (cek log terminal provider).',
      });
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Invalid JSON' });
    }
  }

  if (url.pathname === '/mlbb/verify' && req.method === 'POST') {
    try {
      const body = await readJson(req);
      const userId = String(body?.userId || '').trim();
      const serverId = String(body?.serverId || '').trim();
      const code = String(body?.code || '').trim();
      const key = `${userId}:${serverId}`;
      const record = pendingOtps.get(key);

      if (!record) {
        return sendJson(res, 400, { ok: false, error: 'Belum ada kode OTP aktif. Klik Kirim kode dulu.' });
      }
      if (Date.now() > record.expiresAt) {
        pendingOtps.delete(key);
        return sendJson(res, 400, { ok: false, error: 'Kode OTP kedaluwarsa. Klik Kirim kode lagi.' });
      }
      if (record.code !== code) {
        return sendJson(res, 401, { ok: false, error: 'Kode OTP salah.' });
      }

      pendingOtps.delete(key);
      const sessionToken = `mock_mlbb_${crypto.randomBytes(12).toString('base64url')}`;
      sessions.set(sessionToken, {
        userId,
        serverId,
        state: {
          playerName: `Player_${userId.slice(-4)}`,
          tier: 'mythical_honor',
          division: null,
          stars: 32,
          wins: 64,
          losses: 38,
        },
      });
      console.log(`[MLBB-MOCK] Akun ${userId} (${serverId}) terverifikasi.`);
      return sendJson(res, 200, {
        ok: true,
        sessionToken,
        userId,
        serverId,
      });
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Invalid JSON' });
    }
  }

  if (url.pathname === '/mlbb/rank' && req.method === 'GET') {
    const auth = String(req.headers.authorization || '');
    const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
    const session = sessions.get(token);

    if (!session) {
      return sendJson(res, 401, {
        ok: false,
        error: 'Sesi belum terverifikasi. Lakukan Kirim kode → Hubungkan dulu.',
      });
    }

    return sendJson(res, 200, {
      ok: true,
      mode: 'local-mock',
      ...session.state,
    });
  }

  return sendJson(res, 404, { ok: false, error: 'Endpoint tidak ditemukan.' });
});

server.listen(PORT, HOST, () => {
  console.log(`MLBB Mock Provider (LOCAL TEST) running at http://${HOST}:${PORT}`);
  console.log('Endpoints: POST /mlbb/request-code | POST /mlbb/verify | GET /mlbb/rank');
});
