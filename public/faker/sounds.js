// Short clips, one at a time. The first tap on the page is what lets the browser play them.
const AT = { tick: '/faker/sounds/tick-tock.mp3', tada: '/faker/sounds/tada.mp3', trombone: '/faker/sounds/trombone.mp3' }, VOLUME = .45;
const files = {}; let ctx = null, now = null, on = true;
export function audio() { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state !== 'running') ctx.resume().catch(() => {}); return ctx; }
const load = (k) => (files[k] ??= fetch(AT[k] || `/courier/${k}.mp3?v=3`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject())).then((b) => ctx.decodeAudioData(b)).catch(() => { delete files[k]; }));
const stop = () => { if (!now) return; const { s, g } = now; now = null; g.gain.setTargetAtTime(0, ctx.currentTime, .02); s.stop(ctx.currentTime + .1); };
export const sound = {
  last: '',   // for the browser tests
  get on() { return on; }, set on(v) { on = v; if (!v) stop(); },
  // every clip, one after another, or the first use of each would come too late on a slow line
  async ready() { audio(); for (const k of ['join', 'sent', 'tick', 'many', 'big', 'got', 'tada', 'fail', 'wait', 'slow', 'trombone']) await load(k); },
  async play(k) {
    if (!on || !ctx) return; const at = performance.now(), b = await load(k); if (!b || !on || ctx.state !== 'running' || performance.now() - at > 1500) return;   // too late is worse than silent
    stop(); const s = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = VOLUME; s.buffer = b; s.connect(g).connect(ctx.destination); s.start(); now = { s, g }; this.last = k;
  },
};
