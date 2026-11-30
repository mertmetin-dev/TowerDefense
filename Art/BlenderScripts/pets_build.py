# The companion pets: Gryphon cub, Ratatoskr and Bastet's kitten. Rigid parts under named pivots (no skeleton):
# Body at the origin; Head, Tail, Hands, Leg0..Leg3 (named <Pet>_Head and so on) (front left, front right, back left, back right, hip pivots)
# and WingL/WingR under it. The game's Pet class (src/pets.js) turns those pivots to walk, hop and do tricks,
# so every pivot keeps an identity rotation. Pets face -Y here (+Z in the game), about 1.1 tall.
# Run through make_pet.py with PET = 'Gryphon' / 'Ratatoskr' / 'Kitten'.
import math
from mathutils import Vector, Matrix

PALETTE.update({
    'GrBody': 0xc07a34, 'GrWing': 0x744424, 'GrWingLight': 0xa86a34, 'GrBeak': 0xf2a33a,
    'Lion': 0xe0a04f, 'Paw': 0xf0c27a, 'Plume': 0xfaf3e3, 'Talon': 0x5e4a3a, 'Tuft': 0x8a5a2e, 'BeakDark': 0xd88a2a,
    'Squirrel': 0xc8692e, 'SquirrelCream': 0xf6dfb8, 'EarTip': 0x7a3a1a, 'Acorn': 0xa8743e, 'AcornCap': 0x5e3c26,
    'Cat': 0x3d3650, 'CatLight': 0x6b6380, 'Sock': 0xf0ece6, 'Whisker': 0xd8d2e4, 'CatEye': 0xc6e04a,
})
NO_OUTLINE = ('Eye', 'Pupil', 'Nose', 'Whisker', 'Brow', 'Inner', 'Tooth', 'Stripe', 'Blush')
S2 = (1, -1)


def sx(s):
    return 'L' if s > 0 else 'R'


def pivot(name, loc):
    # Object names are unique across the whole .blend, so pivots carry the pet's name: Gryphon_Head.
    e = bpy.data.objects.new(PET + '_' + name, None)
    e.empty_display_size = 0.08
    e.location = Vector(loc)
    zcoll().objects.link(e)
    return e


def attach():
    """Parents every mesh to the pivot named in its 'bone' tag (Body when untagged), keeping it in place."""
    objs = list(zcoll().objects)
    piv = {o.name.split('_', 1)[1]: o for o in objs if o.type == 'EMPTY'}
    body = piv['Body']
    for e in piv.values():
        if e is not body:
            e.parent = body
    bpy.context.view_layer.update()
    for o in objs:
        if o.type != 'MESH':
            continue
        p = piv[o.get('bone', 'Body')]
        o.parent = p
        o.matrix_parent_inverse = p.matrix_world.inverted()


def cone(name, base, tip, r, matname, flat=1.0, seg=8, tip_r=0.006, bone=None, up=(0, 0, 1)):
    base, tip = Vector(base), Vector(tip)
    return loft(name, [base, base.lerp(tip, 0.5), tip], [(r, r * flat), (r * 0.6, r * 0.6 * flat), (tip_r, tip_r)],
                matname, seg=seg, subsurf=0, bone=bone, up=up)


def tilted_ring(name, c, r, tube, matname, tilt, ry=None, flat=1.0, seg=24, bone=None):
    """A ring round the X-tilted vertical axis through c (tilt > 0 leans its top forward, to -Y)."""
    R = Matrix.Rotation(-tilt, 3, 'X')
    ry = ry or r
    pts = [Vector(c) + R @ Vector((math.cos(a) * r, math.sin(a) * ry, 0))
           for a in (2 * math.pi * k / seg for k in range(seg))]
    ax = R @ Vector((0, 0, 1))
    return loft(name, pts, [(tube * flat, tube)] * seg, matname, seg=6, closed=True, subsurf=0, bone=bone,
                frame=lambda i, p, t: ax)


