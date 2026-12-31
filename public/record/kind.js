// The format a recording is saved in: MP4 where the browser can write it, since every phone and player opens that, or else WebM.
const KINDS = ['video/mp4;codecs=avc1,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
export const kind = (can) => { const type = KINDS.find(can); return type ? { type, ext: type.includes('mp4') ? 'mp4' : 'webm' } : null; };
export const clock = (ms) => { const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };
