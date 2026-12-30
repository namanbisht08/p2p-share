// p2p-share: send files browser to browser.
// The Worker serves the page and introduces sender and receiver over WebSockets (one Durable Object per link).
// A link can also be opened with a six-character code for up to an hour (one small Durable Object per code).
// File bytes never pass through here: they go over a WebRTC data channel, direct or via Cloudflare TURN.
// Usage is counted as anonymous daily totals (one small Durable Object): no IPs, link ids or file names.
import { DurableObject } from "cloudflare:workers";

const ALPHA = "abcdefghjkmnpqrstuvwxyz23456789";
const MAX_FILES = 100, MAX_MSG = 64 * 1024, PEERS_PER_ROOM = 8;
const SENDER_GRACE = 90e3, ROOM_TTL = 24 * 3600e3, CODE_TTL = 3600e3; // a short code works for an hour at most
const CODE_RE = /^[a-hjkmnp-z2-9]{6}$/;                              // six characters from ALPHA
const TURN_TTL = 3 * 3600, TURN_FRESH = 3600e3;             // relay credentials live 3 h; a new receiver gets fresh ones after 1 h
const WATCH = 5 * 60e3, USAGE_MAX_AGE = 5 * 60e3, USAGE_STALE = 30 * 60e3; // budget watchdog cadence and how old a usage reading may be
const TURN_API = "https://rtc.live.cloudflare.com/v1/turn/keys/";
const STUN = [{ urls: ["stun:stun.cloudflare.com:3478", "stun:stun.l.google.com:19302"] }];
const SECURITY = {
  "Content-Security-Policy": "default-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self' wss://simplep2p.com; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "Strict-Transport-Security": "max-age=31536000",
};

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json", "cache-control": "no-store", "x-robots-tag": "noindex" } });
const pickChars = (n) => { const out = []; while (out.length < n) { const b = crypto.getRandomValues(new Uint8Array(16)); for (const x of b) if (x < 248 && out.length < n) out.push(ALPHA[x % 31]); } return out.join(""); };
const roomId = () => pickChars(10);
const token = (n) => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(n)))).replace(/[+/=]/g, (c) => ({ "+": "-", "/": "_", "=": "" })[c]);
const hex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, "0")).join("");
const same = (a, b) => { if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length || !a.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; };
// rate limits count a whole IPv6 /64, since one connection can rotate through its addresses
const net = (ip) => {
  if (!ip.includes(":")) return ip;
  const [h, t] = ip.split("::"), a = h ? h.split(":") : [], b = t ? t.split(":") : [];
  const full = t === undefined ? a : [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill("0"), ...b];
  return full.slice(0, 4).map((x) => x.toLowerCase().replace(/^0+(?=.)/, "")).join(":") + "::/64";
};
const today = (t = Date.now()) => new Date(t).toISOString().slice(0, 10);
const stats = (env) => env.STATS.get(env.STATS.idFromName("stats"));
const SRC = new Set(["recv", "share"]);   // where a link came from: a receiver's "Send your own", or another app's share menu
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
    out.push(f.note === true && v.length === 1 ? { name, size, type, note: true } : { name, size, type }); // a note is text sent on its own
  }
  return out;
}

// Claims a fresh short code for a link. Codes are case-insensitive and shown in capitals.
async function claimCode(env, rid, exp) {
  for (let i = 0; i < 5; i++) {
    const code = pickChars(6);
    if (await env.CODE.get(env.CODE.idFromName(code)).claim(rid, exp)) return code;
  }
  return null;
}
// Looks a code up, counting the try against the caller's network. Returns the link id, null, or "limited".
async function lookupCode(req, env, raw) {
  const code = String(raw || "").toLowerCase();
  if (!CODE_RE.test(code)) return null;
  const guard = env.GUARD.get(env.GUARD.idFromName("guard"));
  if (!(await guard.allowLookup(await sha(net(req.headers.get("cf-connecting-ip") || "local")), Number(env.CODE_TRIES_PER_HOUR) || 30))) return "limited";
  return env.CODE.get(env.CODE.idFromName(code)).get();
}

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

