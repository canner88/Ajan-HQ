"""Independent lossless pixel acceptance; uses audited GLB, masks, and files only."""
from pathlib import Path
import json,hashlib,runpy
from PIL import Image
import numpy as np
ROOT=Path(__file__).resolve().parent
a=runpy.run_path(str(ROOT/'scan-wardrobe.py'),run_name='wardrobe_audit')
report=json.loads((ROOT/'wardrobe-variants-report.json').read_text(encoding='utf-8'))
verified=[]
for r in report['variants']:
 if not r.get('passed'):continue
 path=a['SRC']/(r['id']+'.glb')
 img,garment,protected,safe,metadata=a['masks'](path)
 original=np.asarray(img)
 output=np.asarray(Image.open(ROOT/r['texture']).convert('RGBA'))
 diff=np.any(original!=output,axis=2)
 stored=np.asarray(Image.open(ROOT/r['changed_mask']).convert('L'))>0
 status=dict(id=r['id'],variant=r['variant'],actual_changed=int(diff.sum()),
   mask_exact=bool(np.array_equal(diff,stored)),unchanged_shared_uv=bool(not np.any(diff&protected)),
   unchanged_non_garment=bool(not np.any(diff&~garment)),unchanged_guard_band=bool(not np.any(diff&~safe)),
   alpha_exact=bool(np.array_equal(original[:,:,3],output[:,:,3])),
   source_sha_match=bool(hashlib.sha256(path.read_bytes()).hexdigest()==r['source_sha256']),
   output_sha_match=bool(hashlib.sha256((ROOT/r['texture']).read_bytes()).hexdigest()==r['output_sha256']))
 status['passed']=all(v for k,v in status.items() if isinstance(v,bool)) and status['actual_changed']==r['changed_px']
 verified.append(status)
result={'passed':len(verified)==12 and all(r['passed'] for r in verified),'count':len(verified),'checks':verified,
        'note':'Independent source/output comparison and UV/mask checksum. Semantic guard proof retained in generator report. In-engine visual/mipmap QA not performed.'}
(ROOT/'wardrobe-pixel-verify.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
print('Wardrobe independent pixel verification:',result['passed'],len(verified))
assert result['passed']
