# Titan: Kronos, lord of the Titans, come to take Olympus back (enemy boss). Stone-grey skin, glowing eyes, a white
# beard and mane, a spiked gold crown, a wine-dark robe and cloak, and the great sickle he cut the sky with.
# Run through run.py with CHAR = 'Titan'.
import math
from mathutils import Vector

NO_OUTLINE = ('Eye', 'Nose', 'MoustacheTip', 'Pec', 'Brow')
DECIMATE = 0.4
PALETTE.update({'TitanSkin': 0x9a98a8, 'TitanRobe': 0x5e2a48, 'TitanRobeDark': 0x3e1c30})


def crown():
    head_band('Crown', 'Gold', z=1.55, tube=0.03, flat=1.8)
    for k in range(9):
        a = math.radians(-80 + 20 * k)
        x, y = math.sin(a) * 0.40, 0.065 - math.cos(a) * 0.38
        h = 0.2 if k % 2 == 0 else 0.13
        loft('CrownSpike%d' % k, [(x, y, 1.55), (x, y, 1.55 + h)], [(0.045, 0.045), (0.004, 0.004)], 'Gold', seg=4,
             subsurf=0, bone='head')


def sickle(side='r', name='Harpe'):
    # Held out to the side, so the blade clears the face.
    g, H, X, T, b = hand_frame(side, (-0.55, -0.35, 1), (0, -1, 0))
    loft(name + 'Grip', [g - H * 0.15, g + H * 0.42], [(0.032, 0.032)] * 2, 'LeatherDark', seg=8, subsurf=0, up=tuple(X),
         bone=b)
    pts = catmull([g + H * 0.4, g + H * 0.72 + X * 0.04, g + H * 0.84 + X * 0.25, g + H * 0.76 + X * 0.46,
                   g + H * 0.58 + X * 0.52], 4)
    n = len(pts)
    loft(name + 'Blade', pts, [(0.014, 0.05 + 0.05 * math.sin(math.pi * k / (n - 1))) for k in range(n)], 'Silver',
         seg=4, subsurf=0, bone=b, frame=lambda i, p, t: T)


def build_all():
    clear()
    build_body(skin='TitanSkin', fist='TitanSkin', feet='sandals', muscle=True)
    build_face(skin='TitanSkin', hair='White', moustache=True, brow_roll=0.5)
    glow_eyes('Amber')
    hair_cap('White', fringe=False, back=0.3)
    beard('White', size=1.15, length=0.36)
    crown()
    tunic('TitanRobe', top=0.58, hem=0.16, trim='Gold', folds=0.06)
    belt('Gold', z=0.56, buckle='Gold', width=3.0)
    cape('TitanRobe', inner='TitanRobeDark', bottom=0.14, clasps='Gold')
    bracers('Gold', rim='TitanRobeDark')
    sickle('r')
