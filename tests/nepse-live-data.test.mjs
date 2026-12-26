import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const assert = require('assert').strict;

import { buildDataset } from '../js/data/nepse-data.js';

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

const CLOSES = [];
for (let i = 0; i < 30; i += 1) {
  CLOSES.push(101 + i);
}

const VOLUMES = [];
for (let i = 0; i < 30; i += 1) {
  VOLUMES.push(i === 29 ? 100 : 100);
}

const QUOTE_ROWS = [
  {
    symbol: 'TESTA',
    name: 'Quote Test A',
    ltp: 130,
    previous_close: 129,
    high: 132,
    low: 100,
    volume: 1000,
    turnover: 1300000,
    trades: 120,
    last_updated: '2026-12-08T14:00:00.000Z',
    market_cap: 100000000,
  },
  {
    symbol: 'TESTB',
    name: 'Quote Test B',
    ltp: 130,
    previous_close: 129,
    high: 132,
    low: 100,
    volume: 1000,
    turnover: 1300000,
    trades: 120,
    last_updated: '2026-12-08T14:00:00.000Z',
    market_cap: 200000000,
  },
];

const SECURITY_ROWS = [
  {
    id: 1,
    companyName: 'Test A Limited',
    symbol: 'TESTA',
    securityName: 'Test A Limited',
    status: 'A',
    sectorName: 'Hydropower',
    instrumentType: 'Equity',
  },
];

function makeDates(month) {
  const dates = [];
  for (let day = 1; day <= 10; day += 1) {
    dates.push(`${month}-${String(day).padStart(2, '0')}`);
  }
  return dates;
}

function makeRows(start) {
  const rows = [];
  for (let i = 0; i < 10; i += 1) {
    rows.push([i, CLOSES[start + i], VOLUMES[start + i], (start + i) * 1000, (start + i) * 2]);
  }
  return rows;
}

function makeMonth(month, start) {
  const dates = makeDates(month);
  const rows = makeRows(start);
  return {
    version: 1,
    market: 'NEPSE',
    currency: 'NPR',
    month,
    updatedAt: `2026-12-08T14:00:00.000Z`,
    dates,
    columns: ['dateIndex', 'ltp', 'volume', 'turnover', 'trades'],
    series: {
      TESTA: rows,
      TESTB: rows,
    },
  };
}

const LTP_MONTHS = [
  makeMonth('2026-12', 20),
  makeMonth('2026-11', 10),
  makeMonth('2026-10', 0),
];

const PAYLOAD_BY_MONTH = {
  '2026-12': LTP_MONTHS[0],
  '2026-11': LTP_MONTHS[1],
  '2026-10': LTP_MONTHS[2],
};

const MANIFEST = {
  version: 1,
  latestDate: '2026-12-08',
  availableMonths: ['2026-10', '2026-11', '2026-12'],
  retention: { months: 24 },
  latestStatus: 'finalized',
  finalizedThrough: '2026-12-08',
};

function jsonResponse(payload) {
  return {
    ok: true,
    status: 200,
    json: async () => payload,
  };
}

function routeUrl(url, calls) {
  calls.push(url);
  const text = String(url);
  if (text.indexOf('/data/nepse_data.json') !== -1) return jsonResponse(QUOTE_ROWS);
  if (text.indexOf('/data/other/securities.json') !== -1) return jsonResponse(SECURITY_ROWS);
  if (text.indexOf('/data/ltp/manifest.json') !== -1) return jsonResponse(MANIFEST);
  if (text.indexOf('/data/ltp/monthly/') !== -1 && text.indexOf('.json') !== -1) {
    const month = text.slice(-12, -5);
    if (PAYLOAD_BY_MONTH[month]) return jsonResponse(PAYLOAD_BY_MONTH[month]);
  }
  return { ok: false, status: 404, json: async () => ({}) };
}

function findRecord(records, symbol) {
  for (let i = 0; i < records.length; i += 1) {
    if (records[i] && records[i].symbol === symbol) return records[i];
  }
  return null;
}

async function main() {
  const nepseData = await import('../js/data/nepse-data.js');

  assert.equal(typeof nepseData.buildLiveDatasetFromPayload, 'function', 'buildLiveDatasetFromPayload must normalize a YONEPSE payload');

  const normalized = nepseData.buildLiveDatasetFromPayload({
    quoteRows: QUOTE_ROWS,
    securityRows: SECURITY_ROWS,
    ltpMonths: LTP_MONTHS,
  });

  assert.equal(normalized.length, 2);
  REQUIRED_FIELDS.forEach(function checkField(field) {
    assert.ok(field in normalized[0], `normalized scrip is missing ${field}`);
  });

  const testA = findRecord(normalized, 'TESTA');
  assert.ok(testA, 'TESTA must be normalized');
  assert.equal(testA.companyName, 'Test A Limited');
  assert.equal(testA.sector, 'Hydropower');
  assert.equal(testA.ltp, 130);
  assert.equal(testA.prevClose, 129);
  assert.equal(testA.high30d, 130);
  assert.equal(testA.low30d, 101);
  assert.equal(testA.price30dAgo, 101);
  assert.equal(testA.avgVolume30d, 130);
  assert.equal(testA.todayVolume, 1000);
  assert.equal(testA.sma20, 120.5);
  assert.equal(testA.rsi14, 100);
  assert.equal(testA.history30d.length, 30);
  assert.equal(testA.history30d[0].date, '2026-10-01');
  assert.equal(testA.history30d[0].close, 101);
  assert.equal(testA.history30d[29].date, '2026-12-10');
  assert.equal(testA.history30d[29].close, 130);

  const testB = findRecord(normalized, 'TESTB');
  assert.ok(testB, 'TESTB must be normalized even without a securities match');
  assert.equal(testB.companyName, 'Quote Test B');
  assert.equal(testB.sector, 'Other');

  const liveCalls = [];
  const live = await nepseData.fetchNepseData(async function fakeFetch(url) {
    return routeUrl(url, liveCalls);
  }, { minLiveScrips: 2 });

  assert.ok(liveCalls.length > 0, 'fetchNepseData must attempt the live endpoints');
  assert.equal(live.length, 2, 'fetchNepseData must return normalized live scrips when the fake payload is valid');
  assert.ok(findRecord(live, 'TESTA'));

  const offlineCalls = [];
  const offline = await nepseData.fetchNepseData(async function failFetch(url) {
    offlineCalls.push(url);
    throw new Error('offline');
  }, { minLiveScrips: 2 });
  assert.ok(offlineCalls.length > 0, 'fetchNepseData must try live endpoints before falling back');
  assert.equal(offline.length, buildDataset().length);

  const invalidCalls = [];
  const invalid = await nepseData.fetchNepseData(async function invalidFetch(url) {
    invalidCalls.push(url);
    return { ok: true, status: 200, json: async () => ({ bad: true }) };
  }, { minLiveScrips: 2 });
  assert.ok(invalidCalls.length > 0, 'fetchNepseData must try live endpoints before rejecting invalid payloads');
  assert.equal(invalid.length, buildDataset().length);

  console.log('nepse-live-data: all tests passed');
}

main().catch(function fail(error) {
  console.error(error);
  process.exit(1);
});
