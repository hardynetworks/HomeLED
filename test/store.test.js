import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaults, apply, totalLeds } from '../server/store.js';
import { Engine } from '../server/engine.js';

test('effect changes reset colours, colour changes keep the effect', () => {
  const st = defaults();
  apply(st, { type: 'fx', zone: 'g2', fx: { id: 'Fire' } });
  assert.equal(st.groups[1].fx.id, 'Fire');
  assert.equal(st.groups[0].fx.id, 'Candy Cane');
  apply(st, { type: 'fx', zone: '', fx: { cols: ['#00ff00', 'bad', '#0000ff'] } });
  assert.deepEqual(st.groups[0].fx.cols, ['#00ff00', '#ffffff', '#0000ff']);
  apply(st, { type: 'fx', fx: { id: 'Nope', speed: 999 } });
  assert.equal(st.groups[0].fx.speed, 100);
});

test('groups are validated and paint clears when counts change', () => {
  const st = defaults();
  apply(st, { type: 'paint', paint: { 0: '#ff0000', 99999: '#ff0000', 3: 'red' } });
  assert.deepEqual(st.paint, { 0: '#ff0000' });
  assert.throws(() => apply(st, { type: 'groups', groups: [{ name: 'x', points: [[0, 0]] }] }));
  apply(st, { type: 'groups', groups: [{ name: '<b>Roof</b>', count: 5000, points: [[0, 0], [1, 1]] }] });
  assert.equal(st.groups[0].count, 2000);
  assert.equal(st.groups[0].name, '<b>Roof</b>'); // stored as text; the page escapes it
  assert.deepEqual(st.paint, {});
});

test('engine renders one RGB triple per LED, honours reverse, power and paint', () => {
  const st = defaults();
  st.groups = [{ id: 'a', name: 'A', count: 10, reverse: true, points: [[0, 0], [1, 0]], fx: { id: 'Color Wipe', cols: ['#ff0000', '#0000ff', '#ffffff'], speed: 50, size: 50 } }];
  st.brightness = 100; st.paint = { 0: '#00ff00' };
  const e = new Engine();
  const f = e.render(st, 0.5);
  assert.equal(f.length, totalLeds(st) * 3);
  assert.deepEqual([...f.slice(0, 3)], [0, 255, 0]);
  st.power = false;
  assert.ok(e.render(st, 0.1).every((v) => v === 0));
});

test('scenes apply to every group, cycling their zones', () => {
  const st = defaults();
  apply(st, { type: 'scene', id: 's1' });
  assert.deepEqual(st.groups.map((g) => g.fx.id), ['Candy Cane', 'Christmas Chase', 'Twinkle Stars']);
  apply(st, { type: 'scene', id: 's2' });
  assert.ok(st.groups.every((g) => g.fx.id === 'Warm White'));
});

import { gammaLut, toLeds } from '../server/color.js';

test('gamma removes the faint green/blue that turns red pink on LEDs', () => {
  const lut = gammaLut(2.8);
  assert.deepEqual([...toLeds(new Uint8ClampedArray([255, 26, 26]), lut)], [255, 0, 0]);
  assert.equal(gammaLut(1)[128], 128);
});

test('brightness can go to 0, blackout darkens without losing the effect, colour test overrides', () => {
  const st = defaults();
  apply(st, { type: 'brightness', value: 0 });
  assert.equal(st.brightness, 0);
  apply(st, { type: 'brightness', value: 70 });
  apply(st, { type: 'blackout', on: true });
  const e = new Engine();
  assert.ok(e.render(st, 0.1).every((v) => v === 0));
  assert.equal(st.groups[0].fx.id, 'Candy Cane');
  const t = e.render(st, 0.1, { color: '#ff0000' });
  assert.deepEqual([...t.slice(0, 3)], [178, 0, 0]);
  apply(st, { type: 'scene', id: 's2' });
  assert.equal(st.blackout, false);
});

test('"show on lights" lights one eave: LED 1 green, last LEDs red, others dark', () => {
  const st = defaults();
  st.brightness = 100;
  const f = new Engine().render(st, 0.1, { group: 'g2' });
  const px = (i) => [...f.slice(i * 3, i * 3 + 3)];
  assert.deepEqual(px(134), [0, 0, 0]);      // end of g1
  assert.deepEqual(px(135), [0, 255, 0]);    // LED 1 of g2 (CH2)
  assert.deepEqual(px(135 + 193), [255, 0, 0]);
  assert.equal(px(200)[2] > 0, true);
});
