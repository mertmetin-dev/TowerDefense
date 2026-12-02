# The game map as one low-poly model: the island (terrain and cliffs), the road, the twelve altars, the rift
# where enemies come from, the exit gate, the bench deck and the decor of the three lands.
# It reads Prototype/data/map.json and the bench size from config.json, so re-run make_map.py after changing either.
# Map units -> Blender: X = (x - w/2) / 40, Y = (h/2 - y) / 40 (the game's toWorld, with Blender's -Y as south).
# Pieces that share a material are batched into one mesh each. Separate on purpose: AltarTop<i> (the game greys it
# out when the board is full) and the Obstacle<i> empties (custom property r, in map units) that the pets walk round.
import bpy, bmesh, math, json, random
from mathutils import Vector, Matrix

PROTO = "/Users/mertmetin/Claude/TowerDefense/Prototype/"
MAP = json.load(open(PROTO + "data/map.json"))
BENCH_SIZE = json.load(open(PROTO + "data/config.json"))["benchSize"]
S = 1 / 40
CX, CY = MAP["width"] / 2, MAP["height"] / 2
BENCH_ROW_Y, BENCH_STEP, BENCH_CENTER_X = 86, 72, 235   # as in render3d.js
ALTAR_TOP = 0.36
NORSE_UNTIL, GREEK_UNTIL = 180, 420                     # the game's BANDS

PALETTE.update({
    'MapSnow': 0xe8eff3, 'MapSnow2': 0xd5e0e7, 'MapGrass': 0xa4c96e, 'MapGrass2': 0x8fb95e, 'MapSand': 0xf0d28c,
    'MapSand2': 0xe5c27b, 'CliffNorse': 0x7d8a96, 'CliffGreek': 0xb8754a, 'CliffSand': 0xc99a5a,
    'PathNorse': 0xaab3bb, 'PathGreek': 0xece2cb, 'PathSand': 0xdcc79c, 'CurbNorse': 0x7d8792, 'CurbGreek': 0xc7b495,
    'CurbSand': 0xb89c6a, 'Pine': 0x2f6a55, 'PineDark': 0x285a49, 'Snow': 0xf6f9fa, 'Bark': 0x6b4a2e,
    'Rock': 0x8b96a0, 'RockDark': 0x6f7a84, 'Marble': 0xf2ebdd, 'MarbleShade': 0xd9cfbd, 'Olive': 0x8fae5a,
    'OliveDark': 0x6f8f44, 'Cypress': 0x3f6b3a, 'Palm': 0x5aa64e, 'PalmDark': 0x3f8a3c, 'PalmTrunk': 0x9a6f43,
    'Sandstone': 0xe7b95a, 'SandstoneDark': 0xc9993f, 'Water': 0x4fb0d8, 'Reed': 0x6f9a3a, 'Plank': 0x9a6640,
    'PlankDark': 0x6b4a2e, 'RuneGlow': 0x7fd8ff, 'RiftStone': 0x4a4060, 'RiftGlow': 0xb57bff, 'Slate': 0x5d6b7a,
})
GLOW = ('RuneGlow', 'RiftGlow')
NO_OUTLINE = ('MapPath', 'MapWater', 'MapRuneGlow', 'MapRiftGlow')
rng = random.Random(7)


def W(x, y, z=0.0):
    return Vector(((x - CX) * S, (CY - y) * S, z))


def zone(y):
    return 'norse' if y < NORSE_UNTIL else 'greek' if y < GREEK_UNTIL else 'egypt'


# ---- batching -------------------------------------------------------------------------------------------------

BATCH = {}


def bm_of(matname):
    if matname not in BATCH:
        BATCH[matname] = bmesh.new()
    return BATCH[matname]


def M(p, rz=0.0, scale=(1, 1, 1), rx=0.0, ry=0.0):
    return (Matrix.Translation(Vector(p)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(ry, 4, 'Y')
            @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Diagonal((scale[0], scale[1], scale[2], 1)))


def prism(matname, p, r1, r2, h, seg=6, rz=0.0, scale=(1, 1, 1), rx=0.0, ry=0.0, bm=None):
    """A cone or cylinder standing on p (its base), seg sides."""
    bm = bm or bm_of(matname)
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r1, radius2=r2, depth=h,
                          matrix=M(p, rz, scale, rx, ry) @ Matrix.Translation((0, 0, h / 2)))


