# NEPSE Live Index Worker

Cloudflare Worker that proxies the official NEPSE live index API with CORS for the GitHub Pages app.

## What it does

- Authenticates with `nepalstock.com`
- Fetches `GET /api/nots/nepse-index`
- Returns only the `NEPSE Index` row as a JSON array
- Adds `Access-Control-Allow-Origin: *`
- Caches the response at the Cloudflare edge for 20 seconds

Endpoint: `https://<worker-name>.<your-subdomain>.workers.dev/`

## Deploy (free Cloudflare plan)

```sh
cd worker
npx wrangler@latest login
npx wrangler@latest deploy
```

Copy the deployed `*.workers.dev` URL into `NEPSE_INDEX_PROXY_URL` in `../js/config.js`:

```js
export const NEPSE_INDEX_PROXY_URL = 'https://nepse-live-index.<your-subdomain>.workers.dev/';
```

The frontend polls the Worker every 30 seconds. If the Worker fails, it falls back to the hourly
`yonepse` snapshot so the card still renders.

## Local check

```sh
npx wrangler@latest dev
```

Or directly against the real upstream from the repository root:

```sh
node --input-type=module -e "import w from './worker/src/index.js'; const r = await w.fetch(new Request('https://local.test/')); console.log(r.status, await r.text());"
```
