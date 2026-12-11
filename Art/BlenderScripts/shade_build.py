# Shade: a dead soul out of Hades (enemy). A pale, hollow-cheeked ghost in a hooded grey-violet shroud that hides
# its feet, glowing violet eyes, shackles left on its wrists. Run through run.py with CHAR = 'Shade'.
import math
from mathutils import Vector

NO_OUTLINE = ('Eye', 'Pec', 'Socket', 'Mouth')
DECIMATE = 0.3  # seen small and in crowds
PALETTE.update({'ShadeSkin': 0xcfcbe0, 'ShadeRobe': 0x6c6690, 'ShadeDark': 0x4a4568, 'ShadeEye': 0xd6b8ff})
GLOWS.add('ShadeEye')


def hood(matname, lining):
    """A deep cowl open only at the face, falling onto the shoulders, with a point at the back."""
    prof = [(1.86, 0.03, 0.03), (1.80, 0.30, 0.29), (1.66, 0.46, 0.45), (1.45, 0.50, 0.49), (1.22, 0.49, 0.47),
            (1.04, 0.45, 0.42), (0.93, 0.42, 0.37)]
    shell('Hood', matname, prof, 1.86, lambda a: 0.93 if math.sin(a) > -0.5 else 1.0, seg=36, rows=12, folds=0.05,
          thickness=0.02, a0=math.radians(-58), a1=math.radians(238), closed=False, inner=lining, bone='head', freq=6)
    loft('HoodTip', [(0, 0.46, 1.62), (0, 0.62, 1.45), (0, 0.68, 1.28)], [(0.12, 0.09), (0.06, 0.05), (0.01, 0.01)],
         matname, seg=10, subsurf=1, bone='head')


def hollow_face(dark):
    """Sunken sockets round the glowing eyes and a thin dark mouth; no nose."""
    for o in list(zcoll().objects):
        if o.name.startswith('Nose'):
            bpy.data.objects.remove(o, do_unlink=True)
    for s in SIDES:
        p, n = head_point(s * 0.14, 1.33, out=-0.02)
        ellipsoid('Socket' + sfx(s), p, (0.085, 0.02, 0.10), dark, rot=face_rot(n), seg=12, rings=8, bone='head')
    p, n = head_point(0, 1.17, out=-0.005)
    ellipsoid('Mouth', p, (0.08, 0.012, 0.018), dark, rot=face_rot(n), seg=10, rings=6, bone='head')


def build_all():
    clear()
    build_body(skin='ShadeSkin', fist='ShadeSkin', feet=None, muscle=False)
    build_face(skin='ShadeSkin', hair='ShadeDark', moustache=False, brow_roll=-0.2)
    glow_eyes('ShadeEye', brows=False)
    hollow_face('ShadeDark')
    hood('ShadeRobe', 'ShadeDark')
    robe('ShadeRobe', hem=0.03, trim='ShadeDark', folds=0.09, flare=1.25)
    sleeves('ShadeRobe', x1=0.48)
    bracers('DarkIron', x0=0.49, x1=0.55)
    belt('ShadeDark', z=0.55, buckle=None, width=1.6)
