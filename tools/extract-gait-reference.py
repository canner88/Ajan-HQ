"""Reduce CC BY 4.0 WBDS-derived population means; no individual records."""
import csv,json,sys,hashlib
from pathlib import Path
src=Path(sys.argv[1])
rows=list(csv.DictReader(src.open()))
names=['hip_flexion','knee_flexion','ankle_dorsiflexion','pelvic_tilt','pelvic_obliquity','pelvic_rotation','foot_progression']
curves={}
for name in names:
    data=sorted((float(r['percent']),float(r['mean'])) for r in rows if r['variable']==name)
    assert len(data)==101 and all(p==i for i,(p,_) in enumerate(data)),name
    curves[name]=[round(data[i][1],4) for i in range(0,101,2)]
    # Cross-cycle interpolation must have exactly matching endpoints.
    join=round((curves[name][0]+curves[name][-1])/2,4)
    curves[name][0]=curves[name][-1]=join
out={'source':'Fukuchi CA, Fukuchi RK, Duarte M (2018), PeerJ 6:e4640; 24 healthy adult comfortable overground walking means, PhysioGaitNorm adult_reference v2.0.0',
     'sourceDOI':'https://doi.org/10.7717/peerj.4640','datasetDOI':'https://doi.org/10.6084/m9.figshare.5722711',
     'derivative':'https://github.com/x-biosignal/physiogaitnorm/tree/d0515106eb093134aa9afce99a087d0b4b6af86a/inst/extdata',
     'license':'CC-BY-4.0','sourceSha256':hashlib.sha256(src.read_bytes()).hexdigest(),'participants':24,
     'units':'degrees','samplePercent':2,'curves':curves}
Path(sys.argv[2]).write_text(json.dumps(out,indent=2)+'\n')