def block(matname, p, size, rz=0.0, rx=0.0, ry=0.0, bm=None):
    """A box centred on p."""
    bm = bm or bm_of(matname)
    bmesh.ops.create_cube(bm, size=1.0, matrix=M(p, rz, size, rx, ry))


def lump(matname, p, r, scale=(1, 1, 1), sub=1, jitter=0.12, rz=None):
    """A low-poly rock or bush: a jittered icosphere."""
    bm = bm_of(matname)
    ret = bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r,
                                     matrix=M(p, rng.uniform(0, 6.28) if rz is None else rz, scale))
    for v in ret['verts']:
        v.co += Vector((rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-1, 1))) * r * jitter


def leaf(matname, base, d, length, width, droop):
    """A palm frond: a bent, tapering strip, two-sided."""
    bm = bm_of(matname)
    d = Vector(d).normalized()
    side = d.cross(Vector((0, 0, 1))).normalized()
    rows = []
    for k in range(5):
        t = k / 4
        c = base + d * length * t + Vector((0, 0, -droop * t * t))
        w = width * math.sin(math.pi * min(1.0, t * 0.9 + 0.1))
        rows.append((bm.verts.new(c + side * w), bm.verts.new(c + Vector((0, 0, 0.02 * (1 - t)))),
                     bm.verts.new(c - side * w)))
    for a, b in zip(rows, rows[1:]):
        bm.faces.new((a[0], a[1], b[1], b[0]))
        bm.faces.new((a[1], a[2], b[2], b[1]))


def flush():
    out = []
    for matname, bm in BATCH.items():
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
        out.append(finish('Map' + matname, bm, matname, smooth=False))
    BATCH.clear()
    return out


# ---- island ---------------------------------------------------------------------------------------------------

ISL_C = Vector((0, -1.05))
ISL_H = Vector((9.3, 11.95))
ISL_R = 2.2


def coast(X, Y):
    """Signed distance to the coastline (negative on land), a rounded rectangle with a wavy edge."""
    q = Vector((abs(X - ISL_C.x) - (ISL_H.x - ISL_R), abs(Y - ISL_C.y) - (ISL_H.y - ISL_R)))
    d = Vector((max(q.x, 0), max(q.y, 0))).length + min(max(q.x, q.y), 0) - ISL_R
    a = math.atan2(Y - ISL_C.y, X - ISL_C.x)
    return d + 0.28 * math.sin(3 * a + 0.5) + 0.18 * math.sin(7 * a + 1.3) + 0.1 * math.sin(13 * a + 2.1)


FLAT_X, FLAT_N, FLAT_S = 7.25, (CY + 30) * S, (CY - MAP["height"] - 140) * S   # the flat play area and bench


def height(X, Y):
    e = max(abs(X) - FLAT_X, Y - FLAT_N, FLAT_S - Y, 0.0)
    if e <= 0:
        return 0.0
    hill = 0.35 + 0.3 * math.sin(X * 1.3 + Y * 0.7) * math.cos(Y * 0.9 - X * 0.4)
    y = CY - Y / S
    hill *= 1.4 if zone(y) == 'norse' else 0.8 if zone(y) == 'greek' else 0.9
    edge = min(1.0, max(0.0, -coast(X, Y) / 1.2))
    return min(e, 1.0) * hill * edge


def ground_mat(X, Y, k):
    y = CY - Y / S + 14 * math.sin(X * 1.7) + 8 * math.sin(X * 4.1 + 1)
    base = {'norse': 'MapSnow', 'greek': 'MapGrass', 'egypt': 'MapSand'}[zone(y)]
    return base + '2' if (k * 2654435761) % 100 < 17 else base


def cliff_mat(Y):
    return {'norse': 'CliffNorse', 'greek': 'CliffGreek', 'egypt': 'CliffSand'}[zone(CY - Y / S)]


