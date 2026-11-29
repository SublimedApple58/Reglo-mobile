# Anteprima REG-801: la moto 3D rossa (assets/icons3d-ai/moto@3x.png) nei colori del veicolo.
# Stessa idea di scripts/moto-colori.py: si ricolora solo la carrozzeria (rosso saturo), luci e ombre restano.
import colorsys, numpy as np
from PIL import Image
SRC='/Users/tizianodifelice/Developer/reglo/reglo-mobile-worktrees/reg-801/assets/icons3d-ai/moto@3x.png'
im=Image.open(SRC).convert('RGBA'); a=np.asarray(im).astype(np.float32)/255
r,g,b,al=a[...,0],a[...,1],a[...,2],a[...,3]
mx=np.max(a[...,:3],2); mn=np.min(a[...,:3],2); sat=np.where(mx>0,(mx-mn)/np.maximum(mx,1e-6),0)
hue=np.zeros_like(mx); d=np.maximum(mx-mn,1e-6)
hue=np.where(mx==r,((g-b)/d)%6,np.where(mx==g,(b-r)/d+2,(r-g)/d+4))/6
red=((hue<0.05)|(hue>0.94))&(sat>0.13)&(mx>0.2)
w=np.clip((sat-0.13)/0.12,0,1)*red
COL={'verde':(0.40,0.62,0.95),'arancio':(0.085,0.92,1.08),'giallo':(0.125,0.85,1.12),'grigio':(0,0.0,0.78),'bianco':(0,0.0,1.25),'nero':(0,0.0,0.30)}
for name,(h,s,vk) in COL.items():
    out=a.copy()
    v=mx
    hs=np.full_like(v,h); ss=np.clip(sat*s,0,1) if s>0 else np.zeros_like(v); vv=np.clip(v*vk,0,1)
    i=np.floor(hs*6).astype(int)%6; f=hs*6-np.floor(hs*6)
    p=vv*(1-ss); q=vv*(1-f*ss); t=vv*(1-(1-f)*ss)
    R=np.choose(i,[vv,q,p,p,t,vv]); G=np.choose(i,[t,vv,vv,q,p,p]); B=np.choose(i,[p,p,t,vv,vv,q])
    for k,ch in enumerate((R,G,B)): out[...,k]=a[...,k]*(1-w)+ch*w
    Image.fromarray((out*255).round().astype(np.uint8)).save(f'moto/moto-{name}.png')
im.save('moto/moto-rosso.png')
# tavola
names=['rosso','verde','arancio','giallo','grigio','bianco','nero']
T=Image.new('RGB',(len(names)*200,220),'#FFFFFF')
for k,n in enumerate(names):
    m=Image.open(f'moto/moto-{n}.png').resize((180,180)); T.paste(m,(k*200+10,20),m)
T.save('moto/tavola-moto.png')
