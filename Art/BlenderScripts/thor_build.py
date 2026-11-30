# Thor: the red-bearded Norse storm god. Iron helmet with gold bands, braided beard, fur mantle,
# the belt of strength, iron gloves and a short-handled hammer. Run through run.py with CHAR = 'Thor'.
import math
from mathutils import Vector, Matrix

EXTRA_BONES = {
    'Helmet': ['head'], 'Braid': ['head'], 'Cheek': ['head'],
    'Hammer': ['handslot.r'],
    'Gauntlet': ['lowerarm.?', 'wrist.?', 'hand.?'],
    'ArmRing': ['upperarm.?'],
    'Mantle': ['chest', 'upperarm.l', 'upperarm.r'],
    'Brooch': ['chest'],
    'Tunic': ['hips', 'spine', 'chest', 'upperleg.l', 'upperleg.r'],
    'Mail': ['hips', 'upperleg.l', 'upperleg.r'],
    'Belt': ['hips', 'spine'],
    'BootCuff': ['lowerleg.?'],
    'Boot': ['lowerleg.?', 'foot.?', 'toes.?'],
    'Cloak': ['hips', 'spine', 'chest'],
}
NO_OUTLINE = ('Eye', 'Nose', 'MoustacheTip', 'Pec', 'Brow', 'BeltStud')
SKIN = 'SkinFair'
HEAD_C, HEAD_R = (0, 0.065, 1.31), (0.40, 0.38, 0.40)
RIM = 1.50


def build_helmet():
    # Rounded iron cap from the rim up, as stacked rings, with a thickness.
    c, r = Vector((0, 0.065, 1.33)), (0.44, 0.42, 0.43)
    zs = [RIM + (c.z + r[2] - RIM) * (1 - math.cos(math.pi / 2 * i / 9)) for i in range(10)]
    zs[-1] -= 0.002
    radii = []
    for z in zs:
        k = math.sqrt(max(0.0, 1 - ((z - c.z) / r[2]) ** 2))
        radii.append((max(0.02, r[0] * k), max(0.02, r[1] * k)))
    ob = loft('Helmet', [(0, c.y, z) for z in zs], radii, 'Iron', seg=32, caps=(False, True), subsurf=0, bone='head')
    sol = ob.modifiers.new('Solidify', 'SOLIDIFY')
    sol.thickness = 0.02
    sol.offset = 1.0
    k = math.sqrt(1 - ((RIM - c.z) / r[2]) ** 2)
    ring('HelmetRim', (0, c.y, RIM + 0.012), r[0] * k + 0.018, r[1] * k + 0.018, 0.022, 'Gold', flat=1.5, seg=32, tseg=6,
         bone='head')
    # Two gold bands crossing over the top.
    t0 = math.acos((RIM - c.z) / r[2])
    for name, axis in (('HelmetBandA', 'x'), ('HelmetBandB', 'y')):
        pts = []
        for i in range(17):
            t = -t0 + 2 * t0 * i / 16
            if axis == 'x':
                pts.append(Vector((math.sin(t) * (r[0] + 0.02), c.y, c.z + math.cos(t) * (r[2] + 0.02))))
            else:
                pts.append(Vector((0, c.y + math.sin(t) * (r[1] + 0.02), c.z + math.cos(t) * (r[2] + 0.02))))
        loft(name, pts, [(0.012, 0.034)] * len(pts), 'Gold', seg=6, subsurf=0, bone='head',
             frame=lambda i, p, t, cc=c: (p - cc))
    top = c.z + r[2] + 0.015
    loft('HelmetSpike', [(0, c.y, top - 0.01), (0, c.y, top + 0.05), (0, c.y, top + 0.12)],
         [(0.05, 0.05), (0.032, 0.032), (0.006, 0.006)], 'Gold', seg=12, subsurf=0, bone='head')
    # Cheek guards hanging from the rim beside the face.
    for s in SIDES:
        ellipsoid('Cheek' + sfx(s), (s * 0.40, 0.02, 1.36), (0.045, 0.14, 0.15), 'Iron', rot=(0.1, 0, s * 0.15),
                  seg=16, rings=10, bone='head')
        ellipsoid('CheekRivet' + sfx(s), (s * 0.445, 0.0, 1.40), (0.02, 0.02, 0.02), 'Gold', seg=8, rings=6, bone='head')


