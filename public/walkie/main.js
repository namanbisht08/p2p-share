// The walkie-talkie page: hold the button to talk, everyone else hears it, one person at a time.
import { $, el, guardLeave, themeButton, toast, typing } from '../shared/ui.js';
import { busy, held, sure } from '../shared/press.js';
import { Room } from '../rooms/connection.js';
import { invite } from '../rooms/invite.js';
import { Voice } from '../voice/voice.js';
import { Channel } from './channel.js';
import { tone } from './tones.js';

const voice = new Voice(), quiet = { inn: [], floor: '' }; let chan = null, C = quiet, joined = false, want = false, timer = 0, shown = '';
const name = (id) => room.people.find((p) => p.id === id)?.name || 'Someone';
const room = new Room('walkie', {
  wire(pc, id) { if (room.role === 'host') { voice.add(pc, id); voice.gate(id, chan?.floor === id); } else voice.join(pc); },
  snapshot: () => chan.view(),
  load(d) { want = false; take(d); if (joined) tell({ t: 'in' }); },
  message(m, from) { if (chan) chan.hear(from, m); else if (m.t === 'ch') take(m); },
  changed() { if (chan) { chan.people(room.people.map((p) => p.id)); voice.keep(room.peers); } draw(); },
  ended(why, role) { voice.close(); clearInterval(timer); chan = null; C = quiet; joined = want = false; shown = ''; if (location.hash) history.replaceState(null, '', location.pathname); draw(); toast(role === 'host' ? 'Channel closed.' : why === 'gone' ? 'That channel has closed. Start one of your own.' : why === 'closed' ? 'The host closed the channel.' : 'You left the channel.'); },
});
const tell = (m) => { if (chan) chan.hear('h', m); else room.send(m); };

const start = () => busy($('#start'), 'Opening', open);
async function open() {
  $('#err').textContent = ''; room.name = $('#hname').value.trim(); voice.host = true; voice.wake(); chan = new Channel((m) => { room.send(m); take(m); });
  try { await room.start(); } catch (e) { chan = null; voice.host = false; $('#err').textContent = e.message; return; }
  history.replaceState(null, '', '#' + room.id); timer = setInterval(() => chan.tick(), 250); await enter();
}
async function enter() { joined = true; voice.wake(); voice.hush(true); tell({ t: 'in' }); draw(); await mic(); }
async function mic() { const bad = await voice.mic(true); if (bad) toast(bad.replace('play and listen', 'listen')); draw(); return !bad; }
voice.lost = () => { let go = want; want = false; if (go) tell({ t: 'over' }); draw(); };

function take(m) {
  const was = C, me = room.me; C = m; const mine = m.floor === me; voice.hush(!mine); if (chan) for (const id of room.peers.keys()) voice.gate(id, m.floor === id);
  if (joined && m.floor !== was.floor) {
    if (mine) { tone.play('go'); navigator.vibrate?.(40); } else if (m.floor) tone.play('in'); else tone.play('over');
    if (was.floor === me && !mine && want) { want = false; toast('One minute is up. Press again to carry on.'); }
  }
  if (want && m.floor && !mine) { want = false; tone.play('busy'); }   // someone was quicker
  draw();
}
function press() {
  if (want || !joined || !room.ready) return; voice.wake(); if (!voice.track) return void mic();
  if (C.floor && C.floor !== room.me) { tone.play('busy'); return; } want = true; tell({ t: 'ask' }); draw();
}
function release() { if (!want) return; want = false; tell({ t: 'over' }); draw(); }

