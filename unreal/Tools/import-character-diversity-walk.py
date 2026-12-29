"""Opt-in import of exact original in-place clips AFTER diversity meshes are imported.
No runtime use or externally authored motion; this tool is not executed by preparation.
"""
import unreal,pathlib,json,hashlib
root=pathlib.Path(unreal.Paths.project_dir()).resolve()
source_root=root/'SourceAssets'/'CharacterDiversity'
inventory=json.loads((source_root/'inventory.json').read_text(encoding='utf8'))
rows=[]; plans=[]
lib=unreal.EditorAssetLibrary
for m in inventory['models']:
 if not m.get('original_walk'):continue
 w=m['original_walk']; assert w['roundtrip_pass'] and w['external_clip_frames']==0 and w['fps']==60
 source=source_root/w['file']; assert hashlib.sha256(source.read_bytes()).hexdigest()==w['sha256']
 mesh=lib.load_asset(m['destination']+'/'+m['asset_name'])
 if not isinstance(mesh,unreal.SkeletalMesh):raise RuntimeError('Clean imported mesh required: '+m['id'])
 skeleton=mesh.get_editor_property('skeleton')
 if not isinstance(skeleton,unreal.Skeleton):raise RuntimeError('Missing skeleton')
 dest=m['destination']+'/Motions';name='A_'+m['asset_name'][3:]+'_OriginalWalk_InPlace';asset_path=dest+'/'+name
 if lib.does_asset_exist(asset_path):raise RuntimeError('Preserve existing motion '+asset_path)
 plans.append((m,w,source,skeleton,dest,name,asset_path))
assert len(plans)==3
for m,w,source,skeleton,dest,name,asset_path in plans:
 task=unreal.AssetImportTask()
 for key,val in {'filename':str(source),'destination_path':dest,'destination_name':name,'automated':True,'replace_existing':False,'save':True}.items():task.set_editor_property(key,val)
 opt=unreal.FbxImportUI()
 for key,val in {'automated_import_should_detect_type':False,'mesh_type_to_import':unreal.FBXImportType.FBXIT_ANIMATION,'import_mesh':False,'import_animations':True,'import_materials':False,'import_textures':False,'skeleton':skeleton}.items():opt.set_editor_property(key,val)
 ad=opt.get_editor_property('anim_sequence_import_data')
 for key,val in {'animation_length':unreal.FBXAnimationLengthImportType.FBXALIT_EXPORTED_TIME,'use_default_sample_rate':False,'custom_sample_rate':60,'import_bone_tracks':True,'convert_scene':True,'convert_scene_unit':True,'force_front_x_axis':True,'import_uniform_scale':1.0}.items():ad.set_editor_property(key,val)
 task.set_editor_property('factory',unreal.FbxFactory());task.set_editor_property('options',opt)
 unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
 a=lib.load_asset(asset_path)
 if not isinstance(a,unreal.AnimSequence):raise RuntimeError('No imported animation '+name)
 st=a.get_editor_property('skeleton')
 try:length=a.get_play_length()
 except Exception:length=a.get_editor_property('sequence_length')
 assert st==skeleton and .96<=length<=1.04
 assert lib.save_loaded_asset(a,only_if_is_dirty=False)
 rows.append({'id':m['id'],'path':a.get_path_name(),'skeleton':st.get_path_name(),'duration_sec':length,'same_skeleton':True,'cycle_m':w['cycle_m'],'external_clip_frames':0})
r={'passed':len(rows)==3,'animations':rows,'source':'Original analytic IK, exact per-character rest pose, no external motion','status':'Import only; runtime motion and appearance not yet accepted'}
(root/'Saved'/'CharacterDiversityWalkImport.json').write_text(json.dumps(r,indent=2,default=str),encoding='utf8')
unreal.log('HQ_DIVERSITY_WALK_IMPORT '+json.dumps(r,default=str))