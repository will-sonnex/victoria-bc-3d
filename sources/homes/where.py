"""Which place the houses are in: OF=FOLDER in front of clear.py or faults.py, such as OF=places/victoria."""
import glob
import json
import os

TOP = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); OF = os.environ.get("OF")
if not OF: raise SystemExit("which place? Put OF=places/... in front")
LIVE = PLACE = os.path.abspath(OF); NEXT = [PLACE]
PART = 10000000          # what a piece of a cut building adds to its number: more than any number there is


def has(name, empty=None):
    """One of the place's own files, or what there is without it. What types there are comes with the engine, if the place has none of its own."""
    f = f"{PLACE}/{name}.json"
    if name == "types" and not os.path.exists(f): f = f"{TOP}/engine/sorts/types.json"
    return json.load(open(f)) if os.path.exists(f) else {} if empty is None else empty


def files(folder):
    """The files of a folder of the place."""
    return [f for f in sorted(glob.glob(f"{PLACE}/{folder}/*.json")) if os.path.basename(f) != "sources.json"]
