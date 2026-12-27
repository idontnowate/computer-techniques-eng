# عدة الرسم ثلاثي الأبعاد: أشكال وخامات وإضاءة وكاميرا موحدة لكل صور التطبيق
import bpy, math, os, time, warnings
from mathutils import Vector, Matrix, Euler
warnings.filterwarnings('ignore')
HERE=os.path.dirname(os.path.abspath(__file__)); FD=os.path.join(HERE,'..','..','fonts','')
FONTS={'lat':FD+'plex-latin-700.woff2','ar':FD+'plex-arabic-700.woff2','sym':'/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf','mono':'/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf'}
R=math.radians
def hexc(h):
    h=h.lstrip('#'); v=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple((c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4) for c in v)+(1,)
def reset():
    global SC,_mats; bpy.ops.wm.read_factory_settings(use_empty=True); SC=bpy.context.scene; _mats={}
# ===== الخامات =====
def _pr(name):
    m=bpy.data.materials.new(name); m.use_nodes=True; return m,m.node_tree.nodes['Principled BSDF']
def glass(c,rough=.06,ior=1.22,glow=0):
    m,b=_pr('glass'); b.inputs['Base Color'].default_value=hexc(c); b.inputs['Transmission Weight'].default_value=1; b.inputs['Roughness'].default_value=rough; b.inputs['IOR'].default_value=ior
    b.inputs['Coat Weight'].default_value=.6; b.inputs['Coat Roughness'].default_value=.04
    if glow: b.inputs['Emission Color'].default_value=hexc(c); b.inputs['Emission Strength'].default_value=glow
    return m
def frost(c,rough=.42,glow=.06): return glass(c,rough,1.18,glow)
def solid(c,rough=.32,coat=.55,glow=0,metal=0):
    m,b=_pr('solid'); b.inputs['Base Color'].default_value=hexc(c); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal; b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.08
    if glow: b.inputs['Emission Color'].default_value=hexc(c); b.inputs['Emission Strength'].default_value=glow
    return m
def metal(c='#dfe6f2',rough=.2): return solid(c,rough,.0,0,1)
GOLD='#ffc861'
def gold(rough=.2): return metal(GOLD,rough)
def light(c,k=3):
    m=bpy.data.materials.new('light'); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); e=nt.nodes.new('ShaderNodeEmission'); o=nt.nodes.new('ShaderNodeOutputMaterial'); e.inputs[0].default_value=hexc(c); e.inputs[1].default_value=k; nt.links.new(e.outputs[0],o.inputs[0]); return m
# ===== الأشكال =====
def _add(ob,mat,loc=(0,0,0),rot=(0,0,0)):
    if ob.name not in SC.collection.objects: SC.collection.objects.link(ob)
    if mat is not None: ob.data.materials.append(mat)
    ob.location=loc; ob.rotation_euler=[R(a) for a in rot]; return ob
def _mesh(name,v,f,mat,loc=(0,0,0),rot=(0,0,0),smooth=True):
    me=bpy.data.meshes.new(name); me.from_pydata(v,[],f); me.update()
    if smooth: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    return _add(bpy.data.objects.new(name,me),mat,loc,rot)
def _bevel(ob,w,seg=5):
    if w: m=ob.modifiers.new('b','BEVEL'); m.width=w; m.segments=seg; m.limit_method='ANGLE'; m.angle_limit=R(35); m.harden_normals=False
    ob.data.polygons.foreach_set('use_smooth',[True]*len(ob.data.polygons)); w=ob.modifiers.new('n','WEIGHTED_NORMAL'); w.keep_sharp=False; return ob
def box(sx,sy,sz,mat,loc=(0,0,0),rot=(0,0,0),bevel=.05,seg=5):
    x,y,z=sx/2,sy/2,sz/2; v=[(-x,-y,-z),(x,-y,-z),(x,y,-z),(-x,y,-z),(-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)]
    return _bevel(_mesh('box',v,[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],mat,loc,rot),bevel,seg)
