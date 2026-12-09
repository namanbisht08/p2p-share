// p2p-share: send files browser to browser.
// The Worker serves the page and introduces sender and receiver over WebSockets (one Durable Object per link).
// File bytes never pass through here: they go over a WebRTC data channel, direct or via Cloudflare TURN.
import { DurableObject } from "cloudflare:workers";

const ALPHA = "abcdefghjkmnpqrstuvwxyz23456789";
const MAX_FILES = 100, MAX_MSG = 64 * 1024, PEERS_PER_ROOM = 8;
const SENDER_GRACE = 90e3, ROOM_TTL = 24 * 3600e3;
const TURN_TTL = 12 * 3600, TURN_FRESH = 6 * 3600e3;
const TURN_API = "https://rtc.live.cloudflare.com/v1/turn/keys/";
const STUN = [{ urls: ["stun:stun.cloudflare.com:3478", "stun:stun.l.google.com:19302"] }];
const SECURITY = {
  "Content-Security-Policy": "default-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self' wss://p2p.namanbisht.com; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
};

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
const roomId = () => { const out = []; while (out.length < 10) { const b = crypto.getRandomValues(new Uint8Array(16)); for (const x of b) if (x < 248 && out.length < 10) out.push(ALPHA[x % 31]); } return out.join(""); };
const token = (n) => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(n)))).replace(/[+/=]/g, (c) => ({ "+": "-", "/": "_", "=": "" })[c]);
const hex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, "0")).join("");
const same = (a, b) => { if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length || !a.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; };
const sha = async (s) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");

function cleanFiles(v) {
  if (!Array.isArray(v) || !v.length || v.length > MAX_FILES) return null;
  const out = [];
  for (const f of v) {
    if (!f || typeof f !== "object") return null;
    const { name, size } = f; let type = f.type ?? "";
    if (typeof name !== "string" || !name || name.length > 255) return null;
    if (!Number.isSafeInteger(size) || size < 0) return null;
    if (typeof type !== "string" || type.length > 100) type = "";
    out.push({ name, size, type });
  }
  return out;
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url), path = url.pathname;
    if (/^\/t\/[a-z0-9]{6,16}$/.test(path)) {
      const page = await env.ASSETS.fetch(new Request(new URL("/", url), { headers: req.headers }));
      const res = new Response(page.body, page);
      for (const [k, v] of Object.entries(SECURITY)) res.headers.set(k, v);
      res.headers.set("cache-control", "no-store");
      return res;
    }
    if (path.startsWith("/api/")) return api(req, env, url);
    return env.ASSETS.fetch(req);
  },
};

async function api(req, env, url) {
  const parts = url.pathname.split("/").filter(Boolean).slice(1); // after "api"
  const [what, id] = parts;
  const room = (i) => env.ROOM.get(env.ROOM.idFromName(i));
  const guard = () => env.GUARD.get(env.GUARD.idFromName("guard"));
  const okId = (i) => typeof i === "string" && /^[a-z0-9]{6,16}$/.test(i);

  if (what === "room" && !id && req.method === "POST") {
    let body; try { body = await req.json(); } catch { return json({ error: "bad body" }, 400); }
    const files = cleanFiles(body?.files);
    if (!files) return json({ error: "bad files" }, 400);
    const ip = req.headers.get("cf-connecting-ip") || "local";
    if (!(await guard().allowRoom(await sha(ip), Number(env.ROOMS_PER_IP_HOUR) || 20))) return json({ error: "too many links" }, 429);
    const rid = roomId(), key = token(24);
    await room(rid).init(files, key);
    return json({ id: rid, key });
  }
  if (!okId(id)) return json({ error: "not found" }, 404);
  if (what === "room" && req.method === "GET") {
    const files = await room(id).info();
    return files ? json({ files }) : json({ error: "gone" }, 404);
  }
  if (what === "ws") {
    if (req.headers.get("Upgrade") !== "websocket") return json({ error: "websocket only" }, 426);
    return room(id).fetch(req);
  }
  if (what === "ice" && req.method === "GET") {
    const q = url.searchParams;
    const r = await room(id).ice(q.get("key") || "", q.get("peer") || "", q.get("pkey") || "");
    return r ? json({ iceServers: r }) : json({ error: "no" }, 403);
  }
  if (what === "close" && req.method === "POST") {
    let body; try { body = JSON.parse(await req.text()); } catch { return json({ error: "bad body" }, 400); }
    return (await room(id).close(String(body?.key || ""))) ? json({}) : json({ error: "no" }, 403);
  }
  return json({ error: "not found" }, 404);
}

