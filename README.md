# NEPSE 30-Day Signal & Top 10 Screener

A single-page web application for Nepal Stock Exchange (NEPSE) market intelligence — featuring 30-day technical signals, a momentum Top 10 leaderboard, top losers, a full screener, per-scrip detail with Chart.js, a Nepal P&L calculator, and live gold pricing.

Live site: https://meprap.github.io/stock-analysis/

---

## Features

### Share & Gold (live prices)
- **NEPSE Index** — live index value, intraday change, high/low, previous close, 52-week range with a range bar
- **Nepal Gold Price — 24K Fine Gold** — exact official rate from FENEGOSIDA (Federation of Nepal Gold and Silver Dealers' Association), per tola and per 10g, with daily change vs previous rate, publication date, and source
- **International Gold Price** — live USD/troy ounce spot price with change and a next-session up/down probability

### Market Summary (KPI cards)
- Total scrips analyzed, green (BUY) signals, red (SELL) signals, and top sector
- Animated count-up entries on initial load

### Tomorrow's Market Outlook
- Next-session bias (Bullish / Bearish / Neutral) with confidence percentage
- Weighted driver breakdown: buy/sell balance, trend breadth above SMA20, 30-day return trend, volume participation, RSI pressure, and RSI overbought penalty
- Plain-language explanation of what's driving the bias

### Top 10 Momentum Scrips
- Ranked #1–#10 by momentum score
- Rank badge, symbol, sector, LTP, 30-day return, 30-day range bar (low/high markers + position), volume surge, and signal badge
- BUY rows pulse for 2.5 seconds

### Top 10 Losers
- Ranked by lowest 30-day return
- Same column layout as the momentum leaderboard

### Screener
- Search by symbol or company name (debounced)
- Signal filters: All / Buy / Sell / Hold (pill toggles)
- Sector dropdown (dynamically populated from loaded data)
- Sortable table headers: LTP, 30D Return, RSI (14), Volume Surge
- Empty-state row when filters match nothing
- Sticky symbol column on small screens

### Scrip Detail Dialog
- Native `<dialog>` modal (Esc closes, focus returns on close)
- Header with symbol, company, sector, and signal badge
- Key stats: LTP, prev close, 30D high/low, RSI(14), SMA20, avg volume, volume surge
- Signal breakdown — pass/fail for each BUY/SELL condition with icons and details
- Chart.js line chart — 30-day close price vs SMA20 overlay, theme-aware colors, destroyed/recreated per open
- P&L calculator — buy price (prefilled from prev close), quantity (default 10), holding period toggle (≤365 days → 7.5% CGT, >365 days → 5%), buy cost incl. 0.36% broker commission, sell proceeds after 0.36% commission + 0.015% SEBON + Rs. 25 DP charge, CGT on net gain, net P&L, net receivable

### Gold Price (Nepal market)
- Exact official rate published by FENEGOSIDA, not an estimate
- Per tola and per 10g in NPR
- Daily change vs previous rate with up/down glyph and color
- Publication timestamp in NPT and source attribution
- Falls back to the last published rate when the upstream is unavailable
- Updates every 5 minutes; manual Refresh button

### Accessibility & UX
- Skip-to-content link
- `aria-live` polite regions for dynamic updates
- `scope="col"` table headers
- `:focus-visible` outlines
- `prefers-reduced-motion` respected — animations disabled, pulse disabled, Chart.js animation off
- Light/dark theme toggle persisted in `localStorage`
- All externally sourced strings HTML-escaped

---

## Data Sources

| Data | Source | Notes |
|------|--------|-------|
| NEPSE scrip data | YONEPSE (raw.githubusercontent.com) | Falls back to a deterministic 25-scrip mock dataset if live data fails |
| NEPSE Index | YONEPSE market indices | 30-second polling while tab is visible |
| Nepal gold (24K fine) | FENEGOSIDA API | Exact official daily rate per tola and per 10g |
| International gold | api.gold-api.com | Live USD/troy ounce spot price |
| Published date/time | FENEGOSIDA / API timestamps | Displayed in Asia/Kathmandu (NPT) |

FENEGOSIDA publishes benchmark rates once per trading day (Sunday–Friday, typically before noon NPT). Saturdays show the last published rate.

---

## Tech Stack

- Semantic HTML5, vanilla ES modules (no build step for JS)
- Bootstrap 5 utilities via local Sass compile (no Bootstrap JS or component CSS)
- Sass 1.109 for CSS (`npm run build:css`)
- GSAP 3.12.5 (CDN) — animations and KPI count-ups
- Chart.js 4.4.4 (CDN) — detail-dialog price vs SMA20 chart
- Native `<dialog>` for scrip detail modal
- Node built-in test runner (`node --test`)

---

## Scripts

```bash
# Start dev server with live reload (port 8000)
npm run dev

# Compile Sass to CSS
npm run build:css

# Run full test suite (compiles CSS first)
npm test

# Watch Sass for changes
npm run watch:css
```

---

## Gold Price Architecture

Nepal gold pricing uses two paths depending on hosting:

1. **Local development** — `/api/nepal-gold` proxy route in `scripts/dev-server.mjs` fetches FENEGOSIDA directly (FENEGOSIDA restricts cross-origin browser requests).
2. **GitHub Pages (static)** — `data/nepal-gold.json` is updated every 6 hours by `.github/workflows/fetch-nepal-gold.yml`, which calls the FENEGOSIDA API and commits changes. The client reads it same-origin, so no CORS proxy is needed.

The client tries the proxy first, then the static JSON, then the last cached snapshot. No estimated price is ever shown.

---

## Disclaimer

Algorithmic technical analysis for education only — not financial advice. Gold rates are FENEGOSIDA published reference rates; actual shop prices may differ once making charges, wastage, and taxes are added.
