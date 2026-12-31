// Which Python here has numpy and shapely: PYTHON, if it's said, or .venv, or the usual ones. null: none
import path from "node:path"; import { spawnSync } from "node:child_process"; import { fileURLToPath } from "node:url";
export const TOP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const python = () => [process.env.PYTHON, `${TOP}/.venv/bin/python`, `${TOP}/.venv/Scripts/python.exe`, "python3", "python"].filter(Boolean).find((p) => spawnSync(p, ["-c", "import numpy, shapely"]).status === 0) || null;
export const NONE = "no Python here has numpy and shapely. Do this once:\n  python3 -m venv .venv\n  .venv/bin/pip install -r engine/requirements-small.txt";
