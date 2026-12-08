import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const assert = require('assert').strict;

import { buildDataset } from '../js/data/nepse-data.js';
import { annotateScrip } from '../js/core/analysis.js';
import { applyFilters, sortRows } from '../js/ui/screener.js';

const annotated = buildDataset().map(annotateScrip);

assert.deepEqual(applyFilters(annotated, { query: '', signal: 'ALL', sector: 'ALL' }), annotated);

{
  const result = applyFilters(annotated, { query: 'nabil', signal: 'ALL', sector: 'ALL' });
  assert.deepEqual(result.map((row) => row.symbol), ['NABIL']);
}

{
  const expected = annotated.filter((row) => row.companyName.toLowerCase().includes('bank'));
  const result = applyFilters(annotated, { query: 'bank', signal: 'ALL', sector: 'ALL' });
  assert.equal(result.length > 0, true);
  assert.deepEqual(result.map((row) => row.symbol), expected.map((row) => row.symbol));
}

assert.equal(applyFilters(annotated, { query: '', signal: 'BUY', sector: 'ALL' }).length, 6);
assert.equal(applyFilters(annotated, { query: '', signal: 'ALL', sector: 'Hydropower' }).every((row) => row.sector === 'Hydropower'), true);
assert.equal(applyFilters(annotated, { query: 'zzz-no-match', signal: 'ALL', sector: 'ALL' }).length, 0);

{
  const maxLtp = Math.max(...annotated.map((row) => row.ltp));
  const result = sortRows(annotated, 'ltp', 'desc');
  assert.equal(result[0].ltp, maxLtp);
}

{
  const original = [
    { symbol: 'A', ltp: 100 },
    { symbol: 'B', ltp: 100 },
    { symbol: 'C', ltp: 100 },
  ];
  assert.deepEqual(sortRows(original, 'ltp', 'asc').map((row) => row.symbol), ['A', 'B', 'C']);
  assert.deepEqual(sortRows(original, 'ltp', 'desc').map((row) => row.symbol), ['A', 'B', 'C']);
  assert.deepEqual(original.map((row) => row.symbol), ['A', 'B', 'C']);
}

console.log('screener: all tests passed');