def star_ruff(name, c, r_out, r_in, n, depth, matname, bone=None, sweep=0.06):
    """A thick, star-edged disc facing -Y through c: n soft points between radii r_in and r_out, swept back by sweep.
    Flat-shaded, low poly."""
    c = Vector(c)
    bm = bmesh.new()
    outline = []
    for k in range(n * 3):
        a = 2 * math.pi * k / (n * 3)
        r = r_in + (r_out - r_in) * (1.0, 0.4, 0.15)[k % 3]  # tip, shoulder, notch
        back = sweep * (r - r_in) / (r_out - r_in)
        outline.append((math.cos(a) * r, back, math.sin(a) * r))
    front = [bm.verts.new(c + Vector((x, y - depth * 0.5, z))) for x, y, z in outline]
    rear = [bm.verts.new(c + Vector((x * 0.8, y + depth * 0.5, z * 0.8))) for x, y, z in outline]
    fc = bm.verts.new(c + Vector((0, -depth * 0.9, 0)))
    bc = bm.verts.new(c + Vector((0, depth, 0)))
    m = len(outline)
    for k in range(m):
        k2 = (k + 1) % m
        bm.faces.new((fc, front[k2], front[k]))
        bm.faces.new((bc, rear[k], rear[k2]))
        bm.faces.new((front[k], front[k2], rear[k2], rear[k]))
    return finish(name, bm, matname, smooth=False, bone=bone)


def eye_pair(c, r, spread, up, size, iris='Ink', bone='Head', slit=False, shine=True, pupil_w=0.3):
    c = Vector(c)
    for s in S2:
        y = -math.sqrt(max(r * r - spread * spread - up * up, 0.0))
        p = c + Vector((s * spread, y + 0.012, up))
        n = (p - c).normalized()
        ellipsoid('Eye' + sx(s), p, (size, size * 0.45, size * 1.22), iris, rot=face_rot(n), seg=14, rings=10, bone=bone)
        if slit:
            ellipsoid('Pupil' + sx(s), p + n * 0.012, (size * pupil_w, size * 0.3, size * 0.95), 'Ink', rot=face_rot(n), seg=10,
                      rings=8, bone=bone)
        if shine:
            q = p + n * 0.02 + Vector((s * size * 0.25, 0, size * 0.5))
            ellipsoid('EyeShine' + sx(s), q, (size * 0.33, size * 0.18, size * 0.38), 'EyeWhite', rot=face_rot(n), seg=8,
                      rings=6, bone=bone)


def feather_tuft(name, root, d, L, w, matname, bone, up=(1, 0, 0)):
    """A soft, rounded feather: wide in the middle, round at the tip (no spikes)."""
    root, d = Vector(root), Vector(d).normalized()
    pts = [root, root + d * L * 0.35, root + d * L * 0.75, root + d * L]
    return loft(name, pts, [(w * 0.3, w * 0.6), (w * 0.35, w), (w * 0.3, w * 0.85), (w * 0.12, w * 0.3)], matname,
                seg=8, subsurf=0, bone=bone, frame=lambda i, p, t: up)


