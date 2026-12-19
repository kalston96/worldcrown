# Build data/map.json from Natural Earth (public domain):
#   python3 tools/mkmap.py NE_DIR > data/map.json
# NE_DIR holds ne_10m_admin_1_states_provinces.geojson, ne_50m_admin_0_countries.geojson
# and ne_10m_populated_places_simple.geojson (from github.com/nvkelso/natural-earth-vector).
# Every real country is a nation; its pieces are its real states and provinces. Pieces smaller
# than MIN_KM2 are merged into a neighbour in the same country so everything stays tappable.
import json, math, sys, os
from collections import defaultdict
from shapely.geometry import shape, box, Point, Polygon, MultiPolygon
from shapely.ops import unary_union
from shapely.strtree import STRtree
sys.path.insert(0, os.path.dirname(__file__))
from assets import OIL, ORE, FARM

MIN_KM2 = 10000      # smallest piece kept on its own
MIN_NATION_KM2 = 2000  # smaller countries are folded into a neighbour
D = sys.argv[1]
def log(*a): print(*a, file=sys.stderr)
def km2(g): return g.area * math.cos(math.radians(g.representative_point().y)) * 12364

adm1 = json.load(open(os.path.join(D, 'ne_10m_admin_1_states_provinces.geojson')))['features']
adm0 = {f['properties']['ADM0_A3']: f['properties'] for f in json.load(open(os.path.join(D, 'ne_50m_admin_0_countries.geojson')))['features']}
places = [f['properties'] for f in json.load(open(os.path.join(D, 'ne_10m_populated_places_simple.geojson')))['features']]

import pickle
CACHE = os.path.join(D, 'pieces.pkl')
if os.path.exists(CACHE) and os.path.getmtime(CACHE) > os.path.getmtime(__file__) - 1e9 and '--fresh' not in sys.argv:
    pieces = pickle.load(open(CACHE, 'rb'))
    byc = defaultdict(list)
    for p in pieces: byc[p['c']].append(p)
else:
    units = []
    for f in adm1:
        p = f['properties']
        if p['adm0_a3'] == 'ATA': continue
        g = shape(f['geometry'])
        if not g.is_valid: g = g.buffer(0)
        g = g.simplify(0.01)
        if g.is_empty: continue
        nm = p.get('name_en') or p.get('name') or p.get('woe_name') or '?'
        units.append(dict(c=p['adm0_a3'], n=nm, reg=p.get('region') or '', g=g, km=km2(g)))
    log('units', len(units))

    # fold micro-countries into the neighbour they touch (or drop remote specks)
    area_c = defaultdict(float)
    for u in units: area_c[u['c']] += u['km']
    tree = STRtree([u['g'] for u in units])
    for u in units:
        if area_c[u['c']] >= MIN_NATION_KM2: continue
        best = None
        for j in tree.query(u['g'].buffer(0.3)):
            v = units[j]
            if area_c[v['c']] >= MIN_NATION_KM2:
                d = u['g'].distance(v['g'])
                if best is None or d < best[0]: best = (d, v)
        if best and best[0] < 0.3: u['fold'] = best[1]['c']
        else: u['drop'] = True
    units = [u for u in units if not u.get('drop')]
    for u in units:
        if 'fold' in u: u['c'] = u['fold']

    # merge small pieces inside each country
    pieces = []
    byc = defaultdict(list)
    for u in units: byc[u['c']].append(u)
    for c, us in byc.items():
        ps = [dict(c=c, n=u['n'], reg=u['reg'], g=u['g'], km=u['km'], big=u['km']) for u in us]
        while len(ps) > 1:
            ps.sort(key=lambda p: p['km'])
            small = ps[0]
            if small['km'] >= MIN_KM2: break
            others = ps[1:]
            cand = [(p['g'].distance(small['g']), 0 if p['reg'] == small['reg'] else 1, p['km'], i) for i, p in enumerate(others)]
            touching = [x for x in cand if x[0] < 0.02]
            pick = min(touching, key=lambda x: (x[1], x[2])) if touching else min(cand)
            t = others[pick[3]]
            t['g'] = unary_union([t['g'], small['g']])
            if small['big'] > t['big']: t['n'], t['big'] = small['n'], small['big']
            t['km'] += small['km']
            ps = others
        pieces += ps
    pickle.dump(pieces, open(CACHE, 'wb'))
# odd map entries: fold disputed specks into a country, drop remote far-south and Pacific specks
FOLD = {'KAS': 'IND', 'KAB': 'KAZ', 'CYN': 'CYP'}
DROP = {'ATF', 'SGS', 'PYF'}
pieces = [p for p in pieces if p['c'] not in DROP]
for p in pieces: p['c'] = FOLD.get(p['c'], p['c'])
byc = defaultdict(list)
for p in pieces: byc[p['c']].append(p)
log('pieces', len(pieces), 'nations', len(byc))