// One per link. Holds the file list, the sender key and the WebSockets; nothing else.
export class Room extends DurableObject {
  async init(files, key) {
    if (await this.ctx.storage.get("meta")) return false;
    const now = Date.now();
    await this.ctx.storage.put("meta", { files, key, created: now, ice: null, turnUsers: [] });
    await this.ctx.storage.setAlarm(now + SENDER_GRACE); // ends unless the sender connects
    return true;
  }
  async info() { const m = await this.ctx.storage.get("meta"); return m ? m.files : null; }

  async fetch(req) {
    const meta = await this.ctx.storage.get("meta");
    if (!meta) return new Response("gone", { status: 404 });
    const key = new URL(req.url).searchParams.get("key");
    const [client, server] = Object.values(new WebSocketPair());
    if (key !== null) {
      if (!same(key, meta.key)) return new Response("no", { status: 403 });
      for (const old of this.ctx.getWebSockets("s")) { try { old.close(4001, "replaced"); } catch {} }
      this.ctx.acceptWebSocket(server, ["s"]);
      server.serializeAttachment({ role: "s" });
      for (const ws of this.ctx.getWebSockets("r")) server.send(JSON.stringify({ t: "join", peer: ws.deserializeAttachment().peer }));
      await this.ctx.storage.setAlarm(meta.created + ROOM_TTL);
    } else {
      if (this.ctx.getWebSockets("r").length >= PEERS_PER_ROOM) return new Response("full", { status: 429 });
      const peer = hex(6), pkey = token(18);
      this.ctx.acceptWebSocket(server, ["r", "p:" + peer]);
      server.serializeAttachment({ role: "r", peer, pkey });
      server.send(JSON.stringify({ t: "hello", peer, pkey }));
      this.toSender({ t: "join", peer });
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  toSender(m) { for (const ws of this.ctx.getWebSockets("s")) { try { ws.send(JSON.stringify(m)); } catch {} } }

  async webSocketMessage(ws, msg) {
    if (typeof msg !== "string" || msg.length > MAX_MSG) return;
    let m; try { m = JSON.parse(msg); } catch { return; }
    const a = ws.deserializeAttachment();
    if (a.role === "s") {
      for (const p of this.ctx.getWebSockets("p:" + String(m.to))) { try { p.send(JSON.stringify({ t: "signal", from: "s", data: m.data })); } catch {} }
    } else {
      this.toSender({ t: "signal", from: a.peer, data: m.data });
    }
  }
  async webSocketClose(ws, code) { await this.gone(ws); try { ws.close(code === 1005 ? 1000 : code, "bye"); } catch {} }
  async webSocketError(ws) { await this.gone(ws); }
  async gone(ws) {
    const a = ws.deserializeAttachment(); if (!a) return;
    if (a.role === "s") {
      if (!this.ctx.getWebSockets("s").some((w) => w !== ws)) await this.ctx.storage.setAlarm(Date.now() + SENDER_GRACE);
    } else this.toSender({ t: "leave", peer: a.peer });
  }

  async alarm() {
    const meta = await this.ctx.storage.get("meta"); if (!meta) return;
    const end = meta.created + ROOM_TTL;
    if (Date.now() < end && this.ctx.getWebSockets("s").length) return this.ctx.storage.setAlarm(end);
    await this.end(meta);
  }
  async end(meta) {
    for (const ws of this.ctx.getWebSockets()) {
      try { if (ws.deserializeAttachment()?.role === "r") ws.send(JSON.stringify({ t: "closed" })); ws.close(4004, "closed"); } catch {}
    }
    await this.revoke(meta.turnUsers || []);
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }
  async close(key) { const m = await this.ctx.storage.get("meta"); if (!m || !same(key, m.key)) return false; await this.end(m); return true; }

  // ICE servers for a sender (key) or a connected receiver (peer + pkey). TURN only when configured and under the daily cap.
  async ice(key, peer, pkey) {
    const meta = await this.ctx.storage.get("meta"); if (!meta) return null;
    const ok = key ? same(key, meta.key) : this.ctx.getWebSockets("p:" + peer).some((w) => same(pkey, w.deserializeAttachment()?.pkey));
    if (!ok) return null;
    if (!(this.env.TURN_KEY_ID && this.env.TURN_KEY_API_TOKEN)) return STUN;
    if (meta.ice && meta.ice.exp - Date.now() > TURN_FRESH) return meta.ice.servers;
    const guard = this.env.GUARD.get(this.env.GUARD.idFromName("guard"));
    if (!(await guard.allowTurn(Number(this.env.TURN_DAILY_CAP) || 300))) return meta.ice ? meta.ice.servers : STUN;
    try {
      const r = await fetch(TURN_API + this.env.TURN_KEY_ID + "/credentials/generate-ice-servers", {
        method: "POST", headers: { Authorization: "Bearer " + this.env.TURN_KEY_API_TOKEN, "Content-Type": "application/json" },
        body: JSON.stringify({ ttl: TURN_TTL }),
      });
      if (!r.ok) throw new Error("TURN " + r.status);
      let servers = (await r.json()).iceServers; if (!Array.isArray(servers)) servers = [servers];
      const out = [], users = [];
      for (const s of servers) {
        if (!s) continue;
        const urls = (Array.isArray(s.urls) ? s.urls : [s.urls]).filter((u) => typeof u === "string" && !/:53(\?|$)/.test(u)); // browsers refuse port 53
        if (!urls.length) continue;
        const e = { urls }; if (s.username) { e.username = s.username; e.credential = s.credential; users.push(s.username); }
        out.push(e);
      }
      if (!users.length) throw new Error("TURN: no credentials in reply");
      meta.ice = { servers: out, exp: Date.now() + TURN_TTL * 1000 }; meta.turnUsers = [...(meta.turnUsers || []), ...users];
      await this.ctx.storage.put("meta", meta);
      return out;
    } catch (e) { console.log("turn credentials failed", String(e)); return meta.ice ? meta.ice.servers : STUN; }
  }
  async revoke(users) {
    if (!users.length || !this.env.TURN_KEY_ID || !this.env.TURN_KEY_API_TOKEN) return;
    await Promise.allSettled(users.map((u) => fetch(TURN_API + this.env.TURN_KEY_ID + "/credentials/" + encodeURIComponent(u) + "/revoke",
      { method: "POST", headers: { Authorization: "Bearer " + this.env.TURN_KEY_API_TOKEN } })));
  }
}

// Singleton: links per network per hour (hashed IPs only) and the daily TURN credential cap.
export class Guard extends DurableObject {
  async allowRoom(ipHash, perHour) {
    const now = Date.now(), k = "ip:" + ipHash;
    const a = ((await this.ctx.storage.get(k)) || []).filter((t) => now - t < 3600e3);
    if (a.length >= perHour) return false;
    a.push(now); await this.ctx.storage.put(k, a);
    if (!(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(now + 3600e3);
    return true;
  }
  async allowTurn(cap) {
    const now = Date.now(), a = ((await this.ctx.storage.get("turn")) || []).filter((t) => now - t < 86400e3);
    if (a.length >= cap) return false;
    a.push(now); await this.ctx.storage.put("turn", a); return true;
  }
  async alarm() { // forget networks idle for an hour
    const now = Date.now(), stale = [];
    for (const [k, a] of await this.ctx.storage.list({ prefix: "ip:" })) if (!a.some((t) => now - t < 3600e3)) stale.push(k);
    for (let i = 0; i < stale.length; i += 128) await this.ctx.storage.delete(stale.slice(i, i + 128));
    if ((await this.ctx.storage.list({ prefix: "ip:", limit: 1 })).size) await this.ctx.storage.setAlarm(now + 3600e3);
  }
}
