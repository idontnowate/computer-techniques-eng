"""name_keys.py — يحوّل قائمة الأسماء ورموزها إلى بصمات (لتسجيل الدخول) وقائمة مشفرة (للمشرف).

الاستخدام:
    python3 tools/name_keys.py names.txt codes.txt "كلمة مرور المشرف" data/seed.json --admin "اسم المشرف" A1:1-35 A2:36-71 ...

names.txt: اسم بكل سطر بنفس ترتيب القائمة الرسمية.
codes.txt: رمز كل طالب بنفس السطر. إذا الملف غير موجود أو ناقص، تتولد رموز جديدة وتنحفظ بيه
           (الرموز القديمة تبقى كما هي حتى ما تتغير على الطلاب).
لا تضع الملفين في المستودع.
يجب أن تطابق الخطوات ملف names.js حرفيًا.
"""
import base64, hashlib, json, os, re, secrets, sys
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

SALT, ITER = b'cte-eng-2026', 100000
ADMIN_SALT, ADMIN_ITER = b'cte-admin-names-2026', 200000
CODE_ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

def norm_code(c):
    c = ''.join(chr(ord(ch) - 0x660 + 48) if '٠' <= ch <= '٩' else chr(ord(ch) - 0x6F0 + 48) if '۰' <= ch <= '۹' else ch for ch in c)
    return re.sub('[^A-Z0-9]', '', c.upper())

def gen_code():
    return ''.join(secrets.choice(CODE_ABC) for _ in range(6))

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

def keys(name, code):
    t, c = tokens(name), norm_code(code)
    full = h(''.join(t) + '#' + c)
    three = h(''.join(t[:3]) + '#' + c) if len(t) > 3 else (full if len(t) == 3 else None)
    return [full, three]

def encrypt(key, names):
    iv = os.urandom(12)
    return base64.b64encode(iv + AESGCM(key).encrypt(iv, json.dumps(names, ensure_ascii=False, separators=(',', ':')).encode(), None)).decode()

if __name__ == '__main__':
    args = sys.argv[1:]
    admin = None
    if '--admin' in args:
        i = args.index('--admin'); admin = args[i + 1]; del args[i:i + 2]
    names_file, codes_file, password, seed_file, *ranges = args
    names = [l.strip() for l in open(names_file, encoding='utf-8') if l.strip()]
    codes = [norm_code(l) for l in open(codes_file, encoding='utf-8')] if os.path.exists(codes_file) else []
    codes = (codes + [''] * len(names))[:len(names)]
    used = set(c for c in codes if c)
    for i, c in enumerate(codes):
        if not c:
            while (c := gen_code()) in used: pass
            codes[i] = c; used.add(c)
    open(codes_file, 'w', encoding='utf-8').write('\n'.join(codes) + '\n')
    key = hashlib.pbkdf2_hmac('sha256', password.encode(), ADMIN_SALT, ADMIN_ITER, 32)
    d = json.load(open(seed_file, encoding='utf-8'))
    groups = {g['id']: g for g in d['groups']}
    counts = {}
    for r in ranges:
        gid, span = r.split(':'); a, b = map(int, span.split('-'))
        pairs = [[names[i], codes[i]] for i in range(a - 1, b)]
        groups[gid]['keys'] = [keys(n, c) for n, c in pairs]
        groups[gid]['names_enc'] = encrypt(key, pairs)
        groups[gid].pop('members', None)
        counts[gid] = len(pairs)
    if admin:
        at = tokens(admin)
        i = next(i for i, n in enumerate(names) if tokens(n)[:len(at)] == at)
        d['admins'] = [keys(names[i], codes[i])]
        print('admin:', names[i])
    json.dump(d, open(seed_file, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    print('ok', counts)
