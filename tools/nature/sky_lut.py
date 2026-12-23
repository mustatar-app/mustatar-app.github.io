import bpy, numpy as np, time, sys
from math import radians, pi
# the colour of a clear sky, worked out physically (multiple scattering, ozone), for many heights of the sun.
# view: what a person sees: 70 degrees across, from the horizon to 62 degrees up; the sun is straight ahead (azimuth 0)
s=bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
s.render.engine='CYCLES'; s.cycles.samples=1; s.cycles.use_denoising=False; s.cycles.pixel_filter_type='BOX'; s.view_settings.view_transform='Raw'
w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; nt=w.node_tree; sky=nt.nodes.new('ShaderNodeTexSky'); bg=nt.nodes['Background']; nt.links.new(sky.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=1
sky.sky_type='MULTIPLE_SCATTERING'; sky.sun_disc=False; sky.altitude=300; sky.aerosol_density=1.0; sky.ozone_density=1.0; sky.air_density=1
cam=bpy.data.cameras.new('c'); cam.type='PANO'; 
try: cam.panorama_type='EQUIRECTANGULAR'
except Exception: cam.cycles.panorama_type='EQUIRECTANGULAR'
o=bpy.data.objects.new('c',cam); bpy.context.collection.objects.link(o); o.rotation_euler=(pi/2,0,0); s.camera=o   # looks to +Y
W,H=64,64; tgt=cam if hasattr(cam,'longitude_min') else cam.cycles
tgt.longitude_min=radians(0); tgt.longitude_max=radians(180); tgt.latitude_min=0; tgt.latitude_max=radians(62)
s.render.resolution_x=W; s.render.resolution_y=H; s.render.resolution_percentage=100
s.render.image_settings.file_format='OPEN_EXR'; s.render.image_settings.color_depth='32'
E=[-14,-10,-7,-5,-3.5,-2,-1,0,1,2,3.5,5,8,12,18,26,40,60]
out=[]
for e in E:
    sky.sun_elevation=radians(e); sky.sun_rotation=0
    s.render.filepath=f'/tmp/lut.exr'; bpy.ops.render.render(write_still=True)
    im=bpy.data.images.load('/tmp/lut.exr',check_existing=False); a=np.array(im.pixels[:],dtype=np.float32).reshape(H,W,4)[:,:,:3]; bpy.data.images.remove(im); out.append(a)
    print(e, a[2,0], a[H//2,0], a[-3,0], a[2,-1])
np.savez('sky_lut.npz',E=np.array(E),L=np.array(out))
