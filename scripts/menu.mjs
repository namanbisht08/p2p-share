// The Tools & games menu, the same on every page. Change it here, then run "npm run menu"; "npm run menu -- --check" only says whether every page has it.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const MENU = [
  ['Share and work together', ['/', 'Send files', 'Straight to their browser'], ['/board', 'Whiteboard', 'Draw together, live'], ['/code', 'Code share', 'Edit the same code'], ['/walkie', 'Walkie-talkie', 'Hold to talk with friends'], ['/phone', 'Phone to computer', 'Photos, files and text, both ways'], ['/screen', 'Screen share', 'Show your screen with a link'], ['/split', 'Split the bill', 'Who pays whom, with UPI codes']],
  ['Private file tools', ['/pdf', 'PDF tools', 'Join, split, reorder, photos to PDF'], ['/scan', 'Scan to PDF', 'Photos of pages, straight and clean'], ['/sign', 'Sign a PDF', 'Draw your signature on the page'], ['/image', 'Image tools', 'Shrink, resize, convert'], ['/redact', 'Hide private details', 'In text or a screenshot'], ['/lock', 'Lock a file', 'With a password']],
  ['Developer tools', ['/compare', 'Compare text', 'See every difference'], ['/jwt', 'JWT and Base64', 'Read tokens, decode, encode'], ['/csv', 'CSV and JSON', 'Turn one into the other'], ['/regex', 'Regex tester', 'Matches, groups and replace'], ['/cron', 'Cron and time zones', 'In words, with the next runs'], ['/qr', 'QR code maker', 'Links, text and Wi-Fi']],
  ['Games, with live voice', ['/games', 'Game zone', 'All the games on one page'], ['/meet', 'Meet me halfway', 'For two, in two cities'], ['/know', 'How well do you know me?', 'A quiz for two, with a score card'], ['/finish', 'Finish my drawing', 'For two: one starts, one finishes'], ['/faker', 'Find the Faker', 'Draw and bluff, 2 to 10'], ['/sketch', 'Draw and guess', 'One draws, the rest guess'], ['/chain', 'Drawing chain', 'A silly line goes wrong, 3 to 10'], ['/tug', 'Tug of war', 'Tap fast, two teams'], ['/moonwalk', 'Moonwalk run', 'Alone or a race of up to 10'], ['/tictactoe', 'Tic tac toe', 'A friend, or cartoon Naman']],
  ['About', ['/how-it-works', 'How it works'], ['/privacy', 'Privacy']],
];
const dir = new URL('../public/', import.meta.url), check = process.argv.includes('--check'), behind = [];
for (const f of readdirSync(dir).filter((x) => x.endsWith('.html'))) {
  const url = f === 'index.html' ? '/' : '/' + f.slice(0, -5), was = readFileSync(new URL(f, dir), 'utf8');
  const menu = '<nav id="menu" popover aria-label="Tools &amp; games">' + MENU.map(([name, ...links]) => `<div><b>${name}</b>${links.map(([to, text, more]) => `<a href="${to}"${to === url ? ' aria-current="page"' : ''}>${text}${more ? `<small>${more}</small>` : ''}</a>`).join('')}</div>`).join('') + '</nav>';
  const now = was.replace(/<nav id="menu"[\s\S]*?<\/nav>/, () => menu).replace(/(popovertarget="menu" aria-label=")[^"]*("[\s\S]*?<span>)[^<]*(<\/span>)/, '$1Tools &amp; games$2Tools &amp; games$3');
  if (!now.includes(menu)) throw new Error(f + ' has no menu'); if (now !== was) { behind.push(f); if (!check) writeFileSync(new URL(f, dir), now); }
}
if (check && behind.length) { console.error('Run npm run menu: these pages have an old menu: ' + behind.join(', ')); process.exit(1); }
