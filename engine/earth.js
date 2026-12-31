// Where on earth a place lies. A place counts in metres from an anchor of its own (x east, z south), as every 3D map does; people say latitude and longitude. This goes from one to the other and back, to a few millimetres.
// earth, from place.json: { crs: "EPSG:32610", zero: [metres east, metres north] }: which zone of UTM, and where in it x 0, z 0 is. EPSG:326 and the zone in the north, 327 in the south.
import { Math } from "./kit/same.js";
const A = 6378137, F = 1 / 298.257223563, N = F / (2 - F), K = .9996, R = A / (1 + N) * (1 + N ** 2 / 4 + N ** 4 / 64), E = Math.sqrt(F * (2 - F)), RAD = Math.PI / 180;
const TO = [N / 2 - N ** 2 * 2 / 3 + N ** 3 * 5 / 16, N ** 2 * 13 / 48 - N ** 3 * 3 / 5, N ** 3 * 61 / 240], BACK = [N / 2 - N ** 2 * 2 / 3 + N ** 3 * 37 / 96, N ** 2 / 48 + N ** 3 / 15, N ** 3 * 17 / 480];
const sinh = (v) => (Math.exp(v) - Math.exp(-v)) / 2, cosh = (v) => (Math.exp(v) + Math.exp(-v)) / 2, atanh = (v) => Math.log((1 + v) / (1 - v)) / 2, asinh = (v) => Math.log(v + Math.sqrt(v * v + 1));
function zone({ crs }) { const m = /^EPSG:32([67])(\d\d)$/.exec(crs || ""); if (!m || +m[2] < 1 || +m[2] > 60) throw new Error(`"${crs}" isn't a zone of UTM, such as EPSG:32610`); return { middle: (+m[2] * 6 - 183) * RAD, south: m[1] === "7" ? 1e7 : 0 }; }
// { x, z } of a latitude and longitude, in degrees
export function xz(earth, lat, long) {
  if (!(Math.abs(lat) <= 84 && Math.abs(long) <= 180)) throw new Error(`${lat}, ${long} isn't a latitude and a longitude: the first of them is at most 84${Math.abs(long) <= 84 ? ". Are they the wrong way round?" : ""}`);
  const { middle, south } = zone(earth), p = lat * RAD, l = long * RAD - middle, t = sinh(atanh(Math.sin(p)) - E * atanh(E * Math.sin(p))), a = Math.atan2(t, Math.cos(l)), b = asinh(Math.sin(l) / Math.sqrt(t * t + Math.cos(l) ** 2)); let n = a, e = b;
  TO.forEach((c, i) => { const k = 2 * (i + 1); n += c * Math.sin(k * a) * cosh(k * b); e += c * Math.cos(k * a) * sinh(k * b); }); return { x: 5e5 + K * R * e - earth.zero[0], z: earth.zero[1] - south - K * R * n };
}
// { lat, long } of a spot, in degrees
export function latlong(earth, x, z) {
  const { middle, south } = zone(earth), n = (earth.zero[1] - z - south) / (K * R), e = (earth.zero[0] + x - 5e5) / (K * R); let a = n, b = e;
  BACK.forEach((c, i) => { const k = 2 * (i + 1); a -= c * Math.sin(k * n) * cosh(k * e); b -= c * Math.cos(k * n) * sinh(k * e); });
  const t = Math.sin(a) / Math.sqrt(sinh(b) ** 2 + Math.cos(a) ** 2); let q = t; for (let i = 0; i < 5; i++) { const s = sinh(E * atanh(E * q / Math.sqrt(1 + q * q))), f = q * Math.sqrt(1 + s * s) - s * Math.sqrt(1 + q * q); q += (t - f) / Math.sqrt(1 + f * f) * (1 + (1 - E * E) * q * q) / ((1 - E * E) * Math.sqrt(1 + q * q)); }
  return { lat: Math.atan(q) / RAD, long: (middle + Math.atan2(sinh(b), Math.cos(a))) / RAD };
}
// a place of your own: put its anchor where you say, and count from there
export const anchor = (lat, long) => { const z = Math.floor((long + 180) / 6) + 1, crs = `EPSG:32${lat < 0 ? 7 : 6}${String(z).padStart(2, "0")}`, p = xz({ crs, zero: [0, 0] }, lat, long); return { crs, zero: [Math.round(p.x), Math.round(-p.z)] }; };
