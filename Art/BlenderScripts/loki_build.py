# Loki: the trickster. Black hair swept up into a point, a sly grin, green and charcoal clothes, an emerald cloak,
# a serpent draped over his shoulders and two daggers. Run through run.py with CHAR = 'Loki'.
import math
from mathutils import Vector

NO_OUTLINE = ('Eye', 'Nose', 'MoustacheTip', 'Pec', 'Brow', 'Lash', 'Mouth', 'Blush', 'SnakeEye')


def build_head():
    hair_cap('Black', fringe=False, back=0.10)
    # Swept-back hair rising to a point over the brow.
    blobs('HairPoint', [((0, -0.10, 1.66), 0.10), ((0, -0.04, 1.76), 0.08), ((0, 0.02, 1.85), 0.055),
                        ((0, 0.06, 1.92), 0.03)], 'Black', res=0.016, decimate=0.5, bone='head')
    # Sly grin, higher on one side.
    pts = []
    for k in range(9):
        x = -0.11 + 0.22 * k / 8
        p, n = head_point(x, 1.15 + 3.2 * x * x + 0.12 * x, out=0.004)
        pts.append(p)
    loft('Mouth', pts, [(0.012, 0.012)] * 9, 'Ink', seg=6, subsurf=0, bone='head', frame=lambda i, p, t: (0, -1, 0))


def build_snake():
    # Round the back of the neck from the left shoulder, head raised over the right shoulder.
    ctrl = [Vector((0.30, Y0 - 0.20, 0.80)), Vector((0.30, Y0 - 0.02, 0.97)), Vector((0.15, Y0 + 0.22, 1.00)),
            Vector((-0.15, Y0 + 0.22, 1.00)), Vector((-0.33, Y0 - 0.02, 0.99)), Vector((-0.40, Y0 - 0.18, 1.04)),
            Vector((-0.46, Y0 - 0.26, 1.15))]
    path = catmull(ctrl, 5)
    n = len(path)
    radii = [(0.03 + 0.04 * math.sin(math.pi * min(1, k / (n * 0.9))), 0.03 + 0.035 * math.sin(math.pi * min(1, k / (n * 0.9))))
             for k in range(n)]
    loft('Snake', path, radii, 'Snake', seg=10, subsurf=1, bone='chest')
    head = path[-1] + Vector((0, -0.06, 0.02))
    ellipsoid('SnakeHead', head, (0.075, 0.10, 0.055), 'Snake', rot=(0.3, 0, 0), seg=12, rings=8, bone='chest')
    for s in SIDES:
        ellipsoid('SnakeEye' + sfx(s), head + Vector((s * 0.05, -0.04, 0.03)), (0.016, 0.016, 0.016), 'Amber', seg=8,
                  rings=6, bone='chest')
    loft('SnakeTongue', [head + Vector((0, -0.10, -0.01)), head + Vector((0, -0.17, -0.02))], [(0.012, 0.004)] * 2,
         'Crimson', seg=4, subsurf=0, bone='chest')


def build_all():
    clear()
    build_body(skin='SkinFair', fist='SkinFair', feet=None, muscle=False)
    build_face(skin='SkinFair', hair='Black', moustache=False, brow_roll=0.18, brow=(0.16, 0.04, 0.045))
    build_head()
    tunic('Emerald', hem=0.30, trim='Gold', folds=0.05)
    belt('Charcoal', z=0.52, buckle='Gold', width=2.0)
    trousers('Charcoal')
    boots('Black', sole='Charcoal', top=0.24)
    sleeves('Charcoal')
    bracers('Gold', x0=0.46, x1=0.53)
    cape('EmeraldDark', inner='Charcoal', bottom=0.30, clasps='Gold')
    build_snake()
    dagger('r', 'DaggerR')
    dagger('l', 'DaggerL')
