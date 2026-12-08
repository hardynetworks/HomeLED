// HomeLED web app. The server owns the state and renders every frame; this page
// shows the frames it streams, and sends changes back over one WebSocket.
import { FX, FX_BY_ID, CATS, hex, toHex } from '/shared/effects.js';
import { groupBases, outputMap, OUTPUTS } from '/shared/layout.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const hash = (x) => { const s = Math.sin(x * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

let S = null, STATUS = {}, frame = new Uint8Array(0), ws = null;
const UI = { zone: '', slot: 0, cat: 'All', tab: 'effects', tool: 'brush', sel: -1, hist: [], trace: null, retrace: null, confirm: null };

// ---------- connection
function connect() {
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  ws.binaryType = 'arraybuffer';
  ws.onopen = () => { $('#offline').hidden = true; };
  ws.onclose = () => { $('#offline').hidden = false; setTimeout(connect, 2000); };
  ws.onmessage = (e) => {
    if (typeof e.data !== 'string') { frame = new Uint8Array(e.data); return; }
    const m = JSON.parse(e.data);
    if (m.type === 'state') { S = m.state; STATUS = m.status; onState(m.leds); }
    if (m.type === 'error' || m.type === 'notice') toast(m.message);
  };
}
const send = (m) => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
const throttle = (fn, ms) => { let t = 0, pend = null; return (...a) => { pend = a; if (t) return; fn(...pend); pend = null; t = setTimeout(() => { t = 0; if (pend) fn(...pend); pend = null; }, ms); }; };
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 3500); }

// ---------- geometry: where each LED sits on the photo
const cv = $('#cv'), ctx = cv.getContext('2d');
let Wd = 0, Hd = 0, FW = 1000, FH = 330, OX = 0, OY = 0, SS = 1, bg = null, LED = [], photoImg = null, geoKey = '';
const len = (p) => p.slice(1).reduce((s, q, k) => s + Math.hypot(q[0] - p[k][0], q[1] - p[k][1]), 0);
const map = (x, y) => [OX + x * SS, OY + y * SS];

function buildLeds() {
  LED = [];
  const bases = groupBases(S.groups);
  S.groups.forEach((g, gi) => {
    const base = bases[gi];
    const pts = g.points.map(([x, y]) => [x * FW, y * FH]), L = len(pts) || 1;
    for (let p = 0; p < g.count; p++) {
      let d = ((p + 0.5) / g.count) * L, j = 0;
      while (j < pts.length - 2) { const sl = Math.hypot(pts[j + 1][0] - pts[j][0], pts[j + 1][1] - pts[j][1]); if (d <= sl) break; d -= sl; j++; }
      const a = pts[j], b = pts[j + 1], sl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, f = Math.min(1, d / sl);
      LED[base + (g.reverse ? g.count - 1 - p : p)] = { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, g: gi, n: (g.reverse ? g.count - 1 - p : p) + 1 };
    }
  });
}

function layout() {
  const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
  const photo = S?.photo && photoImg?.complete && photoImg.naturalWidth;
  FW = photo ? S.photo.w : 1000; FH = photo ? S.photo.h : 330;
  if (S) buildLeds();
  Wd = r.width; Hd = r.height; if (!Wd || !Hd) return;
  cv.width = Wd * dpr; cv.height = Hd * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  SS = Math.min(Wd / FW, Hd / FH); OX = (Wd - FW * SS) / 2; OY = photo ? (Hd - FH * SS) / 2 : Hd - FH * SS - 10;
  const o = document.createElement('canvas'); o.width = cv.width; o.height = cv.height;
  const g = o.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (photo) {
    g.fillStyle = '#06070a'; g.fillRect(0, 0, Wd, Hd); g.drawImage(photoImg, OX, OY, FW * SS, FH * SS);
    g.fillStyle = 'rgba(5,7,12,.45)'; g.fillRect(0, 0, Wd, Hd); bg = o; return;
  }
  const sky = g.createLinearGradient(0, 0, 0, Hd); sky.addColorStop(0, '#0a0e1c'); sky.addColorStop(1, '#141a2c'); g.fillStyle = sky; g.fillRect(0, 0, Wd, Hd);
  for (let k = 0; k < 90; k++) { g.fillStyle = `rgba(255,255,255,${0.15 + hash(k) * 0.5})`; g.fillRect(hash(k * 3) * Wd, hash(k * 7) * Hd * 0.6, 1.4, 1.4); }
  const poly = (pts, fill) => { g.beginPath(); pts.forEach((p, k) => { const q = map(...p); k ? g.lineTo(...q) : g.moveTo(...q); }); g.closePath(); g.fillStyle = fill; g.fill(); };
  poly([[60, 265], [195, 175], [330, 265], [330, 330], [60, 330]], '#1b1f2b');
  poly([[330, 205], [520, 70], [710, 205], [710, 330], [330, 330]], '#20242f');
  poly([[710, 235], [835, 160], [960, 235], [960, 330], [710, 330]], '#1b1f2b');
  const win = (x, y, w, h, c) => { const a = map(x, y), b = map(x + w, y + h); g.fillStyle = c; g.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); };
  win(90, 270, 210, 58, '#2a2f3b'); win(380, 225, 70, 50, '#e9b25c55'); win(590, 225, 70, 50, '#e9b25c40'); win(495, 250, 50, 80, '#3a2e22'); win(790, 250, 90, 45, '#e9b25c35');
  g.fillStyle = '#0b0d12'; const gl = map(0, 330); g.fillRect(0, gl[1], Wd, Hd - gl[1]); bg = o;
}
const ro = new ResizeObserver(layout); ro.observe(cv);

