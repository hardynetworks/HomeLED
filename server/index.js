// HomeLED server: serves the web app, keeps the state, renders effects and
// streams them to the WLED controller over DDP.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { load, save, apply, DATA_DIR, totalLeds } from './store.js';
import { Engine } from './engine.js';
import { DdpSender } from './ddp.js';
import { setPower, info, syncOutputs } from './wled.js';
import { outputMap } from '../shared/layout.js';
import { activeEntry } from './schedule.js';
import { sunTimes } from './sun.js';
import { gammaLut, toLeds } from './color.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = +process.env.PORT || 8080;
const MAX_PHOTO = 15 * 1024 * 1024;
const PREVIEW_FPS = 20;

const state = load();
const status = { controller: { online: false, reason: 'Checking…' }, schedule: null, sun: null };
const engine = new Engine();
const ddp = new DdpSender();

// ---------- HTTP
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const MOUNTS = { '/shared/': path.join(ROOT, 'shared'), '/': path.join(ROOT, 'public') };

function serveFile(res, file, type) {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, { 'content-type': type || TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    fs.createReadStream(file).pipe(res);
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (req.method === 'POST' && url.pathname === '/api/photo') return uploadPhoto(req, res, url);
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  if (url.pathname === '/photo') return serveFile(res, path.join(DATA_DIR, 'photo.jpg'), 'image/jpeg');
  if (url.pathname === '/api/state') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify(snapshot())); }
  for (const [prefix, dir] of Object.entries(MOUNTS)) {
    if (!url.pathname.startsWith(prefix)) continue;
    const rel = decodeURIComponent(url.pathname.slice(prefix.length)) || 'index.html';
    const file = path.resolve(dir, rel);
    if (!file.startsWith(dir + path.sep)) { res.writeHead(403); return res.end(); }
    return serveFile(res, file);
  }
});

function uploadPhoto(req, res, url) {
  const chunks = []; let size = 0;
  req.on('data', (c) => {
    size += c.length;
    if (size > MAX_PHOTO) { res.writeHead(413); res.end('Photo too large'); req.destroy(); return; }
    chunks.push(c);
  });
  req.on('end', () => {
    if (res.writableEnded) return;
    const buf = Buffer.concat(chunks);
    if (buf[0] !== 0xff || buf[1] !== 0xd8) { res.writeHead(400); return res.end('Send a JPEG'); }
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(path.join(DATA_DIR, 'photo.jpg'), buf);
    const w = Math.round(+url.searchParams.get('w')) || 0, h = Math.round(+url.searchParams.get('h')) || 0;
    state.photo = w > 0 && h > 0 ? { w, h, v: Date.now() } : null;
    changed();
    res.writeHead(200, { 'content-type': 'application/json' }); res.end('{"ok":true}');
  });
}

// ---------- WebSocket: JSON state out, JSON changes in, binary preview frames out
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 1024 * 1024 });
const snapshot = () => ({ type: 'state', state, status: { ...status, test: test.color || (test.group ? 'group:' + test.group : null) }, leds: totalLeds(state) });
const broadcast = (msg) => { const s = JSON.stringify(msg); for (const c of wss.clients) if (c.readyState === 1) c.send(s); };

