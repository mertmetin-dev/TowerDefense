# Shared parts for the heroes: hair, clothes, armour and held things. Run after zeus_lib.py, common.py and
# zeus_rig.py (run.py does this). Everything is in world space on the KayKit Rig_Medium proportions.
# Parts that must follow one bone (or a fixed list) say so with bone='a' or bone='a,b'.
import math
from mathutils import Vector, Matrix

TUNIC_PROF = [(0.98, 0.18, 0.15), (0.93, 0.30, 0.21), (0.86, 0.35, 0.24), (0.78, 0.35, 0.245), (0.68, 0.32, 0.235),
              (0.55, 0.28, 0.22), (0.42, 0.28, 0.23), (0.32, 0.31, 0.26), (0.26, 0.325, 0.275), (0.18, 0.34, 0.29),
              (0.09, 0.36, 0.31)]
LEGS = 'hips,spine,chest,upperleg.l,upperleg.r'


# ---- hair -----------------------------------------------------------------------------------------------

def hair_cap(color, fringe=True, back=0.0, sides=True, name='Hair', crown=1.0):
    """Short hair over the top and back of the head; back > 0 lets it fall that far below the nape."""
    balls = [((0, 0.15, 1.49), (0.42 * crown, 0.39 * crown, 0.27 * crown)), ((0, 0.26, 1.28), (0.40, 0.24, 0.30))]
    if sides:
        for s in SIDES:
            balls += [((s * 0.36, 0.12, 1.33), 0.12), ((s * 0.33, 0.18, 1.18), 0.10)]
    if fringe:
        for x in (-0.24, -0.08, 0.08, 0.24):
            balls.append(((x, -0.17, 1.57 - 0.02 * abs(x) / 0.24), 0.09))
    if back > 0:
        z0 = 1.15
        for k in range(4):
            z = z0 - back * k / 3
            balls.append(((0, 0.30 + 0.02 * k, z), (0.34 - 0.03 * k, 0.17, 0.16)))
        for s in SIDES:
            balls.append(((s * 0.30, 0.22, z0 - back * 0.5), 0.12))
    return blobs(name, balls, color, res=0.026, decimate=0.25, bone='head')


def beard(color, size=1.0, length=0.0, name='Beard'):
    """A beard hugging the jaw, with sideburns; length > 0 adds a hanging part that long."""
    b = [((0, -0.17, 1.03), (0.28 * size, 0.15, 0.13 * size)), ((0, -0.21, 0.95), (0.18 * size, 0.11, 0.09 * size))]
    if length > 0:
        b += [((0, -0.22, 0.95 - length * 0.5), (0.16 * size, 0.10, length * 0.45)), ((0, -0.21, 0.95 - length), 0.07)]
    for s in SIDES:
        b.append(((s * 0.30, -0.04, 1.14), (0.07, 0.10, 0.14)))
    return blobs(name, b, color, res=0.02, decimate=0.45, bone='head')


def braid(name, color, top, bottom, r=0.05, ring_mat='Gold', bone='head'):
    top, bottom = Vector(top), Vector(bottom)
    n = max(3, int((top - bottom).length / (r * 0.9)))
    balls = [(tuple(top.lerp(bottom, k / (n - 1))), r * (1 - 0.25 * k / (n - 1))) for k in range(n)]
    blobs(name, balls, color, res=0.014, decimate=0.5, bone=bone)
    if ring_mat:
        ring(name + 'Ring', tuple(bottom + Vector((0, 0, 0.03))), r * 0.85, r * 0.85, 0.013, ring_mat, flat=1.8, seg=12,
             tseg=4, bone=bone)


def head_band(name, matname, z=1.52, tilt=0.0, out=0.0, tube=0.022, flat=1.6, bone='head'):
    """A band round the head (circlet, wreath base), tilted forward by `tilt` radians."""
    c = Vector((0, 0.065, z))
    k = math.sqrt(max(0.05, 1 - ((z - 1.31) / 0.40) ** 2))
    ob = ring(name, (0, 0, 0), 0.40 * k + 0.02 + out, 0.38 * k + 0.02 + out, tube, matname, flat=flat, seg=32, tseg=6,
              bone=bone)
    ob.data.transform(Matrix.Translation(c) @ Matrix.Rotation(tilt, 4, 'X'))
    return ob


# ---- clothes --------------------------------------------------------------------------------------------

def shell(name, matname, prof, top, hem, seg=40, rows=10, folds=0.045, thickness=0.012, a0=0.0, a1=2 * math.pi,
          closed=True, inner=None, bone=None, freq=8):
    mod = lambda t, a: 1.0 + folds * max(0.0, (t - 0.5) / 0.5) * math.sin(freq * a + 0.3)
    bm, _ = shell_bm(prof, top, hem, seg=seg, rows=rows, mod=mod, a0=a0, a1=a1, closed=closed)
    ob = finish(name, bm, matname, bone=bone)
    if inner:
        ob.data.materials.append(mat(inner))
    sol = ob.modifiers.new('Solidify', 'SOLIDIFY')
    sol.thickness = thickness
    sol.offset = 1.0
    if inner:
        sol.material_offset = 1
        sol.material_offset_rim = 1
    return ob, mod


