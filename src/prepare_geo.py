"""One-time helper: extracts the map shapes Headwind needs from Natural Earth (public domain),
via the world-atlas npm package converted to GeoJSON. Output goes to data/seed/geo/ and is committed,
so you don't need to run this again.

    python src/prepare_geo.py path/to/countries-50m.geojson path/to/land-110m.geojson
"""
import json, pathlib, sys
from shapely.geometry import shape, mapping
from shapely.ops import unary_union

OUT = pathlib.Path(__file__).resolve().parents[1] / "data" / "seed" / "geo"
ZONES = ["Pakistan", "Afghanistan", "Iran", "Iraq", "Syria", "Yemen"]
BOX = (-130, -5, 115, 86)        # lon/lat window drawn on the map


def rnd(geom, nd=2):
    return json.loads(json.dumps(mapping(geom)), parse_float=lambda x: round(float(x), nd))


from shapely.geometry import box


def main(countries_path, land_path):
    OUT.mkdir(parents=True, exist_ok=True)
    feats = json.load(open(countries_path))["features"]
    zones = {}
    for f in feats:
        n = f["properties"].get("name")
        if n in ZONES:
            zones[n] = rnd(shape(f["geometry"]).buffer(0).simplify(0.05, preserve_topology=True))
    (OUT / "zones.json").write_text(json.dumps(zones))
    from shapely.geometry import box
    polys = []
    for f in json.load(open(land_path))["features"]:
        g = shape(f["geometry"])
        for part in getattr(g, "geoms", [g]):
            b = part.bounds
            if b[1] < -55:                          # skip Antarctica (wraps the globe; not needed here)
                continue
            from shapely import make_valid
            from shapely.geometry import Polygon
            if b[2] - b[0] > 180:                     # ring jumps across the 180th meridian: make it continuous
                fix = lambda ring: [(x + 360 if x < -150 else x, y) for x, y in ring.coords]
                part = Polygon(fix(part.exterior), [fix(r) for r in part.interiors])
            polys.append(make_valid(part).intersection(box(*BOX)))
    land = unary_union(polys)
    land = land.intersection(box(*BOX)).simplify(0.3, preserve_topology=True)
    # drop thin full-width strips: artefacts of repairing the polygon that crosses the 180th meridian
    from shapely.geometry import MultiPolygon
    parts = [g for g in getattr(land, "geoms", [land]) if not (g.bounds[2] - g.bounds[0] > 200 and g.bounds[3] - g.bounds[1] < 20)]
    land = MultiPolygon(parts)
    (OUT / "land.json").write_text(json.dumps(rnd(land, 1)))
    print("zones:", list(zones), "| land written")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
