// A locked file: "P2PLOCK1", 16 bytes of salt, 7 of nonce, then the file in 4 MB pieces, each sealed with AES-256-GCM.
// The key comes from the password through PBKDF2 (SHA-256, 600,000 rounds). Each piece's nonce holds its number and whether
// it is the last, so pieces cannot be swapped, dropped or cut off unnoticed. The file's name and type are inside, sealed too.
export const MARK = 'P2PLOCK1', PIECE = 4 * 1024 * 1024, HEAD = 31, TAG = 16;
const enc = new TextEncoder();
async function keyOf(pass, salt, use) {
  const base = await crypto.subtle.importKey('raw', enc.encode(pass.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 }, base, { name: 'AES-GCM', length: 256 }, false, [use]);
}
const iv = (nonce, n, last) => { const a = new Uint8Array(12); a.set(nonce); new DataView(a.buffer).setUint32(7, n); a[11] = last ? 1 : 0; return a; };
export const isLocked = async (blob) => blob.size > HEAD + TAG && (await blob.slice(0, 8).text()) === MARK;
export async function lock(file, pass, step = () => {}) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), nonce = crypto.getRandomValues(new Uint8Array(7)), key = await keyOf(pass, salt, 'encrypt');
  const about = enc.encode(JSON.stringify({ name: file.name, type: file.type })), len = new DataView(new ArrayBuffer(4)); len.setUint32(0, about.length);
  const all = new Blob([len.buffer, about, file]), count = Math.ceil(all.size / PIECE), out = [enc.encode(MARK), salt, nonce];
  for (let i = 0; i < count; i++) { out.push(new Blob([await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv(nonce, i, i === count - 1) }, key, await all.slice(i * PIECE, (i + 1) * PIECE).arrayBuffer())])); step((i + 1) / count); }
  return new Blob(out, { type: 'application/octet-stream' });
}
export async function unlock(blob, pass, step = () => {}) {
  const head = new Uint8Array(await blob.slice(0, HEAD).arrayBuffer()), nonce = head.slice(24, 31), key = await keyOf(pass, head.slice(8, 24), 'decrypt'), size = PIECE + TAG, count = Math.ceil((blob.size - HEAD) / size), out = []; let about;
  for (let i = 0; i < count; i++) {
    let a; try { a = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv(nonce, i, i === count - 1) }, key, await blob.slice(HEAD + i * size, HEAD + (i + 1) * size).arrayBuffer()); }
    catch { throw new Error(i ? 'This file is damaged or incomplete, so it cannot be opened.' : 'That password does not open this file. If you are sure it is right, the file may be damaged.'); }
    if (!i) { const n = new DataView(a).getUint32(0); about = JSON.parse(new TextDecoder().decode(new Uint8Array(a, 4, n))); a = a.slice(4 + n); }
    out.push(new Blob([a])); step((i + 1) / count);
  }
  return { name: String(about.name || 'file'), blob: new Blob(out, { type: String(about.type || '') }) };
}
// 20 letters and digits that cannot be mistaken for each other: 100 bits
export const password = () => [...crypto.getRandomValues(new Uint8Array(20))].map((n, i) => (i && i % 5 === 0 ? '-' : '') + 'abcdefghjkmnpqrstuvwxyz23456789AB'[n & 31]).join('');
