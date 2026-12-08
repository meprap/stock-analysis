import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const assert = require('assert').strict;

import {
  computeMetrics,
  evaluateSignal,
  momentumScore,
  annotateScrip,
  rankTop10,
  sectorLeader,
} from '../js/core/analysis.js';

function makeScrip(overrides = {}) {
  return {
    symbol: 'TEST',
    sector: 'Commercial Banks',
    ltp: 500,
    price30dAgo: 500,
    sma20: 505,
    high30d: 520,
    low30d: 480,
    rsi14: 55,
    todayVolume: 100000,
    avgVolume30d: 120000,
    ...overrides,
  };
}

const buyAll = { ltp: 520, sma20: 505, price30dAgo: 500, todayVolume: 150000 };
// BUY requires ALL four: one missing → HOLD
assert.equal(evaluateSignal(makeScrip(buyAll)).signal, 'BUY');
assert.equal(evaluateSignal(makeScrip({ ...buyAll, rsi14: 70 })).signal, 'HOLD');
assert.equal(evaluateSignal(makeScrip({ ...buyAll, todayVolume: 99999 })).signal, 'HOLD');
// SELL branch 1: rsi>72 && ltp>=high*0.98
assert.equal(evaluateSignal(makeScrip({ rsi14: 75, ltp: 519.6, high30d: 520, sma20: 480 })).signal, 'SELL');
// SELL branch 2: ltp<sma20 && returnPct<-5
assert.equal(evaluateSignal(makeScrip({ ltp: 470, sma20: 505, price30dAgo: 500 })).signal, 'SELL');
// mutual exclusivity + default HOLD on baseline
assert.equal(evaluateSignal(makeScrip({})).signal, 'HOLD');
// reasons shape
{
  const { reasons } = evaluateSignal(makeScrip(buyAll));
  assert.equal(reasons.length, 4);
  assert.ok(reasons.every((r) => typeof r.metric === 'string' && typeof r.pass === 'boolean' && typeof r.detail === 'string'));
}
// metrics
assert.equal(computeMetrics(makeScrip({ ltp: 510, price30dAgo: 500 })).returnPct, 2);
assert.equal(computeMetrics(makeScrip({ high30d: 500, low30d: 500 })).rangePosition, 50);
assert.equal(momentumScore({ returnPct: 40, volumeSurge: 4, rangePosition: 50, pctAboveSma: 15 }), 1);
assert.equal(momentumScore({ returnPct: -15, volumeSurge: 0, rangePosition: 0, pctAboveSma: -10 }), 0);
// rankTop10: 12 annotated scrips in → length 10 out, non-increasing momentumScore
{
  const many = [];
  for (let i = 0; i < 12; i++) {
    many.push(annotateScrip(makeScrip({ symbol: 'S' + i, ltp: 450 + i * 15 })));
  }
  const top = rankTop10(many);
  assert.equal(top.length, 10);
  for (let i = 1; i < top.length; i++) {
    assert.ok(top[i - 1].momentumScore >= top[i].momentumScore);
  }
}
// sectorLeader: two sectors with known avg returnPct → returns the higher one
{
  const a = annotateScrip(makeScrip({ sector: 'Hydropower', ltp: 510 }));
  const b = annotateScrip(makeScrip({ sector: 'Hydropower', ltp: 520 }));
  const c = annotateScrip(makeScrip({ sector: 'Manufacturing', ltp: 490 }));
  const leader = sectorLeader([a, b, c]);
  assert.equal(leader.sector, 'Hydropower');
  assert.equal(leader.avgReturnPct, 3);
}

console.log('analysis: all tests passed');