def hem_trim(name, matname, prof, z, mod, seg=40, w=0.026, bone=None):
    pts = []
    for k in range(seg):
        a = 2 * math.pi * k / seg
        rx, ry = lerp_profile(prof, z)
        f = mod(1.0, a)
        pts.append((math.cos(a) * (rx * f + 0.006), Y0 + math.sin(a) * (ry * f + 0.006), z + 0.012))
    return loft(name, pts, [(w, 0.012)] * seg, matname, seg=6, closed=True, subsurf=0, bone=bone,
                frame=lambda i, p, t: (0, 0, 1))


def tunic(color, hem=0.26, trim='Gold', name='Tunic', top=0.975, folds=0.045):
    ob, mod = shell(name, color, TUNIC_PROF, top, hem, folds=folds, bone=LEGS)
    if trim:
        hem_trim(name + 'Hem', trim, TUNIC_PROF, hem, mod, bone=LEGS)
    return ob


def robe(color, hem=0.10, trim='Gold', name='Robe', top=0.975, folds=0.06, flare=1.0):
    prof = [(z, rx * (1 + (flare - 1) * max(0, 0.5 - z) / 0.4), ry * (1 + (flare - 1) * max(0, 0.5 - z) / 0.4))
            for z, rx, ry in TUNIC_PROF]
    ob, mod = shell(name, color, prof, top, hem, folds=folds, rows=14, bone=LEGS)
    if trim:
        hem_trim(name + 'Hem', trim, prof, hem, mod, bone=LEGS)
    return ob


def belt(matname='Leather', z=0.50, buckle='Gold', width=2.4, name='Belt'):
    rx, ry = lerp_profile(TUNIC_PROF, z)
    ring(name, (0, Y0, z), rx + 0.02, ry + 0.02, 0.022, matname, flat=width, seg=40, tseg=8, bone='hips,spine')
    if buckle:
        box(name + 'Buckle', (0, Y0 - ry - 0.045, z), (0.11, 0.035, 0.10), buckle, subsurf=0, bevel=0.01,
            bone='hips,spine')


def kilt(color='Linen', apron='Gold', girdle='Gold', band='Royal'):
    prof = [(0.58, 0.27, 0.215), (0.45, 0.285, 0.23), (0.32, 0.32, 0.265), (0.24, 0.335, 0.28)]
    shell('Kilt', color, prof, 0.58, 0.24, folds=0.04, freq=14, bone=LEGS)
    ring('Girdle', (0, Y0, 0.56), 0.29, 0.235, 0.024, girdle, flat=1.8, seg=36, tseg=6, bone='hips,spine')
    if band:
        ring('GirdleBand', (0, Y0, 0.525), 0.292, 0.237, 0.012, band, flat=1.2, seg=36, tseg=6, bone='hips,spine')
    if apron:
        loft('Apron', [(0, Y0 - 0.25, 0.54), (0, Y0 - 0.30, 0.30)], [(0.012, 0.085), (0.012, 0.12)], apron, seg=4,
             subsurf=0, frame=lambda i, p, t: (0, -1, 0), bone='hips')


def collar(bands=('Royal', 'Turquoise', 'Royal', 'Gold'), base='Gold', name='Collar'):
    prof = [(0.985, 0.17, 0.145), (0.93, 0.29, 0.235), (0.875, 0.36, 0.29)]
    shell(name, base, prof, 0.985, 0.875, seg=36, rows=6, folds=0.0, thickness=0.018, bone='chest')
    for k, m in enumerate(bands):
        z = 0.97 - 0.028 * k
        rx, ry = lerp_profile(prof, z)
        ring(name + 'Band%d' % k, (0, Y0, z), rx + 0.022, ry + 0.022, 0.011, m, flat=1.0, seg=36, tseg=4, bone='chest')


def cape(color, inner=None, bottom=0.30, top=0.93, width=1.0, name='Cape', clasps='Gold'):
    prof = [(top, 0.30 * width, 0.25), (0.60, 0.37 * width, 0.30), (0.10, 0.42 * width, 0.34)]
    bm, _ = shell_bm(prof, lambda a: top, lambda a: bottom + 0.03 * math.sin(a), seg=22, rows=10,
                     mod=lambda t, a: 1.0 + 0.05 * t * math.sin(6 * a + 0.8), a0=math.radians(12),
                     a1=math.radians(168), closed=False)
    ob = finish(name, bm, color, bone='hips,spine,chest')
    ob.data.materials.append(mat(inner or color))
    sol = ob.modifiers.new('Solidify', 'SOLIDIFY')
    sol.thickness = 0.016
    sol.material_offset = 1
    sol.material_offset_rim = 1
    if clasps:
        for s in SIDES:
            loft(name + 'Clasp' + sfx(s), [(s * 0.27, Y0 - 0.13, 0.92), (s * 0.28, Y0 - 0.18, 0.92)],
                 [(0.045, 0.045), (0.04, 0.04)], clasps, seg=16, subsurf=1, bone='chest')
    return ob


