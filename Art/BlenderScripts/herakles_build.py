# Herakles: the strongest of heroes, wearing the Nemean lion as a hood and cloak, bare-chested, with a knotted
# olive-wood club. Run through run.py with CHAR = 'Herakles'.
import math
from mathutils import Vector

NO_OUTLINE = ('Eye', 'Nose', 'MoustacheTip', 'Pec', 'Brow', 'Lash', 'Mouth', 'LionEye', 'LionNose')


def build_lion():
    # The hood: the lion's scalp over the head, its face above the brow, a mane framing the face.
    helmet('LionHood', 'Pelt', rim=None, c=(0, 0.08, 1.33), r=(0.45, 0.43, 0.45), rim_z=1.36)
    ellipsoid('LionBrow', (0, -0.25, 1.73), (0.26, 0.14, 0.08), 'Pelt', seg=16, rings=8, bone='head')
    ellipsoid('LionMuzzle', (0, -0.36, 1.63), (0.20, 0.12, 0.085), 'Pelt', seg=16, rings=10, bone='head')
    for s in SIDES:
        ellipsoid('LionCheek' + sfx(s), (s * 0.07, -0.45, 1.59), (0.065, 0.05, 0.05), 'Cream', seg=10, rings=8, bone='head')
        ellipsoid('LionEye' + sfx(s), (s * 0.12, -0.36, 1.72), (0.045, 0.02, 0.022), 'Black', rot=(0, s * 0.3, 0), seg=8,
                  rings=6, bone='head')
        ellipsoid('LionEar' + sfx(s), (s * 0.24, -0.10, 1.86), (0.065, 0.04, 0.06), 'Pelt', seg=10, rings=8, bone='head')
    ellipsoid('LionNose', (0, -0.48, 1.65), (0.055, 0.035, 0.035), 'Black', seg=10, rings=6, bone='head')
    # The mane: a big ruff round the lion's face on top of the head, falling down the sides.
    mane = []
    fc = Vector((0, -0.12, 1.70))
    for k in range(16):
        a = 2 * math.pi * k / 16
        if math.sin(a) < -0.6:
            continue  # leave the bottom open over the man's face
        mane.append((tuple(fc + Vector((math.cos(a) * 0.31, 0.06, math.sin(a) * 0.22))), 0.125))
    mane.append((tuple(fc + Vector((0, 0.08, 0.02))), (0.30, 0.12, 0.22)))
    for s in SIDES:
        mane += [((s * 0.42, 0.00, 1.40), 0.10), ((s * 0.41, 0.05, 1.22), 0.095), ((s * 0.36, 0.10, 1.05), 0.09)]
    blobs('LionMane', mane, 'LionMane', res=0.022, decimate=0.35, bone='head')
    # Pelt cloak down the back and the forepaws knotted on the chest.
    cape('Pelt', inner='LionMane', bottom=0.32, clasps=None, name='LionPelt')
    for s in SIDES:
        pts = catmull([Vector((s * 0.27, Y0 - 0.05, 0.98)), Vector((s * 0.20, Y0 - 0.25, 0.86)),
                       Vector((s * 0.04, Y0 - 0.27, 0.80))], 4)
        loft('LionPaw' + sfx(s), pts, [(0.07, 0.05)] * len(pts), 'Pelt', seg=10, subsurf=1, bone='chest')


def build_all():
    clear()
    build_body(skin='Skin', fist='Skin', feet='sandals')
    build_face(skin='Skin', hair='Brown', moustache=True, brow_roll=0.35)
    beard('Brown', size=0.8)
    build_lion()
    tunic('Garnet', top=0.58, hem=0.28, trim='Bronze')
    belt('Leather', z=0.54, buckle='Bronze', width=3.0)
    bracers('Leather', rim='Bronze')
    club('r')
