# Berserker: a bear-shirt warrior in battle fury (enemy). A bear's head as a hood and its pelt as a cloak, a red
# beard, blue war paint on a bare chest, an axe in each hand. Run through run.py with CHAR = 'Berserker'.
import math
from mathutils import Vector

NO_OUTLINE = ('Eye', 'Nose', 'MoustacheTip', 'Pec', 'Brow', 'BearEye', 'BearNose', 'Woad')
DECIMATE = 0.3
PALETTE.update({'Bear': 0x5c4130, 'BearDark': 0x3e2b20, 'Woad': 0x3f6fc0, 'Rage': 0xff5a3a})
GLOWS.add('Rage')


def bear_hood():
    helmet('BearHood', 'Bear', rim=None, c=(0, 0.08, 1.33), r=(0.46, 0.44, 0.46), rim_z=1.36)
    ellipsoid('BearBrow', (0, -0.22, 1.74), (0.27, 0.15, 0.09), 'Bear', seg=16, rings=8, bone='head')
    ellipsoid('BearMuzzle', (0, -0.36, 1.66), (0.15, 0.13, 0.09), 'BearDark', seg=14, rings=10, bone='head')
    ellipsoid('BearNose', (0, -0.48, 1.69), (0.06, 0.04, 0.04), 'Black', seg=10, rings=6, bone='head')
    for s in SIDES:
        ellipsoid('BearEye' + sfx(s), (s * 0.13, -0.33, 1.76), (0.035, 0.02, 0.02), 'Black', seg=8, rings=6, bone='head')
        ellipsoid('BearEar' + sfx(s), (s * 0.27, -0.02, 1.85), (0.08, 0.05, 0.08), 'Bear', seg=10, rings=8, bone='head')
        ellipsoid('BearEarIn' + sfx(s), (s * 0.27, -0.06, 1.85), (0.05, 0.02, 0.05), 'BearDark', seg=8, rings=6, bone='head')
    ruff = [((math.cos(a) * 0.32, Y0 + math.sin(a) * 0.25, 0.96), 0.1) for a in
            [2 * math.pi * k / 14 for k in range(14)] if math.sin(a) > -0.7]
    blobs('BearRuff', ruff, 'BearDark', res=0.024, decimate=0.3, bone='chest')
    cape('Bear', inner='BearDark', bottom=0.3, clasps=None, name='BearPelt')
    for s in SIDES:
        pts = catmull([Vector((s * 0.27, Y0 - 0.05, 0.98)), Vector((s * 0.21, Y0 - 0.25, 0.86)),
                       Vector((s * 0.05, Y0 - 0.27, 0.80))], 4)
        loft('BearPaw' + sfx(s), pts, [(0.07, 0.05)] * len(pts), 'Bear', seg=10, subsurf=1, bone='chest')


def war_paint():
    for s in SIDES:
        for k in range(3):
            box('Woad%s%d' % (sfx(s), k), (s * (0.10 + 0.05 * k), Y0 - 0.215 + 0.01 * k, 0.70 - 0.02 * k),
                (0.03, 0.02, 0.12), 'Woad', rot=(0, s * 0.35, 0), subsurf=0, bone='chest')
        p, n = head_point(s * 0.2, 1.3, out=0.004)
        box('WoadFace' + sfx(s), p, (0.14, 0.01, 0.03), 'Woad', rot=face_rot(n, roll=s * -0.3), subsurf=0, bone='head')


def build_all():
    clear()
    build_body(skin='SkinFair', fist='SkinFair', feet=None, muscle=True)
    build_face(skin='SkinFair', hair='Ginger', moustache=True, brow_roll=0.55)
    glow_eyes('Rage')
    beard('Ginger', size=1.05, length=0.18)
    bear_hood()
    war_paint()
    trousers('Trousers')
    belt('LeatherDark', z=0.48, buckle='Iron', width=3.0)
    boots('Boot', sole='DarkIron', cuff='Fur', top=0.22)
    bracers('LeatherDark', rim='Iron')
    axe('r')
    axe('l', name='AxeL')
