// Central configuration — single source of truth for sectors, signals,
// thresholds, fee assumptions and momentum weights.

export const SECTORS = [
  'Commercial Banks',
  'Hydropower',
  'Microfinance',
  'Life Insurance',
  'Manufacturing',
  'Investment',
];

export const SIGNALS = { BUY: 'BUY', SELL: 'SELL', HOLD: 'HOLD' };

export const THRESHOLDS = {
  returnMin: 3,
  rsiBuyLow: 45,
  rsiBuyHigh: 68,
  rsiOverbought: 72,
  nearHigh: 0.98,
  weakReturnMax: -5,
};

export const FEES = {
  brokerPct: 0.0036,
  sebonPct: 0.00015,
  dpCharge: 25,
  cgtShort: 0.075,
  cgtLong: 0.05,
  longTermDays: 365,
};

export const MOMENTUM = {
  ret: 0.45,
  surge: 0.3,
  sma: 0.25,
  retSpan: [-15, 40],
  smaSpan: [-10, 15],
  surgeCap: 3,
};

export const TOP_N = 10;

export const YONEPSE_BASE = 'https://raw.githubusercontent.com/Shubhamnpk/yonepse/main';
export const YONEPSE_QUOTES_ENDPOINT = `${YONEPSE_BASE}/data/nepse_data.json`;
export const YONEPSE_SECURITIES_ENDPOINT = `${YONEPSE_BASE}/data/other/securities.json`;
export const YONEPSE_LTP_MANIFEST_ENDPOINT = `${YONEPSE_BASE}/data/ltp/manifest.json`;
export const YONEPSE_LTP_MONTHLY_BASE = `${YONEPSE_BASE}/data/ltp/monthly`;
export const YONEPSE_INDICES_ENDPOINT = `${YONEPSE_BASE}/data/market/indices.json`;

// Cloudflare Worker proxy for the live NEPSE index feed. When empty, the app
// falls back to the hourly yonepse snapshot in YONEPSE_INDICES_ENDPOINT.
export const NEPSE_INDEX_PROXY_URL = 'https://nepse-live-index.uttermost-scourge.workers.dev/';

export const DATA_ENDPOINT = YONEPSE_QUOTES_ENDPOINT;

export const LIVE_DATA = {
  minScrips: 25,
  minHistoryRows: 30,
  ltpMonthsToFetch: 3,
  maxLtpMonths: 12,
  retryAttempts: 2,
  defaultSector: 'Other',
  indexPollMs: 30000,
};
