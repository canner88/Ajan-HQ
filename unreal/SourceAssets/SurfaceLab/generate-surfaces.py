"""Original tileable office surfaces. All image pixels generated locally, no input images."""
import pathlib,json,hashlib
import numpy as np
from PIL import Image,ImageDraw
ROOT=pathlib.Path(__file__).resolve().parent
N=1024; M=512

def noise(gx,gy,seed,n=N):
    """Periodic smooth value noise, independent from sampled textures."""
    rng=np.random.default_rng(seed);field=rng.uniform(-1,1,(gy,gx)).astype('float32')
    x=np.arange(n,dtype='float32')*gx/n;y=np.arange(n,dtype='float32')*gy/n
    i=np.floor(x).astype('int32');j=np.floor(y).astype('int32')
    fx=x-i;fy=y-j;fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy)
    a=field[j[:,None]%gy,i[None,:]%gx];b=field[j[:,None]%gy,(i[None,:]+1)%gx]
    c=field[(j[:,None]+1)%gy,i[None,:]%gx];d=field[(j[:,None]+1)%gy,(i[None,:]+1)%gx]
    return ((a*(1-fx)+b*fx)*(1-fy[:,None])+(c*(1-fx)+d*fx)*fy[:,None]).astype('float32')

def rgb(mean,shade,chroma=None):
    a=np.asarray(mean,dtype='float32')[None,None,:]+shade[:,:,None]
    if chroma is not None:a=a+chroma
    return np.round(np.clip(a,0,255)).astype('uint8')

def stone(kind):
    if kind=='Porcelain':
        coarse=noise(4,4,1101);medium=noise(12,11,1102);fine=noise(48,42,1103);grain=noise(160,141,1104)
        # Homogeneous matte porcelain; very low contrast with mineral wisps.
        shade=coarse*5.5+medium*3.2+fine*1.25+grain*.75
        tint=np.stack([medium*.5,coarse*.28,-medium*.24],axis=2)
        albedo=rgb([127,130,131],shade,tint)
        rough=np.clip(.77+coarse*.025+fine*.017+grain*.008,.71,.84)
        height=coarse*.00030+medium*.00016+fine*.000045+grain*.000016
        size=(.90,.90);desc='Warm gray rectified porcelain, muted matte mineral clouding, grout remains modeled separately.'
    else:
        coarse=noise(3,5,2101);medium=noise(13,9,2102);fine=noise(55,49,2103);pore=noise(150,120,2104)
        pits=np.maximum(pore-.62,0)**2
        shade=coarse*7.8+medium*4.3+fine*1.35-pits*7.0
        tint=np.stack([medium*.8,coarse*.32,-medium*.35],axis=2)
        albedo=rgb([113,115,114],shade,tint)
        rough=np.clip(.86+coarse*.03+fine*.02+pits*.032,.79,.94)
        height=coarse*.0006+medium*.00027+fine*.00009-pits*.00012
        size=(1.20,1.20);desc='Subtle greige concrete/plaster, fine pore texture and broad low-contrast tonal variation.'
    return albedo,rough,height,size,desc

def wood(kind):
    x=np.arange(N,dtype='float32')[None,:]/N;y=np.arange(N,dtype='float32')[:,None]/N
    walnut=kind=='Walnut'
    seed=3100 if walnut else 4100
    slow=noise(4,2,seed+1);long=noise(14,3,seed+2);micro=noise(80,6,seed+3);natural=noise(7,3,seed+4)
    # Periodic wavy growth-ring phase. Integer ring frequencies guarantee
    # seamless wrapping; anisotropic noise reproduces longitudinal veneer grain.
    warp=.35*slow+.11*noise(7,2,seed+5)+.12*np.sin(2*np.pi*y*2)
    phase=2*np.pi*(x*17+warp)
    early=np.sin(phase);late=np.maximum(0,np.sin(phase+.75)-.72)**2/.28**2
    fiber=np.sin(2*np.pi*(x*75+warp*1.9+long*.08))
    pores=np.maximum(0,noise(106,18,seed+6)-.59)**2/.41**2
    if walnut:
        # Dark warm walnut, visible but not zebra-like. Brightest pores muted.
        shade=long*7.3+slow*4.0+early*3.0-late*5.6+fiber*1.15+micro*1.3-pores*3.9
        base=np.asarray([88,62,45],dtype='float32')
        rough=np.clip(.56+long*.025+micro*.014+late*.025,.49,.64)
        desc='Dark muted walnut veneer for tall columns and cabinets; vertical grain, restrained satin finish.'
    else:
        shade=long*9.0+slow*5.0+early*3.9-late*6.1+fiber*1.35+micro*1.7-pores*4.5
        base=np.asarray([143,104,66],dtype='float32')
        rough=np.clip(.53+long*.026+micro*.015+late*.023,.46,.62)
        desc='Natural warm oak veneer for worktables, subtle long grain and matte-satin clear finish.'
    # Color variation is correlated by channels; preserve wood chroma naturally.
    a=base[None,None,:]+shade[:,:,None]*np.array([1,.82,.60])[None,None,:]+natural[:,:,None]*np.array([2.3,1,.3])
    albedo=np.round(np.clip(a,0,255)).astype('uint8')
    height=long*.00016+early*.000045-late*.000035+micro*.000012-pores*.000021
    size=(.75,1.50)
    return albedo,rough,height,size,desc

