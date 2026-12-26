# Nepal Gold Price (FENEGOSIDA) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Display Nepal's exact official gold rate from FENEGOSIDA (24K fine gold per tola and per 10g) instead of an estimate derived from international gold and forex.

**Architecture:** The Node dev server proxies FENEGOSIDA's CORS-restricted dashboard API at `/api/nepal-gold`. A client data module validates/normalizes the official rows and caches the last successful snapshot for stale fallback. The UI renders the official rate, daily change, publication time, and source with no invented prices.

**Tech Stack:** Node 22 ESM, native `fetch`, browser ES modules, vanilla HTML/CSS, Node built-in test runner (`node --test`), Sass/Bootstrap existing build.

**Spec:** `docs/superpowers/specs/2026-12-26-nepal-gold-price-design.md`

## Global Constraints

- Do not add runtime npm dependencies, third-party CORS proxies, or bundlers.
- Do not commit changes; leave them in the working tree (user has not asked for commits).
- All externally sourced strings rendered into HTML must be escaped.
- Never generate or display an estimated/indicative Nepal gold price.
- FENEGOSIDA endpoint: `https://api.fenegosida.org/api/website/v1/Dashboard/today`
- Official row labels: `छापावाल सुन (१ तोला)` and `छापावाल सुन (१० ग्राम)`.
- Use `npm test` as the full verification entry point (runs Sass compile then all tests).

## Review Focus

- Upstream FENEGOSIDA is down or returns non-200 → `/api/nepal-gold` returns 502 and the card shows unavailable (or stale cache if present), never a fabricated rate.
- Upstream returns malformed/missing gold rows, non-positive values, or invalid publication timestamp → snapshot parser returns `null` and existing cache is used.
- Cache exists but network fails → cached official rate is shown with `Showing last published rate`, preserving its original publication date.
- Previous-day value is missing → daily change renders an unavailable dash rather than `NaN`.
- Published timestamp or any external string is malicious/malformed → output is escaped or safely treated as unavailable.

---

### Task 1: Server-side FENEGOSIDA proxy

**Files:**
- Create: `scripts/nepal-gold-proxy.mjs`
- Modify: `scripts/dev-server.mjs`
- Test: `tests/nepal-gold.test.mjs`

**Interfaces:**
- Produces:
  - `FENEGOSIDA_API_URL: string`
  - `fetchFenegosidaGold(fetchImpl?): Promise<Array<object>>` — fetches official endpoint, rejects on non-ok response, network error, or non-array/empty JSON.
  - `GET /api/nepal-gold` — returns 200 JSON array or 502 `{ error: string }`.

- [ ] **Step 1: Write the failing test**

In `tests/nepal-gold.test.mjs`, add tests using the existing `test(name, fn)` harness style:

```js
import { FENEGOSIDA_API_URL, fetchFenegosidaGold } from '../scripts/nepal-gold-proxy.mjs';

await test('fetchFenegosidaGold requests the official FENEGOSIDA endpoint', async function () {
  const calls = [];
  const payload = [{ rateType: 'छापावाल सुन (१ तोला)', todayBaseRatePerGram: 248400 }];
  const result = await fetchFenegosidaGold(async function fakeFetch(url, options) {
    calls.push({ url, options });
    return { ok: true, status: 200, json: async () => payload };
  });
  assert.deepEqual(result, payload);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, FENEGOSIDA_API_URL);
  assert.equal(calls[0].options.headers.Accept, 'application/json');
});

await test('fetchFenegosidaGold rejects HTTP, network, and invalid payloads', async function () {
  await assert.rejects(() => fetchFenegosidaGold(async () => ({ ok: false, status: 503, json: async () => null })));
  await assert.rejects(() => fetchFenegosidaGold(async () => { throw new Error('network down'); }));
  await assert.rejects(() => fetchFenegosidaGold(async () => ({ ok: true, status: 200, json: async () => ({}) })));
  await assert.rejects(() => fetchFenegosidaGold(async () => ({ ok: true, status: 200, json: async () => [] })));
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/nepal-gold.test.mjs`
Expected: FAIL — cannot find module `scripts/nepal-gold-proxy.mjs`.

- [ ] **Step 3: Implement the proxy module and route**

