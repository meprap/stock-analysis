// Official Nepal gold price from FENEGOSIDA's daily dashboard data.
// The browser talks to the same-origin dev-server proxy because FENEGOSIDA's
// API only permits CORS requests from https://fenegosida.org.

export const NEPAL_GOLD_API_PATH = '/api/nepal-gold';
export const NEPAL_GOLD_STATIC_PATH = 'data/nepal-gold.json';
export const NEPAL_GOLD_SOURCE = 'FENEGOSIDA';
export const NEPAL_GOLD_SOURCE_URL = 'https://fenegosida.org/';
export const INTERNATIONAL_GOLD_API_URL = 'https://api.gold-api.com/price/XAU';

const CACHE_KEY = 'nepal-gold-cache';
const CACHE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const INTERNATIONAL_CACHE_KEY = 'gold-price-cache';
const INTERNATIONAL_CACHE_MAX_AGE_MS = 6 * 60 * 60 * 1000;
const INTERNATIONAL_FETCH_TIMEOUT_MS = 8000;

function isPositiveFinite(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function optionalPositive(value) {
  return isPositiveFinite(value) ? value : null;
}

function nepalDateFromIso(isoString) {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kathmandu',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const byType = {};
  parts.forEach(function collect(part) {
    byType[part.type] = part.value;
  });
  if (!byType.year || !byType.month || !byType.day) return null;
  return byType.year + '-' + byType.month + '-' + byType.day;
}

function findFineGoldRow(rows, unit) {
  return rows.find(function matches(row) {
    return (
      row &&
      typeof row.rateType === 'string' &&
      row.rateType.includes('छापावाल') &&
      row.rateType.includes(unit)
    );
  });
}

export function buildNepalGoldSnapshot(payload, fetchedAt) {
  if (!Array.isArray(payload)) return null;

  const tolaRow = findFineGoldRow(payload, 'तोला');
  const tenGramRow = findFineGoldRow(payload, 'ग्राम');
  if (!tolaRow || !tenGramRow) return null;

  const perTola = tolaRow.todayBaseRatePerGram;
  const per10g = tenGramRow.todayBaseRatePerGram;
  if (!isPositiveFinite(perTola) || !isPositiveFinite(per10g)) return null;

  const publishedAt = typeof tolaRow.todayDate === 'string' ? tolaRow.todayDate : null;
  if (!publishedAt) return null;
  const rateDate = nepalDateFromIso(publishedAt);
  if (!rateDate) return null;

  return {
    source: NEPAL_GOLD_SOURCE,
    sourceUrl: NEPAL_GOLD_SOURCE_URL,
    publishedAt,
    rateDate,
    perTola,
    previousPerTola: optionalPositive(tolaRow.yestardayBaseRatePerGram),
    per10g,
    previousPer10g: optionalPositive(tenGramRow.yestardayBaseRatePerGram),
    fetchedAt: typeof fetchedAt === 'string' ? fetchedAt : new Date().toISOString(),
  };
}

function readCache() {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const cached = JSON.parse(raw);
    if (!cached || typeof cached !== 'object') return null;
    if (!isPositiveFinite(cached.perTola) || !isPositiveFinite(cached.per10g)) return null;
    if (typeof cached.publishedAt !== 'string' || typeof cached.rateDate !== 'string') return null;
    const fetchedMs = Date.parse(cached.fetchedAt);
    if (!Number.isFinite(fetchedMs) || Date.now() - fetchedMs > CACHE_MAX_AGE_MS) return null;
    return { ...cached, source: NEPAL_GOLD_SOURCE, sourceUrl: NEPAL_GOLD_SOURCE_URL };
  } catch {
    return null;
  }
}

function writeCache(snapshot) {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore storage quota/privacy errors
  }
}

