// The Find the Faker page. The host's tab keeps the rules (game.js); every tab, the host's too, only shows what it is told.
import { $, el, guardLeave, icon, themeButton, toast, typing } from '../shared/ui.js';
import { Room } from '../rooms/connection.js';
import { invite } from '../rooms/invite.js';
import { Game, LINES, MIN } from './game.js';
import { sharePicture } from './picture.js';
import { Sheet } from './sheet.js';
import { sound } from './sounds.js';
import { Voice } from '../voice/voice.js';
import { PACKS } from './words.js';

const MIC = '<path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21"/>', OFF = MIC + '<path d="M4 3l16 18"/>';
const BOARD = [['got', 'Wow'], ['fail', 'Oh no'], ['big', 'Are baap re'], ['many', 'Kya ho raha hai'], ['join', 'Chalo'], ['wait', 'Awkward'], ['slow', 'Moments later'], ['trombone', 'Sad trombone']];
const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');   // this tab's own seat, for this visit only
const voice = new Voice(), blank = { t: 'game', ph: 'lobby', players: [], left: 0 };
let game = null, S = blank, me = '', mine = { word: '', faker: false, options: null }, end = 0, ticked = '', joined = false, talk = new Set(), voted = '', timers = [];
const who = (id) => S.players.find((p) => p.id === id), my = () => who(me), name = (id) => who(id)?.name || 'Someone', may = () => S.ph === 'draw' && S.turn === me && room.ready;

// ---------- the room ----------
const room = new Room('faker', {
  wire(pc, id) { if (room.role === 'host') voice.add(pc, id); else voice.join(pc); },
  snapshot: () => ({ game: game.view(), lines: game.list() }),
  load(d) { take(d.game); take({ t: 'lines', list: d.lines }); if (joined) sit(); },
  message(m, from) { if (game) game.hear(from, m); else take(m); },
  changed() { if (game) { game.people(room.people); voice.keep(room.peers); } draw(); },
  ended(why, role) { voice.close(); for (const t of timers) clearInterval(t); timers = []; game = null; S = blank; me = ''; joined = false; talk.clear(); sheet.load([]); if (location.hash) history.replaceState(null, '', location.pathname); draw(); toast(role === 'host' ? 'Game ended.' : why === 'gone' ? 'That game has ended. Start one of your own.' : why === 'closed' ? 'The host ended the game.' : 'You left the game.'); },
});
const tell = (m) => { if (game) game.hear('h', m); else room.send(m); };   // the host plays by the same messages as everyone
const sit = () => { tell({ t: 'sit', key, name: room.name }); if (voice.track) tell({ t: 'mic', on: true }); };
async function start() {
  const b = $('#start'); b.disabled = true; $('#err').textContent = ''; room.name = $('#hname').value.trim(); voice.host = true; voice.wake(); sound.ready();
  game = new Game({ all(m, not) { for (const s of game.seats) if (s.id !== not && s.peer !== 'h' && s.here) room.send1(s.peer, m); for (const id of room.peers.keys()) if (!game.of(id)) room.send1(id, m); if (not !== game.of('h')?.id) take(m); }, one(id, m) { const p = game.seat(id)?.peer; if (p === 'h') take(m); else if (p) room.send1(p, m); } });
  try { await room.start(); } catch (e) { game = null; voice.host = false; b.disabled = false; $('#err').textContent = e.message; return; }
  b.disabled = false; joined = true; history.replaceState(null, '', '#' + room.id); sit(); timers = [setInterval(() => game.tick(), 250), setInterval(hearing, 200)]; draw(); $('#copy')?.focus();
}
function hearing() { const now = voice.talking().map((p) => game.of(p)?.id).filter(Boolean); if (now.join() === [...talk].join()) return; const m = { t: 'talk', ids: now }; room.send(m, { soft: true }); take(m); }
async function join(mic) { room.rename($('#gname').value.trim()); joined = true; voice.wake(); sound.ready(); sit(); draw(); if (mic) await setMic(true); }
async function setMic(on) { const bad = await voice.mic(on); if (bad) toast(bad); tell({ t: 'mic', on: !!voice.track }); draw(); }
voice.lost = () => { tell({ t: 'mic', on: false }); draw(); };