def lathe(prof,mat,loc=(0,0,0),rot=(0,0,0),seg=96,close=False):
    # prof: نقاط (نصف القطر، الارتفاع). النقطة على المحور نصف قطرها 0
    v=[];f=[];n=len(prof)
    for i in range(seg):
        a=2*math.pi*i/seg; v+= [(r*math.cos(a),r*math.sin(a),z) for r,z in prof]
    for i in range(seg):
        j=(i+1)%seg
        for k in range(n if close else n-1):
            q=(k+1)%n; a,b,c,d=i*n+k,j*n+k,j*n+q,i*n+q
            if prof[k][0]<1e-6 and prof[q][0]<1e-6: continue
            f.append((a,b,c,d))
    ob=_mesh('lathe',v,f,mat,loc,rot); m=ob.modifiers.new('w','WELD'); m.merge_threshold=1e-4; return ob
def arcp(cx,cz,r,a0,a1,n=8): return [(cx+r*math.cos(R(a0+(a1-a0)*i/n)),cz+r*math.sin(R(a0+(a1-a0)*i/n))) for i in range(n+1)]
def cyl(r,h,mat,loc=(0,0,0),rot=(0,0,0),bevel=.03,seg=72,r2=None):
    r2=r if r2 is None else r2; b=min(bevel,r*.98,r2*.98,h/2.01)
    p=[(0,-h/2)]+(arcp(r-b,-h/2+b,b,-90,0,5) if b else [(r,-h/2)])+(arcp(r2-b,h/2-b,b,0,90,5) if b else [(r2,h/2)])+[(0,h/2)]
    return lathe(p,mat,loc,rot,seg)
def ball(r,mat,loc=(0,0,0),scale=(1,1,1),rot=(0,0,0)):
    o=lathe([(r*math.sin(math.pi*i/24),-r*math.cos(math.pi*i/24)) for i in range(25)],mat,loc,rot,48); o.scale=scale; return o
def torus(Rr,r,mat,loc=(0,0,0),rot=(0,0,0),seg=96):
    return lathe([(Rr+r*math.cos(2*math.pi*i/20),r*math.sin(2*math.pi*i/20)) for i in range(20)],mat,loc,rot,seg,True)
def roundpoly(pts,rad,n=6):
    # يدوّر أركان المضلع. rad رقم واحد أو قائمة لكل ركن
    out=[];N=len(pts)
    for i in range(N):
        p=Vector(pts[i]);a=Vector(pts[i-1]);b=Vector(pts[(i+1)%N]);r=rad[i] if isinstance(rad,(list,tuple)) else rad
        u=(a-p);w=(b-p);lu,lw=u.length,w.length;u.normalize();w.normalize();ang=u.angle(w)
        if r<=0 or ang>math.pi-.01: out.append(tuple(p));continue
        d=min(r/math.tan(ang/2),lu*.48,lw*.48); s=p+u*d; e=p+w*d
        for k in range(n+1): t=k/n; out.append(tuple((1-t)**2*s+2*t*(1-t)*p+t*t*e))
    return out
def plate(outer,depth,mat,loc=(0,0,0),rot=(0,0,0),bevel=.05,holes=(),seg=4,round=0):
    # شكل مستوي (x,z) بسمك depth على y، واقف مقابل الكاميرا
    c=bpy.data.curves.new('plate','CURVE'); c.dimensions='2D'; c.fill_mode='BOTH'; c.extrude=max(depth/2-bevel,0); c.bevel_depth=bevel; c.bevel_resolution=seg; c.offset=-bevel
    if round: outer=roundpoly(outer,round)
    for ring in (outer,*holes):
        s=c.splines.new('POLY'); s.points.add(len(ring)-1)
        for p,q in zip(s.points,ring): p.co=(q[0],q[1],0,1)
        s.use_cyclic_u=True
    return _curve(c,mat,loc,(rot[0]+90,rot[1],rot[2]) if False else rot,True)
