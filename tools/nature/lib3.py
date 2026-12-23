import bpy, numpy as np, time, os, sys
from math import *
F=1.07                      # the lens: a screen height is 1/F of the distance
PX=1300                     # points per screen height
def fresh():
    bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene; s.render.engine='CYCLES'; c=s.cycles; c.use_adaptive_sampling=True; c.adaptive_threshold=.02; c.max_bounces=5; c.diffuse_bounces=2; c.glossy_bounces=1; c.transmission_bounces=3; c.transparent_max_bounces=6; c.caustics_reflective=c.caustics_refractive=False
    s.render.film_transparent=True; s.view_settings.view_transform='Raw'; s.render.image_settings.file_format='OPEN_EXR'; s.render.image_settings.color_mode='RGBA'; s.render.image_settings.color_depth='16'; s.render.threads_mode='AUTO'; s.render.use_persistent_data=True
    w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; return s
def camera(x0,x1,up,down,px=PX,z=1.0,dof=None):
    """a level camera that sees from x0 to x1 and from `up` above the horizon to `down` below it, all in screen heights"""
    s=bpy.context.scene; cam=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',cam); s.collection.objects.link(o); s.camera=o; o.location=(0,0,z); o.rotation_euler=(pi/2,0,0)
    W=round((x1-x0)*px); H=round((up+down)*px); s.render.resolution_x=W; s.render.resolution_y=H; s.render.resolution_percentage=100
    cam.sensor_fit='HORIZONTAL'; cam.sensor_width=36; cam.lens=36*F/(x1-x0); cam.shift_x=(x0+x1)/2/(x1-x0); cam.shift_y=(up-down)/2/(x1-x0); cam.clip_end=60000; cam.clip_start=.05
    if dof: cam.dof.use_dof=True; cam.dof.focus_distance=dof[0]; cam.dof.aperture_fstop=dof[1]
    return W,H
MATS=[]
def mat(name, color, rough=.9, trans=0, tcol=None, spec=.2, sway=0):
    """color(nt) → socket"""
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); out=nt.nodes.new('ShaderNodeOutputMaterial'); col=color(nt)
    p=nt.nodes.new('ShaderNodeBsdfPrincipled'); p.inputs['Roughness'].default_value=rough; p.inputs['Specular IOR Level'].default_value=spec; nt.links.new(col,p.inputs['Base Color']); last=p.outputs[0]
    if trans:
        t=nt.nodes.new('ShaderNodeBsdfTranslucent'); hs=nt.nodes.new('ShaderNodeHueSaturation'); hs.inputs['Value'].default_value=1.5; hs.inputs['Saturation'].default_value=1.15; nt.links.new(col,hs.inputs['Color']); nt.links.new(hs.outputs[0],t.inputs[0]); mx=nt.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value=trans; nt.links.new(last,mx.inputs[1]); nt.links.new(t.outputs[0],mx.inputs[2]); last=mx.outputs[0]
    e=nt.nodes.new('ShaderNodeEmission'); nt.links.new(col,e.inputs[0]); ax=nt.nodes.new('ShaderNodeEmission'); cc=nt.nodes.new('ShaderNodeCombineColor'); nt.links.new(cc.outputs[0],ax.inputs[0]); cd=nt.nodes.new('ShaderNodeCameraData'); nt.links.new(mathn(nt,'DIVIDE',2.0,mathn(nt,'MAXIMUM',cd.outputs['View Z Depth'],2.0)),cc.inputs[1]); gg=nt.nodes.new('ShaderNodeNewGeometry'); sx=nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(gg.outputs['Normal'],sx.inputs[0]); nt.links.new(mathn(nt,'ABSOLUTE',sx.outputs[2]),cc.inputs[2])
    if callable(sway): nt.links.new(sway(nt),cc.inputs[0])
    elif sway: tc=nt.nodes.new('ShaderNodeTexCoord'); sz=nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Object'],sz.inputs[0]); mm=mathn(nt,'MINIMUM',mathn(nt,'MULTIPLY',mathn(nt,'POWER',mathn(nt,'MAXIMUM',sz.outputs[2],0.0),1.6),sway),1.0); nt.links.new(mm,cc.inputs[0])
    MATS.append((m,out,last,e.outputs[0],ax.outputs[0])); nt.links.new(last,out.inputs[0]); return m