def build_island():
    step = 0.5
    nx, ny = int(20.4 / step), int(26.4 / step)
    x0, y0 = -10.2, -13.9
    bm = bmesh.new()
    grid = [[bm.verts.new((x0 + i * step, y0 + j * step, 0)) for i in range(nx + 1)] for j in range(ny + 1)]
    faces = []
    for j in range(ny):
        for i in range(nx):
            quad = (grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i])
            cx = sum(v.co.x for v in quad) / 4
            cy = sum(v.co.y for v in quad) / 4
            if coast(cx, cy) < 0:
                # Alternate the diagonal for a low-poly look.
                if (i + j) % 2:
                    faces.append(bm.faces.new((quad[0], quad[1], quad[2])))
                    faces.append(bm.faces.new((quad[0], quad[2], quad[3])))
                else:
                    faces.append(bm.faces.new((quad[0], quad[1], quad[3])))
                    faces.append(bm.faces.new((quad[1], quad[2], quad[3])))
    for v in [v for v in bm.verts if not v.link_faces]:
        bm.verts.remove(v)
    bm.verts.ensure_lookup_table()
    # Snap the coast onto the curve, jitter the rest a little off the grid, then raise the land round the play area.
    boundary = {v for e in bm.edges if len(e.link_faces) == 1 for v in e.verts}
    for v in bm.verts:
        X, Y = v.co.x, v.co.y
        if v in boundary:
            for _ in range(3):
                d = coast(X, Y)
                gx = (coast(X + 0.01, Y) - coast(X - 0.01, Y)) / 0.02
                gy = (coast(X, Y + 0.01) - coast(X, Y - 0.01)) / 0.02
                g = max(math.hypot(gx, gy), 1e-6)
                X -= d * gx / g / g
                Y -= d * gy / g / g
        elif abs(X) > FLAT_X + 0.3 or Y > FLAT_N + 0.3 or Y < FLAT_S - 0.3:
            X += rng.uniform(-0.12, 0.12)
            Y += rng.uniform(-0.12, 0.12)
        v.co = Vector((X, Y, height(X, Y)))
    # Cliffs: two rings stepping down and out from the coast.
    edges = [e for e in bm.edges if len(e.link_faces) == 1]
    cliff_faces = []
    for drop, out in ((0.6, 0.22), (1.25, 0.3)):
        ret = bmesh.ops.extrude_edge_only(bm, edges=edges)
        new_verts = [g for g in ret['geom'] if isinstance(g, bmesh.types.BMVert)]
        cliff_faces += [g for g in ret['geom'] if isinstance(g, bmesh.types.BMFace)]
        for v in new_verts:
            X, Y = v.co.x, v.co.y
            gx = (coast(X + 0.01, Y) - coast(X - 0.01, Y))
            gy = (coast(X, Y + 0.01) - coast(X, Y - 0.01))
            g = max(math.hypot(gx, gy), 1e-6)
            o = out * rng.uniform(0.6, 1.3)
            v.co = Vector((X + gx / g * o, Y + gy / g * o, v.co.z - drop * rng.uniform(0.85, 1.15)))
        edges = [g for g in ret['geom'] if isinstance(g, bmesh.types.BMEdge)
                 and all(v in new_verts for v in g.verts)]
    # One material per face: the lands on top, rock on the cliffs.
    names = []
    slot = {}
    cliff_set = set(cliff_faces)
    for k, f in enumerate(bm.faces):
        c = f.calc_center_median()
        name = cliff_mat(c.y) if f in cliff_set else ground_mat(c.x, c.y, k)
        if name not in slot:
            slot[name] = len(names)
            names.append(name)
        f.material_index = slot[name]
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new('Terrain')
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = False
    for n in names:
        me.materials.append(mat(n))
    ob = bpy.data.objects.new('Terrain', me)
    zcoll().objects.link(ob)


# ---- road -----------------------------------------------------------------------------------------------------

PATH_MATS = {'norse': ('PathNorse', 'CurbNorse'), 'greek': ('PathGreek', 'CurbGreek'), 'egypt': ('PathSand', 'CurbSand')}


def path_rects():
    """Axis-aligned rectangles (map units) covering the road, split where it crosses from one land to the next."""
    half = MAP["pathWidth"] / 2
    pts = MAP["path"]
    rects = []
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        x0, x1 = min(ax, bx) - half, max(ax, bx) + half
        y0, y1 = min(ay, by) - half, max(ay, by) + half
        cuts = [y0] + [c for c in (NORSE_UNTIL, GREEK_UNTIL) if y0 < c < y1] + [y1]
        for a, b in zip(cuts, cuts[1:]):
            rects.append((x0, a, x1, b))
    return rects


