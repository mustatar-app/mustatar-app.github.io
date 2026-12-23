from lib3 import *
q='-q' in sys.argv; ph='phone' in sys.argv; s=fresh(); W,H=camera(-(.46 if ph else .86),(.46 if ph else .86),.19,.004,px=700 if q else 2217 if ph else PX,z=2)
h=field('mtn.f32',800); from scipy.ndimage import gaussian_filter
# the fine cutting of the rock, below what the rivers of uplift.c can show: sharp ribs and gullies at 200, 90 and 40 metres
rr=np.random.default_rng(4); M=2048; CELL=13500/M*1.0
def ribs(sig,seed): a=gaussian_filter(np.random.default_rng(seed).normal(0,1,(M,M)).astype(np.float32),sig,mode='wrap'); a/=a.std(); return 1-np.minimum(np.abs(a)*1.35,1.9)
R1,R2,R3=ribs(11,1),ribs(4.6,2),ribs(2.0,3)
def fine(X,Y,k=1.0):
    u=((X+.10*Y)/13500*k)%1.0; v=(Y/13500*.62*k)%1.0; return 24*samp(R1,u,v)+13*samp(R2,u,v)+6.5*samp(R3,u,v)
# a fan-shaped piece of land seen from the lake: fine near, coarse far
def land(d0,d1,nx,ny,f): 
    t=np.linspace(0,1,ny); y=d0*(d1/d0)**t; X=np.linspace(-1,1,nx)[None,:]*y[:,None]*(.50 if ph else .90); Y=np.repeat(y[:,None],nx,1); Z=f(X,Y); return X,Y,Z
def col(nt):
    g=nt.nodes.new('ShaderNodeNewGeometry'); sep=nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(g.outputs['Normal'],sep.inputs[0]); pz=nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(g.outputs['Position'],pz.inputs[0])
    n1=noise(nt,.004,8,.62); n2=noise(nt,.03,6,.65); up=mathn(nt,'ADD',sep.outputs[2],mathn(nt,'MULTIPLY',mathn(nt,'SUBTRACT',n2,.5),.35))
    rock=ramp(nt,n2,[(.22,'#42464A'),(.45,'#5D6163'),(.62,'#777A78'),(.8,'#8E8F8A')]); alt=mathn(nt,'ADD',mathn(nt,'DIVIDE',pz.outputs[2],1100),mathn(nt,'MULTIPLY',mathn(nt,'SUBTRACT',n1,.5),.7))
    green=ramp(nt,mathn(nt,'ADD',alt,mathn(nt,'MULTIPLY',mathn(nt,'SUBTRACT',noise(nt,.011,7,.7),.5),.5)),[(.10,'#24381A'),(.30,'#3A5524'),(.46,'#577334'),(.72,'#76834A')]); veg=nt.nodes.new('ShaderNodeMapRange'); veg.inputs[1].default_value=.40; veg.inputs[2].default_value=.62; nt.links.new(up,veg.inputs[0]); c=mixc(nt,veg.outputs[0],rock,green)
    sn=nt.nodes.new('ShaderNodeMapRange'); sn.inputs[1].default_value=1.02; sn.inputs[2].default_value=1.22; nt.links.new(alt,sn.inputs[0]); st=nt.nodes.new('ShaderNodeMapRange'); st.inputs[1].default_value=.55; st.inputs[2].default_value=.75; nt.links.new(up,st.inputs[0]); return mixc(nt,mathn(nt,'MULTIPLY',sn.outputs[0],st.outputs[0]),c,'#E8EDF2')
