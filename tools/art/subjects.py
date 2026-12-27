# مجسمات المواد الستة
from kit import *
def resistor(L=1.5,r=.2,body='#e8c9a0',bands=('#8b5a2b','#111827','#ef4444','#f5b301'),lead=.55):
    # جسم بخصر مثل المقاومة الحقيقية، وأربع حلقات ألوان، وسلكين
    h=L/2; e=.32; pr=[(0,-h),(r*.7,-h),(r*1.05,-h+.05),(r*1.18,-h+e*.5),(r*1.05,-h+e),(r*.88,-h+e+.1),(r*.88,h-e-.1),(r*1.05,h-e),(r*1.18,h-e*.5),(r*1.05,h-.05),(r*.7,h),(0,h)]
    o=[lathe(pr,solid(body,.4,.6),rot=(0,90,0))]; o[0].modifiers.new('s','SUBSURF').levels=2; o[0].modifiers['s'].render_levels=2
    xs=[-h+e*.5,-h+e+.24,-h+e+.46,h-e*.5]; rs=[1.2,.9,.9,1.2]
    for x,k,c in zip(xs,rs,bands): o.append(cyl(r*k+.012,.11,solid(c,.35,.6),(x,0,0),(0,90,0),.02))
    for s in (-1,1): o.append(cyl(.035,lead,metal('#e5e9f2',.2),(s*(h+lead/2-.02),0,0),(0,90,0),.01,24))
    return grp(o)
def bolt(h,depth,mat,bevel=.07,**k):
    p=[(.30,1.0),(-.62,-.12),(-.10,-.12),(-.34,-1.0),(.62,.20),(.08,.20),(.44,1.0)]; p=[(x*h/2,z*h/2) for x,z in p][::-1]; return plate(roundpoly(p,[.07,.05,.05,.03,.05,.05,.05]),depth,mat,bevel=bevel,**k)
def electrical():
    rig('#22d3ee','#a78bfa')
    plate(rrect(2.2,2.2,.62),.3,frost('#38dcf5',.4,.1),(.12,.55,.12),bevel=.09)
    bolt(2.5,.42,solid('#ffb91f',.22,.9,.28),loc=(-.05,-.05,.18))
    grp([resistor(1.45,.22)],(.42,-.75,-.92),(0,-14,-6))
    return dict(az=-24,el=14)
def chip(n=5,s=2.1,body='#2a1d5e',top='#a78bfa',pin=.17):
    o=[box(s,s,.34,solid(body,.3,.7),bevel=.09)]
    for k in range(n):
        t=(k-(n-1)/2)*s*.84/(n-1)
        for a in range(4): g=grp([box(pin,.34,.1,gold(.22),(t,-s/2-.12,0),bevel=.03)],rot=(0,0,90*a)); o.append(g)
    return o
def wave(mat,w=.5,h=.5,r=.075,n=3):
    # موجة مربعة: 0 و 1
    x=-n*w; p=[(x-.25,0,0)]
    for k in range(n): p+=[(x,0,0),(x,0,h),(x+w,0,h),(x+w,0,0)]; x+=2*w
    p.append((x-w+.32,0,0)); q=roundpoly([(a,c) for a,_,c in p],[0]+[.07]*(len(p)-2)+[0],4); return tube([(a,0,c) for a,c in q],r,mat,smooth=False)
def digital():
    rig('#a78bfa','#22d3ee')
    o=chip(5,2.15,'#3a2687')
    o+=[box(1.5,1.5,.2,frost('#b9a0ff',.26,.45),(0,0,.24),bevel=.08),text('01',1.0,.08,solid('#ffffff',.25,.4,.8),(0,0,.37),flat=True,bevel=.02,space=1.12)]
    grp(o,(0,.25,.22),(48,0,0))
    grp([wave(solid('#2fe0f5',.22,.9,.3),.42,.46,.085)],(.25,-1.25,-1.12),(0,0,0))
    return dict(az=-24,el=16)