def on_road(x, y, rects, margin=0.0):
    return any(r[0] - margin <= x <= r[2] + margin and r[1] - margin <= y <= r[3] + margin for r in rects)


def build_road():
    rects = path_rects()
    for (x0, y0, x1, y1) in rects:
        z = zone((y0 + y1) / 2)
        c = W((x0 + x1) / 2, (y0 + y1) / 2, 0.0)
        block(PATH_MATS[z][0], c, ((x1 - x0) * S, (y1 - y0) * S, 0.06))
    # Pebble curbs along both edges, skipping where another stretch of road runs on.
    half = MAP["pathWidth"] / 2 + 3
    pts = MAP["path"]
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        L = math.hypot(bx - ax, by - ay)
        dx, dy = (bx - ax) / L, (by - ay) / L
        n = int(L / 17)
        for k in range(n + 1):
            for s in (1, -1):
                x = ax + dx * L * k / n + -dy * half * s
                y = ay + dy * L * k / n + dx * half * s
                if on_road(x, y, rects, -1) or not (-60 < y < MAP["height"] + 40):
                    continue
                r = rng.uniform(0.1, 0.14)
                lump(PATH_MATS[zone(y)][1], W(x, y, 0.02), r, (1.2, 1.0, 0.6), sub=0, jitter=0.15)


# ---- altars ---------------------------------------------------------------------------------------------------

def altar(i, x, y):
    p = W(x, y)
    z = zone(y)
    top_bm = bmesh.new()
    if z == 'norse':
        # Rough stone drum with a ring of glowing runes and snow on the rim.
        prism('Slate', p, 0.72, 0.66, 0.24, seg=8, rz=0.2)
        for k in range(8):
            a = 2 * math.pi * k / 8 + 0.2 + math.pi / 8
            block('RuneGlow', p + Vector((math.cos(a) * 0.675, math.sin(a) * 0.675, 0.13)), (0.03, 0.1, 0.07),
                  rz=a)
        prism('Rock', p + Vector((0, 0, 0.22)), 0.6, 0.56, ALTAR_TOP - 0.22, seg=8, rz=0.0, bm=top_bm)
        for k in range(3):
            a = rng.uniform(0, 6.28)
            lump('Snow', p + Vector((math.cos(a) * 0.68, math.sin(a) * 0.68, 0.2)), 0.12, (1.3, 1.0, 0.45), sub=1)
        top = 'Rock'
    elif z == 'greek':
        # Marble: a stepped base, a drum with a blue band, a round top.
        prism('MarbleShade', p, 0.76, 0.76, 0.08, seg=12)
        prism('Marble', p + Vector((0, 0, 0.08)), 0.66, 0.64, 0.14, seg=12)
        prism('Royal', p + Vector((0, 0, 0.13)), 0.655, 0.655, 0.04, seg=12)
        prism('Marble', p + Vector((0, 0, 0.22)), 0.62, 0.6, ALTAR_TOP - 0.22, seg=12, bm=top_bm)
        top = 'Marble'
    else:
        # Sandstone block with a lapis band and a gold top.
        prism('SandstoneDark', p, 0.8, 0.74, 0.12, seg=4, rz=math.pi / 4)
        prism('Sandstone', p + Vector((0, 0, 0.12)), 0.7, 0.66, 0.12, seg=4, rz=math.pi / 4)
        prism('Royal', p + Vector((0, 0, 0.2)), 0.665, 0.665, 0.035, seg=4, rz=math.pi / 4)
        prism('Gold', p + Vector((0, 0, 0.235)), 0.62, 0.58, ALTAR_TOP - 0.235, seg=8, bm=top_bm)
        top = 'Gold'
    finish('AltarTop%d' % i, top_bm, top, smooth=False)


# ---- spawn rift, exit gate, bench ------------------------------------------------------------------------------

