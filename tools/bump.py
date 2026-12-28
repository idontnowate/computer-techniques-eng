"""bump.py — يرفع رقم النسخة قبل كل نشر.  الاستخدام: python3 tools/bump.py
رقم النسخة العام (V بـ sw.js و cte-version بـ index.html) يزيد واحد، وكل ملف كود إله رقمه الخاص = آخر نسخة تغيّر بيها:
الموبايل ينزّل الملفات اللي تغيّرت بس، والباقي يبقى عنده. الأرقام وبصمات الملفات محفوظة بـ tools/versions.json
وبالأخير يتأكد إن كل ملف يطلبه التطبيق راح ينرفع للموقع (tools/site_files.py)"""
import hashlib, json, pathlib, re
import site_files

root = pathlib.Path(__file__).resolve().parent.parent
store = root / 'tools' / 'versions.json'
sw, page = root / 'sw.js', root / 'index.html'
s, h = sw.read_text(encoding='utf-8'), page.read_text(encoding='utf-8')
old = int(re.search(r"const V = '(\d+)'", s).group(1)); new = old + 1

line = re.search(r'const FILES = \{([^}]*)\}', s)
names = re.findall(r"'([^']+)': \d+", line.group(1))
was = json.loads(store.read_text(encoding='utf-8'))
now, changed = {}, []
for f in names:
    mark = hashlib.sha256((root / f).read_bytes()).hexdigest()[:16]
    same = f in was and was[f][1] == mark
    now[f] = [was[f][0] if same else new, mark]
    if not same: changed.append(f)

s = s.replace(f"const V = '{old}'", f"const V = '{new}'")
s = s.replace(line.group(0), 'const FILES = { ' + ', '.join(f"'{f}': {now[f][0]}" for f in names) + ' }')
h = re.sub(r'(name="cte-version" content=")\d+', rf'\g<1>{new}', h)
h = re.sub(r'(name="cte-files" content=")([^"]*)', lambda m: m.group(1) + ' '.join(f'{f}={now[f][0]}' for f in (x.split('=')[0] for x in m.group(2).split())), h)
h = re.sub(r'(?<=["/])([\w.-]+\.(?:js|css))\?v=\d+', lambda m: f'{m.group(1)}?v={now[m.group(1)][0]}', h)
sw.write_text(s, encoding='utf-8'); page.write_text(h, encoding='utf-8')
store.write_text('{\n' + ',\n'.join(f'  {json.dumps(f)}: {json.dumps(v)}' for f, v in now.items()) + '\n}\n', encoding='utf-8')
print('version', old, '->', new, '| changed:', ', '.join(changed) or 'nothing')
for g in site_files.missing(): print('!! ملف ما ينرفع للموقع:', g)
