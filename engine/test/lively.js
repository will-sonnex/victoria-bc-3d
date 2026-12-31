// The tile of a place that tests go by: the last one that has houses, trees and a bench
import fs from "node:fs"; import { place as open } from "../place.js";
export const lively = (dir) => open(dir).tiles.findLast((t) => { const D = JSON.parse(fs.readFileSync(`${dir}/tiles/${t}.json`)); return D.trees?.length > 20 && D.things?.some((q) => q.is === "bench") && fs.existsSync(`${dir}/houses/${t}.json`) && fs.readFileSync(`${dir}/houses/${t}.json`, "utf8").split('"id"').length > 20; });
