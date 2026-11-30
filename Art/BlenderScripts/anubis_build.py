# Anubis: jackal-headed Egyptian god of the dead. Black jackal head with tall ears and glowing gold eyes,
# striped lappets, a broad collar, a linen kilt with a gold apron, a was-sceptre and an ankh.
# Run through run.py with CHAR = 'Anubis'.
import math
from mathutils import Vector, Matrix

EXTRA_BONES = {
    'Jackal': ['head'], 'Snout': ['head'], 'Ear': ['head'], 'Lappet': ['head', 'chest'], 'Diadem': ['head'],
    'Sceptre': ['handslot.r'], 'Ankh': ['handslot.l'],
    'Collar': ['chest'],
    'Kilt': ['hips', 'spine', 'upperleg.l', 'upperleg.r'],
    'Apron': ['hips'],
    'Girdle': ['hips', 'spine'],
    'Cuff': ['lowerarm.?', 'wrist.?'],
    'Armlet': ['upperarm.?'],
}
NO_OUTLINE = ('Eye', 'Nose', 'Pec')
DARK = 'Jackal'
HC = Vector((0, 0.08, 1.33))  # cranium centre


def build_head():
    ellipsoid('JackalSkull', HC, (0.36, 0.35, 0.36), DARK, seg=24, rings=14)
    # Long snout reaching forward and a little down, with a black nose tip. Kept below the eyes.
    pts = [(0, -0.06, 1.23), (0, -0.30, 1.19), (0, -0.50, 1.15), (0, -0.64, 1.13)]
    loft('Snout', pts, [(0.17, 0.15), (0.13, 0.115), (0.09, 0.08), (0.05, 0.045)], DARK, seg=14, subsurf=1,
         up=(0, 0, 1))
    ellipsoid('Nose', (0, -0.675, 1.14), (0.05, 0.045, 0.04), 'Ink', seg=10, rings=8)
    loft('SnoutJaw', [(0, -0.08, 1.13), (0, -0.30, 1.10), (0, -0.48, 1.09)], [(0.12, 0.06), (0.09, 0.05), (0.05, 0.035)],
         DARK, seg=10, subsurf=1, up=(1, 0, 0))
    for s in (1, -1):
        sx = 'L' if s > 0 else 'R'
        # Tall pointed ears, thin front to back, gold inside.
        base, tip = Vector((s * 0.19, 0.12, 1.58)), Vector((s * 0.27, 0.15, 2.06))
        mid = base.lerp(tip, 0.45) + Vector((s * 0.02, 0, 0))
        loft('Ear' + sx, [base, mid, tip], [(0.12, 0.05), (0.09, 0.04), (0.006, 0.006)], DARK, seg=10, subsurf=1,
             frame=lambda i, p, t: (1, 0, 0))
        inner = [p + Vector((0, -0.03, 0)) for p in (base.lerp(tip, 0.1), base.lerp(tip, 0.5), base.lerp(tip, 0.88))]
        loft('EarInner' + sx, inner, [(0.07, 0.02), (0.055, 0.02), (0.006, 0.006)], 'Gold', seg=8, subsurf=0,
             frame=lambda i, p, t: (1, 0, 0))
        # Almond eyes, slanted, glowing gold.
        p = Vector((s * 0.15, -0.235, 1.42))
        nrm = (p - HC).normalized()
        ellipsoid('Eye' + sx, p, (0.085, 0.022, 0.042), 'EyeGold', rot=face_rot(nrm, roll=s * -0.35), seg=12, rings=8)
    # Gold diadem round the skull.
    ring('Diadem', (0, HC.y + 0.01, 1.53), 0.30, 0.29, 0.02, 'Gold', flat=1.8, seg=28, tseg=6)
    # Striped lappets: flat bands from behind the ears down onto the chest, lapis and gold.
    for s in (1, -1):
        sx = 'L' if s > 0 else 'R'
        ctrl = [Vector((s * 0.34, 0.17, 1.50)), Vector((s * 0.40, 0.07, 1.27)), Vector((s * 0.34, -0.07, 1.05)),
                Vector((s * 0.23, -0.21, 0.91))]
        path = catmull(ctrl, 8)
        n = len(path)
        cuts = [round(n * k / 7) for k in range(8)]
        for k in range(7):
            seg_pts = path[cuts[k]:cuts[k + 1] + 1]
            w = 0.12 - 0.008 * k
            loft('Lappet%s%d' % (sx, k), seg_pts, [(w, 0.028)] * len(seg_pts), 'Gold' if k % 2 else 'Royal', seg=6,
                 subsurf=0, bone='head', frame=lambda i, p, t, s=s: Vector((s, -0.35, 0)).normalized())
    # Back flap of the headdress.
    path = catmull([Vector((0, 0.43, 1.45)), Vector((0, 0.46, 1.25)), Vector((0, 0.40, 1.05))], 10)
    n = len(path)
    cuts = [round(n * k / 5) for k in range(6)]
    for k in range(5):
        seg_pts = path[cuts[k]:cuts[k + 1] + 1]
        w = 0.24 - 0.012 * k
        loft('LappetBack%d' % k, seg_pts, [(w, 0.028)] * len(seg_pts), 'Gold' if k % 2 else 'Royal', seg=6,
             subsurf=0, bone='head', frame=lambda i, p, t: Vector((0, 1, 0)))


