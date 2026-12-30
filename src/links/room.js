import { DurableObject } from "cloudflare:workers";
import { hex, pickChars, same, today, token } from "../lib.js";
import { claimCode } from "../codes/code.js";
import { STUN, TURN_API } from "../relay/turn.js";
import { stats } from "../stats/stats.js";

const MAX_MSG = 64 * 1024, PEERS_PER_LINK = 8, PEERS_PER_ROOM = 50, PEERS_PER_VOICE = 9;   // files go to 8 at a time; a whiteboard or code room holds 50, a page with voices 10 with its host
const SENDER_GRACE = 90e3, ROOM_TTL = 24 * 3600e3;
export const CODE_TTL = 3600e3; // a short code works for an hour at most
const TURN_TTL = 3 * 3600, TURN_FRESH = 3600e3;             // relay credentials live 3 h; a new receiver gets fresh ones after 1 h
export const roomId = () => pickChars(10);

// One per link. Holds the file list, the sender key and the WebSockets; nothing else.
export class Room extends DurableObject {
  async init(files, key, code, rid, src, kind) {
    if (await this.ctx.storage.get("meta")) return false;
    const now = Date.now();
    await this.ctx.storage.put("meta", { files, kind, key, rid, code: code || null, created: now, ice: null, turnUsers: [] });
    // this link's tally, added to the daily totals when it ends
    await this.ctx.storage.put("st", { kind, text: files[0]?.note === true, files: files.length, bytes: files.reduce((a, f) => a + f.size, 0), src: src || "", code: !!code, tries: 0, out: {}, relayCreds: 0 });
    await this.ctx.storage.setAlarm(now + SENDER_GRACE); // ends unless the sender connects
    return true;
  }
  async info() { const m = await this.ctx.storage.get("meta"); return m ? { files: m.files, kind: m.kind || undefined, online: this.ctx.getWebSockets("s").length > 0 } : null; }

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
      if (here.length >= (!meta.kind ? PEERS_PER_LINK : meta.kind === "board" || meta.kind === "code" ? PEERS_PER_ROOM : PEERS_PER_VOICE)) {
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
    const inc = st.kind ? { [st.kind + "Rooms"]: 1, [st.kind + "Joins"]: done, relayCreds: st.relayCreds } : {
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
  shut() {
    for (const ws of this.ctx.getWebSockets()) {
      try { if (ws.deserializeAttachment()?.role === "r") ws.send(JSON.stringify({ t: "closed" })); ws.close(4004, "closed"); } catch {}
    }
  }
  async end(meta) {
    this.shut();
    await this.revoke(meta.turnUsers || []);
    await this.dropCode(meta);
    await this.flush(meta);
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
    this.shut();   // whoever came back while the lines above were waiting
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
