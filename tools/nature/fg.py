from lib3 import *
q='-q' in sys.argv; ph='phone' in sys.argv; s=fresh(); W,H=camera(-(.46 if ph else .86),(.46 if ph else .86),.11,.50,px=600 if q else 1700 if ph else PX,z=0)
r=np.random.default_rng(11)
from scipy.ndimage import gaussian_filter
nz=gaussian_filter(r.normal(0,1,(512,512)),9,mode='wrap'); nz/=nz.std(); nf=gaussian_filter(r.normal(0,1,(512,512)),3,mode='wrap'); nf/=nf.std()
def tex(a,x,y,k): return samp(a,(x*k)%1.0,(y*k)%1.0)
YR=13.
# the land rises to a height on the right, where the person stands; on the left it falls to the lake
def crest(hx): return .120-.116*np.exp(-np.abs((hx-.125)/np.where(hx<.125,.104,.25))**2.15)+.007*np.sin(hx*9+1)+.0035*np.sin(hx*31)
def path(Y): return .115*12.1/F*np.clip((Y+1)/12.4,0,1)**1.6-.55*np.clip(1-Y/11,0,1)*np.sin(np.clip(Y,0,12)*.33+.5)
def g(X,Y):
    hx=X/np.maximum(Y,4)*F; zc=-crest(np.clip(hx,-1.2,1.2))*YR/F; t=np.clip(Y/YR,0,1); z=zc*t+(-1.32)*(1-t)-.10*np.sin(t*pi); z=z-np.where(Y>YR,.035*(Y-YR)**2+.03*(Y-YR),0)+.035*tex(nz,X,Y,.031)*np.clip(Y/5,.3,1)+.010*tex(nf,X,Y,.09)
    return z-.045*np.exp(-((X-path(Y))/.26)**2)*(Y<12.3)
n=(420,360) if q else (800,700)
y=np.linspace(.9,1,n[1]); y=1.4*(22/1.4)**np.linspace(0,1,n[1]); X=np.linspace(-1.0,1.0,n[0])[None,:]*y[:,None]; Y=np.repeat(y[:,None],n[0],1); Z=g(X,Y)
def soil(nt): n1=noise(nt,3.1,7,.66); n2=noise(nt,26,5,.7); return mixc(nt,n1,ramp(nt,n2,[(.3,'#3A2F22'),(.52,'#5E4E3B'),(.72,'#8A7860')]),ramp(nt,n2,[(.3,'#20260F'),(.6,'#3C4420')]))
mesh('soil',np.stack([X,Y,Z],-1).reshape(-1,3),grid(*n),mat('soil',soil),smooth=True)
# ---- grass: curved blades, thinner to the tip
def tuft(seed,nb,h0,h1,w,spread,curl,seeds=0):
    r=np.random.default_rng(seed); V=[];Fc=[]; seg=6
    for b in range(nb):
        a=r.uniform(0,2*pi); h=r.uniform(h0,h1); p=np.array([r.normal(0,spread),r.normal(0,spread),-.01]); lean=r.uniform(.05,.45)*curl; d=np.array([cos(a),sin(a),0]); sd=np.array([-sin(a),cos(a),0]); tw=r.uniform(-.8,.8); ww=w*r.uniform(.7,1.3); k=len(V)
        for i in range(seg+1):
            t=i/seg; c=p+d*(lean*h*t*t*1.25)+np.array([0,0,h*(t-.32*lean*t*t*t)]); wd=ww*(1-t**1.8)*.5+.0002; o=sd*cos(tw*t)+np.array([0,0,1])*sin(tw*t)*.4; V.extend([c-o*wd,c+o*wd])
        for i in range(seg): Fc.append([k+2*i,k+2*i+1,k+2*i+3,k+2*i+2])
    for b in range(seeds):
        a=r.uniform(0,2*pi); h=r.uniform(.85,1.0); p=np.array([r.normal(0,spread*.7),r.normal(0,spread*.7),0]); lean=r.uniform(.08,.30); d=np.array([cos(a),sin(a),0]); prev=None; sd=np.array([-sin(a),cos(a),0]); 
        for i in range(9):
            t=i/8; c=p+d*(lean*h*t**2.2)+np.array([0,0,h*(t-.12*lean*t**3)])
            if prev is not None: k=len(V); V.extend([prev-sd*w*.22,prev+sd*w*.22,c+sd*w*.18,c-sd*w*.18]); Fc.append([k,k+1,k+2,k+3])
            prev=c
        for j in range(34):
            t=.70+.30*j/34; c=p+d*(lean*h*t**2.2)+np.array([0,0,h*(t-.12*lean*t**3)]); an=r.uniform(0,2*pi); e=np.array([cos(an),sin(an),.9]); e/=np.linalg.norm(e); L=.036*(1.15-abs(t-.8)*2.4)*r.uniform(.6,1.2); sdd=np.cross(e,[.2,.5,1.]); sdd/=np.linalg.norm(sdd); k=len(V); V.extend([c,c+e*L*.5+sdd*w*.55,c+e*L,c+e*L*.5-sdd*w*.55]); Fc.append([k,k+1,k+2,k+3])
    return np.array(V),np.array(Fc)
