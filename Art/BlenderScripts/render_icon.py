# Renders one character's icon from Characters.blend without saving it.
# Usage: Blender -b Art/Characters.blend --factory-startup -P Art/BlenderScripts/render_icon.py -- Zeus out.png 160 1024
import bpy, bmesh, math, sys
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

CHAR, OUT, SAMPLES, SIZE = sys.argv[sys.argv.index('--') + 1:][:4]
SAMPLES, SIZE = int(SAMPLES), int(SIZE)
GREEK, NORSE, EGYPT = 'greek', 'norse', 'egyptian'
# r, l: arm pose per side (see ARMS). hair: part -> (style, count, size, wire). tilt: weapon lean in degrees (r, l).
CHARS = {
    'Zeus': dict(scene=GREEK, r='raise', l='hang', hair={'Hair': ('curl', 260, .07, .026), 'Beard': ('curl', 170, .052, .02)}),
    'Odysseus': dict(scene=GREEK, r='hang', l='raise', hair={'Hair': ('curl', 260, .055, .02), 'Beard': ('curl', 150, .045, .017)}),
    'Orpheus': dict(scene=GREEK, r='hang', l='lyre', hair={'Hair': ('curl', 260, .065, .024), 'HairCurls': ('curl', 160, .06, .022)}),
    'Herakles': dict(scene=GREEK, r='raise', l='hang', hair={'Beard': ('curl', 150, .048, .018), 'LionMane': ('lock', 220, .2, .03)}),
    'Achilles': dict(scene=GREEK, r='side', l='shield', hair={'Hair': ('curl', 220, .055, .02)}),
    'Artemis': dict(scene=GREEK, r='hang', l='raise', hair={'Hair': ('lock', 260, .3, .028), 'HairTail': ('lock', 120, .25, .022)}),
    'Beowulf': dict(scene=NORSE, r='raise', l='hang', hair={'Hair': ('lock', 220, .22, .026), 'Beard': ('lock', 160, .18, .022), 'Mantle': ('lock', 260, .1, .018)}),
    'Loki': dict(scene=NORSE, r='raise', l='guard', hair={'Hair': ('lock', 260, .26, .026), 'HairPoint': ('lock', 90, .14, .02)}),
    'Valkyrie': dict(scene=NORSE, r='side', l='shield', hair={'Hair': ('lock', 260, .28, .026)}),
    'Freyja': dict(scene=NORSE, r='side', l='hang', hair={'Hair': ('lock', 260, .3, .028)}),
    'Odin': dict(scene=NORSE, r='side', l='hang', hair={'Hair': ('lock', 220, .26, .026), 'Beard': ('lock', 180, .26, .024)}),
    'Thor': dict(scene=NORSE, r='raise', l='hang', hair={'Hair': ('lock', 220, .24, .026), 'Beard': ('lock', 200, .22, .024), 'Mantle': ('lock', 260, .1, .018)}),
    'Medjay': dict(scene=EGYPT, r='side', l='shield', hair={}),
    'Isis': dict(scene=EGYPT, r='raise', l='open', hair={'Hair': ('lock', 300, .34, .024)}, slide_r=.34, flip_r=True),
    'Set': dict(scene=EGYPT, r='side', l='hang', hair={}),
    'Sekhmet': dict(scene=EGYPT, r='raise', l='guard', hair={'Mane': ('lock', 300, .2, .03)}),
    'Ra': dict(scene=EGYPT, r='side', l='hang', hair={}),
    'Anubis': dict(scene=EGYPT, r='side', l='hang', hair={}),
}
PETS = {'Gryphon': dict(scene=GREEK, yaw=-16), 'Ratatoskr': dict(scene=NORSE, yaw=-12), 'Kitten': dict(scene=EGYPT, yaw=-16)}
# Arm directions for the right side (mirrored in x for the left): upper arm, forearm, weapon axis.
ARMS = {
    'raise': ((-1, -.15, -.05), (-.75, -.35, .65), (-.24, -.14, 1)),
    'side': ((-.9, -.2, -.55), (-.6, -.65, .3), (-.1, -.05, 1)),
    'guard': ((-.9, -.2, -.45), (-.5, -.7, .3), (-.35, -.2, 1)),
    'hang': ((-1, -.05, -.8), (-.35, -.4, -1), (-.88, -.47, 0)),
    'open': ((-1, -.15, -.1), (-1, -.3, .25), (-.88, -.47, 0)),
    'shield': ((-.8, -.35, -.6), (-.25, -1, .1), (-.2, -.1, 1)),
    'lyre': ((-.8, -.35, -.6), (-.45, -.75, .45), (-.12, -.1, 1)),
}
IS_PET = CHAR in PETS
cfg = PETS[CHAR] if IS_PET else CHARS[CHAR]
sc = bpy.data.scenes['Pet' + CHAR if IS_PET else CHAR]
bpy.context.window.scene = sc
arm = bpy.data.objects['Rig_Medium']


