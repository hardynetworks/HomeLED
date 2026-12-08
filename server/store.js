// App state: loaded from and saved to data/config.json. Every change from the
// web app goes through apply(), which validates it before it touches state.
import fs from 'node:fs';
import path from 'node:path';
import { FX_BY_ID } from '../shared/effects.js';
import { groupBases, OUTPUTS } from '../shared/layout.js';

export const DATA_DIR = process.env.HOMELED_DATA || path.resolve('data');
const FILE = path.join(DATA_DIR, 'config.json');
const MAX_GROUP_LEDS = 2000;

const fx = (id, speed = 50, size = 50) => ({ id, cols: FX_BY_ID[id].cols.slice(), speed, size });
const uid = () => Math.random().toString(36).slice(2, 10);

// Points are fractions (0..1) of the photo, so a retaken photo keeps the trace roughly in place.
const S = (x, y) => [x / 1000, y / 330];
export function defaults() {
  return {
    power: true,
    blackout: false, // all LEDs dark without changing the effect or switching the relay
    brightness: 80,
    groups: [
      { id: 'g1', output: 1, bulbs: 135, perChip: 1, name: 'Garage', count: 135, reverse: false, points: [S(60, 265), S(195, 175), S(330, 265)], fx: fx('Candy Cane') },
      { id: 'g2', output: 2, bulbs: 194, perChip: 1, name: 'Main gable', count: 194, reverse: false, points: [S(330, 205), S(520, 70), S(710, 205)], fx: fx('Candy Cane') },
      { id: 'g3', output: 3, bulbs: 121, perChip: 1, name: 'East wing', count: 121, reverse: false, points: [S(710, 235), S(835, 160), S(960, 235)], fx: fx('Candy Cane') },
    ],
    paint: {},
    photo: null,
    scenes: [
      { id: 's1', name: 'Christmas Eve', desc: 'Candy cane garage, chase on the gables', zones: ['Candy Cane', 'Christmas Chase', 'Twinkle Stars'] },
      { id: 's2', name: 'Everyday Warm', desc: 'Soft architectural white', zones: ['Warm White'] },
      { id: 's3', name: 'Game Day', desc: 'Team colours marching', zones: ['Game Day'] },
      { id: 's4', name: 'Halloween Night', desc: 'Flicker and fire', zones: ['Halloween', 'Fire', 'Halloween'] },
      { id: 's5', name: 'Fourth of July', desc: 'Bands and fireworks', zones: ['Fourth of July', 'Fireworks', 'Fourth of July'] },
      { id: 's6', name: 'Calm Evening', desc: 'Ocean and aurora drift', zones: ['Ocean', 'Aurora', 'Ocean'] },
    ].map((s) => ({ ...s, zones: s.zones.map((id) => fx(id)) })),
    schedule: [
      { id: 'r1', enabled: false, start: 'sunset', end: '23:00', scene: 's2', days: [], from: '', to: '' },
      { id: 'r2', enabled: false, start: '17:30', end: '23:30', scene: 's1', days: [], from: '12-01', to: '01-02' },
      { id: 'r3', enabled: false, start: '18:00', end: '00:00', scene: 's4', days: [], from: '10-20', to: '10-31' },
      { id: 'r4', enabled: false, start: 'sunset', end: '00:00', scene: 's5', days: [], from: '07-03', to: '07-04' },
    ],
    settings: { host: '', port: 4048, fps: 40, lat: null, lon: null, gamma: 2.8 },
  };
}

export function load() {
  try {
    const st = { ...defaults(), ...JSON.parse(fs.readFileSync(FILE, 'utf8')) };
    st.groups = cleanGroups(st.groups, st.groups); // fills fields added in later versions
    st.settings = { ...defaults().settings, ...st.settings };
    return st;
  } catch (e) {
    if (e.code !== 'ENOENT') console.error('[store] could not read config, using defaults:', e.message);
    return defaults();
  }
}

let timer = null;
export function save(state) {
  clearTimeout(timer);
  timer = setTimeout(() => {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(state, null, 1));
    fs.renameSync(tmp, FILE); // atomic, so a power cut can't leave half a file
  }, 500);
}

// ---- validation helpers
const num = (v, lo, hi, d) => (Number.isFinite(+v) ? Math.min(hi, Math.max(lo, +v)) : d);
const isHex = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
const str = (v, max = 60) => String(v ?? '').slice(0, max);
const AT = /^((sunrise|sunset)\s*([+-]\s*\d{1,3})?|\d{1,2}:\d{2})$/i;
const MD = /^(|\d{2}-\d{2})$/;

export function cleanFx(f, prev) {
  const id = FX_BY_ID[f?.id] ? f.id : prev?.id || 'Warm White';
  const def = FX_BY_ID[id].cols;
  const cols = Array.isArray(f?.cols) ? def.map((c, k) => (isHex(f.cols[k]) ? f.cols[k] : c)) : def.slice();
  return { id, cols, speed: num(f?.speed, 0, 100, prev?.speed ?? 50), size: num(f?.size, 1, 100, prev?.size ?? 50) };
}