def math_():
    rig('#34d399','#fde047')
    P=plate(rrect(2.5,2.1,.34),.2,frost('#3fe0a6',.4,.1),(0,.35,.1),bevel=.07); y=.2
    ax=solid('#ffffff',.3,.4,.25); tube([(-1.02,y,-.62),(1.02,y,-.62)],.03,ax,smooth=False); tube([(-.82,y,-.8),(-.82,y,.98)],.03,ax,smooth=False)
    f=lambda x:-.52+.56*(x+.82)**2*.95; xs=[-.82+1.5*i/14 for i in range(15)]
    tube([(x,y-.02,f(x)) for x in xs],.062,solid('#ffd43b',.25,.8,.35)); x0=.12; m=2*.56*.95*(x0+.82); z0=f(x0)
    tube([(x0-.62,y-.12,z0-.62*m),(x0+.70,y-.12,z0+.70*m)],.036,solid('#ff6fae',.25,.8,.3),smooth=False); ball(.125,solid('#ffffff',.15,.9,.2),(x0,y-.14,z0))
    text('x²',1.95,.34,solid('#ff4f98',.26,.8,.14),(.86,-.6,-.52),(0,0,0),bevel=.045)
    return dict(az=-26,el=15)
def pencil(L=2.6,r=.17,c='#ffc531'):
    def hexr(k): return [(k*math.cos(R(60*i+30)),k*math.sin(R(60*i+30))) for i in range(6)]
    o=[]; b=plate(roundpoly(hexr(r),.03),L*.68,solid(c,.28,.8),bevel=.012); o.append(b); y=-L*.34
    tip=lathe([(0,0),(.028,.03),(r*.97,.52),(0,.52)],solid('#ffe2b8',.55,.1),(0,y-.51,0),(-90,0,0),6); o.append(lathe([(r*.86,.40),(r*.99,.54),(0,.54)],solid('#ffe2b8',.55,.1),(0,y-.51,0),(-90,0,0),48)); o.append(tip)
    o.append(lathe([(0,0),(.02,.012),(.066,.16),(0,.16)],solid('#1f2937',.4,.3),(0,y-.525,0),(-90,0,0),32)); yb=L*.34
    o.append(cyl(r*1.02,.24,metal('#dfe6f2',.22),(0,yb+.12,0),(90,0,0),.02)); [o.append(torus(r*1.02,.018,metal('#b9c3d6',.25),(0,yb+.06+k*.06,0),(90,0,0),48)) for k in range(3)]
    o.append(cyl(r*.98,.3,solid('#ff7aa8',.5,.2),(0,yb+.36,0),(90,0,0),.07)); return grp(o)
def drawing():
    rig('#60a5fa','#fbbf24')
    A,B,C=(-1.25,-1.02),(1.25,-1.02),(-1.25,1.35); out=roundpoly([A,B,C],[.14,.14,.14]); hole=roundpoly([(-.86,-.64),(.28,-.64),(-.86,.46)],[.07,.07,.07])
    o=[plate(out,.2,frost('#4f9dff',.24,.12),bevel=.055,holes=[hole])]; w=solid('#ffffff',.4,.2,.3)
    for k in range(13): h=.2 if k%5==0 else .12; o.append(box(.026,.02,h,w,(-1.0+k*.145,-.112,-1.0+h/2),bevel=0))
    for k in range(12): h=.2 if k%5==0 else .12; o.append(box(h,.02,.026,w,(-1.22+h/2,-.112,-.8+k*.145),bevel=0))
    grp(o,(-.12,.25,0),(0,0,0)); grp([pencil(2.9,.18)],(.42,-.42,.1),(0,0,0)).rotation_euler=Matrix.Rotation(R(-42),4,'Y').to_euler() if False else (R(52),R(0),R(-38))
    grp([box(1,1,1,frost('#ffd166',.3,.12),bevel=.09)],(.98,-.35,-.78),(0,0,28),.62)
    return dict(az=-22,el=16)