def base(ob):
    return ob.name.split('.')[0]


PARTS = {}
for o in sc.objects:
    if o.name.startswith(('Knight_', 'Icosphere')):
        o.hide_render = o.hide_viewport = True
    elif o.type == 'MESH':
        PARTS[base(o)] = o
COVERED = any(n in PARTS for n in ('Tunic', 'Robe', 'Cuirass', 'Bodice'))
HIDDEN = {'FistR', 'ThumbR', 'FistL', 'ThumbL'} | {'PecL', 'PecR', 'BootSoleL', 'BootSoleR', 'QuiverStrap'} | ({'Bolt'} if CHAR == 'Zeus' else set())
for n in HIDDEN & set(PARTS):
    PARTS[n].hide_render = PARTS[n].hide_viewport = True


def upd():
    bpy.context.view_layer.update()


# ---- weapons: measured in the rest pose, then taken off the rig ----
def rest_weapon(side):
    obs = [o for o in PARTS.values() if [g.name for g in o.vertex_groups] == ['handslot.' + side] and base(o) != 'Bolt']
    if not obs:
        return None
    import numpy as np
    pts = np.array([tuple(o.matrix_world @ v.co) for o in obs for v in o.data.vertices])
    _, _, vt = np.linalg.svd(pts - pts.mean(0), full_matrices=False)
    grip = (arm.matrix_world @ arm.data.bones['handslot.' + side].matrix_local).translation
    H, T = Vector(vt[0]), Vector(vt[2])
    shield = any(base(o).startswith('Shield') for o in obs)
    if shield:
        boss = [o for o in obs if base(o) == 'ShieldBoss'][0]
        bc = sum((boss.matrix_world @ v.co for v in boss.data.vertices), Vector()) / len(boss.data.vertices)
        if T.dot(bc - Vector(pts.mean(0))) < 0:
            T = -T
    up = Vector((.3, .1, 1))
    cross = [o for o in obs if base(o) == 'ShieldCrossA']
    if cross:
        cp = np.array([tuple(cross[0].matrix_world @ v.co) for v in cross[0].data.vertices])
        up = Vector(np.linalg.svd(cp - cp.mean(0), full_matrices=False)[2][0])
    along = [(Vector(p) - grip).dot(H) for p in pts]
    if -min(along) > max(along):
        H, along = -H, [-a for a in along]
    return dict(obs=obs, grip=grip, H=H, T=T, above=max(along), shield=shield, up=up, center=Vector(pts.mean(0)))


WEAPON = {'r': None, 'l': None}
if not IS_PET:
    for pb in arm.pose.bones:
        pb.matrix_basis = Matrix.Identity(4)
    if arm.animation_data:
        arm.animation_data.action = None
    arm.data.pose_position = 'REST'
    upd()
    WEAPON = {'r': rest_weapon('r'), 'l': rest_weapon('l')}
    arm.data.pose_position = 'POSE'
    upd()


# ---- pose ----
def aim(name, child, d):
    pb, ch = arm.pose.bones[name], arm.pose.bones[child]
    upd()
    W = arm.matrix_world
    a, b = W @ pb.head, W @ ch.head
    q = (b - a).normalized().rotation_difference(Vector(d).normalized())
    pb.matrix = W.inverted() @ (Matrix.Translation(a) @ q.to_matrix().to_4x4() @ Matrix.Translation(-a) @ W @ pb.matrix)
    upd()


def world_rot(name):
    return (arm.matrix_world @ arm.pose.bones[name].matrix).to_3x3()


def set_rot(name, r3):
    pb = arm.pose.bones[name]
    W = arm.matrix_world
    pb.matrix = W.inverted() @ (Matrix.Translation(W @ pb.head) @ r3.to_4x4())
    upd()


def mirror(d, side):
    return d if side == 'r' else (-d[0], d[1], d[2])


def pose():
    for s, side in ((1, 'l'), (-1, 'r')):
        keep = world_rot('foot.' + side)
        spread = .35 if any(n in PARTS for n in ('Robe',)) and CHAR != 'Zeus' else .7
        aim('upperleg.' + side, 'lowerleg.' + side, (s * spread, -.05, -1))
        aim('lowerleg.' + side, 'foot.' + side, (s * spread * .57, .05, -1))
        set_rot('foot.' + side, Matrix.Rotation(s * spread * .5, 3, 'Z') @ keep)
        up, lo, _ = ARMS[cfg[side]]
        aim('upperarm.' + side, 'lowerarm.' + side, mirror(up, side))
        for a, b in (('lowerarm', 'wrist'), ('wrist', 'hand'), ('hand', 'handslot')):
            aim('%s.%s' % (a, side), '%s.%s' % (b, side), mirror(lo, side))
    set_rot('head', Matrix.Rotation(.06, 3, 'X') @ world_rot('head'))


