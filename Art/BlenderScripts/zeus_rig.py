# Bakes Zeus's modifiers and skins every part to the KayKit Rig_Medium by distance to its bones.
import bpy, math
from mathutils import Vector
from mathutils.geometry import intersect_point_line

RIG = 'Rig_Medium'


def bones_for(name):
    """Which bones a part may follow. A character can claim prefixes in EXTRA_BONES (side '?' = its own side)."""
    import re
    name = re.sub(r'\.\d+$', '', name)  # Blender's .001 suffix when another character has the same part
    m = re.search(r'([LR])\d*$', name)
    side = m.group(1).lower() if m else 'r'
    for prefix, bones in globals().get('EXTRA_BONES', {}).items():
        if name.startswith(prefix):
            return [bn.replace('?', side) for bn in bones]
    head = ('Head', 'Neck', 'Eye', 'Brow', 'Moustache', 'Nose', 'Hair', 'Beard', 'Laurel')
    if name.startswith(head):
        return ['head']
    if name == 'Bolt':
        return ['handslot.r']
    if name.startswith(('Fist', 'Thumb')):
        return ['hand.' + side]
    if name.startswith(('Arm', 'Delt', 'Bicep', 'Bracer')) and name != 'ArmBand':
        return ['chest', 'upperarm.' + side, 'lowerarm.' + side, 'wrist.' + side]
    if name == 'ArmBand':
        return ['upperarm.r']
    if name == 'Pauldron' or name == 'PauldronRim':
        return ['chest', 'upperarm.l']
    if name.startswith(('Leg',)):
        return ['upperleg.' + side, 'lowerleg.' + side, 'foot.' + side]
    if name.startswith(('Foot', 'Sole', 'AnkleStrap')):
        return ['foot.' + side, 'toes.' + side]
    if name.startswith(('Robe', 'HemTrim')):
        return ['hips', 'spine', 'chest', 'upperleg.l', 'upperleg.r']
    if name.startswith(('Cape', 'Clasp')):
        return ['hips', 'spine', 'chest']
    return ['hips', 'spine', 'chest']


def bake(objs):
    """Applies every modifier, so the mesh is what gets skinned and exported."""
    dg = bpy.context.evaluated_depsgraph_get()
    for ob in objs:
        if not ob.modifiers:
            continue
        me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
        old = ob.data
        ob.modifiers.clear()
        ob.data = me
        me.name = old.name
        bpy.data.meshes.remove(old)


SEGS = {
    'root': ((0, 0.084, 0.0), (0, 0.084, 0.304)), 'hips': ((0, 0.084, 0.304), (0, 0.084, 0.448)),
    'spine': ((0, 0.084, 0.448), (0, 0.084, 0.729)), 'chest': ((0, 0.084, 0.729), (0, 0.084, 0.918)),
    'head': ((0, 0.084, 0.931), (0, 0.084, 1.119)),
    'upperleg.l': ((0.128, 0.084, 0.389), (0.128, 0.078, 0.219)), 'lowerleg.l': ((0.128, 0.078, 0.219), (0.128, 0.098, 0.109)),
    'foot.l': ((0.128, 0.098, 0.109), (0.128, 0.011, 0.019)), 'toes.l': ((0.128, 0.011, 0.019), (0.128, -0.113, 0.019)),
}
for _k in list(SEGS):
    if _k.endswith('.l'):
        a, b = SEGS[_k]
        SEGS[_k[:-2] + '.r'] = ((-a[0], a[1], a[2]), (-b[0], b[1], b[2]))
for _s in (1, -1):
    _n = 'l' if _s > 0 else 'r'
    SEGS['upperarm.' + _n] = ((_s * 0.159, 0.084, 0.83), (_s * 0.34, 0.094, 0.83))
    SEGS['lowerarm.' + _n] = ((_s * 0.34, 0.094, 0.83), (_s * 0.535, 0.084, 0.83))
    SEGS['wrist.' + _n] = ((_s * 0.535, 0.084, 0.83), (_s * 0.59, 0.084, 0.83))
    SEGS['hand.' + _n] = ((_s * 0.59, 0.084, 0.83), (_s * 0.674, 0.084, 0.83))
    SEGS['handslot.' + _n] = ((_s * 0.662, 0.084, 0.787), (_s * 0.662, 0.0, 0.787))


def skin(objs, power=4.0, keep=3):
    arm = bpy.data.objects[RIG]
    segs = {n: (Vector(a), Vector(b)) for n, (a, b) in SEGS.items()}
    for ob in objs:
        names = ob['bone'].split(',') if 'bone' in ob else bones_for(ob.name)
        ob.vertex_groups.clear()
        groups = {n: ob.vertex_groups.new(name=n) for n in names}
        W = ob.matrix_world
        for v in ob.data.vertices:
            p = W @ v.co
            ws = []
            for n in names:
                a, b = segs[n]
                q, t = intersect_point_line(p, a, b)
                t = min(1.0, max(0.0, t))
                d = (p - (a + (b - a) * t)).length
                ws.append((1.0 / (d + 0.02) ** power, n))
            ws.sort(reverse=True)
            ws = ws[:keep]
            tot = sum(w for w, _ in ws)
            for w, n in ws:
                w /= tot
                if w > 0.04:
                    groups[n].add([v.index], w, 'REPLACE')
        mw = ob.matrix_world.copy()
        ob.parent = arm
        ob.matrix_world = mw
        mod = ob.modifiers.new('Armature', 'ARMATURE')
        mod.object = arm


def load_actions(path):
    """Imports the shared KayKit clips; returns {name: action}."""
    before = set(bpy.data.actions)
    keep_objs = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path, bone_heuristic='BLENDER')
    for o in list(bpy.data.objects):
        if o not in keep_objs:
            bpy.data.objects.remove(o, do_unlink=True)
    acts = {a.name: a for a in bpy.data.actions if a not in before}
    for a in acts.values():
        a.use_fake_user = True
    return acts


def play(action_name, frame=None):
    arm = bpy.data.objects[RIG]
    act = next(a for a in bpy.data.actions if a.name.startswith(action_name))
    ad = arm.animation_data or arm.animation_data_create()
    ad.action = act
    try:
        if act.slots:
            ad.action_slot = act.slots[0]
    except AttributeError:
        pass
    sc = bpy.context.scene
    sc.frame_start, sc.frame_end = int(act.frame_range[0]), int(act.frame_range[1])
    sc.frame_set(int(frame if frame is not None else act.frame_range[0]))
    return act.frame_range[:]


def rest():
    arm = bpy.data.objects[RIG]
    if arm.animation_data:
        arm.animation_data.action = None
    for pb in arm.pose.bones:
        pb.matrix_basis.identity()
