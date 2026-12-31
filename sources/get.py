"""`python sources/get.py CACHE TILE ...` (from the folder above): what a new piece of a place is made of, only from open data that anybody may use, into CACHE, which never goes into git:
map.json      from Overture Maps: streets, paths, buildings, parks, shore and so on, with OpenStreetMap's words for them. In metres of the place
dtm.npy, dsm.npy   the ground, and what stands on it, every metre, by the lidar of Canada (HRDEM)
Of names only those of streets are kept: none of shops or people, and no addresses. PLACE says which place's frame the tiles are in (places/victoria)."""
import concurrent.futures as cf
import json
import os
import sys
import time

import numpy as np
import pyarrow.compute as pc
import pyarrow.parquet as pq
import rasterio
import s3fs
import shapely
import shapely.wkb
from pyproj import Transformer
from rasterio.enums import Resampling
from rasterio.transform import from_origin
from rasterio.vrt import WarpedVRT
from shapely.ops import transform

EARTH = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", os.environ.get("PLACE", "places/victoria"), "place.json")))["earth"]; ORIGIN, CRS = EARTH["zero"], EARTH["crs"]; EDGE = 120                        # the anchor of the place (PLACE: which folder, a new one has its own), and how far to look past the tiles (m)
RELEASE = os.environ.get("RELEASE", "2026-12-16.0")          # Overture deletes old ones: `release/` in its bucket lists what there is
KINDS = {"transportation/segment": ("subtype", "class", "subclass", "road_surface", "width_rules", "road_flags", "level_rules", "names", "connectors", "access_restrictions"), "buildings/building": ("subtype", "class", "height", "num_floors", "roof_shape", "is_underground"),
         "base/land_use": ("subtype", "class", "surface"), "base/land": ("subtype", "class", "surface"), "base/water": ("subtype", "class"), "base/land_cover": ("subtype",), "base/infrastructure": ("subtype", "class")}


def overture(kind, box):
    """Everything of one kind that touches the box (west, north, east, south in metres, z to the south)."""
    back = Transformer.from_crs(CRS, 4326, always_xy=True); on = Transformer.from_crs(4326, CRS, always_xy=True); fs = s3fs.S3FileSystem(anon=True, client_kwargs={"region_name": "us-west-2"})
    lon, lat = zip(*[back.transform(ORIGIN[0] + x, ORIGIN[1] - z) for x in box[::2] for z in box[1::2]]); x0, x1, y0, y1 = min(lon), max(lon), min(lat), max(lat); theme, what = kind.split("/")

    def scan(path):
        f = pq.ParquetFile(fs.open(path, "rb", block_size=1 << 20), pre_buffer=True); m = f.metadata; names = [m.row_group(0).column(i).path_in_schema for i in range(m.num_columns)]; col = {k: names.index(f"bbox.{k}") for k in ("xmin", "xmax", "ymin", "ymax")}; hits = []
        for g in range(m.num_row_groups):
            s = {k: m.row_group(g).column(i).statistics for k, i in col.items()}
            if s["xmin"].min <= x1 and s["xmax"].max >= x0 and s["ymin"].min <= y1 and s["ymax"].max >= y0: hits.append(g)
        if not hits: return []
        t = f.read_row_groups(hits, columns=["id", "geometry", "bbox", *[c for c in KINDS[kind] if c in f.schema_arrow.names]]); b = t["bbox"].combine_chunks(); v = lambda k: pc.struct_field(b, k)
        return t.filter(pc.and_(pc.and_(pc.less_equal(v("xmin"), x1), pc.greater_equal(v("xmax"), x0)), pc.and_(pc.less_equal(v("ymin"), y1), pc.greater_equal(v("ymax"), y0)))).to_pylist()

    files = fs.glob(f"overturemaps-us-west-2/release/{RELEASE}/theme={theme}/type={what}/*.parquet"); out = []; area = shapely.box(*box)
    if not files: raise SystemExit(f"no Overture release {RELEASE} any more: set RELEASE to a newer one")
    with cf.ThreadPoolExecutor(12) as ex:
        for row in (r for l in ex.map(scan, files) for r in l):
            g = shapely.make_valid(transform(lambda x, y: (lambda u, w: (u - ORIGIN[0], ORIGIN[1] - w))(*on.transform(x, y)), shapely.wkb.loads(row["geometry"])))
            if what in ("water", "land", "land_use", "land_cover"): g = g.intersection(area)
            if g.intersects(area): out.append({**{k: v for k, v in row.items() if k in KINDS[kind] and v is not None and k != "names"}, **({"name": row["names"]["primary"]} if row.get("names") and row["names"].get("primary") else {}), "id": row["id"], "shape": shapely.geometry.mapping(shapely.set_precision(g, .01))})
    return sorted(out, key=lambda r: r["id"])


