# Isis: the great mother and magician. Long black hair, the throne-glyph crown with a cobra, a red-and-linen gown,
# a broad collar, feathered wings on her arms and an ankh. Run through run.py with CHAR = 'Isis'.
import math
from mathutils import Vector

NO_OUTLINE = ('Eye', 'Nose', 'MoustacheTip', 'Pec', 'Brow', 'Lash', 'Mouth', 'Blush')


def build_head():
    hair_cap('Black', fringe=True, back=0.40)
    for s in SIDES:
        blobs('HairSide' + sfx(s), [((s * 0.36, -0.02, 1.20), 0.10), ((s * 0.34, -0.06, 1.05), 0.09),
                                    ((s * 0.30, -0.10, 0.92), 0.08)], 'Black', res=0.02, decimate=0.4, bone='head')
    head_band('Diadem', 'Gold', z=1.54, tilt=0.18, tube=0.02, flat=1.8)
    cobra((0, -0.33, 1.58), 1.0)
    # Throne glyph: a stepped seat in gold on top of the head.
    b = 'head'
    box('ThroneBase', (0, 0.07, 1.735), (0.30, 0.20, 0.10), 'Gold', subsurf=0, bevel=0.015, bone=b)
    box('ThroneSeat', (0, 0.07, 1.815), (0.30, 0.20, 0.06), 'Gold', subsurf=0, bevel=0.015, bone=b)
    box('ThroneBack', (-0.10, 0.07, 1.935), (0.10, 0.20, 0.26), 'Gold', subsurf=0, bevel=0.015, bone=b)
    box('ThroneInlay', (0.02, -0.035, 1.755), (0.18, 0.01, 0.05), 'Royal', subsurf=0, bone=b)


def build_all():
    clear()
    build_body(skin='Tan', fist='Tan', feet='sandals', muscle=False)
    build_face(skin='Tan', hair='Black', moustache=False, brow_roll=-0.1, brow=(0.15, 0.035, 0.04), lashes=True)
    build_head()
    tunic('Garnet', top=0.975, hem=0.53, trim=None, name='Bodice', folds=0.0)
    robe('Linen', top=0.56, hem=0.10, trim='Gold')
    collar(('Royal', 'Turquoise', 'Royal', 'Gold'))
    belt('Gold', z=0.53, buckle='Turquoise', width=1.6)
    arm_wings(('Gold', 'Royal', 'Turquoise'))
    bracers('Gold', rim='Royal', x0=0.46, x1=0.53)
    ankh('r', idle_dir=(0, 0, -1), scale=1.3)
