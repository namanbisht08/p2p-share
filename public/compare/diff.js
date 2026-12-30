// The shortest list of changes between two lists (Myers' method): lines first, then words inside changed lines.
// -> [[0 same | -1 only in a | 1 only in b, from, to], ...]. Same and removed runs count places in a, added runs places in b.
export function diff(a, b, limit = 1500) {
  let s = 0, e = 0; const m = Math.min(a.length, b.length); while (s < m && a[s] === b[s]) s++; while (e < m - s && a[a.length - 1 - e] === b[b.length - 1 - e]) e++;
  const N = a.length - s - e, M = b.length - s - e, out = [], push = (k, f, t) => { if (t <= f) return; const l = out[out.length - 1]; if (l && l[0] === k && l[2] === f) l[2] = t; else out.push([k, f, t]); };
  push(0, 0, s); const mid = N && M ? middle(a, b, s, N, M, limit) : [[-1, 0, N], [1, 0, M]]; for (const [k, f, t] of mid || [[-1, 0, N], [1, 0, M]]) push(k, f + s, t + s); push(0, a.length - e, a.length); out.rough = !mid; return out;
}
function middle(a, b, s, N, M, limit) {
  const max = Math.min(N + M, limit), O = max + 1; let V = new Int32Array(2 * O + 1); const log = [];
  for (let d = 0; d <= max; d++) {
    log.push(V.slice(O - d - 1, O + d + 2));
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && V[O + k - 1] < V[O + k + 1]) ? V[O + k + 1] : V[O + k - 1] + 1, y = x - k;
      while (x < N && y < M && a[s + x] === b[s + y]) { x++; y++; } V[O + k] = x;
      if (x >= N && y >= M) return back(log, d, N, M);
    }
  }
  return null;   // too different to be worth lining up
}
function back(log, d, x, y) {
  const L = [];
  for (; d > 0; d--) { const v = log[d], at = (k) => v[k + d + 1], k = x - y, down = k === -d || (k !== d && at(k - 1) < at(k + 1)), pk = down ? k + 1 : k - 1, px = at(pk), py = px - pk; while (x > px && y > py) { x--; y--; L.push([0, x, x + 1]); } if (down) L.push([1, py, py + 1]); else L.push([-1, px, px + 1]); x = px; y = py; }
  while (x > 0 && y > 0) { x--; y--; L.push([0, x, x + 1]); } return L.reverse();
}
export const words = (s) => s.match(/[\p{L}\p{N}_]+|\s+|[^\p{L}\p{N}_\s]/gu) || [];
// rows to show side by side: [kind, line in a or -1, line in b or -1], kind 0 same, 2 changed, -1 only left, 1 only right
export function rows(a, b, { space, letters } = {}) {
  const key = (l) => { if (space) l = l.replace(/\s+/g, ' ').trim(); return letters ? l.toLowerCase() : l; }, d = diff(a.map(key), b.map(key)), out = []; let j = 0;
  for (let n = 0; n < d.length; n++) { const [k, f, t] = d[n];
    if (k === 0) { for (let i = f; i < t; i++) out.push([0, i, j++]); continue; }
    let del = k < 0 ? [f, t] : null, add = k > 0 ? [f, t] : null; const nx = d[n + 1]; if (nx && nx[0] === -k) { if (k < 0) add = [nx[1], nx[2]]; else del = [nx[1], nx[2]]; n++; }
    const D = del ? del[1] - del[0] : 0, A = add ? add[1] - add[0] : 0; for (let i = 0; i < Math.max(D, A); i++) out.push(i < D && i < A ? [2, del[0] + i, add[0] + i] : i < D ? [-1, del[0] + i, -1] : [1, -1, add[0] + i]); if (add) j = add[1]; }
  out.rough = d.rough; return out;
}
