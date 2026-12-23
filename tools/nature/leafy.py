# a broad-leaved tree grown the way trees grow: branches reach for the light in the crown, every twig carries leaves
from lib3 import *
from scipy.spatial import cKDTree
def lobes(r,n,c,R,flat=.72):
    """the crown: a main round body and smaller ones on it, as an old meadow tree has"""
    L=[(np.array(c),np.array([R*.80,R*.74,R*.62*flat/.72]))]
    for i in range(n):
        a=i*2.399+r.uniform(-.3,.3); u=r.uniform(-.35,.95); d=np.array([cos(a)*sqrt(max(0,1-u*u)),sin(a)*sqrt(max(0,1-u*u)),u*flat]); s=r.uniform(.30,.46)*R; L.append((np.array(c)+d*R*r.uniform(.60,.78),np.array([s,s,s*.80])))
    return L
def grow(seed,h=6.0,R=2.2,trunk=1.5,N=7000,step=.11,lean=(.12,.05),nl=13):
    r=np.random.default_rng(seed); c=(lean[0]*h*.6,lean[1]*h*.6,h-R*.86); L=lobes(r,nl,c,R); P=[]
    w=np.array([l[1].prod() for l in L])**.75; w/=w.sum()
    for (cc,s),k in zip(L,(w*N).astype(int)): d=r.normal(0,1,(k,3)); d/=np.linalg.norm(d,axis=1)[:,None]; P.append(cc+d*s*(r.random((k,1))**.30))
    A=np.concatenate(P); node=[np.zeros(3)]; par=[-1]; z=0
    while z<trunk: z+=step; p=node[-1]+np.array([lean[0]*step*1.1+r.normal(0,.012),lean[1]*step+r.normal(0,.012),step]); node.append(p); par.append(len(node)-2)
    # a few strong arms first
    alive=np.ones(len(A),bool)
    for it in range(130):
        T=cKDTree(np.array(node)); d,i=T.query(A[alive],distance_upper_bound=2.4 if it<60 else .9); ok=np.isfinite(d)
        if not ok.any(): break
        pull={}; AA=A[alive]
        for q,k in zip(AA[ok],i[ok]): v=q-node[k]; pull.setdefault(k,np.zeros(3)); pull[k]=pull[k]+v/(np.linalg.norm(v)+1e-9)
        n0=len(node)
        for k,v in pull.items():
            v=v/(np.linalg.norm(v)+1e-9)+np.array([0,0,.10])+r.normal(0,.13,3); v/=np.linalg.norm(v); q=node[k]+v*step; node.append(q); par.append(k)
        T=cKDTree(np.array(node[n0:])); d,_=T.query(A,distance_upper_bound=.15); alive&=~np.isfinite(d)
        if len(node)>24000 or alive.sum()<20: break
    node=np.array(node); par=np.array(par); n=len(node); rad=np.zeros(n); kids=np.zeros(n,int)
    for k in par[1:]: kids[k]+=1
    e=2.35; acc=np.where(kids==0,.0042**e,0.0)
    for k in range(n-1,0,-1): acc[par[k]]+=acc[k]
    rad=acc**(1/e); rad*= (h*.030)/rad[0]; rad=np.maximum(rad,.0045); rad[:4]*=np.array([1.5,1.28,1.14,1.05]); tip=np.zeros(n,int)
    for k in range(n-1,0,-1): tip[par[k]]=max(tip[par[k]],tip[k]+1)
    return node,par,rad,tip,L