function cleanGroups(list, old) {
  if (!Array.isArray(list)) throw new Error('groups must be a list');
  return list.slice(0, 16).map((g, k) => {
    const prev = old.find((o) => o.id === g.id);
    const points = (Array.isArray(g.points) ? g.points : []).slice(0, 64)
      .map((p) => [num(p?.[0], -0.5, 1.5, 0), num(p?.[1], -0.5, 1.5, 0)]);
    if (points.length < 2) throw new Error(`group ${k + 1} needs at least 2 points`);
    return {
      id: str(g.id || uid(), 20),
      name: str(g.name, 40).trim() || `Group ${k + 1}`,
      output: Math.round(num(g.output, 1, OUTPUTS, 1)),
      bulbs: Math.round(num(g.bulbs ?? g.count, 1, MAX_GROUP_LEDS, 100)),
      perChip: Math.round(num(g.perChip, 1, 10, 1)), // bulbs that light together off one chip
      count: 0,
      reverse: !!g.reverse,
      points,
      fx: cleanFx(g.fx, prev?.fx),
    };
  }).map((g) => ({ ...g, count: Math.ceil(g.bulbs / g.perChip) })); // count = pixels the controller addresses
}

export const totalLeds = (st) => st.groups.reduce((s, g) => s + g.count, 0);

// Applies one message from the web app. Returns true if state changed.
export function apply(st, m) {
  const targets = () => (m.zone ? st.groups.filter((g) => g.id === m.zone) : st.groups);
  switch (m.type) {
    case 'power': st.power = !!m.on; return true;
    case 'brightness': st.brightness = Math.round(num(m.value, 0, 100, st.brightness)); return true;
    case 'blackout': st.blackout = !!m.on; return true;
    case 'fx':
      for (const g of targets()) {
        const switching = FX_BY_ID[m.fx?.id] && m.fx.id !== g.fx.id; // a new effect starts from its own colours
        g.fx = cleanFx(switching ? { id: m.fx.id, speed: m.fx.speed ?? g.fx.speed, size: m.fx.size ?? g.fx.size } : { ...g.fx, ...m.fx }, g.fx);
      }
      return true;
    case 'paint': {
      const n = totalLeds(st), next = {};
      for (const [k, v] of Object.entries(m.paint || {})) if (+k >= 0 && +k < n && isHex(v)) next[+k] = v;
      st.paint = next; return true;
    }
    case 'groups': {
      const sig = () => JSON.stringify([st.groups.map((g) => [g.count, g.reverse]), groupBases(st.groups)]);
      const before = sig();
      st.groups = cleanGroups(m.groups, st.groups);
      if (sig() !== before) st.paint = {}; // LED numbers moved
      return true;
    }
    case 'scene': {
      const s = st.scenes.find((x) => x.id === m.id);
      if (!s) return false;
      st.groups.forEach((g, k) => { g.fx = cleanFx(s.zones[k % s.zones.length]); });
      st.paint = s.paint && s.leds === totalLeds(st) ? { ...s.paint } : {};
      st.power = true;
      st.blackout = false;
      return true;
    }
    case 'saveScene':
      st.scenes.push({ id: uid(), name: str(m.name, 40) || 'My scene', desc: str(m.desc, 80), zones: st.groups.map((g) => ({ ...g.fx, cols: g.fx.cols.slice() })), paint: { ...st.paint }, leds: totalLeds(st) });
      return true;
    case 'clearPhoto': st.photo = null; return true;
    case 'deleteScene': st.scenes = st.scenes.filter((s) => s.id !== m.id); return true;
    case 'schedule':
      if (!Array.isArray(m.schedule)) return false;
      st.schedule = m.schedule.slice(0, 50).map((e) => ({
        id: str(e.id || uid(), 20),
        enabled: !!e.enabled,
        start: AT.test(e.start) ? e.start : '18:00',
        end: AT.test(e.end) ? e.end : '23:00',
        scene: str(e.scene, 20),
        days: (Array.isArray(e.days) ? e.days : []).map(Number).filter((d) => d >= 0 && d <= 6),
        from: MD.test(e.from || '') ? e.from || '' : '',
        to: MD.test(e.to || '') ? e.to || '' : '',
      }));
      return true;
    case 'settings': {
      const s = m.settings || {};
      if ('host' in s) st.settings.host = str(s.host, 100).trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
      if ('port' in s) st.settings.port = Math.round(num(s.port, 1, 65535, 4048));
      if ('fps' in s) st.settings.fps = Math.round(num(s.fps, 10, 60, 40));
      if ('gamma' in s) st.settings.gamma = Math.round(num(s.gamma, 1, 3.5, 2.8) * 10) / 10;
      if ('lat' in s) st.settings.lat = s.lat === '' || s.lat == null ? null : num(s.lat, -90, 90, null);
      if ('lon' in s) st.settings.lon = s.lon === '' || s.lon == null ? null : num(s.lon, -180, 180, null);
      return true;
    }
    default: return false;
  }
}
