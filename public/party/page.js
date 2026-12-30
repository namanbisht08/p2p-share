// The page every game shares: getting in, talking, muting, the sound buttons, the cartoon, the clock and the players.
// The host's tab keeps the rules; every tab, the host's too, only shows what it is told. A game passes in what is its own.
import { $, el, guardLeave, icon, themeButton, toast, typing } from '../shared/ui.js';
import { busy, held, sure } from '../shared/press.js';
import { Room } from '../rooms/connection.js';
import { invite } from '../rooms/invite.js';
import { CAM, MIC, NOCAM, NOMIC as OFF } from '../voice/icons.js';
import { Voice } from '../voice/voice.js';
import { dress, face, finish, move, pack, react } from './buddy.js';
import { faces } from './faces.js';
import { sound } from './sounds.js';
import { CAMS } from './table.js';
import { Video } from './video.js';

const BIN = '<path d="M6 6l12 12M18 6L6 18"/>';
const BOARD = [['got', 'Wow'], ['fail', 'Oh no'], ['big', 'Are baap re'], ['many', 'Kya ho raha hai'], ['join', 'Chalo'], ['wait', 'Awkward'], ['slow', 'Moments later'], ['trombone', 'Sad trombone']];
const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');   // this tab's own seat, for this visit only
const blank = { t: 'game', ph: 'lobby', players: [], left: 0 };
const button = (k, text, run, cls = '') => { const b = el('button', { type: 'button', className: 'btn ' + cls, textContent: text, onclick: run }); b.dataset.k = k; return b; };
// swaps the contents and leaves the keyboard where it was
function fill(at, kids) { const k = at.contains(document.activeElement) && document.activeElement.dataset.k; at.replaceChildren(...kids.filter(Boolean)); if (k) at.querySelector(`[data-k="${CSS.escape(k)}"]`)?.focus({ preventScroll: true }); }

