// The open city, baked: files that anybody may take instead of working them out for hours. OPEN.json says where they are, and nothing else does: change `from` there for a set of your own.
//   node explorer/open.mjs get DATA [TILE ...]     fetches all of it, or what all tiles share and these tiles, to work without a line. What's in DATA already stays
//   node explorer/open.mjs pack DATA OUT           makes such a set out of a DATA that's whole: OUT/VERSION/..., with a list of all files, their sizes and fingerprints. Put that folder on any host. Its address in OPEN.json is that of OUT/VERSION, where files.json is. Nothing in it ever changes, so it may be kept for good; json and ground are worth compressing
// serve.mjs does `get` by itself, a file at a time, as they're asked for. What you've built yourself in DATA always comes first.
import { createHash } from "node:crypto"; import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const print = (b) => createHash("sha256").update(b).digest("hex").slice(0, 20), HERE = path.dirname(fileURLToPath(import.meta.url)), WANTED = /^(once\/[\w.-]+\.(json|webp|png|bin|astc|far)|tiles\/(index|around|land)\.json|tiles\/-?\d+_-?\d+\.(json|far|ground|near|land\.webp))$/;
export const from = () => process.env.OPEN_FROM ?? JSON.parse(fs.readFileSync(`${HERE}/OPEN.json`)).from;
// which place is in DATA: its name, or null if it's empty. One DATA holds one place, or the web's Victoria would stand in the middle of somebody's own street
export const inside = (data) => { const f = `${data}/tiles/index.json`; return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f)).name : fs.existsSync(`${data}/open.json`) ? OF() : null; };
const OF = () => JSON.parse(fs.readFileSync(`${HERE}/OPEN.json`)).of;
// { has(name), get(name) }: get writes the file into DATA too, and only once it's whole and what it should be. null: there's no set, or no line, or DATA has another place in it
export async function open(data, at = from()) {
  if (!at || at === from() && !process.env.OPEN_FROM && ![null, OF()].includes(inside(data))) return null; at = at.replace(/\/*$/, "/"); const kept = `${data}/open.json`, ask = async (f) => { const r = await fetch(new URL(f, at)); if (!r.ok) throw new Error(`${f}: ${r.status}`); return Buffer.from(await r.arrayBuffer()); };
  let list = fs.existsSync(kept) ? JSON.parse(fs.readFileSync(kept)) : null; if (list?.at !== at) { const l = JSON.parse(await ask("files.json")); list = { at, files: l.files }; fs.mkdirSync(data, { recursive: true }); fs.writeFileSync(kept, JSON.stringify(list)); }
  const busy = new Map(), get = (f) => { if (!busy.has(f)) busy.set(f, (async () => { for (let n = 0; ; n++) try { const b = await ask(f); if (print(b) !== list.files[f][1]) throw new Error(`${f} came broken`); const to = `${data}/${f}`; fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(`${to}.new`, b); fs.renameSync(`${to}.new`, to); return b; } catch (e) { if (n > 1) throw e; await new Promise((y) => setTimeout(y, 500 * 2 ** n)); } })().finally(() => busy.delete(f))); return busy.get(f); };
  return { files: list.files, has: (f) => Object.hasOwn(list.files, f), get };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [what, data, ...rest] = process.argv.slice(2), MB = (n) => `${(n / 1e6).toFixed(0)} MB`;
  if (what === "get" && data) {
    const set = await open(data); if (!set) { console.log("OPEN.json names no address"); process.exit(1); }
    const all = Object.keys(set.files).filter((f) => { const t = /^tiles\/(-?\d+_-?\d+)\./.exec(f); return !t || !rest.length || rest.includes(t[1]); }), todo = all.filter((f) => !fs.existsSync(`${data}/${f}`)); console.log(`${todo.length} files to fetch, ${MB(todo.reduce((n, f) => n + set.files[f][0], 0))}`); let n = 0;
    await Promise.all(Array.from({ length: 8 }, async () => { for (let f; (f = todo.shift());) { await set.get(f); if (++n % 200 === 0) console.log(`${n} are here`); } })); console.log("all here");
  } else if (what === "fits" && data && rest[0]) {
    const is = inside(data); if (is !== null && is !== rest[0]) { console.log(`${data} holds ${is}, and this is ${rest[0]}: take another folder for DATA`); process.exit(1); }
  } else if (what === "pack" && data && rest[0]) {
    const names = ["once", "tiles"].flatMap((d) => fs.readdirSync(`${data}/${d}`).map((f) => `${d}/${f}`)).filter((f) => WANTED.test(f)).sort(), I = JSON.parse(fs.readFileSync(`${data}/tiles/index.json`)), lack = I.tiles.flatMap((t) => ["json", "far", "ground", "near", "land.webp"].map((e) => `tiles/${t}.${e}`)).concat("once/index.json", "once/city.far", "tiles/around.json", "tiles/land.json").filter((f) => !names.includes(f));
    if (lack.length) { console.log(`not whole: ${lack.length} files are missing, such as ${lack.slice(0, 5).join(", ")}`); process.exit(1); }
    const files = {}; let size = 0; for (const f of names) { const b = fs.readFileSync(`${data}/${f}`); files[f] = [b.length, print(b)]; size += b.length; } const version = print(JSON.stringify(files)).slice(0, 12), to = `${rest[0]}/${version}`;
    for (const f of names) { fs.mkdirSync(path.dirname(`${to}/${f}`), { recursive: true }); fs.copyFileSync(`${data}/${f}`, `${to}/${f}`); } fs.writeFileSync(`${to}/files.json`, JSON.stringify({ what: "a city, baked for the explorer of victoria-bc-3d. LICENCE.md beside this says what may be done with it", version: ["../VERSION", "../open/public/VERSION"].map((f) => `${HERE}/${f}`).filter((f) => fs.existsSync(f)).map((f) => fs.readFileSync(f, "utf8").trim())[0], tiles: I.tiles.length, size, files })); fs.writeFileSync(`${to}/LICENCE.md`, `${fs.readFileSync(["../places/victoria"].map((d) => `${HERE}/${d}/LICENCE.md`).find((f) => fs.existsSync(f)), "utf8").replace(/\[([^\]]+)\]\((?:\.\.\/)+[^)]*\)/g, "$1 in the repository victoria-bc-3d")}\n## What isn't data\n\nThe pictures of materials, the sky and the shapes in the folder once were made by the programs of that repository, and are under the MIT licence as those are. Letters come from the DejaVu fonts (Bitstream Vera's licence).\n`); console.log(`${names.length + 2} files, ${MB(size)}, ${I.tiles.length} tiles: ${to}`);
  } else { console.log("node open.mjs get DATA [TILE ...], or: node open.mjs pack DATA OUT"); process.exit(1); }
}
