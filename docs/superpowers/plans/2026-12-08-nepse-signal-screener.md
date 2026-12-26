# NEPSE 30-Day Signal & Top 10 Screener Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Zero-build single-page web app analyzing YONEPSE-backed NEPSE market data, with deterministic 25-scrip mock fallback: BUY/SELL/HOLD signals, Top 10 momentum leaderboard, screener, Chart.js detail dialog, Nepal P&L calculator.

**Architecture:** Static site: `index.html` + ES6 modules under `js/` (split into `data/`, `core/`, `ui/`, `utils/`), CSS design tokens in `assets/css/`, libraries from jsDelivr CDN (global `gsap`, `Chart`). Pure modules (analysis, profit-loss, data, format, screener filters) are Node-testable; UI modules are browser-verified.

**Tech Stack:** Bootstrap 5.3.3 CSS (no Bootstrap JS), GSAP 3.12.5, Chart.js 4.4.4, native `<dialog>`, vanilla ES modules.

**Spec:** `docs/superpowers/specs/2026-12-08-nepse-signal-screener-design.md`

## Global Constraints

- No build step, no npm deps; CDN pins: `bootstrap@5.3.3/dist/css/bootstrap.min.css`, `gsap@3.12.5/dist/gsap.min.js`, `chart.js@4.4.4/dist/chart.umd.js` (jsDelivr).
- Tests run on **Node 14**: plain `node tests/<name>.test.mjs`, using `node:assert/strict` and `console.log` — no test runner.
- Files kebab-case; functions camelCase; constants SCREAMING_SNAKE_CASE. DOM behaviour binds only to `js-` classes; state via `is-` classes; appearance classes prefixed `c-`.
- Every price/%/volume/RSI cell carries class `num` (`font-variant-numeric: tabular-nums`).
- Badges always combine glyph + text: `▲ BUY`, `▼ SELL`, `● HOLD` — never color alone.
- Animations: transform/opacity only, 150–300ms, `cubic-bezier(0.16, 1, 0.3, 1)`; all GSAP work registered inside `gsap.matchMedia()` so `(prefers-reduced-motion: reduce)` skips it; Chart.js `animation: false` under reduced motion; CSS `@keyframes` pulse 2.5s.
- Signal thresholds (verbatim): BUY = `ltp > sma20` && `returnPct > 3` && `45 <= rsi14 <= 68` && `todayVolume >= avgVolume30d`. SELL = (`rsi14 > 72` && `ltp >= high30d * 0.98`) || (`ltp < sma20` && `returnPct < -5`). Else HOLD.
- Fees (verbatim): broker 0.36%, SEBON 0.015%, DP Rs. 25, CGT 7.5% (≤365 days) / 5% (>365 days).
- Dataset fallback: exactly the 25 symbols `NABIL NTC UPPER SHIVM NRIC CIT GBIME CHCL HDL NLIC CBBL UNL BPCL SANIMA API SCB EBL NICA SHPC NIL IGI DDBL FOWAD NIFRA HRL`; deterministic mix of **6 BUY / 5 SELL / 14 HOLD**.
- Live data: fetch YONEPSE public JSON from `https://raw.githubusercontent.com/Shubhamnpk/yonepse/main` using `js/config.js` constants; normalize to the same `ScripRecord` shape; fall back to the deterministic mock dataset when fetch fails, payload is invalid, or fewer than `LIVE_DATA.minScrips` usable scrips are produced.
- UI security: all externally sourced strings rendered into HTML (`symbol`, `sector`, signal labels, etc.) must be escaped via `escapeHtml`.
- All sections use `<section>` with `aria-labelledby`; filter count in `aria-live="polite"`; table headers `scope="col"`; `:focus-visible` outlines from tokens (`--focus-ring`).
- Serve for manual checks: `python3 -m http.server 8000` from repo root; verify `curl -s -o /dev/null -w '%{http_code}' http://localhost:8000/` prints `200`.

## Review Focus

- Calculator with blank/zero/negative/non-numeric input → inline field error text, no `NaN` in any output (owning task: 4 unit, 11 UI).
- Dialog reopened for a different scrip → previous Chart destroyed, 600ms draw replays, no ghost datasets (task 10).
- Screener filters yielding zero rows → empty-state row renders, count announced via aria-live, sort controls stay functional (task 9).
- Theme toggle then reload → saved theme applied before first paint via synchronous inline snippet in `<head>` (task 6).
- Horizontal table scroll on small screens → sticky Symbol column keeps an opaque `--bg-card` background; adjacent cells do not bleed through (task 9).
- Market bias card renders between Market summary and Top 10, uses escaped driver text, shows confidence and the projection disclaimer, and falls back to an insufficient-data card when no analyzed scrips are present (task 14).

---

### Task 1: Scaffold & design system

**Files:**
- Create: `index.html`
- Create: `assets/css/tokens.css`
- Create: `assets/css/app.css`

**Interfaces:**
- Produces: HTML skeleton with landmarks and these stable ids/classes every later task targets: `#kpi-grid`, `#top10-body` (tbody), `#screener-search`, `#signal-filters` (role=group), `#sector-select`, `#screener-body` (tbody), `#result-count` (aria-live=polite), `#empty-row` (hidden `tr`), `#scrip-dialog` (native `<dialog>` skeleton with `#dialog-title`, `#dialog-chart-wrap`, `#dialog-breakdown`, calculator placeholder `#calc-form`), `#js-theme-toggle`, `#last-updated`, `.js-retry-alert` (hidden). `tokens.css` defines on `:root`/`[data-bs-theme="dark"]`: `--bg-surface --bg-card --text-primary --text-muted --border-subtle --signal-buy --signal-sell --signal-hold --focus-ring --ease-out-expo`. `app.css` defines `.num`, `.c-badge--buy|sell|hold`, `.c-range`/`.c-range__marker`, `.c-pulse-dot`, `.c-card`, hover transitions, `:focus-visible`, sticky-first-col rule under `#screener-table .c-screener__symbol`, and the reduced-motion block.

