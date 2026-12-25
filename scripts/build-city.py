#!/usr/bin/env python3
"""Turn raw OpenStreetMap JSON (Overpass, `out tags geom`) into src/assets/city.bin.

    python3 scripts/build-city.py <folder with buildings.json parts.json roads.json near.json park.json>

Data (c) OpenStreetMap contributors, ODbL 1.0. Area: 51.488,-0.128,51.527,-0.058,
plus near.json (all three kinds) for 51.4915,-0.0605,51.5005,-0.0505, and
park.json (trees) for 51.4900,-0.0630,51.5010,-0.0480.

Scene frame: 1 unit = 8 m, origin in Bermondsey, -z points to bearing -79 deg.
city.bin is little-endian int16. Plan values are 1/4 m, heights 1/10 m.
  [buildings, roads, trees], then the three lists in that order
  building: n, base, kind, apex, then n * (x, z, top)     kind 0 plain 1 pyramid 2 dome
  road:     n, halfWidth, then n * (x, z)
  tree:     x, z
Every road is mapped except LANES: two drawn service lanes that tie the block
to the real streets round it, in place of one mapped estate road.
Buildings over the excavation are left out; the shader cuts the roads at its edge.
"""
import json, math, re, struct, sys
from pathlib import Path

LAT, LON, BEARING, UNIT = 51.4950, -0.0590, math.radians(-79), 8.0
MX, MY = 111320 * math.cos(math.radians(LAT)), 111250
BLOCK = (-5.2 * UNIT, 7.5 * UNIT, -3.2 * UNIT, 3.2 * UNIT)       # keep in step with BLOCK in network.ts
SHIFT = -1.6 * UNIT                                               # sets the block beside the main road, not under it
src = Path(sys.argv[1])
near = json.load(open(src / 'near.json'))['elements']
KEY = {'buildings.json': 'building', 'parts.json': 'building:part', 'roads.json': 'highway'}
def load(n):
    seen = {}
    for e in json.load(open(src / n))['elements'] + near:
        if KEY[n] in e.get('tags', {}): seen[(e['type'], e['id'])] = e
    return list(seen.values())
def on_block(p): return BLOCK[0] < p[0] < BLOCK[1] and BLOCK[2] < p[1] < BLOCK[3]
def dug(p, m): return p[0] < BLOCK[1] + m and p[1] > BLOCK[2] - m    # the open excavation, as in Ground.tsx

def scene(p):
    e, n = (p['lon'] - LON) * MX, (p['lat'] - LAT) * MY
    return e * math.cos(BEARING) - n * math.sin(BEARING) + SHIFT, -(e * math.sin(BEARING) + n * math.cos(BEARING))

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

out, stats = [], dict(measured=0, estimated=0, parts=0)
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
    if h <= base or not wanted(cx, cz, h, a) or any(dug(p, 3) for p in r): return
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
    out.append(rec)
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
roads = []
LANES = [
    [(-5.4, 2.85), (7.5, 2.85), (8.6, 2.6), (9.6, 1.7), (10.5, 0.8), (11.6, 0.1), (13.2, -0.6)],
    [(3.24, 2.85), (3.24, -4.6), (3.5, -6.6), (4.4, -9.0)],
]
for lane in LANES:
    roads.append([len(lane), 9] + [round(v * UNIT * 4) for p in lane for v in p])
def replaced(p): return -1.95 * UNIT < p[0] < 12.8 * UNIT and -3.15 * UNIT < p[1] < 4.5 * UNIT and p[0] + p[1] * 0.62 > -3.2 * UNIT
for e in load('roads.json'):
    run = []
    def flush():
        if len(run) > 1:
            if len(run) < 3 and math.dist(run[0], run[-1]) < 8 and on_block(run[0]): # stub of a replaced road
                run.clear(); return
            rec = [len(run), round(WIDTH[e['tags']['highway']] * 4)]
            for p in run: rec += [round(p[0] * 4), round(p[1] * 4)]
            roads.append(rec)
        run.clear()
    if 'tunnel' in e['tags']: continue
    pts = [scene(p) for p in e['geometry']]
    fine = []
    for a, b in zip(pts, pts[1:]):                                     # short steps, so the cut edge is clean
        n = max(1, int(math.dist(a, b) // (4 if min(math.hypot(*a), math.hypot(*b)) < 120 else 1e9)))
        fine += [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(n)]
    for p in fine + pts[-1:]:
        if math.hypot(*p) < 1300 and not (e['tags']['highway'] in ('residential', 'unclassified') and replaced(p)): run.append(p)
        else: flush()
    flush()

trees = []
for e in json.load(open(src / 'park.json'))['elements']:
    if e['type'] == 'node' and e.get('tags', {}).get('natural') == 'tree':
        p = scene(e)
        if math.hypot(*p) < 300 and not dug(p, 2): trees.append([round(p[0] * 4), round(p[1] * 4)])

# Nearest first: hidden walls are then skipped by the depth test instead of being shaded.
out.sort(key=lambda r: min(math.hypot(r[i], r[i + 1]) for i in range(4, len(r), 3)))
flat = [len(out), len(roads), len(trees)] + [v for l in (out, roads, trees) for r in l for v in r]
data = struct.pack(f'<{len(flat)}h', *flat)
(Path(__file__).parent.parent / 'src/assets/city.bin').write_bytes(data)
print(len(out), 'buildings', stats, len(roads), 'roads', len(trees), 'trees', len(data) // 1024, 'KB', sum(r[0] for r in out), 'vertices')
