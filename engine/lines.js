// The short lines of a place (docs/DESCRIBING.md 3), a file for each tile: PLACE/houses/I_K.json. A building is in the tile its first corner is in, wherever the rest of it stands.
import fs from "node:fs";
const read = (f) => JSON.parse(fs.readFileSync(f));
// What a game says of a building that isn't so in the place, such as a shop's name: its own words over those of a line. A list goes word by word along the line's own, and has to be as long
export function said(h, w) {
  const over = (a, b, at) => {
    if (Array.isArray(b) && b.some((q) => q && typeof q === "object" && !Array.isArray(q))) { if (a?.length !== b.length) throw new Error(`${h.id}: a game has ${b.length} ${at}, and the place ${a?.length ?? 0}`); return a.map((q, i) => over(q, b[i], at)); }
    return b && typeof b === "object" && !Array.isArray(b) ? { ...a, ...Object.fromEntries(Object.entries(b).map(([k, v]) => [k, over(a?.[k], v, k)])) } : b;
  };
  return w ? over(h, w, "words") : h;
}
// all of them, or only those of some tiles: { houses, sources }
export function lines(place, tiles = null) {
  const folder = `${place}/houses`, all = fs.existsSync(folder) ? fs.readdirSync(folder).filter((f) => /^-?\d+_-?\d+\.json$/.test(f)).map((f) => f.slice(0, -5)) : [];
  return { houses: all.filter((t) => !tiles || tiles.includes(t)).flatMap((t) => read(`${folder}/${t}.json`).houses), sources: all.length ? read(`${folder}/sources.json`) : {} };
}
