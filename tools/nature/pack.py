import os,sys; os.environ['OPENCV_IO_ENABLE_OPENEXR']='1'
import numpy as np,cv2
from PIL import Image
O='/home/claude/wt-sky/nat/'; os.makedirs(O,exist_ok=True)
import OpenEXR
def rd(n):
    c=OpenEXR.File(f'/home/claude/3d/out/{n}.exr').channels(); 
    if 'RGBA' in c: return c['RGBA'].pixels.astype(np.float32)
    k={x.split('.')[-1]:c[x].pixels for x in c}; return np.stack([k[x] for x in 'RGBA'],-1).astype(np.float32)
def g(x): x=np.clip(x,0,1); return np.where(x<=.0031308,x*12.92,1.055*np.maximum(x,1e-9)**(1/2.4)-.055)
lum=lambda a:a[...,0]*.25+a[...,1]*.6+a[...,2]*.15
def rs(x,wh,i): y=cv2.resize(x,wh,interpolation=i); return y if y.ndim==3 else y[...,None]
def fill(c,a):
    """colour carried outward past the edge, so nothing pale shows round the leaves"""
    w=np.clip(a,0,1)[...,None]; p=[(c*w,w)]
    while min(p[-1][0].shape[:2])>4: q,v=p[-1]; z=(max(1,q.shape[1]//2),max(1,q.shape[0]//2)); p.append((rs(q,z,cv2.INTER_AREA),rs(v,z,cv2.INTER_AREA)))
    acc=p[-1][0]/np.maximum(p[-1][1],1e-4)
    for q,v in p[-2::-1]: up=rs(acc,(q.shape[1],q.shape[0]),cv2.INTER_LINEAR); acc=q/np.maximum(v,1e-4)*v+up*(1-v)
    return acc
LM=dict(sky=1.15,front=1.4,back=1.7,side=1.4)
def atlas(n,out,q=80,scale=1.0,aux=False,size=None):
    A=rd(n+'_alb'); al=np.clip(A[...,3],0,1); alb=fill(A[...,:3]/np.maximum(al,1e-3)[...,None],al); L={}
    for k in ('sky','front','back','side'):
        x=rd(f'{n}_{k}'); r=lum(x)/np.maximum(lum(A),2e-3); r=fill(np.clip(r,0,LM[k])[...,None],al)[...,0]; L[k]=np.sqrt(np.clip(r/LM[k],0,1))
    T0=g(alb); T1=np.stack([L['sky'],L['front'],L['back']],-1); T2=np.repeat(al[...,None],3,-1); X=rd(n+'_aux') if aux else np.zeros_like(A); xa=np.maximum(X[...,3],1e-3)
    sw=cv2.GaussianBlur(X[...,0],(0,0),2.2)/np.maximum(cv2.GaussianBlur(X[...,3],(0,0),2.2),.02); dp=cv2.GaussianBlur(X[...,1],(0,0),1.6)/np.maximum(cv2.GaussianBlur(X[...,3],(0,0),1.6),.02); T3=np.stack([L['side'],np.clip(dp if aux=='depth' else sw,0,1),np.clip(sw if aux=='depth' else X[...,2]/xa,0,1)],-1)
    if aux=='depth': T3[...,1]=fill(T3[...,1:2],al)[...,0]
    t=[T0,T1,T2,T3]; 
    if size: t=[cv2.resize(x.astype(np.float32),size,interpolation=cv2.INTER_AREA) for x in t]
    h,w=t[0].shape[:2]; im=np.vstack([np.hstack([t[0],t[1]]),np.hstack([t[2],t[3]])]); im=(np.clip(im,0,1)*255+.5).astype(np.uint8); Image.fromarray(im).save(O+out,quality=q,method=6); print(out,im.shape,os.path.getsize(O+out)//1024,'KB'); return w,h
def land(which):
    for a in which:
        if a=='farp': atlas('farp','far-p.webp',84,size=(2040,int(.194*2217)//2*2))
        if a=='midp': atlas('midp','mid-p.webp',82,size=(2040,int(.180*2217)//2*2))
        if a=='fgp': atlas('fgp','fg-p.webp',70,aux='depth',size=(2040,int(.61*2217)//2*2))
        if a=='far': atlas('far','far-w.webp',82,size=(2040,int(252*2040/2236)//2*2))
        if a=='mid': atlas('mid','mid-w.webp',80,size=(2040,int(234*2040/2236)//2*2))
        if a=='fg': atlas('fg','fg-w.webp',76,aux='depth',size=(2040,int(.61*1300*2040/2236)//2*2))
        if a=='near': atlas('near','near.webp',76,aux='depth',size=(int(.39*2400)//2*2,int(.44*2400)//2*2))
if __name__=='__main__':
    land(sys.argv[1:])
    for a in sys.argv[1:]:
        if a=='person': atlas('person','person.webp',86,aux=True); 
        if a in ('person_j','personu_j','person_t','personu_t'): atlas(a,a.replace('_','')+'.webp',86,aux=True)
        if a=='personu': atlas('personu','personu.webp',86,aux=True)
        if a=='sky':
            # colours of the clear sky: 18 heights of the sun, 32 by 48 (direction from the sun, height; finer near the sun and the horizon); 16 bits in two halves, on a log scale
            z=np.load('/home/claude/3d/sky_lut.npz'); L=z['L']; I=(np.arange(32)/31)**2*63; J=(np.arange(48)/47)**1.7*63; gx,gy=np.meshgrid(I.astype(np.float32),J.astype(np.float32)); L=np.stack([cv2.remap(cv2.GaussianBlur(x,(0,0),.7),gx,gy,cv2.INTER_LINEAR) for x in L]); v=np.log2(np.clip(L,2e-5,None)); lo,hi=v.min(),v.max(); q=((v-lo)/(hi-lo)*65535+.5).astype(np.uint16); n=len(L); hi8=(q>>8).astype(np.uint8).reshape(n*48,32,3); lo8=(q&255).astype(np.uint8).reshape(n*48,32,3); Image.fromarray(np.hstack([hi8,lo8])).save(O+'sky.png',optimize=True); print('sky',lo,hi,list(z['E']),os.path.getsize(O+'sky.png')//1024,'KB')
        if a=='clouds':
            for i,(n,mx) in enumerate((('cumulus',(3.2,1.0,.72)),('storm',(3.0,.9,.66)),('cirrus',(3.0,.75,.72)))):
                c=np.fromfile(f'/home/claude/3d/l{i}.f32',np.float32).reshape(480,1536,4); al=c[...,3]; m=fill(c[...,:3]/np.maximum(al,1e-3)[...,None],al); m=np.sqrt(np.clip(m/np.array(mx),0,1)); im=np.vstack([m,np.repeat(al[...,None],3,-1)]); im=cv2.resize(im.astype(np.float32),(1536,960),interpolation=cv2.INTER_AREA); Image.fromarray((np.clip(im,0,1)*255+.5).astype(np.uint8)).save(O+n+'.webp',quality=86,method=6); print(n,im.shape,os.path.getsize(O+n+'.webp')//1024,'KB')
        if a=='night':
            m=np.load('/home/claude/3d/mw.npy'); Image.fromarray((np.clip(m,0,1)**.5*255+.5).astype(np.uint8)).resize((1024,256),Image.LANCZOS).save(O+'galaxy.webp',quality=78,method=6); Image.open('/home/claude/3d/moon.png').save(O+'moon.webp',quality=85); import shutil; shutil.copy('/home/claude/3d/stars.bin',O+'stars.bin'); print([ (f,os.path.getsize(O+f)//1024) for f in ('galaxy.webp','moon.webp','stars.bin')])
