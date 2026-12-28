import {
  DATA_ENDPOINT,
  SECTORS,
  LIVE_DATA,
  YONEPSE_SECURITIES_ENDPOINT,
  YONEPSE_LTP_MANIFEST_ENDPOINT,
  YONEPSE_LTP_MONTHLY_BASE,
  YONEPSE_INDICES_ENDPOINT,
  NEPSE_INDEX_PROXY_URL,
} from '../config.js';

const HISTORY_DAYS = 30;
const SMA_WINDOW = 20;
const RSI_PERIOD = 14;
const PRICE_STEP = 10;

const REQUIRED_FIELDS = [
  'symbol',
  'companyName',
  'sector',
  'ltp',
  'prevClose',
  'high30d',
  'low30d',
  'price30dAgo',
  'avgVolume30d',
  'todayVolume',
  'rsi14',
  'sma20',
  'history30d',
];

const PROFILES = {
  bullish: { drift: 0.0033, noise: 0.014, surge: 'surge' },
  spiked: {
    drift: 0,
    noise: 0.0025,
    spikeDays: 6,
    spikeDrift: 0.006,
    spikeNoise: 0.0018,
    surge: 'cool',
  },
  downtrend: { drift: -0.004, noise: 0.004, surge: 'cool' },
  range: { drift: 0, noise: 0.003, surge: 'cool' },
};

const SCRIP_SPECS = [
  { symbol: 'NABIL', companyName: 'Nabil Bank Limited', sector: 'Commercial Banks', basePrice: 680, baseVolume: 220000, seed: 704, profile: 'bullish' },
  { symbol: 'NTC', companyName: 'Nepal Telecom', sector: 'Manufacturing', basePrice: 390, baseVolume: 180000, seed: 0, profile: 'spiked' },
  { symbol: 'UPPER', companyName: 'Upper Himalayan Power Partners Limited', sector: 'Hydropower', basePrice: 720, baseVolume: 90000, seed: 1116, profile: 'bullish' },
  { symbol: 'SHIVM', companyName: 'Shivam Cements Limited', sector: 'Manufacturing', basePrice: 148, baseVolume: 140000, seed: 1410, profile: 'bullish' },
  { symbol: 'NRIC', companyName: 'NRIC Life Insurance Limited', sector: 'Life Insurance', basePrice: 320, baseVolume: 65000, seed: 1, profile: 'range' },
  { symbol: 'CIT', companyName: 'CIT Bank Limited', sector: 'Commercial Banks', basePrice: 250, baseVolume: 95000, seed: 2, profile: 'range' },
  { symbol: 'GBIME', companyName: 'Global IME Life Insurance Limited', sector: 'Microfinance', basePrice: 210, baseVolume: 70000, seed: 3, profile: 'downtrend' },
  { symbol: 'CHCL', companyName: 'Chilime Hydropower Limited', sector: 'Hydropower', basePrice: 950, baseVolume: 45000, seed: 1415, profile: 'bullish' },
  { symbol: 'HDL', companyName: 'Himalayan Distillery Limited', sector: 'Manufacturing', basePrice: 720, baseVolume: 35000, seed: 4, profile: 'range' },
  { symbol: 'NLIC', companyName: 'Nepal Life Insurance Limited', sector: 'Life Insurance', basePrice: 450, baseVolume: 110000, seed: 5, profile: 'range' },
  { symbol: 'CBBL', companyName: 'CBBL Bank Limited', sector: 'Commercial Banks', basePrice: 310, baseVolume: 85000, seed: 6, profile: 'downtrend' },
  { symbol: 'UNL', companyName: 'United Life Insurance Limited', sector: 'Life Insurance', basePrice: 490, baseVolume: 48000, seed: 9, profile: 'range' },
  { symbol: 'BPCL', companyName: 'Butwal Power Company Limited', sector: 'Hydropower', basePrice: 190, baseVolume: 80000, seed: 10, profile: 'range' },
  { symbol: 'SANIMA', companyName: 'Sanima Bank Limited', sector: 'Commercial Banks', basePrice: 350, baseVolume: 120000, seed: 11, profile: 'range' },
  { symbol: 'API', companyName: 'API Power Ventures Limited', sector: 'Hydropower', basePrice: 165, baseVolume: 60000, seed: 14, profile: 'range' },
  { symbol: 'SCB', companyName: 'Sunrise Bank Limited', sector: 'Commercial Banks', basePrice: 225, baseVolume: 160000, seed: 1695, profile: 'bullish' },
  { symbol: 'EBL', companyName: 'Everest Bank Limited', sector: 'Commercial Banks', basePrice: 175, baseVolume: 145000, seed: 2792, profile: 'bullish' },
  { symbol: 'NICA', companyName: 'NIC Asia Capital Limited', sector: 'Investment', basePrice: 260, baseVolume: 32000, seed: 12, profile: 'range' },
  { symbol: 'SHPC', companyName: 'Sancho Hybrid Power Company Limited', sector: 'Hydropower', basePrice: 285, baseVolume: 55000, seed: 16, profile: 'range' },
  { symbol: 'NIL', companyName: 'Nepal Insurance Limited', sector: 'Life Insurance', basePrice: 510, baseVolume: 41000, seed: 17, profile: 'range' },
  { symbol: 'IGI', companyName: 'IGI Life Insurance Limited', sector: 'Life Insurance', basePrice: 540, baseVolume: 58000, seed: 18, profile: 'range' },
  { symbol: 'DDBL', companyName: 'Development Bank Limited', sector: 'Commercial Banks', basePrice: 230, baseVolume: 62000, seed: 7, profile: 'downtrend' },
  { symbol: 'FOWAD', companyName: 'Forward Ventures Limited', sector: 'Investment', basePrice: 275, baseVolume: 43000, seed: 8, profile: 'downtrend' },
  { symbol: 'NIFRA', companyName: 'Nifra Chaudhary Group Limited', sector: 'Life Insurance', basePrice: 295, baseVolume: 50000, seed: 20, profile: 'range' },
  { symbol: 'HRL', companyName: 'Himalaya Rural Limited', sector: 'Microfinance', basePrice: 410, baseVolume: 37000, seed: 21, profile: 'range' },
];

