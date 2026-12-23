import numpy as np,cv2
# the Milky Way as light that comes through dust: stars of the disc and the bulge, dark clouds in front (seen from the sun's place)
rng=np.random.default_rng(4); W,H=1024,288; l=np.radians((np.arange(W)+.5)/W*360-180)[None,:]; b=np.radians((np.arange(H)+.5)/H*72-36)[:,None]
n=192; k=np.fft.fftfreq(n)*n; K=np.sqrt(k[:,None,None]**2+k[None,:,None]**2+(np.fft.rfftfreq(n)*n)[None,None,:]**2); K[0,0,0]=1
def grf(p,s): r=np.random.default_rng(s); f=np.fft.rfftn(r.normal(0,1,(n,n,n)))*K**(-p/2); f[0,0,0]=0; g=np.fft.irfftn(f,(n,n,n)); return (g/g.std()).astype(np.float32)
N1,N2=grf(3.1,1),grf(2.8,2)
def at(N,x,y,z,s): 
    c=[(q/s*n)%n for q in (x,y,z)]; i=[q.astype(int) for q in c]; f=[(q-j)[...] for q,j in zip(c,i)]; out=0
    for a in (0,1):
        for bb in (0,1):
            for d in (0,1): out=out+N[(i[0]+a)%n,(i[1]+bb)%n,(i[2]+d)%n]*np.abs(1-a-f[0])*np.abs(1-bb-f[1])*np.abs(1-d-f[2])
    return out
cb=np.cos(b); dx,dy,dz=cb*np.cos(l),cb*np.sin(l),np.sin(b)*np.ones_like(l); tau=np.zeros((H,W)); I=np.zeros((H,W,3)); s0=.02
S=np.geomspace(.03,16,110); prev=0
for s in S:
    ds=s-prev; prev=s; x,y,z=8.2-s*dx,-s*dy,s*dz+.02; R=np.sqrt(x*x+y*y)
    st=np.exp(-(R-8.2)/3.0)*(1/np.cosh(z/.33)**2+.12*np.exp(-np.abs(z)/.9))+9*np.exp(-np.sqrt((x/1.1)**2+(y/1.1)**2+(z/.62)**2)*1.6)
    st=st*np.exp(.35*at(N2,x,y,z,3.2))
    du=np.exp(-(R-8.2)/4.2)*np.exp(-np.abs(z)/.085)*np.exp(1.55*at(N1,x,y,z,1.5)+.8*at(N2,x,y,z,.55)); 
    tau+=du*ds*.62
    for c,(kx,col) in enumerate(((.80,1.0),(1.0,.90),(1.30,.80))): I[...,c]+=st*ds*np.exp(-tau*kx)*col
g=np.random.default_rng(3).normal(0,1,(H,W)); g=cv2.GaussianBlur(g,(0,0),1.1); g/=g.std(); I*=(1+.035*g)[...,None]
I=I-np.percentile(I,8,axis=(0,1)); I=np.clip(I,0,None); I/=np.percentile(I[...,1],99.6); w=np.clip((36-np.abs(np.degrees(b)))/14,0,1); I*=w[...,None]
I=I[::-1]; np.save('mw.npy',I.astype(np.float32)); cv2.imwrite('/tmp/mw.png',(np.clip(I[...,::-1],0,1)**.55*255).astype(np.uint8))
M=cv2.imread('moon.jpg',0).astype(np.float32); n=960; y,x=np.mgrid[0:n,0:n]; X=(x+.5)/n*2-1; Y=1-(y+.5)/n*2; r2=X*X+Y*Y; Z=np.sqrt(np.clip(1-r2,0,1)); D=cv2.remap(M,((np.degrees(np.arctan2(X,Z))+180)/360*M.shape[1]).astype(np.float32),((90-np.degrees(np.arcsin(np.clip(Y,-1,1))))/180*M.shape[0]).astype(np.float32),cv2.INTER_LINEAR); D[r2>1]=D[r2<=1].mean(); D=cv2.resize(D,(128,128),interpolation=cv2.INTER_AREA); D=cv2.GaussianBlur(D,(0,0),.6); cv2.imwrite('moon.png',np.clip(D,0,255).astype(np.uint8))
