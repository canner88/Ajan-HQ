"""Independent QA of original PNGs; no source modifications."""
import hashlib,json,pathlib,runpy
import numpy as np
from PIL import Image
ROOT=pathlib.Path(__file__).resolve().parent
proof=json.loads((ROOT/'surface-proof.json').read_text(encoding='utf-8'))
api=runpy.run_path(str(ROOT/'generate-surfaces.py'),run_name='surface_qa_source')
rows=[]
for surface in proof['surfaces']:
 for m in surface['maps']:
  p=ROOT/m['name'];a=np.asarray(Image.open(p));seam=api['seam_metrics'](a)
  s={'name':m['name'],'hash_ok':hashlib.sha256(p.read_bytes()).hexdigest()==m['sha256'],
     'size_ok':[a.shape[1],a.shape[0]]==m['size_px'],'seam_ok':bool(seam['passed'])}
  if '_NormalDX' in p.name:
   v=(a.astype('float32')/255)*2-1
   s['unit_normal_ok']=bool(np.max(np.abs(np.linalg.norm(v,axis=2)-1))<.015 and np.min(v[:,:,2])>.95)
  if '_Roughness' in p.name:s['roughness_range_ok']=bool(a.min()>=110 and a.max()<=242)
  s['passed']=all(s[k] for k in s if k.endswith('_ok'));rows.append(s)
out={'count':len(rows),'passed':len(rows)==15 and all(r['passed'] for r in rows),'maps':rows}
(ROOT/'surface-independent-verify.json').write_text(json.dumps(out,indent=2),encoding='utf-8')
print('Surface independent map verification',out['passed'],out['count'])
assert out['passed']