def build_dress():
    # Broad collar: a flared shell over the shoulders with bands of gold, lapis and turquoise.
    prof = [(0.985, 0.17, 0.145), (0.93, 0.29, 0.235), (0.875, 0.36, 0.29)]
    bm, _ = shell_bm(prof, 0.985, 0.875, seg=36, rows=6)
    ob = finish('Collar', bm, 'Gold')
    sol = ob.modifiers.new('Solidify', 'SOLIDIFY')
    sol.thickness = 0.018
    sol.offset = 1.0
    for k, m in enumerate(('Royal', 'Turquoise', 'Royal', 'Gold')):
        z = 0.97 - 0.028 * k
        rx, ry = lerp_profile(prof, z)
        ring('CollarBand%d' % k, (0, Y0, z), rx + 0.022, ry + 0.022, 0.011, m, flat=1.0, seg=36, tseg=4)
    # Kilt (shendyt) with folds, a girdle and a gold apron down the front.
    prof = [(0.58, 0.27, 0.215), (0.45, 0.285, 0.23), (0.32, 0.32, 0.265), (0.24, 0.335, 0.28)]
    bm, _ = shell_bm(prof, 0.58, 0.24, seg=40, rows=8, mod=lambda t, a: 1.0 + 0.04 * t * math.sin(14 * a))
    ob = finish('Kilt', bm, 'Linen')
    sol = ob.modifiers.new('Solidify', 'SOLIDIFY')
    sol.thickness = 0.012
    sol.offset = 1.0
    ring('Girdle', (0, Y0, 0.56), 0.29, 0.235, 0.024, 'Gold', flat=1.8, seg=36, tseg=6)
    ring('GirdleBand', (0, Y0, 0.525), 0.292, 0.237, 0.012, 'Royal', flat=1.2, seg=36, tseg=6)
    loft('Apron', [(0, Y0 - 0.25, 0.54), (0, Y0 - 0.30, 0.30)], [(0.012, 0.085), (0.012, 0.12)], 'Gold', seg=4,
         subsurf=0, frame=lambda i, p, t: (0, -1, 0))
    for k in range(3):
        z = 0.48 - k * 0.07
        loft('ApronStripe%d' % k, [(-0.1, Y0 - 0.275 - 0.0025 * k * 4, z), (0.1, Y0 - 0.275 - 0.0025 * k * 4, z)],
             [(0.01, 0.006)] * 2, 'Royal', seg=4, subsurf=0, up=(0, -1, 0))
    for s in (1, -1):
        sx = 'L' if s > 0 else 'R'
        ring('Armlet' + sx, (s * 0.26, Y0 + 0.005, 0.835), 0.118, 0.112, 0.016, 'Gold', axis='X', seg=16, tseg=5, flat=1.8)
        loft('Cuff' + sx, [(s * 0.47, Y0 + 0.005, 0.83), (s * 0.55, Y0 + 0.005, 0.83)], [(0.095, 0.09), (0.085, 0.08)],
             'Gold', seg=16, subsurf=0)
        ring('CuffBand' + sx, (s * 0.51, Y0 + 0.005, 0.83), 0.096, 0.092, 0.008, 'Royal', axis='X', seg=16, tseg=4)


