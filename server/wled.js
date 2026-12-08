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
