import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ddpPackets, DdpSender } from '../server/ddp.js';

test('splits a frame into 480-pixel packets with push on the last', () => {
  const rgb = new Uint8ClampedArray(1000 * 3).map((_, i) => i % 256);
  const ps = ddpPackets(rgb, 0);
  assert.equal(ps.length, 3);
  assert.deepEqual(ps.map((p) => p.readUInt32BE(4)), [0, 1440, 2880]);
  assert.deepEqual(ps.map((p) => p.readUInt16BE(8)), [1440, 1440, 120]);
  assert.deepEqual(ps.map((p) => p[0]), [0x40, 0x40, 0x41]);
  assert.equal(ps[0][2], 0x0b);
  assert.equal(ps[2][10], rgb[2880]);
  assert.equal(ps[0][1], 1);
});

test('sequence number cycles 1..15', () => {
  assert.equal(ddpPackets(new Uint8ClampedArray(3), 14)[0][1], 15);
  assert.equal(ddpPackets(new Uint8ClampedArray(3), 15)[0][1], 1);
});

test('identical frames are not re-sent, except a keep-alive each second', () => {
  const d = new DdpSender(); let sent = 0; d.send = () => sent++;
  const a = new Uint8Array([1, 2, 3]);
  assert.equal(d.sendIfChanged('h', 4048, a, 0), true);
  assert.equal(d.sendIfChanged('h', 4048, new Uint8Array([1, 2, 3]), 500), false);
  assert.equal(d.sendIfChanged('h', 4048, new Uint8Array([1, 2, 4]), 600), true);
  assert.equal(d.sendIfChanged('h', 4048, new Uint8Array([1, 2, 4]), 1700), true);
  assert.equal(sent, 3);
  d.close();
});
