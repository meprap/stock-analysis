import { createRequire } from 'module';
import fs from 'fs';
const require = createRequire(import.meta.url);
const assert = require('assert').strict;

import {
  detailHeaderMarkup,
  detailStatsMarkup,
  detailBreakdownMarkup,
  chartSeries,
  PRICE_COLORS,
  initDetailDialog,
} from '../js/ui/detail-dialog.js';
import {
  calculatorMarkup,
  calculatorResultMarkup,
  validateCalculatorInput,
  initCalculator,
} from '../js/ui/calculator.js';
import { computePnl } from '../js/core/profit-loss.js';

const HISTORY = Array.from({ length: 30 }, (_, i) => ({
  date: '2026-12-' + String(i + 1).padStart(2, '0'),
  close: 500 + i,
}));

const SCRIP = {
  symbol: 'NABIL',
  companyName: 'Nabil Bank Limited',
  sector: 'Commercial Banks',
  ltp: 550,
  prevClose: 548.5,
  high30d: 560,
  low30d: 500,
  rsi14: 61.234,
  sma20: 530,
  todayVolume: 150000,
  avgVolume30d: 100000,
  metrics: { returnPct: 10, volumeSurge: 1.5, rangePosition: 83.3, pctAboveSma: 3.77 },
  signal: 'BUY',
  reasons: [
    { metric: 'LTP vs SMA20', pass: true, detail: 'LTP 550 vs SMA20 530' },
    { metric: 'RSI band', pass: false, detail: 'RSI 61.23 vs band 45-68' },
  ],
  history30d: HISTORY,
};

{
  const html = detailHeaderMarkup(SCRIP);
  assert.ok(html.includes('NABIL'), 'header shows symbol');
  assert.ok(html.includes('Nabil Bank Limited'), 'header shows company name');
  assert.ok(html.includes('Commercial Banks'), 'header shows sector');
  assert.ok(html.includes('c-badge--buy'), 'header shows signal class');
  assert.ok(html.includes('>BUY<'), 'header shows signal text');
}

{
  const unsafe = detailHeaderMarkup({
    ...SCRIP,
    symbol: '<img src=x>',
    companyName: '<script>alert(1)</script>',
    sector: '<b>&</b>',
  });
  assert.ok(!unsafe.includes('<img'));
  assert.ok(!unsafe.includes('<script>'));
  assert.ok(!unsafe.includes('<b>'));
  assert.ok(unsafe.includes('&lt;img'));
  assert.ok(unsafe.includes('&lt;script&gt;'));
}

{
  const html = detailStatsMarkup(SCRIP);
  assert.ok(html.includes('Rs. 550.00'), 'LTP formatted');
  assert.ok(html.includes('Rs. 548.50'), 'previous close formatted');
  assert.ok(html.includes('Rs. 560.00'), '30D high formatted');
  assert.ok(html.includes('Rs. 500.00'), '30D low formatted');
  assert.ok(html.includes('61.23'), 'RSI to two decimals');
  assert.ok(html.includes('Rs. 530.00'), 'SMA20 formatted');
  assert.ok(html.includes('1.5×'), 'volume surge formatted');
  assert.ok(html.includes('c-dialog__stat'), 'stat cells have a class hook');
}

{
  const html = detailBreakdownMarkup(SCRIP);
  assert.ok(html.includes('c-dialog__reason--pass'), 'pass reason class');
  assert.ok(html.includes('c-dialog__reason--fail'), 'fail reason class');
  assert.ok(html.includes('c-icon--buy'), 'pass icon');
  assert.ok(html.includes('c-icon--sell'), 'fail icon');
  assert.ok(html.includes('LTP 550 vs SMA20 530'), 'pass detail rendered');
  assert.ok(html.includes('RSI 61.23 vs band 45-68'), 'fail detail rendered');
  assert.ok(html.includes('c-badge'), 'signal badge rendered');
  assert.ok(html.includes('>BUY<'), 'signal text rendered');
}

{
  const unsafe = detailBreakdownMarkup({
    ...SCRIP,
    reasons: [{ metric: '<b>metric</b>', pass: true, detail: '<img src=x>' }],
  });
  assert.ok(!unsafe.includes('<img'));
  assert.ok(!unsafe.includes('<b>metric</b>'));
  assert.ok(unsafe.includes('&lt;img'));
}

