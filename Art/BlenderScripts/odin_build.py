# Odin: the Allfather as a wanderer. Wide-brimmed grey hat, eye patch, long white beard, blue-grey robe and a dark
# cloak, a raven on his shoulder and the spear Gungnir. Run through run.py with CHAR = 'Odin'.
import math
from mathutils import Vector

NO_OUTLINE = ('Eye', 'Nose', 'MoustacheTip', 'Pec', 'Brow', 'Lash', 'Mouth', 'Blush', 'Patch', 'RavenEye')


def build_head():
    hair_cap('White', fringe=False, back=0.25)
    beard('White', size=1.05, length=0.30)
    # Patch over his right eye (-X) and its strap.
    p, n = head_point(-0.14, 1.34, out=0.012)
    ellipsoid('Patch', p, (0.085, 0.02, 0.08), 'Black', rot=face_rot(n), seg=12, rings=8, bone='head')
    strap = head_band('PatchStrap', 'Black', z=1.42, tilt=-0.25, tube=0.01, flat=1.4)
    # The wanderer's hat: a broad brim and a soft, slightly bent crown.
    c = Vector((0, 0.07, 1.56))
    loft('HatBrim', [c - Vector((0, 0, 0.015)), c + Vector((0, 0, 0.015))], [(0.70, 0.66), (0.68, 0.64)], 'HatGrey', seg=32,
         subsurf=1, bone='head')
    loft('HatCrown', [c, c + Vector((0, 0.01, 0.16)), c + Vector((0.02, 0.03, 0.30)), c + Vector((0.05, 0.05, 0.36))],
         [(0.38, 0.36), (0.34, 0.32), (0.24, 0.22), (0.08, 0.08)], 'HatGrey', seg=24, subsurf=1, bone='head')
    ring('HatBand', tuple(c + Vector((0, 0, 0.05))), 0.375, 0.355, 0.02, 'WandererDark', flat=1.6, seg=28, tseg=5,
         bone='head')


def build_raven():
    c = Vector((0.27, Y0 + 0.02, 1.02))
    b = 'chest,upperarm.l'
    ellipsoid('Raven', c, (0.09, 0.14, 0.09), 'Raven', rot=(0.3, 0, 0), seg=14, rings=10, bone=b)
    h = c + Vector((0, -0.12, 0.10))
    ellipsoid('RavenHead', h, (0.07, 0.07, 0.07), 'Raven', seg=12, rings=8, bone=b)
    loft('RavenBeak', [h + Vector((0, -0.05, 0)), h + Vector((0, -0.14, -0.02))], [(0.025, 0.02), (0.003, 0.003)],
         'HatGrey', seg=6, subsurf=0, bone=b)
    for s in SIDES:
        ellipsoid('RavenEye' + sfx(s), h + Vector((s * 0.045, -0.03, 0.02)), (0.014, 0.014, 0.014), 'Amber', seg=6,
                  rings=4, bone=b)
    loft('RavenTail', [c + Vector((0, 0.10, -0.02)), c + Vector((0, 0.24, -0.08))], [(0.05, 0.012), (0.07, 0.01)],
         'Raven', seg=4, subsurf=0, bone=b)


def build_all():
    clear()
    build_body(skin='Skin', fist='Skin', feet=None)
    build_face(skin='Skin', hair='White', moustache=True, brow_roll=0.4)
    build_head()
    robe('Wanderer', hem=0.12, trim='WandererDark')
    belt('Leather', z=0.52, buckle='Silver', width=2.0)
    boots('Black', sole='Charcoal', top=0.20)
    sleeves('Wanderer')
    cape('WandererDark', inner='Charcoal', bottom=0.14, clasps='Silver')
    build_raven()
    spear('r', below=0.7, above=1.35, shaft='WoodDark', tip='Silver', collar_mat='Gold')
