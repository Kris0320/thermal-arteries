#!/usr/bin/env python3
"""Turn raw OpenStreetMap JSON (Overpass, `out tags geom`) into src/assets/city.bin.

    python3 scripts/build-city.py <folder with buildings.json parts.json roads.json near.json park.json>

Data (c) OpenStreetMap contributors, ODbL 1.0. Area: 51.488,-0.128,51.527,-0.058,
plus near.json (all three kinds) for 51.4915,-0.0605,51.5005,-0.0505, and
park.json (parks, pitches, water, trees, footpaths) for 51.4900,-0.0630,51.5010,-0.0480.

Scene frame: 1 unit = 8 m, origin in Bermondsey, -z points to bearing -79 deg.
city.bin is little-endian int16. Plan values are 1/4 m, heights 1/10 m.
  [buildings, roads, glass buildings, glass roads, areas, trees], then the lists in that order
  building: n, base, kind, apex, then n * (x, z, top)     kind 0 plain 1 pyramid 2 dome
  road:     n, halfWidth, then n * (x, z)
  area:     n, kind, then n * (x, z)                      kind 0 park 1 pitch 2 water
  tree:     x, z
"Glass" things stand over the open cutting or in front of it, and are drawn see-through.
"""
import json, math, re, struct, sys
from pathlib import Path

LAT, LON, BEARING, UNIT = 51.4950, -0.0590, math.radians(-79), 8.0
MX, MY = 111320 * math.cos(math.radians(LAT)), 111250
CUT_X, CUT_Z, FRONT_Z = 3.25 * UNIT, -2.75 * UNIT, 5.0 * UNIT   # keep in step with PIT in network.ts
PLOT = (3.25 * UNIT, 8.2 * UNIT, -2.75 * UNIT, 3.0 * UNIT)       # the fictional estate stands here
src = Path(sys.argv[1])
near = json.load(open(src / 'near.json'))['elements']
KEY = {'buildings.json': 'building', 'parts.json': 'building:part', 'roads.json': 'highway'}
def load(n):
    seen = {}
    for e in json.load(open(src / n))['elements'] + near:
        if KEY[n] in e.get('tags', {}): seen[(e['type'], e['id'])] = e
    return list(seen.values())
NEAR_R = 400     # how far the see-through city reaches; it fades out before this
FARMS = [(-1.5 * UNIT, -1.9 * UNIT), (0, 0), (1.5 * UNIT, 1.9 * UNIT)]
def glassy(p): return (p[0] < CUT_X and p[1] > CUT_Z) or p[1] > FRONT_Z

def scene(p):
    e, n = (p['lon'] - LON) * MX, (p['lat'] - LAT) * MY
    return e * math.cos(BEARING) - n * math.sin(BEARING), -(e * math.sin(BEARING) + n * math.cos(BEARING))

def number(v):
    m = re.match(r'\s*(\d+(?:\.\d+)?)', str(v or ''))
    return float(m[1]) if m else None

def rings(e):
    if e['type'] == 'way':
        yield e.get('geometry') or []
        return
    # join a relation's outer ways end to end
    segs = [m['geometry'] for m in e.get('members', []) if m.get('role') == 'outer' and m.get('geometry')]
    while segs:
        ring = segs.pop(0)
        while ring[0] != ring[-1]:
            for i, s in enumerate(segs):
                if s[0] == ring[-1]: ring = ring + s[1:]; segs.pop(i); break
                if s[-1] == ring[-1]: ring = ring + s[::-1][1:]; segs.pop(i); break
            else: break
        yield ring

def simplify(r, tol):
    out = []
    for i, p in enumerate(r):
        a = out[-1] if out else r[-1]; b = r[(i + 1) % len(r)]
        l = math.hypot(b[0] - a[0], b[1] - a[1]) or 1e-9
        if abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / l > tol: out.append(p)
    return out

area = lambda r: sum(r[i - 1][0] * r[i][1] - r[i][0] * r[i - 1][1] for i in range(len(r))) / 2

