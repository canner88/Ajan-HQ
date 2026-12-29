import json,hashlib,pathlib
root=(pathlib.Path(__file__).resolve().parent.parent/'SourceAssets'/'ExperimentalDeskMotions')
native=pathlib.Path(__file__).resolve().parent.parent
ids=['aisha_formal','andre_casual','arjun_smart','daniel_formal','emma_casual','kenji_formal','leo_smart','mei_casual','olivia_smart']
hashfile=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def read(p):
 try:return json.loads(p.read_text(encoding='utf8'))
 except (OSError,ValueError):return None
rows={}
for id in ids:
 p=root/id;s=read(p/'source-calibration-report.json');q=read(p/'original-seated-roundtrip-report.json');file=p/(id+'_OriginalSeatedTyping.fbx')
 valid=bool(s and s.get('passed') and q and q.get('passed') and file.is_file() and q.get('external_clip_frames')==0 and q.get('frames')==121 and q.get('fps')==30 and q.get('duration_s')==4 and q.get('roundtrip_proxy_collision_frames')==0 and not any(q.get('roundtrip_visible_furniture_bvh_intersection_max_pairs',{}).values()))
 rows[id]={'source_pass':bool(s and s.get('passed')),'fbx_pass':bool(q and q.get('passed')),'accepted_for_native_import_candidate':valid,'source_report':id+'/source-calibration-report.json' if s else None,'fbx_report':id+'/original-seated-roundtrip-report.json' if q else None}
 if valid:
  rows[id].update(file=id+'/'+file.name,sha256=hashfile(file),bytes=file.stat().st_size,calibration=s['config'],tap_amplitudes=s['tapAmplitudes'],qa=q)
 elif s and not s.get('passed'):
  rows[id]['reason']=s.get('reason','Source calibration failed')
 elif q:
  rows[id]['reason']='FBX roundtrip geometry/contact verification failed';rows[id]['qa']=q
 else:rows[id]['reason']='Pending or source/export failed without a completed report; inspect local run log'
geometry=native/'SourceAssets'/'OfficeFurniture-v1'
summary={'schema':1,'source':'original-generalized-seated-ik-v1','native_runtime_imported':False,'original_clips_external_frames':0,'accepted':sum(x['accepted_for_native_import_candidate'] for x in rows.values()),'total':len(ids),'geometry_hashes':{'HQOfficeScene.cpp':hashfile(native/'Source'/'AjanHQ'/'HQOfficeScene.cpp'),'SM_HQ_ErgoChair.fbx':hashfile(geometry/'SM_HQ_ErgoChair.fbx'),'SM_HQ_Desk.fbx':hashfile(geometry/'SM_HQ_Desk.fbx')},'models':rows}
(root/'inventory.json').write_text(json.dumps(summary,indent=2),encoding='utf8')
print(json.dumps({'accepted':summary['accepted'],'models':{k:{'source':v['source_pass'],'fbx':v['fbx_pass'],'accepted':v['accepted_for_native_import_candidate'],'reason':v.get('reason')} for k,v in rows.items()}},indent=2))
