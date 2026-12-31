import numpy as np, time
from PIL import Image, ImageFilter
from skimage import color, restoration, exposure
from scipy.ndimage import gaussian_filter, sobel
W='/private/tmp/claude-502/s/112982070612/scratchpad/work/'; t=time.time()
src=Image.open('/Users/manojrawat/Projects/Gladiators-FC/video-originals/Gladiators FC Introduction.jpeg').convert('RGB').crop((29,0,1211,536))
lab=color.rgb2lab(np.asarray(src)/255.); L=lab[...,0]/100
s=restoration.estimate_sigma(L); print('grain level before: %.4f'%s)
# brightness: remove speckle by comparing similar patches, which keeps edges. colour: smoothed harder, that is where the blotches are
Ld=restoration.denoise_nl_means(L,patch_size=5,patch_distance=9,h=.013,sigma=s,fast_mode=True); Ld=.85*Ld+.15*L   # keep a little natural texture
ab=np.stack([restoration.denoise_bilateral((lab[...,i]+128)/255,sigma_color=.018,sigma_spatial=2) for i in (1,2)],-1)*255-128
print('grain level after:  %.4f'%restoration.estimate_sigma(Ld))
clean=(np.clip(color.lab2rgb(np.dstack([Ld*100,ab])),0,1)*255).astype('uint8')
big=Image.fromarray(clean).resize((src.width*2,src.height*2),Image.LANCZOS)
l2=color.rgb2lab(np.asarray(big)/255.); Y=l2[...,0]/100
# sharpen edges only, so flat areas such as skin and shirts stay smooth
g=gaussian_filter(np.hypot(sobel(Y,0),sobel(Y,1)),1.6); m=np.clip((g-.05)/.22,0,1)
d=Y-gaussian_filter(Y,2.2); Y=Y+m*np.clip(d*.95,-.07,.07)
l2[...,0]=np.clip(Y,0,1)*100
out=Image.fromarray((np.clip(color.lab2rgb(l2),0,1)*255).astype('uint8')); out.save(W+'trophy-clean.png'); print(out.size,'%.1fs'%(time.time()-t))
S=Image.new('RGB',(1640,1230),(255,0,255))
for r,(x,y) in enumerate([(610,20),(660,270)]):
    S.paste(src.crop((x,y,x+270,y+203)).resize((814,612),Image.BICUBIC),(0,r*618)); S.paste(out.crop((2*x,2*y,2*x+540,2*y+406)).resize((814,612),Image.BICUBIC),(824,r*618))
S.save(W+'enh.png')

a=color.rgb2lab(np.asarray(src.resize(out.size,Image.LANCZOS))/255.); b=color.rgb2lab(np.asarray(out)/255.)
for n,(x,y,w,h) in {'coach cheek':(652,112,14,14),'boy in red, cheek':(742,425,16,14),'boy at right, cheek':(925,372,18,16),'white board':(790,95,20,14)}.items():
    x=int(x-29+29)-0; q=(slice(2*y,2*y+2*h),slice(2*(x-29),2*(x-29)+2*w)); print(n.ljust(20),'before',a[q].mean((0,1)).round(1),'after',b[q].mean((0,1)).round(1))
print('largest smooth-tone shift anywhere (0-100): %.2f'%np.abs(gaussian_filter(a[...,0],12)-gaussian_filter(b[...,0],12)).max())