function draw() {
  const at = !room.role ? 'home' : !joined ? 'join' : 'on', live = $('#live'); for (const [id, k] of [['home', 'home'], ['join', 'join'], ['hall', 'on']]) $('#' + id).hidden = at !== k;
  live.textContent = room.note; live.hidden = !room.note || at === 'home'; $('#room').hidden = !room.role; if (!held($('#room'))) $('#room').textContent = chan ? 'Close channel' : 'Leave';
  if (at === 'join') { const n = C.inn.map(name); $('#jsub').textContent = room.ready ? n.join(', ') + (n.length === 1 ? ' is' : ' are') + ' on the channel.' : 'Finding the channel.'; $('#go').disabled = !room.ready; return; }
  if (at === 'home') return;
  const mine = C.floor === room.me, other = C.floor && !mine, alone = C.inn.length < 2, b = $('#ptt'), tap = $('#tap').checked;
  $('#radio').className = mine ? 'mine' : other ? 'other' : ''; $('#pose').src = `/courier/${mine ? 'explain' : other ? 'think' : alone ? 'doze' : 'wave'}.webp?v=3`; $('#pose').hidden = alone && !mine;
  $('#who').textContent = mine ? 'You are on air' : other ? name(C.floor) + ' is talking' : alone ? 'Nobody else is here yet' : 'Channel is free';
  $('#sub').textContent = mine ? (tap ? 'Tap again when you are done.' : 'Let go when you are done.') : other ? 'Wait for the beep, then it is your turn.' : alone ? 'Send them the link. They only need to tap Join.' : voice.track ? 'Talk after the beep.' : 'You can listen. To talk, turn on your microphone.';
  b.textContent = !voice.track ? 'Turn on the microphone' : mine ? 'On air' : other ? 'Busy' : tap ? 'Tap to talk' : 'Hold to talk'; b.setAttribute('aria-pressed', String(mine)); b.classList.toggle('wait', !!other || !room.ready);
  $('#players').replaceChildren(...C.inn.map((id) => { const d = el('i', { className: 'dot' }), p = room.people.find((x) => x.id === id); d.style.background = p?.c || '#7f8b84'; return el('li', { className: id === C.floor ? 'now talk' : '' }, d, el('span', { className: 'nm' }, el('b', { textContent: name(id) + (id === room.me ? ' (you)' : '') }), id === C.floor ? el('small', { textContent: 'On air' }) : p?.host && el('small', { textContent: 'Host' }))); }));
  const k = room.id + room.code; if (k !== shown) { shown = k; $('#invite').replaceChildren(...invite(room, '', chan ? 'Keep this tab open: the channel runs through it.' : '')); $('#how').open = !!chan; }
}

const ptt = $('#ptt'), tapping = () => $('#tap').checked;
ptt.addEventListener('pointerdown', (e) => { if (e.button) return; if (tapping()) return; e.preventDefault(); ptt.focus({ preventScroll: true }); ptt.setPointerCapture(e.pointerId); press(); });
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) ptt.addEventListener(n, () => { if (!tapping()) release(); });
ptt.addEventListener('click', (e) => { if (tapping()) (want ? release : press)(); else if (!e.detail && !voice.track) press(); }); ptt.addEventListener('contextmenu', (e) => e.preventDefault());
const space = (e) => (e.key === ' ' || (e.key === 'Enter' && e.target === ptt)) && !typing(e) && joined && (e.target === ptt || e.target === document.body);
addEventListener('keydown', (e) => { if (!space(e)) return; e.preventDefault(); if (e.repeat) return; if (tapping() && want) release(); else press(); });
addEventListener('keyup', (e) => { if (!space(e)) return; e.preventDefault(); if (!tapping()) release(); });
addEventListener('blur', () => { if (!tapping()) release(); });   // a key let go in another window is never heard here
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') release(); else { room.awake(); if (joined) voice.wake(); } });
$('#tap').onchange = () => { release(); draw(); };
$('#start').onclick = start; $('#go').onclick = () => { room.rename($('#gname').value.trim()); enter(); }; $('#room').onclick = () => { if (!chan || C.inn.length < 2) room.close(); else sure($('#room'), `Close for all ${C.inn.length}?`, () => room.close()); };
for (const [id, go] of [['hname', 'start'], ['gname', 'go']]) $('#' + id).addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#' + go).click(); });
addEventListener('pagehide', (e) => { if (room.role && !e.persisted) room.close(); }); guardLeave(() => !!chan && C.inn.length > 1);
const fromHash = () => { const id = (location.hash.match(/^#([a-z0-9]{6,16})$/) || [])[1]; if (id && id !== room.id) room.role ? location.reload() : room.enter(id); };
addEventListener('hashchange', fromHash); themeButton(); draw(); fromHash();
export { room, voice, tone, chan, C };   // for the browser tests
