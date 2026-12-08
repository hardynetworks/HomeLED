// Schedule rules. Each entry:
//   { id, enabled, start: 'sunset' | 'sunrise-15' | '17:30', end: same,
//     scene: sceneId, days: [0..6] (empty = every day), from: 'MM-DD', to: 'MM-DD' }
// The first enabled entry whose window contains "now" wins. Windows that end
// before they start run overnight.
import { sunTimes } from './sun.js';

export function parseAt(spec, day, loc) {
  const m = /^(sunrise|sunset)\s*([+-]\s*\d+)?$/i.exec(spec || '');
  if (m) {
    if (!loc || loc.lat == null || loc.lon == null) return null;
    const sun = sunTimes(day, loc.lat, loc.lon);
    if (!sun) return null;
    const base = sun[m[1].toLowerCase()];
    return new Date(base.valueOf() + (m[2] ? parseInt(m[2].replace(/\s/g, ''), 10) : 0) * 60000);
  }
  const t = /^(\d{1,2}):(\d{2})$/.exec(spec || '');
  if (!t) return null;
  const d = new Date(day); d.setHours(+t[1], +t[2], 0, 0);
  return d;
}

const md = (d) => (d.getMonth() + 1) * 100 + d.getDate();
const mdOf = (s) => { const [m, d] = String(s).split('-').map(Number); return m * 100 + d; };

export function dateOk(e, day) {
  if (e.days?.length && !e.days.includes(day.getDay())) return false;
  if (!e.from || !e.to) return true;
  const x = md(day), a = mdOf(e.from), b = mdOf(e.to);
  return a <= b ? x >= a && x <= b : x >= a || x <= b; // wraps the new year
}

export function windowFor(e, day, loc) {
  const s = parseAt(e.start, day, loc), en = parseAt(e.end, day, loc);
  if (!s || !en) return null;
  if (en <= s) en.setDate(en.getDate() + 1);
  return [s, en];
}

export function activeEntry(schedule, now, loc) {
  for (const e of schedule || []) {
    if (!e.enabled) continue;
    for (const back of [0, 1]) { // today's window, or last night's still running
      const day = new Date(now); day.setDate(day.getDate() - back); day.setHours(12, 0, 0, 0);
      if (!dateOk(e, day)) continue;
      const w = windowFor(e, day, loc);
      if (w && now >= w[0] && now < w[1]) return e;
    }
  }
  return null;
}
