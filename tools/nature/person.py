# who stands in the place, seen from behind. No word: a white thobe above the ankle, a white cap, a wool shawl · plain: without the shawl ·
# jacket: the figure of Inetaf, a dark parka with a fur hood and a golden scarf · umbrella: for the rain · close: a quick look from near by
from lib3 import *
import body as B
from scipy.spatial import ConvexHull
from scipy.ndimage import gaussian_filter
KIND='umbrella' if 'umbrella' in sys.argv else 'pockets'; q='-q' in sys.argv
def tube(path,rad,n=36,closed=False):
    path=np.array(path); T=np.gradient(path,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]; up=np.array([0,0,1.]); V=[]; ref=np.cross(T[0],[.1,1,.2]); ref/=np.linalg.norm(ref)
    for p,t,r in zip(path,T,rad):
        ref=ref-t*(ref@t); ref/=np.linalg.norm(ref); b=np.cross(t,ref)
        for k in range(n): a=2*pi*k/n; V.append(p+(ref*cos(a)+b*sin(a))*r)
    return np.array(V),wrapgrid(len(path),n)
def wrapgrid(m,n): i=np.arange(m*n).reshape(m,n); j=np.roll(i,-1,1); return np.stack([i[:-1],j[:-1],j[1:],i[1:]],-1).reshape(-1,4)
def spl(p,n):
    from scipy.interpolate import CubicSpline
    p=np.array(p); t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]; return CubicSpline(t,p)(np.linspace(0,t[-1],n))
def cloth(o,pin,frames=70,quality=8,stiff=18,wind=0):
    g=o.vertex_groups.new(name='pin')
    for v,w in enumerate(pin):
        if w>0: g.add([v],float(w),'REPLACE')
    m=o.modifiers.new('cloth','CLOTH'); c=m.settings; c.quality=quality; c.mass=.35; c.tension_stiffness=stiff; c.compression_stiffness=stiff; c.shear_stiffness=6; c.bending_stiffness=1.2; c.air_damping=2; c.vertex_group_mass='pin'; m.collision_settings.distance_min=.006; m.collision_settings.use_self_collision=False; m.point_cache.frame_end=frames; return m
def xyz(nt,i): tc=nt.nodes.new('ShaderNodeTexCoord'); sp=nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Object'],sp.inputs[0]); return sp.outputs[i]
T00=time.time(); PZ=12.1; AT=(.115*PZ/F,PZ); GZ=-.020*PZ/F   # where he stands on the hill of fg.py
WEAR=next((w for w in ('plain','jacket') if w in sys.argv),'shawl')
def slab(pts,z):
    w=.022
    while True:
        s=pts[np.abs(pts[:,2]-z)<w][:,:2]
        if len(s)>=14 and s[:,0].min()<-.02 and s[:,0].max()>.02: return s
        w*=1.4
def thobeshape(P,arm):
    nT,nZ=200,165; Zt,Zb=1.515,.135; th=np.linspace(0,2*pi,nT,endpoint=False); zz=np.linspace(Zt,Zb,nZ); R=np.zeros((nZ,nT)); cy=np.zeros(nZ); pts=P[~arm]
    for i,z in enumerate(zz): s=slab(pts,z); c=(s.max(0)+s.min(0))/2; cy[i]=c[1]
    ih=int(np.argmin(abs(zz-.92))); cy[ih:]=cy[ih]+(np.linspace(0,1,nZ-ih))*(-.005); cy=gaussian_filter(cy,8)
    for i,z in enumerate(zz):
        s=slab(pts,z)-[0,cy[i]]; h=s[ConvexHull(s).vertices]; a=np.arctan2(h[:,1],h[:,0]); h=h[np.argsort(a)]; n=np.roll(h,-1,0)
        for k,t in enumerate(th):
            u=np.array([cos(t),sin(t)]); d=n-h; den=u[0]*d[:,1]-u[1]*d[:,0]; dn=np.where(abs(den)<1e-9,1e-9,den); tt=(h[:,0]*d[:,1]-h[:,1]*d[:,0])/dn; s_=(h[:,0]*u[1]-h[:,1]*u[0])/dn; ok=(tt>0)&(s_>=-1e-6)&(s_<=1+1e-6); R[i,k]=tt[ok].max() if ok.any() else .1
    # it hangs straight down from the widest place above
    i0=int(np.argmin(abs(zz-1.36))); R[i0:]=np.maximum.accumulate(R[i0:]*np.linspace(1,1.0,nZ-i0)[:,None],0)
    R=gaussian_filter(R,(4,4),mode=('nearest','wrap')); ease=np.interp(zz,[.135,.45,.80,1.05,1.30,1.42,1.515],[.075,.055,.040,.032,.028,.020,.014]); low=np.clip((1.12-zz)/.95,0,1)[:,None]**1.2
    fold=.030*np.cos(th*7+.8)+.020*np.cos(th*11+2.1)+.014*np.cos(th*4+.3); sh=np.clip((zz-1.415)/.10,0,1)[:,None]; R=R*(1-sh)+(.088+.014*np.abs(np.cos(th))[None])*sh; R=R+ease[:,None]+fold[None]*low
    return np.stack([R*np.cos(th),R*np.sin(th)+cy[:,None],np.repeat(zz[:,None],nT,1)],-1),zz,th
def settle(obs,fr):
    s=bpy.context.scene
    for i in range(1,fr+1): s.frame_set(i)
    dg=bpy.context.evaluated_depsgraph_get()
    for o in obs: o['new']=bpy.data.meshes.new_from_object(o.evaluated_get(dg)).name
    for o in obs: o.modifiers.clear(); o.data=bpy.data.meshes[o['new']]
    s.frame_set(1)
def proxy(co,sl,P,yf,nT):
    """a light stand-in of the clothes for the outer cloth to fall on"""
    out=[]; V=np.array([v.co for v in co.data.vertices]).reshape(-1,nT,3)[::3,::4]; k=V.shape; out.append(mesh('px0',V.reshape(-1,3),wrapgrid(k[0],k[1])[:,::-1],smooth=True))   # its outer side must look outwards, or the cloth falls through
    for o in sl: V=np.array([v.co for v in o.data.vertices]).reshape(64,44,3)[::3,::4]; k=V.shape; out.append(mesh('px1',V.reshape(-1,3),wrapgrid(k[0],k[1]),smooth=True))
    nr=np.zeros(len(P)*3); y=mesh('px2',P,yf,smooth=True); y.data.vertices.foreach_get('normal',nr); y.data.vertices.foreach_set('co',(P+nr.reshape(-1,3)*.022).ravel()); y.data.update(); out.append(y)
    for o in out: hard(o,.007); o.hide_render=True
    return out
def fuse(name,obs,m,vox=.0065,it=5,th=.014):
    """several pieces become one garment, without seams or steps"""
    dg=bpy.context.evaluated_depsgraph_get(); Vs=[];Fs=[];k=0
    for o in obs:
        so=o.modifiers.new('th','SOLIDIFY'); so.thickness=th; so.offset=0
    dg=bpy.context.evaluated_depsgraph_get()
    for o in obs:
        me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.calc_loop_triangles(); v=np.zeros(len(me.vertices)*3); me.vertices.foreach_get('co',v); t=np.zeros(len(me.loop_triangles)*3,np.int32); me.loop_triangles.foreach_get('vertices',t); Vs.append(v.reshape(-1,3)); Fs.append(t.reshape(-1,3)+k); k+=len(me.vertices)
    for o in obs: bpy.data.objects.remove(o)
    o=mesh(name,np.concatenate(Vs),np.concatenate(Fs),m,smooth=True); r=o.modifiers.new('r','REMESH'); r.mode='VOXEL'; r.voxel_size=vox; r.use_smooth_shade=True; s_=o.modifiers.new('s','SMOOTH'); s_.factor=.5; s_.iterations=it; return o
def solid(o,th=.006,sm=2,sub=1):
    m=o.modifiers.new('sm','SMOOTH'); m.factor=.35; m.iterations=sm; m=o.modifiers.new('so','SOLIDIFY'); m.thickness=th; m.offset=0; m=o.modifiers.new('sub','SUBSURF'); m.levels=sub; m.render_levels=sub
