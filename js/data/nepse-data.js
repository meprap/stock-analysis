import { DATA_ENDPOINT, SECTORS } from '../config.js';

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

export function buildDataset() {
  const dates = datesEndingToday();
  return SCRIP_SPECS.map((spec) => {
    if (!SECTORS.includes(spec.sector)) {
      throw new RangeError(`Unknown sector for ${spec.symbol}`);
    }
    return generateScrip(spec, dates);
  });
}

export async function fetchNepseData() {
  if (!DATA_ENDPOINT) return buildDataset();

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetch(DATA_ENDPOINT);
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const payload = await response.json();
      if (!Array.isArray(payload) || payload.length !== SCRIP_SPECS.length || !payload.every(isValidScripShape)) {
        throw new Error('Invalid dataset shape');
      }
      return payload;
    } catch (error) {
      if (attempt === 1) {
        return buildDataset();
      }
    }
  }

  return buildDataset();
}
