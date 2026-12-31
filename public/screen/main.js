// Screen share: the host's screen goes from their tab to each person watching, on the connection the room already has. The call is the one from the whiteboard.
import { $, copy, el, guardLeave, themeButton, toast } from '../shared/ui.js'; import { busy, held, sure } from '../shared/press.js'; import { Room } from '../rooms/connection.js'; import { invite } from '../rooms/invite.js';
const RATE = 5e6, pic = $('#pic'), sent = new Map(); let track = null, on = false, shown = '', call = null, asked = false; const waits = [];
const room = new Room('screen', {
  wire(pc, id) {
    if (room.role === 'host') { const tx = pc.addTransceiver('video', { direction: 'sendonly', sendEncodings: [{ maxBitrate: RATE, maxFramerate: 30 }] }); sent.set(id, tx.sender); if (track) tx.sender.replaceTrack(track).catch(() => {}); }
    else { const t = pc.getTransceivers().find((x) => x.receiver.track.kind === 'video')?.receiver.track; pic.srcObject = t ? new MediaStream([t]) : null; }
  },
  snapshot: () => ({ on }), load(d) { on = d?.on === true; },
  message(m, from) { if (m.t === 'call') { if (call) call.hear(m, from); else if (waits.length < 200) waits.push([m, from]); } else if (m.t === 'on' && room.role === 'guest') { on = m.v === true; draw(); } },
  changed() { ring(); for (const id of sent.keys()) if (!room.peers.has(id)) sent.delete(id); draw(); },
  ended(why, role) { waits.length = 0; call?.ended(); stop(); sent.clear(); on = false; shown = ''; pic.srcObject = null; if (location.hash) history.replaceState(null, '', location.pathname); draw(); toast(role === 'host' ? 'You stopped sharing.' : why === 'left' ? 'You left.' : why === 'gone' ? 'That screen is no longer shared. Ask for a new link.' : 'They have stopped sharing.'); },
});
function ring() {   // the call is fetched once there is a room; what is said about it before that waits
  if (call) return call.changed(); if (!room.role || asked) return; asked = true;
  import('../call/call.js').then((m) => { call = room.call = m.setupCall(room, 'chain'); call.onchange = names; call.changed(); for (const x of waits.splice(0)) call.hear(...x); }).catch(() => { asked = false; });
}

// ---------- host ----------
function stop() { const t = track; track = null; t?.stop(); }
async function choose() {   // the browser asks what to show. false: nothing was chosen
  let s; try { s = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 30 } }, audio: false }); } catch (e) { if (e.name !== 'NotAllowedError') toast('This browser could not share the screen.'); else if (!track) toast('Nothing was shared. Pick a tab, a window or a screen, then press Share.'); return false; }
  stop(); const t = (track = s.getVideoTracks()[0]); t.contentHint = 'detail';   // sharp words matter more than smooth movement
  t.onended = () => { if (track === t) { track = null; tell(false); } }; pic.srcObject = new MediaStream([t]); for (const x of sent.values()) x.replaceTrack(t).catch(() => {}); return true;
}
function tell(v) { on = v; if (!v) for (const x of sent.values()) x.replaceTrack(null).catch(() => {}); room.send({ t: 'on', v }); draw(); }
$('#start').onclick = (e) => busy(e.currentTarget, 'Opening', async () => { $('#err').textContent = ''; room.name = $('#hname').value.trim(); if (!(await choose())) return; on = true; try { await room.start(); history.replaceState(null, '', '#' + room.id); } catch (x) { stop(); on = false; pic.srcObject = null; $('#err').textContent = x.message; } });
for (const id of ['other', 'again']) $('#' + id).onclick = async () => { if (await choose()) tell(true); };

// ---------- the page ----------
function names() { $('#players').replaceChildren(...room.people.map((p) => { const d = el('i'); d.style.background = p.c; return el('li', { className: call?.talking(p.id) ? 'talk' : '' }, d, p.name + (p.id === room.me ? ' (you)' : '')); })); }
function draw() {
  const host = room.role === 'host', live = $('#live'); $('#home').hidden = !!room.role; $('#hall').hidden = !room.role; document.body.classList.toggle('guest', room.role === 'guest'); live.textContent = room.note; live.hidden = !room.note || !room.role; const end = $('#room'); end.hidden = !room.role; if (!held(end)) end.textContent = host ? 'Stop sharing' : 'Leave';
  const see = on && room.ready; $('#wait').hidden = see; $('#again').hidden = !host; $('#other').hidden = !on; $('#full').hidden = !see || host; $('#what').textContent = !room.ready ? 'Connecting to their screen' : host ? 'Nothing is being shown right now' : 'They are not showing anything right now';
  if (room.role === 'guest' && see && pic.paused) pic.play().catch(() => {}); names(); const k = room.id + room.code; if (host && k !== shown) { shown = k; $('#invite').replaceChildren(...invite(room, '', 'Keep this tab open: the picture comes from it.')); }
}
$('#full').onclick = () => { const s = $('#stage'); if (s.requestFullscreen) s.requestFullscreen().catch(() => {}); else pic.webkitEnterFullscreen?.(); };   // an iPhone only lets the video itself fill the screen
$('#room').onclick = () => { const n = room.people.length - 1; if (room.role === 'host' && n > 0) sure($('#room'), `Stop for ${n === 1 ? 'the one' : 'all ' + n} watching?`, () => room.close()); else room.close(); };
// an iPhone has getDisplayMedia, but it never answers: a phone or tablet watches, a computer shares
if (!navigator.mediaDevices?.getDisplayMedia || matchMedia('(pointer:coarse)').matches) { $('#can').hidden = true; $('#cannot').hidden = false; $('#pass').onclick = (e) => { const url = location.origin + '/screen'; if (navigator.share) navigator.share({ url }).catch(() => {}); else copy(url, 'Link copied', e.currentTarget); }; }
$('#hname').onkeydown = (e) => { if (e.key === 'Enter') $('#start').click(); };
addEventListener('pagehide', (e) => { if (room.role && !e.persisted) room.close(); }); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') room.awake(); }); guardLeave(() => room.role === 'host' && room.people.length > 1);
const fromHash = () => { const id = (location.hash.match(/^#([a-z0-9]{6,16})$/) || [])[1]; if (id && id !== room.id) room.role ? location.reload() : room.enter(id); };
addEventListener('hashchange', fromHash); themeButton(); draw(); fromHash();
export { room };   // for the browser tests
