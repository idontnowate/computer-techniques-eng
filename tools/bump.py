"""bump.py — يرفع رقم النسخة بكل الملفات مرة وحدة (index.html و app.js و sw.js)
حتى توصل التحديثات لهواتف الطلاب. الاستخدام: python3 tools/bump.py"""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
sw = (root / 'sw.js').read_text(encoding='utf-8')
old = re.search(r"const V = '(\d+)'", sw).group(1); new = str(int(old) + 1)
(root / 'sw.js').write_text(sw.replace(f"const V = '{old}'", f"const V = '{new}'"), encoding='utf-8')
for f in ['index.html', 'app.js', 'data.js']:
    p = root / f; t = p.read_text(encoding='utf-8')
    t = re.sub(r'(\.(?:js|css))\?v=\d+', r'\1?v=' + new, t)
    p.write_text(t, encoding='utf-8')
print('version', old, '->', new)
