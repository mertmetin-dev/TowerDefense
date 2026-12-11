# The animal enemies: Wolf, Locust, Scarab and Apep. Built like the pets (pets_build.py, whose helpers this uses):
# rigid parts under named pivots, no skeleton. <Critter>_Body at the origin; under it _Head, _Tail, _Leg0.._Leg5
# (left/right pairs front to back: even = left (+X), odd = right), _WingL/_WingR, and for Apep a chain
# _Seg1.._SegN behind the head, each under the one before. The game (src/critters.js) turns them to walk, buzz and
# slither. They face -Y here (+Z in the game). Run through make_critter.py with CRITTER = 'Wolf' / ...
import math
from mathutils import Vector, Matrix

PALETTE.update({
    'WolfFur': 0x6e7a8a, 'WolfDark': 0x444c5a, 'WolfLight': 0xbcc5cf,
    'LocustGreen': 0x98bd4c, 'LocustDark': 0x5d7d2c, 'LocustWing': 0xd3e09c, 'LocustEye': 0xff6a3a,
    'ScarabShell': 0x3e74c0, 'ScarabDark': 0x22406e,
    'ApepBody': 0x4e2a72, 'ApepDark': 0x2e1848, 'ApepBellyLight': 0xc6a6de, 'Fang': 0xf4efe4, 'ApepEye': 0xff4a6a,
})
GLOWS.update({'LocustEye', 'ApepEye', 'EyeGold'})
NO_OUTLINE = ('Eye', 'Pupil', 'Nose', 'Fang', 'Tooth', 'Antenna', 'Claw')
PARENTS = {}  # pivot -> the pivot it hangs from (Body when not listed)


def glow_eye_pair(c, r, spread, up, size, matname, bone='Head'):
    eye_pair(c, r, spread, up, size, iris=matname, bone=bone, shine=False)


def leg(i, hip, foot, r, matname, knee_out=0.0, claw=None):
    """A leg from the hip pivot down to the foot, bending out at the knee by knee_out."""
    b = 'Leg%d' % i
    pivot(b, hip)
    hip, foot = Vector(hip), Vector(foot)
    side = 1 if hip.x >= 0 else -1
    knee = hip.lerp(foot, 0.45) + Vector((side * knee_out, 0, knee_out * 0.6))
    pts = catmull([hip, knee, foot], 3)
    loft('Leg%dLimb' % i, pts, [(r, r)] * (len(pts) - 1) + [(r * 0.7, r * 0.7)], matname, seg=6, subsurf=0, bone=b)
    if claw:
        ellipsoid('Paw%d' % i, foot + Vector((0, -0.03, 0.01)), (r * 1.3, r * 1.6, r * 0.8), claw, seg=8, rings=6, bone=b)