// ---------- drawing
function draw() {
  requestAnimationFrame(draw);
  if (!bg || !S) return;
  ctx.drawImage(bg, 0, 0, Wd, Hd);
  const r = Math.max(1.6, Math.min(6, 3.84 * SS * FW / 1000)), have = frame.length >= LED.length * 3;
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < LED.length; i++) {
    const o = i * 3, c0 = have ? frame[o] : 0, c1 = have ? frame[o + 1] : 0, c2 = have ? frame[o + 2] : 0;
    if (c0 + c1 + c2 > 20) { const [x, y] = map(LED[i].x, LED[i].y); ctx.fillStyle = `rgba(${c0},${c1},${c2},.18)`; ctx.beginPath(); ctx.arc(x, y, r * 3.2, 0, 6.283); ctx.fill(); }
  }
  ctx.globalCompositeOperation = 'source-over';
  for (let i = 0; i < LED.length; i++) {
    const o = i * 3, [x, y] = map(LED[i].x, LED[i].y);
    ctx.fillStyle = have ? `rgb(${(frame[o] * 0.85 + 30) | 0},${(frame[o + 1] * 0.85 + 30) | 0},${(frame[o + 2] * 0.85 + 30) | 0})` : '#333a48';
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
  }
  if (UI.sel >= 0 && LED[UI.sel]) {
    const [x, y] = map(LED[UI.sel].x, LED[UI.sel].y);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r + 5, 0, 6.283); ctx.stroke();
    const c = have ? toHex([...frame.slice(UI.sel * 3, UI.sel * 3 + 3)]) : '#000000', l = LED[UI.sel];
    $('#ro-sw').style.background = c;
    const g = S.groups[l.g], om = outputMap(S.groups)[g.output - 1];
    $('#ro-tx').textContent = `${g.name} · CH${g.output} LED ${UI.sel - om.start + 1} of ${om.len} · ${c.toUpperCase()}`;
  }
  if ((UI.tab === 'setup' || UI.trace) && LED.length) {
    const bases = groupBases(S.groups);
    S.groups.forEach((g, gi) => {
      const a = LED[bases[gi]], b = LED[bases[gi] + Math.min(g.count - 1, Math.max(3, Math.round(g.count / 8)))];
      if (!a || !b) return;
      const [x, y] = map(a.x, a.y), [x2, y2] = map(b.x, b.y), ang = Math.atan2(y2 - y, x2 - x);
      ctx.strokeStyle = '#4ade80'; ctx.fillStyle = '#4ade80'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x2, y2); ctx.lineTo(x2 - 10 * Math.cos(ang - 0.5), y2 - 10 * Math.sin(ang - 0.5)); ctx.lineTo(x2 - 10 * Math.cos(ang + 0.5), y2 - 10 * Math.sin(ang + 0.5)); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(x, y, 11, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#06240f'; ctx.font = '700 13px Figtree, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('1', x, y + 0.5);
    });
  }
  if (UI.trace) {
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.setLineDash([8, 6]); ctx.beginPath();
    UI.trace.forEach((p, k) => { const q = map(p[0] * FW, p[1] * FH); k ? ctx.lineTo(...q) : ctx.moveTo(...q); }); ctx.stroke(); ctx.setLineDash([]);
    UI.trace.forEach((p, k) => { const q = map(p[0] * FW, p[1] * FH); ctx.fillStyle = k ? '#fff' : '#4ade80'; ctx.beginPath(); ctx.arc(q[0], q[1], 7, 0, 6.283); ctx.fill(); });
  }
}
requestAnimationFrame(draw);

