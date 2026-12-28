import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const assert = require('assert').strict;

import { renderLiveGold, initLiveGold } from '../js/ui/live-gold.js';

const SNAPSHOT = {
  source: 'FENEGOSIDA',
  sourceUrl: 'https://fenegosida.org/',
  publishedAt: '2026-12-25T04:49:35.708+00:00',
  rateDate: '2026-12-25',
  perTola: 248400,
  previousPerTola: 248100,
  per10g: 212965,
  previousPer10g: 212705,
  fetchedAt: '2026-12-26T00:00:00.000Z',
};

const RAW_ROWS = [
  {
    todayDate: '2026-12-25T04:49:35.708+00:00',
    rateType: 'छापावाल सुन (१० ग्राम)',
    todayBaseRatePerGram: 212965,
    yestardayBaseRatePerGram: 212705,
  },
  {
    todayDate: '2026-12-25T04:49:35.708+00:00',
    rateType: 'छापावाल सुन (१ तोला)',
    todayBaseRatePerGram: 248400,
    yestardayBaseRatePerGram: 248100,
  },
];

function test(name, fn) {
  return Promise.resolve()
    .then(fn)
    .then(function pass() {
      console.log('ok - ' + name);
    })
    .catch(function fail(error) {
      console.error('not ok - ' + name);
      console.error(error);
      process.exitCode = 1;
    });
}

function makeContainer() {
  return {
    innerHTML: '',
    listeners: [],
    addEventListener: function addEventListener(type, fn) {
      this.listeners.push({ type, fn });
    },
    click: function click(target) {
      this.listeners
        .filter(function isClick(listener) {
          return listener.type === 'click';
        })
        .forEach(function fire(listener) {
          listener.fn({ target });
        });
    },
  };
}

async function waitFor(predicate, attempts) {
  const max = attempts || 100;
  for (let i = 0; i < max; i += 1) {
    if (predicate()) return true;
    await new Promise(function tick(resolve) {
      setTimeout(resolve, 0);
    });
  }
  return predicate();
}

const INTERNATIONAL = {
  price: 3636.99,
  symbol: 'XAU',
  currency: 'USD',
  currencySymbol: '$',
  updatedAt: '2026-12-26T17:21:14Z',
  indicative: false,
  previousPrice: 3500,
};

await test('renders the exact official Nepal gold values, international price, prediction, date, and source', function () {
  const container = makeContainer();
  renderLiveGold(container, SNAPSHOT, {
    international: INTERNATIONAL,
    previousInternationalPrice: 3500,
  });
  const html = container.innerHTML;
  assert.ok(html.includes('Nepal Gold Price'));
  assert.ok(html.includes('24K Fine Gold'));
  assert.ok(html.includes('Rs. 2,48,400 / tola'));
  assert.ok(html.includes('Rs. 2,12,965 / 10g'));
  assert.ok(html.includes('c-icon--rise'));
  assert.ok(html.includes('Rs. 300'));
  assert.ok(html.includes('+0.12%'));
  assert.ok(html.includes('vs previous rate'));
  assert.ok(html.includes('25 Dec 2026'));
  assert.ok(html.includes('FENEGOSIDA'));
  assert.ok(html.includes('International Gold Price'));
  assert.ok(html.includes('$3,636.99 / oz'));
  assert.ok(html.includes('+3.91%'));
  assert.ok(html.includes('Tomorrow’s Nepal gold:'));
  assert.ok(html.includes('Rise probability'));
  assert.ok(html.includes('60% up / 40% down'));
});

await test('international prediction stays steady without a live previous price', function () {
  const container = makeContainer();
  renderLiveGold(container, SNAPSHOT, {
    international: INTERNATIONAL,
    previousInternationalPrice: null,
  });
  assert.ok(container.innerHTML.includes('Steady · 50% up / 50% down'));
});

await test('negative international trend predicts down with fall color', function () {
  const container = makeContainer();
  renderLiveGold(container, SNAPSHOT, {
    international: { ...INTERNATIONAL, price: 3500 },
    previousInternationalPrice: 3600,
  });
  assert.ok(container.innerHTML.includes('c-icon--fall'));
  assert.ok(container.innerHTML.includes('var(--market-fall)'));
  assert.ok(container.innerHTML.includes('Fall probability'));
  assert.ok(container.innerHTML.includes('43% up / 57% down'));
});

await test('negative official change renders the down glyph and fall color', function () {
  const container = makeContainer();
  renderLiveGold(container, {
    ...SNAPSHOT,
    perTola: 248100,
    previousPerTola: 248400,
  });
  assert.ok(container.innerHTML.includes('c-icon--fall'));
  assert.ok(container.innerHTML.includes('var(--market-fall)'));
});

await test('zero official change renders no-change copy', function () {
  const container = makeContainer();
  renderLiveGold(container, { ...SNAPSHOT, previousPerTola: 248400 });
  assert.ok(container.innerHTML.includes('No change vs previous rate'));
});

await test('missing previous official rate renders a dash without NaN', function () {
  const container = makeContainer();
  renderLiveGold(container, { ...SNAPSHOT, previousPerTola: null });
  assert.ok(container.innerHTML.includes('—'));
  assert.ok(!container.innerHTML.includes('NaN'));
});

await test('stale, loading, and unavailable states render clearly', function () {
  const container = makeContainer();

  renderLiveGold(container, SNAPSHOT, { stale: true });
  assert.ok(container.innerHTML.includes('Showing last published rate'));

  renderLiveGold(container, null, { refreshing: true });
  assert.ok(container.innerHTML.includes('Loading…'));
  assert.ok(container.innerHTML.includes('disabled'));

  renderLiveGold(container, null);
  assert.ok(container.innerHTML.includes('Nepal gold price unavailable'));
  assert.ok(!container.innerHTML.includes('disabled'));
});

await test('untrusted external strings are escaped safely', function () {
  const container = makeContainer();
  renderLiveGold(container, {
    ...SNAPSHOT,
    source: '<script>alert(1)</script>',
    publishedAt: '<script>alert(2)</script>',
  });
  assert.ok(!container.innerHTML.includes('<script>'));
  assert.ok(container.innerHTML.includes('unavailable'));
});

await test('initLiveGold renders official values and marks last data stale on failed refresh', async function () {
  const container = makeContainer();
  const state = { fail: false };
  const refresh = initLiveGold(container, async function fakeFetch() {
    if (state.fail) throw new Error('network down');
    return { ok: true, status: 200, json: async () => RAW_ROWS };
  });

  const rendered = await waitFor(function hasOfficialRate() {
    return container.innerHTML.includes('Rs. 2,48,400 / tola');
  });
  assert.ok(rendered, 'expected the official rate to render');
  assert.ok(container.innerHTML.includes('Rs. 2,12,965 / 10g'));
  assert.ok(container.innerHTML.includes('International Gold Price'));
  assert.ok(container.innerHTML.includes('Tomorrow’s Nepal gold:'));

  state.fail = true;
  await refresh();
  assert.ok(container.innerHTML.includes('Rs. 2,48,400 / tola'));
  assert.ok(container.innerHTML.includes('Showing last published rate'));
});
