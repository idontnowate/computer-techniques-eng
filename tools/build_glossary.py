"""build_glossary.py — يبني glossary.js (قاموس المصطلحات) من tools/glossary/*.txt
السطر: المصطلح | المعنى | الرمز | المحاضرات | التعريف | كلمة الفحص (اختياري) | اللفظ (اختياري)
المحاضرات: أرقام محاضرات المادة، و lab1 للعملي، وبالرسم الهندسي ch1 و cad-1 مثل معرفات الفصول، و q تعني «كلمات الأسئلة» (والأرقام بعدها مكان ورودها بس).
الاستخدام: python3 tools/build_glossary.py   (وبعدها tools/bump.py حتى توصل للطلاب)"""
import json, pathlib, re, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'tools' / 'glossary'
ORDER = ['digital', 'electrical', 'math', 'drawing', 'workshops', 'english']


def parse(sub):
    rows = []
    for n, line in enumerate((SRC / f'{sub}.txt').read_text(encoding='utf-8').splitlines(), 1):
        line = line.strip()
        if not line or line[0] in '#@':
            continue
        p = [x.strip() for x in line.split('|')]
        p += [''] * (7 - len(p))
        en, ar, sym, lecs, d, chk, say = p[:7]
        if not (en and ar and lecs):
            sys.exit(f'{sub}.txt:{n}: سطر ناقص: {line}')
        if not re.search(r'[\u0600-\u06ff]', ar) or re.search(r'[\u0600-\u06ff]', en):
            sys.exit(f'{sub}.txt:{n}: المصطلح لازم إنكليزي والمعنى عربي: {line}')
        ids = [f'{sub}-lab-{x[3:]}' if x.startswith('lab') else f'{sub}-{x}' for x in lecs.split() if x != 'q']
        rows.append({'n': n, 'en': en, 'ar': ar, 'sym': sym, 'q': 'q' in lecs.split(), 'lecs': ids, 'def': d, 'chk': chk, 'say': say})
    seen = {}
    for r in rows:
        k = re.sub(r'\W+', ' ', r['en']).strip().lower()
        if k in seen:
            sys.exit(f"{sub}.txt:{r['n']}: مكرر مع السطر {seen[k]}: {r['en']}")
        seen[k] = r['n']
    return rows


def main():
    out = []
    for sub in ORDER:
        rows = parse(sub)
        # [المصطلح، المعنى، التعريف، المحاضرات أو 'q'، الرمز، اللفظ] والفراغات بالنهاية تنشال
        items = []
        for r in rows:
            a = [r['en'], r['ar'], r['def'], 'q' if r['q'] else r['lecs'], r['sym'], r['say']]
            while a and a[-1] == '':
                a.pop()
            items.append('        ' + json.dumps(a, ensure_ascii=False, separators=(',', ':')))
        out.append(f"    {sub}: [\n" + ',\n'.join(items) + '\n    ]')
        print(f"{sub}: {len(rows)} ({sum(r['q'] for r in rows)} كلمات أسئلة)")
    js = ("/* glossary.js — قاموس المصطلحات (إنكليزي - عربي) لكل مادة، من نصوص المحاضرات نفسها.\n"
          " * ملف مولّد: لا تعدّله هنا. عدّل tools/glossary/*.txt وشغّل tools/build_glossary.py\n"
          " * [المصطلح، المعنى، التعريف، المحاضرات أو 'q' لكلمات الأسئلة، الرمز، اللفظ] */\n"
          "window.GLOSSARY = {\n" + ',\n'.join(out) + '\n};\n')
    (ROOT / 'glossary.js').write_text(js, encoding='utf-8')
    print('glossary.js', len(js.encode()), 'bytes')


if __name__ == '__main__':
    main()
