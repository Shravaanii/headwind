"""The invisible wall in the sky: how airspace closures stretch flights from India.

    python src/airspace.py     # writes data/clean/airspace_routes.json

For each route and each scenario, finds the SHORTEST path that stays out of the avoided areas
(a visibility graph over the corners of the avoided areas + Dijkstra, distances on a sphere).

Scenarios
  open     : before Apr 2025. Avoids only long-running conflict zones (Afghanistan, Syria, Yemen) and
             the high-terrain zone (Himalaya / Tibet / Karakoram), which long-haul twin-engine jets avoid.
  pakistan : + Pakistan's airspace and the nearby sea area it controls (closed to Indian airlines since Apr 2025).
  pak_iran : + Iran and Iraq (Indian airlines stopped using Iranian airspace in early 2026; many airlines avoid Iraq).

This is a geometric model: real routes follow airways and other restrictions, so real detours are usually
somewhat longer. Results are compared with figures airlines have reported (see the site).
"""
import heapq, json, math, pathlib
from shapely.geometry import shape, Polygon, LineString, Point, MultiPolygon
from shapely.ops import unary_union
from shapely.prepared import prep

ROOT = pathlib.Path(__file__).resolve().parents[1]
GEO = ROOT / "data" / "seed" / "geo"
OUT = ROOT / "data" / "clean" / "airspace_routes.json"
R_KM = 6371.0

AIRPORTS = {   # IATA: (lat, lon, city)
    "DEL": (28.556, 77.100, "Delhi"), "BOM": (19.089, 72.868, "Mumbai"), "AMD": (23.077, 72.635, "Ahmedabad"),
    "ATQ": (31.709, 74.797, "Amritsar"), "BLR": (13.199, 77.706, "Bengaluru"),
    "LHR": (51.470, -0.454, "London"), "BHX": (52.454, -1.748, "Birmingham"), "CDG": (49.010, 2.548, "Paris"),
    "FRA": (50.038, 8.562, "Frankfurt"), "AMS": (52.310, 4.768, "Amsterdam"), "VIE": (48.110, 16.570, "Vienna"),
    "CPH": (55.618, 12.656, "Copenhagen"), "MXP": (45.630, 8.723, "Milan"), "IST": (41.275, 28.752, "Istanbul"),
    "JFK": (40.641, -73.778, "New York"), "EWR": (40.690, -74.174, "Newark"), "ORD": (41.974, -87.907, "Chicago"),
    "IAD": (38.953, -77.456, "Washington"), "YYZ": (43.677, -79.624, "Toronto"),
    "ALA": (43.352, 77.040, "Almaty"), "TAS": (41.258, 69.281, "Tashkent"), "GYD": (40.467, 50.047, "Baku"),
    "DXB": (25.253, 55.366, "Dubai"), "DOH": (25.273, 51.608, "Doha"), "JED": (21.680, 39.157, "Jeddah"),
}
# route: (origin, destination, typical aircraft)
ROUTES = [
    ("DEL", "LHR", "B787-9"), ("DEL", "BHX", "B787-8"), ("DEL", "CDG", "B787-8"), ("DEL", "FRA", "B787-8"),
    ("DEL", "AMS", "B787-8"), ("DEL", "VIE", "B787-8"), ("DEL", "CPH", "B787-8"), ("DEL", "MXP", "B787-8"),
    ("DEL", "JFK", "B777-300ER"), ("DEL", "EWR", "B777-300ER"), ("DEL", "ORD", "B777-300ER"),
    ("DEL", "IAD", "B787-8"), ("DEL", "YYZ", "B777-300ER"),
    ("BOM", "LHR", "B777-300ER"), ("BOM", "FRA", "B787-8"), ("BOM", "JFK", "B777-300ER"),
    ("ATQ", "BHX", "B787-8"), ("AMD", "LHR", "B787-8"),
    ("DEL", "IST", "A321neo"), ("DEL", "ALA", "A321neo"), ("DEL", "TAS", "A321neo"), ("DEL", "GYD", "A321neo"),
    ("DEL", "DXB", "A320neo"), ("DEL", "DOH", "A320neo"), ("DEL", "JED", "A320neo"),
    ("BLR", "LHR", "B787-9"),
]
# approximate cruise fuel burn (tonnes per hour), typical seats, approximate range (km)
AIRCRAFT = {
    "A320neo": {"burn": 2.4, "seats": 186, "range": 6300},
    "A321neo": {"burn": 2.7, "seats": 222, "range": 7400},
    "B787-8": {"burn": 5.0, "seats": 256, "range": 13500},
    "B787-9": {"burn": 5.6, "seats": 299, "range": 14000},
    "B777-300ER": {"burn": 7.5, "seats": 342, "range": 13600},
}
# approximate zones not taken from country shapes (lon, lat)
SEA_BAND = Polygon([(61.6, 25.3), (66.6, 25.6), (68.4, 24.0), (68.4, 22.0), (61.6, 22.0)])  # sea area near Pakistan's coast
TERRAIN = Polygon([(73.0, 35.5), (77.5, 32.5), (81.0, 30.2), (88.0, 28.4), (100.0, 28.4), (100.0, 40.0), (73.0, 40.0)])
# The model covers the WESTBOUND routes Indian airlines use to Europe and North America (via the Atlantic);
# eastbound routings over China and the Pacific are outside its scope, so that side is closed off.
EAST = Polygon([(96.0, -10.0), (180.0, -10.0), (180.0, 89.0), (96.0, 89.0)])
SCENARIOS = {
    "open": ["Afghanistan", "Syria", "Yemen", "TERRAIN", "EAST"],
    "pakistan": ["Afghanistan", "Syria", "Yemen", "TERRAIN", "EAST", "Pakistan", "SEA_BAND"],
    "pak_iran": ["Afghanistan", "Syria", "Yemen", "TERRAIN", "EAST", "Pakistan", "SEA_BAND", "Iran", "Iraq"],
}
SPEED_KMH = 840          # average block speed used to turn extra distance into extra time
CO2_PER_T_FUEL = 3.16    # ICAO: tonnes of CO2 per tonne of jet fuel burned


