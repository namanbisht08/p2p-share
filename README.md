# p2p-share

Send files straight from one browser to another at **https://p2p.namanbisht.com**. Nothing is uploaded: the file goes over a WebRTC data channel between the two browsers, end-to-end encrypted. A Cloudflare Worker serves the page and introduces the two browsers; it never sees file contents.

## How it works

- `/`: pick files to get a link like `/t/k3m9x2pq7r`, plus a QR code. The sender's tab must stay open while they download.
- `/t/<code>`: the receive page.
- `src/worker.js`:
  - `Room` Durable Object, one per link. Holds the file list (name, size, type), the sender's key, and the WebSockets that pass WebRTC offers, answers and candidates. It ends 90 s after the sender's tab goes away, after 24 h, or on Stop sharing.
  - `Guard` Durable Object, a singleton. Caps new links per network per hour (it stores hashed IPs only) and relay credentials per day.
- `public/`: the page (one HTML file with an inline QR encoder), the Onest font, and security headers in `_headers`.

### API

| Route | |
|---|---|
| `POST /api/room` `{files:[{name,size,type}]}` | Returns `{id, key}`. |
| `GET /api/room/:id` | Returns `{files}`, or 404 once closed. |
| `GET /api/ws/:id?key=K` | Sender WebSocket. |
| `GET /api/ws/:id` | Receiver WebSocket. The first message is `{t:"hello", peer, pkey}`. |
| `GET /api/ice/:id?key=K` or `?peer=P&pkey=PK` | Returns `{iceServers}`. |
| `POST /api/close/:id` `{key}` | Ends the link. |

## Relay for mobile data (optional)

Direct connections fail on some networks, for example mobile carriers behind CGNAT. With a Cloudflare TURN key, the Worker hands out short-lived relay credentials, but only when someone actually connects. The credentials last 12 h, are capped at `TURN_DAILY_CAP` sets a day, and are revoked when the link closes. Traffic stays end-to-end encrypted through the relay.

1. In the Cloudflare dashboard, go to Realtime > TURN Server and click Create. Copy the key ID and secret.
2. Store them as secrets:
   ```
   npx wrangler secret put TURN_KEY_ID
   npx wrangler secret put TURN_KEY_API_TOKEN
   ```
3. Test with `https://p2p.namanbisht.com/?relay=1`, which forces the relay.

TURN pricing: the first 1,000 GB a month is free, then $0.05/GB. Only traffic that actually goes through the relay counts.

## Develop and deploy

```
npm install
npm run dev      # http://localhost:8787 (Durable Objects run locally)
npm run deploy   # personal Cloudflare account; custom domain p2p.namanbisht.com
npm run tail     # live logs
```

Limits are set in `wrangler.jsonc` vars: `ROOMS_PER_IP_HOUR` (20) and `TURN_DAILY_CAP` (300). The site runs within the Workers Free plan. It uses SQLite-backed Durable Objects with WebSocket hibernation, so idle links cost no duration.
