from trees import *
from leafy import grow,wood,leaves,bark,green
q='-q' in sys.argv; ph='phone' in sys.argv; s=fresh(); W,H=camera(-(.46 if ph else .86),(.46 if ph else .86),.17,.010,px=700 if q else 2217 if ph else PX,z=2)
h=field('hill.f32',800)
def shore(a): return 640+150*np.sin(a*5.1+.6)+90*np.sin(a*11.3+2)+38*np.sin(a*27+1)+14*np.sin(a*61)-250*np.exp(-((a+.215)/.075)**2)-120*np.exp(-((a+.42)/.12)**2)-150*np.exp(-((a-.36)/.10)**2)
from scipy.ndimage import gaussian_filter
_r=np.random.default_rng(5)
def fld(sig): a=gaussian_filter(_r.normal(0,1,(1024,1024)).astype(np.float32),sig,mode='wrap'); return a/a.std()
H1,H2,H3=fld(46),fld(19),fld(7)
def tx(a,x,y,L): return samp(a,(x/L)%1.0,(y/L)%1.0)
def fz(X,Y):
    a=X/Y; d=Y-shore(a); up=np.clip(d/900,0,1); up=up*up*(3-2*up); far_=np.clip((Y-900)/2700,0,1)
    roll=26*tx(H1,X,Y,9000)*up+15*tx(H2,X,Y,9000)*up*(1+1.2*far_)+3.2*tx(H3,X,Y,9000)*np.clip(d/300,0,1)
    side=74*np.exp(-((a+.37)/.17)**2)+52*np.exp(-((a-.37)/.15)**2)+20*np.exp(-((a+.05)/.10)**2)+60*np.exp(-((a+.80)/.2)**2)+60*np.exp(-((a-.80)/.2)**2)
    return -1.5+np.clip(d/26,-1,1)*2.0+up*(22+side*(.55+1.25*far_)+66*far_)+roll
n=(500,300) if q else (1100,700)
t=np.linspace(0,1,n[1]); y=140*(4600/140)**t; X=np.linspace(-.9,.9,n[0])[None,:]*y[:,None]; Y=np.repeat(y[:,None],n[0],1); Z=fz(X,Y)
def ground(nt):
    n1=noise(nt,.0085,6,.62); n2=noise(nt,.06,5,.65); g=nt.nodes.new('ShaderNodeNewGeometry'); pz=nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(g.outputs['Position'],pz.inputs[0]); w=mathn(nt,'ADD',mathn(nt,'MULTIPLY',n1,.78),mathn(nt,'MULTIPLY',n2,.22))
    c=ramp(nt,w,[(.34,'#243A16'),(.44,'#3C5A20'),(.53,'#58792B'),(.66,'#7C9440')]); m=nt.nodes.new('ShaderNodeMapRange'); m.inputs[1].default_value=.15; m.inputs[2].default_value=.9; nt.links.new(pz.outputs[2],m.inputs[0]); return mixc(nt,m.outputs[0],'#8D8468',c)
mesh('land',np.stack([X,Y,Z],-1).reshape(-1,3),grid(*n),mat('ground',ground),smooth=True)
r=np.random.default_rng(3); N=60000; a=r.uniform(-.88,.88,N); yy=300*(4300/300)**(r.random(N)**.72); x=a*yy; z=fz(x,yy); d=yy-shore(a)
wood_=tx(H2,x+900,yy+300,5200)+.5*tx(H3,x,yy,5200); hedge=np.abs(tx(H2,x+2500,yy,7000))<.035
p=np.where(wood_>1.55,.50,0)+np.where(hedge&(d>30),.22,0)+.010+.05*((d>6)&(d<40)); keep=(z>.7)&(d>5)&(r.random(N)<p); x,yy,z,d=x[keep],yy[keep],z[keep],d[keep]; m=len(x); print('trees',m)
# four round trees with real leaves, made smaller; far away only their shape is seen
kinds2=[]
for i,(sd,R) in enumerate(((3,2.5),(8,2.35),(21,2.7),(34,2.2))):
    t_=grow(sd,h=5.4,R=R,trunk=.7,N=2600,step=.2); v1,f1=wood(*t_[:3],sides=4); v2,f2=leaves(t_[0],t_[1],t_[3],t_[4],sd,per=9,size=.26,thin=4); k=5.4
    o=mesh(f'rt{i}',np.concatenate([v1,v2])/k,np.concatenate([f1,f2+len(v1)]),mat(f'round{i}',leafcol([(.1,'#2F5520'),(.45,'#4A7629'),(.75,'#648F35'),(.95,'#88A648')]),rough=.7,trans=.42),link=False); kinds2.append(o)
ht=r.gamma(12,1.0,m).clip(6,20)*np.where(wood_[keep]>1.55,1.15,1.0); scatter('t',kinds2,np.stack([x,yy,z-.3],-1),r.uniform(0,6.28,m),ht,r.integers(0,4,m))
passes('mid'+('p' if ph else ''),spp=16 if q else 64,albspp=8 if q else 32,which=('alb','sky','front','back','side'))
preview('mid'+('p' if ph else ''),'/tmp/mid'+('p' if ph else '')+'.png'); preview('mid'+('p' if ph else ''),'/tmp/mid'+('p' if ph else '')+'b.png',w='back')
