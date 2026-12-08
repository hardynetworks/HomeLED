import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sunTimes } from '../server/sun.js';
import { activeEntry, parseAt } from '../server/schedule.js';

const DENVER = { lat: 39.74, lon: -104.99 };

test('sunset in Denver in December is mid-afternoon local, about 23:38 UTC', () => {
  const s = sunTimes(new Date('2026-12-08T19:00:00Z'), DENVER.lat, DENVER.lon);
  const utcMin = (d) => d.getUTCHours() * 60 + d.getUTCMinutes();
  assert.ok(Math.abs(utcMin(s.sunset) - (23 * 60 + 38)) <= 5, s.sunset.toISOString());
  assert.ok(Math.abs(utcMin(s.sunrise) - (14 * 60 + 11)) <= 5, s.sunrise.toISOString());
});

test('parses offsets', () => {
  const day = new Date('2026-12-08T19:00:00Z');
  const a = parseAt('sunset', day, DENVER), b = parseAt('sunset+30', day, DENVER);
  assert.equal(b - a, 30 * 60000);
  assert.equal(parseAt('sunset', day, {}), null);
  assert.equal(parseAt('nonsense', day, DENVER), null);
});

test('overnight windows and date ranges across new year', () => {
  const rule = { id: 'x', enabled: true, start: '18:00', end: '01:00', scene: 's', days: [], from: '12-01', to: '01-02' };
  const at = (y, m, d, h, mi = 0) => new Date(y, m - 1, d, h, mi);
  assert.equal(activeEntry([rule], at(2026, 12, 31, 23), {})?.id, 'x');
  assert.equal(activeEntry([rule], at(2027, 1, 1, 0, 30), {})?.id, 'x');
  assert.equal(activeEntry([rule], at(2027, 1, 3, 0, 30), {})?.id, 'x'); // started Jan 2
  assert.equal(activeEntry([rule], at(2027, 1, 3, 19), {}), null);
  assert.equal(activeEntry([rule], at(2026, 12, 10, 12), {}), null);
  assert.equal(activeEntry([{ ...rule, enabled: false }], at(2026, 12, 31, 23), {}), null);
});