Create `scripts/nepal-gold-proxy.mjs` with `FENEGOSIDA_API_URL` and
`fetchFenegosidaGold(fetchImpl)` using `fetchImpl ?? globalThis.fetch`, an
`Accept: application/json` header, an 8s timeout, `response.ok` check, and
array/non-empty validation. In `scripts/dev-server.mjs`, import
`fetchFenegosidaGold` and handle `pathname === '/api/nepal-gold'` before static
file lookup: return 200 JSON with `Cache-Control: no-store`, or 502 JSON error
`{ error: 'Unable to fetch FENEGOSIDA gold rate' }`.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/nepal-gold.test.mjs`
Expected: PASS for the proxy module tests.

- [ ] **Step 5: Verify route manually**

Run: `node scripts/dev-server.mjs 8001` then `curl -sS -i http://localhost:8001/api/nepal-gold`
Expected: HTTP 200 with a JSON array containing `छापावाल सुन (१ तोला)` and value `248400`.

---

### Task 2: Official Nepal gold data module

**Files:**
- Rewrite: `js/data/gold-data.js`
- Test: `tests/nepal-gold.test.mjs`

**Interfaces:**
- Consumes: `/api/nepal-gold` from Task 1.
- Produces:
  - `NEPAL_GOLD_API_PATH = '/api/nepal-gold'`
  - `buildNepalGoldSnapshot(payload, fetchedAt?) -> Snapshot | null`, where
    `Snapshot = { source: 'FENEGOSIDA', sourceUrl: 'https://fenegosida.org/', publishedAt, rateDate, perTola, previousPerTola, per10g, previousPer10g, fetchedAt }`
  - `fetchNepalGoldPrice(fetchImpl?) -> Promise<Snapshot | null>` — returns live snapshot or cached snapshot with `stale: true`, else `null`.

- [ ] **Step 1: Write the failing tests**

Add tests to `tests/nepal-gold.test.mjs`:

```js
import {
  NEPAL_GOLD_API_PATH,
  buildNepalGoldSnapshot,
  fetchNepalGoldPrice,
} from '../js/data/gold-data.js';

const FENEGOSIDA_ROWS = [
  { todayDate: '2026-12-25T04:49:35.708+00:00', rateType: 'छापावाल सुन (१० ग्राम)', todayBaseRatePerGram: 212965, yestardayBaseRatePerGram: 212705 },
  { todayDate: '2026-12-25T04:49:35.708+00:00', rateType: 'छापावाल सुन (१ तोला)', todayBaseRatePerGram: 248400, yestardayBaseRatePerGram: 248100 },
];

await test('buildNepalGoldSnapshot normalizes fine gold rows and date', function () {
  const snap = buildNepalGoldSnapshot(FENEGOSIDA_ROWS, '2026-12-26T00:00:00.000Z');
  assert.equal(snap.source, 'FENEGOSIDA');
  assert.equal(snap.publishedAt, '2026-12-25T04:49:35.708+00:00');
  assert.equal(snap.rateDate, '2026-12-25');
  assert.equal(snap.perTola, 248400);
  assert.equal(snap.previousPerTola, 248100);
  assert.equal(snap.per10g, 212965);
  assert.equal(snap.previousPer10g, 212705);
  assert.equal(snap.fetchedAt, '2026-12-26T00:00:00.000Z');
});

await test('buildNepalGoldSnapshot rejects malformed or incomplete payloads', function () {
  assert.equal(buildNepalGoldSnapshot(null), null);
  assert.equal(buildNepalGoldSnapshot([]), null);
  assert.equal(buildNepalGoldSnapshot([FENEGOSIDA_ROWS[1]]), null);
  assert.equal(buildNepalGoldSnapshot([FENEGOSIDA_ROWS[0], { ...FENEGOSIDA_ROWS[1], todayBaseRatePerGram: 0 }]), null);
  assert.equal(buildNepalGoldSnapshot([FENEGOSIDA_ROWS[0], { ...FENEGOSIDA_ROWS[1], todayDate: 'not-a-date' }]), null);
  const noPrevious = buildNepalGoldSnapshot(FENEGOSIDA_ROWS.map((row) => ({ ...row, yestardayBaseRatePerGram: null })));
  assert.equal(noPrevious.previousPerTola, null);
  assert.equal(noPrevious.previousPer10g, null);
});
```