// ---------- touch on the house: inspect, paint, trace
const nearest = (px, py) => { let b = -1, bd = 900; LED.forEach((l, i) => { const [x, y] = map(l.x, l.y), d = (x - px) ** 2 + (y - py) ** 2; if (d < bd) { bd = d; b = i; } }); return b; };
const pos = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const cfg = () => (UI.zone ? S.groups.find((g) => g.id === UI.zone) : S.groups[0])?.fx || { id: 'Warm White', cols: FX_BY_ID['Warm White'].cols, speed: 50, size: 50 };
let down = false, start = -1, paint = {};
const sendPaint = throttle(() => send({ type: 'paint', paint }), 120);

function applyTool(i) {
  if (i < 0) return;
  if (UI.tool === 'brush') paint[i] = cfg().cols[UI.slot];
  else if (UI.tool === 'erase') delete paint[i];
  else if (UI.tool === 'pick') {
    const b = S.brightness / 100 || 1, c = toHex([0, 1, 2].map((k) => Math.min(255, frame[i * 3 + k] / b)));
    setColor(UI.slot, c); return;
  }
  sendPaint();
}
cv.addEventListener('pointerdown', (e) => {
  if (!S) return;
  if (UI.trace) { const [px, py] = pos(e); UI.trace.push([(px - OX) / SS / FW, (py - OY) / SS / FH]); traceUI(); return; }
  const i = nearest(...pos(e)); UI.sel = i;
  if (UI.tab !== 'paint' || i < 0) return;
  down = true; start = i; paint = { ...S.paint };
  UI.hist.push({ ...S.paint }); if (UI.hist.length > 30) UI.hist.shift();
  if (UI.tool === 'line') paint[i] = cfg().cols[UI.slot], sendPaint(); else applyTool(i);
  cv.setPointerCapture(e.pointerId);
});
cv.addEventListener('pointermove', (e) => {
  if (!down) return;
  const i = nearest(...pos(e)); UI.sel = i; if (i < 0) return;
  if (UI.tool === 'line') {
    paint = { ...UI.hist[UI.hist.length - 1] };
    for (let k = Math.min(start, i); k <= Math.max(start, i); k++) paint[k] = cfg().cols[UI.slot];
    sendPaint();
  } else applyTool(i);
});
const up = () => { if (down) { down = false; send({ type: 'paint', paint }); } };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
$('#undo').onclick = () => { if (UI.hist.length) send({ type: 'paint', paint: UI.hist.pop() }); };
$('#clearpaint').onclick = () => { UI.hist.push({ ...S.paint }); send({ type: 'paint', paint: {} }); };
$('#saveform').onsubmit = (e) => {
  e.preventDefault();
  const name = $('#scenename').value.trim() || 'My scene';
  send({ type: 'saveScene', name, desc: `${Object.keys(S.paint).length} painted LEDs` });
  $('#scenename').value = ''; toast(`Saved "${name}" to Scenes`);
};

// ---------- side panel: colours and sliders
const PAL = ['#ff0000', '#ff6a00', '#ffc98a', '#ffe600', '#14c44a', '#00d1ff', '#1f4bff', '#8a2bff', '#ff2d6f', '#ffffff', '#ffb46b', '#00ffa8', '#ff3df2', '#7af7ff', '#0050ff', '#000000'];
const sendFx = throttle((fx) => send({ type: 'fx', zone: UI.zone, fx }), 80);
function setColor(k, c) { const cols = cfg().cols.slice(); cols[k] = c; sendFx({ cols }); }
const zoneName = () => (UI.zone ? S.groups.find((g) => g.id === UI.zone)?.name : '');

