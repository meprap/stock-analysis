import test from 'node:test';
import assert from 'node:assert/strict';

import worker, {
  computeRemovalPositions,
  stripToken,
} from '../worker/src/index.js';

const NEPSE_ROW = {
  id: 58,
  auditId: null,
  exchangeIndexId: null,
  generatedTime: '2026-12-28T12:33:00.927',
  index: 'NEPSE Index',
  close: 2573.59,
  high: 2574.7202,
  low: 2571.5456,
  previousClose: 2573.5864,
  change: 0.7,
  perChange: 0.02,
  fiftyTwoWeekHigh: 2960.4,
  fiftyTwoWeekLow: 2513.42,
  currentValue: 2574.29,
};

const OTHER_ROW = {
  id: 63,
  auditId: null,
  exchangeIndexId: null,
  generatedTime: '2026-12-28T12:33:00.267',
  index: 'Sensitive Float Index',
  close: 162.28,
  high: 162.3278,
  low: 160.9122,
  previousClose: 162.2773,
  change: -0.78,
  perChange: -0.48,
  fiftyTwoWeekHigh: 173.41,
  fiftyTwoWeekLow: 149.78,
  currentValue: 161.49,
};

function authPayload(accessToken) {
  return {
    serverTime: 1798440245000,
    salt: 'not-used',
    accessToken,
    refreshToken: 'R'.repeat(250),
    tokenType: '',
    salt1: 98971,
    salt2: 65526,
    salt3: 27375,
    salt4: 50092,
    salt5: 20181,
    isDisplayActive: false,
    popupDocFor: 'png',
  };
}

function jsonResponse(payload, status) {
  return new Response(JSON.stringify(payload), {
    status: status || 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function withoutCache(fn) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'caches');
  try {
    if (descriptor && descriptor.configurable) delete globalThis.caches;
    else globalThis.caches = undefined;
  } catch {}
  try {
    return await fn();
  } finally {
    if (descriptor) {
      try { Object.defineProperty(globalThis, 'caches', descriptor); } catch {}
    }
  }
}

async function withFetch(mockFetch, fn) {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = mockFetch;
  try {
    return await withoutCache(fn);
  } finally {
    globalThis.fetch = originalFetch;
  }
}

test('computeRemovalPositions matches the NEPSE token WASM vectors', function () {
  assert.deepEqual(computeRemovalPositions(65526), [27, 44, 72, 95, 120]);
  assert.deepEqual(computeRemovalPositions(98971), [28, 54, 82, 101, 125]);
});

test('stripToken removes the five calculated positions', function () {
  const token = Array.from({ length: 130 }, function (_, index) {
    return String.fromCharCode(65 + (index % 26));
  }).join('');
  const result = stripToken(token, 65526);

  assert.equal(result.length, 125);
  assert.equal(result[26], token[26]);
  assert.equal(result[27], token[28]);
  assert.equal(result[42], token[43]);
  assert.equal(result[43], token[45]);
  assert.equal(result[69], token[71]);
  assert.equal(result[70], token[73]);
  assert.equal(result[91], token[94]);
  assert.equal(result[92], token[96]);
  assert.equal(result[115], token[119]);
  assert.equal(result[116], token[121]);
  assert.equal(result[124], token[129]);
});

test('worker authenticates with NEPSE and returns only the live NEPSE Index row', async function () {
  const calls = [];
  const token = 'A'.repeat(250);
  const mockFetch = async function (url, options) {
    calls.push({ url: String(url), options: options || {} });
    if (String(url).endsWith('/api/authenticate/prove')) {
      return jsonResponse(authPayload(token));
    }
    if (String(url).endsWith('/api/nots/nepse-index')) {
      return jsonResponse([OTHER_ROW, NEPSE_ROW]);
    }
    throw new Error('Unexpected URL ' + url);
  };

  await withFetch(mockFetch, async function () {
    const response = await worker.fetch(new Request('https://nepse-live.example.workers.dev/'));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('access-control-allow-origin'), '*');
    assert.equal(response.headers.get('cache-control'), 'public, max-age=20');
    assert.match(response.headers.get('content-type'), /application\/json/);
    assert.deepEqual(await response.json(), [NEPSE_ROW]);
  });

  assert.equal(calls.length, 2);
  assert.equal(calls[0].url, 'https://www.nepalstock.com/api/authenticate/prove');
  assert.equal(calls[1].url, 'https://www.nepalstock.com/api/nots/nepse-index');
  assert.equal(calls[1].options.headers.Authorization, 'Salter ' + 'A'.repeat(245));
});

