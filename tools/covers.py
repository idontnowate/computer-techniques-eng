"""covers.py — صورة صغيرة لأول صفحة من كل ملف PDF بمجلد content/، تطلع جنب الملف بصفحة المحاضرة (img/covers/<اسم الملف>.webp)
شغّله بعد ما تضيف محاضرة جديدة:  python3 tools/covers.py          (يسوي الناقص بس)
أو لملف معيّن تغيّر:             python3 tools/covers.py math-l3   (كل الملفات اللي اسمها يبدأ بهذا)
يحتاج:  pip install pymupdf pillow"""
import pathlib, sys
import pymupdf
from PIL import Image

root = pathlib.Path(__file__).resolve().parent.parent
out = root / 'img' / 'covers'
out.mkdir(parents=True, exist_ok=True)
W = 210            # عرض الصورة: 70 بكسل على الشاشة × 3
PAGE = {'workshops-l2-original': 4, 'workshops-l2-translated': 4}   # ملفات غلافها يطلع من صفحة ثانية (العدّ من 0)
want = sys.argv[1:]
total = made = 0
for pdf in sorted((root / 'content').glob('*.pdf')):
    dst = out / (pdf.stem + '.webp')
    if want and not any(pdf.stem.startswith(w) for w in want): continue
    if not want and dst.exists(): continue
    with pymupdf.open(pdf) as doc:
        page = doc[PAGE.get(pdf.stem, 0)]; r = page.rect
        # الصفحات الطويلة ينأخذ أعلاها بس (نسبة 3:4)، والعرضية تبقى كاملة
        clip = pymupdf.Rect(r.x0, r.y0, r.x1, min(r.y1, r.y0 + r.width * 1.3))
        px = page.get_pixmap(matrix=pymupdf.Matrix(W * 2 / r.width, W * 2 / r.width), clip=clip, alpha=False)
        im = Image.frombytes('RGB', (px.width, px.height), px.samples)
    im = im.resize((W, round(im.height * W / im.width)), Image.LANCZOS)
    im.save(dst, 'WEBP', quality=72, method=6)
    made += 1; total += dst.stat().st_size
print(f'{made} covers, {total // 1024} KB')