function renderSide() {
  const c = cfg();
  $('#cur').textContent = c.id + (UI.zone ? ' · ' + zoneName() : '');
  document.documentElement.style.setProperty('--acc', c.cols[0] === '#000000' || c.cols[0] === '#ffffff' ? '#ffc98a' : c.cols[0]);
  if (!document.activeElement?.closest?.('#slots')) {
    $('#slots').innerHTML = c.cols.map((h, k) => `<label class="slot" aria-pressed="${UI.slot === k}" data-s="${k}" style="background:${esc(h)}">&nbsp;Colour ${k + 1}<input type="color" value="${esc(h)}" aria-label="Colour ${k + 1}"></label>`).join('');
    $$('#slots .slot').forEach((l) => {
      const k = +l.dataset.s;
      l.onclick = () => { UI.slot = k; $$('#slots .slot').forEach((x) => x.setAttribute('aria-pressed', x === l)); };
      l.querySelector('input').oninput = (e) => { l.style.background = e.target.value; setColor(k, e.target.value); };
    });
  }
  const setR = (id, v, lbl) => { if (document.activeElement !== $(id)) $(id).value = v; $(lbl).textContent = v; };
  setR('#speed', c.speed, '#sv'); setR('#size', c.size, '#zv');
  if (document.activeElement !== $('#bright')) $('#bright').value = S.brightness;
  $('#bv').textContent = S.brightness + '%';
}
$('#swatches').innerHTML = PAL.map((p) => `<button class="sws" style="background:${p};${p === '#000000' ? 'border-color:#333' : ''}" data-p="${p}" aria-label="${p}"></button>`).join('');
$$('#swatches .sws').forEach((b) => (b.onclick = () => setColor(UI.slot, b.dataset.p)));
const sendBright = throttle((v) => send({ type: 'brightness', value: v }), 80);
$('#bright').oninput = (e) => { $('#bv').textContent = e.target.value + '%'; sendBright(+e.target.value); };
$('#speed').oninput = (e) => { $('#sv').textContent = e.target.value; sendFx({ speed: +e.target.value }); };
$('#size').oninput = (e) => { $('#zv').textContent = e.target.value; sendFx({ size: +e.target.value }); };
$('#power').onclick = () => send({ type: 'power', on: !S.power });
$('#blackout').onclick = () => send({ type: 'blackout', on: !S.blackout });
$$('#tests [data-test]').forEach((b) => (b.onclick = () => send({ type: 'test', color: b.dataset.test })));

// ---------- tabs, zones, effects
$$('.tab').forEach((t) => (t.onclick = () => {
  UI.tab = t.dataset.tab;
  $$('.tab').forEach((x) => x.setAttribute('aria-selected', x === t));
  $$('[data-panel]').forEach((p) => (p.hidden = p.dataset.panel !== UI.tab));
}));
$$('.tool').forEach((t) => t.dataset.tool && (t.onclick = () => { UI.tool = t.dataset.tool; $$('#tools .tool').forEach((x) => x.setAttribute('aria-pressed', x === t)); }));

function renderZones() {
  const zs = [['', 'Whole house'], ...S.groups.map((g) => [g.id, g.name])];
  if (!zs.some(([id]) => id === UI.zone)) UI.zone = '';
  $('#zones').innerHTML = zs.map(([id, n]) => `<button class="chip" aria-pressed="${UI.zone === id}" data-z="${esc(id)}">${esc(n)}</button>`).join('');
  $$('#zones .chip').forEach((b) => (b.onclick = () => { UI.zone = b.dataset.z; renderZones(); renderFx(); renderSide(); }));
}
const grad = (f) => `linear-gradient(90deg,${f.cat === 'Party' && f.cols[0] === '#ffffff' ? '#ff3b3b,#ffd23b,#3bff7a,#3bb8ff,#b03bff' : f.cols.slice(0, f.id === 'Solid' ? 1 : 3).concat(f.cols[0]).join(',')})`;
function renderFx() {
  $('#filters').innerHTML = CATS.map((c) => `<button class="chip" aria-pressed="${UI.cat === c}" data-c="${c}">${c}${c === 'All' ? ' ' + FX.length : ''}</button>`).join('');
  $$('#filters .chip').forEach((b) => (b.onclick = () => { UI.cat = b.dataset.c; renderFx(); }));
  const cur = cfg().id;
  $('#fxgrid').innerHTML = FX.filter((f) => UI.cat === 'All' || f.cat === UI.cat).map((f) => `<button class="fx" aria-pressed="${cur === f.id}" data-f="${esc(f.id)}"><b style="background:${grad(f)}"></b><span>${esc(f.id)}</span><small>${f.cat}</small></button>`).join('');
  $$('#fxgrid .fx').forEach((b) => (b.onclick = () => send({ type: 'fx', zone: UI.zone, fx: { id: b.dataset.f } })));
}