def hard(o,t=.006): o.modifiers.new('col','COLLISION'); o.collision.thickness_outer=t; o.collision.damping=.8; o.collision.cloth_friction=14
def build():
    if WEAR=='jacket': return jacket()
    P,Fc,G,J,bd=B.person(KIND); W=B.json.load(open(B.D+'rigs/default_weights.mhw'))['weights']; arm=np.zeros(len(P))
    for b,l in W.items():
        if any(k in b for k in('arm','wrist','finger','metacarp')): l=np.array(l); np.add.at(arm,l[:,0].astype(int),l[:,1])
    keep=np.zeros(len(P),bool); keep[bd]=True; isarm=((arm>.35)&~((P[:,2]>1.33)&(np.abs(P[:,0])<.232)))|~keep; s=bpy.context.scene; faces=np.array([f for f,g in zip(Fc,G) if g=='body'])
    def skin(nt):
        tc=nt.nodes.new('ShaderNodeTexCoord'); sp=nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Object'],sp.inputs[0]); n=noise(nt,160,3,.7); y=mathn(nt,'ADD',sp.outputs[1],mathn(nt,'MULTIPLY',mathn(nt,'SUBTRACT',n,.5),.02)); hair=mathn(nt,'MULTIPLY',mathn(nt,'LESS_THAN',y,.055),mathn(nt,'GREATER_THAN',mathn(nt,'ADD',sp.outputs[2],mathn(nt,'MULTIPLY',mathn(nt,'SUBTRACT',n,.5),.03)),1.603)); return mixc(nt,hair,ramp(nt,n,[(.3,'#A9785A'),(.7,'#BA8A69')]),ramp(nt,n,[(.35,'#1A1411'),(.65,'#352A23')]))
    bo=mesh('body',P,faces,mat('skin',skin,rough=.6),smooth=True); hard(bo,.008)
    up=lambda z0,k:(lambda nt:mathn(nt,'MULTIPLY',mathn(nt,'MAXIMUM',mathn(nt,'SUBTRACT',z0,xyz(nt,2)),0.0),k))
    cotton=lambda nt: ramp(nt,noise(nt,520,3,.8),[(.3,'#D9D2C3'),(.7,'#ECE6DA')]); mc=mat('cotton',cotton,rough=.9,spec=.12,trans=.10,sway=up(.98,.8))
    V,zz,th=thobeshape(P,isarm); nZ,nT=V.shape[:2]; VV=V.reshape(-1,3); co=mesh('thobe',VV,wrapgrid(nZ,nT),mc,smooth=True); cloth(co,np.clip((VV[:,2]-1.31)/.10,0,1),stiff=14); co.modifiers['cloth'].settings.bending_stiffness=.5
    sl=[]
    for sd in ('L','R'):
        a,e,w=J[f'upperarm01.{sd}'],J[f'lowerarm01.{sd}'],J[f'wrist.{sd}']; inn=np.array([-.058 if a[0]>0 else .058,0,.018]); end=w+(w-e)*(.09 if not(KIND=='umbrella' and sd=='R') else -.05); path=spl([a+inn,a+(e-a)*.35,e+(np.array([0,-.012,0])),e+(end-e)*.55,end],64); rad=np.interp(np.linspace(0,1,64),[0,.05,.16,.45,.55,.9,1],[.030,.058,.080,.075,.074,.066,.062]); v,ff=tube(path,rad,44); o=mesh('sleeve'+sd,v,ff,mc,smooth=True); t=np.repeat(np.linspace(0,1,64),44); cloth(o,np.clip(np.maximum(1-t/.10,(t-.95)/.04),0,1),stiff=8); o.modifiers['cloth'].settings.bending_stiffness=.4; sl.append(o)
    settle([co]+sl,60)
    zc=P[:,2]; yf=np.array([f_ for f_,g in zip(Fc,G) if g=='body' and zc[f_].min()>1.30 and zc[f_].max()<1.560 and np.abs(P[f_][:,0]).max()<.262]); yk=mesh('yoke',P,yf,mc,smooth=True); nr=np.zeros(len(P)*3); yk.data.vertices.foreach_get('normal',nr); yk.data.vertices.foreach_set('co',(P+nr.reshape(-1,3)*.019).ravel()); yk.data.update(); m=yk.modifiers.new('sm','SMOOTH'); m.factor=.5; m.iterations=6
    print('thobe',round(time.time()-T00,1),flush=True); ms=None
    if WEAR=='shawl':
        # a wool shawl laid over both shoulders, open in front; it falls and folds by itself
        px=proxy(co,sl,P,yf,nT)
        nu,nv=190,72; u=np.linspace(0,1,nu); v=np.linspace(0,1,nv); A=radians(-90)+(u-.5)*radians(306); nk=J['neck01']; r0=.088; Ln=.66+.05*np.cos((u-.5)*2*pi); 
        AA,VV_=np.meshgrid(A,v); r=r0+VV_*Ln[None]; z=1.585-.02*VV_+.012*np.cos(AA*9)*VV_; X=nk[0]+r*np.cos(AA); Y=nk[1]+.012+r*np.sin(AA); q=np.stack([X,Y,z],-1).reshape(-1,3); shw=lambda nt: (lambda z_: ramp(nt,noise(nt,240,3,.8),[(.3,'#4E3A29'),(.7,'#785B40')]))(0)
        ms=mat('shawl',shw,rough=.95,spec=.06,sway=up(1.30,1.1)); so=mesh('shawl',q,grid(nu,nv),ms,smooth=True); pin=np.clip(1-(VV_.ravel()-.02)/.05,0,1); cloth(so,pin,stiff=10,quality=9); c=so.modifiers['cloth']; c.settings.bending_stiffness=.7; c.settings.mass=.45; c.collision_settings.distance_min=.010; c.collision_settings.collision_quality=4; settle([so],70); print('shawl',round(time.time()-T00,1),flush=True)
        # its edge has a woven band and a short fringe
        me=so.data; vv=np.zeros(len(me.vertices)*3); me.vertices.foreach_get('co',vv); vv=vv.reshape(nv,nu,3); mb=mat('band',lambda nt:ramp(nt,noise(nt,300,2,.7),[(.3,'#8E744F'),(.7,'#A98D66')]),rough=.95,spec=.05,sway=up(1.30,1.1)); me.materials.append(mb); mi=np.zeros((nv-1)*(nu-1),np.int32).reshape(nv-1,nu-1)
        for a,b in ((.925,.955),): mi[int(a*nv):int(b*nv)]=1
        if len(me.polygons)==mi.size: me.polygons.foreach_set('material_index',mi.ravel())
        solid(so,.007); e=vv[-1]; pe=vv[-3]; rg=np.random.default_rng(5); fv=[];ff=[]
        for i in np.linspace(0,nu-1.001,430):
            k=int(i); f=i-k; p=e[k]*(1-f)+e[k+1]*f; d=p-(pe[k]*(1-f)+pe[k+1]*f); d/=np.linalg.norm(d)+1e-6; d=d*.5+np.array([0,0,-.6]); L=rg.uniform(.014,.022); dx=rg.normal(0,.10); w=.0016
            for j in range(3): t=j/2; fv+=[p+d*L*t+[dx*L*t-w,0,0],p+d*L*t+[dx*L*t+w,0,0]]
            n0=len(fv)-6; ff+=[[n0+2*j,n0+2*j+1,n0+2*j+3,n0+2*j+2] for j in range(2)]
        mesh('fringe',np.array(fv),np.array(ff),ms)
        for o in px: bpy.data.objects.remove(o)
    if WEAR=='plain': fuse('thobe1',[co,yk]+sl,mc,.0058,4,.012)
    else:
        for o in [co]+sl: solid(o,.005)
        m=yk.modifiers.new('sub','SUBSURF'); m.levels=m.render_levels=2
    # shoes: plain brown leather; the ankle is seen above them
    tmp=np.zeros(len(P)*3); bf=np.array([f_ for f_,g in zip(Fc,G) if g=='body' and P[f_][:,2].max()<.105]); bt=mesh('shoes',P,bf,mat('shoes',lambda nt:mixc(nt,noise(nt,40,5,.7),'#2A1B10','#5C4029'),rough=.45,spec=.45),smooth=True); bt.data.vertices.foreach_get('normal',tmp); bt.data.vertices.foreach_set('co',(P+tmp.reshape(-1,3)*.012).ravel()); m=bt.modifiers.new('s','SOLIDIFY'); m.thickness=.008; m.offset=1; m=bt.modifiers.new('r','REMESH'); m.mode='VOXEL'; m.voxel_size=.005; m.use_smooth_shade=True; m=bt.modifiers.new('sm','SMOOTH'); m.iterations=4; m.factor=.5
    if True:
        # the cap: white cotton, low and close to the head, with a stitched band
        hd=P[bd][(P[bd,2]>1.60)]; c0=np.array([0,(hd[:,1].max()+hd[:,1].min())/2-.004,1.69]); d=hd-c0; nA,nB=192,60; A=np.linspace(0,2*pi,nA,endpoint=False); El=np.linspace(.02,pi/2,nB); cap=np.array([[(d@np.array([cos(a)*cos(e),sin(a)*cos(e),sin(e)])).max() for a in A] for e in El]); cap=gaussian_filter(cap,(4,5),mode=('nearest','wrap')); EA,AA=np.meshgrid(El,A,indexing='ij'); rr=cap+.009+.0012*np.cos(AA*60)*np.cos(EA)+.0014*np.cos(EA*70); rr+= .004*np.clip((.34-EA)/.03,0,1)
        cv=np.stack([rr*np.cos(AA)*np.cos(EA),rr*np.sin(AA)*np.cos(EA),rr*np.sin(EA)*np.where(EA>1.0,1-.06*np.clip((EA-1.0)/.5,0,1),1)],-1)+c0; mk=mat('kufi',lambda nt:ramp(nt,noise(nt,260,3,.75),[(.3,'#D5CEBF'),(.7,'#F0EBE0')]),rough=.95,spec=.06); mesh('cap',cv.reshape(-1,3),wrapgrid(nB,nA),mk,smooth=True).modifiers.new('s','SOLIDIFY').thickness=.005
    bo.modifiers.clear()
    if KIND=='umbrella': umbrella(J)
    return bo