if IS_PET:
    # Pets are built at their own size: bring them up to the figures' scale and turn them a little.
    root = bpy.data.objects.new('PetRoot', None)
    sc.collection.objects.link(root)
    upd()
    for o in list(sc.objects):
        if o.parent is None and o is not root:
            o.parent = root
    root.rotation_euler.z = math.radians(cfg['yaw'])
    upd()
    high = max((o.matrix_world @ Vector(c)).z for o in PARTS.values() for c in o.bound_box)
    root.scale = (1.75 / high,) * 3
    upd()
else:
    pose()

# ---- materials ----
METAL = {'Gold': .26, 'Bronze': .3, 'BronzeDark': .35, 'Silver': .22, 'Iron': .34, 'DarkIron': .4, 'Steel': .34, 'Mail': .45}
GLOW = {'EyeGold': 1.0, 'Sun': .7, 'Amber': .35, 'EyeWhite': 1.0}
SKIN = {'Skin', 'SkinFair', 'Tan'}
HAIRY = {'Hair', 'Ginger', 'Blond', 'Honey', 'Auburn', 'Brown', 'DarkHair', 'White', 'Fur', 'Mane', 'LionMane', 'Pelt', 'Jackal',
         'Squirrel', 'SquirrelCream', 'Cat', 'CatLight', 'GrBody', 'GrWing', 'GrWingLight', 'Plume', 'SetHide', 'Lioness', 'Cream', 'Falcon', 'FalconWhite', 'Raven'}
COLOR = {'Skin': 0xe8ae84, 'Hair': 0xe6eaf2, 'Robe': 0xefe6d4, 'Gold': 0xe8ab2e, 'Royal': 0x2453b8, 'RoyalDark': 0x17306e,
         'Leather': 0x7c4c2c, 'Ink': 0x120c18}
CACHE = {}


def lin(h):
    f = lambda c: c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
    return tuple(f(((h >> k) & 255) / 255) for k in (16, 8, 0))


def mat(name, color, rough=.5, metal=0.0, emit=0.0, sss=0.0, bump=0.0, scale=30):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if sss:
        b.inputs['Subsurface Weight'].default_value = sss
        b.inputs['Subsurface Radius'].default_value = (.06, .025, .015)
        b.inputs['Subsurface Scale'].default_value = 1.0
    if emit:
        b.inputs['Emission Color'].default_value = (*color, 1)
        b.inputs['Emission Strength'].default_value = emit
    if bump:
        n = nt.nodes.new('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value = scale
        n.inputs['Detail'].default_value = 4
        bp = nt.nodes.new('ShaderNodeBump')
        bp.inputs['Strength'].default_value = bump
        bp.inputs['Distance'].default_value = .02
        nt.links.new(n.outputs[0], bp.inputs['Height'])
        nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    return m


def icon_mat(old):
    name = old.name.split('.')[0]
    if name not in CACHE:
        src = old.node_tree.nodes.get('Principled BSDF') if old.node_tree else None
        col = lin(COLOR[name]) if name in COLOR else tuple((src.inputs['Base Color'].default_value if src else old.diffuse_color)[:3])
        if name in METAL:
            kw = dict(rough=METAL[name], metal=1)
        elif name in SKIN:
            kw = dict(rough=.45, sss=.15)
        elif name in HAIRY:
            kw = dict(rough=.65, sss=.05 if name == 'Hair' else 0, bump=.12 if IS_PET else .35, scale=12 if name == 'Hair' else 26)
        elif name == 'Ink':
            kw = dict(rough=.12)
        elif name in GLOW:
            kw = dict(rough=.3, emit=GLOW[name])
        elif 'Leather' in name or name in ('Boot', 'Wood', 'WoodDark'):
            kw = dict(rough=.55, bump=.15, scale=40)
        else:
            kw = dict(rough=.75, bump=.13, scale=60)
        CACHE[name] = mat('i_' + name, col, **kw)
    return CACHE[name]


WEAPON_PARTS = {o.name for w in WEAPON.values() if w for o in w['obs']}
for n, o in PARTS.items():
    if o.hide_render:
        continue
    for slot in o.material_slots:
        if slot.material:
            new = icon_mat(slot.material)
            slot.link = 'OBJECT'
            slot.material = new
    for p in o.data.polygons:
        p.use_smooth = True
    if IS_PET and n.startswith(('Leg', 'Shin', 'Toe')):
        bv = o.modifiers.new('Round', 'BEVEL')
        bv.width, bv.segments = .012, 4
    elif IS_PET and not n.startswith(('Whisker', 'Talon')):
        sub = o.modifiers.new('Sub', 'SUBSURF')
        sub.render_levels = sub.levels = 2
    elif o.name in WEAPON_PARTS or len(o.data.polygons) < 60 or n.startswith(('Sole', 'Laurel', 'Shield', 'Boot', 'Foot', 'Trouser', 'Lappet', 'NemesLappet', 'HatBrim', 'Quiver', 'SunDisc')):
        es = o.modifiers.new('Split', 'EDGE_SPLIT')
        es.split_angle = math.radians(38)
    else:
        sub = o.modifiers.new('Sub', 'SUBSURF')
        sub.render_levels = sub.levels = 2 if n in ('Hair', 'Beard', 'Head', 'Mane') else 1
    grow = .03 if n.startswith(('Bracer', 'Cuff', 'Gauntlet')) and 'Rim' not in n and 'Band' not in n else 0
    grow = -.014 if n in ('ArmL', 'ArmR') else -.03 if n == 'Torso' and COVERED else grow
    grow = .022 if n.startswith('BootFoot') else .012 if n in ('FootL', 'FootR', 'HatBrim') else .02 if n.startswith('Trouser') else grow
    if grow:
        o.modifiers.new('Grow', 'DISPLACE').strength = grow
upd()
SKIN_MAT = {} if IS_PET else {s: icon_mat(PARTS['Fist' + s.upper()].data.materials[0]) for s in 'rl'}


# ---- hair ----
def surface_points(ob, count):
    """Evenly spread visible points of a part: (point, normal)."""
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg)
    bb = [ob.matrix_world @ Vector(c) for c in ev.bound_box]
    c = sum(bb, Vector()) / 8
    for i in range(count):
        z = 1 - 2 * (i + .5) / count
        a = i * 2.399963
        rr = math.sqrt(1 - z * z)
        d = Vector((rr * math.cos(a), rr * math.sin(a), z))
        hit, p, nrm, _, who, _ = sc.ray_cast(dg, c + d * 2, -d)
        if hit and who.name == ob.name and nrm.dot(d) > 0:
            yield i, p, nrm