def mantle(color, name='Mantle', lumps=16, r=0.095, open_front=True):
    balls = []
    for k in range(lumps):
        a = 2 * math.pi * k / lumps
        if open_front and math.sin(a) < -0.8:
            continue
        balls.append(((math.cos(a) * 0.29, Y0 + math.sin(a) * 0.23, 0.93 + 0.02 * math.sin(a)), r))
    for s in SIDES:
        balls += [((s * 0.27, Y0, 0.94), r * 1.25)]
    blobs(name, balls, color, res=0.024, decimate=0.3, bone='chest,upperarm.l,upperarm.r')


def boots(color='Boot', sole='DarkIron', cuff=None, top=0.24, cuff_mat='Fur', name='Boot'):
    for s in SIDES:
        x = s * 0.128
        b = 'lowerleg.%s,foot.%s,toes.%s' % ((sfx(s).lower(),) * 3)
        loft(name + sfx(s), [(x, Y0, top), (x, Y0, 0.15), (x, Y0, 0.07)], [(0.088, 0.088), (0.083, 0.08), (0.075, 0.072)],
             color, seg=14, subsurf=1, bone=b)
        box(name + 'Foot' + sfx(s), (x, Y0 - 0.04, 0.055), (0.145, 0.28, 0.11), color, subsurf=2,
            bone='foot.%s,toes.%s' % (sfx(s).lower(), sfx(s).lower()))
        box(name + 'Sole' + sfx(s), (x, Y0 - 0.04, 0.012), (0.155, 0.29, 0.026), sole, subsurf=0, bevel=0.008,
            bone='foot.%s,toes.%s' % (sfx(s).lower(), sfx(s).lower()))
        if cuff:
            ring(name + 'Cuff' + sfx(s), (x, Y0, top - 0.01), 0.094, 0.094, 0.02, cuff, flat=1.8, seg=16, tseg=5,
                 bone='lowerleg.' + sfx(s).lower())


def trousers(color, top=0.46, bottom=0.18):
    for s in SIDES:
        x = s * 0.128
        loft('Trouser' + sfx(s), [(x, Y0, top), (x, Y0, 0.30), (x, Y0, bottom)], [(0.105, 0.105), (0.095, 0.095), (0.085, 0.085)],
             color, seg=14, subsurf=1, bone='upperleg.%s,lowerleg.%s' % (sfx(s).lower(), sfx(s).lower()))


def bracers(matname, rim=None, x0=0.40, x1=0.53, name='Bracer'):
    for s in SIDES:
        b = 'lowerarm.%s,wrist.%s' % (sfx(s).lower(), sfx(s).lower())
        loft(name + sfx(s), [(s * x0, Y0 + 0.005, 0.83), (s * x1, Y0 + 0.005, 0.83)], [(0.10, 0.095), (0.088, 0.083)],
             matname, seg=16, subsurf=1, bone=b)
        if rim:
            for x, r in ((x0, 0.103), (x1, 0.09)):
                ring(name + 'Rim%s%d' % (sfx(s), int(x * 100)), (s * x, Y0 + 0.005, 0.83), r, r, 0.011, rim, axis='X',
                     seg=16, tseg=5, bone=b)


def sleeves(matname, x1=0.36, name='Sleeve'):
    for s in SIDES:
        b = 'chest,upperarm.' + sfx(s).lower()
        loft(name + sfx(s), [(s * 0.15, Y0, 0.84), (s * 0.26, Y0, 0.835), (s * x1, Y0, 0.83)],
             [(0.135, 0.125), (0.13, 0.12), (0.12, 0.112)], matname, seg=16, subsurf=1, bone=b)


def greaves(matname, name='Greave'):
    for s in SIDES:
        x = s * 0.128
        loft(name + sfx(s), [(x, Y0 - 0.005, 0.24), (x, Y0 - 0.005, 0.11)], [(0.09, 0.092), (0.08, 0.082)], matname, seg=14,
             subsurf=1, bone='lowerleg.' + sfx(s).lower())


def cuirass(matname, trim=None, strips=None, name='Cuirass'):
    """Muscled breastplate over the torso, with leather strips (pteruges) below if strips is a material."""
    prof = [(0.985, 0.17, 0.14), (0.93, 0.30, 0.215), (0.86, 0.345, 0.235), (0.78, 0.345, 0.24), (0.68, 0.32, 0.23),
            (0.55, 0.285, 0.22), (0.44, 0.28, 0.225)]
    shell(name, matname, prof, 0.975, 0.44, folds=0.0, thickness=0.02, bone='hips,spine,chest')
    for s in SIDES:
        ellipsoid(name + 'Pec' + sfx(s), (s * 0.12, Y0 - 0.225, 0.80), (0.11, 0.03, 0.07), matname, seg=12, rings=8,
                  bone='chest')
    if trim:
        rx, ry = lerp_profile(prof, 0.45)
        ring(name + 'Rim', (0, Y0, 0.45), rx + 0.022, ry + 0.022, 0.016, trim, flat=1.4, seg=36, tseg=5,
             bone='hips,spine')
    if strips:
        for k in range(18):
            a = 2 * math.pi * (k + 0.5) / 18
            rx, ry = lerp_profile(TUNIC_PROF, 0.38)
            c = Vector((math.cos(a) * (rx + 0.03), Y0 + math.sin(a) * (ry + 0.03), 0.37))
            out = Vector((math.cos(a), math.sin(a), 0))
            box(name + 'Strip%d' % k, c, (0.075, 0.018, 0.15), strips, subsurf=0, bevel=0.006, bone=LEGS,
                basis=Matrix((out.cross(Vector((0, 0, 1))), out, Vector((0, 0, 1)))).transposed())