def hav(a, b):
    (la1, lo1), (la2, lo2) = map(lambda p: (math.radians(p[0]), math.radians(p[1])), (a, b))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 2 * R_KM * math.asin(math.sqrt(h))


def gc_points(a, b, step_km=60):
    """Points along the great circle from a to b, as (lon, lat)."""
    la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    d = hav(a, b) / R_KM
    n = max(2, int(d * R_KM / step_km))
    pts = []
    for i in range(n + 1):
        f = i / n
        if d == 0:
            return [(a[1], a[0])]
        A = math.sin((1 - f) * d) / math.sin(d)
        B = math.sin(f * d) / math.sin(d)
        x = A * math.cos(la1) * math.cos(lo1) + B * math.cos(la2) * math.cos(lo2)
        y = A * math.cos(la1) * math.sin(lo1) + B * math.cos(la2) * math.sin(lo2)
        z = A * math.sin(la1) + B * math.sin(la2)
        pts.append((math.degrees(math.atan2(y, x)), math.degrees(math.atan2(z, math.hypot(x, y)))))
    return pts


def load_zones():
    raw = json.loads((GEO / "zones.json").read_text())
    z = {k: shape(v) for k, v in raw.items()}
    z["SEA_BAND"] = SEA_BAND
    z["TERRAIN"] = TERRAIN
    z["EAST"] = EAST
    return z


def shortest(o, d, avoid):
    """Visibility graph + Dijkstra. Nodes: origin, destination, corners of the (buffered) avoided area."""
    block = prep(avoid.buffer(-0.02))
    corners = avoid.buffer(0.35, join_style="mitre").simplify(0.2)
    geoms = corners.geoms if isinstance(corners, MultiPolygon) else [corners]
    nodes = [o, d] + [(lat, lon) for g in geoms for (lon, lat) in list(g.exterior.coords)[:-1]]

    def clear(a, b):
        return not block.intersects(LineString(gc_points(a, b, 80)))

    dist = {0: 0.0}
    prev = {}
    pq = [(0.0, 0)]
    seen = set()
    while pq:
        du, u = heapq.heappop(pq)
        if u in seen:
            continue
        seen.add(u)
        if u == 1:
            break
        for v in range(len(nodes)):
            if v in seen or v == u:
                continue
            w = hav(nodes[u], nodes[v])
            if du + w >= dist.get(v, 1e18):
                continue
            if clear(nodes[u], nodes[v]):
                dist[v] = du + w
                prev[v] = u
                heapq.heappush(pq, (dist[v], v))
    if 1 not in dist:
        return None, None
    path, k = [1], 1
    while k != 0:
        k = prev[k]
        path.append(k)
    pts = [nodes[i] for i in reversed(path)]
    line = []
    for a, b in zip(pts, pts[1:]):
        seg = gc_points(a, b, 150)
        line += seg if not line else seg[1:]
    return dist[1], [[round(x, 2), round(y, 2)] for x, y in line]


def main():
    zones = load_zones()
    avoid = {s: unary_union([zones[n] for n in names]) for s, names in SCENARIOS.items()}
    out = []
    for o, d, ac in ROUTES:
        a, b = AIRPORTS[o][:2], AIRPORTS[d][:2]
        rec = {"from": o, "to": d, "from_city": AIRPORTS[o][2], "to_city": AIRPORTS[d][2], "aircraft": ac,
               "great_circle_km": round(hav(a, b))}
        for s in SCENARIOS:
            km, line = shortest(a, b, avoid[s])
            rec[s] = {"km": round(km) if km else None, "line": line}
        out.append(rec)
        print(f"{o}-{d}: open {rec['open']['km']} | pakistan {rec['pakistan']['km']} | pak_iran {rec['pak_iran']['km']} km")
    zones_out = {}
    for n, g in zones.items():
        if n == "EAST":
            continue
        gs = g.geoms if isinstance(g, MultiPolygon) else [g]
        zones_out[n] = [[[round(x, 2), round(y, 2)] for x, y in p.exterior.coords] for p in gs]
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({"routes": out, "aircraft": AIRCRAFT, "scenarios": SCENARIOS, "zones": zones_out,
                               "speed_kmh": SPEED_KMH, "co2_per_t": CO2_PER_T_FUEL,
                               "airports": {k: [v[0], v[1], v[2]] for k, v in AIRPORTS.items()}}))
    print(f"wrote {OUT}")


if __name__ == "__main__":
    main()
