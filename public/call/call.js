// The call in a whiteboard or code room: the bar under the options, the pictures, and the voices. The voices use the
// line each guest already has to the host's tab; a voice is only added to it when that person joins the call.
import { $, el, icon, toast } from '../shared/ui.js';
import { busy, held } from '../shared/press.js';
import { dress } from '../party/buddy.js';
import { faces } from '../party/faces.js';
import { Video } from '../party/video.js';
import { CAM, MIC, NOCAM, NOMIC } from '../voice/icons.js';
import { Voice } from '../voice/voice.js';
import { CAMS, Call } from './rules.js';

export function setupCall(room, outfit) {
  dress(outfit); const bar = $('#call'), voice = new Voice(); let rules = null, list = [], joined = false, me = '', talk = '', timer = 0, seen = '';
  const name = (id) => room.people.find((p) => p.id === id)?.name || 'Someone', of = (id) => list.find((p) => p.id === id), mine = () => of(room.me), host = () => room.role === 'host';
  const tell = (m, soft) => { m = { t: 'call', ...m }; if (rules) rules.hear('h', m); else room.send(m, { soft }); };
  const video = new Video({ send: (to, d) => tell({ do: 'vid', to, d }), changed: () => draw(), lost: () => { tell({ do: 'cam', on: false }); draw(); } });
  voice.lost = () => { tell({ do: 'mic', on: false }); draw(); };

  // ---------- the bar ----------
  const acts = el('div', { className: 'acts' }), who = el('p', { id: 'inn' }), wall = el('div', { id: 'faces', role: 'group', 'aria-label': 'Cameras', hidden: true }); bar.append(acts, who, wall);
  const button = (id, text, run, cls = '') => { const b = el('button', { type: 'button', id, className: cls, onclick: run }); b.innerHTML = text; return b; };
  const mic = button('mic', '', async () => { await setMic(!voice.track); draw(); }), cam = button('cam', '', async () => { await setCam(!video.track); draw(); });
  const away = [button('joincall', '', () => join(true), 'go'), button('listen', 'Just listen', () => join(false))], inside = [mic, cam, button('leavecall', 'Leave call', () => leave())];
  const tiles = faces(wall, { video, cut: (id) => rules?.blind(id, true), pose: (p) => (p.now ? 'explain' : 'think') });
  function show(b, sign, text, on) { if (held(b)) return; b.innerHTML = icon(sign) + `<span>${text}</span>`; b.setAttribute('aria-label', text); b.setAttribute('aria-pressed', String(on)); }
  function draw() {
    bar.hidden = !room.role || (!room.ready && !joined); const m = mine(), n = list.length, kids = joined ? inside : away; if (acts.firstChild !== kids[0]) { const had = acts.contains(document.activeElement); acts.replaceChildren(...kids); if (had) kids[0].focus({ preventScroll: true }); }
    away[0].textContent = n ? 'Join call' : 'Start a call'; away[1].hidden = !n;
    show(mic, voice.track && !m?.hush ? MIC : NOMIC, m?.hush ? 'Muted by host' : voice.track ? 'Mic on' : 'Mic off', !!voice.track && !m?.hush); mic.disabled = !!m?.hush;
    show(cam, video.track ? CAM : NOCAM, m?.cut ? 'Camera off by host' : video.track ? 'Camera on' : 'Camera off', !!video.track); cam.disabled = !!m?.cut;
    const names = list.map((p) => (p.id === room.me ? 'You' : name(p.id))); who.textContent = !n ? 'Talk and turn on cameras while you work.' : joined && n === 1 ? 'Nobody else is in the call yet.' : 'In the call: ' + names.join(', ');
    tiles(joined ? list.map((p) => ({ ...p, name: name(p.id), now: talk.split(' ').includes(p.id) })) : [], room.me, host()); on?.();
  }
  let on = null;

  // ---------- in and out ----------
  async function join(withMic) { voice.wake(); joined = true; me = room.me; if (host()) { voice.host = true; voice.deaf(false); } tell({ do: 'in' }); draw(); if (withMic) { await setMic(true); draw(); } }
  function leave(say = true) { if (say && joined) tell({ do: 'out' }); joined = false; voice.mic(false); video.close(); if (host()) voice.deaf(true); else voice.out.pause(); draw(); }
  const setMic = (v) => (v ? busy(mic, 'Turning on', () => putMic(true)) : putMic(false)), setCam = (v) => (v ? busy(cam, 'Turning on', () => putCam(true)) : putCam(false));
  async function putMic(v) { const bad = await voice.mic(v); if (!joined) return void voice.mic(false); if (bad) toast(bad.replace('play and listen', 'listen')); tell({ do: 'mic', on: !!voice.track }); draw(); }
  async function putCam(v) {
    if (v && list.filter((p) => p.cam).length >= CAMS) return toast('Four cameras are on already. Someone has to turn theirs off first.');
    const bad = await video.camera(v); if (!joined) return void video.camera(false); if (bad) toast(bad); tell({ do: 'cam', on: !!video.track }); draw();
  }

  // ---------- host: one more voice on a line that is already open ----------
  async function line(id) {
    const pc = room.peers.get(id)?.pc; if (!pc || voice.lines.has(id)) return;
    try { voice.host = true; voice.deaf(!joined); voice.add(pc, id); await pc.setLocalDescription(await pc.createOffer()); room.send1(id, { t: 'call', do: 'sdp', sdp: pc.localDescription.toJSON() }); } catch { voice.cut(id); }
  }
  const start = () => { rules = new Call({ all(m) { room.send(m); take(m); }, one(id, m) { if (id === 'h') take(m); else room.send1(id, m); }, line: (id) => id !== 'h' && line(id) }); timer = setInterval(hearing, 200); };
  function hearing() { if (!list.length) return; const ids = voice.talking().filter((id) => { const p = rules.of(id); return p?.mic && !p.hush; }).join(' '); if (ids === talk) return; const m = { t: 'call', do: 'talk', ids }; for (const p of rules.list) if (p.id !== 'h') room.send1(p.id, m, true); take(m); }

  // ---------- what the host says ----------
  function take(m) {
    if (m.do === 'list' && Array.isArray(m.list)) {
      list = m.list.slice(0, 10); if (rules) for (const id of voice.lines.keys()) { const p = of(id); voice.gate(id, !!p && !p.hush); voice.listen(id, !!p); }
      const p = mine(), hush = !!p?.hush; if (joined && p) { if (hush !== voice.hushed) { voice.hush(hush); toast(hush ? 'The host muted you.' : 'The host unmuted you.'); } if (p.cut && video.track) { video.camera(false); toast('The host turned your camera off.'); } }
      if (joined) video.sync(list.map((x) => ({ ...x, here: true })), room.me); draw();
    } else if (m.do === 'talk') { talk = String(m.ids || ''); const now = talk.split(' '); for (const x of wall.children) x.classList.toggle('now', now.includes(x.dataset.id)); on?.(); }
    else if (m.do === 'vid') { if (joined) video.hear(m.from, m.d); }
    else if (m.do === 'full') { leave(false); toast('The call is full: 10 people at most.'); }
    else if (m.do === 'nocam') { video.camera(false); draw(); toast('Your camera could not be turned on. Four are on already.'); }
    else if (m.do === 'sdp' && !host()) answer(m.sdp);
  }
  async function answer(sdp) { const { pc } = room; if (!pc || !joined) return; try { await pc.setRemoteDescription(sdp); voice.join(pc); await pc.setLocalDescription(await pc.createAnswer()); if (room.pc === pc) tell({ do: 'sdp', sdp: pc.localDescription.toJSON() }); } catch { toast('The call could not connect. Leave it and join again.'); } }

  addEventListener('pointerup', () => { if (joined) voice.wake(); }, true);
  return {
    voice, video, draw, hush: (id, v) => rules?.hush(id, v), blind: (id, v) => rules?.blind(id, v), of, set onchange(f) { on = f; }, get list() { return list; }, get joined() { return joined; }, talking: (id) => talk.split(' ').includes(id),
    hear(m, from) { if (!rules) return take(m); if (m.do === 'sdp') room.peers.get(from)?.pc?.setRemoteDescription(m.sdp).catch(() => {}); else rules.hear(from, m); },
    changed() {   // people came or went, or the connection did
      if (host()) { if (!rules) start(); voice.keep(room.peers); const ids = room.people.map((p) => p.id).join(' '); if (ids !== seen) { seen = ids; rules.people(ids.split(' ')); } }
      else if (!room.ready) { list = []; talk = ''; }
      else if (room.role && joined && room.ready && room.me !== me) { me = room.me; tell({ do: 'in' }); if (voice.track) tell({ do: 'mic', on: true }); if (video.track) tell({ do: 'cam', on: true }); }   // back after a break: a new seat
      draw();
    },
    ended() { clearInterval(timer); if (joined) leave(false); joined = false; voice.close(); video.close(); rules = null; list = []; talk = me = seen = ''; draw(); },
  };
}