def tube(name, points, radii, material, wire):
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions, cu.bevel_depth, cu.bevel_resolution, cu.use_fill_caps = '3D', wire, 4, True
    sp = cu.splines.new('POLY')
    sp.points.add(len(points) - 1)
    for q, p, r in zip(sp.points, points, radii):
        q.co, q.radius = (*p, 1), r
    ob = bpy.data.objects.new(name, cu)
    sc.collection.objects.link(ob)
    cu.materials.append(material)
    return ob


def curls(ob, count, R, wire):
    for i, p, nrm in list(surface_points(ob, count)):
        q = nrm.to_track_quat('Z', 'Y').to_matrix().to_4x4()
        size = R * (.85 + .3 * ((i * 37) % 10) / 10)
        pts, rad = [], []
        for k in range(41):
            t = k / 40
            r, an = size * (1 - .9 * t), t * 2 * math.pi * 1.6
            pts.append((r * math.cos(an), r * math.sin(an), wire * .1 + size * .35 * t))
            rad.append(.55 + .6 * math.sin(math.pi * min(1, t * 1.1 + .05)))
        c = tube('Curl', pts, rad, ob.material_slots[0].material, wire)
        c.matrix_world = (Matrix.Translation(p) @ q @ Matrix.Rotation(i * 1.7, 4, 'Z')
                          @ Matrix.Scale(-1 if i % 2 else 1, 4, (1, 0, 0)))


def locks(ob, count, length, wire):
    """Strands that run down the surface in soft waves."""
    dg = bpy.context.evaluated_depsgraph_get()
    tree = BVHTree.FromObject(ob, dg)
    W, Wi = ob.matrix_world, ob.matrix_world.inverted()
    for i, p, nrm in list(surface_points(ob, count)):
        pts, rad, steps = [], [], 12
        cur, n = p.copy(), nrm.copy()
        for k in range(steps + 1):
            t = k / steps
            pts.append(cur + n * wire * .25)
            rad.append(.35 + .75 * math.sin(math.pi * (.15 + .85 * t)) if t < 1 else .2)
            down = Vector((0, .02, -1)) - n * n.dot(Vector((0, .02, -1)))
            if down.length < .25:
                down += Vector((p.x, p.y - .1, 0)).normalized() * .6
                down -= n * n.dot(down)
            down.normalize()
            cur = cur + (down + n.cross(down) * .45 * math.sin(t * 6.3 + i)) * length / steps
            loc, nn, _, _ = tree.find_nearest(Wi @ cur)
            if loc is None:
                break
            cur, n = W @ loc, (W.to_3x3() @ nn).normalized()
        tube('Lock', pts, rad, ob.material_slots[0].material, wire)


for n in ('Circlet', 'CircletStone', 'Crescent'):
    if n in PARTS:  # out of the thicker hair
        PARTS[n].data.transform(Matrix.Translation((0, -.07, 0)))
        upd()
