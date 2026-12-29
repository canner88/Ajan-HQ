import pathlib,json,hashlib,unreal
root=pathlib.Path(unreal.Paths.project_dir()).resolve()
folder=root/'SourceAssets'/'SeatedPilot'/'sophia_formal'
source=folder/'Elif_OriginalSeatedTyping.fbx'
report=json.loads((folder/'original-seated-roundtrip-report.json').read_text(encoding='utf8'))
inventory=json.loads((folder.parent/'inventory.json').read_text(encoding='utf8'))
assert inventory['source']=='original-seated-keyboard-ik-v1'
assert hashlib.sha256(source.read_bytes()).hexdigest()==inventory['sha256']
assert report['passed'] and report['external_clip_frames']==0 and report['fps']==30 and report['duration_s']==4 and report['frames']==121
assert report['roundtrip_proxy_collision_frames']==0 and not any(report['roundtrip_visible_furniture_bvh_intersection_max_pairs'].values())
lib=unreal.EditorAssetLibrary
mesh=lib.load_asset('/Game/Characters/ElifPilot/SK_ElifPilot')
if not isinstance(mesh,unreal.SkeletalMesh):raise RuntimeError('Exact Elif mesh required')
skeleton=mesh.get_editor_property('skeleton')
if not isinstance(skeleton,unreal.Skeleton):raise RuntimeError('Exact Elif skeleton required')
for name in ['SM_HQ_ErgoChair','SM_HQ_Desk']:
 if not isinstance(lib.load_asset('/Game/Office/FurnitureV1/'+name),unreal.StaticMesh):raise RuntimeError('Validated workstation furniture required: '+name)
dest='/Game/Characters/ElifPilot/Motions';name='A_Elif_OriginalSeatedTyping';asset_path=dest+'/'+name
if lib.does_asset_exist(asset_path):raise RuntimeError('Preserve existing asset')
task=unreal.AssetImportTask()
for key,val in {'filename':str(source),'destination_path':dest,'destination_name':name,'automated':True,'replace_existing':False,'save':True}.items():task.set_editor_property(key,val)
opts=unreal.FbxImportUI()
for key,val in {'automated_import_should_detect_type':False,'mesh_type_to_import':unreal.FBXImportType.FBXIT_ANIMATION,'import_mesh':False,'import_animations':True,'import_materials':False,'import_textures':False,'skeleton':skeleton}.items():opts.set_editor_property(key,val)
data=opts.get_editor_property('anim_sequence_import_data')
for key,val in {'animation_length':unreal.FBXAnimationLengthImportType.FBXALIT_EXPORTED_TIME,'use_default_sample_rate':False,'custom_sample_rate':30,'import_bone_tracks':True,'convert_scene':True,'convert_scene_unit':True,'force_front_x_axis':True,'import_uniform_scale':1.0}.items():data.set_editor_property(key,val)
task.set_editor_property('factory',unreal.FbxFactory());task.set_editor_property('options',opts)
unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
a=lib.load_asset(asset_path)
if not isinstance(a,unreal.AnimSequence):raise RuntimeError('Missing imported seated clip')
try:length=a.get_play_length()
except Exception:length=a.get_editor_property('sequence_length')
assert a.get_editor_property('skeleton')==skeleton and 3.96<=length<=4.04
assert lib.save_loaded_asset(a,only_if_is_dirty=False)
r={'passed':True,'asset':a.get_path_name(),'duration_sec':length,'same_skeleton':True,'source':'original-seated-keyboard-ik-v1','external_clip_frames':0,'status':'Animation import only; no seated runtime placement, sit/stand transition or visual acceptance'}
(root/'Saved'/'ElifSeatedTypingImport.json').write_text(json.dumps(r,indent=2,default=str),encoding='utf8')
unreal.log('HQ_SEATED_IMPORT '+json.dumps(r,default=str))
