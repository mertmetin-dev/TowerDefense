# Odysseus: the wandering king of Ithaca. Felt pilos cap, short dark beard, blue tunic, travelling cloak,
# bow in the left hand and a quiver on the back. Run through run.py with CHAR = 'Odysseus'.
import math
from mathutils import Vector

NO_OUTLINE = ('Eye', 'Nose', 'MoustacheTip', 'Pec', 'Brow', 'Lash', 'Mouth')


def build_cap():
    # Pilos: a felt cone over the hair with a rolled brim.
    c = Vector((0, 0.07, 1.52))
    loft('Pilos', [c + Vector((0, 0, -0.03)), c + Vector((0, 0, 0.12)), c + Vector((0, 0.01, 0.34)),
                   c + Vector((0, 0.02, 0.47))],
         [(0.40, 0.385), (0.35, 0.335), (0.17, 0.16), (0.02, 0.02)], 'Felt', seg=28, subsurf=1, bone='head')
    ring('PilosBrim', tuple(c + Vector((0, 0, -0.02))), 0.405, 0.39, 0.03, 'FeltDark', flat=1.3, seg=30, tseg=6,
         bone='head')


def build_all():
    clear()
    build_body(skin='Skin', fist='Skin', feet='sandals')
    build_face(skin='Skin', hair='Brown', moustache=True, brow_roll=0.12)
    hair_cap('Brown', fringe=False, back=0.0)
    beard('Brown', size=0.85)
    build_cap()
    tunic('Sky', hem=0.28, trim='SkyDark')
    belt('Leather', z=0.52, buckle='Bronze')
    cape('Felt', inner='FeltDark', bottom=0.36, clasps='Bronze')
    bracers('Leather', rim='Bronze')
    greaves('Bronze')
    quiver('Leather', band='Bronze', fletch='Crimson')
    bow('l')
