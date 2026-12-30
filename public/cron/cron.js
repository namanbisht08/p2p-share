// Five-field cron: what it means in words, and when it runs next.
import { moment, wall } from './zone.js';
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const short = (l) => l.map((x) => x.slice(0, 3).toLowerCase()), FIELDS = [['minute', 0, 59], ['hour', 0, 23], ['day of the month', 1, 31], ['month', 1, 12, short(MONTHS), 1], ['day of the week', 0, 7, short(DAYS), 0]];
const NICK = { '@yearly': '0 0 1 1 *', '@annually': '0 0 1 1 *', '@monthly': '0 0 1 * *', '@weekly': '0 0 * * 0', '@daily': '0 0 * * *', '@midnight': '0 0 * * *', '@hourly': '0 * * * *' };
function field(t, [name, low, high, words, first]) {
  const set = new Set(), one = (s) => { const i = words?.indexOf(s.toLowerCase()) ?? -1, n = i >= 0 ? i + first : /^\d+$/.test(s) ? +s : NaN; if (!(n >= low && n <= high)) throw new Error(`“${s}” is not a ${name}. Use ${low} to ${high}${words ? ` or ${words[first === 1 ? 0 : 1]}` : ''}.`); return n; };
  for (const part of t.split(',')) {
    const m = part.match(/^(\*|[^/-]+)(?:-([^/-]+))?(?:\/(\d+))?$/); if (!m || (m[1] === '*' && m[2]) || m[3] === '0') throw new Error(`“${part}” is not something the ${name} can be.`);
    let a = m[1] === '*' ? low : one(m[1]), b = m[1] === '*' ? (high === 7 ? 6 : high) : m[2] ? one(m[2]) : m[3] ? (high === 7 ? 6 : high) : a; if (high === 7 && m[2] && b === 0) b = 7;
    if (b < a) throw new Error(`“${part}” runs backwards. Put the smaller ${name} first.`); for (let n = a; n <= b; n += +(m[3] || 1)) set.add(high === 7 ? n % 7 : n);
  }
  return [...set].sort((x, y) => x - y);
}
export function parse(t) {
  const s = t.trim(), f = (NICK[s.toLowerCase()] || s).split(/\s+/); if (s.toLowerCase() === '@reboot') throw new Error('@reboot runs once when the machine starts, so it has no times.');
  if (f.length !== 5) throw new Error(`Cron has five parts: minute, hour, day, month, weekday. This has ${s ? f.length : 0}.${f.length === 6 ? ' Six parts is the kind AWS or Quartz uses.' : ''}`);
  const [min, hour, dom, mon, dow] = f.map((x, i) => field(x, FIELDS[i])); return { f, min, hour, dom, mon, dow, anyDom: f[2][0] === '*', anyDow: f[4][0] === '*' };
}
const two = (n) => String(n).padStart(2, '0'), and = (l, w = 'and') => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ` ${w} ` + l.at(-1)), step = (s) => +(s.match(/^\*\/(\d+)$/)?.[1] || 0);
const run = (l) => l.length > 2 && l.every((n, i) => !i || n === l[i - 1] + 1), names = (l, all) => (run(l) ? `${all(l[0])} to ${all(l.at(-1))}` : and(l.map(all)));
export function describe(c) {
  const { f, min, hour, dom, mon, dow } = c, ms = step(f[0]), hs = step(f[1]), every = f[1] === '*' || hour.length === 24; let s;
  if (hour.length * min.length <= 6 && !every) s = 'At ' + and(hour.flatMap((h) => min.map((m) => two(h) + ':' + two(m))));
  else if (hs && min.length === 1) s = `Every ${hs} hours from midnight, ${min[0] ? min[0] + ' past' : 'on the hour'}`;
  else {
    s = min.length === 60 ? 'Every minute' : ms ? `Every ${ms} minutes` + (60 % ms ? ', counted from the start of each hour' : '') : min.length === 1 && every ? (min[0] ? `Every hour, ${min[0]} minute${min[0] > 1 ? 's' : ''} past` : 'Every hour, on the hour') : `At minute${min.length > 1 ? 's' : ''} ${names(min, String)}` + (every ? ' of every hour' : '');
    if (!every) s += hs ? `, in every ${hs === 2 ? 'second' : hs === 3 ? 'third' : hs + 'th'} hour from midnight` : run(hour) ? `, from ${two(hour[0])}:00 to ${two(hour.at(-1))}:59` : `, in the hours starting ${and(hour.map((h) => two(h) + ':00'))}`;
  }
  const d = dom.length < 31 && `day ${names(dom, String)} of the month`, w = dow.length < 7 && names(dow, (n) => DAYS[n]);
  s += d && w ? `, on ${d} ${c.anyDom || c.anyDow ? 'if it is' : 'and also every'} ${c.anyDom || c.anyDow ? w.replace(' and ', ' or ') : w}` : d ? `, on ${d}` : w ? `, ${run(dow) ? '' : 'on '}${w}` : hour.length * min.length <= 6 && !every ? ', every day' : '';
  return s + (mon.length < 12 ? `, in ${names(mon, (n) => MONTHS[n - 1])}` : '') + '.';
}
// the next n times after this moment. Times that a clock change skips are left out
export function next(c, from, zone, n = 5) {
  const out = [], start = new Date(wall(from, zone)); let day = Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate());
  for (let i = 0; i < 366 * 8 + 3 && out.length < n; i++, day += 864e5) {
    const d = new Date(day), a = c.dom.includes(d.getUTCDate()), b = c.dow.includes(d.getUTCDay()); if (!c.mon.includes(d.getUTCMonth() + 1) || !(c.anyDom || c.anyDow ? a && b : a || b)) continue;
    for (const h of c.hour) for (const m of c.min) { if (out.length >= n) break; if (day + (h * 60 + m) * 60000 < start - 36e5 * 3) continue; const at = moment(day + (h * 60 + m) * 60000, zone); if (at !== null && at > from) out.push(at); }
  }
  return out;
}
