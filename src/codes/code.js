import { DurableObject } from "cloudflare:workers";
import { net, pickChars, sha } from "../lib.js";

export const CODE_RE = /^[a-hjkmnp-z2-9]{6}$/;                              // six characters from ALPHA

// Claims a fresh short code for a link. Codes are case-insensitive and shown in capitals.
export async function claimCode(env, rid, exp) {
  for (let i = 0; i < 5; i++) {
    const code = pickChars(6);
    if (await env.CODE.get(env.CODE.idFromName(code)).claim(rid, exp)) return code;
  }
  return null;
}
// Looks a code up, counting a wrong one against the caller's network. Returns the link id, null, or "limited".
export async function lookupCode(req, env, raw) {
  const code = String(raw || "").toLowerCase();
  if (!CODE_RE.test(code)) return null;
  const guard = env.GUARD.get(env.GUARD.idFromName("guard"));
  const who = await sha(net(req.headers.get("cf-connecting-ip") || "local"));
  if (!(await guard.allowLookup(who, Number(env.CODE_TRIES_PER_HOUR) || 30))) return "limited";
  const id = await env.CODE.get(env.CODE.idFromName(code)).get(); if (id) await guard.rightCode(who);
  return id;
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