async function api(req, env, url, ctx) {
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
    const rid = roomId(), key = token(24), exp = Date.now() + CODE_TTL;
    const code = await claimCode(env, rid, exp);
    await room(rid).init(files, key, code, rid, SRC.has(body?.src) ? body.src : "");
    return json({ id: rid, key, code, codeExp: code ? exp : null });
  }
  if (what === "code" && req.method === "GET") {
    const r = await lookupCode(req, env, id);
    if (r !== "limited") ctx.waitUntil(stats(env).add(today(), r ? { codeOk: 1 } : { codeMiss: 1 }).catch(() => {}));
    return r === "limited" ? json({ error: "too many tries" }, 429) : r ? json({ id: r }) : json({ error: "not found" }, 404);
  }
  if (what === "relay" && !id && req.method === "GET") {
    const on = !!(env.TURN_KEY_ID && env.TURN_KEY_API_TOKEN);
    return json(on ? await guard().status() : { relay: false, reason: "no TURN key" });
  }
  // daily totals, for the owner only: Authorization: Bearer <STATS_KEY>
  if (what === "stats" && !id && req.method === "GET") {
    const auth = req.headers.get("authorization") || "";
    if (!env.STATS_KEY || !same(auth, "Bearer " + env.STATS_KEY)) return json({ error: "not found" }, 404);
    return json(await stats(env).report(Math.min(400, Math.max(1, Number(url.searchParams.get("days")) || 30))));
  }
  if (!okId(id)) return json({ error: "not found" }, 404);
  if (what === "room" && req.method === "GET") {
    const info = await room(id).info();
    return info ? json(info) : json({ error: "gone" }, 404);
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
  if (what === "newcode" && req.method === "POST") {
    let body; try { body = JSON.parse(await req.text()); } catch { return json({ error: "bad body" }, 400); }
    const r = await room(id).newCode(String(body?.key || ""));
    return r ? json(r) : json({ error: "no" }, 403);
  }
  if (what === "close" && req.method === "POST") {
    let body; try { body = JSON.parse(await req.text()); } catch { return json({ error: "bad body" }, 400); }
    return (await room(id).close(String(body?.key || ""))) ? json({}) : json({ error: "no" }, 403);
  }
  return json({ error: "not found" }, 404);
}