if CHAR == 'Odin':
    # A thicker brim, tipped back so it doesn't read as a line.
    c = Vector((0, .1, 1.55))
    for n, o in PARTS.items():
        if n.startswith('Hat'):
            o.data.transform(Matrix.Translation(c) @ Matrix.Rotation(math.radians(-9), 4, 'X') @ Matrix.Translation(-c))
    sol = PARTS['HatBrim'].modifiers.new('Thick', 'SOLIDIFY')
    sol.thickness, sol.offset = .045, 0
    upd()
if CHAR == 'Herakles':
    # The lion hood sits a little higher so the eyes show.
    for n, o in PARTS.items():
        if n.startswith('Lion') and n not in ('LionPelt', 'LionPawL', 'LionPawR'):
            o.data.transform(Matrix.Translation((0, 0, .06)))
    upd()
if CHAR == 'Zeus':
    for nm in ('Laurel', 'LaurelBand'):
        me = PARTS[nm].data
        c = Vector((0, .13, 1.64))
        me.transform(Matrix.Translation(c) @ Matrix.Diagonal((1.12, 1.17, 1.1, 1)) @ Matrix.Translation(-c))
    upd()
for part, (style, count, size, wire) in cfg.get('hair', {}).items():
    if part in PARTS:
        (curls if style == 'curl' else locks)(PARTS[part], count, size, wire)


# ---- hands and weapons ----
def center_of(name):
    ob = PARTS[name]
    ob.hide_viewport = False
    upd()
    ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get())
    me = ev.to_mesh()
    c = sum((ev.matrix_world @ v.co for v in me.vertices), Vector()) / len(me.vertices)
    ev.to_mesh_clear()
    ob.hide_viewport = True
    return c


def hand(name, center, frame, wrist, holding, material):
    """One fused hand: local z is the grip axis (thumb end up), -y the curled fingers, +x the wrist side."""
    import bmesh
    bm = bmesh.new()
    def ball(p, rad):
        bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=12, radius=rad, matrix=Matrix.Translation(Vector(p)))
    def tube(pts, r0, r1, steps=22):
        pts = [Vector(q) for q in pts]
        for k in range(steps + 1):
            t = k / steps * (len(pts) - 1)
            i = min(int(t), len(pts) - 2)
            ball(pts[i].lerp(pts[i + 1], t - i), r0 + (r1 - r0) * k / steps)
    def ellipse(c, sc3):
        bmesh.ops.create_uvsphere(bm, u_segments=28, v_segments=18, radius=1,
                                  matrix=Matrix.Translation(Vector(c)) @ Matrix.Diagonal((*sc3, 1)))
    # Fingers: index on top; the middle one is the longest, the little one the thinnest.
    for zz, rad, reach, girth in ((.083, .036, 322, 1.0), (.028, .038, 330, 1.05), (-.027, .036, 326, 1.02), (-.078, .031, 316, .92)):
        path = []
        for k in range(13):
            an = math.radians(125 + (reach - 125) * k / 12)
            path.append((.078 * girth * math.cos(an), .072 * girth * math.sin(an), zz + .006 * math.sin(math.pi * k / 12)))
        tube(path, rad, rad * .84)
    # Palm and back of the hand.
    ellipse((.05, .04, 0), (.07, .062, .108))
    ellipse((-.02, .062, .002), (.075, .05, .108))
    # Thumb: from the heel of the hand across the index finger.
    tube([(.085, .0, .03), (.088, -.055, .085), (.045, -.108, .104), (-.012, -.122, .092)], .041, .031)
    if not holding:
        ellipse((0, 0, 0), (.07, .064, .1))
    # Wrist stub that runs into the arm.
    w = frame.inverted() @ (wrist - center)
    tube([(.03, .04, -.005), w, w * 1.35], .066, .064, 16)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    sc.collection.objects.link(ob)
    ob.matrix_world = Matrix.Translation(center) @ frame.to_4x4()
    rm = ob.modifiers.new('Remesh', 'REMESH')
    rm.mode, rm.voxel_size, rm.use_smooth_shade = 'VOXEL', .006, True
    sm = ob.modifiers.new('Smooth', 'SMOOTH')
    sm.factor, sm.iterations = .5, 5
    me.materials.append(material)


def basis(H, side_dir):
    X = (side_dir - H * H.dot(side_dir)).normalized()
    return Matrix((X, H, X.cross(H))).transposed()


