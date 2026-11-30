# Builds Zeus part by part. Run with exec() after zeus_lib.py and common.py.
import math
from mathutils import Vector

def build_hair():
    hair = [
        ((0, 0.17, 1.50), (0.43, 0.40, 0.30)),   # crown; the forehead stays clear
        ((0, 0.28, 1.25), (0.40, 0.25, 0.32)),   # back
        ((0, 0.30, 1.02), (0.33, 0.18, 0.18)),   # nape
        ((0, 0.37, 0.88), 0.09),
        ((0, -0.20, 1.64), 0.08),
        ((0, 0.08, 1.78), 0.10),
    ]
    for s in SIDES:
        hair += [
            ((s * 0.37, 0.10, 1.30), 0.13),       # locks over the ears
            ((s * 0.37, 0.02, 1.17), 0.11),
            ((s * 0.15, 0.36, 0.90), 0.09),       # curls at the back hem
            ((s * 0.28, 0.30, 0.95), 0.09),
            ((s * 0.13, -0.20, 1.61), 0.08),      # fringe curls
            ((s * 0.26, -0.14, 1.56), 0.08),
            ((s * 0.20, 0.00, 1.72), 0.10),
        ]
    for z in (0.98, 1.12, 1.26, 1.40):
        for x in (-0.27, -0.13, 0.0, 0.13, 0.27):
            x2 = x + (0.065 if round(z * 100) % 28 else 0.0)
            q = 1 - (x2 / 0.40) ** 2 - ((z - 1.25) / 0.32) ** 2
            if q <= 0.05:
                continue
            y = 0.28 + 0.25 * math.sqrt(q)
            hair.append(((x2, y - 0.02, z), 0.075))
    blobs('Hair', hair, 'Hair', res=0.026, decimate=0.18, bone='head')
    beard = [
        ((0, -0.23, 1.10), (0.25, 0.12, 0.13)),
        ((0, -0.24, 0.97), (0.22, 0.13, 0.14)),
        ((0, -0.22, 0.85), (0.15, 0.11, 0.11)),
        ((0, -0.20, 0.70), 0.07),
        ((0, -0.35, 0.95), 0.06),
    ]
    for s in SIDES:
        beard += [
            ((s * 0.08, -0.21, 0.74), 0.07),
            ((s * 0.27, -0.10, 1.14), 0.11),      # sideburns into the hair
            ((s * 0.20, -0.20, 0.96), 0.10),
            ((s * 0.12, -0.33, 1.02), 0.06),
            ((s * 0.10, -0.31, 0.88), 0.06),
        ]
    blobs('Beard', beard, 'Hair', res=0.022, decimate=0.26, bone='head')


ROBE_PROF = [(1.00, 0.16, 0.14), (0.93, 0.29, 0.20), (0.86, 0.345, 0.235), (0.78, 0.345, 0.24), (0.68, 0.315, 0.23),
             (0.55, 0.275, 0.215), (0.42, 0.27, 0.22), (0.30, 0.31, 0.26), (0.21, 0.335, 0.285)]
HEM = 0.21


def robe_top(a):
    # Over the left shoulder (+X, a = 0), under the right arm (a = pi).
    return 0.70 + 0.27 * ((1 + math.cos(a)) / 2) ** 1.3


def robe_folds(t, a):
    amp = 0.07 * max(0.0, (t - 0.5) / 0.5) ** 1.2
    return 1.0 + amp * math.sin(9 * a + 0.6) + amp * 0.4 * math.sin(17 * a)


