from leafy import *
q='-q' in sys.argv; ph='phone' in sys.argv; s=fresh(); W,H=camera(-(.46 if ph else .86),(.46 if ph else .86),.11,.50,px=700 if q else 2217 if ph else PX,z=0)
r=np.random.default_rng(11)
from scipy.ndimage import gaussian_filter
nz=gaussian_filter(r.normal(0,1,(512,512)),9,mode='wrap'); nz/=nz.std(); nf=gaussian_filter(r.normal(0,1,(512,512)),3,mode='wrap'); nf/=nf.std()
def tex(a,x,y,k): return samp(a,(x*k)%1.0,(y*k)%1.0)
YR=13.
# the land rises to a height on the right, where the person stands; on the left it falls to the lake
def crest(hx): return .120-.116*np.exp(-np.abs((hx-.125)/np.where(hx<.125,.104,.25))**2.15)+.007*np.sin(hx*9+1)+.0035*np.sin(hx*31)
def path(Y): return .115*12.1/F*np.clip((Y+1)/12.4,0,1)**1.6-.62*np.clip(1-Y/11.5,0,1)*np.sin(np.clip(Y,0,12)*.60-.35)-.16*np.clip(1-Y/12,0,1)
def g(X,Y):
    hx=X/np.maximum(Y,4)*F; zc=-crest(np.clip(hx,-1.2,1.2))*YR/F; t=np.clip(Y/YR,0,1); z=zc*t+(-1.32)*(1-t)-.10*np.sin(t*pi); z=z-np.where(Y>YR,.035*(Y-YR)**2+.03*(Y-YR),0)+.035*tex(nz,X,Y,.031)*np.clip(Y/5,.3,1)+.010*tex(nf,X,Y,.09)
    return z-.050*np.exp(-((X-path(Y))/.27)**4)*(Y<12.3)
n=(420,360) if q else (800,700)
y=np.linspace(.9,1,n[1]); y=1.4*(22/1.4)**np.linspace(0,1,n[1]); X=np.linspace(-1.0,1.0,n[0])[None,:]*y[:,None]; Y=np.repeat(y[:,None],n[0],1); Z=g(X,Y)
def soil(nt):
    at=nt.nodes.new('ShaderNodeAttribute'); at.attribute_name='onpath'; n2=noise(nt,24,6,.72); n3=noise(nt,3.4,5,.6); p=mathn(nt,'ADD',at.outputs['Fac'],mathn(nt,'MULTIPLY',mathn(nt,'SUBTRACT',n3,.5),.7)); m=nt.nodes.new('ShaderNodeMapRange'); m.inputs[1].default_value=.35; m.inputs[2].default_value=.62; nt.links.new(p,m.inputs[0])
    return mixc(nt,m.outputs[0],ramp(nt,n2,[(.3,'#18230D'),(.6,'#2C3D16')]),mixc(nt,mathn(nt,'MULTIPLY',n3,.8),ramp(nt,n2,[(.28,'#5C4F3E'),(.50,'#7F7059'),(.74,'#A59679')]),'#796A54'))
HW=lambda y:np.interp(y,[1.4,3,7,12.3],[.25,.24,.215,.23])   # half the width of the path
gm=mat('soil',soil,rough=.95); gr=mesh('soil',np.stack([X,Y,Z],-1).reshape(-1,3),grid(*n),gm,smooth=True); at=gr.data.attributes.new('onpath','FLOAT','POINT'); pw=np.clip((HW(Y)+.10-np.abs(X-path(Y)-.03*tex(nf,X,Y,.05)))/.16,0,1)*(Y<12.7); at.data.foreach_set('value',pw.astype(np.float32).ravel())
nt=gm.node_tree; b=nt.nodes.new('ShaderNodeBump'); b.inputs['Distance'].default_value=.016; b.inputs['Strength'].default_value=.55; nt.links.new(noise(nt,42,8,.72),b.inputs['Height']); nt.links.new(b.outputs[0],[x for x in nt.nodes if x.type=='BSDF_PRINCIPLED'][0].inputs['Normal'])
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
        oi=nt.nodes.new('ShaderNodeObjectInfo'); tc=nt.nodes.new('ShaderNodeTexCoord'); sp=nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Object'],sp.inputs[0]); ht=ramp(nt,sp.outputs[2],[(.0,a),(.35,b),(.85,c)]); nn=noise(nt,14,2); gp=nt.nodes.new('ShaderNodeNewGeometry'); big=nt.nodes.new('ShaderNodeTexNoise'); big.inputs['Scale'].default_value=.55; big.inputs['Detail'].default_value=3; nt.links.new(gp.outputs['Position'],big.inputs['Vector']); w=mathn(nt,'ADD',mathn(nt,'ADD',mathn(nt,'MULTIPLY',oi.outputs['Random'],.34),mathn(nt,'MULTIPLY',nn,.22)),mathn(nt,'MULTIPLY',big.outputs[0],.55)); m=nt.nodes.new('ShaderNodeMapRange'); m.inputs[1].default_value=.44; m.inputs[2].default_value=.80; nt.links.new(w,m.inputs[0]); return mixc(nt,m.outputs[0],ht,dry)
    return f
