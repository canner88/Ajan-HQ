from pathlib import Path
from PIL import Image,ImageFilter
import numpy as np
out=Path('materials');out.mkdir(exist_ok=True)
rng=np.random.default_rng(2951);N=1024
def noise(size):
 arr=rng.integers(0,256,(size,size),dtype=np.uint8)
 return np.array(Image.fromarray(arr).resize((N,N),Image.Resampling.BICUBIC))/255-.5
def save(name,rgb):Image.fromarray(np.uint8(np.clip(rgb,0,255))).save(out/name,quality=90,method=5)
# Rectified cool-gray porcelain with subtle limestone clouds and fine grains, four tiles.
x,y=np.meshgrid(np.arange(N),np.arange(N));cloud=noise(9)*19+noise(31)*10+noise(150)*5+rng.normal(0,1.7,(N,N))
grout=(np.minimum(x%512,512-x%512)<2)|(np.minimum(y%512,512-y%512)<2)
height=.55+cloud*.002-grout*.018
base=np.stack([165+cloud,164+cloud,158+cloud],axis=-1)
base[grout]=[130,130,126];save('stone-color.webp',base)
dy,dx=np.gradient(height);norm=np.stack([-dx*12,-dy*12,np.ones_like(dx)],axis=-1);norm/=np.linalg.norm(norm,axis=-1,keepdims=True);save('stone-normal.webp',(norm*.5+.5)*255)
# Natural warm oak/walnut top: elongated, correlated grain with variable tone, no photograph used.
wav=noise(8)*8+noise(80)*3;phase=y*.17+np.sin(x*.008+y*.0017)*2.1+noise(12)*2.8
grain=np.sin(phase)*4+np.sin(phase*2.2)*2.7+noise(110)*3.4+rng.normal(0,1.2,(N,N))
wood=np.stack([170+wav+grain,143+wav+grain*.82,117+wav+grain*.6],axis=-1)
save('wood-color.webp',wood)
dy,dx=np.gradient(grain/1000);norm=np.stack([-dx*8,-dy*8,np.ones_like(dx)],axis=-1);norm/=np.linalg.norm(norm,axis=-1,keepdims=True);save('wood-normal.webp',(norm*.5+.5)*255)
# Woven black upholstery and divider textile.
weave=(np.sin(x*np.pi/2)*np.sin(y*np.pi/2))*4+rng.normal(0,2.2,(N,N));save('fabric.webp',np.stack([49+weave,49+weave,48+weave],axis=-1))
