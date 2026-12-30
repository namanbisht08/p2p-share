// Shows Markdown and HTML, and runs HTML and JavaScript, in a sealed frame: it cannot reach this page, the room or the network.
import { markdown } from './markdown.js';
const rule = (scripts) => `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none';img-src data:;font-src data:;media-src data:;style-src 'unsafe-inline'${scripts ? ";script-src 'unsafe-inline'" : ''}"><meta name="viewport" content="width=device-width">`;
const READ = (dark) => `<style>:root{color-scheme:${dark ? 'dark' : 'light'};--l:${dark ? '#2f3a35' : '#d6d9d2'};--s:${dark ? '#1a211e' : '#f1f3ee'};--a:${dark ? '#5fd38d' : '#1c6a40'}}body{margin:0 auto;max-width:860px;padding:24px;background:${dark ? '#0e1311' : '#fff'};color:${dark ? '#f3f5ef' : '#1d2f27'};font:16px/1.6 system-ui,sans-serif;overflow-wrap:anywhere}h1,h2{padding-bottom:.25em;border-bottom:1px solid var(--l)}h1,h2,h3,h4{line-height:1.25;margin:1.3em 0 .6em}body>:first-child{margin-top:0}a{color:var(--a)}code{background:var(--s);padding:.15em .35em;font:.88em/1.5 ui-monospace,Menlo,monospace}pre{background:var(--s);padding:14px;overflow:auto;overflow-wrap:normal}pre code{padding:0;background:none}blockquote{margin:0;padding-left:1em;border-left:3px solid var(--l)}.tb{overflow:auto}table{border-collapse:collapse}td,th{border:1px solid var(--l);padding:6px 12px}img{max-width:100%}hr{border:0;border-top:1px solid var(--l)}.pic{display:inline-block;padding:0 8px;border:1px solid var(--l);font-size:.85em}.task{list-style:none;margin-left:-1.4em}</style>`;
// what the code prints goes on the page; the line number is counted from the first line of the user's own script
const PRINT = (dark) => `<style>body{margin:0;padding:14px 16px;background:${dark ? '#0e1311' : '#fff'};color:${dark ? '#f3f5ef' : '#1d2f27'};font:14px/1.6 ui-monospace,Menlo,monospace}div{white-space:pre-wrap;overflow-wrap:anywhere}.e{color:${dark ? '#ff9d90' : '#b3261e'}}.w{color:${dark ? '#e2b84a' : '#8a5a00'}}.d{color:${dark ? '#87938c' : '#5a6960'}}</style><body><script>(()=>{let n=0;const show=(v,d=0)=>typeof v==='string'?(d?JSON.stringify(v):v):typeof v==='function'?'function '+v.name:v instanceof Error?String(v):v instanceof Map?'Map '+show([...v],1):v instanceof Set?'Set '+show([...v],1):v&&typeof v==='object'?(()=>{try{return JSON.stringify(v,(k,x)=>typeof x==='bigint'?x+'n':x===undefined?null:x,1).replace(/\\n\\s*/g,' ')}catch{return String(v)}})():typeof v==='bigint'?v+'n':String(v);const say=(c,a)=>{if(++n>1000){if(n===1001)say('d',['More than 1,000 lines. The rest is not shown.']);if(n>1001)return}const e=document.createElement('div');e.className=c;e.textContent=a.map((x)=>show(x)).join(' ')||' ';document.body.append(e)};for(const[k,c]of[['log',''],['info',''],['debug','d'],['warn','w'],['error','e'],['table','']])console[k]=(...a)=>say(c,a);addEventListener('error',(e)=>say('e',[e.message+(e.lineno?' (line '+(e.lineno-BASE)+')':'')]));addEventListener('unhandledrejection',(e)=>say('e',['Unhandled: '+show(e.reason)]));addEventListener('load',()=>setTimeout(()=>{if(!n)say('d',['It ran and printed nothing. Use console.log to see a value.'])},300))})()</script>\n<script>\n`;
const inScript = (t) => t.replace(/<(?=\/script|script|!--)/gi, '\\x3C');
export function pageFor(lang, text, run, dark) {
  if (lang === 'md') return rule(false) + READ(dark) + markdown(text);
  if (lang === 'js') { const head = rule(true) + PRINT(dark); return head.replace('BASE', head.split('\n').length - 1) + inScript(text) + '\n</script>'; }
  return rule(run) + text;
}
export class Pane {
  constructor(host, title, again) { Object.assign(this, { host, title, again, now: '' }); }
  show(lang, text, run, dark) {
    const html = pageFor(lang, text, run, dark); if (!run && html === this.now) return; this.now = html;
    this.title.textContent = lang === 'js' ? 'Output' : run ? 'Running' : 'Preview'; this.again.hidden = !run;
    const old = this.host.firstElementChild, y = !run && old?.dataset.run === '' ? old.contentWindow.scrollY : 0, f = document.createElement('iframe'); f.title = this.title.textContent;
    // Never both allow-scripts and allow-same-origin: together they would open the seal
    f.setAttribute('sandbox', run ? 'allow-scripts' : 'allow-same-origin allow-popups allow-popups-to-escape-sandbox'); f.dataset.run = run ? '1' : ''; f.srcdoc = html;
    if (!run) f.onload = () => { f.contentWindow.scrollTo(0, y); f.contentDocument.addEventListener('click', (e) => { const a = e.target.closest?.('a[href^="#"]'); if (a) { e.preventDefault(); f.contentDocument.getElementById(decodeURIComponent(a.getAttribute('href').slice(1)))?.scrollIntoView(); } }); };
    this.host.replaceChildren(f);
  }
  clear() { this.now = ''; this.host.replaceChildren(); }
}
