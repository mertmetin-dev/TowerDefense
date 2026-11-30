# Exports CHAR (rest pose, no clips) to Art/<CHAR>/<CHAR>.glb and the game's .gltf.json. Run after run.py.
import bpy, os, subprocess
ART = "/Users/mertmetin/Claude/TowerDefense/Art/"
OUT = ART + CHAR + "/" + CHAR + ".glb"
GAME = "/Users/mertmetin/Claude/TowerDefense/Prototype/assets/models/" + CHAR + ".gltf.json"
os.makedirs(ART + CHAR, exist_ok=True)
if 'NO_OUTLINE' not in globals():
    # Each MCP call starts fresh: take the character's own list from its build file.
    _ns = {}
    exec(open(ART + 'BlenderScripts/' + CHAR.lower() + '_build.py').read().split('\ndef ')[0], _ns)
    NO_OUTLINE = _ns.get('NO_OUTLINE', ('Eye', 'Nose', 'MoustacheTip', 'Pec', 'Brow', 'Lash', 'Mouth'))
arm = bpy.data.objects['Rig_Medium']
if arm.animation_data:
    arm.animation_data.action = None
for pb in arm.pose.bones:
    pb.matrix_basis.identity()
bpy.context.scene.frame_set(0)
bpy.ops.object.select_all(action='DESELECT')
parts = list(bpy.data.collections[CHAR].objects)
for o in parts:
    for k in list(o.keys()):
        del o[k]
    if o.name.startswith(NO_OUTLINE):
        o['noOutline'] = True
for o in [bpy.data.objects['Pivot'], arm] + parts:
    o.hide_set(False)
    o.select_set(True)
bpy.context.view_layer.objects.active = arm
import contextlib, io
with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
  bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, use_active_scene=True,
                            export_animations=False, export_skins=True, export_yup=True, export_apply=False,
                            export_extras=True)
conv = subprocess.run(['python3', ART + 'BlenderScripts/glb2gltfjson.py', OUT, GAME], capture_output=True, text=True)
EXPORT = {"glb_kb": round(os.path.getsize(OUT) / 1024), "conv": conv.stdout.strip() or conv.stderr.strip()}