def build_clothes():
    # Chiton: one shell from the diagonal neckline to the hem, folds growing toward the hem.
    bm, grid = shell_bm(ROBE_PROF, robe_top, HEM, seg=48, rows=12, mod=robe_folds)
    ob = finish('Robe', bm, 'Robe', subsurf=0)
    sol = ob.modifiers.new('Solidify', 'SOLIDIFY')
    sol.thickness = 0.012
    sol.offset = 1.0
    # Gold trims along the neckline and the hem.
    top_pts, hem_pts = [], []
    for k in range(48):
        a = 2 * math.pi * k / 48
        zt = robe_top(a)
        rx, ry = lerp_profile(ROBE_PROF, zt)
        top_pts.append((math.cos(a) * (rx + 0.012), Y0 + math.sin(a) * (ry + 0.012), zt))
        rx, ry = lerp_profile(ROBE_PROF, HEM)
        s = robe_folds(1.0, a)
        hem_pts.append((math.cos(a) * (rx * s + 0.006), Y0 + math.sin(a) * (ry * s + 0.006), HEM + 0.01))
    loft('RobeTrim', top_pts, [(0.026, 0.014)] * 48, 'Gold', seg=6, closed=True, subsurf=0,
         frame=lambda i, p, t: (0, 0, 1))
    loft('HemTrim', hem_pts, [(0.03, 0.012)] * 48, 'Gold', seg=6, closed=True, subsurf=0,
         frame=lambda i, p, t: (0, 0, 1))
    # Royal blue sash at the waist with a gold medallion.
    rx, ry = lerp_profile(ROBE_PROF, 0.50)
    ring('Sash', (0, Y0, 0.50), rx + 0.02, ry + 0.02, 0.022, 'Royal', flat=2.6, seg=40, tseg=8, subsurf=0)
    front = Y0 - (ry + 0.045)
    loft('Buckle', [(0, front + 0.02, 0.50), (0, front - 0.012, 0.50)], [(0.075, 0.075), (0.07, 0.07)], 'Gold', seg=24, subsurf=1)
    ring('BuckleRim', (0, front - 0.012, 0.50), 0.07, 0.07, 0.011, 'Gold', axis='Y', seg=18, tseg=5)
    # Sash ends hanging at the left hip.
    for k, (dx, ln) in enumerate(((0.0, 0.26), (0.06, 0.22))):
        x = 0.17 + dx
        pts = catmull([(x, Y0 - ry - 0.03, 0.47), (x + 0.02, Y0 - ry - 0.05, 0.40), (x + 0.03, Y0 - ry - 0.07, 0.47 - ln)], steps=4)
        n = len(pts)
        loft('SashEnd%d' % k, pts, [(0.045 + 0.012 * i / n, 0.008) for i in range(n)], 'Royal', seg=8, subsurf=0,
             frame=lambda i, p, t: (1, 0, 0))
    # Cape behind, from shoulder to shoulder.
    cape_prof = [(0.95, 0.30, 0.24), (0.80, 0.36, 0.28), (0.50, 0.40, 0.32), (0.15, 0.44, 0.36)]
    cape_folds = lambda t, a: 1.0 + 0.06 * t * math.sin(7 * a + 1.0)
    bm, _ = shell_bm(cape_prof, lambda a: 0.95, lambda a: 0.15 + 0.04 * math.sin(a), seg=24, rows=10,
                     mod=cape_folds, a0=math.radians(5), a1=math.radians(175), closed=False)
    cape = finish('Cape', bm, 'Royal', subsurf=0)
    cape.data.materials.append(mat('RoyalDark'))
    sol = cape.modifiers.new('Solidify', 'SOLIDIFY')
    sol.thickness = 0.018
    sol.material_offset = 1
    sol.material_offset_rim = 1
    # Clasps holding the cape, gold shoulder guard on the left.
    for s in SIDES:
        loft('Clasp' + sfx(s), [(s * 0.27, Y0 - 0.13, 0.92), (s * 0.28, Y0 - 0.18, 0.92)], [(0.05, 0.05), (0.045, 0.045)],
             'Gold', seg=20, subsurf=1)
    ellipsoid('Pauldron', (0.24, Y0, 0.91), (0.14, 0.15, 0.08), 'Gold', rot=(0, -0.45, 0), seg=18, rings=9)
    ring('PauldronRim', (0.24, Y0, 0.90), 0.135, 0.145, 0.014, 'Gold', seg=22, tseg=5)
    # Bracers and an armband.
    for s in SIDES:
        loft('Bracer' + sfx(s), [(s * 0.40, Y0 + 0.005, 0.83), (s * 0.53, Y0 + 0.005, 0.83)], [(0.10, 0.095), (0.088, 0.083)],
             'Gold', seg=18, subsurf=1)
        for x, r in ((0.40, 0.103), (0.53, 0.09)):
            ring('BracerRim%s%d' % (sfx(s), int(x * 100)), (s * x, Y0 + 0.005, 0.83), r, r, 0.012, 'Gold', axis='X', seg=16, tseg=5)
    ring('ArmBand', (-0.27, Y0 + 0.005, 0.835), 0.115, 0.11, 0.014, 'Gold', axis='X', seg=16, tseg=5, flat=1.6)


