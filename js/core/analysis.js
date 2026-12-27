// Pure signal engine: metrics, BUY/SELL/HOLD rules, momentum scoring,
// annotation, Top-10 ranking and sector leadership. No DOM, no I/O.

import { THRESHOLDS, MOMENTUM, SIGNALS, TOP_N } from '../config.js';

// Clamp linear min-max normalisation into [0, 1].
function norm(value, [min, max]) {
  const ratio = (value - min) / (max - min);
  return Math.min(1, Math.max(0, ratio));
}



// Derive 5-day metrics from the 30-day history.
// Uses the most recent 5 closes from history30d.
function computeMetrics5d(scrip) {
  const history = scrip.history30d || [];
  if (history.length < 5) {
    return { returnPct5d: 0, volumeSurge5d: 0, pctAboveSma5d: 0 };
  }
  const closes = history.slice(-5).map((point) => point.close);
  if (closes.length < 5) {
    return { returnPct5d: 0, volumeSurge5d: 0, pctAboveSma5d: 0 };
  }
  const ltp5d = closes[4]; // most recent close (5th from end)
  const price30dAgo5d = closes[0]; // first of the 5 (oldest)
  const returnPct5d = ((ltp5d - price30dAgo5d) / price30dAgo5d) * 100;
  const avgVolume30d5d = scrip.avgVolume30d; // reuse 30d avg as proxy
  const volumeSurge5d = avgVolume30d5d > 0 ? scrip.todayVolume / avgVolume30d5d : 0;
  // pctAboveSma5d: compare LTP5d to 5-day SMA
  const sma5d = closes.reduce((sum, c) => sum + c, 0) / 5;
  const pctAboveSma5d = sma5d > 0 ? ((ltp5d - sma5d) / sma5d) * 100 : 0;
  return { returnPct5d, volumeSurge5d, pctAboveSma5d };
}

// Holding period estimate based on momentum score and volatility
function estimateHoldingDays(momentumScore, volumeSurge, rsi14) {
  // Higher momentum + higher volume -> shorter holding period
  // Lower momentum -> longer holding (mean reversion expectation)
  const baseDays = 5; // base swing holding period
  const momentumFactor = Math.max(0.5, Math.min(2, 1 + momentumScore * 0.5));
  const volumeFactor = Math.max(0.5, Math.min(2, volumeSurge / 2));
  const rsiFactor = rsi14 > 60 ? 0.8 : rsi14 < 40 ? 1.2 : 1.0; // overbought -> shorter, oversold -> longer
  return Math.round(baseDays * momentumFactor * volumeFactor * rsiFactor);
}

// Average True Range (14-period) using Wilder's smoothing
function computeATR(scrip, period = 14) {
  const history = scrip.history30d || [];
  if (history.length < period) {
    return 0;
  }
  
  // Calculate True Range for each period
  let trSum = 0;
  for (let i = 1; i < Math.min(history.length, period + 1); i++) {
    const prev = history[i - 1];
    const curr = history[i];
    const tr = Math.max(
      curr.high - curr.low,
      Math.abs(curr.high - prev.close),
      Math.abs(curr.low - prev.close)
    );
    trSum += tr;
  }
  
  // Wilder's smoothing: first MA, then subsequent values use smoothing
  const atr = trSum / Math.min(period, history.length);
  return atr;
}