mg=mat('grass',gcol('#1C2C0D','#466E1C','#7C9F36','#9AAE4C'),rough=.42,trans=.45,spec=.42,sway=1.0); md=mat('seed',gcol('#2C4413','#6B8A34','#A9AE62','#B7B06C'),rough=.6,trans=.45,spec=.25,sway=1.0)
T=[mesh(f'g{i}',*tuft(i,64,.42,1.0,.0145,.17,1.25),mg,link=False) for i in range(6)]+[mesh(f's{i}',*tuft(40+i,14,.35,.7,.010,.09,.9,seeds=3),md,link=False) for i in range(3)]+[mesh(f'l{i}',*tuft(70+i,46,.5,1.0,.040,.20,1.7),mg,link=False) for i in range(2)]
# flowers: a few small stars of colour
def flower(seed,kind):
    r=np.random.default_rng(seed); V=[];Fc=[];H=[]   # H: 1 for the petals, 0 for the stem, .5 for the heart
    for b in range(1 if kind=='poppy' else 3):
        p=np.array([r.normal(0,.10),r.normal(0,.10),0])*(kind!='poppy'); h=r.uniform(.78,1.0); top=p+np.array([r.normal(0,.09),r.normal(0,.09),h]); prev=p
        for i in range(1,6):
            t=i/5; c=p*(1-t)+top*t+np.array([.05*sin(t*3),0,0]); k=len(V); V.extend([prev-[.006,0,0],prev+[.006,0,0],c+[.005,0,0],c-[.005,0,0]]); Fc.append([k,k+1,k+2,k+3]); H+=[0]*4; prev=c
        top=prev; n=np.array([r.normal(0,.45),r.normal(-.40,.35),1.]); n/=np.linalg.norm(n); u=np.cross(n,[1,.1,0]); u/=np.linalg.norm(u); v=np.cross(n,u); P=lambda a:u*cos(a)+v*sin(a)
        if kind=='poppy':
            R=.125
            for j in range(5):
                a=j*2*pi/5+r.uniform(-.15,.15); w=.78
                for i in range(4):
                    for g_ in range(4):
                        k=len(V)
                        for (q,e) in ((i,g_),(i+1,g_),(i+1,g_+1),(i,g_+1)): t=q/4; o=(e/4-.5)*2*w*(.35+.65*sin(min(1,t*1.15)*pi/2)); rr=R*t*(1-.10*o*o); V.append(top+P(a+o)*rr*(.95-.25*t*t)+n*(.075*t**1.7+.006*sin(o*9+j))); H.append(1 if t>.22 else .5)
                        Fc.append([k,k+1,k+2,k+3])
        else:
            m,R,cup=dict(daisy=(13,.062,.006),corn=(9,.050,.022),butter=(5,.046,.026))[kind]
            for j in range(m):
                a=j*2*pi/m; w=R*(.17 if kind=='daisy' else .26 if kind=='corn' else .50); e=P(a); q1=P(a+pi/2); k=len(V); V.extend([top+e*R*.18,top+e*R*.72+q1*w+n*cup*.6,top+e*R+n*cup,top+e*R*.72-q1*w+n*cup*.6]); Fc.append([k,k+1,k+2,k+3]); H+=[1]*4
            for j in range(6): k=len(V); V.extend([top+n*.012,top+P(j*pi/3)*R*.25+n*.007,top+P((j+.5)*pi/3)*R*.27+n*.007,top+P((j+1)*pi/3)*R*.25+n*.007]); Fc.append([k,k+1,k+2,k+3]); H+=[.5]*4
    return np.array(V),np.array(Fc),np.array(H,np.float32)
