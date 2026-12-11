# The map kit: every piece the game builds its maps from, each as its own object (an empty named Kit_<Piece>
# with its parts under it), built at the origin. The game (Prototype/src/mapview.js) lays out the island, the road
# and its curbs from the run's layout and places these pieces on it, in the look of the realm being fought.
# Map units -> Blender: X = (x - w/2) / 40, Y = (h/2 - y) / 40 (the game's toWorld, with Blender's -Y as south).
# Kit_<Piece> carries custom property r: the radius (map units) the pets walk round, 0 for none.
# Altars have their top as a separate part named Kit_Altar<Realm>_Top (the game greys it out when the board is full).
import bpy, bmesh, math, json, random
from mathutils import Vector, Matrix

PROTO = "/Users/mertmetin/Claude/TowerDefense/Prototype/"
MAP = json.load(open(PROTO + "data/map.json"))
BENCH_SIZE = json.load(open(PROTO + "data/config.json"))["benchSize"]
S = 1 / 40
CX, CY = MAP["width"] / 2, MAP["height"] / 2
BENCH_ROW_Y, BENCH_STEP, BENCH_CENTER_X = 86, 72, 235   # as in render3d.js
ALTAR_TOP = 0.36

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


# ---- altars ---------------------------------------------------------------------------------------------------

def altar(realm):
    p = W(CX, CY)
    z = realm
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
    else:  # egyptian
        # Sandstone block with a lapis band and a gold top.
        prism('SandstoneDark', p, 0.8, 0.74, 0.12, seg=4, rz=math.pi / 4)
        prism('Sandstone', p + Vector((0, 0, 0.12)), 0.7, 0.66, 0.12, seg=4, rz=math.pi / 4)
        prism('Royal', p + Vector((0, 0, 0.2)), 0.665, 0.665, 0.035, seg=4, rz=math.pi / 4)
        prism('Gold', p + Vector((0, 0, 0.235)), 0.62, 0.58, ALTAR_TOP - 0.235, seg=8, bm=top_bm)
        top = 'Gold'
    return finish('Kit_Altar%s_Top' % realm.capitalize(), top_bm, top, smooth=False)


# ---- spawn rift, exit gate, bench ------------------------------------------------------------------------------

def rift():
    p = W(CX, CY)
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


def gate_egyptian():
    p = W(CX, CY)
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


def gate_greek():
    """Two fluted marble columns under a lintel with a blue band and a low pediment."""
    p = W(CX, CY)
    for sx in (1, -1):
        c = p + Vector((sx * 0.95, 0, 0))
        block('MarbleShade', c + Vector((0, 0, 0.08)), (0.62, 0.62, 0.16))
        prism('Marble', c + Vector((0, 0, 0.16)), 0.24, 0.21, 1.45, seg=10)
        block('Marble', c + Vector((0, 0, 1.68)), (0.56, 0.56, 0.14))
    block('Marble', p + Vector((0, 0, 1.83)), (2.5, 0.6, 0.18))
    block('Royal', p + Vector((0, -0.31, 1.83)), (2.4, 0.02, 0.06))
    # Gable: a three-sided prism lying along X, apex up (x flipped so the triangle's tip points up).
    prism('Marble', p + Vector((-1.25, 0, 2.06)), 1.0, 1.0, 2.5, seg=3, ry=math.pi / 2, scale=(-0.28, 0.35, 1.0))


