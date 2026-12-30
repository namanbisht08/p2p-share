// Short clips, one at a time.
import { audio } from '../voice/audio.js';
const OWN = { tick: 'tick-tock', tada: 'tada', trombone: 'trombone' }, ALL = ['join', 'sent', 'tick', 'many', 'big', 'got', 'tada', 'fail', 'wait', 'slow', 'trombone'], VOLUME = .45, LATE = 3000;
const raw = {}, clips = {}; let ctx = null, now = null, on = true;
const get = (k) => (raw[k] ??= fetch(OWN[k] ? `/faker/sounds/${OWN[k]}.mp3` : `/courier/${k}.mp3?v=3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject())).catch(() => { delete raw[k]; return null; }));
const load = async (k) => { if (clips[k]) return clips[k]; const b = await get(k); return b && (clips[k] ??= await ctx.decodeAudioData(b.slice(0)).catch(() => null)); };
const stop = () => { if (!now) return; const { s, g } = now; now = null; g.gain.setTargetAtTime(0, ctx.currentTime, .02); s.stop(ctx.currentTime + .1); };
export const sound = {
  last: '',   // for the browser tests
  get on() { return on; }, set on(v) { on = v; if (!v) stop(); },
  // all together and as soon as the page is up, so they are here before the first round even on a slow line
  fetch() { for (const k of ALL) get(k); },
  ready() { ctx = audio(); for (const k of ALL) load(k); },
  async play(k) {
    if (!on || !ctx) return; const at = performance.now(), b = await load(k); if (!b || !on || ctx.state !== 'running' || performance.now() - at > LATE) return;   // too late is worse than silent
    stop(); const s = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = VOLUME; s.buffer = b; s.connect(g).connect(ctx.destination); s.start(); now = { s, g }; this.last = k;
  },
};
