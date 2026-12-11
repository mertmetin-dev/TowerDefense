# Bronze Golem: an automaton of Hephaestus's forge like Talos (enemy). A bronze body with plates, rivets and
# a crest gone green with age (verdigris), two glowing eye slits, a glowing core in the chest, heavy pauldrons and gauntlets.
# Run through run.py with CHAR = 'Golem'.
import math
from mathutils import Vector

NO_OUTLINE = ('Eye', 'Pec', 'Rivet', 'Grill')
DECIMATE = 0.3
PALETTE.update({'GolemBronze': 0xd69a52, 'Verdigris': 0x4f9a86})


def head():
    for s in SIDES:
        p, n = head_point(s * 0.15, 1.35, out=0.01)
        box('Eye' + sfx(s), p, (0.15, 0.03, 0.05), 'Amber', rot=face_rot(n, roll=s * 0.18), subsurf=0, bone='head')
    p, n = head_point(0, 1.17, out=0.01)
    box('Grill', p, (0.2, 0.03, 0.09), 'BronzeDark', rot=face_rot(n), subsurf=0, bevel=0.01, bone='head')
    pts = [Vector((0, 0.065 + 0.42 * math.sin(a), 1.31 + 0.42 * math.cos(a))) for a in
           [math.radians(d) for d in range(-50, 110, 16)]]
    loft('HeadCrest', pts, [(0.035, 0.06)] * len(pts), 'Verdigris', seg=6, subsurf=0, bone='head',
         frame=lambda i, p, t: Vector((1, 0, 0)))
    for k, a in enumerate(range(-150, 160, 30)):
        p, n = head_point(math.sin(math.radians(a)) * 0.39, 1.47, out=0.0, back=abs(a) > 90)
        ellipsoid('Rivet%d' % k, p, (0.025, 0.025, 0.025), 'Verdigris', seg=8, rings=6, bone='head')


def build_all():
    clear()
    build_body(skin='GolemBronze', fist='Verdigris', feet=None, muscle=True)
    head()
    cuirass('Verdigris', trim='GolemBronze')
    ellipsoid('Core', (0, Y0 - 0.25, 0.78), (0.075, 0.03, 0.075), 'Amber', seg=12, rings=8, bone='chest')
    ring('CoreRim', (0, Y0 - 0.245, 0.78), 0.09, 0.09, 0.018, 'GolemBronze', axis='Y', seg=16, tseg=5, bone='chest')
    for s in SIDES:
        ellipsoid('Pauldron' + sfx(s), (s * 0.30, Y0, 0.93), (0.17, 0.16, 0.12), 'Verdigris', seg=14, rings=8,
                  bone='chest,upperarm.' + sfx(s).lower())
        ellipsoid('Knee' + sfx(s), (s * 0.128, Y0 - 0.09, 0.25), (0.07, 0.04, 0.06), 'Verdigris', seg=10, rings=6,
                  bone='lowerleg.' + sfx(s).lower())
    bracers('Verdigris', rim='GolemBronze', x0=0.42)
    greaves('Verdigris')
    boots('Verdigris', sole='Verdigris', top=0.16)
    belt('Verdigris', z=0.46, buckle='Amber', width=3.0)