def gear(n=9,r=1.0,t=.24,hole=.36,depth=.36,mat=None,bevel=.06):
    p=[]
    for i in range(n):
        a=360/n*i; w=360/n
        for f,q in ((-.29,r-t),(-.19,r),(.19,r),(.29,r-t)): p.append((q*math.cos(R(a+f*w)),q*math.sin(R(a+f*w))))
        for s in (.36,.43,.5,.57,.64): p.append(((r-t)*math.cos(R(a+s*w)),(r-t)*math.sin(R(a+s*w))))
    return plate(roundpoly(p,.035,4),depth,mat,bevel=bevel,holes=[circ(hole)[::-1]])
def helmet(c='#ffc531'):
    m=solid(c,.2,1); o=[]; a,b,h=.98,1.12,.86
    dome=lathe([(math.cos(R(t)),math.sin(R(t))) for t in range(0,91,5)],m,seg=96); dome.scale=(a,b,h); sld=dome.modifiers.new('s','SOLIDIFY'); sld.thickness=.05; o.append(dome)
    brim=lathe([(.94,.0),(1.0,.045),(1.13,.04),(1.2,.0),(1.13,-.05),(1.0,-.04)],m,seg=96,close=True); brim.scale=(a,b,1); o.append(brim)
    pk=[]; 
    for i in range(21): t=R(180+180*i/20); pk.append((1.12*math.cos(t)*a*1.02,1.16*math.sin(t)*b-.30*math.sin(-t)**1.2 if math.sin(-t)>0 else 0))
    inn=[(1.02*math.cos(R(360-180*i/20))*a,1.02*math.sin(R(360-180*i/20))*b) for i in range(21)]
    v=plate(pk+inn,.08,m,bevel=.03); v.rotation_euler=(R(-90),0,0); v.scale=(1,1,1); v.data.transform(Matrix.Scale(-1,4,(0,0,1))); v.data.flip_normals(); v.location=(0,0,-.01); o.append(v)
    for x,s in ((-.3,.94),(0,1.03),(.3,.94)):
        o.append(tube([(x*a,-math.cos(R(t))*b*s*(1 if x==0 else .985),math.sin(R(t))*h*(1.03 if x==0 else .985)) for t in range(8,173,12)],.075 if x==0 else .055,m))
    return grp(o)
def workshops():
    rig('#f472b6','#fde047')
    g=grp([gear(9,1.12,.25,.4,.4,glass('#ff74b8',.16,1.2,.12),.08),torus(.52,.05,solid('#ffffff',.2,.6,.15),(0,-.2,0),(90,0,0))],(-.18,.55,.42),(0,12,0))
    grp([helmet()],(.18,-.5,-.62),(6,0,-30),.92)
    return dict(az=-24,el=17)
def bubble(w,h,r,tail,mat,depth=.34,bevel=.07):
    # tail: (مكان الذيل، اتجاه رأسه)
    x,d=tail; p=roundpoly([(-w/2,-h/2),(x-.27,-h/2),(x+d,-h/2-.5),(x+.27,-h/2),(w/2,-h/2),(w/2,h/2),(-w/2,h/2)],[r,.05,.16,.05,r,r,r],10); return plate(p,depth,mat,bevel=bevel)
def english():
    rig('#fbbf24','#a78bfa')
    grp([bubble(2.1,1.7,.5,(-.42,-.28),glass('#ffb92e',.2,1.2,.22)),text('A',1.7,.2,solid('#ffffff',.25,.6,.35),(0,-.22,.0),bevel=.035)],(-.28,.3,.36),(0,0,4))
    grp([bubble(1.45,1.2,.38,(.3,.24),glass('#9b7bff',.14,1.2,.16),.32),text('ع',1.12,.18,solid('#ffffff',.25,.6,.4),(0,-.21,.02),bevel=.03,font='ar')],(.78,-.6,-.55),(0,0,-6))
    return dict(az=-24,el=13)
ALL=dict(electrical=electrical,digital=digital,math=math_,drawing=drawing,workshops=workshops,english=english)