def rgb(c): return tuple(((v/12.92) if v<=.04045 else ((v+.055)/1.055)**2.4) for v in [int(c[i:i+2],16)/255 for i in (1,3,5)])+(1,)
def ramp(nt,fac,stops):
    r=nt.nodes.new('ShaderNodeValToRGB'); el=r.color_ramp.elements
    while len(el)<len(stops): el.new(.5)
    for e,(p,c) in zip(el,stops): e.position=p; e.color=rgb(c)
    nt.links.new(fac,r.inputs[0]); return r.outputs[0]
def noise(nt,scale,detail=4,rough=.55,coord='Object',dim=None):
    tc=nt.nodes.new('ShaderNodeTexCoord'); n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=detail; n.inputs['Roughness'].default_value=rough; nt.links.new(tc.outputs[coord],n.inputs['Vector']); return n.outputs[0]
def mathn(nt,op,a,b=None,c=None):
    m=nt.nodes.new('ShaderNodeMath'); m.operation=op
    for i,v in enumerate((a,b,c)):
        if v is None: continue
        if isinstance(v,(int,float)): m.inputs[i].default_value=v
        else: nt.links.new(v,m.inputs[i])
    return m.outputs[0]
def mixc(nt,f,a,b):
    m=nt.nodes.new('ShaderNodeMix'); m.data_type='RGBA'
    I=[i for i in m.inputs if i.enabled]; 
    for s,v in zip(I,(f,a,b)):
        if isinstance(v,(int,float)): s.default_value=v
        elif isinstance(v,str): s.default_value=rgb(v)
        else: nt.links.new(v,s)
    return [o for o in m.outputs if o.enabled][0]
def mesh(name,v,f,m=None,smooth=False,link=True,uv=None):
    me=bpy.data.meshes.new(name); v=np.asarray(v,np.float32); f=np.asarray(f,np.int32); k=f.shape[1]; me.vertices.add(len(v)); me.vertices.foreach_set('co',v.ravel()); me.loops.add(f.size); me.loops.foreach_set('vertex_index',f.ravel()); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start',np.arange(0,f.size,k)); 
    try: me.polygons.foreach_set('loop_total',np.full(len(f),k))
    except Exception: pass
    if smooth: me.polygons.foreach_set('use_smooth',np.ones(len(f),bool))
    me.update(calc_edges=True); me.validate(); o=bpy.data.objects.new(name,me)
    if m: me.materials.append(m)
    if link: bpy.context.scene.collection.objects.link(o)
    return o
def scatter(name,obs,pos,rotz,scale,which,tilt=None):
    """many copies of a few things, at their places, sizes and turns (as instances: they cost almost nothing)"""
    n=len(pos); tri=np.array([[0,.0],[-.5,-.5],[.5,-.5]],np.float32)
    for k,ob in enumerate(obs):
        i=np.where(which==k)[0]
        if not len(i): continue
        # one square per copy; its size is the scale (square root of the area), its first edge the direction
        c,s=np.cos(rotz[i]),np.sin(rotz[i]); h=scale[i]/2; q=np.array([[-1,-1],[1,-1],[1,1],[-1,1]],np.float32); P=np.zeros((len(i),4,3),np.float32)
        for a,(qx,qy) in enumerate(q):
            x=(qx*c-qy*s)*h; y=(qx*s+qy*c)*h; P[:,a,0]=pos[i,0]+x; P[:,a,1]=pos[i,1]+y; P[:,a,2]=pos[i,2]+(0 if tilt is None else tilt[i,0]*x+tilt[i,1]*y)
        par=mesh(f'{name}{k}',P.reshape(-1,3),np.arange(len(i)*4).reshape(-1,4)); par.instance_type='FACES'; par.use_instance_faces_scale=True; par.instance_faces_scale=1; par.show_instancer_for_render=False
        if ob.name not in bpy.context.scene.collection.objects: bpy.context.scene.collection.objects.link(ob)
        ob.parent=par; ob.location=(0,0,0)