def place_weapon(w, side, fist, axis):
    H = Vector(axis).normalized()
    if w['shield']:
        # Face toward the viewer, a little outward, in front of the fist.
        N = Vector(mirror((-.3, -1, .12), side)).normalized()
        up = Vector((0, 0, 1))
        src, dst = basis(w['T'], w['up']), basis(N, up)
        M = Matrix.Translation(fist + N * .19) @ (dst @ src.inverted()).to_4x4() @ Matrix.Translation(-w['center'])
        stretch = Matrix.Identity(4)
    else:
        if cfg.get('flip_' + side):
            H = -H
        face = Vector((0, -1, 0)) * (-1 if cfg.get('back_' + side) else 1)
        X = H.cross(face).normalized()
        dst = Matrix((X, H, X.cross(H))).transposed()
        Xs = w['H'].cross(w['T']).normalized()
        src = Matrix((Xs, w['H'], Xs.cross(w['H']))).transposed()
        k = min(1.0, (.95 if cfg[side] == 'raise' else 1.12) / w['above'])  # long shafts are shortened to stay in frame
        stretch = Matrix.Scale(k, 4, w['H'])
        grip = w['grip'] + w['H'] * cfg.get('slide_' + side, 0)
        M = Matrix.Translation(fist) @ (dst @ src.inverted()).to_4x4() @ stretch @ Matrix.Translation(-grip)
    for o in w['obs']:
        o.modifiers.remove(o.modifiers['Armature']) if 'Armature' in o.modifiers else None
        for m in [m for m in o.modifiers if m.type == 'ARMATURE']:
            o.modifiers.remove(m)
        rest = REST[o.name]
        o.parent = None
        o.matrix_world = M @ rest
    upd()


if not IS_PET:
    arm.data.pose_position = 'REST'
    upd()
    REST = {n: bpy.data.objects[n].matrix_world.copy() for n in WEAPON_PARTS}
    arm.data.pose_position = 'POSE'
    upd()
    FIST = {'r': center_of('FistR'), 'l': center_of('FistL')}
    AXIS = {}
    for side in 'rl':
        axis = Vector(mirror(ARMS[cfg[side]][2], side)).normalized()
        wrist = arm.matrix_world @ arm.pose.bones['wrist.' + side].head
        x = wrist - FIST[side]
        if cfg[side] == 'hang':
            x = Vector((0, 0, 1))
        x = (x - axis * axis.dot(x)).normalized()
        y = axis.cross(x) * (1 if side == 'r' else -1)
        frame = Matrix((x, y, axis)).transposed()
        AXIS[side] = axis
        w = WEAPON[side]
        hand('Hand' + side.upper(), FIST[side], frame, wrist, bool(w and not w['shield']) or (CHAR == 'Zeus' and side == 'r'),
             SKIN_MAT[side])
        if w:
            place_weapon(w, side, FIST[side], (0, -.25, -1) if cfg[side] == 'hang' else axis)

if CHAR == 'Zeus':
    bolt_m = mat('i_bolt', lin(0xff9d0a), .3, emit=.45)
    z = [(-.02, .86), (.125, .44), (.04, .425), (.11, .13), (.036, .115), (.036, -.12), (.10, -.13), (-.02, -.44), (-.07, -.2), (-.036, -.185), (-.036, .15), (-.02, .255), (-.10, .24)]
    me = bpy.data.meshes.new('IconBolt')
    n = len(z)
    verts = [(x, -.022, y) for x, y in z] + [(x, .022, y) for x, y in z]
    faces = [list(range(n)), list(range(2 * n - 1, n - 1, -1))] + [[i, n + i, n + (i + 1) % n, (i + 1) % n] for i in range(n)]
    me.from_pydata(verts, [], faces)
    bolt = bpy.data.objects.new('IconBolt', me)
    sc.collection.objects.link(bolt)
    bolt.data.materials.append(bolt_m)
    bolt.matrix_world = Matrix.Translation(FIST['r']) @ Matrix.Rotation(math.radians(8), 4, 'X') @ Matrix.Rotation(math.radians(-14), 4, 'Y')
    bolt.data.materials.append(mat('i_boltcore', lin(0xffe45a), .3, emit=1.25))
    bm = bmesh.new()
    bm.from_mesh(bolt.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    front = [f for f in bm.faces if len(f.verts) == n]
    bmesh.ops.inset_region(bm, faces=front, thickness=.016, depth=.03, use_even_offset=True)
    for f in front:
        f.material_index = 1
    bm.to_mesh(bolt.data)
    bm.free()
    bolt.modifiers.new('B', 'BEVEL').width = .004

# ---- scenes ----
SCENE = cfg['scene']
TINT = {GREEK: dict(stone=0x4a5a86, floor=0x2a3558, sky=(0x0e1530, 0x5570b8), fill=(.4, .55, 1)),
        NORSE: dict(stone=0x46606a, floor=0x4e6672, sky=(0x081c24, 0x3f8f8a), fill=(.4, .9, .95)),
        EGYPT: dict(stone=0x5a4048, floor=0x3e2c30, sky=(0x1c0e1e, 0x7a4050), fill=(1, .55, .5))}[SCENE]
stone = mat('i_stone', lin(TINT['stone']), .85, bump=.3, scale=12)
floor_m = mat('i_floor', lin(TINT['floor']), .6, bump=.15, scale=8)


def prim(kind, material, smooth=True, scale=None, **kw):
    getattr(bpy.ops.mesh, 'primitive_%s_add' % kind)(**kw)
    ob = bpy.context.object
    if scale:
        ob.scale = scale
    ob.data.materials.append(material)
    for f in ob.data.polygons:
        f.use_smooth = smooth and len(f.vertices) == 4
    return ob


def column(x, y):
    parts = []
    bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=.26, depth=2.9, location=(x, y, 1.75))
    shaft = bpy.context.object
    for v in shaft.data.vertices:
        a = math.atan2(v.co.y, v.co.x)
        k = 1 - .08 * abs(math.sin(a * 10))
        k *= 1 - .12 * (v.co.z > 0)
        v.co.x *= k
        v.co.y *= k
    parts.append(shaft)
    for r, h, zz in ((.38, .14, .07), (.33, .1, .2), (.29, .08, .3)):
        bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=r, depth=h, location=(x, y, zz))
        parts.append(bpy.context.object)
    for s in (-1, 1):
        for R, r, yy in ((.17, .045, 0), (.085, .04, -.03)):
            bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, location=(x + s * .27, y - .2 + yy, 3.18), rotation=(math.pi / 2, 0, 0))
            parts.append(bpy.context.object)
        bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=.17, depth=.42, location=(x + s * .27, y, 3.18), rotation=(math.pi / 2, 0, 0))
        parts.append(bpy.context.object)
    bpy.ops.mesh.primitive_cube_add(location=(x, y, 3.32))
    c = bpy.context.object
    c.scale = (.42, .3, .07)
    parts.append(c)
    for p in parts:
        p.data.materials.append(stone)
        for f in p.data.polygons:
            f.use_smooth = p is not c and len(f.vertices) == 4

