# Valkyrie: chooser of the slain. Silver helmet with white wings, blond braids, silver breastplate over a blue
# tunic, a red round shield with a white cross and a spear. Run through run.py with CHAR = 'Valkyrie'.
import math
from mathutils import Vector, Matrix

NO_OUTLINE = ('Eye', 'Nose', 'MoustacheTip', 'Pec', 'Brow', 'Lash', 'Mouth', 'Blush', 'CuirassPec')


def build_head():
    hair_cap('Blond', fringe=True, back=0.0)
    for s in SIDES:
        braid('Braid' + sfx(s), 'Blond', (s * 0.30, -0.02, 1.16), (s * 0.24, -0.14, 0.78), r=0.055, ring_mat='Gold')
    helmet('Helm', 'Silver', rim='Gold', c=(0, 0.065, 1.33), r=(0.44, 0.42, 0.44), rim_z=1.52)
    # A wing on each side: three white feathers fanning up and back.
    for s in SIDES:
        base = Vector((s * 0.42, 0.10, 1.60))
        for k in range(4):
            a = math.radians(25 + 22 * k)
            d = Vector((s * math.sin(a) * 0.35, 0.10 + 0.10 * k, math.cos(a))).normalized()
            L = 0.42 - 0.06 * k
            pts = [base + d * 0.02, base + d * (L * 0.5), base + d * L]
            loft('HelmWing%s%d' % (sfx(s), k), pts, [(0.08, 0.02), (0.10, 0.022), (0.015, 0.01)], 'White', seg=6,
                 subsurf=1, bone='head', frame=lambda i, p, t: Vector((0, 1, 0)))


def build_all():
    clear()
    build_body(skin='SkinFair', fist='Leather', feet=None, muscle=False)
    build_face(skin='SkinFair', hair='Blond', moustache=False, brow_roll=0.25, brow=(0.15, 0.04, 0.045), lashes=True)
    build_head()
    tunic('Royal', hem=0.28, trim='Gold')
    cuirass('Silver', trim='Gold', strips=None)
    trousers('Trousers')
    boots('Boot', sole='DarkIron', cuff='White', cuff_mat='White', top=0.24)
    bracers('Silver', rim='Gold')
    cape('Royal', inner='RoyalDark', bottom=0.30, clasps='Gold')
    spear('r', below=0.6, above=1.3, tip='Silver', collar_mat='Gold')
    c, N, X, T, b = round_shield('l', face='Crimson', rim='Mail', boss='Iron')
    for name, u, v in (('ShieldCrossA', X, T), ('ShieldCrossB', T, X)):
        box(name, c + N * 0.027, (0.05, 0.54, 0.012), 'White', subsurf=0, bone=b,
            basis=Matrix((u, v, N)).transposed())
