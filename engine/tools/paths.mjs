// `node engine/tools/paths.mjs PLACE`: the front walks of all ordinary houses, as JSON: a list of rings, in metres on the map.
import fs from "node:fs";
import { expand } from "../expand.js";
import { lines } from "../lines.js";
const place = process.argv[2], { houses, sources } = lines(place), T = { ...JSON.parse(fs.readFileSync(`${place}/types.json`)), sources };
process.stdout.write(JSON.stringify(houses.filter((h) => h.path).flatMap((h) => (expand(h, T).grounds?.surfaces || []).map((q) => q.rings[0]))));
