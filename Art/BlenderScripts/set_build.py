# Set: god of storms, the desert and chaos, with the head of the Set animal: a long down-curved snout and tall ears
# with flat tops. Broad collar, linen kilt, was-sceptre. Run through run.py with CHAR = 'Set'.
import math
from mathutils import Vector

NO_OUTLINE = ('Eye', 'Nose', 'Pec', 'Brow')
HC = Vector((0, 0.08, 1.33))


def build_head():
    ellipsoid('SetSkull', HC, (0.35, 0.35, 0.36), 'SetHide', seg=24, rings=14, bone='head')
    # Long snout curving down at the tip.
    pts = catmull([Vector((0, -0.08, 1.26)), Vector((0, -0.34, 1.22)), Vector((0, -0.54, 1.14)),
                   Vector((0, -0.64, 1.02))], 4)
    n = len(pts)
    loft('SetSnout', pts, [(0.15 - 0.10 * k / (n - 1), 0.13 - 0.085 * k / (n - 1)) for k in range(n)], 'SetHide',
         seg=12, subsurf=1, up=(0, 0, 1), bone='head')
    ellipsoid('Nose', pts[-1] + Vector((0, -0.015, -0.01)), (0.045, 0.04, 0.04), 'Black', seg=10, rings=8, bone='head')
    for s in SIDES:
        # Tall ears, straight up, flat-topped.
        base, top = Vector((s * 0.15, 0.14, 1.58)), Vector((s * 0.19, 0.16, 2.02))
        loft('SetEar' + sfx(s), [base, base.lerp(top, 0.6), top - Vector((0, 0, 0.06)), top],
             [(0.06, 0.05), (0.05, 0.04), (0.085, 0.045), (0.085, 0.045)], 'SetHide', seg=8, subsurf=1, bone='head',
             frame=lambda i, p, t: (1, 0, 0))
        # Narrow, angry gold eyes under a heavy brow.
        p = Vector((s * 0.15, -0.235, 1.42))
        nrm = (p - HC).normalized()
        ellipsoid('Eye' + sfx(s), p, (0.075, 0.022, 0.03), 'EyeGold', rot=face_rot(nrm, roll=s * 0.35), seg=12, rings=8,
                  bone='head')
        ellipsoid('Brow' + sfx(s), p + Vector((s * 0.0, -0.02, 0.06)), (0.09, 0.03, 0.025), 'Garnet',
                  rot=face_rot(nrm, roll=s * 0.45), seg=10, rings=6, bone='head')
    head_band('Diadem', 'Gold', z=1.52, tilt=0.0, tube=0.018, flat=1.8)


def build_all():
    clear()
    build_body(skin='Tan', fist='Tan', feet='sandals', head=False)
    build_head()
    collar(('Garnet', 'Gold', 'Garnet', 'Gold'))
    kilt('Linen', apron='Gold', girdle='Gold', band='Garnet')
    bracers('Gold', rim='Garnet', x0=0.46, x1=0.53)
    for s in SIDES:
        ring('Armlet' + sfx(s), (s * 0.26, Y0 + 0.005, 0.835), 0.118, 0.112, 0.016, 'Gold', axis='X', seg=16, tseg=5,
             flat=1.8, bone='upperarm.' + sfx(s).lower())
    cape('Garnet', inner='SetHide', bottom=0.30, clasps='Gold')
    was_sceptre('r', band='Garnet')
