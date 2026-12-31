// Who owes whom. Money is counted in whole paise (or cents), so nothing is lost to rounding.
export const cents = (s) => { const t = String(s).replace(/[,\s]/g, ''); return /^(\d{1,9}(\.\d{0,2})?|\.\d{1,2})$/.test(t) ? Math.round(+t * 100) : 0; };
// people: ids. spent: [{ paid: id, amount, among: [ids] }]. What is left over from a division goes round, one paisa each
export function balances(people, spent) {
  const has = new Map(people.map((p) => [p, 0]));
  spent.forEach(({ paid, amount, among }, k) => {
    const who = among.filter((p) => has.has(p)), n = who.length; if (!n || !amount || !has.has(paid)) return; const each = Math.floor(amount / n), over = amount % n;
    has.set(paid, has.get(paid) + amount); who.forEach((p, i) => has.set(p, has.get(p) - each - ((i + k) % n < over ? 1 : 0)));
  });
  return has;
}
// the biggest debt meets the biggest credit each time, so there is always one payment fewer than people at most
export function settle(has) {
  const left = [...has].map(([id, n]) => ({ id, n })), out = [];
  for (;;) {
    left.sort((a, b) => b.n - a.n); const to = left[0], from = left.at(-1); if (!to || to.n <= 0 || from.n >= 0) return out;
    const amount = Math.min(to.n, -from.n); to.n -= amount; from.n += amount; out.push({ from: from.id, to: to.id, amount });
  }
}
export const okUpi = (s) => /^[a-z0-9._-]{2,64}@[a-z][a-z0-9.-]{1,63}$/i.test(s);
export const upi = ({ to, name, amount, note }) => `upi://pay?pa=${to}&pn=${encodeURIComponent(name)}&am=${(amount / 100).toFixed(2)}&cu=INR&tn=${encodeURIComponent(note)}`;

// the whole bill in a link, after the # where it never reaches a server
export const MONEY = ['₹', '$', '€', '£'], PEOPLE = 20, SPENT = 100;
export const text = (v, n) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069]/g, '').slice(0, n) : '');
export const pack = (v) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(v)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const unpack = (s) => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))));
export function toLink({ title, money, people, spent }) {
  const at = (id) => people.findIndex((p) => p.id === id);
  return pack([1, title, MONEY.indexOf(money), people.map((p) => [p.name, p.upi]), spent.map((x) => [x.what, x.amount, at(x.paid), x.among.map(at)])]);
}
export function fromLink(s) {
  try {
    const [v, title, money, people, spent] = unpack(s);
    if (v !== 1 || !people.length || people.length > PEOPLE || spent.length > SPENT) return null; const id = (i) => (Number.isInteger(i) && people[i] ? 'p' + i : null);
    return { title: text(title, 60), money: MONEY[money] || MONEY[0], people: people.map(([name, u], i) => ({ id: 'p' + i, name: text(name, 24), upi: okUpi(u) ? u : '' })), spent: spent.map(([what, amount, paid, among]) => ({ what: text(what, 40), amount: Number.isSafeInteger(amount) && amount > 0 && amount < 1e11 ? amount : 0, paid: id(paid) || 'p0', among: [...new Set(among.map(id).filter(Boolean))] })) };
  } catch { return null; }
}
