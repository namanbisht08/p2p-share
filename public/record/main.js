// Screen recorder: what the browser captures, and the microphone if wanted, into one video that is played back and saved.
import { $, copy, guardLeave, save, themeButton } from '../shared/ui.js'; import { busy, done, sure } from '../shared/press.js'; import { size } from '../shared/files.js'; import { clock, kind } from './kind.js';
const RATE = 5e6, MOST = 2e9, pic = $('#pic'), title = document.title, media = navigator.mediaDevices, as = globalThis.MediaRecorder && kind((t) => MediaRecorder.isTypeSupported(t));
let rec = null, video = null, url = '', saved = true, tick = 0; const say = (t, bad) => { $('#say').textContent = t; $('#say').classList.toggle('bad', !!bad); };
const listen = () => media.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }), end = (...s) => s.forEach((x) => x?.getTracks().forEach((t) => t.stop()));
// asked for when it is ticked, so the browser's question does not come after the recording has begun
$('#mic').onchange = async () => { if (!$('#mic').checked) return; try { end(await listen()); say(''); } catch (e) { $('#mic').checked = false; say(e.name === 'NotFoundError' ? 'No microphone was found.' : 'The browser did not allow the microphone. Allow it beside the address, then tick this again.', true); } };
function mix(ctx, list) { const to = ctx.createMediaStreamDestination(); for (const s of list) ctx.createMediaStreamSource(s).connect(to); return to.stream.getAudioTracks(); }

// An MP4 from Chrome is ruined from the moment the window changes size, so the picture keeps the size it began with: a new size is fitted inside it.
// shortcut: only browsers with these two classes (Chrome, Edge); WebM copes by itself, Safari's MP4 is not checked
function steady(track) {
  if (as.ext !== 'mp4' || !globalThis.MediaStreamTrackProcessor || !globalThis.MediaStreamTrackGenerator) return track;
  const out = new MediaStreamTrackGenerator({ kind: 'video' }); let c, g, W, H;
  new MediaStreamTrackProcessor({ track }).readable.pipeThrough(new TransformStream({ transform(f, to) {
    const w = f.displayWidth, h = f.displayHeight; W ||= w; H ||= h; if (w === W && h === H) return to.enqueue(f);
    if (!c) { c = new OffscreenCanvas(W, H); g = c.getContext('2d', { alpha: false }); } const k = Math.min(W / w, H / h); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.drawImage(f, (W - w * k) / 2, (H - h * k) / 2, w * k, h * k); const n = new VideoFrame(c, { timestamp: f.timestamp }); f.close(); to.enqueue(n);
  } })).pipeTo(out.writable).catch(() => {}); return out;
}

