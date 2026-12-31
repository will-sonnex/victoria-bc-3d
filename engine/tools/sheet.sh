#!/bin/sh
# `sh engine/tools/sheet.sh RECIPES CAMERAS_DIR OUT I_K ...`: a sheet of pictures for each tile, OUT/I_K.jpg, from its recipe. CAMERAS_DIR/I_K.json says from where.
r=$1; c=$2; out=$3; shift 3; mkdir -p "$out"; export r c out PY=${PYTHON:-python}
printf '%s\n' "$@" | xargs -P "${JOBS:-2}" -I{} sh -c 'd="$out/.{}"; { node --max-old-space-size=4000 engine/tools/cooked.mjs "$r/{}.recipe.gz" {} "$d" && { node engine/hands/look.mjs "$d" "$c/{}.json" "$d/p" || true; } && $PY engine/tools/sheet.py "$c/{}.json" "$d/p" "$out/{}.jpg" {}; } > "$out/{}.log" 2>&1 && echo "{}" || echo "FAILED {}: $(tail -1 "$out/{}.log" | cut -c1-160)"; rm -rf "$d"'
