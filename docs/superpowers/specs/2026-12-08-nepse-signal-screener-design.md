# NEPSE 30-Day Signal & Top 10 Screener — Design Spec

Date: 2026-12-08
Status: Approved in conversation (pending written review)

## 1. Purpose

A production-grade, zero-build single-page web app that analyzes YONEPSE-backed NEPSE market data,
with a deterministic 25-scrip mock dataset fallback for offline or failed data loads, and presents a
30-day momentum signal (BUY / SELL / HOLD), a Top 10 monthly leaderboard, a full market screener, and
a per-scrip detail modal with a Chart.js price-vs-SMA chart and a Nepal P&L calculator. Educational
tool; not financial advice.

Stack (agreed): semantic HTML5, Bootstrap 5.3.x (CSS + JS bundle) via CDN, custom CSS design tokens,
GSAP 3.12.x for micro-animations, Chart.js 4.4.x, native ES6 modules. No build step, no Tailwind.
Served with `python3 -m http.server` (ES modules require http://, not file://). Local Node is v14,
which rules out Vite/esbuild — this is intentional.

## 2. File layout

```
StockAnalysis/
├── index.html
├── assets/css/tokens.css      # design tokens, light+dark via [data-bs-theme]
├── assets/css/app.css         # components, range bar, pulse, sticky column, focus-visible
├── js/app.js                  # entry: fetch → compute → render → bind
├── js/config.js               # thresholds, fee rates, sector list, YONEPSE endpoints, CDN notes
├── js/data/nepse-data.js      # async fetchNepseData(), YONEPSE normalization + seeded fallback
├── js/core/analysis.js          # pure: metrics, signals, momentum score
├── js/core/market-prediction.js # pure: next-session market bias projection
├── js/core/profit-loss.js       # pure: broker/SEBON/DP/CGT math
├── js/ui/theme-toggle.js
├── js/ui/kpi-cards.js
├── js/ui/market-prediction.js   # full-width market bias summary card
├── js/ui/top10.js
├── js/ui/screener.js
├── js/ui/detail-dialog.js
├── js/ui/calculator.js
├── js/utils/format.js
└── tests/                       # node assert tests (Node 14 compatible): analysis, format, nepse-data,
                                 # nepse-live-data, profit-loss, screener, ui-security, market-prediction,
                                 # ui-market-prediction
```

Conventions: kebab-case filenames, camelCase functions, SCREAMING_SNAKE_CASE constants. DOM behaviour
binds to `js-` prefixed classes only; state classes use `is-` prefix. Bootstrap utilities handle
spacing/layout; custom classes (BEM-ish, `c-` prefix) handle appearance.

## 3. Design tokens (tokens.css)

CSS custom properties on `:root` (light) overridden under `[data-bs-theme="dark"]`:
`--bg-surface`, `--bg-card`, `--text-primary`, `--text-muted`, `--border-subtle`, `--signal-buy`,
`--signal-sell`, `--signal-hold`, plus `--focus-ring`, `--ease-out-expo: cubic-bezier(0.16,1,0.3,1)`.
Bootstrap's `data-bs-theme` attribute on `<html>` drives both Bootstrap components and our tokens.
Theme choice persisted in `localStorage` key `nepse-theme`; default from `prefers-color-scheme`.
All numeric cells use `font-variant-numeric: tabular-nums` via a `.num` utility.

## 4. Data layer (nepse-data.js)

`async fetchNepseData(fetchImpl, options)` — the single API swap point. In the browser it fetches YONEPSE
public JSON data from `js/config.js`, with injected `fetchImpl` for tests, and falls back to the seeded
mock dataset when the endpoint is unavailable, returns too few usable scrips, or throws. Resolves to
either the live normalized NEPSE universe or the deterministic 25-scrip fallback: NABIL, NTC, UPPER,
SHIVM, NRIC, CIT, GBIME, CHCL, HDL, NLIC, CBBL, UNL, BPCL, SANIMA, API, SCB, EBL, NICA, SHPC, NIL, IGI,
DDBL, FOWAD, NIFRA, HRL.

YONEPSE data sources:
- Quotes: `https://raw.githubusercontent.com/Shubhamnpk/yonepse/main/data/nepse_data.json`
- Securities metadata: `https://raw.githubusercontent.com/Shubhamnpk/yonepse/main/data/other/securities.json`
- LTP manifest: `https://raw.githubusercontent.com/Shubhamnpk/yonepse/main/data/ltp/manifest.json`
- Monthly LTP shards: `https://raw.githubusercontent.com/Shubhamnpk/yonepse/main/data/ltp/monthly/YYYY-MM.json`

Live records are normalized into the same `ScripRecord` shape used by the analysis and UI layers. Sector
options are derived from loaded scrips, falling back to the static `SECTORS` list when no live sectors
are available. All externally sourced strings rendered into HTML must be escaped.

Each scrip: `symbol, companyName, sector, ltp, prevClose, high30d, low30d, price30dAgo,
avgVolume30d, todayVolume, rsi14, sma20, history30d[{date,close}]`.

Determinism: mulberry32 PRNG seeded per symbol. Each symbol has a profile (bullish / bearish /
ranging) and a sector-appropriate base price and volume scale. A 30-day close path is generated per
profile, then **derived** for consistency: `ltp` = last close, `prevClose` = 2nd last, `price30dAgo`
= first close, `high30d`/`low30d` = max/min of series, `sma20` = mean of last 20 closes, `rsi14` =
Wilder's RSI over the series, volumes random-walked around a sector baseline with `todayVolume`
inflated for bullish profiles. Seeds/profiles are hand-tuned so the loaded board yields roughly
6 GREEN, 5 RED, remainder HOLD — verified by test. Dates are the last 30 calendar days ending today.

## 5. Analysis engine (analysis.js) — pure, well-commented

- `returnPct(s) = (ltp - price30dAgo) / price30dAgo * 100`
- `volumeSurge(s) = todayVolume / avgVolume30d`
- `rangePosition(s) = (ltp - low30d) / (high30d - low30d) * 100` (guard: range 0 → 50)
- `evaluateSignal(s)` returns `{ signal, reasons[] }`:
  - **BUY** when ALL: `ltp > sma20`, `returnPct > 3`, `45 <= rsi14 <= 68`, `todayVolume >= avgVolume30d`.
  - **SELL** when EITHER: `rsi14 > 72 AND ltp >= high30d * 0.98`, OR `ltp < sma20 AND returnPct < -5`.
  - otherwise **HOLD**. Reasons array records each check's pass/fail with values for the modal breakdown.
  - The BUY and SELL condition sets are mutually exclusive (BUY needs `ltp > sma20` & `rsi14 ≤ 68`; SELL branches need `ltp < sma20` or `rsi14 > 72`), so precedence is unambiguous.
- `momentumScore(s)` = `0.45*norm(returnPct, -15, +40) + 0.30*min(volumeSurge,3)/3 + 0.25*norm(pctAboveSma, -10, +15)`,
  where `norm(v,a,b)=clamp((v-a)/(b-a),0,1)`, `pctAboveSma = (ltp - sma20)/sma20*100`. Top 10 = sorted desc.
- `sectorLeader(annotated)` → sector with highest mean `returnPct` (for the KPI card).

## 6. UI components

1. **Header** (`<header>`): title, last-updated timestamp (`Asia/Kathmandu` time, `Intl`), theme toggle button (`aria-label`, sun/moon).
2. **KPI cards** (`<section aria-labelledby>`): Total Analyzed, Green Signals, Red Signals, Top Sector. GSAP count-up (500ms) on initial data load (KPI counts are market-wide, so screener filters do not re-trigger them).
2b. **Market bias** (`<section aria-labelledby="market-prediction-heading">`): full-width card rendered into `#market-prediction`, headed **Next Session Bias**. `predictNextSessionBias(annotated)` combines signal balance (`0.30`), trend breadth above SMA20 (`0.25`), average 30D return (`0.25`), volume participation (`0.10`), and RSI pressure (`0.10`) into a clamped score. Bias is **Bullish** for score `>= 0.25`, **Bearish** for score `<= -0.25`, otherwise **Neutral**; confidence is `abs(score) * 100` rounded to an integer. Median RSI above 68 applies an overbought penalty, and the card lists weighted drivers above `0.05`. The card also displays an escaped `explanation` paragraph beneath the confidence value, naming the top drivers and whether they point higher, lower, or in opposite directions. Insufficient data renders a neutral card with `Not enough analyzed scrips yet`. The section displays the disclaimer: `Algorithmic projection based on 30-day market behavior — not financial advice.`
3. **Top 10 leaderboard** (`<section>`): ranked #1–#10 — rank badge, symbol, sector, LTP, 30D %, range bar (mini horizontal bar with low/high labels + marker at rangePosition), volume surge `1.8×`, signal badge. BUY badges carry a 2.5s CSS radial pulse dot. Rows are buttons (click + Enter open the modal).
4. **Screener** (`<section>`): search input (200ms debounce, symbol/company), pill filters All/Green/Red/Hold (`aria-pressed`, `role="group"`), sector `<select>`, table with `scope="col"` sortable headers (30D %, LTP, RSI, Volume Surge; `aria-sort`), `overflow-x: auto` wrapper, sticky first column (`position: sticky; left: 0`) under `md`. Result count in `aria-live="polite"`.
5. **Detail modal**: native `<dialog>` via `showModal()` (Esc closes natively). Contents: Chart.js line — 30-day close vs SMA20 overlay, 600ms draw, theme-aware colors, destroyed/recreated per open. Signal breakdown bullets from `reasons[]`. P&L calculator: inputs buy price (prefilled prevClose) + quantity (default 10); sells at LTP; holding toggle ≤365d → CGT 7.5%, >365d → 5%. Outputs: buy cost incl. 0.36% commission, sell proceeds after 0.36% + 0.015% SEBON + Rs.25 DP, CGT on net gain, net P&L and net receivable NPR. Tab-trapped by `<dialog>`; focus returns to trigger.
6. **Footer**: disclaimer — algorithmic technical analysis, educational only, not financial advice.

Badges never rely on color: `▲ BUY`, `▼ SELL`, `● HOLD` text+glyph always present.

## 7. Animation policy (GSAP)

- Entrance: `gsap.from` staggered fade + `translateY(8px)→0`, 250ms, `--ease-out-expo`, on KPI cards then Top-10 rows.
- Count-ups: tween a proxy object, 500ms, `onUpdate` formats via utils.
- Hover: 150ms CSS transitions (transform/opacity/box-shadow only).
- Pulse: CSS `@keyframes` scale/opacity, 2.5s ease-in-out infinite, BUY dots only.
- Reduced motion: `gsap.matchMedia()` — under `(prefers-reduced-motion: reduce)` all GSAP tweens are skipped (final state applied instantly), pulse disabled, Chart.js `animation: false`; CSS block mirrors the rule.

## 8. Error handling

- `fetchNepseData` failure → fall back to deterministic mock data so the page remains usable; app-level
  retry can still be exposed if the provider rejects completely.
- Invalid live payloads, missing quote rows, or too few normalized scrips → fall back to mock data.
- Empty screener results → friendly empty state row ("No scrips match…" ), announced via aria-live.
- Calculator: invalid/non-positive inputs → field-level error text, no NaN output.
- Chart destroyed on dialog close to prevent canvas leaks.

## 9. Testing

`node tests/<name>.test.mjs` (assert, Node 14 OK): BUY requires all four conditions; SELL both
branches; HOLD default; mock dataset yields expected signal mix (6/5/remainder); momentum ranking
order; norm clamping; rangePosition zero-range guard; P&L math against a hand-computed case (e.g. buy
100 × Rs.500, sell Rs.550, short-term → exact fee/CGT totals); screener filters/sorters; YONEPSE live
normalization with injected fetch and offline fallback; HTML escaping and dynamic sector option
generation; next-session bias bullish/bearish/neutral cases, overbought penalty, confidence bounds,
insufficient data, UI markup escaping, renderer container behavior, and index/app wiring. Manual browser
pass: theme persist, keyboard nav, dialog Esc, reduced-motion (emulated), mobile sticky column, market
bias card rendered between Market summary and Top 10.

Full automated sweep:
`node tests/market-prediction.test.mjs && node tests/ui-market-prediction.test.mjs && node tests/analysis.test.mjs && node tests/format.test.mjs && node tests/nepse-data.test.mjs && node tests/profit-loss.test.mjs && node tests/screener.test.mjs && node tests/nepse-live-data.test.mjs && node tests/nepse-index.test.mjs && node tests/ui-live-index.test.mjs && node tests/ui-security.test.mjs`

## 10. Live NEPSE index card (live-index.js)

A hero card at the top of `<main>` (section `aria-labelledby="live-index-heading"`, render target
`#live-index`) shows the live NEPSE Index from `YONEPSE_INDICES_ENDPOINT`
(`data/market/indices.json`). `buildIndexSnapshotFromPayload(rows)` selects the `NEPSE Index` row
case-insensitively, requires a finite `currentValue` (fallback `close`), and normalizes change,
percent change, intraday high/low, previous close, 52-week bounds and `generatedTime`.
`fetchNepseIndex(fetchImpl)` reuses `fetchJson` retry behavior and returns `null` on any failure.
`initLiveIndex(container, fetchImpl)` paints loading/unavailable/stale states, polls every
`LIVE_DATA.indexPollMs` (60s) while `document.visibilityState === 'visible'`, and exposes a manual
Refresh button (`.js-live-index-refresh`) with disabled/spinner-free busy state. Up/down coloring
uses `--market-rise`/`--market-fall`; the 52-week bar reuses `.c-range`/`.c-range__marker`.
`generatedTime` is displayed as an escaped raw string (`Data as of … NPT`). Wiring in `init()`
runs independently of `loadScrips()` so the card works even if the screener dataset fails.

## 11. Non-goals

Tick-by-tick real-time market data, guaranteed exchange-authoritative data, user accounts, server,
bundler, i18n, dividend/corporate action modeling, portfolio persistence.
