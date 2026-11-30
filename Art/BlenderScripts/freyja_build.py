# Freyja: goddess of love and seidr magic. Long golden hair with braids, a gold circlet with an amber stone,
# the Brisingamen necklace, a green gown with a falcon-feather cloak, a staff with a glowing amber orb.
# Run through run.py with CHAR = 'Freyja'.
import math
from mathutils import Vector

NO_OUTLINE = ('Eye', 'Nose', 'MoustacheTip', 'Pec', 'Brow', 'Lash', 'Mouth', 'Blush', 'Bead')


def build_head():
    hair_cap('Honey', fringe=True, back=0.35)
    for s in SIDES:
        braid('Braid' + sfx(s), 'Honey', (s * 0.31, -0.04, 1.16), (s * 0.23, -0.16, 0.74), r=0.05, ring_mat='Gold')
    head_band('Circlet', 'Gold', z=1.55, tilt=0.25, tube=0.016, flat=1.5)
    ellipsoid('CircletStone', (0, -0.33, 1.53), (0.045, 0.025, 0.055), 'Amber', seg=10, rings=8, bone='head')


def build_necklace():
    ring('Brisingamen', (0, Y0 - 0.01, 0.935), 0.275, 0.215, 0.018, 'Gold', flat=1.2, seg=28, tseg=5, bone='chest')
    for k in range(5):
        a = math.radians(270 + (k - 2) * 18)
        z = 0.90 - 0.03 * (2 - abs(k - 2))
        ellipsoid('Bead%d' % k, (math.cos(a) * 0.29, Y0 - 0.01 + math.sin(a) * 0.245, z), (0.03, 0.03, 0.035), 'Amber',
                  seg=10, rings=8, bone='chest')


def build_feathers():
    cape('Feather', inner='FeatherLight', bottom=0.20, clasps='Gold')
    # Falcon-feather mantle over the shoulders: overlapping feathers in two browns.
    for k in range(13):
        a = math.radians(-20 + 220 * k / 12)
        c = Vector((math.cos(a) * 0.36, Y0 + math.sin(a) * 0.28, 0.95))
        out = Vector((math.cos(a), math.sin(a), 0))
        d = (out * 0.6 + Vector((0, 0, -1))).normalized()
        loft('Feather%d' % k, [c, c + d * 0.12, c + d * 0.22], [(0.06, 0.015), (0.065, 0.016), (0.01, 0.008)],
             'Feather' if k % 2 else 'FeatherLight', seg=6, subsurf=1, bone='chest,upperarm.l,upperarm.r',
             frame=lambda i, p, t, out=out: out.cross(Vector((0, 0, 1))))


def build_staff():
    g, H, X, T, b = staff('r', idle_dir=(-0.08, -0.12, 1), below=0.45, above=1.2)
    top = g + H * 1.2
    for e in range(3):
        a = 2 * math.pi * e / 3
        d = (X * math.cos(a) + T * math.sin(a))
        loft('StaffProng%d' % e, [top, top + H * 0.08 + d * 0.08, top + H * 0.2 + d * 0.06], [(0.016, 0.016)] * 3, 'Gold',
             seg=6, subsurf=0, up=tuple(H), bone=b)
    ellipsoid('StaffOrb', top + H * 0.13, (0.08, 0.08, 0.08), 'Amber', seg=14, rings=10, bone=b)
    for d in (0.0, 0.5):
        loft('StaffBand%d' % int(d * 10), [g + H * (d - 0.02), g + H * (d + 0.02)], [(0.04, 0.04)] * 2, 'Gold', seg=8,
             subsurf=0, up=tuple(X), bone=b)


def build_all():
    clear()
    build_body(skin='SkinFair', fist='SkinFair', feet='sandals', muscle=False)
    build_face(skin='SkinFair', hair='Honey', moustache=False, brow_roll=-0.12, brow=(0.14, 0.035, 0.04), lashes=True)
    build_head()
    robe('Moss', hem=0.10, trim='Gold')
    belt('Gold', z=0.53, buckle='Amber', width=1.4)
    build_necklace()
    build_feathers()
    bracers('Gold', x0=0.46, x1=0.53)
    build_staff()