def rift():
    x, y = MAP["path"][0]
    p = W(x, max(y, -10))
    # A ring of dark standing stones round the portal (the game draws its glowing core).
    for k in range(10):
        a = 2 * math.pi * (k + 0.5) / 10
        c = p + Vector((math.cos(a) * 0.74, 0, 0.78 + math.sin(a) * 0.74))
        block('RiftStone', c, (0.26, 0.3, 0.34), ry=-a)
    for s in (1, -1):
        lump('RiftStone', p + Vector((s * 0.85, 0.05, 0.12)), 0.26, (1.0, 1.0, 0.8), sub=1)
        for k in range(3):
            q = p + Vector((s * (0.55 + 0.25 * k), rng.uniform(-0.35, -0.1), 0))
            prism('RiftGlow', q, 0.07, 0.0, 0.25 + 0.1 * (k % 2), seg=4, rz=rng.uniform(0, 3), rx=rng.uniform(-0.3, 0.3))


def gate():
    x, y = MAP["path"][-1]
    p = W(x, min(y, MAP["height"] + 10))
    for s in (1, -1):
        c = p + Vector((s * 0.95, 0, 0))
        prism('Sandstone', c, 0.5, 0.36, 1.7, seg=4, rz=math.pi / 4)
        prism('Gold', c + Vector((0, 0, 1.7)), 0.4, 0.42, 0.1, seg=4, rz=math.pi / 4)
        prism('Royal', c + Vector((0, 0, 1.2)), 0.42, 0.41, 0.06, seg=4, rz=math.pi / 4)
    block('SandstoneDark', p + Vector((0, 0, 1.48)), (1.6, 0.42, 0.24))
    block('Sandstone', p + Vector((0, 0, 1.64)), (1.75, 0.48, 0.1))
    # Winged sun disc on the lintel.
    prism('Sun', p + Vector((0, -0.22, 1.48)), 0.11, 0.11, 0.03, seg=10, rx=math.pi / 2)
    for s in (1, -1):
        for k in range(3):
            block('Royal' if k % 2 == 0 else 'Gold', p + Vector((s * (0.2 + 0.11 * k), -0.22, 1.5 - 0.012 * k)),
                  (0.12, 0.02, 0.07 - 0.012 * k), ry=s * 0.15)


def bench():
    xs = [BENCH_CENTER_X + (i - (BENCH_SIZE - 1) / 2) * BENCH_STEP for i in range(BENCH_SIZE)]
    y = MAP["height"] + BENCH_ROW_Y
    length = (xs[-1] - xs[0] + BENCH_STEP) * S + 0.3
    c = W((xs[0] + xs[-1]) / 2, y)
    n = 9
    for k in range(n):
        yy = (k - (n - 1) / 2) * (1.75 / n)
        block('Plank' if k % 2 else 'PlankDark', c + Vector((rng.uniform(-0.04, 0.04), yy, 0.075)),
              (length + rng.uniform(-0.06, 0.06), 1.75 / n - 0.015, 0.13))
    for s in (1, -1):
        block('PlankDark', c + Vector((0, s * 0.86, 0.16)), (length + 0.1, 0.12, 0.06))
        for k in range(5):
            prism('PlankDark', c + Vector(((k / 4 - 0.5) * (length - 0.2), s * 0.9, 0)), 0.07, 0.07, 0.3, seg=6)
    for x in xs:
        prism('PlankDark', W(x, y, 0.14), 0.64, 0.62, 0.04, seg=16)


# ---- decor ----------------------------------------------------------------------------------------------------

OBSTACLES = []


def obstacle(x, y, r):
    OBSTACLES.append((x, y, r))


def pine(x, y, s=1.0):
    p = W(x, y)
    prism('Bark', p, 0.14 * s, 0.1 * s, 0.55 * s, seg=6)
    for k, (r, h, z) in enumerate(((0.9, 1.0, 0.45), (0.7, 0.9, 1.0), (0.48, 0.8, 1.5))):
        rz = rng.uniform(0, 1)
        prism('Pine' if k % 2 == 0 else 'PineDark', p + Vector((0, 0, z * s)), r * s, 0.0, h * s, seg=7, rz=rz)
        prism('Snow', p + Vector((0, 0, (z + h * 0.55) * s)), r * 0.5 * s, 0.0, h * 0.45 * s, seg=7, rz=rz)
    obstacle(x, y, 26 * s)


