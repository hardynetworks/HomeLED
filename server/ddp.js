// DDP (Distributed Display Protocol) output. WLED listens for DDP on UDP 4048
// and switches to realtime mode while packets arrive.
import dgram from 'node:dgram';

export const DDP_PORT = 4048;
const HEADER = 10;
const MAX_DATA = 1440; // 480 RGB pixels per packet keeps us under a 1500 byte MTU

// Split one RGB frame into DDP packets. The last packet carries the PUSH flag,
// which tells the controller to show the frame.
export function ddpPackets(rgb, seq) {
  const out = [];
  const s = (seq % 15) + 1; // 1..15; 0 means "no sequence"
  for (let off = 0; off < rgb.length || off === 0; off += MAX_DATA) {
    const len = Math.min(MAX_DATA, rgb.length - off);
    const last = off + len >= rgb.length;
    const p = Buffer.alloc(HEADER + len);
    p[0] = 0x40 | (last ? 0x01 : 0); // version 1, push on last
    p[1] = s;
    p[2] = 0x0b; // RGB, 8 bits per channel
    p[3] = 0x01; // default output device
    p.writeUInt32BE(off, 4);
    p.writeUInt16BE(len, 8);
    if (len) Buffer.from(rgb.buffer, rgb.byteOffset + off, len).copy(p, HEADER);
    out.push(p);
    if (!len) break;
  }
  return out;
}

export class DdpSender {
  constructor() {
    this.sock = dgram.createSocket('udp4');
    this.sock.on('error', (e) => console.error('[ddp]', e.message));
    this.seq = 0;
    this.last = null; // last frame sent, to skip identical resends
    this.lastAt = 0;
  }
  // Sends only when the frame changed, plus a keep-alive every second so WLED
  // stays in realtime mode (its timeout is 2.5 s). A still scene then isn't
  // re-sent 40 times a second, which also means a marginal data line has far
  // fewer chances to glitch. Returns true if it sent.
  sendIfChanged(host, port, rgb, now = Date.now()) {
    if (!host) return false;
    if (this.last && now - this.lastAt < 1000 && this.last.length === rgb.length && Buffer.compare(this.last, Buffer.from(rgb.buffer, rgb.byteOffset, rgb.byteLength)) === 0) return false;
    this.send(host, port, rgb);
    this.last = Buffer.from(rgb);
    this.lastAt = now;
    return true;
  }
  reset() { this.last = null; }
  send(host, port, rgb) {
    if (!host) return;
    for (const p of ddpPackets(rgb, this.seq)) this.sock.send(p, port || DDP_PORT, host);
    this.seq++;
  }
  close() { this.sock.close(); }
}