function mulberry32(a) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function roundPrice(value) {
  return Math.round(value * PRICE_STEP) / PRICE_STEP;
}

function formatDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function datesEndingToday() {
  const now = new Date();
  const dates = [];
  for (let offset = HISTORY_DAYS - 1; offset >= 0; offset -= 1) {
    dates.push(formatDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset)));
  }
  return dates;
}

function generateCloses(basePrice, rand, profileName) {
  const profile = PROFILES[profileName];
  const closes = [roundPrice(basePrice)];
  let price = basePrice;
  for (let day = 1; day < HISTORY_DAYS; day += 1) {
    const inSpike = profileName === 'spiked' && day >= HISTORY_DAYS - profile.spikeDays;
    const drift = inSpike ? profile.spikeDrift : profile.drift;
    const noise = inSpike ? profile.spikeNoise : profile.noise;
    const ret = drift + (rand() - 0.5) * noise;
    price *= 1 + ret;
    if (price < 1) price = 1;
    closes.push(roundPrice(price));
  }
  return closes;
}

function computeRsi(closes) {
  let gains = 0;
  let losses = 0;
  for (let i = 1; i <= RSI_PERIOD; i += 1) {
    const change = closes[i] - closes[i - 1];
    if (change >= 0) gains += change;
    else losses -= change;
  }

  let avgGain = gains / RSI_PERIOD;
  let avgLoss = losses / RSI_PERIOD;

  for (let i = RSI_PERIOD + 1; i < closes.length; i += 1) {
    const change = closes[i] - closes[i - 1];
    const gain = change > 0 ? change : 0;
    const loss = change < 0 ? -change : 0;
    avgGain = (avgGain * (RSI_PERIOD - 1) + gain) / RSI_PERIOD;
    avgLoss = (avgLoss * (RSI_PERIOD - 1) + loss) / RSI_PERIOD;
  }

  if (avgGain === 0 && avgLoss === 0) return 50;
  if (avgLoss === 0) return 100;
  return Math.round((100 - 100 / (1 + avgGain / avgLoss)) * 100) / 100;
}

