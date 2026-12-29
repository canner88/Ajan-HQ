"""Inventory the ten licensed local GLBs; decode originals for clean native pilots.
No external assets, providers or Unreal process are invoked.
Usage: python Tools/prepare-character-diversity.py PATH_TO_AJAN_HQ_V16
"""
from pathlib import Path
import json, hashlib, struct, io, sys, re
from PIL import Image
hq=Path(__file__).resolve().parent.parent
web=Path(sys.argv[1]).resolve()
dst=hq/'SourceAssets'/'CharacterDiversityWave2'
manifest=json.loads((web/'docs'/'HUMANS-MANIFEST.json').read_text(encoding='utf-8'))
assert len(manifest['models'])==10
pilots={'andre_casual':'AndreCasual','arjun_smart':'ArjunSmart','emma_casual':'EmmaCasual','leo_smart':'LeoSmart','mei_casual':'MeiCasual','olivia_smart':'OliviaSmart'}
def digest(b):return hashlib.sha256(b).hexdigest()
def glb(p):
 b=p.read_bytes(); assert len(b)<25*1024*1024 and b[:4]==b'glTF'
 v,total,n,t=struct.unpack_from('<IIII',b,4);assert v==2 and total==len(b) and t==0x4e4f534a
 j=json.loads(b[20:20+n]); q=20+n; size,typ=struct.unpack_from('<II',b,q); assert typ==0x004e4942
 assert all(not x.get('uri') for x in j['images']+j['buffers'])
 return b,j,b[q+8:q+8+size]
def native_texture_name(name):
 # Two local source images retain their historic .tga suffix. Preserve the
 # source identity and use a unique legal Unreal asset name; do not coalesce.
 name=name[:-4]+'_tga' if name.endswith('.tga') else name
 assert re.fullmatch('[A-Za-z0-9_]+',name)
 return name
def texname(j,ref):
 if not ref:return None
 tex=j['textures'][ref['index']]
 ix=tex.get('source',tex.get('extensions',{}).get('EXT_texture_webp',{}).get('source'))
 assert isinstance(ix,int) and 0<=ix<len(j['images'])
 return native_texture_name(j['images'][ix]['name'])
