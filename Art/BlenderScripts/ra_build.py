# Ra: the sun god, falcon-headed, under a blazing sun disc ringed by a cobra. Striped lappets, broad collar,
# linen kilt and a was-sceptre. Run through run.py with CHAR = 'Ra'.
import math
from mathutils import Vector

NO_OUTLINE = ('Eye', 'Nose', 'Pec', 'Brow', 'Mark')
HC = Vector((0, 0.08, 1.33))


def build_head():
    ellipsoid('FalconHead', HC, (0.35, 0.34, 0.36), 'Falcon', seg=24, rings=14, bone='head')
    # Pale face and throat, hooked yellow beak.
    ellipsoid('FalconFace', (0, -0.14, 1.20), (0.25, 0.16, 0.20), 'FalconWhite', seg=18, rings=12, bone='head')
    pts = catmull([Vector((0, -0.24, 1.30)), Vector((0, -0.40, 1.28)), Vector((0, -0.48, 1.20)),
                   Vector((0, -0.46, 1.12))], 4)
    n = len(pts)
    loft('Beak', pts, [(0.09 - 0.075 * k / (n - 1), 0.08 - 0.065 * k / (n - 1)) for k in range(n)], 'Beak', seg=10,
         subsurf=1, up=(0, 0, 1), bone='head')
    for s in SIDES:
        p = Vector((s * 0.15, -0.24, 1.39))
        nrm = (p - HC).normalized()
        ellipsoid('EyeRim' + sfx(s), p, (0.085, 0.02, 0.075), 'Gold', rot=face_rot(nrm), seg=12, rings=8, bone='head')
        ellipsoid('Eye' + sfx(s), p - nrm * -0.012, (0.06, 0.02, 0.06), 'Ink', rot=face_rot(nrm), seg=12, rings=8,
                  bone='head')
        # The falcon's tear mark below the eye.
        loft('Mark' + sfx(s), [p + Vector((s * 0.02, 0.0, -0.07)), p + Vector((s * 0.05, 0.04, -0.20))],
             [(0.025, 0.012), (0.018, 0.01)], 'Black', seg=6, subsurf=0, bone='head', frame=lambda i, q, t: (1, 0, 0))
    # Striped lappets.
    for s in SIDES:
        for k in range(5):
            box('Lappet%s%d' % (sfx(s), k), (s * 0.33, 0.02, 1.18 - k * 0.075), (0.15, 0.12, 0.075),
                'Gold' if k % 2 == 0 else 'Royal', subsurf=0, bevel=0.012, bone='head')
    sun_disc(z=1.98, r=0.32, y=0.12)


def build_all():
    clear()
    build_body(skin='Tan', fist='Tan', feet='sandals', head=False)
    build_head()
    collar(('Royal', 'Turquoise', 'Royal', 'Gold'))
    kilt('Linen', apron='Gold', girdle='Gold', band='Royal')
    bracers('Gold', rim='Royal', x0=0.46, x1=0.53)
    for s in SIDES:
        ring('Armlet' + sfx(s), (s * 0.26, Y0 + 0.005, 0.835), 0.118, 0.112, 0.016, 'Gold', axis='X', seg=16, tseg=5,
             flat=1.8, bone='upperarm.' + sfx(s).lower())
    cape('Sun', inner='Gold', bottom=0.30, clasps='Gold')
    was_sceptre('r')