wss.on('connection', (ws) => {
  ws.send(JSON.stringify(snapshot()));
  ws.on('message', (data, binary) => {
    if (binary) return;
    let m;
    try { m = JSON.parse(data); } catch { return; }
    if (m.type === 'test') {
      test.color = /^#[0-9a-f]{6}$/i.test(m.color || '') ? m.color : null;
      test.group = !test.color && state.groups.some((g) => g.id === m.group) ? m.group : null;
      test.until = Date.now() + (test.group ? 20000 : 60000);
      if ((test.color || test.group) && !state.power) { state.power = true; setPower(state.settings.host, true); changed(); } else broadcast(snapshot());
      return;
    }
    if (m.type === 'syncWled') {
      syncOutputs(state.settings.host, outputMap(state.groups))
        .then((s) => { ws.send(JSON.stringify({ type: 'notice', message: `Sent to WLED (${s}). It's restarting and will be back in a few seconds.` })); setTimeout(checkController, 8000); })
        .catch((e) => ws.send(JSON.stringify({ type: 'error', message: 'WLED sync failed: ' + (e.name === 'AbortError' ? 'timed out' : e.message) })));
      return;
    }
    try {
      const wasOn = state.power, host = state.settings.host;
      if (!apply(state, m)) return;
      if (m.type === 'settings') { if (state.settings.host !== host) checkController(); runSchedule(); }
      if (m.type === 'schedule') runSchedule();
      if (state.power !== wasOn) { setPower(state.settings.host, state.power); ddp.reset(); }
      changed();
    } catch (e) {
      ws.send(JSON.stringify({ type: 'error', message: e.message }));
    }
  });
});

function changed() { save(state); broadcast(snapshot()); }

// ---------- render loop
let last = performance.now(), frameNo = 0, frame = new Uint8ClampedArray(0), lut = null;
const test = { color: null, group: null, until: 0 }; // colour test: whole house one pure colour for a minute
function tick() {
  const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
  const testing = (test.color || test.group) && Date.now() < test.until;
  frame = engine.render(state, dt, testing ? { color: test.color, group: test.group } : null);
  if ((test.color || test.group) && !testing) { test.color = test.group = null; broadcast(snapshot()); }
  if (state.power && state.settings.host) {
    if (lut?.g !== state.settings.gamma) lut = Object.assign(gammaLut(state.settings.gamma), { g: state.settings.gamma });
    ddp.sendIfChanged(state.settings.host, state.settings.port, toLeds(frame, lut)); // preview keeps screen colours
  }
  const every = Math.max(1, Math.round(state.settings.fps / PREVIEW_FPS));
  if (++frameNo % every === 0 && wss.clients.size) {
    const buf = Buffer.from(frame.buffer, frame.byteOffset, frame.byteLength);
    for (const c of wss.clients) if (c.readyState === 1 && c.bufferedAmount < 64 * 1024) c.send(buf, { binary: true });
  }
  setTimeout(tick, Math.max(0, 1000 / state.settings.fps - (performance.now() - now)));
}

// ---------- schedule: acts only when the active rule changes, so manual changes stick until the next one
let lastRule;
function runSchedule() {
  const loc = { lat: state.settings.lat, lon: state.settings.lon };
  const now = new Date();
  status.sun = loc.lat != null && loc.lon != null ? sunTimes(now, loc.lat, loc.lon) : null;
  const e = activeEntry(state.schedule, now, loc);
  const id = e ? e.id : null;
  if (lastRule !== undefined && id !== lastRule) {
    const wasOn = state.power;
    if (e) apply(state, { type: 'scene', id: e.scene });
    else state.power = false;
    if (state.power !== wasOn) setPower(state.settings.host, state.power);
    console.log('[schedule]', e ? `start ${e.id} -> scene ${e.scene}` : 'end, lights off');
  }
  const moved = lastRule !== undefined && id !== lastRule;
  lastRule = id;
  status.schedule = e ? { id: e.id, scene: e.scene } : null;
  if (moved) changed(); else broadcast(snapshot()); // don't wear the SD card every 30 s
}

async function checkController() {
  status.controller = await info(state.settings.host);
  broadcast(snapshot());
}

server.listen(PORT, () => {
  console.log(`HomeLED on http://0.0.0.0:${PORT}  (${totalLeds(state)} LEDs, controller ${state.settings.host || 'not set'})`);
  tick();
  runSchedule(); setInterval(runSchedule, 30000);
  checkController(); setInterval(checkController, 30000);
  if (state.settings.host) setPower(state.settings.host, state.power);
});

for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { ddp.close(); process.exit(0); });