export async function fetchNepalGoldPrice(fetchImpl) {
  const activeFetch =
    typeof fetchImpl === 'function'
      ? fetchImpl
      : typeof globalThis.fetch === 'function'
        ? globalThis.fetch.bind(globalThis)
        : null;

  if (activeFetch) {
    // Try the dev-server proxy first, then the static JSON file (GitHub Pages).
    let snapshot = null;
    let lastError = null;

    // Endpoint 1: dev-server proxy
    try {
      console.error('[gold] trying endpoint 1: ' + NEPAL_GOLD_API_PATH);
      snapshot = await fetchGoldFromUrl(activeFetch, NEPAL_GOLD_API_PATH + '?t=' + Date.now());
      if (snapshot) return snapshot;
    } catch (err) {
      lastError = err;
      console.error('[gold] fetch failed for /api/nepal-gold: ' + err.message);
    }

    // Endpoint 2: static JSON file (GitHub Pages)
    try {
      console.error('[gold] trying endpoint 2: ' + NEPAL_GOLD_STATIC_PATH);
      snapshot = await fetchGoldFromUrl(activeFetch, NEPAL_GOLD_STATIC_PATH + '?t=' + Date.now());
      if (snapshot) return snapshot;
    } catch (err) {
      lastError = err;
      console.error('[gold] fetch failed for ' + NEPAL_GOLD_STATIC_PATH + ': ' + err.message);
    }

    console.error('[gold] all endpoints failed, last error: ' + lastError.message);
  }

  const cached = readCache();
  if (cached) return { ...cached, stale: true };
  return null;
}

async function fetchGoldFromUrl(fetchImpl, url) {
  const response = await fetchImpl(url, {
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  });
  if (!response || !response.ok) {
    throw new Error('Nepal gold request failed with HTTP ' + (response ? response.status : 'no response'));
  }
  const payload = await response.json();
  const snapshot = buildNepalGoldSnapshot(payload);
  if (!snapshot) throw new Error('Invalid FENEGOSIDA gold payload');
  writeCache(snapshot);
  return snapshot;
}

// Stable deterministic indicative international price (no Math.random):
// anchored to the current UTC day, used only as an international fallback.
export function indicativeGoldPrice() {
  const dayKey = Math.floor(Date.now() / 86400000);
  const base = 3637 + Math.sin(dayKey / 7) * 12;
  return {
    price: Math.round(base * 100) / 100,
    symbol: 'XAU',
    currency: 'USD',
    currencySymbol: '$',
    updatedAt: new Date().toISOString(),
    indicative: true,
  };
}

function readInternationalCache() {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(INTERNATIONAL_CACHE_KEY);
    if (!raw) return null;
    const cache = JSON.parse(raw);
    if (!cache || typeof cache.price !== 'number' || !Number.isFinite(cache.price) || cache.price <= 0) {
      return null;
    }
    if (typeof cache.ts !== 'number' || !Number.isFinite(cache.ts)) return null;
    if (Date.now() - cache.ts > INTERNATIONAL_CACHE_MAX_AGE_MS) return null;
    return cache;
  } catch {
    return null;
  }
}

function writeInternationalCache(data) {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(INTERNATIONAL_CACHE_KEY, JSON.stringify({ price: data.price, ts: Date.now() }));
  } catch {
    // ignore quota/privacy errors
  }
}

export async function fetchInternationalGoldPrice(fetchImpl) {
  const activeFetch =
    typeof fetchImpl === 'function'
      ? fetchImpl
      : typeof globalThis.fetch === 'function'
        ? globalThis.fetch.bind(globalThis)
        : null;

  if (activeFetch) {
    try {
      const options = { cache: 'no-store', headers: { Accept: 'application/json' } };
      if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
        options.signal = AbortSignal.timeout(INTERNATIONAL_FETCH_TIMEOUT_MS);
      }
      const response = await activeFetch(INTERNATIONAL_GOLD_API_URL, options);
      if (!response || !response.ok) {
        throw new Error('International gold request failed with HTTP ' + (response ? response.status : 'no response'));
      }
      const payload = await response.json();
      if (
        !payload ||
        typeof payload.price !== 'number' ||
        !Number.isFinite(payload.price) ||
        payload.price <= 0
      ) {
        throw new Error('Invalid international gold payload');
      }
      const cached = readInternationalCache();
      const result = {
        price: payload.price,
        symbol: payload.symbol || 'XAU',
        currency: payload.currency || 'USD',
        currencySymbol: payload.currencySymbol || '$',
        updatedAt: payload.updatedAt || new Date().toISOString(),
        indicative: false,
        previousPrice: cached ? cached.price : null,
      };
      writeInternationalCache(result);
      return result;
    } catch {
      // fall through to cache / deterministic indicative fallback
    }
  }

  const cached = readInternationalCache();
  if (cached) {
    return {
      price: cached.price,
      symbol: 'XAU',
      currency: 'USD',
      currencySymbol: '$',
      updatedAt: new Date(cached.ts).toISOString(),
      indicative: true,
      previousPrice: null,
    };
  }

  return { ...indicativeGoldPrice(), previousPrice: null };
}
