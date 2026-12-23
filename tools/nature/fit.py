import OpenEXR,numpy as np,sys
n=sys.argv[1]; HX=.46 if n.endswith('p') else .86
c=OpenEXR.File(f'out/{n}_aux.exr').channels(); a=c['RGBA'].pixels.astype(np.float32) if 'RGBA' in c else np.stack([c[k].pixels for k in 'RGBA'],-1); H,W=a.shape[:2]
y=.11-(np.arange(H)+.5)/H*.61; x=-HX+(np.arange(W)+.5)/W*2*HX; al=np.maximum(a[...,3],1e-3); g=a[...,1]/al
m=(x>.095)&(x<.135); Y=[];Z=[]
for i in range(H):
    k=m&(a[i,:,3]>.9)
    if k.sum()>3 and y[i]<.01: Y.append(y[i]); Z.append(np.percentile(g[i,k],30))
Y=np.array(Y);Z=np.array(Z)
for q in (.0,-.005,-.01,-.015,-.02,-.025,-.03,-.04,-.06,-.1,-.15,-.2,-.3,-.45): j=np.argmin(abs(Y-q)); print(q,round(Y[j],4),round(float(Z[j]),4),'z',round(2/max(Z[j],1e-3),2))
p=np.polyfit(Y,Z,3); print('g(y)=',p, 'err',np.abs(np.polyval(p,Y)-Z).max(),np.abs(np.polyval(p,Y)-Z).mean())