def jacket():
    """the person of Inetaf: a dark parka, a hood edged with fur, a golden knitted scarf"""
    P,Fc,G,J,bd=B.person(KIND); W=B.json.load(open(B.D+'rigs/default_weights.mhw'))['weights']; arm=np.zeros(len(P)); hand=np.zeros(len(P))
    for b,l in W.items():
        if any(k in b for k in('arm','wrist','finger','metacarp')): l=np.array(l); np.add.at(arm,l[:,0].astype(int),l[:,1])
        if any(k in b for k in('wrist','finger','metacarp')): np.add.at(hand,l[:,0].astype(int),l[:,1])
    keep=np.zeros(len(P),bool); keep[bd]=True; isarm=((arm>.35)&~((P[:,2]>1.33)&(np.abs(P[:,0])<.232)))|~keep; faces=np.array([f for f,g in zip(Fc,G) if g=='body'])
    glove=lambda nt: ramp(nt,noise(nt,160,3,.7),[(.3,'#15141A'),(.7,'#2B2933')])
    bo=mesh('body',P,faces,mat('glove',glove,rough=.7),smooth=True); hard(bo,.008)
    shell=lambda nt: ramp(nt,noise(nt,330,3,.8),[(.3,'#1C2529'),(.7,'#323E43')]); mw=mat('parka',shell,rough=.62,spec=.30)
    # the body of the parka, to the middle of the thigh, with room and weight
    nT,nZ=200,120; V,zz,th=thobeshape(P,isarm); Zt,Zb=1.515,.62; z2=np.linspace(Zt,Zb,nZ); VV=np.empty((nZ,nT,3)); 
    for k in range(nT):
        for c in range(3): VV[:,k,c]=np.interp(z2,zz[::-1],V[::-1,k,c])
    cx=VV.mean(1,keepdims=True); e=np.interp(z2,[.62,.72,.95,1.12,1.30,1.42,1.515],[-.004,.004,.012,.020,.022,.018,.014])[:,None]; d=VV-cx; d[...,2]=0; L=np.linalg.norm(d,axis=-1)[...,None]; puff=1+.0*L; VV=VV+d/np.maximum(L,1e-6)*(e[...,None]+.008*np.sin(z2[:,None,None]*46)*np.clip((1.34-z2)/.2,0,1)[:,None,None]); VV[...,2]=z2[:,None]
    q_=VV.reshape(-1,3); co=mesh('parka',q_,wrapgrid(nZ,nT),mw,smooth=True); cloth(co,np.clip((q_[:,2]-1.28)/.10,0,1),stiff=26); co.modifiers['cloth'].settings.bending_stiffness=3.0
    sl=[]
    for sd in ('L','R'):
        a,e_,w=J[f'upperarm01.{sd}'],J[f'lowerarm01.{sd}'],J[f'wrist.{sd}']; inn=np.array([-.058 if a[0]>0 else .058,0,.018]); end=w+(w-e_)*(.02 if not(KIND=='umbrella' and sd=='R') else -.05); path=spl([a+inn,a+(e_-a)*.35,e_+np.array([0,-.020,0]),e_+(end-e_)*.55,end],80); rad=np.interp(np.linspace(0,1,80),[0,.05,.16,.45,.55,.9,.96,1],[.036,.070,.094,.088,.088,.076,.060,.058])*(1+.045*np.sin(np.linspace(0,1,80)*58)*np.clip(np.linspace(0,1,80)*5,0,1)); v,ff=tube(path,rad,44); o=mesh('sleeve'+sd,v,ff,mw,smooth=True); t=np.repeat(np.linspace(0,1,80),44); cloth(o,np.clip(np.maximum(1-t/.10,(t-.93)/.05),0,1),stiff=16); o.modifiers['cloth'].settings.bending_stiffness=1.6; sl.append(o)
    settle([co]+sl,45); print('parka',round(time.time()-T00,1),flush=True)
    zc=P[:,2]; yf=np.array([f_ for f_,g in zip(Fc,G) if g=='body' and zc[f_].min()>1.28 and zc[f_].max()<1.560 and np.abs(P[f_][:,0]).max()<.245]); yk=mesh('yoke',P,yf,mw,smooth=True); nr=np.zeros(len(P)*3); yk.data.vertices.foreach_get('normal',nr); yk.data.vertices.foreach_set('co',(P+nr.reshape(-1,3)*.028).ravel()); yk.data.update(); m=yk.modifiers.new('sm','SMOOTH'); m.factor=.5; m.iterations=8
    co=fuse('parka1',[co,yk]+sl,mw,.0068,6,.018)
    dg=bpy.context.evaluated_depsgraph_get(); ce=co.evaluated_get(dg)
    def back(x,z): ok,loc,nrm,_=ce.ray_cast((x,-1.0,z),(0,1,0)); return loc.y if ok else -.14
    seam=mat('pseam',lambda nt:mixc(nt,.5,'#0E1416','#141B1E'),rough=1)
    ss=np.linspace(1.44,.64,90); mesh('seam',np.array([[sx,back(0,z)-.004,z] for z in ss for sx in (-.0022,.0022)]),np.array([[2*i,2*i+1,2*i+3,2*i+2] for i in range(89)]),seam)
    xs=np.linspace(-.150,.150,46); hs=np.linspace(-.013,.013,4); by_=np.array([back(x,1.05) for x in xs]); by_=gaussian_filter(by_,2); mesh('band',np.array([[x,by_[i]-.009-.004*(1-(h/.013)**2),1.05+h+.004*sin(x*40)] for h in hs for i,x in enumerate(xs)]),grid(46,4),mw,smooth=True).modifiers.new('s','SOLIDIFY').thickness=.006
    # the hood: up, full at the back, resting on the shoulders
    hd=P[bd][(P[bd,2]>1.60)]; c0=np.array([0,(hd[:,1].max()+hd[:,1].min())/2-.004,1.69]); dd=hd-c0; nA,nB=192,64; A=np.linspace(0,2*pi,nA,endpoint=False); El=np.linspace(-.05,pi/2,nB); cap=np.array([[(dd@np.array([cos(a)*cos(e),sin(a)*cos(e),sin(e)])).max() for a in A] for e in El]); cap=gaussian_filter(cap,(5,7),mode=('nearest','wrap')); EA,AA=np.meshgrid(El,A,indexing='ij'); bk=np.clip(-np.sin(AA),0,1); wr=.0045*np.sin(EA*9+2.2*np.cos(AA*2))*np.cos(EA)+.004*np.sin(AA*7+EA*5)*np.cos(EA)
    rr=cap+.040+.044*bk**1.3*np.cos(EA-.45)+.014*np.clip(EA,0,1)+wr*1.6; dome=np.stack([rr*np.cos(AA)*np.cos(EA),rr*np.sin(AA)*np.cos(EA),rr*np.sin(EA)],-1)+c0
    lo=[]; r0=np.linalg.norm(dome[0][:,:2]-c0[:2],axis=1); 
    for i,t in enumerate(np.linspace(1,0,26)[:-1]): z=dome[0][:,2].mean()+(1.505-dome[0][:,2].mean())*t; rad=r0*(1-.10*np.sin(pi*t))+.014*t**2+.003*np.sin(A*9+t*8)*t; cyy=c0[1]*(1-t)+(J['neck01'][1]+.01)*t; lo.append(np.stack([rad*np.cos(A)*(1+.05*t),cyy+rad*np.sin(A),np.full(nA,z)],-1))
    hood=np.r_[np.array(lo),dome]; hh=mesh('hood',hood.reshape(-1,3),wrapgrid(len(hood),nA),mw,smooth=True); hh.modifiers.new('s','SOLIDIFY').thickness=.010; m=hh.modifiers.new('sub','SUBSURF'); m.levels=m.render_levels=1
    hs_=np.linspace(.02,1.35,60); hv=np.array([[sx,0,0] for e in hs_ for sx in (-.0022,.0022)]); kb=int(np.argmin(abs(A-1.5*pi))); 
    for i,e in enumerate(hs_): p=np.array([np.interp(e,El,dome[:,kb,c]) for c in range(3)]); n_=p-c0; n_/=np.linalg.norm(n_); hv[2*i]=p+n_*.0030+[-.0022,0,0]; hv[2*i+1]=p+n_*.0030+[.0022,0,0]
    mesh('hseam',hv,np.array([[2*i,2*i+1,2*i+3,2*i+2] for i in range(59)]),seam)
    # the fur round its edge: from behind it is a soft ring of light around the head
    rg=np.random.default_rng(8); fv=[];ff=[]; cf=np.array([0,c0[1]+.075,1.678])
    for i in range(5200):
        a=rg.uniform(-.62*pi+pi/2,.62*pi+pi/2)*1.0; el=np.array([cos(a)*.152,0,sin(a)*.172]); o_=cf+el+rg.normal(0,.011,3); d_=np.array([cos(a),-.55*rg.uniform(.2,1.4),sin(a)])+rg.normal(0,.30,3); d_/=np.linalg.norm(d_); Lh=rg.uniform(.026,.052); sd_=np.cross(d_,[.1,1,.2]); sd_/=np.linalg.norm(sd_); w=.0011
        for j in range(4): t=j/3; c=o_+d_*Lh*t+np.array([0,0,-.012*t*t]); fv+=[c-sd_*w*(1-t*.8),c+sd_*w*(1-t*.8)]
        n0=len(fv)-8; ff+=[[n0+2*j,n0+2*j+1,n0+2*j+3,n0+2*j+2] for j in range(3)]
    mesh('fur',np.array(fv),np.array(ff),mat('fur',lambda nt:ramp(nt,noise(nt,60,2),[(.3,'#7A685C'),(.55,'#B49C88'),(.8,'#E2D2C0')]),rough=.8,trans=.35,spec=.2))
    # the golden scarf: twice round, its end down the back
    knit=lambda nt: ramp(nt,noise(nt,210,3,.75),[(.3,'#9C6412'),(.5,'#C98C24'),(.72,'#EBB548')]); ms=mat('gold',knit,rough=.9,spec=.08,trans=.08,sway=lambda nt:mathn(nt,'MULTIPLY',mathn(nt,'MAXIMUM',mathn(nt,'SUBTRACT',1.46,xyz(nt,2)),0.0),1.9)); nt=ms.node_tree; bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Distance'].default_value=.004; bp.inputs['Strength'].default_value=.8; wv=nt.nodes.new('ShaderNodeTexWave'); tc=nt.nodes.new('ShaderNodeTexCoord'); wv.inputs['Scale'].default_value=30; wv.inputs['Distortion'].default_value=3; wv.bands_direction='Z'; nt.links.new(tc.outputs['Object'],wv.inputs['Vector']); nt.links.new(wv.outputs[0],bp.inputs['Height']); nt.links.new(bp.outputs[0],[x for x in nt.nodes if x.type=='BSDF_PRINCIPLED'][0].inputs['Normal'])
    nk=J['neck01']; wrp=[]
    for t in np.linspace(0,1,170): a=-pi/2+.5+t*4*pi*.97; r1=.142+.010*sin(a*1.5+1)+.010*t; wrp.append([nk[0]+r1*cos(a)*1.08,nk[1]+.010+r1*sin(a),1.500+.026*sin(a*.5+.4)+.046*t+.010*sin(a+2)])
    v,ff=tube(wrp,np.full(170,.037),48); v=v.reshape(170,48,3); c=np.array(wrp)[:,None]; pv=v-c; fold=1+.15*np.sin(np.arange(48)*2*pi/48*5+np.linspace(0,9,170)[:,None])+.05*np.sin(np.arange(48)*2*pi/48*11+np.linspace(0,25,170)[:,None]); v=c+pv*fold[...,None]*np.array([1,1,1.15]); mesh('scarf',v.reshape(-1,3),ff,ms,smooth=True)
    n1,n2=80,28; U,T_=np.meshgrid(np.linspace(-1,1,n2),np.linspace(0,1,n1)); xw=.056+.010*T_; x=-.055+U*xw+.012*np.sin(T_*5+1); z=1.500-.42*T_; y=np.array([[back(a,min(b,1.42)) for a,b in zip(p,q)] for p,q in zip(x,z)])-.022-.010*np.cos(U*pi*2.2+T_*3)*(.4+T_)-.030*np.exp(-((T_)/.10)**2); y=gaussian_filter(y,(2,1)); mesh('tail',np.stack([x,y,z],-1).reshape(-1,3),grid(n2,n1),ms,smooth=True).modifiers.new('s','SOLIDIFY').thickness=.009
    fv=[];ff=[]
    for i in np.linspace(0,n2-1.001,44):
        k=int(i); f=i-k; p=np.array([x[-1,k]*(1-f)+x[-1,k+1]*f,y[-1,k]*(1-f)+y[-1,k+1]*f,z[-1,k]]); Lf=rg.uniform(.038,.055); dx=rg.normal(0,.007)
        for j in range(4): t=j/3; fv+=[p+[dx*t-.0020,-.002*t,-Lf*t],p+[dx*t+.0020,-.002*t,-Lf*t]]
        n0=len(fv)-8; ff+=[[n0+2*j,n0+2*j+1,n0+2*j+3,n0+2*j+2] for j in range(3)]
    mesh('fringe',np.array(fv),np.array(ff),ms)
    # trousers and boots
    from mathutils import Vector, noise as mn
    tm_=mat('trous',lambda nt:mixc(nt,noise(nt,300,3,.8),'#14181C','#2A3036'),rough=.95,spec=.1); tmp=np.zeros(len(P)*3); bt0=mesh('bt0',P,faces,smooth=True); bt0.data.vertices.foreach_get('normal',tmp); bpy.data.objects.remove(bt0)
    for sd in ('L','R'):   # straight legs of heavy cloth, with a few folds where they rest on the boots
        a,k_,f_=J[f'upperleg01.{sd}'],J[f'lowerleg01.{sd}'],J[f'foot.{sd}']; path=spl([a+[0,0,.02],a+(k_-a)*.5,k_+[0,-.004,0],k_+(f_-k_)*.55+[0,-.010,0],np.array([f_[0],f_[1]-.006,.105])],110); t=np.linspace(0,1,110); rad=np.interp(t,[0,.3,.55,.85,1],[.100,.094,.083,.080,.082]); v,ff=tube(path,rad,56); v=v.reshape(110,56,3); an=np.arange(56)*2*pi/56; ph=0 if sd=='L' else 1.7; fold=1+.055*np.sin(t[:,None]*95+1.6*np.sin(an+ph)[None]+ph)*np.clip((t-.72)/.22,0,1)[:,None]+.030*np.sin(t[:,None]*60+2.2*np.cos(an*1+ph)[None])*np.exp(-((t-.55)/.09)**2)[:,None]+.022*np.sin(an*3+t[:,None]*7+ph); v=path[:,None]+(v-path[:,None])*fold[...,None]; mesh('leg'+sd,v.reshape(-1,3),ff,tm_,smooth=True).modifiers.new('s','SOLIDIFY').thickness=.006
    bf=np.array([f_ for f_,g in zip(Fc,G) if g=='body' and P[f_][:,2].max()<.21]); bt=mesh('boots',P,bf,mat('boots',lambda nt:mixc(nt,noise(nt,40,5,.7),'#17110D','#3E2C1F'),rough=.5,spec=.4),smooth=True); bt.data.vertices.foreach_get('normal',tmp); bt.data.vertices.foreach_set('co',(P+tmp.reshape(-1,3)*.018).ravel()); m=bt.modifiers.new('s','SOLIDIFY'); m.thickness=.012; m.offset=1; m=bt.modifiers.new('r','REMESH'); m.mode='VOXEL'; m.voxel_size=.005; m.use_smooth_shade=True; m=bt.modifiers.new('sm','SMOOTH'); m.iterations=5; m.factor=.5
    bpy.data.objects.remove(bo); hf=np.array([f for f in faces if hand[f].min()>.5]); mesh('hands',P,hf,bpy.data.materials['glove'],smooth=True).modifiers.new('s','SUBSURF').render_levels=1
    if KIND=='umbrella': umbrella(J)
    return True
