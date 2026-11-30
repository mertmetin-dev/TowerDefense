# Shared chibi body and face on the KayKit Rig_Medium proportions. Run after zeus_lib.py.
import math
from mathutils import Vector

SIDES = (1, -1)  # +X is the character's left (.l bones), -X its right (.r)


def sfx(s):
    return 'L' if s > 0 else 'R'


def build_body(skin='Skin', fist='Skin', feet='sandals', head=True, muscle=True):
    # Head and neck.
    if head:
        ellipsoid('Head', (0, 0.065, 1.31), (0.40, 0.38, 0.40), skin, seg=26, rings=16, bone='head')
    loft('Neck', [(0, Y0, 0.88), (0, Y0, 1.02)], [(0.13, 0.12), (0.13, 0.12)], skin, seg=16, subsurf=0, bone='head')
    # Torso (bare skin; the robe goes over it).
    zs = [0.30, 0.42, 0.55, 0.68, 0.78, 0.86, 0.93, 0.985]
    rr = [(0.22, 0.18), (0.23, 0.185), (0.25, 0.19), (0.29, 0.205), (0.32, 0.215), (0.32, 0.21), (0.27, 0.18), (0.14, 0.12)]
    loft('Torso', [(0, Y0, z) for z in zs], rr, skin, seg=20, subsurf=0)
    for s in SIDES if muscle else ():
        ellipsoid('Pec' + sfx(s), (s * 0.12, Y0 - 0.15, 0.80), (0.13, 0.08, 0.09), skin, rot=(0, s * -0.15, 0), seg=12, rings=8)
    # Arms in T-pose along X.
    xs = [0.16, 0.23, 0.30, 0.36, 0.43, 0.50, 0.56]
    ar = [(0.11, 0.10), (0.12, 0.11), (0.105, 0.098), (0.088, 0.083), (0.092, 0.086), (0.082, 0.077), (0.07, 0.066)]
    for s in SIDES:
        loft('Arm' + sfx(s), [(s * x, Y0 + 0.005, 0.83) for x in xs], ar, skin, seg=16, subsurf=0)
        # Bicep and shoulder muscle.
        if muscle:
            ellipsoid('Delt' + sfx(s), (s * 0.19, Y0, 0.85), (0.11, 0.115, 0.105), skin, seg=16, rings=10)
            ellipsoid('Bicep' + sfx(s), (s * 0.27, Y0 - 0.02, 0.85), (0.08, 0.075, 0.07), skin, seg=14, rings=10)
        # Fist: rounded block, thumb and knuckles.
        box('Fist' + sfx(s), (s * 0.635, Y0, 0.815), (0.15, 0.15, 0.15), fist, subsurf=2)
        ellipsoid('Thumb' + sfx(s), (s * 0.59, Y0 - 0.075, 0.845), (0.04, 0.035, 0.055), fist, rot=(0.3, 0, s * 0.4), seg=12, rings=8)
    # Legs and sandals.
    zs = [0.42, 0.30, 0.22, 0.15, 0.09]
    lr = [(0.09, 0.09), (0.082, 0.082), (0.07, 0.07), (0.076, 0.073), (0.06, 0.06)]
    for s in SIDES:
        loft('Leg' + sfx(s), [(s * 0.128, Y0, z) for z in zs], lr, skin, seg=14, subsurf=0)
        if feet != 'sandals':
            continue
        box('Foot' + sfx(s), (s * 0.128, Y0 - 0.035, 0.05), (0.13, 0.25, 0.09), skin, subsurf=2)
        box('Sole' + sfx(s), (s * 0.128, Y0 - 0.035, 0.012), (0.15, 0.275, 0.026), 'Leather', subsurf=0, bevel=0.008)
        ring('AnkleStrap' + sfx(s), (s * 0.128, Y0, 0.125), 0.066, 0.066, 0.012, 'Gold', flat=1.4, seg=16, tseg=5)
        for k, y in enumerate((-0.05, -0.12)):
            ring('FootStrap%s%d' % (sfx(s), k), (s * 0.128, Y0 + y, 0.052), 0.068, 0.046, 0.011, 'Leather', axis='Y',
                 flat=1.5, seg=16, tseg=5)


def build_face(skin='Skin', hair='Hair', moustache=True, brow_roll=0.28, brow=(0.17, 0.05, 0.055), lashes=False):
    for s in SIDES:
        p, n = head_point(s * 0.14, 1.33, out=-0.008)
        ellipsoid('Eye' + sfx(s), p, (0.042, 0.022, 0.062), 'Ink', rot=face_rot(n), seg=12, rings=8, bone='head')
        p, n = head_point(s * 0.125, 1.355, out=0.012)
        ellipsoid('EyeShine' + sfx(s), p, (0.014, 0.008, 0.017), 'EyeWhite', rot=face_rot(n), seg=8, rings=6, bone='head')
        # Heavy brows, inner ends low: stern.
        p, n = head_point(s * 0.15, 1.425, out=0.018)
        box('Brow' + sfx(s), p, brow, hair, rot=face_rot(n, roll=s * brow_roll), subsurf=2, bone='head')
        if lashes:
            p, n = head_point(s * 0.19, 1.37, out=0.0)
            ellipsoid('Lash' + sfx(s), p, (0.055, 0.016, 0.022), 'Ink', rot=face_rot(n, roll=s * -0.5), seg=8, rings=6,
                      bone='head')
            p, n = head_point(s * 0.22, 1.22, out=-0.004)
            ellipsoid('Blush' + sfx(s), p, (0.06, 0.012, 0.035), 'Rose', rot=face_rot(n), seg=10, rings=6, bone='head')
        if not moustache:
            continue
        # Moustache, drooping outward.
        p, n = head_point(s * 0.085, 1.195, out=0.03)
        ellipsoid('Moustache' + sfx(s), p, (0.10, 0.045, 0.04), hair, rot=face_rot(n, roll=s * -0.38), seg=14, rings=8, bone='head')
        p, n = head_point(s * 0.17, 1.15, out=0.03)
        ellipsoid('MoustacheTip' + sfx(s), p, (0.035, 0.03, 0.045), hair, rot=face_rot(n), seg=10, rings=8, bone='head')
    p, n = head_point(0, 1.255, out=-0.01)
    ellipsoid('Nose', p, (0.06, 0.055, 0.058), skin, rot=face_rot(n), seg=14, rings=10, bone='head')


