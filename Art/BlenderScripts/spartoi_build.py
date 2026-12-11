# Spartoi: the "sown men" who sprang from the dragon's teeth Kadmos planted (enemy). Earth-brown skin, a closed
# bronze helmet with a tall crimson crest and glowing eye slits, a bronze cuirass, a big hoplite shield and a spear.
# Run through run.py with CHAR = 'Spartoi'.
import math
from mathutils import Vector

NO_OUTLINE = ('Eye', 'Pec', 'HelmSlit')
DECIMATE = 0.3
PALETTE.update({'EarthSkin': 0x9a7458})


def closed_helm():
    # Covers the whole head; the face is the bronze with two glowing slits and a nose guard.
    helmet('Helm', 'Bronze', rim='BronzeDark', c=(0, 0.065, 1.31), r=(0.44, 0.42, 0.44), rim_z=1.0)
    for s in SIDES:
        p, n = head_point(s * 0.15, 1.36, out=0.065)
        box('HelmSlit' + sfx(s), p, (0.17, 0.04, 0.05), 'Amber', rot=face_rot(n, roll=s * 0.12), subsurf=0, bone='head')
    p, n = head_point(0, 1.24, out=0.07)
    box('HelmNose', p, (0.06, 0.05, 0.24), 'BronzeDark', rot=face_rot(n), subsurf=0, bevel=0.01, bone='head')
    # Crest: a crimson brush on a holder, front to back over the top.
    pts = [Vector((0, 0.065 + 0.47 * math.sin(a), 1.31 + 0.47 * math.cos(a))) for a in
           [math.radians(d) for d in range(-55, 100, 15)]]
    blobs('Crest', [(tuple(p + Vector((0, 0.03, 0.13))), (0.065, 0.1, 0.16)) for p in pts], 'Crimson', res=0.02,
          decimate=0.4, bone='head')
    loft('CrestHolder', pts, [(0.03, 0.02)] * len(pts), 'BronzeDark', seg=6, subsurf=0, bone='head')


def build_all():
    clear()
    build_body(skin='EarthSkin', fist='EarthSkin', feet='sandals')
    closed_helm()
    tunic('Crimson', hem=0.3, trim='BronzeDark')
    cuirass('Bronze', trim='BronzeDark', strips='Leather')
    greaves('Bronze')
    bracers('Leather', rim='Bronze')
    round_shield('l', r=0.38, face='Bronze', rim='BronzeDark', boss='Crimson')
    spear('r', tip='Bronze', collar_mat='BronzeDark')
