"""Read-only source GLB UV audit; no source files or rig data are modified."""
import json,struct,hashlib,io,pathlib,sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
import os
SRC=(pathlib.Path(os.environ['HQ_PUBLIC_WEB_ROOT']) if os.environ.get('HQ_PUBLIC_WEB_ROOT') else pathlib.Path(__file__).resolve().parent.parents[2])/'humans'
OUT=pathlib.Path(__file__).resolve().parent
FILES=['aisha_formal','andre_casual','arjun_smart','daniel_formal','emma_casual','kenji_formal','leo_smart','mei_casual','olivia_smart','sophia_formal']
CT={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}
DIMS={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
def load(path):
 b=path.read_bytes()
 assert b[:4]==b'glTF' and struct.unpack_from('<I',b,4)[0]==2
 n=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+n])
 assert b[24+n:28+n]==b'BIN\0'
 return b,j,memoryview(b)[28+n:]
def attr(j,bin,i):
 a=j['accessors'][i];v=j['bufferViews'][a['bufferView']]
 assert 'sparse' not in a
 dt=np.dtype(CT[a['componentType']]);d=DIMS[a['type']];count=a['count']
 offset=v.get('byteOffset',0)+a.get('byteOffset',0)
 s=v.get('byteStride',dt.itemsize*d)
 x=np.ndarray((count,d),dtype=dt,buffer=bin,offset=offset,strides=(s,dt.itemsize))
 return x.copy()
def bct(j,material):
 tex=j['materials'][material].get('pbrMetallicRoughness',{}).get('baseColorTexture')
 if not tex:return None
 assert not tex.get('extensions'), 'Texture transform unsupported; leave unchanged'
 assert tex.get('texCoord',0)==0,'Non-default UV set unsupported'
 t=j['textures'][tex['index']]
 return t.get('source',t.get('extensions',{}).get('EXT_texture_webp',{}).get('source'))
def raster_uv(j,bin,pr,w,h):
 assert pr.get('mode',4)==4
 uv=attr(j,bin,pr['attributes']['TEXCOORD_0'])
 assert np.isfinite(uv).all()
 # Reject significant wraps, since wrapping would need extra raster coverage.
 assert min(float(uv.min()),0)>=-.001 and max(float(uv.max()),1)<=1.001,'Wrapped UV unsupported'
 uv=np.clip(uv,0,1)
 ii=attr(j,bin,pr['indices']).astype('int64').reshape(-1,3)
 image=Image.new('L',(w,h),0);d=ImageDraw.Draw(image)
 xy=uv*np.array([w-1,h-1])
 for t in ii:d.polygon([tuple(p) for p in xy[t]],fill=255)
 return image
def masks(path):
 data,j,b=load(path)
 outfit=[n for n in j['nodes'] if n.get('name')=='Outfit_original' and 'mesh' in n]
 assert len(outfit)==1,'Outfit mesh not unique'
 O=outfit[0]['mesh'];mesh=j['meshes'][O];images=set(bct(j,p['material']) for p in mesh['primitives'])
 assert len(images)==1 and None not in images,'Multiple garment atlases unsupported'
 I=images.pop();im=j['images'][I];v=j['bufferViews'][im['bufferView']]
 image=Image.open(io.BytesIO(b[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']])).convert('RGBA')
 w,h=image.size
 g=Image.new('L',(w,h),0);p=Image.new('L',(w,h),0)
 protect=[]
 for n in j['nodes']:
  if 'mesh' not in n:continue
  for pr in j['meshes'][n['mesh']]['primitives']:
   if bct(j,pr['material'])!=I:continue
   m=raster_uv(j,b,pr,w,h)
   if n['mesh']==O:
    g=Image.fromarray(np.maximum(np.asarray(g),np.asarray(m)))
   else:
    p=Image.fromarray(np.maximum(np.asarray(p),np.asarray(m)))
    protect.append(n.get('name'))
 ga=np.asarray(g)>0;pa=np.asarray(p)>0
 # Erode garment boundary and expand excluded atlas consumers by 6 px
 # (native atlas). Guard shared UV seams/mips; no non-garment texel edited.
 # Use six pixels on all atlases (same max native resolution here).
 safe=(np.asarray(g.filter(ImageFilter.MinFilter(5)))>0)&~(np.asarray(p.filter(ImageFilter.MaxFilter(13)))>0)
 aa=np.asarray(image)
 safe &= aa[:,:,3]>250
 return image,ga,pa,safe,{'source_sha256':hashlib.sha256(data).hexdigest(),'atlas_name':im.get('name'),'material':j['materials'][mesh['primitives'][0]['material']].get('name'),
     'image_index':I,'size':[w,h],'garment_px':int(ga.sum()),'protected_px':int(pa.sum()),'overlap_px':int((ga&pa).sum()),'safe_px':int(safe.sum()),'protected_nodes':sorted(set(protect)),'skin_protection_px':6}

def audit():
 rows=[];cards=[];W,H=230,230
 for name in FILES:
  try:
   img,ga,pa,safe,row=masks(SRC/(name+'.glb'));row['id']=name
   a=np.asarray(img).copy()
   # Green = permitted garment UV pixels; magenta = excluded overlapping or
   # shared atlas consumers. This overlay is evidence only, never an output.
   a[:,:,:3][safe]=(a[:,:,:3][safe]*.4+np.array([30,200,100])*.6).astype('uint8')
   a[:,:,:3][pa]=(a[:,:,:3][pa]*.35+np.array([215,30,155])*.65).astype('uint8')
   tile=Image.new('RGB',(W*2,H+25),'#20242d')
   tile.paste(img.convert('RGB').resize((W,H)),(0,25));tile.paste(Image.fromarray(a).convert('RGB').resize((W,H)),(W,25))
   d=ImageDraw.Draw(tile);d.text((5,6),f'{name}  safe {row["safe_px"]/max(row["garment_px"],1):.0%}',fill='white')
   cards.append(tile);rows.append(row);print(name,row)
  except Exception as err:rows.append({'id':name,'excluded':str(err)});print('EXCLUDE',name,err)
 sheet=Image.new('RGB',(W*4,(H+25)*5),'#11141a')
 for i,t in enumerate(cards):sheet.paste(t,((i%2)*W*2,(i//2)*(H+25)))
 sheet.save(OUT/'UV-audit-contact-sheet.jpg',quality=88)
 (OUT/'UV-audit.json').write_text(json.dumps(rows,indent=2),encoding='utf-8')
if __name__=='__main__':audit()
