"""Manual editor-only import of exact 10 typing + idle pairs, no runtime launch."""
import unreal,pathlib,json,hashlib
root=pathlib.Path(unreal.Paths.project_dir()).resolve()
base=root/'SourceAssets'/'ExperimentalDeskMotions'
inventory=json.loads((base/'paired-inventory.json').read_text(encoding='utf8'))
allowed={
 'sophia_formal':('ElifPilot','ElifPilot','Elif'),
 'aisha_formal':('Diversity/AishaFormal','AishaFormal','AishaFormal'),
 'daniel_formal':('Diversity/DanielFormal','DanielFormal','DanielFormal'),
 'kenji_formal':('Diversity/KenjiFormal','KenjiFormal','KenjiFormal'),
 'andre_casual':('DiversityWave2/AndreCasual','AndreCasual','AndreCasual'),
 'arjun_smart':('DiversityWave2/ArjunSmart','ArjunSmart','ArjunSmart'),
 'emma_casual':('DiversityWave2/EmmaCasual','EmmaCasual','EmmaCasual'),
 'leo_smart':('DiversityWave2/LeoSmart','LeoSmart','LeoSmart'),
 'mei_casual':('DiversityWave2/MeiCasual','MeiCasual','MeiCasual'),
 'olivia_smart':('DiversityWave2/OliviaSmart','OliviaSmart','OliviaSmart')}
assert inventory['source']=='original-seated-pairs-v1' and inventory['pairs_accepted']==10 and len(inventory['models'])==10
assert set(r['id'] for r in inventory['models'])==set(allowed)
lib=unreal.EditorAssetLibrary
for name in ['SM_HQ_ErgoChair','SM_HQ_Desk']:
 if not isinstance(lib.load_asset('/Game/Office/FurnitureV1/'+name),unreal.StaticMesh):raise RuntimeError('Validated workstation furniture required: '+name)
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def duration(a):
 try:return a.get_play_length()
 except Exception:return a.get_editor_property('sequence_length')
plans=[];rows=[]
for row in inventory['models']:
 id=row['id'];folder,meshstem,animstem=allowed[id];prefix='/Game/Characters/'+folder
 assert row['paired'] and row['mesh']==prefix+'/SK_'+meshstem and set(row['clips'])=={'typing','idle'}
 mesh=lib.load_asset(row['mesh'])
 if not isinstance(mesh,unreal.SkeletalMesh):raise RuntimeError('Missing native mesh '+id)
 skeleton=mesh.get_editor_property('skeleton')
 if not isinstance(skeleton,unreal.Skeleton):raise RuntimeError('Missing native skeleton '+id)
 for kind,suffix,loc,reportname in [('typing','OriginalSeatedTyping',id,'original-seated-roundtrip-report.json'),('idle','OriginalSeatedIdle','SeatedIdle/'+id,'original-seated-idle-roundtrip-report.json')]:
  c=row['clips'][kind];name='A_'+animstem+'_'+suffix;dest=prefix+'/Motions';asset=dest+'/'+name
  assert c['accepted'] and c['asset']==asset and c['file']==loc+'/'+id+'_'+suffix+'.fbx' and c['report']==loc+'/'+reportname
  source=(base/c['file']).resolve();qa_path=(base/c['report']).resolve()
  assert source.is_relative_to(base) and qa_path.is_relative_to(base) and sha(source)==c['sha256'] and sha(qa_path)==c['report_sha256']
  q=json.loads(qa_path.read_text(encoding='utf8'))
  assert q['passed'] and q['target']==id and q['frames']==121 and q['fps']==30 and q['duration_s']==4 and q['external_clip_frames']==0 and q['roundtrip_proxy_collision_frames']==0 and not any(q['roundtrip_visible_furniture_bvh_intersection_max_pairs'].values())
  assert (len(q['roundtrip_key_peaks'])==10 if kind=='typing' else q['typing_activity'] is False and not q['roundtrip_key_peaks'])
  if lib.does_asset_exist(asset):
   # Elif typing was independently imported and tested previously. Never overwrite.
   if id!='sophia_formal' or kind!='typing':raise RuntimeError('Preserve existing asset: '+asset)
   a=lib.load_asset(asset)
   assert isinstance(a,unreal.AnimSequence) and a.get_editor_property('skeleton')==skeleton and 3.96<=duration(a)<=4.04
   rows.append({'id':id,'kind':kind,'path':a.get_path_name(),'duration_sec':duration(a),'same_skeleton':True,'action':'existing-reused; skeleton and duration checked; no overwrite','candidate_sha256':c['sha256']})
  else:plans.append((id,kind,source,skeleton,dest,name,asset,c['sha256']))
assert len(plans)+len(rows)==20
for id,kind,source,skeleton,dest,name,asset,digest in plans:
 task=unreal.AssetImportTask()
 for key,val in {'filename':str(source),'destination_path':dest,'destination_name':name,'automated':True,'replace_existing':False,'save':True}.items():task.set_editor_property(key,val)
 opts=unreal.FbxImportUI()
 for key,val in {'automated_import_should_detect_type':False,'mesh_type_to_import':unreal.FBXImportType.FBXIT_ANIMATION,'import_mesh':False,'import_animations':True,'import_materials':False,'import_textures':False,'skeleton':skeleton}.items():opts.set_editor_property(key,val)
 ad=opts.get_editor_property('anim_sequence_import_data')
 for key,val in {'animation_length':unreal.FBXAnimationLengthImportType.FBXALIT_EXPORTED_TIME,'use_default_sample_rate':False,'custom_sample_rate':30,'import_bone_tracks':True,'convert_scene':True,'convert_scene_unit':True,'force_front_x_axis':True,'import_uniform_scale':1.0}.items():ad.set_editor_property(key,val)
 task.set_editor_property('factory',unreal.FbxFactory());task.set_editor_property('options',opts)
 unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([task])
 a=lib.load_asset(asset)
 if not isinstance(a,unreal.AnimSequence):raise RuntimeError('Missing imported clip: '+asset)
 assert a.get_editor_property('skeleton')==skeleton and 3.96<=duration(a)<=4.04 and lib.save_loaded_asset(a,only_if_is_dirty=False)
 rows.append({'id':id,'kind':kind,'path':a.get_path_name(),'duration_sec':duration(a),'same_skeleton':True,'action':'imported','candidate_sha256':digest})
r={'passed':len(rows)==20,'animations':rows,'source':'original-seated-pairs-v1','status':'Asset import verification only; no native placement, interaction or phase acceptance'}
(root/'Saved'/'PairedSeatedImport.json').write_text(json.dumps(r,indent=2,default=str),encoding='utf8')
unreal.log('HQ_PAIRED_SEATED_IMPORT '+json.dumps(r,default=str))