// One per link. Holds the file list, the sender key and the WebSockets; nothing else.
export class Room extends DurableObject {
  async init(files, key, code, rid, src) {
    if (await this.ctx.storage.get("meta")) return false;
    const now = Date.now();
    await this.ctx.storage.put("meta", { files, key, rid, code: code || null, created: now, ice: null, turnUsers: [] });
    // this link's tally, added to the daily totals when it ends
    await this.ctx.storage.put("st", { text: files[0].note === true, files: files.length, bytes: files.reduce((a, f) => a + f.size, 0), src: src || "", code: !!code, tries: 0, out: {}, relayCreds: 0 });
    await this.ctx.storage.setAlarm(now + SENDER_GRACE); // ends unless the sender connects
    return true;
  }
  async info() { const m = await this.ctx.storage.get("meta"); return m ? { files: m.files, online: this.ctx.getWebSockets("s").length > 0 } : null; }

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
      const here = this.ctx.getWebSockets("r").filter((w) => w.readyState === 1);
      if (here.length >= PEERS_PER_ROOM) {
        // people who only opened the page make room for the next one; a download under way never does
        const idle = here.find((w) => !w.deserializeAttachment().go);
        if (!idle) return new Response("full", { status: 429 });
        await this.gone(idle); try { idle.close(4009, "idle"); } catch {}
      }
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
    // a receiver connects when the page opens; "go" says they pressed Download. A reconnect after a drop is not a new attempt.
    if (a.role === "r" && m.go) {
      if (a.go) return;
      a.go = true; ws.serializeAttachment(a);
      return m.again ? undefined : this.tally((st) => { st.tries++; });
    }
    if (a.role === "r" && m.st) return this.outcome(a.peer, m.st, m.via);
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
    } else { this.toSender({ t: "leave", peer: a.peer }); if (a.go) await this.outcome(a.peer, "left"); }
  }

  // Counting. Each receiver attempt ends once: done (and how it connected), fail (and why), or left.
  async tally(fn) { const st = await this.ctx.storage.get("st"); if (!st) return; fn(st); await this.ctx.storage.put("st", st); }
  async outcome(peer, what, via) {
    const OUT = { done: ["lan", "net", "relay"], fail: ["noconn", "drop", "other"], left: [""] };
    if (!OUT[what]) return;
    const kind = OUT[what].includes(via) ? via : OUT[what][OUT[what].length - 1];
    await this.tally((st) => {
      if (st.out[peer] || Object.keys(st.out).length >= 200) return;
      st.out[peer] = what + (kind ? ":" + kind : "");
    });
  }
  async flush(meta) {
    const st = await this.ctx.storage.get("st"); if (!st) return;
    const o = Object.values(st.out), n = (k) => o.filter((x) => x === k).length, done = o.filter((x) => x.startsWith("done")).length;
    const inc = {
      links: 1, textLinks: st.text ? 1 : 0, fileLinks: st.text ? 0 : 1, files: st.text ? 0 : st.files, bytesOffered: st.bytes,
      fromRecv: st.src === "recv" ? 1 : 0, fromShare: st.src === "share" ? 1 : 0,
      opened: st.tries ? 1 : 0, tries: st.tries, linksDone: done ? 1 : 0,
      doneLan: n("done:lan"), doneNet: n("done:net"), doneRelay: n("done:relay"),
      failNoconn: n("fail:noconn"), failDrop: n("fail:drop"), failOther: n("fail:other"), left: n("left"),
      bytesDelivered: done * st.bytes, relayCreds: st.relayCreds,
    };
    try { await this.env.STATS.get(this.env.STATS.idFromName("stats")).add(today(meta.created), inc); } catch (e) { console.log("stats flush failed", String(e)); }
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
    await this.dropCode(meta);
    await this.flush(meta);
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }
  async dropCode(meta) { if (meta.code) { try { await this.env.CODE.get(this.env.CODE.idFromName(meta.code)).drop(meta.rid); } catch {} } }
  // the sender's tab asks for a fresh code once the old one has run out
  async newCode(key) {
    const meta = await this.ctx.storage.get("meta"); if (!meta || !same(key, meta.key)) return null;
    const exp = Math.min(Date.now() + CODE_TTL, meta.created + ROOM_TTL);
    if (exp - Date.now() < 60e3) return null;
    await this.dropCode(meta);
    meta.code = await claimCode(this.env, meta.rid, exp);
    await this.ctx.storage.put("meta", meta);
    return meta.code ? { code: meta.code, codeExp: exp } : null;
  }
  async close(key) { const m = await this.ctx.storage.get("meta"); if (!m || !same(key, m.key)) return false; await this.end(m); return true; }

  // ICE servers for a sender (key) or a connected receiver (peer + pkey).
