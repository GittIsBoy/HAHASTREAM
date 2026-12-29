const CACHE_TTL_SEC = 60;
const VALID_REGIONS = new Set(['ap', 'na', 'eu', 'kr', 'latam', 'br']);

function corsHeaders(extra = {}) {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Content-Type': 'application/json; charset=utf-8',
    ...extra,
  };
}

function jsonResponse(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: corsHeaders(extraHeaders),
  });
}

function parseValorantTier(patched) {
  const clean = String(patched || '').trim().toLowerCase();
  if (!clean || clean === 'unranked') return { rank: 'unranked', tier: null };
  if (clean === 'radiant') return { rank: 'radiant', tier: null };
  const match = clean.match(/^(iron|bronze|silver|gold|platinum|diamond|ascendant|immortal)\s+([123])$/);
  if (!match) return { rank: 'unranked', tier: null };
  return { rank: match[1], tier: Number(match[2]) };
}

export default {
  async fetch(request, env, ctx) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders() });
    }

    const url = new URL(request.url);

    if (url.pathname === '/health') {
      return jsonResponse({
        ok: true,
        service: 'hahastream-valorant-proxy',
        hasApiKey: Boolean(env.HENRIKDEV_API_KEY && env.HENRIKDEV_API_KEY.trim()),
      });
    }

    if (url.pathname !== '/valorant/mmr' || request.method !== 'GET') {
      return jsonResponse({ ok: false, error: 'Not found' }, 404);
    }

    const apiKey = String(env.HENRIKDEV_API_KEY || '').trim();
    if (!apiKey) {
      return jsonResponse(
        { ok: false, code: 'SERVER_NO_API_KEY', error: 'HENRIKDEV_API_KEY belum diset di Worker secret.' },
        500
      );
    }

    const name = String(url.searchParams.get('name') || '').trim();
    const tag = String(url.searchParams.get('tag') || '').trim().replace(/^#/, '');
    const rawRegion = String(url.searchParams.get('region') || 'ap').trim().toLowerCase();
    const region = VALID_REGIONS.has(rawRegion) ? rawRegion : 'ap';

    if (!name || !tag) {
      return jsonResponse({ ok: false, error: 'Query name dan tag wajib diisi.' }, 400);
    }

    // Normalize cache key so "Player#TAG" and "player#tag" share the same edge cache entry
    const cacheKeyUrl = new URL(request.url);
    cacheKeyUrl.search = new URLSearchParams({
      region,
      name: name.toLowerCase(),
      tag: tag.toLowerCase(),
    }).toString();
    const cacheKey = new Request(cacheKeyUrl.toString(), { method: 'GET' });
    const cache = caches.default;

    const cached = await cache.match(cacheKey);
    if (cached) {
      const data = await cached.json();
      return jsonResponse({ ...data, cached: true }, 200, {
        'Cache-Control': `public, max-age=${CACHE_TTL_SEC}`,
      });
    }

    const upstreamUrl = `https://api.henrikdev.xyz/valorant/v2/mmr/${region}/${encodeURIComponent(name)}/${encodeURIComponent(tag)}`;

    let upstream;
    try {
      upstream = await fetch(upstreamUrl, {
        headers: {
          Authorization: apiKey,
          Accept: 'application/json',
          'User-Agent': 'HAHASTREAM-Proxy/0.1',
        },
      });
    } catch (err) {
      return jsonResponse(
        { ok: false, error: `Gagal menghubungi HenrikDev API: ${err?.message || 'network error'}` },
        502
      );
    }

    if (upstream.status === 429) {
      const retryAfter = upstream.headers.get('retry-after') || '60';
      return jsonResponse(
        {
          ok: false,
          code: 'RATE_LIMITED',
          retryAfterSec: Number(retryAfter) || 60,
          error: `Server proxy sedang kena limit API. Coba lagi dalam ${retryAfter} detik.`,
        },
        429,
        { 'Retry-After': retryAfter }
      );
    }

    let raw;
    try {
      raw = await upstream.json();
    } catch {
      raw = null;
    }

    if (!upstream.ok || !raw?.data?.current_data) {
      const apiMsg = raw?.errors?.[0]?.message || raw?.message || `HTTP ${upstream.status}`;
      return jsonResponse(
        { ok: false, error: `Gagal ambil data Valorant: ${apiMsg}` },
        upstream.ok ? 502 : upstream.status
      );
    }

    const cur = raw.data.current_data;
    const parsed = parseValorantTier(cur.currenttierpatched);

    let wins;
    let losses;
    const seasons = raw.data.by_season;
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
      source: 'hahastream-proxy',
      fetchedAt: new Date().toISOString(),
      playerName: raw.data.name || name,
      playerTag: raw.data.tag ? `#${raw.data.tag}` : `#${tag}`,
      rawTier: cur.currenttierpatched || 'Unranked',
      rank: parsed.rank,
      tier: parsed.tier,
      rr: Math.max(0, Number(cur.ranking_in_tier) || 0),
      lastDelta: typeof cur.mmr_change_to_last_game === 'number' ? cur.mmr_change_to_last_game : 0,
      gamesNeeded: Math.max(0, Number(cur.games_needed_for_rating) || 0),
      wins,
      losses,
    };

    const cacheable = new Response(JSON.stringify(payload), {
      status: 200,
      headers: corsHeaders({
        'Cache-Control': `public, max-age=${CACHE_TTL_SEC}`,
      }),
    });
    ctx.waitUntil(cache.put(cacheKey, cacheable.clone()));

    return cacheable;
  },
};
