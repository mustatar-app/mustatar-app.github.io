import numpy as np, json
from math import *
D='mh/makehuman/data/'
def load():
    V=[];F=[];G=[];g=None
    for l in open(D+'3dobjs/base.obj'):
        if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
        elif l.startswith('g '): g=l.split()[1]
        elif l.startswith('f '): F.append([int(x.split('/')[0])-1 for x in l.split()[1:5]]); G.append(g)
    V=np.array(V)
    def tgt(p,w):
        for l in open(D+'targets/'+p):
            if l.strip() and l[0]!='#': a=l.split(); V[int(a[0])]+=w*np.array([float(x) for x in a[1:4]])
    for e in ('african','asian','caucasian'): tgt(f'macrodetails/{e}-male-young.target',1/3)
    tgt('macrodetails/universal-male-young-averagemuscle-averageweight.target',1.0)
    return V,F,np.array(G)
def pose(V,rots):
    """rots: bone → list of (axis in body space, degrees); each bone carries the ones after it"""
    sk=json.load(open(D+'rigs/default.mhskel')); W=json.load(open(D+'rigs/default_weights.mhw'))['weights']; B=sk['bones']; J={k:V[v].mean(0) for k,v in sk['joints'].items()}
    M={}
    def mt(b):
        if b in M: return M[b]
        par=np.eye(4) if B[b]['parent'] is None else mt(B[b]['parent']); m=np.eye(4); h=J[B[b]['head']]
        for ax,dg in rots.get(b,[]):
            a=np.array(ax,float); a/=np.linalg.norm(a); t=radians(dg); K=np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]]); R=np.eye(3)+sin(t)*K+(1-cos(t))*K@K; q=np.eye(4); q[:3,:3]=R; q[:3,3]=h-R@h; m=q@m
        M[b]=par@m; return M[b]
    acc=np.zeros((len(V),4,4)); tot=np.zeros(len(V))
    for b,l in W.items():
        m=mt(b); l=np.array(l); i=l[:,0].astype(int); w=l[:,1]; np.add.at(acc,i,w[:,None,None]*m); np.add.at(tot,i,w)
    bad=tot<1e-6; acc[~bad]/=tot[~bad][:,None,None]; acc[bad]=np.eye(4); out=np.einsum('nij,nj->ni',acc,np.c_[V,np.ones(len(V))])[:,:3]; return out,{b:(M[b]@np.r_[J[B[b]['head']],1])[:3] for b in B if mt(b) is not None}
def blender(P): return np.stack([-P[...,0],P[...,2],P[...,1]],-1)
def person(kind='pockets',front=False):
    V,F,G=load(); X,Y,Z=(1,0,0),(0,1,0),(0,0,1); r={}
    # .L is +x. arms come down from their spread rest; the elbows bend forward (+z), the hands go to the pockets
    for s,sg in (('L',1),('R',-1)):
        r[f'upperarm01.{s}']=[(Z,-sg*25.3),(X,21.3)]; r[f'lowerarm01.{s}']=[(X,6.7),(Y,-sg*18.9)]; r[f'wrist.{s}']=[(X,4)]
        r[f'upperleg01.{s}']=[(Z,-sg*3.6),(Y,sg*5)]
    if front:   # the hands are before him, as when one reads something in the hand
        for s,sg in (('L',1),('R',-1)): r[f'upperarm01.{s}']=[(Z,-sg*27),(X,10)]; r[f'lowerarm01.{s}']=[(X,-78),(Y,-sg*30)]
    r['head']=[(X,-3)]
    if kind=='umbrella': r['upperarm01.R']=[(Z,31.7),(X,8.2)]; r['lowerarm01.R']=[(X,-54),(Y,67.6)]; r['wrist.R']=[(X,6)]
    P,J=pose(V,r); P=blender(P); J={k:blender(v) for k,v in J.items()}; body=np.unique([i for f,g in zip(F,G) if g=='body' for i in f]); z0=P[body,2].min(); h=P[body,2].max()-z0; k=1.80/h
    P=(P-[0,0,z0])*k; J={a:(b-[0,0,z0])*k for a,b in J.items()}; return P,F,G,J,body
if __name__=='__main__':
    for kd in ('pockets','umbrella'):
        P,F,G,J,b=person(kd); print(kd,P[b].min(0),P[b].max(0)); 
        for n in ('head','neck01','upperarm01.L','lowerarm01.L','wrist.L','wrist.R','spine03','upperleg01.L','lowerleg01.L','foot.L'): print(n,J[n].round(3))
