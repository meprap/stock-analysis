import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const assert = require('assert').strict;

import { FENEGOSIDA_API_URL, fetchFenegosidaGold } from '../scripts/nepal-gold-proxy.mjs';
import {
  NEPAL_GOLD_API_PATH,
  NEPAL_GOLD_STATIC_PATH,
  INTERNATIONAL_GOLD_API_URL,
  buildNepalGoldSnapshot,
  fetchNepalGoldPrice,
  fetchInternationalGoldPrice,
  indicativeGoldPrice,
} from '../js/data/gold-data.js';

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

await test('fetchFenegosidaGold requests the official FENEGOSIDA endpoint', async function () {
  const calls = [];
  const payload = [{ rateType: 'छापावाल सुन (१ तोला)', todayBaseRatePerGram: 248400 }];
  const result = await fetchFenegosidaGold(async function fakeFetch(url, options) {
    calls.push({ url, options });
    return { ok: true, status: 200, json: async () => payload };
  });
  assert.equal(FENEGOSIDA_API_URL, 'https://api.fenegosida.org/api/website/v1/Dashboard/today');
  assert.deepEqual(result, payload);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, FENEGOSIDA_API_URL);
  assert.equal(calls[0].options.headers.Accept, 'application/json');
});

await test('fetchFenegosidaGold rejects HTTP failures', async function () {
  await assert.rejects(function call() {
    return fetchFenegosidaGold(async function fakeFetch() {
      return { ok: false, status: 503, json: async () => null };
    });
  });
});

await test('fetchFenegosidaGold rejects network failures', async function () {
  await assert.rejects(function call() {
    return fetchFenegosidaGold(async function fakeFetch() {
      throw new Error('network down');
    });
  });
});

await test('fetchFenegosidaGold rejects non-array and empty payloads', async function () {
  await assert.rejects(function call() {
    return fetchFenegosidaGold(async function fakeFetch() {
      return { ok: true, status: 200, json: async () => ({}) };
    });
  });
  await assert.rejects(function call() {
    return fetchFenegosidaGold(async function fakeFetch() {
      return { ok: true, status: 200, json: async () => [] };
    });
  });
});

const FENEGOSIDA_ROWS = [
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

function installLocalStorage() {
  const store = new Map();
  const previous = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: function getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem: function setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem: function removeItem(key) {
      store.delete(key);
    },
  };
  return function restore() {
    if (previous === undefined) {
      delete globalThis.localStorage;
    } else {
      globalThis.localStorage = previous;
    }
  };
}

await test('buildNepalGoldSnapshot normalizes fine gold rows and publication date', function () {
  const snapshot = buildNepalGoldSnapshot(FENEGOSIDA_ROWS, '2026-12-26T00:00:00.000Z');
  assert.equal(snapshot.source, 'FENEGOSIDA');
  assert.equal(snapshot.sourceUrl, 'https://fenegosida.org/');
  assert.equal(snapshot.publishedAt, '2026-12-25T04:49:35.708+00:00');
  assert.equal(snapshot.rateDate, '2026-12-25');
  assert.equal(snapshot.perTola, 248400);
  assert.equal(snapshot.previousPerTola, 248100);
  assert.equal(snapshot.per10g, 212965);
  assert.equal(snapshot.previousPer10g, 212705);
  assert.equal(snapshot.fetchedAt, '2026-12-26T00:00:00.000Z');
});

await test('buildNepalGoldSnapshot rejects malformed or incomplete payloads', function () {
  assert.equal(buildNepalGoldSnapshot(null), null);
  assert.equal(buildNepalGoldSnapshot([]), null);
  assert.equal(buildNepalGoldSnapshot([FENEGOSIDA_ROWS[1]]), null);
  assert.equal(
    buildNepalGoldSnapshot([FENEGOSIDA_ROWS[0], { ...FENEGOSIDA_ROWS[1], todayBaseRatePerGram: 0 }]),
    null
  );
  assert.equal(
    buildNepalGoldSnapshot([FENEGOSIDA_ROWS[0], { ...FENEGOSIDA_ROWS[1], todayDate: 'not-a-date' }]),
    null
  );
  const noPrevious = buildNepalGoldSnapshot(
    FENEGOSIDA_ROWS.map(function withoutPrevious(row) {
      return { ...row, yestardayBaseRatePerGram: null };
    })
  );
  assert.equal(noPrevious.previousPerTola, null);
  assert.equal(noPrevious.previousPer10g, null);
});

await test('fetchNepalGoldPrice fetches same-origin proxy and caches the official snapshot', async function () {
  const restoreStorage = installLocalStorage();
  try {
    const calls = [];
    const snapshot = await fetchNepalGoldPrice(async function fakeFetch(url, options) {
      calls.push({ url, options });
      return { ok: true, status: 200, json: async () => FENEGOSIDA_ROWS };
    });
    assert.equal(calls.length, 1);
    assert.ok(calls[0].url.startsWith(NEPAL_GOLD_API_PATH + '?'));
    assert.equal(calls[0].options.cache, 'no-store');
    assert.equal(snapshot.perTola, 248400);
    assert.equal(snapshot.stale, undefined);
    assert.ok(globalThis.localStorage.getItem('nepal-gold-cache'));
  } finally {
    restoreStorage();
  }
});

