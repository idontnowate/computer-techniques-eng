"""site_files.py — يجمع الملفات اللي تنرفع للموقع، ويتأكد إن كل ملف يطلبه التطبيق وياها.
python3 tools/site_files.py          فحص بس (tools/bump.py يشغّله قبل كل نشر)
python3 tools/site_files.py _site    يجمعهن بمجلد جديد ويفحصه (خطوة النشر: .github/workflows/pages.yml)
إذا ناقص ملف يوكف النشر وتبقى النسخة السابقة شغالة. (بالنسخ 92 إلى 94 ما فتح المختبر عند أحد لأن lab.css ما چان ينرفع)"""
import fnmatch, pathlib, re, shutil, sys

root = pathlib.Path(__file__).resolve().parent.parent
# اللي ينرفع بس. الباقي (backups/ و tools/ و supabase/ وغيرها) ما يطلع للموقع أبدًا
PUBLIC = ['index.html', 'manifest.webmanifest', '*.css', '*.js', 'data', 'content', 'fonts', 'icons', 'vendor', 'img']
KIND = r'(?:js|css|json|webmanifest|png|jpe?g|webp|svg|gif|woff2|pdf|pptx|docx|mp4|mp3)'


def needed():
    """كل ملف مكتوب اسمه بالصفحة أو الستايل أو الكود أو البيانات ← وين مكتوب"""
    out, read = {}, lambda f: (root / f).read_text(encoding='utf-8')
    def add(where, names):
        for n in names: out.setdefault(re.split(r'[?#]', n)[0].removeprefix('./'), where)
    page = read('index.html')
    add('index.html', re.findall(rf'(?:href|src)="(?!\w+:)([^"?#]+\.{KIND})[?"]', page))
    add('index.html', re.findall(rf'content="https://eng\.iptechiq\.com/([^"?]+\.{KIND})', page))
    add('index.html', [x.split('=')[0] for x in re.search(r'name="cte-files" content="([^"]*)', page).group(1).split()])
    add('manifest.webmanifest', re.findall(r'"src":\s*"([^"]+)"', read('manifest.webmanifest')))
    add('data/seed.json', re.findall(r'"(content/[^"]+)"', read('data/seed.json')))
    for f in root.glob('*.css'): add(f.name, re.findall(r'url\([\'"]?(?!\w+:|#)([^\'")]+)', read(f.name)))
    for f in root.glob('*.js'): add(f.name, re.findall(rf'[\'"`]((?:(?:data|content|fonts|icons|vendor|img)/[\w./-]+\.{KIND})|[\w-]+\.(?:js|css))(?:\?[^\'"`]*)?[\'"`]', read(f.name)))
    # DROPPED بـ data.js: ملفات انشالت عن قصد، والتطبيق يخفيها
    for x in re.findall(r'DROPPED = new Set\(\[([^\]]*)', read('data.js')):
        for n in re.findall(r"'([^']+)'", x): out.pop(n, None)
    return out


def missing(site=None):
    """الناقص من مجلد الموقع، أو من اللي راح ينرفع إذا ماكو مجلد"""
    here = (lambda n: (site / n).is_file()) if site else (lambda n: (root / n).is_file() and any(fnmatch.fnmatch(n.split('/')[0], p) for p in PUBLIC))
    return [f'{n} (مطلوب من {w})' for n, w in sorted(needed().items()) if not here(n)]


if __name__ == '__main__':
    site = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None
    if site:
        site.mkdir()
        for p in (p for x in PUBLIC for p in sorted(root.glob(x))): (shutil.copytree if p.is_dir() else shutil.copy2)(p, site / p.name)
    gone = missing(site)
    for g in gone: print('::error::ملف ناقص من الموقع:', g)
    if gone: sys.exit(1)
    print('كل ملف يطلبه التطبيق موجود:', len(needed()), 'ملف')
