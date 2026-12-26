# Nepal Gold Price — Official FENEGOSIDA Rate Design

Date: 2026-12-26
Status: Approved in conversation (Option A)

## Purpose

Replace the estimated Nepal gold price with the exact rate published by the
Federation of Nepal Gold and Silver Dealers' Association (FENEGOSIDA), shown
with its publication date and source.

Today's official rate (Saturday, 26 December 2026 NPT; latest publication is
Friday, 25 December 2026):

- 24K fine gold (छापावाल): Rs. 248,400 per tola
- 24K fine gold per 10g: Rs. 212,965
- Previous rate: Rs. 248,100 per tola (+Rs. 300)

## Problem with the current implementation

`js/data/gold-data.js` and `js/ui/live-gold.js` derive a Nepal price from
international gold (USD/troy oz), USD/NPR forex, and assumed customs duty/VAT.
The result is an estimate, not the Nepal market rate, and the card shows
`NPR —` when forex fails. The card also shows an unsupported "tomorrow's Nepal
gold" probability based on international spot movement.

## Approach chosen (Option A)

FENEGOSIDA exposes the official daily data at:

`https://api.fenegosida.org/api/website/v1/Dashboard/today`

The endpoint only allows browser CORS requests from `https://fenegosida.org`,
so the existing Node dev server will expose a same-origin proxy route:

`GET /api/nepal-gold`

The server fetches the FENEGOSIDA endpoint, validates the response is a
non-empty JSON array, and returns it with `Cache-Control: no-store`. Upstream
failures return HTTP 502 with a small JSON error body.

The browser module fetches `/api/nepal-gold`, normalizes the two 24K fine-gold
rows (per tola and per 10g), validates positive finite values and a valid
publication timestamp, and caches the last successful official snapshot in
`localStorage`. On fetch failure it serves that cached snapshot marked
`stale: true`, or returns `null` when no cache exists. It never generates a
replacement or indicative price.

## UI behaviour

The card heading changes from "International Gold Price" to **Nepal Gold Price
— 24K Fine Gold**.

Primary display:

- `Rs. 2,48,400 / tola`
- `Rs. 2,12,965 / 10g`
- Daily change from FENEGOSIDA's previous rate, e.g. `▲ Rs. 300 (+0.12%) vs previous rate`
- Publication timestamp in NPT and `Source: FENEGOSIDA`

States:

- Loading: disabled Refresh button and `Loading…`
- Live/cached official data: rendered values; stale cache shows `Showing last published rate`
- Unavailable (no fetch and no cache): clear message and enabled Refresh button

Polling changes from 30 seconds to 5 minutes because FENEGOSIDA publishes a
daily rate. The Refresh button remains usable.

The international USD/oz row, assumed customs/VAT breakdown, and
"Tomorrow's Nepal gold" probability are removed. The card only presents the
official Nepal rate.

## Non-goals

- Silver prices
- Historical charts
- Real-time tick-by-tick gold trading prices
- Static-hosting proxy functions or third-party CORS proxies
- Jewellery making charges

## Testing

- Server proxy: calls the official URL, returns payload on success, rejects
  HTTP/network/invalid-shape failures; route returns 200/502.
- Data module: parses the real FENEGOSIDA row shape, rejects missing/invalid
  gold rows or dates, caches successful snapshots, serves stale cache on
  failure, returns `null` with no cache.
- UI: exact NPR values, positive/negative/zero/missing change, publication
  timestamp/source, loading/stale/unavailable states, and preservation of last
  data after a failed refresh.

## Files

- Create: `scripts/nepal-gold-proxy.mjs`
- Modify: `scripts/dev-server.mjs`
- Rewrite: `js/data/gold-data.js`
- Rewrite: `js/ui/live-gold.js`
- Create: `tests/nepal-gold.test.mjs`
- Create: `tests/ui-nepal-gold.test.mjs`
