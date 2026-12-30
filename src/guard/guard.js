import { DurableObject } from "cloudflare:workers";
import { TURN_API } from "../relay/turn.js";

const WATCH = 5 * 60e3, USAGE_MAX_AGE = 5 * 60e3, USAGE_STALE = 30 * 60e3; // budget watchdog cadence and how old a usage reading may be

// Singleton: links per network per hour (hashed IPs only), the daily relay credential cap,
// and the relay budget that keeps TURN inside Cloudflare's free tier.
export class Guard extends DurableObject {
  allowRoom(ipHash, perHour) { return this.allow("ip:", ipHash, perHour); }
  allowLookup(netHash, perHour) { return this.allow("lk:", netHash, perHour); }  // short-code tries, per network
  async rightCode(netHash) { const k = "lk:" + netHash, a = await this.ctx.storage.get(k); if (a?.length) { a.pop(); await this.ctx.storage.put(k, a); } }  // only wrong codes count, so a whole class on one network can join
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
