# Builds, exports and frames the map. Writes Art/Map/Map.glb and the game's assets/models/Map.gltf.json,
# and saves Art/Characters.blend.
import bpy, math, os, subprocess, contextlib, io
D = "/Users/mertmetin/Claude/TowerDefense/Art/BlenderScripts/"
ART = "/Users/mertmetin/Claude/TowerDefense/Art/"
exec(open(D + "zeus_lib.py").read())
SCENE = COLL = 'Map'
if SCENE not in bpy.data.scenes:
    bpy.data.scenes.new(SCENE)
bpy.context.window.scene = bpy.data.scenes[SCENE]
zcoll()
exec(open(D + "map_build.py").read())
build_all()
OBJS = [o for o in zcoll().objects if o.type == 'MESH']
for o in zcoll().objects:
    if o.name.startswith(NO_OUTLINE):
        o['noOutline'] = True
os.makedirs(ART + "Map", exist_ok=True)
OUT = ART + "Map/Map.glb"
GAME = "/Users/mertmetin/Claude/TowerDefense/Prototype/assets/models/Map.gltf.json"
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
TRIS = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in OBJS)
view(rot=(math.radians(globals().get('PITCH', 45)), 0, math.radians(globals().get('YAW', 0))),
     dist=globals().get('DIST', 30), loc=globals().get('LOC', (0, -1.0, 0)))
for win in bpy.context.window_manager.windows:
    for area in win.screen.areas:
        if area.type == 'VIEW_3D':
            area.spaces.active.overlay.show_extras = False
            area.spaces.active.clip_end = 500
result = {"tris": TRIS, "objects": len(OBJS), "obstacles": len([o for o in zcoll().objects if o.type == 'EMPTY']),
          "glb_kb": round(os.path.getsize(OUT) / 1024), "conv": conv.stdout.strip() or conv.stderr.strip()}
