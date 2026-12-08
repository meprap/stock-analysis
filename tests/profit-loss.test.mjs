import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const assert = require('assert').strict;

import { computePnl } from '../js/core/profit-loss.js';

// Hand-computed: buy 100 × Rs.500, sell Rs.550, short-term (100 days)
const r = computePnl({ buyPrice: 500, quantity: 100, sellPrice: 550, holdingDays: 100 });
assert.equal(r.buyCommission, 180);
assert.equal(r.buyCost, 50180);
assert.equal(r.sellCommission, 198);
assert.equal(r.sebonFee, 8.25);
assert.equal(r.dpCharge, 25);
assert.equal(r.cgtRate, 0.075);
assert.equal(r.grossGain, 4588.75);           // (55000-198-8.25-25) - 50180
assert.equal(r.cgt, 344.16);                  // 4588.75 * 0.075 = 344.15625 → half-up 2dp
assert.equal(r.netPnl, 4244.59);              // 4588.75 - 344.16
assert.equal(r.netReceivable, 54424.59);      // 55000 - 198 - 8.25 - 25 - 344.16

// Long-term (400 days): cgtRate 0.05, same grossGain
const lt = computePnl({ buyPrice: 500, quantity: 100, sellPrice: 550, holdingDays: 400 });
assert.equal(lt.cgtRate, 0.05);
assert.equal(lt.grossGain, 4588.75);
assert.equal(lt.cgt, 229.44);                 // 4588.75 * 0.05 = 229.4375 → half-up 2dp

// Loss: no CGT on negative gross gain
const loss = computePnl({ buyPrice: 500, quantity: 100, sellPrice: 400, holdingDays: 100 });
assert.ok(loss.grossGain < 0);
assert.equal(loss.cgt, 0);

// Invalid inputs throw RangeError
assert.throws(() => computePnl({ buyPrice: 0, quantity: 100, sellPrice: 550, holdingDays: 100 }), RangeError);
assert.throws(() => computePnl({ buyPrice: 500, quantity: -5, sellPrice: 550, holdingDays: 100 }), RangeError);
assert.throws(() => computePnl({ buyPrice: 500, quantity: 100, sellPrice: 'abc', holdingDays: 100 }), RangeError);
assert.throws(() => computePnl({ buyPrice: 500, quantity: 100, sellPrice: 550, holdingDays: NaN }), RangeError);
assert.throws(() => computePnl({ buyPrice: 500, quantity: 100, sellPrice: 550, holdingDays: -1 }), RangeError);

console.log('profit-loss: all tests passed');
