from lib3 import *
q='-q' in sys.argv; ph='phone' in sys.argv; s=fresh(); W,H=camera(-(.46 if ph else .86),(.46 if ph else .86),.19,.004,px=600 if q else 2000 if ph else PX,z=2)
h=field('mtn.f32',800); from scipy.ndimage import gaussian_filter
# a fan-shaped piece of land seen from the lake: fine near, coarse far
def land(d0,d1,nx,ny,f): 
    t=np.linspace(0,1,ny); y=d0*(d1/d0)**t; X=np.linspace(-1,1,nx)[None,:]*y[:,None]*.95; Y=np.repeat(y[:,None],nx,1); Z=f(X,Y); return X,Y,Z
def col(nt):
    g=nt.nodes.new('ShaderNodeNewGeometry'); sep=nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(g.outputs['Normal'],sep.inputs[0]); pz=nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(g.outputs['Position'],pz.inputs[0])
    n1=noise(nt,.004,8,.62); n2=noise(nt,.03,6,.65); up=mathn(nt,'ADD',sep.outputs[2],mathn(nt,'MULTIPLY',mathn(nt,'SUBTRACT',n2,.5),.35))
    rock=ramp(nt,n2,[(.25,'#4A4640'),(.5,'#6E675D'),(.75,'#8B8375')]); alt=mathn(nt,'ADD',mathn(nt,'DIVIDE',pz.outputs[2],1100),mathn(nt,'MULTIPLY',mathn(nt,'SUBTRACT',n1,.5),.7))
    green=ramp(nt,alt,[(.12,'#25351F'),(.38,'#3E4A2A'),(.62,'#6B6745')]); veg=nt.nodes.new('ShaderNodeMapRange'); veg.inputs[1].default_value=.62; veg.inputs[2].default_value=.80; nt.links.new(up,veg.inputs[0]); c=mixc(nt,veg.outputs[0],rock,green)
    sn=nt.nodes.new('ShaderNodeMapRange'); sn.inputs[1].default_value=.80; sn.inputs[2].default_value=.98; nt.links.new(alt,sn.inputs[0]); st=nt.nodes.new('ShaderNodeMapRange'); st.inputs[1].default_value=.55; st.inputs[2].default_value=.75; nt.links.new(up,st.inputs[0]); return mixc(nt,mathn(nt,'MULTIPLY',sn.outputs[0],st.outputs[0]),c,'#E8EDF2')
m=mat('mount',col,rough=.95)
def f1(X,Y):
    z=samp(h,.5+X/13500,.10+(Y-5200)/11800); a=X/Y; env=.50+.78*np.exp(-((a+.175)/.085)**2)+.50*np.exp(-((a+.055)/.095)**2)+.30*np.exp(-((a+.30)/.12)**2)+.55*np.exp(-((a-.27)/.13)**2)+.6*np.exp(-((a+.62)/.2)**2)+.5*np.exp(-((a-.68)/.14)**2)-.22*np.exp(-((a-.055)/.065)**2); return z*env*1.02*np.clip((Y-5200)/900,0,1)-15
n=(700,420) if q else (1500,900)
X,Y,Z=land(5200,15500,*n,f1); mesh('m1',np.stack([X,Y,Z],-1).reshape(-1,3),grid(*n),m,smooth=True)
passes('far'+('p' if ph else ''),spp=16 if q else 64,albspp=8 if q else 32,which=('sky','front','back') if q else ('alb','sky','front','back','side'))
preview('far'+('p' if ph else ''),'/tmp/far'+('p' if ph else '')+'.png'); preview('far'+('p' if ph else ''),'/tmp/far'+('p' if ph else '')+'b.png',w='back')
