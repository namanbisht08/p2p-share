// Finds a sheet of paper in a photo, pulls it straight and evens out the light. Works on plain pixels, so it can be tested.
// a sheet: its four corners as parts of the picture (0 to 1), from top left, going round to the right
export const ALL = [[0, 0], [1, 0], [1, 1], [0, 1]];
const area = (q) => Math.abs(q.reduce((s, [x, y], i) => { const [a, b] = q[(i + 1) % 4]; return s + x * b - a * y; }, 0)) / 2;
export const convex = (q) => { const t = q.map(([x, y], i) => { const [a, b] = q[(i + 1) % 4], [c, d] = q[(i + 2) % 4]; return (a - x) * (d - b) - (b - y) * (c - a); }); return t.every((v) => v > 0); };
// the biggest bright patch, if it is shaped like a sheet; otherwise null
export function corners({ data, width: w, height: h }) {
  const n = w * h, g = new Uint8Array(n), hist = new Float64Array(256); for (let i = 0; i < n; i++) hist[(g[i] = (data[i * 4] * 77 + data[i * 4 + 1] * 150 + data[i * 4 + 2] * 29) >> 8)]++;
  let sum = 0, cut = 0, best = 0, dark = 0, low = 0; for (let i = 0; i < 256; i++) sum += i * hist[i];   // Otsu: the brightness that parts light from dark best
  for (let i = 0; i < 255; i++) { dark += hist[i]; low += i * hist[i]; if (!dark || dark === n) continue; const d = low / dark - (sum - low) / (n - dark), v = dark * (n - dark) * d * d; if (v > best) { best = v; cut = i; } }
  const seen = new Uint8Array(n), stack = new Int32Array(n); let sheet = null;
  for (let s = 0; s < n; s++) {
    if (seen[s] || g[s] <= cut) continue; let top = 0, size = 0, a = Infinity, b = -Infinity, c = -Infinity, d = Infinity, q = []; stack[top++] = s; seen[s] = 1;
    while (top) {
      const i = stack[--top], x = i % w, y = (i / w) | 0, p = x + y, m = x - y; size++;
      if (p < a) { a = p; q[0] = [x, y]; } if (m > b) { b = m; q[1] = [x + 1, y]; } if (p > c) { c = p; q[2] = [x + 1, y + 1]; } if (m < d) { d = m; q[3] = [x, y + 1]; }
      if (x && !seen[i - 1] && g[i - 1] > cut) { seen[i - 1] = 1; stack[top++] = i - 1; } if (x < w - 1 && !seen[i + 1] && g[i + 1] > cut) { seen[i + 1] = 1; stack[top++] = i + 1; }
      if (y && !seen[i - w] && g[i - w] > cut) { seen[i - w] = 1; stack[top++] = i - w; } if (y < h - 1 && !seen[i + w] && g[i + w] > cut) { seen[i + w] = 1; stack[top++] = i + w; }
    }
    if (!sheet || size > sheet.size) sheet = { size, q };
  }
  if (!sheet) return null; const all = area(sheet.q), fill = sheet.size / all;
  return all > n * .12 && all < n * .985 && fill > .72 && fill < 1.12 && convex(sheet.q) ? sheet.q.map(([x, y]) => [x / w, y / h]) : null;
}
// how big the straight page should be
export function shape(q, w, h, most) {
  const d = (i, k) => Math.hypot((q[i][0] - q[k][0]) * w, (q[i][1] - q[k][1]) * h); let W = Math.max(d(0, 1), d(3, 2)), H = W * (d(0, 3) + d(1, 2)) / (d(0, 1) + d(3, 2));   // the far edge looks shorter than it is, so go by the middle
  for (const r of [Math.SQRT2, Math.SQRT1_2]) if (Math.abs(H / W / r - 1) < .09) H = W * r;   // close enough to A4 to be A4
  const k = Math.min(1, most / Math.max(W, H)); return [Math.max(1, Math.round(W * k)), Math.max(1, Math.round(H * k))];
}
// the eight numbers that carry the unit square onto the four corners
function lens([[x0, y0], [x1, y1], [x2, y2], [x3, y3]]) {
  const sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3, ax = x1 - x2, bx = x3 - x2, ay = y1 - y2, by = y3 - y2, det = ax * by - bx * ay, g = (sx * by - bx * sy) / det, h = (ax * sy - sx * ay) / det;
  return [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h];
}
export function straight({ data, width: w, height: h }, q, W, H) {
  const [a, b, c, d, e, f, g, i] = lens(q), out = new Uint8ClampedArray(W * H * 4);
  for (let y = 0, o = 0; y < H; y++) for (let x = 0; x < W; x++, o += 4) {
    const u = (x + .5) / W, v = (y + .5) / H, z = g * u + i * v + 1, px = Math.min(w - 1, Math.max(0, (a * u + b * v + c) / z * w - .5)), py = Math.min(h - 1, Math.max(0, (d * u + e * v + f) / z * h - .5));
    const x0 = px | 0, y0 = py | 0, fx = px - x0, fy = py - y0, r = x0 < w - 1 ? 4 : 0, s = y0 < h - 1 ? w * 4 : 0, k = (y0 * w + x0) * 4;
    for (let n = 0; n < 3; n++) out[o + n] = (data[k + n] * (1 - fx) + data[k + r + n] * fx) * (1 - fy) + (data[k + s + n] * (1 - fx) + data[k + s + r + n] * fx) * fy; out[o + 3] = 255;
  }
  return { data: out, width: W, height: H };
}
// white paper, dark ink: each part of the page is measured against how bright the paper is around it, so shadows go
export function clean(img, grey) {
  const { data, width: w, height: h } = img, S = Math.max(8, Math.round(Math.max(w, h) / 40)), gw = Math.ceil(w / S), gh = Math.ceil(h / S), map = [0, 1, 2].map(() => new Float32Array(gw * gh));
  for (let c = 0; c < 3; c++) {
    const raw = new Float32Array(gw * gh); let peak = 0;
    for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) {   // the paper in this square: brighter than nine in ten of its pixels
      const hist = new Uint32Array(64); let n = 0; for (let y = gy * S; y < Math.min(h, gy * S + S); y += 2) for (let x = gx * S; x < Math.min(w, gx * S + S); x += 2) { hist[data[(y * w + x) * 4 + c] >> 2]++; n++; }
      let k = 63, m = 0; while (k > 0 && (m += hist[k]) < n * .1) k--; raw[gy * gw + gx] = k * 4 + 3; peak = Math.max(peak, k * 4 + 3);
    }
    for (let gy = 0; gy < gh; gy++) for (let gx = 0; gx < gw; gx++) { let t = 0, n = 0; for (let y = Math.max(0, gy - 1); y <= Math.min(gh - 1, gy + 1); y++) for (let x = Math.max(0, gx - 1); x <= Math.min(gw - 1, gx + 1); x++) { t += raw[y * gw + x]; n++; } map[c][gy * gw + gx] = Math.max(t / n, peak * .45); }   // a dark picture on the page is not paper in shadow
  }
  for (let y = 0; y < h; y++) {
    const v = Math.min(gh - 1, Math.max(0, (y + .5) / S - .5)), y0 = v | 0, fy = v - y0, r1 = Math.min(gh - 1, y0 + 1) * gw, r0 = y0 * gw;
    for (let x = 0; x < w; x++) {
      const u = Math.min(gw - 1, Math.max(0, (x + .5) / S - .5)), x0 = u | 0, fx = u - x0, x1 = Math.min(gw - 1, x0 + 1), k = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) { const m = map[c], p = (m[r0 + x0] * (1 - fx) + m[r0 + x1] * fx) * (1 - fy) + (m[r1 + x0] * (1 - fx) + m[r1 + x1] * fx) * fy; data[k + c] = (data[k + c] / p - .12) * 312; }
      if (grey) data[k] = data[k + 1] = data[k + 2] = (data[k] * 77 + data[k + 1] * 150 + data[k + 2] * 29) >> 8;
    }
  }
  return img;
}