function generateVolumes(baseVolume, rand, surgeMode) {
  let volume = baseVolume;
  const arr = [];
  for (let i = 0; i < HISTORY_DAYS; i += 1) {
    volume = Math.max(1000, Math.round(volume * (1 + (rand() - 0.5) * 0.22)));
    arr.push(volume);
  }

  const avg = Math.max(1000, Math.round(arr.reduce((sum, value) => sum + value, 0) / arr.length));
  if (surgeMode === 'surge') {
    const surge = 1.15 + rand() * 0.55;
    return { avgVolume30d: avg, todayVolume: Math.max(1000, Math.round(avg * surge)) };
  }

  const fade = 0.35 + rand() * 0.45;
  return { avgVolume30d: avg, todayVolume: Math.max(1000, Math.round(avg * fade)) };
}

function generateScrip(spec, dates) {
  const profile = PROFILES[spec.profile];
  const rand = mulberry32(spec.seed);
  const volumeRand = mulberry32(spec.seed + 1234567);
  const closes = generateCloses(spec.basePrice, rand, spec.profile);
  const last20 = closes.slice(-SMA_WINDOW);
  const sma = Math.round((last20.reduce((sum, value) => sum + value, 0) / last20.length) * 100) / 100;
  const volumes = generateVolumes(spec.baseVolume, volumeRand, profile.surge);

  return {
    symbol: spec.symbol,
    companyName: spec.companyName,
    sector: spec.sector,
    ltp: closes[29],
    prevClose: closes[28],
    high30d: Math.max(...closes),
    low30d: Math.min(...closes),
    price30dAgo: closes[0],
    avgVolume30d: volumes.avgVolume30d,
    todayVolume: volumes.todayVolume,
    rsi14: computeRsi(closes),
    sma20: sma,
    history30d: closes.map((close, index) => ({ date: dates[index], close })),
  };
}

function isValidScripShape(scrip) {
  return Boolean(scrip) && REQUIRED_FIELDS.every((field) => field in scrip);
}

function toFiniteNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function normalizeSymbol(value) {
  if (typeof value !== 'string' && typeof value !== 'number') return '';
  return String(value).trim().toUpperCase();
}

function cleanText(value) {
  if (typeof value !== 'string') return '';
  return value.trim();
}

function roundTwo(value) {
  return Math.round(value * 100) / 100;
}

function firstPositive(values) {
  for (let i = 0; i < values.length; i += 1) {
    const value = toFiniteNumber(values[i]);
    if (value !== null && value > 0) return value;
  }
  return null;
}

function meanNumber(values) {
  if (!values.length) return null;
  let sum = 0;
  for (let i = 0; i < values.length; i += 1) sum += values[i];
  return sum / values.length;
}

function maxNumber(values) {
  if (!values.length) return null;
  let max = values[0];
  for (let i = 1; i < values.length; i += 1) if (values[i] > max) max = values[i];
  return max;
}

function minNumber(values) {
  if (!values.length) return null;
  let min = values[0];
  for (let i = 1; i < values.length; i += 1) if (values[i] < min) min = values[i];
  return min;
}

function isMonth(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}$/.test(value);
}

