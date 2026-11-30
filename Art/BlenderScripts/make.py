# One call: build CHAR, export it, save Characters.blend, and frame it in the viewport (idle, or POSE = (clip, t)).
import bpy, math, contextlib, io
D = "/Users/mertmetin/Claude/TowerDefense/Art/BlenderScripts/"
exec(open(D + "run.py").read())
exec(open(D + "export.py").read())
with contextlib.redirect_stdout(io.StringIO()):
    bpy.ops.wm.save_as_mainfile(filepath="/Users/mertmetin/Claude/TowerDefense/Art/Characters.blend")
for _o in bpy.context.scene.objects:
    if _o.name.startswith(('Knight_', 'Icosphere')):
        _o.hide_set(True)
bpy.ops.object.select_all(action='DESELECT')
_pose = globals().get('POSE')
if _pose:
    _fr = play(_pose[0], None)
    bpy.context.scene.frame_set(int(_fr[0] + (_fr[1] - _fr[0]) * _pose[1]))
else:
    play('Idle_A', 10)
view(rot=(math.radians(84), 0, math.radians(globals().get('YAW', -30))), dist=globals().get('DIST', 3.3), loc=(0, 0, 1.0))
result = {"tris": TRIS, "parts": len(OBJS), **EXPORT}