// ---------- what the host tells us ----------
function take(m) {
  if (m.t === 'game') {
    const was = S; S = m; end = performance.now() + m.left; if (m.ph !== 'vote') voted = '';
    if (game) for (const s of game.seats) if (s.peer !== 'h') voice.gate(s.peer, !s.hush); const hush = !!my()?.hush; if (!game && hush !== voice.hushed) { voice.hush(hush); toast(hush ? 'The host muted you.' : 'The host unmuted you.'); }
    if (!may()) sheet.stop(); if (joined && was.players.length) moment(was); draw();
  } else if (m.t === 'secret') { mine = m; draw(); } else if (m.t === 'you') { me = m.id; draw(); }
  else if (m.t === 'ink') sheet.more(m); else if (m.t === 'lines') sheet.load(m.list);
  else if (m.t === 'talk') { talk = new Set(m.ids); for (const li of $('#players').children) li.classList.toggle('talk', talk.has(li.dataset.id)); }
  else if (m.t === 'clip') { if (joined) { sound.play(m.k); const li = $(`#players [data-id="${m.by}"]`); li?.classList.add('ping'); setTimeout(() => li?.classList.remove('ping'), 1200); } }
}
function moment(was) {
  if (S.ph !== was.ph) { if (S.ph === 'look') sound.play('join'); if (S.ph === 'vote') sound.play('many'); if (S.ph === 'guess' && !S.duo) sound.play('big'); if (S.ph === 'result') sound.play(S.result.off ? 'slow' : S.duo ? (S.result.won ? 'tada' : 'trombone') : S.result.won ? 'got' : 'tada'); }
  if (may() && !(was.ph === 'draw' && was.turn === me)) { sound.play('sent'); navigator.vibrate?.(80); }
}
setInterval(() => {   // the clock
  const left = Math.max(0, end - performance.now()), t = $('#time'); if (!t) return; t.textContent = Math.ceil(left / 1000); t.classList.toggle('low', left < 5000);
  const turn = S.round + S.ph + S.turn + S.lap; if (left < 5000 && left > 3000 && ticked !== turn && (S.ph === 'vote' || S.ph === 'draw')) { ticked = turn; sound.play('tick'); }
}, 200);

// ---------- the page ----------
// swaps the contents and leaves the keyboard where it was
function fill(at, kids) { const k = at.contains(document.activeElement) && document.activeElement.dataset.k; at.replaceChildren(...kids.filter(Boolean)); if (k) at.querySelector(`[data-k="${CSS.escape(k)}"]`)?.focus({ preventScroll: true }); }
const button = (k, text, run, cls = '') => { const b = el('button', { type: 'button', className: 'btn ' + cls, textContent: text, onclick: run }); b.dataset.k = k; return b; };
const face = (pose) => el('img', { className: 'face', alt: '', src: `/courier/${pose}.webp?v=3`, width: 96, height: 96 });
const enough = () => S.players.filter((p) => p.here).length >= MIN;
const next = (text) => (game ? (() => { const b = button('go', text, () => game.start(pack), 'go'); b.disabled = !enough(); return b; })() : null);
let pack = 'mix';
const packs = () => { const s = el('select', { id: 'pack', 'aria-label': 'Words' }, ...[['mix', 'All words'], ...Object.entries(PACKS).map(([k, [n]]) => [k, n + ' words'])].map(([v, n]) => el('option', { value: v, textContent: n, selected: v === pack }))); s.dataset.k = 'pack'; s.onchange = () => { pack = s.value; }; return s; };

