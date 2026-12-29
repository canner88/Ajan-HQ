import unreal,pathlib,json
root=pathlib.Path(unreal.Paths.project_dir()).resolve()
source=root/"SourceAssets"/"MotionPilot"/"Elif_OriginalWalk_InPlace.fbx"
dest="/Game/Characters/ElifPilot/Motions"
skeleton=unreal.EditorAssetLibrary.load_asset("/Game/Characters/ElifPilot/SK_ElifPilot_Skeleton")
if not isinstance(skeleton,unreal.Skeleton):raise RuntimeError("Existing verified skeleton required")
if not source.is_file():raise RuntimeError("Verified motion source missing")
asset_path=dest+"/A_Elif_OriginalWalk_InPlace"
if unreal.EditorAssetLibrary.does_asset_exist(asset_path):raise RuntimeError("Original motion destination already exists")
task=unreal.AssetImportTask()
for key,val in {"filename":str(source),"destination_path":dest,"destination_name":"A_Elif_OriginalWalk_InPlace","automated":True,"replace_existing":False,"save":True}.items():task.set_editor_property(key,val)
opt=unreal.FbxImportUI()
for key,val in {"automated_import_should_detect_type":False,"mesh_type_to_import":unreal.FBXImportType.FBXIT_ANIMATION,"import_mesh":False,"import_animations":True,"import_materials":False,"import_textures":False,"skeleton":skeleton}.items():opt.set_editor_property(key,val)
ad=opt.get_editor_property("anim_sequence_import_data")
for key,val in {"animation_length":unreal.FBXAnimationLengthImportType.FBXALIT_EXPORTED_TIME,"use_default_sample_rate":False,"custom_sample_rate":60,"import_bone_tracks":True,"convert_scene":True,"convert_scene_unit":True,"force_front_x_axis":True,"import_uniform_scale":1.0}.items():ad.set_editor_property(key,val)
task.set_editor_property("factory",unreal.FbxFactory())
task.set_editor_property("options",opt)
unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
rows=[]
for ref in [asset_path]:
    a=unreal.EditorAssetLibrary.load_asset(ref)
    if not isinstance(a,unreal.AnimSequence):continue
    st=a.get_editor_property("skeleton")
    try:length=a.get_play_length()
    except Exception:length=a.get_editor_property("sequence_length")
    rows.append({"path":a.get_path_name(),"skeleton":st.get_path_name(),"duration_sec":length,"same_skeleton":st==skeleton})
    unreal.EditorAssetLibrary.save_loaded_asset(a,only_if_is_dirty=False)
passed=len(rows)==1 and rows[0]["same_skeleton"] and 0.96<=rows[0]["duration_sec"]<=1.04
r={"passed":passed,"animations":rows,"source":"Original analytic IK, zero external motion frames; 60fps in-place 0.88m cycle, root travel external","note":"No runtime contact or rendered animation acceptance"}
(root/"Saved"/"ElifOriginalWalkUnrealImport.json").write_text(json.dumps(r,indent=2,default=str),encoding="utf8")
unreal.log("AHQ_WALK_IMPORT "+json.dumps(r,default=str))
if not passed:raise RuntimeError("Animation import failed")