def wood(node,par,rad,sides=7):
    V=[];Fc=[]
    for k in range(1,len(node)):
        a,b=node[par[k]],node[k]; d=b-a; d/=np.linalg.norm(d)+1e-9; u=np.cross(d,[.3,.9,.1]); u/=np.linalg.norm(u); v=np.cross(d,u); ns=(12 if rad[k]>.06 else sides) if rad[k]>.02 else 4; m=len(V); ex=d*rad[k]*.45; a=a-ex; b=b+ex; th=np.arange(ns)*2*pi/ns
        for q,rr in ((a,rad[par[k]] if rad[par[k]]<rad[k]*1.8 else rad[k]*1.25),(b,rad[k])): V.extend(q+(u*cos(t)+v*sin(t))*rr for t in th)
        Fc.extend([m+i,m+(i+1)%ns,m+ns+(i+1)%ns,m+ns+i] for i in range(ns))
    return np.array(V),np.array(Fc)
def leaves(node,par,tip,L,seed,per=24,size=.082,thin=5):
    r=np.random.default_rng(seed+1); idx=np.where(tip<thin)[0]; m=len(idx)*per; k=np.repeat(idx,per); d=node[k]-node[par[k]]; c=node[k]+r.normal(0,.085,(m,3))-d*r.random((m,1)); C=L[0][0]; out=c-C; out/=np.linalg.norm(out,axis=1)[:,None]+1e-9
    ax=out*.75+r.normal(0,.55,(m,3))+np.array([0,0,-.22]); ax/=np.linalg.norm(ax,axis=1)[:,None]; nn=out*.5+np.array([0,0,.75])+r.normal(0,.42,(m,3)); sd=np.cross(ax,nn); sd/=np.linalg.norm(sd,axis=1)[:,None]+1e-9; up=np.cross(sd,ax); s=size*r.uniform(.65,1.25,(m,1))
    V=np.stack([c,c+ax*s*.52+sd*s*.31+up*s*.07,c+ax*s*1.02-up*s*.05,c+ax*s*.52-sd*s*.31+up*s*.07],1).reshape(-1,3); return V,np.arange(m*4).reshape(-1,4)
def bark(nt): return ramp(nt,noise(nt,9,7,.7),[(.3,'#2A221B'),(.52,'#4D4034'),(.72,'#77685A')])
def green(a='#1F3D12',b='#3C6A1B',c='#6E9A2C',s=2.2):
    def f(nt): return ramp(nt,mathn(nt,'ADD',mathn(nt,'MULTIPLY',noise(nt,s,3,.6),.62),mathn(nt,'MULTIPLY',noise(nt,46,1,.5),.38)),[(.34,a),(.52,b),(.72,c)])
    return f
TREE=(-2.18,13.7,-1.74)   # beside the lake, on the left
def the_tree(seen,q=False):
    t=grow(34,h=4.05,R=1.60,trunk=.90,N=5000 if q else 9000); vw,fw=wood(*t[:3]); v,f=leaves(t[0],t[1],t[3],t[4],34,per=14 if q else 26,size=.10 if q else .070); o=mesh('wood',vw,fw,mat('bark',bark),smooth=True); l=mesh('leaves',v,f,mat('leaf',green('#2A4C17','#557F26','#90AE45'),rough=.42,trans=.48,spec=.42,sway=.010))
    for x in (o,l): x.location=TREE; x.rotation_euler=(0,0,.6); x.visible_camera=seen
    print('leaves',len(f)); return o,l
if __name__=='__main__':
    t=time.time(); a=grow(int(sys.argv[1]) if len(sys.argv)>1 else 3,h=5.4,R=2.35,trunk=.85); print(len(a[0]),round(time.time()-t,1)); v,f=leaves(a[0],a[1],a[3],a[4],3); print(len(f))
    s=fresh(); camera(-.36,.36,.46,.20,px=900,z=1.6); vw,fw=wood(*a[:3]); o=mesh('w',vw,fw,mat('bark',bark),smooth=True); q=mesh('l',v,f,mat('leaf',green(),rough=.45,trans=.45,spec=.4))
    for x in (o,q): x.location=(0,9.5,0)
    passes('tr',spp=24,albspp=8,which=('alb','sky','front','back')); preview('tr','/tmp/tr.png'); preview('tr','/tmp/trb.png',w='back',bgc=(.8,.6,.45))