def build_gryphon():
    # After Mert's sticker reference: a big fluffy white head and bib, round eyes, pink cheeks, a short orange beak,
    # a tawny body, dark two-tone wings held up, orange eagle feet in front, lion paws behind, a tufted tail.
    # Low poly: few segments, the toon shading does the rest.
    pivot('Body', (0, 0, 0))
    ellipsoid('Torso', (0, 0.04, 0.5), (0.24, 0.32, 0.22), 'GrBody', seg=14, rings=9)
    ellipsoid('Bib', (0, -0.18, 0.56), (0.2, 0.15, 0.2), 'Plume', seg=12, rings=8)
    for k, x in enumerate((-0.13, -0.065, 0.0, 0.065, 0.13)):
        cone('BibTip%d' % k, (x, -0.25 + abs(x) * 0.4, 0.46), (x * 1.15, -0.27 + abs(x) * 0.4, 0.38), 0.065, 'Plume',
             flat=0.5, seg=6, tip_r=0.018, up=(1, 0, 0))
    # Front legs: tawny thigh, orange shin and foot, three toes with dark claws.
    for i, s in ((0, -1), (1, 1)):
        hip = Vector((s * 0.12, -0.17, 0.36))
        b = 'Leg%d' % i
        pivot(b, hip)
        ellipsoid('Thigh%d' % i, hip + Vector((0, 0, -0.05)), (0.08, 0.08, 0.1), 'GrBody', seg=10, rings=7, bone=b)
        loft('Shin%d' % i, [hip + Vector((0, 0, -0.12)), hip + Vector((0, -0.01, -0.3))], [(0.05, 0.05), (0.045, 0.045)],
             'GrBeak', seg=8, subsurf=0, bone=b)
        foot = hip + Vector((0, -0.04, -0.325))
        for x in (-0.045, 0, 0.045):
            toe = foot + Vector((x, -0.04, 0))
            ellipsoid('Toe%d%+.3f' % (i, x), toe, (0.028, 0.05, 0.028), 'GrBeak', seg=8, rings=6, bone=b)
            cone('Talon%d%+.3f' % (i, x), toe + Vector((0, -0.04, 0.0)), toe + Vector((0, -0.075, -0.02)), 0.016, 'Talon',
                 seg=5, tip_r=0.003, bone=b)
    # Back legs: lion haunch and a round paw.
    for i, s in ((2, -1), (3, 1)):
        hip = Vector((s * 0.13, 0.17, 0.36))
        b = 'Leg%d' % i
        pivot(b, hip)
        ellipsoid('Haunch%d' % i, hip + Vector((s * 0.03, 0.02, 0.05)), (0.11, 0.15, 0.14), 'GrBody', seg=10, rings=8,
                  bone=b)
        loft('Shin%d' % i, [hip, hip + Vector((0, 0, -0.3))], [(0.07, 0.07), (0.062, 0.062)], 'GrBody', seg=8,
             subsurf=0, bone=b)
        ellipsoid('Paw%d' % i, hip + Vector((0, -0.025, -0.32)), (0.08, 0.1, 0.045), 'GrBody', seg=10, rings=6, bone=b)
    # Lion tail with a fluffy dark tuft.
    base = Vector((0, 0.32, 0.52))
    pivot('Tail', base)
    pts = catmull([base, base + Vector((0, 0.1, -0.02)), base + Vector((0, 0.2, 0.06)), base + Vector((0, 0.24, 0.18))], 3)
    loft('TailRope', pts, [(0.035, 0.035)] * len(pts), 'GrBody', seg=6, subsurf=0, bone='Tail')
    tip = pts[-1]
    ellipsoid('TailTuft', tip + Vector((0, 0.01, 0.05)), (0.07, 0.07, 0.09), 'GrWing', seg=8, rings=6, bone='Tail')
    for k, d in enumerate(((0, 0, 1), (0.6, 0.3, 0.6), (-0.6, 0.3, 0.6))):
        cone('TailFluff%d' % k, tip + Vector((0, 0.01, 0.07)), tip + Vector((0, 0.01, 0.07)) + Vector(d).normalized() * 0.1,
             0.04, 'GrWing', seg=5, tip_r=0.008, bone='Tail')
    # Wings held up and back: a light-brown pad and four broad dark primaries.
    for s in S2:
        b = 'Wing' + sx(s)
        sh = Vector((s * 0.2, -0.02, 0.66))
        pivot(b, sh)
        ellipsoid('WingPad' + sx(s), sh + Vector((s * 0.05, 0.1, 0.12)), (0.06, 0.16, 0.14), 'GrWingLight', seg=10,
                  rings=7, rot=(math.radians(-35), 0, 0), bone=b)
        for k in range(4):
            t = k / 3
            a = math.radians(25 + 60 * t)
            root = sh + Vector((s * 0.05, 0.1 + 0.05 * (1 - t), 0.1 + 0.08 * t))
            d = Vector((s * 0.25, math.cos(a), math.sin(a)))
            feather_tuft('Feather%s%d' % (sx(s), k), root, d, 0.3 + 0.1 * t, 0.075, 'GrWing', b)
        for k in range(3):
            t = k / 2
            a = math.radians(30 + 50 * t)
            root = sh + Vector((s * 0.07, 0.07, 0.1 + 0.06 * t))
            d = Vector((s * 0.25, math.cos(a), math.sin(a)))
            feather_tuft('Covert%s%d' % (sx(s), k), root, d, 0.2, 0.07, 'GrWingLight', b)
    # Head: big and white with a spiky fringe of fluff round the face, two ear tufts, round eyes, pink cheeks.
    c = Vector((0, -0.24, 0.9))
    pivot('Head', c)
    ellipsoid('HeadBall', c, (0.26, 0.24, 0.24), 'Plume', seg=14, rings=10, bone='Head')
    # The fringe: one star-edged ruff behind the face, its points swept a little back (a jagged halo of fluff).
    star_ruff('Ruff', c + Vector((0, 0.05, -0.01)), 0.35, 0.25, 11, 0.15, 'Plume', bone='Head')
    for s in S2:
        cone('EarTuft' + sx(s), c + Vector((s * 0.1, 0.0, 0.18)), c + Vector((s * 0.15, 0.04, 0.3)), 0.075, 'Plume',
             flat=0.55, seg=6, tip_r=0.02, bone='Head', up=(1, 0, 0))
        p = c + Vector((s * 0.165, -0.185, -0.05))
        ellipsoid('Blush' + sx(s), p, (0.036, 0.01, 0.022), 'Rose', rot=face_rot((p - c).normalized()), seg=10, rings=6,
                  bone='Head')
    # Short hooked orange beak, one piece.
    beak = [((0, -0.2, -0.04), (0.07, 0.06, 0.06)), ((0, -0.245, -0.05), (0.05, 0.045, 0.045)),
            ((0, -0.268, -0.075), (0.034, 0.032, 0.034)), ((0, -0.265, -0.1), (0.022, 0.022, 0.024))]
    blobs('Beak', [(tuple(c + Vector(p)), r) for p, r in beak], 'GrBeak', res=0.014, decimate=0.5, bone='Head')
    eye_pair(c, 0.245, 0.11, 0.04, 0.055)


