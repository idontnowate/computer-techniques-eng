# قاموس (كتاب) وخوذة لوحدها للترحيب
from subjects import *
def dict_():
    rig('#34d399','#a78bfa')
    cv=solid('#12b981',.24,.95,.08); pg=solid('#fffaf0',.55,.2,.08); w=solid('#ffffff',.25,.6,.4)
    o=[plate(rrect(1.8,2.35,.2),.13,cv,(0,.27,0),bevel=.05),plate(rrect(1.8,2.35,.2),.13,cv,(0,-.27,0),bevel=.05),box(1.62,.42,2.16,pg,(.03,0,0),bevel=.03),box(.16,.62,2.35,cv,(-.86,0,0),bevel=.07)]
    for i in range(6): o.append(box(.012,.4,2.1,solid('#e5dcc8',.6,.1),(.842,-.0,0) if i==9 else (.846,0,0),bevel=0)) if i==0 else None
    o+= [plate(rrect(1.28,.05,.025,.05,.86),.03,solid('#ffd76a',.25,.9,.1,1),(0,-.35,0),bevel=.008),plate(rrect(1.28,.05,.025,.05,-.86),.03,solid('#ffd76a',.25,.9,.1,1),(0,-.35,0),bevel=.008)]
    o+= [text('A',1.4,.1,w,(-.3,-.38,.2),bevel=.025),text('ع',1.25,.1,solid('#ffe08a',.25,.7,.3),(.4,-.38,-.32),bevel=.02,font='ar')]
    o.append(plate([(.42,-1.62),(.57,-1.46),(.72,-1.62),(.72,-1.0),(.42,-1.0)],.05,solid('#ff4f98',.3,.7,.15),(0,.0,0),bevel=.012))
    grp(o,(0,0,.1),(0,0,0)); return dict(az=26,el=17)
def helmet_():
    rig('#fbbf24','#7dd3fc'); grp([helmet()],(0,0,0),(4,0,-30),1); return dict(az=-20,el=14)
ALL=dict(dict=dict_,helmet=helmet_)
