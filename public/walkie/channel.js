// One person talks at a time. Runs in the host's tab, which decides who has the channel.
export const LIMIT = 60000;
export class Channel {
  constructor(tell, now = Date.now) { Object.assign(this, { tell, now, inn: [], floor: '', until: 0 }); }
  view() { return { t: 'ch', inn: [...this.inn], floor: this.floor }; }
  enter(id) { if (!this.inn.includes(id)) this.inn.push(id); this.tell(this.view()); }
  people(ids) { const n = this.inn.length; this.inn = this.inn.filter((id) => ids.includes(id)); if (this.floor && !this.inn.includes(this.floor)) this.floor = ''; if (this.inn.length !== n) this.tell(this.view()); }
  ask(id) { if (this.floor || !this.inn.includes(id)) return; this.floor = id; this.until = this.now() + LIMIT; this.tell(this.view()); }
  over(id) { if (this.floor !== id) return; this.floor = ''; this.tell(this.view()); }
  tick() { if (this.floor && this.now() >= this.until) this.over(this.floor); }   // a stuck button must not block everyone
  hear(id, m) { if (m.t === 'in') this.enter(id); else if (m.t === 'ask') this.ask(id); else if (m.t === 'over') this.over(id); }
}