def build_hair():
    hair = [
        ((0, 0.17, 1.45), (0.40, 0.36, 0.10)),
        ((0, 0.30, 1.22), (0.36, 0.20, 0.26)),
        ((0, 0.30, 1.00), (0.30, 0.15, 0.17)),
        ((0, 0.34, 0.86), 0.08),
    ]
    for s in SIDES:
        hair += [((s * 0.36, 0.14, 1.25), 0.11), ((s * 0.34, 0.18, 1.08), 0.10), ((s * 0.16, 0.34, 0.88), 0.08)]
    blobs('Hair', hair, 'Ginger', res=0.026, decimate=0.25, bone='head')
    beard = [
        ((0, -0.24, 1.10), (0.25, 0.12, 0.13)),
        ((0, -0.24, 0.98), (0.21, 0.12, 0.12)),
        ((0, -0.21, 0.88), (0.14, 0.09, 0.09)),
    ]
    for s in SIDES:
        beard += [((s * 0.27, -0.10, 1.14), 0.11), ((s * 0.19, -0.20, 0.97), 0.10)]
    blobs('Beard', beard, 'Ginger', res=0.022, decimate=0.3, bone='head')
    # Two braids hanging from the beard, each closed with a gold ring.
    for s in SIDES:
        x = s * 0.085
        balls = [((x, -0.21 + 0.01 * k, 0.86 - 0.045 * k), 0.048 - 0.003 * k) for k in range(6)]
        blobs('Braid' + sfx(s), balls, 'Ginger', res=0.014, decimate=0.5, bone='head')
        ring('BraidRing' + sfx(s), (x, -0.16, 0.66), 0.04, 0.04, 0.014, 'Gold', flat=1.8, seg=14, tseg=5, bone='head')
        ellipsoid('BraidTip' + sfx(s), (x, -0.16, 0.615), (0.03, 0.03, 0.04), 'Ginger', seg=10, rings=8, bone='head')


TUNIC_PROF = [(0.98, 0.18, 0.15), (0.93, 0.30, 0.21), (0.86, 0.35, 0.24), (0.78, 0.35, 0.245), (0.68, 0.32, 0.235),
              (0.55, 0.28, 0.22), (0.42, 0.28, 0.23), (0.32, 0.31, 0.26), (0.26, 0.325, 0.275)]
HEM = 0.26


def tunic_folds(t, a):
    amp = 0.045 * max(0.0, (t - 0.6) / 0.4)
    return 1.0 + amp * math.sin(8 * a + 0.3)


def build_clothes():
    bm, _ = shell_bm(TUNIC_PROF, 0.975, HEM, seg=40, rows=10, mod=tunic_folds)
    ob = finish('Tunic', bm, 'Tunic')
    sol = ob.modifiers.new('Solidify', 'SOLIDIFY')
    sol.thickness = 0.012
    sol.offset = 1.0
    hem = []
    for k in range(40):
        a = 2 * math.pi * k / 40
        rx, ry = lerp_profile(TUNIC_PROF, HEM)
        f = tunic_folds(1.0, a)
        hem.append((math.cos(a) * (rx * f + 0.006), Y0 + math.sin(a) * (ry * f + 0.006), HEM + 0.012))
    loft('TunicHem', hem, [(0.026, 0.012)] * 40, 'Gold', seg=6, closed=True, subsurf=0, frame=lambda i, p, t: (0, 0, 1))
    # Mail skirt peeking out under the tunic.
    mail_prof = [(0.32, 0.29, 0.245), (0.20, 0.31, 0.26)]
    bm, _ = shell_bm(mail_prof, 0.32, lambda a: 0.205 + 0.01 * abs(math.sin(10 * a)), seg=40, rows=4)
    ob = finish('Mail', bm, 'Iron')
    sol = ob.modifiers.new('Solidify', 'SOLIDIFY')
    sol.thickness = 0.01
    # Megingjord, the belt of strength: wide leather, a big gold buckle and studs.
    rx, ry = lerp_profile(TUNIC_PROF, 0.50)
    ring('Belt', (0, Y0, 0.50), rx + 0.022, ry + 0.022, 0.026, 'LeatherDark', flat=2.8, seg=40, tseg=8)
    front = Y0 - (ry + 0.05)
    box('BeltBuckle', (0, front, 0.50), (0.17, 0.045, 0.14), 'Gold', subsurf=0, bevel=0.012)
    box('BeltBuckleCore', (0, front - 0.022, 0.50), (0.09, 0.02, 0.07), 'DarkIron', subsurf=0, bevel=0.008)
    for k in range(10):
        a = math.radians(270 + 36 * (k + 0.5))
        if abs(math.sin(a) + 1) < 0.05:
            continue
        ellipsoid('BeltStud%d' % k, (math.cos(a) * (rx + 0.05), Y0 + math.sin(a) * (ry + 0.05), 0.50), (0.02, 0.02, 0.02),
                  'Gold', seg=8, rings=6)
    # Fur mantle round the shoulders, open at the front, pinned with two brooches.
    lumps = []
    for k in range(16):
        a = 2 * math.pi * k / 16
        if math.sin(a) < -0.8:
            continue  # open at the front (-Y)
        lumps.append(((math.cos(a) * 0.29, Y0 + math.sin(a) * 0.23, 0.93 + 0.02 * math.sin(a)), 0.095))
    for s in SIDES:
        lumps += [((s * 0.27, Y0, 0.94), 0.12), ((s * 0.18, Y0 - 0.17, 0.93), 0.08)]
    lumps.append(((0, Y0 + 0.26, 0.92), 0.12))
    blobs('Mantle', lumps, 'Fur', res=0.024, decimate=0.3)
    for s in SIDES:
        loft('Brooch' + sfx(s), [(s * 0.14, Y0 - 0.24, 0.90), (s * 0.145, Y0 - 0.27, 0.90)], [(0.045, 0.045), (0.04, 0.04)],
             'Gold', seg=16, subsurf=1)
    # Short cloak behind.
    cloak_prof = [(0.93, 0.30, 0.25), (0.60, 0.37, 0.30), (0.30, 0.40, 0.33)]
    bm, _ = shell_bm(cloak_prof, lambda a: 0.92, lambda a: 0.30 + 0.03 * math.sin(a), seg=22, rows=8,
                     mod=lambda t, a: 1.0 + 0.05 * t * math.sin(6 * a + 0.8), a0=math.radians(12), a1=math.radians(168),
                     closed=False)
    cloak = finish('Cloak', bm, 'Slate')
    cloak.data.materials.append(mat('SlateDark'))
    sol = cloak.modifiers.new('Solidify', 'SOLIDIFY')
    sol.thickness = 0.016
    sol.material_offset = 1
    sol.material_offset_rim = 1


