import pathlib,json,hashlib
base=(pathlib.Path(__file__).resolve().parent.parent/'SourceAssets'/'ExperimentalDeskMotions').resolve()
native=pathlib.Path(__file__).resolve().parent.parent
models={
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
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def read(p):
 try:return json.loads(p.read_text(encoding='utf8'))
 except (OSError,ValueError):return None
prior=read(base/'inventory.json');elifprior=read(native/'SourceAssets'/'SeatedPilot'/'inventory.json')
rows=[]
for id,(folder,stem,animstem) in models.items():
 row={'id':id,'mesh':'/Game/Characters/'+folder+'/SK_'+stem,'clips':{}}
 for kind,suffix,loc,report_name in [('typing','OriginalSeatedTyping',id,'original-seated-roundtrip-report.json'),('idle','OriginalSeatedIdle','SeatedIdle/'+id,'original-seated-idle-roundtrip-report.json')]:
  f=base/loc/(id+'_'+suffix+'.fbx');qa_file=base/loc/report_name;q=read(qa_file)
  passed=bool(q and q.get('passed') and f.is_file() and q.get('target')==id and q.get('fps')==30 and q.get('frames')==121 and q.get('duration_s')==4 and q.get('external_clip_frames')==0 and q.get('roundtrip_proxy_collision_frames')==0 and not any(q.get('roundtrip_visible_furniture_bvh_intersection_max_pairs',{}).values()))
  if kind=='typing':
   expected=elifprior['sha256'] if id=='sophia_formal' else prior['models'][id]['sha256']
   passed=passed and sha(f)==expected if passed else False
   passed=passed and len(q.get('roundtrip_key_peaks',[]))==10 if passed else False
  else:passed=passed and q.get('typing_activity') is False and not q.get('roundtrip_key_peaks') if passed else False
  c={'accepted':passed,'asset':'/Game/Characters/'+folder+'/Motions/A_'+animstem+'_'+suffix,'file':f.relative_to(base).as_posix(),'report':qa_file.relative_to(base).as_posix()}
  if passed:c.update(sha256=sha(f),bytes=f.stat().st_size,report_sha256=sha(qa_file))
  row['clips'][kind]=c
 row['paired']=all(c['accepted'] for c in row['clips'].values());rows.append(row)
r={'schema':1,'source':'original-seated-pairs-v1','imported':False,'pairs_accepted':sum(x['paired'] for x in rows),'total_pairs':10,'geometry_hashes':prior['geometry_hashes'],'models':rows}
(base/'paired-inventory.json').write_text(json.dumps(r,indent=2),encoding='utf8')
print(json.dumps({'pairs_accepted':r['pairs_accepted'],'models':{x['id']:{k:c['accepted'] for k,c in x['clips'].items()} for x in rows}},indent=2))