def helmet(name, matname, rim='Gold', c=(0, 0.065, 1.33), r=(0.44, 0.42, 0.43), rim_z=1.50, top_z=None):
    """Rounded cap from rim_z up (stacked rings with thickness) and a rim band."""
    c = Vector(c)
    top = c.z + r[2] if top_z is None else top_z
    zs = [rim_z + (top - 0.002 - rim_z) * (1 - math.cos(math.pi / 2 * i / 9)) for i in range(10)]
    radii = []
    for z in zs:
        k = math.sqrt(max(0.0, 1 - ((z - c.z) / r[2]) ** 2))
        radii.append((max(0.02, r[0] * k), max(0.02, r[1] * k)))
    ob = loft(name, [(0, c.y, z) for z in zs], radii, matname, seg=32, caps=(False, True), subsurf=0, bone='head')
    sol = ob.modifiers.new('Solidify', 'SOLIDIFY')
    sol.thickness = 0.02
    sol.offset = 1.0
    if rim:
        k = math.sqrt(1 - ((rim_z - c.z) / r[2]) ** 2)
        ring(name + 'Rim', (0, c.y, rim_z + 0.012), r[0] * k + 0.018, r[1] * k + 0.018, 0.022, rim, flat=1.5, seg=32,
             tseg=6, bone='head')
    return ob


def nemes(stripe_a='Linen', stripe_b='Royal', band='Gold'):
    """Striped head-cloth: a cap over the head and two lappets onto the chest."""
    helmet('Nemes', stripe_a, rim=band, c=(0, 0.065, 1.32), r=(0.43, 0.41, 0.42), rim_z=1.45)
    for s in SIDES:
        ctrl = [Vector((s * 0.36, 0.14, 1.45)), Vector((s * 0.41, 0.07, 1.25)), Vector((s * 0.34, -0.07, 1.05)),
                Vector((s * 0.23, -0.21, 0.91))]
        path = catmull(ctrl, 8)
        n = len(path)
        cuts = [round(n * k / 7) for k in range(8)]
        for k in range(7):
            seg_pts = path[cuts[k]:cuts[k + 1] + 1]
            w = 0.12 - 0.008 * k
            loft('NemesLappet%s%d' % (sfx(s), k), seg_pts, [(w, 0.028)] * len(seg_pts), stripe_b if k % 2 else stripe_a,
                 seg=6, subsurf=0, bone='head', frame=lambda i, p, t, s=s: Vector((s, -0.35, 0)).normalized())
    path = catmull([Vector((0, 0.43, 1.45)), Vector((0, 0.46, 1.25)), Vector((0, 0.40, 1.05))], 10)
    loft('NemesBack', path, [(0.24, 0.03)] * len(path), stripe_a, seg=6, subsurf=0, bone='head',
         frame=lambda i, p, t: Vector((0, 1, 0)))


def cobra(c, scale=1.0, bone='head'):
    c = Vector(c)
    loft('Cobra', [c + Vector((0, 0.03, -0.06)) * scale, c, c + Vector((0, -0.03, 0.08)) * scale],
         [(0.025 * scale, 0.025 * scale), (0.05 * scale, 0.02 * scale), (0.035 * scale, 0.03 * scale)], 'Gold', seg=8,
         subsurf=1, bone=bone)


def sun_disc(z=1.98, r=0.28, y=0.12, cobra_too=True):
    c = Vector((0, y, z))
    loft('SunDisc', [c + Vector((0, 0.03, 0)), c - Vector((0, 0.03, 0))], [(r, r), (r, r)], 'Sun', seg=28, subsurf=1,
         up=(0, 0, 1), bone='head')
    ring_in_plane('SunDiscRim', c, (1, 0, 0), (0, 0, 1), r + 0.01, r + 0.01, 0.022, 'Gold', seg=28, tseg=6, bone='head')
    if cobra_too:
        cobra(c + Vector((0, -0.05, -r + 0.02)), 1.0)


# ---- held things ----------------------------------------------------------------------------------------

def pose_turn(side, pose):
    """Like slot_turn, but for a frame of another clip: pose = (clip name, 0..1 through it)."""
    fr = play(pose[0], None)
    bpy.context.scene.frame_set(int(fr[0] + (fr[1] - fr[0]) * pose[1]))
    R = slot_turn(side)
    play('Idle_A', 10)
    return R


