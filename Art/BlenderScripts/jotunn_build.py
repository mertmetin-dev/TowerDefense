# Jötunn: a frost giant out of Jötunheim (enemy boss). Pale blue skin, glowing eyes, a white beard hung with
# icicles, a crown of ice, a fur loincloth and boots, ice shards on his shoulders and a club of ice.
# Run through run.py with CHAR = 'Jotunn'.
import math
from mathutils import Vector

NO_OUTLINE = ('Eye', 'Nose', 'MoustacheTip', 'Pec', 'Brow', 'Icicle')
DECIMATE = 0.4
PALETTE.update({'Frost': 0x9cc6dc, 'FrostHair': 0xeaf4fb, 'Ice': 0xc8ecff, 'IceDeep': 0x7fc4e8, 'FurDark': 0x5a4030})


def shard(name, base, d, length, r, matname='Ice', bone='head'):
    d = Vector(d).normalized()
    loft(name, [Vector(base), Vector(base) + d * length], [(r, r * 0.8), (0.004, 0.004)], matname, seg=5, subsurf=0,
         bone=bone)


def ice_crown():
    for k in range(7):
        a = math.radians(-75 + 25 * k)
        x, y = math.sin(a) * 0.36, 0.065 - math.cos(a) * 0.34
        shard('CrownShard%d' % k, (x, y, 1.58), (math.sin(a) * 0.25, -math.cos(a) * 0.2, 1), 0.28 - 0.06 * abs(k - 3) / 3,
              0.05, 'Ice' if k % 2 else 'IceDeep')


def ice_club(side='r', name='IceClub'):
    g, H, X, T, b = hand_frame(side, (-0.2, -0.2, 1))
    loft(name, [g - H * 0.15, g + H * 0.3, g + H * 0.75, g + H * 1.0], [(0.04, 0.04), (0.07, 0.07), (0.14, 0.13),
         (0.05, 0.05)], 'IceDeep', seg=7, subsurf=0, up=tuple(X), bone=b)
    for k in range(6):
        a = k * 2.1
        p = g + H * (0.55 + 0.07 * k)
        out = X * math.cos(a) + T * math.sin(a)
        loft(name + 'Spike%d' % k, [p + out * 0.08, p + out * 0.24 + H * 0.05], [(0.035, 0.035), (0.004, 0.004)], 'Ice',
             seg=5, subsurf=0, bone=b)


def build_all():
    clear()
    build_body(skin='Frost', fist='Frost', feet=None, muscle=True)
    build_face(skin='Frost', hair='FrostHair', moustache=True, brow_roll=0.5)
    glow_eyes('WightEye')
    hair_cap('FrostHair', fringe=False, back=0.3)
    beard('FrostHair', size=1.15, length=0.34)
    for k, x in enumerate((-0.16, -0.06, 0.05, 0.15)):
        shard('Icicle%d' % k, (x, -0.24, 0.86 - 0.04 * (k % 2)), (0, 0.05, -1), 0.16, 0.025)
    ice_crown()
    tunic('Fur', top=0.58, hem=0.24, trim='FurDark', folds=0.07)
    belt('FurDark', z=0.56, buckle='IceDeep', width=3.0)
    boots('Fur', sole='FurDark', cuff='FrostHair', top=0.24, cuff_mat='FrostHair')
    bracers('IceDeep', rim='Ice')
    for s in SIDES:
        for k in range(3):
            a = math.radians(30 + 25 * k)
            shard('Shoulder%s%d' % (sfx(s), k), (s * 0.27, Y0 + 0.03 * k, 0.92), (s * math.cos(a), 0.15, math.sin(a)),
                  0.22 - 0.03 * k, 0.05, 'Ice', bone='chest,upperarm.' + sfx(s).lower())
    ice_club('r')
