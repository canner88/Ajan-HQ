"""Conservative original office wardrobe recolors; exact atlas pixel safeguards."""
import json,hashlib,pathlib,runpy
import numpy as np
from PIL import Image,ImageDraw,ImageFilter
ROOT=pathlib.Path(__file__).resolve().parent
audit=runpy.run_path(str(ROOT/'scan-wardrobe.py'),run_name='wardrobe_audit')
SRC=audit['SRC']; masks=audit['masks']; FILES=audit['FILES']
# Palette variant names are descriptive, not claims of new human geometry.
VARIANTS=[
 ('aisha_formal','midnight_navy',(43,58,80),'dark_neutral'),
 ('andre_casual','muted_olive_denim',(76,82,72),'denim'),
 ('arjun_smart','soft_blue_shirt',(175,199,211),'white'),
 ('daniel_formal','blue_black_suit',(47,60,72),'dark_neutral'),
 ('emma_casual','sage_shirt',(109,137,121),'pink'),
 ('kenji_formal','warm_graphite_suit',(59,55,50),'dark_neutral'),
 ('leo_smart','olive_grey_jacket',(68,79,66),'neutral_jacket'),
 ('mei_casual','dusty_teal_top',(74,113,116),'purple'),
 ('olivia_smart','muted_plum_blouse',(105,83,105),'blue'),
 ('sophia_formal','slate_navy_suit',(51,66,86),'dark_neutral'),
 ('sophia_formal','warm_charcoal_suit',(73,65,55),'dark_neutral'),
 ('sophia_formal','deep_olive_suit',(48,65,61),'dark_neutral'),
]
# Conservative manually reviewed exclusions of exposed neckline and arm/torso
# islands that may be painted onto Outfit_original rather than Skin_original.
# Rectangles normalized to the original 1024px source atlas; intentionally
# include excess non-skin fabric where the anatomical boundary is uncertain.
PROTECT={
 'aisha_formal':[(0,0,.25,.27),(.75,0,1,.27)],
 'andre_casual':[(0,.83,.24,1),(.76,.83,1,1)],
 'arjun_smart':[(0,.78,.25,1),(.75,.78,1,1)],
 'daniel_formal':[(0,.82,.24,1),(.76,.82,1,1),(.42,.43,.58,.68)],
 'emma_casual':[(0,0,.23,.26),(.77,0,1,.26),(0,.16,.31,.56),(.69,.16,1,.56),(.41,.32,.59,.63)],
 'kenji_formal':[(0,.82,.24,1),(.76,.82,1,1),(.41,.44,.59,.68)],
 'leo_smart':[(0,.82,.24,1),(.76,.82,1,1),(.37,.40,.63,.92)],
 'mei_casual':[(0,0,.25,.28),(.75,0,1,.28),(0,.245,1,.665)],
 'olivia_smart':[(0,0,.25,.26),(.75,0,1,.26),(0,.60,.31,.97),(.69,.60,1,.97),(.41,.32,.59,.59)],
 'sophia_formal':[(0,0,.25,.29),(.75,0,1,.29),(.40,.43,.60,.74)],
}

def make_semantic_guard(name,a,kind,color):
 h,w=a.shape[:2];guard=np.zeros((h,w),bool)
 f=a[:,:,:3].astype(np.float32)/255;R,G,B=f.transpose(2,0,1)
 # Skin-like warm hue, including shaded pixels. Very broad on purpose:
 # may preserve warm fabric, but cannot repaint uncertain exposed skin.
 chroma=((R-G)>.012)&((G-B)>.009)&((R-B)>.029)
 chroma=np.asarray(Image.fromarray(chroma.astype('uint8')*255).filter(ImageFilter.MaxFilter(5)))>0
 # Larger warm-neighborhood guard at exposed necklines: preserves shaded
 # skin bordering the tan island with an irregular organic boundary,
 # rather than leaving a rectangular old-color patch across lapels.
 neck=np.asarray(Image.fromarray(chroma.astype('uint8')*255).filter(ImageFilter.MaxFilter(25)))>0
 for i,(x1,y1,x2,y2) in enumerate(PROTECT[name]):
  region=np.zeros((h,w),bool);region[round(y1*h):round(y2*h),round(x1*w):round(x2*w)]=True
  if i<2:
   # All hand/corner guards unconditional.
   guard |= region
  elif kind in ('pink','purple','blue'):
   # In manually identified mixed arm/neck islands relax the broad rectangle
   # ONLY for clearly non-skin textile hues. All warm pixels and uncertain
   # colors remain protected; an uninterrupted garment avoids patchwork.
   if kind=='pink':strong=(R>G+.06)&(B>=G-.006)&(R>B+.02)
   elif kind=='purple':strong=(B>G+.035)&(R>G+.075)
   else:strong=(B>R+.04)&(B>G+.022)
   guard |= region&~(strong&color&~chroma)
  else:
   guard |= region&neck
 return guard|chroma,guard,chroma

def select(a,kind):
 f=a[:,:,:3].astype(np.float32)/255;R,G,B=f.transpose(2,0,1)
 hi=f.max(2);lo=f.min(2);sat=(hi-lo)/(hi+.00001);ch=hi-lo
 L=(R*.2126+G*.7152+B*.0722)
 if kind=='dark_neutral':m=(L>.045)&(L<.47)&(ch<.080)&(sat<.36)
 elif kind=='denim':m=(L>.11)&(L<.66)&(B>R+.018)&(B>G-.025)&(sat>.07)&(sat<.66)
 elif kind=='white':m=(L>.57)&(sat<.24)&(ch<.15)
 elif kind=='pink':m=(L>.15)&(L<.83)&(R>G+.055)&(R>B+.018)&(B>=G*.9)&(sat>.17)
 elif kind=='neutral_jacket':m=(L>.115)&(L<.50)&(ch<.085)&(sat<.30)&((B-R)<.055)
 elif kind=='purple':m=(L>.10)&(L<.72)&(B>G+.029)&(R>G+.05)&(B>=R*.62)&(sat>.20)
 elif kind=='blue':m=(L>.09)&(L<.67)&(B>R+.031)&(B>G+.016)&(sat>.12)
 else:raise ValueError(kind)
 return m,L