def rock(x, y, s=1.0, snow=False):
    lump('Rock', W(x, y, 0.15 * s), 0.45 * s, (1.2, 1.0, 0.75), sub=1, jitter=0.18)
    if rng.random() < 0.6:
        lump('RockDark', W(x + 14 * s, y + 6 * s, 0.08 * s), 0.25 * s, (1.1, 1.0, 0.7), sub=0)
    if snow:
        lump('Snow', W(x, y, 0.42 * s), 0.3 * s, (1.3, 1.1, 0.35), sub=1)
    obstacle(x, y, 22 * s)


def runestone(x, y, s=1.0, rz=0.0):
    p = W(x, y)
    prism('Slate', p, 0.3 * s, 0.2 * s, 1.15 * s, seg=4, rz=rz + math.pi / 4)
    f = Vector((math.sin(rz), -math.cos(rz), 0))
    for k in range(3):
        block('RuneGlow', p + f * 0.19 * s + Vector((0, 0, (0.35 + 0.22 * k) * s)), (0.16 * s, 0.03, 0.05 * s),
              rz=rz + (0.5 if k == 1 else -0.4))
    lump('Snow', p + Vector((0, 0, 1.12 * s)), 0.17 * s, (1.2, 1.0, 0.4), sub=1)
    obstacle(x, y, 14 * s)


def snow_mound(x, y, s=1.0):
    lump('Snow', W(x, y, 0.0), 0.5 * s, (1.4, 1.0, 0.35), sub=1, jitter=0.1)


def olive(x, y, s=1.0):
    p = W(x, y)
    prism('Bark', p, 0.16 * s, 0.11 * s, 0.7 * s, seg=6, rx=0.08)
    prism('Bark', p + Vector((0.04, 0, 0.65)) * s, 0.11 * s, 0.07 * s, 0.5 * s, seg=6, ry=0.4)
    for (a, b, c, r, m) in ((0, 0, 1.3, 0.62, 'Olive'), (0.5, 0.15, 1.1, 0.45, 'OliveDark'),
                            (-0.45, -0.1, 1.15, 0.45, 'Olive'), (0.1, -0.2, 1.65, 0.4, 'OliveDark')):
        lump(m, p + Vector((a, b, c)) * s, r * s, (1.15, 1.0, 0.8), sub=1, jitter=0.1)
    obstacle(x, y, 26 * s)


def cypress(x, y, s=1.0):
    p = W(x, y)
    prism('Bark', p, 0.09 * s, 0.07 * s, 0.35 * s, seg=5)
    prism('Cypress', p + Vector((0, 0, 0.25 * s)), 0.32 * s, 0.0, 2.0 * s, seg=7, rz=rng.uniform(0, 1))
    lump('Cypress', p + Vector((0, 0, 0.75 * s)), 0.33 * s, (1.0, 1.0, 1.6), sub=1, jitter=0.06)
    obstacle(x, y, 14 * s)


def column(x, y, h=2.0, broken=False, s=0.8):
    p = W(x, y)
    block('MarbleShade', p + Vector((0, 0, 0.1 * s)), (0.8 * s, 0.8 * s, 0.2 * s))
    prism('Marble', p + Vector((0, 0, 0.2 * s)), 0.3 * s, 0.27 * s, h * s, seg=8, rz=rng.uniform(0, 1))
    if broken:
        lump('Marble', W(x + 26, y + 10, 0.12), 0.18, (1.6, 1.0, 1.0), sub=0)
    else:
        block('Marble', p + Vector((0, 0, (0.3 + h) * s)), (0.8 * s, 0.8 * s, 0.2 * s))
    obstacle(x, y, 16)