inventory=[]
for e in manifest['models']:
 p=web/'humans'/e['file'];
 if p.stem not in pilots:continue
 b,j,payload=glb(p); assert digest(b)==e['sha256'] and len(b)==e['bytes']
 assert len(j['skins'])==1 and len(j['skins'][0]['joints'])==e['joints']==80
 assert len(j['images'])==e['textures']
 item={'id':p.stem,'source':e['file'],'source_sha256':e['sha256'],'upstream_sha256':e['source_sha256'],'source_commit':manifest['source_commit'],'license':manifest['license'],'triangles':e['triangles'],'joints':80,'textures':e['textures'],'status':'locally verified GLB - native conversion pending'}
 if p.stem in pilots:
  folder=dst/p.stem
  report=json.loads((folder/'report.json').read_text());assert report['passed'] and report['source_sha256']==e['sha256']
  o=report['original']; r=report['fbx_roundtrip']
  assert o['armatures']==1 and o['bones']==[80] and o['root_bones']==[1] and o['skinned_meshes']==o['meshes']==sum('skin' in node and 'mesh' in node for node in j['nodes']) and o['triangles']==e['triangles'] and 1.4<o['bounds_m'][2]<2.1
  assert report['excluded_helpers']==['Icosphere'] and max(abs(a-b) for a,b in zip(o['bounds_m'],r['bounds_m']))<=0.01
  materials=[]
  for m in j['materials']:
   pb=m.get('pbrMetallicRoughness',{})
   materials.append({'name':m['name'],'base':texname(j,pb.get('baseColorTexture')),'normal':texname(j,m.get('normalTexture')),'roughness':texname(j,pb.get('metallicRoughnessTexture')),'alpha_mode':m.get('alphaMode','OPAQUE'),'base_factor':pb.get('baseColorFactor',[1,1,1,1]),'roughness_factor':pb.get('roughnessFactor',1),'metallic_factor':pb.get('metallicFactor',1)})
  names=[native_texture_name(im['name']) for im in j['images']]; assert len(names)==len(set(names))
  td=folder/'Textures';td.mkdir(exist_ok=True); decoded={}
  for im in j['images']:
   name=native_texture_name(im['name'])
   view=j['bufferViews'][im['bufferView']];assert view.get('buffer',0)==0
   start=view.get('byteOffset',0);raw=payload[start:start+view['byteLength']]; assert len(raw)==view['byteLength']
   with Image.open(io.BytesIO(raw)) as src:
    mode='RGBA' if any(m['base']==name and m['alpha_mode']!='OPAQUE' for m in materials) else 'RGB'
    assert 0<src.width<=4096 and 0<src.height<=4096
    png=io.BytesIO(); src.convert(mode).save(png,format='PNG',optimize=True); data=png.getvalue(); output=td/(name+'.png')
    if output.exists(): assert output.read_bytes()==data, 'Existing texture differs; stop'
    else: output.write_bytes(data)
    decoded[name]={'original_image_name':im['name'],'file':'Textures/'+output.name,'mode':mode,'dimensions':[src.width,src.height],'source_sha256':digest(raw),'sha256':digest(data)}
  for mat in materials:
   assert re.fullmatch('[A-Za-z0-9_]+',mat['name']) and mat['base'] in decoded and (mat['normal'] is None or mat['normal'] in decoded) and (mat['roughness'] is None or mat['roughness'] in decoded)
  item.update(status='clean Blender FBX roundtrip verified; Unreal import and visual acceptance pending',asset_name='SK_'+pilots[p.stem],destination='/Game/Characters/DiversityWave2/'+pilots[p.stem],fbx=p.stem+'/character.fbx',fbx_sha256=digest((folder/'character.fbx').read_bytes()),height_m=o['bounds_m'][2],bounds_m=o['bounds_m'],skinned_meshes=o['skinned_meshes'],armatures=o['armatures'],bone_count=o['bones'][0],material_plan=materials,decoded_textures=decoded,roundtrip_pass=True)
  gait_report=folder/'original-walk-roundtrip-report.json'
  if gait_report.exists():
   gait=json.loads(gait_report.read_text(encoding='utf8')); assert gait['passed'] and gait['external_clip_frames']==0
   gait_file=folder/(p.stem+'_OriginalWalk_InPlace.fbx'); assert gait['bones']==80 and gait['frames']==61 and gait_file.is_file()
   item['original_walk']={'source':'original-analytic-ik-v1','file':str(gait_file.relative_to(dst)).replace(chr(92),'/'),'sha256':digest(gait_file.read_bytes()),'report':str(gait_report.relative_to(dst)).replace(chr(92),'/'),'cycle_m':gait['cycle_m'],'fps':gait['fps'],'frame_count':gait['frames'],'max_ankle_drift_m':max(gait['roundtrip_planted_ankle_drift_m']),'max_pose_error_m':gait['roundtrip_pose_error_m'],'floor_m':gait['roundtrip_floor_m'],'external_clip_frames':0,'roundtrip_pass':True,'unreal_imported':False}
  idle_report=folder/'original-idle-roundtrip-report.json'
  if idle_report.exists():
   idle=json.loads(idle_report.read_text(encoding='utf8'))
   if idle['passed']:
    idle_file=folder/(p.stem+'_OriginalStandingIdle.fbx');assert idle['bones']==80 and idle['frames']==121 and idle['external_clip_frames']==0 and idle_file.is_file()
    item['original_idle']={'source':'original-standing-analytic-ik-v1','file':str(idle_file.relative_to(dst)).replace(chr(92),'/'),'sha256':digest(idle_file.read_bytes()),'report':str(idle_report.relative_to(dst)).replace(chr(92),'/'),'duration_s':idle['duration_s'],'fps':idle['fps'],'frame_count':idle['frames'],'max_ankle_drift_m':max(idle['roundtrip_ankle_drift_m']),'max_pose_error_m':idle['roundtrip_pose_error_m'],'floor_m':idle['roundtrip_floor_m'],'external_clip_frames':0,'roundtrip_pass':True,'unreal_imported':False}
 inventory.append(item)
out={'schema':'hq.character-diversity-wave2/1','rights':{'source':manifest['source'],'commit':manifest['source_commit'],'license':manifest['license'],'notices':['AVATAR-STUDIO-LICENSE.txt','ROCKETBOX-NOTICES.md']},'local_glbs_verified':len(inventory),'clean_native_candidates':len(pilots),'original_idle_candidates':sum(bool(m.get('original_idle')) for m in inventory),'original_walk_candidates':sum(bool(m.get('original_walk')) for m in inventory),'unreal_imported':0,'visual_acceptance':False,'models':inventory}
(dst/'inventory.json').write_text(json.dumps(out,indent=2,ensure_ascii=False),encoding='utf8')
print(json.dumps({'verified':len(inventory),'pilots':[{'id':r['id'],'height_m':r['height_m'],'triangles':r['triangles'],'bones':r['bone_count'],'textures':len(r['decoded_textures']),'materials':len(r['material_plan'])} for r in inventory if r.get('roundtrip_pass')]},indent=2))