function say() {
  const r = S.result, mineNow = S.turn === me, inn = my()?.in, clock = el('b', { id: 'time', 'aria-hidden': 'true' }), t = (title, sub, pose, ...kids) => [pose && face(pose), el('div', { className: 'words' }, el('h2', { textContent: title }), sub && el('p', {}, ...[].concat(sub))), S.left ? clock : null, kids.filter(Boolean).length ? el('div', { className: 'acts' }, ...kids.filter(Boolean)) : null];
  const card = !inn ? 'You are watching this round. You play from the next one.' : mine.faker ? ['You are the faker. Topic: ', el('b', { textContent: S.cat })] : ['Your word: ', el('b', { textContent: mine.word }), ' (' + S.cat + ')'];
  if (S.duo && S.ph !== 'result') return pair(t, inn, card);
  if (S.ph === 'look') return !inn ? t('A round is starting', card, 'wave') : mine.faker ? t('You are the faker', ['Everyone else knows the word. You only know the topic: ', el('b', { textContent: S.cat }), '. Blend in.'], 'shocked') : t(mine.word, `Everyone knows this word except the faker. Hint at it, but not too clearly. Topic: ${S.cat}`, 'magnify');
  if (S.ph === 'draw') return t(mineNow ? 'Your turn: draw one line' : name(S.turn) + ' is drawing', card);
  if (S.ph === 'vote') return t('Who is the faker?', !inn ? card : voted ? `You picked ${name(voted)}. ${S.players.filter((p) => p.voted).length} of ${S.players.filter((p) => p.in && p.here).length} have voted.` : 'Talk it over, then pick a name.');
  if (S.ph === 'guess') return S.caught === me ? t('Caught! What was the word?', 'Get it right and you still win.', 'shocked', ...(mine.options || []).map((w) => button('w' + w, w, () => tell({ t: 'guess', word: w })))) : t(name(S.caught) + ' was the faker', 'One last chance: guessing the word still wins it.', 'magnify');
  if (S.ph !== 'result') return [];
  const [a, b, pose] = ending(r); return t(a, b, pose, next('Next round') || el('p', { className: 'hint', textContent: 'The host starts the next round.' }), game && packs(), button('pic', 'Save picture', () => sharePicture(sheet.items, [a, b], `/courier/${pose}.webp?v=3`)));
}
// two players: one draws, one guesses
function pair(t, inn, card) {
  const draws = S.artist === me, artist = name(S.artist), other = S.players.find((p) => p.in && p.id !== S.artist)?.name, topic = ['Topic: ', el('b', { textContent: S.cat })], worth = LINES + 1 - S.lap;
  if (!inn) return t(artist + ' draws, ' + other + ' guesses', card);
  if (S.ph === 'look') return draws ? t(mine.word, `Draw this for ${other}, one line at a time. Topic: ${S.cat}`, 'magnify') : t(artist + ' has a word for you', ['You see one line at a time. The fewer you need, the more points you both get. ', ...topic], 'think');
  if (S.ph === 'draw') return draws ? t(`Your turn: line ${S.lap} of ${LINES}`, card) : t(`${artist} is drawing line ${S.lap} of ${LINES}`, topic);
  return draws ? t(other + ' is guessing', card) : t('What is it?', `Right now it is worth ${worth} ${worth === 1 ? 'point' : 'points'}. A wrong guess ends the round.`, null, ...(mine.options || []).map((w) => button('w' + w, w, () => tell({ t: 'guess', word: w }))), S.lap < LINES && button('more', 'One more line', () => tell({ t: 'more' }), 'go'));
}
function ending(r) {
  if (r.duo) return r.off ? ['Round stopped', `Someone left. The word was ${r.word}.`, 'sad'] : r.won ? [`Got it in ${r.lines} ${r.lines === 1 ? 'line' : 'lines'}`, `The word was ${r.word}. ${LINES + 1 - r.lines} ${r.lines === LINES ? 'point' : 'points'} each.`, 'celebrate'] : ['Not this time', `The word was ${r.word}` + (r.guess ? `, not ${r.guess}.` : '.'), 'sad'];
  const n = r.faker === me ? 'You' : r.name, was = r.faker === me ? 'were' : 'was'; if (r.off) return ['Round stopped', `Someone left. ${n} ${was} the faker and the word was ${r.word}.`, 'sad'];
  if (!r.caught) return [`${n} got away with it`, `${n} ${was} the faker. The word was ${r.word}.`, r.faker === me ? 'celebrate' : 'shocked'];
  return r.won ? [`Caught, but ${n === 'You' ? 'you' : n} still won`, `${n} ${was} the faker and guessed the word: ${r.word}.`, r.faker === me ? 'celebrate' : 'sad'] : [`${n} got caught`, `The word was ${r.word}.` + (r.guess ? ` ${n} guessed ${r.guess}.` : ''), r.faker === me ? 'sad' : 'celebrate'];
}
function row(p) {
  const vote = S.ph === 'vote' && my()?.in && p.in && p.id !== me && p.here, votes = S.ph === 'result' && !S.result.off ? S.result.votes.filter(([, w]) => w === p.id).length : 0, dot = el('i', { className: 'dot' }); dot.style.background = p.c;
  const state = !p.here ? 'Away' : p.hush ? 'Muted by host' : S.ph === 'draw' && S.turn === p.id ? 'Drawing' : S.ph === 'vote' && p.voted ? 'Voted' : votes ? votes + (votes === 1 ? ' vote' : ' votes') : p.host ? 'Host' : '';
  const kids = [dot, el('span', { className: 'nm' }, el('b', { textContent: p.name + (p.id === me ? ' (you)' : '') }), state && el('small', { textContent: state })), el('span', { className: 'pts', title: 'Points', textContent: p.score })];
  const mic = el('span', { className: 'mic' + (p.mic && !p.hush ? '' : ' off'), title: p.hush ? 'Muted by the host' : p.mic ? 'Microphone on' : 'Microphone off' }); mic.innerHTML = icon(p.mic && !p.hush ? MIC : OFF);
  const li = el('li', { className: (S.ph === 'draw' && S.turn === p.id ? 'now ' : '') + (p.here ? '' : 'away ') + (talk.has(p.id) ? 'talk' : '') }); li.dataset.id = p.id;
  if (vote) { const b = el('button', { type: 'button', className: 'pick', 'aria-pressed': String(voted === p.id), 'aria-label': 'Vote for ' + p.name, onclick: () => { voted = p.id; tell({ t: 'vote', who: p.id }); draw(); } }, ...kids); b.dataset.k = 'v' + p.id; li.append(b); } else li.append(...kids);
  if (game && !p.host && p.here) { const b = el('button', { type: 'button', className: 'cut', 'aria-pressed': String(p.hush), 'aria-label': (p.hush ? 'Unmute ' : 'Mute ') + p.name, title: (p.hush ? 'Unmute ' : 'Mute ') + p.name, onclick: () => game.hush(p.id, !p.hush) }); b.innerHTML = icon(p.hush || !p.mic ? OFF : MIC); b.dataset.k = 'm' + p.id; li.append(b); } else li.append(mic);
  return li;
}
let invited = '';
function inviting() { const k = room.code + room.id; if (k === invited) return; invited = k; $('#invite').replaceChildren(...(game ? invite(room, 'Get your friends in', 'Keep this tab open: the game and the voices run through it.') : [])); }
function draw() {
  const at = !room.role ? 'home' : !joined ? 'join' : S.ph === 'lobby' ? 'lobby' : 'play'; document.body.dataset.at = at; $('#home').hidden = at !== 'home'; $('#join').hidden = at !== 'join'; $('#hall').hidden = at === 'home' || at === 'join'; $('#sheet').hidden = $('#say').hidden = at !== 'play'; $('#lobby').hidden = at !== 'lobby';
  const note = room.note, live = $('#live'); live.textContent = note; live.hidden = !note || at === 'home'; $('#room').hidden = !room.role; $('#room').textContent = game ? 'End game' : 'Leave';
  if (at === 'join') { const n = S.players.filter((p) => p.here).length; $('#jsub').textContent = room.ready ? (n ? S.players.filter((p) => p.here).map((p) => p.name).join(', ') + (n === 1 ? ' is' : ' are') + ' here.' : '') : 'Finding the game.'; for (const b of [$('#talk'), $('#quiet')]) b.disabled = !room.ready; return; }
  if (at === 'home') return; inviting();
  if (at === 'lobby') { const n = S.players.filter((p) => p.here).length; fill($('#ready'), game ? [el('p', { textContent: !enough() ? 'Waiting for someone to join. Best with 4 or more, up to 10.' : n === 2 ? '2 are in: one draws, the other guesses. With 3 or more, one of you is the faker.' : `${n} players are in.` }), el('div', { className: 'acts' }, next('Start round'), packs())] : [face('wave'), el('div', {}, el('h2', { textContent: 'You are in' }), el('p', { textContent: 'The host starts the round when everyone is here.' }))]); }
  else $('#ready').replaceChildren();
  if (at === 'play') { fill($('#say'), say()); $('#sheet').classList.toggle('mine', may()); }
  fill($('#players'), S.players.map(row)); $('#players').className = (S.players.length > 4 ? 'many ' : '') + S.ph; $('#all').hidden = !game || S.players.length < 2; const every = S.players.filter((p) => !p.host); $('#all').textContent = every.length && every.every((p) => p.hush) ? 'Unmute everyone' : 'Mute everyone';
  const m = $('#mic'), on = !!voice.track, hush = !!my()?.hush; m.innerHTML = icon(on && !hush ? MIC : OFF) + `<span>${hush ? 'Muted by host' : on ? 'Mic on' : 'Mic off'}</span>`; m.setAttribute('aria-pressed', String(on)); m.classList.toggle('on', on && !hush); m.disabled = hush;
}

