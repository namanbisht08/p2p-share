# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Anyone on the internet who wants to get a file from one device to another person or device, now, without signing up for anything. Two roles meet on every transfer:

- **Sender:** picks one or more files at `/`, gets a link and a QR code, and passes them on by chat, the share sheet or a scan. Their tab has to stay open until the other side has everything.
- **Receiver:** opens `/t/<code>`, often on a phone after scanning the QR code. They may not know the site and did not choose it. They need to trust it quickly, press Download and get the file.

Common situations: phone to laptop, laptop to a friend, or a file too big for chat apps or email.

## Product Purpose

Send files straight from one browser to another. The file never goes to a server. It travels over an encrypted WebRTC data channel between the two browsers. The site only introduces the two browsers to each other. Success is the receiver holding the complete file quickly, with no account, install or upload wait, and the sender sure that nobody else kept a copy.

## Positioning

Nothing is stored. Files are not uploaded and the server never sees their contents. The signaling server knows only file names, sizes and types, and a link stops working as soon as the sender stops sharing or closes the tab. A hosted transfer service cannot truthfully claim this.

## Operating Context

- The sender keeps the tab open, so the page keeps the screen awake (wake lock), warns before leaving, and closes the link when the tab goes away.
- The two devices may share a Wi-Fi network or be on different networks, including mobile data behind carrier NAT. Speed depends on that path, usually the sender's upload. The receive page shows the path (same network, over the internet, or through the relay) and the round-trip time.
- Several receivers can open the same link. The sender sees each one's progress.
- Large files: in Chrome and Edge, files of 500 MB and up stream to disk through the save-file picker. Elsewhere they are held in memory, and the page warns above 2 GB.

## Capabilities and Constraints

- Sends files or text (a note travels as one file the receiver sees on the page). Each link also gets a six-character code that works for an hour.
- Several files download as one zip by default. The site installs as an app (Chrome, Edge, Android) and appears in the share menu; shared files stay in the browser.
- Up to 100 files per link and 8 people per link. A link ends 90 s after the sender's tab goes away, after 24 h, or on Stop sharing.
- Runs on Cloudflare Workers with Durable Objects for signaling, at simplep2p.com. It is currently set up to stay within free tiers. The relay (Cloudflare TURN) is optional, has a daily cap and a usage budget, fails closed, and is not yet switched on.
- No accounts. Rate limits store only hashed IPs. The zone's auto-injected Cloudflare Web Analytics beacon is blocked by the page's CSP.
- Static HTML pages sharing one stylesheet (`site.css`): the tool (`index.html`, with an inline QR encoder), the guide (`how-it-works.html`), `privacy.html` and `404.html`. Self-hosted fonts, strict security headers, no framework and no build step.
- Direction (decided 2026-12-10): grow organic search traffic with guide pages, monetised by ads on those guide pages only. The tool itself stays free of ads and tracking.

## Brand Commitments

- Name and home: **Peer 2 Peer**, at simplep2p.com since 2026-12-13, its own domain, kept apart from the owner's personal namanbisht.com (renamed from "Naman’s p2p", then briefly "Tab to Tab", on 2026-12-10; the owner chose Peer 2 Peer). Moved from p2p.namanbisht.com to the root domain on 2026-12-10 (the old address 301-redirects; the portfolio moved to namanbisht.com). The repository is `p2p-share`.
- Visual world: **Orbit** (approved by the owner 2026-12-30; replaces Express Line and the unshipped soft-geo look). File tiles orbit the headline, then everything resolves into one straight line between two browser windows, with the server off the line. Dark by default. The light switch is not saved, because the site promises to keep nothing in the browser. Type is Mona Sans and Overpass Mono. The system lives in `public/site.css` and is recorded in DESIGN.md.
- Mark: the letters P2P standing on one green track, with the 2 drawn as the line itself (the 2's tail runs into the track joining the two P's). The favicon and app icon are the same mark in white on a green square. The mark is used only for the favicon and app icon; the signage band shows the wordmark "Peer 2 Peer" alone (the 2 in green).
- Avatar: Naman's photo appears only in the footer credit, "Made by Naman Singh Bisht", which links to his LinkedIn profile. It never appears near files or the receive flow, because anyone can send with this site and a receiver must not think Naman sent the file.
- No company branding of any kind.
- Ads: Google AdSense only on guide pages (`/how-it-works` and future guides), never on the send screen or receive links. Off until a publisher ID is put in `<meta name="ads-client">`; turning it on also needs the CSP change, `ads.txt` and an EEA/UK consent banner (see README).
- Voice: plain, short, sentence-case copy that says what is happening and what the person must do. For example, "Send a file straight to their browser" and "Keep this tab open until they have it." No hype, no exclamation marks.

## Evidence on Hand

- The working product and its source: `public/index.html` and `src/worker.js`.
- Measured: a 100 MB transfer between two browsers on one machine finished in about 8 s with matching checksums (December 2026).
- There are no users, testimonials, usage numbers, press or benchmarks across real networks. Do not invent any.

## Product Principles

1. **Nothing stored, ever.** Every feature works without file contents reaching a server. A feature that needs uploads or server-side storage does not belong here.
2. **The receiver is a stranger.** The receive page must earn trust and get to Download in seconds, without explaining WebRTC.
3. **Say what is happening.** Connection state, speed, path and the keep-this-tab-open rule are stated plainly, so a slow or failed transfer is never a mystery.
4. **One job.** The product is sending files, not collecting people. Nothing gets in the way of pick, link, download. The whiteboard and the shared code page are separate pages on the same browser-to-browser connection, and stay off the send and receive screens apart from a menu link.
