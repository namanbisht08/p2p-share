import { DurableObject } from "cloudflare:workers";
import { today } from "../lib.js";

export const stats = (env) => env.STATS.get(env.STATS.idFromName("stats"));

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