async function start() {
  say(''); const loud = $('#sound').checked, talk = $('#mic').checked; let shown, voice, ctx;
  const asked = talk ? listen().catch((e) => (console.warn(e), null)) : null;   // both in the same click: once a tab is picked this page is behind it, and a browser may make a page behind wait for the microphone
  try { shown = await media.getDisplayMedia({ video: { frameRate: { ideal: 30 } }, audio: loud, systemAudio: loud ? 'include' : 'exclude' }); } catch (e) { asked?.then(end); return say(e.name === 'NotAllowedError' ? 'Nothing was recorded. Pick a tab, a window or a screen, then press Share. On a Mac, the browser may first need permission in System Settings, under Screen Recording.' : 'This browser could not record the screen.', true); }
  try {
    if (talk && !(voice = await asked)) throw new Error('no microphone'); const heard = [shown.getAudioTracks().length && new MediaStream(shown.getAudioTracks()), voice].filter(Boolean); if (heard.length) { ctx = new AudioContext(); await ctx.resume(); }
    const parts = [], track = shown.getVideoTracks()[0], r = new MediaRecorder(new MediaStream([steady(track), ...(ctx ? mix(ctx, heard) : [])]), { mimeType: as.type, videoBitsPerSecond: RATE, audioBitsPerSecond: 128000 }); let bytes = 0, ran = 0, since = performance.now(), why = '';
    const time = () => ran + (r.state === 'recording' ? performance.now() - since : 0), show = () => { const t = clock(time()); $('#time').textContent = t; $('#size').textContent = bytes ? size(bytes) : ''; document.title = (r.state === 'paused' ? 'Paused ' : 'Recording ') + t; };
    const stop = (text = '') => { if (r.state === 'inactive') return; ran = time(); why = text; r.stop(); };
    r.ondataavailable = (e) => { if (!e.data.size) return; parts.push(e.data); bytes += e.data.size; if (bytes > MOST) stop('It stopped at 2 GB, the most one recording can be.'); };
    r.onpause = r.onresume = () => { const off = r.state === 'paused'; $('#live').classList.toggle('off', off); $('#pause').textContent = off ? 'Go on' : 'Pause'; show(); };
    r.onerror = () => { why = 'The browser stopped the recording. What it had until then is kept.'; if (r.state !== 'inactive') r.stop(); };
    r.onstop = () => { clearInterval(tick); end(shown, voice); ctx?.close(); rec = null; document.title = title; if (bytes) ready(new Blob(parts, { type: as.type.split(';')[0] }), ran, why); else { home(); say('Nothing was recorded. Try again.', true); } };
    track.onended = () => stop(); for (const t of voice?.getTracks() || []) t.onended = () => rec && say('The microphone was unplugged, so your voice is no longer recorded.', true);
    rec = { stop, pause() { if (r.state === 'recording') { ran = time(); r.pause(); } else if (r.state === 'paused') { since = performance.now(); r.resume(); } } };
    r.start(1000); saved = false; tick = setInterval(show, 250); pic.src = ''; pic.removeAttribute('src'); pic.srcObject = new MediaStream([track]); pic.muted = true; pic.controls = false; pic.play().catch(() => {}); $('#live').classList.remove('off'); $('#pause').textContent = 'Pause'; view(true); show();
    const got = shown.getAudioTracks().length > 0; say(loud && !got ? `No sound from the screen: the browser did not give any.${talk ? ' Your voice is recorded.' : ''}` : got && talk ? 'Recording the screen, its sound and your voice.' : got ? 'Recording the screen and its sound.' : talk ? 'Recording the screen and your voice.' : 'Recording the screen, without sound.');
  } catch (e) { console.error(e); end(shown, voice); ctx?.close(); rec = null; home(); say(talk && !voice ? 'The microphone could not be used. Untick “My voice”, or allow it and try again.' : 'This browser could not record that. Try a tab instead of a window.', true); }
}
function view(live) { $('#home').hidden = true; $('#work').hidden = false; $('#main').classList.add('busy'); $('#live').hidden = !live; $('#ready').hidden = live; }
function home() { if (url) URL.revokeObjectURL(url); url = ''; video = null; saved = true; pic.srcObject = null; pic.removeAttribute('src'); pic.load(); $('#home').hidden = false; $('#work').hidden = true; $('#main').classList.remove('busy'); say(''); }
function ready(blob, ms, why) {
  const d = new Date(), two = (n) => String(n).padStart(2, '0'); video = { blob, name: `recording ${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}.${two(d.getMinutes())}.${as.ext}` };
  view(false); pic.srcObject = null; pic.muted = false; pic.controls = true; pic.src = url = URL.createObjectURL(blob);
  pic.onloadedmetadata = () => { if (pic.duration === Infinity) { pic.ontimeupdate = () => { pic.ontimeupdate = null; pic.currentTime = 0; }; pic.currentTime = 1e9; } };   // a recording may not know its own length until it has been read to the end
  $('#what').textContent = `${clock(ms)}, ${size(blob.size)}, ${as.ext.toUpperCase()}`; say(why); $('#keep').focus({ preventScroll: true });
}
$('#start').onclick = (e) => busy(e.currentTarget, 'Opening', start); $('#stop').onclick = () => rec?.stop(); $('#pause').onclick = () => rec?.pause();
$('#keep').onclick = (e) => { save(video.blob, video.name); saved = true; done(e.currentTarget, 'Saved'); };
$('#again').onclick = (e) => (saved ? home() : sure(e.currentTarget, 'Throw this one away?', home));
// an iPhone has getDisplayMedia, but it never answers
if (!media?.getDisplayMedia || !as || matchMedia('(pointer:coarse)').matches) { $('#can').hidden = true; $('#cannot').hidden = false; $('#pass').onclick = (e) => { const url = location.origin + '/record'; if (navigator.share) navigator.share({ url }).catch(() => {}); else copy(url, 'Link copied', e.currentTarget); }; }
guardLeave(() => rec || !saved); themeButton();