def hand_frame(side, idle_dir, idle_side=(1, 0, 0), pose=None, local=None):
    """Grip point and rest-pose axes (H along the item, X across, T = H x X) for an item held in a hand,
    given which way it should point in the idle pose (or in `pose`, see pose_turn). It follows the hand's slot."""
    arm = bpy.data.objects['Rig_Medium']
    bone = 'handslot.' + side
    grip = (arm.matrix_world @ arm.data.bones[bone].matrix_local).translation.copy()
    if local:
        # In the slot bone's own axes, like KayKit's weapons (+Y points at the target in stabs and throws).
        B = (arm.matrix_world.to_3x3() @ arm.data.bones[bone].matrix_local.to_3x3()).normalized()
        H = (B @ Vector(local[0])).normalized()
        X = (B @ Vector(local[1])).normalized()
    else:
        R = pose_turn(side, pose) if pose else slot_turn(side)
        H = (R @ Vector(idle_dir).normalized()).normalized()
        X = (R @ Vector(idle_side).normalized()).normalized()
    X = (X - H * X.dot(H)).normalized()
    return grip, H, X, H.cross(X).normalized(), bone


def frame_basis(X, H, T):
    return Matrix((X, H, T)).transposed()


def spear(side='r', name='Spear', idle_dir=None, below=0.55, above=1.45, shaft='Wood', tip='Steel', r=0.028,
          collar_mat='Bronze'):
    # Along the slot's +Y like KayKit's spear (forward in idle, at the target when stabbing or throwing),
    # unless an idle direction is given.
    if idle_dir:
        g, H, X, T, b = hand_frame(side, idle_dir)
    else:
        g, H, X, T, b = hand_frame(side, None, local=((-0.18, 1, 0), (0, 0, 1)))  # -X is up in idle
    loft(name + 'Shaft', [g - H * below, g + H * above], [(r, r), (r, r)], shaft, seg=8, subsurf=0, up=tuple(X), bone=b)
    top = g + H * above
    loft(name + 'Tip', [top - H * 0.02, top + H * 0.08, top + H * 0.22, top + H * 0.32],
         [(0.03, 0.012), (0.075, 0.016), (0.05, 0.012), (0.004, 0.004)], tip, seg=4, subsurf=0, up=tuple(T), bone=b,
         frame=lambda i, p, t: X)
    if collar_mat:
        loft(name + 'Collar', [top - H * 0.05, top + H * 0.01], [(r * 1.5, r * 1.5)] * 2, collar_mat, seg=8, subsurf=0,
             up=tuple(X), bone=b)
        loft(name + 'Butt', [g - H * below, g - H * (below + 0.06)], [(r * 1.3, r * 1.3), (r * 0.5, r * 0.5)],
             collar_mat, seg=8, subsurf=0, up=tuple(X), bone=b)
    return g, H, X, T, b


def bow(side='l', name='Bow', wood='Wood', grip_mat='Leather', length=0.62, bulge=0.13, tips='Bronze'):
    # Upright with its back to the target while shooting.
    g, H, X, T, b = hand_frame(side, (0, 0, 1), (0, -1, 0), pose=('Ranged_Bow_Release', 0.35))
    pts = []
    for k in range(13):
        y = -length + 2 * length * k / 12
        u = y / length
        pts.append(g + H * y + X * (bulge * (1 - u * u) - bulge) + X * 0.04 * u * u * u * u)
    radii = [(0.026 - 0.012 * abs(-1 + 2 * k / 12), 0.022 - 0.01 * abs(-1 + 2 * k / 12)) for k in range(13)]
    loft(name, pts, radii, wood, seg=8, subsurf=0, up=tuple(T), bone=b)
    loft(name + 'Grip', [g - H * 0.07, g + H * 0.07], [(0.032, 0.03)] * 2, grip_mat, seg=8, subsurf=0, up=tuple(T), bone=b)
    loft(name + 'String', [pts[0], pts[-1]], [(0.005, 0.005)] * 2, 'EyeWhite', seg=4, subsurf=0, up=tuple(T), bone=b)
    for p in (pts[0], pts[-1]):
        ellipsoid(name + 'Nock%d' % len(pts), p, (0.022, 0.022, 0.022), tips, seg=8, rings=6, bone=b)


def quiver(matname='Leather', band='Bronze', fletch='Crimson', name='Quiver'):
    c = Vector((-0.08, Y0 + 0.30, 0.66))
    d = Vector((0.35, 0.0, 1.0)).normalized()
    loft(name, [c - d * 0.26, c + d * 0.24], [(0.085, 0.07), (0.095, 0.08)], matname, seg=14, subsurf=1, bone='chest,spine')
    ring(name + 'Band', tuple(c + d * 0.2), 0.098, 0.083, 0.012, band, seg=14, tseg=4, bone='chest,spine')
    ring(name + 'Band2', tuple(c - d * 0.18), 0.09, 0.076, 0.012, band, seg=14, tseg=4, bone='chest,spine')
    for k, off in enumerate(((-0.03, -0.02), (0.03, 0.0), (0.0, 0.03))):
        p = c + d * 0.24 + Vector((off[0], off[1], 0))
        loft(name + 'Arrow%d' % k, [p, p + d * 0.12], [(0.008, 0.008)] * 2, 'Wood', seg=5, subsurf=0, bone='chest,spine')
        loft(name + 'Fletch%d' % k, [p + d * 0.06, p + d * 0.16], [(0.03, 0.004), (0.012, 0.004)], fletch, seg=4,
             subsurf=0, bone='chest,spine', frame=lambda i, q, t: (1, 0, 0))
    # Strap across the chest.
    pts = [Vector((-0.27, Y0 + 0.05, 0.93)), Vector((-0.05, Y0 - 0.22, 0.80)), Vector((0.20, Y0 - 0.20, 0.58)),
           Vector((0.25, Y0 + 0.10, 0.52))]
    pts = catmull(pts, 5)
    loft(name + 'Strap', pts, [(0.03, 0.008)] * len(pts), matname, seg=4, subsurf=0, bone='chest,spine',
         frame=lambda i, q, t: (q - Vector((0, Y0, q.z))).normalized())