def powdercoat():
    broad=noise(5,5,5101);fine=noise(96,101,5102);grain=noise(210,190,5103)
    # Intact powder-painted steel is dielectric; no fake bare-metal sheen.
    # The small subtle orange-peel texture reads only at close range.
    albedo=rgb([34,38,40],broad*1.6+fine*1.2+grain*.6)
    rough=np.clip(.68+broad*.025+fine*.018,.62,.75)
    height=broad*.00005+fine*.000021+grain*.000007
    return albedo,rough,height,(.30,.30),'Charcoal matte powder coat on intact steel/grid; restrained close-range orange peel, no exposed metal.'
def normal_dx(height,size):
    # DirectX tangent-space convention, rows correspond to positive V down.
    h=height[::2,::2].astype('float32')
    sx=size[0]/M;sy=size[1]/M
    dx=(np.roll(h,-1,axis=1)-np.roll(h,1,axis=1))/(2*sx)
    dy=(np.roll(h,-1,axis=0)-np.roll(h,1,axis=0))/(2*sy)
    v=np.stack([-dx,-dy,np.ones_like(dx)],axis=2)
    v/=np.linalg.norm(v,axis=2,keepdims=True)
    return np.round(np.clip(v*.5+.5,0,1)*255).astype('uint8')

def seam_metrics(a):
    f=a.astype('float32')
    dx=np.abs(np.diff(f,axis=1));dy=np.abs(np.diff(f,axis=0))
    ex=np.abs(f[:,-1]-f[:,0]);ey=np.abs(f[-1]-f[0])
    sx=float(ex.mean());sy=float(ey.mean())
    ix=float(dx.mean());iy=float(dy.mean())
    # Compare edge neighbours to ordinary adjacent texels. Opposite pixel
    # centers are one sample apart, not expected identical. Quantization may
    # produce an exact flat normal edge; absolute allowance <= 1 level.
    return {'edge_horizontal_mean_delta':sx,'edge_vertical_mean_delta':sy,
            'interior_horizontal_mean_delta':ix,'interior_vertical_mean_delta':iy,
            'passed':bool(sx<=max(1.,ix*2.25) and sy<=max(1.,iy*2.25))}

def save_map(name,kind,a,srgb):
    p=ROOT/(f'T_HQ_Surface_{name}_{kind}.png')
    Image.fromarray(a).save(p,optimize=True)
    disk=np.asarray(Image.open(p))
    assert np.array_equal(disk,a),p
    s=seam_metrics(a)
    assert s['passed'],f'Seam gate failed {name} {kind}: {s}'
    return {'name':p.name,'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'size_px':[int(a.shape[1]),int(a.shape[0])],
        'channels':int(a.shape[2]) if a.ndim>2 else 1,'srgb':srgb,'mean':np.mean(a,axis=(0,1)).tolist(),
        'seam':s,'lossless_reopen':True,'bytes':p.stat().st_size}

def generate():
    rows=[];cards=[]
    for name in ['Porcelain','Concrete','Walnut','Oak','PowderCoat']:
        a,r,h,size,desc=stone(name) if name in ['Porcelain','Concrete'] else (powdercoat() if name=='PowderCoat' else wood(name))
        normal=normal_dx(h,size);rough=np.round(r[::2,::2]*255).astype('uint8')
        maps=[save_map(name,'BaseColor',a,True),save_map(name,'NormalDX',normal,False),save_map(name,'Roughness',rough,False)]
        rows.append({'surface':name,'description':desc,'physical_repeat_m':list(size),'maps':maps,
                     'roughness_mean':float(r.mean()),'height_range_mm':[float(h.min()*1000),float(h.max()*1000)],
                     'passed':all(m['seam']['passed'] and m['lossless_reopen'] for m in maps)})
        # 2x2 tiled swatch catches visible boundary seams.
        tile=Image.new('RGB',(256,256))
        base=Image.fromarray(a);half=base.resize((128,128),Image.Resampling.LANCZOS)
        for x in range(2):
            for y in range(2):tile.paste(half,(x*128,y*128))
        card=Image.new('RGB',(768,288),'#20252b')
        card.paste(base.resize((256,256)),(0,32));card.paste(tile,(256,32))
        card.paste(Image.fromarray(normal).resize((128,128)),(512,32))
        card.paste(Image.fromarray(rough).convert('RGB').resize((128,128)),(640,32))
        d=ImageDraw.Draw(card)
        d.text((6,7),f'{name}: {size[0]:.2f} x {size[1]:.2f} m, rough {float(r.mean()):.2f}',fill='white')
        d.text((7,20),'Base color',fill='#cbd6df');d.text((260,20),'2 x 2 repeat',fill='#cbd6df');d.text((515,20),'Normal DX',fill='#cbd6df');d.text((646,20),'Roughness',fill='#cbd6df')
        cards.append(card)
    sheet=Image.new('RGB',(768,288*len(cards)),'#171a1e')
    for i,c in enumerate(cards):sheet.paste(c,(0,i*288))
    sheet.save(ROOT/'surface-contact-sheet.jpg',quality=93)
    result={'schema':'hq.original-surface-lab.v1','source':'All procedural pixels generated by this script; no input images or external texture/assets',
            'recipe_sha256':hashlib.sha256(pathlib.Path(__file__).read_bytes()).hexdigest(),'surface_count':len(rows),
            'map_count':sum(len(r['maps']) for r in rows),'maps_total_bytes':sum(m['bytes'] for r in rows for m in r['maps']),
            'surfaces':rows,'passed':all(r['passed'] for r in rows),'note':'Periodic UV/sampled seam statistics and exact PNG reopen verified. Contact sheet is texture evidence, not actual Unreal rendered appearance.'}
    (ROOT/'surface-proof.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
    assert result['passed'] and result['maps_total_bytes']<15_000_000
    print('SURFACE_LAB',result['passed'],result['surface_count'],result['map_count'],result['maps_total_bytes'])
if __name__=='__main__':generate()

