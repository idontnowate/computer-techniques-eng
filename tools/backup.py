#!/usr/bin/env python3
"""tools/backup.py — نسخة احتياطية من قاعدة البيانات وملفات المحاضرات إلى مجلد backups/.

يشتغل كل أسبوع من GitHub Actions (.github/workflows/backup.yml) ويحفظ النسخة بالـ GitHub،
فكل نسخة قديمة تبقى بتاريخ الـ commits. ما يحتاج مفتاح سري: يقرا نفس البيانات العامة اللي يقراها التطبيق.
الأسماء والرموز تبقى مثل ما هي بالقاعدة: بصمات + قائمة مشفرة بكلمة مرور المشرف.
للاسترجاع: tools/restore.py
"""
import json, os, re, sys, urllib.request, urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
cfg = open(os.path.join(ROOT, 'config.js'), encoding='utf-8').read()
URL = re.search(r"supabaseUrl:\s*'([^']+)'", cfg).group(1)
KEY = re.search(r"supabaseKey:\s*'([^']+)'", cfg).group(1)
TABLES = ['subjects', 'lectures', 'announcements', 'groups', 'halls', 'timetable', 'settings']
OUT = os.path.join(ROOT, 'backups')


def get(path):
    req = urllib.request.Request(f'{URL}/rest/v1/{path}', headers={'apikey': KEY})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)


def main():
    db = {}
    for t in TABLES:
        rows = get(f'{t}?select=*&order=created_at,{"key" if t == "settings" else "id"}')
        db[t] = rows
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, 'db.json'), 'w', encoding='utf-8') as f:
        json.dump(db, f, ensure_ascii=False, indent=1)
        f.write('\n')

    # ملفات Storage المستعملة بالمحاضرات وصور القاعات
    urls = [f.get('url', '') for l in db['lectures'] for f in (l.get('files') or [])]
    urls += [h.get('photo_url') or '' for h in db['halls']]
    mark = '/storage/v1/object/public/'
    got = 0
    for u in sorted({u for u in urls if mark in u}):
        rel = urllib.parse.unquote(u.split(mark, 1)[1].split('?')[0])
        dest = os.path.normpath(os.path.join(OUT, 'files', rel))
        if not dest.startswith(os.path.join(OUT, 'files')):
            continue
        req = urllib.request.Request(u, method='HEAD')
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                size = int(r.headers.get('Content-Length') or -1)
        except Exception as e:
            print('ما انوصل:', rel, e); continue
        if os.path.exists(dest) and os.path.getsize(dest) == size:
            continue
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        with urllib.request.urlopen(u, timeout=300) as r, open(dest, 'wb') as f:
            f.write(r.read())
        got += 1
    print(' · '.join(f'{t}: {len(db[t])}' for t in TABLES), f'· ملفات جديدة: {got}')


if __name__ == '__main__':
    sys.exit(main())
