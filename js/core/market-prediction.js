import { SIGNALS } from '../config.js';

const WEIGHTS = {
  signalBalance: 0.3,
  trendBreadth: 0.25,
  returnTrend: 0.25,
  volumeParticipation: 0.1,
  rsiPressure: 0.1,
};

const BIAS_THRESHOLD = 0.25;
const DRIVER_THRESHOLD = 0.05;

function clamp(value, min = -1, max = 1) {
  return Math.min(max, Math.max(min, value));
}

function average(values) {
  if (values.length === 0) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function median(values) {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle];
}

function isObject(value) {
  return Boolean(value) && typeof value === 'object';
}

function numericValue(scrip, key, fallback = 0) {
  const value = isObject(scrip) ? scrip[key] : fallback;
  return Number.isFinite(value) ? value : fallback;
}

function metricValue(scrip, key) {
  return isObject(scrip) && isObject(scrip.metrics) ? numericValue(scrip.metrics, key, 0) : 0;
}

function insufficientResult() {
  return {
    bias: 'Insufficient Data',
    confidence: 0,
    drivers: [],
    score: 0,
    stats: null,
    explanation: 'Not enough analyzed scrips for a 30-day market explanation.',
  };
}

function overboughtPenalty(medianRsi) {
  if (medianRsi > 72) return -0.25;
  if (medianRsi > 68) return -0.1;
  return 0;
}

function strengthLabel(confidence) {
  if (confidence < 20) return 'weak';
  if (confidence < 50) return 'moderate';
  return 'strong';
}

function driverText(drivers) {
  return drivers.slice(0, 3)
    .map((driver) => driver.label.charAt(0).toLowerCase() + driver.label.slice(1))
    .join(', ');
}

function explanationText(bias, confidence, drivers, stats) {
  if (!stats || bias === 'Insufficient Data') {
    return 'Not enough analyzed scrips for a 30-day market explanation.';
  }

  if (drivers.length === 0) {
    return 'Signals are mixed, so the 30-day market signal is neutral for the next session.';
  }

  const lead = driverText(drivers);

  if (bias === 'Bullish') {
    return 'The 30-day market signal leans ' + strengthLabel(confidence) + ' bullish for the next session, with ' + lead + ' pointing higher.';
  }

  if (bias === 'Bearish') {
    return 'The 30-day market signal leans ' + strengthLabel(confidence) + ' bearish for the next session, with ' + lead + ' pointing lower.';
  }

  return 'The 30-day market signal is neutral for the next session, with ' + lead + ' pulling in opposite directions.';
}

export function predictNextSessionBias(annotated) {
  if (!Array.isArray(annotated)) return insufficientResult();

  const rows = annotated.filter(isObject);
  if (rows.length === 0) return insufficientResult();

  const total = rows.length;
  const buyCount = rows.filter((scrip) => scrip.signal === SIGNALS.BUY).length;
  const sellCount = rows.filter((scrip) => scrip.signal === SIGNALS.SELL).length;
  const aboveSmaCount = rows.filter((scrip) => numericValue(scrip, 'ltp') > numericValue(scrip, 'sma20')).length;
  const belowSmaCount = rows.filter((scrip) => numericValue(scrip, 'ltp') < numericValue(scrip, 'sma20')).length;

  const stats = {
    total,
    buyCount,
    sellCount,
    aboveSmaPct: (aboveSmaCount / total) * 100,
    avgReturnPct: average(rows.map((scrip) => metricValue(scrip, 'returnPct'))),
    avgVolumeSurge: average(rows.map((scrip) => metricValue(scrip, 'volumeSurge'))),
    medianRsi: median(rows.map((scrip) => numericValue(scrip, 'rsi14', 50))),
  };

  const signalBalance = (buyCount - sellCount) / total;
  const trendBreadth = (aboveSmaCount - belowSmaCount) / total;
  const returnTrend = clamp(stats.avgReturnPct / 10);
  const volumeParticipation = clamp(stats.avgVolumeSurge - 1);
  const rsiPressure = clamp((stats.medianRsi - 50) / 25);
  const penalty = overboughtPenalty(stats.medianRsi);

  const components = [
    {
      label: 'Buy/sell balance',
      weighted: WEIGHTS.signalBalance * signalBalance,
      detail: buyCount + ' buy / ' + sellCount + ' sell',
    },
    {
      label: 'Trend breadth',
      weighted: WEIGHTS.trendBreadth * trendBreadth,
      detail: aboveSmaCount + ' above / ' + belowSmaCount + ' below SMA20',
    },
    {
      label: '30D return',
      weighted: WEIGHTS.returnTrend * returnTrend,
      detail: stats.avgReturnPct.toFixed(1) + '% avg 30D return',
    },
    {
      label: 'Volume participation',
      weighted: WEIGHTS.volumeParticipation * volumeParticipation,
      detail: stats.avgVolumeSurge.toFixed(1) + 'x avg volume',
    },
    {
      label: 'RSI momentum',
      weighted: WEIGHTS.rsiPressure * rsiPressure,
      detail: 'Median RSI ' + stats.medianRsi.toFixed(0),
    },
  ];

  if (penalty < 0) {
    components.push({
      label: 'RSI overbought',
      weighted: penalty,
      detail: 'Median RSI ' + stats.medianRsi.toFixed(0),
    });
  }

  const score = clamp(components.reduce((sum, component) => sum + component.weighted, 0));
  const bias = score >= BIAS_THRESHOLD ? 'Bullish' : score <= -BIAS_THRESHOLD ? 'Bearish' : 'Neutral';
  const confidence = Math.round(Math.abs(score) * 100);
  const drivers = components
    .filter((component) => Math.abs(component.weighted) >= DRIVER_THRESHOLD)
    .sort((a, b) => Math.abs(b.weighted) - Math.abs(a.weighted))
    .map((component) => ({ label: component.label, detail: component.detail }));

  return {
    bias,
    confidence,
    drivers,
    score,
    stats,
    explanation: explanationText(bias, confidence, drivers, stats),
  };
}
