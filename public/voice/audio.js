// The page's one sound engine. Browsers only let it start after a tap or a key press, so call this from one.
let ctx = null;
export function audio() { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state !== 'running') ctx.resume().catch(() => {}); return ctx; }