def build_arms_legs():
    for s in SIDES:
        # Iron gloves over the forearms, flared at the cuff.
        loft('Gauntlet' + sfx(s), [(s * 0.37, Y0 + 0.005, 0.83), (s * 0.40, Y0 + 0.005, 0.83), (s * 0.55, Y0 + 0.005, 0.83)],
             [(0.12, 0.115), (0.10, 0.096), (0.086, 0.082)], 'DarkIron', seg=16, subsurf=1)
        ring('GauntletRim' + sfx(s), (s * 0.385, Y0 + 0.005, 0.83), 0.118, 0.112, 0.012, 'Gold', axis='X', seg=16, tseg=5)
        ring('ArmRing' + sfx(s), (s * 0.26, Y0 + 0.005, 0.835), 0.118, 0.112, 0.016, 'Iron', axis='X', seg=16, tseg=5, flat=1.8)
        # Boots with a fur cuff.
        x = s * 0.128
        loft('Boot' + sfx(s), [(x, Y0, 0.24), (x, Y0, 0.15), (x, Y0, 0.07)], [(0.088, 0.088), (0.083, 0.08), (0.075, 0.072)],
             'LeatherDark', seg=14, subsurf=1)
        box('BootFoot' + sfx(s), (x, Y0 - 0.04, 0.055), (0.145, 0.28, 0.11), 'LeatherDark', subsurf=2)
        box('BootSole' + sfx(s), (x, Y0 - 0.04, 0.012), (0.155, 0.29, 0.026), 'DarkIron', subsurf=0, bevel=0.008)
        cuff = [((x + math.cos(a) * 0.085, Y0 + math.sin(a) * 0.085, 0.235), 0.04)
                for a in [2 * math.pi * k / 8 for k in range(8)]]
        blobs('BootCuff' + sfx(s), cuff, 'Fur', res=0.018, decimate=0.3)


def build_hammer():
    arm = bpy.data.objects['Rig_Medium']
    M = arm.matrix_world @ arm.data.bones['handslot.r'].matrix_local
    grip = M.translation.copy()
    R = slot_turn()
    H = (R @ Vector((-0.2, -0.2, 1)).normalized()).normalized()   # handle, head up in idle
    S = (R @ Vector((1, 0, 0))).normalized()                        # head's long axis, across the front in idle
    S = (S - H * S.dot(H)).normalized()
    T = H.cross(S).normalized()
    loft('HammerHandle', [grip - H * 0.10, grip + H * 0.32], [(0.03, 0.03), (0.032, 0.032)], 'LeatherDark', seg=10,
         subsurf=0, up=tuple(S))
    for k, d in enumerate((-0.02, 0.10, 0.22)):
        loft('HammerBand%d' % k, [grip + H * d, grip + H * (d + 0.025)], [(0.037, 0.037)] * 2, 'Gold', seg=10, subsurf=0,
             up=tuple(S))
    ellipsoid('HammerPommel', grip - H * 0.125, (0.042, 0.042, 0.042), 'Gold', seg=12, rings=8)
    head = grip + H * 0.42
    basis = Matrix((S, H, T)).transposed()
    box('HammerHead', head, (0.38, 0.20, 0.20), 'DarkIron', subsurf=0, bevel=0.018, basis=basis)
    box('HammerBand', head, (0.07, 0.215, 0.215), 'Gold', subsurf=0, bevel=0.01, basis=basis)
    for e in (1, -1):
        box('HammerFace%s' % ('A' if e > 0 else 'B'), head + S * e * 0.185, (0.03, 0.23, 0.23), 'Steel', subsurf=0,
            bevel=0.01, basis=basis)


def build_all():
    clear()
    build_body(skin=SKIN, fist='Iron', feet=None)
    build_face(skin=SKIN, hair='Ginger')
    build_helmet()
    build_hair()
    build_clothes()
    build_arms_legs()
    build_hammer()
