#!/bin/sh
# `sh engine/hands/tile.sh PLACE OUT 2_5 1_5 ...`, from the folder above: each tile from description to a file for the player, OUT/TILE/toon.bin. A minute or two for each. PYTHON says which Python.
set -e
place=$1; out=$2; shift 2; py=${PYTHON:-python}; mkdir -p "$out"
plan=""; if [ -f "$place/street.json" ]; then $py -m engine.plan "$place" "$out/street.json"; plan="$out/street.json"; fi
for t in "$@"; do mkdir -p "$out/$t"; $py -m engine.plan "$place" "$t" "$out/$t/ground.json"; node engine/hands/tile.mjs "$place" "$t" "$out/$t/ground.json" "$out/$t/toon.raw" $plan | tail -1; LAB_CACHE="$out/$t" $py -m engine.hands.soft "$out/$t" "$place"; rm -f "$out/$t/toon.raw"; done