def round_shield(side='l', name='Shield', r=0.30, face='Royal', rim='Bronze', boss='Bronze',
                 idle_normal=(1, -0.35, 0), offset=0.08):
    g, H, X, T, b = hand_frame(side, idle_normal, (0, 0, 1))
    N = H
    c = g + N * offset
    loft(name, [c - N * 0.02, c + N * 0.025], [(r, r), (r * 0.97, r * 0.97)], face, seg=28, subsurf=0, up=tuple(X),
         bone=b)
    ring_in_plane(name + 'Rim', c + N * 0.005, X, T, r, r, 0.024, rim, seg=28, tseg=6, bone=b)
    if boss:
        ellipsoid(name + 'Boss', c + N * 0.03, (0.075, 0.075, 0.075), boss, seg=12, rings=8, bone=b)
    return c, N, X, T, b


def sword(side='r', name='Sword', idle_dir=None, blade=0.85, width=0.07, steel='Steel', guard='Bronze',
          hilt='Leather', idle_side=(1, 0, 0)):
    # Along the slot's +Y like KayKit's swords unless an idle direction is given.
    if idle_dir:
        g, H, X, T, b = hand_frame(side, idle_dir, idle_side)
    else:
        g, H, X, T, b = hand_frame(side, None, local=((0, 1, 0), (0, 0, 1)))
    loft(name + 'Hilt', [g - H * 0.12, g + H * 0.09], [(0.026, 0.026)] * 2, hilt, seg=8, subsurf=0, up=tuple(X), bone=b)
    ellipsoid(name + 'Pommel', g - H * 0.14, (0.038, 0.038, 0.038), guard, seg=10, rings=8, bone=b)
    box(name + 'Guard', g + H * 0.11, (0.26, 0.04, 0.06), guard, subsurf=0, bevel=0.01, bone=b, basis=frame_basis(X, H, T))
    base = g + H * 0.13
    loft(name + 'Blade', [base, base + H * blade * 0.85, base + H * blade],
         [(width, 0.016), (width * 0.85, 0.014), (0.004, 0.004)], steel, seg=4, subsurf=0, bone=b,
         frame=lambda i, p, t: X)
    return g, H, X, T, b


def dagger(side, name, idle_dir=None, steel='Steel', guard='Gold'):
    return sword(side, name, idle_dir, blade=0.32, width=0.045, steel=steel, guard=guard)


def club(side='r', name='Club', idle_dir=(0.1, -0.2, 1)):
    g, H, X, T, b = hand_frame(side, idle_dir)
    pts = [g - H * 0.15, g + H * 0.2, g + H * 0.55, g + H * 0.85]
    loft(name, pts, [(0.045, 0.045), (0.06, 0.06), (0.11, 0.105), (0.13, 0.125)], 'Wood', seg=12, subsurf=1,
         up=tuple(X), bone=b)
    ellipsoid(name + 'Top', g + H * 0.86, (0.13, 0.13, 0.08), 'Wood', seg=12, rings=8, bone=b)
    for k in range(7):
        a = k * 2.4
        d = 0.45 + 0.06 * k
        rr = 0.06 + 0.07 * (d - 0.3)
        p = g + H * d + (X * math.cos(a) + T * math.sin(a)) * rr * 1.25
        ellipsoid(name + 'Knot%d' % k, p, (0.035, 0.035, 0.035), 'WoodDark', seg=8, rings=6, bone=b)


def staff(side='r', name='Staff', idle_dir=(0, -0.1, 1), below=0.5, above=1.0, wood='Wood', r=0.032):
    g, H, X, T, b = hand_frame(side, idle_dir)
    loft(name, [g - H * below, g + H * above], [(r, r), (r * 1.1, r * 1.1)], wood, seg=8, subsurf=0, up=tuple(X), bone=b)
    return g, H, X, T, b


def khopesh(side, name, idle_dir=(0, -0.35, 1)):
    g, H, X, T, b = hand_frame(side, idle_dir, (0, -1, 0))
    loft(name + 'Hilt', [g - H * 0.1, g + H * 0.1], [(0.026, 0.026)] * 2, 'Leather', seg=8, subsurf=0, up=tuple(X), bone=b)
    pts = [g + H * 0.1, g + H * 0.32, g + H * 0.48 + X * 0.06, g + H * 0.56 + X * 0.18, g + H * 0.52 + X * 0.3]
    pts = catmull(pts, 4)
    n = len(pts)
    loft(name + 'Blade', pts, [(0.012, 0.03 + 0.03 * math.sin(math.pi * k / (n - 1))) for k in range(n)], 'Bronze', seg=4,
         subsurf=0, bone=b, frame=lambda i, p, t: T)