def build_ratatoskr():
    # Low poly and cute, like the gryphon: a big head with a cream face, round eyes, pink cheeks, a faceted brush tail.
    pivot('Body', (0, 0, 0))
    for s in S2:
        ellipsoid('Foot' + sx(s), (s * 0.12, -0.07, 0.045), (0.08, 0.13, 0.045), 'Squirrel', seg=10, rings=6)
        ellipsoid('Thigh' + sx(s), (s * 0.13, 0.03, 0.16), (0.12, 0.13, 0.12), 'Squirrel', seg=10, rings=7)
    ellipsoid('Torso', (0, 0, 0.32), (0.2, 0.19, 0.22), 'Squirrel', seg=12, rings=8)
    ellipsoid('BellyPatch', (0, -0.12, 0.3), (0.14, 0.09, 0.17), 'SquirrelCream', seg=10, rings=7)
    # A big brush tail, faceted.
    base = Vector((0, 0.2, 0.2))
    pivot('Tail', base)
    rel = [((0, 0.1, 0.04), 0.13), ((0, 0.21, 0.22), 0.17), ((0, 0.24, 0.45), 0.18), ((0, 0.16, 0.65), 0.15),
           ((0, 0.04, 0.76), 0.11)]
    blobs('TailBrush', [(tuple(base + Vector(p)), r) for p, r in rel], 'Squirrel', res=0.04, decimate=0.45,
          bone='Tail', smooth=False)
    blobs('TailTip', [(tuple(base + Vector((0, -0.01, 0.8))), 0.085), (tuple(base + Vector((0, -0.06, 0.76))), 0.06)],
          'SquirrelCream', res=0.03, decimate=0.6, bone='Tail', smooth=False)
    # Front paws holding an acorn.
    h = Vector((0, -0.19, 0.4))
    pivot('Hands', h)
    for s in S2:
        loft('Arm' + sx(s), [Vector((s * 0.14, -0.08, 0.46)), h + Vector((s * 0.08, 0, 0.02))], [(0.042, 0.042)] * 2,
             'Squirrel', seg=6, subsurf=0, bone='Hands')
        ellipsoid('Paw' + sx(s), h + Vector((s * 0.075, -0.03, 0)), (0.05, 0.05, 0.05), 'Squirrel', seg=8, rings=6,
                  bone='Hands')
    ellipsoid('Acorn', h + Vector((0, -0.08, -0.02)), (0.065, 0.065, 0.075), 'Acorn', seg=8, rings=6, bone='Hands')
    ellipsoid('AcornCap', h + Vector((0, -0.08, 0.04)), (0.075, 0.075, 0.035), 'AcornCap', seg=8, rings=5, bone='Hands')
    loft('AcornStem', [h + Vector((0, -0.08, 0.065)), h + Vector((0.01, -0.08, 0.105))], [(0.012, 0.012)] * 2,
         'AcornCap', seg=5, subsurf=0, bone='Hands')
    # Green scarf with a silver pin.
    tilted_ring('Scarf', (0, -0.03, 0.47), 0.16, 0.055, 'Forest', tilt=0.2, ry=0.15, flat=0.9, seg=14)
    box('ScarfEnd', (0.1, -0.17, 0.39), (0.08, 0.035, 0.15), 'Forest', rot=(0.1, 0, 0.3), subsurf=0, bevel=0.01)
    box('ScarfPin', (0.11, -0.195, 0.36), (0.085, 0.02, 0.03), 'Silver', rot=(0.1, 0, 0.3), subsurf=0, bevel=0.006)
    # Head: big and round, a cream face, fat tufted ears, round eyes, pink cheeks, one buck tooth.
    c = Vector((0, -0.07, 0.72))
    pivot('Head', c)
    ellipsoid('HeadBall', c, (0.27, 0.25, 0.25), 'Squirrel', seg=14, rings=10, bone='Head')
    ellipsoid('FaceMask', c + Vector((0, -0.1, -0.05)), (0.2, 0.17, 0.16), 'SquirrelCream', seg=12, rings=8, bone='Head')
    for s in S2:
        cone('Ear' + sx(s), c + Vector((s * 0.13, 0.03, 0.18)), c + Vector((s * 0.18, 0.04, 0.36)), 0.08, 'Squirrel',
             flat=0.55, seg=6, tip_r=0.02, bone='Head', up=(1, 0, 0))
        star_ruff('EarTuft' + sx(s), c + Vector((s * 0.185, 0.05, 0.37)), 0.07, 0.035, 5, 0.05, 'EarTip', bone='Head',
                  sweep=0.02)
        p = c + Vector((s * 0.165, -0.2, -0.07))
        ellipsoid('Blush' + sx(s), p, (0.038, 0.01, 0.024), 'Rose', rot=face_rot((p - c).normalized()), seg=10, rings=6,
                  bone='Head')
    ellipsoid('Nose', c + Vector((0, -0.265, -0.04)), (0.03, 0.02, 0.022), 'Ink', seg=8, rings=6, bone='Head')
    box('Tooth', c + Vector((0, -0.255, -0.115)), (0.04, 0.012, 0.035), 'White', subsurf=0, bevel=0.006, bone='Head')
    eye_pair(c, 0.255, 0.11, 0.04, 0.06)


