# Achilles: the greatest warrior at Troy. Bronze Corinthian helmet with a red horsehair crest, muscled cuirass
# over a red tunic, greaves, round shield and spear. Run through run.py with CHAR = 'Achilles'.
import math
from mathutils import Vector

NO_OUTLINE = ('Eye', 'Nose', 'MoustacheTip', 'Pec', 'Brow', 'Lash', 'Mouth', 'CuirassPec')


def build_helmet():
    helmet('Helm', 'Bronze', rim=None, c=(0, 0.075, 1.33), r=(0.45, 0.43, 0.44), rim_z=1.47)
    # Cheek guards down the sides of the face and a nose guard.
    for s in SIDES:
        loft('HelmCheek' + sfx(s), [(s * 0.39, 0.0, 1.49), (s * 0.40, -0.08, 1.30), (s * 0.33, -0.17, 1.13)],
             [(0.03, 0.12), (0.03, 0.11), (0.03, 0.07)], 'Bronze', seg=8, subsurf=1, bone='head',
             frame=lambda i, p, t: (0, 0, 1))
    box('HelmNose', (0, -0.33, 1.45), (0.06, 0.04, 0.16), 'Bronze', subsurf=0, bevel=0.012, rot=(0.15, 0, 0), bone='head')
    # Crest: a ridge from front to back with a red horsehair plume on it.
    pts = []
    for k in range(11):
        a = math.radians(-60 + 160 * k / 10)
        pts.append(Vector((0, 0.075 + math.sin(a) * 0.50, 1.33 + math.cos(a) * 0.50)))
    loft('HelmRidge', pts, [(0.03, 0.03)] * len(pts), 'BronzeDark', seg=6, subsurf=0, bone='head',
         frame=lambda i, p, t: (1, 0, 0))
    plume = []
    for k in range(12):
        a = math.radians(-62 + 175 * k / 11)
        rr = 0.62 + 0.06 * math.sin(math.pi * k / 11)
        plume.append(((0, 0.075 + math.sin(a) * rr, 1.33 + math.cos(a) * rr), (0.06, 0.13, 0.13)))
    blobs('HelmPlume', plume, 'Crimson', res=0.02, decimate=0.35, bone='head')


def build_all():
    clear()
    build_body(skin='Skin', fist='Skin', feet='sandals')
    build_face(skin='Skin', hair='Auburn', moustache=False, brow_roll=0.35)
    hair_cap('Auburn', fringe=False, back=0.10)
    build_helmet()
    tunic('Crimson', hem=0.28, trim='Bronze')
    cuirass('Bronze', trim='BronzeDark', strips='Leather')
    cape('Crimson', inner='Garnet', bottom=0.34, clasps='Bronze')
    greaves('Bronze')
    bracers('Bronze', rim='BronzeDark')
    spear('r', below=0.6, above=1.3)
    round_shield('l', face='Royal', rim='Bronze', boss='Bronze')
