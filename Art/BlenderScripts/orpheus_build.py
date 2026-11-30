# Orpheus: the singer whose lyre charmed the dead. Black curls, ivy-green wreath, long linen robe with a blue
# sash, sandals, lyre in the left hand. Run through run.py with CHAR = 'Orpheus'.
import math
from mathutils import Vector

NO_OUTLINE = ('Eye', 'Nose', 'MoustacheTip', 'Pec', 'Brow', 'Lash', 'Mouth', 'LyreString')


def build_curls():
    hair_cap('DarkHair', fringe=True, back=0.12)
    curls = []
    for k in range(14):
        a = math.radians(-20 + 220 * k / 13)
        curls.append(((math.cos(a) * 0.40, 0.09 + math.sin(a) * 0.36, 1.36 + 0.06 * math.sin(3 * a)), 0.075))
    for s in SIDES:
        curls += [((s * 0.38, -0.02, 1.22), 0.08), ((s * 0.36, 0.08, 1.10), 0.08)]
    blobs('HairCurls', curls, 'DarkHair', res=0.02, decimate=0.4, bone='head')


def build_all():
    clear()
    build_body(skin='Skin', fist='Skin', feet='sandals', muscle=False)
    build_face(skin='Skin', hair='DarkHair', moustache=False, brow_roll=-0.1, brow=(0.15, 0.04, 0.045))
    build_curls()
    wreath('Leaf', 'Ivy', c=(0, 0.10, 1.54), rx=0.45, ry=0.43, tilt=0.25)
    robe('Linen', hem=0.10, trim='Sky')
    sash('Sky')
    belt('Sky', z=0.52, buckle='Gold', width=1.6)
    bracers('Gold', x0=0.46, x1=0.52)
    lyre('l')