- [ ] **Step 1: Write `index.html`** — `<html lang="en" data-bs-theme="light">`, CDN links above, semantic landmarks (`header` with title/`#last-updated`/theme button; `main` with the four sections listed; `footer` disclaimer: "Algorithmic technical analysis for education only — not financial advice."), module script `js/app.js` at end of body.
- [ ] **Step 2: Write `tokens.css`** — light values on `:root` (surface `#f4f6fa`, card `#ffffff`, text `#101623`, muted `#5b6472`, border `#e3e7ee`, buy `#0f9d58`, sell `#d93025`, hold `#b26a00`, focus ring `#2563eb`); dark override under `[data-bs-theme="dark"]` (surface `#0d1117`, card `#161b22`, text `#e6edf3`, muted `#8b949e`, border `#30363d`, buy `#3fb950`, sell `#f85149`, hold `#d29922`).
- [ ] **Step 3: Write `app.css`** — component rules per Interfaces; `.c-pulse-dot::after` keyframes `pulse 2.5s ease-in-out infinite` scaling 1→1.8 fading 0.6→0; `@media (prefers-reduced-motion: reduce)` zeroes all animations/transitions; sticky column: `#screener-table th:first-child, #screener-table td:first-child { position: sticky; left: 0; background: var(--bg-card); z-index: 1; }` inside a `@media (max-width: 767.98px)` block with `#screener-table { overflow-x: auto }` wrapper.
- [ ] **Step 4: Create stub `js/app.js`** (`console.log('app ready')`) so the module script resolves.
- [ ] **Step 5: Verify** — start server, curl prints `200` for `/`, `/assets/css/tokens.css`, `/assets/css/app.css`; open page: no console errors, light background visible.
- [ ] **Step 6: Commit** — `git add index.html assets js && git commit -m "feat: scaffold app shell and design tokens"`

### Task 2: Format utilities

**Files:**
- Create: `js/utils/format.js`
- Test: `tests/format.test.mjs`

**Interfaces:**
- Produces: `formatNpr(n, decimals = 2) -> string` (en-IN grouping, prefix `Rs. `), `formatPct(n, decimals = 2) -> string` (leading `+`/`-`, suffix `%`), `formatSurge(x, decimals = 1) -> string` (suffix `×`), `formatVolume(n) -> string` (en-IN, 0 decimals), `formatDate(isoDate) -> string` (`en-GB` `dd MMM yyyy`), `formatDateTimeNPT(date) -> string` (`Intl` timeZone `Asia/Kathmandu`, medium date + short time).

- [ ] **Step 1: Write failing tests** in `tests/format.test.mjs` using `node:assert/strict`:
```js
import assert from 'node:assert/strict';
import { formatNpr, formatPct, formatSurge, formatVolume, formatDate } from '../js/utils/format.js';
assert.equal(formatNpr(1234567.891), 'Rs. 12,34,567.89');
assert.equal(formatPct(3.456), '+3.46%');
assert.equal(formatPct(-2.1), '-2.10%');
assert.equal(formatSurge(1.79), '1.8×');
assert.equal(formatVolume(123456), '1,23,456');
assert.equal(formatDate('2026-12-08'), '08 Dec 2026');
console.log('format: all tests passed');
```
- [ ] **Step 2: Run `node tests/format.test.mjs`** — expect `Cannot find module '../js/utils/format.js'`.
- [ ] **Step 3: Implement** the six exports in `js/utils/format.js` using `Intl.NumberFormat('en-IN', …)` / `Intl.DateTimeFormat` with the exact option sets named above.
- [ ] **Step 4: Run tests** — expect `format: all tests passed`.
- [ ] **Step 5: Commit** — `git add js/utils/format.js tests/format.test.mjs && git commit -m "feat: number and date formatters"`

### Task 3: Config + analysis engine (pure)

**Files:**
- Create: `js/config.js`
- Create: `js/core/analysis.js`
- Test: `tests/analysis.test.mjs`

**Interfaces:**
- Consumes: nothing (pure).
- Produces `js/config.js`: `SECTORS` (array: `Commercial Banks, Hydropower, Microfinance, Life Insurance, Manufacturing, Investment`), `SIGNALS = { BUY: 'BUY', SELL: 'SELL', HOLD: 'HOLD' }`, `THRESHOLDS = { returnMin: 3, rsiBuyLow: 45, rsiBuyHigh: 68, rsiOverbought: 72, nearHigh: 0.98, weakReturnMax: -5 }`, `FEES = { brokerPct: 0.0036, sebonPct: 0.00015, dpCharge: 25, cgtShort: 0.075, cgtLong: 0.05, longTermDays: 365 }`, `MOMENTUM = { ret: 0.45, surge: 0.3, sma: 0.25, retSpan: [-15, 40], smaSpan: [-10, 15], surgeCap: 3 }`, `TOP_N = 10`, `YONEPSE_BASE`, `YONEPSE_QUOTES_ENDPOINT`, `YONEPSE_SECURITIES_ENDPOINT`, `YONEPSE_LTP_MANIFEST_ENDPOINT`, `YONEPSE_LTP_MONTHLY_BASE`, `DATA_ENDPOINT = YONEPSE_QUOTES_ENDPOINT`, and `LIVE_DATA`.
- Produces `js/core/analysis.js`: `computeMetrics(scrip) -> { returnPct, volumeSurge, rangePosition, pctAboveSma }`; `evaluateSignal(scrip, metrics?) -> { signal, reasons }` where `reasons: Array<{ metric: string, pass: boolean, detail: string }>` (LTP vs SMA20, 30D return, RSI band, volume surge for BUY; RSI+proximity to high and SMA+return for SELL); `momentumScore(metrics) -> number` in [0,1]; `annotateScrip(scrip) -> { ...scrip, metrics, signal, reasons, momentumScore }`; `rankTop10(annotated) -> annotated` sorted desc by momentumScore, length ≤ TOP_N; `sectorLeader(annotated) -> { sector, avgReturnPct }`.

