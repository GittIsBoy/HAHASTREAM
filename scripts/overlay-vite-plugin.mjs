import crypto from 'node:crypto';
import { WebSocketServer } from 'ws';
import { loadEnv } from 'vite';

/**
 * Local dev loopback overlay bridge plugin for Vite.
 * Mirrors the exact HTTP + WebSocket contract of the Rust local core in src-tauri/
 * so OBS Browser Source can be tested in real time even before Rust is installed.
 *
 * Security rules (Product Plan v3 Section 11):
 * - Binds strictly to 127.0.0.1 (handled by Vite server host).
 * - Overlay endpoints are read-only and require a revocable random token.
 * - Exposes only display fields to the Browser Source.
 */
export function createLocalOverlayMiddleware() {
  const latestSnapshots = new Map(); // gameType ('mlbb' | 'valorant') -> snapshot
  const valorantCache = new Map(); // key -> { ts, payload }
  const mlbbCache = new Map(); // key -> { ts, payload }
  const VALORANT_CACHE_TTL_MS = 25_000;
  const MLBB_CACHE_TTL_MS = 25_000;
  const DEFAULT_MLBB_API_BASE = 'https://mlbb.bypaxxy.rip/api';
  const DEFAULT_VALORANT_PROXY_URL = 'https://hahastream-valorant-proxy.sigitwahaba.workers.dev';
  let activeToken = crypto.randomBytes(12).toString('base64url');
  let serverRunning = true;
  let overlayClients = new Set();

  function isValidToken(token) {
    if (!token || !activeToken) return false;
    const a = Buffer.from(String(token));
    const b = Buffer.from(String(activeToken));
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  function broadcast(payload) {
    const msg = JSON.stringify(payload);
    for (const ws of overlayClients) {
      if (ws.readyState === 1) {
        if (!ws.gameFilter || !payload?.payload?.gameType || ws.gameFilter === payload.payload.gameType) {
          ws.send(msg);
        }
      }
    }
  }

  function readJsonBody(req) {
    return new Promise((resolve, reject) => {
      const chunks = [];
      req.on('data', (chunk) => chunks.push(chunk));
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
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify(data));
  }

  function isAllowedProviderUrl(rawUrl) {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol === 'https:') return true;
      if (parsed.protocol === 'http:' && (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost')) {
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }

  function parseValorantTier(patched) {
    const clean = String(patched || '').trim().toLowerCase();
    if (!clean || clean === 'unranked') return { rank: 'unranked', tier: null };
    if (clean === 'radiant') return { rank: 'radiant', tier: null };
    const m = clean.match(/^(iron|bronze|silver|gold|platinum|diamond|ascendant|immortal)\s+([123])$/);
    if (!m) return { rank: 'unranked', tier: null };
    return { rank: m[1], tier: Number(m[2]) };
  }

  function mapMlbbRankLevel(rawLevel) {
    const level = Math.max(1, Math.floor(Number(rawLevel) || 1));
    if (level >= 136) {
      const stars = level - 136;
      if (stars >= 100) return { tier: 'mythical_immortal', division: null, stars };
      if (stars >= 50) return { tier: 'mythical_glory', division: null, stars };
      if (stars >= 25) return { tier: 'mythical_honor', division: null, stars };
      return { tier: 'mythic', division: null, stars };
    }
    const ranges = [
      ['warrior', 'III', 1, 4],
      ['warrior', 'II', 5, 7],
      ['warrior', 'I', 8, 10],
      ['elite', 'III', 11, 15],
      ['elite', 'II', 16, 20],
      ['elite', 'I', 21, 25],
      ['master', 'IV', 26, 30],
      ['master', 'III', 31, 35],
      ['master', 'II', 36, 40],
      ['master', 'I', 41, 45],
      ['grandmaster', 'V', 46, 51],
      ['grandmaster', 'IV', 52, 57],
      ['grandmaster', 'III', 58, 63],
      ['grandmaster', 'II', 64, 69],
      ['grandmaster', 'I', 70, 75],
      ['epic', 'V', 76, 81],
      ['epic', 'IV', 82, 87],
      ['epic', 'III', 88, 93],
      ['epic', 'II', 94, 99],
      ['epic', 'I', 100, 105],
      ['legend', 'V', 106, 111],
      ['legend', 'IV', 112, 117],
      ['legend', 'III', 118, 123],
      ['legend', 'II', 124, 129],
      ['legend', 'I', 130, 135],
    ];
    for (const [tier, division, start, end] of ranges) {
      if (level >= start && level <= end) {
        return { tier, division, stars: Math.max(0, level - start) };
      }
    }
    return { tier: 'warrior', division: 'III', stars: 0 };
  }

  function isRoneArenaBase(baseUrl) {
    try {
      const host = new URL(baseUrl).hostname.toLowerCase();
      return host === 'arena.rone.dev' || host === 'arena.fastapicloud.dev';
    } catch {
      return false;
    }
  }

  function isMlbbProfileFetcherBase(baseUrl) {
    try {
      const parsed = new URL(baseUrl);
      return parsed.protocol === 'https:' && parsed.hostname.toLowerCase() === 'mlbb.bypaxxy.rip';
    } catch {
      return false;
    }
  }

  function providerApiRoot(baseUrl) {
    return baseUrl.endsWith('/api') ? baseUrl : `${baseUrl}/api`;
  }

  async function readUpstreamJson(response) {
    const text = await response.text();
    try {
      return JSON.parse(text);
    } catch {
      return { raw: text };
    }
  }

  return {
    name: 'hahastream-local-overlay',
    configureServer(server) {
      const env = loadEnv(server.config.mode || 'development', server.config.root || process.cwd(), '');
      const defaultValorantApiKey = (env.HENRIKDEV_API_KEY || process.env.HENRIKDEV_API_KEY || '').trim();
      const wss = new WebSocketServer({ noServer: true });

      server.httpServer?.on('upgrade', (req, socket, head) => {
        const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
        if (reqUrl.pathname !== '/ws/overlay') return;

        if (!serverRunning) {
          socket.write('HTTP/1.1 503 Service Unavailable\r\n\r\n');
          socket.destroy();
          return;
        }

        const token = reqUrl.searchParams.get('token') || '';
        if (!isValidToken(token)) {
          socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
          socket.destroy();
          return;
        }

        wss.handleUpgrade(req, socket, head, (ws) => {
          const gameParam = reqUrl.searchParams.get('game');
          ws.gameFilter = gameParam === 'mlbb' || gameParam === 'valorant' ? gameParam : null;
          overlayClients.add(ws);
          ws.on('close', () => overlayClients.delete(ws));
          ws.on('error', () => overlayClients.delete(ws));

          if (ws.gameFilter) {
            const snap = latestSnapshots.get(ws.gameFilter);
            if (snap) {
              ws.send(
                JSON.stringify({
                  type: 'state_update',
                  payload: snap,
                  sentAt: new Date().toISOString(),
                })
              );
            }
          } else {
            for (const snap of latestSnapshots.values()) {
              ws.send(
                JSON.stringify({
                  type: 'state_update',
                  payload: snap,
                  sentAt: new Date().toISOString(),
                })
              );
            }
          }

          ws.on('message', (raw) => {
            try {
              const msg = JSON.parse(String(raw));
              if (msg?.type === 'ping') {
                ws.send(JSON.stringify({ type: 'pong', sentAt: new Date().toISOString() }));
              }
            } catch {
              // Ignore malformed overlay frames
            }
          });
        });
      });

      server.middlewares.use(async (req, res, next) => {
        const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');

        if (reqUrl.pathname === '/api/local/status' && req.method === 'GET') {
          return sendJson(res, 200, {
            mode: 'vite-dev-bridge',
            running: serverRunning,
            token: activeToken,
            port: server.config.server.port || 1420,
            bindHost: '127.0.0.1',
            connectedClients: overlayClients.size,
          });
        }

        if (reqUrl.pathname === '/api/local/server' && req.method === 'POST') {
          try {
            const body = await readJsonBody(req);
            if (typeof body.running === 'boolean') {
              serverRunning = body.running;
              if (!serverRunning) {
                for (const ws of overlayClients) {
                  ws.close(1012, 'Overlay server stopped');
                }
                overlayClients.clear();
              }
            }
            return sendJson(res, 200, {
              running: serverRunning,
              connectedClients: overlayClients.size,
            });
          } catch {
            return sendJson(res, 400, { error: 'Invalid JSON body' });
          }
        }

        if (reqUrl.pathname === '/api/local/rotate-token' && req.method === 'POST') {
          activeToken = crypto.randomBytes(12).toString('base64url');
          for (const ws of overlayClients) {
            ws.close(4001, 'Overlay token rotated');
          }
          overlayClients.clear();
          return sendJson(res, 200, {
            token: activeToken,
            connectedClients: 0,
          });
        }

        if (reqUrl.pathname === '/api/local/state' && req.method === 'POST') {
          try {
            const body = await readJsonBody(req);
            const list = Array.isArray(body?.snapshots)
              ? body.snapshots
              : body?.snapshot
                ? [body.snapshot]
                : [];
            for (const snap of list) {
              if (!snap || typeof snap !== 'object') continue;
              const key = snap.gameType || 'default';
              latestSnapshots.set(key, snap);
              if (serverRunning) {
                broadcast({
                  type: body.eventType || 'state_update',
                  payload: snap,
                  sentAt: new Date().toISOString(),
                });
              }
            }
            return sendJson(res, 200, {
              accepted: true,
              running: serverRunning,
              connectedClients: overlayClients.size,
            });
          } catch {
            return sendJson(res, 400, { error: 'Invalid state payload' });
          }
        }

        if (reqUrl.pathname === '/api/sync/valorant' && req.method === 'POST') {
          try {
            const body = await readJsonBody(req);
            const name = String(body?.name || '').trim();
            const tag = String(body?.tag || '').trim().replace(/^#/, '');
            const region = String(body?.region || 'ap').trim().toLowerCase();
            const apiKey = String(body?.apiKey || defaultValorantApiKey || '').trim();
            const rawCustomBaseUrl = String(body?.customBaseUrl || '').trim().replace(/\/+$/, '');
            const customBaseUrl = rawCustomBaseUrl || (!apiKey ? DEFAULT_VALORANT_PROXY_URL : '');
            const force = Boolean(body?.force);

            if (!name || !tag) {
              return sendJson(res, 400, { ok: false, error: 'Riot Name dan Tag wajib diisi.' });
            }

            if (customBaseUrl) {
              if (!isAllowedProviderUrl(customBaseUrl)) {
                return sendJson(res, 400, {
                  ok: false,
                  error: 'Custom Proxy URL harus memakai https:// (atau http://127.0.0.1).',
                });
              }
              const target = `${customBaseUrl}/valorant/mmr?region=${encodeURIComponent(region)}&name=${encodeURIComponent(name)}&tag=${encodeURIComponent(tag)}`;
              const headers = { Accept: 'application/json' };
              if (apiKey) headers.Authorization = apiKey;
              const upstream = await fetch(target, { headers, signal: AbortSignal.timeout(10000) });
              const data = await readUpstreamJson(upstream);
              if (!upstream.ok) {
                return sendJson(res, upstream.status, {
                  ok: false,
                  error: data?.error || data?.message || `Proxy mengembalikan HTTP ${upstream.status}`,
                });
              }
              return sendJson(res, 200, { ok: true, source: 'custom-proxy', fetchedAt: new Date().toISOString(), ...data });
            }

            if (!apiKey) {
              return sendJson(res, 400, {
                ok: false,
                code: 'NO_API_KEY',
                error: 'API Key Valorant (BYOK) belum diisi. Masukkan API key kamu atau gunakan Custom Proxy URL.',
              });
            }

            const validRegions = new Set(['ap', 'na', 'eu', 'kr', 'latam', 'br']);
            const safeRegion = validRegions.has(region) ? region : 'ap';
            const cacheKey = `${safeRegion}:${name.toLowerCase()}#${tag.toLowerCase()}`;
            const cached = valorantCache.get(cacheKey);
            if (!force && cached && Date.now() - cached.ts < VALORANT_CACHE_TTL_MS) {
              return sendJson(res, 200, { ...cached.payload, cached: true });
            }

            const url = `https://api.henrikdev.xyz/valorant/v2/mmr/${safeRegion}/${encodeURIComponent(name)}/${encodeURIComponent(tag)}`;

            const upstream = await fetch(url, {
              headers: { Authorization: apiKey, Accept: 'application/json' },
              signal: AbortSignal.timeout(10000),
            });
            const json = await readUpstreamJson(upstream);

            if (upstream.status === 429) {
              const retryAfter = upstream.headers.get('retry-after') || '60';
              if (cached) {
                return sendJson(res, 200, {
                  ...cached.payload,
                  cached: true,
                  rateLimited: true,
                  retryAfterSec: Number(retryAfter) || 60,
                });
              }
              return sendJson(res, 429, {
                ok: false,
                code: 'RATE_LIMITED',
                retryAfterSec: Number(retryAfter) || 60,
                error: `Kena limit API (30 req/menit). Tunggu sekitar ${retryAfter} detik lalu coba lagi.`,
              });
            }

            if (!upstream.ok || !json?.data?.current_data) {
              const apiMsg = json?.errors?.[0]?.message || json?.message || `HTTP ${upstream.status}`;
              return sendJson(res, upstream.ok ? 502 : upstream.status, {
                ok: false,
                error: `Gagal ambil data Valorant: ${apiMsg}`,
              });
            }

            const cur = json.data.current_data;
            const parsedTier = parseValorantTier(cur.currenttierpatched);

            // Extract latest season W/L if provided
            let wins;
            let losses;
            const seasons = json.data.by_season;
            if (seasons && typeof seasons === 'object') {
              const activeSeasons = Object.values(seasons).filter(
                (s) => s && typeof s === 'object' && s.old === false && typeof s.number_of_games === 'number'
              );
              const pick = activeSeasons[activeSeasons.length - 1];
              if (pick) {
                wins = Math.max(0, Number(pick.wins) || 0);
                losses = Math.max(0, (Number(pick.number_of_games) || 0) - wins);
              }
            }

            const payload = {
              ok: true,
              source: 'henrikdev-v2',
              fetchedAt: new Date().toISOString(),
              playerName: json.data.name || name,
              playerTag: json.data.tag ? `#${json.data.tag}` : `#${tag}`,
              rawTier: cur.currenttierpatched || 'Unranked',
              rank: parsedTier.rank,
              tier: parsedTier.tier,
              rr: Math.max(0, Number(cur.ranking_in_tier) || 0),
              lastDelta: typeof cur.mmr_change_to_last_game === 'number' ? cur.mmr_change_to_last_game : 0,
              gamesNeeded: Math.max(0, Number(cur.games_needed_for_rating) || 0),
              wins,
              losses,
            };
            valorantCache.set(cacheKey, { ts: Date.now(), payload });
            return sendJson(res, 200, payload);
          } catch (err) {
            return sendJson(res, 502, {
              ok: false,
              error: `Koneksi sync Valorant gagal: ${err?.message || 'timeout'}`,
            });
          }
        }

        if (reqUrl.pathname === '/api/sync/mlbb/request-code' && req.method === 'POST') {
          try {
            const body = await readJsonBody(req);
            const rawBase = String(body?.providerBaseUrl || '').trim().replace(/\/+$/, '');
            const providerBaseUrl = rawBase || DEFAULT_MLBB_API_BASE;
            const userId = String(body?.userId || '').trim();
            const serverId = String(body?.serverId || '').trim();
            if (!userId || !serverId) {
              return sendJson(res, 400, { ok: false, error: 'User ID dan Zone/Server ID wajib diisi.' });
            }
            if (!isAllowedProviderUrl(providerBaseUrl)) {
              return sendJson(res, 400, {
                ok: false,
                error: 'Provider URL harus memakai https:// (atau http://127.0.0.1).',
              });
            }

            if (isMlbbProfileFetcherBase(providerBaseUrl)) {
              const roleId = Number(userId);
              const zoneId = Number(serverId);
              if (!Number.isSafeInteger(roleId) || roleId <= 0 || !Number.isSafeInteger(zoneId) || zoneId <= 0) {
                return sendJson(res, 400, { ok: false, error: 'User ID dan Zone/Server ID harus berupa angka yang valid.' });
              }
              const upstream = await fetch(`${providerApiRoot(providerBaseUrl)}/send-code`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Accept: 'application/json',
                  'User-Agent': 'HAHASTREAM/0.1 (local desktop companion)',
                },
                body: JSON.stringify({ roleId, zoneId }),
                signal: AbortSignal.timeout(12000),
              });
              const data = await readUpstreamJson(upstream);
              if (!upstream.ok || data?.success !== true) {
                return sendJson(res, upstream.ok ? 502 : upstream.status, {
                  ok: false,
                  error: data?.error || `MLBB Profile Fetcher mengembalikan HTTP ${upstream.status}`,
                });
              }
              return sendJson(res, 200, {
                ok: true,
                provider: 'mlbb-profile-fetcher',
                expiresInSec: 300,
                message: 'Kode verifikasi dikirim ke Mail in-game Mobile Legends.',
              });
            }

            if (isRoneArenaBase(providerBaseUrl)) {
              const apiRoot = providerBaseUrl.endsWith('/api') ? providerBaseUrl : `${providerBaseUrl}/api`;
              const upstream = await fetch(`${apiRoot}/user/auth/send-vc`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Accept: 'application/json',
                  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
                },
                body: JSON.stringify({ role_id: Number(userId), zone_id: Number(serverId) }),
                signal: AbortSignal.timeout(12000),
              });
              const data = await readUpstreamJson(upstream);
              if (!upstream.ok || (typeof data?.code === 'number' && data.code !== 0)) {
                return sendJson(res, upstream.ok ? 400 : upstream.status, {
                  ok: false,
                  error: data?.msg || data?.message || data?.detail || `Gagal kirim kode (HTTP ${upstream.status})`,
                });
              }
              return sendJson(res, 200, {
                ok: true,
                provider: 'rone-arena',
                expiresInSec: 300,
                message: 'Kode verifikasi dikirim ke Mail in-game Mobile Legends (berlaku 5 menit).',
              });
            }

            const upstream = await fetch(`${providerBaseUrl}/mlbb/request-code`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
              body: JSON.stringify({ userId, serverId }),
              signal: AbortSignal.timeout(10000),
            });
            const data = await readUpstreamJson(upstream);
            return sendJson(res, upstream.status, upstream.ok ? { ok: true, ...data } : { ok: false, error: data?.error || data?.message || `HTTP ${upstream.status}` });
          } catch (err) {
            return sendJson(res, 502, { ok: false, error: `Gagal hubungi provider MLBB: ${err?.message || 'timeout'}` });
          }
        }

        if (reqUrl.pathname === '/api/sync/mlbb/verify' && req.method === 'POST') {
          try {
            const body = await readJsonBody(req);
            const rawBase = String(body?.providerBaseUrl || '').trim().replace(/\/+$/, '');
            const providerBaseUrl = rawBase || DEFAULT_MLBB_API_BASE;
            const userId = String(body?.userId || '').trim();
            const serverId = String(body?.serverId || '').trim();
            const code = String(body?.code || '').trim();
            if (!isAllowedProviderUrl(providerBaseUrl)) {
              return sendJson(res, 400, { ok: false, error: 'Provider URL MLBB belum valid.' });
            }
            if (!code) {
              return sendJson(res, 400, { ok: false, error: 'Kode verifikasi wajib diisi.' });
            }

            if (isMlbbProfileFetcherBase(providerBaseUrl)) {
              const roleId = Number(userId);
              const zoneId = Number(serverId);
              if (!Number.isSafeInteger(roleId) || roleId <= 0 || !Number.isSafeInteger(zoneId) || zoneId <= 0) {
                return sendJson(res, 400, { ok: false, error: 'User ID dan Zone/Server ID harus berupa angka yang valid.' });
              }
              const upstream = await fetch(`${providerApiRoot(providerBaseUrl)}/login`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Accept: 'application/json',
                  'User-Agent': 'HAHASTREAM/0.1 (local desktop companion)',
                },
                body: JSON.stringify({ roleId, zoneId, vc: code }),
                signal: AbortSignal.timeout(12000),
              });
              const data = await readUpstreamJson(upstream);
              const sessionToken = data?.data?.token || '';
              if (!upstream.ok || data?.success !== true || !sessionToken) {
                return sendJson(res, upstream.ok ? 502 : upstream.status, {
                  ok: false,
                  error: data?.error || `MLBB Profile Fetcher mengembalikan HTTP ${upstream.status}`,
                });
              }
              return sendJson(res, 200, {
                ok: true,
                provider: 'mlbb-profile-fetcher',
                sessionToken,
              });
            }

            if (isRoneArenaBase(providerBaseUrl)) {
              const apiRoot = providerBaseUrl.endsWith('/api') ? providerBaseUrl : `${providerBaseUrl}/api`;
              const upstream = await fetch(`${apiRoot}/user/auth/login`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Accept: 'application/json',
                  'User-Agent': 'HAHASTREAM/0.1 (local desktop companion)',
                },
                body: JSON.stringify({ role_id: Number(userId), zone_id: Number(serverId), vc: Number(code) }),
                signal: AbortSignal.timeout(12000),
              });
              const data = await readUpstreamJson(upstream);
              const jwt = data?.data?.jwt || data?.data?.token || '';
              if (!upstream.ok || (typeof data?.code === 'number' && data.code !== 0) || !jwt) {
                return sendJson(res, upstream.ok ? 401 : upstream.status, {
                  ok: false,
                  error: data?.msg || data?.message || data?.detail || 'Kode verifikasi salah atau kedaluwarsa.',
                });
              }
              return sendJson(res, 200, {
                ok: true,
                provider: 'rone-arena',
                sessionToken: jwt,
              });
            }

            const upstream = await fetch(`${providerBaseUrl}/mlbb/verify`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
              body: JSON.stringify({ userId, serverId, code }),
              signal: AbortSignal.timeout(10000),
            });
            const data = await readUpstreamJson(upstream);
            return sendJson(res, upstream.status, upstream.ok ? { ok: true, ...data } : { ok: false, error: data?.error || data?.message || `HTTP ${upstream.status}` });
          } catch (err) {
            return sendJson(res, 502, { ok: false, error: `Verifikasi provider MLBB gagal: ${err?.message || 'timeout'}` });
          }
        }

        if (reqUrl.pathname === '/api/sync/mlbb/fetch' && req.method === 'POST') {
          try {
            const body = await readJsonBody(req);
            const rawBase = String(body?.providerBaseUrl || '').trim().replace(/\/+$/, '');
            const providerBaseUrl = rawBase || DEFAULT_MLBB_API_BASE;
            const userId = String(body?.userId || '').trim();
            const serverId = String(body?.serverId || '').trim();
            const sessionToken = String(body?.sessionToken || '').trim();
            if (!isAllowedProviderUrl(providerBaseUrl)) {
              return sendJson(res, 400, { ok: false, error: 'Provider URL harus memakai https:// (atau http://127.0.0.1).' });
            }

            if (isMlbbProfileFetcherBase(providerBaseUrl)) {
              if (!sessionToken) {
                return sendJson(res, 401, {
                  ok: false,
                  code: 'NO_SESSION',
                  error: 'Belum terhubung. Kirim kode verifikasi lalu hubungkan akun MLBB.',
                });
              }
              const upstream = await fetch(`${providerApiRoot(providerBaseUrl)}/profile`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  Accept: 'application/json',
                  'User-Agent': 'HAHASTREAM/0.1 (local desktop companion)',
                },
                body: JSON.stringify({ token: sessionToken }),
                signal: AbortSignal.timeout(12000),
              });
              const data = await readUpstreamJson(upstream);
              if (!upstream.ok || data?.success !== true) {
                return sendJson(res, upstream.ok ? 502 : upstream.status, {
                  ok: false,
                  code: upstream.status === 401 ? 'SESSION_EXPIRED' : 'PROVIDER_ERROR',
                  error: upstream.status === 401
                    ? 'Sesi Fetcher tidak valid/kedaluwarsa. Klik Lepas lalu Hubungkan kembali.'
                    : data?.error || `MLBB Profile Fetcher mengembalikan HTTP ${upstream.status}`,
                });
              }
              const rawRankLevel = Number(data?.data?.rankLevel);
              if (!Number.isSafeInteger(rawRankLevel) || rawRankLevel < 1) {
                return sendJson(res, 502, {
                  ok: false,
                  error: 'Provider tidak mengembalikan rankLevel akun yang valid.',
                });
              }
              const mapped = mapMlbbRankLevel(rawRankLevel);
              return sendJson(res, 200, {
                ok: true,
                source: 'mlbb-profile-fetcher',
                fetchedAt: new Date().toISOString(),
                playerName: data.data.name || undefined,
                rawRankLevel,
                tier: mapped.tier,
                division: mapped.division,
                stars: mapped.stars,
              });
            }

            if (isRoneArenaBase(providerBaseUrl)) {
              if (!sessionToken) {
                return sendJson(res, 401, {
                  ok: false,
                  code: 'NO_SESSION',
                  error: 'Belum terhubung. Klik Kirim kode → masukkan kode dari Mail in-game → Hubungkan.',
                });
              }
              const cacheKey = `${userId}:${serverId}`;
              const cached = mlbbCache.get(cacheKey);
              if (!body?.force && cached && Date.now() - cached.ts < MLBB_CACHE_TTL_MS) {
                return sendJson(res, 200, { ...cached.payload, cached: true });
              }

              const apiRoot = providerBaseUrl.endsWith('/api') ? providerBaseUrl : `${providerBaseUrl}/api`;
              const headers = {
                Authorization: `Bearer ${sessionToken}`,
                Accept: 'application/json',
                'User-Agent': 'HAHASTREAM/0.1 (local desktop companion)',
              };

              const infoRes = await fetch(`${apiRoot}/user/info?lang=en`, {
                headers,
                signal: AbortSignal.timeout(12000),
              });
              const infoJson = await readUpstreamJson(infoRes);
              if (!infoRes.ok || (typeof infoJson?.code === 'number' && infoJson.code !== 0) || !infoJson?.data) {
                return sendJson(res, infoRes.ok ? 401 : infoRes.status, {
                  ok: false,
                  error: infoJson?.msg || infoJson?.message || `Gagal ambil profil MLBB (HTTP ${infoRes.status})`,
                });
              }

              // Fetch current season W/L from /user/season + /user/matches (res: 1=Win, 0=Loss)
              // Fallback to deprecated overall /user/stats (wc/tc) only if season/matches unavailable.
              let wins;
              let losses;
              let statsSource = null;
              let seasonId = null;
              const statsDiag = {};
              try {
                const seasonRes = await fetch(`${apiRoot}/user/season?lang=en`, {
                  headers,
                  signal: AbortSignal.timeout(10000),
                });
                const seasonJson = await readUpstreamJson(seasonRes);
                statsDiag.season = {
                  status: seasonRes.status,
                  code: seasonJson?.code,
                  msg: seasonJson?.msg || seasonJson?.message || null,
                  sids: seasonJson?.data?.sids ?? null,
                };
                const rawSids = String(seasonJson?.data?.sids || '').trim();
                const parsedSids = rawSids
                  .split(/[\s,]+/)
                  .map((s) => Number(s))
                  .filter((n) => Number.isFinite(n) && n > 0);
                if (parsedSids.length > 0) {
                  seasonId = Math.max(...parsedSids);
                  let sWins = 0;
                  let sLosses = 0;
                  let cursor = null;
                  let hasAnyMatch = false;
                  const seenBids = new Set();
                  for (let page = 0; page < 20; page += 1) {
                    const q = new URLSearchParams({
                      sid: String(seasonId),
                      limit: '50',
                      lang: 'en',
                    });
                    if (cursor) q.set('last_cursor', String(cursor));
                    const matchRes = await fetch(`${apiRoot}/user/matches?${q.toString()}`, {
                      headers,
                      signal: AbortSignal.timeout(10000),
                    });
                    const matchJson = await readUpstreamJson(matchRes);
                    if (page === 0) {
                      statsDiag.matches = {
                        status: matchRes.status,
                        code: matchJson?.code,
                        msg: matchJson?.msg || matchJson?.message || null,
                        count: Array.isArray(matchJson?.data?.result) ? matchJson.data.result.length : null,
                      };
                    }
                    if (!matchRes.ok) break;
                    const items = Array.isArray(matchJson?.data?.result) ? matchJson.data.result : [];
                    if (items.length === 0) break;
                    for (const item of items) {
                      const bid = String(item?.bid_s || item?.bid || '');
                      if (bid && seenBids.has(bid)) continue;
                      if (bid) seenBids.add(bid);
                      if (item?.res === 1) {
                        sWins += 1;
                        hasAnyMatch = true;
                      } else if (item?.res === 0) {
                        sLosses += 1;
                        hasAnyMatch = true;
                      }
                    }
                    const pageInfo = matchJson?.data?.pageInfo;
                    const nextCursor = pageInfo?.nextCursor;
                    if (!pageInfo?.hasNext || !nextCursor || String(nextCursor) === String(cursor)) {
                      break;
                    }
                    cursor = nextCursor;
                  }
                  if (hasAnyMatch) {
                    wins = sWins;
                    losses = sLosses;
                    statsSource = 'season-matches';
                  }
                }
              } catch (e) {
                statsDiag.seasonError = e?.message || String(e);
              }

              if (wins === undefined || losses === undefined) {
                try {
                  const statsRes = await fetch(`${apiRoot}/user/stats?lang=en`, {
                    headers,
                    signal: AbortSignal.timeout(10000),
                  });
                  const statsJson = await readUpstreamJson(statsRes);
                  statsDiag.stats = {
                    status: statsRes.status,
                    code: statsJson?.code,
                    msg: statsJson?.msg || statsJson?.message || null,
                    wc: statsJson?.data?.wc ?? null,
                    tc: statsJson?.data?.tc ?? null,
                  };
                  if (statsRes.ok && statsJson?.data && typeof statsJson.data.tc === 'number') {
                    const wc = Math.max(0, Number(statsJson.data.wc) || 0);
                    const tc = Math.max(wc, Number(statsJson.data.tc) || 0);
                    wins = wc;
                    losses = tc - wc;
                    statsSource = 'overall-stats';
                  }
                } catch (e) {
                  statsDiag.statsError = e?.message || String(e);
                }
              }

              const mapped = mapMlbbRankLevel(infoJson.data.rank_level);
              const payload = {
                ok: true,
                source: 'rone-arena',
                fetchedAt: new Date().toISOString(),
                playerName: infoJson.data.name || undefined,
                rawRankLevel: infoJson.data.rank_level,
                tier: mapped.tier,
                division: mapped.division,
                stars: mapped.stars,
                wins,
                losses,
                seasonId,
                statsSource,
              };
              mlbbCache.set(cacheKey, { ts: Date.now(), payload });
              return sendJson(res, 200, payload);
            }

            const headers = { Accept: 'application/json' };
            if (sessionToken) headers.Authorization = `Bearer ${sessionToken}`;
            const url = `${providerBaseUrl}/mlbb/rank?userId=${encodeURIComponent(userId)}&serverId=${encodeURIComponent(serverId)}`;
            const upstream = await fetch(url, { headers, signal: AbortSignal.timeout(10000) });
            const data = await readUpstreamJson(upstream);
            if (!upstream.ok) {
              return sendJson(res, upstream.status, {
                ok: false,
                error: data?.error || data?.message || `Provider MLBB HTTP ${upstream.status}`,
              });
            }
            return sendJson(res, 200, { ok: true, fetchedAt: new Date().toISOString(), ...data });
          } catch (err) {
            return sendJson(res, 502, { ok: false, error: `Gagal tarik data MLBB: ${err?.message || 'timeout'}` });
          }
        }

        if (reqUrl.pathname === '/api/overlay/state' && req.method === 'GET') {
          if (!serverRunning) {
            return sendJson(res, 503, { error: 'Local overlay server is stopped' });
          }
          const token = reqUrl.searchParams.get('token') || '';
          if (!isValidToken(token)) {
            return sendJson(res, 401, { error: 'Invalid or revoked overlay token' });
          }
          const gameParam = reqUrl.searchParams.get('game');
          const snap = gameParam
            ? latestSnapshots.get(gameParam)
            : latestSnapshots.get('mlbb') || latestSnapshots.get('valorant') || latestSnapshots.values().next().value;
          if (!snap) {
            return sendJson(res, 404, { error: 'No overlay state published yet' });
          }
          return sendJson(res, 200, {
            type: 'state_update',
            payload: snap,
            sentAt: new Date().toISOString(),
          });
        }

        next();
      });
    },
  };
}