// SWING MOMENTUM SCORE: reweighted for 1-10 day holding period.
// Emphasizes trend alignment (SMA position) and short-term momentum.
export function momentumScoreSwing(metrics) {
  // Use 5d metrics if available, fall back to 30d
  const returnPct = metrics.returnPct5d !== undefined ? metrics.returnPct5d : metrics.returnPct;
  const volumeSurge = metrics.volumeSurge5d !== undefined ? metrics.volumeSurge5d : metrics.volumeSurge;
  const pctAboveSma = metrics.pctAboveSma5d !== undefined ? metrics.pctAboveSma5d : metrics.pctAboveSma;
  
  return (
    0.30 * norm(returnPct, [-10, 25]) +
    0.25 * (Math.min(volumeSurge, 2) / 2) +
    0.45 * norm(pctAboveSma, [-8, 12])
  );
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
// Enrich a raw scrip with metrics, signal, reasons and momentumScore.
export function annotateScrip(scrip) {
  const metrics = computeMetrics(scrip);
  const m5d = computeMetrics5d(scrip);
  const { signal, reasons } = evaluateSignal(scrip, metrics);

  // Estimate holding period: 1-10 day swing trading range
  const holdingDays = estimateHoldingDays(
    momentumScore(metrics),
    m5d.volumeSurge5d,
    scrip.rsi14
  );

  // Classify holding period label
  let holdingLabel = 'MEDIUM';
  if (holdingDays <= 3) holdingLabel = 'SHORT';
  else if (holdingDays >= 7) holdingLabel = 'LONGER';

  return {
    ...scrip,
    metrics,
    metrics5d: m5d,
    signal,
    reasons,
    momentumScore: momentumScore(metrics),
    momentumScoreSwing: momentumScoreSwing(metrics),
    holdingDaysEstimate: holdingDays,
    holdingLabel, // SHORT (1-3d), MEDIUM (4-6d), LONGER (7-10d)
  };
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


// Position sizing calculator based on risk management
function calculatePositionSize(entryPrice, stopLossPrice, accountRiskPercent, accountBalance) {
  // Calculate risk per share
  const riskPerShare = Math.abs(entryPrice - stopLossPrice);
  
  // Calculate risk amount in currency
  const riskAmount = accountBalance * (accountRiskPercent / 100);
  
  // Calculate position size (shares)
  const positionSize = riskAmount / riskPerShare;
  
  // Round down to whole shares (minimum lot size)
  const roundedSize = Math.floor(positionSize);
  
  // Calculate actual risk
  const actualRisk = roundedSize * riskPerShare;
  const actualRiskPercent = (actualRisk / accountBalance) * 100;
  
  return {
    shares: roundedSize,
    riskPerShare: riskPerShare,
    totalRisk: actualRisk,
    riskPercent: actualRiskPercent,
    entryPrice,
    stopLossPrice
  };
}

// Sector momentum score - average momentum score for a sector
function sectorMomentumScore(annotated, sectorName) {
  const sectorScrips = annotated.filter(s => s.sector === sectorName);
  if (sectorScrips.length === 0) return 0;
  
  const scores = sectorScrips.map(s => s.momentumScoreSwing);
  return scores.reduce((sum, score) => sum + score, 0) / scores.length;
}

// Filter annotations to only include strong sectors
function filterStrongSectors(annotated, minScore = 0.5) {
  const sectorAvg = {};
  
  // Calculate average momentum score per sector
  annotated.forEach(scrip => {
    if (!sectorAvg[scrip.sector]) {
      sectorAvg[scrip.sector] = [];
    }
    sectorAvg[scrip.sector].push(scrip.momentumScoreSwing);
  });
  
  // Identify sectors above threshold
  const strongSectors = new Set();
  for (const [name, scores] of Object.entries(sectorAvg)) {
    const avg = scores.reduce((sum, s) => sum + s, 0) / scores.length;
    if (avg >= minScore) {
      strongSectors.add(name);
    }
  }
  
  // Filter annotations to strong sectors only
  return annotated.filter(scrip => strongSectors.has(scrip.sector));
}

// Calculate signal confidence score (0-100)
function calculateSignalConfidence(scrip) {
  // 1. Check-based confidence (0-40 points)
  const passingChecks = scrip.reasons.filter(r => r.pass).length;
  const totalChecks = scrip.reasons.length;
  const checkConfidence = totalChecks > 0 ? (passingChecks / totalChecks) * 40 : 0;
  
  // 2. Momentum-based confidence (0-30 points)
  const momentumConfidence = scrip.momentumScoreSwing * 30;
  
  // 3. ATR-based confidence (0-20 points) - higher ATR = more conviction
  const atrConfidence = scrip.atr ? Math.min(20, scrip.atr / 5) : 0;
  
  // 4. Holding period confidence (0-10 points)
  // Shorter holding = more certain for swing trading
  const holdingDays = scrip.holdingDaysEstimate || 5;
  const holdingConfidence = holdingDays <= 3 ? 10 : holdingDays <= 5 ? 7 : 3;
  
  return Math.round(checkConfidence + momentumConfidence + atrConfidence + holdingConfidence);
}


// Backtester class for backtesting and automation
class Backtester {
  constructor(options = {}) {
    this.scrips = options.scrips || [];
    this.initialCapital = options.initialCapital || 10000;
    this.riskPercent = options.riskPercent || 2; // 2% risk per trade
    this.commissionPct = options.commissionPct || 0.0036;
    this.slippagePct = options.slippagePct || 0.001;
    this.startDate = options.startDate;
    this.endDate = options.endDate;
    this.results = [];
  }

  // Run walk-forward analysis
  walkForwardAnalysis(windowSize = 60, stepSize = 30) {
    const results = [];
    const totalScrips = this.scrips.length;
    
    for (let start = 0; start + windowSize <= this.scrips.length; start += stepSize) {
      const windowScrips = this.scrips.slice(start, start + windowSize);
      
      // Train phase: optimize parameters on first half
      const trainEnd = Math.floor(windowScrips.length / 2);
      const trainScrips = windowScrips.slice(0, trainEnd);
      const testScrips = windowScrips.slice(trainEnd);
      
      const trainResult = this._runScan(trainScrips);
      const testResult = this._runScan(testScrips);
      
      results.push({
        windowStart: start,
        windowEnd: start + windowSize,
        trainScore: trainResult.totalPnl,
        testScore: testResult.totalPnl,
        trainTrades: trainResult.totalTrades,
        testTrades: testResult.totalTrades,
      });
    }
    
    this.results = results;
    return results;
  }

  // Run automated weekly scan
  automatedWeeklyScan() {
    const weeklyResults = [];
    const today = new Date();
    
    // Process each scrip
    for (const scrip of this.scrips) {
      const annotation = annotateScrip(scrip);
      
      // Generate signal
      let signal = 'HOLD';
      let positionSize = 0;
      
      if (annotation.signal === 'BUY') {
        signal = 'BUY';
        // Calculate position size based on ATR
        const atr = this._calculateATR(scrip);
        const stopLossDistance = atr * 2; // 2x ATR stop
        positionSize = this.calculatePositionSize(
          annotation.ltp,
          annotation.ltp - stopLossDistance,
          this.riskPercent,
          this.initialCapital
        );
      }
      
      weeklyResults.push({
        symbol: scrip.symbol,
        signal,
        positionSize,
        confidence: this._calculateSignalConfidence(annotation),
      });
    }
    
    return weeklyResults;
  }

  // Calculate total P&L for a set of scrips
  calculateTotalPnL(annotatedScrips) {
    let totalPnl = 0;
    let totalTrades = 0;
    let winningTrades = 0;
    let losingTrades = 0;
    
    for (const scrip of annotatedScrips) {
      if (scrip.signal === 'BUY' || scrip.signal === 'SELL') {
        // Calculate P&L based on holding period and signal
        const holdingDays = scrip.holdingDaysEstimate || 5;
        const priceChange = (scrip.ltp - scrip.price30dAgo) / scrip.price30dAgo;
        
        // Simplified P&L calculation
        const positionWorth = this.initialCapital / annotatedScrips.length;
        const pnl = positionWorth * priceChange * (1 - this.commissionPct * 2);
        
        totalPnl += pnl;
        totalTrades++;
        
        if (pnl > 0) {
          winningTrades++;
        } else {
          losingTrades++;
        }
      }
    }
    
    return {
      totalPnl,
      totalTrades,
      winningTrades,
      losingTrades,
      winRate: totalTrades > 0 ? winningTrades / totalTrades : 0,
    };
  }

  // _calculateATR - helper method
  _calculateATR(scrip, period = 14) {
    const history = scrip.history30d || [];
    if (history.length < period) return 0;
    
    let trSum = 0;
    for (let i = 1; i < Math.min(history.length, period + 1); i++) {
      const prev = history[i - 1];
      const curr = history[i];
      const tr = Math.max(
        curr.high - curr.low,
        Math.abs(curr.high - prev.close),
        Math.abs(curr.low - prev.close)
      );
      trSum += tr;
    }
    
    return trSum / Math.min(period, history.length);
  }

  // _calculateSignalConfidence - helper method
  _calculateSignalConfidence(scrip) {
    return calculateSignalConfidence(scrip);
  }
}

export { Backtester };
