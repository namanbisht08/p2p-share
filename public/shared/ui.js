// Small page helpers shared by the whiteboard and the code page.
import { done } from './press.js';
export const $ = (s, el = document) => el.querySelector(s);
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// builds an element; text always goes in as text, never as markup
export function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) if (k in e && k !== 'list') e[k] = v; else if (v !== false && v != null) e.setAttribute(k, v);
  e.append(...kids.filter((x) => x != null && x !== false)); return e;
}
export const icon = (d) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
let timer;
export function toast(text) { const t = $('#toast'); t.textContent = text; t.classList.add('on'); clearTimeout(timer); timer = setTimeout(() => t.classList.remove('on'), 4000); }
export async function copy(text, said = 'Copied', b) { try { await navigator.clipboard.writeText(text); toast(said); done(b, 'Copied'); return true; } catch { toast('Could not copy. Select it and copy it yourself.'); return false; } }
// iPhone and iPad Safari opens a PDF or picture in place of the page, which loses the work; a file of no known kind is downloaded
const APPLE = /iP(hone|ad|od)/.test(navigator.userAgent) || (/^Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
export function save(blob, name) { if (APPLE) blob = new Blob([blob], { type: 'application/octet-stream' }); const a = el('a', { href: URL.createObjectURL(blob), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
export const typing = (e) => /^(input|textarea|select)$/i.test(e.target.tagName);
export const mac = /mac|iphone|ipad/i.test(navigator.platform);
// dark or light, for this visit only: the site keeps nothing in the browser
export function themeButton(changed) {
  const b = $('#theme'), root = document.documentElement; for (const row of document.querySelectorAll('.strip,#tools')) fadeEdges(row);
  b.onclick = () => { const light = root.dataset.theme !== 'light'; if (light) root.dataset.theme = 'light'; else delete root.dataset.theme; b.textContent = light ? 'Dark' : 'Light'; $('meta[name=theme-color]').content = light ? '#f7f3e8' : '#0e1311'; changed?.(); };
}
// a row of buttons that scrolls sideways fades at the edge where there is more
export function fadeEdges(row) {
  const see = () => { const more = row.scrollWidth - row.clientWidth, x = row.scrollLeft; row.classList.toggle('fade-l', x > 2); row.classList.toggle('fade-r', more - x > 2); };
  const o = new ResizeObserver(see); o.observe(row); for (const k of row.children) o.observe(k); row.addEventListener('scroll', see, { passive: true });
}
// nothing is stored, so closing the tab loses the work: ask first
export function guardLeave(needed) { addEventListener('beforeunload', (e) => { if (needed()) { e.preventDefault(); e.returnValue = ''; } }); }