def greek():
    for x, y in ((-1.3, 1.5), (1.3, 1.5), (-1.0, 4.0), (1.0, 4.0)):
        n0 = set(bpy.data.objects)
        column(x, y)
        for ob in set(bpy.data.objects) - n0:
            ob.location.z *= .68
            ob.scale.z *= .68 if ob.location.z < 1.9 else 1
    prim('cube', stone, False, (4, .42, .24), location=(0, 1.5, 2.58))


def norse():
    wood = mat('i_post', lin(0x4a3a34), .8, bump=.5, scale=14)
    snow = mat('i_snow', lin(0xb8d0da), .8, bump=.2, scale=10)
    rune = mat('i_rune', lin(0x3fb8ac), .5, emit=.6)
    for s in (-1, 1):
        # Carved hall posts with gold-free rings, and rune stones behind them.
        prim('cylinder', wood, vertices=48, radius=.2, depth=3.4, location=(s * 1.28, 1.5, 1.5))
        for zz in (.35, 1.0, 1.7, 2.1):
            prim('torus', wood, major_radius=.2, minor_radius=.045, location=(s * 1.28, 1.5, zz))
        prim('cube', stone, False, (.26, .12, .62), location=(s * .78, 3.2, .62), rotation=(0, s * .08, 0))
        for k, (dx, dz) in enumerate(((0, .25), (.05, -.02), (-.04, -.28))):
            prim('cube', rune, False, (.015, .01, .1), location=(s * .78 + dx, 3.07, .68 + dz), rotation=(0, .5 - .5 * k, 0))
        for k in range(3):
            prim('cone', snow, vertices=5, radius1=2.2 + .5 * k, depth=3.2 + k, location=(s * (2.0 + 1.9 * k), 10 + k, 1.1))
    prim('cube', wood, False, (4, .22, .14), location=(0, 1.5, 2.55))


def egyptian():
    gold = mat('i_dim_gold', lin(0x9a6a2a), .45, metal=.6)
    for x, y in ((-1.3, 1.5), (1.3, 1.5), (-1.05, 4.0), (1.05, 4.0)):
        prim('cylinder', stone, vertices=48, radius=.27, depth=2.2, location=(x, y, 1.05))
        prim('cylinder', stone, vertices=48, radius=.38, depth=.16, location=(x, y, .08))
        for zz in (.45, 1.75, 1.85):
            prim('torus', gold, major_radius=.27, minor_radius=.035, location=(x, y, zz))
        # Papyrus bell capital.
        prim('cone', stone, vertices=48, radius1=.26, radius2=.46, depth=.4, location=(x, y, 2.15))
    prim('cube', stone, False, (4, .42, .2), location=(0, 1.5, 2.56))
    pyr = mat('i_pyramid', lin(0x6a4434), .9)
    for x, y, r in ((-.5, 12, 3.0), (2.6, 14, 2.4)):
        prim('cone', pyr, False, vertices=4, radius1=r, depth=r * 1.0, location=(x, y, r * .45), rotation=(0, 0, math.pi / 4 + .3))


{GREEK: greek, NORSE: norse, EGYPT: egyptian}[SCENE]()
upd()
dg = bpy.context.evaluated_depsgraph_get()


