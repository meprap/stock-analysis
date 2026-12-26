import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const assert = require('assert').strict;

async function main() {
  const format = await import('../js/utils/format.js');
  const screener = await import('../js/ui/screener.js');
  const top10 = await import('../js/ui/top10.js');

  assert.equal(typeof format.escapeHtml, 'function', 'escapeHtml must be exported');
  assert.equal(typeof screener.buildSectorOptions, 'function', 'buildSectorOptions must be exported');
  assert.equal(typeof screener.sectorOptionMarkup, 'function', 'sectorOptionMarkup must be exported');
  assert.equal(typeof screener.screenerCells, 'function', 'screenerCells must be exported');
  assert.equal(typeof top10.top10Cells, 'function', 'top10Cells must be exported');

  assert.equal(format.escapeHtml('&<>"\''), '&amp;&lt;&gt;&quot;&#39;');
  assert.equal(format.escapeHtml(null), '');
  assert.equal(format.escapeHtml(undefined), '');

  assert.deepEqual(
    screener.buildSectorOptions(
      [{ sector: 'Zeta' }, { sector: 'Alpha' }, { sector: 'Alpha' }, { sector: '  ' }, null],
      ['Hydropower']
    ),
    ['Alpha', 'Zeta']
  );
  assert.deepEqual(screener.buildSectorOptions([], ['Hydropower', 'Microfinance']), ['Hydropower', 'Microfinance']);

  const option = screener.sectorOptionMarkup('<script>"a"</script>');
  assert.equal(
    option,
    '<option value="&lt;script&gt;&quot;a&quot;&lt;/script&gt;">&lt;script&gt;&quot;a&quot;&lt;/script&gt;</option>'
  );

  const unsafeSample = {
    symbol: '<i>&a</i>',
    companyName: 'Company',
    sector: '<b>&</b>',
    ltp: 100,
    rsi14: 50,
    signal: 'HOLD',
    high30d: 110,
    low30d: 90,
    metrics: {
      returnPct: 0,
      volumeSurge: 1,
      rangePosition: 50,
    },
  };

  const screenerMarkup = screener.screenerCells(unsafeSample).join('');
  assert.ok(screenerMarkup.includes('&lt;i&gt;&amp;a&lt;/i&gt;'), 'screener should escape symbols');
  assert.ok(screenerMarkup.includes('&lt;b&gt;&amp;&lt;/b&gt;'), 'screener should escape sectors');
  assert.ok(!screenerMarkup.includes('<i>'), 'screener must not render raw symbol tags');
  assert.ok(!screenerMarkup.includes('<b>'), 'screener must not render raw sector tags');

  const topMarkup = top10.top10Cells(unsafeSample, 1).join('');
  assert.ok(topMarkup.includes('&lt;i&gt;&amp;a&lt;/i&gt;'), 'top10 should escape symbols');
  assert.ok(topMarkup.includes('&lt;b&gt;&amp;&lt;/b&gt;'), 'top10 should escape sectors');
  assert.ok(!topMarkup.includes('<i>'), 'top10 must not render raw symbol tags');
  assert.ok(!topMarkup.includes('<b>'), 'top10 must not render raw sector tags');

  console.log('ui-security: all tests passed');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
