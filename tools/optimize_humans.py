"""Keep the original clothed body, skin, rig and textures. Strip alternate outfits and imported motion clips; create own seated motion in app."""
import copy, io, json, struct, sys
from pathlib import Path
from PIL import Image
def readglb(path):
 b=path.read_bytes();magic,ver,size=struct.unpack_from('<4sII',b,0);assert (magic,ver,size)==(b'glTF',2,len(b));n,kind=struct.unpack_from('<I4s',b,12);assert kind==b'JSON';j=json.loads(b[20:20+n]);m,k=struct.unpack_from('<I4s',b,20+n);assert k==b'BIN\0';return j,b[28+n:28+n+m]
def optimize(src,dst):
 j,old=readglb(src)
 keep={'Body','Hair','Eyes','Shoes','Outfit_original','Skin_original'}
 removed=set()
 for i,node in enumerate(j['nodes']):
  if 'mesh'in node and node.get('name') not in keep:
   removed.add(i);node.pop('mesh');node.pop('skin',None);node.pop('weights',None)
 for n in j['nodes']:
  if 'children'in n:n['children']=[i for i in n['children'] if i not in removed]
 j.pop('animations',None)
 def remap(arr,key,indices):
  ids=sorted(indices);mapping={i:k for k,i in enumerate(ids)};arr[key]=[arr[key][i] for i in ids];return mapping
 meshes=remap(j,'meshes',{n['mesh'] for n in j['nodes'] if 'mesh'in n})
 for n in j['nodes']:
  if 'mesh'in n:n['mesh']=meshes[n['mesh']]
 prims=[p for m in j['meshes'] for p in m['primitives']]
 mats=remap(j,'materials',{p['material'] for p in prims})
 for p in prims:p['material']=mats[p['material']]
 def texture_infos(m):
  for k,v in m.items():
   if isinstance(v,dict):
    if k.endswith('Texture') and 'index'in v:yield v
    else:yield from texture_infos(v)
 ti=[t for m in j['materials'] for t in texture_infos(m)]
 tex=remap(j,'textures',{t['index'] for t in ti})
 for t in ti:t['index']=tex[t['index']]
 sources=[]
 for t in j['textures']:
  if 'source'in t:sources.append((t,'source'))
  for v in t.get('extensions',{}).values():
   if 'source'in v:sources.append((v,'source'))
 imgs=remap(j,'images',{v[k] for v,k in sources})
 for v,k in sources:v[k]=imgs[v[k]]
 accrefs=[]
 for p in prims:
  accrefs += [(p['attributes'],k) for k in p['attributes']]
  if 'indices'in p:accrefs.append((p,'indices'))
  for target in p.get('targets',[]):accrefs += [(target,k) for k in target]
 for skin in j['skins']:
  if 'inverseBindMatrices'in skin:accrefs.append((skin,'inverseBindMatrices'))
 am=remap(j,'accessors',{v[k] for v,k in accrefs})
 for v,k in accrefs:v[k]=am[v[k]]
 viewrefs=[]
 for a in j['accessors']:
  if 'bufferView'in a:viewrefs.append((a,'bufferView'))
  if 'sparse'in a:
   for key in ['indices','values']:viewrefs.append((a['sparse'][key],'bufferView'))
 for im in j['images']:viewrefs.append((im,'bufferView'))
 oldViews=j['bufferViews'];vm=remap(j,'bufferViews',{v[k] for v,k in viewrefs})
 for v,k in viewrefs:v[k]=vm[v[k]]
 imageNames={im['bufferView']:im.get('name','') for im in j['images']}
 packed=bytearray()
 for k,view in enumerate(j['bufferViews']):
  oldIdx=next(i for i,v in vm.items() if v==k);orig=oldViews[oldIdx];blob=old[orig.get('byteOffset',0):orig.get('byteOffset',0)+orig['byteLength']]
  if k in imageNames:
   im=Image.open(io.BytesIO(blob));name=imageNames[k]
   # Full detailed face color, reduced normal/body maps; retain alpha and texture type.
   limit=1536 if 'head_color' in name else 1024
   if max(im.size)>limit:im.thumbnail((limit,limit),Image.Resampling.LANCZOS)
   buf=io.BytesIO();im.save(buf,'WEBP',quality=89 if 'color' in name else 83,method=4);blob=buf.getvalue()
  while len(packed)%4:packed.append(0)
  view['byteOffset']=len(packed);view['byteLength']=len(blob);view['buffer']=0;packed.extend(blob)
 while len(packed)%4:packed.append(0)
 j['buffers']=[{'byteLength':len(packed)}]
 jsonbytes=json.dumps(j,separators=(',',':'),ensure_ascii=False).encode()
 jsonbytes+=b' '*((-len(jsonbytes))%4)
 dst.write_bytes(struct.pack('<4sII',b'glTF',2,12+8+len(jsonbytes)+8+len(packed))+struct.pack('<I4s',len(jsonbytes),b'JSON')+jsonbytes+struct.pack('<I4s',len(packed),b'BIN\0')+packed)
 print(src.name,'->',dst.stat().st_size,'bytes,',len(j['nodes']),'nodes,',len(j['skins']),'skin,',len(j['meshes']),'meshes',len(j['images']),'images')
if __name__=='__main__':
 src=Path(sys.argv[1]);out=Path(sys.argv[2]);out.mkdir(exist_ok=True)
 for f in sorted(src.glob('*.glb')):optimize(f,out/f.name)
