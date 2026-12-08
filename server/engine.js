// Renders one RGB frame for every LED from the current state.
import { FX_BY_ID, hex } from '../shared/effects.js';
import { groupBases } from '../shared/layout.js';

export class Engine {
  constructor() { this.t = new Map(); } // effect clock per group, so speed changes don't jump

  render(st, dt, testColor = null) {
    const n = st.groups.reduce((s, g) => s + g.count, 0);
    const out = new Uint8ClampedArray(n * 3);
    const bri = st.power && (!st.blackout || testColor) ? st.brightness / 100 : 0;
    const bases = groupBases(st.groups);
    st.groups.forEach((g, gi) => {
      const base = bases[gi];
      const f = g.fx, fn = FX_BY_ID[f.id].fn;
      const t = (this.t.get(g.id) || 0) + dt * (0.1 + f.speed / 50);
      this.t.set(g.id, t);
      const P = { a: hex(f.cols[0]), b: hex(f.cols[1]), c: hex(f.cols[2]), z: f.size / 100 };
      for (let p = 0; p < g.count; p++) {
        let c;
        try { c = fn(p, g.count, t, P); } catch { c = [0, 0, 0]; }
        const i = base + (g.reverse ? g.count - 1 - p : p); // p = position along the trace
        const o = i * 3;
        out[o] = c[0] * bri; out[o + 1] = c[1] * bri; out[o + 2] = c[2] * bri;
      }
    });
    if (testColor) { const c = hex(testColor), tb = Math.max(st.brightness, 50) / 100; for (let o = 0; o < out.length; o += 3) { out[o] = c[0] * tb; out[o + 1] = c[1] * tb; out[o + 2] = c[2] * tb; } return out; }
    for (const [k, v] of Object.entries(st.paint)) {
      const o = +k * 3;
      if (o + 2 < out.length) { const c = hex(v); out[o] = c[0] * bri; out[o + 1] = c[1] * bri; out[o + 2] = c[2] * bri; }
    }
    return out;
  }
}
