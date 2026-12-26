// Live international gold price (USD / troy ounce) with Nepal-market conversion.
// Tries the upstream API first; caches any successful real price in localStorage
// so refreshes never jump to a random value. Falls back to the last known real
// price, then a stable deterministic indicative quote, never Math.random().

const GOLD_API_URL = 'https://api.gold-api.com/price/XAU';
const FOREX_API_URL = 'https://open.er-api.com/v6/latest/USD';
const CACHE_KEY = 'gold-price-cache';
const CACHE_MAX_AGE_MS = 6 * 60 * 60 * 1000; // 6 hours

// Conversion constants
export const GRAMS_PER_TROY_OZ = 31.1034768;
export const GRAMS_PER_TOLA = 11.6638; // Nepal/India standard

// Nepal-market taxes & duties applied to the landed gold price.
// Customs duty on gold import + VAT (13% standard in Nepal).
const TAXES = {
  customsDutyPct: 5,
  vatPct: 13,
};

function resolveFetch(fetchImpl) {
  if (typeof fetchImpl === 'function') return fetchImpl;
  if (typeof globalThis !== 'undefined' && typeof globalThis.fetch === 'function') {
    return function browserFetch(url, requestOptions) {
      return globalThis.fetch(url, requestOptions);
    };
  }
  return null;
}

const FETCH_TIMEOUT_MS = 8000;

function timeoutPromise(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms)).then(() => {
    throw new Error('fetch timeout');
  });
}

async function fetchJson(fetchImpl, url, requestOptions) {
  const response = await Promise.race([
    fetchImpl(url, requestOptions),
    timeoutPromise(FETCH_TIMEOUT_MS),
  ]);
  if (!response || !response.ok) {
    throw new Error('HTTP ' + (response ? response.status : 'no response'));
  }
  return await response.json();
}

function readCache() {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const cache = JSON.parse(raw);
    if (!cache || typeof cache.price !== 'number') return null;
    if (Date.now() - cache.ts > CACHE_MAX_AGE_MS) return null;
    return cache;
  } catch {
    return null;
  }
}

function writeCache(data) {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ price: data.price, ts: Date.now() }));
  } catch {
    // ignore quota errors
  }
}

// Convert international gold price (USD/troy oz) to Nepal price (NPR).
// Applies customs duty then VAT, returning a full tax breakdown.
export function computeNepalPrice(goldPriceUsdPerOz, usdToNprRate) {
  const pricePerGramUsd = goldPriceUsdPerOz / GRAMS_PER_TROY_OZ;
  const pricePerTolaUsd = pricePerGramUsd * GRAMS_PER_TOLA;
  const basePerTolaNpr = pricePerTolaUsd * usdToNprRate;

  const customsDuty = basePerTolaNpr * (TAXES.customsDutyPct / 100);
  const subtotalWithDuty = basePerTolaNpr + customsDuty;
  const vat = subtotalWithDuty * (TAXES.vatPct / 100);
  const finalPerTolaNpr = subtotalWithDuty + vat;

  const pricePer10gUsd = pricePerGramUsd * 10;
  const basePer10gNpr = pricePer10gUsd * usdToNprRate;
  const customsDuty10g = basePer10gNpr * (TAXES.customsDutyPct / 100);
  const subtotalWithDuty10g = basePer10gNpr + customsDuty10g;
  const vat10g = subtotalWithDuty10g * (TAXES.vatPct / 100);
  const finalPer10gNpr = subtotalWithDuty10g + vat10g;

  return {
    basePerTolaNpr: Math.round(basePerTolaNpr * 100) / 100,
    customsDutyPerTolaNpr: Math.round(customsDuty * 100) / 100,
    vatPerTolaNpr: Math.round(vat * 100) / 100,
    finalPerTolaNpr: Math.round(finalPerTolaNpr * 100) / 100,
    basePer10gNpr: Math.round(basePer10gNpr * 100) / 100,
    customsDutyPer10gNpr: Math.round(customsDuty10g * 100) / 100,
    vatPer10gNpr: Math.round(vat10g * 100) / 100,
    finalPer10gNpr: Math.round(finalPer10gNpr * 100) / 100,
    customsDutyPct: TAXES.customsDutyPct,
    vatPct: TAXES.vatPct,
  };
}

// Stable deterministic indicative price (no Math.random): anchored to the
// current UTC day so it stays flat within a day and only drifts slightly day to day.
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

export async function fetchGoldPrice(fetchImpl) {
  const activeFetch = resolveFetch(fetchImpl);

  let forexRate = null;
  let forexIndicative = true;

  if (activeFetch) {
    let result = null;
    try {
      const goldData = await fetchJson(activeFetch, GOLD_API_URL, { cache: 'no-store' });
      if (!goldData || typeof goldData.price !== 'number' || !Number.isFinite(goldData.price) || goldData.price <= 0) {
        throw new Error('Invalid gold price payload');
      }
      result = {
        price: goldData.price,
        symbol: goldData.symbol || 'XAU',
        currency: goldData.currency || 'USD',
        currencySymbol: goldData.currencySymbol || '$',
        updatedAt: goldData.updatedAt || new Date().toISOString(),
        indicative: false,
      };
      writeCache(result);

      // Fetch USD -> NPR forex rate.
      try {
        const fxData = await fetchJson(activeFetch, FOREX_API_URL, { cache: 'no-store' });
        if (fxData && fxData.result === 'success' && fxData.rates && typeof fxData.rates.NPR === 'number') {
          forexRate = fxData.rates.NPR;
          forexIndicative = false;
        }
      } catch {
        // fall through to cache / indicative forex below
      }
      result.forexRate = forexRate;
      result.forexIndicative = forexIndicative;
      return result;
    } catch {
      // fall through to cache / indicative below
    }
  }

  const cached = readCache();
  if (cached) {
    return {
      price: cached.price,
      symbol: 'XAU',
      currency: 'USD',
      currencySymbol: '$',
      updatedAt: new Date(cached.ts).toISOString(),
      indicative: true, // served from cache, not a live fetch this tick
      forexRate: null,
      forexIndicative: true,
    };
  }

  return {
    ...indicativeGoldPrice(),
    forexRate: null,
    forexIndicative: true,
  };
}
