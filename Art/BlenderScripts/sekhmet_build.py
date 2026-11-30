# Sekhmet: the lioness, goddess of war and plague. Lioness head with a mane, sun disc and cobra above, striped
# lappets, a red gown with a broad collar, and two khopesh blades. Run through run.py with CHAR = 'Sekhmet'.
import math
from mathutils import Vector

NO_OUTLINE = ('Eye', 'Nose', 'Pec', 'Brow', 'Lash', 'Whisker')
HC = Vector((0, 0.08, 1.33))


def build_head():
    # A ruff behind and round the face, kept behind it so the face stays feline.
    mane = [((0, 0.20, 1.30), (0.38, 0.26, 0.38))]
    for k in range(10):
        a = math.radians(-20 + 220 * k / 9)
        mane.append(((math.cos(a) * 0.38, 0.10, 1.30 + math.sin(a) * 0.34), 0.10))
    blobs('Mane', mane, 'LionMane', res=0.024, decimate=0.35, bone='head')
    ellipsoid('LionFace', HC + Vector((0, -0.04, 0.0)), (0.33, 0.30, 0.32), 'Lioness', seg=24, rings=14, bone='head')
    # Muzzle: two whisker pads, a small chin and a broad nose on top.
    for s in SIDES:
        ellipsoid('MuzzlePad' + sfx(s), (s * 0.07, -0.31, 1.21), (0.085, 0.07, 0.065), 'Cream', seg=12, rings=8,
                  bone='head')
    ellipsoid('Chin', (0, -0.27, 1.13), (0.07, 0.05, 0.04), 'Cream', seg=10, rings=6, bone='head')
    ellipsoid('Nose', (0, -0.37, 1.27), (0.055, 0.03, 0.03), 'Falcon', seg=10, rings=6, bone='head')
    loft('NoseBridge', [(0, -0.30, 1.38), (0, -0.35, 1.29)], [(0.05, 0.03), (0.04, 0.03)], 'Lioness', seg=8, subsurf=1,
         bone='head')
    for s in SIDES:
        ellipsoid('LionEar' + sfx(s), (s * 0.22, 0.02, 1.66), (0.075, 0.035, 0.09), 'Lioness', seg=10, rings=8, bone='head')
        p = Vector((s * 0.14, -0.27, 1.40))
        nrm = (p - HC).normalized()
        ellipsoid('Eye' + sfx(s), p, (0.07, 0.022, 0.034), 'EyeGold', rot=face_rot(nrm, roll=s * 0.3), seg=12, rings=8,
                  bone='head')
        ellipsoid('Brow' + sfx(s), p + Vector((0, -0.015, 0.06)), (0.08, 0.025, 0.02), 'Falcon',
                  rot=face_rot(nrm, roll=s * 0.4), seg=10, rings=6, bone='head')
    # Striped lappets falling from behind the face.
    for s in SIDES:
        for k in range(5):
            box('Lappet%s%d' % (sfx(s), k), (s * 0.33, 0.0, 1.10 - k * 0.075), (0.15, 0.12, 0.075),
                'Gold' if k % 2 == 0 else 'Royal', subsurf=0, bevel=0.012, bone='head')
    sun_disc(z=1.92, r=0.26, y=0.12)


def build_all():
    clear()
    build_body(skin='Tan', fist='Tan', feet='sandals', head=False, muscle=False)
    build_head()
    robe('Crimson', hem=0.10, trim='Gold')
    collar(('Royal', 'Turquoise', 'Royal', 'Gold'))
    belt('Gold', z=0.53, buckle='Turquoise', width=1.6)
    bracers('Gold', rim='Royal', x0=0.46, x1=0.53)
    khopesh('r', 'KhopeshR', idle_dir=(-0.3, -0.6, 0.4))
    khopesh('l', 'KhopeshL', idle_dir=(0.3, -0.6, 0.4))
