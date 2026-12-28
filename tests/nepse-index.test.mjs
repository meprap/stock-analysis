import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const assert = require('assert').strict;

import { buildIndexSnapshotFromPayload, fetchNepseIndex } from '../js/data/nepse-data.js';
import { YONEPSE_INDICES_ENDPOINT } from '../js/config.js';

const NEPSE_ROW = {
  index: 'NEPSE Index',
  close: 2598.08,
  high: 2610.5,
  low: 2590.1,
  previousClose: 2600.65,
  change: -2.57,
  perChange: -0.09,
  fiftyTwoWeekHigh: 2960.4,
  fiftyTwoWeekLow: 2513.42,
  currentValue: 2595.51,
  generatedTime: '2026-12-09T11:03:00.483',
};

const OTHER_ROW = {
  index: 'NEPSE Banks',
  close: 100,
  currentValue: 101,
};

function response(payload) {
  return async function fakeFetch() {
    return { ok: true, status: 200, json: async () => payload };
  };
}

function failingFetch() {
  return async function fakeFetch() {
    throw new Error('network down');
  };
}

function notFoundFetch() {
  return async function fakeFetch() {
    return { ok: false, status: 404, json: async () => null };
  };
}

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

await test('normalizes a NEPSE Index row from an array payload', function () {
  const snapshot = buildIndexSnapshotFromPayload([OTHER_ROW, NEPSE_ROW]);
  assert.equal(snapshot.index, 'NEPSE Index');
  assert.equal(snapshot.value, 2595.51);
  assert.equal(snapshot.change, -2.57);
  assert.equal(snapshot.perChange, -0.09);
  assert.equal(snapshot.high, 2610.5);
  assert.equal(snapshot.low, 2590.1);
  assert.equal(snapshot.previousClose, 2600.65);
  assert.equal(snapshot.fiftyTwoWeekHigh, 2960.4);
  assert.equal(snapshot.fiftyTwoWeekLow, 2513.42);
  assert.equal(snapshot.generatedTime, '2026-12-09T11:03:00.483');
});

await test('matches the index name case-insensitively', function () {
  const snapshot = buildIndexSnapshotFromPayload([{ ...NEPSE_ROW, index: ' nepse index ' }]);
  assert.equal(snapshot.value, 2595.51);
});

await test('falls back to close when currentValue is missing', function () {
  const snapshot = buildIndexSnapshotFromPayload([{ ...NEPSE_ROW, currentValue: undefined }]);
  assert.equal(snapshot.value, 2598.08);
});

await test('accepts data and rows wrapper payloads', function () {
  assert.equal(buildIndexSnapshotFromPayload({ data: [NEPSE_ROW] }).value, 2595.51);
  assert.equal(buildIndexSnapshotFromPayload({ rows: [NEPSE_ROW] }).value, 2595.51);
});

await test('returns null when no NEPSE Index row is present', function () {
  assert.equal(buildIndexSnapshotFromPayload([OTHER_ROW]), null);
});

await test('returns null for invalid payloads and unusable rows', function () {
  assert.equal(buildIndexSnapshotFromPayload(null), null);
  assert.equal(buildIndexSnapshotFromPayload('nope'), null);
  assert.equal(buildIndexSnapshotFromPayload([{ index: 'NEPSE Index', close: 'x' }]), null);
  assert.equal(buildIndexSnapshotFromPayload([{ index: 'NEPSE Index', currentValue: 0 }]), null);
});

await test('fetchNepseIndex returns the snapshot on success', async function () {
  const snapshot = await fetchNepseIndex(response([OTHER_ROW, NEPSE_ROW]));
  assert.equal(snapshot.value, 2595.51);
});

await test('fetchNepseIndex returns null when the row is missing', async function () {
  const snapshot = await fetchNepseIndex(response([OTHER_ROW]));
  assert.equal(snapshot, null);
});

await test('fetchNepseIndex swallows network and HTTP failures', async function () {
  assert.equal(await fetchNepseIndex(failingFetch()), null);
  assert.equal(await fetchNepseIndex(notFoundFetch()), null);
});

