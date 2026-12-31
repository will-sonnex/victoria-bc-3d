"""`python engine/tools/sheet.py CAMERAS.json PICTURES OUT.jpg TILE`: the pictures look.mjs took, on one sheet, each with its name."""
import json
import sys

from PIL import Image, ImageDraw, ImageFont

cams, folder, out, name = sys.argv[1:5]; K = list(json.load(open(cams))); w, h = 800, 556; W = Image.new("RGB", (w * 2, (h + 26) * ((len(K) + 1) // 2)), "white"); D = ImageDraw.Draw(W); f = ImageFont.load_default(18)
for i, k in enumerate(K): x, y = i % 2 * w, i // 2 * (h + 26); W.paste(Image.open(f"{folder}/{k.replace(' ', '-', 1)}.png").convert("RGB").crop((0, 0, 1640, 1140)).resize((w, h)), (x, y + 26)); D.text((x + 6, y + 3), f"{name}: {k}", fill="black", font=f)
W.save(out, quality=80)
