import json, pathlib, unreal
root=pathlib.Path(unreal.Paths.project_dir()).resolve()
source=root/"SourceAssets"/"CharacterPilotClean"/"Elif-baseline.fbx"
report_path=root/"Saved"/"ElifUnrealImport.json"
dest="/Game/Characters/ElifPilot"
if not source.is_file():raise RuntimeError("Ultimate 3D verified FBX not found")
if unreal.EditorAssetLibrary.does_directory_exist(dest):raise RuntimeError("Destination already present; preserve it")
task=unreal.AssetImportTask()
task.set_editor_property("filename",str(source))
task.set_editor_property("destination_path",dest)
task.set_editor_property("destination_name","SK_ElifPilot")
task.set_editor_property("automated",True)
task.set_editor_property("replace_existing",False)
task.set_editor_property("save",True)
options=unreal.FbxImportUI()
options.set_editor_property("automated_import_should_detect_type",False)
options.set_editor_property("mesh_type_to_import",unreal.FBXImportType.FBXIT_SKELETAL_MESH)
options.set_editor_property("import_as_skeletal",True)
options.set_editor_property("import_mesh",True)
options.set_editor_property("import_animations",False)
options.set_editor_property("import_materials",True)
options.set_editor_property("import_textures",True)
data=options.get_editor_property("skeletal_mesh_import_data")
data.set_editor_property("import_uniform_scale",1.0)
data.set_editor_property("convert_scene",True)
data.set_editor_property("convert_scene_unit",True)
data.set_editor_property("force_front_x_axis",True)
task.set_editor_property("factory",unreal.FbxFactory())
task.set_editor_property("options",options)
unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
assets=unreal.EditorAssetLibrary.list_assets(dest,recursive=True,include_folder=False)
skeletal=[]
for ref in assets:
    a=unreal.EditorAssetLibrary.load_asset(ref)
    if not isinstance(a,unreal.SkeletalMesh):continue
    item={"asset":a.get_path_name(),"name":a.get_name()}
    c=unreal.new_object(unreal.SkeletalMeshComponent)
    c.set_skeletal_mesh_asset(a)
    try:
        item["bone_count"]=c.get_num_bones()
        item["bone_zero"]=str(c.get_bone_name(0))
    except Exception as e:item["bone_api_unavailable"]=str(e)
    try:
        b=a.get_bounds()
        item["extent_cm"]=[b.box_extent.x,b.box_extent.y,b.box_extent.z]
    except Exception as e:item["bounds_api_unavailable"]=str(e)
    skeletal.append(item)
saved=unreal.EditorAssetLibrary.save_directory(dest,only_if_is_dirty=False,recursive=True)
result={"source":source.name,"destination":dest,"imported_paths":list(task.get_editor_property("imported_object_paths")),"assets":assets,"skeletal_meshes":skeletal,"saved":saved,"passed":bool(saved and len(skeletal)==1),"status":"import only, no animation acceptance"}
report_path.write_text(json.dumps(result,indent=2),encoding="utf-8")
unreal.log("AHQ_ELIF_IMPORT "+json.dumps(result))
if not result["passed"]:raise RuntimeError("Expected exactly one saved skeletal mesh")