def gate_norse():
    """Two rune-cut slate posts, a timber crossbeam with carved ends, snow on top."""
    p = W(CX, CY)
    for sx in (1, -1):
        c = p + Vector((sx * 0.95, 0, 0))
        prism('Slate', c, 0.32, 0.24, 1.75, seg=5, rz=0.3)
        for k in range(3):
            block('RuneGlow', c + Vector((0, -0.25, 0.45 + 0.35 * k)), (0.16, 0.03, 0.05), rz=0.4 if k % 2 else -0.4)
        lump('Snow', c + Vector((0, 0, 1.78)), 0.2, (1.2, 1.0, 0.45), sub=1, rz=0.0)
    block('PlankDark', p + Vector((0, 0, 1.62)), (2.7, 0.34, 0.26))
    block('Plank', p + Vector((0, 0, 1.78)), (2.4, 0.3, 0.08))
    for sx in (1, -1):
        prism('PlankDark', p + Vector((sx * 1.38, 0, 1.6)), 0.12, 0.04, 0.45, seg=4, ry=sx * 0.6)
    lump('Snow', p + Vector((0, 0, 1.86)), 0.28, (4.0, 1.0, 0.35), sub=1, rz=0.0)


def runestone_piece(s=1.0):
    runestone(CX, CY, s)


# name: (builder, variants). Variants differ by the random stream (shapes, leaves, lean).
PIECES = {
    'Pine': (lambda: pine(CX, CY), 2),
    'Rock': (lambda: rock(CX, CY), 2),
    'RockSnow': (lambda: rock(CX, CY, snow=True), 2),
    'Runestone': (lambda: runestone(CX, CY), 1),
    'SnowMound': (lambda: snow_mound(CX, CY), 1),
    'Olive': (lambda: olive(CX, CY), 2),
    'Cypress': (lambda: cypress(CX, CY), 1),
    'Column': (lambda: column(CX, CY, 2.0), 1),
    'ColumnBroken': (lambda: column(CX, CY, 1.2, broken=True), 1),
    'Temple': (lambda: temple(CX, CY), 1),
    'Bush': (lambda: bush(CX, CY, 1.0, m='Olive'), 1),
    'BushDark': (lambda: bush(CX, CY, 1.0, m='OliveDark'), 1),
    'Palm': (lambda: palm(CX, CY), 2),
    'Pyramid': (lambda: pyramid(CX, CY), 1),
    'Obelisk': (lambda: obelisk(CX, CY), 1),
    'Oasis': (lambda: oasis(CX, CY), 1),
    'Pebble': (lambda: lump('SandstoneDark', W(CX, CY, 0.06), 0.16, (1.3, 1.0, 0.6), sub=0), 1),
    'Rift': (rift, 1),
    'GateGreek': (gate_greek, 1),
    'GateNorse': (gate_norse, 1),
    'GateEgyptian': (gate_egyptian, 1),
}


def kit_piece(name, build):
    """Builds one piece, gathers its parts under an empty Kit_<name>, with its pet radius."""
    OBSTACLES.clear()
    build()
    parts = flush()
    root = bpy.data.objects.new('Kit_' + name, None)
    zcoll().objects.link(root)
    root['r'] = float(max((r for _, _, r in OBSTACLES), default=0.0))
    for ob in parts:
        ob.name = 'Kit_%s_%s' % (name, ob.name[3:])  # Map<Material> -> Kit_<name>_<Material>
        ob.parent = root
    return root


def build_kit():
    clear()
    for o in list(bpy.data.objects):
        if o.type == 'EMPTY' and o.users == 0:
            bpy.data.objects.remove(o)
    for name, (build, variants) in PIECES.items():
        for v in range(variants):
            rng.seed(7 + 101 * v + sum(map(ord, name)))  # fixed per piece and variant
            kit_piece(name if variants == 1 else '%s%d' % (name, v), build)
    for realm in ('greek', 'norse', 'egyptian'):
        top = altar(realm)  # its base parts go to BATCH, the top is finished on its own
        root = kit_piece('Altar' + realm.capitalize(), lambda: None)
        top.parent = root
    bench()
    root = kit_piece('Bench', lambda: None)
    for g in GLOW:
        m = bpy.data.materials.get(g)
        bsdf = m and m.node_tree.nodes.get('Principled BSDF')
        if bsdf:
            bsdf.inputs['Emission Color'].default_value = srgb(PALETTE[g])
            bsdf.inputs['Emission Strength'].default_value = 3.0