await test('fetchNepalGoldPrice falls back to static JSON when the proxy returns 404', async function () {
  const restoreStorage = installLocalStorage();
  try {
    const calls = [];
    const snapshot = await fetchNepalGoldPrice(async function fakeFetch(url, options) {
      calls.push({ url, options });
      if (url.startsWith(NEPAL_GOLD_API_PATH)) {
        return { ok: false, status: 404, json: async () => null };
      }
      if (url.startsWith(NEPAL_GOLD_STATIC_PATH)) {
        return { ok: true, status: 200, json: async () => FENEGOSIDA_ROWS };
      }
      return { ok: false, status: 404, json: async () => null };
    });
    assert.equal(calls.length, 2);
    assert.ok(calls[0].url.startsWith(NEPAL_GOLD_API_PATH + '?'));
    assert.ok(calls[1].url.startsWith(NEPAL_GOLD_STATIC_PATH + '?'));
    assert.equal(snapshot.perTola, 248400);
    assert.equal(snapshot.per10g, 212965);
    assert.ok(globalThis.localStorage.getItem('nepal-gold-cache'));
  } finally {
    restoreStorage();
  }
});

await test('fetchNepalGoldPrice serves stale cache when the upstream fails', async function () {
  const restoreStorage = installLocalStorage();
  try {
    await fetchNepalGoldPrice(async function firstFetch() {
      return { ok: true, status: 200, json: async () => FENEGOSIDA_ROWS };
    });
    const stale = await fetchNepalGoldPrice(async function failedFetch() {
      throw new Error('network down');
    });
    assert.equal(stale.stale, true);
    assert.equal(stale.perTola, 248400);
    assert.equal(stale.per10g, 212965);
  } finally {
    restoreStorage();
  }
});

await test('fetchNepalGoldPrice returns null when there is no usable cache', async function () {
  const restoreStorage = installLocalStorage();
  try {
    const result = await fetchNepalGoldPrice(async function failedFetch() {
      return { ok: false, status: 502, json: async () => ({ error: 'upstream failed' }) };
    });
    assert.equal(result, null);
  } finally {
    restoreStorage();
  }
});

await test('fetchNepalGoldPrice rejects invalid live payloads and falls back to cache', async function () {
  const restoreStorage = installLocalStorage();
  try {
    await fetchNepalGoldPrice(async function firstFetch() {
      return { ok: true, status: 200, json: async () => FENEGOSIDA_ROWS };
    });
    const stale = await fetchNepalGoldPrice(async function badFetch() {
      return { ok: true, status: 200, json: async () => [] };
    });
    assert.equal(stale.stale, true);
    assert.equal(stale.perTola, 248400);
  } finally {
    restoreStorage();
  }
});

const INTERNATIONAL_PAYLOAD = {
  currency: 'USD',
  currencySymbol: '$',
  name: 'Gold',
  price: 3636.99,
  symbol: 'XAU',
  updatedAt: '2026-12-26T17:21:14Z',
};

await test('fetchInternationalGoldPrice fetches live USD/oz gold and uses the previous cached price', async function () {
  const restoreStorage = installLocalStorage();
  try {
    const calls = [];
    const first = await fetchInternationalGoldPrice(async function firstFetch(url, options) {
      calls.push({ url, options });
      return { ok: true, status: 200, json: async () => ({ ...INTERNATIONAL_PAYLOAD, price: 3600 }) };
    });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, INTERNATIONAL_GOLD_API_URL);
    assert.equal(calls[0].options.cache, 'no-store');
    assert.equal(first.price, 3600);
    assert.equal(first.indicative, false);
    assert.equal(first.previousPrice, null);

    const second = await fetchInternationalGoldPrice(async function secondFetch() {
      return { ok: true, status: 200, json: async () => INTERNATIONAL_PAYLOAD };
    });
    assert.equal(second.price, 3636.99);
    assert.equal(second.previousPrice, 3600);
    assert.equal(second.indicative, false);
  } finally {
    restoreStorage();
  }
});

await test('fetchInternationalGoldPrice falls back to cache then indicative quote', async function () {
  const restoreStorage = installLocalStorage();
  try {
    const indicative = indicativeGoldPrice();
    assert.equal(indicative.indicative, true);
    assert.ok(indicative.price > 0);

    const offline = await fetchInternationalGoldPrice(async function failedFetch() {
      throw new Error('network down');
    });
    assert.equal(offline.indicative, true);
    assert.ok(offline.price > 0);

    await fetchInternationalGoldPrice(async function liveFetch() {
      return { ok: true, status: 200, json: async () => INTERNATIONAL_PAYLOAD };
    });
    const cached = await fetchInternationalGoldPrice(async function failedFetch() {
      throw new Error('network down');
    });
    assert.equal(cached.indicative, true);
    assert.equal(cached.price, 3636.99);
  } finally {
    restoreStorage();
  }
});