// TURN only when configured, under the daily cap, and the account's relay usage is known to be under budget.
  async ice(key, peer, pkey) {
    const meta = await this.ctx.storage.get("meta"); if (!meta) return null;
    const ok = key ? same(key, meta.key) : this.ctx.getWebSockets("p:" + peer).some((w) => same(pkey, w.deserializeAttachment()?.pkey));
    if (!ok) return null;
    if (!(this.env.TURN_KEY_ID && this.env.TURN_KEY_API_TOKEN)) return STUN;
    const guard = this.env.GUARD.get(this.env.GUARD.idFromName("guard"));
    const gen = await guard.allowTurn(false);          // false, or the guard's revoke generation
    if (gen === false) return STUN;
    if (meta.ice && meta.ice.gen === gen && meta.ice.exp - Date.now() > TURN_FRESH) return meta.ice.servers;
    if ((await guard.allowTurn(true)) === false) return STUN;
    try {
      const r = await fetch((this.env.DEV_TURN_API || TURN_API) + this.env.TURN_KEY_ID + "/credentials/generate-ice-servers", {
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
      meta.ice = { servers: out, exp: Date.now() + TURN_TTL * 1000, gen }; meta.turnUsers = [...(meta.turnUsers || []), ...users];
      await this.ctx.storage.put("meta", meta);
      await this.tally((st) => { st.relayCreds++; });
      await guard.register(users, meta.ice.exp);
      return out;
    } catch (e) { console.log("turn credentials failed", String(e)); return STUN; }
  }
  async revoke(users) {
    if (!users.length || !this.env.TURN_KEY_ID || !this.env.TURN_KEY_API_TOKEN) return;
    await Promise.allSettled(users.map((u) => fetch((this.env.DEV_TURN_API || TURN_API) + this.env.TURN_KEY_ID + "/credentials/" + encodeURIComponent(u) + "/revoke",
      { method: "POST", headers: { Authorization: "Bearer " + this.env.TURN_KEY_API_TOKEN } })));
  }
}

// Singleton: links per network per hour (hashed IPs only), the daily relay credential cap,
// and the relay budget that keeps TURN inside Cloudflare's free tier.
export class Guard extends DurableObject {
  allowRoom(ipHash, perHour) { return this.allow("ip:", ipHash, perHour); }
  allowLookup(netHash, perHour) { return this.allow("lk:", netHash, perHour); }  // short-code tries, per network
  async allow(prefix, hash, perHour) {
    const now = Date.now(), k = prefix + hash;
    const a = ((await this.ctx.storage.get(k)) || []).filter((t) => now - t < 3600e3);
    if (a.length >= perHour) return false;
    a.push(now); await this.ctx.storage.put(k, a);
    await this.arm(now + 3600e3);
    return true;
  }

  // newCredentials=false: may existing credentials be handed out? true: may a new set be made (and counted)?
  // Returns false, or the revoke generation: credentials made in an older generation were revoked and must not be reused.
  async allowTurn(newCredentials) {
    if (!(await this.underBudget())) return false;
    const gen = (await this.ctx.storage.get("gen")) || 0;
    if (!newCredentials) return gen;
    const now = Date.now(), cap = Number(this.env.TURN_DAILY_CAP) || 300;
    const a = ((await this.ctx.storage.get("turn")) || []).filter((t) => now - t < 86400e3);
    if (a.length >= cap) return false;
    a.push(now); await this.ctx.storage.put("turn", a); return gen;
  }
  async register(users, exp) {
    const live = ((await this.ctx.storage.get("live")) || []).filter((c) => c.exp > Date.now());
    for (const u of users) live.push({ u, exp });
    await this.ctx.storage.put("live", live);
    await this.arm(Date.now() + (Number(this.env.DEV_WATCH_MS) || WATCH));
  }
  async status() {
    const relay = await this.underBudget(), u = await this.ctx.storage.get("usage");
    return { relay, usedGB: u ? Math.round(u.bytes / 1e8) / 10 : null, budgetGB: this.budget() / 1e9 };
  }

  budget() { return (Number(this.env.TURN_BUDGET_GB) || 500) * 1e9; }
  // true only when the account's relay egress over the last 31 days is known and under budget
  async underBudget() {
    const u = await this.usage();
    return !!u && u.bytes < this.budget();
  }
  async usage() {
    let u = await this.ctx.storage.get("usage");
    if (!u || Date.now() - u.at > (Number(this.env.DEV_WATCH_MS) || USAGE_MAX_AGE)) {
      const bytes = await this.readUsage();
      if (bytes !== null) { u = { bytes, at: Date.now() }; await this.ctx.storage.put("usage", u); }
    }
    return u && Date.now() - u.at <= USAGE_STALE ? u : null;
  }
  async readUsage() {
    const { CF_ANALYTICS_TOKEN: token, ACCOUNT_ID: account } = this.env;
    if (!token || !/^[0-9a-f]{32}$/.test(account || "")) return null;
    const day = (d) => new Date(d).toISOString().slice(0, 10);
    const query = `{ viewer { accounts(filter: { accountTag: "${account}" }) { callsTurnUsageAdaptiveGroups(limit: 1, filter: { date_geq: "${day(Date.now() - 30 * 86400e3)}", date_leq: "${day(Date.now())}" }) { sum { egressBytes } } } } }`;
    try {
      const r = await fetch(this.env.DEV_GRAPHQL_URL || "https://api.cloudflare.com/client/v4/graphql", { method: "POST", headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" }, body: JSON.stringify({ query }) });
      const d = await r.json();
      if (!r.ok || d.errors?.length) throw new Error(JSON.stringify(d.errors || r.status).slice(0, 300));
      const g = d.data?.viewer?.accounts?.[0]?.callsTurnUsageAdaptiveGroups;
      if (!Array.isArray(g)) throw new Error("unexpected reply");
      return g.length ? Number(g[0].sum?.egressBytes) || 0 : 0;
    } catch (e) { console.log("turn usage read failed", String(e)); return null; }
  }

  async arm(at) { const cur = await this.ctx.storage.getAlarm(); if (!cur || at < cur) await this.ctx.storage.setAlarm(at); }
  async alarm() {
    const now = Date.now();
    // relay watchdog: over budget, or usage unknown for too long, revokes every live credential
    let live = ((await this.ctx.storage.get("live")) || []).filter((c) => c.exp > now);
    if (live.length) {
      await this.ctx.storage.delete("usage");            // force a fresh reading
      if (!(await this.underBudget())) {
        console.log(`relay budget guard: revoking ${live.length} credential(s)`);
        await Promise.allSettled(live.map((c) => fetch((this.env.DEV_TURN_API || TURN_API) + this.env.TURN_KEY_ID + "/credentials/" + encodeURIComponent(c.u) + "/revoke",
          { method: "POST", headers: { Authorization: "Bearer " + this.env.TURN_KEY_API_TOKEN } })));
        live = []; await this.ctx.storage.put("gen", ((await this.ctx.storage.get("gen")) || 0) + 1);
      }
    }
    await this.ctx.storage.put("live", live);
    // forget networks idle for an hour
    let ips = 0;
    for (const prefix of ["ip:", "lk:"]) {
      const stale = [];
      for (const [k, a] of await this.ctx.storage.list({ prefix })) if (!a.some((t) => now - t < 3600e3)) stale.push(k);
      for (let i = 0; i < stale.length; i += 128) await this.ctx.storage.delete(stale.slice(i, i + 128));
      ips += (await this.ctx.storage.list({ prefix, limit: 1 })).size;
    }
    if (live.length) await this.ctx.storage.setAlarm(now + (Number(this.env.DEV_WATCH_MS) || WATCH));
    else if (ips) await this.ctx.storage.setAlarm(now + 3600e3);
  }
}

// One per short code: which link it opens and until when. Deleted when it runs out or its link ends.
export class Code extends DurableObject {
  async claim(rid, exp) {
    const c = await this.ctx.storage.get("c");
    if (c && c.exp > Date.now()) return false;
    await this.ctx.storage.put("c", { rid, exp });
    await this.ctx.storage.setAlarm(exp);
    return true;
  }
  async get() { const c = await this.ctx.storage.get("c"); return c && c.exp > Date.now() ? c.rid : null; }
  async drop(rid) { const c = await this.ctx.storage.get("c"); if (c && c.rid === rid) { await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); } }
  async alarm() { await this.ctx.storage.deleteAll(); }
}

// Singleton: anonymous daily totals. One row per day, kept for 400 days. Nothing per person or per link.
export class Stats extends DurableObject {
  async add(day, inc) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
    const k = "d:" + day, row = (await this.ctx.storage.get(k)) || {};
    for (const [f, v] of Object.entries(inc)) if (Number.isFinite(v) && v > 0) row[f] = (row[f] || 0) + v;
    await this.ctx.storage.put(k, row);
    if ((await this.ctx.storage.get("pruned")) !== today()) {
      const old = [...(await this.ctx.storage.list({ prefix: "d:", end: "d:" + today(Date.now() - 400 * 86400e3) })).keys()];
      for (let i = 0; i < old.length; i += 128) await this.ctx.storage.delete(old.slice(i, i + 128));
      await this.ctx.storage.put("pruned", today());
    }
  }
  async report(days) {
    const rows = [...(await this.ctx.storage.list({ prefix: "d:", start: "d:" + today(Date.now() - (days - 1) * 86400e3) }))].map(([k, v]) => ({ day: k.slice(2), ...v }));
    const sum = {}; for (const r of rows) for (const [f, v] of Object.entries(r)) if (f !== "day") sum[f] = (sum[f] || 0) + v;
    const g = (f) => sum[f] || 0, pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : null);
    const done = g("doneLan") + g("doneNet") + g("doneRelay"), failed = g("failNoconn") + g("failDrop") + g("failOther");
    return {
      days, note: "A link is counted when it ends: usually minutes after the sender closes the tab, at most 24 hours.",
      rates: {
        linksOpenedPct: pct(g("opened"), g("links")),            // links someone pressed Download on
        transfersFinishedPct: pct(done, done + failed + g("left")), // of all download attempts
        failedPct: pct(failed, done + failed + g("left")),
        relaySharePct: pct(g("doneRelay"), done),                 // finished transfers that needed the relay
        receiverToSenderPct: pct(g("fromRecv"), g("tries")),      // download attempts that led to a link of their own
      },
      totals: sum, rows,
    };
  }
}