def col2(nt):
    # far away the air itself has already taken most of its colour
    g=nt.nodes.new('ShaderNodeNewGeometry'); sep=nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(g.outputs['Normal'],sep.inputs[0]); pz=nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(g.outputs['Position'],pz.inputs[0]); n2=noise(nt,.006,8,.7); a=mathn(nt,'ADD',mathn(nt,'DIVIDE',pz.outputs[2],2600),mathn(nt,'MULTIPLY',mathn(nt,'SUBTRACT',n2,.5),.55)); st=mathn(nt,'ADD',sep.outputs[2],mathn(nt,'MULTIPLY',mathn(nt,'SUBTRACT',noise(nt,.02,6,.7),.5),.5))
    s1=nt.nodes.new('ShaderNodeMapRange'); s1.inputs[1].default_value=.30; s1.inputs[2].default_value=.62; nt.links.new(a,s1.inputs[0]); s2=nt.nodes.new('ShaderNodeMapRange'); s2.inputs[1].default_value=.42; s2.inputs[2].default_value=.62; nt.links.new(st,s2.inputs[0]); return mixc(nt,mathn(nt,'MULTIPLY',s1.outputs[0],s2.outputs[0]),ramp(nt,n2,[(.3,'#5E6B78'),(.7,'#8491A0')]),'#EEF2F6')
m=mat('mount',col,rough=.95)
def f1(X,Y):
    X=X-.072*Y   # the peak a little left of the middle, the gap behind the person
    z=samp(h,.5+X/13500,.10+(Y-5200)/11800); a=X/Y; env=.52+.40*np.exp(-((a+.20)/.10)**2)+.16*np.exp(-((a+.04)/.09)**2)+.34*np.exp(-((a+.38)/.12)**2)+.42*np.exp(-((a-.30)/.13)**2)+.6*np.exp(-((a+.62)/.2)**2)+.5*np.exp(-((a-.68)/.14)**2)-.22*np.exp(-((a-.055)/.065)**2); up=np.clip((Y-5200)/900,0,1); z=z*env*1.02; return z*up*.86+fine(X,Y)*np.clip(z/520,.06,.62)*up-15
# a higher range far behind, white with snow, seen over the low hills
def f2(X,Y): a=X/Y; z=samp(h,(.18+X/30000)%1,.06+(Y-17000)/26000); env=.55+1.05*np.exp(-((a-.125)/.080)**2)+.75*np.exp(-((a-.30)/.07)**2)+.55*np.exp(-((a+.02)/.05)**2)+.6*np.exp(-((a-.55)/.2)**2)+.5*np.exp(-((a+.6)/.2)**2); up=np.clip((Y-17000)/2500,0,1); return z*env*2.45*up+fine(X,Y,.55)*2.2*np.clip(z/500,.1,1)*up-60
n=(900,560) if q else (1500,1050) if ph else (1900,900)
X,Y,Z=land(5200,15500,*n,f1); mesh('m1',np.stack([X,Y,Z],-1).reshape(-1,3),grid(*n),m,smooth=True)
n=(700,300) if q else (1000,520) if ph else (1300,480); X,Y,Z=land(17000,33000,*n,f2); mesh('m2',np.stack([X,Y,Z],-1).reshape(-1,3),grid(*n),mat('snowy',col2,rough=.95),smooth=True)
for mm,sc,ds in ((bpy.data.materials['mount'],.035,16.),(bpy.data.materials['snowy'],.012,34.)):   # the grain of the rock, too small for the shape itself
    nt=mm.node_tree; b=nt.nodes.new('ShaderNodeBump'); b.inputs['Distance'].default_value=ds; b.inputs['Strength'].default_value=.42; nt.links.new(noise(nt,sc,9,.68),b.inputs['Height']); nt.links.new(b.outputs[0],[x for x in nt.nodes if x.type=='BSDF_PRINCIPLED'][0].inputs['Normal'])
passes('far'+('p' if ph else ''),spp=16 if q else 64,albspp=8 if q else 32,which=('alb','sky','front','back','side'))
preview('far'+('p' if ph else ''),'/tmp/far'+('p' if ph else '')+'.png'); preview('far'+('p' if ph else ''),'/tmp/far'+('p' if ph else '')+'b.png',w='back')
