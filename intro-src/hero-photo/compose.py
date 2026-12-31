import numpy as np, os
from PIL import Image
A='/Users/manojrawat/Projects/Gladiators-FC/assets/'; im=np.asarray(Image.open('/private/tmp/claude-502/s/112982070612/scratchpad/work/trophy-clean.png')).astype(float)
navy=np.array([8,18,43.]); H,W=im.shape[:2]; y,x=np.mgrid[0:H,0:W].astype(float); x/=2; y/=2
ss=lambda t:(lambda t:t*t*(3-2*t))(np.clip(t,0,1)); rng=np.random.default_rng(1)
def blend(img,m): return np.clip(img*(1-m[...,None])+navy*m[...,None]+rng.normal(0,.6,img.shape)*m[...,None],0,255).astype('uint8')   # a hint of noise stops visible bands in the fade
# the flyer's panel covers x 127-582, y 366-536: solid navy there, melting away above and to the right of it
dx=np.clip(x-585,0,None); dy=np.clip(362-y,0,None); m=1-ss(np.hypot(dx/70,dy/120))
Image.fromarray(blend(im,m)).save(A+'hero-trophy.webp',quality=80,method=6)
# phones: tighter crop on the trophy, the whole lower edge melts into navy where the text begins
x0,x1=212,800; m2=np.maximum(m,ss((y-296)/150)); c=blend(im,m2)[:,2*x0:2*x1]
Image.fromarray(c).resize((900,int(900*c.shape[0]/c.shape[1])),Image.LANCZOS).save(A+'hero-trophy-phone.webp',quality=78,method=6)
print({f:os.path.getsize(A+f)//1024 for f in ('hero-trophy.webp','hero-trophy-phone.webp','training.jpg')},'KB')