// ---------- scenes
const twoTap = (key, fn, btn, label) => { if (UI.confirm === key) { UI.confirm = null; fn(); } else { UI.confirm = key; btn.textContent = label; setTimeout(() => { if (UI.confirm === key) { UI.confirm = null; renderAll(); } }, 3000); } };
function renderScenes() {
  $('#scenes').innerHTML = S.scenes.map((s) => {
    const cols = s.zones.map((z) => z.cols[0]).concat(s.zones[s.zones.length - 1].cols[1]);
    return `<button class="scene" data-k="${esc(s.id)}"><b style="background:linear-gradient(90deg,${cols.map(esc).join(',')})"></b><span>${esc(s.name)}</span><small>${esc(s.desc)}</small><span class="del" role="button" data-del="${esc(s.id)}" aria-label="Delete scene">✕</span></button>`;
  }).join('');
  $$('#scenes .scene').forEach((b) => (b.onclick = (e) => {
    const del = e.target.closest('[data-del]');
    if (del) { e.stopPropagation(); twoTap('scene' + del.dataset.del, () => send({ type: 'deleteScene', id: del.dataset.del }), del, 'Delete?'); return; }
    send({ type: 'scene', id: b.dataset.k }); toast('Scene on');
  }));
}

// ---------- schedule
const fmt = (d) => new Date(d).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
function renderSched() {
  if (document.activeElement?.closest?.('#sched')) return; // don't redraw under someone typing
  const sun = STATUS.sun;
  $('#sunline').textContent = sun ? `Today: sunrise ${fmt(sun.sunrise)}, sunset ${fmt(sun.sunset)}.` : 'Set latitude and longitude in Setup to use sunset and sunrise.';
  const opts = (sel) => S.scenes.map((s) => `<option value="${esc(s.id)}" ${s.id === sel ? 'selected' : ''}>${esc(s.name)}</option>`).join('');
  $('#sched').innerHTML = S.schedule.map((r, k) => `<div class="srow edit" data-k="${k}">
    <button class="mini power ${r.enabled ? 'on' : ''}" data-act="toggle" aria-pressed="${r.enabled}" aria-label="Enable"><span class="sw"></span></button>
    <label class="field">Start<input data-f="start" value="${esc(r.start)}"></label>
    <label class="field">End<input data-f="end" value="${esc(r.end)}"></label>
    <label class="field">Scene<select data-f="scene">${opts(r.scene)}</select></label>
    <label class="field">From<input data-f="from" value="${esc(r.from)}" placeholder="all year"></label>
    <label class="field">To<input data-f="to" value="${esc(r.to)}" placeholder=""></label>
    <button class="btn danger" data-act="del">${STATUS.schedule?.id === r.id ? 'On now · ' : ''}Delete</button></div>`).join('');
  $$('#sched .srow').forEach((row) => {
    const k = +row.dataset.k, list = () => S.schedule.map((r) => ({ ...r }));
    row.querySelector('[data-act=toggle]').onclick = () => { const l = list(); l[k].enabled = !l[k].enabled; send({ type: 'schedule', schedule: l }); };
    const del = row.querySelector('[data-act=del]');
    del.onclick = () => twoTap('rule' + k, () => { const l = list(); l.splice(k, 1); send({ type: 'schedule', schedule: l }); }, del, 'Tap again to delete');
    row.querySelectorAll('[data-f]').forEach((inp) => (inp.onchange = () => { const l = list(); l[k][inp.dataset.f] = inp.value.trim(); send({ type: 'schedule', schedule: l }); inp.blur(); }));
  });
}
$('#addrule').onclick = () => send({ type: 'schedule', schedule: [...S.schedule, { enabled: true, start: 'sunset', end: '23:00', scene: S.scenes[0]?.id || '', days: [], from: '', to: '' }] });