- [ ] **Step 1: Write `js/config.js`** with the exact objects above.
- [ ] **Step 2: Write failing tests** in `tests/analysis.test.mjs` (helper `makeScrip(overrides)` with a neutral HOLD baseline: ltp 500, sma20 505, price30dAgo 500, high 520, low 480, rsi 55, todayVol 100000, avgVol 120000). Assertions:
```js
const buyAll = { ltp: 520, sma20: 505, price30dAgo: 500, todayVolume: 150000 };
// BUY requires ALL four: one missing → HOLD
assert.equal(evaluateSignal(makeScrip(buyAll)).signal, 'BUY');            // ltp>sma, ret 4%, rsi 55, vol 150000>=120000
assert.equal(evaluateSignal(makeScrip({ ...buyAll, rsi14: 70 })).signal, 'HOLD');   // rsi out of band
assert.equal(evaluateSignal(makeScrip({ ...buyAll, todayVolume: 99999 })).signal, 'HOLD'); // volume short
// SELL branch 1: rsi>72 && ltp>=high*0.98
assert.equal(evaluateSignal(makeScrip({ rsi14: 75, ltp: 519.6, high30d: 520, sma20: 480 })).signal, 'SELL');
// SELL branch 2: ltp<sma20 && returnPct<-5
assert.equal(evaluateSignal(makeScrip({ ltp: 470, sma20: 505, price30dAgo: 500 })).signal, 'SELL');
// mutual exclusivity + default HOLD on baseline
assert.equal(evaluateSignal(makeScrip({})).signal, 'HOLD');
// metrics
assert.equal(computeMetrics(makeScrip({ ltp: 510, price30dAgo: 500 })).returnPct, 2);
assert.equal(computeMetrics(makeScrip({ high30d: 500, low30d: 500 })).rangePosition, 50); // zero-range guard
assert.equal(momentumScore({ returnPct: 40, volumeSurge: 4, rangePosition: 50, pctAboveSma: 15 }), 1);
assert.equal(momentumScore({ returnPct: -15, volumeSurge: 0, rangePosition: 0, pctAboveSma: -10 }), 0);
// rankTop10: 12 annotated scrips in → length 10 out, non-increasing momentumScore
// sectorLeader: two sectors with known avg returnPct → returns the higher one
```
- [ ] **Step 3: Run `node tests/analysis.test.mjs`** — expect failure (module missing).
- [ ] **Step 4: Implement `js/core/analysis.js`** — pure functions per Interfaces; well-commented; `norm(v, [a, b]) = clamp((v - a) / (b - a), 0, 1)`; momentum = `0.45*norm(returnPct, retSpan) + 0.30*min(volumeSurge, surgeCap)/surgeCap + 0.25*norm(pctAboveSma, smaSpan)`.
- [ ] **Step 5: Run tests** — expect `analysis: all tests passed` (add the console.log line at file end).
- [ ] **Step 6: Commit** — `git add js/config.js js/core/analysis.js tests/analysis.test.mjs && git commit -m "feat: signal engine with momentum scoring"`

### Task 4: P&L calculator engine (pure)

**Files:**
- Create: `js/core/profit-loss.js`
- Test: `tests/profit-loss.test.mjs`

**Interfaces:**
- Consumes: `FEES` from `js/config.js`.
- Produces: `computePnl({ buyPrice, quantity, sellPrice, holdingDays }) -> { buyCommission, buyCost, sellCommission, sebonFee, dpCharge, grossGain, cgtRate, cgt, netReceivable, netPnl }` where `grossGain = (sellPrice*quantity - sellCommission - sebonFee - dpCharge) - buyCost`, `netReceivable = sellPrice*quantity - sellCommission - sebonFee - dpCharge - cgt`, `netPnl = grossGain - cgt`; every money value rounded half-up to 2 decimals. Throws `RangeError` when any price/quantity is not a positive finite number or `holdingDays` is not a non-negative finite number.