def _curve(c,mat,loc,rot,stand=False,smooth_angle=32):
    # المنحني يتحول لشبكة حتى تطلع الأسطح ناعمة بلا خطوط
    o=bpy.data.objects.new('c',c); SC.collection.objects.link(o); bpy.context.view_layer.update()
    me=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
    if stand: me.transform(Matrix.Rotation(math.pi/2,4,'X'))
    ob=bpy.data.objects.new('p',me); SC.collection.objects.link(ob); me.materials.clear(); me.materials.append(mat)
    me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); me.set_sharp_from_angle(angle=R(smooth_angle)); ob.location=loc; ob.rotation_euler=[R(a) for a in rot]; return ob
def rrect(w,h,r,cx=0,cz=0): return roundpoly([(cx-w/2,cz-h/2),(cx+w/2,cz-h/2),(cx+w/2,cz+h/2),(cx-w/2,cz+h/2)],r,8)
def circ(r,cx=0,cz=0,n=48): return [(cx+r*math.cos(2*math.pi*i/n),cz+r*math.sin(2*math.pi*i/n)) for i in range(n)]
def tube(pts,r,mat,cyclic=False,smooth=True,loc=(0,0,0),rot=(0,0,0),caps=True,res=10):
    c=bpy.data.curves.new('tube','CURVE'); c.dimensions='3D'; c.bevel_depth=r; c.bevel_resolution=5; c.resolution_u=res; c.use_fill_caps=caps
    if smooth:
        s=c.splines.new('BEZIER'); s.bezier_points.add(len(pts)-1)
        for b,p in zip(s.bezier_points,pts): b.co=p; b.handle_left_type=b.handle_right_type='AUTO'
    else:
        s=c.splines.new('POLY'); s.points.add(len(pts)-1)
        for b,p in zip(s.points,pts): b.co=(*p,1)
    s.use_cyclic_u=cyclic; o=_curve(c,mat,loc,rot,False,60); 
    if caps and not cyclic: b1=ball(r,mat,pts[0]); b2=ball(r,mat,pts[-1]); return grp([o,b1,b2])
    return o
def text(s,size,depth,mat,loc=(0,0,0),rot=(0,0,0),bevel=.015,font='lat',flat=False,space=1):
    # نص مجسم واقف مقابل الكاميرا (flat=True ينام على الأرض)، ومركزه بالنص
    c=bpy.data.curves.new('txt','FONT'); c.body=s; c.font=bpy.data.fonts.load(FONTS[font],check_existing=True); c.size=size; c.extrude=max(depth/2-bevel,0); c.bevel_depth=bevel; c.offset=-bevel*.9; c.bevel_resolution=3; c.resolution_u=16; c.space_character=space; c.align_x='CENTER'; c.align_y='CENTER'
    o=_curve(c,mat,(0,0,0),(0,0,0),False,34); me=o.data; co=[v.co for v in me.vertices]; mn=[min(v[i] for v in co) for i in range(3)]; mx=[max(v[i] for v in co) for i in range(3)]
    me.transform(Matrix.Translation([-(a+b)/2 for a,b in zip(mn,mx)])); 
    if not flat: me.transform(Matrix.Rotation(math.pi/2,4,'X'))
    o.location=loc; o.rotation_euler=[R(a) for a in rot]; return o
def grp(objs,loc=(0,0,0),rot=(0,0,0),scale=1):
    e=bpy.data.objects.new('g',None); SC.collection.objects.link(e)
    for o in objs:
        if o.parent is None: o.parent=e
    e.location=loc; e.rotation_euler=[R(a) for a in rot]; e.scale=(scale,)*3 if isinstance(scale,(int,float)) else scale; return e