def lidar(out, box, sea):
    """Canada's lidar comes in sheets of 500 km, named by where they are in EPSG:3979. A box on a seam takes from each what it has."""
    on = Transformer.from_crs(CRS, 3979, always_xy=True); at = [on.transform(ORIGIN[0] + x, ORIGIN[1] - z) for x in np.linspace(box[0], box[2], 9) for z in np.linspace(box[1], box[3], 9)]; sheets = sorted({f"{int((x + 3e6) // 5e5)}_{int((y + 1.5e6) // 5e5)}" for x, y in at if np.isfinite([x, y]).all()}); w, h = box[2] - box[0], box[3] - box[1]
    land = ~shapely.contains_xy(sea, *np.meshgrid(np.arange(w) + box[0] + .5, np.arange(h) + box[1] + .5)) if not sea.is_empty else np.ones((h, w), bool)
    for k in ("dtm", "dsm"):
        a = np.full((h, w), -32767, "f4")
        for n in sheets:
            try:
                with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_HTTP_MULTIRANGE="YES"), rasterio.open(f"https://canelevation-dem.s3.ca-central-1.amazonaws.com/hrdem-mosaic-1m/{n}-mosaic-1m-{k}.tif") as s:
                    with WarpedVRT(s, crs=CRS, transform=from_origin(ORIGIN[0] + box[0], ORIGIN[1] - box[1], 1, 1), width=w, height=h, resampling=Resampling.bilinear, nodata=-32767) as v: b = v.read(1)
                a = np.where(a < -100, b, a)
            except rasterio.errors.RasterioIOError as e: print(f"WARNING: no sheet {n} of the lidar ({str(e)[:90]})", flush=True)
        none = float((a < -100)[land].mean()) if land.any() else 0
        if none > .97: raise SystemExit(f"Canada's lidar has no heights here (sheet {', '.join(sheets) or 'none'}). Outside Canada, or where nobody has flown yet, put pictures of heights of your own in its place: sources/README.md")
        if none > .2: print(f"WARNING: the lidar has nothing for {none:.0%} of the land here: it's flat there, and houses have guessed heights", flush=True)
        np.save(f"{out}/{k}.npy", a.astype("f4")); print(k, a.shape, "sheet", *sheets, f"{(a < -100).mean():.0%} nothing, up to {a.max():.0f} m", flush=True)


if __name__ == "__main__":
    out, *tiles = sys.argv[1:]; P = json.load(open(f"{os.environ.get('PLACE', 'places/victoria')}/place.json")); T, (X, Z) = P["tile size"], P["tile 0 0"]; at = [tuple(map(int, t.split("_"))) for t in tiles]; os.makedirs(out, exist_ok=True); began = time.time()
    box = [X + min(i for i, _ in at) * T - EDGE, Z + min(k for _, k in at) * T - EDGE, X + max(i for i, _ in at) * T + T + EDGE, Z + max(k for _, k in at) * T + T + EDGE]; got = {}
    for k in KINDS: got[k.split("/")[1]] = l = overture(k, box); print(k, len(l), f"{time.time() - began:.0f} s", flush=True)
    json.dump({"box": box, "tiles": tiles, "release": RELEASE, **got}, open(f"{out}/map.json", "w")); lidar(out, box, shapely.union_all([shapely.geometry.shape(r["shape"]).buffer(0) for r in got["water"] if r.get("subtype") == "ocean"]))
