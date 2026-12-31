# p2p-share

**Peer 2 Peer**: send files straight from one browser to another at **https://simplep2p.com**. Nothing is uploaded: the file goes over a WebRTC data channel between the two browsers, end-to-end encrypted. A Cloudflare Worker serves the page and introduces the two browsers; it never sees file contents.

## How it works

- `/`: pick files, or type or paste text, to get a link like `/t/k3m9x2pq7r`, a QR code and a six-character code like `7KP4XN`. The sender's tab must stay open while they download.
- `/7KP4XN`: a short code typed as a path. `404.html` sends it to `/?code=7KP4XN`, and the home page looks it up.
- `/t/<code>`: the receive page. Several files arrive as one zip (stored, built in the browser as they land; streamed to disk with the File System Access API above 500 MB), or as separate files if the receiver picks that.
- Installable: `manifest.webmanifest` with a share target. `sw.js` catches the shared files or text (`POST /share`) in the browser, holds them in memory until the page asks, and caches nothing. If a share ever reaches the Worker, it redirects to `/?share=lost` without reading the body.
- `/board` and `/code`: a whiteboard and Code share (a shared code page), alone or in a room (see Rooms below).
- `/faker`, `/sketch`, `/chain`, `/tug`, `/moonwalk`, `/tictactoe`, `/meet`, `/know` and `/finish` (these three for two): games for up to 10 with voice chat. What they share (seats, voice, sounds, the cartoon) is in `public/party/`; the games for two also share `pair.js`, `duo.js` and `card.js`; each game adds its rules in `game.js` and its screen in `main.js`. The rules and the voice mix (`public/voice/voice.js`) run in the host's tab. Each game also has cameras, four at most (`public/party/video.js`): each picture goes straight to each player and never uses the relay.
- `/phone`: phone and computer, files and text both ways: a room with a second data line for files (`public/phone/parcel.js`, kept in memory until saved, 1 GB each).
- `/screen`: the host's screen to up to 9 people, on the room's own connections, with the whiteboard's call.
- `/scan`, `/sign`, `/split`: photos to a straight PDF (`scan/paper.js`), a drawn signature on a PDF, and who pays whom (`split/bill.js`; the whole bill is in the link, after the #).
- `/record`, `/passport`, `/invoice`: a screen recorder (MediaRecorder, kept in memory until saved, 2 GB at most), a photo cut to a passport size with a sheet to print (`passport/sizes.js`), and an invoice (`invoice/sums.js` adds up, `page.js` lays out, `draw.js` draws the same list as SVG for the preview and into the PDF).
- `/games`: every game on one page, Naman's for friends and Avni and Kabir's for two. A new game goes here too.
- `/walkie`: a walkie-talkie for 2 to 10, one person at a time (`public/walkie/channel.js`), on the same voice mix.
- `src/worker.js` routes requests; each feature has its own folder (`links/`, `codes/`, `guard/`, `relay/`, `stats/`). The Durable Objects:
  - `Room` Durable Object, one per link. Holds the file list (name, size, type), the sender's key, and the WebSockets that pass WebRTC offers, answers and candidates. It ends 90 s after the sender's tab goes away, after 24 h, or on Stop sharing.
  - `Stats` Durable Object, a singleton. Anonymous daily totals, kept 400 days: links made (and whether they came from a receiver's "Send your own" or the share menu), download attempts, and how each ended (finished on the same network, over the internet or through the relay; failed to connect or dropped; left early). Each link keeps its tally and adds it when it ends. The receiver reports its outcome over its WebSocket. Read with `scripts/stats.py [days]`, which sends `.stats-key` (git-ignored) as `Authorization: Bearer` to `GET /api/stats`; the Worker secret `STATS_KEY` must match.
  - `Code` Durable Object, one per short code. Maps the code to a link for up to an hour, and is deleted when the link ends.
  - `Guard` Durable Object, a singleton. Caps new links and code lookups per network per hour (it stores hashed IPs only) and relay credentials per day.
- `public/`: the tool (`index.html`, with an inline QR encoder), the guide (`how-it-works.html`), `privacy.html`, `404.html`, the shared stylesheet `site.css` (the Express Line system, see DESIGN.md), the Overpass fonts, and security headers in `_headers`.
- `wrangler.jsonc` runs the worker first for `/t/*` and `/api/*`. This is required: with `not_found_handling: "404-page"`, Cloudflare would otherwise answer browser navigations to receive links with the 404 page.

## Rooms: whiteboard and code share

The person who starts a room is the host. Every guest connects browser to browser to the host's tab, and the host puts all changes in one order and passes them on. The server only introduces the browsers, with the same `Room` object, codes and relay as file links, so contents never reach it. Up to 50 guests (file links: 8 at a time); the host uploads every change once per guest, so their connection is the real limit. The host chooses whether everyone can edit, before sharing and at any time after. The room ends with the host's tab; guests keep their copy.

- `public/rooms/`: `connection.js` (host and guest, reconnecting, view only), `panel.js` (the Share panel), `wire.js` (cuts long messages up), `qr.js`.
- `public/call/`: the call in a room, for up to 10 of the people there with four cameras. It is joined by choice and fetched only once there is a room. `rules.js` runs in the host's tab; `call.js` is the bar, and adds a voice to the line a guest already has. Voices and pictures are the ones the games use (`public/voice/`, `public/party/video.js`, `faces.js`).
- `public/board/`: `store.js` (every change, sending, undo), `items.js` (what an item is, limits, checks on what others send), `geometry.js` (picking, exact erasing), `tools.js`, `paint.js`, `view.js`, `toolbar.js`, `files.js`, `main.js`.
- `public/compare/` (`/compare`): two texts side by side. `diff.js` finds the fewest changes, by line and then by word.
- `public/pdf/`, `image/`, `redact/`, `lock/`, `jwt/`, `csv/`, `regex/`, `cron/`, `qr/`: one tool each, all inside the browser. They share `public/shared/files.js` and `tools.css`; the logic of each is a module of its own, tested in `test/utilities.test.mjs` and `test/everyday.test.mjs`. `pdf/vendor/` holds pdf-lib 1.17.1 (MIT) and PDF.js 6.5.438 (Apache 2.0), loaded only when a file is opened.
- `scripts/menu.mjs`: the Tools & games menu. Change it there, then `npm run menu` writes it into every page.
- `public/code/` extras: `detect.js` (guesses the language), `json.js` (checks and lays out JSON), `yaml.js` with `vendor/js-yaml.min.js` 4.3.3 (MIT, fetched only for YAML), `markdown.js`, `preview.js` (the sealed frame: never both `allow-scripts` and `allow-same-origin`), `helpers.js` (buttons and the bar for each language), `looks.css` (colour themes).
- `public/code/`: `ot.js` (edits as data: apply, combine, rebase), `doc.js` (one person's copy and undo), `session.js` (ties it to the room), `editor.js`, `languages.js`, `main.js`.
- `public/shared/`: helpers and the full-screen layout both pages use.
- `npm test` runs the logic tests. The browser tests with several people are in the workspace's `qa/rooms-*.mjs` and `qa/tools-*.mjs`.

## Ads on guide pages

AdSense publisher `ca-pub-7301948915179677` (applied 2026-12-10). Ads load only on `/how-it-works`, never on the send or receive screens.

- `index.html` carries only the `google-adsense-account` meta tag (ownership; loads nothing).
- `how-it-works.html`: `<meta name="ads-client">` holds the ID, so the AdSense script loads there. Each of the two `<aside data-ad>` slots stays hidden until its `<ins>` gets a `data-ad-slot="…"` ad-unit ID (create display units in AdSense after approval), and hides itself again when Google leaves it unfilled.
- `public/ads.txt` lists the publisher.
- `_headers` gives `/how-it-works` its own CSP (removes the global one with `! Content-Security-Policy` first, or both apply and the stricter one blocks ads) and a `strict-origin-when-cross-origin` referrer policy. Check the browser console after changes; Google changes these hosts.
- Keep a Google-certified consent message on (AdSense > Privacy & messaging) for the EEA, UK and Switzerland, and keep the Ads section of `privacy.html` true.

### API

| Route | |
|---|---|
| `POST /api/room` `{files:[{name,size,type,note?}]}` | Returns `{id, key, code, codeExp}`. `note:true` on a single file marks it as text. `{kind:"board"}` or `{kind:"code"}` instead of files starts a room. |
| `GET /api/stats?days=30` | Daily totals and rates. Needs `Authorization: Bearer <STATS_KEY>`; 404 otherwise. |
| `GET /api/code/:code` | Returns `{id}`, 404 for an unknown code, or 429 after 30 wrong codes an hour from one network. |
| `POST /api/newcode/:id` `{key}` | Issues a fresh short code for the link. Returns `{code, codeExp}`. |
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
4. Check `https://simplep2p.com/api/relay`, then test with `https://simplep2p.com/?relay=1`, which forces the relay.

For local testing, `DEV_TURN_API`, `DEV_GRAPHQL_URL` and `DEV_WATCH_MS` in `.dev.vars` point the Worker at mocks and speed up the watchdog. They are never set in production.

## Develop and deploy

Every push to `main` deploys to the live site through Cloudflare Workers Builds. Work on a branch and merge once the local tests pass. `npm run deploy` still works by hand, but the next push replaces it with what is on `main`.

```
npm install
npm run css      # after every change to site.css: the home page carries a copy of it inside index.html
npm run dev      # http://localhost:8787 (Durable Objects run locally)
npm run deploy   # personal Cloudflare account; custom domains simplep2p.com, www.simplep2p.com and p2p.namanbisht.com
npm run tail     # live logs
```

`www.simplep2p.com` and `p2p.namanbisht.com` 301-redirect to `https://simplep2p.com` (same path and query) via Cloudflare Redirect Rules on each zone; `/api/*` on p2p.namanbisht.com is not redirected, so tabs opened on the old address keep working. Until 2026-12-13 the app lived at the root of namanbisht.com, which is the owner's portfolio again: the portfolio Worker sends old Peer 2 Peer paths there (`/t/*`, `/how-it-works`, short codes) to simplep2p.com and passes `/api/*` to this Worker through a service binding.

Limits are set in `wrangler.jsonc` vars: `ROOMS_PER_IP_HOUR` (60) and `TURN_DAILY_CAP` (300). The site runs within the Workers Free plan. It uses SQLite-backed Durable Objects with WebSocket hibernation, so idle links cost no duration.