# projection
def miller(lon, lat):
    lat = max(min(lat, 83), -58)
    x = (lon + 180) * 5
    y = 1.25 * math.log(math.tan(math.pi / 4 + 0.4 * math.radians(lat)))
    return x, -y * math.degrees(1) * 5
Y0 = miller(0, 83)[1]
def proj_polys(g, keep_one=True):
    out = []
    polys = [g] if isinstance(g, Polygon) else list(getattr(g, 'geoms', []))
    polys = [p for p in polys if isinstance(p, Polygon)]
    polys.sort(key=lambda p: -p.area)
    for i, p in enumerate(polys):
        q = Polygon([miller(x, y) for x, y in p.exterior.coords]).simplify(0.45)
        if q.is_empty or not q.is_valid: q = q.buffer(0)
        if q.is_empty: continue
        if q.area < 0.8 and not (i == 0 and keep_one): continue
        if isinstance(q, MultiPolygon): q = max(q.geoms, key=lambda z: z.area)
        out.append(q)
    return out
def path(polys):
    s = ''
    for q in polys:
        c = list(q.exterior.coords)[:-1]
        if len(c) < 3: continue
        pts = []
        for x, y in c:
            t = (round(x, 1), round(y - Y0, 1))
            if not pts or pts[-1] != t: pts.append(t)
        s += 'M' + 'L'.join(f'{x:g},{y:g}' for x, y in pts) + 'Z'
    return s

# nations: name and wealth tier from GDP
def tier(c):
    gdp = (adm0.get(c) or {}).get('GDP_MD') or 0
    return 5 if gdp > 3e6 else 4 if gdp > 1e6 else 3 if gdp > 3e5 else 2 if gdp > 5e4 else 1
names = {}
for p in pieces:
    a = adm0.get(p['c'])
    names[p['c']] = (a.get('NAME_EN') or a.get('NAME')) if a else p['c']
fix = {'United States of America': 'United States', "People's Republic of China": 'China', 'Republic of the Congo': 'Republic of Congo',
       'Democratic Republic of the Congo': 'DR Congo', 'Russian Federation': 'Russia', 'The Bahamas': 'Bahamas'}
for c in names: names[c] = fix.get(names[c], names[c])

# capitals and big cities
caps = {}
cities = []
for pl in places:
    pt = Point(pl['longitude'], pl['latitude'])
    if (pl.get('featurecla') or '').startswith('Admin-0 capital') and pl.get('adm0_a3') not in caps: caps[pl['adm0_a3']] = pt
    if (pl.get('pop_max') or 0) >= 2500000: cities.append(pt)
byc = defaultdict(list)
for i, p in enumerate(pieces): byc[p['c']].append(i)
for c, ids in byc.items():
    cap = None
    if c in caps:
        for i in ids:
            if pieces[i]['g'].buffer(0.05).contains(caps[c]): cap = i; break
    if cap is None: cap = max(ids, key=lambda i: pieces[i]['km'])
    for i in ids: pieces[i]['cap'] = (i == cap)

# A merged piece is named after its most important real member: the one holding the capital,
# else the one holding its biggest city, else the largest.
bigcity = sorted([pl for pl in places if (pl.get('pop_max') or 0) >= 1000000], key=lambda pl: -pl['pop_max'])
orig = []
for f in adm1:
    pr = f['properties']
    if pr['adm0_a3'] == 'ATA': continue
    g = shape(f['geometry'])
    if not g.is_valid: g = g.buffer(0)
    orig.append((pr.get('name_en') or pr.get('name') or '?', g.representative_point(), g, km2(g)))
otree = STRtree([o[1] for o in orig])
for p in pieces:
    mem = [orig[j] for j in otree.query(p['g']) if p['g'].contains(orig[j][1])]
    if len(mem) < 2: continue
    capt = caps.get(p['c'])
    pick = None
    if capt is not None: pick = next((m for m in mem if m[2].buffer(0.02).contains(capt)), None)
    if pick is None:
        for pl in bigcity:
            pt = Point(pl['longitude'], pl['latitude'])
            if p['g'].contains(pt):
                pick = next((m for m in mem if m[2].buffer(0.02).contains(pt)), None)
                break
    if pick is None: pick = max(mem, key=lambda m: m[3])
    p['n'] = pick[0]

# assets
def near(p, pts):
    lp = p['g'].representative_point()
    for x, y, r, _ in pts:
        pt = Point(x, y)
        if p['g'].contains(pt) or lp.distance(pt) <= r: return True
    return False
for p in pieces:
    t = tier(p['c'])
    hub = any(p['g'].buffer(0.05).contains(c) for c in cities) or (p['cap'] and t >= 3)
    p['res'] = 'oil' if near(p, OIL) else 'ore' if near(p, ORE) else 'tech' if hub else 'farm' if near(p, FARM) else ''
for c, ids in byc.items():  # every nation has something to work with
    if not any(pieces[i]['res'] for i in ids):
        i = max(ids, key=lambda i: pieces[i]['km'])
        pieces[i]['res'] = 'farm'

