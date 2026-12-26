import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const assert = require('assert').strict;

import { predictNextSessionBias } from '../js/core/market-prediction.js';

function makeScrip(index, overrides) {
  return {
    symbol: overrides.symbol || 'ROW' + index,
    sector: overrides.sector || 'Hydropower',
    ltp: overrides.ltp === undefined ? 100 : overrides.ltp,
    sma20: overrides.sma20 === undefined ? 100 : overrides.sma20,
    rsi14: overrides.rsi14 === undefined ? 50 : overrides.rsi14,
    signal: overrides.signal || 'HOLD',
    metrics: {
      returnPct: overrides.returnPct === undefined ? 0 : overrides.returnPct,
      volumeSurge: overrides.volumeSurge === undefined ? 1 : overrides.volumeSurge,
    },
  };
}

function makeRows(count, overrides) {
  return Array.from({ length: count }, (_, index) => makeScrip(index, overrides));
}

function labels(result) {
  return result.drivers.map((driver) => driver.label);
}

{
  const empty = predictNextSessionBias([]);
  assert.equal(empty.bias, 'Insufficient Data');
  assert.equal(empty.confidence, 0);
  assert.deepEqual(empty.drivers, []);
  assert.equal(empty.stats, null);
}

{
  const invalid = predictNextSessionBias(null);
  assert.equal(invalid.bias, 'Insufficient Data');
}

{
  const missing = predictNextSessionBias([{ signal: 'HOLD' }]);
  assert.equal(missing.bias, 'Neutral');
  assert.equal(missing.stats.total, 1);
}

{
  const bullish = predictNextSessionBias(makeRows(12, {
    signal: 'BUY',
    ltp: 120,
    sma20: 100,
    rsi14: 58,
    returnPct: 12,
    volumeSurge: 2,
  }));

  assert.equal(bullish.bias, 'Bullish');
  assert.ok(bullish.confidence > 60);
  assert.equal(bullish.stats.total, 12);
  assert.equal(bullish.stats.buyCount, 12);
  assert.equal(bullish.stats.sellCount, 0);
  assert.equal(bullish.stats.aboveSmaPct, 100);
  assert.equal(bullish.stats.avgReturnPct, 12);
  assert.equal(bullish.stats.avgVolumeSurge, 2);
  assert.equal(bullish.stats.medianRsi, 58);

  const bullishLabels = labels(bullish);
  assert.equal(bullishLabels[0], 'Buy/sell balance');
  assert.ok(bullishLabels.includes('Trend breadth'));
  assert.ok(bullishLabels.includes('30D return'));
  assert.ok(bullishLabels.includes('Volume participation'));
}

{
  const bearish = predictNextSessionBias(makeRows(12, {
    signal: 'SELL',
    ltp: 80,
    sma20: 100,
    rsi14: 42,
    returnPct: -12,
    volumeSurge: 2,
  }));

  assert.equal(bearish.bias, 'Bearish');
  assert.ok(bearish.confidence > 60);
  assert.equal(bearish.stats.buyCount, 0);
  assert.equal(bearish.stats.sellCount, 12);
  assert.equal(bearish.stats.aboveSmaPct, 0);

  const bearishLabels = labels(bearish);
  assert.equal(bearishLabels[0], 'Buy/sell balance');
  assert.ok(bearishLabels.includes('Trend breadth'));
  assert.ok(bearishLabels.includes('30D return'));
  assert.ok(bearishLabels.includes('Volume participation'));
}

{
  const balanced = predictNextSessionBias([
    ...makeRows(6, { signal: 'BUY', ltp: 120, sma20: 100, rsi14: 58, returnPct: 12, volumeSurge: 2 }),
    ...makeRows(6, { signal: 'SELL', ltp: 80, sma20: 100, rsi14: 42, returnPct: -12, volumeSurge: 2 }),
  ]);

  assert.equal(balanced.bias, 'Neutral');
  assert.ok(balanced.confidence <= 40);
}

{
  const overbought = predictNextSessionBias(makeRows(12, {
    signal: 'BUY',
    ltp: 120,
    sma20: 100,
    rsi14: 80,
    returnPct: 20,
    volumeSurge: 2,
  }));

  assert.equal(overbought.bias, 'Bullish');
  assert.ok(labels(overbought).includes('RSI overbought'));
}

[bullishResult(), bearishResult(), balancedResult()].forEach((result) => {
  assert.equal(Number.isInteger(result.confidence), true);
  assert.ok(result.confidence >= 0);
  assert.ok(result.confidence <= 100);
});

{
  assert.equal(typeof bullishResult().explanation, 'string');
  assert.ok(bullishResult().explanation.toLowerCase().includes('bullish'));
  assert.ok(bullishResult().explanation.toLowerCase().includes('higher'));
  assert.ok(bullishResult().explanation.toLowerCase().includes('trend breadth'));

  assert.ok(bearishResult().explanation.toLowerCase().includes('bearish'));
  assert.ok(bearishResult().explanation.toLowerCase().includes('lower'));
  assert.ok(bearishResult().explanation.toLowerCase().includes('trend breadth'));

  assert.ok(balancedResult().explanation.toLowerCase().includes('neutral'));
  assert.ok(predictNextSessionBias([]).explanation.toLowerCase().includes('not enough'));
  assert.ok(predictNextSessionBias(null).explanation.toLowerCase().includes('not enough'));
}

function bullishResult() {
  return predictNextSessionBias(makeRows(12, {
    signal: 'BUY',
    ltp: 120,
    sma20: 100,
    rsi14: 58,
    returnPct: 12,
    volumeSurge: 2,
  }));
}

function bearishResult() {
  return predictNextSessionBias(makeRows(12, {
    signal: 'SELL',
    ltp: 80,
    sma20: 100,
    rsi14: 42,
    returnPct: -12,
    volumeSurge: 2,
  }));
}

function balancedResult() {
  return predictNextSessionBias([
    ...makeRows(6, { signal: 'BUY', ltp: 120, sma20: 100, rsi14: 58, returnPct: 12, volumeSurge: 2 }),
    ...makeRows(6, { signal: 'SELL', ltp: 80, sma20: 100, rsi14: 42, returnPct: -12, volumeSurge: 2 }),
  ]);
}

console.log('market-prediction: all tests passed');
