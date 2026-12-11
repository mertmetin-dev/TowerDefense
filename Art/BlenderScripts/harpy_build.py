# Harpy: the snatcher, a woman with a bird's wings and talons (enemy). Wild dark hair, golden glowing eyes, a
# feathered body, wings spread from her back and taloned feet. Run through run.py with CHAR = 'Harpy'.
import math
from mathutils import Vector

NO_OUTLINE = ('Eye', 'Beak', 'Pec', 'Brow', 'Lash', 'Claw')
DECIMATE = 0.3
PALETTE.update({'HarpySkin': 0xb9a9b4, 'HarpyBeak': 0x5a4636, 'HarpyFeather': 0x6e4a78, 'HarpyFeatherLight': 0xa57ab4, 'HarpyHair': 0x3a2440,
                'Talon': 0x5e4a3a})


def back_wings():
    """Two wings spread from the shoulder blades, up and out behind her: long dark primaries, lighter coverts."""
    for s in SIDES:
        root = Vector((s * 0.12, Y0 + 0.22, 0.86))
        for row, (m, L0, n) in enumerate((('HarpyFeather', 0.95, 8), ('HarpyFeatherLight', 0.55, 6))):
            parts = []
            for i in range(n):
                a = math.radians(-15 + 85 * i / (n - 1))  # from just below level to steeply up
                L = L0 * (1.0 - 0.35 * abs(i - (n - 1) * 0.35) / n)
                d = Vector((s * math.cos(a), 0.35, math.sin(a))).normalized()
                tip = root + d * L
                mid = root + d * L * 0.55 + Vector((0, 0.04, 0))
                parts.append(loft('Wing%s%d_%d' % (sfx(s), row, i), [root + Vector((0, row * -0.02, 0)), mid, tip],
                                  [(0.014, 0.07), (0.016, 0.10), (0.01, 0.03)], m, seg=6, subsurf=0,
                                  frame=lambda i_, p, t: (0, 1, 0)))
            merge('Wing%s%d' % (sfx(s), row), parts)['bone'] = 'chest'


def build_all():
    clear()
    build_body(skin='HarpySkin', fist='HarpySkin', feet=None, muscle=False)
    build_face(skin='HarpySkin', hair='HarpyHair', moustache=False, brow_roll=0.5, lashes=True)
    glow_eyes('EyeGold')
    for o in list(zcoll().objects):  # no blush; the nose becomes a small dark beak
        if o.name.startswith('Blush'):
            bpy.data.objects.remove(o, do_unlink=True)
        elif o.name.startswith('Nose'):
            bpy.data.objects.remove(o, do_unlink=True)
    p, n = head_point(0, 1.25, out=0.02)
    loft('Beak', [p - n * 0.03, p + n * 0.07 + Vector((0, 0, -0.03)), p + n * 0.1 + Vector((0, 0, -0.08))],
         [(0.06, 0.05), (0.035, 0.03), (0.005, 0.005)], 'HarpyBeak', seg=10, subsurf=0, bone='head')
    hair_cap('HarpyHair', fringe=True, back=0.35)
    wild = [((0, 0.32, 1.62), 0.14)]
    for s in SIDES:
        wild += [((s * 0.38, 0.22, 1.55), 0.12), ((s * 0.46, 0.18, 1.38), 0.1)]
    blobs('HairWild', wild, 'HarpyHair', res=0.026, decimate=0.3, bone='head')
    tunic('HarpyFeather', hem=0.30, trim='HarpyFeatherLight', folds=0.08)
    back_wings()
    boots('Talon', sole='Talon', top=0.24)
    for s in SIDES:
        for k, a in enumerate((-0.45, 0, 0.45)):
            base = Vector((s * 0.128 + math.sin(a) * 0.05, Y0 - 0.16, 0.04))
            tip = base + Vector((math.sin(a) * 0.06, -0.09, -0.03))
            loft('Claw%s%d' % (sfx(s), k), [base, tip], [(0.022, 0.022), (0.004, 0.004)], 'Ink', seg=6, subsurf=0,
                 bone='toes.' + sfx(s).lower())
