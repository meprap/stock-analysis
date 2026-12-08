import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const assert = require('assert').strict;

import { fetchNepseData, buildDataset } from '../js/data/nepse-data.js';
import { annotateScrip } from '../js/core/analysis.js';

const SYMBOLS = [
  'NABIL',
  'NTC',
  'UPPER',
  'SHIVM',
  'NRIC',
  'CIT',
  'GBIME',
  'CHCL',
  'HDL',
  'NLIC',
  'CBBL',
  'UNL',
  'BPCL',
  'SANIMA',
  'API',
  'SCB',
  'EBL',
  'NICA',
  'SHPC',
  'NIL',
  'IGI',
  'DDBL',
  'FOWAD',
  'NIFRA',
  'HRL',
];

const FIELDS = [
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

function isoDate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function datesEndingToday() {
  const now = new Date();
  const dates = [];
  for (let offset = 29; offset >= 0; offset -= 1) {
    dates.push(isoDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset)));
  }
  return dates;
}

function signalCounts(annotated) {
  return annotated.reduce(
    (counts, scrip) => {
      counts[scrip.signal] += 1;
      return counts;
    },
    { BUY: 0, SELL: 0, HOLD: 0 }
  );
}

const data = buildDataset();

assert.equal(data.length, 25);
assert.deepEqual(
  data.map((scrip) => scrip.symbol).sort(),
  [...SYMBOLS].sort()
);

const expectedDates = datesEndingToday();

for (const scrip of data) {
  assert.deepEqual(Object.keys(scrip).slice().sort(), [...FIELDS].sort());
  assert.equal(scrip.history30d.length, 30);

  for (const point of scrip.history30d) {
    assert.deepEqual(Object.keys(point).slice().sort(), ['close', 'date']);
    assert.equal(typeof point.close, 'number');
    assert.equal(typeof point.date, 'string');
  }

  const closes = scrip.history30d.map((point) => point.close);
  assert.equal(scrip.ltp, closes[29]);
  assert.equal(scrip.prevClose, closes[28]);
  assert.equal(scrip.price30dAgo, closes[0]);
  assert.equal(scrip.high30d, Math.max(...closes));
  assert.equal(scrip.low30d, Math.min(...closes));

  const mean20 = closes.slice(-20).reduce((sum, close) => sum + close, 0) / 20;
  assert.ok(Math.abs(scrip.sma20 - mean20) < 0.01);
  assert.ok(Number.isFinite(scrip.rsi14) && scrip.rsi14 >= 0 && scrip.rsi14 <= 100);
  assert.ok(Number.isFinite(scrip.todayVolume) && scrip.todayVolume > 0);
  assert.ok(Number.isFinite(scrip.avgVolume30d) && scrip.avgVolume30d > 0);

  assert.deepEqual(scrip.history30d.map((point) => point.date), expectedDates);
  for (let i = 1; i < scrip.history30d.length; i += 1) {
    assert.ok(new Date(scrip.history30d[i].date).getTime() > new Date(scrip.history30d[i - 1].date).getTime());
  }
}

assert.deepEqual(signalCounts(data.map(annotateScrip)), { BUY: 6, SELL: 5, HOLD: 14 });

const fetched = await fetchNepseData();
assert.equal(fetched.length, 25);
assert.deepEqual(fetched.map((scrip) => scrip.symbol).sort(), [...SYMBOLS].sort());

console.log('nepse-data: all tests passed');