def extent(pick):
    vals = []
    for o in PARTS.values():
        if not o.hide_render and o.name not in WEAPON_PARTS:
            ev = o.evaluated_get(dg)
            me = ev.to_mesh()
            vals.append(pick((ev.matrix_world @ v.co).z for v in me.vertices))
            ev.to_mesh_clear()
    return pick(vals)


ground = extent(min)
prim('plane', floor_m, False, size=60, location=(0, 0, ground if CHAR != 'Zeus' else 0))

# ---- world, lights, camera ----
w = bpy.data.worlds.new('IconWorld')
sc.world = w
w.use_nodes = True
nt = w.node_tree
bg = nt.nodes['Background']
tc, noise, ramp = nt.nodes.new('ShaderNodeTexCoord'), nt.nodes.new('ShaderNodeTexNoise'), nt.nodes.new('ShaderNodeValToRGB')
noise.inputs['Scale'].default_value = 5
noise.inputs['Detail'].default_value = 8
for k in (0, 1):
    ramp.color_ramp.elements[k].position = (.35, .75)[k]
    ramp.color_ramp.elements[k].color = (*lin(TINT['sky'][k]), 1)
nt.links.new(tc.outputs['Generated'], noise.inputs['Vector'])
nt.links.new(noise.outputs[0], ramp.inputs['Fac'])
nt.links.new(ramp.outputs['Color'], bg.inputs['Color'])
bg.inputs['Strength'].default_value = .5


def area(loc, size, power, color, target=(0, 0, 1)):
    l = bpy.data.lights.new('L', 'AREA')
    l.energy, l.size, l.color = power, size, color
    o = bpy.data.objects.new('L', l)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    sc.collection.objects.link(o)


# White hair and beard blow out sooner than everything else.
BRIGHT = 1.0 if CHAR == 'Zeus' else 1.25 if CHAR == 'Odin' else 1.5
area((1.8, -3.2, 3.4), 1.4, 135 * BRIGHT, (1, .93, .82))
area((-3, -2.6, 1.2), 3, 26 * BRIGHT * BRIGHT, (.6, .72, 1))
area((-1.6, 1.3, 2.6), 1.2, 110, (.45, .65, 1))
area((1.9, 1.2, 2.2), 1.2, 90, (1, .72, .4))
area((0, 0.6, 3.6), 2.5, 60, TINT['fill'], (0, 4, .8))
if CHAR == 'Zeus':
    p = bpy.data.lights.new('BoltLight', 'POINT')
    p.energy, p.color, p.shadow_soft_size = 7, (1, .85, .35), .2
    po = bpy.data.objects.new('BoltLight', p)
    po.location = FIST['r'] + Vector((-.15, -.3, .3))
    sc.collection.objects.link(po)
top = extent(max)
fit = max(1.0, (top + .12) / 2.1) * (1.06 if IS_PET else 1)
cam = bpy.data.cameras.new('IconCam')
co = bpy.data.objects.new('IconCam', cam)
sc.collection.objects.link(co)
co.location = (.15, -5.6 * fit, 1.15 * fit)
co.rotation_euler = (Vector((-.08, 0, (.9 if IS_PET else 1.02) * fit)) - co.location).to_track_quat('-Z', 'Y').to_euler()
cam.lens = 92
cam.dof.use_dof = True
cam.dof.focus_distance = 5.45 * fit
cam.dof.aperture_fstop = 1.6
sc.camera = co
print('TOP', round(top, 2), 'FIT', round(fit, 2))
# ---- render ----
sc.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'METAL'
prefs.get_devices()
for dev in prefs.devices:
    dev.use = True
sc.cycles.device = 'GPU'
sc.cycles.samples = SAMPLES
sc.cycles.use_denoising = True
sc.render.resolution_x = sc.render.resolution_y = SIZE
sc.render.resolution_percentage = 100
sc.render.film_transparent = False
try:
    sc.view_settings.view_transform = 'Khronos PBR Neutral'
except TypeError:
    print('view transform kept:', sc.view_settings.view_transform)
sc.render.image_settings.file_format = 'PNG'
try:
    ng = bpy.data.node_groups.new('IconComp', 'CompositorNodeTree')
    ng.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    rl, gla, go = ng.nodes.new('CompositorNodeRLayers'), ng.nodes.new('CompositorNodeGlare'), ng.nodes.new('NodeGroupOutput')
    rl.scene = sc
    gla.inputs['Type'].default_value = 'Bloom'
    gla.inputs['Threshold'].default_value = .95
    gla.inputs['Strength'].default_value = .55
    gla.inputs['Size'].default_value = .55
    ng.links.new(rl.outputs['Image'], gla.inputs['Image'])
    ng.links.new(gla.outputs['Image'], go.inputs[0])
    sc.compositing_node_group = ng
    sc.render.use_compositing = True
except Exception as error:
    print('no glare:', error)
sc.render.filepath = OUT
bpy.ops.render.render(write_still=True, scene=sc.name)
print('DONE')