Also test successful fetch/cache fallback by stubbing `globalThis.localStorage` and asserting the URL starts with `NEPAL_GOLD_API_PATH + '?'` and request uses `{ cache: 'no-store' }`. On failed fetch with cached official snapshot, assert `stale === true`; with no cache assert `null`.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/nepal-gold.test.mjs`
Expected: FAIL — exports missing or values mismatch.

- [ ] **Step 3: Implement `js/data/gold-data.js`**

Remove the international gold, forex, tax estimate, and `indicativeGoldPrice` code.
Implement `buildNepalGoldSnapshot`: find rows whose `rateType` contains `छापावाल`
with `तोला` (tola) and `ग्राम` (10g), require finite positive current values,
accept nullable previous values, require a valid `todayDate`, and derive
`rateDate` in `Asia/Kathmandu`. Implement `fetchNepalGoldPrice` with
`cache: 'no-store'`, timestamp cache-buster, seven-day `localStorage` cache
key `nepal-gold-cache`, seven-day cache max age, stale fallback, and `null` on
total failure. Export the constants/functions in Interfaces.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/nepal-gold.test.mjs`
Expected: PASS for data module tests.

---

### Task 3: Official Nepal gold card UI

**Files:**
- Rewrite: `js/ui/live-gold.js`
- Test: `tests/ui-nepal-gold.test.mjs`

**Interfaces:**
- Consumes: `fetchNepalGoldPrice()` from Task 2.
- Produces: `renderLiveGold(container, data, options)` and `initLiveGold(container, fetchImpl)` (existing call sites in `js/app.js` unchanged).

- [ ] **Step 1: Write the failing tests**

Create `tests/ui-nepal-gold.test.mjs` with a container helper and snapshot fixture:

```js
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
```

Test via `renderLiveGold(container, SNAPSHOT)`:
- includes `Nepal Gold Price`, `Rs. 2,48,400 / tola`, `Rs. 2,12,965 / 10g`,
  `▲`, `Rs. 300`, `+0.12%`, `25 Dec 2026`, `FENEGOSIDA`.
- negative change uses `▼` and `var(--market-fall)`.
- zero change renders `No change vs previous rate`.
- missing `previousPerTola: null` renders `—` and no `NaN`.
- stale options include `Showing last published rate`.
- `renderLiveGold(container, null, { refreshing: true })` includes `Loading…` and disabled button.
- `renderLiveGold(container, null)` includes `Nepal gold price unavailable` and enabled refresh.
- `initLiveGold` with fake fetch returning FENEGOSIDA rows renders official values; subsequent failed refresh keeps values and marks stale.

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/ui-nepal-gold.test.mjs`
Expected: FAIL — old UI renders international gold or imports missing exports.

- [ ] **Step 3: Implement `js/ui/live-gold.js`**

Set `POLL_INTERVAL_MS = 300000`. Remove USD/oz formatting, international
snapshot, forex, tax breakdown, change-vs-prev-live data, and tomorrow
probability. Render the official snapshot with escaped fields:

- label `Nepal Gold Price — 24K Fine Gold`
- main value `formatNpr(perTola, 0) + ' / tola'`
- secondary `formatNpr(per10g, 0) + ' / 10g'`
- official daily change vs `previousPerTola` using glyph, color, formatted
  absolute NPR, percent, and `vs previous rate`; `—` when previous missing
- meta `Rate published <NPT timestamp> NPT · Source: FENEGOSIDA`
- loading/unavailable/stale states as specified

Update `initLiveGold` to start with `data = null`, call `fetchNepalGoldPrice`,
mark stale when returned snapshot has `stale: true`, and preserve existing data
as stale on failed refresh. Keep click handler and visibility-aware polling.

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/ui-nepal-gold.test.mjs`
Expected: PASS.

---

### Task 4: Full verification

**Files:** No new changes expected.

- [ ] **Step 1: Run the full test suite**

Run: `npm test`
Expected: Sass build succeeds and all test files pass.

- [ ] **Step 2: Verify live route and browser card**

Run `node scripts/dev-server.mjs 8001`, then:
- `curl -sS http://localhost:8001/api/nepal-gold` includes official tola/tola rows.
- Open `http://localhost:8001/` and confirm the card shows the current FENEGOSIDA rate (`Rs. 2,48,400 / tola`, `Rs. 2,12,965 / 10g`) with publication date and source, and no estimated USD/forex/tax/tomorrow content.

- [ ] **Step 3: Check git diff**

Run: `git status --short` and `git diff --stat`
Expected: only intended files changed, no generated junk or accidental edits.