def ankh(side, name='Ankh', idle_dir=(0, 0, -1), scale=1.0, matname='Gold'):
    g, D, X, T, b = hand_frame(side, idle_dir)
    s = scale
    ring_in_plane(name + 'Loop', g + D * 0.02 * s, X, D, 0.055 * s, 0.075 * s, 0.018 * s, matname, seg=18, tseg=6, bone=b)
    loft(name + 'Bar', [g + D * 0.11 * s - X * 0.10 * s, g + D * 0.11 * s + X * 0.10 * s], [(0.02 * s, 0.02 * s)] * 2,
         matname, seg=6, subsurf=0, up=tuple(D), bone=b)
    loft(name + 'Stem', [g + D * 0.10 * s, g + D * 0.30 * s], [(0.022 * s, 0.022 * s), (0.03 * s, 0.022 * s)], matname,
         seg=6, subsurf=0, up=tuple(X), bone=b)


def was_sceptre(side='r', name='Was', idle_dir=(-0.22, -0.08, 1), length=1.42, gold='Gold', band='Royal'):
    g, H, X, T, b = hand_frame(side, idle_dir)
    top = g + H * length
    loft(name, [g - H * 0.40, top], [(0.03, 0.03), (0.032, 0.032)], gold, seg=8, subsurf=0, up=tuple(X), bone=b)
    for e in (1, -1):
        loft(name + 'Fork%s' % ('A' if e > 0 else 'B'),
             [g - H * 0.38, g - H * 0.46 + X * e * 0.05, g - H * 0.52 + X * e * 0.06],
             [(0.024, 0.024), (0.02, 0.02), (0.012, 0.012)], gold, seg=6, subsurf=0, up=tuple(X), bone=b)
    basis = frame_basis(X, H, T) @ Matrix.Rotation(0.45, 3, 'Z')
    box(name + 'Head', top + H * 0.03 + X * 0.08, (0.22, 0.07, 0.07), gold, subsurf=0, bevel=0.012, bone=b, basis=basis)
    box(name + 'Ear', top + H * 0.08, (0.04, 0.09, 0.05), gold, subsurf=0, bevel=0.008, bone=b, basis=frame_basis(X, H, T))
    for k, d in enumerate((0.0, 0.5, 1.0)):
        loft(name + 'Band%d' % k, [g + H * (d - 0.015), g + H * (d + 0.015)], [(0.038, 0.038)] * 2, band, seg=8,
             subsurf=0, up=tuple(X), bone=b)


def wreath(leaf='Leaf', band='Ivy', c=(0, 0.13, 1.64), rx=0.43, ry=0.395, tilt=0.18, n=11, name='Wreath'):
    """Leaf wreath round the head (Zeus's laurel, in any colour)."""
    import bmesh as _bm
    bm = _bm.new()
    c = Vector(c)
    T = Matrix.Rotation(tilt, 4, 'X')
    for s in SIDES:
        for k in range(n):
            a = math.radians(90 + s * (8 + 160 * k / (n - 1)))
            p = Vector((math.cos(a) * rx, math.sin(a) * ry, 0))
            tang = Vector((-math.sin(a) * rx, math.cos(a) * ry, 0)).normalized() * -s
            out = Vector((math.cos(a), math.sin(a), 0))
            for side in (1, -1):
                y_axis = (tang + Vector((0, 0, 0.6 * side))).normalized()
                z_axis = (out - y_axis * out.dot(y_axis)).normalized()
                R = Matrix((y_axis.cross(z_axis), y_axis, z_axis)).transposed().to_4x4()
                M = Matrix.Translation(c) @ T @ Matrix.Translation(p + out * 0.01) @ R
                leaf_into(bm, M, L=0.115 - 0.03 * k / n, W=0.045 - 0.012 * k / n, T=0.014)
    finish(name, bm, leaf, smooth=True, bone='head')
    ob = ring(name + 'Band', (0, 0, 0), rx, ry, 0.012, band, seg=24, tseg=4, bone='head')
    ob.data.transform(Matrix.Translation(c) @ T)


def sash(matname, name='Sash', from_left=True):
    """A band over one shoulder, across the chest and back, to the other hip."""
    s = 1 if from_left else -1
    pts = []
    for k in range(25):
        a = 2 * math.pi * k / 24
        # A tilted ellipse round the torso: high at the shoulder (a = 0 side), low at the other hip.
        x = math.cos(a)
        z = 0.70 + 0.24 * x
        rx, ry = lerp_profile(TUNIC_PROF, z)
        pts.append(Vector((s * x * (rx + 0.03), Y0 + math.sin(a) * (ry + 0.035), z)))
    loft(name, pts[:-1], [(0.06, 0.012)] * 24, matname, seg=4, closed=True, subsurf=0, bone='hips,spine,chest',
         frame=lambda i, p, t: (p - Vector((0, Y0, p.z))).normalized())


