// What a game adds to a tile, from its own folder (EXTRA=FOLDER): FOLDER/I_K.json, { things, fences } in the words a tile has, and FOLDER/shapes.js for kinds of its own, `export const shapes, wide`. Nothing without EXTRA.
// More than one folder: with a colon between them. `lines` in a file are words over those of a house's line ({ "house 12": { "shops": [{ "says", "colour" }] } }): they're put into the lines themselves, so nobody after this knows them apart.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { more } from "../hands/toon_things.js";
import { said } from "../lines.js";
const at = (process.env.EXTRA || "").split(":").filter(Boolean).map((f) => path.resolve(f)); for (const f of at) if (fs.existsSync(`${f}/shapes.js`)) { const m = await import(pathToFileURL(`${f}/shapes.js`)); more(m.shapes, m.wide); }
const files = (name) => at.map((f) => `${f}/${name}.json`).filter((f) => fs.existsSync(f)).map((f) => JSON.parse(fs.readFileSync(f)));
export const extra = (name) => { const o = {}; for (const { lines, ...q } of files(name)) for (const [k, v] of Object.entries(q)) o[k] = !(k in o) ? v : Array.isArray(v) ? [...o[k], ...v] : { ...o[k], ...v }; return Object.keys(o).length ? { extra: o } : {}; };
// a tile's lines (lines.js), with what a game says of them
export const told = (name, { houses, sources }) => { const w = Object.assign({}, ...files(name).map((q) => q.lines || {})), here = new Set(houses.map((h) => h.id)); for (const id in w) if (!here.has(id)) throw new Error(`a game has words for ${id}, which isn't in ${name}`); return { houses: houses.map((h) => said(h, w[h.id])), sources }; };
