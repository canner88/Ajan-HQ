"""Opt-in import of exact Wave2 original walks and standing idles; no runtime auto-start."""
import unreal,pathlib,json,hashlib
root=pathlib.Path(unreal.Paths.project_dir()).resolve()
source_root=root/'SourceAssets'/'CharacterDiversityWave2'
inventory=json.loads((source_root/'inventory.json').read_text(encoding='utf8'))
rows=[]; plans=[];lib=unreal.EditorAssetLibrary
for m in inventory['models']:
 mesh=lib.load_asset(m['destination']+'/'+m['asset_name'])
 if not isinstance(mesh,unreal.SkeletalMesh):raise RuntimeError('Clean imported mesh required: '+m['id'])
 skeleton=mesh.get_editor_property('skeleton')
 if not isinstance(skeleton,unreal.Skeleton):raise RuntimeError('Missing skeleton')
 for key,suffix,duration,fps in [('original_walk','OriginalWalk_InPlace',1,60),('original_idle','OriginalStandingIdle',4,30)]:
  w=m[key]; assert w['roundtrip_pass'] and w['external_clip_frames']==0 and w['fps']==fps
  source=source_root/w['file'];assert hashlib.sha256(source.read_bytes()).hexdigest()==w['sha256']
  dest=m['destination']+'/Motions';name='A_'+m['asset_name'][3:]+'_'+suffix;asset_path=dest+'/'+name
  if lib.does_asset_exist(asset_path):raise RuntimeError('Preserve existing '+asset_path)
  plans.append((m,w,source,skeleton,dest,name,asset_path,key,duration,fps))
assert len(plans)==12
for m,w,source,skeleton,dest,name,asset_path,key,duration,fps in plans:
 task=unreal.AssetImportTask()
 for k,v in {'filename':str(source),'destination_path':dest,'destination_name':name,'automated':True,'replace_existing':False,'save':True}.items():task.set_editor_property(k,v)
 opt=unreal.FbxImportUI()
 for k,v in {'automated_import_should_detect_type':False,'mesh_type_to_import':unreal.FBXImportType.FBXIT_ANIMATION,'import_mesh':False,'import_animations':True,'import_materials':False,'import_textures':False,'skeleton':skeleton}.items():opt.set_editor_property(k,v)
 ad=opt.get_editor_property('anim_sequence_import_data')
 for k,v in {'animation_length':unreal.FBXAnimationLengthImportType.FBXALIT_EXPORTED_TIME,'use_default_sample_rate':False,'custom_sample_rate':fps,'import_bone_tracks':True,'convert_scene':True,'convert_scene_unit':True,'force_front_x_axis':True,'import_uniform_scale':1.0}.items():ad.set_editor_property(k,v)
 task.set_editor_property('factory',unreal.FbxFactory());task.set_editor_property('options',opt)
 unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
 a=lib.load_asset(asset_path)
 assert isinstance(a,unreal.AnimSequence)
 st=a.get_editor_property('skeleton')
 try:length=a.get_play_length()
 except Exception:length=a.get_editor_property('sequence_length')
 assert st==skeleton and abs(length-duration)<=.04
 assert lib.save_loaded_asset(a,only_if_is_dirty=False)
 rows.append({'id':m['id'],'clip':key,'path':a.get_path_name(),'skeleton':st.get_path_name(),'duration_sec':length,'same_skeleton':True,'external_clip_frames':0})
r={'passed':len(rows)==12,'animations':rows,'status':'Import only; runtime motion and appearance not yet accepted'}
(root/'Saved'/'CharacterWave2MotionImport.json').write_text(json.dumps(r,indent=2,default=str),encoding='utf8')
unreal.log('HQ_WAVE2_MOTION_IMPORT '+json.dumps(r,default=str))