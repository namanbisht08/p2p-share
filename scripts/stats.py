#!/usr/bin/env python3
"""Usage: scripts/stats.py [days]  (default 30). Reads the key from .stats-key in the repo root.
STATS_URL overrides the site, e.g. STATS_URL=http://127.0.0.1:8799 for wrangler dev."""
import json, os, sys, urllib.request

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
try:
    key = open(os.path.join(root, ".stats-key")).read().strip()
except FileNotFoundError:
    sys.exit("No .stats-key file in the repo root. Put the key there and set it with: npx wrangler secret put STATS_KEY")
days = sys.argv[1] if len(sys.argv) > 1 else "30"
url = os.environ.get("STATS_URL", "https://namanbisht.com") + "/api/stats?days=" + days
try:
    d = json.load(urllib.request.urlopen(urllib.request.Request(url, headers={"Authorization": "Bearer " + key, "User-Agent": "stats-script"})))
except Exception as e:
    sys.exit("Request failed (%s). Wrong key, or STATS_KEY not set on the Worker." % e)

t = d["totals"]
g = lambda k, r=t: r.get(k, 0)
size = lambda b: "%.2f GB" % (b / 1e9) if b >= 1e8 else "%.1f MB" % (b / 1e6)
print("Last %s days. %s\n" % (d["days"], d["note"]))
print("Links made      %d  (files %d, text %d; from a receiver %d, from the share menu %d)" % (g("links"), g("fileLinks"), g("textLinks"), g("fromRecv"), g("fromShare")))
print("Opened          %d links, %d download attempts" % (g("opened"), g("tries")))
print("Finished        same network %d, internet %d, relay %d" % (g("doneLan"), g("doneNet"), g("doneRelay")))
print("Failed          couldn't connect %d, dropped %d, other %d; left early %d" % (g("failNoconn"), g("failDrop"), g("failOther"), g("left")))
print("Data            offered %s, delivered %s; relay credential sets %d" % (size(g("bytesOffered")), size(g("bytesDelivered")), g("relayCreds")))
print("Codes           opened %d, not found %d\n" % (g("codeOk"), g("codeMiss")))
for k, v in d["rates"].items():
    print("%-22s %s" % (k, "-" if v is None else "%s%%" % v))
print("\nday         links opened  done failed  left")
for r in d["rows"]:
    done = g("doneLan", r) + g("doneNet", r) + g("doneRelay", r)
    failed = g("failNoconn", r) + g("failDrop", r) + g("failOther", r)
    print("%s  %5d %6d %5d %6d %5d" % (r["day"], g("links", r), g("opened", r), done, failed, g("left", r)))