def sun(az,el,strength=pi,angle=1.0):
    """az: degrees to the right of straight ahead, where the sun stands"""
    l=bpy.data.lights.new('sun','SUN'); l.energy=strength; l.angle=radians(angle); o=bpy.data.objects.new('sun',l); bpy.context.scene.collection.objects.link(o); a=radians(az); e=radians(el); from mathutils import Vector
    d=Vector((sin(a)*cos(e),cos(a)*cos(e),sin(e))); o.rotation_euler=d.to_track_quat('Z','Y').to_euler(); return o
LIGHTS={'sky':None,'front':(-140,38,1.2),'back':(12,9,5),'side':(-72,16,3)}
def passes(name,which=('alb','sky','front','back'),spp=48,albspp=24,lights=LIGHTS,denoise=True):
    s=bpy.context.scene; bg=s.world.node_tree.nodes['Background']; os.makedirs('out',exist_ok=True)
    for w in which:
        t=time.time()
        for m,out,surf,em,aux in MATS: m.node_tree.links.new(em if w=='alb' else aux if w=='aux' else surf,out.inputs[0])
        for o in [o for o in bpy.data.objects if o.type=='LIGHT']: bpy.data.objects.remove(o)
        g=1.0 if w=='sky' else 0; bg.inputs[0].default_value=(1,1,1,1); bg.inputs[1].default_value=g
        if w in lights and lights[w]: sun(lights[w][0],lights[w][1],angle=lights[w][2])
        s.cycles.samples=albspp if w in ('alb','aux') else spp; s.cycles.use_denoising=denoise and w not in ('alb','aux'); s.cycles.denoiser='OPENIMAGEDENOISE'; s.cycles.denoising_prefilter='FAST'
        s.render.filepath=os.path.abspath(f'out/{name}_{w}.exr'); bpy.ops.render.render(write_still=True); print('PASS',name,w,round(time.time()-t,1),flush=True)
def load(p):
    im=bpy.data.images.load(os.path.abspath(p),check_existing=False); a=np.empty(len(im.pixels),np.float32); im.pixels.foreach_get(a); a=a.reshape(im.size[1],im.size[0],4)[::-1].copy(); bpy.data.images.remove(im); return a
def srgb(x): x=np.clip(x,0,None); return np.where(x<=.0031308,x*12.92,1.055*np.power(np.maximum(x,1e-9),1/2.4)-.055)
def preview(name,out,suns=((1.0,.85,.6),(.25,.35,.6)),w='front',bgc=(.5,.6,.75)):
    from PIL import Image
    a=load(f'out/{name}_{w}.exr'); k=load(f'out/{name}_sky.exr'); al=k[...,3:4]; c=a[...,:3]*np.array(suns[0])*1.6+k[...,:3]*np.array(suns[1]); c=c+np.array(bgc)*(1-al); Image.fromarray((np.clip(srgb(c),0,1)*255).astype(np.uint8)).save(out)
def field(p,N): return np.fromfile(p,np.float32).reshape(N,N)
def samp(h,u,v):
    N=h.shape[0]; u=np.clip(u*(N-1),0,N-1.001); v=np.clip(v*(N-1),0,N-1.001); i=u.astype(int); j=v.astype(int); a=u-i; b=v-j; return h[j,i]*(1-a)*(1-b)+h[j,i+1]*a*(1-b)+h[j+1,i]*(1-a)*b+h[j+1,i+1]*a*b
def grid(nx,ny):
    i=np.arange(nx*ny).reshape(ny,nx); return np.stack([i[:-1,:-1],i[:-1,1:],i[1:,1:],i[1:,:-1]],-1).reshape(-1,4)