def lyre(side='l', name='Lyre', idle_dir=(0, -0.2, 1), frame_mat='Gold', box_mat='Bronze'):
    g, H, X, T, b = hand_frame(side, idle_dir, (0, -1, 0) if side == 'l' else (0, 1, 0))
    # Here X runs across the lyre's face; the strings lie in the H-X plane.
    base = g + H * 0.04
    box(name + 'Box', base, (0.30, 0.10, 0.07), box_mat, subsurf=0, bevel=0.02, bone=b, basis=frame_basis(X, H, T))
    for e in (1, -1):
        pts = catmull([base + X * e * 0.10, base + X * e * 0.17 + H * 0.15, base + X * e * 0.12 + H * 0.32,
                       base + X * e * 0.17 + H * 0.45], 4)
        loft(name + 'Arm%s' % ('A' if e > 0 else 'B'), pts, [(0.024, 0.024)] * len(pts), frame_mat, seg=6, subsurf=0,
             up=tuple(T), bone=b)
    top = base + H * 0.40
    loft(name + 'Bar', [top - X * 0.20, top + X * 0.20], [(0.022, 0.022)] * 2, frame_mat, seg=6, subsurf=0, up=tuple(H),
         bone=b)
    for k in range(4):
        x = -0.075 + 0.05 * k
        loft(name + 'String%d' % k, [base + X * x + H * 0.04, top + X * x], [(0.004, 0.004)] * 2, 'EyeWhite', seg=4,
             subsurf=0, up=tuple(T), bone=b)


def merge(name, objs):
    """Joins plain parts (no modifiers, same material) into one mesh: fewer draw calls in the game."""
    import bmesh as _bm
    bm = _bm.new()
    for o in objs:
        bm.from_mesh(o.data)
    first = objs[0]
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    me.materials.append(first.data.materials[0])
    ob = bpy.data.objects.new(name, me)
    zcoll().objects.link(ob)
    if 'bone' in first:
        ob['bone'] = first['bone']
    for o in objs:
        m = o.data
        bpy.data.objects.remove(o, do_unlink=True)
        bpy.data.meshes.remove(m)
    return ob


def arm_wings(colors=('Gold', 'Royal', 'Turquoise'), name='Wing'):
    """Feathered wings hanging from the arms (Isis, Ma'at): rows of feathers, one mesh per row and side."""
    for s in SIDES:
        side = sfx(s).lower()
        for row, m in enumerate(colors):
            parts = []
            n = 7
            for i in range(n):
                x = 0.20 + 0.36 * i / (n - 1)
                # Feathers trail behind the arm (+Y), so they stay out of the body when the arms hang down.
                L = 0.16 + 0.09 * row + 0.12 * (1 - i / (n - 1))
                top = Vector((s * x, Y0 + 0.06, 0.82 - 0.03 * row))
                pts = [top, top + Vector((s * 0.01, L * 0.6, -0.02)), top + Vector((s * 0.02, L, -0.04))]
                parts.append(loft('%s%s%d_%d' % (name, sfx(s), row, i), pts, [(0.045, 0.012), (0.05, 0.012), (0.012, 0.008)],
                                  m, seg=6, subsurf=0, frame=lambda i_, p, t: (1, 0, 0)))
            merge('%s%s%d' % (name, sfx(s), row), parts)['bone'] = 'chest,upperarm.%s,lowerarm.%s' % (side, side)


# ---- enemies ----------------------------------------------------------------------------------------------

def glow_eyes(matname, brows=True):
    """The face's eyes in a glowing material, without the shine dots (dead or monstrous eyes); brows=False drops them."""
    for o in list(zcoll().objects):
        if o.name.startswith('EyeShine') or (not brows and o.name.startswith('Brow')):
            bpy.data.objects.remove(o, do_unlink=True)
        elif o.name.startswith('Eye'):
            o.data.materials[0] = mat(matname)


def axe(side='r', name='Axe', idle_dir=(0.1, -0.2, 1), head='Iron', edge='Steel', haft='Wood', size=1.0):
    """A bearded axe: haft up from the fist, the blade facing forward in the idle pose."""
    g, H, X, T, b = hand_frame(side, idle_dir, (0, -1, 0))
    k = size
    loft(name + 'Haft', [g - H * 0.15 * k, g + H * 0.75 * k], [(0.028 * k, 0.028 * k)] * 2, haft, seg=8, subsurf=0,
         up=tuple(X), bone=b)
    basis = frame_basis(X, H, T)
    box(name + 'Head', g + H * 0.64 * k + X * 0.09 * k, (0.18 * k, 0.16 * k, 0.035 * k), head, subsurf=0,
        bevel=0.01, bone=b, basis=basis)
    box(name + 'Edge', g + H * 0.62 * k + X * 0.19 * k, (0.05 * k, 0.30 * k, 0.03 * k), edge, subsurf=0, bevel=0.01,
        bone=b, basis=basis)
    return g, H, X, T, b

