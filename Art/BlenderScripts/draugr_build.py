# Draugr: a Norse barrow-dead warrior risen from his grave mound (enemy). Grey-green corpse skin, glowing pale eyes,
# an iron spangenhelm with a rusted band, rotted mail, a torn shroud of a cloak, a long grave-grey beard, a weathered shield and a
# rusted sword. Run through run.py with CHAR = 'Draugr'.
import math
from mathutils import Vector

NO_OUTLINE = ('Eye', 'Nose', 'Pec', 'Brow')
DECIMATE = 0.3  # seen small and in crowds


def build_helm():
    helmet('Helm', 'DarkIron', rim='Rust', c=(0, 0.065, 1.33), r=(0.44, 0.42, 0.45), rim_z=1.47)
    c = Vector((0, 0.065, 1.33))
    t0 = math.acos((1.47 - c.z) / 0.45)
    pts = []
    for i in range(15):
        t = -t0 + 2 * t0 * i / 14
        pts.append(Vector((math.sin(t) * 0.46, c.y, c.z + math.cos(t) * 0.47)))
    loft('HelmBand', pts, [(0.012, 0.03)] * len(pts), 'Rust', seg=6, subsurf=0, bone='head', frame=lambda i, p, t: (p - c))
    box('HelmNose', (0, -0.33, 1.40), (0.055, 0.035, 0.20), 'DarkIron', subsurf=0, bevel=0.012, rot=(0.12, 0, 0),
        bone='head')


def build_all():
    clear()
    build_body(skin='Corpse', fist='Corpse', feet=None, muscle=False)
    build_face(skin='Corpse', hair='GraveHair', moustache=False, brow_roll=0.45)
    glow_eyes('WightEye')
    hair_cap('GraveHair', fringe=False, back=0.14)
    beard('GraveHair', size=0.95, length=0.28)
    build_helm()
    tunic('RustMail', hem=0.27, trim='DarkIron', folds=0.02)
    belt('LeatherDark', z=0.50, buckle='Rust', width=2.6)
    trousers('ShroudDark')
    boots('LeatherDark', sole='DarkIron', top=0.22)
    sleeves('RustMail')
    bracers('LeatherDark', rim='Rust')
    cape('Shroud', inner='ShroudDark', bottom=0.34, clasps='Rust')
    round_shield('l', face='GraveWood', rim='DarkIron', boss='Rust')
    sword('r', blade=0.8, width=0.075, steel='Iron', guard='Rust', hilt='LeatherDark')
