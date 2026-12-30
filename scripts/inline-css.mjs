// The home page carries site.css inside it, so the first text never waits for a second download.
// Run "npm run css" after every change to site.css; "npm run css -- --check" only says whether it is up to date.
import { readFileSync, writeFileSync } from 'node:fs';
const page = new URL('../public/index.html', import.meta.url), css = readFileSync(new URL('../public/site.css', import.meta.url), 'utf8');
const small = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s*\n\s*/g, '\n').trim();
const now = readFileSync(page, 'utf8'), next = now.replace(/(<style id="site">)[\s\S]*?(<\/style>)/, (_, a, b) => a + '\n' + small + '\n' + b);
if (!now.includes('<style id="site">')) throw new Error('index.html has no <style id="site">');
if (process.argv.includes('--check')) { if (now !== next) { console.error('index.html is behind site.css: run npm run css'); process.exit(1); } }
else writeFileSync(page, next);
