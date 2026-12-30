// The editor on screen: a normal text box, so typing, selecting and phones work as they always do, with coloured
// text, line numbers and other people's carets drawn underneath. Only the lines in sight are drawn.
import { LANGS, colour } from './languages.js';

const KIND = ['', 'com', 'str', 'num', 'kw', 'fn'];
export class Editor {
  // on: { edit() the text box changed, caret(pos), step('undo'|'redo') }
  constructor(root, on) {
    this.on = on; this.box = root.querySelector('textarea'); this.layer = root.querySelector('#hl'); this.nums = root.querySelector('#nums'); this.lang = 'text'; this.carets = new Map(); this.composing = false; this.text = ''; this.starts = [0]; this.marks = []; this.done = 0; this.bad = -1;
    const b = this.box, css = getComputedStyle(b); this.lh = parseFloat(css.lineHeight); this.pad = parseFloat(css.paddingTop);
    b.addEventListener('input', () => on.edit()); b.addEventListener('scroll', () => this.draw(), { passive: true }); new ResizeObserver(() => this.draw()).observe(b);
    b.addEventListener('compositionstart', () => { this.composing = true; }); b.addEventListener('compositionend', () => { this.composing = false; on.edit(); on.free(); });
    b.addEventListener('beforeinput', (e) => { const s = { historyUndo: 'undo', historyRedo: 'redo' }[e.inputType]; if (s) { e.preventDefault(); on.step(s); } });
    b.addEventListener('keydown', (e) => this.key(e)); document.addEventListener('selectionchange', () => { if (document.activeElement === b) on.caret(b.selectionStart, b.selectionEnd); });
  }
  get value() { return this.box.value; }
  // shows a text; move(pos) says where your own caret and selection go
  show(text, move) {
    const b = this.box; if (b.value !== text) { const a = b.selectionStart, z = b.selectionEnd, d = b.selectionDirection, x = b.scrollLeft, y = b.scrollTop; b.value = text; if (move) b.setSelectionRange(move(a), move(z), d); b.scrollLeft = x; b.scrollTop = y; }
    const old = this.text; if (old === text && this.shown === this.lang) return this.draw();
    // colours well above the first difference still hold; the rest is worked out again when it is in sight
    let same = 0; if (this.shown === this.lang) { const m = Math.min(old.length, text.length); while (same < m && old.charCodeAt(same) === text.charCodeAt(same)) same++; }
    let n = this.marks.length; while (n && this.marks[n - 2] > same - 2000) n -= 3; this.marks.length = n; this.done = n ? this.marks[n - 2] : 0; this.text = text; this.shown = this.lang;
    const s = [0]; for (let i = text.indexOf('\n'); i >= 0; i = text.indexOf('\n', i + 1)) s.push(i + 1); this.starts = s; this.nums.style.width = Math.max(3, String(s.length).length) + 2 + 'ch'; this.draw();
  }
  setLang(id) { this.lang = id; this.show(this.text); }
  replace(a, b, text, from, to = from) { this.box.setRangeText(text, a, b, 'end'); if (from !== undefined) this.box.setSelectionRange(from, to); this.on.edit(); }
  key(e) {
    const b = this.box, k = e.key.toLowerCase(), cmd = e.metaKey || e.ctrlKey; if (e.isComposing) return;
    if (cmd && !e.altKey && (k === 'z' || k === 'y')) { e.preventDefault(); this.on.step(k === 'y' || e.shiftKey ? 'redo' : 'undo'); return; }
    if (k === 'escape') { this.leaving = true; return; } if (k !== 'tab' && k !== 'shift') this.leaving = false; if (b.readOnly || cmd || e.altKey) return;
    const s = b.selectionStart, z = b.selectionEnd, t = b.value, from = t.lastIndexOf('\n', s - 1) + 1, unit = ' '.repeat(LANGS[this.lang].tab || 2);
    if (k === 'enter' && !e.shiftKey) { const ind = t.slice(from, s).match(/^[ \t]*/)[0], deeper = /[{([:]$/.test(t.slice(from, s).trimEnd()) && this.lang !== 'text' ? unit : ''; if (!ind && !deeper) return; e.preventDefault(); this.replace(s, z, '\n' + ind + deeper); this.reveal(); }
    // Escape, then Tab, leaves the editor: a keyboard must never get stuck in it
    else if (k === 'tab' && !this.leaving) {
      e.preventDefault(); if (s === z && !e.shiftKey) return this.replace(s, z, unit);
      const old = t.slice(from, z), next = old.replace(/^/gm, (_, i) => (e.shiftKey ? '' : unit)), now = e.shiftKey ? old.replace(new RegExp(`^(?: {1,${unit.length}}|\\t)`, 'gm'), '') : next; if (now !== old) this.replace(from, z, now, from, from + now.length);
    }
  }
  go(pos) { const b = this.box; b.focus({ preventScroll: true }); b.setSelectionRange(pos, pos); const y = this.at(pos)[0] * this.lh; if (y < b.scrollTop || y + this.lh * 3 > b.scrollTop + b.clientHeight) b.scrollTop = Math.max(0, y - b.clientHeight / 3); }
  flag(pos) { if (pos !== this.bad) { this.bad = pos; this.draw(); } }
  reveal() { const b = this.box, y = this.at(b.selectionStart)[0] * this.lh; if (y + this.lh * 2 > b.scrollTop + b.clientHeight) b.scrollTop = y + this.lh * 2 - b.clientHeight + this.pad; }
  at(pos) { let a = 0, b = this.starts.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (this.starts[m] <= pos) a = m; else b = m - 1; } return [a, pos - this.starts[a]]; }
  draw() { if (!this.raf) this.raf = requestAnimationFrame(() => { this.raf = 0; this.paint(); }); }
  paint() {
    const { box: b, starts, text, marks, lh, pad } = this, first = Math.max(0, Math.floor((b.scrollTop - pad) / lh) - 2), last = Math.min(starts.length, first + Math.ceil(b.clientHeight / lh) + 5), a = starts[first], z = last < starts.length ? starts[last] - 1 : text.length;
    if (this.done < z) this.done = colour(text, this.lang, marks, this.done, z);
    const frag = document.createDocumentFragment(); let lo = 0, hi = marks.length / 3, i = a; while (lo < hi) { const m = (lo + hi) >> 1; if (marks[m * 3 + 1] <= a) lo = m + 1; else hi = m; }
    for (let m = lo * 3; m < marks.length && marks[m] < z; m += 3) { const s = Math.max(a, marks[m]), e = Math.min(z, marks[m + 1]); if (s > i) frag.append(text.slice(i, s)); const el = document.createElement('span'); el.className = KIND[marks[m + 2]]; el.textContent = text.slice(s, e); frag.append(el); i = e; }
    frag.append(text.slice(i, z) + '\n'); const code = document.createElement('div'); code.append(frag); const kids = [code];
    if (this.bad >= 0) { const l = this.at(Math.min(this.bad, text.length))[0]; if (l >= first && l < last) { const row = document.createElement('div'); row.className = 'bad'; row.style.top = (l - first) * lh + 'px'; kids.unshift(row); } }
    for (const c of this.carets.values()) { const [l, col] = this.at(Math.min(c.pos, text.length)); if (l < first || l >= last) continue; const row = document.createElement('div'), gap = document.createElement('span'), mark = document.createElement('i'); row.className = 'who'; row.style.top = (l - first) * lh + 'px'; gap.textContent = text.slice(starts[l], starts[l] + col); mark.style.setProperty('--c', c.color); mark.dataset.name = c.name; if (l === 0) mark.className = 'low'; row.append(gap, mark); kids.push(row); }
    this.layer.replaceChildren(...kids); this.layer.style.transform = `translate(${-b.scrollLeft}px,${first * lh - b.scrollTop}px)`;
    let n = ''; for (let l = first + 1; l <= last; l++) n += l + '\n'; this.nums.firstElementChild.textContent = n; this.nums.firstElementChild.style.transform = `translateY(${first * lh - b.scrollTop}px)`;
  }
}
