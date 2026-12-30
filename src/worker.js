// p2p-share: send files browser to browser.
// The Worker serves the page and introduces sender and receiver over WebSockets (one Durable Object per link).
// A link can also be opened with a six-character code for up to an hour (one small Durable Object per code).
// File bytes never pass through here: they go over a WebRTC data channel, direct or via Cloudflare TURN.
// Usage is counted as anonymous daily totals (one small Durable Object): no IPs, link ids or file names.
// Whiteboard and code rooms use the same links: the room's host is the sender, and its contents never come here.
// Each feature has its own folder; this file only sends requests to the right place.
import { api } from "./api.js";

// Durable Object classes. wrangler.jsonc finds them here by name: never rename them.
export { Room } from "./links/room.js";
export { Code } from "./codes/code.js";
export { Guard } from "./guard/guard.js";
export { Stats } from "./stats/stats.js";

const SECURITY = {
  "Content-Security-Policy": "default-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self' wss://simplep2p.com; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "Strict-Transport-Security": "max-age=31536000",
};

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), path = url.pathname;
    if (/^\/t\/[a-z0-9]{6,16}$/.test(path)) {
      const page = await env.ASSETS.fetch(new Request(new URL("/", url), { headers: req.headers }));
      const res = new Response(page.body, page);
      for (const [k, v] of Object.entries(SECURITY)) res.headers.set(k, v);
      res.headers.set("cache-control", "no-store");
      res.headers.set("x-robots-tag", "noindex, nofollow, noarchive"); // receive links are private and short-lived
      return res;
    }
    // the installed app's share target is answered by the service worker in the browser; if a share
    // ever reaches us instead, say so without reading the body, so no shared file is taken in
    if (path === "/share") return new Response(null, { status: 303, headers: { location: req.method === "POST" ? "/?share=lost" : "/" } });
    if (path.startsWith("/api/")) return api(req, env, url, ctx);
    return env.ASSETS.fetch(req);
  },
};