def fmat(name,petal,heart):
    def f(nt):
        at=nt.nodes.new('ShaderNodeAttribute'); at.attribute_name='part'; oi=nt.nodes.new('ShaderNodeObjectInfo'); c=mixc(nt,mathn(nt,'GREATER_THAN',at.outputs['Fac'],.25),'#3F6A22',heart); return mixc(nt,mathn(nt,'GREATER_THAN',at.outputs['Fac'],.75),c,ramp(nt,oi.outputs['Random'],[(.1,petal[0]),(.9,petal[1])]))
    return mat(name,f,rough=.5,trans=.42,sway=1.0)
fl=[]
for i,(kd,pt,ht) in enumerate((('poppy',('#C2140E','#E63A1E'),'#1D1512'),('poppy',('#C2140E','#E63A1E'),'#1D1512'),('daisy',('#F2F0E8','#FFFFFF'),'#E8B52A'),('corn',('#5563C9','#8088E0'),'#3B3F92'),('butter',('#EFC22A','#FFE05A'),'#D79A18'))):
    v_,f_,h_=flower(300+i,kd); o=mesh(f'f{i}',v_,f_,fmat(f'fl{i}',pt,ht),link=False)
    if len(o.data.vertices)==len(h_): at=o.data.attributes.new('part','FLOAT','POINT'); at.data.foreach_set('value',h_)
    else: print('PART?',i,len(o.data.vertices),len(h_))
    fl.append(o)
# stones
def stone(seed):
    r=np.random.default_rng(seed); m=14; th=np.linspace(0,pi,m); ph=np.linspace(0,2*pi,2*m); A,B=np.meshgrid(ph,th); d=np.stack([np.sin(B)*np.cos(A),np.sin(B)*np.sin(A),np.cos(B)],-1); R=1+.0*A
    for k in range(9): c=r.normal(0,1,3); c/=np.linalg.norm(c); R=np.minimum(R,(.62+.3*r.random())/np.maximum((d@c),.05))
    return (d*R[...,None]*np.array([.5,.42,.32])).reshape(-1,3),grid(2*m,m)
