# Builds and exports the map kit (map_build.py): writes Art/Map/MapKit.glb and the game's
# assets/models/MapKit.gltf.json. Runs in the background on an empty file, so no .blend changes:
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python Art/BlenderScripts/make_map.py
import bpy, os, subprocess, contextlib, io, json
D = "/Users/mertmetin/Claude/TowerDefense/Art/BlenderScripts/"
ART = "/Users/mertmetin/Claude/TowerDefense/Art/"
exec(open(D + "zeus_lib.py").read())
SCENE = bpy.context.scene.name
COLL = 'MapKit'
zcoll()
exec(open(D + "map_build.py").read())
build_kit()
for o in zcoll().objects:
    if o.name.startswith(('Kit_Rift', 'Kit_Oasis')) and o.type == 'MESH':
        o['noOutline'] = True
os.makedirs(ART + "Map", exist_ok=True)
OUT = ART + "Map/MapKit.glb"
GAME = "/Users/mertmetin/Claude/TowerDefense/Prototype/assets/models/MapKit.gltf.json"
bpy.ops.object.select_all(action='DESELECT')
for o in zcoll().objects:
    o.select_set(True)
with contextlib.redirect_stdout(io.StringIO()), contextlib.redirect_stderr(io.StringIO()):
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, use_active_scene=True,
                              export_animations=False, export_yup=True, export_apply=True, export_extras=True)
conv = subprocess.run(['python3', D + 'glb2gltfjson.py', OUT, GAME], capture_output=True, text=True)
meshes = [o for o in zcoll().objects if o.type == 'MESH']
print(json.dumps({"pieces": sorted(o.name for o in zcoll().objects if o.type == 'EMPTY'),
                  "tris": sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in meshes),
                  "glb_kb": round(os.path.getsize(OUT) / 1024), "conv": conv.stdout.strip() or conv.stderr.strip()}))