- [ ] **Step 1: Write failing tests** — hand-computed case buy 100 × Rs.500, sell Rs.550, short-term:
```js
const r = computePnl({ buyPrice: 500, quantity: 100, sellPrice: 550, holdingDays: 100 });
assert.equal(r.buyCommission, 180);          // 50000*0.0036
assert.equal(r.buyCost, 50180);
assert.equal(r.sellCommission, 198);         // 55000*0.0036
assert.equal(r.sebonFee, 8.25);              // 55000*0.00015
assert.equal(r.dpCharge, 25);
assert.equal(r.cgtRate, 0.075);
assert.equal(r.grossGain, 4608.75);          // (55000-198-8.25-25) - 50180
assert.equal(r.cgt, 345.66);                 // 4608.75 * 0.075 = 345.65625 → half-up 2dp
assert.equal(r.netPnl, 4263.09);             // 4608.75 - 345.66
assert.equal(r.netReceivable, 54423.09);     // 55000 - 198 - 8.25 - 25 - 345.66
// long-term (holdingDays 400): cgtRate 0.05, cgt 230.44, same grossGain
// invalid inputs throw RangeError: buyPrice 0, quantity -5, sellPrice 'abc', holdingDays NaN, holdingDays -1
```
- [ ] **Step 2: Run** — expect module-not-found failure.
- [ ] **Step 3: Implement** `computePnl` in `js/core/profit-loss.js`: validation first, then the line items; `cgt = grossGain > 0 ? grossGain * (holdingDays <= FEES.longTermDays ? FEES.cgtShort : FEES.cgtLong) : 0`.
- [ ] **Step 4: Run tests** — expect `profit-loss: all tests passed`.
- [ ] **Step 5: Commit** — `git add js/core/profit-loss.js tests/profit-loss.test.mjs && git commit -m "feat: Nepal P&L calculator math"`

### Task 5: Deterministic NEPSE dataset

**Files:**
- Create: `js/data/nepse-data.js`
- Test: `tests/nepse-data.test.mjs`

**Interfaces:**
- Consumes: `SECTORS`, `DATA_ENDPOINT`, `LIVE_DATA`, `YONEPSE_*` from config; `annotateScrip` (tests only).
- Produces: `async fetchNepseData(fetchImpl, options) -> Promise<Array<scrip>>` — injectable browser/provider fetch; fetches YONEPSE quotes/securities/LTP data, normalizes live scrips, and falls back to `buildDataset()` on fetch failure, invalid payload, or too few usable live scrips. Always resolves scrips with exactly the spec fields (`symbol companyName sector ltp prevClose high30d low30d price30dAgo avgVolume30d todayVolume rsi14 sma20 history30d[{date,close}]`). `buildDataset()` and `buildLiveDatasetFromPayload()` (exported for tests) build records synchronously.

