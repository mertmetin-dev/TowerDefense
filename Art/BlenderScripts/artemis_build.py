# Artemis: the huntress. Short white chiton with a silver belt, auburn hair tied in a high tail, a silver crescent
# on the brow, hunting boots, a silver bow and a quiver. Run through run.py with CHAR = 'Artemis'.
import math
from mathutils import Vector

NO_OUTLINE = ('Eye', 'Nose', 'MoustacheTip', 'Pec', 'Brow', 'Lash', 'Mouth', 'Blush')


def build_hair():
    hair_cap('Auburn', fringe=True, back=0.0)
    # High ponytail: a knot at the crown and a tail falling down the back.
    blobs('HairTail', [((0, 0.34, 1.62), 0.10), ((0, 0.46, 1.52), 0.10), ((0, 0.50, 1.36), 0.10),
                       ((0, 0.48, 1.20), 0.085), ((0, 0.44, 1.06), 0.065), ((0, 0.40, 0.96), 0.045)],
          'Auburn', res=0.02, decimate=0.4, bone='head')
    ring('HairTie', (0, 0.36, 1.64), 0.07, 0.07, 0.02, 'Silver', axis='Y', seg=14, tseg=5, bone='head')
    # Silver crescent moon on the brow, horns up.
    pts = []
    for k in range(9):
        a = math.radians(200 + 140 * k / 8)
        pts.append(Vector((math.cos(a) * 0.09, -0.29 - 0.02 * math.sin(a), 1.53 + math.sin(a) * 0.07 + 0.07)))
    loft('Crescent', pts, [(0.012 + 0.02 * math.sin(math.pi * k / 8), 0.014) for k in range(9)], 'Silver', seg=6,
         subsurf=0, bone='head', frame=lambda i, p, t: (0, -1, 0))


def build_all():
    clear()
    build_body(skin='Skin', fist='Skin', feet=None, muscle=False)
    build_face(skin='Skin', hair='Auburn', moustache=False, brow_roll=-0.15, brow=(0.14, 0.035, 0.04), lashes=True)
    build_hair()
    tunic('White', hem=0.30, trim='Sky', folds=0.06)
    sash('Silver', from_left=False)
    belt('Silver', z=0.52, buckle='Silver', width=1.4)
    boots('Leather', sole='Boot', cuff='White', cuff_mat='White', top=0.26)
    bracers('Leather', rim='Silver', x0=0.44, x1=0.53)
    cape('Sky', inner='SkyDark', bottom=0.40, width=0.9, clasps='Silver')
    quiver('White', band='Silver', fletch='Sky')
    bow('l', wood='Silver', grip_mat='Sky', tips='Silver')
