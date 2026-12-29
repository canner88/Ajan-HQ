import unreal,pathlib,json,hashlib
root=pathlib.Path(unreal.Paths.project_dir()).resolve()
source_root=root/'SourceAssets'/'IdlePilot'
lib=unreal.EditorAssetLibrary
allowed={
 'sophia_formal':('/Game/Characters/ElifPilot','SK_ElifPilot','A_Elif_OriginalStandingIdle'),
 'aisha_formal':('/Game/Characters/Diversity/AishaFormal','SK_AishaFormal','A_AishaFormal_OriginalStandingIdle'),
 'daniel_formal':('/Game/Characters/Diversity/DanielFormal','SK_DanielFormal','A_DanielFormal_OriginalStandingIdle'),
 'kenji_formal':('/Game/Characters/Diversity/KenjiFormal','SK_KenjiFormal','A_KenjiFormal_OriginalStandingIdle')}
inventory=json.loads((source_root/'inventory.json').read_text(encoding='utf8'))
assert inventory['source']=='original-standing-analytic-ik-v1' and set(inventory['models'])==set(allowed)
plans=[]
for id,(folder,mesh_name,name) in allowed.items():
 record=inventory['models'][id]
 source=source_root/id/(id+'_OriginalStandingIdle.fbx')
 report=json.loads((source_root/id/'original-idle-roundtrip-report.json').read_text(encoding='utf8'))
 assert record['sha256']==hashlib.sha256(source.read_bytes()).hexdigest()
 assert report['passed'] and report['target']==id and report['external_clip_frames']==0 and report['frames']==121 and report['fps']==30 and report['duration_s']==4
 mesh=lib.load_asset(folder+'/'+mesh_name)
 if not isinstance(mesh,unreal.SkeletalMesh):raise RuntimeError('Existing exact model mesh required: '+id)
 skeleton=mesh.get_editor_property('skeleton')
 if not isinstance(skeleton,unreal.Skeleton):raise RuntimeError('Missing exact model skeleton')
 dest=folder+'/Motions';asset_path=dest+'/'+name
 if lib.does_asset_exist(asset_path):raise RuntimeError('Preserve existing idle asset '+asset_path)
 plans.append((id,source,skeleton,dest,name,asset_path))
rows=[]
for id,source,skeleton,dest,name,asset_path in plans:
 task=unreal.AssetImportTask()
 for key,val in {'filename':str(source),'destination_path':dest,'destination_name':name,'automated':True,'replace_existing':False,'save':True}.items():task.set_editor_property(key,val)
 opts=unreal.FbxImportUI()
 for key,val in {'automated_import_should_detect_type':False,'mesh_type_to_import':unreal.FBXImportType.FBXIT_ANIMATION,'import_mesh':False,'import_animations':True,'import_materials':False,'import_textures':False,'skeleton':skeleton}.items():opts.set_editor_property(key,val)
 data=opts.get_editor_property('anim_sequence_import_data')
 for key,val in {'animation_length':unreal.FBXAnimationLengthImportType.FBXALIT_EXPORTED_TIME,'use_default_sample_rate':False,'custom_sample_rate':30,'import_bone_tracks':True,'convert_scene':True,'convert_scene_unit':True,'force_front_x_axis':True,'import_uniform_scale':1.0}.items():data.set_editor_property(key,val)
 task.set_editor_property('factory',unreal.FbxFactory())
 task.set_editor_property('options',opts)
 unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
 a=lib.load_asset(asset_path)
 if not isinstance(a,unreal.AnimSequence):raise RuntimeError('No imported animation '+name)
 st=a.get_editor_property('skeleton')
 try:length=a.get_play_length()
 except Exception:length=a.get_editor_property('sequence_length')
 assert st==skeleton and 3.96<=length<=4.04
 assert lib.save_loaded_asset(a,only_if_is_dirty=False)
 rows.append({'id':id,'path':a.get_path_name(),'same_skeleton':True,'duration_sec':length,'external_clip_frames':0})
r={'passed':len(rows)==4,'animations':rows,'source':'original-standing-analytic-ik-v1','status':'Import only; playback, transitions and visual quality not yet accepted'}
(root/'Saved'/'CharacterIdleImport.json').write_text(json.dumps(r,indent=2,default=str),encoding='utf8')
unreal.log('HQ_IDLE_IMPORT '+json.dumps(r,default=str))
