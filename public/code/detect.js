// Guesses the language from what the text looks like: each clue adds points, and the most points win.
import { checkJson } from './json.js';
const JS = [[3, /\b(?:const|let|var)\s+[\w$[{][^=\n]*=/], [3, /=>\s*[{(\w]/], [3, /\bfunction\s*\*?\s*\w*\s*\([^)\n]*\)\s*\{/], [4, /\bconsole\.\w+\(/], [4, /\brequire\(['"]/], [4, /^\s*(?:import [^\n]* from ['"]|export (?:default|const|function|class)\b)/m], [2, /[!=]==/], [3, /\b(?:document|window)\./], [2, /\basync function\b|\bawait \w/]];
const CLUES = {
  js: JS,
  ts: [[5, /^\s*(?:export\s+)?(?:interface\s+\w+[^\n{]*\{|type\s+\w+[^\n=]*=)/m], [4, /[\w)\]]\??:\s*(?:string|number|boolean|any|void|unknown|never|Promise<)/], [3, /\bas (?:const|string|number|any|unknown)\b/]],
  python: [[5, /^\s*(?:async )?def \w+\([^\n]*:\s*(?:#.*)?$/m], [4, /^\s*(?:from [\w.]+ )?import [\w.*, ]+$/m], [3, /^\s*(?:if|elif|for|while|with|class|try|except|else)\b[^{};\n]*:\s*$/m], [2, /\bprint\(/], [3, /\bself\.|__\w+__/], [2, /\b(?:None|True|False|elif)\b/]],
  java: [[6, /\bpublic\s+(?:static\s+|final\s+|abstract\s+)*(?:class|interface|enum|record|void)\b/], [6, /\bSystem\.out\./], [5, /^\s*(?:import|package) [\w.]+\*?;/m], [2, /\b(?:String|int|List<\w+>) \w+\s*[=;(]/], [3, /@Override/]],
  cs: [[6, /^\s*using [\w.]+;/m], [6, /\bConsole\.\w+\(/], [4, /^\s*namespace [\w.]+/m], [4, /\{\s*get;/], [4, /\bpublic\s+(?:static |async |override )*(?:class|void|string|int|Task)\b/], [2, /\bstring \w+/]],
  c: [[7, /^\s*#\s*(?:include|define|ifdef|ifndef|pragma)\b/m], [5, /\bstd::|\bcout\s*<</], [4, /\bint main\s*\(/], [4, /\b(?:printf|scanf|malloc)\(/], [3, /\b(?:char|int|void|struct \w+)\s*\*\s*\w+/]],
  go: [[6, /^package \w+\s*$/m], [5, /^func (?:\([^)\n]*\) )?\w+\(/m], [4, /\w :=/], [4, /\bfmt\.\w+\(/], [3, /\bdefer |\bgo func\b|\bchan \w/]],
  rust: [[6, /\bfn \w+(?:<[^>\n]*>)?\(/], [5, /\blet mut\b/], [5, /\b(?:println|vec|format|panic|assert_eq)!\s*[([]/], [4, /^\s*(?:use [\w:]+(?:::\{[^}\n]*\})?;|impl\b|pub (?:fn|struct|enum|mod))/m], [3, /&(?:mut |str\b|self\b)/]],
  php: [[14, /<\?php/], [4, /\$\w+\s*=[^=]/], [3, /\$this->|\$\w+->\w+/], [3, /\becho\b[^\n]*;/]],
  ruby: [[5, /^\s*def \w+[?!]?(?:\([^\n]*\))?\s*$/m], [4, /^\s*end\s*$/m], [4, /\bputs\b/], [4, /\bdo \|[^|\n]*\|/], [3, /^\s*require ['"]/m], [3, /\battr_\w+|\.each\b/]],
  sql: [[8, /^\s*(?:select\b[^;]{1,2000}?\bfrom\b|insert\s+into\b|update\s+\w+\s+set\b|delete\s+from\b|create\s+(?:table|index|view|database)\b|alter\s+table\b|drop\s+table\b|with\s+\w+\s+as\s*\()/im], [2, /\b(?:where|group by|order by|inner join|left join|varchar|primary key)\b/i]],
  bash: [[14, /^#!.*\b(?:ba|z|k)?sh\b/], [5, /^\s*(?:if|while) \[\[? [^\n]*\]/m], [4, /^\s*(?:fi|done|esac)\s*$/m], [4, /^\s*\$?\s*(?:sudo|apt|apt-get|cd|export|echo|curl|chmod|mkdir|npm|npx|git|docker|kubectl|brew|pip) [^(;={\n]*$/m], [2, /\$\{?\w+\}?["/\s]/], [3, /^[A-Za-z_]\w*=["'\w$]/m]],
  css: [[6, /\{\s*[\w-]+\s*:\s*[^;{}\n]+;/], [4, /@(?:media|import|keyframes|font-face)\b/], [3, /^\s*(?:color|margin|padding|display|font-size|background|border|width)\s*:/m]],
  md: [[5, /^#{1,6} \S/m, 1], [4, /^```/m, 1], [4, /\[[^\]\n]+\]\([^)\n]+\)/], [3, /\*\*[^*\n]+\*\*/], [2, /^\s*[-*] \S/m], [2, /^\d+\. \S/m], [2, /^> /m]],
};
for (const id in CLUES) CLUES[id] = CLUES[id].map(([n, re, most = 3]) => [n, new RegExp(re.source, re.flags + 'g'), most]);
const points = (t, L) => L.reduce((sum, [n, re, most]) => { let k = 0; re.lastIndex = 0; while (k < most && re.test(t)) k++; return sum + n * k; }, 0);
function yaml(t) {
  const L = t.split('\n').filter((l) => l.trim() && !/^\s*#/.test(l)); if (L.length < 2 || L.some((l) => /[;{]\s*$/.test(l))) return 0;
  const key = (l) => /^\s*(?:- +)*["']?[\w./-]+["']?\s*:(?:\s|$)/.test(l), n = L.filter(key).length; return n && L.filter((l) => key(l) || /^\s*- \S/.test(l) || /^(?:---|\.\.\.)\s*$/.test(l)).length >= L.length * .8 ? 9 : 0;
}
// now: the language shown at the moment. It stays unless another is clearly better, so the page does not flicker while typing
export function guess(text, now = 'text') {
  let t = text.slice(0, 20000); if (!t.trim()) return 'text';
  if (/^\s*[[{]/.test(t) && (/^\s*(?:\[\s*)*\{\s*"[^"\n]*"\s*:/.test(t) || !(checkJson(text)?.fine === undefined && checkJson(text)))) return 'json';
  const S = { md: points(t, CLUES.md) }; if (/^```/m.test(t)) t = t.replace(/^```[\s\S]*?^```/gm, '');   // code shown inside a readme does not count
  for (const id in CLUES) if (id !== 'md') S[id] = points(t, CLUES[id]);
  if (S.ts) S.ts += S.js + 1; S.yaml = yaml(t); if (/^\s*<(?:!|\?xml|[a-z])/i.test(t) && (S.md < 9 || /^\s*<(?:!doctype|html)/i.test(t))) return 'html';   // however much script it holds
  const best = Object.keys(S).reduce((a, b) => (S[b] > S[a] ? b : a)); if (S[best] < 5) return S[now] ? now : 'text';
  return S[now] && S[best] < S[now] * 1.3 ? now : best;
}
