// Colouring. Each language is a few patterns: comments, strings and a word list. One pass from the top, no parser.
const words = (s) => new Set(s.split(' '));
const C = '\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?(?:\\*\\/|$)', HASH = '#[^\\n]*', DQ = '"(?:\\\\[\\s\\S]|[^"\\\\\\n])*"?', SQ = "'(?:\\\\[\\s\\S]|[^'\\\\\\n])*'?", BT = '`(?:\\\\[\\s\\S]|[^`\\\\])*`?';
const NUM = '\\b(?:0[xXbBoO][\\da-fA-F_]+|\\d[\\d_]*(?:\\.\\d+)?(?:[eE][+-]?\\d+)?)\\w*\\b';
const lang = (name, ext, com, str, kw, more = {}) => ({ name, ext, kw: words(kw), re: new RegExp(`(${com})|(${str})|(${NUM})|([A-Za-z_$@][\\w$]*)`, 'g'), ...more });
const JS = 'as async await break case catch class const continue debugger default delete do else enum export extends false finally for from function get if implements import in instanceof interface let new null of private protected public readonly return set static super switch this throw true try type typeof undefined var void while yield';
export const LANGS = {
  text: { name: 'Plain text', ext: 'txt' },
  js: lang('JavaScript', 'js', C, `${DQ}|${SQ}|${BT}`, JS), ts: lang('TypeScript', 'ts', C, `${DQ}|${SQ}|${BT}`, JS + ' any boolean number string never unknown keyof namespace declare abstract satisfies'),
  python: lang('Python', 'py', HASH, `"""[\\s\\S]*?(?:"""|$)|'''[\\s\\S]*?(?:'''|$)|${DQ}|${SQ}`, 'and as assert async await break class continue def del elif else except False finally for from global if import in is lambda match case None nonlocal not or pass raise return self True try while with yield', { tab: 4 }),
  java: lang('Java', 'java', C, `${DQ}|${SQ}`, 'abstract boolean break byte case catch char class continue default do double else enum extends false final finally float for if implements import instanceof int interface long new null package private protected public record return short static super switch synchronized this throw throws true try var void volatile while', { tab: 4 }),
  c: lang('C and C++', 'cpp', C, `${DQ}|${SQ}`, 'auto bool break case catch char class const constexpr continue default delete do double else enum extern false float for goto if include inline int long namespace new nullptr operator private protected public return short signed sizeof static struct switch template this throw true try typedef typename union unsigned using virtual void volatile while define ifdef ifndef endif', { tab: 4 }),
  cs: lang('C#', 'cs', C, `${DQ}|${SQ}`, 'abstract as async await base bool break byte case catch char class const continue decimal default delegate do double else enum event false finally float for foreach get if in int interface internal is lock long namespace new null object out override private protected public readonly record ref return sealed set short static string struct switch this throw true try typeof uint using var virtual void while yield', { tab: 4 }),
  go: lang('Go', 'go', C, `${DQ}|${SQ}|${BT}`, 'any bool break byte case chan const continue default defer else error fallthrough false float64 for func go goto if import int int64 interface iota map nil package range return rune select string struct switch true type var', { tab: 4 }),
  rust: lang('Rust', 'rs', C, `${DQ}|'(?:\\\\.|[^'\\\\\\n])'`, 'as async await bool break const continue crate dyn else enum extern false fn for i32 i64 if impl in let loop match mod move mut pub ref return Self self static str String struct super trait true type u32 u64 u8 unsafe use usize where while', { tab: 4 }),
  php: lang('PHP', 'php', `${C}|${HASH}`, `${DQ}|${SQ}`, 'abstract array as break case catch class const continue declare default do echo else elseif extends false final finally fn for foreach function global if implements include instanceof interface match namespace new null private protected public readonly require require_once return static switch this throw trait true try use while php', { tab: 4 }),
  ruby: lang('Ruby', 'rb', HASH, `${DQ}|${SQ}`, 'alias and begin break case class def do else elsif end ensure false for if in module next nil not or raise redo require rescue retry return self super then true undef unless until when while yield'),
  sql: lang('SQL', 'sql', '--[^\\n]*|\\/\\*[\\s\\S]*?(?:\\*\\/|$)', `${DQ}|'(?:''|[^'])*'?`, 'add all alter and as asc between by case create cross default delete desc distinct drop else end exists false foreign from full group having in index inner insert into is join key left like limit not null offset on or order outer primary references right select set table then true union unique update values view when where with', { fold: true }),
  bash: lang('Bash', 'sh', '(?<=^|\\s)#[^\\n]*', `"(?:\\\\[\\s\\S]|[^"\\\\])*"?|'[^']*'?`, 'break case cd continue do done echo elif else esac exit export false fi for function if in local read return set shift source then true unset until while'),
  yaml: lang('YAML', 'yml', '(?<=^|\\s)#[^\\n]*', `${DQ}|'[^'\\n]*'?`, 'true false null yes no on off', { key: /[\w./-]+(?=\s*:(?:\s|$))/y }),
  json: lang('JSON', 'json', '\\/\\/[^\\n]*', DQ, 'true false null', { key: /"(?:\\.|[^"\\\n])*"(?=\s*:)/y }),
  css: lang('CSS', 'css', '\\/\\*[\\s\\S]*?(?:\\*\\/|$)', `${DQ}|${SQ}`, 'important media supports keyframes import layer container', { key: /[\w-]+(?=\s*:[^;{}]*[;}])/y }),
  html: { name: 'HTML', ext: 'html', markup: /(<!--[\s\S]*?(?:-->|$))|(<\/?[A-Za-z][\w:-]*|\/?>)|("[^"]*"|'[^']*')|([\w:@-]+)(?==)/g },
  md: { name: 'Markdown', ext: 'md', markup: /(^>.*)|(^#{1,6} .*|^\s*[-*+] |^\s*\d+\. )|(```[\s\S]*?(?:```|$)|`[^`\n]*`)|(\[[^\]\n]*\]\([^)\n]*\)|\*\*[^*\n]+\*\*)/gm },
};
const EXT = { jsx: 'js', mjs: 'js', tsx: 'ts', h: 'c', c: 'c', cc: 'c', hpp: 'c', yaml: 'yml', htm: 'html', xml: 'html', svg: 'html', markdown: 'md', bash: 'sh', zsh: 'sh' };
export function langOf(file) { const e = (file.split('.').pop() || '').toLowerCase(), x = EXT[e] || e; return x in LANGS ? x : Object.keys(LANGS).find((k) => LANGS[k].ext === x) || 'text'; }
// Adds to out from position from, until it has passed until, and returns where it stopped, so a big file is only coloured as far as needed.
// out is [start, end, kind, start, end, kind, ...] with kind: 1 comment, 2 string, 3 number, 4 keyword, 5 name before a bracket or a key
export function colour(text, id, out, from = 0, until = text.length) {
  const L = LANGS[id], re = L.re || L.markup; if (!re) return text.length; re.lastIndex = from; let m;
  while (re.lastIndex <= until && (m = re.exec(text))) {
    const a = m.index, b = re.lastIndex; if (a === b) { re.lastIndex++; continue; }
    if (L.markup) { out.push(a, b, m[1] ? 1 : m[2] ? 4 : m[3] ? 2 : 5); continue; }
    if (L.key && !m[1]) { L.key.lastIndex = a; const k = L.key.exec(text); if (k) { re.lastIndex = L.key.lastIndex; out.push(a, L.key.lastIndex, 5); continue; } }
    if (m[1] !== undefined) out.push(a, b, 1); else if (m[2] !== undefined) out.push(a, b, 2); else if (m[3] !== undefined) out.push(a, b, 3);
    else if (L.kw.has(L.fold ? m[4].toLowerCase() : m[4])) out.push(a, b, 4); else if (text[b] === '(') out.push(a, b, 5);
  }
  return m === null ? text.length : re.lastIndex;
}
