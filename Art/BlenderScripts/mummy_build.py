# Mummy: a dead noble wrapped in linen, walking again (enemy). Bandages wound round every limb in two tones, a loose
# strip trailing from one arm, glowing green eyes in the wrappings and a gold scarab on the chest.
# Run through run.py with CHAR = 'Mummy'.
import math
from mathutils import Vector, Matrix

NO_OUTLINE = ('Eye', 'Wrap', 'Scarab')
DECIMATE = 0.3
PALETTE.update({'Bandage': 0xe6dcc0, 'BandageDark': 0xbfae88, 'Ka': 0x8dff9a})
GLOWS.add('Ka')
TORSO = [(0.30, 0.22, 0.18), (0.42, 0.23, 0.185), (0.55, 0.25, 0.19), (0.68, 0.29, 0.205), (0.78, 0.32, 0.215),
         (0.86, 0.32, 0.21), (0.93, 0.27, 0.18)]


def wraps():
    rnd = __import__('random').Random(5)
    # Torso and hips: bands round the body, slightly tilted.
    for k, z in enumerate([0.34 + 0.075 * i for i in range(8)]):
        rx, ry = lerp_profile(TORSO, z)
        ob = ring('WrapBody%d' % k, (0, Y0, 0), rx + 0.012, ry + 0.012, 0.018, 'BandageDark' if k % 2 else 'Bandage',
                  flat=1.6, seg=24, tseg=4, bone='hips,spine,chest')
        ob.data.transform(Matrix.Translation((0, Y0, z)) @ Matrix.Rotation(rnd.uniform(-0.15, 0.15), 4, 'X') @
                          Matrix.Translation((0, -Y0, 0)))
    for s in SIDES:
        side = sfx(s).lower()
        for k, x in enumerate([0.2 + 0.07 * i for i in range(6)]):
            ring('WrapArm%s%d' % (sfx(s), k), (s * x, Y0, 0.83), 0.105 - 0.004 * k, 0.1 - 0.004 * k, 0.014,
                 'BandageDark' if k % 2 else 'Bandage', axis='X', flat=1.5, seg=14, tseg=4,
                 bone='upperarm.%s,lowerarm.%s' % (side, side))
        for k, z in enumerate([0.12 + 0.065 * i for i in range(5)]):
            ring('WrapLeg%s%d' % (sfx(s), k), (s * 0.128, Y0, z), 0.088, 0.088, 0.014, 'BandageDark' if k % 2 else 'Bandage',
                 flat=1.5, seg=14, tseg=4, bone='upperleg.%s,lowerleg.%s' % (side, side))
    for k, z in enumerate((1.12, 1.22, 1.46, 1.56)):
        kk = math.sqrt(max(0.05, 1 - ((z - 1.31) / 0.40) ** 2))
        ring('WrapHead%d' % k, (0, 0.065, z), 0.40 * kk + 0.012, 0.38 * kk + 0.012, 0.02,
                  'BandageDark' if k % 2 else 'Bandage', flat=1.6, seg=28, tseg=4, bone='head')
    # A loose strip hanging from the left forearm.
    pts = catmull([Vector((0.5, Y0 + 0.08, 0.80)), Vector((0.52, Y0 + 0.16, 0.62)), Vector((0.48, Y0 + 0.2, 0.46))], 4)
    loft('WrapLoose', pts, [(0.012, 0.045)] * len(pts), 'Bandage', seg=4, subsurf=0, bone='lowerarm.l',
         frame=lambda i, p, t: Vector((0, 1, 0)))


def build_all():
    clear()
    build_body(skin='Bandage', fist='Bandage', feet=None, muscle=False)
    build_face(skin='Bandage', hair='BandageDark', moustache=False)
    glow_eyes('Ka', brows=False)
    for o in list(zcoll().objects):
        if o.name.startswith('Nose'):
            bpy.data.objects.remove(o, do_unlink=True)
    for s in SIDES:
        p, n = head_point(s * 0.14, 1.33, out=-0.015)
        ellipsoid('EyeSocket' + sfx(s), p, (0.08, 0.02, 0.07), 'Ink', rot=face_rot(n), seg=10, rings=6, bone='head')
    wraps()
    ellipsoid('Scarab', (0, Y0 - 0.235, 0.80), (0.07, 0.03, 0.08), 'Gold', seg=12, rings=8, bone='chest')
    ellipsoid('ScarabGem', (0, Y0 - 0.26, 0.81), (0.035, 0.015, 0.04), 'Turquoise', seg=10, rings=6, bone='chest')
