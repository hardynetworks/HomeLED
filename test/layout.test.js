import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupBases, outputMap } from '../shared/layout.js';
import { defaults, apply } from '../server/store.js';

test('LED numbering follows output order, then list order within an output', () => {
  const gs = [
    { name: 'Front', output: 2, count: 10 },
    { name: 'Garage', output: 1, count: 5 },
    { name: 'Side', output: 2, count: 3 },
    { name: 'Back', output: 4, count: 7 },
  ];
  assert.deepEqual(groupBases(gs), [5, 0, 15, 18]);
  assert.deepEqual(outputMap(gs).map((o) => [o.output, o.start, o.len, o.groups.join('+')]),
    [[1, 0, 5, 'Garage'], [2, 5, 13, 'Front+Side'], [3, null, 0, ''], [4, 18, 7, 'Back']]);
});

test('bulbs and bulbs per chip set the pixel count; output is clamped to CH1-4', () => {
  const st = defaults();
  const g = { ...st.groups[0], bulbs: 100, perChip: 3, output: 9 };
  apply(st, { type: 'groups', groups: [g] });
  assert.equal(st.groups[0].count, 34);
  assert.equal(st.groups[0].output, 4);
});

test('moving an eave to another output clears painting (LED numbers moved)', () => {
  const st = defaults();
  apply(st, { type: 'paint', paint: { 0: '#ff0000' } });
  const gs = st.groups.map((g) => ({ ...g }));
  gs[0].output = 4;
  apply(st, { type: 'groups', groups: gs });
  assert.deepEqual(st.paint, {});
});
