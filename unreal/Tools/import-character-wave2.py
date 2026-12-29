"""Opt-in Unreal Editor Python import; never run by the preparation pipeline.
Requires an editor with Python Editor Script Plugin and Editor Scripting Utilities.
Stop before importing if any candidate destination exists or a source hash differs.
"""
import json,pathlib,hashlib,unreal
root=pathlib.Path(unreal.Paths.project_dir()).resolve()
src=root/'SourceAssets'/'CharacterDiversityWave2'
inventory=json.loads((src/'inventory.json').read_text(encoding='utf8'))
models=[m for m in inventory['models'] if m.get('roundtrip_pass')]
assert len(models)==6
lib=unreal.EditorAssetLibrary
tools=unreal.AssetToolsHelpers.get_asset_tools()
materials=unreal.MaterialEditingLibrary
def check(path,sha):
 if not path.is_file() or hashlib.sha256(path.read_bytes()).hexdigest()!=sha:raise RuntimeError('Source absent or changed: '+str(path))
for m in models:
 assert m['destination'].startswith('/Game/Characters/DiversityWave2/') and '/' not in m['asset_name']
 if lib.does_directory_exist(m['destination']):raise RuntimeError('Existing destination: '+m['destination'])
 check(src/m['fbx'],m['fbx_sha256'])
 for name,t in m['decoded_textures'].items():check(src/m['id']/t['file'],t['sha256'])
def task(filename,dest,name):
 t=unreal.AssetImportTask()
 for key,val in {'filename':str(filename),'destination_path':dest,'destination_name':name,'automated':True,'replace_existing':False,'save':True}.items():t.set_editor_property(key,val)
 return t
rows=[]
for m in models:
 dest=m['destination']; t=task(src/m['fbx'],dest,m['asset_name'])
 options=unreal.FbxImportUI()
 for key,val in {'automated_import_should_detect_type':False,'mesh_type_to_import':unreal.FBXImportType.FBXIT_SKELETAL_MESH,'import_as_skeletal':True,'import_mesh':True,'import_animations':False,'import_materials':True,'import_textures':False}.items():options.set_editor_property(key,val)
 data=options.get_editor_property('skeletal_mesh_import_data')
 for key,val in {'import_uniform_scale':1.0,'convert_scene':True,'convert_scene_unit':True,'force_front_x_axis':True}.items():data.set_editor_property(key,val)
 t.set_editor_property('factory',unreal.FbxFactory());t.set_editor_property('options',options);tools.import_asset_tasks([t])
 mesh=lib.load_asset(dest+'/'+m['asset_name'])
 if not isinstance(mesh,unreal.SkeletalMesh):raise RuntimeError('Missing skeletal mesh '+m['asset_name'])
 path=dest+'/Textures'
 tasks=[task(src/m['id']/spec['file'],path,name) for name,spec in sorted(m['decoded_textures'].items())]
 tools.import_asset_tasks(tasks); tex={}
 normals={a['normal'] for a in m['material_plan'] if a['normal']}
 rough={a['roughness'] for a in m['material_plan'] if a['roughness']}
 for name in m['decoded_textures']:
  a=lib.load_asset(path+'/'+name)
  if not isinstance(a,unreal.Texture2D):raise RuntimeError('Missing texture '+name)
  if name in normals:a.set_editor_property('compression_settings',unreal.TextureCompressionSettings.TC_NORMALMAP);a.set_editor_property('srgb',False)
  elif name in rough:a.set_editor_property('compression_settings',unreal.TextureCompressionSettings.TC_MASKS);a.set_editor_property('srgb',False)
  lib.save_loaded_asset(a,only_if_is_dirty=False);tex[name]=a
 bindings=[]
 for slot in m['material_plan']:
  name=slot['name']; mat=lib.load_asset(dest+'/'+name)
  if not isinstance(mat,unreal.Material):raise RuntimeError('Missing material '+name)
  assert slot['base_factor']==[1,1,1,1] and slot['metallic_factor']==0,'Unapproved factors'
  materials.delete_all_material_expressions(mat);mat.set_editor_property('two_sided',True)
  def sample(key,y,sampler=None):
   n=materials.create_material_expression(mat,unreal.MaterialExpressionTextureSample,-500,y);n.set_editor_property('texture',tex[key])
   if sampler is not None:n.set_editor_property('sampler_type',sampler)
   return n
  def bind(n,output,prop):
   if not materials.connect_material_property(n,output,prop):raise RuntimeError('Material connection failed '+name)
  b=sample(slot['base'],-180);bind(b,'RGB',unreal.MaterialProperty.MP_BASE_COLOR)
  if slot['normal']:bind(sample(slot['normal'],200,unreal.MaterialSamplerType.SAMPLERTYPE_NORMAL),'RGB',unreal.MaterialProperty.MP_NORMAL)
  if slot['roughness']:
   assert slot['roughness_factor']==1.0
   bind(sample(slot['roughness'],540,unreal.MaterialSamplerType.SAMPLERTYPE_MASKS),'G',unreal.MaterialProperty.MP_ROUGHNESS)
  else:
   c=materials.create_material_expression(mat,unreal.MaterialExpressionConstant,-350,500);c.set_editor_property('r',float(slot['roughness_factor']));bind(c,'',unreal.MaterialProperty.MP_ROUGHNESS)
  metal=materials.create_material_expression(mat,unreal.MaterialExpressionConstant,-350,680);metal.set_editor_property('r',0.0);bind(metal,'',unreal.MaterialProperty.MP_METALLIC)
  if slot['alpha_mode']!='OPAQUE':
   mat.set_editor_property('blend_mode',unreal.BlendMode.BLEND_MASKED);mat.set_editor_property('opacity_mask_clip_value',0.30);bind(b,'A',unreal.MaterialProperty.MP_OPACITY_MASK)
  lib.save_loaded_asset(mat,only_if_is_dirty=False);bindings.append({'material':mat.get_path_name(),'base':slot['base'],'alpha':'masked-provisional' if slot['alpha_mode']!='OPAQUE' else 'opaque','normal':slot['normal'],'roughness':slot['roughness']})
 c=unreal.new_object(unreal.SkeletalMeshComponent);c.set_skeletal_mesh_asset(mesh)
 bones=c.get_num_bones(); bounds=mesh.get_bounds();height=2*bounds.box_extent.z
 assert bones in (80,81) and abs(height-m['height_m']*100)<1.0 and len(bindings)==len(m["material_plan"]) and len(tex)==len(m["decoded_textures"])
 saved=lib.save_directory(dest,only_if_is_dirty=False,recursive=True)
 assert saved
 rows.append({'id':m['id'],'skeletal_asset':mesh.get_path_name(),'bones':bones,'root':str(c.get_bone_name(0)),'height_cm':height,'textures':len(tex),'bindings':bindings,'saved':saved})
report={'passed':len(rows)==6,'models':rows,'status':'Imported/numerical metadata only; shader/animation and visual QA still pending'}
(root/'Saved'/'CharacterDiversityWave2Import.json').write_text(json.dumps(report,indent=2,default=str),encoding='utf8')
unreal.log('HQ_CHARACTER_WAVE2_IMPORT '+json.dumps(report,default=str))