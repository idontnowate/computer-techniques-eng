"""name_keys.py — يحوّل قائمة الأسماء إلى بصمات (لتسجيل الدخول) وقائمة مشفرة (للمشرف).

الاستخدام:
    python3 tools/name_keys.py names.txt "كلمة مرور المشرف" data/seed.json A1:1-35 A2:36-71 ...

names.txt: اسم بكل سطر بنفس ترتيب القائمة الرسمية. لا تضع هذا الملف في المستودع.
يجب أن تطابق الخطوات ملف names.js حرفيًا.
"""
import base64, hashlib, json, os, re, sys
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

SALT, ITER = b'cte-eng-2026', 100000
ADMIN_SALT, ADMIN_ITER = b'cte-admin-names-2026', 200000

def tokens(name):
    s = re.sub('[ً-ْـ]', '', name)
    for a, b in [('[أإآٱ]', 'ا'), ('ة', 'ه'), ('[ىی]', 'ي'), ('ک', 'ك'), ('ئ', 'ي'), ('ؤ', 'و'), ('ء', '')]:
        s = re.sub(a, b, s)
    s = re.sub('[^ء-ي\\s]', ' ', s).split()
    out, i = [], 0
    while i < len(s):
        w = s[i]
        if out and len(w) > 2 and w.startswith('ال'):
            out[-1] += w
        elif w in ('عبد', 'ابو', 'ذو') and i + 1 < len(s):
            out.append(w + s[i + 1]); i += 1
        else:
            out.append(w)
        i += 1
    return out

def h(text):
    return hashlib.pbkdf2_hmac('sha256', text.encode(), SALT, ITER, 16).hex()

def keys(name):
    t = tokens(name)
    full = h(''.join(t))
    three = h(''.join(t[:3])) if len(t) > 3 else (full if len(t) == 3 else None)
    return [full, three]

def encrypt(key, names):
    iv = os.urandom(12)
    return base64.b64encode(iv + AESGCM(key).encrypt(iv, json.dumps(names, ensure_ascii=False, separators=(',', ':')).encode(), None)).decode()

if __name__ == '__main__':
    names_file, password, seed_file, *ranges = sys.argv[1:]
    names = [l.strip() for l in open(names_file, encoding='utf-8') if l.strip()]
    key = hashlib.pbkdf2_hmac('sha256', password.encode(), ADMIN_SALT, ADMIN_ITER, 32)
    d = json.load(open(seed_file, encoding='utf-8'))
    groups = {g['id']: g for g in d['groups']}
    allkeys = {}
    for r in ranges:
        gid, span = r.split(':'); a, b = map(int, span.split('-'))
        allkeys[gid] = [keys(n) for n in names[a - 1:b]]
        groups[gid]['names_enc'] = encrypt(key, names[a - 1:b])
        groups[gid].pop('members', None)
    # الاسم الثلاثي المكرر بين طالبين لا يُقبل (يلزم الاسم الكامل)
    from collections import Counter
    c = Counter(k[1] for ks in allkeys.values() for k in ks if k[1])
    for gid, ks in allkeys.items():
        groups[gid]['keys'] = [[k[0], k[1] if k[1] and c[k[1]] == 1 else None] for k in ks]
    dup = sum(1 for v in c.values() if v > 1)
    json.dump(d, open(seed_file, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('ok', {g: len(k) for g, k in allkeys.items()}, 'duplicate 3-name prefixes:', dup)
