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

export const DATA_ENDPOINT = null;