def umbrella(J):
    hnd=J['wrist.R']+(J['wrist.R']-J['lowerarm01.R'])*.10; ap=np.array([hnd[0]-.05,hnd[1]-.10,2.165]); ax=ap-hnd; ax/=np.linalg.norm(ax); u=np.cross(ax,[0,1,0]); u/=np.linalg.norm(u); w=np.cross(ax,u); nR,nS=26,16*8; uv=[]; Ru,Hu=.60,.235
    for i in range(nR):
        t=i/(nR-1)
        for k in range(nS): a=2*pi*k/nS; c=abs(((k%16)/16)-.5)*2; inn=1-.075*(1-c**2)*t**2; sag=.020*(1-c**2)*sin(pi*min(t,1)); r_=Ru*t*inn; hh=-Hu*(1-cos(t*1.38))/(1-cos(1.38))-sag+.028*(1-c**2)*t**3; uv.append(ap+u*r_*cos(a)+w*r_*sin(a)+ax*hh)
    mesh('umb',np.array(uv),wrapgrid(nR,nS),mat('umb',lambda nt:mixc(nt,noise(nt,12,2),*(('#A06A1B','#CF9334') if WEAR=='jacket' else ('#20302C','#35493F'))),rough=.5,trans=.22,spec=.4),smooth=True); mm=mat('metal',lambda nt:mixc(nt,.5,'#22262B','#3A4048'),rough=.35,spec=.7)
    v,ff=tube([hnd-ax*.10+(ap-hnd+ax*.15)*t for t in np.linspace(0,1,12)],np.full(12,.0055),12); mesh('shaft',v,ff,mm,smooth=True)
    for k in range(8):
        a=2*pi*k/8; pts=[ap+u*Ru*t*cos(a)+w*Ru*t*sin(a)+ax*(-Hu*(1-cos(t*1.38))/(1-cos(1.38))-.004) for t in np.linspace(0,1,14)]; v,ff=tube(pts,np.full(14,.0026),6); mesh('rib',v,ff,mm,smooth=True); v,ff=tube([ap-ax*.34+(pts[7]-(ap-ax*.34))*t for t in np.linspace(0,1,4)],np.full(4,.0022),6); mesh('str',v,ff,mm)
if __name__=='__main__':
    s=fresh(); t=time.time(); build(); print('built',round(time.time()-t,1),flush=True)
    if 'close' in sys.argv:
        cam=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',cam); s.collection.objects.link(o); s.camera=o; o.location=(.0,-5.2,1.15); o.rotation_euler=(pi/2-.02,0,0); cam.lens=75; s.render.resolution_x=560; s.render.resolution_y=1000
        n='pclose_'+WEAR; passes(n,spp=40,which=('sky','front')); preview(n,f'/tmp/p_{WEAR}.png'); sys.exit()
    gz=GZ
    for ob in list(bpy.data.objects):
        if ob.type=='MESH' and ob.parent is None: ob.location=(ob.location.x+AT[0],ob.location.y+AT[1],ob.location.z+gz)
    tr='try' in sys.argv; camera(.045,.185,.2225,.0325,px=1500 if tr else 3300,z=0); n=('person' if KIND=='pockets' else 'personu')+{'plain':'_t','jacket':'_j','shawl':''}[WEAR]
    passes(n,spp=24 if tr else 96,albspp=16 if tr else 64,which=('alb','aux','sky','front','back','side')); preview(n,f'/tmp/{n}.png')
