"""READ-ONLY native bone diagnostic. No import, delete, or asset save."""
import pathlib,json,re,struct,hashlib,unreal
root=pathlib.Path(unreal.Paths.project_dir()).resolve()
src=root/'SourceAssets'/'CharacterDiversity'; web=root.parent
inventory=json.loads((src/'inventory.json').read_text(encoding='utf8'))
def current_name(name):return re.sub(r'^mixamorig[:_]?','',str(name),flags=re.I)
def source_hierarchy(m):
 b=(web/'humans'/m['source']).read_bytes();assert hashlib.sha256(b).hexdigest()==m['source_sha256']
 size=struct.unpack_from('<I',b,12)[0]; j=json.loads(b[20:20+size]);nodes=j['nodes']
 skin=set(j['skins'][0]['joints']); parent={kid:i for i,node in enumerate(nodes) for kid in node.get('children',[])}
 out={}
 for i in sorted(skin):
  p=parent.get(i)
  while p is not None and p not in skin:p=parent.get(p)
  name=nodes[i]['name'];assert name not in out
  out[name]=nodes[p]['name'] if p is not None else None
 assert len(out)==80
 sample=json.loads((src/m['id']/'original-walk-world-samples.json').read_text())
 assert set(out)==set(sample['rest'])
 return out
rows=[]
for m in inventory['models']:
 if not m.get('original_walk'):continue
 mesh=unreal.EditorAssetLibrary.load_asset(m['destination']+'/'+m['asset_name'])
 if not isinstance(mesh,unreal.SkeletalMesh):raise RuntimeError('Missing '+m['asset_name'])
 comp=unreal.new_object(unreal.SkeletalMeshComponent);comp.set_skeletal_mesh_asset(mesh)
 names=[str(comp.get_bone_name(i)) for i in range(comp.get_num_bones())]
 actual={}; errors={}
 for name in names:
  try:
   parent=str(comp.get_parent_bone(unreal.Name(name)));actual[name]=None if parent in ('','None','NAME_None') else parent
  except Exception as e:actual[name]=None;errors[name]=str(e)
 expected=source_hierarchy(m)
 actual_norm={current_name(n) for n in actual if n.lower()!='rig'}
 expect_norm={current_name(n) for n in expected}
 rows.append({'id':m['id'],'native_bone_count':len(names),'expected_bone_count':len(expected),
  'actual':actual,'expected':expected,'parent_api_errors':errors,
  'actual_normalized_current':sorted(actual_norm),'expected_normalized_current':sorted(expect_norm),
  'missing_under_current_normalization':sorted(expect_norm-actual_norm),
  'extra_under_current_normalization':sorted(actual_norm-expect_norm),
  'normalized_count_actual':len(actual_norm),'normalized_count_expected':len(expect_norm)})
result={'status':'diagnostic-only, no acceptance waiver, no asset modification','models':rows}
(root/'Saved'/'CharacterDiversityBoneDiagnostic.json').write_text(json.dumps(result,indent=2,ensure_ascii=False),encoding='utf8')
for row in rows:unreal.log('HQ_DIVERSITY_BONES '+json.dumps({k:row[k] for k in ['id','native_bone_count','expected_bone_count','missing_under_current_normalization','extra_under_current_normalization','parent_api_errors']},ensure_ascii=False))