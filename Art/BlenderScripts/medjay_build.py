# Medjay: an elite desert guard of Egypt. Striped linen-and-lapis head-cloth, broad collar, linen kilt with a gold
# apron, a hide shield and a spear. Run through run.py with CHAR = 'Medjay'.
import math
from mathutils import Vector

NO_OUTLINE = ('Eye', 'Nose', 'MoustacheTip', 'Pec', 'Brow', 'Lash', 'Mouth', 'Blush')


def build_all():
    clear()
    build_body(skin='Tan', fist='Tan', feet='sandals')
    build_face(skin='Tan', hair='Black', moustache=False, brow_roll=0.32)
    nemes('Linen', 'Royal', band='Gold')
    collar(('Royal', 'Turquoise', 'Royal', 'Gold'))
    kilt('Linen', apron='Gold', girdle='Gold', band='Royal')
    bracers('Gold', rim='Royal', x0=0.46, x1=0.53)
    for s in SIDES:
        ring('Armlet' + sfx(s), (s * 0.26, Y0 + 0.005, 0.835), 0.118, 0.112, 0.016, 'Gold', axis='X', seg=16, tseg=5,
             flat=1.8, bone='upperarm.' + sfx(s).lower())
    spear('r', below=0.6, above=1.3, tip='Bronze', collar_mat='Gold')
    c, N, X, T, b = round_shield('l', r=0.28, face='Sand', rim='Wood', boss='Wood')
    for k in range(5):
        a = 2 * math.pi * k / 5
        ellipsoid('ShieldSpot%d' % k, c + N * 0.027 + (X * math.cos(a) + T * math.sin(a)) * 0.15, (0.04, 0.04, 0.012),
                  'Boot', seg=8, rings=6, bone=b)