// o: kind, make(out) the rules, min, lobby(n) and say() the words, invite its title, begin() what start() gets, extra() a choice for the host,
// and if needed: message(m), snapshot(), load(d), before(was), moment(was), show(at), state(p), pick(p), over(), ticks(), points, solo, pose(p): the cartoon for someone with no camera on
export function party(o) {
  dress(o.kind); document.body.dataset.game = o.kind;
  const voice = new Voice(), T = { S: blank, me: '', mine: {}, game: null, alone: false, voice, sound, button };
  let end = 0, ticked = '', joined = false, talk = new Set(), timers = [], seen = '', invited = '', removing = false, asked = '', asking = 0;
  const video = (T.video = new Video({ send: (to, d) => tell({ t: 'vid', to, d }), changed: () => draw(), lost: () => { tell({ t: 'cam', on: false }); draw(); } })), wall = faces($('#faces'), { video, cut: (id) => T.game?.blind(id, true), pose: (p) => o.pose?.(p) || (T.S.ph === 'lobby' ? 'wave' : T.S.ph === 'result' ? 'celebrate' : T.S.turn === p.id ? 'act' : p.did ? 'thumbs_up' : 'think') });
  const who = (T.who = (id) => T.S.players.find((p) => p.id === id)), my = (T.my = () => who(T.me)); T.name = (id) => who(id)?.name || 'Someone'; T.clock = () => Math.max(0, end - performance.now());
  const here = () => T.S.players.filter((p) => p.here), enough = () => T.alone || here().length >= o.min;

  // ---------- the room ----------
  const room = (T.room = new Room(o.kind, {
    wire(pc, id) { if (room.role === 'host') voice.add(pc, id); else voice.join(pc); },
    snapshot: () => ({ game: T.game.view(), more: o.snapshot?.() }),
    load(d) { take(d.game); o.load?.(d.more); if (joined) sit(); },
    message(m, from) { if (T.game) T.game.hear(from, m); else take(m); },
    changed() { if (T.game) { T.game.people(room.people); voice.keep(room.peers); } draw(); },
    ended(why, role) { over(); toast(role === 'host' ? 'Game ended.' : why === 'gone' ? 'That game has ended. Start one of your own.' : why === 'out' ? 'The host took you out of the game.' : why === 'closed' ? 'The host ended the game.' : 'You left the game.'); },
  }));
  function over() { voice.close(); video.close(); removing = false; for (const t of timers) clearInterval(t); timers = []; Object.assign(T, { game: null, S: blank, me: '', mine: {}, alone: false }); joined = false; talk.clear(); o.over?.(); if (location.hash) history.replaceState(null, '', location.pathname); draw(); }
  const tell = (T.tell = (m, soft) => { if (T.game) T.game.hear('h', m); else room.send(m, { soft }); });   // the host plays by the same messages as everyone
  const sit = () => { tell({ t: 'sit', key, name: room.name }); if (voice.track) tell({ t: 'mic', on: true }); if (video.track) tell({ t: 'cam', on: true }); };
  const table = () => (T.game = o.make({
    all(m, not, soft) { const g = T.game; for (const s of g.seats) if (s.id !== not && s.peer !== 'h' && s.here) room.send1(s.peer, m, soft); for (const id of room.peers.keys()) if (!g.of(id)) room.send1(id, m, soft); if (not !== g.of('h')?.id) take(m); },
    one(id, m) { const p = T.game.seat(id)?.peer; if (p === 'h') take(m); else if (p) room.send1(p, m); },
  }));
  const begin = () => { joined = true; pack(); sit(); timers = [setInterval(() => T.game.tick(), 250)]; };
  const start = () => busy($('#start'), 'Starting', open);
  async function open() {
    $('#err').textContent = ''; room.name = $('#hname').value.trim(); voice.host = true; voice.wake(); sound.ready(); table();
    try { await room.start(); } catch (e) { T.game = null; voice.host = false; $('#err').textContent = e.message; return; }
    history.replaceState(null, '', '#' + room.id); begin(); timers.push(setInterval(hearing, 200)); draw(); $('#copy')?.focus();
  }
  // on your own: the same rules, with no room and no connection
  function solo() { room.name = $('#hname').value.trim() || 'You'; sound.ready(); T.alone = true; table(); begin(); T.game.start(...(o.begin?.() || [])); }
  function hearing() { const now = voice.talking().map((p) => T.game.of(p)?.id).filter(Boolean); if (now.join() === [...talk].join()) return; const m = { t: 'talk', ids: now }; room.send(m, { soft: true }); take(m); }
  async function join(mic) { room.rename($('#gname').value.trim()); joined = true; pack(); voice.wake(); sound.ready(); sit(); draw(); if (mic) await setMic(true); }
  const setMic = async (on) => { await (on ? busy($('#mic'), 'Turning on', () => putMic(true)) : putMic(false)); draw(); }, setCam = async (on) => { await (on ? busy($('#cam'), 'Turning on', () => putCam(true)) : putCam(false)); draw(); };
  async function putMic(on) { const bad = await voice.mic(on); if (bad) toast(bad); tell({ t: 'mic', on: !!voice.track }); draw(); }
  async function putCam(on) {
    if (on && T.S.players.filter((p) => p.cam).length >= CAMS) return toast('Four cameras are on already. Someone has to turn theirs off first.');
    const bad = await video.camera(on); if (!joined) return video.camera(false); if (bad) toast(bad); tell({ t: 'cam', on: !!video.track }); draw();
  }
  function remove(p) { if (asked !== p.id) { asked = p.id; clearTimeout(asking); asking = setTimeout(() => { asked = ''; draw(); }, 4000); return draw(); } asked = ''; const peer = T.game.remove(p.id); if (!peer) return; removing = false; room.send1(peer, { t: 'out' }); setTimeout(() => room.drop(peer), 400); toast(`${p.name} is out. Nobody new can join until you let them in.`); draw(); }
  voice.lost = () => { tell({ t: 'mic', on: false }); draw(); };

  // ---------- what the host tells us ----------
  function take(m) {
    if (m.t === 'game') {
      const was = T.S; T.S = m; end = performance.now() + m.left;
      if (T.game) for (const s of T.game.seats) if (s.peer !== 'h') voice.gate(s.peer, !s.hush); if (T.game) for (const id of voice.lines.keys()) voice.listen(id, !!T.game.of(id)); const hush = !!my()?.hush; if (!T.game && hush !== voice.hushed) { voice.hush(hush); toast(hush ? 'The host muted you.' : 'The host unmuted you.'); }
      if (my()?.cut && video.track) { video.camera(false); toast('The host turned your camera off.'); } if (joined) video.sync(m.players, T.me);
      o.before?.(was); const live = joined && was.players.length; if (live) o.moment?.(was); draw();
      if (m.ph !== 'result') $('#finish')?.remove(); const last = $('#say .face'); if (live && m.ph === 'result' && was.ph !== 'result' && last) finish(last.dataset.pose);
    } else if (m.t === 'secret') { T.mine = m; draw(); } else if (m.t === 'you') { T.me = m.id; draw(); }
    else if (m.t === 'vid') { if (joined) video.hear(m.from, m.d); } else if (m.t === 'nocam') { video.camera(false); toast('Your camera could not be turned on. Four are on already.'); draw(); } else if (m.t === 'out') { if (!T.game) room.stop('out'); }
    else if (m.t === 'talk') { talk = new Set(m.ids); for (const li of $('#players').children) li.classList.toggle('talk', talk.has(li.dataset.id)); for (const x of $('#faces').children) x.classList.toggle('now', talk.has(x.dataset.id)); }
    else if (m.t === 'clip') { if (!joined) return; sound.play(m.k); react(m.k, T.name(m.by), BOARD.find(([k]) => k === m.k)[1]); const li = $(`#players [data-id="${m.by}"]`); li?.classList.add('ping'); setTimeout(() => li?.classList.remove('ping'), 1200); }
    else o.message?.(m);
  }
  setInterval(() => {   // the clock
    const left = T.clock(), t = $('#time'); if (!t) return; t.textContent = Math.ceil(left / 1000); t.classList.toggle('low', left < 5000);
    const now = T.S.round + T.S.ph + (T.S.turn || '') + (T.S.lap || ''); if (left < 5000 && left > 3000 && ticked !== now && o.ticks?.()) { ticked = now; sound.play('tick'); draw(); }
  }, 200);

  // ---------- the page ----------
  // the line of words above the game: a face, a title, a sentence, the clock and any buttons
  const late = () => T.S.left && T.clock() < 5000 && o.ticks?.();   // your time is nearly up
  T.t = (title, sub, pose, ...kids) => [pose && face(late() ? 'shocked' : pose), el('div', { className: 'words' }, el('h2', { textContent: title }), sub && el('p', {}, ...[].concat(sub))), T.S.left ? el('b', { id: 'time', 'aria-hidden': 'true', textContent: Math.ceil(T.clock() / 1000) }) : null, kids.filter(Boolean).length ? el('div', { className: 'acts' }, ...kids.filter(Boolean)) : null];
  T.next = (text) => { if (!T.game) return null; const b = button('go', text, () => T.game.start(...(o.begin?.() || [])), 'go'); b.disabled = !enough(); return b; };
  T.again = (text = 'Play again') => T.next(text) || el('p', { className: 'hint', textContent: 'The host starts the next round.' });
  function row(p) {
    const { S, me, game } = T, dot = el('i', { className: 'dot' }); dot.style.background = p.c; const state = !p.here ? 'Away' : p.hush ? 'Muted by host' : o.state?.(p) || (p.host ? 'Host' : ''), pick = o.pick?.(p);
    const kids = [dot, el('span', { className: 'nm' }, el('b', { textContent: p.name + (p.id === me ? ' (you)' : '') }), state && el('small', { textContent: state })), o.points !== false && el('span', { className: 'pts', title: 'Points', textContent: p.score })].filter(Boolean);
    const mic = el('span', { className: 'mic' + (p.mic && !p.hush ? '' : ' off'), title: p.hush ? 'Muted by the host' : p.mic ? 'Microphone on' : 'Microphone off' }); mic.innerHTML = icon(p.mic && !p.hush ? MIC : OFF);
    const li = el('li', { className: (S.turn === p.id ? 'now ' : '') + (p.here ? '' : 'away ') + (talk.has(p.id) ? 'talk' : '') }); li.dataset.id = p.id;
    if (pick) { const b = el('button', { type: 'button', className: 'pick', 'aria-pressed': String(pick.on), 'aria-label': pick.label, onclick: () => { pick.run(); draw(); } }, ...kids); b.dataset.k = 'v' + p.id; li.append(b); } else li.append(...kids);
    if (game && p.cut && p.here) { const b = el('button', { type: 'button', className: 'cut', 'aria-pressed': 'true', 'aria-label': `Allow ${p.name}’s camera`, title: `Allow ${p.name}’s camera`, onclick: () => game.blind(p.id, false) }); b.innerHTML = icon(NOCAM); b.dataset.k = 'c' + p.id; li.append(b); }
    if (game && removing && !p.host) { const b = el('button', { type: 'button', className: 'cut', 'aria-label': 'Remove ' + p.name, title: 'Remove ' + p.name, onclick: () => remove(p) }); if (asked === p.id) { b.classList.add('sure'); b.textContent = 'Take out?'; b.setAttribute('aria-label', `Take ${p.name} out? Press again`); } else b.innerHTML = icon(BIN); b.dataset.k = 'r' + p.id; li.append(b); }
    else if (game && !p.host && p.here) { const b = el('button', { type: 'button', className: 'cut', 'aria-pressed': String(p.hush), 'aria-label': (p.hush ? 'Unmute ' : 'Mute ') + p.name, title: (p.hush ? 'Unmute ' : 'Mute ') + p.name, onclick: () => game.hush(p.id, !p.hush) }); b.innerHTML = icon(p.hush || !p.mic ? OFF : MIC); b.dataset.k = 'm' + p.id; li.append(b); } else if (!T.alone) li.append(mic);
    return li;
  }
  function inviting() { const k = room.code + room.id; if (k === invited) return; invited = k; $('#invite').replaceChildren(...(T.game && !T.alone ? invite(room, o.invite || 'Get your friends in', 'Keep this tab open: the game and the voices run through it.') : [])); }
  function draw() {
    const { S, game } = T, on = !!room.role || T.alone, at = !on ? 'home' : !joined ? 'join' : S.ph === 'lobby' ? 'lobby' : 'play', live = $('#live'); document.body.dataset.at = at; document.body.dataset.ph = S.ph; document.body.classList.toggle('alone', T.alone);
    $('#home').hidden = at !== 'home'; $('#join').hidden = at !== 'join'; $('#hall').hidden = at === 'home' || at === 'join'; $('#lobby').hidden = at !== 'lobby'; for (const x of document.querySelectorAll('.play')) x.hidden = at !== 'play'; live.textContent = room.note; live.hidden = !room.note || at === 'home'; $('#room').hidden = !on; if (!held($('#room'))) $('#room').textContent = game ? 'End game' : 'Leave';
    if (at === 'join') { const n = here(); $('#jsub').textContent = room.ready ? (n.length ? n.map((p) => p.name).join(', ') + (n.length === 1 ? ' is' : ' are') + ' here.' : '') : 'Finding the game.'; for (const b of [$('#talk'), $('#quiet')]) b.disabled = !room.ready || !!S.shut || !!S.full; if (S.shut && room.ready) $('#jsub').textContent = 'The host is not letting new people in right now.'; else if (S.full && room.ready) $('#jsub').textContent = 'Two people are playing already. Start a game of your own.'; return; }
    if (at === 'home') return; inviting();
    if (at === 'lobby') fill($('#ready'), game ? [el('p', { textContent: o.lobby(here().length) }), el('div', { className: 'acts' }, T.next('Start round'), o.extra?.())] : [face('wave'), el('div', {}, el('h2', { textContent: 'You are in' }), el('p', { textContent: 'The host starts the round when everyone is here.' }))]);
    else $('#ready').replaceChildren();
    if (at === 'play') { fill($('#say'), o.say()); const f = $('#say .face'), k = S.round + S.ph + (S.turn || '') + (S.lap || '') + f?.src; if (f && k !== seen) move(f, f.dataset.pose); seen = k; }
    o.show?.(at); fill($('#players'), S.players.map(row)); $('#players').className = (S.players.length > 4 ? 'many ' : '') + S.ph; $('#all').hidden = !game || S.players.length < 2; const every = S.players.filter((p) => !p.host); $('#all').textContent = every.length && every.every((p) => p.hush) ? 'Unmute everyone' : 'Mute everyone';
    const m = $('#mic'), mic = !!voice.track, hush = !!my()?.hush; if (!held(m)) m.innerHTML = icon(mic && !hush ? MIC : OFF) + `<span>${hush ? 'Muted by host' : mic ? 'Mic on' : 'Mic off'}</span>`; m.setAttribute('aria-pressed', String(mic)); m.classList.toggle('on', mic && !hush); m.disabled = hush;
    const c = $('#cam'), lit = !!video.track, cut = !!my()?.cut, says = cut ? 'Camera off by host' : lit ? 'Camera on' : 'Camera off'; if (!held(c)) c.innerHTML = icon(lit ? CAM : NOCAM) + `<span>${says}</span>`; c.setAttribute('aria-label', says); c.setAttribute('aria-pressed', String(lit)); c.classList.toggle('on', lit); c.disabled = cut;
    wall(S.players.map((p) => ({ ...p, now: talk.has(p.id) })), T.me, !!game); $('#kick').hidden = !game || S.players.length < 2; $('#kick').textContent = removing ? 'Cancel' : 'Remove a player'; $('#door').hidden = !game || !S.shut;
  }
  T.draw = draw; T.setCam = setCam;

  // called by the game once it is ready to draw
  T.open = () => {
    $('#start').onclick = start; $('#talk').onclick = () => join(true); $('#quiet').onclick = () => join(false); if (o.solo) $('#solo').onclick = solo;
    $('#cam').onclick = () => setCam(!video.track); $('#kick').onclick = () => { removing = !removing; draw(); }; $('#door').onclick = () => T.game.door(true);
    $('#mic').onclick = () => setMic(!voice.track); $('#snd').onclick = (e) => { sound.on = !sound.on; e.currentTarget.textContent = sound.on ? 'Sounds on' : 'Sounds off'; e.currentTarget.setAttribute('aria-pressed', String(sound.on)); };
    $('#all').onclick = () => { const every = T.S.players.filter((p) => !p.host), v = !every.every((p) => p.hush); for (const p of every) T.game.hush(p.id, v); };
    $('#clips').append(...BOARD.map(([k, n]) => el('button', { type: 'button', textContent: n, onclick: () => tell({ t: 'clip', k }) })));
    $('#room').onclick = () => { if (T.alone) over(); else if (!T.game || T.S.players.length < 2) room.close(); else sure($('#room'), `End for all ${T.S.players.length}?`, () => room.close()); };
    for (const [id, go] of [['hname', 'start'], ['gname', 'talk']]) $('#' + id).addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#' + go).click(); });
    addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'm' && !typing(e) && !e.metaKey && !e.ctrlKey && !e.altKey && joined && !T.alone && !$('#mic').disabled) $('#mic').click(); });
    addEventListener('pointerup', () => { if (joined) voice.wake(); }, true);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { room.awake(); if (joined) voice.wake(); } });
    addEventListener('pagehide', (e) => { if (room.role && !e.persisted) room.close(); }); guardLeave(() => !!T.game && T.S.players.length > 1);
    const fromHash = () => { const id = (location.hash.match(/^#([a-z0-9]{6,16})$/) || [])[1]; if (id && id !== room.id) room.role ? location.reload() : room.enter(id); };
    document.readyState === 'complete' ? sound.fetch() : addEventListener('load', () => sound.fetch(), { once: true });
    addEventListener('hashchange', fromHash); themeButton(); draw(); fromHash();
  };
  return T;
}
