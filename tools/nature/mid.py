from trees import *
q='-q' in sys.argv; ph='phone' in sys.argv; s=fresh(); W,H=camera(-(.46 if ph else .86),(.46 if ph else .86),.17,.010,px=600 if q else 2000 if ph else PX,z=2)
h=field('hill.f32',800)
def shore(a): return 640+150*np.sin(a*5.1+.6)+90*np.sin(a*11.3+2)+38*np.sin(a*27+1)+14*np.sin(a*61)-260*np.exp(-((a+.30)/.10)**2)-150*np.exp(-((a-.36)/.10)**2)
def fz(X,Y):
    a=X/Y; d=Y-shore(a); env=.26+.55*np.exp(-((a+.36)/.15)**2)+.34*np.exp(-((a-.34)/.13)**2)+.30*np.exp(-((a+.75)/.2)**2)-.16*np.exp(-((a-.03)/.12)**2)
    g=samp(h,.5+X/4200,.08+(Y-150)/4600); up=np.clip(d/420,0,1); up=up*up*(3-2*up); return -1.5+np.clip(d/30,-1,1)*2.0+up*(g*.34*env+22*env)
n=(500,300) if q else (1100,700)
t=np.linspace(0,1,n[1]); y=140*(3600/140)**t; X=np.linspace(-.9,.9,n[0])[None,:]*y[:,None]; Y=np.repeat(y[:,None],n[0],1); Z=fz(X,Y)
def ground(nt):
    n1=noise(nt,.05,6,.6); g=nt.nodes.new('ShaderNodeNewGeometry'); pz=nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(g.outputs['Position'],pz.inputs[0]); c=ramp(nt,n1,[(.3,'#2E3520'),(.5,'#4A4C2B'),(.72,'#6F6540')]); m=nt.nodes.new('ShaderNodeMapRange'); m.inputs[1].default_value=.2; m.inputs[2].default_value=1.3; nt.links.new(pz.outputs[2],m.inputs[0]); return mixc(nt,m.outputs[0],'#7D7461',c)
mesh('land',np.stack([X,Y,Z],-1).reshape(-1,3),grid(*n),mat('ground',ground),smooth=True)
r=np.random.default_rng(3); N=60000 if q else 90000; a=r.uniform(-.88,.88,N); yy=150*(3400/150)**(r.random(N)**.8); x=a*yy; z=fz(x,yy); d=yy-shore(a)
from numpy import sin as S
clump=.5+.5*S(x*.021+1.3*S(yy*.013))*S(yy*.017+1.7*S(x*.011)); clear=.5+.5*S(x*.0063+2.1)*S(yy*.0071+.4)
keep=(z>.9)&(d>4)&(r.random(N)<np.clip(.10+1.05*clump*clear+.22*(d>200),0,1)); x,yy,z,d=x[keep],yy[keep],z[keep],d[keep]; m=len(x); print('trees',m)
which=np.where(r.random(m)<np.clip(.20-.0002*d,.05,.3),5+r.integers(0,3,m),r.integers(0,5,m)); ht=np.where(which>=5,r.uniform(7,13,m),r.gamma(9,1.75,m).clip(6,27)); 
scatter('t',kinds(.7 if q else 1.0),np.stack([x,yy,z-.4],-1),r.uniform(0,6.28,m),ht,which)
passes('mid'+('p' if ph else ''),spp=16 if q else 72,albspp=8 if q else 48,which=('sky','front','back') if q else ('alb','sky','front','back','side'))
preview('mid'+('p' if ph else ''),'/tmp/mid'+('p' if ph else '')+'.png'); preview('mid'+('p' if ph else ''),'/tmp/mid'+('p' if ph else '')+'b.png',w='back')
