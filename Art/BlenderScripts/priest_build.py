# Priest of Apep: a cultist of the chaos serpent (enemy healer). Shaved head, kohl-dark eyes glowing venom green,
# a cobra's hood spread behind the head, a dark violet robe with a gold and green collar, and a serpent staff
# topped with a glowing stone. Run through run.py with CHAR = 'Priest'.
import math
from mathutils import Vector

NO_OUTLINE = ('Eye', 'Nose', 'Pec', 'Brow', 'HoodMark', 'StaffGem')
DECIMATE = 0.3
PALETTE.update({'ApepRobe': 0x3e2a58, 'ApepRobeDark': 0x2a1c3e, 'ApepScale': 0x3d6b45, 'ApepBelly': 0xc8d878,
                'Venom': 0x8cf07a})
GLOWS.add('Venom')


def cobra_hood():
    """A cobra's hood fanned out behind the head, its pale throat side facing forward, two eye marks."""
    loft('CobraHood', [Vector((0, 0.34, 1.0)), Vector((0, 0.36, 1.3)), Vector((0, 0.32, 1.7)), Vector((0, 0.24, 1.9))],
         [(0.2, 0.04), (0.56, 0.05), (0.46, 0.05), (0.12, 0.04)], 'ApepScale', seg=12, subsurf=1, bone='head',
         frame=lambda i, p, t: Vector((1, 0, 0)))
    for s in SIDES:
        ellipsoid('HoodMark' + sfx(s), (s * 0.44, 0.3, 1.42), (0.07, 0.03, 0.06), 'ApepBelly', seg=10, rings=6, bone='head')


def serpent_staff(side='r'):
    g, H, X, T, b = staff(side, idle_dir=(0, -0.1, 1), below=0.55, above=1.05, wood='WoodDark', r=0.03)
    pts = [g + H * (-0.4 + 1.4 * k / 24) + (X * math.cos(k * 0.9) + T * math.sin(k * 0.9)) * 0.055 for k in range(25)]
    loft('StaffSnake', pts, [(0.024, 0.024)] * 24 + [(0.03, 0.03)], 'ApepScale', seg=6, subsurf=0, bone=b)
    ellipsoid('StaffSnakeHead', g + H * 1.08 + X * 0.06, (0.06, 0.06, 0.045), 'ApepScale', seg=10, rings=8, bone=b)
    ellipsoid('StaffGem', g + H * 1.16, (0.07, 0.07, 0.07), 'Venom', seg=12, rings=8, bone=b)


def build_all():
    clear()
    build_body(skin='Tan', fist='Tan', feet='sandals', muscle=False)
    build_face(skin='Tan', hair='Black', moustache=False, brow_roll=0.55)
    glow_eyes('Venom')
    cobra_hood()
    head_band('Band', 'Gold', z=1.48, tube=0.025, flat=1.8)
    cobra((0, -0.33, 1.54), 1.2)
    robe('ApepRobe', hem=0.08, trim='Gold', folds=0.05)
    sleeves('ApepRobe', x1=0.42)
    collar(bands=('Gold', 'ApepScale', 'Venom', 'Gold'), base='ApepRobeDark')
    belt('Gold', z=0.52, buckle='ApepScale', width=1.8)
    serpent_staff('r')