{
  const series = chartSeries(SCRIP);
  assert.equal(series.labels.length, 30);
  assert.equal(series.price.length, 30);
  assert.equal(series.sma20.length, 30);
  assert.equal(series.price[0], 500);
  assert.equal(series.price[29], 529);
  assert.equal(series.sma20[0], null);
  assert.equal(series.sma20[18], null);
  assert.equal(typeof series.sma20[19], 'number');
  assert.equal(series.sma20[29], 519.5);
  assert.equal(PRICE_COLORS.light, '#2563eb');
  assert.equal(PRICE_COLORS.dark, '#58a6ff');
}

{
  const html = calculatorMarkup(SCRIP);
  assert.ok(html.includes('id="calc-buy-price"'));
  assert.ok(html.includes('id="calc-qty"'));
  assert.ok(html.includes('id="calc-holding"'));
  assert.ok(html.includes('value="548.5"'), 'buy price defaults to previous close');
  assert.ok(html.includes('value="10"'), 'quantity defaults to 10');
  assert.ok(html.includes('Rs. 550.00'), 'current sell price shown');
  assert.ok(html.includes('<option value="100"'), 'short holding option');
  assert.ok(html.includes('<option value="400"'), 'long holding option');
  assert.ok(html.includes('c-field__label'));
}

{
  assert.equal(validateCalculatorInput({ buyPrice: '500', quantity: '10', sellPrice: '550', holdingDays: 100 }).valid, true);
  assert.equal(validateCalculatorInput({ buyPrice: '', quantity: '10', sellPrice: '550', holdingDays: 100 }).valid, false);
  assert.ok(validateCalculatorInput({ buyPrice: '', quantity: '10', sellPrice: '550', holdingDays: 100 }).errors.buyPrice);
  assert.equal(validateCalculatorInput({ buyPrice: '500', quantity: '0', sellPrice: '550', holdingDays: 100 }).valid, false);
  assert.equal(validateCalculatorInput({ buyPrice: '500', quantity: '-5', sellPrice: '550', holdingDays: 100 }).valid, false);
  assert.equal(validateCalculatorInput({ buyPrice: 'abc', quantity: '10', sellPrice: '550', holdingDays: 100 }).valid, false);
  assert.equal(validateCalculatorInput({ buyPrice: '500', quantity: '10', sellPrice: '0', holdingDays: 100 }).valid, false);
  assert.ok(validateCalculatorInput({ buyPrice: '500', quantity: '10', sellPrice: '550', holdingDays: 100 }).errors === undefined);
}

{
  const result = computePnl({ buyPrice: 500, quantity: 100, sellPrice: 550, holdingDays: 100 });
  const html = calculatorResultMarkup(result);
  assert.ok(html.includes('Buy cost'));
  assert.ok(html.includes('Sell commission'));
  assert.ok(html.includes('SEBON fee'));
  assert.ok(html.includes('DP charge'));
  assert.ok(html.includes('Capital gains tax'));
  assert.ok(html.includes('Net receivable'));
  assert.ok(html.includes('Net P&amp;L'));
  assert.ok(html.includes('Rs. 54,424.59'), 'net receivable formatted');
  assert.ok(html.includes('Rs. 4,244.59'), 'net pnl formatted');
  assert.ok(html.includes('\u25b2'), 'gain glyph');
  assert.ok(!html.includes('NaN'));
  assert.ok(html.includes('c-calc__row'));
}

{
  const loss = computePnl({ buyPrice: 550, quantity: 100, sellPrice: 500, holdingDays: 100 });
  const html = calculatorResultMarkup(loss);
  assert.ok(html.includes('\u25bc'), 'loss glyph');
  assert.ok(!html.includes('NaN'));
}

{
  assert.doesNotThrow(() => initDetailDialog(null));
  assert.doesNotThrow(() => initCalculator(null, SCRIP));
}

{
  const cssSource = fs.readFileSync(new URL('../assets/css/app.css', import.meta.url), 'utf8');
  assert.ok(cssSource.includes('.c-dialog__stat'), 'stat styles compiled');
  assert.ok(cssSource.includes('.c-dialog__reason'), 'breakdown styles compiled');
  assert.ok(cssSource.includes('.c-calc__row'), 'calculator row styles compiled');
  assert.ok(cssSource.includes('.c-field-error'), 'field error styles compiled');
}

{
  const indexSource = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const appSource = fs.readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.ok(indexSource.includes('id="dialog-chart-wrap"'));
  assert.ok(indexSource.includes('id="dialog-stats"'));
  assert.ok(indexSource.includes('id="dialog-breakdown"'));
  assert.ok(indexSource.includes('id="calc-form"'));
  assert.ok(appSource.includes("import { initDetailDialog } from './ui/detail-dialog.js';"));
  assert.ok(appSource.includes('initDetailDialog('));
  assert.ok(appSource.includes('openScrip ='));
}

console.log('ui-detail-dialog: all tests passed');
