// Small client for WLED's JSON API, used for power (so the Gledopto's relay
// cuts the LEDs when they're off) and to check that the controller is online.
const TIMEOUT = 2500;

async function call(host, path, body) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), TIMEOUT);
  try {
    const r = await fetch(`http://${host}${path}`, {
      method: body ? 'POST' : 'GET',
      headers: body ? { 'content-type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: ctl.signal,
    });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally {
    clearTimeout(t);
  }
}

export async function setPower(host, on) {
  if (!host) return;
  try { await call(host, '/json/state', { on, bri: 255 }); }
  catch (e) { console.warn('[wled] power', e.message); }
}

export async function info(host) {
  if (!host) return { online: false, reason: 'No controller address set' };
  try {
    const i = await call(host, '/json/info');
    return { online: true, name: i.name, version: i.ver, leds: i.leds?.count ?? null };
  } catch (e) {
    return { online: false, reason: e.name === 'AbortError' ? 'Timed out' : e.message };
  }
}

// Writes each output's start and length into WLED's LED settings so they match
// the app. Output pins, LED type and colour order stay as set in WLED. Outputs
// the app doesn't use are moved after the used ones, where they get no data.
export async function syncOutputs(host, outputs) {
  if (!host) throw new Error('Set the controller IP first');
  const cfg = await call(host, '/json/cfg');
  const ins = cfg?.hw?.led?.ins;
  if (!Array.isArray(ins) || !ins.length) throw new Error('WLED has no LED outputs set up. Add them in WLED → LED Preferences first.');
  const used = outputs.filter((o) => o.len > 0);
  const missing = used.filter((o) => o.output > ins.length);
  if (missing.length) throw new Error(`WLED has ${ins.length} output${ins.length === 1 ? '' : 's'} but the app uses CH${missing.map((o) => o.output).join(', CH')}. Add outputs in WLED → LED Preferences, then sync again.`);
  let next = 0;
  const lens = outputs.map((o) => o.len);
  ins.forEach((bus, k) => { if (lens[k] > 0) { bus.start = next; bus.len = lens[k]; next += lens[k]; } });
  ins.forEach((bus, k) => { if (!(lens[k] > 0)) { bus.start = next; next += bus.len || 1; } });
  await call(host, '/json/cfg', { hw: { led: { ins } } });
  await call(host, '/json/state', { rb: true }).catch(() => {}); // reboot so WLED rebuilds its outputs
  return used.map((o) => `CH${o.output}: ${o.len}`).join(', ');
}