def variant(base,slug,target,kind):
 src=SRC/(base+'.glb');img,g,p,safe,meta=masks(src);a=np.asarray(img).copy()
 color,L=select(a,kind)
 semantic,roi,chroma=make_semantic_guard(base,a,kind,color)
 allowed=safe&~semantic&color
 if allowed.sum()<.035*g.sum():return None,dict(id=base,variant=slug,excluded='Insufficient unambiguous garment color area',candidate_px=int(allowed.sum()),**meta)
 m=float(np.median(L[allowed]));T=np.asarray(target,dtype=np.float32)
 # Transfer target palette at the median selected textile luminance while
 # preserving original weave/wrinkles/shadows, subdued rather than saturated.
 scale=np.clip((L+.018)/(m+.018),.28,2.15)**.90
 candidate=np.clip(scale[:,:,None]*T[None,None,:],0,250)
 # Soft transitions within the allowed color/UV region only. Explicit
 # clipping protects adjacent skin and texture-island filtering margins.
 soften=np.asarray(Image.fromarray(allowed.astype('uint8')*255).filter(ImageFilter.GaussianBlur(2.0)),dtype=np.float32)/255
 amount=(soften*allowed*.92)[:,:,None]
 out=a.copy();out[:,:,:3]=np.round(a[:,:,:3]*(1-amount)+candidate*amount).clip(0,255).astype('uint8')
 changed=np.any(out!=a,axis=2)
 assert changed.any()
 assert not np.any(changed&~allowed)
 assert not np.any(changed&p)
 assert not np.any(changed&~g)
 assert not np.any(changed&semantic)
 assert np.array_equal(out[:,:,3],a[:,:,3])
 tag=base+'__'+slug
 path=ROOT/(tag+'.png');maskpath=ROOT/(tag+'__changed_mask.png')
 Image.fromarray(out).save(path,optimize=True)
 Image.fromarray(changed.astype('uint8')*255).convert('1').save(maskpath,optimize=True)
 reopened=np.asarray(Image.open(path).convert('RGBA'))
 assert np.array_equal(out,reopened)
 assert np.array_equal(reopened[~changed],a[~changed])
 assert hashlib.sha256(src.read_bytes()).hexdigest()==meta['source_sha256']
 delta=np.abs(out[:,:,:3].astype('int16')-a[:,:,:3].astype('int16'))[changed]
 result=dict(id=base,variant=slug,target_rgb=list(target),selection=kind,texture=path.name,changed_mask=maskpath.name,
             output_sha256=hashlib.sha256(path.read_bytes()).hexdigest(),changed_px=int(changed.sum()),
             percent_garment_changed=round(float(changed.sum()/g.sum()*100),2),
             changed_outside_garment_px=int((changed&~g).sum()),changed_protected_uv_px=int((changed&p).sum()),
             changed_semantic_guard_px=int((changed&semantic).sum()),semantic_guard_px=int(semantic.sum()),
             explicit_roi_guard_px=int(roi.sum()),skin_chroma_guard_px=int(chroma.sum()),
             mean_abs_rgb_delta=round(float(delta.mean()),2),alpha_exact=True,lossless_reopen_exact=True,source_unchanged=True,
             preserved_other_maps=True,passed=True,**meta)
 return (img,Image.fromarray(out)),result

rows=[];cards=[];W,H=230,230
for item in VARIANTS:
 images,row=variant(*item);rows.append(row)
 print(row['id'],row['variant'],row.get('percent_garment_changed'),row.get('mean_abs_rgb_delta'),row.get('excluded','PASS'))
 if images:
  before,after=images;tile=Image.new('RGB',(W*2,H+34),'#20242d')
  tile.paste(before.convert('RGB').resize((W,H)),(0,34));tile.paste(after.convert('RGB').resize((W,H)),(W,34))
  draw=ImageDraw.Draw(tile);draw.text((5,4),row['id']+' / '+row['variant'],fill='white')
  draw.text((5,18),f'Original | variant ({row["percent_garment_changed"]}% garment pixels)',fill='#aebed0')
  cards.append(tile)
sheet=Image.new('RGB',(W*4,(H+34)*((len(cards)+1)//2)),'#11141a')
for i,t in enumerate(cards):sheet.paste(t,((i%2)*W*2,(i//2)*(H+34)))
sheet.save(ROOT/'Wardrobe-variants-contact-sheet.jpg',quality=90)
result={'license':'MIT source models (Microsoft 2020, Avatar Studio 2026), original local recolors',
        'source_project':'https://github.com/memoriesrohit/avatar-studio','source_commit':'2fd9ec82fbe1613d40ae38aadcca3f410725f740',
        'count':sum(bool(r.get('passed')) for r in rows),'variants':rows,
        'claim':'Texture-only wardrobe differentiation, not new people, body shapes, faces or rigs. Pixel evidence verifies UV protection, manual semantic exclusions, unchanged outside masks and source files; final native mipmap/render visual QA required.'}
(ROOT/'wardrobe-variants-report.json').write_text(json.dumps(result,indent=2),encoding='utf-8')

