// Clock times in any time zone, worked out from the browser's own tables.
const kept = new Map(), fmt = (z) => { if (!kept.has(z)) kept.set(z, new Intl.DateTimeFormat('en-US', { timeZone: z, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' })); return kept.get(z); };
// what the clock on the wall shows there, as a number that Date.UTC would give for it
export function wall(ms, zone) { const p = Object.fromEntries(fmt(zone).formatToParts(ms).map((x) => [x.type, +x.value])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second); }
export const offset = (ms, zone) => { const s = Math.floor(ms / 1000) * 1000; return (wall(s, zone) - s) / 60000; };   // minutes ahead of UTC
// the moment a wall clock shows this time: the first of two when clocks go back, null when they skip over it
export function moment(w, zone) { for (const o of [...new Set([offset(w - 864e5, zone), offset(w + 864e5, zone)])].sort((a, b) => b - a)) { const ms = w - o * 60000; if (wall(ms, zone) === w) return ms; } return null; }
export const utcName = (min) => { const a = Math.abs(min); return 'UTC' + (min < 0 ? '−' : '+') + Math.floor(a / 60) + (a % 60 ? ':' + String(a % 60).padStart(2, '0') : ''); };
export const place = (z) => (z === 'UTC' ? 'UTC' : z.split('/').pop().replace(/_/g, ' ').replace('Calcutta', 'Kolkata').replace('Saigon', 'Ho Chi Minh City').replace('Katmandu', 'Kathmandu').replace('Rangoon', 'Yangon'));