// ---------- setup: photo, tracing, groups, controller
function traceUI() {
  const t = UI.trace;
  $('#newgrp').setAttribute('aria-pressed', !!t); $('#newgrp').textContent = t ? 'Cancel tracing' : 'Trace a new eave';
  $('#undopt').hidden = !t; $('#donegrp').hidden = !t; $('#donegrp').disabled = !t || t.length < 2;
}
const groupsCopy = () => S.groups.map((g) => ({ ...g, points: g.points.map((p) => p.slice()) }));
function renderGroups() {
  if (document.activeElement?.closest?.('#groups')) return;
  const g = $('#groups');
  if (!S.groups.length) { g.innerHTML = '<p class="hint">No eaves yet. Tap Trace a new eave, then tap along a roofline.</p>'; return; }
  const bases = groupBases(S.groups), om = outputMap(S.groups);
  g.innerHTML = S.groups.map((r, k) => `<div class="grow" data-k="${k}">
      <label class="field">Eave name<input value="${esc(r.name)}" data-f="name" maxlength="40"></label>
      <label class="field">Gledopto output<select data-f="output">${Array.from({ length: OUTPUTS }, (_, o) => `<option value="${o + 1}" ${r.output === o + 1 ? 'selected' : ''}>CH${o + 1}</option>`).join('')}</select></label>
      <label class="field">Bulbs in run<input type="number" min="1" max="2000" value="${r.bulbs}" data-f="bulbs"></label>
      <label class="field">Bulbs per chip<select data-f="perChip">${[1, 2, 3, 4, 5, 6].map((n) => `<option ${r.perChip === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label class="field">LED 1 is at<select data-f="reverse"><option value="0" ${r.reverse ? '' : 'selected'}>Start of trace</option><option value="1" ${r.reverse ? 'selected' : ''}>End of trace</option></select></label>
      <span class="idx">${r.count} pixels · CH${r.output} LEDs ${bases[k] - om[r.output - 1].start + 1}–${bases[k] - om[r.output - 1].start + r.count}</span>
      <div class="gbtns"><button class="btn" data-act="show" aria-pressed="${STATUS.test === 'group:' + r.id}">Show on lights</button><button class="btn" data-act="up" ${k ? '' : 'disabled'} aria-label="Move up">↑</button>
      <button class="btn" data-act="re">Retrace</button>
      <button class="btn danger" data-act="del">Delete</button></div></div>`).join('');
  $$('#groups .grow').forEach((row) => {
    const k = +row.dataset.k;
    row.querySelectorAll('[data-f]').forEach((inp) => (inp.onchange = () => {
      const l = groupsCopy(); const f = inp.dataset.f; l[k][f] = f === 'reverse' ? inp.value === '1' : ['bulbs', 'perChip', 'output'].includes(f) ? +inp.value : inp.value;
      send({ type: 'groups', groups: l }); inp.blur();
    }));
    row.querySelector('[data-act=show]').onclick = () => { const on = STATUS.test === 'group:' + S.groups[k].id; send({ type: 'test', group: on ? '' : S.groups[k].id }); if (!on) toast(`${S.groups[k].name}: LED 1 is green, then blue fading along the strip, the last LEDs red. If the real lights run the other way, change "LED 1 is at".`); };
    row.querySelector('[data-act=up]').onclick = () => { const l = groupsCopy(); [l[k - 1], l[k]] = [l[k], l[k - 1]]; send({ type: 'groups', groups: l }); };
    row.querySelector('[data-act=re]').onclick = () => { UI.retrace = S.groups[k].id; UI.trace = []; traceUI(); $('#setuphint').textContent = `Tap along the new path for "${S.groups[k].name}", starting where the data wire comes in, then tap Finish group.`; };
    const del = row.querySelector('[data-act=del]');
    del.onclick = () => twoTap('grp' + k, () => { const l = groupsCopy(); l.splice(k, 1); send({ type: 'groups', groups: l }); }, del, 'Tap again');
  });
}
$('#newgrp').onclick = () => { UI.retrace = null; UI.trace = UI.trace ? null : []; traceUI(); };
$('#undopt').onclick = () => { UI.trace?.pop(); traceUI(); };
$('#donegrp').onclick = () => {
  const t = UI.trace; if (!t || t.length < 2) return;
  const l = groupsCopy();
  if (UI.retrace) { const g = l.find((x) => x.id === UI.retrace); if (g) g.points = t; }
  else l.push({ name: `Eave ${l.length + 1}`, output: Math.min(OUTPUTS, (l[l.length - 1]?.output || 0) + 1), bulbs: 100, perChip: 1, reverse: false, points: t, fx: { ...cfg() } });
  send({ type: 'groups', groups: l });
  $('#setuphint').textContent = UI.retrace ? 'Path updated.' : 'Eave added. Name it, pick the Gledopto output it plugs into, and enter how many bulbs are on the run, then trace the next one.';
  UI.trace = null; UI.retrace = null; traceUI();
};
$('#photo').onchange = async (e) => {
  const f = e.target.files?.[0]; if (!f) return;
  try {
    const img = await createImageBitmap(f, { imageOrientation: 'from-image' });
    const k = Math.min(1, 1920 / Math.max(img.width, img.height)), w = Math.round(img.width * k), h = Math.round(img.height * k);
    const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(img, 0, 0, w, h);
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85));
    const r = await fetch(`/api/photo?w=${w}&h=${h}`, { method: 'POST', body: blob });
    if (!r.ok) throw new Error(await r.text());
    $('#setuphint').textContent = 'Photo saved. Retrace each group so it lines up with the roof, or trace new ones.';
  } catch (err) { toast('Could not use that photo: ' + err.message); }
  e.target.value = '';
};
$('#syncwled').onclick = () => { send({ type: 'syncWled' }); toast('Sending output lengths to WLED…'); };
$('#usesample').onclick = () => send({ type: 'clearPhoto' });

function renderSettings() {
  const st = S.settings, c = STATUS.controller || {};
  if (!document.activeElement?.closest?.('#settings')) {
    $('#s-host').value = st.host; $('#s-port').value = st.port; $('#s-fps').value = st.fps;
    $('#s-gamma').value = st.gamma ?? 2.8; $('#s-lat').value = st.lat ?? ''; $('#s-lon').value = st.lon ?? '';
  }
  const leds = LED.length;
  $('#ctlline').textContent = c.online
    ? `Connected to ${c.name || 'WLED'} ${c.version || ''} at ${st.host}. ${c.leds < leds ? `WLED is set up for only ${c.leds} LEDs but your eaves need ${leds}. Tap Send output lengths to WLED.` : `WLED has room for all ${leds} pixels.`}`
    : `Controller not reachable${st.host ? ' at ' + st.host : ''}: ${c.reason || ''}.`;
  const om = outputMap(S.groups);
  $('#outputs').innerHTML = om.map((o) => `<div class="orow ${o.len ? '' : 'off'}"><b>CH${o.output}</b><span>${o.len ? esc(o.groups.join(' → ')) : 'Not used'}</span><span class="n">${o.len ? o.len + ' px' : ''}</span></div>`).join('');
  const pill = $('#ctl');
  pill.innerHTML = `<span class="dot ${c.online ? '' : 'off'}"></span>${c.online ? esc(c.name || 'WLED') : 'Controller offline'}`;
}
$('#settings').onsubmit = (e) => {
  e.preventDefault();
  send({ type: 'settings', settings: { host: $('#s-host').value, port: $('#s-port').value, fps: $('#s-fps').value, gamma: $('#s-gamma').value, lat: $('#s-lat').value, lon: $('#s-lon').value } });
  document.activeElement?.blur(); toast('Settings saved');
};

// ---------- state from the server
function onState(leds) {
  const key = JSON.stringify([S.groups.map((g) => [g.count, g.reverse, g.points]), S.photo]);
  if (S.photo && (!photoImg || photoImg.dataset.v !== String(S.photo.v))) {
    photoImg = new Image(); photoImg.dataset.v = S.photo.v; photoImg.onload = layout; photoImg.src = '/photo?v=' + S.photo.v;
  }
  if (!S.photo) photoImg = null;
  if (key !== geoKey) { geoKey = key; layout(); if (UI.sel >= leds) UI.sel = -1; }
  $('#power').classList.toggle('on', S.power); $('#power').setAttribute('aria-pressed', S.power);
  $('#blackout').setAttribute('aria-pressed', !!S.blackout); $('#blackout').textContent = S.blackout ? 'Blackout on · tap to restore' : 'Blackout';
  $$('#tests [data-test]').forEach((b) => b.setAttribute('aria-pressed', !!STATUS.test && b.dataset.test === STATUS.test));
  $('#ledcount').textContent = `${leds} LEDs · ${S.groups.length} ${S.groups.length === 1 ? 'group' : 'groups'}`;
  const sp = $('#sched-pill'), rule = STATUS.schedule && S.scenes.find((s) => s.id === STATUS.schedule.scene);
  sp.hidden = !rule; if (rule) sp.textContent = 'Schedule: ' + rule.name;
  renderAll();
}
function renderAll() { renderZones(); renderFx(); renderSide(); renderScenes(); renderSched(); renderGroups(); renderSettings(); }

connect();
