# export.py <مجلد الرسم> <img> [أسماء…]: نسخة 360 للصفحات، ونسخة ‎-s‎ بعرض 150 للقوائم (للي تحتاجها بس)، ويا ظل ناعم
import sys, os, glob
from PIL import Image, ImageFilter, ImageChops
src, dst = sys.argv[1], sys.argv[2]; names = sys.argv[3:]; tot = 0
for f in sorted(glob.glob(src + '/*.png')):
    n = os.path.basename(f)[:-4]
    if names and n not in names: continue
    im = Image.open(f).convert('RGBA'); bb = im.getchannel('A').point(lambda v: 255 if v > 6 else 0).getbbox(); im = im.crop(bb)
    side = max(im.size); pad = round(side * .045); B = side + pad * 2; c = Image.new('RGBA', (B, B), (0, 0, 0, 0))
    x, y = (B - im.width) // 2, (B - im.height) // 2 - round(pad * .35)
    a = Image.new('L', (B, B), 0); a.paste(im.getchannel('A'), (x, y + round(side * .026)))
    sh = a.filter(ImageFilter.GaussianBlur(side * .018)).point(lambda v: int(v * .3)); base = Image.new('RGBA', (B, B), (6, 10, 24, 0)); base.putalpha(sh)
    c.paste(im, (x, y)); c = Image.alpha_composite(base, c)
    small = n in ('electrical', 'digital', 'math', 'drawing', 'workshops', 'english', 'helmet', 'dict', 'trophy', 'bell', 'scope', 'ictest', 'cpu', 'views', 'stairs', 'plot')   # آخر ستة: المختبرات بالقائمة الجانبية
    for sfx, w, q in (('', 360, 66), ('-s', 150, 74)):
        if sfx and not small or n == 'helmet' and not sfx: continue
        o = c.resize((w, w), Image.LANCZOS); p = f'{dst}/{n}{sfx}.webp'; o.save(p, 'WEBP', quality=q, alpha_quality=72, method=6); tot += os.path.getsize(p); print(n + sfx, os.path.getsize(p) // 100 / 10, 'KB', end=' | ')
print('\ntotal', tot // 1024, 'KB')
