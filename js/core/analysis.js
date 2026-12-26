// Pure signal engine: metrics, BUY/SELL/HOLD rules, momentum scoring,
// annotation, Top-10 ranking and sector leadership. No DOM, no I/O.

import { THRESHOLDS, MOMENTUM, SIGNALS, TOP_N } from '../config.js';

// Clamp linear min-max normalisation into [0, 1].
function norm(value, [min, max]) {
  const ratio = (value - min) / (max - min);
  return Math.min(1, Math.max(0, ratio));
}

// Derive display/momentum metrics from a raw scrip record.
export function computeMetrics(scrip) {
  const returnPct = ((scrip.ltp - scrip.price30dAgo) / scrip.price30dAgo) * 100;
  const volumeSurge = scrip.todayVolume / scrip.avgVolume30d;
  const range = scrip.high30d - scrip.low30d;
  const rangePosition = range === 0 ? 50 : ((scrip.ltp - scrip.low30d) / range) * 100;
  const pctAboveSma = ((scrip.ltp - scrip.sma20) / scrip.sma20) * 100;
  return { returnPct, volumeSurge, rangePosition, pctAboveSma };
}

// BUY/SELL/HOLD decision with per-check audit trail.
// BUY requires all four checks to pass; otherwise SELL branches are tested;
// anything else is HOLD (which carries the BUY checks' pass/fail reasons).
export function evaluateSignal(scrip, metrics) {
  const m = metrics || computeMetrics(scrip);
  const t = THRESHOLDS;

  const buyChecks = [
    {
      metric: 'LTP vs SMA20',
      pass: scrip.ltp > scrip.sma20,
      detail: `LTP ${scrip.ltp} vs SMA20 ${scrip.sma20}`,
    },
    {
      metric: '30D return',
      pass: m.returnPct > t.returnMin,
      detail: `${m.returnPct.toFixed(2)}% vs min ${t.returnMin}%`,
    },
    {
      metric: 'RSI band',
      pass: scrip.rsi14 >= t.rsiBuyLow && scrip.rsi14 <= t.rsiBuyHigh,
      detail: `RSI ${scrip.rsi14} vs band ${t.rsiBuyLow}-${t.rsiBuyHigh}`,
    },
    {
      metric: 'Volume surge',
      pass: scrip.todayVolume >= scrip.avgVolume30d,
      detail: `Volume ${scrip.todayVolume} vs 30D avg ${scrip.avgVolume30d}`,
    },
  ];

  if (buyChecks.every((check) => check.pass)) {
    return { signal: SIGNALS.BUY, reasons: buyChecks };
  }

  // SELL branch 1: overbought RSI pressing against the 30D high.
  if (scrip.rsi14 > t.rsiOverbought && scrip.ltp >= scrip.high30d * t.nearHigh) {
    return {
      signal: SIGNALS.SELL,
      reasons: [
        {
          metric: 'RSI overbought',
          pass: true,
          detail: `RSI ${scrip.rsi14} above ${t.rsiOverbought}`,
        },
        {
          metric: 'Near 30D high',
          pass: true,
          detail: `LTP ${scrip.ltp} within ${t.nearHigh * 100}% of high ${scrip.high30d}`,
        },
      ],
    };
  }

  // SELL branch 2: broken trend with a weak 30D return.
  if (scrip.ltp < scrip.sma20 && m.returnPct < t.weakReturnMax) {
    return {
      signal: SIGNALS.SELL,
      reasons: [
        {
          metric: 'LTP below SMA20',
          pass: true,
          detail: `LTP ${scrip.ltp} below SMA20 ${scrip.sma20}`,
        },
        {
          metric: 'Weak 30D return',
          pass: true,
          detail: `${m.returnPct.toFixed(2)}% below ${t.weakReturnMax}%`,
        },
      ],
    };
  }

  return { signal: SIGNALS.HOLD, reasons: buyChecks };
}

// Weighted momentum in [0, 1]: return, volume surge (capped) and SMA position.
export function momentumScore(metrics) {
  return (
    MOMENTUM.ret * norm(metrics.returnPct, MOMENTUM.retSpan) +
    MOMENTUM.surge * (Math.min(metrics.volumeSurge, MOMENTUM.surgeCap) / MOMENTUM.surgeCap) +
    MOMENTUM.sma * norm(metrics.pctAboveSma, MOMENTUM.smaSpan)
  );
}

// Enrich a raw scrip with metrics, signal, reasons and momentumScore.
export function annotateScrip(scrip) {
  const metrics = computeMetrics(scrip);
  const { signal, reasons } = evaluateSignal(scrip, metrics);
  return { ...scrip, metrics, signal, reasons, momentumScore: momentumScore(metrics) };
}

// Copy sorted by momentumScore desc, truncated to TOP_N.
export function rankTop10(annotated) {
  return [...annotated].sort((a, b) => b.momentumScore - a.momentumScore).slice(0, TOP_N);
}

// Copy sorted by 30D return asc (biggest losers first), truncated to TOP_N.
// returnPct is derived from price 30 days ago, so this ranks the last 30 days.
export function rankBottom10(annotated) {
  return [...annotated]
    .sort((a, b) => a.metrics.returnPct - b.metrics.returnPct)
    .slice(0, TOP_N);
}

// Sector with the highest average 30D return.
export function sectorLeader(annotated) {
  const bySector = new Map();
  for (const scrip of annotated) {
    if (!bySector.has(scrip.sector)) {
      bySector.set(scrip.sector, []);
    }
    bySector.get(scrip.sector).push(scrip.metrics.returnPct);
  }
  let best = null;
  let bestAvg = -Infinity;
  for (const [sector, returns] of bySector) {
    const avg = returns.reduce((sum, r) => sum + r, 0) / returns.length;
    if (avg > bestAvg) {
      best = sector;
      bestAvg = avg;
    }
  }
  return { sector: best, avgReturnPct: bestAvg };
}