function subtractMonth(month, offset) {
  const year = Number(month.slice(0, 4));
  const monthNumber = Number(month.slice(5, 7));
  const date = new Date(Date.UTC(year, monthNumber - 1 - offset, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

function chooseLtpMonths(manifest, requested) {
  const max = Math.max(1, Math.min(Number(requested) || LIVE_DATA.ltpMonthsToFetch, LIVE_DATA.maxLtpMonths));
  const seen = Object.create(null);
  const months = [];

  function addMonth(value) {
    if (!isMonth(value) || seen[value]) return;
    seen[value] = true;
    months.push(value);
  }

  if (manifest && Array.isArray(manifest.availableMonths)) {
    manifest.availableMonths.forEach(addMonth);
  }

  const latestMonth = cleanText(manifest && manifest.latestDate).slice(0, 7);
  addMonth(latestMonth);

  if (months.length < max) {
    const base = latestMonth || months[0];
    if (isMonth(base)) {
      for (let offset = 0; months.length < max && offset < max * 4; offset += 1) {
        addMonth(subtractMonth(base, offset));
      }
    }
  }

  return months.sort().reverse().slice(0, max);
}

async function fetchJson(fetchImpl, url, requestOptions) {
  const attempts = Math.max(1, LIVE_DATA.retryAttempts);
  let lastError = null;

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const response = await fetchImpl(url, requestOptions);
      if (!response || !response.ok) {
        throw new Error(`HTTP ${response ? response.status : 'no response'}`);
      }
      return await response.json();
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError || new Error(`Failed to load ${url}`);
}

function buildHistories(ltpMonths, minHistoryRows) {
  const bySymbol = new Map();

  if (!Array.isArray(ltpMonths)) return bySymbol;

  ltpMonths.forEach(function addMonthRows(monthPayload) {
    if (!monthPayload || typeof monthPayload !== 'object' || !monthPayload.series || typeof monthPayload.series !== 'object') return;

    const dates = Array.isArray(monthPayload.dates) ? monthPayload.dates : [];
    const columns = Array.isArray(monthPayload.columns) ? monthPayload.columns : ['dateIndex', 'ltp', 'volume', 'turnover', 'trades'];
    const dateIndexColumn = Math.max(0, columns.indexOf('dateIndex'));
    const ltpColumn = Math.max(1, columns.indexOf('ltp'));
    const volumeColumn = Math.max(2, columns.indexOf('volume'));

    Object.keys(monthPayload.series).forEach(function addSymbolRows(symbol) {
      const normalizedSymbol = normalizeSymbol(symbol);
      const rows = monthPayload.series[symbol];
      if (!normalizedSymbol || !Array.isArray(rows)) return;

      if (!bySymbol.has(normalizedSymbol)) bySymbol.set(normalizedSymbol, new Map());
      const store = bySymbol.get(normalizedSymbol);

      rows.forEach(function addRow(row) {
        if (!Array.isArray(row)) return;
        const dateIndex = Number(row[dateIndexColumn]);
        if (!Number.isInteger(dateIndex) || dateIndex < 0 || dateIndex >= dates.length) return;

        const date = cleanText(dates[dateIndex]);
        const close = toFiniteNumber(row[ltpColumn]);
        const volume = toFiniteNumber(row[volumeColumn]);
        if (!date || close === null || close <= 0) return;

        store.set(date, {
          date,
          close,
          volume: volume !== null && volume > 0 ? Math.round(volume) : 0,
        });
      });
    });
  });

  const histories = new Map();
  bySymbol.forEach(function finalizeSymbol(store, symbol) {
    const rows = Array.from(store.values()).sort(function compareDates(a, b) {
      if (a.date < b.date) return -1;
      if (a.date > b.date) return 1;
      return 0;
    });
    histories.set(symbol, rows.slice(Math.max(0, rows.length - minHistoryRows)));
  });

  return histories;
}

function securityCompanyName(security) {
  if (!security || typeof security !== 'object') return '';
  return cleanText(security.companyName) || cleanText(security.securityName) || cleanText(security.name);
}

function buildLiveRecord(quote, security, history, options) {
  const minHistoryRows = Math.max(1, Number(options && options.minHistoryRows) || LIVE_DATA.minHistoryRows);
  if (!quote || typeof quote !== 'object') return null;

  const symbol = normalizeSymbol(quote.symbol);
  if (!symbol || !Array.isArray(history) || history.length < minHistoryRows) return null;

  const rows = history.slice(-minHistoryRows);
  const closes = rows.map(function getClose(row) {
    return row.close;
  });
  const volumes = rows.map(function getVolume(row) {
    return row.volume;
  });

  const ltp = firstPositive([quote.ltp, closes[closes.length - 1]]);
  const prevClose = firstPositive([quote.previous_close, closes.length > 1 ? closes[closes.length - 2] : ltp]);
  if (ltp === null || prevClose === null) return null;

  const quoteVolume = toFiniteNumber(quote.volume);
  if (quoteVolume !== null && quoteVolume > 0) {
    volumes[volumes.length - 1] = Math.round(quoteVolume);
  }

  const avgVolume30d = meanNumber(volumes);
  const todayVolume = quoteVolume !== null && quoteVolume > 0 ? Math.round(quoteVolume) : rows[rows.length - 1].volume;
  const high30d = maxNumber(closes);
  const low30d = minNumber(closes);
  const sma20 = meanNumber(closes.slice(-SMA_WINDOW));

  if (avgVolume30d === null || avgVolume30d <= 0 || high30d === null || low30d === null || sma20 === null) return null;
  if (todayVolume === null || todayVolume === undefined || !(todayVolume > 0)) return null;

  return {
    symbol,
    companyName: securityCompanyName(security) || cleanText(quote.name) || symbol,
    sector: cleanText(security && security.sectorName) || LIVE_DATA.defaultSector,
    ltp: roundTwo(ltp),
    prevClose: roundTwo(prevClose),
    high30d: roundTwo(high30d),
    low30d: roundTwo(low30d),
    price30dAgo: roundTwo(closes[0]),
    avgVolume30d: roundTwo(avgVolume30d),
    todayVolume: Math.round(todayVolume),
    rsi14: computeRsi(closes),
    sma20: roundTwo(sma20),
    history30d: rows.map(function toHistoryPoint(row) {
      return { date: row.date, close: row.close };
    }),
  };
}

export function buildLiveDatasetFromPayload(payload, options) {
  const quoteRows = payload && Array.isArray(payload.quoteRows) ? payload.quoteRows : [];
  const securityRows = payload && Array.isArray(payload.securityRows) ? payload.securityRows : [];
  const ltpMonths = payload && Array.isArray(payload.ltpMonths) ? payload.ltpMonths : [];

  if (!quoteRows.length) return [];

  const securityBySymbol = new Map();
  securityRows.forEach(function indexSecurity(row) {
    if (!row || typeof row !== 'object') return;
    const symbol = normalizeSymbol(row.symbol);
    if (symbol) securityBySymbol.set(symbol, row);
  });

  const histories = buildHistories(ltpMonths, Math.max(1, Number(options && options.minHistoryRows) || LIVE_DATA.minHistoryRows));
  const records = [];

  quoteRows.forEach(function addRecord(quote) {
    const symbol = normalizeSymbol(quote && quote.symbol);
    if (!symbol) return;

    const record = buildLiveRecord(quote, securityBySymbol.get(symbol), histories.get(symbol), options);
    if (record) records.push(record);
  });

  return records;
}

export function buildDataset() {
  const dates = datesEndingToday();
  return SCRIP_SPECS.map((spec) => {
    if (!SECTORS.includes(spec.sector)) {
      throw new RangeError(`Unknown sector for ${spec.symbol}`);
    }
    return generateScrip(spec, dates);
  });
}

function resolveFetch(fetchImpl) {
  if (typeof fetchImpl === 'function') return fetchImpl;

  if (
    typeof globalThis !== 'undefined' &&
    typeof globalThis.fetch === 'function' &&
    typeof globalThis.location !== 'undefined'
  ) {
    return function browserFetch(url, requestOptions) {
      return globalThis.fetch(url, requestOptions);
    };
  }

  return null;
}

export async function fetchNepseData(fetchImpl, options) {
  if (!DATA_ENDPOINT) return buildDataset();

  const activeFetch = resolveFetch(fetchImpl);
  if (!activeFetch) return buildDataset();

  try {
    const quoteRows = await fetchJson(activeFetch, DATA_ENDPOINT);
    if (!Array.isArray(quoteRows) || !quoteRows.length) {
      throw new Error('Invalid quote payload');
    }

    const securitiesPayload = await fetchJson(activeFetch, YONEPSE_SECURITIES_ENDPOINT);
    if (!Array.isArray(securitiesPayload)) {
      throw new Error('Invalid securities payload');
    }

    const manifest = await fetchJson(activeFetch, YONEPSE_LTP_MANIFEST_ENDPOINT);
    if (!manifest || typeof manifest !== 'object') {
      throw new Error('Invalid LTP manifest payload');
    }

    const months = chooseLtpMonths(
      manifest,
      options && options.ltpMonthsToFetch ? options.ltpMonthsToFetch : LIVE_DATA.ltpMonthsToFetch
    );
    const ltpMonths = [];

    for (let i = 0; i < months.length; i += 1) {
      try {
        const monthPayload = await fetchJson(activeFetch, `${YONEPSE_LTP_MONTHLY_BASE}/${months[i]}.json`);
        if (monthPayload && monthPayload.series) {
          ltpMonths.push(monthPayload);
        }
      } catch (error) {
        if (!ltpMonths.length) throw error;
        break;
      }
    }

    const dataset = buildLiveDatasetFromPayload(
      { quoteRows, securityRows: securitiesPayload, ltpMonths },
      options
    );
    const minLiveScrips =
      options && options.minLiveScrips ? options.minLiveScrips : LIVE_DATA.minScrips;

    if (dataset.length < minLiveScrips) {
      throw new Error(`Only ${dataset.length} live scrips normalized`);
    }

    return dataset;
  } catch (error) {
    return buildDataset();
  }
}

const INDEX_TARGET = 'nepse index';

function indexRowMatches(row) {
  if (!row || typeof row !== 'object') return false;
  return cleanText(row.index).toLowerCase() === INDEX_TARGET;
}

function normalizeIndexRow(row) {
  const currentValue = toFiniteNumber(row.currentValue);
  const value = currentValue !== null ? currentValue : toFiniteNumber(row.close);
  if (value === null || value <= 0) return null;

  return {
    index: cleanText(row.index) || 'NEPSE Index',
    value,
    change: toFiniteNumber(row.change),
    perChange: toFiniteNumber(row.perChange),
    high: toFiniteNumber(row.high),
    low: toFiniteNumber(row.low),
    previousClose: toFiniteNumber(row.previousClose),
    fiftyTwoWeekHigh: toFiniteNumber(row.fiftyTwoWeekHigh),
    fiftyTwoWeekLow: toFiniteNumber(row.fiftyTwoWeekLow),
    generatedTime: cleanText(row.generatedTime) || null,
  };
}

export function buildIndexSnapshotFromPayload(payload) {
  let rows = [];
  if (Array.isArray(payload)) {
    rows = payload;
  } else if (payload && Array.isArray(payload.data)) {
    rows = payload.data;
  } else if (payload && Array.isArray(payload.rows)) {
    rows = payload.rows;
  }

  for (let i = 0; i < rows.length; i += 1) {
    if (!indexRowMatches(rows[i])) continue;
    return normalizeIndexRow(rows[i]);
  }

  return null;
}

function withCacheBuster(url) {
  return url + (url.indexOf('?') === -1 ? '?' : '&') + 't=' + Date.now();
}

export async function fetchNepseIndex(fetchImpl, options) {
  const activeFetch = resolveFetch(fetchImpl);
  if (!activeFetch) return null;

  const configuredProxy = options && typeof options.proxyUrl === 'string'
    ? options.proxyUrl
    : NEPSE_INDEX_PROXY_URL;
  const sources = [];
  if (configuredProxy) sources.push(configuredProxy);
  sources.push(YONEPSE_INDICES_ENDPOINT);

  for (let i = 0; i < sources.length; i += 1) {
    try {
      const cacheBustedUrl = withCacheBuster(sources[i]);
      const rows = await fetchJson(activeFetch, cacheBustedUrl, { cache: 'no-store' });
      const snapshot = buildIndexSnapshotFromPayload(rows);
      if (snapshot) return snapshot;
    } catch (error) {
      // Try the next source; the UI handles null after all sources fail.
    }
  }

  return null;
}
