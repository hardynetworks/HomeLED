// LEDs are linear: a value of 26 out of 255 looks much brighter on a bulb than
// it does on a screen. Without correction, the small amounts of green and blue
// in a "red" like #ff1a1a show up as a pink tint. A gamma curve maps screen
// colours to LED values (WLED uses 2.8 for its own effects).
export function gammaLut(gamma) {
  const lut = new Uint8Array(256);
  for (let i = 0; i < 256; i++) lut[i] = Math.round(255 * (i / 255) ** gamma);
  return lut;
}

export function toLeds(frame, lut) {
  const out = new Uint8Array(frame.length);
  for (let i = 0; i < frame.length; i++) out[i] = lut[frame[i]];
  return out;
}
