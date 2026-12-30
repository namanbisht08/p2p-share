// Small helpers shared by every feature.
const ALPHA = "abcdefghjkmnpqrstuvwxyz23456789"; // no letters or digits that look alike
export const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json", "cache-control": "no-store", "x-robots-tag": "noindex" } });
export const pickChars = (n) => { const out = []; while (out.length < n) { const b = crypto.getRandomValues(new Uint8Array(16)); for (const x of b) if (x < 248 && out.length < n) out.push(ALPHA[x % 31]); } return out.join(""); };
export const token = (n) => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(n)))).replace(/[+/=]/g, (c) => ({ "+": "-", "/": "_", "=": "" })[c]);
export const hex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, "0")).join("");
export const same = (a, b) => { if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length || !a.length) return false; let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i); return r === 0; };
// rate limits count a whole IPv6 /64, since one connection can rotate through its addresses
export const net = (ip) => {
  if (!ip.includes(":")) return ip;
  const [h, t] = ip.split("::"), a = h ? h.split(":") : [], b = t ? t.split(":") : [];
  const full = t === undefined ? a : [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill("0"), ...b];
  return full.slice(0, 4).map((x) => x.toLowerCase().replace(/^0+(?=.)/, "")).join(":") + "::/64";
};
export const today = (t = Date.now()) => new Date(t).toISOString().slice(0, 10);
export const sha = async (s) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");
