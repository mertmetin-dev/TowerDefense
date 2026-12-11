# Scarab Bearer: a tomb-robber turned porter of the sacred beetles (enemy). Tan skin, a linen head-wrap and kilt, a
# strap across the chest holding a big clay jar on his back, scarabs spilling from it and crawling on his shoulders.
# When he falls the jar breaks and they scatter. Run through run.py with CHAR = 'Bearer'.
import math
from mathutils import Vector

NO_OUTLINE = ('Eye', 'Nose', 'MoustacheTip', 'Pec', 'Brow', 'ScarabLeg')
DECIMATE = 0.3
PALETTE.update({'Clay': 0xb0643a, 'ClayDark': 0x7a3e22, 'ScarabShell': 0x3e74c0, 'ScarabDark': 0x22406e})


def scarab(name, c, d, size=1.0, bone='chest'):
    """A beetle: a domed shell split down the middle, a head, on the surface at c facing d."""
    c, d = Vector(c), Vector(d).normalized()
    ellipsoid(name, c, (0.055 * size, 0.075 * size, 0.035 * size), 'ScarabShell', rot=(0, 0, math.atan2(d.x, -d.y)),
              seg=10, rings=6, bone=bone)
    ellipsoid(name + 'Head', c + d * 0.07 * size, (0.03 * size, 0.025 * size, 0.022 * size), 'ScarabDark', seg=8, rings=6,
              bone=bone)


def jar():
    c = Vector((0, Y0 + 0.46, 0.5))
    pts = [c + Vector((0, 0, z)) for z in (0.0, 0.16, 0.42, 0.68, 0.8, 0.88)]
    loft('Jar', pts, [(0.1, 0.1), (0.3, 0.27), (0.36, 0.32), (0.25, 0.22), (0.17, 0.16), (0.2, 0.19)], 'Clay', seg=16,
         subsurf=1, caps=(True, False), bone='chest,spine')
    ring('JarBand', tuple(c + Vector((0, 0, 0.42))), 0.365, 0.325, 0.02, 'ClayDark', flat=1.5, seg=24, tseg=4,
         bone='chest,spine')
    ellipsoid('JarMouth', c + Vector((0, 0, 0.86)), (0.16, 0.15, 0.035), 'ScarabDark', seg=12, rings=6, bone='chest')
    for k, (dx, dy, dz) in enumerate(((0.0, 0.0, 0.9), (0.1, 0.05, 0.89), (-0.09, -0.04, 0.89), (0.2, -0.08, 0.7))):
        scarab('ScarabJar%d' % k, c + Vector((dx, dy, dz)), (dx + 0.01, dy - 0.05, 0), 1.5)
    # Straps over the shoulders to the jar.
    for s in SIDES:
        loft('Strap' + sfx(s), [Vector((s * 0.2, Y0 - 0.2, 0.95)), Vector((s * 0.22, Y0 - 0.21, 0.55)),
                                Vector((s * 0.2, Y0 + 0.24, 0.7))], [(0.03, 0.012)] * 3, 'Leather', seg=4, subsurf=0,
             bone='chest,spine', frame=lambda i, p, t: Vector((0, -1, 0)))


def build_all():
    clear()
    build_body(skin='Tan', fist='Tan', feet='sandals', muscle=True)
    build_face(skin='Tan', hair='Black', moustache=True, brow_roll=0.4)
    head_band('HeadWrap', 'Linen', z=1.5, tube=0.05, flat=1.4)
    hair_cap('Linen', fringe=False, back=0.0, sides=False, crown=1.02, name='HeadCloth')
    kilt('Linen', apron='Royal', girdle='Leather', band=None)
    jar()
    scarab('ScarabShoulderL', (0.24, Y0 - 0.02, 0.99), (1, -0.4, 0), 1.4)
    scarab('ScarabShoulderR', (-0.22, Y0 - 0.08, 0.98), (-0.3, -1, 0), 1.3)
    scarab('ScarabArm', (0.38, Y0 + 0.0, 0.93), (1, 0.2, 0), 1.2, bone='upperarm.l')
    bracers('Leather', rim=None)