def build_laurel():
    import bmesh as _bm
    bm = _bm.new()
    c = Vector((0, 0.13, 1.64))
    tilt = Matrix.Rotation(0.18, 4, 'X')
    rx, ry = 0.43, 0.395
    n = 11
    for s in SIDES:
        for k in range(n):
            # From the back (a = 90 deg) round to the front centre, leaves pointing forward.
            a = math.radians(90 + s * (8 + 160 * k / (n - 1)))
            p = Vector((math.cos(a) * rx, math.sin(a) * ry, 0))
            tang = Vector((-math.sin(a) * rx, math.cos(a) * ry, 0)).normalized() * -s
            out = Vector((math.cos(a), math.sin(a), 0))
            for side in (1, -1):
                # Leaves lie on the hair (normal = out), fanning up and down from the band.
                y_axis = (tang + Vector((0, 0, 0.6 * side))).normalized()
                z_axis = (out - y_axis * out.dot(y_axis)).normalized()
                x_axis = y_axis.cross(z_axis)
                R = Matrix((x_axis, y_axis, z_axis)).transposed().to_4x4()
                M = Matrix.Translation(c) @ tilt @ Matrix.Translation(p + out * 0.01) @ R
                leaf_into(bm, M, L=0.115 - 0.03 * k / n, W=0.045 - 0.012 * k / n, T=0.014)
    finish('Laurel', bm, 'Gold', smooth=True, bone='head')
    ring('LaurelBand', (0, 0, 0), rx, ry, 0.012, 'Gold', seg=24, tseg=4, bone='head')
    band = bpy.data.objects['LaurelBand']
    band.data.transform(Matrix.Translation(c) @ tilt)




# Rest-pose directions that make the bolt point up-forward in Idle_A, zigzag facing the front.
BOLT_DIR = tuple((slot_turn() @ Vector((-0.35, -0.35, 1)).normalized()).normalized())
BOLT_SIDE = tuple((slot_turn() @ Vector((1, 0, 0))).normalized())


def build_bolt():
    # Jagged bolt held in the right fist; its length runs along the hand slot (forward in T-pose).
    hand = Vector((-0.662, Y0, 0.80))
    length_dir = Vector(BOLT_DIR).normalized()
    side = Vector(BOLT_SIDE)
    side = (side - length_dir * side.dot(length_dir)).normalized()
    line = [(0.0, -0.16), (0.07, -0.02), (-0.06, 0.10), (0.08, 0.34), (-0.05, 0.48), (0.07, 0.70), (-0.01, 0.96)]
    width = [0.012, 0.05, 0.065, 0.07, 0.06, 0.045, 0.008]
    pts = [hand + length_dir * y + side * x for x, y in line]
    radii = [(w, w * 0.45) for w in width]
    loft('Bolt', pts, radii, 'Bolt', seg=6, subsurf=0, smooth=False, bone='handslot.r',
         frame=lambda i, p, t: side)


def build_all():
    clear()
    build_body()
    build_face()
    build_hair()
    build_clothes()
    build_laurel()
    build_bolt()