def build_wolf():
    # Fenrir's brood: lean and long-snouted, slate-grey with a dark back and pale belly, a broken iron collar.
    pivot('Body', (0, 0, 0))
    ellipsoid('Torso', (0, 0.02, 0.5), (0.19, 0.42, 0.2), 'WolfFur', seg=14, rings=9)
    ellipsoid('Back', (0, 0.06, 0.6), (0.14, 0.36, 0.1), 'WolfDark', seg=12, rings=6)
    ellipsoid('Belly', (0, 0.0, 0.38), (0.13, 0.3, 0.08), 'WolfLight', seg=10, rings=6)
    blobs('Ruff', [((s * 0.12, -0.32, 0.56), 0.13) for s in S2] + [((0, -0.34, 0.66), 0.14), ((0, -0.36, 0.46), 0.12)],
          'WolfFur', res=0.024, decimate=0.35)
    tilted_ring('Collar', (0, -0.36, 0.58), 0.16, 0.025, 'DarkIron', tilt=0.6, ry=0.14, flat=1.4, seg=14)
    for k in range(2):
        loft('ChainLink%d' % k, [Vector((0.04 + 0.05 * k, -0.48 - 0.04 * k, 0.48 - 0.07 * k)),
                                 Vector((0.06 + 0.05 * k, -0.5 - 0.04 * k, 0.43 - 0.07 * k))], [(0.02, 0.02)] * 2,
             'DarkIron', seg=6, subsurf=0)
    for i, (s, y) in enumerate(((1, -0.26), (-1, -0.26), (1, 0.28), (-1, 0.28))):
        leg(i, (s * 0.11, y, 0.44), (s * 0.12, y - 0.03, 0.03), 0.05, 'WolfFur', knee_out=0.0, claw='WolfDark')
    c = Vector((0, -0.52, 0.72))
    pivot('Head', c + Vector((0, 0.12, -0.06)))
    ellipsoid('Skull', c, (0.17, 0.18, 0.15), 'WolfFur', seg=12, rings=8, bone='Head')
    loft('Snout', [c + Vector((0, -0.1, -0.03)), c + Vector((0, -0.24, -0.05)), c + Vector((0, -0.32, -0.06))],
         [(0.1, 0.08), (0.075, 0.06), (0.05, 0.045)], 'WolfLight', seg=8, subsurf=0, bone='Head')
    ellipsoid('Nose', c + Vector((0, -0.34, -0.04)), (0.035, 0.025, 0.025), 'Black', seg=8, rings=6, bone='Head')
    for s in S2:
        cone('Ear' + sx(s), c + Vector((s * 0.09, 0.03, 0.1)), c + Vector((s * 0.13, 0.06, 0.3)), 0.07, 'WolfDark',
             flat=0.45, seg=5, tip_r=0.01, bone='Head', up=(1, 0, 0))
        cone('Fang' + sx(s), c + Vector((s * 0.04, -0.27, -0.09)), c + Vector((s * 0.04, -0.27, -0.15)), 0.014, 'Fang',
             seg=5, tip_r=0.003, bone='Head')
    glow_eye_pair(c, 0.17, 0.08, 0.04, 0.035, 'EyeGold')
    base = Vector((0, 0.4, 0.58))
    pivot('Tail', base)
    pts = catmull([base, base + Vector((0, 0.18, 0.02)), base + Vector((0, 0.34, -0.1)), base + Vector((0, 0.42, -0.24))], 3)
    n = len(pts)
    loft('TailBrush', pts, [(0.05 + 0.05 * math.sin(math.pi * k / (n - 1)),) * 2 for k in range(n)], 'WolfDark', seg=7,
         subsurf=0, bone='Tail')


def build_locust():
    # A plague locust of Egypt the size of a dog: green and olive, big glowing compound eyes, folded wings,
    # long jumping legs behind.
    pivot('Body', (0, 0, 0))
    ellipsoid('Thorax', (0, -0.08, 0.42), (0.15, 0.2, 0.15), 'LocustGreen', seg=12, rings=8)
    ellipsoid('Pronotum', (0, -0.1, 0.5), (0.15, 0.16, 0.09), 'LocustDark', seg=10, rings=6)
    loft('Abdomen', [Vector((0, 0.08, 0.42)), Vector((0, 0.3, 0.4)), Vector((0, 0.55, 0.34))],
         [(0.12, 0.12), (0.11, 0.1), (0.04, 0.04)], 'LocustGreen', seg=10, subsurf=0)
    for k in range(4):
        ring('AbdomenBand%d' % k, (0, 0.14 + 0.1 * k, 0.415 - 0.018 * k), 0.122 - 0.012 * k, 0.11 - 0.012 * k, 0.012,
             'LocustDark', axis='Y', seg=12, tseg=4)
    c = Vector((0, -0.34, 0.5))
    pivot('Head', c + Vector((0, 0.1, 0)))
    ellipsoid('HeadCap', c, (0.12, 0.13, 0.15), 'LocustGreen', seg=10, rings=8, bone='Head')
    for s in S2:
        ellipsoid('Eye' + sx(s), c + Vector((s * 0.1, -0.02, 0.05)), (0.055, 0.06, 0.07), 'LocustEye', seg=10, rings=8,
                  bone='Head')
        loft('Antenna' + sx(s), [c + Vector((s * 0.04, -0.1, 0.1)), c + Vector((s * 0.1, -0.22, 0.3)),
                                 c + Vector((s * 0.16, -0.26, 0.42))], [(0.012, 0.012)] * 2 + [(0.006, 0.006)], 'LocustDark',
             seg=5, subsurf=0, bone='Head')
        ellipsoid('Mandible' + sx(s), c + Vector((s * 0.04, -0.1, -0.1)), (0.035, 0.03, 0.04), 'LocustDark', seg=8, rings=6,
                  bone='Head')
    for s, nm in ((1, 'WingL'), (-1, 'WingR')):
        root = Vector((s * 0.06, -0.06, 0.55))
        pivot(nm, root)
        pts = [root, root + Vector((s * 0.06, 0.25, 0.02)), root + Vector((s * 0.05, 0.52, -0.04)),
               root + Vector((s * 0.02, 0.62, -0.08))]
        loft(nm + 'Blade', pts, [(0.03, 0.006), (0.09, 0.008), (0.08, 0.008), (0.02, 0.005)], 'LocustWing', seg=6,
             subsurf=0, bone=nm, frame=lambda i, p, t: Vector((1, 0, 0)))
    # Two short front pairs and the long folded jumping legs behind.
    for i, (s, y) in enumerate(((1, -0.2), (-1, -0.2), (1, -0.04), (-1, -0.04))):
        leg(i, (s * 0.1, y, 0.36), (s * 0.24, y - 0.06, 0.02), 0.025, 'LocustDark', knee_out=0.08)
    for i, s in ((4, 1), (5, -1)):
        hip = Vector((s * 0.12, 0.08, 0.38))
        pivot('Leg%d' % i, hip)
        knee = hip + Vector((s * 0.06, 0.22, 0.24))
        foot = hip + Vector((s * 0.1, 0.36, -0.36))
        loft('Thigh%d' % i, [hip, knee], [(0.05, 0.035), (0.025, 0.02)], 'LocustGreen', seg=6, subsurf=0, bone='Leg%d' % i,
             frame=lambda i_, p, t: Vector((1, 0, 0)))
        loft('Shin%d' % i, [knee, foot], [(0.02, 0.02), (0.014, 0.014)], 'LocustDark', seg=6, subsurf=0, bone='Leg%d' % i)