- [ ] **Step 1: Write failing tests** `tests/nepse-data.test.mjs`: symbol set equals the 25-symbol list; every scrip: `history30d.length === 30`, `ltp === history30d[29].close`, `prevClose === history30d[28].close`, `price30dAgo === history30d[0].close`, `high30d === max(closes)`, `low30d === min(closes)`, `sma20` within 0.01 of mean(last 20 closes), `rsi14` finite in [0,100], positive volumes; `buildDataset().map(annotateScrip)` mix is exactly **6 BUY / 5 SELL / 14 HOLD**; dates ascend and end at today.
- [ ] **Step 2: Run** — expect module-not-found.
- [ ] **Step 3: Implement `buildDataset()`** — `mulberry32(seed)` PRNG; table of 25 scrip specs `{ symbol, companyName, sector, basePrice, baseVolume, seed, profile }`. Sectors per spec (8 Banks: NABIL CIT CBBL SCB EBL NICA DDBL SANIMA; 5 Hydro: UPPER CHCL API SHPC BPCL; 2 Microfinance: GBIME HRL; 5 Life Insurance: NRIC NLIC UNL NIL NIFRA; 3 Manufacturing: NTC SHIVM HDL; 2 Investment: IGI FOWAD). Profiles drive the daily return drift: `bullish`(+0.35%/day, seed so surge ≥1): NABIL SCB EBL UPPER SHIVM CHCL; `spiked`(+0.6%/day last 6 days): NTC; `downtrend`(−0.4%/day): CBBL DDBL GBIME FOWAD; `range`(±0.15%/day): the rest. Generate closes via `basePrice * cumprod(1 + drift + noise*(rand-0.5))` rounded to 0.10 NPR; derive all metric fields from the series (Wilder's RSI, mean of last 20 closes, max/min). Tune the 16 seeds/profile drift constants until the mix test passes exactly 6/5/14 — tune seeds, do not weaken tests.
- [ ] **Step 4: Run `node tests/nepse-data.test.mjs`** — expect `nepse-data: all tests passed`.
- [ ] **Step 5: Commit** — `git add js/data/nepse-data.js tests/nepse-data.test.mjs && git commit -m "feat: deterministic 25-scrip NEPSE dataset"`

### Task 6: App entry, theme toggle, header

**Files:**
- Modify: `index.html` (add inline theme snippet in `<head>`, header content)
- Create: `js/app.js` (replace stub)
- Create: `js/ui/theme-toggle.js`

**Interfaces:**
- Produces: `initThemeToggle()` (reads/writes `localStorage['nepse-theme']`, sets `document.documentElement.dataset.bsTheme`, syncs button `aria-label` and `is-` state); inline `<head>` snippet (before CSS): `(function(){try{var t=localStorage.getItem('nepse-theme');if(!t)t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';document.documentElement.setAttribute('data-bs-theme',t);}catch(e){}})();`
- `js/app.js` (v1): fetches via `fetchNepseData()`, annotates all scrips with `annotateScrip`, sets `#last-updated` via `formatDateTimeNPT(new Date())`, calls `initThemeToggle()`; keeps `window.__nepseState = { annotated }` temp handle for Tasks 7–9 and a `let openScrip = () => {}` seam Task 10 will replace.

- [ ] **Step 1: Write theme test by hand-check** (no node DOM): after implementation, manual steps in Step 4.
- [ ] **Step 2: Write `js/ui/theme-toggle.js`** per Interfaces; button toggles `light`↔`dark`, persists, `aria-label` = `Switch to dark mode`/`Switch to light mode`.
- [ ] **Step 3: Write `js/app.js` v1** per Interfaces; add the head snippet + real header markup (app title `NEPSE 30-Day Signal & Top 10 Screener`, `#last-updated`, toggle button `class="btn btn-outline-secondary js-theme-toggle"`).
- [ ] **Step 4: Verify manually** — page shows 25-scrip fetched in console; toggle → dark tokens apply instantly; reload → theme persists **with no light flash** (Review Focus #4); timestamp in NPT.
- [ ] **Step 5: Commit** — `git add index.html js/app.js js/ui/theme-toggle.js && git commit -m "feat: app entry, persisted theme toggle, header"`

### Task 7: KPI cards

**Files:**
- Create: `js/ui/kpi-cards.js`
- Modify: `js/app.js` (call renderKpis after annotate)

**Interfaces:**
- Consumes: `window.__nepseState.annotated`, `SIGNALS`, `formatNpr`-family from utils, `gsap` global, `sectorLeader` from analysis.
- Produces: `renderKpis(container, annotated)` — 4 cards (`c-card`): Total Analyzed (count), Green Signals, Red Signals (colored via `--signal-buy/sell`), Top Performing Sector (`name` + avg return via `formatPct`). Numeric values animate 0→value over 500ms with `gsap.to` on a proxy inside `gsap.matchMedia()`; reduced-motion sets final values immediately. Cards enter with staggered fade+`y:8→0` (250ms, ease `--ease-out-expo` value literal).

- [ ] **Step 1: Implement `js/ui/kpi-cards.js`** per Interfaces; card markup `<div class="col-6 col-lg-3"><div class="c-card ..."><p class="c-card__label">…</p><p class="c-card__value num" id="kpi-total">0</p></div></div>`.
- [ ] **Step 2: Wire into `js/app.js`** after annotation: `renderKpis(document.querySelector('#kpi-grid'), annotated)`.
- [ ] **Step 3: Verify** — counts match console tally of signals; sector card shows the sector from `sectorLeader`; stagger visible; reload with reduced-motion emulation shows final values instantly.
- [ ] **Step 4: Commit** — `git add js/ui/kpi-cards.js js/app.js && git commit -m "feat: KPI cards with GSAP count-ups"`

### Task 8: Top 10 leaderboard

**Files:**
- Create: `js/ui/top10.js`
- Modify: `js/app.js` (wire render + `openScrip` seam), `index.html` (section markup if incomplete)

**Interfaces:**
- Consumes: `rankTop10`, formatters including `escapeHtml`, `gsap`, `openScrip(scrip)` seam.
- Produces: `top10Cells(scrip, rank)` returning escaped row cells; `renderTop10(tbody, top10, onSelect)` — rows: rank badge `#1`…, symbol, sector, LTP (`num`), 30D % (glyph+`formatPct`, colored), range bar (`.c-range` track + `__marker` at `left: rangePosition%`, low/high labels), surge `formatSurge`, signal badge (`c-badge--buy` with `.c-pulse-dot` only when BUY). Row is `tabindex="0"` `role="button"` `aria-label="{symbol} — open detail"`; click and Enter/Space call `onSelect(scrip)`. GSAP stagger entrance on rows.

- [ ] **Step 1: Implement `js/ui/top10.js`** per Interfaces.
- [ ] **Step 2: Wire in `js/app.js`**: `renderTop10(document.querySelector('#top10-body'), rankTop10(annotated), (s) => openScrip(s))`.
- [ ] **Step 3: Verify** — 10 rows descending momentum; BUY rows pulse; keyboard Tab → Enter opens (logs) for now; reduced-motion kills stagger+pulse.
- [ ] **Step 4: Commit** — `git add js/ui/top10.js js/app.js index.html && git commit -m "feat: Top 10 leaderboard with range bars and pulse"`

### Task 9: Screener (search, filters, sort, empty state)

**Files:**
- Create: `js/ui/screener.js`
- Test: `tests/screener.test.mjs`
- Modify: `js/app.js`, `index.html` (screener section markup)

**Interfaces:**
- Consumes: annotated array, `SECTORS` fallback list, `SIGNALS`, formatters including `escapeHtml`, `openScrip` seam.
- Produces: pure `applyFilters(annotated, { query, signal, sector }) -> filtered` (case-insensitive symbol or companyName substring; `signal` one of `'ALL'|'BUY'|'SELL'|'HOLD'`; `sector` `'ALL'` or exact); pure `sortRows(rows, key, dir)` with keys `'returnPct'|'ltp'|'rsi14'|'volumeSurge'`, dir `'asc'|'desc'` (sorts on `metrics` values); `buildSectorOptions(rows, fallback)` and `sectorOptionMarkup(sector)` for dynamic, escaped sector dropdown options; `screenerCells(scrip)` returns escaped row cells; `initScreener({ container, annotated, onSelect })` — 200ms debounce on `#screener-search`, pills `aria-pressed`, sector select populated from `buildSectorOptions(annotated, SECTORS)`, sortable `<button>` headers with `aria-sort`, renders `#screener-body` rows (same visual cells as Top 10 minus rank), `#result-count` text `"{n} scrips match"`, shows `#empty-row` when filtered length 0.

- [ ] **Step 1: Write failing tests** `tests/screener.test.mjs` — import `applyFilters`/`sortRows` (must live in `js/ui/screener.js` but be DOM-free): empty query returns all; query `'nabil'` matches NABIL; query `'bank'` matches by company name; signal filter BUY count 6; sector filter only that sector; `sortRows` on `ltp` desc first element has max ltp; stable under equal keys.
- [ ] **Step 2: Run** — expect failure.
- [ ] **Step 3: Implement** pure fns, then `initScreener` DOM wiring per Interfaces (debounce via `setTimeout`/`clearTimeout`, no library).
- [ ] **Step 4: Run tests** — expect `screener: all tests passed`.
- [ ] **Step 5: Wire `js/app.js`** to call `initScreener`; complete `index.html` section markup (search `role="searchbox"`, pills group, native `<select>`, `#screener-table` with `scope="col"` headers).
- [ ] **Step 6: Verify manually** — typing filters after ~200ms; pills toggle; zero-match → empty row + "0 scrips match" announced (VoiceOver/NVDA or devtools a11y); small viewport → horizontal scroll with opaque sticky Symbol column (Review Focus #5).
- [ ] **Step 7: Commit** — `git add js/ui/screener.js tests/screener.test.mjs index.html js/app.js && git commit -m "feat: screener with debounced search, filters, sortable columns"`

### Task 10: Detail dialog + Chart.js + signal breakdown

**Files:**
- Create: `js/ui/detail-dialog.js`
- Modify: `js/app.js` (assign `openScrip`), `index.html` (dialog inner markup)

**Interfaces:**
- Consumes: scrip (annotated), `Chart` global, formatters, `gsap.matchMedia`, theme tokens.
- Produces: `initDetailDialog(dialogEl) -> { open(scrip) }` — `open()` sets `#dialog-title` (`{symbol} — {companyName}`), sector chip, stat grid (LTP, prevClose, high/low, RSI, SMA20, surge), builds breakdown `<ul>` from `scrip.reasons` (✓/✗ + `detail`, BUY/SELL/HOLD badge header), creates fresh `Chart` on `#dialog-chart-wrap canvas`: two datasets (Price solid line `--signal-buy`-independent token `#2563eb` light/`#58a6ff` dark by current theme, SMA20 dashed `--text-muted`), `animation: { duration: 600, easing: 'easeOutQuart' }` (false under reduced motion), grid/colors read from `getComputedStyle(document.documentElement)`; destroys previous chart instance before each open; `dialog.showModal()`; native Esc closes; `dialog.addEventListener('close', destroyChart)`.

- [x] **Step 1: Add dialog inner markup to `index.html`** (header with title+close button, body grid, `canvas` in `#dialog-chart-wrap`, `#dialog-breakdown`, existing `#calc-form` left untouched).
- [x] **Step 2: Implement `js/ui/detail-dialog.js`** per Interfaces.
- [x] **Step 3: Wire `js/app.js`**: `const dialog = initDetailDialog(document.querySelector('#scrip-dialog')); openScrip = (s) => dialog.open(s);`
- [x] **Step 4: Verify manually** — open from Top-10 row and screener row; chart draws once (Review Focus #2: reopen with another scrip → no ghost line, animation replays); breakdown bullets show pass/fail details; Esc + close button both dismiss; tab order traps inside dialog.
- [ ] **Step 5: Commit** — `git add index.html js/ui/detail-dialog.js js/app.js && git commit -m "feat: accessible scrip detail dialog with Chart.js"`

### Task 11: P&L calculator UI

**Files:**
- Create: `js/ui/calculator.js`
- Modify: `js/ui/detail-dialog.js` (call initCalculator per open)

**Interfaces:**
- Consumes: `computePnl` from core, `formatNpr`, scrip context (`sellPrice = scrip.ltp`, default `buyPrice = scrip.prevClose`, quantity 10).
- Produces: `initCalculator(formEl, scrip)` — inputs `#calc-buy-price`, `#calc-qty`, holding `<select>` (`short`/`long` → 100/400 days) ; on input recompute and render line items (buy cost, commissions, SEBON, DP, CGT, **net receivable** + net P&L with ▲/▼ glyph); invalid/blank/non-positive → inline `<p class="c-field-error">` on the offending field and clears outputs (no `NaN`), Review Focus #1.

- [x] **Step 1: Implement `js/ui/calculator.js`** per Interfaces; `holdingDays` from select; validation mirrors Task 4's RangeError conditions pre-emptively.
- [x] **Step 2: Call from `detail-dialog.js` `open()`** with current scrip.
- [x] **Step 3: Verify manually** — defaults pre-filled; edit buy price → numbers update; blank/`-1`/`abc` → field errors, no NaN anywhere; short vs long CGT row label changes.
- [ ] **Step 4: Commit** — `git add js/ui/calculator.js js/ui/detail-dialog.js && git commit -m "feat: NEPSE net P&L calculator in detail dialog"`

### Task 12: Error handling & final QA

**Files:**
- Modify: `js/app.js` (fetch error path, retry), `index.html` (retry alert markup if missing)

**Interfaces:**
- Consumes: `fetchNepseData` (already retries once internally and falls back to mock; the alert covers a total failure, e.g. injected throw).
- Produces: on rejection → show `.js-retry-alert` (Bootstrap alert, "Could not load market data", `Retry` button `js-retry` re-runs `load()`); all render calls happen only after successful data.

- [ ] **Step 1: Implement load()/retry wiring** in `js/app.js`.
- [ ] **Step 2: Full-test sweep** — `node tests/analysis.test.mjs && node tests/format.test.mjs && node tests/nepse-data.test.mjs && node tests/profit-loss.test.mjs && node tests/screener.test.mjs && node tests/nepse-live-data.test.mjs && node tests/ui-security.test.mjs` all pass.
- [ ] **Step 3: Manual QA checklist** (fix any failure before commit): keyboard-only tour (Tab/Enter/Esc, focus rings visible on buttons, rows, headers); color check — badges legible in both themes with glyph+text; theme persists, no FOUC; reduced-motion emulation kills stagger/count-up/pulse/chart anim; empty search → row + polite count; dialog reopen after Esc twice works; mobile 375px → sticky column + scroll; console has no errors.
- [ ] **Step 4: Commit** — `git add -A && git commit -m "feat: data load error handling and final QA polish"`

### Task 13: YONEPSE live data integration

**Files:**
- Modify: `js/config.js`
- Modify: `js/data/nepse-data.js`
- Modify: `js/app.js`
- Modify: `js/utils/format.js`
- Modify: `js/ui/screener.js`
- Modify: `js/ui/top10.js`
- Test: `tests/nepse-live-data.test.mjs`
- Test: `tests/ui-security.test.mjs`

**Interfaces:**
- Consumes: YONEPSE public JSON endpoints from `js/config.js`.
- Produces: `fetchNepseData(fetchImpl, options)` with injected fetch, live normalization, and deterministic mock fallback; `buildLiveDatasetFromPayload(payload, options)`; `escapeHtml`; dynamic sector option helpers and escaped table cell helpers.

- [x] **Step 1: Write failing tests** for live payload normalization, injected fetch, invalid payloads, offline fallback, dynamic sector options, and HTML escaping.
- [x] **Step 2: Run new tests** and observe expected failures before implementation.
- [x] **Step 3: Implement** YONEPSE config constants, `buildLiveDatasetFromPayload`, injected `fetchNepseData`, dynamic sector options, `escapeHtml`, and escaped table rendering.
- [x] **Step 4: Wire browser fetch** through `js/app.js`.
- [x] **Step 5: Run full test sweep** — `node tests/analysis.test.mjs && node tests/format.test.mjs && node tests/nepse-data.test.mjs && node tests/profit-loss.test.mjs && node tests/screener.test.mjs && node tests/nepse-live-data.test.mjs && node tests/ui-security.test.mjs`.
- [ ] **Step 6: Commit** — `git add js/config.js js/data/nepse-data.js js/app.js js/utils/format.js js/ui/screener.js js/ui/top10.js tests/nepse-live-data.test.mjs tests/ui-security.test.mjs docs && git commit -m "feat: integrate YONEPSE live NEPSE data with safe fallback"`

### Task 14: Next Session Bias market prediction block

**Files:**
- Create: `js/core/market-prediction.js`
- Create: `js/ui/market-prediction.js`
- Create: `tests/market-prediction.test.mjs`
- Create: `tests/ui-market-prediction.test.mjs`
- Modify: `index.html`
- Modify: `js/app.js`
- Modify: `docs/superpowers/specs/2026-12-08-nepse-signal-screener-design.md`
- Modify: `docs/superpowers/plans/2026-12-08-nepse-signal-screener.md`

**Interfaces:**
- Consumes: `SIGNALS` from `js/config.js`, `escapeHtml` from `js/utils/format.js`, and annotated scrips produced by `annotateScrip`.
- Produces: `predictNextSessionBias(annotated) -> { bias, confidence, drivers, score, stats, explanation }` in `js/core/market-prediction.js`.
- Produces: `marketPredictionMarkup(prediction) -> string` and `renderMarketPrediction(container, prediction)` in `js/ui/market-prediction.js`.
- Produces stable DOM wiring: section `aria-labelledby="market-prediction-heading"`, heading `#market-prediction-heading` with text `Market bias`, and renderer target `#market-prediction` between `#kpi-grid` and `#top10-heading`.

**Prediction rules:**
- Signal balance: `(buy - sell) / total`, weight `0.30`.
- Trend breadth: fraction above SMA20 mapped to `[-1, 1]`, weight `0.25`.
- Return trend: average 30D return normalized across `[-10, 10]`, weight `0.25`.
- Volume participation: average volume surge normalized across `[0, 3]`, weight `0.10`.
- RSI pressure: median RSI above 50 normalized across `[0, 30]`, weight `0.10`.
- Score clamps to `[-1, 1]`.
- Bias is `Bullish` when `score >= 0.25`, `Bearish` when `score <= -0.25`, otherwise `Neutral`.
- Confidence is `Math.round(Math.abs(score) * 100)`.
- Drivers are weighted components with absolute contribution `>= 0.05`.
- Median RSI `> 72` subtracts `0.25`; median RSI `> 68` subtracts `0.10`.
- Invalid/empty input returns `bias: 'Insufficient Data'`, confidence `0`, no drivers, no stats.
- UI must escape bias, driver labels, driver details, and the explanation, and show `Not enough analyzed scrips yet` for insufficient data.
- UI disclaimer is `Algorithmic projection based on 30-day market behavior — not financial advice.`

- [x] **Step 1: Write failing core tests** in `tests/market-prediction.test.mjs` for invalid input, missing metrics, bullish, bearish, neutral, overbought pressure, and confidence bounds.
- [x] **Step 2: Run `node tests/market-prediction.test.mjs`** and observe the missing-module failure before implementation.
- [x] **Step 3: Implement `predictNextSessionBias`** in `js/core/market-prediction.js` and pass the core test.
- [x] **Step 4: Write failing UI tests** in `tests/ui-market-prediction.test.mjs` for markup, confidence text, driver list, escaping, container rendering, insufficient data, and app wiring.
- [x] **Step 5: Implement `marketPredictionMarkup` and `renderMarketPrediction`** in `js/ui/market-prediction.js`, then add the index section and app render call.
- [x] **Step 6: Run the full test sweep** — `node tests/market-prediction.test.mjs && node tests/ui-market-prediction.test.mjs && node tests/analysis.test.mjs && node tests/format.test.mjs && node tests/nepse-data.test.mjs && node tests/profit-loss.test.mjs && node tests/screener.test.mjs && node tests/nepse-live-data.test.mjs && node tests/ui-security.test.mjs`.
- [ ] **Step 7: Commit** — `git add js/core/market-prediction.js js/ui/market-prediction.js tests/market-prediction.test.mjs tests/ui-market-prediction.test.mjs index.html js/app.js docs && git commit -m "feat: add next session market bias prediction"`

### Task 15: Visible Next Session Bias explanation

**Files:**
- Modify: `js/core/market-prediction.js`
- Modify: `tests/market-prediction.test.mjs`
- Modify: `js/ui/market-prediction.js`
- Modify: `tests/ui-market-prediction.test.mjs`
- Modify: `docs/superpowers/specs/2026-12-08-nepse-signal-screener-design.md`
- Modify: `docs/superpowers/plans/2026-12-08-nepse-signal-screener.md`

**Interfaces:**
- Produces: `predictNextSessionBias(annotated) -> { bias, confidence, drivers, score, stats, explanation }`.
- Produces: visible `<p class="prediction-explanation ...">` rendered beneath confidence and above the driver list.

**Explanation rules:**
- Insufficient data explains that there are not enough analyzed scrips.
- Bullish and bearish explanations include confidence strength (`weak`, `moderate`, or `strong`), the bias direction, and whether the top drivers point higher or lower.
- Neutral explanations say signals are pulling in opposite directions.
- No-driver cases fall back to a mixed-signal explanation.
- UI must escape the explanation text.

- [x] **Step 1: Write failing core tests** in `tests/market-prediction.test.mjs` for bullish, bearish, neutral, and insufficient-data explanation text.
- [x] **Step 2: Run `node tests/market-prediction.test.mjs`** and observe the missing `explanation` assertion failure.
- [x] **Step 3: Implement explanation generation** in `js/core/market-prediction.js` and pass the core test.
- [x] **Step 4: Write failing UI tests** in `tests/ui-market-prediction.test.mjs` for the visible explanation paragraph, placement, and escaping.
- [x] **Step 5: Implement explanation rendering** in `js/ui/market-prediction.js` and pass the UI test.
- [x] **Step 6: Run the full test sweep** — `node tests/market-prediction.test.mjs && node tests/ui-market-prediction.test.mjs && node tests/analysis.test.mjs && node tests/format.test.mjs && node tests/nepse-data.test.mjs && node tests/profit-loss.test.mjs && node tests/screener.test.mjs && node tests/nepse-live-data.test.mjs && node tests/ui-security.test.mjs`.
- [ ] **Step 7: Commit** — `git add js/core/market-prediction.js js/ui/market-prediction.js tests/market-prediction.test.mjs tests/ui-market-prediction.test.mjs docs && git commit -m "feat: explain next session market bias"`

### Task 16: Live NEPSE index hero card

**Files:**
- Modify: `js/config.js`
- Modify: `js/data/nepse-data.js`
- Create: `js/ui/live-index.js`
- Modify: `index.html`
- Modify: `js/app.js`
- Modify: `assets/css/app.css`
- Create: `tests/nepse-index.test.mjs`
- Create: `tests/ui-live-index.test.mjs`
- Modify: `docs/superpowers/specs/2026-12-08-nepse-signal-screener-design.md`
- Modify: `docs/superpowers/plans/2026-12-08-nepse-signal-screener.md`

**Interfaces:**
- Produces: `YONEPSE_INDICES_ENDPOINT` and `LIVE_DATA.indexPollMs` (60000).
- Produces: `buildIndexSnapshotFromPayload(payload)` accepting an array, `{ data: [...] }`, or `{ rows: [...] }`; selects the `NEPSE Index` row case-insensitively, requires a finite `currentValue` (fallback `close`), returns `null` otherwise.
- Produces: `fetchNepseIndex(fetchImpl)` reusing `fetchJson` retries and returning `null` on any failure.
- Produces: `liveIndexMarkup`, `liveIndexLoadingMarkup`, `liveIndexUnavailableMarkup`, `renderLiveIndex`, `initLiveIndex` in `js/ui/live-index.js`.

- [x] **Step 1: Write failing tests** in `tests/nepse-index.test.mjs` for payload shapes, case-insensitive row selection, `close` fallback, invalid payloads, and `fetchNepseIndex` success/failure paths.
- [x] **Step 2: Write failing UI tests** in `tests/ui-live-index.test.mjs` for markup (value, glyphs, colors, range marker, escaping, states) and `initLiveIndex` painting, stale handling, and event delegation.
- [x] **Step 3: Implement** config constants, normalizer, and fetcher, then `js/ui/live-index.js`, and pass the tests.
- [x] **Step 4: Wire the UI** — add the `#live-index` section above the market summary in `index.html`, call `initLiveIndex` in `js/app.js` `init()` independently of `loadScrips()`, and add `.live-index__value`/`.live-index__change` CSS.
- [x] **Step 5: Run the full test sweep** — all 11 test files pass.
- [x] **Step 6: Update spec doc** with the live index card section and expanded sweep command.
- [ ] **Step 7: Commit** — `git add js/config.js js/data/nepse-data.js js/ui/live-index.js index.html js/app.js assets/css/app.css tests/nepse-index.test.mjs tests/ui-live-index.test.mjs docs && git commit -m "feat: live NEPSE index hero card with 60s auto-refresh"`