await test('fetchNepseIndex returns null without a fetch implementation', async function () {
  assert.equal(await fetchNepseIndex(null), null);
});

await test('fetchNepseIndex cache-busts the request and bypasses the HTTP cache', async function () {
  const calls = [];
  const captureFetch = async function capture(url, options) {
    calls.push({ url, options });
    return { ok: true, status: 200, json: async () => [NEPSE_ROW] };
  };

  const snapshot = await fetchNepseIndex(captureFetch, { proxyUrl: '' });

  assert.equal(snapshot.value, 2595.51);
  assert.equal(calls.length, 1);
  assert.ok(calls[0].url.startsWith(YONEPSE_INDICES_ENDPOINT + '?'), 'request keeps the endpoint');
  assert.ok(/[?&]t=\d+/.test(calls[0].url), 'request carries a timestamp cache-buster');
  assert.equal(calls[0].options && calls[0].options.cache, 'no-store');
});

await test('fetchNepseIndex uses a distinct URL on each refresh', async function () {
  const urls = [];
  const captureFetch = async function capture(url) {
    urls.push(url);
    return { ok: true, status: 200, json: async () => [NEPSE_ROW] };
  };

  await fetchNepseIndex(captureFetch, { proxyUrl: '' });
  await new Promise((resolve) => setTimeout(resolve, 5));
  await fetchNepseIndex(captureFetch, { proxyUrl: '' });

  assert.equal(urls.length, 2);
  assert.notEqual(urls[0], urls[1]);
});

await test('fetchNepseIndex prefers the configured live proxy', async function () {
  const calls = [];
  const captureFetch = async function (url) {
    calls.push(url);
    return { ok: true, status: 200, json: async () => [NEPSE_ROW] };
  };

  const snapshot = await fetchNepseIndex(captureFetch, {
    proxyUrl: 'https://nepse-live.example.workers.dev/',
  });

  assert.equal(snapshot.value, 2595.51);
  assert.equal(calls.length, 1);
  assert.ok(calls[0].startsWith('https://nepse-live.example.workers.dev/?t='));
});

await test('fetchNepseIndex falls back to the static source when the proxy fails', async function () {
  const calls = [];
  const captureFetch = async function (url) {
    calls.push(url);
    if (url.startsWith('https://nepse-live.example.workers.dev/')) {
      return { ok: false, status: 502, json: async () => null };
    }
    return { ok: true, status: 200, json: async () => [NEPSE_ROW] };
  };

  const snapshot = await fetchNepseIndex(captureFetch, {
    proxyUrl: 'https://nepse-live.example.workers.dev/',
  });

  assert.equal(snapshot.value, 2595.51);
  assert.ok(calls[0].startsWith('https://nepse-live.example.workers.dev/'));
  assert.ok(calls.some((url) => url.startsWith(YONEPSE_INDICES_ENDPOINT + '?')));
});

await test('fetchNepseIndex falls back when the proxy returns no NEPSE Index row', async function () {
  const calls = [];
  const captureFetch = async function (url) {
    calls.push(url);
    if (url.startsWith('https://nepse-live.example.workers.dev/')) {
      return { ok: true, status: 200, json: async () => [OTHER_ROW] };
    }
    return { ok: true, status: 200, json: async () => [NEPSE_ROW] };
  };

  const snapshot = await fetchNepseIndex(captureFetch, {
    proxyUrl: 'https://nepse-live.example.workers.dev/',
  });

  assert.equal(snapshot.value, 2595.51);
  assert.equal(calls.length, 2);
});

await test('fetchNepseIndex returns null when both proxy and static source fail', async function () {
  const captureFetch = async function () {
    throw new Error('offline');
  };

  const snapshot = await fetchNepseIndex(captureFetch, {
    proxyUrl: 'https://nepse-live.example.workers.dev/',
  });

  assert.equal(snapshot, null);
});