def build_scarab():
    # A sacred beetle grown big: a domed blue shell split down the middle, gold edges, a toothed head, six dark legs.
    pivot('Body', (0, 0, 0))
    for s in S2:
        ellipsoid('Shell' + sx(s), (s * 0.085, 0.06, 0.3), (0.1, 0.27, 0.15), 'ScarabShell', seg=12, rings=8)
        loft('ShellRim' + sx(s), [Vector((s * 0.18, -0.12, 0.26)), Vector((s * 0.19, 0.06, 0.26)),
                                  Vector((s * 0.12, 0.28, 0.26))], [(0.014, 0.014)] * 3, 'Gold', seg=5, subsurf=0)
    ellipsoid('Belly', (0, 0.04, 0.2), (0.16, 0.26, 0.08), 'ScarabDark', seg=10, rings=6)
    ellipsoid('Pronotum', (0, -0.2, 0.27), (0.17, 0.1, 0.11), 'ScarabShell', seg=10, rings=6)
    c = Vector((0, -0.33, 0.22))
    pivot('Head', c + Vector((0, 0.06, 0)))
    ellipsoid('HeadPlate', c, (0.13, 0.08, 0.06), 'ScarabDark', seg=10, rings=6, bone='Head')
    for k in range(5):
        x = -0.08 + 0.04 * k
        cone('Tooth%d' % k, c + Vector((x, -0.06, 0.0)), c + Vector((x * 1.2, -0.12, 0.01)), 0.02, 'Gold', seg=4,
             tip_r=0.003, bone='Head')
    glow_eye_pair(c + Vector((0, 0, 0.01)), 0.1, 0.09, 0.02, 0.022, 'EyeGold')
    for i, (s, y) in enumerate(((1, -0.18), (-1, -0.18), (1, 0.0), (-1, 0.0), (1, 0.18), (-1, 0.18))):
        leg(i, (s * 0.12, y, 0.2), (s * 0.3, y + (y * 0.4), 0.02), 0.022, 'ScarabDark', knee_out=0.07)