# ports
land = unary_union([p['g'].buffer(0.02) for p in pieces] + [box(46.5, 36.4, 55.2, 47.6), box(58, 43, 62, 46.8)])
for p in pieces:
    p['port'] = p['g'].buffer(0.25).difference(land).area > 0.004
log('ports', sum(p['port'] for p in pieces))

# adjacency
G = [p['g'] for p in pieces]
tree = STRtree(G)
adj = set()
for i, g in enumerate(G):
    gb = g.buffer(0.03)
    for j in tree.query(gb):
        if j > i and gb.intersects(G[j]): adj.add((i, j))
sea = []
# straits: coastal pieces of different nations close across water
for i, g in enumerate(G):
    if not pieces[i]['port']: continue
    for j in tree.query(g.buffer(1.4)):
        if j <= i or (i, j) in adj or not pieces[j]['port'] or pieces[j]['c'] == pieces[i]['c']: continue
        if g.distance(G[j]) < 1.4: adj.add((i, j)); sea.append((i, j))
# keep only the shortest strait between any two nations, so the map isn't a web of lines
best = {}
for i, j in sea:
    k = tuple(sorted((pieces[i]['c'], pieces[j]['c']))); d = G[i].distance(G[j])
    if k not in best or d < best[k][0]: best[k] = (d, i, j)
keep = set((i, j) for _, i, j in best.values())
for i, j in sea:
    if (i, j) not in keep: adj.discard((i, j))
sea = [s for s in sea if s in keep]

def components(nodes):
    nodes = set(nodes); nb = defaultdict(list)
    for a, b in adj:
        if a in nodes and b in nodes: nb[a].append(b); nb[b].append(a)
    comps = []; left = set(nodes)
    while left:
        st = [left.pop()]; comp = set(st)
        while st:
            for o in nb[st.pop()]:
                if o in left: left.discard(o); comp.add(o); st.append(o)
        comps.append(comp)
    return comps
def link(A, B, coast=True):
    cand = None
    for a in A:
        if coast and not pieces[a]['port']: continue
        for b in (tree.query(G[a].buffer(25)) if len(B) > 300 else B):
            if b not in B or (coast and not pieces[b]['port']): continue
            d = G[a].distance(G[b])
            if cand is None or d < cand[0]: cand = (d, a, b)
    if cand is None and coast: return link(A, B, False)
    if cand is None: return link_all(A, B)
    return cand
def link_all(A, B):
    return min((G[a].distance(G[b]), a, b) for a in A for b in B)
# islands join their own nation first, then the world
for c, ids in byc.items():
    while True:
        cs = components(ids)
        if len(cs) < 2: break
        cs.sort(key=len, reverse=True)
        l = link(cs[1], cs[0])
        e = tuple(sorted((l[1], l[2]))); adj.add(e); sea.append(e)
while True:
    cs = components(range(len(pieces)))
    if len(cs) < 2: break
    cs.sort(key=len, reverse=True)
    rest = set().union(*cs[1:]) if len(cs) > 1 else set()
    l = link(cs[-1], set(range(len(pieces))) - cs[-1])
    e = tuple(sorted((l[1], l[2]))); adj.add(e); sea.append(e)
log('links', len(adj), 'sea', len(sea))

# ids and output
cnt = defaultdict(int); out = []
for i, p in enumerate(pieces):
    c = p['c'].lower(); p['id'] = f'{c}{cnt[c]}'; cnt[c] += 1
for i, p in enumerate(pieces):
    ps = proj_polys(p['g'])
    big = ps[0]
    c = big.centroid
    lp = c if big.contains(c) else big.representative_point()
    xs = [b for q in ps for b in (q.bounds[0], q.bounds[2])]; ys = [b for q in ps for b in (q.bounds[1], q.bounds[3])]
    sz = max(big.bounds[2] - big.bounds[0], big.bounds[3] - big.bounds[1])
    t = tier(p['c'])
    out.append(dict(id=p['id'], n=p['n'], nat=p['c'].lower(), cap=1 if p['cap'] else 0, t=t if p['cap'] else max(1, t - 1),
                    res=p['res'], port=1 if p['port'] else 0, d=path(ps), x=round(lp.x, 1), y=round(lp.y - Y0, 1), sz=round(sz, 1)))
nat = {c.lower(): dict(n=names[c], t=tier(c)) for c in byc}
landp = proj_polys(unary_union([p['g'] for p in pieces]).simplify(0.05), keep_one=True)
print(json.dumps(dict(r=out, nat=nat, a=[[pieces[a]['id'], pieces[b]['id']] for a, b in sorted(adj)],
                      sea=[[pieces[a]['id'], pieces[b]['id']] for a, b in sea], land=path(landp),
                      w=1800, h=round(miller(0, -58)[1] - Y0)), separators=(',', ':')))
