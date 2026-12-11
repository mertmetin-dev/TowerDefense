# Full rebuild of one character: set CHAR ('Zeus', 'Thor', ...) before exec. Geometry, bake, skin.
# Each character lives in its own scene and collection, sharing the KayKit rig from the KayKitRef collection.
import bpy, math
from mathutils import Matrix, Vector
D = "/Users/mertmetin/Claude/TowerDefense/Art/BlenderScripts/"
exec(open(D + "zeus_lib.py").read())
SCENE = COLL = CHAR
EXTRA_BONES = {}
NO_OUTLINE = ('Eye', 'Nose', 'MoustacheTip', 'Pec', 'Brow', 'Lash', 'Mouth', 'Blush')
if CHAR not in bpy.data.scenes:
    _sc = bpy.data.scenes.new(CHAR)
    _sc.collection.children.link(bpy.data.collections['KayKitRef'])
bpy.context.window.scene = bpy.data.scenes[CHAR]
exec(open(D + "common.py").read())
exec(open(D + "zeus_rig.py").read())
# Hand slot turn from rest to the idle pose: R @ idle_direction gives the rest direction a held item needs.
play('Idle_A', 10)
_arm = bpy.data.objects['Rig_Medium']
def slot_turn(side='r'):
    pb = _arm.pose.bones['handslot.' + side]
    return (_arm.matrix_world @ pb.bone.matrix_local).to_3x3() @ (_arm.matrix_world @ pb.matrix).to_3x3().inverted()
exec(open(D + "kit.py").read())
exec(open(D + CHAR.lower() + "_build.py").read())
build_all()
OBJS = list(zcoll().objects)
# Enemies come in crowds: a build file can set DECIMATE (a ratio) to thin every larger part before the bake.
if globals().get('DECIMATE'):
    for _o in OBJS:
        if _o.type == 'MESH' and (len(_o.data.polygons) > 60 or _o.modifiers):
            _m = _o.modifiers.new('Decimate', 'DECIMATE')
            _m.ratio = DECIMATE
bake(OBJS)
skin(OBJS)
shot()
TRIS = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in OBJS)