def build_kitten():
    # Low poly and cute, like the gryphon: a big head, cheek fluff, big green eyes, a white bib with a jagged edge.
    pivot('Body', (0, 0, 0))
    for i, (s, y) in enumerate(((-1, -0.12), (1, -0.12), (-1, 0.14), (1, 0.14))):
        hip = Vector((s * 0.1, y, 0.26))
        b = 'Leg%d' % i
        pivot(b, hip)
        loft('Leg%dLimb' % i, [hip + Vector((0, 0, 0.04)), hip + Vector((0, 0, -0.17))], [(0.06, 0.06), (0.055, 0.055)],
             'Cat', seg=8, subsurf=0, bone=b)
        ellipsoid('Sock%d' % i, hip + Vector((0, -0.015, -0.215)), (0.062, 0.072, 0.045), 'Sock', seg=10, rings=6, bone=b)
    ellipsoid('Torso', (0, 0.01, 0.34), (0.19, 0.27, 0.18), 'Cat', seg=12, rings=8)
    ellipsoid('Bib', (0, -0.2, 0.37), (0.13, 0.08, 0.12), 'Sock', seg=10, rings=7)
    for k, x in enumerate((-0.08, 0.0, 0.08)):
        cone('BibTip%d' % k, (x, -0.24 + abs(x) * 0.3, 0.32), (x * 1.1, -0.25 + abs(x) * 0.3, 0.24), 0.05, 'Sock',
             flat=0.5, seg=6, tip_r=0.014, up=(1, 0, 0))
    # Tail rising in an S and curling over at the tip.
    base = Vector((0, 0.26, 0.38))
    pivot('Tail', base)
    ctrl = [base, base + Vector((0, 0.08, 0.1)), base + Vector((0, 0.1, 0.24)), base + Vector((0, 0.04, 0.34)),
            base + Vector((0, -0.04, 0.36))]
    pts = catmull(ctrl, 3)
    n = len(pts)
    loft('TailRope', pts, [(0.055 - 0.02 * k / (n - 1),) * 2 for k in range(n)], 'Cat', seg=6, subsurf=0, bone='Tail')
    ellipsoid('TailTip', pts[-1], (0.04, 0.045, 0.04), 'CatLight', seg=8, rings=6, bone='Tail')
    # Gold collar with a lapis band and a scarab on the bib.
    tilted_ring('Collar', (0, -0.16, 0.45), 0.16, 0.024, 'Gold', tilt=0.9, ry=0.13, flat=1.4, seg=14)
    tilted_ring('CollarBand', (0, -0.17, 0.43), 0.155, 0.014, 'Royal', tilt=0.9, ry=0.125, flat=1.2, seg=14)
    ellipsoid('Scarab', (0, -0.29, 0.38), (0.035, 0.022, 0.045), 'Gold', seg=8, rings=6)
    # Head: big and wide, cheek fluff, big ears with pink insides, muzzle, whiskers, a gold earring.
    c = Vector((0, -0.18, 0.68))
    pivot('Head', c)
    ellipsoid('HeadBall', c, (0.3, 0.27, 0.26), 'Cat', seg=14, rings=10, bone='Head')
    for s in S2:
        # Cheek fluff: a few flat, faceted tufts sticking out sideways.
        for k, (dz, L) in enumerate(((-0.02, 0.1), (-0.09, 0.08))):
            root = c + Vector((s * 0.25, -0.04, dz - 0.03))
            cone('CheekFluff%s%d' % (sx(s), k), root, root + Vector((s * L, 0.02, -0.02 - 0.02 * k)), 0.05, 'Cat',
                 flat=0.5, seg=6, tip_r=0.01, bone='Head', up=(0, 0, 1))
        ellipsoid('MuzzlePad' + sx(s), c + Vector((s * 0.05, -0.23, -0.1)), (0.065, 0.05, 0.05), 'CatLight', seg=8,
                  rings=6, bone='Head')
        base_e = c + Vector((s * 0.15, 0.0, 0.18))
        cone('Ear' + sx(s), base_e, c + Vector((s * 0.22, 0.02, 0.4)), 0.11, 'Cat', flat=0.4, seg=6, tip_r=0.015,
             bone='Head', up=(1, 0, 0))
        cone('EarInner' + sx(s), base_e + Vector((0, -0.045, 0.02)), c + Vector((s * 0.21, -0.02, 0.34)), 0.065, 'Rose',
             flat=0.3, seg=6, tip_r=0.01, bone='Head', up=(1, 0, 0))
        p = c + Vector((s * 0.17, -0.2, -0.07))
        ellipsoid('Blush' + sx(s), p, (0.04, 0.01, 0.024), 'Rose', rot=face_rot((p - c).normalized()), seg=10, rings=6,
                  bone='Head')
        for k, dz in enumerate((-0.02, 0.025)):
            a = c + Vector((s * 0.12, -0.225, -0.09 + dz))
            loft('Whisker' + sx(s) + str(k), [a, a + Vector((s * 0.17, 0.03, dz * 0.8))], [(0.006, 0.006)] * 2,
                 'Whisker', seg=4, subsurf=0, bone='Head')
    ellipsoid('Nose', c + Vector((0, -0.27, -0.055)), (0.028, 0.016, 0.02), 'Rose', seg=8, rings=6, bone='Head')
    ring_in_plane('Earring', c + Vector((0.22, 0.0, 0.18)), Vector((0, 1, 0)), Vector((0, 0, 1)), 0.035, 0.035, 0.01,
                  'Gold', seg=10, tseg=4, bone='Head')
    eye_pair(c, 0.265, 0.11, 0.04, 0.064, iris='CatEye', slit=True, pupil_w=0.55)


BUILDERS = {'Gryphon': build_gryphon, 'Ratatoskr': build_ratatoskr, 'Kitten': build_kitten}


def build_all():
    clear()
    for o in list(bpy.data.objects):
        if o.type == 'EMPTY' and o.users == 0:
            bpy.data.objects.remove(o)
    BUILDERS[PET]()
    attach()