def inside(p, r):
    c = False
    for i in range(len(r)):
        a, b = r[i - 1], r[i]
        if (a[1] > p[1]) != (b[1] > p[1]) and p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]: c = not c
    return c

def wanted(cx, cz, h, a):
    d = math.hypot(cx, cz)
    off = math.degrees(math.atan2(cx, -cz)) - 33
    if d > 180 and abs(off) > 62: return False         # never enters the allowed orbit
    if d < 700: return a > 12
    if d < 1500: return h > 11 and a > 60
    return h > 26 and a > 40

def shape(e, part):
    t = e.get('tags', {})
    h = number(t.get('height'))
    lv = number(t.get('building:levels'))
    known = h is not None or lv is not None
    if h is None and lv is not None: h = lv * 3.2 + 1.5
    base = number(t.get('min_height'))
    if base is None: base = (number(t.get('building:min_level')) or 0) * 3.2
    return t, h, base, number(t.get('roof:height')) or 0, known

out, glass, stats = [], [], dict(measured=0, estimated=0, parts=0)
parts = []
for e in load('parts.json'):
    if 'building' in e['tags']: continue                # an outline that also carries the part tag
    for g in rings(e):
        r = [scene(p) for p in g[:-1]]
        if len(r) > 2: parts.append((e, r))
