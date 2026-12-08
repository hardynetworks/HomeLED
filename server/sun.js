// Sunrise and sunset from the standard sunrise equation (accurate to about a
// minute, which is plenty for lights).
const rad = Math.PI / 180;
const DAY = 86400000;
const toJ = (d) => d.valueOf() / DAY + 2440587.5;
const fromJ = (j) => new Date((j - 2440587.5) * DAY);

// date: any time on the local day wanted. Returns Dates, or null at the poles.
export function sunTimes(date, lat, lon) {
  const noon = new Date(date); noon.setHours(12, 0, 0, 0);
  const n = Math.round(toJ(noon) - 2451545 + 0.0008 - lon / 360);
  const js = n - lon / 360;
  const M = (357.5291 + 0.98560028 * js) % 360;
  const C = 1.9148 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad) + 0.0003 * Math.sin(3 * M * rad);
  const L = (M + C + 180 + 102.9372) % 360;
  const transit = 2451545 + js + 0.0053 * Math.sin(M * rad) - 0.0069 * Math.sin(2 * L * rad);
  const dec = Math.asin(Math.sin(L * rad) * Math.sin(23.4397 * rad));
  const cosW = (Math.sin(-0.833 * rad) - Math.sin(lat * rad) * Math.sin(dec)) / (Math.cos(lat * rad) * Math.cos(dec));
  if (cosW < -1 || cosW > 1) return null;
  const w = Math.acos(cosW) / rad / 360;
  return { sunrise: fromJ(transit - w), sunset: fromJ(transit + w) };
}
