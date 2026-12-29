import bpy, json, sys
from pathlib import Path
from mathutils import Vector
args=sys.argv[sys.argv.index("--")+1:]
src=Path(args[0]);dst=Path(args[1])
dst.mkdir(parents=True,exist_ok=True)
def summarize():
    arm=[o for o in bpy.context.scene.objects if o.type=="ARMATURE"]
    meshes=[o for o in bpy.context.scene.objects if o.type=="MESH"]
    pts=[o.matrix_world @ Vector(p) for o in meshes for p in o.bound_box]
    dims=[round(max(v[i] for v in pts)-min(v[i] for v in pts),5) for i in range(3)] if pts else None
    return {"meshes":len(meshes),"armatures":len(arm),"bones":[len(o.data.bones) for o in arm],
      "root_bones":[len([b for b in o.data.bones if not b.parent]) for o in arm],
      "skinned_meshes":sum(any(m.type=="ARMATURE" and m.object in arm for m in o.modifiers) for o in meshes),
      "triangles":sum(sum(len(p.vertices)-2 for p in o.data.polygons) for o in meshes),"bounds_m":dims,
      "actions":len(bpy.data.actions)}
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(src))
if len(args)>2 and args[2]=="clean":
    for obj in list(bpy.context.scene.objects):
        if obj.type=="MESH" and not any(m.type=="ARMATURE" and m.object is not None for m in obj.modifiers): bpy.data.objects.remove(obj,do_unlink=True)
original=summarize()
if original["armatures"]!=1 or original["bones"][0]<60 or original["skinned_meshes"]<1: raise RuntimeError("Existing asset is not a valid skeletal candidate")
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(dst/"Elif-baseline.blend"))
bpy.ops.export_scene.fbx(filepath=str(dst/"Elif-baseline.fbx"),use_selection=False,object_types={"ARMATURE","MESH"},axis_forward="-Y",axis_up="Z",add_leaf_bones=False,bake_anim=False,path_mode="COPY",embed_textures=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=str(dst/"Elif-baseline.fbx"))
reopened=summarize()
pass_test=(reopened["armatures"]==1 and reopened["bones"]==original["bones"] and reopened["triangles"]==original["triangles"] and reopened["skinned_meshes"]==original["skinned_meshes"] and reopened["root_bones"]==original["root_bones"] and max(abs(a-b) for a,b in zip(original["bounds_m"],reopened["bounds_m"]))<0.01)
result={"source":src.name,"blender":bpy.app.version_string,"original":original,"fbx_roundtrip":reopened,"passed":pass_test,"note":"No animation clips in original GLB; no UE import or visual validation yet."}
(dst/"report.json").write_text(json.dumps(result,indent=2),encoding="utf-8")
print("HQ_CHARACTER_BASELINE",json.dumps(result))
if not pass_test: raise RuntimeError("Roundtrip geometry/rig difference")
