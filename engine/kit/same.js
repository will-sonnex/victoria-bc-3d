// Mathematics that comes out the same on every device, to the last digit. JavaScript doesn't say how exact sin, cos, atan2, cbrt, hypot and powers have to be, and Safari's and Chrome's differ: enough for one edge to
// be just too long here and not there, and then a tile has other corners than those that were lit. So here they're made of + - * / and Math.sqrt alone, which are laid down. Import it under the name Math.
const M = globalThis.Math, floor = M.floor, sqrt = M.sqrt, abs = M.abs, HALF = 1.5707963267341256, REST = 6.077100506506192e-11, PI = M.PI;
const s0 = (x) => { const z = x * x; return x + x * z * (-1.66666666666666324348e-1 + z * (8.33333333332248946124e-3 + z * (-1.98412698298579493134e-4 + z * (2.75573137070700676789e-6 + z * (-2.50507602534068634195e-8 + z * 1.58969099521155010221e-10))))); };
const c0 = (x) => { const z = x * x; return 1 - z * .5 + z * z * (4.16666666666666019037e-2 + z * (-1.38888888888741095749e-3 + z * (2.48015872894767294178e-5 + z * (-2.75573143513906633035e-7 + z * (2.08757232129817482790e-9 - z * 1.13596475577881948265e-11))))); };
const turn = (x, q) => { const k = floor(x / (HALF + REST) + .5), r = x - k * HALF - k * REST, n = (((k + q) % 4) + 4) % 4; return n === 0 ? s0(r) : n === 1 ? c0(r) : n === 2 ? -s0(r) : -c0(r); };
export const sin = (x) => turn(x, 0), cos = (x) => turn(x, 1), tan = (x) => turn(x, 0) / turn(x, 1);
// halved three times by the half-angle, and then a short row
export function atan(v) { let x = abs(v), big = false; if (x > 1) { x = 1 / x; big = true; } for (let i = 0; i < 3; i++) x = x / (1 + sqrt(1 + x * x)); const z = x * x; let r = 0; for (let k = 21; k > 0; k -= 2) r = 1 / k - z * r; r = r * x * 8; if (big) r = PI / 2 - r; return v < 0 ? -r : r; }
export function atan2(y, x) { if (x > 0) return atan(y / x); if (x < 0) return y >= 0 ? atan(y / x) + PI : atan(y / x) - PI; return y > 0 ? PI / 2 : y < 0 ? -PI / 2 : 0; }
export function hypot(a = 0, b = 0, c = 0) { if (arguments.length < 4) return sqrt(a * a + b * b + c * c); let s = 0; for (let i = 0; i < arguments.length; i++) s += arguments[i] * arguments[i]; return sqrt(s); }
export function cbrt(v) { const x = abs(v); if (!x) return 0; let y = sqrt(sqrt(x)) || 1; for (let i = 0; i < 60; i++) { const n = (2 * y + x / (y * y)) / 3; if (n === y) break; y = n; } return v < 0 ? -y : y; }
const LN2 = .6931471805599453;
function ln(x) { let k = 0; while (x > 1.4142135623730951) { x /= 2; k++; } while (x < .7071067811865476) { x *= 2; k--; } const t = (x - 1) / (x + 1), z = t * t; let r = 0; for (let n = 25; n > 0; n -= 2) r = 1 / n + z * r; return 2 * t * r + k * LN2; }
function exp(x) { const k = floor(x / LN2 + .5), r = x - k * LN2; let s = 1; for (let n = 20; n > 0; n--) s = 1 + s * r / n; for (let i = 0; i < k; i++) s *= 2; for (let i = 0; i > k; i--) s /= 2; return s; }
export const pow = (x, y) => (x < 0 ? NaN : x === 0 ? (y ? 0 : 1) : exp(y * ln(x)));
const Same = Object.assign(Object.create(M), { sin, cos, tan, atan, atan2, hypot, cbrt, pow, log: ln, exp, acos: (x) => atan2(sqrt(1 - x * x), x), asin: (x) => atan2(x, sqrt(1 - x * x)) });
export { Same as Math };
