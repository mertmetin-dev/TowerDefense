# Builds, exports and frames one animal enemy (critters_build.py). Set CRITTER (Wolf, Locust, Scarab, Apep) before exec.
# Writes Art/Critters/<CRITTER>.glb and the game's assets/models/<CRITTER>.gltf.json, and saves Art/Characters.blend.
# Uses the pets' helpers: pets_build.py is run first (its pivot() names pivots after PET, set to CRITTER here).
import bpy, math, os, subprocess, contextlib, io
D = "/Users/mertmetin/Claude/TowerDefense/Art/BlenderScripts/"
ART = "/Users/mertmetin/Claude/TowerDefense/Art/"
exec(open(D + "zeus_lib.py").read())
PET = CRITTER
SCENE = COLL = 'Critter' + CRITTER
if SCENE not in bpy.data.scenes:
    bpy.data.scenes.new(SCENE)
bpy.context.window.scene = bpy.data.scenes[SCENE]
zcoll()
exec(open(D + "pets_build.py").read())
exec(open(D + "critters_build.py").read())
build_all()
OBJS = [o for o in zcoll().objects if o.type == 'MESH']
for o in zcoll().objects:
    if 'bone' in o:
        del o['bone']
    if o.name.startswith(NO_OUTLINE):
        o['noOutline'] = True
os.makedirs(ART + "Critters", exist_ok=True)
OUT = ART + "Critters/" + CRITTER + ".glb"
GAME = "/Users/mertmetin/Claude/TowerDefense/Prototype/assets/models/" + CRITTER + ".gltf.json"
bpy.ops.object.select_all(action='DESELECT')
for o in zcoll().objects:
    o.hide_set(False)
    o.select_set(True)
with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, use_active_scene=True,
                              export_animations=False, export_yup=True, export_apply=True, export_extras=True)
conv = subprocess.run(['python3', D + 'glb2gltfjson.py', OUT, GAME], capture_output=True, text=True)
with contextlib.redirect_stdout(io.StringIO()):
    bpy.ops.wm.save_as_mainfile(filepath=ART + "Characters.blend")
bpy.ops.object.select_all(action='DESELECT')
dg = bpy.context.evaluated_depsgraph_get()
TRIS = 0
for o in OBJS:
    me = o.evaluated_get(dg).to_mesh()
    TRIS += sum(len(p.vertices) - 2 for p in me.polygons)
view(rot=(math.radians(75), 0, math.radians(globals().get('YAW', -35))), dist=globals().get('DIST', 2.2), loc=(0, 0, 0.5))
for win in bpy.context.window_manager.windows:
    for area in win.screen.areas:
        if area.type == 'VIEW_3D':
            area.spaces.active.overlay.show_extras = False
result = {"tris": TRIS, "parts": len(OBJS), "glb_kb": round(os.path.getsize(OUT) / 1024),
          "conv": conv.stdout.strip() or conv.stderr.strip()}