def temple(x, y, rz=0.0):
    """A small ruined shrine: three steps, six columns (two broken), a lintel and a pediment on the good side."""
    p = W(x, y)
    R = Matrix.Rotation(rz, 3, 'Z')
    for k, (sx_, sy_) in enumerate(((2.3, 1.6), (2.1, 1.4), (1.9, 1.2))):
        block('MarbleShade' if k % 2 == 0 else 'Marble', p + Vector((0, 0, 0.06 + 0.12 * k)), (sx_, sy_, 0.12), rz=rz)
    tall = 1.55
    for i, cx in enumerate((-0.75, 0.0, 0.75)):
        for j, cy in enumerate((-0.42, 0.42)):
            q = p + R @ Vector((cx, cy, 0.36))
            h = tall if not (i == 2 and j == 0 or i == 0 and j == 1) else tall * rng.uniform(0.35, 0.55)
            prism('Marble', q, 0.15, 0.13, h, seg=8, rz=rng.uniform(0, 1))
    block('Marble', p + R @ Vector((-0.38, 0.0, 0.36 + tall + 0.08)), (1.15, 1.05, 0.16), rz=rz)
    block('Royal', p + R @ Vector((-0.38, -0.53, 0.36 + tall + 0.08)), (1.1, 0.02, 0.05), rz=rz)
    prism('Marble', p + R @ Vector((-0.38, 0.0, 0.36 + tall + 0.16)), 0.62, 0.0, 0.32, seg=3, rz=rz + math.pi / 2,
          scale=(1.0, 1.0, 1.0), ry=0.0)
    lump('Marble', p + R @ Vector((1.05, -0.55, 0.08)), 0.16, (1.8, 1.0, 1.0), sub=0)
    obstacle(x, y, 60)


def bush(x, y, s=1.0, m='Olive'):
    lump(m, W(x, y, 0.15 * s), 0.28 * s, (1.2, 1.0, 0.8), sub=1, jitter=0.12)


def palm(x, y, s=1.0, lean=0.18):
    p = W(x, y)
    a = rng.uniform(0, 6.28)
    d = Vector((math.cos(a), math.sin(a), 0))
    top = p
    for k in range(5):
        seg_base = p + d * lean * (k / 5) ** 2 * 2.0 * s + Vector((0, 0, 0.44 * k * s))
        prism('PalmTrunk', seg_base, (0.15 - 0.012 * k) * s, (0.12 - 0.012 * k) * s, 0.46 * s, seg=6,
              rz=k * 0.4)
        top = seg_base + Vector((0, 0, 0.46 * s))
    for k in range(7):
        b = 2 * math.pi * k / 7 + a
        leaf('Palm' if k % 2 else 'PalmDark', top, (math.cos(b), math.sin(b), 0.35), 1.0 * s, 0.17 * s, 0.55 * s)
    for k in range(3):
        b = 2 * math.pi * k / 3
        lump('Bark', top + Vector((math.cos(b) * 0.1, math.sin(b) * 0.1, -0.08)) * 1.0, 0.07 * s, sub=0)
    obstacle(x, y, 18 * s)


def pyramid(x, y, s=1.0):
    p = W(x, y)
    prism('Sandstone', p, 1.3 * s, 0.0, 1.5 * s, seg=4, rz=math.pi / 4 + 0.15)
    prism('Gold', p + Vector((0, 0, 1.25 * s)), 0.22 * s, 0.0, 0.25 * s, seg=4, rz=math.pi / 4 + 0.15)
    for k in range(3):
        lump('SandstoneDark', p + Vector((rng.uniform(-1, 1) * 1.2 * s, -1.1 * s, 0.05)), 0.12 * s, sub=0)
    obstacle(x, y, 40 * s)


def obelisk(x, y, s=1.0):
    p = W(x, y)
    block('SandstoneDark', p + Vector((0, 0, 0.08 * s)), (0.5 * s, 0.5 * s, 0.16 * s))
    prism('Sandstone', p + Vector((0, 0, 0.16 * s)), 0.2 * s, 0.14 * s, 1.7 * s, seg=4, rz=math.pi / 4)
    prism('Gold', p + Vector((0, 0, 1.86 * s)), 0.14 * s, 0.0, 0.22 * s, seg=4, rz=math.pi / 4)
    obstacle(x, y, 14 * s)


