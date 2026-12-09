#!/usr/bin/env python3
"""tools/restore.py — يرجّع النسخة الاحتياطية (backups/) لقاعدة البيانات.

  SUPABASE_SECRET_KEY=... python3 tools/restore.py            # يعرض شنو راح يرجع بدون ما يغيّر شي
  SUPABASE_SECRET_KEY=... python3 tools/restore.py --yes      # يرجّع الجداول (يكتب فوق الصفوف بنفس id)
  SUPABASE_SECRET_KEY=... python3 tools/restore.py --yes --files   # + يرفع الملفات لـ Storage

ما يمسح صفوف موجودة: يضيف الناقص ويرجّع المعدّل لحالته بالنسخة.
لنسخة قديمة: git checkout <commit> -- backups/  ثم شغّله.
"""
import json, mimetypes, os, re, sys, urllib.request, urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
cfg = open(os.path.join(ROOT, 'config.js'), encoding='utf-8').read()
URL = re.search(r"supabaseUrl:\s*'([^']+)'", cfg).group(1)
BUCKET = re.search(r"storageBucket:\s*'([^']+)'", cfg).group(1)
KEY = os.environ.get('SUPABASE_SECRET_KEY') or sys.exit('حط SUPABASE_SECRET_KEY')
H = {'apikey': KEY}
if not KEY.startswith('sb_'):
    H['Authorization'] = f'Bearer {KEY}'
ORDER = ['subjects', 'halls', 'groups', 'lectures', 'timetable', 'announcements', 'settings']
YES, FILES = '--yes' in sys.argv, '--files' in sys.argv


def send(url, data, ctype, extra):
    req = urllib.request.Request(url, data=data, method='POST', headers={**H, 'Content-Type': ctype, **extra})
    with urllib.request.urlopen(req, timeout=300) as r:
        return r.status


db = json.load(open(os.path.join(ROOT, 'backups', 'db.json'), encoding='utf-8'))
for t in ORDER:
    rows = db.get(t) or []
    print(f'{t}: {len(rows)}')
    if YES and rows:
        send(f'{URL}/rest/v1/{t}', json.dumps(rows).encode(), 'application/json',
             {'Prefer': 'resolution=merge-duplicates,return=minimal'})

base = os.path.join(ROOT, 'backups', 'files')
for d, _, fs in os.walk(base):
    for fn in fs:
        p = os.path.join(d, fn)
        rel = os.path.relpath(p, base).replace(os.sep, '/')
        bucket, path = rel.split('/', 1)
        print('ملف:', rel)
        if YES and FILES:
            send(f'{URL}/storage/v1/object/{bucket}/{urllib.parse.quote(path)}', open(p, 'rb').read(),
                 mimetypes.guess_type(fn)[0] or 'application/octet-stream', {'x-upsert': 'true'})
print('تم.' if YES else 'تجربة فقط. أضف --yes للاسترجاع.')