const sheet = new Sheet($('#sheet'), { may, me: () => me, color: (id) => who(id)?.c || '#17211c', send: (p) => tell({ t: 'ink', p }), lift: () => tell({ t: 'lift' }) });
$('#start').onclick = start; $('#talk').onclick = () => join(true); $('#quiet').onclick = () => join(false);
$('#mic').onclick = () => setMic(!voice.track); $('#snd').onclick = (e) => { sound.on = !sound.on; e.currentTarget.textContent = sound.on ? 'Sounds on' : 'Sounds off'; e.currentTarget.setAttribute('aria-pressed', String(sound.on)); };
$('#all').onclick = () => { const every = S.players.filter((p) => !p.host), v = !every.every((p) => p.hush); for (const p of every) game.hush(p.id, v); };
$('#clips').append(...BOARD.map(([k, n]) => el('button', { type: 'button', textContent: n, onclick: () => tell({ t: 'clip', k }) })));
$('#room').onclick = () => { if (!game || S.players.length < 2 || confirm('End the game for everyone?')) room.close(); };
for (const [id, go] of [['hname', 'start'], ['gname', 'talk']]) $('#' + id).addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#' + go).click(); });
addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'm' && !typing(e) && !e.metaKey && !e.ctrlKey && !e.altKey && joined && !$('#mic').disabled) $('#mic').click(); });
addEventListener('pointerup', () => { if (joined) voice.wake(); }, true);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { room.awake(); if (joined) voice.wake(); } });
addEventListener('pagehide', (e) => { if (room.role && !e.persisted) room.close(); }); guardLeave(() => !!game && S.players.length > 1);
const fromHash = () => { const id = (location.hash.match(/^#([a-z0-9]{6,16})$/) || [])[1]; if (id && id !== room.id) room.role ? location.reload() : room.enter(id); };
document.readyState === 'complete' ? sound.fetch() : addEventListener('load', () => sound.fetch(), { once: true });
addEventListener('hashchange', fromHash); themeButton(); draw(); fromHash();
export { room, voice, sound, sheet, game, S, mine };   // for the browser tests
