from lib3 import *
rng=np.random.default_rng(7)
def spruce(seed,h=1.0,n_wh=34,full=1.0,q=1.0):
    """a spruce, 1 high: trunk, drooping branches in whorls, sprays of needles along each branch"""
    r=np.random.default_rng(seed); V=[];Fc=[]
    def quad(a,b,w,nrm):
        d=b-a; s=np.cross(d,nrm); s/=np.linalg.norm(s)+1e-9; k=len(V); V.extend([a-s*w*.35,a+s*w*.35,b+s*w,b-s*w]); Fc.append([k,k+1,k+2,k+3])
    lean=r.normal(0,.012,2)
    for i in range(n_wh):
        t=(i+r.uniform(-.3,.3))/n_wh; t=min(max(t,0),1); z=.07+.93*t**.93; R=.205*full*(1-z)**.80*(.78+.44*r.random())+.004
        for b in range(int(5+3*(1-t))):
            a=r.uniform(0,2*pi); L=R*(.6+.55*r.random()); droop=.30+.35*(1-t)*r.random()-.15*t; m=max(2,int(7*q*(L/.15)+2)); p0=np.array([lean[0]*z,lean[1]*z,z*h]); dr=np.array([cos(a),sin(a),0])
            for k in range(m):
                u=(k+.6)/m; c=p0+dr*L*u+np.array([0,0,-droop*L*u+ .20*L*u*u]); w=.020*(1.15-u*.6)*(.7+.6*r.random())*(.6+L/.2)
                for sd in (-1,1):
                    e=c+(dr*.45+np.array([-sin(a),cos(a),0])*sd*.9)*w*1.6+np.array([0,0,-w*(.5+.5*r.random())]); quad(c,e,w*.40,np.array([r.normal(0,.3),r.normal(0,.3),1.]))
                quad(c,c+np.array([0,0,-w*1.5]),w*.5,dr)
    k0=len(V); 
    for i in range(6):
        a0,a1=i*pi/3,(i+1)*pi/3; k=len(V); V.extend([np.array([cos(a0)*.012,sin(a0)*.012,0]),np.array([cos(a1)*.012,sin(a1)*.012,0]),np.array([lean[0],lean[1],1.]),np.array([lean[0],lean[1],1.])]); Fc.append([k,k+1,k+2,k+3])
    return np.array(V),np.array(Fc)
def broad(seed,q=1.0):
    """a rounder tree: clumps of leaves on an uneven crown"""
    r=np.random.default_rng(seed); V=[];Fc=[]; cl=r.normal(0,1,(26,3)); cl/=np.linalg.norm(cl,axis=1)[:,None]; cl*= .22*(.45+.6*r.random((26,1))); cl[:,2]=cl[:,2]*1.25+.62
    for c in cl:
        rr=.10*(.7+.7*r.random())
        for _ in range(int(80*q)):
            d=r.normal(0,1,3); d/=np.linalg.norm(d); p=c+d*rr*(.75+.3*r.random()); w=.013*(.7+.6*r.random()); n=d+r.normal(0,.5,3); n/=np.linalg.norm(n); a=np.cross(n,[.3,.2,1.]); a/=np.linalg.norm(a)+1e-9; b=np.cross(n,a); k=len(V); V.extend([p-a*w,p-b*w,p+a*w,p+b*w]); Fc.append([k,k+1,k+2,k+3])
    for i in range(5):
        a0,a1=i*2*pi/5,(i+1)*2*pi/5; k=len(V); V.extend([np.array([cos(a0)*.022,sin(a0)*.022,0]),np.array([cos(a1)*.022,sin(a1)*.022,0]),np.array([cos(a1)*.012,sin(a1)*.012,.6]),np.array([cos(a0)*.012,sin(a0)*.012,.6])]); Fc.append([k,k+1,k+2,k+3])
    return np.array(V),np.array(Fc)
def leafcol(stops):
    def f(nt):
        oi=nt.nodes.new('ShaderNodeObjectInfo'); n=noise(nt,9,2); return ramp(nt,mathn(nt,'ADD',mathn(nt,'MULTIPLY',oi.outputs['Random'],.75),mathn(nt,'MULTIPLY',n,.25)),stops)
    return f
def kinds(q=1.0):
    ms=mat('spruce',leafcol([(.15,'#1B2A1C'),(.5,'#27381F'),(.85,'#3A4726')]),rough=.8,trans=.22); mb=mat('broad',leafcol([(.1,'#34421F'),(.5,'#4C5627'),(.8,'#6E6A2E'),(.95,'#8A6A2C')]),rough=.8,trans=.35)
    out=[mesh(f'sp{i}',*spruce(100+i,n_wh=30+4*i,full=.8+.12*i,q=q),ms,link=False) for i in range(5)]+[mesh(f'br{i}',*broad(200+i,q=q),mb,link=False) for i in range(3)]
    return out