def oasis(x, y, s=1.0):
    p = W(x, y)
    prism('Water', p + Vector((0, 0, 0.0)), 0.95 * s, 0.95 * s, 0.035, seg=10, scale=(1.3, 1.0, 1.0))
    for k in range(12):
        a = 2 * math.pi * k / 12
        lump('MapSand2', p + Vector((math.cos(a) * 1.23 * s, math.sin(a) * 0.95 * s, 0.02)), 0.14 * s,
             (1.4, 1.0, 0.4), sub=0)
    for k in range(9):
        a = rng.uniform(0, 6.28)
        q = p + Vector((math.cos(a) * 1.05 * s, math.sin(a) * 0.8 * s, 0))
        for j in range(3):
            prism('Reed', q + Vector((j * 0.05, rng.uniform(-0.04, 0.04), 0)), 0.025, 0.0, rng.uniform(0.3, 0.5),
                  seg=3, rx=rng.uniform(-0.25, 0.25), ry=rng.uniform(-0.25, 0.25))
    obstacle(x, y, 44 * s)


def build_decor():
    # Norse (north): snowy pines, rocks, rune stones, snow drifts.
    for x, y, s in ((-30, 40, 0.8), (-50, 150, 0.9), (585, 30, 0.85), (600, 135, 0.75), (28, 92, 0.55),
                    (-20, -45, 0.7), (575, -45, 0.7), (330, -55, 0.65), (470, -50, 0.55), (180, -55, 0.6)):
        pine(x, y, s)
    for x, y, s in ((250, 14, 0.6), (525, 85, 0.75), (-60, 95, 0.7), (400, -35, 0.5), (40, 165, 0.45)):
        rock(x, y, s, snow=True)
    runestone(-5, 10, 0.9, 0.3)
    runestone(560, 175, 0.8, -0.4)
    for x, y, s in ((60, -50, 0.8), (-60, 0, 0.9), (610, 80, 0.8), (130, 30, 0.45), (520, 10, 0.5)):
        snow_mound(x, y, s)
    # Greek (middle): a ruined shrine, columns, olives and cypresses on the meadow.
    temple(-25, 300, 0.0)
    column(590, 380, 1.2, broken=True)
    column(575, 250, 2.0)
    olive(600, 320, 0.7)
    olive(-45, 400, 0.6)
    for x, y, s in ((-55, 215, 0.7), (610, 210, 0.65), (540, 415, 0.6), (35, 390, 0.5)):
        cypress(x, y, s)
    for x, y in ((30, 240), (520, 300), (560, 360), (-60, 360), (20, 330), (510, 240)):
        bush(x, y, rng.uniform(0.5, 0.8), m=rng.choice(('Olive', 'OliveDark')))
    # Egyptian (south): pyramids, an oasis with palms, obelisks by the gate.
    pyramid(-30, 640, 1.2)
    pyramid(595, 615, 0.85)
    oasis(90, 600, 0.8)
    for x, y, s in ((30, 535, 0.7), (150, 640, 0.65), (35, 660, 0.55), (590, 520, 0.7), (-60, 520, 0.6),
                    (560, 700, 0.6)):
        palm(x, y, s)
    obelisk(392, 702, 0.9)
    obelisk(508, 702, 0.9)
    for x, y in ((520, 470), (250, 670), (-50, 760), (600, 770), (480, 800)):
        lump('SandstoneDark', W(x, y, 0.06), 0.16, (1.3, 1.0, 0.6), sub=0)


def build_all():
    clear()
    for o in list(bpy.data.objects):
        if o.type == 'EMPTY' and o.users == 0:
            bpy.data.objects.remove(o)
    OBSTACLES.clear()
    build_island()
    build_road()
    for i, (x, y) in enumerate(MAP["pads"]):
        altar(i, x, y)
    rift()
    gate()
    bench()
    build_decor()
    flush()
    for g in GLOW:
        m = bpy.data.materials.get(g)
        bsdf = m and m.node_tree.nodes.get('Principled BSDF')
        if bsdf:
            bsdf.inputs['Emission Color'].default_value = srgb(PALETTE[g])
            bsdf.inputs['Emission Strength'].default_value = 3.0
    # Obstacles inside the pets' roaming area, for the game.
    for k, (x, y, r) in enumerate(OBSTACLES):
        if -40 < x < MAP["width"] + 40 and -40 < y < MAP["height"] + 40:
            e = bpy.data.objects.new('Obstacle%d' % k, None)
            e.location = W(x, y)
            e['r'] = float(r)
            zcoll().objects.link(e)