test('worker retries with a fresh token when the index request is unauthorized', async function () {
  let authCount = 0;
  let indexCount = 0;
  const mockFetch = async function (url) {
    if (String(url).endsWith('/api/authenticate/prove')) {
      authCount += 1;
      return jsonResponse(authPayload((authCount === 1 ? 'A' : 'B').repeat(250)));
    }
    if (String(url).endsWith('/api/nots/nepse-index')) {
      indexCount += 1;
      if (indexCount === 1) return new Response('expired', { status: 401 });
      return jsonResponse([NEPSE_ROW]);
    }
    throw new Error('Unexpected URL ' + url);
  };

  await withFetch(mockFetch, async function () {
    const response = await worker.fetch(new Request('https://nepse-live.example.workers.dev/'));
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), [NEPSE_ROW]);
  });

  assert.equal(authCount, 2);
  assert.equal(indexCount, 2);
});

test('worker retries when NEPSE responds with an empty 200 body', async function () {
  let authCount = 0;
  let indexCount = 0;
  const mockFetch = async function (url) {
    if (String(url).endsWith('/api/authenticate/prove')) {
      authCount += 1;
      return jsonResponse(authPayload('C'.repeat(250)));
    }
    if (String(url).endsWith('/api/nots/nepse-index')) {
      indexCount += 1;
      if (indexCount === 1) return new Response('', { status: 200 });
      return jsonResponse([NEPSE_ROW]);
    }
    throw new Error('Unexpected URL ' + url);
  };

  await withFetch(mockFetch, async function () {
    const response = await worker.fetch(new Request('https://nepse-live.example.workers.dev/'));
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), [NEPSE_ROW]);
  });

  assert.equal(authCount, 2);
  assert.equal(indexCount, 2);
});

test('worker returns a CORS-enabled 502 when upstream fails', async function () {
  const mockFetch = async function (url) {
    if (String(url).endsWith('/api/authenticate/prove')) {
      return jsonResponse(authPayload('A'.repeat(250)));
    }
    return new Response('server error', { status: 500 });
  };

  await withFetch(mockFetch, async function () {
    const response = await worker.fetch(new Request('https://nepse-live.example.workers.dev/'));
    assert.equal(response.status, 502);
    assert.equal(response.headers.get('access-control-allow-origin'), '*');
    const body = await response.json();
    assert.equal(typeof body.error, 'string');
  });
});

test('worker answers CORS preflight and rejects unsupported methods', async function () {
  const optionsResponse = await worker.fetch(
    new Request('https://nepse-live.example.workers.dev/', { method: 'OPTIONS' })
  );
  assert.equal(optionsResponse.status, 204);
  assert.equal(optionsResponse.headers.get('access-control-allow-origin'), '*');
  assert.match(optionsResponse.headers.get('access-control-allow-methods'), /GET/);

  const postResponse = await worker.fetch(
    new Request('https://nepse-live.example.workers.dev/', { method: 'POST' })
  );
  assert.equal(postResponse.status, 405);
  assert.equal(postResponse.headers.get('access-control-allow-origin'), '*');
});

test('worker serves repeated requests from the edge cache without refetching upstream', async function () {
  const store = new Map();
  const fakeCache = {
    async match(key) {
      const url = key && key.url ? key.url : String(key);
      const hit = store.get(url);
      return hit ? hit.clone() : undefined;
    },
    async put(key, response) {
      const url = key && key.url ? key.url : String(key);
      store.set(url, response.clone());
    },
  };
  const originalFetch = globalThis.fetch;
  const originalCaches = globalThis.caches;
  let upstreamCalls = 0;

  globalThis.caches = { default: fakeCache };
  globalThis.fetch = async function (url) {
    upstreamCalls += 1;
    if (String(url).endsWith('/api/authenticate/prove')) {
      return jsonResponse(authPayload('A'.repeat(250)));
    }
    return jsonResponse([OTHER_ROW, NEPSE_ROW]);
  };

  try {
    const first = await worker.fetch(new Request('https://nepse-live.example.workers.dev/'));
    const second = await worker.fetch(new Request('https://nepse-live.example.workers.dev/'));
    assert.equal(first.status, 200);
    assert.equal(second.status, 200);
    assert.equal(second.headers.get('access-control-allow-origin'), '*');
    assert.deepEqual(await second.json(), [NEPSE_ROW]);
    assert.equal(upstreamCalls, 2);
  } finally {
    globalThis.fetch = originalFetch;
    globalThis.caches = originalCaches;
  }
});
