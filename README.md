# p2p-share

**Peer 2 Peer**: send files straight from one browser to another at **https://p2p.namanbisht.com**. Nothing is uploaded: the file goes over a WebRTC data channel between the two browsers, end-to-end encrypted. A Cloudflare Worker serves the page and introduces the two browsers; it never sees file contents.

## How it works

- `/`: pick files to get a link like `/t/k3m9x2pq7r`, plus a QR code. The sender's tab must stay open while they download.
- `/t/<code>`: the receive page.
- `src/worker.js`:
  - `Room` Durable Object, one per link. Holds the file list (name, size, type), the sender's key, and the WebSockets that pass WebRTC offers, answers and candidates. It ends 90 s after the sender's tab goes away, after 24 h, or on Stop sharing.
  - `Guard` Durable Object, a singleton. Caps new links per network per hour (it stores hashed IPs only) and relay credentials per day.
- `public/`: the tool (`index.html`, with an inline QR encoder), the guide (`how-it-works.html`), `privacy.html`, `404.html`, the shared stylesheet `site.css` (the Express Line system, see DESIGN.md), the Overpass fonts, and security headers in `_headers`.
- `wrangler.jsonc` runs the worker first for `/t/*` and `/api/*`. This is required: with `not_found_handling: "404-page"`, Cloudflare would otherwise answer browser navigations to receive links with the 404 page.

## Ads on guide pages (off until set up)

The guide has two hidden ad slots. Nothing loads until all of this is done:

1. Get an approved Google AdSense account for p2p.namanbisht.com.
2. Put the publisher ID in `public/how-it-works.html`: `<meta name="ads-client" content="ca-pub-XXXXXXXXXXXXXXXX">`.
3. Add `public/ads.txt` with the line AdSense gives you (`google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0`).
4. Allow Google's ad domains in the guide's CSP only (keep the tool page strict). In `_headers`, add a `/how-it-works` block that first removes the global policy with `! Content-Security-Policy` (otherwise both policies apply and the stricter one blocks ads), then sets a new `Content-Security-Policy` that keeps the global directives and adds `script-src 'self' 'unsafe-inline' https://pagead2.googlesyndication.com https://*.googlesyndication.com https://*.doubleclick.net https://*.google.com https://*.gstatic.com; img-src 'self' data: https:; frame-src https://*.doubleclick.net https://*.google.com https://*.googlesyndication.com; connect-src 'self' https://*.google.com https://*.doubleclick.net https://*.googlesyndication.com`. Check the result in the browser console; Google changes these hosts.
5. Turn on a Google-certified consent message (AdSense > Privacy & messaging) for the EEA, UK and Switzerland.
6. Update the Ads section of `privacy.html` to say ads are on.

### API

| Route | |
|---|---|
| `POST /api/room` `{files:[{name,size,type}]}` | Returns `{id, key}`. |
| `GET /api/room/:id` | Returns `{files, online}` (`online`: the sender's tab is connected), or 404 once closed. |
| `GET /api/ws/:id?key=K` | Sender WebSocket. |
| `GET /api/ws/:id` | Receiver WebSocket. The first message is `{t:"hello", peer, pkey}`. |
| `GET /api/ice/:id?key=K` or `?peer=P&pkey=PK` | Returns `{iceServers}`. |
| `POST /api/close/:id` `{key}` | Ends the link. |

## Relay for mobile data (optional, kept inside the free tier)

Direct connections fail on some networks, for example mobile carriers behind CGNAT. With a Cloudflare TURN key, the Worker hands out short-lived relay credentials, but only when someone actually connects. They last 3 h, are capped at `TURN_DAILY_CAP` sets a day, and are revoked when the link closes. Traffic stays end-to-end encrypted through the relay.

TURN is metered: the first 1,000 GB a month is free, then $0.05/GB. To keep it free, the `Guard` Durable Object enforces a budget:

- **Budget check:** before any credentials go out, it reads the account's TURN egress for the last 31 days from Cloudflare's GraphQL analytics, and refuses when that reaches `TURN_BUDGET_GB` (500 GB, half the free tier).
- **Watchdog:** while relay credentials are live, it re-reads usage every 5 minutes. At the budget it revokes every live credential, which stops billing immediately, and stops issuing.
- **Fail closed:** without the analytics token, or with usage unreadable for 30 minutes, the relay is off. Connections are then direct only.
- **Status:** `GET /api/relay` shows `{relay, usedGB, budgetGB}`.

To set it up (all three secrets are needed):

1. In the Cloudflare dashboard, go to Realtime > TURN Server and click Create. Copy the key ID and secret.
2. Create an API token under My Profile > API Tokens > Create Custom Token, with the permission Account > Account Analytics > Read, for this account only.
3. Store the secrets:
   ```
   npx wrangler secret put TURN_KEY_ID
   npx wrangler secret put TURN_KEY_API_TOKEN
   npx wrangler secret put CF_ANALYTICS_TOKEN
   ```
4. Check `https://p2p.namanbisht.com/api/relay`, then test with `https://p2p.namanbisht.com/?relay=1`, which forces the relay.

For local testing, `DEV_TURN_API`, `DEV_GRAPHQL_URL` and `DEV_WATCH_MS` in `.dev.vars` point the Worker at mocks and speed up the watchdog. They are never set in production.

## Develop and deploy

```
npm install
npm run dev      # http://localhost:8787 (Durable Objects run locally)
npm run deploy   # personal Cloudflare account; custom domain p2p.namanbisht.com
npm run tail     # live logs
```

Limits are set in `wrangler.jsonc` vars: `ROOMS_PER_IP_HOUR` (20) and `TURN_DAILY_CAP` (300). The site runs within the Workers Free plan. It uses SQLite-backed Durable Objects with WebSocket hibernation, so idle links cost no duration.