# ===== الإضاءة والكاميرا =====
def world(top,mid,low,k=1.0):
    w=bpy.data.worlds.new('w'); SC.world=w; w.use_nodes=True; nt=w.node_tree; bg=nt.nodes['Background']; tc=nt.nodes.new('ShaderNodeTexCoord'); sp=nt.nodes.new('ShaderNodeSeparateXYZ'); mp=nt.nodes.new('ShaderNodeMapRange'); rp=nt.nodes.new('ShaderNodeValToRGB')
    mp.inputs['From Min'].default_value=-1; nt.links.new(tc.outputs['Generated'],sp.inputs[0]); nt.links.new(sp.outputs['Z'],mp.inputs['Value']); nt.links.new(mp.outputs['Result'],rp.inputs[0]); nt.links.new(rp.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=k
    r=rp.color_ramp; r.elements[0].position=.22; r.elements[0].color=hexc(low); r.elements[1].position=.86; r.elements[1].color=hexc(top); e=r.elements.new(.52); e.color=hexc(mid)
def lamp(loc,sx,sy,power,col='#ffffff',at=(0,0,0)):
    l=bpy.data.lights.new('a','AREA'); l.shape='RECTANGLE'; l.size=sx; l.size_y=sy; l.energy=power; l.color=hexc(col)[:3]; o=bpy.data.objects.new('a',l); SC.collection.objects.link(o); o.location=loc; o.rotation_euler=(Vector(at)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=False; return o
def rig(tint,rim='#7dd3fc',warm='#ffffff',k=1.0):
    world('#ffffff',tint,'#1b1440',.85*k)
    lamp((-3.2,-4.2,5.2),3.2,3.2,420*k,warm); lamp((5.2,-1.5,2.4),1.2,4.5,240*k,rim); lamp((-5,1.8,1.2),1.2,4.5,240*k,tint); lamp((0,5,3.5),5,1.2,300*k,'#ffffff'); lamp((1.5,-6,-2.2),4,1.2,70*k,tint)
def shoot(path,size=400,spp=64,az=-28,el=20,pad=1.05,lens=80,roll=0):
    bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); pts=[]
    for o in SC.objects:
        if o.type!='MESH': continue
        e=o.evaluated_get(dg); m=e.matrix_world; pts+=[m@v.co for v in e.data.vertices]
    a,b=R(az),R(el); d=Vector((math.sin(a)*math.cos(b),-math.cos(a)*math.cos(b),math.sin(b))); q=(-d).to_track_quat('-Z','Y'); 
    if roll: q=q@Euler((0,0,R(roll))).to_quaternion()
    M=q.to_matrix().transposed(); cam=bpy.data.cameras.new('cam'); cam.lens=lens; cam.sensor_width=36; co=bpy.data.objects.new('cam',cam); SC.collection.objects.link(co); SC.camera=co; co.rotation_euler=q.to_euler()
    f=lens/18.0; P=[M@p for p in pts]; cx=cy=0; D=20
    for _ in range(12):   # أصغر مسافة تخلي الشكل كله بالإطار، ومركزه بالنص
        X=[((p.x-cx)*f/(D-p.z),(p.y-cy)*f/(D-p.z)) for p in P]; x0,x1=min(x for x,_ in X),max(x for x,_ in X); y0,y1=min(y for _,y in X),max(y for _,y in X); s=max(x1-x0,y1-y0)/2*pad; cx+=(x0+x1)/2*D/f; cy+=(y0+y1)/2*D/f; D*=s
    co.location=q@Vector((cx,cy,D)); cam.clip_end=1000; cam.clip_start=.01
    c=SC.cycles; SC.render.engine='CYCLES'; c.device='CPU'; c.samples=spp; c.use_denoising=True; c.use_adaptive_sampling=True; c.adaptive_threshold=.02; c.max_bounces=14; c.transmission_bounces=12; c.glossy_bounces=6; c.sample_clamp_indirect=8; c.caustics_reflective=False; c.caustics_refractive=False
    r=SC.render; r.film_transparent=True; r.resolution_x=r.resolution_y=size; r.resolution_percentage=100; r.image_settings.file_format='PNG'; r.image_settings.color_mode='RGBA'; r.image_settings.color_depth='8'; SC.view_settings.view_transform='Standard'; SC.view_settings.look='None'; r.filepath=path
    t=time.time(); bpy.ops.render.render(write_still=True); return round(time.time()-t,1)
