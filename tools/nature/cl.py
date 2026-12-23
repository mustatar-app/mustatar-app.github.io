import numpy as np,cv2,sys
def show(p,w,h,o,sun=(1.0,.62,.36),sunk=1.1,amb=(.30,.36,.50),sky0=(.10,.17,.36),sky1=(.95,.62,.38),ch=0):
    a=np.fromfile(p,np.float32).reshape(h,w,4); t=np.linspace(0,1,h)[:,None,None]**1.6; s=np.array(sky0)*(1-t)+np.array(sky1)*t; s=np.repeat(s,w,1); c=a[...,ch:ch+1]*np.array(sun)*sunk+a[...,2:3]*np.array(amb); r=s*(1-a[...,3:4])+c*1; r=r/(1+r*.35); cv2.imwrite(o,(np.clip(r,0,1)[...,::-1]**(1/2.2)*255).astype(np.uint8)); print(p,a.min((0,1)),a.max((0,1)),a[...,3].mean())
def loop(p,w,h,W,o):
    a=np.fromfile(p,np.float32).reshape(h,w,4); n=int(round(W)); k=w-n; r=a[:,:n].copy(); t=np.linspace(0,1,k)[None,:,None]; t=t*t*(3-2*t); r[:,:k]=a[:,n:]*(1-t)+a[:,:k]*t; r.tofile(o); return r
