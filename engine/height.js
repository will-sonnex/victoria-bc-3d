// How high the ground is: the one function everybody asks, whoever draws and whoever walks. g: { west, north, every, rows }, rows from north to south, each from west to east.
// Two flat triangles to a square, cut from its north-west to its south-east corner, just as the ground is drawn.
import { Math } from "./kit/same.js";
export const height = (g) => (x, z) => { const R = g.rows, u = Math.min(Math.max((x - g.west) / g.every, 0), R[0].length - 1), v = Math.min(Math.max((z - g.north) / g.every, 0), R.length - 1), j = Math.min(Math.floor(u), R[0].length - 2), i = Math.min(Math.floor(v), R.length - 2), a = u - j, b = v - i, nw = R[i][j], se = R[i + 1][j + 1]; return a > b ? nw + (R[i][j + 1] - nw) * a + (se - R[i][j + 1]) * b : nw + (R[i + 1][j] - nw) * b + (se - R[i + 1][j]) * a; };
