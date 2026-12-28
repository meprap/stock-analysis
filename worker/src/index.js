// Cloudflare Worker that proxies the official NEPSE live index feed with CORS.
// GitHub Pages cannot run a backend, so this small external function fetches the
// authenticated NEPSE endpoint and returns only the NEPSE Index row.

const NEPSE_AUTH_URL = 'https://www.nepalstock.com/api/authenticate/prove';
const NEPSE_INDEX_URL = 'https://www.nepalstock.com/api/nots/nepse-index';
const CACHE_TTL_SECONDS = 20;

const NEPSE_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:89.0) Gecko/20100101 Firefox/89.0',
  Accept: 'application/json, text/plain, */*',
  'Accept-Language': 'en-US,en;q=0.5',
  Referer: 'https://www.nepalstock.com/',
};

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
};

// Digit-sum lookup table extracted from NEPSE's token parser WASM module.
const TOKEN_DIGIT_TABLE = [
  5, 8, 4, 7, 9, 4, 6, 9, 5, 5,
  6, 5, 3, 5, 4, 4, 9, 6, 6, 8,
  8, 6, 8, 6, 5, 8, 4, 9, 5, 9,
  8, 5, 3, 4, 7, 7, 4, 7, 3, 9,
];

export function computeRemovalPositions(salt) {
  const value = Number(salt);
  const tens = Math.floor(value / 10) % 10;
  const ones = value % 10;
  const hundreds = Math.floor(value / 100) % 10;
  const sum1 = hundreds + tens;
  const sum = sum1 + ones;
  const lookup = TOKEN_DIGIT_TABLE[sum];

  return [
    lookup + 22,
    sum1 + lookup + 32,
    sum1 + lookup + 60,
    tens + lookup + 88,
    hundreds + lookup + 110,
  ];
}

export function stripToken(token, salt) {
  const remove = new Set(computeRemovalPositions(salt));
  let parsed = '';
  for (let index = 0; index < token.length; index += 1) {
    if (!remove.has(index)) parsed += token[index];
  }
  return parsed;
}

async function authenticate() {
  const response = await fetch(NEPSE_AUTH_URL, { headers: NEPSE_HEADERS });
  if (!response.ok) throw new Error('NEPSE authentication failed: HTTP ' + response.status);

  const payload = await response.json();
  const salts = ['salt1', 'salt2', 'salt3', 'salt4', 'salt5'].map((key) => Number(payload[key]));
  if (!payload.accessToken || salts.some((salt) => !Number.isFinite(salt))) {
    throw new Error('NEPSE authentication response was malformed');
  }

  // NEPSE inserts extra characters into the access token using positions derived from salt2.
  return stripToken(payload.accessToken, salts[1]);
}

async function fetchIndexRows(accessToken) {
  const response = await fetch(NEPSE_INDEX_URL, {
    headers: { ...NEPSE_HEADERS, Authorization: 'Salter ' + accessToken },
  });
  if (response.status === 401) return { status: 401, rows: null, empty: false };
  if (!response.ok) throw new Error('NEPSE index request failed: HTTP ' + response.status);

  const text = await response.text();
  if (!text.trim()) return { status: response.status, rows: null, empty: true };

  const rows = JSON.parse(text);
  if (!Array.isArray(rows)) throw new Error('NEPSE index response was not an array');
  return { status: response.status, rows, empty: false };
}

async function fetchLiveIndexRow() {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const accessToken = await authenticate();
    const result = await fetchIndexRows(accessToken);
    if (result.status === 401 || result.empty) continue;

    const row = result.rows.find(
      (item) => item && String(item.index || '').trim().toLowerCase() === 'nepse index'
    );
    if (!row) throw new Error('NEPSE Index row was missing from the response');
    return row;
  }

  throw new Error('NEPSE authentication was rejected twice');
}

function jsonResponse(payload, status, extraHeaders) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...CORS_HEADERS,
      ...(extraHeaders || {}),
    },
  });
}

function cacheApi() {
  if (typeof caches === 'undefined' || !caches || !caches.default) return null;
  return caches.default;
}

async function readCache(cacheKey) {
  const cache = cacheApi();
  if (!cache) return null;
  try {
    return (await cache.match(cacheKey)) || null;
  } catch {
    return null;
  }
}

async function writeCache(cacheKey, response) {
  const cache = cacheApi();
  if (!cache) return;
  try {
    await cache.put(cacheKey, response.clone());
  } catch {
    // Cache is an optimization; a failed write should not break the response.
  }
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return jsonResponse({ error: 'Method not allowed' }, 405, { Allow: 'GET, HEAD, OPTIONS' });
    }

    const url = new URL(request.url);
    if (url.pathname !== '/' && url.pathname !== '/nepse-index') {
      return jsonResponse({ error: 'Not found' }, 404);
    }

    const cacheKey = new Request(new URL('/', url.origin).toString(), { method: 'GET' });
    const cached = await readCache(cacheKey);
    if (cached) return cached;

    try {
      const row = await fetchLiveIndexRow();
      const response = jsonResponse([row], 200, {
        'Cache-Control': 'public, max-age=' + CACHE_TTL_SECONDS,
      });
      await writeCache(cacheKey, response);
      return response;
    } catch (error) {
      if (env && env.DEBUG) console.error('nepse-live-index error:', error && error.message);
      return jsonResponse({ error: 'Unable to fetch live NEPSE index' }, 502, {
        'Cache-Control': 'no-store',
      });
    }
  },
};
