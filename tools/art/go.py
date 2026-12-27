"""go.py — يرسم مجسمات التطبيق (img/*.webp) ببرنامج Blender بدون واجهة:  pip install bpy pillow
الرسم:     python tools/art/go.py <subjects|pages|extra> 560 96 out [أسماء…]     (out داخل tools/art)
التصدير:   python tools/art/export.py tools/art/out img [أسماء…]                  (يصغّرهن ويضيف الظل)
إذا تغيّر مجسم موجود: زيد رقم ART بـ icons.js ورقم cte-art بـ sw.js سوة، حتى يوصل الجديد لهواتف الطلاب."""
import sys, os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import kit, importlib, traceback
mod=importlib.import_module(sys.argv[1]); size,spp=int(sys.argv[2]),int(sys.argv[3]); out=os.path.join(kit.HERE,sys.argv[4]); os.makedirs(out,exist_ok=True)
for n in (sys.argv[5:] or list(mod.ALL)):
    try:
        kit.reset(); mod.__dict__['SC']=kit.SC; k=mod.ALL[n]() or {}; print(n,kit.shoot(f'{out}/{n}.png',size,spp,**k),'s',flush=True)
    except Exception: print(n,'ERR',traceback.format_exc()[-700:],flush=True)