def build_apep():
    # Apep, the serpent of chaos: a huge horned head held high, glowing eyes and fangs, a body of dark violet
    # scales with a pale belly, in a chain of segments that the game sways into a slither.
    pivot('Body', (0, 0, 0))
    n = 9
    rad = [0.24 * (1 - 0.8 * k / n) + 0.02 for k in range(n + 1)]
    rad[n] = 0.03
    spine = []
    for k in range(n + 1):
        z = (0.86, 0.52, 0.3)[k] if k < 3 else rad[k] * 0.95
        spine.append(Vector((0, -0.3 + 0.34 * k, z)))
    prev = None
    for k in range(n):
        name = 'Seg%d' % k if k else 'Neck'
        pivot(name, spine[k])
        if prev:
            PARENTS[name] = prev
        prev = name
        a0, a1 = spine[k], spine[k + 1]
        d = (a1 - a0).normalized()
        # Each piece reaches into the next, so the body stays whole when the game bends the chain.
        loft('Coil%d' % k, [a0 - d * 0.06, a0.lerp(a1, 0.5), a1 + d * (0.1 if k < n - 1 else 0.0)],
             [(rad[k], rad[k] * 0.9), ((rad[k] + rad[k + 1]) / 2,) * 2, (rad[k + 1] * 1.02, rad[k + 1] * 0.92)],
             'ApepBody', seg=12, subsurf=0, bone=name)
        m = a0.lerp(a1, 0.5)
        ellipsoid('BellyPlate%d' % k, m + Vector((0, 0, -rad[k] * 0.62)), (rad[k] * 0.62, 0.17, rad[k] * 0.32),
                  'ApepBellyLight', seg=8, rings=6, bone=name)
        if k % 2 == 1:
            cone('Spine%d' % k, m + Vector((0, 0, rad[k] * 0.8)), m + Vector((0, 0.08, rad[k] * 0.8 + 0.12)), 0.05,
                 'ApepDark', seg=4, tip_r=0.005, bone=name)
    c = Vector((0, -0.46, 1.02))
    pivot('Head', c + Vector((0, 0.14, -0.12)))
    PARENTS['Head'] = 'Neck'
    loft('Hood', [Vector((0, -0.26, 0.55)), Vector((0, -0.28, 0.78)), Vector((0, -0.3, 0.98))],
         [(0.2, 0.05), (0.42, 0.06), (0.26, 0.05)], 'ApepDark', seg=10, subsurf=0, bone='Neck',
         frame=lambda i, p, t: Vector((1, 0, 0)))
    for s_ in S2:
        ellipsoid('HoodEye' + sx(s_), (s_ * 0.2, -0.33, 0.8), (0.06, 0.02, 0.07), 'ApepEye', seg=8, rings=6, bone='Neck')
    ellipsoid('Skull', c, (0.27, 0.3, 0.2), 'ApepBody', seg=12, rings=8, bone='Head')
    loft('Jaw', [c + Vector((0, 0.05, -0.12)), c + Vector((0, -0.28, -0.14))], [(0.2, 0.08), (0.1, 0.05)], 'ApepBellyLight',
         seg=8, subsurf=0, bone='Head')
    for s in S2:
        cone('Horn' + sx(s), c + Vector((s * 0.15, 0.08, 0.12)), c + Vector((s * 0.3, 0.32, 0.36)), 0.06, 'ApepDark', seg=5,
             tip_r=0.008, bone='Head')
        cone('Fang' + sx(s), c + Vector((s * 0.09, -0.24, -0.12)), c + Vector((s * 0.09, -0.25, -0.26)), 0.028, 'Fang',
             seg=5, tip_r=0.004, bone='Head')
        ellipsoid('Eye' + sx(s), c + Vector((s * 0.17, -0.16, 0.07)), (0.06, 0.05, 0.035), 'ApepEye',
                  rot=(0, s * 0.3, 0), seg=10, rings=6, bone='Head')
        ellipsoid('Brow' + sx(s), c + Vector((s * 0.16, -0.13, 0.12)), (0.09, 0.07, 0.03), 'ApepDark',
                  rot=(0, s * -0.35, 0), seg=8, rings=6, bone='Head')


def attach_chain():
    """Like attach() in pets_build.py, but a pivot hangs from its PARENTS entry (Body when not listed)."""
    objs = list(zcoll().objects)
    piv = {o.name.split('_', 1)[1]: o for o in objs if o.type == 'EMPTY'}
    body = piv['Body']
    for name, e in piv.items():
        if e is not body:
            e.parent = piv[PARENTS.get(name, 'Body')]
            e.matrix_parent_inverse = e.parent.matrix_world.inverted()
            bpy.context.view_layer.update()
    for o in objs:
        if o.type != 'MESH':
            continue
        p = piv[o.get('bone', 'Body')]
        o.parent = p
        o.matrix_parent_inverse = p.matrix_world.inverted()


CRITTERS = {'Wolf': build_wolf, 'Locust': build_locust, 'Scarab': build_scarab, 'Apep': build_apep}


def build_all():
    clear()
    for o in list(bpy.data.objects):
        if o.type == 'EMPTY' and o.users == 0:
            bpy.data.objects.remove(o)
    PARENTS.clear()
    CRITTERS[PET]()
    attach_chain()