def gcol(a,b,c,dry):
    def f(nt):
        oi=nt.nodes.new('ShaderNodeObjectInfo'); tc=nt.nodes.new('ShaderNodeTexCoord'); sp=nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Object'],sp.inputs[0]); ht=ramp(nt,sp.outputs[2],[(.0,a),(.35,b),(.85,c)]); nn=noise(nt,14,2); w=mathn(nt,'ADD',mathn(nt,'MULTIPLY',oi.outputs['Random'],.62),mathn(nt,'MULTIPLY',nn,.55)); m=nt.nodes.new('ShaderNodeMapRange'); m.inputs[1].default_value=.52; m.inputs[2].default_value=.95; nt.links.new(w,m.inputs[0]); return mixc(nt,m.outputs[0],ht,dry)
    return f
mg=mat('grass',gcol('#2B3414','#4F6A24','#7F9640','#B09A58'),rough=.55,trans=.42,spec=.35,sway=1.0); md=mat('seed',gcol('#4A4A22','#8A8447','#C3AE74','#CDB588'),rough=.7,trans=.45,spec=.2,sway=1.0)
T=[mesh(f'g{i}',*tuft(i,58,.45,1.0,.017,.13,1.0),mg,link=False) for i in range(6)]+[mesh(f's{i}',*tuft(40+i,14,.35,.7,.011,.09,.9,seeds=6),md,link=False) for i in range(3)]+[mesh(f'l{i}',*tuft(70+i,46,.5,1.0,.055,.20,1.7),mg,link=False) for i in range(2)]
# flowers: a few small stars of colour
def flower(seed,cm):
    r=np.random.default_rng(seed); V=[];Fc=[]
    for b in range(5):
        p=np.array([r.normal(0,.12),r.normal(0,.12),0]); h=r.uniform(.65,1.0); top=p+np.array([r.normal(0,.07),r.normal(0,.07),h]); n=np.array([r.normal(0,.5),r.normal(-.35,.4),1.]); n/=np.linalg.norm(n); u=np.cross(n,[1,.1,0]); u/=np.linalg.norm(u); v=np.cross(n,u)
        for j in range(7):
            a=j*2*pi/7; e=u*cos(a)+v*sin(a); q1=-u*sin(a)+v*cos(a); k=len(V); V.extend([top,top+e*.045+q1*.018+n*.006,top+e*.075+n*.010,top+e*.045-q1*.018+n*.006]); Fc.append([k,k+1,k+2,k+3])
    return np.array(V),np.array(Fc)
fl=[mesh(f'f{i}',*flower(300+i,0),mat(f'fl{i}',(lambda c:(lambda nt:ramp(nt,noise(nt,3,1),[(.2,c),(.9,c)])))(c),rough=.6,trans=.4,sway=1.0),link=False) for i,c in enumerate(['#F1EEE2','#E9C94B','#9C86C8'])]
# stones
def stone(seed):
    r=np.random.default_rng(seed); m=14; th=np.linspace(0,pi,m); ph=np.linspace(0,2*pi,2*m); A,B=np.meshgrid(ph,th); d=np.stack([np.sin(B)*np.cos(A),np.sin(B)*np.sin(A),np.cos(B)],-1); R=1+.0*A
    for k in range(9): c=r.normal(0,1,3); c/=np.linalg.norm(c); R=np.minimum(R,(.62+.3*r.random())/np.maximum((d@c),.05))
    return (d*R[...,None]*np.array([.5,.42,.32])).reshape(-1,3),grid(2*m,m)
