# the small pictures by which one chooses who stands in the place
import numpy as np, OpenEXR, cv2, os
from PIL import Image
O='../../nat/'
def rd(n): c=OpenEXR.File(f'out/{n}.exr').channels(); return (c['RGBA'].pixels if 'RGBA' in c else np.stack([c[k].pixels for k in 'RGBA'],-1)).astype(np.float32)
for n,k in (('person','shawl'),('person_j','coat'),('person_t','thobe')):
    if not os.path.exists(f'out/{n}_side.exr'): continue
    f,s=rd(n+'_front'),rd(n+'_sky'); a=s[...,3]; c=f[...,:3]*[1.35,1.2,1.0]+s[...,:3]*[.42,.50,.68]*(1.5 if k=='coat' else 1.0); y,x=np.where(a>.4); y0,y1,x0,x1=y.min()-4,y.max()+5,x.min()-4,x.max()+5; c=np.clip(c,0,None); c=np.where(c<=.0031308,c*12.92,1.055*np.maximum(c,1e-9)**(1/2.4)-.055)
    im=np.dstack([np.clip(c/np.maximum(a,1e-3)[...,None]*a[...,None],0,1),a])[max(0,y0):y1,max(0,x0):x1]; h=264; w=round(im.shape[1]*h/im.shape[0]); im=cv2.resize(im,(w,h),interpolation=cv2.INTER_AREA); al=np.maximum(im[...,3:],1e-3); im=np.dstack([np.clip(im[...,:3]/al,0,1),im[...,3]]); Image.fromarray((im*255+.5).astype(np.uint8),'RGBA').save(O+f'who-{k}.webp',quality=82,method=6); print(k,w,h,os.path.getsize(O+f'who-{k}.webp'))
