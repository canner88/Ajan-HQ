"""Post-import verification; safe to rerun in a fresh editor for disk roundtrip QA."""
import json,pathlib,struct,hashlib,gzip,unreal
root=pathlib.Path(unreal.Paths.project_dir()).resolve();src=root/'SourceAssets'/'CharacterDiversityWave2'
inventory=json.loads((src/'inventory.json').read_text(encoding='utf8'));lib=unreal.EditorAssetLibrary;ml=unreal.MaterialEditingLibrary
# Fresh native diagnostic proved the ONLY source->UE FBX name changes:
# mixamorig: prefix stripped; 26 Bip01 face joints' single space becomes hyphen.
# Do not broadly strip punctuation, normalize side names, or forgive mismatch.
def source_to_native(n):
 if n is None:return None
 if n.startswith('mixamorig:'):return n[len('mixamorig:'):]
 if n.startswith('Bip01 '):return 'Bip01-'+n[len('Bip01 '):]
 return n
def source_hierarchy(m):
 b=(root.parent/'humans'/m['source']).read_bytes()
 assert hashlib.sha256(b).hexdigest()==m['source_sha256']
 size=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+size]);nodes=j['nodes']
 skin=set(j['skins'][0]['joints']); parent={kid:i for i,node in enumerate(nodes) for kid in node.get('children',[])}
 out={}
 for i in sorted(skin):
  p=parent.get(i)
  while p is not None and p not in skin:p=parent.get(p)
  name=nodes[i]['name'];assert name not in out
  out[name]=nodes[p]['name'] if p is not None else None
 assert len(out)==80 and sum(v is None for v in out.values())==1
 return out
def check_texture(mat,kind,expected,texdir):
 n=ml.get_material_property_input_node(mat,kind)
 if expected is None:return None
 assert n is not None, f'Missing graph input {kind}'
 tex=n.get_editor_property('texture')
 assert isinstance(tex,unreal.Texture2D) and tex.get_path_name().split('.')[0]==texdir+'/'+expected, f'Wrong texture {kind}'
 return tex.get_name()
rows=[]
for m in inventory['models']:
 if not m.get('original_walk'):continue
 dest=m['destination'];mesh=lib.load_asset(dest+'/'+m['asset_name']);assert isinstance(mesh,unreal.SkeletalMesh)
 c=unreal.new_object(unreal.SkeletalMeshComponent);c.set_skeletal_mesh_asset(mesh)
 actual=[str(c.get_bone_name(i)) for i in range(c.get_num_bones())]
 data=json.loads(gzip.decompress((src/m['id']/'original-walk-world-samples.json.gz').read_bytes()))
 raw=source_hierarchy(m)
 assert set(raw)==set(data['rest']), f'{m["id"]}: original motion source bone names differ'
 idle_data=json.loads(gzip.decompress((src/m['id']/'original-idle-world-samples.json.gz').read_bytes()));assert set(raw)==set(idle_data['rest'])
 expected={source_to_native(n):source_to_native(p) for n,p in raw.items()}
 # Preserve wrapper as the one intentional extra bone; then compare all 80
 # original joints' exact native names and their full parent relationships.
 assert len(expected)==80 and len(actual)==81 and len(set(actual))==81 and actual[0]=='Rig'
 native={}
 for n in actual:
  p=str(c.get_parent_bone(unreal.Name(n)))
  p=None if p in ('','None','NAME_None') else p
  if n=='Rig':
   assert p is None
  else:native[n]=None if p=='Rig' else p
 assert native==expected, f'{m["id"]}: exact signed hierarchy mismatch; missing={sorted(set(expected)-set(native))}, extra={sorted(set(native)-set(expected))}, parents={[(n,expected[n],native[n]) for n in expected.keys()&native.keys() if expected[n]!=native[n]]}'
 names=set(native)
 h=mesh.get_bounds().box_extent.z*2;assert abs(h-m['height_m']*100)<1
 slotnames={x.get_editor_property('material_interface').get_name() for x in mesh.get_editor_property('materials')}
 assert slotnames=={x['name'] for x in m['material_plan']}
 binds=[]
 for slot in m['material_plan']:
  mat=lib.load_asset(dest+'/'+slot['name']);assert isinstance(mat,unreal.Material)
  texdir=dest+'/Textures'
  item={'material':slot['name'],'base':check_texture(mat,unreal.MaterialProperty.MP_BASE_COLOR,slot['base'],texdir),'normal':check_texture(mat,unreal.MaterialProperty.MP_NORMAL,slot['normal'],texdir),'roughness':check_texture(mat,unreal.MaterialProperty.MP_ROUGHNESS,slot['roughness'],texdir)}
  if slot['alpha_mode']!='OPAQUE':item['alpha']=check_texture(mat,unreal.MaterialProperty.MP_OPACITY_MASK,slot['base'],texdir)
  binds.append(item)
 animation=lib.load_asset(dest+'/Motions/A_'+m['asset_name'][3:]+'_OriginalWalk_InPlace')
 assert isinstance(animation,unreal.AnimSequence) and animation.get_editor_property('skeleton')==mesh.get_editor_property('skeleton')
 length=animation.get_play_length();assert .96<=length<=1.04
 idle=lib.load_asset(dest+'/Motions/A_'+m['asset_name'][3:]+'_OriginalStandingIdle');assert isinstance(idle,unreal.AnimSequence) and idle.get_editor_property('skeleton')==mesh.get_editor_property('skeleton')
 idle_len=idle.get_play_length();assert 3.96<=idle_len<=4.04
 rows.append({'id':m['id'],'passed':True,'height_cm':h,'native_bones':len(actual),'exact_source_bone_names':len(names),'exact_parent_relationships':len(native),'mapped_facial_names':sum(n.startswith('Bip01-') for n in names),'native_name_mapping':'observed mixamorig: prefix removal; literal Bip01 space to hyphen','source_root_name':actual[0],'material_bindings':binds,'duration_sec':length,'same_skeleton':True,'animation':animation.get_path_name(),'idle_animation':idle.get_path_name(),'idle_duration_sec':idle_len})
assert len(rows)==6
result={'passed':True,'models':rows,'note':'Asset read/graph/identity only; visual QA and runtime contact pending'}
(root/'Saved'/'CharacterWave2Verify.json').write_text(json.dumps(result,indent=2,default=str),encoding='utf8')
unreal.log('HQ_WAVE2_VERIFY '+json.dumps(result,default=str))