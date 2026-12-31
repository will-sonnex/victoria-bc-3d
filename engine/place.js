// A place is a folder. place(dir): its place.json, with `tiles`: the names of those in dir/tiles, so that nobody has to keep a list. sorts(dir, "types") or sorts(dir, "kinds"): the file that says what sorts of houses, or of trees and things, there are: the place's own, or else the one that comes with the engine (sorts/)
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const HERE = path.dirname(fileURLToPath(import.meta.url)), read = (f) => JSON.parse(fs.readFileSync(f));
export const place = (dir) => ({ ...read(`${dir}/place.json`), tiles: fs.readdirSync(`${dir}/tiles`).filter((f) => /^-?\d+_-?\d+\.json$/.test(f)).map((f) => f.slice(0, -5)).sort() });
export const sorts = (dir, name) => { return [dir, `${HERE}/sorts`].map((d) => `${d}/${name}.json`).find((f) => fs.existsSync(f)); };
