// What the file tools share: taking files in (picked, dropped or pasted), sizes in words, and one zip for many files.
import { $ } from './ui.js';
export const size = (n) => (n < 1000 ? n + ' B' : n < 1e6 ? Math.round(n / 1000) + ' KB' : n < 1e9 ? (n / 1e6).toFixed(n < 1e7 ? 1 : 0) + ' MB' : (n / 1e9).toFixed(1) + ' GB');
export const stem = (name) => name.replace(/\.[^.]{1,5}$/, '') || name;
// take(files): from the button, from a drop anywhere on the page, or from a paste outside a text box
export function taking(take, input = $('#file'), button = $('#pick')) {
  button.onclick = () => input.click(); input.onchange = () => { const f = [...input.files]; input.value = ''; if (f.length) take(f); };
  addEventListener('dragover', (e) => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); document.body.classList.add('over'); } });
  addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('over'); });
  addEventListener('drop', (e) => { document.body.classList.remove('over'); if (e.dataTransfer.files.length) { e.preventDefault(); take([...e.dataTransfer.files]); } });
  addEventListener('paste', (e) => { if (e.clipboardData?.files.length) { e.preventDefault(); take([...e.clipboardData.files]); } });
}
// a row of buttons where one is on; each shows the parts of the page marked data-for="its value"
export function choice(row, change) {
  const set = (v) => { for (const b of row.children) b.setAttribute('aria-pressed', b.value === v); for (const e of document.querySelectorAll('[data-for]')) e.hidden = !e.dataset.for.split(' ').includes(v); change?.(v); };
  row.onclick = (e) => { const b = e.target.closest('button'); if (b) set(b.value); }; set(row.querySelector('[aria-pressed=true]').value); return set;
}
const T = new Int32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
const crc = (a) => { let c = -1; for (let i = 0; i < a.length; i++) c = T[(c ^ a[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
// one name each: "a.pdf", "a (2).pdf"
export function unique(names) { const seen = new Set(); return names.map((n) => { let x = n, i = 2; while (seen.has(x.toLowerCase())) x = n.replace(/(\.[^.]*)?$/, (e) => ` (${i})${e}`), i++; seen.add(x.toLowerCase()); return x; }); }
// shortcut: a stored zip under 4 GB and 65,535 files; the send page has the streaming one with ZIP64
export async function zip(files) {
  const names = unique(files.map((f) => f.name.replace(/[/\\]/g, '_'))), out = [], list = []; let at = 0;
  for (const [i, f] of files.entries()) {
    const data = new Uint8Array(await f.blob.arrayBuffer()), name = new TextEncoder().encode(names[i]), h = new DataView(new ArrayBuffer(46));
    h.setUint32(0, 0x02014b50, true); h.setUint16(4, 20, true); h.setUint16(6, 20, true); h.setUint16(8, 0x800, true); h.setUint16(14, 0x21, true); h.setUint32(16, crc(data), true); h.setUint32(20, data.length, true); h.setUint32(24, data.length, true); h.setUint16(28, name.length, true); h.setUint32(42, at, true);
    const local = new Uint8Array(30); local.set([0x50, 0x4b, 3, 4]); local.set(new Uint8Array(h.buffer, 6, 26), 4); out.push(local, name, f.blob); list.push(new Uint8Array(h.buffer), name); at += 30 + name.length + data.length;
  }
  const n = list.reduce((s, x) => s + x.length, 0), e = new DataView(new ArrayBuffer(22)); if (at + n > 0xffffffff) throw new Error('Together these are over 4 GB, the most one zip can hold here.');
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, n, true); e.setUint32(16, at, true);
  return new Blob([...out, ...list, e.buffer], { type: 'application/zip' });
}
