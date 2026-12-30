// Markdown to HTML, the parts a README uses. Everything is escaped first, and only known tags are let back in, without their attributes.
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'), quot = (s) => s.replace(/"/g, '&quot;');
const TAG = /&lt;(\/?)(br|hr|p|div|center|h[1-6]|b|i|em|strong|code|kbd|sub|sup|s|del|details|summary|table|thead|tbody|tr|td|th|ul|ol|li|blockquote)\b[^&]{0,300}?&gt;/gi;
const slug = (s) => s.toLowerCase().replace(/<[^>]*>|&\w+;/g, '').replace(/[^\p{L}\p{N}\s_-]/gu, '').trim().replace(/\s/g, '-');
const link = (url, inside) => (/^(https?:|mailto:)/i.test(url) ? `<a href="${quot(url)}" target="_blank" rel="noopener noreferrer">${inside}</a>` : /^#[^\s"]*$/.test(url) ? `<a href="${quot(url)}">${inside}</a>` : `<u>${inside}</u>`);
const picture = (alt, url) => (/^data:image\/(?:png|jpeg|gif|webp);base64,[\w+/=]+$/.test(url) ? `<img src="${url}" alt="${quot(alt)}">` : `<span class="pic">${alt || 'image'}</span>`);
function inline(s) {
  const kept = [], keep = (html) => '\u0001' + (kept.push(html) - 1) + '\u0002'; s = s.replace(/[\u0001\u0002]/g, '');
  s = s.replace(/(`+)([^`]{1,2000}?)\1(?!`)/g, (_, q, c) => keep('<code>' + esc(c.trim() || c) + '</code>')).replace(/\\([\\`*_{}[\]()#+.!~|>-])/g, (_, c) => keep(esc(c))); s = esc(s);
  s = s.replace(/&lt;img\b[^&]{0,600}?&gt;/gi, (m) => keep(picture((m.match(/\balt="([^"]*)"/i) || [])[1] || '', ''))).replace(/&lt;\/?(?:a|img|picture|source|span)\b[^&]{0,600}?&gt;/gi, '');
  s = s.replace(/!\[([^\]\n]{0,300})\]\(([^)\s]{1,100000})(?:\s+"[^"\n]{0,300}")?\)/g, (_, a, u) => keep(picture(a, u)));
  s = s.replace(/\[([^\]\n]{1,500})\]\(([^)\s]{1,2000})(?:\s+"[^"\n]{0,300}")?\)/g, (_, x, u) => keep(link(u.replace(/&amp;/g, '&').replace(/&/g, '&amp;'), marks(x))));
  s = s.replace(/&lt;(https?:\/\/[^\s&]{1,2000})&gt;/g, (_, u) => keep(link(u, u))).replace(/\bhttps?:\/\/[^\s<>"\u0001]{1,2000}/g, (u) => { const e = u.match(/[.,;:!?)]*$/)[0]; u = u.slice(0, u.length - e.length); return keep(link(u, u)) + e; });
  s = marks(s).replace(TAG, (_, end, tag) => `<${end}${tag.toLowerCase()}>`); for (let i = 0; i < 4 && s.includes('\u0001'); i++) s = s.replace(/\u0001(\d+)\u0002/g, (_, n) => kept[n]); return s;
}
const marks = (s) => s.replace(/\*\*(?=\S)([^*\n]{1,2000})\*\*/g, '<strong>$1</strong>').replace(/(^|[^\w])__(?=\S)([^_\n]{1,2000})__(?!\w)/g, '$1<strong>$2</strong>').replace(/\*(?=\S)([^*\n]{1,2000})\*/g, '<em>$1</em>').replace(/(^|[^\w])_(?=\S)([^_\n]{1,2000})_(?!\w)/g, '$1<em>$2</em>').replace(/~~([^~\n]{1,2000})~~/g, '<del>$1</del>');
const ITEM = /^(\s*)([-*+]|\d{1,9}[.)])(\s+)(.*)$/, FENCE = /^\s{0,3}(`{3,}|~{3,})\s*([^`]*)$/, RULE = /^\s{0,3}(?:(?:-\s*){3,}|(?:\*\s*){3,}|(?:_\s*){3,})$/, HEAD = /^(#{1,6})\s+(.*?)\s*#*\s*$/, SPLIT = /^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/;
const cells = (l) => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim());
function blocks(L, deep = 0) {
  let out = '', i = 0; if (deep > 20) return esc(L.join('\n'));
  while (i < L.length) {
    const l = L[i]; let m; if (!l.trim()) { i++; continue; }
    if ((m = FENCE.exec(l))) { const code = [], mark = m[1]; i++; while (i < L.length && !(L[i].trim().startsWith(mark) && !L[i].trim().slice(mark.length).replaceAll(mark[0], ''))) code.push(L[i++]); i++; out += '<pre><code>' + esc(code.join('\n')) + '</code></pre>'; continue; }
    if ((m = HEAD.exec(l))) { const t = inline(m[2]), n = m[1].length; out += `<h${n} id="${quot(slug(t))}">${t}</h${n}>`; i++; continue; }
    if (RULE.test(l)) { out += '<hr>'; i++; continue; }
    if (/^\s{0,3}>/.test(l)) { const q = []; while (i < L.length && L[i].trim() && (/^\s{0,3}>/.test(L[i]) || q.length)) q.push(L[i++].replace(/^\s{0,3}> ?/, '')); out += '<blockquote>' + blocks(q, deep + 1) + '</blockquote>'; continue; }
    if (l.includes('|') && SPLIT.test(L[i + 1] || '') && (L[i + 1] || '').includes('-') && cells(l).length === cells(L[i + 1]).length) {
      const al = cells(L[i + 1]).map((c) => (/^:-+:$/.test(c) ? 'center' : /-:$/.test(c) ? 'right' : '')), row = (r, t) => '<tr>' + al.map((a, k) => `<${t}${a ? ` align="${a}"` : ''}>${inline(r[k] || '')}</${t}>`).join('') + '</tr>'; out += '<div class="tb"><table><thead>' + row(cells(l), 'th') + '</thead><tbody>'; i += 2;
      while (i < L.length && L[i].trim() && L[i].includes('|')) out += row(cells(L[i++]), 'td'); out += '</tbody></table></div>'; continue; }
    if ((m = ITEM.exec(l))) {
      const num = /\d/.test(m[2]), base = m[1].length, tag = num ? 'ol' : 'ul'; out += `<${tag}${num && parseInt(m[2]) !== 1 ? ` start="${parseInt(m[2])}"` : ''}>`;
      while (i < L.length && (m = ITEM.exec(L[i])) && m[1].length < base + 2 && /\d/.test(m[2]) === num) {
        const inset = m[1].length + m[2].length + Math.min(m[3].length, 4), item = [m[4]]; i++; let gap = false;
        while (i < L.length) { const s = L[i]; if (!s.trim()) { if (gap || !/^\s+\S/.test(L[i + 1] || '')) break; gap = true; item.push(''); i++; continue; } const ind = s.match(/^\s*/)[0].length; if (ind < Math.min(inset, base + 2) && (ITEM.test(s) || gap || HEAD.test(s) || FENCE.test(s) || RULE.test(s))) break; item.push(s.slice(Math.min(ind, inset))); i++; gap = false; }
        while (i < L.length && !L[i].trim() && (m = ITEM.exec(L[i + 1] || '')) && m[1].length < base + 2 && /\d/.test(m[2]) === num) i++;
        const box = /^\[([ xX])\]\s+/.exec(item[0]); if (box) item[0] = item[0].slice(box[0].length); let html = blocks(item, deep + 1); if (!gap) html = html.replace(/^<p>([\s\S]*?)<\/p>/, '$1');
        out += `<li${box ? ' class="task"' : ''}>` + (box ? `<input type="checkbox" disabled${box[1] === ' ' ? '' : ' checked'}> ` : '') + html + '</li>'; }
      out += `</${tag}>`; continue; }
    if (/^ {4}|^\t/.test(l)) { const code = []; while (i < L.length && (/^ {4}|^\t/.test(L[i]) || !L[i].trim())) code.push(L[i++].replace(/^ {4}|^\t/, '')); out += '<pre><code>' + esc(code.join('\n').trimEnd()) + '</code></pre>'; continue; }
    const p = [l]; i++; while (i < L.length && L[i].trim() && !HEAD.test(L[i]) && !FENCE.test(L[i]) && !/^\s{0,3}>/.test(L[i]) && !(ITEM.test(L[i]) && !/^\s*\d/.test(L[i])) && !/^\s*1[.)]\s/.test(L[i])) { if (/^\s{0,3}(=+|-+)\s*$/.test(L[i])) { const n = L[i].includes('=') ? 1 : 2, t = inline(p.join(' ')); out += `<h${n} id="${quot(slug(t))}">${t}</h${n}>`; p.length = 0; i++; break; } if (RULE.test(L[i])) break; p.push(L[i++]); }
    if (p.length) out += '<p>' + inline(p.map((x) => x.replace(/^\s+/, '')).join('\n')).replace(/(?: {2,}|\\)\n/g, '<br>\n') + '</p>';
  }
  return out;
}
export const markdown = (t) => blocks(t.replace(/<!--[\s\S]*?(?:-->|$)/g, '').replace(/\t/g, '    ').split('\n'));