mr=mat('stone',lambda nt:ramp(nt,noise(nt,6,8,.7),[(.3,'#3E3B36'),(.5,'#6C675E'),(.7,'#8E8877')]),rough=.9); st=[mesh(f'st{i}',*stone(i),mr,link=False) for i in range(4)]
bx=np.array([.45,-.05,.86,2.05,2.55,.30]); by=np.array([11.6,11.0,12.4,11.8,11.3,10.6]); bs=np.array([1.55,1.15,.70,1.25,.85,.70])   # the bones of the height: big rocks on its brow
N=26000 if q else 52000
yy=1.5*(17.5/1.5)**(r.random(N)**.72); xx=r.uniform(-.98,.98,N)*yy*.93; pd=np.abs(xx-path(yy)); onp=(pd<.30)&(yy<12.6); den=np.clip(.52+.34*tex(nz,xx,yy,.045),.12,1)*np.where(onp,np.clip((pd-.10)/.24,0.03,1)**1.5,1)
den=den*np.clip((np.hypot((xx-1.30)/.95,(yy-12.35)/1.25)-.42)/.30,0,1)   # trodden ground where the person stands
for a_,b_,c_ in zip(bx,by,bs): den=den*np.clip((np.hypot((xx-a_)/.50,(yy-b_)/.42)-.85*c_)/.35,.0,1)
k=r.random(N)<den; xx,yy,pd=xx[k],yy[k],pd[k]; m=len(xx); z=g(xx,yy); dry=tex(nz,xx+7,yy+3,.028)
wh=r.integers(0,6,m); u=r.random(m); wh=np.where(u<.045+.045*(dry>0.3),6+r.integers(0,3,m),wh); wh=np.where(u>.955,9+r.integers(0,2,m),wh)
sc=np.where(wh<6,r.uniform(.16,.34,m)*(1+.28*tex(nf,xx,yy,.05)),np.where(wh<9,r.uniform(.42,.72,m),r.uniform(.12,.2,m))); sc=sc*np.clip(.45+pd*1.3,.4,1.0)*np.where(yy<3.2,.72,1); sc=np.clip(sc,.06,.72); print('tufts',m)
scatter('gr',T,np.stack([xx,yy,z],-1),r.uniform(0,6.28,m),sc,wh)
NF=260 if q else 520; fy=2.2*(14/2.2)**(r.random(NF)**.7); fx=r.uniform(-.9,.9,NF)*fy*.9; kk=tex(nz,fx+3,fy,.05)>.25; fx,fy=fx[kk],fy[kk]; scatter('fw',fl,np.stack([fx,fy,g(fx,fy)],-1),r.uniform(0,6,len(fx)),r.uniform(.22,.40,len(fx)),r.choice(3,len(fx),p=[.55,.25,.2]))
NS=150; sy=2.4*(12.5/2.4)**r.random(NS); sx=np.where(r.random(NS)<.6,path(sy)+r.normal(0,.28,NS),r.uniform(-.8,.8,NS)*sy*.8); # the bones of the height: a few big rocks on its steep side
def rock(seed):
    """a weathered boulder: broken faces, ledges, a rough skin"""
    r=np.random.default_rng(seed); m=70; th=np.linspace(0,pi,m); ph=np.linspace(0,2*pi,2*m); A,B=np.meshgrid(ph,th); d=np.stack([np.sin(B)*np.cos(A),np.sin(B)*np.sin(A),np.cos(B)],-1); R=np.full(A.shape,1.02)
    for k in range(17): c=r.normal(0,1,3)*[1,1,.8]; c/=np.linalg.norm(c); R=np.minimum(R,(.60+.36*r.random())/np.maximum((d@c),.05))
    n=np.zeros_like(R)
    for o in range(5): f=3.0*1.9**o; v=r.normal(0,1,(5,3)); v/=np.linalg.norm(v,axis=1)[:,None]; n+=sum(np.sin(f*(d@q)*1.6+r.uniform(0,6.3)) for q in v)/5*.062/1.65**o
    lay=np.sin((d[...,2]*R+.25*d[...,0])*26+r.uniform(0,6)); R=R*(1+n)+.010*np.sign(lay)*np.abs(lay)**.4
    return (d*R[...,None]*np.array([.52,.44,.36])).reshape(-1,3),grid(2*m,m)
mR=mat('rock',lambda nt:mixc(nt,ramp(nt,noise(nt,2.2,6,.7),[(.46,'#000000'),(.60,'#8F8F8F')]),ramp(nt,noise(nt,9,9,.72),[(.28,'#2F2C28'),(.48,'#625C53'),(.70,'#968E80')]),ramp(nt,noise(nt,30,4,.7),[(.4,'#55593A'),(.7,'#8B8A60')])),rough=.95)
nt=mR.node_tree; b=nt.nodes.new('ShaderNodeBump'); b.inputs['Distance'].default_value=.05; b.inputs['Strength'].default_value=.7; nt.links.new(noise(nt,16,9,.72),b.inputs['Height']); nt.links.new(b.outputs[0],[x for x in nt.nodes if x.type=='BSDF_PRINCIPLED'][0].inputs['Normal'])
bigs=[mesh(f'bs{i}',*rock(60+i),mR,link=False,smooth=False) for i in range(4)]   # copies of their own: a thing can be scattered only once
scatter('bg',bigs,np.stack([bx,by,g(bx,by)+.03*bs],-1),np.array([.4,2.1,1.2,3.3,4.4,5.0]),bs,np.array([0,1,2,3,1,2]))
scatter('st',st,np.stack([sx,sy,g(sx,sy)+.01],-1),r.uniform(0,6,NS),r.gamma(2.2,.035,NS).clip(.03,.34),r.integers(0,4,NS))
if __name__=='__main__':
    passes('fg'+('p' if ph else ''),spp=20 if q else 26,albspp=12 if q else 48,which=('alb','aux','sky','front','back','side'))
    preview('fg'+('p' if ph else ''),'/tmp/fg'+('p' if ph else '')+'.png'); preview('fg'+('p' if ph else ''),'/tmp/fg'+('p' if ph else '')+'b.png',w='back')
