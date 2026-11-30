# Beowulf: the Geatish hero who tore off Grendel's arm. Blond hair and beard, iron spangenhelm with a nose guard,
# mail shirt, green cloak, trousers and boots, a great sword. Run through run.py with CHAR = 'Beowulf'.
import math
from mathutils import Vector

NO_OUTLINE = ('Eye', 'Nose', 'MoustacheTip', 'Pec', 'Brow', 'Lash', 'Mouth', 'Blush')


def build_helm():
    helmet('Helm', 'Iron', rim='Bronze', c=(0, 0.065, 1.33), r=(0.44, 0.42, 0.45), rim_z=1.47)
    c = Vector((0, 0.065, 1.33))
    t0 = math.acos((1.47 - c.z) / 0.45)
    for name, axis in (('HelmBandA', 'x'), ('HelmBandB', 'y')):
        pts = []
        for i in range(15):
            t = -t0 + 2 * t0 * i / 14
            if axis == 'x':
                pts.append(Vector((math.sin(t) * 0.46, c.y, c.z + math.cos(t) * 0.47)))
            else:
                pts.append(Vector((0, c.y + math.sin(t) * 0.44, c.z + math.cos(t) * 0.47)))
        loft(name, pts, [(0.012, 0.03)] * len(pts), 'Bronze', seg=6, subsurf=0, bone='head',
             frame=lambda i, p, t: (p - c))
    loft('HelmKnob', [(0, c.y, c.z + 0.46), (0, c.y, c.z + 0.53)], [(0.04, 0.04), (0.01, 0.01)], 'Bronze', seg=10,
         subsurf=0, bone='head')
    box('HelmNose', (0, -0.33, 1.40), (0.055, 0.035, 0.20), 'DarkIron', subsurf=0, bevel=0.012, rot=(0.12, 0, 0),
        bone='head')


def build_all():
    clear()
    build_body(skin='SkinFair', fist='Leather', feet=None)
    build_face(skin='SkinFair', hair='Blond', moustache=True, brow_roll=0.35)
    hair_cap('Blond', fringe=False, back=0.08)
    beard('Blond', size=1.0, length=0.1)
    build_helm()
    tunic('Mail', hem=0.27, trim='DarkIron', folds=0.02)
    belt('Leather', z=0.50, buckle='Bronze', width=2.6)
    trousers('Trousers')
    boots('Boot', sole='DarkIron', cuff='Fur', top=0.22)
    sleeves('Mail')
    bracers('Leather', rim='Bronze')
    cape('Forest', inner='ForestDark', bottom=0.26, clasps='Bronze')
    mantle('Fur', r=0.08)
    sword('r', blade=1.0, width=0.08, guard='Bronze')