def build_sceptre():
    arm = bpy.data.objects['Rig_Medium']
    grip = (arm.matrix_world @ arm.data.bones['handslot.r'].matrix_local).translation.copy()
    R = slot_turn('r')
    H = (R @ Vector((-0.08, -0.12, 1)).normalized()).normalized()   # up in idle
    X = (R @ Vector((1, 0, 0))).normalized()
    X = (X - H * X.dot(H)).normalized()
    top = grip + H * 1.42
    loft('Sceptre', [grip - H * 0.40, top], [(0.03, 0.03), (0.032, 0.032)], 'Gold', seg=8, subsurf=0, up=tuple(X))
    # Forked foot.
    for e in (1, -1):
        loft('SceptreFork%s' % ('A' if e > 0 else 'B'),
             [grip - H * 0.38, grip - H * 0.46 + X * e * 0.05, grip - H * 0.52 + X * e * 0.06],
             [(0.024, 0.024), (0.02, 0.02), (0.012, 0.012)], 'Gold', seg=6, subsurf=0, up=tuple(X))
    # Angled animal head on top.
    T = H.cross(X).normalized()
    head = top + H * 0.03 + X * 0.08
    basis = Matrix((X, H, T)).transposed() @ Matrix.Rotation(0.45, 3, 'Z')
    box('SceptreHead', head, (0.22, 0.07, 0.07), 'Gold', subsurf=0, bevel=0.012, basis=basis)
    box('SceptreEar', top + H * 0.08, (0.04, 0.09, 0.05), 'Gold', subsurf=0, bevel=0.008,
        basis=Matrix((X, H, T)).transposed())
    for k, d in enumerate((0.0, 0.5, 1.0)):
        loft('SceptreBand%d' % k, [grip + H * (d - 0.015), grip + H * (d + 0.015)], [(0.038, 0.038)] * 2, 'Royal', seg=8,
             subsurf=0, up=tuple(X))


def build_ankh():
    arm = bpy.data.objects['Rig_Medium']
    grip = (arm.matrix_world @ arm.data.bones['handslot.l'].matrix_local).translation.copy()
    R = slot_turn('l')
    D = (R @ Vector((0, 0, -1))).normalized()   # hangs down in idle, held by the loop
    X = (R @ Vector((1, 0, 0))).normalized()
    X = (X - D * X.dot(D)).normalized()
    ring_in_plane('AnkhLoop', grip + D * 0.02, X, D, 0.055, 0.075, 0.018, 'Gold', seg=18, tseg=6)
    loft('AnkhBar', [grip + D * 0.11 - X * 0.10, grip + D * 0.11 + X * 0.10], [(0.02, 0.02)] * 2, 'Gold', seg=6,
         subsurf=0, up=tuple(D))
    loft('AnkhStem', [grip + D * 0.10, grip + D * 0.30], [(0.022, 0.022), (0.03, 0.022)], 'Gold', seg=6, subsurf=0,
         up=tuple(X))


def build_all():
    clear()
    build_body(skin=DARK, fist=DARK, feet='sandals', head=False)
    build_head()
    build_dress()
    build_sceptre()
    build_ankh()