mr=mat('stone',lambda nt:ramp(nt,noise(nt,6,8,.7),[(.3,'#5E5648'),(.5,'#857A68'),(.7,'#A69A84')]),rough=.9); st=[mesh(f'st{i}',*stone(i),mr,link=False) for i in range(4)]
bx=np.array([.46,.12,2.15,2.55]); by=np.array([11.7,11.1,11.9,11.5]); bs=np.array([1.05,.62,.80,.46])   # the bones of the height: big rocks on its brow
N=34000 if q else 86000
yy=1.5*(17.5/1.5)**(r.random(N)**.72); xx=r.uniform(-.98,.98,N)*yy*.93; pd=np.abs(xx-path(yy)); edge=HW(yy)+.035*tex(nf,xx,yy,.05); onp=(pd<edge+.10)&(yy<12.6); den=np.clip(.86+.16*tex(nz,xx,yy,.045),.5,1)*np.where(onp,np.clip((pd-edge+.02)/.09,0.0,1)**1.5,1)
den=den*np.clip((np.hypot((xx-1.30)/.95,(yy-12.35)/1.25)-.42)/.30,0,1)   # trodden ground where the person stands
for a_,b_,c_ in zip(bx,by,bs): den=den*np.clip((np.hypot((xx-a_)/.50,(yy-b_)/.42)-.85*c_)/.35,.0,1)
k=r.random(N)<den; xx,yy,pd,edge=xx[k],yy[k],pd[k],edge[k]; m=len(xx); z=g(xx,yy); dry=tex(nz,xx+7,yy+3,.028)
wh=r.integers(0,6,m); u=r.random(m); wh=np.where(u<.006+.014*(dry>.8),6+r.integers(0,3,m),wh); wh=np.where(u>.975,9+r.integers(0,2,m),wh)
sc=np.where(wh<6,r.uniform(.17,.29,m)*(1+.20*tex(nf,xx,yy,.05)),np.where(wh<9,r.uniform(.30,.46,m),r.uniform(.11,.18,m))); sc=sc*np.clip(.50+(pd-edge)*1.5,.5,1.0)*np.where(yy<3.2,.85,1); sc=np.clip(sc,.06,.5); print('tufts',m)
scatter('gr',T,np.stack([xx,yy,z],-1),r.uniform(0,6.28,m),sc,wh)
NF=2600; fy=2.6*(15.5/2.6)**(r.random(NF)**.62); fx=r.uniform(-.95,.95,NF)*fy*.9; drift=tex(nz,fx+3,fy*.8,.045); lone=r.random(NF)<.05; kk=((drift>.55)|lone)&(np.abs(fx-path(fy))>.46)&(np.hypot(fx-1.30,fy-12.35)>.9)
for a_,b_,c_ in zip(bx,by,bs): kk&=np.hypot(fx-a_,fy-b_)>.7*c_
fx,fy=fx[kk],fy[kk]; k2=len(fx); kd=np.where(tex(nz,fx+11,fy,.05)>-.1,r.choice(5,k2,p=[.38,.36,.14,.05,.07]),r.choice(5,k2,p=[.07,.06,.50,.17,.20])); print('flowers',k2); scatter('fw',fl,np.stack([fx,fy,g(fx,fy)],-1),r.uniform(0,6,k2),np.where(kd<2,r.uniform(.21,.31,k2),r.uniform(.21,.30,k2)),kd)
NS=70; sy=2.4*(12.5/2.4)**r.random(NS); sx=np.where(r.random(NS)<.6,path(sy)+r.normal(0,.28,NS),r.uniform(-.8,.8,NS)*sy*.8); # the bones of the height: a few big rocks on its steep side
def rock(seed):
    """a weathered boulder: broken faces, ledges, a rough skin"""
    r=np.random.default_rng(seed); m=70; th=np.linspace(0,pi,m); ph=np.linspace(0,2*pi,2*m); A,B=np.meshgrid(ph,th); d=np.stack([np.sin(B)*np.cos(A),np.sin(B)*np.sin(A),np.cos(B)],-1); R=np.full(A.shape,1.02)
    for k in range(17): c=r.normal(0,1,3)*[1,1,.8]; c/=np.linalg.norm(c); R=np.minimum(R,(.60+.36*r.random())/np.maximum((d@c),.05))
    n=np.zeros_like(R)
    for o in range(5): f=3.0*1.9**o; v=r.normal(0,1,(5,3)); v/=np.linalg.norm(v,axis=1)[:,None]; n+=sum(np.sin(f*(d@q)*1.6+r.uniform(0,6.3)) for q in v)/5*.062/1.65**o
    lay=np.sin((d[...,2]*R+.25*d[...,0])*26+r.uniform(0,6)); R=R*(1+n)+.010*np.sign(lay)*np.abs(lay)**.4
    return (d*R[...,None]*np.array([.52,.44,.36])).reshape(-1,3),grid(2*m,m)
mR=mat('rock',lambda nt:mixc(nt,ramp(nt,noise(nt,2.2,6,.7),[(.46,'#000000'),(.60,'#8F8F8F')]),ramp(nt,noise(nt,9,9,.72),[(.28,'#3C372F'),(.48,'#726A5C'),(.70,'#A79C88')]),ramp(nt,noise(nt,30,4,.7),[(.4,'#55593A'),(.7,'#8B8A60')])),rough=.95)
nt=mR.node_tree; b=nt.nodes.new('ShaderNodeBump'); b.inputs['Distance'].default_value=.05; b.inputs['Strength'].default_value=.7; nt.links.new(noise(nt,16,9,.72),b.inputs['Height']); nt.links.new(b.outputs[0],[x for x in nt.nodes if x.type=='BSDF_PRINCIPLED'][0].inputs['Normal'])
bigs=[mesh(f'bs{i}',*rock(60+i),mR,link=False,smooth=False) for i in range(4)]   # copies of their own: a thing can be scattered only once
scatter('bg',bigs,np.stack([bx,by,g(bx,by)+.03*bs],-1),np.array([.4,2.1,3.3,4.4]),bs,np.array([0,1,3,2]))
scatter('st',st,np.stack([sx,sy,g(sx,sy)+.01],-1),r.uniform(0,6,NS),r.gamma(2.0,.022,NS).clip(.02,.13),r.integers(0,4,NS))
if __name__=='__main__':
    the_tree(False,q)
    passes('fg'+('p' if ph else ''),spp=12 if q else 16,albspp=8 if q else 16,which=('front','back','side') if 'rest' in sys.argv else ('alb','aux','sky','front','back','side'))
    preview('fg'+('p' if ph else ''),'/tmp/fg'+('p' if ph else '')+'.png'); preview('fg'+('p' if ph else ''),'/tmp/fg'+('p' if ph else '')+'b.png',w='back')
