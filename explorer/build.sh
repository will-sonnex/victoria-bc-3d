#!/bin/sh
# `sh explorer/build.sh PLACE[,PLACE ...] CACHE DATA [TILE ...]`, from the folder above: everything the explorer needs of a place, in its order: the materials and the sky (once), the ground, the tiles, their light, and the whole of it from afar. The first PLACE says what's shared. Without a TILE it's all of them.
# What's done already in CACHE and DATA stays, so it can be stopped and goes on. Needs engine/requirements.txt; PYTHON says which Python, JOBS how many at once for the ground (4). `node explorer/serve.mjs DATA` shows it then.
set -eu; places=$1; C=$2; D=$3; shift 3; here=$(dirname "$0"); first=${places%%,*}; O="$C/$(basename "$first")"; mkdir -p "$O/plan" "$D"          # O: what only this place needs, so that one CACHE does for many
P=${PYTHON:-}; if [ -z "$P" ]; then P=python3; [ -x .venv/bin/python ] && P=.venv/bin/python; fi; export C O P LAB_CACHE="$C"; node "$here/open.mjs" fits "$D" "$(node -p 'JSON.parse(fs.readFileSync(process.argv[1])).name' "$first/place.json")"; for p in $(echo "$places" | tr , ' '); do if [ -f "$p/make.py" ]; then $P "$p/make.py"; fi; done; say() { echo "== $1, $(date +%H:%M)"; }
for p in $(echo "$places" | tr , ' '); do for f in "$p"/tiles/*.json; do n=$(basename "$f" .json); echo "$p $n"; done; done | awk '!seen[$2]++' > "$O/all.txt"; if [ $# -gt 0 ]; then printf '%s\n' "$@" > "$O/want.txt"; awk 'NR==FNR{p[$2]=$0;next} $1 in p{print p[$1]}' "$O/all.txt" "$O/want.txt" > "$O/some.txt"; else cp "$O/all.txt" "$O/some.txt"; fi; [ -s "$O/some.txt" ] || { echo "none of these tiles is there"; exit 1; }
n=$(wc -l < "$O/some.txt"); need=$((n * 26 + 3000)); have=$(df -Pm "$C" | awk 'NR==2{print $4}'); [ "$have" -gt "$need" ] || echo "CACHE needs some $((need / 1000)) GB for $n tiles, and only $((have / 1000)) are free there"
say "what's shared"; node "$here/ready.mjs" "$first"; [ -f "$C/stuff.png" ] || $P -m engine.kit.stuff "$C" "$C/stuff.png"; [ -f "$C/sky.npy" ] || $P -m engine.kit.sky "$C" "$C/sky.png"; $P -m engine.tools.kit "$C"
say "the ground"; xargs -P "${JOBS:-4}" -n 2 sh -c '[ "$O/plan/$2.json" -nt "$1/tiles/$2.json" ] || { $P -m engine.plan "$1" "$2" "$O/plan/$2.json.new" > /dev/null && mv "$O/plan/$2.json.new" "$O/plan/$2.json"; }' - < "$O/some.txt"
$P "$here/tint.py" $(echo "$places" | tr , ' ')
say "the tiles"; TILES=$(cut -d' ' -f2 "$O/some.txt" | xargs) node --max-old-space-size=6000 "$here/tiles.mjs" "$places" "$O" "$D"; $P "$here/once.py" "$D" "$C"; $P "$here/map.py" "$places" "$D"
say "what light meets"; node --max-old-space-size=6000 "$here/solid.mjs" "$D" "$O"
say "the light, 15 to 25 s for each tile in a city"
# for each four tiles field.py leaves a file of some 70 MB that nobody needs once they're done: only the newest two stay
for f in "$C"/*.npz "$C/sky.npy"; do n=$(basename "$f"); [ -e "$O/$n" ] || ln "$f" "$O/$n" 2>/dev/null || cp "$f" "$O/$n"; done          # materials and sky are the same for all places: links take no room
$P "$here/field.py" "$D" "$O" & F=$!; trap 'kill $F 2>/dev/null' INT TERM; tidy() { ls -t "$O"/light/bounce.*.npy 2>/dev/null | tail -n +"$1" | while read -r f; do rm -f "$f"; done; }
while kill -0 $F 2>/dev/null; do tidy 3; sleep 5; done; wait $F; tidy 1; node "$here/light.mjs" "$D"
say "all of it from afar"; node engine/distance/write.mjs "$D/once/city.far" "$places"; say "done: node $here/serve.mjs $D"
