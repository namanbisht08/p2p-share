// Everything under /api/.
import { json, same, sha, today, token } from "./lib.js";
import { claimCode, lookupCode } from "./codes/code.js";
import { cleanFiles } from "./links/files.js";
import { CODE_TTL, roomId } from "./links/room.js";
import { stats } from "./stats/stats.js";

const KINDS = new Set(["board", "code", "walkie", "faker", "tug", "sketch", "chain", "moonwalk", "tictactoe", "meet", "know", "finish", "phone", "screen"]);   // shared rooms: a whiteboard, a code page, a walkie-talkie, a game, a phone and computer or a shared screen. What is in them never comes here.
const SRC = new Set(["recv", "share"]);   // where a link came from: a receiver's "Send your own", or another app's share menu

export async function api(req, env, url, ctx) {
  const parts = url.pathname.split("/").filter(Boolean).slice(1); // after "api"
  const [what, id] = parts;
  const room = (i) => env.ROOM.get(env.ROOM.idFromName(i));
  const guard = () => env.GUARD.get(env.GUARD.idFromName("guard"));
  const okId = (i) => typeof i === "string" && /^[a-z0-9]{6,16}$/.test(i);

  if (what === "room" && !id && req.method === "POST") {
    let body; try { body = await req.json(); } catch { return json({ error: "bad body" }, 400); }
    const kind = KINDS.has(body?.kind) ? body.kind : "";
    const files = kind ? [] : cleanFiles(body?.files);
    if (!files) return json({ error: "bad files" }, 400);
    const ip = req.headers.get("cf-connecting-ip") || "local";
    if (!(await guard().allowRoom(await sha(ip), Number(env.ROOMS_PER_IP_HOUR) || 60))) return json({ error: "too many links" }, 429);
    const rid = roomId(), key = token(24), exp = Date.now() + CODE_TTL;
    const code = await claimCode(env, rid, exp);
    await room(rid).init(files, key, code, rid, SRC.has(body?.src) ? body.src : "", kind);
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