grid = {}
for e, r in parts:
    c = (sum(p[0] for p in r) / len(r), sum(p[1] for p in r) / len(r))
    grid.setdefault((int(c[0] // 100), int(c[1] // 100)), []).append((c, abs(area(r))))

def emit(e, r, part):
    t, h, base, rh, known = shape(e, part)
    a = abs(area(r))
    cx, cz = sum(p[0] for p in r) / len(r), sum(p[1] for p in r) / len(r)
    if h is None:
        if part: return
        kind = t.get('building')
        h = 3 if a < 30 else 9.5 if kind in ('house', 'terrace', 'residential', 'yes') and a < 250 else 13
    see_through = any(glassy(p) for p in r)
    if h <= base or not (math.hypot(cx, cz) < NEAR_R and a > 25 if see_through else wanted(cx, cz, h, a)): return
    if see_through and any(inside(f, r) or min(math.dist(f, p) for p in r) < 10 for f in FARMS): return
    if any(PLOT[0] <= p[0] <= PLOT[1] and PLOT[2] <= p[1] <= PLOT[3] for p in r): return
    r = simplify(r, 0.25 if math.hypot(cx, cz) < 500 or part else 1.0)
    if len(r) < 3 or len(r) > 200: return
    if area(r) < 0: r = r[::-1]
    form, rh, kind, tops = t.get('roof:shape'), min(rh, h - base), 0, [h] * len(r)
    if form == 'skillion' and rh and number(t.get('roof:direction')) is not None:
        b = math.radians(number(t['roof:direction'])) - BEARING          # direction the roof falls towards
        s = [p[0] * math.sin(b) - p[1] * math.cos(b) for p in r]
        lo, hi = min(s), max(s)
        tops = [h - rh * (v - lo) / ((hi - lo) or 1) for v in s]
    elif form in ('pyramidal', 'cone') and rh: kind, tops = 1, [h - rh] * len(r)
    elif form == 'dome' and rh: kind, tops = 2, [h - rh] * len(r)
    elif rh: tops = [h - rh / 2] * len(r)
    rec = [len(r), round(base * 10), kind, round(h * 10)]
    for p, y in zip(r, tops): rec += [round(p[0] * 4), round(p[1] * 4), round(y * 10)]
    (glass if see_through else out).append(rec)
    stats['parts' if part else 'measured' if known else 'estimated'] += 1

for e in load('buildings.json'):
    for g in rings(e):
        r = [scene(p) for p in g[:-1]]
        if len(r) < 3: continue
        # Where mappers modelled the parts, the parts replace the outline.
        xs, zs = [p[0] for p in r], [p[1] for p in r]
        cover = sum(a for i in range(int(min(xs) // 100), int(max(xs) // 100) + 1)
                    for j in range(int(min(zs) // 100), int(max(zs) // 100) + 1)
                    for c, a in grid.get((i, j), []) if inside(c, r))
        if cover > 0.6 * abs(area(r)): continue
        emit(e, r, False)
for e, r in parts: emit(e, r, True)

WIDTH = dict(trunk=7, primary=7, secondary=6, tertiary=5, unclassified=4, residential=3.5)
roads, glass_roads = [], []
for e in load('roads.json'):
    run, state = [], None
    def flush():
        if len(run) > 1:
            rec = [len(run), round(WIDTH[e['tags']['highway']] * 4)]
            for p in run: rec += [round(p[0] * 4), round(p[1] * 4)]
            (glass_roads if state == 'glass' else roads).append(rec)
        run.clear()
    if 'tunnel' in e['tags']: continue
    pts = [scene(p) for p in e['geometry']]
    fine = []
    for a, b in zip(pts, pts[1:]):                                     # short steps, so the cut edge is clean
        n = max(1, int(math.dist(a, b) // (4 if min(math.hypot(*a), math.hypot(*b)) < 120 else 1e9)))
        fine += [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(n)]
    for p in fine + pts[-1:]:
        d = math.hypot(*p)
        if PLOT[0] < p[0] < PLOT[1] and PLOT[2] < p[1] < PLOT[3]: now = None
        elif glassy(p): now = 'glass' if d < NEAR_R else None
        elif (p[0] < CUT_X + 3 and p[1] > CUT_Z - 3) or p[1] > FRONT_Z - 3: now = None
        else: now = 'solid' if d < 1300 else None
        if now != state: flush(); state = now
        if now: run.append(p)
    flush()

areas, trees = [], []
green = json.load(open(src / 'park.json'))['elements']
def plot(p, m=0): return PLOT[0] - m < p[0] < PLOT[1] + m and PLOT[2] - m < p[1] < PLOT[3] + m
for e in green:
    t = e.get('tags', {})
    if e['type'] == 'node':
        p = scene(e)
        if math.hypot(*p) < NEAR_R and not plot(p, 3) and min(math.dist(f, p) for f in FARMS) > 11:
            trees.append([round(p[0] * 4), round(p[1] * 4)])
        continue
    kind = 2 if t.get('natural') == 'water' else {'park': 0, 'pitch': 1}.get(t.get('leisure'))
    if kind is not None:
        for g in rings(e):
            r = simplify([scene(p) for p in g[:-1]], 0.5)
            if 3 <= len(r) <= 400 and min(math.hypot(*p) for p in r) < NEAR_R and max(math.hypot(*p) for p in r) < 4000:
                areas.append([len(r), kind] + [round(v * 4) for p in r for v in p])
    elif t.get('highway') in ('footway', 'path', 'pedestrian', 'cycleway') and t.get('footway') not in ('sidewalk', 'crossing') and 'tunnel' not in t:
        run = []
        for p in [scene(q) for q in e['geometry']] + [None]:
            if p and math.hypot(*p) < NEAR_R and glassy(p): run.append(p); continue
            if len(run) > 1: glass_roads.append([len(run), 5] + [round(v * 4) for q in run for v in q])
            run = []
areas.sort(key=lambda r: r[1])

# Nearest first: hidden walls are then skipped by the depth test instead of being shaded.
out.sort(key=lambda r: min(math.hypot(r[i], r[i + 1]) for i in range(4, len(r), 3)))
flat = [len(out), len(roads), len(glass), len(glass_roads), len(areas), len(trees)] + [v for l in (out, roads, glass, glass_roads, areas, trees) for r in l for v in r]
data = struct.pack(f'<{len(flat)}h', *flat)
(Path(__file__).parent.parent / 'src/assets/city.bin').write_bytes(data)
print(len(out), 'buildings', len(glass), 'glass', stats, len(roads), 'roads', len(glass_roads), 'glass roads', len(areas), 'areas', len(trees), 'trees', len(data) // 1024, 'KB', sum(r[0] for r in out), 'vertices')
