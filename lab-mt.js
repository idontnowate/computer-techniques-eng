/* lab-mt.js — أدوات مختبر الرياضيات (v93): راسم الدوال، المماس والحركة، دائرة الوحدة، المشتقة، النهايات، الميل والمستقيم، الأسية واللوغاريتم، قانون التبريد
 * يتحمّل أول ما تنفتح وحدة منها (lab.js ← toolPage). الأجزاء المشتركة من Lab.kit، وقارئ المعادلات والاشتقاق بالخطوات هنا (Lab.mx).
 * الأمثلة الجاهزة أمثلة محاضرات الرياضيات نفسها (الفصول من الأول إلى الرابع).
 */
(function () {
    'use strict';
    const K = window.Lab.kit;
    const { esc, clamp, I, slider, out, bindSliders, idea, segBtns, bindSeg, subPage, dragBox, f1, f2, ltr, card, reads, steps, preChips, bindPre, field, bindFields, quizBox, rnd, pick, mix } = K;
    const S = K.S, EN = K.EN;
    // رقم ويّاه وحدته داخل نص عربي ينعزل باتجاهه حتى ما ينقلب
    const NU = /\d+(?:\.\d+)?\s?(?:°C|m\/s²|m\/s|%|°)|\d+(?:\.\d+)?\s(?:min|atm|m|s|h)(?![\w²])|[a-zA-Zθ]′/g, T = (ar, en) => K.T(ar.replace(NU, '<span class="ltr">$&</span>'), en);
    const mn = x => String(x).replace(/-/g, '−');
    const mark = (b, is) => b.querySelectorAll('[data-pre]').forEach(x => x.classList.toggle('on', !!is(x.getAttribute('data-pre'))));   // المثال الشغّال بلون

    // ===================================================================== قارئ المعادلات
    // العقدة: n رقم (كسر مضبوط p/q إذا يصير، و dec إذا انكتب بالفاصلة)، v متغير أو حرف ثابت، c ثابت (e و π)، + مجموع، * ضرب، / قسمة، ^ قوة، f دالة، log لوغاريتم بأساس، d مشتقة بعدها ما انحسبت
    const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
    const BIG = 1e12, dead = v => ({ k: 'n', v, p: 0, q: 0 });
    function N(p, q, dec) {
        if (q === undefined) {
            if (Number.isInteger(p) && Math.abs(p) < BIG) return { k: 'n', v: p, p, q: 1 };
            const m = /\.(\d{1,9})$/.exec(String(p));
            return m ? N(Math.round(p * 10 ** m[1].length), 10 ** m[1].length, true) : dead(p);
        }
        if (q < 0) { p = -p; q = -q; }
        const g = gcd(p, q) || 1;
        p /= g; q /= g;
        return Math.abs(p) > BIG || q > BIG || !q ? dead(p / q) : { k: 'n', v: p / q, p, q, dec: !!dec && q > 1 };
    }
    const O = N(0), U = N(1), NEG = N(-1), TWO = N(2), HALF = N(1, 2);
    const nAdd = (a, b) => (a.q && b.q ? N(a.p * b.q + b.p * a.q, a.q * b.q, a.dec || b.dec) : dead(a.v + b.v));
    const nMul = (a, b) => (a.q && b.q ? N(a.p * b.p, a.q * b.q, a.dec || b.dec) : dead(a.v * b.v));
    const nInv = a => (a.q ? N(a.q, a.p, a.dec) : dead(1 / a.v));
    const V = n => ({ k: 'v', n }), C = n => ({ k: 'c', n }), E = C('e'), PI = C('π'), X = V('x');
    const add = (...a) => ({ k: '+', a }), mul = (...a) => ({ k: '*', a }), div = (a, b) => ({ k: '/', a, b }), pow = (a, b) => ({ k: '^', a, b: typeof b === 'number' ? N(b) : b }), fn = (n, a) => ({ k: 'f', n, a }), log = (b, a) => ({ k: 'log', b, a }), D1 = a => ({ k: 'd', a });
    const is = (e, v) => e.k === 'n' && e.v === v;
    const kids = e => (e.k === '+' || e.k === '*' ? e.a : e.k === '/' || e.k === '^' || e.k === 'log' ? [e.a, e.b] : e.k === 'f' || e.k === 'd' ? [e.a] : []);
    const has = (e, v) => (e.k === 'v' ? e.n === v : kids(e).some(x => has(x, v)));
    const vars = (e, s) => { s = s || new Set(); if (e.k === 'v') s.add(e.n); kids(e).forEach(x => vars(x, s)); return s; };

    const FN = {
        sin: Math.sin, cos: Math.cos, tan: Math.tan, cot: x => 1 / Math.tan(x), sec: x => 1 / Math.cos(x), csc: x => 1 / Math.sin(x),
        asin: Math.asin, acos: Math.acos, atan: Math.atan, sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh,
        ln: Math.log, sqrt: Math.sqrt, cbrt: Math.cbrt, abs: Math.abs, exp: Math.exp
    };
    const NAMES = { arcsin: 'asin', arccos: 'acos', arctan: 'atan', asin: 'asin', acos: 'acos', atan: 'atan', cosec: 'csc', sinh: 'sinh', cosh: 'cosh', tanh: 'tanh', sin: 'sin', cos: 'cos', tan: 'tan', cot: 'cot', ctg: 'cot', sec: 'sec', csc: 'csc', tg: 'tan', sqrt: 'sqrt', cbrt: 'cbrt', abs: 'abs', exp: 'exp', ln: 'ln', log: 'log', lg: 'log' };
    const NAME_RE = new RegExp('^(' + Object.keys(NAMES).sort((a, b) => b.length - a.length).join('|') + ')'), SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹', TRIG = ['sin', 'cos', 'tan', 'cot', 'sec', 'csc'];

    // النص ← عقدة، أو {err} بسبب واضح للطالب. let: الحروف المسموحة (المتغير والثوابت)
    function parse(src, letters) {
        letters = letters || ['x'];
        let s = String(src).replace(/[٠-٩۰-۹]/g, d => '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹'.indexOf(d) % 10).replace(/٫/g, '.').replace(/[−–—]/g, '-').replace(/[×·⋅∙]/g, '*').replace(/÷/g, '/').replace(/\*\*/g, '^').replace(/[[{]/g, '(').replace(/[\]}]/g, ')').replace(/π/g, ' pi ').replace(/√/g, ' sqrt ').replace(/∛/g, ' cbrt ')
            .replace(new RegExp('⁻?[' + SUP + ']+', 'g'), m => '^(' + m.replace('⁻', '-').replace(/./g, c => (SUP.includes(c) ? SUP.indexOf(c) : c)) + ')').replace(/[\u200e\u200f\u2066-\u2069]/g, '').toLowerCase();
        s = s.replace(/^\s*(?:[yfs]\s*(?:\(\s*[a-z]\s*\))?\s*=)/, '');
        const tk = [];
        for (let i = 0; i < s.length;) {
            const r = s.slice(i), sp = /^\s+/.exec(r), n = /^(\d+\.?\d*|\.\d+)/.exec(r), f = NAME_RE.exec(r);
            if (sp) { i += sp[0].length; continue; }
            if (n) { tk.push({ t: 'n', v: +n[0], g: s[i + n[0].length] === '(' }); i += n[0].length; continue; }
            if (/^pi/.test(r)) { tk.push({ t: 'c', v: 'π' }); i += 2; continue; }
            if (f) { tk.push({ t: 'f', v: NAMES[f[0]] }); i += f[0].length; continue; }
            if (/^[a-z]/.test(r)) {
                if (letters.includes(r[0])) tk.push({ t: 'v', v: r[0] });
                else if (r[0] === 'e') tk.push({ t: 'c', v: 'e' });
                else { const w = /^[a-z]+/.exec(r)[0]; return { err: T(`لا أعرف «${ltr(esc(w))}». المتغير هنا هو ${ltr(letters[0])}.`, `I don't know “${esc(w)}”. The variable here is ${letters[0]}.`) }; }
                i++; continue;
            }
            if ('+-*/^()|_'.includes(r[0])) { tk.push({ t: r[0] }); i++; continue; }
            return { err: T(`الرمز «${ltr(esc(r[0]))}» غير مفهوم.`, `The symbol “${esc(r[0])}” is not understood.`) };
        }
        if (!tk.length) return { err: T('اكتب الدالة أولًا.', 'Type the function first.') };
        let i = 0, bars = 0;
        const at = t => tk[i] && tk[i].t === t, eat = t => (at(t) ? tk[i++] : null);
        const bad = m => { throw { m }; }, starts = () => tk[i] && ('nvcf('.includes(tk[i].t) || (tk[i].t === '|' && !bars));
        const sum = () => {
            const a = [term()];
            for (;;) { if (eat('+')) a.push(term()); else if (eat('-')) a.push(negate(term())); else break; }
            return a.length > 1 ? add(...a) : a[0];
        };
        const negate = e => (e.k === 'n' ? nMul(NEG, e) : e.k === '*' && e.a[0].k === 'n' ? mul(nMul(NEG, e.a[0]), ...e.a.slice(1)) : e.k === '/' && e.a.k === 'n' ? div(nMul(NEG, e.a), e.b) : mul(NEG, e));
        const times = (a, b) => (a.k === '*' ? mul(...a.a, b) : mul(a, b));
        const term = () => {
            let a = unary();
            for (;;) { if (eat('*')) a = times(a, unary()); else if (eat('/')) { const b = unary(); a = div(a, b); } else if (starts()) a = times(a, power()); else break; }
            return a;
        };
        const unary = () => (eat('-') ? negate(unary()) : eat('+') ? unary() : power());
        const pw = (a, b) => { const n = b.k === 'n' || vars(b).size ? b : sim(b); return pow(a, n.k === 'n' ? n : b); };   // أس رقمي مثل (2/3) ينحسب كسرًا
        const power = () => { const a = atom(); return eat('^') ? pw(a, unary()) : a; };
        const arg = root => {   // sin 2x بدون أقواس: ياخذ الأرقام والمتغيرات وقواها ويوقف عند أول دالة أو قوس. والجذر ياخذ أول حد بس: √3x = √3 · x مثل كتابة المحاضرة
            if (at('(')) return atom();
            if (eat('-')) return negate(arg());
            if (tk[i] && tk[i].t === 'f') return atom();
            const one = () => { const a = atom(); return eat('^') ? pw(a, unary()) : a; };
            if (!tk[i] || !'nvc|'.includes(tk[i].t)) bad(T('اكتب ما بداخل الدالة بين قوسين، مثل sin(x).', 'Put the input in brackets, like sin(x).'));
            let a = one();
            if (root) return a;
            while (tk[i] && 'nvc'.includes(tk[i].t)) a = times(a, one());
            return a;
        };
        const atom = () => {
            const x = tk[i];
            if (!x) bad(T('المعادلة ناقصة في آخرها.', 'Something is missing at the end.'));
            i++;
            if (x.t === 'n') return N(x.v);
            if (x.t === 'v') return V(x.v);
            if (x.t === 'c') return C(x.v);
            if (x.t === '(') { const e = sum(); if (!eat(')')) bad(T('قوس مفتوح لم يُغلق.', 'A bracket was not closed.')); return e; }
            if (x.t === '|' && !bars) { bars++; const e = sum(); if (!eat('|')) bad(T('خط القيمة المطلقة لم يُغلق.', 'The absolute-value bar was not closed.')); bars--; return fn('abs', e); }
            if (x.t === 'f') {
                let base = null, ex = null;
                if (x.v === 'log') {
                    if (eat('_')) { if (at('(')) base = atom(); else { const b = tk[i++]; if (!b || !'nvc'.includes(b.t)) bad(T('اكتب أساس اللوغاريتم بعد الشرطة، مثل log_2(x).', 'Write the base after the underscore, like log_2(x).')); base = b.t === 'n' ? N(b.v) : b.t === 'v' ? V(b.v) : C(b.v); } }
                    else if (at('n') && tk[i].g) base = N(tk[i++].v);
                }
                if (eat('^')) ex = unary0();
                const a = arg(x.v === 'sqrt' || x.v === 'cbrt');
                let r = x.v === 'log' ? log(base || N(10), a) : x.v === 'exp' ? pow(E, a) : fn(x.v, a);
                if (ex) { if (is(ex, -1) && ['sin', 'cos', 'tan'].includes(x.v)) return fn('a' + x.v, a); r = pw(r, ex); }
                return r;
            }
            return bad(x.t === ')' ? T('قوس مغلق زائد.', 'There is an extra closing bracket.') : T(`ناقص رقم أو متغير قبل «${ltr(x.t)}».`, `A number or variable is missing before “${x.t}”.`));
        };
        const unary0 = () => (eat('-') ? negate(atom()) : atom());   // الأس بعد اسم الدالة: sin^2 x و sin^-1 x
        try {
            const e = sum();
            if (i < tk.length) bad(tk[i].t === ')' ? T('قوس مغلق زائد.', 'There is an extra closing bracket.') : T(`الرمز «${ltr(tk[i].t)}» بغير مكانه.`, `“${tk[i].t}” is in the wrong place.`));
            return e;
        } catch (x) { if (x.m) return { err: x.m }; throw x; }
    }

    // عقدة ← دالة تحسب بسرعة. env: قيم الحروف غير المتغير الأساسي
    function comp(e, v, env) {
        v = v || 'x'; env = env || {};
        const go = e => {
            switch (e.k) {
                case 'n': { const c = e.v; return () => c; }
                case 'c': { const c = e.n === 'e' ? Math.E : Math.PI; return () => c; }
                case 'v': if (e.n === v) return x => x; { const n = e.n; return () => (env[n] == null ? NaN : env[n]); }
                case '+': { const a = e.a.map(go), n = a.length; return x => { let r = 0; for (let i = 0; i < n; i++) r += a[i](x); return r; }; }
                case '*': { const a = e.a.map(go), n = a.length; return x => { let r = 1; for (let i = 0; i < n; i++) r *= a[i](x); return r; }; }
                case '/': { const a = go(e.a), b = go(e.b); return x => a(x) / b(x); }
                case '^': {
                    const a = go(e.a), b = go(e.b), c = e.b.k === 'n' ? e.b : null;
                    if (e.a.k === 'c' && e.a.n === 'e') return x => Math.exp(b(x));
                    if (c && c.q === 1) { const n = c.p; if (n === 2) return x => { const t = a(x); return t * t; }; return x => Math.pow(a(x), n); }
                    if (c && c.q % 2 && c.q > 1) return x => { const t = a(x); return t < 0 ? (c.p % 2 ? -1 : 1) * Math.pow(-t, c.v) : Math.pow(t, c.v); };   // الجذر الفردي للسالب
                    return x => Math.pow(a(x), b(x));
                }
                case 'f': { const f = FN[e.n], a = go(e.a); return x => f(a(x)); }
                case 'log': { const a = go(e.a), b = go(e.b); return x => Math.log(a(x)) / Math.log(b(x)); }
                default: return () => NaN;
            }
        };
        return go(e);
    }

    // ===================================================================== التبسيط: يجمع الحدود المتشابهة وقوى الأساس نفسه، ويختصر، ويطلّع العامل المشترك
    // مفتاح يطابق العبارات المتساوية شكلًا مهما كان ترتيب حدودها
    function key(e) {
        switch (e.k) {
            case 'n': return e.q ? (e.q === 1 ? '' + e.p : e.p + '/' + e.q) : '' + e.v;
            case 'v': case 'c': return e.n;
            case '+': case '*': return '(' + e.a.map(key).sort().join(e.k) + ')';
            case 'f': return e.n + '(' + key(e.a) + ')';
            case 'd': return 'd(' + key(e.a) + ')';
            default: return '(' + key(e.a) + e.k + key(e.b) + ')';
        }
    }
    const size = e => (e.k === 'n' ? (e.q > 1 ? 1.5 : 1) : e.k === 'v' || e.k === 'c' ? 1 : e.k === '+' ? kids(e).reduce((s, x) => s + size(x) + 1, 0) : e.k === '*' ? kids(e).reduce((s, x) => s + size(x) + 0.3, 0) : e.k === '^' && is(e.b, -1) ? size(e.a) + 0.6 : 1 + kids(e).reduce((s, x) => s + size(x), 0));
    const flat = (k, a) => a.reduce((r, x) => (x.k === k ? r.concat(flat(k, x.a)) : (r.push(x), r)), []);
    const coef = e => (e.k === 'n' ? [e, []] : e.k === '*' && e.a[0].k === 'n' ? [e.a[0], e.a.slice(1)] : e.k === '*' ? [U, e.a] : [U, [e]]);   // [المعامل، الباقي]
    const prod = a => (!a.length ? U : a.length === 1 ? a[0] : mul(...a));
    const base = e => (e.k === '^' ? [e.a, e.b] : [e, U]);
    const neg0 = e => { const c = coef(e)[0]; return c.v < 0; };
    let main = 'x';   // المتغير الأساسي للترتيب وكثيرات الحدود

    // كثيرة حدود: [معامل الثابت، معامل x، …]، أو null
    function toPoly(e) {
        const lim = 12;
        switch (e.k) {
            case 'n': return e.q ? [e] : null;
            case 'v': return e.n === main ? [O, U] : null;
            case '+': { const r = []; for (const t of e.a) { const p = toPoly(t); if (!p) return null; p.forEach((c, i) => { r[i] = r[i] ? nAdd(r[i], c) : c; }); } return r; }
            case '*': { let r = [U]; for (const t of e.a) { const p = toPoly(t); if (!p || p.length + r.length > lim + 2) return null; r = pMul(r, p); } return r; }
            case '^': { if (e.b.k !== 'n' || e.b.q !== 1 || e.b.p < 0 || e.b.p > lim) return null; const p = toPoly(e.a); if (!p || (p.length - 1) * e.b.p > lim) return null; let r = [U]; for (let i = 0; i < e.b.p; i++) r = pMul(r, p); return r; }
            default: return null;
        }
    }
    const pMul = (a, b) => { const r = Array(a.length + b.length - 1).fill(O); a.forEach((x, i) => b.forEach((y, j) => { r[i + j] = nAdd(r[i + j], nMul(x, y)); })); return r; };
    const mono = (c, n) => (n === 0 ? c : is(c, 1) ? xp(n) : mul(c, xp(n))), xp = n => (n === 1 ? V(main) : pow(V(main), n));
    const fromPoly = p => { const t = []; for (let i = p.length - 1; i >= 0; i--) if (p[i].v !== 0) t.push(mono(p[i], i)); return !t.length ? O : t.length === 1 ? t[0] : add(...t); };
    const trimP = p => { p = p.slice(); while (p.length > 1 && p[p.length - 1].v === 0) p.pop(); return p; };
    function pDiv(a, b) {   // قسمة بدون باقي، أو null
        a = trimP(a); b = trimP(b);
        if (b.length < 2 || a.length < b.length) return null;
        const q = Array(a.length - b.length + 1).fill(O), r = a.slice(), k = nInv(b[b.length - 1]);
        for (let i = q.length - 1; i >= 0; i--) { const c = nMul(r[i + b.length - 1], k); q[i] = c; b.forEach((y, j) => { r[i + j] = nAdd(r[i + j], nMul(NEG, nMul(c, y))); }); }
        return r.every(x => x.v === 0) ? q : null;
    }

    function sim(e) {
        switch (e.k) {
            case '/': return sMul([sim(e.a), sPow(sim(e.b), NEG)]);
            case '+': return sAdd(e.a.map(sim));
            case '*': return sMul(e.a.map(sim));
            case '^': return sPow(sim(e.a), sim(e.b));
            case 'f': return sFn(e.n, sim(e.a));
            case 'log': return sLog(sim(e.b), sim(e.a));
            default: return e;
        }
    }
    function sAdd(list) {
        const m = new Map();
        const open = l => flat('+', l).reduce((a, t) => { const [c, r] = coef(t); return r.length === 1 && r[0].k === '+' ? a.concat(open(r[0].a.map(x => { const [d, q] = coef(x), n = nMul(c, d); return q.length ? (is(n, 1) ? prod(q) : mul(n, ...q)) : n; }))) : (a.push(t), a); }, []);
        open(list).forEach(t => { const [c, r] = coef(t), k = r.map(key).sort().join('*'), o = m.get(k); if (o) o.c = nAdd(o.c, c); else m.set(k, { c, r }); });
        let t = [...m.values()].filter(o => o.c.v !== 0);
        // المتطابقات: sin²u + cos²u = 1 و sec²u − tan²u = 1 و csc²u − cot²u = 1 (بنفس المعامل والباقي)
        const sq = (o, n) => { const i = o.r.findIndex(f => f.k === '^' && is(f.b, 2) && f.a.k === 'f' && f.a.n === n); return i < 0 ? null : { u: key(o.r[i].a.a), rest: o.r.filter((_, j) => j !== i), k: o.r.filter((_, j) => j !== i).map(key).sort().join('*') }; };
        for (const [a, b, s] of [['sin', 'cos', 1], ['sec', 'tan', -1], ['csc', 'cot', -1]]) for (let i = 0; i < t.length; i++) for (let j = 0; j < t.length; j++) {
            if (i === j || !t[i] || !t[j]) continue;
            const p = sq(t[i], a), q = sq(t[j], b);
            if (p && q && p.u === q.u && p.k === q.k && t[i].c.v === s * t[j].c.v) { const c = t[i].c; t = t.filter((_, z) => z !== i && z !== j); return sAdd(t.map(o => sMul([o.c, ...o.r])).concat([sMul([c, ...p.rest])])); }
        }
        let r = t.map(o => (o.r.length ? (is(o.c, 1) ? prod(o.r) : mul(o.c, ...o.r)) : o.c));
        // كثيرات الحدود داخل المجموع: تنفتح أقواسها إذا يطلع أقصر
        const P = r.filter(x => toPoly(x));
        if (P.length > 1 || (P.length === 1 && P[0].k !== 'n')) {
            const p = fromPoly(toPoly(add(...P))), one = P.length === 1 ? P[0] : add(...P);
            if (size(p) <= size(one) && key(p) !== key(one)) { const q = is(p, 0) ? [] : flat('+', [p]), at = r.indexOf(P[0]); r = r.filter((x, i) => i < at || !P.includes(x)); r.splice(at, 0, ...q); }
        }
        return sAdd2(r);
    }
    const sAdd2 = r => (!r.length ? O : r.length === 1 ? r[0] : add(...order(r)));
    // الترتيب: قوى المتغير تنازليًا، وبعدها الباقي، والثابت بالآخر. والموجب أول إذا الأول سالب والباقي بيه موجب
    const deg = e => { const p = toPoly(e); return p ? trimP(p).length - 1 : null; };
    function order(r) {
        const ex = x => { const q = coef(x)[1]; if (!q.length) return x.k === 'n' ? 0 : null; const [b, n] = base(q[0]); return q.length === 1 && b.k === 'v' && b.n === main && n.k === 'n' ? n.v : null; };
        const d = r.some(x => ex(x) === null) ? r.map(deg) : r.map(ex);
        if (r.every((_, i) => d[i] !== null)) { const a = r.map((x, i) => [x, d[i]]).sort((a, b) => b[1] - a[1]).map(x => x[0]); if (a.length === 2 && neg0(a[0]) && !neg0(a[1])) a.reverse(); return a; }
        const k = r.map((x, i) => [x, i, x.k === 'n' ? 1 : 0]).sort((a, b) => a[2] - b[2] || a[1] - b[1]).map(x => x[0]), i = k.findIndex(x => !neg0(x));
        if (neg0(k[0]) && i > 0) k.unshift(k.splice(i, 1)[0]);
        return k;
    }
    const rank = e => { const b = base(e)[0]; return b.k === 'n' ? 0 : b.k === 'c' && e.k !== '^' ? 1 : b.k === 'v' ? (b.n === main ? 3 : b.n === 'y' ? 3.4 : b.n[0] === 'y' ? 3.6 : 2) : (b.k === 'f' || b.k === 'log') && !has(b, main) ? 8 : b.k === '+' ? (toPoly(b) ? 4 : 7) : e.k === '^' && has(e.b, main) ? 5 : 6; };
    function sMul(list) {
        let c = U;
        const m = new Map(), put = (b, x) => { const k = key(b), o = m.get(k); if (o) o.x = sAdd([o.x, x]); else m.set(k, { b, x }); };
        flat('*', list).forEach(f => { if (f.k === 'n') c = nMul(c, f); else { const [b, x] = base(f); put(b, x); } });
        if (c.v === 0) return O;
        let F = [];
        m.forEach(o => { const p = sPow(o.b, o.x); flat('*', [p]).forEach(f => { if (f.k === 'n') c = nMul(c, f); else F.push(f); }); });
        // كل مجموع داخل الضرب: يطلع منه العامل المشترك
        let more = false;
        if (F.length > 1 || (F.length === 1 && F[0].k === '^')) F = F.map(f => {
            const [b, x] = base(f);
            if (b.k !== '+' || x.k !== 'n') return f;
            let g = common(b);
            if (g && !is(x, 1) && g[0].k !== 'n') {
                const [n, r] = coef(g[0]), meet = r.some(q => { const k = key(base(q)[0]); return F.some(o => o !== f && key(base(o)[0]) === k); });
                if (!meet) g = is(n, 1) || is(n, -1) ? null : [n, sAdd(b.a.map(t => sMul([t, nInv(n)])))];
            }
            if (!g || (x.q !== 1 && !(g[0].k === 'n' && g[0].v > 0))) return f;
            if (x.q !== 1 && !sPow(g[0], x).q) return f;
            more = true;
            return mul(sPow(g[0], x), sPow(g[1], x));
        });
        if (more) return sMul([c, ...F]);
        // كثيرة حدود فوق وأخرى تحت: إذا تنقسم بدون باقي تنقسم
        const up = F.findIndex(f => f.k === '+' && toPoly(f)), dn = F.findIndex(f => f.k === '^' && f.b.k === 'n' && f.b.q === 1 && f.b.p < 0 && f.a.k === '+' && toPoly(f.a));
        if (up >= 0 && dn >= 0) { const q = pDiv(toPoly(F[up]), toPoly(F[dn].a)); if (q) return sMul([c, fromPoly(q), sPow(F[dn].a, nAdd(F[dn].b, U)), ...F.filter((_, i) => i !== up && i !== dn)]); }
        if (!F.length) return c;
        F = F.map((f, i) => [f, i, rank(f)]).sort((a, b) => a[2] - b[2] || a[1] - b[1]).map(x => x[0]);
        if (!is(c, 1)) F.unshift(c);
        return prod(F);
    }
    // العامل المشترك بين حدود مجموع: [العامل، الباقي] أو null
    function common(s) {
        const T0 = s.a.map(coef), C0 = T0.map(x => x[0]);
        let g = null;
        if (C0.every(c => c.q)) { const p = C0.reduce((a, c) => gcd(a, c.p), 0), q = C0.reduce((a, c) => a * c.q / gcd(a, c.q), 1); if (p && (p > 1 || q > 1)) g = N(p, q); }
        const F0 = T0.map(x => { const m = new Map(); x[1].forEach(f => { const [b, e] = base(f); if (e.k === 'n' && e.q) m.set(key(b), { b, e }); else m.set(key(f), { b: f, e: U }); }); return m; }), pull = [];
        F0[0].forEach((o, k) => { if (!F0.every(m => m.has(k))) return; const e = F0.map(m => m.get(k).e).reduce((a, b) => (b.v < a.v ? b : a)); if (e.v !== 0) pull.push([o.b, e]); });
        const neg = C0.every(c => c.v < 0) ? -1 : 1;
        if (!g && !pull.length && neg > 0) return null;
        const f = sMul([N(neg), g || U, ...pull.map(([b, e]) => sPow(b, e))]), inv = [N(neg), g ? nInv(g) : U, ...pull.map(([b, e]) => sPow(b, nMul(NEG, e)))];
        return [f, sAdd(s.a.map(t => sMul([t, ...inv])))];
    }
    const root = (n, k) => { const r = Math.round(Math.pow(n, 1 / k)); return Math.pow(r, k) === n ? r : 0; };
    function sPow(a, b) {
        if (is(b, 0)) return U;
        if (is(b, 1) || is(a, 1)) return a;
        if (is(a, 0) && b.k === 'n' && b.v > 0) return O;
        if (a.k === 'n' && b.k === 'n' && a.q && b.q) {
            if (b.q === 1 && Math.abs(b.p) <= 30) { const n = Math.abs(b.p), t = a.v === 0 ? null : N(a.p ** n, a.q ** n, a.dec); if (t && t.q) return b.p < 0 ? nInv(t) : t; }
            if (b.q > 1 && a.p > 0) {
                const x = root(a.p, b.q), y = root(a.q, b.q);
                if (x && y) return sPow(N(x, y), N(b.p));
                if (b.q === 2 && b.p === 1 && a.q === 1) { for (let k = Math.floor(Math.sqrt(a.p)); k > 1; k--) if (a.p % (k * k) === 0) return mul(N(k), pow(N(a.p / (k * k)), HALF)); }
                if (a.q > 1) return sMul([sPow(N(a.p), b), sPow(N(a.q), nMul(NEG, b))]);
            }
        }
        if (a.k === '^') {
            const m = a.b, whole = b.k === 'n' && b.q === 1, pos = a.a.k === 'c' || (a.a.k === 'n' && a.a.v > 0);
            if (whole || pos || (m.k === 'n' && b.k === 'n' && (m.p % 2 !== 0 || nMul(m, b).p % 2 === 0))) return sPow(a.a, sMul([m, b]));
        }
        if (a.k === '*' && b.k === 'n') {
            if (b.q === 1) return sMul(a.a.map(f => sPow(f, b)));
            const c = coef(a)[0];
            if (c.v > 0 && !is(c, 1)) { const r = sPow(c, b); if (r.k === 'n') return sMul([r, sPow(prod(coef(a)[1]), b)]); }
        }
        if (a.k === 'c' && a.n === 'e') { const [c, r] = coef(b); if (r.length === 1 && r[0].k === 'f' && r[0].n === 'ln') return sPow(r[0].a, c); }
        return pow(a, b);
    }
    const ODD = ['sin', 'tan', 'cot', 'csc', 'asin', 'atan', 'sinh', 'tanh'], EVEN = ['cos', 'sec', 'cosh', 'abs'];
    function sFn(n, a) {
        if (n === 'sqrt') return sPow(a, HALF);
        if (n === 'cbrt') return sPow(a, N(1, 3));
        if (n === 'exp') return sPow(E, a);
        if (is(a, 0) && ['sin', 'tan', 'asin', 'atan', 'sinh', 'tanh', 'abs'].includes(n)) return O;
        if (is(a, 0) && ['cos', 'sec', 'cosh'].includes(n)) return U;
        if (n === 'ln') { if (is(a, 1)) return O; if (a.k === 'c' && a.n === 'e') return U; if (a.k === '^' && a.a.k === 'c' && a.a.n === 'e') return a.b; }
        if (n === 'abs' && a.k === 'n') return a.v < 0 ? nMul(NEG, a) : a;
        const s = a.k === '+' ? a.a.every(neg0) : neg0(a);
        if (s && (ODD.includes(n) || EVEN.includes(n))) { const p = a.k === '+' ? sAdd(a.a.map(x => sMul([NEG, x]))) : sMul([NEG, a]); return ODD.includes(n) ? sMul([NEG, fn(n, p)]) : fn(n, p); }
        return fn(n, a);
    }
    function sLog(b, a) {
        if (b.k === 'c' && b.n === 'e') return sFn('ln', a);
        if (is(a, 1)) return O;
        if (key(a) === key(b)) return U;
        if (a.k === '^' && key(a.a) === key(b)) return a.b;
        if (a.k === 'n' && b.k === 'n' && a.q === 1 && b.q === 1 && b.p > 1) for (let i = 1, t = b.p; t <= a.p; i++, t *= b.p) if (t === a.p) return N(i);
        return log(b, a);
    }
    // المجموع النهائي: إذا العامل المشترك يقصّره ينكتب ضربًا
    function pull(e) {
        if (e.k !== '+') return e;
        const g = common(e), one = x => { const r = coef(x)[1]; return !r.length || (r.length === 1 && base(r[0])[0].k === 'v' && base(r[0])[1].k === 'n'); };
        if (!g || e.a.every(one)) return e;   // حدود c·xⁿ تبقى مجموع
        const m = sMul(g);
        return size(m) + 0.01 < size(e) ? m : e;
    }
    function tidy(e) {
        let r = sim(e), k = key(r);
        for (let i = 0; i < 4; i++) { r = sim(pull(r)); const n = key(r); if (n === k) break; k = n; }
        return pull(r);
    }

    // ===================================================================== الكتابة: H للصفحة (كسور وجذور وأسس مثل الكتاب)، و P نص يقدر القارئ يقراه من جديد
    const isNeg = e => (e.k === 'n' ? e.v < 0 : e.k === '*' ? isNeg(e.a[0]) : e.k === '/' ? isNeg(e.a) : false);
    const flip = e => (e.k === 'n' ? nMul(NEG, e) : e.k === '*' ? (is(e.a[0], -1) ? prod(e.a.slice(1)) : mul(flip(e.a[0]), ...e.a.slice(1))) : div(flip(e.a), e.b));
    // الكسر: خطه يوكف على محور السطر. وإذا البسط أو المقام بيه كسر ثاني، ينحسب شكد يصعد فوق السطر (u) وشكد ينزل تحته (w) بوحدة em
    const EXT = (s, k, plain, one) => { let m = /class="frc"/.test(s) ? one * 0.95 : plain, x; const re = new RegExp(`data-${k}="([\\d.]+)"`, 'g'); while ((x = re.exec(s))) m = Math.max(m, x[1] * 0.95); return m; };
    const FRAC = (a, b) => {
        let z = '';
        if (/class="frc"/.test(a + b)) { const ua = EXT(a, 'u', 1.07, 1.85), wa = EXT(a, 'w', 0.38, 1.25), up = wa + 0.4, h = ua + wa + EXT(b, 'u', 1.07, 1.85) + EXT(b, 'w', 0.38, 1.25) + 0.2; z = ` style="vertical-align:${f2(up)}em" data-u="${f2(ua + up)}" data-w="${f2(h - ua - up)}"`; }
        return `<span class="frc"${z}><span>${a}</span><span>${b}</span></span>`;
    };
    const supUp = s => { const u = EXT(s, 'u', 0, 1.85) / 0.95; return u > 1.9 ? ` style="top:${f2(-0.95 - (u - 1.85) * 1.3)}em"` : ''; };   // أس فوق قوس طويل
    const ROOT = (a, n) => `<span class="mr">${n ? `<sup>${n}</sup>` : ''}<svg viewBox="0 0 10 20" preserveAspectRatio="none" aria-hidden="true"><path d="M.6 11.800l2.300-1.300 3.600 8.500L9.700.8"/></svg><span>${a}</span></span>`;
    const PAR = s => (/class="frc"/.test(s) ? `<span class="mp">${s}</span>` : `(${s})`);
    const nTxt = e => (!e.q ? mn(K.num6(e.v)) : e.q === 1 ? mn(e.p) : null);
    const decimal = e => { let q = e.q; while (q % 2 === 0) q /= 2; while (q % 5 === 0) q /= 5; return q === 1; };
    const isAtom = e => e.k === 'v' || e.k === 'c' || (e.k === 'n' && e.v >= 0 && (e.q === 1 || !e.q || (e.dec && decimal(e))));
    const FNM = { asin: 'sin<sup>−1</sup>', acos: 'cos<sup>−1</sup>', atan: 'tan<sup>−1</sup>' }, TH = '\u2009';
    // القوى السالبة والكسور تنزل للمقام: [البسط، المقام]
    function split(a) {
        const up = [], dn = [];
        a.forEach(f => {
            if (f.k === '^' && f.b.k === 'n' && f.b.v < 0) dn.push(is(f.b, -1) ? f.a : pow(f.a, nMul(NEG, f.b)));
            else if (f.k === 'n' && f.q > 1 && !(f.dec && decimal(f))) { if (f.p !== 1) up.push(N(f.p)); dn.push(N(f.q)); } else up.push(f);
        });
        return [up, dn];
    }
    const hFrac = (a, b, p, sm) => {
        if (!sm) { const s = FRAC(H(a, 0), H(b, 0)); return p > 2 ? PAR(s) : s; }
        const s = H(a, a.k === '+' ? 2 : 0, true) + '/' + H(b, isAtom(b) || b.k === 'f' || b.k === '^' ? 0 : 3, true);
        return p > 1 ? `(${s})` : s;
    };
    // sm: داخل أس أو داخل دالة، فالكسر ينكتب بسطر واحد
    function H(e, p, sm) {
        p = p || 0;
        switch (e.k) {
            case 'n': {
                if (e.v < 0) { const s = '−' + H(nMul(NEG, e), 0, sm); return p > 1 ? `(${s})` : s; }
                const t = nTxt(e) || (e.dec && decimal(e) ? String(e.v) : null);
                return t || hFrac(N(e.p), N(e.q), p, sm);
            }
            case 'v': return e.n.length > 1 ? `<i>${e.n[0]}</i>′` : `<i>${e.n}</i>`;
            case 'c': return e.n === 'e' ? '<i>e</i>' : 'π';
            case '+': {
                let s = '';
                e.a.forEach((t, i) => { const n = isNeg(t); s += (i ? (n ? ' − ' : ' + ') : n ? '−' : '') + H(n ? flip(t) : t, 1, sm); });
                return p > 0 ? PAR(s) : s;
            }
            case '*': {
                if (isNeg(e)) { const s = '−' + H(flip(e), 1, sm); return p > 1 ? PAR(s) : s; }
                const [up, dn] = split(e.a);
                if (dn.length) return hFrac(prod(up), prod(dn), p, sm);
                if (up.length === 1) return H(up[0], p, sm);
                let s = '', q = null;
                up.forEach(f => {
                    const h = H(f, 2, sm), fnl = x => x && ((x.k === 'f' && !['abs', 'sqrt', 'cbrt'].includes(x.n)) || x.k === 'log' || (x.k === '^' && fnl(x.a) && x.b.k === 'n' && x.b.q === 1));
                    s += (!q ? '' : /^[\d−]/.test(h) || (fnl(q) && !fnl(f)) || (q.k === 'n' && f.k === 'n') || f.k === 'd' || q.k === 'd' || (/class="frc"/.test(h) && q.k !== 'n') ? ' · ' : fnl(f) ? TH : '') + h;
                    q = f;
                });
                return p > 2 ? PAR(s) : s;
            }
            case '/': { const s = hFrac(e.a, e.b, p, sm); return s; }
            case '^': {
                const a = e.a, b = e.b;
                if (b.k === 'n' && b.v < 0) return hFrac(U, is(b, -1) ? a : pow(a, nMul(NEG, b)), p, sm);
                if (b.k === 'n' && b.q > 1 && !b.dec && ((b.q === 2 && (b.p === 1 || b.p === 3)) || (b.q === 3 && b.p === 1))) return ROOT(H(b.p === 1 ? a : pow(a, N(b.p)), 0, sm), b.q === 2 ? '' : b.q);
                if (a.k === 'f' && b.k === 'n' && b.q === 1 && !['abs', 'sqrt', 'cbrt', 'asin', 'acos', 'atan'].includes(a.n)) return `${a.n}<sup>${b.p}</sup>${hArg(a.a, sm)}`;
                return (isAtom(a) ? H(a, 0, sm) : a.k === 'f' && ['abs'].includes(a.n) ? H(a, 0, sm) : PAR(H(a, 0, sm))) + `<sup${supUp(H(a, 0, sm))}>${H(b, 0, true)}</sup>`;
            }
            case 'f': {
                if (e.n === 'abs') return `|${H(e.a, 0, sm)}|`;
                if (e.n === 'sqrt' || e.n === 'cbrt') return ROOT(H(e.a, 0, sm), e.n === 'cbrt' ? 3 : '');
                const s = (FNM[e.n] || e.n) + hArg(e.a, sm);
                return p > 2 ? PAR(s) : s;
            }
            case 'log': { const s = `log<sub>${H(e.b, 0, true)}</sub>${hArg(e.a, sm)}`; return p > 2 ? PAR(s) : s; }
            case 'd': return isAtom(e.a) ? H(e.a) + '′' : PAR(H(e.a, 0, sm)) + '′';
            default: return '';
        }
    }
    const hArg = (a, sm) => (isAtom(a) ? TH + H(a, 0, sm) : PAR(H(a, 0, sm || size(a) < 3.9)));
    const M = html => `<span class="mx">${html}</span>`, HM = e => M(H(e)), ME = (html, cls) => `<div class="lab-eq ltr mx${cls ? ' ' + cls : ''}">${html}</div>`;   // معادلة داخل نص، ومعادلة بسطر وحدها

    // قيمة مضبوطة إذا تنعرف: كسر، جذر، مضاعف π، وإلا رقم عشري. ترجع نص HTML
    function asFrac(v, max) { max = max || 400; for (let q = 1; q <= max; q++) { const p = Math.round(v * q); if (Math.abs(v - p / q) < Math.min(1e-7, 1e-11 * Math.max(1, Math.abs(v)))) return N(p, q); } return null; }
    function exact(v) {
        if (!isFinite(v)) return null;
        if (Math.abs(v) < 1e-12) return O;
        const f = asFrac(v);
        if (f) return f;
        const a = Math.abs(v), s = v < 0 ? NEG : U, r = asFrac(a * a, 200);
        if (r && r.p < 5000) return sMul([s, sPow(r, HALF)]);
        const p = asFrac(a / Math.PI, 60);
        if (p) return sMul([s, p, PI]);
        const l = a < 5.5 && asFrac(Math.exp(a), 12);
        if (l && l.v > 1 && l.p < 200) return sMul([s, fn('ln', l)]);
        const x = asFrac(a / Math.E, 12), y = x ? null : asFrac(a * Math.E, 12);
        return x ? sMul([s, x, E]) : y ? sMul([s, y, pow(E, NEG)]) : null;
    }
    const sig = (v, n) => mn(K.sig(v, n || 4)), val = (v, n) => { const e = exact(v); return e ? H(e) : sig(v, n || 5); };
    const valB = v => { const e = exact(v), h = e ? H(e) : ''; return e && (e.k !== 'n' || (e.q > 1 && !decimal(e)) || (e.q > 1000)) ? `${h} ≈ ${sig(v, 5)}` : e ? (e.k === 'n' && e.q > 1 ? `${h} = ${mn(K.num6(v))}` : h) : sig(v, 6); };   // المضبوطة ومعها العشرية

    // ===================================================================== الاشتقاق بالقواعد. أرقام القواعد أرقامها بالمحاضرة الثالثة
    const RU = {
        c: [1, T('مشتقة الثابت', 'Constant'), '(<i>c</i>)′ = 0'], n: [2, T('قاعدة القوى', 'Power rule'), '(<i>u</i><sup><i>n</i></sup>)′ = <i>n</i> · <i>u</i><sup><i>n</i>−1</sup> · <i>u</i>′'], i: [2, T('مشتقة المقلوب', 'Reciprocal'), `<span class="mp">${FRAC('1', '<i>u</i>')}</span>′ = −${FRAC('<i>u</i>′', '<i>u</i><sup>2</sup>')}`],
        k: [3, T('الثابت المضروب', 'Constant multiple'), '(<i>c</i> · <i>u</i>)′ = <i>c</i> · <i>u</i>′'], s: [4, T('المجموع والفرق', 'Sum and difference'), '(<i>u</i> ± <i>v</i>)′ = <i>u</i>′ ± <i>v</i>′'],
        p: [5, T('قاعدة الضرب', 'Product rule'), '(<i>u</i> · <i>v</i>)′ = <i>u</i> · <i>v</i>′ + <i>v</i> · <i>u</i>′'], p3: [5, T('ضرب ثلاث دوال', 'Three factors'), '(<i>u</i><i>v</i><i>w</i>)′ = <i>uv</i> · <i>w</i>′ + <i>uw</i> · <i>v</i>′ + <i>vw</i> · <i>u</i>′'],
        q: [6, T('قاعدة القسمة', 'Quotient rule'), `<span class="mp">${FRAC('<i>u</i>', '<i>v</i>')}</span>′ = ${FRAC('<i>v</i> · <i>u</i>′ − <i>u</i> · <i>v</i>′', '<i>v</i><sup>2</sup>')}`],
        e: [7, T('الدالة الأسية', 'Exponential'), '(<i>a</i><sup><i>u</i></sup>)′ = <i>a</i><sup><i>u</i></sup> · ln <i>a</i> · <i>u</i>′'], ee: [7, T('الدالة الأسية', 'Exponential'), '(<i>e</i><sup><i>u</i></sup>)′ = <i>e</i><sup><i>u</i></sup> · <i>u</i>′'],
        g: [8, T('اللوغاريتم', 'Logarithm'), `(log<sub><i>a</i></sub>${TH}<i>u</i>)′ = ${FRAC('<i>u</i>′', `<i>u</i> · ln${TH}<i>a</i>`)}`], ln: [8, T('اللوغاريتم الطبيعي', 'Natural log'), `(ln${TH}<i>u</i>)′ = ${FRAC('<i>u</i>′', '<i>u</i>')}`],
        sin: [9, T('مشتقة sin', 'Derivative of sin'), `(sin${TH}<i>u</i>)′ = cos${TH}<i>u</i> · <i>u</i>′`], cos: [10, T('مشتقة cos', 'Derivative of cos'), `(cos${TH}<i>u</i>)′ = −sin${TH}<i>u</i> · <i>u</i>′`],
        tan: [11, T('مشتقة tan', 'Derivative of tan'), `(tan${TH}<i>u</i>)′ = sec<sup>2</sup>${TH}<i>u</i> · <i>u</i>′`], cot: [12, T('مشتقة cot', 'Derivative of cot'), `(cot${TH}<i>u</i>)′ = −csc<sup>2</sup>${TH}<i>u</i> · <i>u</i>′`],
        sec: [13, T('مشتقة sec', 'Derivative of sec'), `(sec${TH}<i>u</i>)′ = sec${TH}<i>u</i>${TH}tan${TH}<i>u</i> · <i>u</i>′`], csc: [14, T('مشتقة csc', 'Derivative of csc'), `(csc${TH}<i>u</i>)′ = −csc${TH}<i>u</i>${TH}cot${TH}<i>u</i> · <i>u</i>′`],
        asin: [0, T('مشتقة sin⁻¹', 'Derivative of sin⁻¹'), `(sin<sup>−1</sup>${TH}<i>u</i>)′ = ${FRAC('<i>u</i>′', ROOT('1 − <i>u</i><sup>2</sup>'))}`], acos: [0, T('مشتقة cos⁻¹', 'Derivative of cos⁻¹'), `(cos<sup>−1</sup>${TH}<i>u</i>)′ = −${FRAC('<i>u</i>′', ROOT('1 − <i>u</i><sup>2</sup>'))}`], atan: [0, T('مشتقة tan⁻¹', 'Derivative of tan⁻¹'), `(tan<sup>−1</sup>${TH}<i>u</i>)′ = ${FRAC('<i>u</i>′', '1 + <i>u</i><sup>2</sup>')}`],
        sinh: [0, T('مشتقة sinh', 'Derivative of sinh'), `(sinh${TH}<i>u</i>)′ = cosh${TH}<i>u</i> · <i>u</i>′`], cosh: [0, T('مشتقة cosh', 'Derivative of cosh'), `(cosh${TH}<i>u</i>)′ = sinh${TH}<i>u</i> · <i>u</i>′`], tanh: [0, T('مشتقة tanh', 'Derivative of tanh'), `(tanh${TH}<i>u</i>)′ = ${FRAC('<i>u</i>′', `cosh<sup>2</sup>${TH}<i>u</i>`)}`],
        sqrt: [2, T('الجذر التربيعي', 'Square root'), `(${ROOT('<i>u</i>')})′ = ${FRAC('<i>u</i>′', `2${ROOT('<i>u</i>')}`)}`], cbrt: [2, T('الجذر التكعيبي', 'Cube root'), `(${ROOT('<i>u</i>', 3)})′ = ${FRAC('<i>u</i>′', `3 · (${ROOT('<i>u</i>', 3)})<sup>2</sup>`)}`],
        abs: [0, T('القيمة المطلقة', 'Absolute value'), `|<i>u</i>|′ = ${FRAC('<i>u</i>', '|<i>u</i>|')} · <i>u</i>′`], l: [0, T('الاشتقاق اللوغاريتمي', 'Logarithmic differentiation'), `(<i>u</i><sup><i>v</i></sup>)′ = <i>u</i><sup><i>v</i></sup> · (<i>v</i> · ln${TH}<i>u</i>)′`]
    };
    const DX = { x: U };   // مشتقة كل حرف: المتغير نفسه 1، وغير المذكور ثابت
    const cst = (e, c) => !Object.keys(c).some(v => has(e, v));
    // ضرب وجمع بدون ترتيب (للعرض): يشيلن الواحد والصفر فقط
    const mm = (...a) => { const f = flat('*', a).filter(x => !is(x, 1)); return f.some(x => is(x, 0)) ? O : prod(sgn(f)); };
    const sgn = f => { let n = 0; const r = f.filter(x => (is(x, -1) ? (n++, false) : true)); if (n % 2) { if (r.length && r[0].k === 'n') r[0] = nMul(NEG, r[0]); else r.unshift(NEG); } return r; };
    const aa = (...a) => { const t = a.filter(x => !is(x, 0)); return !t.length ? O : t.length === 1 ? t[0] : add(...t); };
    const dv = (a, b) => (is(a, 0) ? O : is(b, 1) ? a : div(a, b));
    // قاعدة وحدة على أعلى مستوى. g(u): شنو ينكتب مكان مشتقة الجزء الداخلي
    function rule(e, c, g) {
        if (cst(e, c)) return { r: 'c', d: O };
        const no = x => cst(x, c);
        switch (e.k) {
            case 'v': return { r: 'x', d: c[e.n] };
            case '+': return { r: 's', d: aa(...e.a.map(x => (no(x) ? O : g(x)))) };
            case '*': {
                const k = e.a.filter(no), f = e.a.filter(x => !no(x));
                if (f.length === 1) return { r: 'k', d: mm(...k, g(f[0])) };
                const s = aa(...f.map((x, i) => [x, i]).reverse().map(([x, i]) => mm(...f.filter((_, j) => j !== i), g(x))));
                return { r: f.length === 3 ? 'p3' : 'p', d: k.length ? mm(...k, s) : s };
            }
            case '/': return no(e.b) ? { r: 'k', d: dv(g(e.a), e.b) } : no(e.a) ? { r: 'i', d: dv(mm(NEG, e.a, g(e.b)), pow(e.b, 2)) } : { r: 'q', d: dv(aa(mm(e.b, g(e.a)), mm(NEG, e.a, g(e.b))), pow(e.b, 2)) };
            case '^': {
                const { a, b } = e;
                if (no(b)) { const m = b.k === 'n' ? nAdd(b, NEG) : aa(b, NEG); return { r: 'n', d: mm(b, is(m, 1) ? a : is(m, 0) ? U : pow(a, m), g(a)) }; }
                if (no(a)) return a.k === 'c' && a.n === 'e' ? { r: 'ee', d: mm(e, g(b)) } : { r: 'e', d: mm(e, fn('ln', a), g(b)) };
                return { r: 'l', d: mm(e, aa(mm(g(b), fn('ln', a)), dv(mm(b, g(a)), a))) };
            }
            case 'log': {
                if (!no(e.b)) return rule(div(fn('ln', e.a), fn('ln', e.b)), c, g);
                return e.b.k === 'c' && e.b.n === 'e' ? { r: 'ln', d: dv(g(e.a), e.a) } : { r: 'g', d: dv(g(e.a), mm(e.a, fn('ln', e.b))) };
            }
            case 'f': {
                const u = e.a, d = g(u), F = n => fn(n, u);
                switch (e.n) {
                    case 'sin': return { r: 'sin', d: mm(F('cos'), d) };
                    case 'cos': return { r: 'cos', d: mm(NEG, F('sin'), d) };
                    case 'tan': return { r: 'tan', d: mm(pow(F('sec'), 2), d) };
                    case 'cot': return { r: 'cot', d: mm(NEG, pow(F('csc'), 2), d) };
                    case 'sec': return { r: 'sec', d: mm(F('sec'), F('tan'), d) };
                    case 'csc': return { r: 'csc', d: mm(NEG, F('csc'), F('cot'), d) };
                    case 'ln': return { r: 'ln', d: dv(d, u) };
                    case 'sqrt': return { r: 'sqrt', d: dv(d, mm(TWO, e)) };
                    case 'cbrt': return { r: 'cbrt', d: dv(d, mm(N(3), pow(e, 2))) };
                    case 'abs': return { r: 'abs', d: mm(dv(u, e), d) };
                    case 'asin': return { r: 'asin', d: dv(d, fn('sqrt', add(U, mm(NEG, pow(u, 2))))) };
                    case 'acos': return { r: 'acos', d: dv(mm(NEG, d), fn('sqrt', add(U, mm(NEG, pow(u, 2))))) };
                    case 'atan': return { r: 'atan', d: dv(d, add(U, pow(u, 2))) };
                    case 'sinh': return { r: 'sinh', d: mm(F('cosh'), d) };
                    case 'cosh': return { r: 'cosh', d: mm(F('sinh'), d) };
                    default: return { r: 'tanh', d: dv(d, pow(F('cosh'), 2)) };
                }
            }
            default: return { r: 'c', d: O };
        }
    }
    const dr = (e, c) => rule(e, c, x => dr(x, c)).d;   // المشتقة قبل الترتيب
    // إشارة سالبة قدام قوس بيه طرح: تدخل للقوس (−(y² − 1) ← (1 − y²))
    const signs = e => {
        if (e.k !== '*' || e.a[0].k !== 'n' || e.a[0].v >= 0) return e;
        const i = e.a.findIndex(f => f.k === '+' && f.a.length === 2 && !neg0(f.a[0]) && neg0(f.a[1]));
        if (i < 0) return e;
        const f = e.a.slice(), s = f[i].a;
        f[i] = add(sMul([NEG, s[1]]), sMul([NEG, s[0]]));
        const c = nMul(NEG, f[0]);
        return prod(is(c, 1) ? f.slice(1) : [c, ...f.slice(1)]);
    };
    const nice = e => signs(tidy(e)), D = (e, c) => nice(dr(e, c || DX));
    const subst = (e, v, w) => (e.k === 'v' ? (e.n === v ? w : e) : e.k === '+' || e.k === '*' ? { k: e.k, a: e.a.map(x => subst(x, v, w)) } : e.k === 'f' ? fn(e.n, subst(e.a, v, w)) : e.k === '/' || e.k === '^' || e.k === 'log' ? { k: e.k, a: subst(e.a, v, w), b: subst(e.b, v, w) } : e);

    // حد تنعرف مشتقته مباشرة: c·xⁿ أو c·f(x) أو مجموع منهن
    function basic(e, c, v) {
        if (cst(e, c)) return true;
        if (e.k === '+') return e.a.every(x => basic(x, c, v));
        const s = sim(e);
        if (s.k === '+') return e.k === '*' && e.a.filter(x => !cst(x, c)).length === 1 && basic(e.a.find(x => !cst(x, c)), c, v);
        const f = (s.k === '*' ? s.a : [s]).filter(x => !cst(x, c));
        if (f.length !== 1) return false;
        const t = f[0], me = x => x.k === 'v' && x.n === v;
        return me(t) || (t.k === '^' && ((me(t.a) && cst(t.b, c)) || (cst(t.a, c) && me(t.b)))) || (t.k === 'f' && me(t.a) && t.n !== 'abs') || (t.k === 'log' && cst(t.b, c) && me(t.a));
    }
    // الاشتقاق خطوة خطوة: [{r القاعدة، x العبارة، a بعلامات الاشتقاق، b بعد حساب البسيط}]
    function walk(e, c, v) {
        const list = [];
        const go = x => {
            const rest = [], g1 = u => (basic(u, c, v) ? nice(dr(u, c)) : (rest.push(u), D1(u))), R = rule(x, c, D1), Q = rule(x, c, g1);
            list.push({ r: R.r, x, a: R.d, b: Q.d });
            rest.forEach(go);
        };
        if (basic(e, c, v)) list.push({ r: e.k === '+' ? 's' : rule(sim(e), c, D1).r, x: e, a: null, b: null }); else go(e);
        return list;
    }
    // عوامل كثيرة بقوى: الاشتقاق اللوغاريتمي أقصر (المثال 8 – f). ترجع [[u، n]، …] أو null
    function powers(e) {
        const r = [], go = (x, n) => { if (x.k === '*') x.a.forEach(y => go(y, n)); else if (x.k === '/') { go(x.a, n); go(x.b, nMul(NEG, n)); } else if (x.k === '^' && x.b.k === 'n' && x.b.q) go(x.a, nMul(n, x.b)); else if (x.k === 'f' && x.n === 'sqrt') go(x.a, nMul(n, HALF)); else r.push([x, n]); };
        go(e, U);
        const f = r.filter(x => has(x[0], 'x'));
        return f.length > 2 && f.every(x => x[0].k !== 'n') && f.some(x => x[1].q > 1) ? r : null;
    }

    // ===================================================================== النهايات: تعويض مباشر، وبعده لوبيتال كل ما يطلع 0/0 أو ∞/∞
    const snap = (v, tol) => { tol = tol || 1e-6; const near = (x, m) => { for (let q = 1; q <= m; q++) { const p = Math.round(x * q); if (p && Math.abs(x - p / q) < tol * Math.max(1, Math.abs(x))) return p / q; } return null; }, a = near(v, 60), b = a === null ? near(v / Math.PI, 12) : null; return a !== null ? a : b !== null ? b * Math.PI : Math.abs(v - Math.E) < tol ? Math.E : v; };
    const inTrig = e => (e.k === 'f' && ['tan', 'cot', 'sec', 'csc'].includes(e.n) ? (e.n === 'tan' ? div(fn('sin', e.a), fn('cos', e.a)) : e.n === 'cot' ? div(fn('cos', e.a), fn('sin', e.a)) : div(U, fn(e.n === 'sec' ? 'cos' : 'sin', e.a))) : e.k === '+' || e.k === '*' ? { k: e.k, a: e.a.map(inTrig) } : e.k === '^' || e.k === '/' ? { k: e.k, a: inTrig(e.a), b: inTrig(e.b) } : e);
    // دوال بطيئة (اللوغاريتم ومقلوبه): قيمها عند ‎10^±10 و ‎10^±20 و … والفرق بينها يحدد هل تقرب لرقم أو تروح لما لا نهاية
    const slow = (f, p) => { const Y = [10, 20, 40, 80, 160].map(n => f(Math.pow(10, p * n))); if (!Y.every(isFinite)) return undefined; const e = Y[4] - Y[3], q = e / (Y[3] - Y[2]); if (q >= 0.95) return Math.sign(e) * Infinity; if (q > 0 && q < 0.8) { const L = Y[4] + e * q / (1 - q); return Math.abs(L) < 1e-6 ? 0 : snap(L); } return null; };
    // قيمة جزء قرب a: رقم، أو ±Infinity، أو null (يتذبذب أو مو معرّف). side: ‎+1 من اليمين، −1 من اليسار، 0 الجهتين
    function lval(e, v, a, side) {
        a = a || 0;   // بدون ‎−0
        const f = comp(e, v), z = y => (Math.abs(y) < 1e-11 ? 0 : y);
        if (!isFinite(a)) {
            const s = a > 0 ? 1 : -1, y = [1e2, 1e3, 1e4, 1e5, 1e6, 1e7].map(x => f(s * x)), l = y[5];
            if (y.slice(2).some(q => q === Infinity || q === -Infinity)) { const q = y.find((q, i) => i > 1 && !isFinite(q)); return isNaN(q) ? null : q; }
            if (y.slice(1).some(isNaN)) { const n = [6, 12, 25, 50, 100, 200, 350, 600].map(x => f(s * x)), k = n.findIndex(q => !isFinite(q)), g = k < 0 ? n : n.slice(0, k), m = g.length; return m > 3 && Math.abs(g[m - 1] - g[m - 2]) < 1e-8 * Math.max(1, Math.abs(g[m - 1])) ? snap(g[m - 1]) : null; }   // e^x كبرت وطلعت برّه مدى الأرقام
            // فروق تصغر بنسبة ثابتة: النهاية من مجموع المتسلسلة الهندسية (آيتكن). وإذا بطيئة (مثل 1/ln x) تنفحص بأبعد
            const d = [1, 2, 3, 4, 5].map(i => y[i] - y[i - 1]), q = d[4] / d[3], end = (l, d, q) => { const L = l + d * q / (1 - q); return Math.abs(L) < 1e-6 ? 0 : snap(L); };
            if (Math.abs(d[4]) < 1e-9 * Math.max(1, Math.abs(l))) return Math.abs(l) < 1e-6 ? 0 : snap(l);
            if (q > 0 && q < 0.5) return end(l, d[4], q);
            if (Math.abs(d[4]) < 1e-3 * Math.max(1, Math.abs(l)) && Math.abs(d[4]) <= Math.abs(d[2]) + 1e-12) return Math.abs(l) < 2e-5 && Math.abs(l) <= Math.abs(y[3]) ? 0 : snap(l);
            if (d.slice(1).some(t => Math.sign(t) !== Math.sign(d[4]))) return null;
            const Y = slow(x => f(s * x), 1);
            if (Y !== undefined) return Y;
            return q >= 0.95 ? Math.sign(d[4]) * Infinity : null;
        }
        const y = f(a);
        if (y === 0 && a === 0 && side === 0) { const h = 1e-6; if (Math.abs(f(h)) < 1e-3 && Math.abs(f(-h)) < 1e-3) return 0; }
        if (isFinite(y) && Math.abs(y) < 1e11) { const h = 1e-6, n = [side >= 0 ? f(a + h) : y, side <= 0 ? f(a - h) : y].filter(q => !isNaN(q)); if (n.length && n.every(q => Math.abs(q - y) < 1e-3 * Math.max(1, Math.abs(y)))) return z(y); }
        const one = s => {
            const t = [1e-2, 1e-3, 1e-4, 1e-5, 1e-6].map(h => f(a + s * h));
            if (t.some(q => isNaN(q))) return isNaN(t[4]) || isNaN(t[3]) ? undefined : t[4];
            if (!isFinite(t[4]) || (Math.abs(t[4]) > Math.abs(t[3]) * 1.05 && Math.abs(t[4]) > 5 && Math.abs(t[3]) > Math.abs(t[2]) * 1.03 && Math.sign(t[4]) === Math.sign(t[3]))) return Math.sign(t[4]) * Infinity;
            if (Math.abs(t[4] - t[3]) < 1e-3 * Math.max(1, Math.abs(t[4]))) return snap(z((10 * t[4] - t[3]) / 9), 1e-7);
            const w = a === 0 ? slow(x => f(s * x), -1) : undefined;
            return w === undefined ? null : w;
        };
        const r = side >= 0 ? one(1) : undefined, l = side <= 0 ? one(-1) : undefined;
        if (r === undefined && l === undefined) return null;
        if (r === undefined || l === undefined || r === l) return r === undefined ? l : r;
        return Math.abs(r) === Infinity && Math.abs(l) === Infinity ? 'pm' : (typeof r === 'number' && typeof l === 'number' && Math.abs(r - l) < 1e-4 ? r : null);
    }
    // البسط والمقام: القسمة والقوى السالبة تنزل للمقام
    function quot(e) {
        const up = [], dn = [];
        const go = (x, inv) => {
            if (x.k === '*') x.a.forEach(y => go(y, inv));
            else if (x.k === '/') { go(x.a, inv); go(x.b, !inv); }
            else if (x.k === '^' && x.b.k === 'n' && x.b.v < 0) go(is(x.b, -1) ? x.a : pow(x.a, nMul(NEG, x.b)), !inv);
            else if (!is(x, 1)) (inv ? dn : up).push(x);
        };
        go(e, false);
        if (e.k === '+') {   // فرق كسور: توحيد المقامات إذا كلها كسور
            const q = e.a.map(t => quot(t));
            if (q.some(x => !is(x[1], 1))) { const den = q.map(x => x[1]).filter((x, i, l) => !is(x, 1) && l.findIndex(y => key(y) === key(x)) === i), all = prod(den); return [add(...q.map(x => mm(x[0], ...den.filter(d => key(d) !== key(x[1]))))), all]; }
        }
        return [prod(sgn(up)), prod(dn)];
    }
    const fnc = x => x.k === 'log' || (x.k === 'f' && !['sqrt', 'cbrt', 'abs'].includes(x.n)) || kids(x).some(fnc), vexp = (x, v) => (x.k === '^' && has(x.b, v)) || kids(x).some(y => vexp(y, v));
    // المعامل الرقمي كله كسر واحد: بسطه يبقى فوق ومقامه ينزل تحت، حتى ما يطلع كسر داخل كسر: (1 − cos x)/(3x²)
    const lift = (n, d) => { const [a, A] = coef(n), [b, B] = coef(d); if (!a.v || !b.v) return [n, d]; const r = nMul(a, nInv(b)), p = N(r.p, 1), q = N(r.q, 1); return [is(p, 1) && A.length ? prod(A) : A.length ? mul(p, ...A) : p, is(q, 1) && B.length ? prod(B) : B.length ? mul(q, ...B) : q]; };
    // السلسلة: [{t نوع الخطوة، …}] والنتيجة: رقم أو ±Infinity أو null (ما موجودة) أو undefined (ما انحلت)
    function limit(e, v, a, side) {
        const st = [], V0 = x => lval(x, v, a, side), num = (x, y) => (x === 0 && y === 0 ? '0/0' : x !== null && y !== null && !isFinite(x === 'pm' ? Infinity : x) && !isFinite(y === 'pm' ? Infinity : y) ? '∞/∞' : '');
        let [p, q] = quot(e);
        const oo = x => x === 'pm' || x === Infinity || x === -Infinity, whole = V0(e);
        if (isFinite(a) && !side) {   // الجهتان مختلفتان بأرقام معروفة (مثل |x|/x): ما موجودة
            const r = lval(e, v, a, 1), l = lval(e, v, a, -1);
            if (typeof r === 'number' && typeof l === 'number' && isFinite(r) && isFinite(l) && Math.abs(r - l) > 1e-3) return { st: [{ t: 'two', r, l }], v: null, one: true, r, l };
        }
        if (is(q, 1)) {   // بدون مقام: تعويض، أو 0·∞ يتحوّل قسمة، أو قوة متغيرة، أو ∞ − ∞
            const F = p.k === '*' ? p.a : [p], L = F.map(V0), z = L.findIndex(x => x === 0), w = L.findIndex(oo);
            if (z >= 0 && w >= 0) {
                const inf = F.filter((_, i) => oo(L[i])), oth = F.filter(x => !inf.includes(x)), b = inf.map(x => { const n = x.k === '^' && x.b.k === 'n' ? x.b : U, y = x.k === '^' && x.b.k === 'n' ? x.a : x; return y.k === 'f' && TRIG.includes(y.n) ? y.n === 'tan' ? [pow1(fn('sin', y.a), n), pow1(fn('cos', y.a), n)] : y.n === 'cot' ? [pow1(fn('cos', y.a), n), pow1(fn('sin', y.a), n)] : y.n === 'sec' ? [U, pow1(fn('cos', y.a), n)] : [U, pow1(fn('sin', y.a), n)] : null; });
                if (b.every(Boolean)) { p = mm(...oth, ...b.map(x => x[0])); q = mm(...b.map(x => x[1])); }
                else if (L.some((l, i) => l === 0 && fnc(F[i])) && !F.some((x, i) => (L[i] !== 0 && fnc(x)) || vexp(x, v))) { p = mm(...F.filter((_, i) => L[i] === 0)); q = mm(...F.filter((_, i) => L[i] !== 0).map(x => nice(pow(x, NEG)))); }   // الدالة تبقى بالبسط والقوة تنزل للمقام
                else { const zero = F.filter((_, i) => L[i] === 0), rest = F.filter(x => !zero.includes(x)); p = mm(...rest); q = mm(...zero.map(x => nice(pow(x, NEG)))); const s = quot(p); if (!is(s[1], 1)) { p = s[0]; q = mm(q, s[1]); } }
                st.push({ t: 'zi', p, q });
            } else if (p.k === '^' && has(p.b, v) && has(p.a, v) && ((V0(p.a) === 1 && oo(V0(p.b))) || (V0(p.a) === 0 && V0(p.b) === 0) || (oo(V0(p.a)) && V0(p.b) === 0))) {
                const g = mul(p.b, fn('ln', p.a)), r = limit(g, v, a, side);
                st.push({ t: 'ex', e: p, g, f: V0(p.a) === 1 ? '1^∞' : V0(p.a) === 0 ? '0^0' : '∞^0' });
                return { st: st.concat(r.st), v: typeof r.v === 'number' ? Math.exp(r.v) : r.v, ex: r.v };
            } else if (p.k === '+' && p.a.map(V0).filter(oo).length) {
                const G = p.a.map(V0).filter(oo), g = quot(inTrig(p));
                if (G.length === 1 || G.every(x => x === G[0] && x !== 'pm')) { st.push({ t: 'sub', v: whole }); return { st, v: whole === 'pm' ? null : whole }; }
                if (is(g[1], 1)) { st.push({ t: 'mm', v: whole }); return { st, v: whole === null ? undefined : whole === 'pm' ? null : whole }; }
                p = g[0]; q = g[1];
                st.push({ t: 'un', p, q });
            } else { st.push({ t: 'sub', v: whole }); return { st, v: whole === 'pm' ? null : whole, one: whole === 'pm' }; }
        }
        for (let i = 0; i < 7; i++) {
            const x = V0(p), y = V0(q), f = num(x, y);
            if (f) {
                if (i === 6 || size(p) + size(q) > 160) return { st, v: undefined };
                // عوامل حدّها رقم معروف (مو صفر ولا ما لا نهاية) تطلع لوحدها حتى تبقى المشتقات قصيرة، مثل حل المحاضرة
                const F = p.k === '*' ? p.a : [p], G = F.map(V0), out = f === '0/0' ? F.filter((z, j) => typeof G[j] === 'number' && isFinite(G[j]) && G[j] !== 0) : [], inn = F.filter(z => !out.includes(z));
                if (out.some(z => has(z, v)) && inn.length) { const k = out.reduce((r, z) => r * V0(z), 1), r = limit(div(prod(inn), q), v, a, side); st.push({ t: 'out', f, k: prod(out), kv: k, p: prod(inn), q }); return { st: st.concat(r.st), v: typeof r.v === 'number' ? r.v * k : r.v, k, kr: r.v }; }
                const P1 = nice(dr(p, { [v]: U })), Q1 = nice(dr(q, { [v]: U })), [n, d] = lift(...quot(nice(div(P1, Q1))));
                st.push({ t: 'lh', f, p, q, p1: P1, q1: Q1, n, d });
                p = n; q = d;
                continue;
            }
            if (q.k === 'n') { const X = typeof x === 'number' ? x / q.v : x; if (x === null && i && typeof whole === 'number') { st.push({ t: 'no', v: whole }); return { st, v: whole }; } st.push({ t: 'end', e: is(q, 1) ? p : { k: '/', a: p, b: q }, v: X }); return { st, v: X === 'pm' ? null : X, one: X === 'pm' }; }
            if (y === 0 && x !== null && x !== 0) {
                const r = lval(div(p, q), v, a, 1), l = isFinite(a) ? lval(div(p, q), v, a, -1) : r;
                st.push({ t: 'c0', p, q, x, r, l });
                return { st, v: side > 0 ? r : side < 0 ? l : r === l ? r : null, one: r !== l };
            }
            if (x === null || y === null) {
                const w = V0(div(p, q));
                if (y !== null && !isFinite(y === 'pm' ? 1 / 0 : y) && w === 0) { st.push({ t: 'sq', p, q }); return { st, v: 0 }; }
                return { st, v: undefined };
            }
            const r = y === 'pm' || !isFinite(y) ? 0 : x === 'pm' ? null : x / y;
            st.push({ t: 'end', e: div(p, q), v: r, inf: !isFinite(y === 'pm' ? 1 / 0 : y) });
            return { st, v: r };
        }
        return { st, v: undefined };
    }
    const pow1 = (e, n) => (is(n, 1) ? e : pow(e, n));

    // ===================================================================== الرسم البياني: محاور وشبكة ومنحنيات بحجم مكانه
    const CLR = ['c0', 'c1', 'c2'];
    const STEP = (span, n) => { const p = 10 ** Math.floor(Math.log10(span / n)), m = span / n / p; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p; };
    const PIS = [1 / 12, 1 / 6, 1 / 4, 1 / 2, 1, 2, 4, 10, 20, 50];
    const ticks = (a, b, s) => { const t = []; for (let i = Math.ceil(a / s - 1e-9); i * s <= b + 1e-9 * s; i++) t.push(Math.abs(i) < 1e-9 ? 0 : i * s); return t; };
    const piTxt = v => { const f = asFrac(v / Math.PI, 24); if (!f || !f.p) return '0'; const n = Math.abs(f.p); return (f.p < 0 ? '−' : '') + (n === 1 ? '' : n) + 'π' + (f.q === 1 ? '' : '/' + f.q); };
    const at0 = (f, a, b) => { let x = a, y = b, u = f(x); for (let i = 0; i < 60; i++) { const m = (x + y) / 2, w = f(m); if (w === 0) return m; if (Math.sign(w) === Math.sign(u)) { x = m; u = w; } else y = m; } return (x + y) / 2; };   // تنصيف: صفر الدالة بين a و b
    // مسار المنحني، ومواقع الخطوط المقاربة العمودية
    function curve(f, r, w, h) {
        const N0 = Math.min(900, Math.max(240, Math.round(w * 1.4))), dx = (r[1] - r[0]) / N0, sy = h / (r[3] - r[2]), span = r[3] - r[2], asy = [], Y = y => clamp(h - (y - r[2]) * sy, -h, 2 * h), X = x => (x - r[0]) / (r[1] - r[0]) * w;
        let d = '', pen = false, px = r[0], py = f(px);
        const line = (x, y) => { d += (pen ? 'L' : 'M') + f1(X(x)) + ' ' + f1(Y(y)); pen = true; };
        // حد المجال بين نقطة معرّفة ونقطة لا: يقرب إلها، ويقرر هل المنحني يوصل لحدّه أو يروح لما لا نهاية
        const edge = (g, b) => { let u = g, v = b; for (let i = 0; i < 44; i++) { const m = (u + v) / 2; if (isFinite(f(m))) u = m; else v = m; } return u; };
        if (isFinite(py)) line(px, py);
        for (let i = 1; i <= N0; i++) {
            const x = r[0] + i * dx, y = f(x);
            if (isFinite(y) && isFinite(py)) {
                const jump = Math.abs(y - py);
                let cut = false;
                if (jump * sy > h * 0.35) {
                    // قفزة كبيرة: إما خط مقارب (تكبر كل ما نقرب) أو انقطاع، أو منحني شديد الانحدار بس متصل
                    let a = px, b = x, fa = py, fb = y;
                    for (let j = 0; j < 40; j++) { const m = (a + b) / 2, z = f(m); if (!isFinite(z)) { a = b = m; break; } if (Math.abs(z - fa) > Math.abs(z - fb)) { b = m; fb = z; } else { a = m; fa = z; } }
                    const big = Math.max(Math.abs(fa), Math.abs(fb), Math.abs(f(a)), Math.abs(f(b)));
                    if (!isFinite(big) || big > Math.max(1e4, span * 60)) { asy.push((a + b) / 2); cut = true; } else if (Math.abs(fa - fb) > jump * 0.5) cut = true;
                }
                if (cut) { const z = asy.length ? asy[asy.length - 1] : null; if (z !== null && Math.abs(z - x) <= dx * 1.01) { line(z - dx * 0.02, py > 0 ? r[3] + span : r[2] - span); pen = false; line(z + dx * 0.02, y > 0 ? r[3] + span : r[2] - span); } else pen = false; }
                line(x, y);
            } else if (isFinite(y)) {   // يبدي مجاله هنا
                const u = edge(x, px), z = f(u), wild = Math.abs(z) > Math.max(1e3, span * 20) || (Math.abs(z - y) * sy > h && Math.abs(z) > 5);
                if (wild) asy.push(u);
                pen = false; line(u, wild ? (z > 0 ? r[3] + span : r[2] - span) : z); line(x, y);
            } else if (isFinite(py)) {
                const u = edge(px, x), z = f(u), wild = Math.abs(z) > Math.max(1e3, span * 20) || (Math.abs(z - py) * sy > h && Math.abs(z) > 5);
                if (wild) asy.push(u);
                line(u, wild ? (z > 0 ? r[3] + span : r[2] - span) : z); pen = false;
            } else pen = false;
            px = x; py = y;
        }
        return { d, asy: asy.filter((x, i) => !i || Math.abs(x - asy[i - 1]) > dx * 1.5) };
    }
    // جذور وقمم وقيعان المنحني بالمدى المعروض. g المشتقة
    function study(f, g, r, asy) {
        const N0 = 720, dx = (r[1] - r[0]) / N0, zero = [], top = [], near = x => asy.some(a => Math.abs(a - x) < dx * 1.5), put = (l, x) => { if (!l.some(q => Math.abs(q - x) < dx * 0.9)) l.push(x); };
        let x0 = r[0], y0 = f(x0), g0 = g(x0);
        for (let i = 1; i <= N0; i++) {
            const x = r[0] + i * dx, y = f(x), q = g(x);
            if (isFinite(y0) && isFinite(y) && !near(x)) {
                if (Math.abs(y) < 1e-12) put(zero, x);
                else if (y0 * y < 0) { const z = at0(f, x0, x); if (Math.abs(f(z)) < 1e-6 * Math.max(1, Math.abs(y), Math.abs(y0))) put(zero, z); }
                if (isFinite(q) && isFinite(g0) && (q * g0 < 0 || (q === 0 && i < N0 && g(x + dx / 7) * g0 < 0))) { const z = q === 0 ? x : at0(g, x0, x), s = f(z); if (isFinite(s) && Math.abs(s) < 1e7 && Math.abs(f(z + dx / 50) - s) < Math.max(1, Math.abs(s)) && (f(z - dx / 3) - s) * (f(z + dx / 3) - s) > 0) { if (!top.some(t => Math.abs(t[0] - z) < dx * 0.9)) top.push([z, s, f(z - dx / 3) < s ? 1 : -1]); if (Math.abs(s) < 1e-10) put(zero, z); } }
            }
            x0 = x; y0 = y; g0 = q;
        }
        return { zero: zero.sort((a, b) => a - b), top };
    }
    // مرّر إصبعك فوق الرسم: القراءة تمشي بالعرض، والصفحة تبقى تنزل وتصعد
    function scrub(box, fn, hover) {
        let id = null;
        const go = (e, first) => { const s = box.querySelector('svg.mg'), m = s && s.getScreenCTM(); if (m) fn((e.clientX - m.e) / m.a, (e.clientY - m.f) / m.d, first); };
        box.addEventListener('pointerdown', e => { if (e.button > 0 || id !== null || !e.target.closest('svg.mg')) return; id = e.pointerId; try { box.setPointerCapture(e.pointerId); } catch (_) { /* ما يدعم */ } go(e, true); });
        box.addEventListener('pointermove', e => { if (e.pointerId === id || (hover && id === null && e.pointerType === 'mouse' && !e.buttons && e.target.closest('svg.mg'))) go(e); });
        const end = e => { if (e.pointerId === id) id = null; };
        box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
    }
    // عرض العنصر تغيّر بعد ما انرسم (انتقل لعمود الكمبيوتر، أو دار الهاتف): يعيد fn بالمقاس الجديد
    const onWide = (el, fn) => { let w = el.clientWidth; const go = () => { if (!el.isConnected) { window.removeEventListener('resize', go); return; } const n = el.clientWidth; if (n && n !== w) { w = n; fn(); } }; K.placed(go); window.addEventListener('resize', go); };
    let clipN = 0;
    // o: r المدى، k نسبة الارتفاع، eq مقياس واحد للمحورين، pi تدريج π، base(G) المنحنيات، over(G) الأشياء المتحركة، read(x، y، أول لمسة)، move تحريك وتكبير، label وصف
    function chart(box, o) {
        const G = { r: o.r.slice(), w: 0, h: 0, mode: 'read' }, id = 'mg' + (++clipN);
        G.X = x => (x - G.r[0]) / (G.r[1] - G.r[0]) * G.w; G.Y = y => G.h - (y - G.r[2]) / (G.r[3] - G.r[2]) * G.h;
        G.x = p => G.r[0] + p / G.w * (G.r[1] - G.r[0]); G.y = p => G.r[2] + (G.h - p) / G.h * (G.r[3] - G.r[2]);
        G.P = (x, y) => f1(clamp(G.X(x), -4000, 4000)) + ' ' + f1(clamp(G.Y(y), -4000, 4000));
        G.dot = (x, y, cls, r) => `<circle class="${cls}" cx="${f1(G.X(x))}" cy="${f1(G.Y(y))}" r="${r || 5}"/>`;
        G.line = (m, x0, y0, cls) => { const [a, b] = G.r; return `<path class="${cls}" d="M${G.P(a, y0 + m * (a - x0))}L${G.P(b, y0 + m * (b - x0))}"/>`; };
        const grid = () => {
            const { r, w, h } = G, pi = o.pi && o.pi(), sx = pi ? PIS.find(p => (r[1] - r[0]) / (p * Math.PI) <= w / 38) * Math.PI || STEP(r[1] - r[0], w / 48) : STEP(r[1] - r[0], w / 48), sy = STEP(r[3] - r[2], h / 40);
            const tx = ticks(r[0], r[1], sx), ty = ticks(r[2], r[3], sy), ax = clamp(G.Y(0), 0, h), ay = clamp(G.X(0), 0, w), ly = clamp(ax + 14, 14, h - 5), right = G.X(0) < 24;
            let s = `<path class="mg-g" d="${tx.map(x => `M${f1(G.X(x))} 0V${h}`).join('')}${ty.map(y => `M0 ${f1(G.Y(y))}H${w}`).join('')}"/>`;
            s += `<path class="mg-a" d="${r[2] <= 0 && r[3] >= 0 ? `M0 ${f1(ax)}H${w}` : ''}${r[0] <= 0 && r[1] >= 0 ? `M${f1(ay)} 0V${h}` : ''}"/>`;
            const L = tx.filter(x => x !== 0 && G.X(x) > 9 && G.X(x) < w - 9).map(x => `<text x="${f1(G.X(x))}" y="${f1(ly)}">${pi ? piTxt(x) : mn(K.num6(x))}</text>`).join('') +
                ty.filter(y => y !== 0 && G.Y(y) > (o.ax && right ? 26 : 8) && G.Y(y) < h - 7 && Math.abs(G.Y(y) - ly + 4) > 9).map(y => `<text x="${f1(right ? clamp(ay + 5, 5, w) : ay - 5)}" y="${f1(G.Y(y) + 3.6)}" text-anchor="${right ? 'start' : 'end'}">${mn(K.num6(y))}</text>`).join('');
            return s + `<g class="mg-t">${L}</g>` + (o.ax ? `<g class="mg-n"><text x="${w - 6}" y="${f1(clamp(ax - 7, 12, h - 20))}" text-anchor="end">${o.ax[0]}</text><text x="${f1(clamp(ay + 8, 8, w - 14))}" y="${o.ay || 13}" text-anchor="start">${o.ax[1]}</text></g>` : '');
        };
        G.size = () => {
            const w = clamp(Math.round(box.clientWidth) || 340, 240, o.max || 720), h = Math.round(clamp(w * (o.k || 0.8), 200, o.maxH || 430)), new_ = w !== G.w || h !== G.h;
            G.w = w; G.h = h;
            if (o.eq) { const c = (G.r[2] + G.r[3]) / 2, k = (G.r[1] - G.r[0]) * h / w / 2; G.r[2] = c - k; G.r[3] = c + k; }
            return new_;
        };
        G.over = () => { const g = box.querySelector('[data-ov]'); if (g) g.innerHTML = o.over ? o.over(G) : ''; };
        G.draw = () => {
            G.size();
            box.innerHTML = `<svg class="lsv mg${G.mode === 'move' ? ' mv' : ''}" viewBox="0 0 ${G.w} ${G.h}" role="img" aria-label="${esc(o.label || '')}"><clipPath id="${id}"><rect width="${G.w}" height="${G.h}" rx="14"/></clipPath><g clip-path="url(#${id})"><rect class="mg-b" width="${G.w}" height="${G.h}"/>${grid()}${o.base ? o.base(G) : ''}<g data-ov></g></g></svg>`;
            G.over();
        };
        G.set = r => { G.r = r.slice(); G.draw(); };
        G.zoom = (k, cx, cy) => {
            const [a, b, c, d] = G.r, x = cx == null ? (a + b) / 2 : cx, y = cy == null ? (c + d) / 2 : cy, n = [x - (x - a) * k, x + (b - x) * k, y - (y - c) * k, y + (d - y) * k];
            if (n[1] - n[0] < 1e-3 || n[1] - n[0] > 2e4 || n[3] - n[2] < 1e-3 || n[3] - n[2] > 2e6) return;
            G.r = n; G.draw(); if (o.moved) o.moved(G);
        };
        if (o.read) scrub(box, (px, py, first) => { if (G.mode === 'read') o.read(G.x(px), G.y(py), first, px, py); }, o.hover);
        if (o.move) {   // وضع التحريك: إصبع يسحب، وإصبعين يكبّرن. والعجلة تكبّر بهذا الوضع أو ويّه Ctrl
            const pt = new Map(), pos = e => { const m = box.querySelector('svg.mg').getScreenCTM(); return [(e.clientX - m.e) / m.a, (e.clientY - m.f) / m.d]; };
            let raf = 0;
            const paint = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; if (box.isConnected) G.draw(); }); };
            box.addEventListener('pointerdown', e => { if (G.mode !== 'move' || e.button > 0 || !e.target.closest('svg.mg')) return; pt.set(e.pointerId, pos(e)); try { box.setPointerCapture(e.pointerId); } catch (_) { /* ما يدعم */ } e.preventDefault(); });
            box.addEventListener('pointermove', e => {
                const a = pt.get(e.pointerId);
                if (!a) return;
                const b = pos(e), kx = (G.r[1] - G.r[0]) / G.w, ky = (G.r[3] - G.r[2]) / G.h;
                if (pt.size === 1) { const dx = (a[0] - b[0]) * kx, dy = (b[1] - a[1]) * ky; G.r = [G.r[0] + dx, G.r[1] + dx, G.r[2] + dy, G.r[3] + dy]; } else if (pt.size === 2) {
                    const c = [...pt.entries()].find(x => x[0] !== e.pointerId)[1], k = Math.hypot(a[0] - c[0], a[1] - c[1]) / Math.max(12, Math.hypot(b[0] - c[0], b[1] - c[1])), x = G.x(c[0]), y = G.y(c[1]);
                    if ((G.r[1] - G.r[0]) * k > 1e-3 && (G.r[1] - G.r[0]) * k < 2e4) G.r = [x - (x - G.r[0]) * k, x + (G.r[1] - x) * k, y - (y - G.r[2]) * k, y + (G.r[3] - y) * k];
                }
                pt.set(e.pointerId, b); paint();
            });
            const end = e => { if (pt.delete(e.pointerId) && !pt.size && o.moved) o.moved(G); };
            box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
            box.addEventListener('touchmove', e => { if (G.mode === 'move' && e.cancelable) e.preventDefault(); }, { passive: false });
            box.addEventListener('wheel', e => { if (G.mode !== 'move' && !e.ctrlKey) return; e.preventDefault(); const [px, py] = pos(e); G.zoom(e.deltaY > 0 ? 1.18 : 1 / 1.18, G.x(px), G.y(py)); }, { passive: false });
        }
        onWide(box, () => { if (G.size()) G.draw(); });
        return G;
    }
    const zoomBar = (o) => `<div class="mg-bar">${o && o.move ? `<div class="seg mini mg-md"><button data-v="read" class="on">${T('قراءة', 'Read')}</button><button data-v="move">${T('تحريك', 'Move')}</button></div>` : ''}<span></span><button class="mg-z" data-z="-" aria-label="${T('تصغير', 'Zoom out')}">−</button><button class="mg-z" data-z="+" aria-label="${T('تكبير', 'Zoom in')}">+</button><button class="mg-z" data-z="0" aria-label="${T('العرض الأصلي', 'Reset view')}">${K.IC.reset}</button></div>`;

    // ===================================================================== خانة المعادلة: يكتبها الطالب بسطر، وتنعرض تحتها مرتبة. ومفاتيح للرموز
    const KEYS = [['x', '<i>x</i>'], ['^2', '<i>x</i><sup>2</sup>'], ['^', '<i>x</i><sup><i>n</i></sup>'], ['√(', '√'], ['(', '('], [')', ')'], ['/', '÷'], ['π', 'π'], ['e^', '<i>e</i><sup><i>x</i></sup>'], ['ln(', 'ln'], ['sin(', 'sin'], ['cos(', 'cos'], ['tan(', 'tan'], ['del', '⌫']];
    const mfield = (k, lhs, v, label, cls, end) => `<div class="mt-f"><div class="mt-in"><span class="mt-l ltr mx${cls ? ' ' + cls : ''}">${lhs}</span><input class="inp ltr" data-t="${k}" type="text" autocapitalize="none" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" value="${esc(v)}" aria-label="${esc(label)}">${end || ''}</div><div class="mt-pv" data-pv="${k}"></div></div>`;
    const keypad = v => `<div class="mt-keys mx" dir="ltr">${KEYS.map(([c, t]) => `<button data-key="${c === 'x' ? v || 'x' : c}"${c === 'del' ? ` aria-label="${T('حذف', 'Delete')}"` : ''}>${(v && v !== 'x' ? t.replace(/<i>x<\/i>/g, `<i>${v}</i>`) : t)}</button>`).join('')}</div>`;
    // F: لكل خانة {let الحروف المسموحة، set(عقدة، النص)، show هل تنعرض تحتها}. الخطأ ينكتب تحت الخانة والرسم يبقى على آخر معادلة صحيحة
    function bindMath(root, F) {
        let last = null;
        const read = (inp, quiet) => {
            const k = inp.getAttribute('data-t'), o = F[k], pv = root.querySelector(`[data-pv="${k}"]`), e = parse(inp.value, typeof o.let === 'function' ? o.let() : o.let);
            inp.classList.toggle('bad', !!e.err);
            if (pv) { pv.classList.toggle('err', !!e.err); pv.innerHTML = e.err ? `<span>${e.err}</span>` : o.show === false ? '' : `<span class="ltr mx">${H(e)}</span>`; }
            if (!e.err && !quiet) o.set(e, inp.value);
            return e;
        };
        root.addEventListener('input', e => { if (e.target.matches('[data-t]')) read(e.target); });
        root.addEventListener('focusin', e => { if (e.target.matches('[data-t]')) last = e.target; });
        root.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-t]')) e.target.blur(); });
        root.addEventListener('pointerdown', e => { if (e.target.closest('[data-key]')) e.preventDefault(); });   // الكيبورد يبقى مفتوح
        root.addEventListener('click', e => {
            const b = e.target.closest('[data-key]');
            if (!b) return;
            const inp = last && last.isConnected ? last : root.querySelector('[data-t]'), c = b.getAttribute('data-key'), on = document.activeElement === inp;
            let s = inp.selectionStart, t = inp.selectionEnd;
            if (s == null || !(on || inp._pad)) s = t = inp.value.length;
            if (c === 'del') { if (s === t) { const w = /(sin|cos|tan|ln|√)\($/.exec(inp.value.slice(0, s)); s = Math.max(0, s - (w ? w[0].length : 1)); } inp.setRangeText('', s, t, 'end'); } else inp.setRangeText(c, s, t, 'end');
            inp._pad = true; last = inp;
            read(inp);
        });
        const all = () => root.querySelectorAll('[data-t]').forEach(i => read(i, true));
        all();
        return { all, put(k, v) { const i = root.querySelector(`[data-t="${k}"]`); i.value = v; i._pad = false; return read(i, true); } };
    }
    const nice1 = s => String(s).replace(/\*/g, '·').replace(/sqrt/g, '√').replace(/-/g, '−').replace(/\bpi\b/g, 'π');   // النص المعروض بالخانة
    // رقم أو π/2 أو √2 أو ∞ يكتبه الطالب
    function numExpr(s) {
        const t = String(s).trim();
        if (/^[-−]?\s*(∞|inf(inity)?|oo)$/i.test(t)) return { v: /^[-−]/.test(t) ? -Infinity : Infinity, e: null };
        const e = parse(t.replace(/[،,]/g, '.'), []);
        if (e.err) return { err: 1 };
        const v = comp(e)(0);
        return isFinite(v) ? { v, e } : { err: 1 };
    }
    const limTo = v => (v === Infinity ? '∞' : v === -Infinity ? '−∞' : val(v));
    const bindZoom = (root, G, reset) => root.querySelector('.mg-bar').addEventListener('click', e => {
        const z = e.target.closest('[data-z]'), m = e.target.closest('.mg-md [data-v]');
        if (z) { const v = z.getAttribute('data-z'); if (v === '0') reset(); else G.zoom(v === '+' ? 1 / 1.5 : 1.5); }
        if (m) { G.mode = m.getAttribute('data-v'); m.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === m)); const s = root.querySelector('svg.mg'); if (s) s.classList.toggle('mv', G.mode === 'move'); }
    });
    // رسم صغير ثابت (للأسئلة): محاور ومنحني ونقاط
    function thumb(f, r, w, h, o) {
        o = o || {};
        const X = x => f1((x - r[0]) / (r[1] - r[0]) * w), Y = y => f1(clamp(h - (y - r[2]) / (r[3] - r[2]) * h, -h, 2 * h)), c = curve(f, r, w, h), id = 'mg' + (++clipN), sx = o.pi ? PIS.find(p => (r[1] - r[0]) / (p * Math.PI) <= w / 36) * Math.PI : STEP(r[1] - r[0], w / 40), sy = STEP(r[3] - r[2], h / 34), tx = ticks(r[0], r[1], sx), ty = ticks(r[2], r[3], sy);
        return `<svg class="lsv mg th" viewBox="0 0 ${w} ${h}" role="img" aria-label="${T('رسم الدالة', 'Graph of the function')}"><clipPath id="${id}"><rect width="${w}" height="${h}" rx="12"/></clipPath><g clip-path="url(#${id})"><rect class="mg-b" width="${w}" height="${h}"/><path class="mg-g" d="${tx.map(x => `M${X(x)} 0V${h}`).join('')}${ty.map(y => `M0 ${Y(y)}H${w}`).join('')}"/><path class="mg-a" d="M0 ${Y(0)}H${w}M${X(0)} 0V${h}"/>` +
            c.asy.map(x => `<path class="mg-as" d="M${X(x)} 0V${h}"/>`).join('') + `<path class="mg-c c0" d="${c.d}"/><g class="mg-t">${tx.filter(x => x !== 0 && X(x) > 10 && X(x) < w - 10).map(x => `<text x="${X(x)}" y="${f1(clamp(+Y(0) + 13, 12, h - 4))}">${o.pi ? piTxt(x) : mn(K.num6(x))}</text>`).join('')}${ty.filter(y => y !== 0 && Y(y) > 9 && Y(y) < h - 6).map(y => `<text x="${f1(+X(0) - 5)}" y="${f1(+Y(y) + 3.6)}" text-anchor="end">${mn(K.num6(y))}</text>`).join('')}</g>${o.add ? o.add(X, Y) : ''}</g></svg>`;
    }
    const facts = list => `<div class="mt-dl">${list.filter(x => x && x[1] != null && x[1] !== '').map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')}</div>`;   // صفة وقيمتها
    const listV = (l, f, max) => l.slice(0, max || 6).map(f).join('<i class="mt-c">،</i> ') + (l.length > (max || 6) ? ' …' : '');

    // ===================================================================== المجال والمدى والدورة
    // جذور كثيرة حدود حقيقية كلها: بين كل نقطتين حرجتين جذر واحد على الأكثر
    function pRoots(p) {
        const c = trimP(p).map(x => x.v), n = c.length - 1, at = x => c.reduceRight((s, k) => s * x + k, 0);
        if (n < 1) return [];
        if (n === 1) return [-c[0] / c[1]];
        const R = 1 + Math.max(...c.slice(0, n).map(x => Math.abs(x / c[n]))), cr = [-R, ...pRoots(c.slice(1).map((x, i) => dead(x * (i + 1)))), R], z = [], tol = x => 1e-10 * c.reduceRight((s, k) => s * Math.abs(x) + Math.abs(k), 0);
        cr.forEach((x, i) => { if (i && i < cr.length - 1 && Math.abs(at(x)) <= tol(x)) z.push(x); else if (i && at(cr[i - 1]) * at(x) < 0 && Math.abs(at(cr[i - 1])) > tol(cr[i - 1])) z.push(at0(at, cr[i - 1], x)); });
        return z.map(x => { const q = asFrac(x, 200); return q && Math.abs(at(q.v)) <= tol(q.v) ? q.v : x; }).sort((a, b) => a - b).filter((x, i, l) => !i || x - l[i - 1] > 1e-7 * Math.max(1, Math.abs(x)));
    }
    const hasTrig = e => (e.k === 'f' && TRIG.includes(e.n)) || kids(e).some(hasTrig);
    // قيود المجال: المقام ما يساوي صفر، وتحت الجذر الزوجي ≥ 0، وداخل اللوغاريتم > 0
    function rules(e, r) {
        r = r || [];
        const put = (t, u) => r.push([t, u]);
        if (e.k === '/') put('ne', e.b);
        else if (e.k === '^') {
            if (e.b.k === 'n') { if (e.b.q > 1 && e.b.q % 2 === 0) put(e.b.v < 0 ? 'gt' : 'ge', e.a); else if (e.b.v < 0) put('ne', e.a); } else if (has(e.a, main)) put('gt', e.a);
        } else if (e.k === 'log') { put('gt', e.a); if (has(e.b, main)) { put('gt', e.b); put('ne', add(e.b, NEG)); } }
        else if (e.k === 'f') { if (TRIG.includes(e.n)) { if (e.n !== 'sin' && e.n !== 'cos') put('ne', fn(e.n === 'tan' || e.n === 'sec' ? 'cos' : 'sin', e.a)); } else if (e.n === 'ln') put('gt', e.a); else if (e.n === 'sqrt') put('ge', e.a); else if (e.n === 'asin' || e.n === 'acos') { put('ge', add(U, mul(NEG, e.a))); put('ge', add(U, e.a)); } }
        kids(e).forEach(x => rules(x, r));
        return r;
    }
    const FAR = t => Math.sign(t) * (Math.exp(Math.abs(t) * 9.3) - 1) / 1.2;   // ‎t من −1 إلى 1 يغطي من −9000 إلى 9000 بكثافة أعلى قرب الصفر
    function zeros(f) {   // أصفار دالة ملساء على كل الخط (ليست دورية). null إذا أكثر من 40
        const z = [], M0 = 6000;
        let x0 = FAR(-1), y0 = f(x0);
        for (let i = 1; i <= M0; i++) {
            const x = FAR(-1 + 2 * i / M0), y = f(x);
            if (y === 0) { if (y0 && isFinite(y0) && f(FAR(-1 + 2 * (i + 1) / M0))) z.push(x); } else if (isFinite(y0) && isFinite(y) && y0 * y < 0) { const r = at0(f, x0, x); if (Math.abs(f(r)) < 1e-6 * Math.max(1, Math.abs(y), Math.abs(y0))) z.push(r); }
            if (z.length > 40) return null;
            x0 = x; y0 = y;
        }
        return z.map(x => { const s = exact(+x.toPrecision(11)); return s ? comp(s)(0) : x; }).filter((x, i, l) => !i || x - l[i - 1] > 1e-7 * Math.max(1, Math.abs(x)));
    }
    // المجال: [{a, b, x: a داخل، y: b داخل}، …] أو null إذا ما ينحسب بشكل عام
    function domain(e) {
        const R = rules(e).filter(r => has(r[1], main)), bad = rules(e).some(r => !has(r[1], main) && !((v => (r[0] === 'ne' ? v !== 0 : r[0] === 'gt' ? v > 0 : v >= 0))(comp(r[1], main)(0))));
        if (bad) return [];
        if (R.some(r => hasTrig(r[1]))) return null;
        let br = [];
        for (const [, u] of R) { const p = toPoly(u), z = p ? pRoots(p) : zeros(comp(u, main)); if (!z) return null; br = br.concat(z); }
        br = br.map(x => x || 0).sort((a, b) => a - b).filter((x, i, l) => !i || x - l[i - 1] > 1e-7 * Math.max(1, Math.abs(x)));
        const F = R.map(([t, u]) => [t, comp(u, main)]), z = v => (Math.abs(v) < 1e-9 ? 0 : v), ok = x => F.every(([t, f]) => { const v = z(f(x)); return t === 'ne' ? v !== 0 && !isNaN(v) : t === 'gt' ? v > 0 : v >= 0; }) && !isNaN(comp(e, main)(x));
        const I0 = [], ends = [-Infinity, ...br, Infinity];
        ends.forEach((a, i) => {
            if (i && isFinite(a) && ok(a)) { const l = I0[I0.length - 1]; if (l && l.b === a) l.y = true; else I0.push({ a, b: a, x: true, y: true }); }
            if (i === ends.length - 1) return;
            const b = ends[i + 1], m = !isFinite(a) ? (!isFinite(b) ? 0.123 : b - Math.max(1, Math.abs(b)) * 0.37) : !isFinite(b) ? a + Math.max(1, Math.abs(a)) * 0.37 : (a + b) / 2;
            if (!ok(m)) return;
            const l = I0[I0.length - 1];
            if (l && l.b === a && l.y) { l.b = b; l.y = false; } else I0.push({ a, b, x: false, y: false });
        });
        return I0;
    }
    const joinI = L => {   // دمج فترات متداخلة أو متلاصقة
        const s = L.slice().sort((p, q) => p.a - q.a || (q.x ? 1 : 0) - (p.x ? 1 : 0)), r = [], same = (u, v) => u === v || Math.abs(u - v) < 1e-9 * Math.max(1, Math.abs(u));
        s.forEach(i => { const l = r[r.length - 1]; if (l && (i.a < l.b && !same(i.a, l.b) || (same(i.a, l.b) && (l.y || i.x)))) { if (i.b > l.b && !same(i.b, l.b)) { l.b = i.b; l.y = i.y; } else if (same(i.b, l.b)) l.y = l.y || i.y; if (same(i.a, l.a)) l.x = l.x || i.x; } else r.push({ ...i }); });
        return r;
    };
    // المدى: كل قطعة بين نقطتين حرجتين تصعد أو تنزل فقط، فقيمها بين حدّي طرفيها
    function range(e, dom) {
        if (!dom || !dom.length || hasTrig(e)) return null;
        const f = comp(e, main), d = nice(dr(e, { [main]: U }));
        if (is(d, 0)) { const v = f(dom[0].x ? dom[0].a : 0.5); return isFinite(v) ? [{ a: v, b: v, x: true, y: true }] : null; }
        // أصفار المشتقة من عوامل بسطها. والأسية ما تصير صفر أبدًا
        const pn = quot(d)[0], cz = [];
        for (const t of pn.k === '*' ? pn.a : [pn]) { if (!has(t, main) || (t.k === '^' && t.b.k !== 'n')) continue; const u = t.k === '^' ? t.a : t, p = toPoly(u), z = p ? pRoots(p) : zeros(comp(u, main)); if (!z) return null; cz.push(...z); }
        // نقاط لا تُشتق داخل المجال (مثل |x| و x^(2/3)) تُحسب حرجة أيضًا
        const sing = []; rules(d).forEach(([, u]) => { if (has(u, main)) { const p = toPoly(u), z = p ? pRoots(p) : zeros(comp(u, main)); if (z) sing.push(...z); } });
        (function abs(x) { if (x.k === 'f' && x.n === 'abs') { const p = toPoly(x.a), z = p ? pRoots(p) : zeros(comp(x.a, main)); if (z) sing.push(...z); } kids(x).forEach(abs); })(e);
        const out = [];
        for (const i of dom) {
            const c = [...new Set(cz.concat(sing))].filter(x => x > i.a && x < i.b && isFinite(f(x))).sort((a, b) => a - b), P0 = [[i.a, i.x], ...c.map(x => [x, true]), [i.b, i.y]];
            const V0 = (p, s) => (p[1] ? f(p[0]) : lval(e, main, p[0], isFinite(p[0]) ? s : 0));
            if (i.a === i.b) { out.push({ a: f(i.a), b: f(i.a), x: true, y: true }); continue; }
            for (let k = 0; k < P0.length - 1; k++) {
                let u = V0(P0[k], 1), v = V0(P0[k + 1], -1);
                if (typeof u !== 'number' || typeof v !== 'number' || isNaN(u) || isNaN(v)) return null;
                let xu = P0[k][1], xv = P0[k + 1][1];
                if (u > v) { [u, v] = [v, u]; [xu, xv] = [xv, xu]; }
                out.push({ a: u, b: v, x: xu && isFinite(u), y: xv && isFinite(v) });
            }
        }
        return joinI(out);
    }
    // نص الفترات. v الحرف
    function ivTxt(L, v) {
        const X0 = `<i>${v}</i>`, n = x => val(x, 4), all = `<span class="ltr">${T('كل الأعداد الحقيقية', 'all real numbers')}</span>`;
        if (!L) return null;
        if (!L.length) return T('لا توجد قيمة معرّفة', 'nowhere defined');
        if (L.length === 1 && L[0].a === -Infinity && L[0].b === Infinity) return T('كل الأعداد الحقيقية', 'all real numbers');
        // كل الأعداد عدا نقاط
        if (L[0].a === -Infinity && L[L.length - 1].b === Infinity && L.every((i, k) => !k || i.a === L[k - 1].b)) { const p = L.slice(1).map(i => i.a); return M(p.length === 2 && Math.abs(p[0] + p[1]) < 1e-9 ? `${X0} ≠ ±${n(p[1])}` : p.map(x => `${X0} ≠ ${n(x)}`).join(' , ')); }
        const one = i => (i.a === i.b ? `${X0} = ${n(i.a)}` : i.a === -Infinity ? `${X0} ${i.y ? '≤' : '&lt;'} ${n(i.b)}` : i.b === Infinity ? `${X0} ${i.x ? '≥' : '&gt;'} ${n(i.a)}` : `${n(i.a)} ${i.x ? '≤' : '&lt;'} ${X0} ${i.y ? '≤' : '&lt;'} ${n(i.b)}`);
        return L.length > 6 ? null : L.map(i => M(one(i))).join(` ${T('أو', 'or')} `) || all;
    }
    // ‎A·f(Bx + C) + D ويكون f واحدة من الست: السعة والدورة والمجال والمدى بالضبط
    function wave(e) {
        const v = e => comp(e, main)(0), x = main;
        let D0 = 0, A = 1, t = tidy(e);
        if (t.k === '+') { const h = t.a.filter(q => has(q, x)); if (h.length !== 1) return null; D0 = t.a.filter(q => !has(q, x)).reduce((s, q) => s + v(q), 0); t = h[0]; }
        if (t.k === '*') { const h = t.a.filter(q => has(q, x)); if (h.length !== 1) return null; A = t.a.filter(q => !has(q, x)).reduce((s, q) => s * v(q), 1); t = h[0]; }
        if (t.k === '^' && is(t.b, -1) && t.a.k === 'f' && ['sin', 'cos', 'tan'].includes(t.a.n)) t = fn({ sin: 'csc', cos: 'sec', tan: 'cot' }[t.a.n], t.a.a);
        if (t.k !== 'f' || !TRIG.includes(t.n)) return null;
        const u = comp(t.a, x), C0 = u(0), B = u(1) - C0;
        if (!isFinite(C0) || !B || [2, 3.7, -5.3].some(q => Math.abs(u(q) - (C0 + B * q)) > 1e-9 * (1 + Math.abs(B * q)))) return null;
        const f = t.n, a = Math.abs(A), T1 = (f === 'tan' || f === 'cot' ? Math.PI : 2 * Math.PI) / Math.abs(B), step = Math.PI / Math.abs(B);
        let x0 = f === 'tan' || f === 'sec' ? (Math.PI / 2 - C0) / B : -C0 / B; x0 = ((x0 % step) + step) % step; if (step - x0 < 1e-9) x0 = 0;
        const nS = Math.abs(x0) < 1e-9 ? `<i>n</i> · ${val(step)}` : Math.abs(x0 - step / 2) < 1e-9 ? `(2<i>n</i> + 1) · ${val(step / 2)}` : `${val(x0)} + <i>n</i> · ${val(step)}`;
        return { f, A, B, C: C0, D: D0, per: T1, x0, step,
            dom: f === 'sin' || f === 'cos' ? T('كل الأعداد الحقيقية', 'all real numbers') : M(`<i>x</i> ≠ ${nS}`), nS,
            ran: f === 'tan' || f === 'cot' ? T('كل الأعداد الحقيقية', 'all real numbers') : f === 'sin' || f === 'cos' ? M(`${val(D0 - a)} ≤ <i>y</i> ≤ ${val(D0 + a)}`) : `${M(`<i>y</i> ≤ ${val(D0 - a)}`)} ${T('أو', 'or')} ${M(`<i>y</i> ≥ ${val(D0 + a)}`)}` };
    }
    // الخطوط المقاربة الأفقية: نهاية الدالة عند ±∞ إذا طلعت رقمًا
    const flatAt = (e, dom) => { const r = []; if (dom && dom.length && has(e, main) && !hasTrig(e)) [[Infinity, dom[dom.length - 1].b], [-Infinity, dom[0].a]].forEach(([a, b]) => { const v = a === b ? lval(e, main, a, 0) : null; if (typeof v === 'number' && isFinite(v) && !r.some(q => Math.abs(q - v) < 1e-9)) r.push(v); }); return r; };

    // ===================================================================== راسم الدوال
    const PL = { f: ['e^x', 'ln(x)', 'x'], r: [-4.2, 4.2, -3.4, 3.4], p: { a: 1, b: 1, c: 0 }, x: 1, cur: 0, q: {} };
    const PIW = [-2 * Math.PI, 2 * Math.PI], PLP = [
        ['exp', '<i>e<sup>x</sup></i> , ln <i>x</i>', ['e^x', 'ln(x)', 'x'], [-4.2, 4.2, -3.4, 3.4]], ['ax', '2<sup><i>x</i></sup> , (½)<sup><i>x</i></sup>', ['2^x', '(1/2)^x'], [-4, 4, -1.2, 5.2]], ['sin', 'sin , cos', ['sin(x)', 'cos(x)'], [...PIW, -2.4, 2.4]],
        ['tan', 'tan', ['tan(x)'], [...PIW, -4.6, 4.6]], ['cot', 'cot', ['cot(x)'], [...PIW, -4.6, 4.6]], ['sec', 'sec', ['sec(x)', 'cos(x)'], [...PIW, -4.6, 4.6]], ['csc', 'csc', ['csc(x)', 'sin(x)'], [...PIW, -4.6, 4.6]],
        ['abc', '<i>a</i> sin(<i>bx</i> + <i>c</i>)', ['a*sin(b*x+c)', 'sin(x)'], [...PIW, -4.6, 4.6]], ['cub', '<i>x</i><sup>3</sup> − 3<i>x</i><sup>2</sup> + 2<i>x</i>', ['x^3-3x^2+2x'], [-1.4, 3.4, -2, 2]], ['inv', '1 / (<i>x</i> − 1)', ['1/(x-1)'], [-4, 6, -4, 4]]
    ];
    const LET = ['x', 'a', 'b', 'c'], fix = e => ['a', 'b', 'c'].reduce((s, k) => (has(s, k) ? subst(s, k, N(PL.p[k])) : s), e);
    const isPi = l => l.some(hasTrig);
    function plotPage(b) {
        let E0 = [], F0 = [], G = null, used = '', C0 = [];
        b.innerHTML = `<div class="card lab-bench"><div data-ch></div>${zoomBar({ move: true })}<div data-rd></div></div>` +
            card(T('الدوال', 'Functions'), `<div data-f></div>${keypad()}<div data-sl></div>${preChips(PLP.map(p => [p[0], M(p[1])]))}`, { cls: 'lab-ctl' }) +
            card(T('خصائص المنحني', 'Curve properties'), '<div data-wh></div><div data-in></div>', { side: 1, cls: 'lab-res' }) + card(T('اختبر نفسك', 'Test yourself'), '<div data-quiz></div>', { pic: 'plot' }) +
            idea(T('الرسم يجمع معلومات الدالة كلها في مكان واحد: المجال هو قيم x التي يوجد فوقها منحنٍ، والمدى هو قيم y التي يصل إليها. والخط المتقطع خط مقارب يقترب منه المنحني ولا يلمسه.', 'A graph shows everything about a function in one place. The domain is every x with a curve above or below it. The range is every y the curve reaches. A dashed line is an asymptote: the curve gets closer to it without touching it.'));
        const $ = q => b.querySelector(q), ctl = $('.lab-ctl'), f = $('[data-f]');
        const names = i => `<i>y</i>${PL.f.length > 1 ? `<sub>${i + 1}</sub>` : ''}`;
        const rows = () => { f.innerHTML = PL.f.map((s, i) => mfield('f' + i, names(i) + ' =', nice1(s), T(`الدالة ${i + 1}`, `Function ${i + 1}`), CLR[i], PL.f.length > 1 ? `<button class="mt-x" data-del="${i}" aria-label="${T('حذف الدالة', 'Remove function')}">${I('x')}</button>` : '')).join('') + (PL.f.length < 3 ? `<button class="btn sm ghost mt-add" data-add>${I('plus')} ${T('دالة ثانية', 'Another function')}</button>` : ''); };
        const read = () => {
            const y = F0.map(g => g(PL.x)), pi = isPi(E0), X0 = pi && asFrac(PL.x / Math.PI, 24) ? piTxt(PL.x) : mn(sig(PL.x, 4));
            $('[data-rd]').innerHTML = `<div class="lt-rd mt-rd"><div><b class="ltr">${X0}</b><span class="ltr mx"><i>x</i></span></div>${y.map((v, i) => `<div><b class="ltr ${CLR[i]}">${isFinite(v) && Math.abs(v) < 1e12 ? sig(v, 4) : T('غير معرّفة', 'undefined')}</b><span class="ltr mx">${names(i)}</span></div>`).join('')}</div>`;
        };
        const info = () => {
            const i = Math.min(PL.cur, E0.length - 1), e = fix(E0[i]), g = F0[i], w = wave(e), d = w ? null : domain(e), r = w ? null : range(e, d), pi = isPi([e]), st = C0[i].st, X1 = v => M(`<i>x</i> = ${val(v)}`), pt = (x, y) => M(`(${val(x)} , ${val(y)})`);
            const T0 = [0.31, 0.72, 1.13, 1.94, 2.35, 3.76], sym = s => { let n = 0; return T0.every(x => { const p = g(x), q = g(-x); if (isNaN(p) && isNaN(q)) return true; n++; return Math.abs(q - s * p) < 1e-9 * Math.max(1, Math.abs(p)); }) && n > 2; };
            const hz = flatAt(e, d), pre = pi ? T('ضمن الجزء المعروض', 'in the part shown') : '', y0 = g(0);
            $('[data-wh]').innerHTML = E0.length > 1 ? segBtns('mini', E0.map((_, k) => [k, M(names(k))]), i, true) : '';
            const seg = $('[data-wh] .seg'); if (seg) bindSeg(seg, v => { PL.cur = +v; info(); G.over(); });
            $('[data-in]').innerHTML = `<div class="lab-eq ltr mx mt-big">${names(i)} = ${H(fix(E0[i]))}</div>` + facts([
                [T('المجال', 'Domain'), w ? w.dom : ivTxt(d, 'x')], [T('المدى', 'Range'), w ? w.ran : ivTxt(r, 'y')],
                w && [T('الدورة', 'Period'), M(val(w.per))], w && (w.f === 'sin' || w.f === 'cos') && [T('السعة', 'Amplitude'), M(val(Math.abs(w.A)))],
                [T('التناظر', 'Symmetry'), sym(1) ? T('زوجية، حول محور y', 'even, about the y-axis') : sym(-1) ? T('فردية، حول نقطة الأصل', 'odd, about the origin') : ''],
                isFinite(y0) && [T('يقطع محور y عند', 'Crosses the y-axis at'), pt(0, y0)],
                st.zero.length && [T('يقطع محور x عند', 'Crosses the x-axis at'), listV(st.zero, X1)],
                [T('قمة محلية', 'Local maximum'), listV(st.top.filter(t => t[2] > 0), t => pt(t[0], t[1]), 4)], [T('قاع محلي', 'Local minimum'), listV(st.top.filter(t => t[2] < 0), t => pt(t[0], t[1]), 4)],
                [T('خط مقارب عمودي', 'Vertical asymptote'), w && w.f !== 'sin' && w.f !== 'cos' ? M(`<i>x</i> = ${w.nS}`) : listV(C0[i].asy, X1)], [T('خط مقارب أفقي', 'Horizontal asymptote'), listV(hz, v => M(`<i>y</i> = ${val(v)}`))]
            ]) + (pre && (st.zero.length || st.top.length) ? `<p class="faint mt-n">${T('التقاطعات والقمم المذكورة هي الموجودة ضمن الجزء المعروض من الرسم، و n عدد صحيح.', 'The crossings and peaks listed are those in the part of the graph shown, and n is an integer.')}</p>` : '');
        };
        const calc = () => { F0 = E0.map(e => comp(e, 'x', PL.p)); };
        const study1 = () => { C0 = E0.map((e, i) => { const x = fix(e), c = curve(F0[i], G.r, G.w, G.h); let g = null; try { g = comp(nice(dr(x, DX))); } catch (_) { g = () => NaN; } return { asy: c.asy, st: study(F0[i], g, G.r, c.asy) }; }); };
        let tm = 0;
        const later = () => { clearTimeout(tm); tm = setTimeout(() => { if (b.isConnected) { study1(); info(); G.over(); } }, 140); };
        const upd = now => { calc(); G.draw(); read(); if (now) { study1(); info(); G.over(); } else later(); };
        const sl = () => {   // منزلقات a و b و c تطلع بس إذا الدالة تستعملها
            const u = ['a', 'b', 'c'].filter(k => E0.some(e => has(e, k))).join('');
            if (u === used) return;
            used = u;
            $('[data-sl]').innerHTML = u.split('').map(k => msl(k, `<span class="mx"><i>${k}</i></span>`, k, k === 'c' ? -3.2 : -4, k === 'c' ? 3.2 : 4, 0.1, PL.p[k])).join('');
            u.split('').forEach(k => out(b, k, mn(PL.p[k])));
            bindSliders($('[data-sl]'), (k, v) => { PL.p[k] = v; out(b, k, mn(v)); mark(b, () => false); }, () => upd());
        };
        const box = $('[data-ch]');
        G = chart(box, {
            r: PL.r, k: 0.81, move: true, hover: true, label: T('رسم الدوال', 'Graph of the functions'), ax: ['<tspan class="it">x</tspan>', '<tspan class="it">y</tspan>'], pi: () => isPi(E0),
            base: G => F0.map((g, i) => { const c = curve(g, G.r, G.w, G.h); return c.asy.map(x => `<path class="mg-as" d="M${f1(G.X(x))} 0V${G.h}"/>`).join('') + `<path class="mg-c ${CLR[i]}" d="${c.d}"/>`; }).join(''),
            over: G => {
                const i = Math.min(PL.cur, F0.length - 1), c = C0[i], inn = y => y >= G.r[2] && y <= G.r[3];
                return (c ? c.st.zero.map(x => G.dot(x, 0, 'mg-o ' + CLR[i], 3.6)).join('') + c.st.top.filter(t => inn(t[1])).map(t => G.dot(t[0], t[1], 'mg-o ' + CLR[i], 3.6)).join('') : '') +
                    `<path class="mg-r" d="M${f1(G.X(PL.x))} 0V${G.h}"/>` + F0.map((g, k) => { const y = g(PL.x); return isFinite(y) && inn(y) ? G.dot(PL.x, y, 'mg-p ' + CLR[k], 5.5) : ''; }).join('');
            },
            read: (x, y, first, px) => {   // تلقط التدريجات والتقاطعات القريبة حتى تطلع القراءة رقمًا نظيفًا
                const s = isPi(E0) ? Math.PI / 12 : STEP(G.r[1] - G.r[0], G.w / 48) / 5, near = [Math.round(x / s) * s].concat(...C0.map(c => c.st.zero.concat(c.st.top.map(t => t[0])))).filter(v => Math.abs(G.X(v) - px) < 4).sort((p, q) => Math.abs(p - x) - Math.abs(q - x));
                PL.x = near.length ? +near[0].toPrecision(12) : +x.toPrecision(5); G.over(); read();
            },
            moved: G => { PL.r = G.r.slice(); later(); }
        });
        const F = {};
        [0, 1, 2].forEach(i => { F['f' + i] = { let: LET, set: (e, s) => { PL.f[i] = s; E0[i] = e; sl(); mark(b, () => false); upd(); } }; });
        const load = () => { E0 = PL.f.map(s => parse(s, LET)); E0.forEach((e, i) => { if (e.err) { PL.f[i] = 'x'; E0[i] = X; } }); };
        load(); rows();
        const m = bindMath(ctl, F);
        const again = () => { rows(); m.all(); sl(); G.r = PL.r.slice(); G.size(); upd(true); mark(b, id => { const p = PLP.find(q => q[0] === id); return p[2].join('|') === PL.f.join('|'); }); };
        ctl.addEventListener('click', e => {
            const d = e.target.closest('[data-del]'), a = e.target.closest('[data-add]');
            if (d) { PL.f.splice(+d.getAttribute('data-del'), 1); PL.cur = 0; load(); again(); }
            if (a) { PL.f.push('x'); load(); again(); const n = f.querySelector(`[data-t="f${PL.f.length - 1}"]`); if (n) { n.focus({ preventScroll: true }); n.select(); } }
        });
        const home = () => { const p = PLP.find(q => q[2].join('|') === PL.f.join('|')); PL.r = p ? p[3].slice() : isPi(E0) ? [...PIW, -4.6, 4.6] : [-5, 5, -4, 4]; };
        bindPre(b, id => { const p = PLP.find(q => q[0] === id); PL.f = p[2].slice(); PL.cur = 0; if (id === 'abc') PL.p = { a: 2, b: 1, c: 0 }; used = '-'; PL.x = isPi(p[2].map(s => parse(s, LET))) ? Math.PI / 6 : 1; load(); home(); again(); });
        bindZoom(b, G, () => { home(); G.r = PL.r.slice(); upd(true); });
        quizBox($('[data-quiz]'), PL.q, plotQuiz);
        again();
    }
    // أي دالة هذا رسمها؟ والمجال والمدى
    function plotQuiz() {
        const pi = Math.PI, A = [['sin(x)', 'sin'], ['cos(x)', 'cos'], ['tan(x)', 'tan'], ['cot(x)', 'cot'], ['sec(x)', 'sec'], ['csc(x)', 'csc'], ['e^x', 'e'], ['ln(x)', 'ln'], ['(1/2)^x', 'h'], ['2^x', 't']], WHY = {
            sin: T('يمر المنحني بنقطة الأصل ويصل إلى ‎1 عند π/2، ودورته 2π.', 'The curve passes through the origin and reaches 1 at π/2. Its period is 2π.'), cos: T('يبدأ المنحني من ‎1 عند x = 0 ويقطع محور x عند π/2.', 'The curve starts at 1 when x = 0 and crosses the x-axis at π/2.'), tan: T('يمر بنقطة الأصل، وله خطوط مقاربة عند ±π/2، وهو متزايد.', 'It passes through the origin, has asymptotes at ±π/2 and always rises.'), cot: T('له خط مقارب عند x = 0، ويقطع محور x عند π/2، وهو متناقص.', 'It has an asymptote at x = 0, crosses the x-axis at π/2 and always falls.'),
            sec: T('قيمته ‎1 عند x = 0، ولا يأخذ أي قيمة بين ‎−1 و ‎1.', 'It equals 1 at x = 0 and never takes a value between −1 and 1.'), csc: T('له خط مقارب عند x = 0، ولا يأخذ أي قيمة بين ‎−1 و ‎1.', 'It has an asymptote at x = 0 and never takes a value between −1 and 1.'), e: T('يمر بالنقطة (0 , 1)، ويصل إلى نحو 2.7 عند x = 1.', 'It passes through (0, 1) and reaches about 2.7 at x = 1.'), ln: T('يمر بالنقطة (1 , 0)، ومجاله x > 0 فقط.', 'It passes through (1, 0) and exists only for x > 0.'), h: T('الأساس أصغر من واحد، فالدالة متناقصة وتمر بالنقطة (0 , 1).', 'The base is less than one, so the function falls. It passes through (0, 1).'), t: T('يمر بالنقطة (0 , 1)، وقيمته 2 عند x = 1.', 'It passes through (0, 1) and equals 2 at x = 1.') };
        const DOM = [['ln(x)', '<i>x</i> &gt; 0'], ['2^x', T('كل الأعداد الحقيقية', 'all real numbers')], ['tan(x)', `<i>x</i> ≠ (2<i>n</i> + 1)π/2`], ['cot(x)', '<i>x</i> ≠ <i>n</i>π'], ['sec(x)', `<i>x</i> ≠ (2<i>n</i> + 1)π/2`], ['csc(x)', '<i>x</i> ≠ <i>n</i>π'], ['sin(x)', T('كل الأعداد الحقيقية', 'all real numbers')]];
        const RAN = [['sin(x)', '−1 ≤ <i>y</i> ≤ 1'], ['cos(x)', '−1 ≤ <i>y</i> ≤ 1'], ['e^x', '<i>y</i> &gt; 0'], ['ln(x)', T('كل الأعداد الحقيقية', 'all real numbers')], ['tan(x)', T('كل الأعداد الحقيقية', 'all real numbers')], ['sec(x)', T('<i>y</i> ≥ 1 أو <i>y</i> ≤ −1', '<i>y</i> ≥ 1 or <i>y</i> ≤ −1')], ['csc(x)', T('<i>y</i> ≥ 1 أو <i>y</i> ≤ −1', '<i>y</i> ≥ 1 or <i>y</i> ≤ −1')]];
        const mx = h => (/[ء-ي]/.test(h) ? h.replace(/<i>.*?(?= أو|$)/g, m => M(m)) : `<span class="mx">${h}</span>`), k = rnd(4);
        if (k < 2) {
            const g = rnd(A.length), [s, id] = A[g], tr = g < 6, near = A.filter((_, i) => i !== g && (i < 6) === tr), more = A.filter((_, i) => i !== g && (i < 6) !== tr), r = tr ? [-2 * pi, 2 * pi, -3.6, 3.6] : [-4, 4, -3, 4];
            return Object.assign(mix(HM(parse(s)), near.sort(() => Math.random() - 0.5).concat(more).map(x => HM(parse(x[0])))), { h: `${thumb(comp(parse(s)), r, 300, 168, { pi: tr })}<p class="q">${T('أي دالة هذا رسمها؟', 'Which function has this graph?')}</p>`, why: WHY[id] });
        }
        const L = k === 2 ? DOM : RAN, q = pick(L), oth = [...new Set(L.map(x => x[1]).concat(k === 2 ? ['<i>x</i> ≥ 0', '−1 ≤ <i>x</i> ≤ 1'] : ['<i>y</i> ≥ 0', '−1 &lt; <i>y</i> &lt; 1']))].filter(x => x !== q[1]).sort(() => Math.random() - 0.5);
        return Object.assign(mix(mx(q[1]), oth.map(mx)), { h: `<p class="q">${k === 2 ? T('ما مجال الدالة الآتية؟ (n عدد صحيح)', 'What is the domain of this function? (n is an integer)') : T('ما مدى الدالة الآتية؟', 'What is the range of this function?')}</p>${ME('<i>y</i> = ' + H(parse(q[0])), 'mt-big')}`,
            why: k === 2 ? T('المجال هو كل قيم x التي تكون الدالة معرّفة عندها.', 'The domain is every x where the function is defined.') : T('المدى هو كل القيم التي تصل إليها الدالة على محور y.', 'The range is every value the function reaches on the y-axis.') });
    }

    // ===================================================================== المستقيم: كتابته بصورتين
    const nd = v => exact(+v.toPrecision(13)) || dead(+v.toPrecision(6));   // رقم ← عقدة مضبوطة إذا تنعرف
    const inV = (v, f) => { const o = main; main = v; try { return f(); } finally { main = o; } };
    const rat = v => { const f = asFrac(v, 300); return f && Math.abs(f.p) < 1e5 ? f : null; };
    const lineY = (m, c) => (m === 0 ? H(nd(c)) : H(tidy(mul(nd(m), X))) + (c === 0 ? '' : c < 0 ? ` − ${H(nd(-c))}` : ` + ${H(nd(c))}`));   // الصورة ‎mx + c، والميل أول
    // الصورة العامة ‎Ax + By = C بأعداد صحيحة إذا الميل والثابت كسور
    function lineG(m, c) {
        const p = rat(m), q = rat(c);
        if (!p || !q) return null;
        const l = p.q * q.q / gcd(p.q, q.q);
        let A = -m * l, B = l, C0 = c * l;
        [A, B, C0] = [A, B, C0].map(Math.round);
        const g = gcd(gcd(A, B), C0) || 1;
        A /= g; B /= g; C0 /= g;
        if (A < 0 && C0 <= 0) { A = -A; B = -B; C0 = -C0; }
        const t = (k, v, first) => (k === 0 ? '' : `${k < 0 ? (first ? '−' : ' − ') : first ? '' : ' + '}${Math.abs(k) === 1 ? '' : Math.abs(k)}<i>${v}</i>`), a = B < 0 || A > 0 ? t(A, 'x', true) + t(B, 'y', A === 0) : t(B, 'y', true) + t(A, 'x', false);
        return `${a} = ${mn(C0)}`;
    }
    const br = v => (v < 0 ? PAR(val(v)) : val(v)), minus = v => (v < 0 ? ` + ${val(-v)}` : v === 0 ? '' : ` − ${val(v)}`), Qe = (h, c) => ({ h: ME(h, c) });   // Qe سطر معادلة بخطوات الحل
    const xMinus = (v, a) => (a === 0 ? `<i>${v}</i>` : `(<i>${v}</i>${minus(a)})`);
    // سطر أطول من مكانه: يصغر خطه شوية حتى يبان كله بلا سحب
    const FIT = new WeakSet();
    const fitEq = root => { if (!FIT.has(root)) { FIT.add(root); onWide(root, () => fitEq(root)); } const L = [...root.querySelectorAll('.lab-eq.mx')]; L.forEach(x => { if (x.style.fontSize) x.style.fontSize = ''; }); L.map(x => [x, x.clientWidth - 24, x.scrollWidth - 24]).forEach(([x, w, s]) => { if (s > w + 1 && w > 60) x.style.fontSize = (Math.max(0.68, w / s * 0.98) * parseFloat(getComputedStyle(x).fontSize)).toFixed(2) + 'px'; }); };
    const setSt = (box, L) => { box.innerHTML = steps(L); fitEq(box); };
    const SOLVE = () => T('الحل بالخطوات', 'Step-by-step solution'), TEST = () => T('اختبر نفسك', 'Test yourself');
    const tabbed = (key, list) => b => { S[key] = S[key] || list[0][0]; subPage(b, key, list.map(x => [x[0], x[1]]), (e, id) => (list.find(x => x[0] === id) || list[0])[2](e)); };   // أول تبويب هو المختار عند الفتح
    // خانة رقم يقبل π و √ والكسور: تنحط ويّه bindMath بنفس الاسم
    const nfield = (k, lhs, v, label) => `<div class="mt-f mt-nf"><div class="mt-in"><span class="mt-l ltr mx">${lhs}</span><input class="inp ltr" data-e="${k}" type="text" autocapitalize="none" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" value="${esc(v)}" aria-label="${esc(label)}"></div></div>`;
    function bindNum(root, set, ok) {
        root.addEventListener('input', e => { const k = e.target.getAttribute('data-e'); if (!k) return; const r = numExpr(e.target.value), good = !r.err && (!ok || ok(k, r.v) !== false); e.target.classList.toggle('bad', !good); if (good) set(k, r.v, e.target.value, r.e); });
        root.addEventListener('focusin', e => { if (e.target.matches('[data-e]')) setTimeout(() => { try { e.target.select(); } catch (_) { /* انشالت */ } }, 0); });
        root.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-e]')) e.target.blur(); });
    }
    const putNum = (root, k, s) => { const i = root.querySelector(`[data-e="${k}"]`); if (i && document.activeElement !== i) { i.value = s; i.classList.remove('bad'); } };
    const numTxt = v => { const e = exact(v), f = e && e.k === 'n' ? e : null; if (f && f.q === 1) return mn(f.p); const p = asFrac(v / Math.PI, 24); if (p && p.p) return piTxt(v); const r = f ? 0 : Math.round(v * v); return f && f.q < 60 && !decimal(f) ? mn(f.p + '/' + f.q) : r && r < 1000 && Math.abs(v * v - r) < 1e-9 ? (v < 0 ? '−√' : '√') + r : mn(K.num6(v)); };   // نص الخانة لرقم

    // ===================================================================== المماس وميل المنحني
    const TN = { f: 'x^2', x: 1, d: 1.5, r: [-3, 4, -1.4, 4.2], q: {}, qm: {} };
    S.tnx = 'tan';
    const TNP = [['sq', '<i>x</i><sup>2</sup>', 'x^2', 1, [-3, 4, -1.4, 4.2]], ['l2', '1/√(2<i>x</i>+3)', '1/√(2x+3)', 3, [-1.8, 5.4, -0.6, 1.9]], ['cu', '<i>x</i><sup>3</sup> − 3<i>x</i>', 'x^3-3x', 1, [-3, 3.4, -3, 2.4]], ['rt', '√<i>x</i>', '√x', 4, [-1, 9, -3, 5]], ['sn', 'sin <i>x</i>', 'sin(x)', Math.PI / 3, [-1.2, 7, -3, 3.4]], ['ex', '<i>e<sup>x</sup></i>', 'e^x', 0, [-3.4, 2.8, -1.2, 4]]];
    const upTo180 = m => { const a = Math.atan(m) * 180 / Math.PI; return a < 0 ? a + 180 : a; };
    // خطوة زاوية المستقيم: الحاسبة تعطي زاوية سالبة للميل السالب، فنضيف لها 180
    const phiRow = m => { const a = upTo180(m), t = `tan<sup>−1</sup>${PAR(val(m, 4))}`; return m < 0 ? [[Qe(`${t} = −${sig(180 - a, 4)}°`), Qe(`Φ = 180° − ${sig(180 - a, 4)}° = <b>${sig(a, 4)}°</b>`)], T('الميل سالب، فالزاوية منفرجة: نضيف 180° إلى ما تعطيه الحاسبة.', 'The slope is negative, so the angle is obtuse: add 180° to what the calculator gives.')] : [Qe(`Φ = ${t} = <b>${sig(a, 4)}°</b>`), '']; };
    function tanTab(b) {
        let e, f, d, g, G = null;
        b.innerHTML = `<div class="card lab-bench"><div data-ch></div>${zoomBar()}<div data-rd></div></div>` +
            card('', `${mfield('f', '<i>y</i> =', nice1(TN.f), T('الدالة', 'Function'))}${keypad()}${nfield('x', '<i>x</i><sub>0</sub> =', numTxt(TN.x), T('نقطة التماس', 'Point of tangency'))}${msl('d', `<span class="ltr mx">Δ<i>x</i></span> ${T('بين النقطتين', 'between the two points')}`, T('الفرق بين النقطتين', 'Gap between the two points'), 0, 3, 0.05, TN.d)}<div class="btns mt-b"><button class="btn sm" data-go>${T('قرّب النقطتين', 'Bring the points together')}</button></div>${preChips(TNP.map(p => [p[0], M(p[1])]))}`, { cls: 'lab-ctl' }) +
            card(SOLVE(), '<div data-st></div>', { side: 1, cls: 'lab-res' }) + card(TEST(), '<div data-quiz></div>', { pic: 'math' }) +
            idea(T('ميل المنحني عند نقطة هو ميل المماس فيها. نبدأ بقاطع يمر بنقطتين على المنحني، ثم نقرّب النقطة الثانية من الأولى. حين يقترب الفرق Δx من الصفر يصير القاطع مماسًا، وميله هو المشتقة.', 'The slope of a curve at a point is the slope of its tangent there. Start with a secant through two points on the curve, then move the second point towards the first. As Δx approaches zero the secant becomes the tangent, and its slope is the derivative.'));
        const $ = q => b.querySelector(q), ctl = $('.lab-ctl');
        const rd = () => {
            const y = f(TN.x), m = g(TN.x), s = TN.d ? (f(TN.x + TN.d) - y) / TN.d : NaN;
            $('[data-rd]').innerHTML = reads([[numTxt(TN.x), M('<i>x</i><sub>0</sub>')], [isFinite(y) ? sig(y) : '—', M('<i>y</i><sub>0</sub>')]].map(([v, t]) => [v, t]).concat([[`<span class="k2">${isFinite(s) ? sig(s) : '—'}</span>`, T('ميل القاطع', 'secant slope')], [`<span class="k1">${isFinite(m) ? sig(m) : '—'}</span>`, T('ميل المماس', 'tangent slope')]]));
        };
        const st = () => {
            const x0 = TN.x, y0 = f(x0), m = g(x0), X0 = val(x0), c = y0 - m * x0, box = $('[data-st]');
            if (!isFinite(y0)) { box.innerHTML = `<p class="note lab-note">${T('الدالة غير معرّفة عند هذه النقطة، فلا يوجد مماس. اختر نقطة أخرى على المنحني.', 'The function is not defined at this point, so there is no tangent. Choose another point on the curve.')}</p>`; return; }
            if (!isFinite(m) || Math.abs(m) > 1e7) { box.innerHTML = `<p class="note lab-note">${T('المشتقة غير معرّفة عند هذه النقطة: إما أن المماس عمودي أو أن للمنحني زاوية حادة هنا.', 'The derivative is not defined at this point: the tangent is vertical, or the curve has a sharp corner here.')}</p>`; return; }
            const L = lineG(m, c), rows = [1, 0.1, 0.01, 0.001].map(h => [h, (f(x0 + h) - y0) / h]);
            setSt(box, [
                [T('نحسب قيمة الدالة عند نقطة التماس:', 'Find the value of the function at the point:'), Qe(`<i>y</i><sub>0</sub> = <i>f</i>(${X0}) = <b>${valB(y0)}</b>`)],
                [T('نشتق الدالة، والمشتقة هي ميل المنحني عند أي نقطة:', 'Differentiate. The derivative is the slope of the curve at any point:'), Qe(`<i>y</i>′ = ${H(d)}`)],
                [T('نعوّض عن x بقيمة النقطة، فيكون ميل المماس:', 'Substitute the point to get the slope of the tangent:'), Qe(`<i>m</i> = <i>y</i>′(${X0}) = <b>${valB(m)}</b>`)],
                [T('معادلة المماس بطريقة النقطة والميل:', 'Equation of the tangent from a point and a slope:'), [Qe(`<i>y</i> − <i>y</i><sub>0</sub> = <i>m</i>(<i>x</i> − <i>x</i><sub>0</sub>)`), Qe(`<i>y</i>${minus(y0)} = ${br(m)} · ${xMinus('x', x0)}`), Qe(`<b><i>y</i> = ${lineY(m, c)}</b>`)].concat(L ? [Qe(`<b>${L}</b>`)] : [])],
                [T('زاوية المماس مع محور x الموجب:', 'Angle of the tangent with the positive x-axis:'), ...phiRow(m)],
                [T('التحقق: ميل القاطع يقترب من ميل المماس كلما صغر الفرق:', 'Check: the secant slope approaches the tangent slope as the gap shrinks:'), { h: `<table class="lab-tbl mt-tb" dir="ltr"><tr><th>Δ<i>x</i></th><th>Δ<i>y</i> / Δ<i>x</i></th></tr>${rows.map(([h, s]) => `<tr><td>${h}</td><td>${isFinite(s) ? sig(s, 6) : '—'}</td></tr>`).join('')}<tr class="on"><td>→ 0</td><td>${sig(m, 6)}</td></tr></table>` }]]);
        };
        const upd = () => { G.over(); rd(); st(); };
        G = chart($('[data-ch]'), {
            r: TN.r, k: 0.78, hover: false, label: T('المنحني ومماسه', 'The curve and its tangent'), ax: ['<tspan class="it">x</tspan>', '<tspan class="it">y</tspan>'], pi: () => hasTrig(e),
            base: G => { const c = curve(f, G.r, G.w, G.h); return c.asy.map(x => `<path class="mg-as" d="M${f1(G.X(x))} 0V${G.h}"/>`).join('') + `<path class="mg-c c0" d="${c.d}"/>`; },
            over: G => {
                const x0 = TN.x, y0 = f(x0), m = g(x0), x1 = x0 + TN.d, y1 = f(x1);
                if (!isFinite(y0)) return `<path class="mg-r" d="M${f1(G.X(x0))} 0V${G.h}"/>`;
                const sec = TN.d > 0 && isFinite(y1);
                return (sec ? `<path class="mg-t3" d="M${G.P(x0, y0)}L${G.P(x1, y0)}L${G.P(x1, y1)}"/>` + G.line((y1 - y0) / (x1 - x0), x0, y0, 'mg-l c2 d') : '') + (isFinite(m) && Math.abs(m) < 1e7 ? G.line(m, x0, y0, 'mg-l c1') : '') + (sec ? G.dot(x1, y1, 'mg-p c2', 5) : '') + G.dot(x0, y0, 'mg-p c0', 6.5);
            },
            read: (x, y, first, px) => { const s = hasTrig(e) ? Math.PI / 12 : STEP(G.r[1] - G.r[0], G.w / 48) / 2, n = Math.round(x / s) * s; TN.x = Math.abs(G.X(n) - px) < 5 ? +n.toPrecision(12) : +x.toPrecision(3); putNum(ctl, 'x', numTxt(TN.x)); mark(b, () => false); upd(); },
            moved: G => { TN.r = G.r.slice(); }
        });
        const fit = () => { const y = f(TN.x); if (!TNP.some(p => p[2] === TN.f)) TN.r = [TN.x - 4, TN.x + 4, (isFinite(y) ? y : 0) - 3.2, (isFinite(y) ? y : 0) + 3.2]; };
        const calc = () => { f = comp(e); d = D(e); g = comp(d); };
        const m = bindMath(ctl, { f: { set: (x, s) => { e = x; TN.f = s; calc(); fit(); mark(b, () => false); G.set(TN.r); rd(); st(); } } });
        bindNum(ctl, (k, v) => { TN.x = v; if (v < G.r[0] || v > G.r[1]) { fit(); const w = (G.r[1] - G.r[0]) / 2; TN.r = [v - w, v + w, G.r[2], G.r[3]]; G.r = TN.r.slice(); G.draw(); } mark(b, () => false); upd(); }, (k, v) => isFinite(v));
        const setD = v => { TN.d = v; out(b, 'd', mn(K.num6(v))); };
        bindSliders(ctl, (k, v) => setD(v), () => { G.over(); rd(); });
        let raf = 0;
        $('[data-go]').addEventListener('click', () => {   // النقطة الثانية تمشي للأولى
            cancelAnimationFrame(raf);
            if (TN.d < 0.3) setD(2);
            const a = TN.d, t0 = performance.now(), i = $('[data-k="d"]'), put = v => { setD(v); i.value = v; G.over(); rd(); };
            if (!K.motionOn()) { put(0); return; }
            const go = t => { if (!b.isConnected) return; const p = Math.min(1, (t - t0) / 1900); put(p === 1 ? 0 : a * (1 - p) ** 2); if (p < 1) raf = requestAnimationFrame(go); };
            raf = requestAnimationFrame(go);
        });
        const load = id => { const p = TNP.find(q => q[0] === id); [TN.f, TN.x, TN.r] = [p[2], p[3], p[4].slice()]; e = m.put('f', nice1(TN.f)); putNum(ctl, 'x', numTxt(TN.x)); calc(); G.set(TN.r); upd(); mark(b, q => q === id); };
        bindPre(b, load);
        bindZoom(b, G, () => { const p = TNP.find(q => q[2] === TN.f); TN.r = p ? p[4].slice() : TN.r; fit(); G.set(TN.r); });
        quizBox($('[data-quiz]'), TN.q, tanQuiz);
        e = parse(TN.f); if (e.err) { TN.f = 'x^2'; e = parse(TN.f); }
        calc(); setD(TN.d); G.draw(); upd(); mark(b, q => { const p = TNP.find(z => z[0] === q); return p[2] === TN.f && p[3] === TN.x; });
    }
    const near4 = (r, l) => l.concat([r + 1, r - 1, r + 2, r - 2, r + 3, r - 3]).filter(x => x !== r && Number.isFinite(x));   // خيارات رقمية قريبة من الصحيح
    function tanQuiz() {
        const a = pick([1, 2, 3, -1, -2]), k = pick([-4, -3, -2, 1, 2, 3, 4]), c = pick([-3, -1, 0, 2, 5]), x0 = pick([-2, -1, 1, 2, 3]), e = tidy(add(mul(N(a), pow(X, 2)), mul(N(k), X), N(c))), t = rnd(3), m = 2 * a * x0 + k, y0 = a * x0 * x0 + k * x0 + c;
        if (t === 0) return Object.assign(mix(mn(m), near4(m, [a * x0 + k, y0, 2 * a * x0]).map(mn)), { h: `<p class="q">${T('ما ميل المنحني عند النقطة المعطاة؟', 'What is the slope of the curve at the given point?')}</p>${ME(`<i>y</i> = ${H(e)} ,&nbsp; <i>x</i> = ${mn(x0)}`, 'mt-big')}`, why: ME(`<i>y</i>′ = ${H(D(e))} = ${2 * a === 1 ? '' : mn(2 * a)}(${mn(x0)}) ${k < 0 ? '−' : '+'} ${Math.abs(k)} = <b>${mn(m)}</b>`) });
        if (t === 1) { const L = (m, c) => M('<i>y</i> = ' + lineY(m, c)), c1 = y0 - m * x0; return Object.assign(mix(L(m, c1), [L(m, y0), L(-m || 1, y0 + m * x0), L(m, c1 + 2), L(m + 1, y0 - (m + 1) * x0), L(m + 2, c1)]), { h: `<p class="q">${T('ما معادلة المماس عند النقطة المعطاة؟', 'What is the equation of the tangent at the given point?')}</p>${ME(`<i>y</i> = ${H(e)} ,&nbsp; <i>x</i> = ${mn(x0)}`, 'mt-big')}`, why: ME(`<i>m</i> = ${mn(m)} ,&nbsp; (${mn(x0)} , ${mn(y0)})`) + ME(`<i>y</i> = <b>${lineY(m, c1)}</b>`) }); }
        const h = -k / (2 * a); return Object.assign(mix(M(val(h)), [-h, 2 * h, h + 1, h - 1, h / 2, h + 2].filter(x => x !== h).map(x => M(val(x)))), { h: `<p class="q">${T('عند أي قيمة لـ x يكون المماس أفقيًا؟', 'For which x is the tangent horizontal?')}</p>${ME(`<i>y</i> = ${H(e)}`, 'mt-big')}`, why: T('المماس الأفقي ميله صفر، فنساوي المشتقة بالصفر:', 'A horizontal tangent has slope zero, so set the derivative to zero:') + ME(`${H(D(e))} = 0 &nbsp;⇒&nbsp; <i>x</i> = <b>${val(h)}</b>`) });
    }

    // ===================================================================== الحركة: الموضع والسرعة والتعجيل
    const MV = { s: '2t^2+5t-3', t: 2, a: 0, b: 2 };
    const MVP = [['l3', T('مثال 3 من المحاضرة', 'Lecture example 3'), '2t^2+5t-3', 2, 0, 2], ['l4', T('مثال 4 من المحاضرة', 'Lecture example 4'), 't^3-3t^2+2t', 1, 0, 2], ['th', T('كرة تُقذف للأعلى', 'Ball thrown upwards'), '20t-5t^2', 1, 0, 2], ['os', T('حركة اهتزازية', 'Oscillation'), '3cos(2t)', 0, 0, 1]];
    const sec = v => ltr(`${sig(v, 4)} s`);
    function moveTab(b) {
        let e, f, v, a, ev, ea, G = null, end = 3, lo = 0, hi = 1, z = [], raf = 0;
        b.innerHTML = `<div class="card lab-bench"><div data-tr></div><div data-ch></div><div class="lt-key"><i style="--c:var(--m0)"></i>${T('الموضع', 'position')} ${ltr('s')}<i style="--c:var(--m1)"></i>${T('السرعة', 'velocity')} ${ltr('v')}<i style="--c:var(--m2)"></i>${T('التعجيل', 'acceleration')} ${ltr('a')}</div><div data-rd></div></div>` +
            card('', `${mfield('s', '<i>s</i>(<i>t</i>) =', nice1(MV.s), T('الموضع بدلالة الزمن', 'Position as a function of time'))}${keypad('t')}${slider('t', T('الزمن', 'Time'), 0, 1000, 1, 0)}<div class="btns mt-b"><button class="btn sm" data-go>${I('play')} ${T('شغّل الحركة', 'Play')}</button></div><div class="lt-fs">${field('a', T('بداية الفترة', 'Start of interval'), MV.a, 's')}${field('b', T('نهاية الفترة', 'End of interval'), MV.b, 's')}</div>${preChips(MVP.map(p => [p[0], p[1]]))}`, { cls: 'lab-ctl' }) +
            card(SOLVE(), '<div data-st></div>', { side: 1, cls: 'lab-res' }) + card(TEST(), '<div data-quiz></div>', { pic: 'math' }) +
            idea(T('السرعة هي معدل تغير الموضع مع الزمن، أي مشتقة الموضع. والتعجيل هو معدل تغير السرعة، أي مشتقتها. وحين تساوي السرعة صفرًا يتوقف الجسم لحظة، وقد يغيّر اتجاهه.', 'Velocity is how fast position changes with time: the derivative of position. Acceleration is how fast velocity changes: the derivative of velocity. When the velocity is zero the body stops for an instant, and it may turn back.'));
        const $ = q => b.querySelector(q), ctl = $('.lab-ctl'), D1t = x => inV('t', () => D(x, { t: U }));
        const calc = () => {
            f = comp(e, 't'); ev = D1t(e); ea = D1t(ev); v = comp(ev, 't'); a = comp(ea, 't');
            const zs = []; for (let i = 0; i < 4000; i++) { const p = i * 0.005, q = p + 0.005; if (Math.abs(v(p)) < 1e-12) zs.push(p); else if (v(p) * v(q) < 0) zs.push(at0(v, p, q)); }
            z = zs.filter((x, i) => !i || x - zs[i - 1] > 1e-6);
            end = Math.max(MV.b * 1.25, MV.t * 1.15, z.length && z.length < 6 ? Math.min(12, z[z.length - 1] * 1.6) : 0, 1); end = STEP(end, 5) * Math.ceil(end / STEP(end, 5) - 1e-9);
            let p = Infinity, q = -Infinity; lo = Infinity; hi = -Infinity;
            for (let i = 0; i <= 200; i++) { const t = end * i / 200; [f(t), v(t), a(t)].forEach(y => { if (isFinite(y)) { p = Math.min(p, y); q = Math.max(q, y); } }); const y = f(t); if (isFinite(y)) { lo = Math.min(lo, y); hi = Math.max(hi, y); } }
            if (!isFinite(p)) { p = -1; q = 1; lo = -1; hi = 1; }
            p = Math.min(p, 0); q = Math.max(q, 0); const g = (q - p || 2) * 0.09;
            if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
            return [-end * 0.045, end * 1.02, p - g, q + g];
        };
        const track = () => {   // خط الحركة: الجسم على مستقيم مدرّج، والسهم سرعته
            const w = clamp(Math.round($('[data-tr]').clientWidth) || 340, 240, 720), g = (hi - lo) * 0.08, l = lo - g, h = hi + g, X0 = x => 14 + (x - l) / (h - l) * (w - 28), s = STEP(h - l, w / 52), x = f(MV.t), y = v(MV.t), k = Math.max(...[0, 0.25, 0.5, 0.75, 1].map(q => Math.abs(v(end * q)) || 0), Math.abs(y), 1e-9), len = clamp(y / k, -1, 1) * w * 0.2, cx = clamp(X0(x), 14, w - 14);
            const ar = Math.abs(len) > 5 ? `<path class="mg-l c1" d="M${f1(cx)} 22h${f1(len)}"/><path class="mt-ah" d="M${f1(cx + len + Math.sign(len) * 5)} 22l${-Math.sign(len) * 9} -5v10z"/>` : '';
            return `<svg class="lsv mt-tr" viewBox="0 0 ${w} 62" role="img" aria-label="${T('موضع الجسم على خط الحركة', 'Position of the body on its line')}"><path class="mg-a" d="M8 40H${w - 8}"/>${ticks(l, h, s).map(t => `<path class="mg-a" d="M${f1(X0(t))} 36v8"/><text class="tk" x="${f1(X0(t))}" y="57" text-anchor="middle">${mn(K.num6(t))}</text>`).join('')}${ar}<circle class="mg-p c0" cx="${f1(cx)}" cy="33" r="8"/></svg>`;
        };
        const rd = () => { $('[data-tr]').innerHTML = isFinite(f(MV.t)) ? track() : ''; $('[data-rd]').innerHTML = `<div class="lt-rd mt-rd">${[[sig(MV.t, 4) + ' s', '<i>t</i>', ''], [sig(f(MV.t), 4) + ' m', '<i>s</i>', 'c0'], [sig(v(MV.t), 4), '<i>v</i> (m/s)', 'c1'], [sig(a(MV.t), 4), '<i>a</i> (m/s²)', 'c2']].map(([x, t, c]) => `<div><b class="ltr ${c}">${x.includes('NaN') ? '—' : x}</b><span class="ltr mx">${t}</span></div>`).join('')}</div>`; out(b, 't', sig(MV.t, 3) + ' s'); };
        const st = () => {
            const [p, q] = [MV.a, MV.b], ds = f(q) - f(p), dt = q - p, va = ds / dt, dv = v(q) - v(p), show = x => inV('t', () => H(x)), t = val(MV.t), za = z.filter(x => x <= 20.0001).slice(0, 5);
            const at = (x, g, s) => `<i>${x}</i>(${t}) = <b>${valB(g(MV.t))} ${s}</b>`;
            setSt($('[data-st]'), [
                [T('السرعة هي مشتقة الموضع بالنسبة إلى الزمن:', 'Velocity is the derivative of position with respect to time:'), Qe(`<i>v</i> = ${FRAC('<i>ds</i>', '<i>dt</i>')} = <b>${show(ev)}</b>`)],
                [T('والتعجيل هو مشتقة السرعة:', 'Acceleration is the derivative of velocity:'), Qe(`<i>a</i> = ${FRAC('<i>dv</i>', '<i>dt</i>')} = <b>${show(ea)}</b>`)],
                [T(`القيم عند اللحظة ${ltr(`t = ${sig(MV.t, 4)} s`)}:`, `Values at t = ${sig(MV.t, 4)} s:`), [Qe(at('s', f, 'm')), Qe(at('v', v, 'm/s')), Qe(at('a', a, 'm/s²'))], !isFinite(v(MV.t)) ? '' : Math.abs(v(MV.t)) < 1e-9 ? T('السرعة صفر، فالجسم متوقف في هذه اللحظة.', 'The velocity is zero, so the body is at rest at this instant.') : v(MV.t) > 0 ? T('السرعة موجبة، فالجسم يتحرك بالاتجاه الموجب.', 'The velocity is positive, so the body moves in the positive direction.') : T('السرعة سالبة، فالجسم يتحرك بالاتجاه السالب.', 'The velocity is negative, so the body moves in the negative direction.')],
                [T(`السرعة المتوسطة من ${sec(p)} إلى ${sec(q)}:`, `Average velocity from ${sig(p)} s to ${sig(q)} s:`), Qe(`<i>v</i><sub>av</sub> = ${FRAC('Δ<i>s</i>', 'Δ<i>t</i>')} = ${FRAC(`${val(f(q))}${f(p) < 0 ? ` + ${val(-f(p))}` : ` − ${val(f(p))}`}`, `${val(q)} − ${val(p)}`)} = ${FRAC(val(ds), val(dt))} = <b>${valB(va)} m/s</b>`)],
                [T('التعجيل المتوسط في الفترة نفسها:', 'Average acceleration over the same interval:'), Qe(`<i>a</i><sub>av</sub> = ${FRAC('Δ<i>v</i>', 'Δ<i>t</i>')} = ${FRAC(`${val(v(q))}${v(p) < 0 ? ` + ${val(-v(p))}` : ` − ${val(v(p))}`}`, `${val(q)} − ${val(p)}`)} = <b>${valB(dv / dt)} m/s²</b>`)],
                za.length ? [T('الجسم يتوقف لحظيًا حين تساوي السرعة صفرًا:', 'The body stops for an instant when its velocity is zero:'), Qe(`${show(ev)} = 0 &nbsp;⇒&nbsp; <b><i>t</i> = ${za.map(x => valB(x)).join(' , ')} s</b>`)] : [T('السرعة لا تساوي صفرًا في أي لحظة بعد البداية، فالجسم لا يتوقف.', 'The velocity is never zero after the start, so the body does not stop.')]]);
        };
        const put = (t, all) => { MV.t = t; G.over(); rd(); if (all) st(); const i = $('[data-k="t"]'); i.value = Math.round(t / end * 1000); };
        G = chart($('[data-ch]'), {
            r: [0, 3, -1, 1], k: 0.62, label: T('الموضع والسرعة والتعجيل مع الزمن', 'Position, velocity and acceleration against time'), ax: ['<tspan class="it">t</tspan>', ''],
            base: G => [[a, 'c2'], [v, 'c1'], [f, 'c0']].map(([h, c]) => `<path class="mg-c ${c}" d="${curve(x => (x < 0 ? NaN : h(x)), G.r, G.w, G.h).d}"/>`).join(''),
            over: G => `<path class="mt-iv" d="M${f1(G.X(MV.a))} 0V${G.h}H${f1(G.X(MV.b))}V0Z"/><path class="mg-r" d="M${f1(G.X(MV.t))} 0V${G.h}"/>` + [[a, 'c2'], [v, 'c1'], [f, 'c0']].map(([h, c]) => (isFinite(h(MV.t)) ? G.dot(MV.t, h(MV.t), 'mg-p ' + c, 5) : '')).join(''),
            read: (x, y, first, px) => { cancelAnimationFrame(raf); const s = STEP(end, G.w / 48) / 2, n = Math.round(x / s) * s; put(clamp(Math.abs(G.X(n) - px) < 5 ? n : +x.toPrecision(3), 0, end), true); }
        });
        const all = () => { G.set(calc()); put(Math.min(MV.t, end), true); };
        const m = bindMath(ctl, { s: { let: ['t'], set: (x, s) => { e = x; MV.s = s; mark(b, () => false); all(); } } });
        bindSliders(ctl, (k, x) => { cancelAnimationFrame(raf); put(+(end * x / 1000).toPrecision(3), true); }, () => {});
        bindFields(ctl, (k, x) => { MV[k] = x; mark(b, () => false); all(); }, (k, x) => x >= 0 && x <= 1000 && (k === 'a' ? x < MV.b : x > MV.a));
        $('[data-go]').addEventListener('click', () => {
            cancelAnimationFrame(raf);
            if (!K.motionOn()) { put(end, true); return; }
            const t0 = performance.now(), T0 = clamp(end, 2.5, 6) * 1000;
            const go = t => { if (!b.isConnected) return; const p = clamp((t - t0) / T0, 0, 1); put(end * p, p === 1); if (p < 1) raf = requestAnimationFrame(go); };
            raf = requestAnimationFrame(go);
        });
        const load = id => { const p = MVP.find(q => q[0] === id); cancelAnimationFrame(raf); [MV.s, MV.t, MV.a, MV.b] = [p[2], p[3], p[4], p[5]]; e = m.put('s', nice1(MV.s)); ['a', 'b'].forEach(k => { const i = $(`[data-n="${k}"]`), u = $(`[data-u="${k}"]`); i.value = MV[k]; if (u) u.value = '1'; i.classList.remove('bad'); }); all(); mark(b, q => q === id); };
        bindPre(b, load);
        quizBox($('[data-quiz]'), TN.qm, moveQuiz);
        e = parse(MV.s, ['t']); if (e.err) { MV.s = '2t^2+5t-3'; e = parse(MV.s, ['t']); }
        all(); mark(b, q => MVP.find(z => z[0] === q)[2] === MV.s);
        onWide($('[data-tr]'), rd);
    }
    function moveQuiz() {
        const t = 't', V1 = V(t), A = pick([1, 2, 3]), B = pick([-6, -4, -2, 2, 3, 5]), C1 = pick([0, 1, -3, 4]), t0 = pick([1, 2, 3]), cub = rnd(2), n = cub ? 3 : 2, e = add(mul(N(A), pow(V1, n)), mul(N(B), V1), N(C1)), k = rnd(3), show = x => inV(t, () => H(tidy(x))), u = x => ltr(x);
        const s = x => A * x ** n + B * x + C1, v = x => n * A * x ** (n - 1) + B, a = x => n * (n - 1) * A * x ** (n - 2), q = (h, r, oth, unit, why) => Object.assign(mix(`${mn(r)} ${unit}`, near4(r, oth).map(x => `${mn(+x.toPrecision(5))} ${unit}`)), { h: `<p class="q">${h}</p>${ME(`<i>s</i> = ${show(e)}`, 'mt-big')}`, why });
        if (k === 0) return q(T(`جسم يتحرك بحسب المعادلة الآتية. ما سرعته عند ${u(`t = ${t0} s`)}؟`, `A body moves as given below. What is its velocity at t = ${t0} s?`), v(t0), [s(t0), a(t0), v(t0) - B], 'm/s', T('نشتق الموضع مرة واحدة ثم نعوّض:', 'Differentiate the position once, then substitute:') + ME(`<i>v</i> = ${show(inV(t, () => D(e, { t: U })))} &nbsp;⇒&nbsp; <i>v</i>(${t0}) = <b>${mn(v(t0))}</b>`));
        if (k === 1) return q(T(`جسم يتحرك بحسب المعادلة الآتية. ما تعجيله عند ${u(`t = ${t0} s`)}؟`, `A body moves as given below. What is its acceleration at t = ${t0} s?`), a(t0), [v(t0), a(t0) / 2, a(t0) + B], 'm/s²', T('نشتق الموضع مرتين ثم نعوّض:', 'Differentiate the position twice, then substitute:') + ME(`<i>a</i> = ${show(inV(t, () => D(D(e, { t: U }), { t: U })))} &nbsp;⇒&nbsp; <i>a</i>(${t0}) = <b>${mn(a(t0))}</b>`));
        const r = (s(2) - s(0)) / 2; return q(T(`جسم يتحرك بحسب المعادلة الآتية. ما سرعته المتوسطة بين ${u('t = 0')} و ${u('t = 2 s')}؟`, 'A body moves as given below. What is its average velocity between t = 0 and t = 2 s?'), r, [v(2), s(2), v(1), s(2) - s(0)], 'm/s', T('نقسم التغير في الموضع على الزمن:', 'Divide the change in position by the time:') + ME(`${FRAC(`${mn(s(2))}${s(0) < 0 ? ' + ' : ' − '}${Math.abs(s(0))}`, '2 − 0')} = <b>${mn(r)}</b>`));
    }

    // ===================================================================== دائرة الوحدة: الزاوية ونسبها
    const UC = { a: 30, u: 'd', q: {}, r: { f: 'tan', s: '7/24', n: 0 }, rq: {}, g: 1, i: 3, t: 50, b: 20, iq: {}, e: { id: 'l2', f: 'cos', a: 2, b: 1, c: -1 }, eq: {} };
    S.unx = 'c';
    const RAD = Math.PI / 180, SPEC = [0, 30, 45, 60, 90, 120, 135, 150, 180, 210, 225, 240, 270, 300, 315, 330], QN = [T('الأول', 'first'), T('الثاني', 'second'), T('الثالث', 'third'), T('الرابع', 'fourth')], TT = '<i>θ</i>', BB = '<i>β</i>';
    const dgr = v => mn(K.num6(+v.toFixed(2))) + '°', rdH = d => { const f = asFrac(d / 180, 180); return f ? H(sMul([f, PI])) : sig(d * RAD, 4); };
    const in360 = d => ((d % 360) + 360) % 360, quad = d => (in360(d) % 90 === 0 ? 0 : Math.floor(in360(d) / 90) + 1), refA = d => { const r = in360(d); return r > 270 ? 360 - r : r > 180 ? r - 180 : r > 90 ? 180 - r : r; };
    const six = d => { const z = x => (Math.abs(x) < 1e-12 ? 0 : x), s = z(Math.sin(d * RAD)), c = z(Math.cos(d * RAD)), v = (a, b) => (b ? a / b : NaN); return { sin: s, cos: c, tan: v(s, c), cot: v(c, s), sec: v(1, c), csc: v(1, s) }; };
    const UND = T('غير معرّفة', 'undefined'), tv = v => (isNaN(v) ? UND : val(v, 4)), T6 = ['sin', 'cos', 'tan', 'cot', 'sec', 'csc'];
    const each = (root, fn) => { let r = 0; return () => { if (!r) r = requestAnimationFrame(() => { r = 0; if (root.isConnected) fn(); }); }; };   // الشغل الثقيل مرة وحدة بكل إطار
    const msl = (k, html, plain, ...a) => slider(k, html, ...a).replace(/aria-label="[^"]*"/, `aria-label="${esc(plain)}"`);   // منزلق عنوانه رموز رياضية
    // رسم الدائرة: مقاسها ومركزها ونصف قطرها
    const UW = 372, UH = 326, UX = 168, UY = 163, UR = 112, uX = (d, r) => UX + (r || UR) * Math.cos(d * RAD), uY = (d, r) => UY - (r || UR) * Math.sin(d * RAD), uP = (d, r) => f1(uX(d, r)) + ' ' + f1(uY(d, r));
    const uArc = (d, r) => (d >= 359.99 ? `M${uP(0, r)}A${r} ${r} 0 1 0 ${uP(180, r)}A${r} ${r} 0 1 0 ${uP(0, r)}` : `M${uP(0, r)}A${r} ${r} 0 ${d > 180 ? 1 : 0} 0 ${uP(d, r)}`);
    const uAxes = `<path class="mg-a" d="M${UX - UR - 42} ${UY}H${UX + UR + 46}M${UX} ${UY - UR - 40}V${UY + UR + 40}"/>`;
    const uR = (d, on) => UR + (on.includes(d) ? 27 : 17), uBase = on => uAxes + `<circle class="uc-c" cx="${UX}" cy="${UY}" r="${UR}"/><g class="mg-t">` + SPEC.map(d => `<circle class="uc-k" cx="${f1(uX(d))}" cy="${f1(uY(d))}" r="2.6"/><text${on.includes(d) ? ' class="on"' : ''} x="${f1(d === 30 || d === 330 ? UX + UR + 20 : uX(d, uR(d, on)))}" y="${f1(uY(d, uR(d, on)) + 3.8)}">${d}°</text>`).join('') + '</g>';
    const uSvg = (inner, label, y0, h) => `<svg class="lsv uc" viewBox="0 ${y0 || 0} ${UW} ${h || UH}" role="img" aria-label="${esc(label)}">${inner}</svg>`;
    const uL = (x, y, s, c, a) => `<text class="uc-l ${c}" x="${f1(x)}" y="${f1(y)}" text-anchor="${a || 'middle'}">${s}</text>`, FT = f => `${f} <tspan class="it">θ</tspan>`;

    function unitTab(b) {
        b.innerHTML = `<div class="card lab-bench"><div data-uc></div><p class="faint uc-n">${T('اسحب النقطة، أو اضغط على أي زاوية حول الدائرة.', 'Drag the point, or tap any angle around the circle.')}</p><div data-rd></div></div>` +
            card('', `<div class="uc-f">${nfield('a', `${TT} =`, '', T('الزاوية', 'Angle'))}${segBtns('mini', [['d', '°'], ['r', 'rad']], UC.u, true)}</div>${slider('a', T('الزاوية', 'Angle'), 0, 360, 1, 0)}`, { cls: 'lab-ctl' }) +
            card(SOLVE(), '<div data-st></div>', { side: 1, cls: 'lab-res' }) + card(T('جدول الزوايا الخاصة', 'Table of special angles'), '<div data-tb></div>') + card(TEST(), '<div data-quiz></div>', { pic: 'unit' }) +
            idea(T('نصف قطر الدائرة واحد، لذلك إحداثيا النقطة هما cos θ أفقيًا و sin θ عموديًا. وطول القطعة على المماس عند x = 1 يساوي tan θ. ومن موقع النقطة نعرف إشارة كل نسبة.', 'The radius is one, so the coordinates of the point are cos θ across and sin θ up. The length cut on the tangent line at x = 1 is tan θ. The position of the point gives the sign of every ratio.'));
        const $ = q => b.querySelector(q), box = $('[data-uc]'), ctl = $('.lab-ctl');
        const pic = () => {
            const a = UC.a, d = in360(a), px = uX(d), py = uY(d), v = six(d), q = quad(d), up = py < UY, rt = px > UX, th = Math.abs(py - UY), wx = Math.abs(px - UX), ty = clamp(UY - UR * (isNaN(v.tan) ? 0 : v.tan), 6, UH - 6), tl = Math.abs(ty - UY), D = a === 360 ? 360 : d;
            const sec4 = q ? `<path class="uc-q" d="M${UX} ${UY}L${uP((q - 1) * 90)}A${UR} ${UR} 0 0 0 ${uP(q * 90)}Z"/>` : '', inn = wx > UR * 0.72;
            return uSvg(sec4 + uBase([d]) + `<path class="uc-t" d="M${UX + UR} 6V${UH - 6}"/>` +
                (isNaN(v.tan) || !v.tan ? '' : `<path class="uc-x" d="M${UX} ${UY}L${UX + UR} ${f1(clamp(UY - UR * v.tan, -900, 1200))}"/><path class="uc-s c2" d="M${UX + UR} ${UY}V${f1(ty)}"/>`) + (D ? `<path class="uc-a" d="${uArc(D, 25)}"/>` : '') +
                (v.cos ? `<path class="uc-s c1" d="M${UX} ${UY}H${f1(px)}"/>` : '') + (v.sin ? `<path class="uc-s c0" d="M${f1(px)} ${UY}V${f1(py)}"/>` : '') + `<path class="uc-r" d="M${UX} ${UY}L${f1(px)} ${f1(py)}"/>` +
                (wx > 44 ? uL((UX + px) / 2, up ? UY + 16 : UY - 8, FT('cos'), 'c1') : '') + (th > 25 ? uL(px + (inn ? (rt ? -7 : 7) : rt ? 8 : -8), inn ? UY + (up ? -7 : 16) : (UY + py) / 2 + 4, FT('sin'), 'c0', inn === rt ? 'end' : 'start') : '') +
                (tl > 20 ? uL(UX + UR + 9, UY + (v.tan > 0 ? -25 : 34), FT('tan'), 'c2', 'start') : '') +
                `<circle class="mg-p c3" cx="${f1(px)}" cy="${f1(py)}" r="8"/><circle class="uc-h" cx="${f1(px)}" cy="${f1(py)}" r="27"/>`, T(`الزاوية ${dgr(a)} على دائرة الوحدة`, `Angle ${dgr(a)} on the unit circle`));
        };
        const rd = () => { const a = UC.a, v = six(a); $('[data-rd]').innerHTML = `<div class="lt-rd mt-rd">${[[dgr(a), TT, ''], [rdH(a), 'rad', '']].concat(T6.map((f, i) => [tv(v[f]), `${f} ${TT}`, i < 3 ? CLR[i] : 'n'])).map(([x, t, c]) => `<div><b class="${x === UND ? 'mt-un ' : 'ltr mx '}${c}">${x}</b><span class="ltr mx">${t}</span></div>`).join('')}</div>`; };
        const st = () => {
            const a = UC.a, d = in360(a), q = quad(d), r = refA(d), v = six(d), n = Math.floor(a / 360), L = [], s = f => (v[f] < 0 ? '−' : ''), sw = x => (x > 0 ? T('موجب', '+') : T('سالب', '−')), spec = SPEC.includes(d), arg = dgr(d);
            L.push([T('نحوّل الزاوية إلى الراديان بالضرب في π/180:', 'Convert to radians by multiplying by π/180:'), Qe(`${TT} = ${dgr(a)} · ${FRAC('π', '180°')} = <b>${rdH(a)}${a ? ' rad' : ''}</b>`)]);
            if (a < 0 || a > 360) L.push([T('نجمع أو نطرح دورات كاملة حتى تصبح الزاوية بين 0° و 360°، ولا تتغير قيم النسب:', 'Add or subtract full turns until the angle lies between 0° and 360°. The ratios do not change:'), Qe(`${dgr(a)} ${n > 0 ? '−' : '+'} ${Math.abs(n)} · 360° = <b>${arg}</b>`)]);
            if (!q) L.push([T('تقع النقطة على أحد المحورين، فنقرأ إحداثييها مباشرة:', 'The point lies on an axis, so read its coordinates directly:'), [Qe(`(<i>x</i> , <i>y</i>) = (${val(v.cos)} , ${val(v.sin)})`), Qe(`cos ${arg} = <b>${val(v.cos)}</b> ,&nbsp; sin ${arg} = <b>${val(v.sin)}</b>`), Qe(isNaN(v.tan) ? `tan ${arg} = ${FRAC(val(v.sin), '0')}` : `tan ${arg} = ${FRAC(val(v.sin), val(v.cos))} = <b>0</b>`)], isNaN(v.tan) ? T('القسمة على صفر غير معرّفة، وتُكتب ∞ في جدول المحاضرة.', 'Division by zero is undefined. The lecture table writes it as ∞.') : '']);
            else {
                L.push([T(`تقع الزاوية في الربع ${QN[q - 1]}، ومنه نعرف الإشارات:`, `The angle is in the ${QN[q - 1]} quadrant, which gives the signs:`), { h: `<div class="uc-sg">${['sin', 'cos', 'tan'].map((f, i) => `<span><b class="ltr ${CLR[i]}">${f}</b> ${sw(v[f])}</span>`).join('')}</div>` }]);
                if (q > 1) L.push([T('الزاوية المرجعية هي الزاوية الحادة مع محور x:', 'The reference angle is the acute angle with the x-axis:'), Qe(`${TT}′ = ${q === 2 ? `180° − ${arg}` : q === 3 ? `${arg} − 180°` : `360° − ${arg}`} = <b>${dgr(r)}</b>`)]);
                L.push([spec ? (q > 1 ? T('نأخذ قيم الزاوية المرجعية من جدول الزوايا الخاصة ونضع إشارات الربع:', 'Take the values of the reference angle from the table and apply the signs:') : T('نقرأ القيم من جدول الزوايا الخاصة:', 'Read the values from the table of special angles:')) : q > 1 ? T('نحسب نسب الزاوية المرجعية بالحاسبة ونضع إشارات الربع:', 'Find the ratios of the reference angle with a calculator and apply the signs:') : T('نحسب النسب بالحاسبة:', 'Find the ratios with a calculator:'), ['sin', 'cos', 'tan'].map(f => Qe(`${f} ${arg}${q > 1 ? ` = ${s(f)}${f} ${dgr(r)}` : ''} = <b>${val(v[f], 4)}</b>`))]);
            }
            L.push([T('والنسب الثلاث الباقية مقلوبات هذه النسب:', 'The other three ratios are the reciprocals:'), [['csc', 'sin'], ['sec', 'cos'], ['cot', 'tan']].map(([f, g]) => Qe(`${f} ${arg} = ${f === 'cot' && isNaN(v.tan) ? FRAC('cos ' + arg, 'sin ' + arg) : FRAC('1', g + ' ' + arg)} = <b>${isNaN(v[f]) ? '∞' : val(v[f], 4)}</b>`)), T6.slice(3).some(f => isNaN(v[f])) ? T('الرمز ∞ هنا يعني أن النسبة غير معرّفة لأن المقام صفر.', 'Here ∞ means the ratio is undefined because the denominator is zero.') : '']);
            setSt($('[data-st]'), L);
        };
        const tb = () => { const L = [0, 30, 45, 60, 90, 180], on = d => (d === in360(UC.a) ? ' class="on"' : ''); $('[data-tb]').innerHTML = `<table class="lab-tbl uc-tb mx" dir="ltr"><tr><th>${TT}</th>${L.map(d => `<th${on(d)}>${rdH(d)}</th>`).join('')}</tr>${['sin', 'cos', 'tan'].map((f, i) => `<tr><th class="${CLR[i]}">${f}</th>${L.map(d => `<td${on(d)}>${isNaN(six(d)[f]) ? '∞' : val(six(d)[f])}</td>`).join('')}</tr>`).join('')}</table><p class="faint mt-n">${T('القيمة الصحيحة لـ ' + ltr('tan') + ' عند ' + M('π/6') + ' هي ' + M('1/√3') + '، وقد طُبعت في جدول المحاضرة ' + M('1/√2') + '.', 'The correct value of tan at π/6 is 1/√3. The lecture table has it printed as 1/√2.')}</p>`; };
        const inpT = () => (UC.u === 'd' ? mn(K.num6(+UC.a.toFixed(4))) : asFrac(UC.a / 180, 24) ? piTxt(UC.a * RAD) : mn(K.num6(+(UC.a * RAD).toFixed(4))));
        const late = each(b, () => { st(); tb(); });
        const draw = () => { box.innerHTML = pic(); rd(); out(b, 'a', dgr(UC.a)); $('[data-k="a"]').value = clamp(UC.a, 0, 360); putNum(ctl, 'a', inpT()); late(); };
        const put = a => { if (a !== UC.a) { UC.a = a; draw(); } };
        const at = (e, tol) => { const m = box.querySelector('svg').getScreenCTM(), d = in360(Math.atan2(UY - (e.clientY - m.f) / m.d, (e.clientX - m.e) / m.a - UX) / RAD), s = SPEC.concat(360).find(k => Math.abs(k - d) <= (tol || 3)); return s != null ? s % 360 : Math.round(d); };
        dragBox(box, e => { const h = e.target.closest('.uc-h'); return h || (e.pointerType === 'mouse' && e.target.closest('svg')) ? { move: ev => put(at(ev)), end(ev, moved) { if (!moved && !h) put(at(ev, 6)); } } : null; });   // الماوس ممسوك من dragBox، فضغطته تنحسب هنا
        box.addEventListener('click', e => { if (e.target.closest('svg') && !e.target.closest('.uc-h')) put(at(e, 6)); });
        bindSliders(ctl, (k, v) => { UC.a = v; }, draw);
        bindNum(ctl, (k, v) => { let a = UC.u === 'd' ? v : v / RAD; const s = Math.round(a * 4) / 4; if (Math.abs(a - s) < 0.02) a = s; UC.a = +a.toFixed(6); draw(); }, (k, v) => isFinite(v) && Math.abs(UC.u === 'd' ? v : v / RAD) <= 7200);
        bindSeg($('.uc-f .seg'), v => { UC.u = v; putNum(ctl, 'a', inpT()); });
        quizBox($('[data-quiz]'), UC.q, unitQuiz);
        draw(); st(); tb();
    }
    function unitQuiz() {
        const k = rnd(3), Mv = v => M(val(v));
        if (k === 0) {
            const f = pick(['sin', 'cos', 'tan']), d = pick(SPEC.filter(x => x && !(f === 'tan' && x % 180 === 90))), v = six(d)[f], q = quad(d), r = refA(d), pool = [-v, six(d)[f === 'sin' ? 'cos' : 'sin'], f === 'tan' ? 1 / v : six(d).tan, 0.5, Math.sqrt(3) / 2, Math.SQRT1_2, -0.5, 1, 0, -1, Math.sqrt(3)].filter(x => isFinite(x) && Math.abs(x - v) > 1e-9);
            return Object.assign(mix(Mv(v), pool.map(x => Mv(x))), { h: `<p class="q">${T('ما قيمة النسبة الآتية؟', 'What is the value of this ratio?')}</p>${ME(`${f} ${UC.u === 'r' ? rdH(d) : dgr(d)}`, 'mt-big')}`, why: !q ? T('الزاوية على أحد المحورين، فنقرأ القيمة من إحداثيي النقطة:', 'The angle lies on an axis, so read the value from the coordinates of the point:') + ME(`(cos ${dgr(d)} , sin ${dgr(d)}) = (${val(six(d).cos)} , ${val(six(d).sin)})`) : T(`الزاوية في الربع ${QN[q - 1]}، وزاويتها المرجعية ${dgr(r)}:`, `The angle is in the ${QN[q - 1]} quadrant and its reference angle is ${dgr(r)}:`) + ME(`${f} ${dgr(d)} = ${v < 0 ? '−' : ''}${f} ${dgr(r)} = <b>${val(v)}</b>`) });
        }
        if (k === 1) {
            const d = pick(SPEC.filter(x => x)), to = rnd(2), near = SPEC.filter(x => x && x !== d).sort((p, q) => Math.abs(p - d) - Math.abs(q - d));
            return to ? Object.assign(mix(M(rdH(d)), near.map(x => M(rdH(x)))), { h: `<p class="q">${T('كم تساوي هذه الزاوية بالراديان؟', 'What is this angle in radians?')}</p>${ME(dgr(d), 'mt-big')}`, why: ME(`${dgr(d)} · ${FRAC('π', '180°')} = <b>${rdH(d)}</b>`) }) : Object.assign(mix(dgr(d), near.map(dgr)), { h: `<p class="q">${T('كم تساوي هذه الزاوية بالدرجات؟', 'What is this angle in degrees?')}</p>${ME(`${rdH(d)} rad`, 'mt-big')}`, why: ME(`${rdH(d)} · ${FRAC('180°', 'π')} = <b>${dgr(d)}</b>`) });
        }
        const q = rnd(4), v = six(q * 90 + 40), [f, g] = pick([['sin', 'cos'], ['sin', 'tan'], ['cos', 'tan']]), w = x => (x > 0 ? T('موجبًا', 'positive') : T('سالبًا', 'negative'));
        return Object.assign(mix(QN[q], QN.filter((_, i) => i !== q)), { h: `<p class="q">${T(`إذا كان ${ltr(`${f} θ`)} ${w(v[f])} و ${ltr(`${g} θ`)} ${w(v[g])}، ففي أي ربع تقع الزاوية؟`, `If ${f} θ is ${w(v[f])} and ${g} θ is ${w(v[g])}, which quadrant is the angle in?`)}</p>`, why: T('في الربع الأول كل النسب موجبة، وفي الثاني sin فقط، وفي الثالث tan فقط، وفي الرابع cos فقط.', 'All ratios are positive in the first quadrant, only sin in the second, only tan in the third and only cos in the fourth.') });
    }

    // ===================================================================== من نسبة واحدة: المثلث وباقي النسب
    const RF = { sin: 'yr', cos: 'xr', tan: 'yx', cot: 'xy', sec: 'rx', csc: 'ry' }, SG = { y: [1, 1, -1, -1], x: [1, -1, -1, 1], r: [1, 1, 1, 1] }, RNM = { x: T('المجاور', 'adjacent'), y: T('المقابل', 'opposite'), r: T('الوتر', 'hypotenuse') };
    const sg4 = (f, n) => SG[RF[f][0]][n] * SG[RF[f][1]][n], okR = (f, v) => isFinite(v) && v !== 0 && (f === 'tan' || f === 'cot' ? Math.abs(v) <= 1000 && Math.abs(v) >= 1e-3 : f === 'sin' || f === 'cos' ? Math.abs(v) < 1 : Math.abs(v) > 1 && Math.abs(v) <= 1000);
    function sides(f, v, n) {   // أضلاع المثلث من نسبة واحدة ورقم الربع (0–3)
        const a = Math.abs(v), q = asFrac(a, 400), w = q ? null : asFrac(a * a, 400), s = q ? [q.p, q.q] : w ? [Math.sqrt(w.p), Math.sqrt(w.q)] : [a, 1], o = { [RF[f][0]]: s[0], [RF[f][1]]: s[1] }, miss = 'xyr'.split('').find(k => o[k] == null);
        o[miss] = miss === 'r' ? Math.hypot(o.x, o.y) : Math.sqrt(o.r ** 2 - o[miss === 'x' ? 'y' : 'x'] ** 2);
        return { x: o.x * SG.x[n], y: o.y * SG.y[n], r: o.r, miss };
    }
    const sideT = v => { const a = Math.abs(v), s = v < 0 ? '−' : ''; if (Math.abs(a - Math.round(a)) < 1e-9) return s + Math.round(a); const q = Math.round(a * a); if (Math.abs(a * a - q) < 1e-8 && q < 1e5) { for (let k = Math.floor(Math.sqrt(q)); k > 1; k--) if (q % (k * k) === 0) return `${s}${k}√${q / (k * k)}`; return `${s}√${q}`; } return sig(v, 4); };   // طول ضلع كنص
    const ratio6 = s => ({ sin: s.y / s.r, cos: s.x / s.r, tan: s.y / s.x, cot: s.x / s.y, sec: s.r / s.x, csc: s.r / s.y });
    const RP = [['l', '7/24', 'tan', 0, T('مثال المحاضرة', 'Lecture example')], ['a', '3/5', 'sin', 1, ''], ['b', '−5/13', 'cos', 2, ''], ['c', '−2', 'sec', 1, ''], ['d', '√3', 'cot', 0, '']];
    function ratioTab(b) {
        const R = UC.r, val1 = () => numExpr(R.s).v;
        b.innerHTML = `<div class="card lab-bench"><div data-uc></div><div data-rd></div></div>` + card('', `<div class="lab-lbl">${T('النسبة المعلومة', 'Known ratio')}</div><div data-f></div><div data-n></div><div class="mt-pv err" data-er></div><div class="lab-lbl">${T('ربع الزاوية', 'Quadrant of the angle')}</div><div data-qd></div>${preChips(RP.map(p => [p[0], p[4] || M(`${p[2]} ${TT} = ${p[1]}`)]))}`, { cls: 'lab-ctl' }) +
            card(SOLVE(), '<div data-st></div>', { side: 1, cls: 'lab-res' }) + card(TEST(), '<div data-quiz></div>', { pic: 'unit' }) +
            idea(T('كل نسبة هي قسمة ضلعين من مثلث قائم. إذا عرفنا نسبة واحدة عرفنا ضلعين، ونجد الثالث بنظرية فيثاغورس، ثم نكتب باقي النسب. والربع يحدد إشارة كل ضلع.', 'Each ratio is one side of a right triangle divided by another. One ratio gives two sides, the Pythagorean theorem gives the third, and the rest follow. The quadrant sets the sign of each side.'));
        const $ = q => b.querySelector(q), ctl = $('.lab-ctl');
        const seg = () => { $('[data-f]').innerHTML = segBtns('mini uc-6', T6.map(f => [f, f]), R.f, true); bindSeg($('[data-f] .seg'), f => { R.f = f; if (!okR(f, val1())) R.s = f === 'sec' || f === 'csc' ? '2' : f === 'sin' || f === 'cos' ? '3/5' : '1'; num1(); all(); }); };
        const num1 = () => { $('[data-n]').innerHTML = nfield('v', `${R.f} ${TT} =`, nice1(R.s), T('قيمة النسبة', 'Value of the ratio')); };
        const qd = v => { const L = [0, 1, 2, 3].filter(n => sg4(R.f, n) === Math.sign(v)); if (!L.includes(R.n)) R.n = L[0]; $('[data-qd]').innerHTML = segBtns('mini', L.map(n => [n, QN[n]]), R.n); bindSeg($('[data-qd] .seg'), n => { R.n = +n; draw(); }); };
        const draw = () => {
            const v = val1(), s = sides(R.f, v, R.n), k = (UR + 8) / s.r, px = UX + s.x * k, py = UY - s.y * k, A = Math.atan2(Math.abs(s.y), Math.abs(s.x)) / RAD, D = [A, 180 - A, 180 + A, 360 - A][R.n], sx = Math.sign(s.x), sy = Math.sign(s.y), six6 = ratio6(s), mark = Math.min(10, Math.abs(px - UX) * 0.4, Math.abs(py - UY) * 0.4), a0 = Math.atan2(Math.abs(s.y), Math.abs(s.x));
            $('[data-uc]').innerHTML = uSvg(uAxes + `<path class="uc-tr" d="M${UX} ${UY}H${f1(px)}V${f1(py)}Z"/><path class="uc-m" d="M${f1(px - sx * mark)} ${UY}v${f1(-sy * mark)}h${f1(sx * mark)}"/><path class="uc-a" d="${uArc(D, 25)}"/><path class="uc-s c1" d="M${UX} ${UY}H${f1(px)}"/><path class="uc-s c0" d="M${f1(px)} ${UY}V${f1(py)}"/><path class="uc-s c3" d="M${UX} ${UY}L${f1(px)} ${f1(py)}"/>` +
                uL((UX + px) / 2, UY + (sy > 0 ? 18 : -9), `<tspan class="it">x</tspan> = ${sideT(s.x)}`, 'c1') + uL(px + sx * 9, (UY + py) / 2 + 4, `<tspan class="it">y</tspan> = ${sideT(s.y)}`, 'c0', sx > 0 ? 'start' : 'end') + uL((UX + px) / 2 - sx * Math.sin(a0) * 15, (UY + py) / 2 - sy * Math.cos(a0) * 15 + 4, `<tspan class="it">r</tspan> = ${sideT(s.r)}`, 'c3', Math.sin(a0) < 0.35 ? 'middle' : sx > 0 ? 'end' : 'start') + `<circle class="mg-p c3" cx="${f1(px)}" cy="${f1(py)}" r="6"/>`, T('المثلث القائم للنسبة المعلومة', 'Right triangle for the known ratio'), sy > 0 ? 0 : UY - 50, UY + 50);
            $('[data-rd]').innerHTML = `<div class="lt-rd mt-rd uc-3">${T6.map((f, i) => `<div${f === R.f ? ' class="on"' : ''}><b class="ltr mx ${i < 3 ? CLR[i] : 'n'}">${val(six6[f], 4)}</b><span class="ltr mx">${f} ${TT}</span></div>`).join('')}</div>`;
            const [p, q] = RF[R.f], I0 = x => `<i>${x}</i>`, S0 = x => val(s[x]), g = s.miss, sq = x => (s[x] < 0 ? `(${val(s[x])})` : val(s[x])) + '<sup>2</sup>', in2 = g === 'r' ? s.x ** 2 + s.y ** 2 : s.r ** 2 - s[g === 'x' ? 'y' : 'x'] ** 2, sn = g !== 'r' && s[g] < 0 ? '−' : '';
            setSt($('[data-st]'), [
                [T(`هذه النسبة هي ${RNM[p]} على ${RNM[q]}. نأخذ الضلعين منها، وإشارتاهما من الربع ${QN[R.n]}:`, `This ratio is the ${RNM[p]} over the ${RNM[q]}. Take the two sides from it, with signs from the ${QN[R.n]} quadrant:`), [Qe(`${R.f} ${TT} = ${FRAC(I0(p), I0(q))} = ${H(numExpr(R.s).e)}`), Qe(`${I0(p)} = <b>${S0(p)}</b> ,&nbsp; ${I0(q)} = <b>${S0(q)}</b>`)]],
                [T('نجد الضلع الثالث بنظرية فيثاغورس، والوتر موجب دائمًا:', 'Find the third side with the Pythagorean theorem. The hypotenuse is always positive:'), [Qe(`<i>r</i><sup>2</sup> = <i>x</i><sup>2</sup> + <i>y</i><sup>2</sup>`), Qe(g === 'r' ? `<i>r</i> = ${ROOT(`${sq('x')} + ${sq('y')}`)} = ${ROOT(val(in2))} = <b>${val(s.r)}</b>` : `${I0(g)} = ${sn}${ROOT(`${sq('r')} − ${sq(g === 'x' ? 'y' : 'x')}`)} = ${sn}${ROOT(val(in2))} = <b>${S0(g)}</b>`)]],
                [T('نكتب باقي النسب من تعريفاتها:', 'Write the other ratios from their definitions:'), { h: `<div class="mt-g2">${T6.filter(f => f !== R.f).map(f => ME(`${f} ${TT} = ${FRAC(I0(RF[f][0]), I0(RF[f][1]))} = <b>${val(six6[f], 4)}</b>`)).join('')}</div>` }],
                [R.n ? T('الزاوية الحادة مع محور x، ومنها زاوية الربع:', 'The acute angle with the x-axis, then the angle in its quadrant:') : T('الزاوية نفسها:', 'The angle itself:'), [Qe(`${R.n ? `${TT}′` : TT} = tan<sup>−1</sup><span class="mp">${FRAC(val(Math.abs(s.y)), val(Math.abs(s.x)))}</span> = <b>${dgr(A)}</b>`)].concat(R.n ? [Qe(`${TT} = ${['', `180° − ${dgr(A)}`, `180° + ${dgr(A)}`, `360° − ${dgr(A)}`][R.n]} = <b>${dgr(D)}</b>`)] : [])]]);
        };
        const say = f => { $('[data-er]').innerHTML = f === 'sin' || f === 'cos' ? T(`قيمة ${ltr(f)} بين ‎−1 و ‎1، ولا تساوي صفرًا هنا.`, `${f} lies between −1 and 1, and is not zero here.`) : f === 'sec' || f === 'csc' ? T(`قيمة ${ltr(f)} أكبر من ‎1 أو أصغر من ‎−1.`, `${f} is greater than 1 or less than −1.`) : T('اكتب رقمًا أو كسرًا لا يساوي صفرًا.', 'Type a number or fraction other than zero.'); };
        const all = () => { $('[data-er]').innerHTML = ''; qd(val1()); draw(); mark(b, id => { const p = RP.find(z => z[0] === id); return p[1].replace('−', '-') === R.s.replace('−', '-') && p[2] === R.f && p[3] === R.n; }); };
        ctl.addEventListener('input', e => { if (!e.target.matches('[data-e]')) return; const r = numExpr(e.target.value), good = !r.err && okR(R.f, r.v); e.target.classList.toggle('bad', !good); if (good) { R.s = e.target.value; all(); } else say(R.f); });
        ctl.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-e]')) e.target.blur(); });
        bindPre(b, id => { const p = RP.find(z => z[0] === id); [R.s, R.f, R.n] = [p[1], p[2], p[3]]; seg(); num1(); all(); });
        quizBox($('[data-quiz]'), UC.rq, ratioQuiz);
        seg(); num1(); all();
    }
    function ratioQuiz() {
        const [a, c, r] = pick([[3, 4, 5], [4, 3, 5], [5, 12, 13], [12, 5, 13], [8, 15, 17], [7, 24, 25]]), n = rnd(4), s = { x: c * SG.x[n], y: a * SG.y[n], r }, v = ratio6(s), [f, g] = pick([['sin', 'cos'], ['cos', 'sin'], ['sin', 'tan'], ['cos', 'tan'], ['tan', 'sin'], ['tan', 'cos'], ['tan', 'sec'], ['sin', 'sec']]), h = x => M(val(x));
        return Object.assign(mix(h(v[g]), [-v[g], 1 / v[g], v[f], -v[f], v.tan, v.sin, v.cos, 1 / v[f]].filter(x => x !== v[g]).map(h)), { h: `<p class="q">${T(`الزاوية θ في الربع ${QN[n]}. ما قيمة ${ltr(`${g} θ`)}؟`, `The angle θ is in the ${QN[n]} quadrant. What is ${g} θ?`)}</p>${ME(`${f} ${TT} = ${val(v[f])}`, 'mt-big')}`,
            why: ME(`<i>x</i> = ${mn(s.x)} ,&nbsp; <i>y</i> = ${mn(s.y)} ,&nbsp; <i>r</i> = ${r}`) + ME(`${g} ${TT} = ${FRAC(`<i>${RF[g][0]}</i>`, `<i>${RF[g][1]}</i>`)} = <b>${val(v[g])}</b>`) });
    }

    // ===================================================================== المتطابقات: كل طرف ينرسم وينحسب
    const IDS = [   // [رقمها بالمحاضرة، المجموعة، الأيسر، الأيمن]
        [1, 0, 'sin(t)^2+cos(t)^2', '1'], [2, 0, '1+tan(t)^2', 'sec(t)^2'], [2, 0, '1+cot(t)^2', 'csc(t)^2'],
        [3, 1, 'sin(t+b)', 'sin(t)cos(b)+cos(t)sin(b)'], [3, 1, 'sin(t-b)', 'sin(t)cos(b)-cos(t)sin(b)'], [4, 1, 'cos(t+b)', 'cos(t)cos(b)-sin(t)sin(b)'], [4, 1, 'cos(t-b)', 'cos(t)cos(b)+sin(t)sin(b)'], [5, 1, 'tan(t+b)', '(tan(t)+tan(b))/(1-tan(t)*tan(b))'], [5, 1, 'tan(t-b)', '(tan(t)-tan(b))/(1+tan(t)*tan(b))'],
        [6, 2, 'sin(2t)', '2sin(t)cos(t)'], [6, 2, 'cos(2t)', 'cos(t)^2-sin(t)^2'], [7, 2, 'cos(t)^2', '(1+cos(2t))/2'], [7, 2, 'sin(t)^2', '(1-cos(2t))/2'],
        [8, 3, 'sin(t+π/2)', 'cos(t)'], [8, 3, 'sin(t-π/2)', '-cos(t)'], [8, 3, 'cos(t+π/2)', '-sin(t)'], [8, 3, 'cos(t-π/2)', 'sin(t)'], [9, 3, 'sin(-t)', '-sin(t)'], [9, 3, 'cos(-t)', 'cos(t)'], [9, 3, 'tan(-t)', '-tan(t)'],
        [10, 4, 'sin(t)sin(b)', '1/2*(cos(t-b)-cos(t+b))'], [10, 4, 'cos(t)cos(b)', '1/2*(cos(t-b)+cos(t+b))'], [10, 4, 'sin(t)cos(b)', '1/2*(sin(t-b)+sin(t+b))'],
        [11, 5, 'sin(t)+sin(b)', '2sin((t+b)/2)cos((t-b)/2)'], [11, 5, 'sin(t)-sin(b)', '2cos((t+b)/2)sin((t-b)/2)'], [12, 5, 'cos(t)+cos(b)', '2cos((t+b)/2)cos((t-b)/2)'], [12, 5, 'cos(t)-cos(b)', '-2sin((t+b)/2)sin((t-b)/2)']
    ], IDG = [T('فيثاغورس', 'Pythagorean'), T('جمع زاويتين وطرحهما', 'Sum and difference'), T('ضعف الزاوية ونصفها', 'Double and half angle'), T('الإزاحة والزاوية السالبة', 'Shift and negative angle'), T('من ضرب إلى جمع', 'Product to sum'), T('من جمع إلى ضرب', 'Sum to product')];
    const greek = h => h.replace(/<i>t<\/i>/g, TT).replace(/<i>b<\/i>/g, BB), idE = {}, idP = s => idE[s] || (idE[s] = parse(s, ['t', 'b'])), idH = s => greek(H(idP(s)));
    function idTab(b) {
        const env = { b: 0 }, W = 2 * Math.PI;
        let L = null, R = null, G = null;
        b.innerHTML = `<div class="card lab-bench"><div data-ch></div><div class="lt-key"><i style="--c:var(--m0)"></i>${T('الطرف الأيسر', 'left side')}<i style="--c:var(--m2)"></i>${T('الطرف الأيمن', 'right side')}</div><div data-rd></div></div>` +
            card('', `${msl('t', M(TT), 'θ', 0, 360, 5, UC.t)}${msl('b', M(BB), 'β', 0, 180, 5, UC.b)}${preChips(IDG.map((g, i) => [i, g]), UC.g)}<div data-li></div>`, { cls: 'lab-ctl' }) +
            card(T('التحقق بالأرقام', 'Checking with numbers'), '<div data-st></div>', { side: 1, cls: 'lab-res' }) + card(TEST(), '<div data-quiz></div>', { pic: 'unit' }) +
            idea(T('المتطابقة صحيحة لكل الزوايا، لذلك ينطبق رسم الطرف الأيسر على رسم الطرف الأيمن تمامًا. غيّر الزاويتين ولاحظ أن الطرفين يبقيان متساويين. والأرقام بجانب المتطابقات هي أرقامها في المحاضرة.', 'An identity holds for every angle, so the graph of the left side lies exactly on the graph of the right side. Change the angles and the two sides stay equal. The numbers beside the identities are their numbers in the lecture.'));
        const $ = q => b.querySelector(q), four = v => (Math.abs(v) > 1e9 || isNaN(v) ? UND : mn((Math.abs(v) < 5e-5 ? 0 : v).toFixed(4))), clean = f => x => { const y = f(x); return Math.abs(y) > 1e9 ? NaN : y; };
        const cur = () => IDS[UC.i], fun = () => { env.b = UC.b * RAD; L = clean(comp(idP(cur()[2]), 't', env)); R = clean(comp(idP(cur()[3]), 't', env)); };
        const list = () => { $('[data-li]').innerHTML = `<div class="mt-ids">${IDS.map((d, i) => (d[1] === UC.g ? `<button data-id="${i}"${i === UC.i ? ' class="on"' : ''}><i class="mt-no">${d[0]}</i><span class="ltr mx">${idH(d[2])} = ${idH(d[3])}</span></button>` : '')).join('')}</div>`; };
        const rd = () => { const x = UC.t * RAD, l = four(L(x)), r = four(R(x)); $('[data-rd]').innerHTML = reads([[dgr(UC.t), M(TT)], [dgr(UC.b), M(BB)]].concat([[`<span class="k0">${l}</span>`, T('الأيسر', 'left')], [`<span class="k2">${r}</span>`, T('الأيمن', 'right')]])); out(b, 't', dgr(UC.t)); out(b, 'b', dgr(UC.b)); };
        // أرقام الدوال مكان الدوال: sin(50° + 20°) ← 0.9397
        const numb = e => { const k = kids(e); return e.k === 'f' ? dead(+comp(e, 't', env)(UC.t * RAD).toFixed(4) || 0) : k.length ? (e.a && Array.isArray(e.a) ? { k: e.k, a: e.a.map(numb) } : { k: e.k, a: numb(e.a), b: numb(e.b) }) : e; };
        const put = s => H(idP(s)).replace(/(\d)<i>([tb])<\/i>/g, '$1 · <i>$2</i>').replace(/−<i>([tb])<\/i>/g, (m, k) => `−${dgr(k === 't' ? UC.t : UC.b)}`).replace(/<i>t<\/i>/g, dgr(UC.t)).replace(/<i>b<\/i>/g, dgr(UC.b)).replace(/π<\/span><span>2/, '90°</span><span>1').replace(/<span class="frc"><span>90°<\/span><span>1<\/span><\/span>/g, '90°').replace(/π\/2/g, '90°');
        const st = () => {
            const [, , l, r] = cur(), x = UC.t * RAD, side = (s, f) => [Qe(put(s)), ...(is(idP(s), 1) ? [] : [Qe(`= ${H(numb(idP(s)))}`)]), Qe(`= <b>${four(f(x))}</b>`)].filter((q, i, a) => !(i === 1 && a.length === 3 && q.h.replace(/<\/?b>/g, '') === a[2].h.replace(/<\/?b>/g, ''))), bad = isNaN(L(x)) || isNaN(R(x));
            $('[data-st]').innerHTML = `<div class="lab-eq ltr mx mt-big">${idH(l)} = ${idH(r)}</div>` + (bad ? `<p class="note lab-note">${T('إحدى النسب غير معرّفة عند هذه الزاوية. اختر زاوية أخرى.', 'One of the ratios is undefined at this angle. Choose another angle.')}</p>` : steps([[T('نعوّض بالزاويتين في الطرف الأيسر:', 'Substitute the angles in the left side:'), side(l, L)], [T('ونعوّض بهما في الطرف الأيمن:', 'Substitute them in the right side:'), side(r, R)], [T('الطرفان متساويان، والفرق البسيط إن وُجد سببه التقريب:', 'The two sides are equal. Any tiny difference comes from rounding:'), Qe(`${four(L(x))} = ${four(R(x))} ✓`)]]));
        };
        const late = each(b, st), upd = () => { fun(); G.over(); rd(); late(); };
        const tanny = () => /tan|cot|sec|csc/.test(cur()[2] + cur()[3]);
        G = chart($('[data-ch]'), {
            r: [0, W, -2.3, 2.3], k: 0.62, label: T('رسم طرفي المتطابقة', 'Graph of both sides of the identity'), ax: ['<tspan class="it">θ</tspan>', ''], pi: () => true,
            base: G => { const l = curve(L, G.r, G.w, G.h); return `<path class="mg-c c0 uc-w" d="${l.d}"/><path class="mg-c c2 uc-d" d="${curve(R, G.r, G.w, G.h).d}"/>`; },
            over: G => { const x = UC.t * RAD, y = L(x); return `<path class="mg-r" d="M${f1(G.X(x))} 0V${G.h}"/>${isFinite(y) ? G.dot(x, y, 'mg-p c0', 6) : ''}`; },
            read: x => { UC.t = clamp(Math.round(x / RAD / 5) * 5, 0, 360); $('[data-k="t"]').value = UC.t; upd(); }
        });
        const show = () => { fun(); G.set(tanny() ? [0, W, -4.6, 4.6] : [0, W, -2.3, 2.3]); rd(); st(); };
        bindSliders(b.querySelector('.lab-ctl'), (k, v) => { UC[k] = v; }, () => { fun(); G.draw(); rd(); late(); });
        bindPre(b, id => { UC.g = +id; UC.i = IDS.findIndex(d => d[1] === UC.g); mark(b, x => +x === UC.g); list(); show(); });
        b.addEventListener('click', e => { const x = e.target.closest('[data-id]'); if (x) { UC.i = +x.getAttribute('data-id'); b.querySelectorAll('[data-id]').forEach(y => y.classList.toggle('on', y === x)); show(); } });
        quizBox($('[data-quiz]'), UC.iq, idQuiz);
        list(); show();
    }
    function idQuiz() {
        const i = rnd(IDS.length), d = IDS[i], P0 = [[0.7, 0.4], [1.1, 0.25], [2.3, 0.6]], at = s => P0.map(([t, b]) => comp(idP(s), 't', { b })(t)), v = at(d[3]), diff = s => at(s).some((x, k) => Math.abs(x - v[k]) > 1e-6), two = /b/.test(d[2]), near = IDS.filter((x, k) => k !== i && diff(x[3])).sort((p, q) => (Math.abs(p[1] - d[1]) + (/b/.test(p[2]) === two ? 0 : 3)) - (Math.abs(q[1] - d[1]) + (/b/.test(q[2]) === two ? 0 : 3)));
        return Object.assign(mix(M(idH(d[3])), near.map(x => M(idH(x[3])))), { h: `<p class="q">${T('أكمل المتطابقة الآتية:', 'Complete this identity:')}</p>${ME(`${idH(d[2])} = ?`, 'mt-big')}`, why: T(`هذه المتطابقة رقم ${ltr(d[0])} في المحاضرة:`, `This is identity ${d[0]} in the lecture:`) + ME(`${idH(d[2])} = <b>${idH(d[3])}</b>`) });
    }

    // ===================================================================== المعادلات المثلثية من 0° إلى 360°
    const EP = [['l1', `tan ${TT} = 2 sin ${TT}`], ['l2', `1 + cos ${TT} = 2 sin<sup>2</sup> ${TT}`], ['h', `sin ${TT} = ${'<span>½</span>'}`, 'sin', 0, 2, -1], ['t', `tan<sup>2</sup> ${TT} = 3`, 'tan', 1, 0, -3], ['q', `2 sin<sup>2</sup> ${TT} − 3 sin ${TT} + 1 = 0`, 'sin', 2, -3, 1], ['c', `cos ${TT} = −0.4`, 'cos', 0, 5, 2]];
    // حلول f(θ) = k: الزاوية المرجعية والأرباع. null إذا ما إلها حل
    function solve1(f, k) {
        const a = Math.abs(k) < 1e-12 ? 0 : Math.abs(k);
        if (f !== 'tan' && a > 1 + 1e-9) return null;
        const c = Math.min(1, a), r = +((f === 'sin' ? Math.asin(c) : f === 'cos' ? Math.acos(c) : Math.atan(a)) / RAD).toFixed(9), p = k > 0, one = f !== 'tan' && a > 1 - 1e-9;
        const L = f === 'sin' ? (!a ? [0, 180, 360] : one ? [p ? 90 : 270] : p ? [r, 180 - r] : [180 + r, 360 - r]) : f === 'cos' ? (!a ? [90, 270] : one ? (p ? [0, 360] : [180]) : p ? [r, 360 - r] : [180 - r, 180 + r]) : !a ? [0, 180, 360] : p ? [r, 180 + r] : [180 - r, 360 - r];
        return { r, L, Q: !a || one ? null : f === 'sin' ? (p ? [1, 2] : [3, 4]) : f === 'cos' ? (p ? [1, 4] : [2, 3]) : p ? [1, 3] : [2, 4] };
    }
    const uniq = l => l.slice().sort((a, b) => a - b).filter((x, i, a) => !i || x - a[i - 1] > 1e-6), dgs = l => l.map(dgr).join(' , ');
    function trigEq(b) {
        const Q = UC.e, F = f => `${f} ${TT}`, F2 = f => `${f}<sup>2</sup> ${TT}`;
        b.innerHTML = `<div class="card lab-bench"><div data-uc></div><div data-an></div></div>` + card('', `${preChips(EP.map(p => [p[0], M(p[1])]))}<div class="lab-lbl">${T('أو اكتب معادلتك', 'Or build your own')} ${M(`<i>a f</i><sup>2</sup> + <i>b f</i> + <i>c</i> = 0`)}</div><div data-f></div><div class="mt-3">${['a', 'b', 'c'].map(k => nfield(k, `<i>${k}</i> =`, '', T(`المعامل ${k}`, `Coefficient ${k}`))).join('')}</div>`, { cls: 'lab-ctl' }) +
            card(SOLVE(), '<div data-st></div>', { side: 1, cls: 'lab-res' }) + card(TEST(), '<div data-quiz></div>', { pic: 'unit' }) +
            idea(T('حل المعادلة المثلثية هو كل زاوية تحققها. نجد الزاوية المرجعية أولًا، ثم نختار الأرباع التي تكون فيها النسبة بالإشارة المطلوبة، وفي كل ربع زاوية واحدة. والخط المتقطع على الرسم يمر بالحلول كلها.', 'A solution of a trigonometric equation is any angle that satisfies it. Find the reference angle first, then pick the quadrants where the ratio has the right sign. Each gives one angle. The dashed line in the picture passes through all the solutions.'));
        const $ = q => b.querySelector(q), ctl = $('.lab-ctl');
        const rootsOf = () => { if (Q.id === 'l1') return [['sin', 0], ['cos', 0.5]]; const { a, b, c } = Q; if (!a) return b ? [[Q.f, -c / b || 0]] : []; const d = b * b - 4 * a * c; return d < -1e-12 ? [] : Math.abs(d) < 1e-12 ? [[Q.f, -b / (2 * a) || 0]] : [[Q.f, (-b + Math.sqrt(d)) / (2 * a) || 0], [Q.f, (-b - Math.sqrt(d)) / (2 * a) || 0]]; };
        const eqn = (A, B, C, f, sq, one) => { const t = []; const put = (k, h) => { if (Math.abs(k) < 1e-12) return; const m = Math.abs(k), n = Math.abs(m - 1) < 1e-12 && h ? '' : val(m); t.push([(k < 0 ? '−' : '+'), n + (n && h ? ' ' : '') + h]); }; put(A, sq); put(B, one); put(C, ''); return t.map(([s, x], i) => (i ? ` ${s} ` : s === '−' ? '−' : '') + x).join('') || '0'; };
        const draw = () => {
            const R = rootsOf(), sol = R.map(([f, k]) => [f, k, solve1(f, k)]), all = uniq([].concat(...sol.map(x => (x[2] ? x[2].L : []))));
            const lines = sol.map(([f, k, s]) => (!s ? '' : f === 'sin' ? `<path class="uc-ln" d="M${UX - UR - 34} ${f1(UY - UR * k)}H${UX + UR + 34}"/>` : f === 'cos' ? `<path class="uc-ln" d="M${f1(UX + UR * k)} ${UY - UR - 34}V${UY + UR + 34}"/>` : `<path class="uc-ln" d="M${uP(Math.atan(k) / RAD + 180, UR + 34)}L${uP(Math.atan(k) / RAD, UR + 34)}"/>`)).join('');
            $('[data-uc]').innerHTML = uSvg(lines + uBase(all.map(x => Math.round(x * 1e6) / 1e6 % 360)) + all.filter(x => x < 360 || !all.includes(0)).map(x => `<path class="uc-r th" d="M${UX} ${UY}L${uP(x)}"/>`).join('') + all.filter(x => x < 360 || !all.includes(0)).map(x => `<circle class="mg-p c3" cx="${f1(uX(x))}" cy="${f1(uY(x))}" r="7"/>${SPEC.some(s => Math.abs(s - x % 360) < 1e-6) ? '' : uL(uX(x, UR - 25), uY(x, UR - 25) + 4, dgr(x), 'c3')}`).join(''), T('حلول المعادلة على الدائرة', 'Solutions of the equation on the circle'));
            $('[data-an]').innerHTML = `<div class="uc-an">${all.length ? `<span>${T('الحلول', 'Solutions')}</span><b class="ltr">${dgs(all)}</b>` : `<b>${T('لا يوجد حل', 'No solution')}</b>`}</div>`;
            const L = [], { a, b: B, c, f } = Q, id = Q.id, U0 = '<i>u</i>';
            const one = ([f, k, s]) => {
                if (!s) return [T(`هذه القيمة مرفوضة لأن ${ltr(f)} لا يتجاوز ‎1 ولا يقل عن ‎−1:`, `This value is rejected because ${f} always lies between −1 and 1:`), Qe(`${F(f)} = ${val(k)}`)];
                if (!s.Q) return [T('قيمة على أحد المحاور، فنقرأ الزوايا من الدائرة مباشرة:', 'The value falls on an axis, so read the angles from the circle:'), [Qe(`${F(f)} = ${val(k)}`), Qe(`${TT} = <b>${dgs(s.L)}</b>`)]];
                const p = k > 0, w = (q, x) => (q === 1 ? `${TT} = <b>${dgr(x)}</b>` : `${TT} = ${q === 2 ? '180° − ' : q === 3 ? '180° + ' : '360° − '}${dgr(s.r)} = <b>${dgr(x)}</b>`);
                return [T(`الزاوية المرجعية ${dgr(s.r)}، و ${ltr(f)} ${p ? 'موجب' : 'سالب'} في الربعين ${QN[s.Q[0] - 1]} و${QN[s.Q[1] - 1]}:`, `The reference angle is ${dgr(s.r)}, and ${f} is ${p ? 'positive' : 'negative'} in the ${QN[s.Q[0] - 1]} and ${QN[s.Q[1] - 1]} quadrants:`), [Qe(`${F(f)} = ${val(k)} &nbsp;⇒&nbsp; ${TT}′ = ${f}<sup>−1</sup>${PAR(val(Math.abs(k)))} = ${dgr(s.r)}`), ...s.Q.map((q, i) => Qe(w(q, s.L[i])))]];
            };
            if (id === 'l1') {
                L.push([T('نكتب tan بدلالة sin و cos، ثم نضرب الطرفين في cos θ:', 'Write tan in terms of sin and cos, then multiply both sides by cos θ:'), [Qe(`${FRAC(F('sin'), F('cos'))} = 2 ${F('sin')}`), Qe(`${F('sin')} = 2 ${F('sin')} ${F('cos')}`)]]);
                L.push([T('ننقل كل الحدود إلى طرف واحد ونأخذ العامل المشترك. ولا نقسم على sin θ حتى لا نخسر حلولًا:', 'Move every term to one side and factor. Do not divide by sin θ, or solutions are lost:'), [Qe(`${F('sin')} (1 − 2 ${F('cos')}) = 0`), Qe(`${F('sin')} = 0 &nbsp;${T('أو', 'or')}&nbsp; ${F('cos')} = ${FRAC(1, 2)}`)]]);
                sol.forEach(x => L.push(one(x)));
            } else {
                if (id === 'l2') L.push([T('نحوّل المعادلة إلى نسبة واحدة، فنعوّض عن ' + M('sin<sup>2</sup>') + ' بما يساويها ' + M('1 − cos<sup>2</sup>') + ':', 'Write the equation with one ratio by replacing sin² with (1 − cos²):'), [Qe(`1 + ${F('cos')} = 2(1 − ${F2('cos')})`), Qe(`<b>2 ${F2('cos')} + ${F('cos')} − 1 = 0</b>`)]]);
                if (!a && !B) L.push([T('لا تحتوي المعادلة على θ. اكتب قيمة لا تساوي صفرًا في a أو b.', 'The equation does not contain θ. Give a or b a value other than zero.')]);
                else if (!a) { L.push([T('نعزل النسبة في طرف واحد:', 'Isolate the ratio on one side:'), [Qe(`${eqn(0, B, c, f, F2(f), F(f))} = 0`), Qe(`${F(f)} = <b>${val(R[0][1])}</b>`)]]); sol.forEach(x => L.push(one(x))); } else {
                    const d = B * B - 4 * a * c, br1 = v => (v < 0 ? `(${val(v)})` : val(v));
                    L.push([T(`المعادلة من الدرجة الثانية، فنفرض ${ltr(`u = ${f} θ`)}:`, `This is a quadratic, so let u = ${f} θ:`), Qe(`${eqn(a, B, c, f, `${U0}<sup>2</sup>`, U0)} = 0`)]);
                    L.push([T('نطبق القانون العام:', 'Use the quadratic formula:'), [Qe(`${U0} = ${FRAC(`−<i>b</i> ± ${ROOT('<i>b</i><sup>2</sup> − 4<i>ac</i>')}`, '2<i>a</i>')}`), Qe(`${U0} = ${FRAC(`${val(-B)} ± ${ROOT(`${br1(B)}<sup>2</sup> − 4 · ${br1(a)} · ${br1(c)}`)}`, `2 · ${br1(a)}`)} = ${FRAC(`${val(-B)} ± ${ROOT(val(d))}`, val(2 * a))}`), ...(R.length ? [Qe(R.map(x => `${U0} = <b>${val(x[1])}</b>`).join(` &nbsp;${T('أو', 'or')}&nbsp; `))] : [])], R.length ? '' : T('ما تحت الجذر سالب، فلا يوجد حل حقيقي.', 'The number under the root is negative, so there is no real solution.')]);
                    sol.forEach(x => L.push(one(x)));
                }
            }
            if (sol.length > 1 && all.length) L.push([T('مجموعة الحل بين 0° و 360°:', 'The solution set from 0° to 360°:'), Qe(`${TT} = <b>${dgs(all)}</b>`)]);
            setSt($('[data-st]'), L);
        };
        const seg = () => { $('[data-f]').innerHTML = segBtns('mini', ['sin', 'cos', 'tan'].map(f => [f, f]), Q.id === 'l1' ? '' : Q.f, true); bindSeg($('[data-f] .seg'), f => { if (Q.id === 'l1') Object.assign(Q, { a: 0, b: 2, c: -1 }); Q.f = f; Q.id = 'x'; mark(b, () => false); ['a', 'b', 'c'].forEach(k => putNum(ctl, k, numTxt(Q[k]))); draw(); }); };
        const load = () => { seg(); ['a', 'b', 'c'].forEach(k => putNum(ctl, k, Q.id === 'l1' ? '' : numTxt(Q[k]))); draw(); mark(b, x => x === Q.id); };
        bindNum(ctl, (k, v) => { if (Q.id === 'l1') Object.assign(Q, { f: 'cos', a: 0, b: 0, c: 0 }); Q[k] = v; Q.id = 'x'; mark(b, () => false); ctl.querySelectorAll('[data-f] button').forEach(x => x.classList.toggle('on', x.getAttribute('data-v') === Q.f)); draw(); }, (k, v) => isFinite(v) && Math.abs(v) <= 1000);
        bindPre(b, id => { const p = EP.find(x => x[0] === id); Q.id = id; if (id === 'l2') Object.assign(Q, { f: 'cos', a: 2, b: 1, c: -1 }); else if (p.length > 2) Object.assign(Q, { f: p[2], a: p[3], b: p[4], c: p[5] }); load(); });
        quizBox($('[data-quiz]'), UC.eq, trigQuiz);
        load();
    }
    function trigQuiz() {
        const f = pick(['sin', 'cos', 'tan']), k = f === 'tan' ? pick([1, -1, Math.sqrt(3), -Math.sqrt(3), 1 / Math.sqrt(3), 0]) : pick([0.5, -0.5, Math.SQRT1_2, -Math.SQRT1_2, Math.sqrt(3) / 2, -Math.sqrt(3) / 2, 1, -1, 0]), s = solve1(f, k), r = s.r, set = l => dgs(uniq(l)), all = [[r, 180 - r], [r, 360 - r], [r, 180 + r], [180 - r, 180 + r], [180 + r, 360 - r], [180 - r, 360 - r], [90, 270], [0, 180, 360], [90], [270], [180], [0, 360], [30, 150], [60, 300], [45, 225]].filter(l => uniq(l).length === l.length && l.every(x => x >= 0 && x <= 360));
        return Object.assign(mix(set(s.L), all.map(set).filter(x => x !== set(s.L))), { h: `<p class="q">${T('ما حلول هذه المعادلة بين 0° و 360°؟', 'What are the solutions of this equation from 0° to 360°?')}</p>${ME(`${f} ${TT} = ${val(k)}`, 'mt-big')}`,
            why: s.Q ? T(`الزاوية المرجعية ${dgr(r)}، و ${ltr(f)} ${k > 0 ? 'موجب' : 'سالب'} في الربعين ${QN[s.Q[0] - 1]} و${QN[s.Q[1] - 1]}:`, `The reference angle is ${dgr(r)}, and ${f} is ${k > 0 ? 'positive' : 'negative'} in the ${QN[s.Q[0] - 1]} and ${QN[s.Q[1] - 1]} quadrants:`) + ME(`${TT} = <b>${set(s.L)}</b>`) : T('القيمة على أحد المحاور، فنقرأ الزوايا من الدائرة:', 'The value falls on an axis, so read the angles from the circle:') + ME(`${TT} = <b>${set(s.L)}</b>`) });
    }

    // ===================================================================== المشتقة بالخطوات
    const DV = { s: '(x^2+1)^5', o: 1, x: 1, r: [-3, 3, -4, 6], q: {}, l: 'x^2y^2', m: 'x^2+y^2', id: 'a', p: [Math.SQRT2, Math.SQRT2], ir: [-5, 5, -4, 4], iq: {}, y: 't^2/(t^2+1)', g: '√(2x+1)', w: 't', at: 4, cq: {} };
    S.dvx = 'd';
    const autoY = (F, a, b, k) => {   // مدى y مناسب لدوال: بدون القمم اللي تروح لما لا نهاية
        const v = []; F.forEach(f => { for (let i = 0; i <= 160; i++) { const y = f(a + (b - a) * i / 160); if (isFinite(y)) v.push(y); } });
        if (!v.length) return [-4, 4];
        v.sort((p, q) => p - q);
        let p = v[Math.floor(v.length * (k || 0.08))], q = v[Math.floor((v.length - 1) * (1 - (k || 0.08)))]; p = Math.min(p, 0); q = Math.max(q, 0);
        const g = Math.max((q - p) * 0.16, 0.6); return [p - g, q + g];
    };
    const RUH = r => { const [n, t, f] = RU[r]; return [T(`${t}${n ? ` (القاعدة ${n} في المحاضرة)` : ''}:`, `${t}${n ? ` (rule ${n} in the lecture)` : ''}:`), `<div class="mt-ru ltr mx">${f}</div>`]; };
    const okAt = (f, g) => [1, 2, 0.5, 3, -1, 0.3, 1.5, -0.4, 4, 5].find(x => { const h = 1e-4, y = g(x), n = (f(x + h) - f(x - h)) / (2 * h); return isFinite(y) && isFinite(n) && Math.abs(y) < 1e4 && Math.abs(n - y) < 1e-4 * Math.max(1, Math.abs(y)); });
    // خطوات الاشتقاق لعبارة: القاعدة، والتعويض بيها، والناتج. lhs الطرف الأيسر (y′)
    function walkRows(e, c, v, lhs) {
        const L = [], W0 = walk(e, c, v), D0 = nice(dr(e, c)), lead = (x, i) => (i ? `${PAR(H(x))}′` : lhs);
        if (W0.length === 1 && !W0[0].a) {
            if (W0[0].r === 'x') return [[T(`مشتقة ${M(H(e))} بالنسبة إلى نفسه تساوي واحدًا، لأن الميل ثابت ويساوي ‎1:`, `The derivative of ${M(H(e))} with respect to itself is one, because the slope is always 1:`), Qe(`${lhs} = <b>1</b>`)]];
            const [t, f] = RUH(W0[0].r), parts = e.k === '+' && e.a.length < 7 ? e.a.filter(x => !cst(x, c)).map(x => Qe(`${PAR(H(isNeg(x) ? flip(x) : x))}′ = ${H(nice(dr(isNeg(x) ? flip(x) : x, c)))}`)) : [];
            if (W0[0].r === 'c') return [[T('العبارة ثابتة لا تحتوي المتغير، فمشتقتها صفر:', 'The expression is a constant, so its derivative is zero:'), Qe(`${lhs} = <b>0</b>`)]];
            return [[t, [{ h: f }].concat(parts)], [T('فيكون الناتج:', 'So the result is:'), Qe(`${lhs} = <b>${H(D0)}</b>`)]];
        }
        W0.forEach(({ r, x, a, b }, i) => { const [t, f] = RUH(r), A = H(a), B = H(b); L.push([i ? T(`نشتق الجزء ${M(H(x))}. ${t}`, `Differentiate the part ${M(H(x))}. ${t}`) : t, [{ h: f }, Qe(`${lead(x, i)} = ${A}`)].concat(A === B ? [] : [Qe(`= ${B}`)])]); });
        L.push([T('نجمع الأجزاء ونرتّب الناتج:', 'Put the parts together and simplify:'), Qe(`${lhs} = <b>${H(D0)}</b>`)]);
        return L;
    }
    // الاشتقاق اللوغاريتمي لعوامل كثيرة (المثال 8 – f)
    function logRows(e, F) {
        const s = (x, n, k) => { let c = nice(mul(n, x)); const m = isNeg(c); if (m) c = flip(c); return (k ? (m ? ' − ' : ' + ') : m ? '−' : '') + (c.k === '+' ? PAR(H(c)) : H(c)); }, L = F.map(([u, n]) => [u, n, nice(dr(u, DX))]);
        return [[T('العوامل كثيرة ولها قوى، فالاشتقاق اللوغاريتمي أقصر. نأخذ ln للطرفين، فتنزل القوى أمام اللوغاريتمات:', 'There are many factors with powers, so logarithmic differentiation is shorter. Take ln of both sides and bring the powers down:'), Qe(`ln <i>y</i> = ${L.map(([u, n], i) => s(fn('ln', u), n, i)).join('')}`)],
            [T('نشتق الطرفين:', 'Differentiate both sides:'), Qe(`${FRAC('<i>y</i>′', '<i>y</i>')} = ${L.filter(x => !is(x[2], 0)).map(([u, n, d], i) => s(div(d, u), n, i)).join('')}`)],
            [T('نضرب في y، ونعوّض عنها بالدالة الأصلية:', 'Multiply by y and replace it with the original function:'), Qe(`<i>y</i>′ = <i>y</i> · <span class="mp">${L.filter(x => !is(x[2], 0)).map(([u, n, d], i) => s(div(d, u), n, i)).join('')}</span>`)]];
    }
    const DVP = [['a', '(<i>x</i><sup>2</sup>+1)<sup>5</sup>', '(x^2+1)^5'], ['b', '(5−<i>x</i>)<sup>2</sup>(4−2<i>x</i>)<sup>2</sup>', '((5-x)(4-2x))^2'], ['c', '(<i>x</i><sup>2</sup>−1)/(<i>x</i><sup>2</sup>+<i>x</i>−2)', '(x^2-1)/(x^2+x-2)'], ['p', '3<i>x</i><sup>3</sup>−4<i>x</i><sup>2</sup>+7<i>x</i>+10', '3x^3-4x^2+7x+10'], ['r', '1/<i>x</i> + √<i>x</i><sup>3</sup>', '1/x+√(x^3)'], ['e', '<i>x</i>·2<sup><i>x</i>²</sup>', 'x*2^(x^2)'], ['s', '<i>e</i><sup>√(1+5<i>x</i>²)</sup>', 'e^(√(1+5x^2))'],
        ['g', 'log<sub>2</sub>(3<i>x</i><sup>2</sup>+1)<sup>3</sup>', 'log_2((3x^2+1)^3)'], ['t', 'tan(3<i>x</i><sup>2</sup>)', 'tan(3x^2)'], ['h', '2sin(<i>x</i>/2) − <i>x</i>cos(<i>x</i>/2)', '2sin(x/2)-x*cos(x/2)'], ['i', 'sec<sup>4</sup><i>x</i> − tan<sup>4</sup><i>x</i>', 'sec(x)^4-tan(x)^4'], ['j', T('اشتقاق لوغاريتمي', 'By logarithms'), '(2x^3-4)^(2/3)*(2x^2+3)^(5/2)/(7x^3+4x-3)^2']];
    const PRM = ['′', '″', '‴'];
    function derivTab(b) {
        let e, d = [], f, g, G = null;
        b.innerHTML = `<div class="card lab-bench"><div class="lab-eq ltr mx mt-big" data-y></div><div class="lab-eq ltr mx mt-big mt-d" data-d></div><div data-ch></div><div class="lt-key"><i style="--c:var(--m0)"></i>${M('<i>y</i>')}<i style="--c:var(--m1)"></i><span data-kd></span></div><div data-rd></div></div>` +
            card('', `${mfield('s', '<i>y</i> =', nice1(DV.s), T('الدالة', 'Function'))}${keypad()}${segBtns('mini', [1, 2, 3].map(n => [n, T(`المشتقة ${['الأولى', 'الثانية', 'الثالثة'][n - 1]}`, ['First', 'Second', 'Third'][n - 1])]), DV.o)}${preChips(DVP.map(p => [p[0], /[ء-ي]/.test(p[1]) || p[0] === 'j' ? p[1] : M(p[1])]))}`, { cls: 'lab-ctl' }) +
            card(SOLVE(), '<div data-st></div>', { side: 1, cls: 'lab-res' }) + card(TEST(), '<div data-quiz></div>', { pic: 'deriv' }) +
            `<details class="card lab-ref"><summary>${T('قواعد الاشتقاق كلها', 'All differentiation rules')}</summary><div class="mt-rl">${['c', 'n', 'k', 's', 'p', 'q', 'e', 'ee', 'g', 'ln', 'sin', 'cos', 'tan', 'cot', 'sec', 'csc'].map(r => `<div><i class="mt-no">${RU[r][0]}</i><span>${RU[r][1]}</span><b class="ltr mx">${RU[r][2]}</b></div>`).join('')}</div></details>` +
            idea(T('المشتقة دالة جديدة، قيمتها عند كل نقطة هي ميل المنحني الأصلي هناك. حيث يصعد المنحني تكون المشتقة موجبة، وحيث ينزل تكون سالبة، وعند القمم والقيعان تساوي صفرًا.', 'The derivative is a new function. Its value at each point is the slope of the original curve there: positive where the curve rises, negative where it falls, and zero at peaks and valleys.'));
        const $ = q => b.querySelector(q), ctl = $('.lab-ctl');
        const rd = () => { const y = f(DV.x), v = d.map(x => x[1](DV.x)), t = x => (isFinite(x) ? sig(x) : '—'); $('[data-rd]').innerHTML = `<div class="lt-rd mt-rd">${[[sig(DV.x, 3), '<i>x</i>', ''], [t(y), '<i>y</i>', 'c0'], [t(v[0]), '<i>y</i>′', DV.o === 1 ? 'c1' : 'n'], DV.o > 1 && [t(v[DV.o - 1]), `<i>y</i>${PRM[DV.o - 1]}`, 'c1']].filter(Boolean).map(([x, l, c]) => `<div><b class="ltr ${c}">${x}</b><span class="ltr mx">${l}</span></div>`).join('')}</div>`; };
        const st = () => {
            const P0 = powers(e), L = P0 ? logRows(e, P0) : walkRows(e, DX, 'x', '<i>y</i>′'), x = okAt(f, d[0][1]);
            for (let k = 1; k < DV.o; k++) L.push([T(k === 1 ? 'نشتق الناتج مرة ثانية:' : 'ونشتقه مرة ثالثة:', k === 1 ? 'Differentiate the result again:' : 'And a third time:'), Qe(`<i>y</i>${PRM[k]} = <b>${H(d[k][0])}</b>`)]);
            if (x != null) { const h = 0.001, n = (f(x + h) - f(x - h)) / (2 * h); L.push([T(`التحقق بالأرقام عند ${M(`<i>x</i> = ${mn(x)}`)}: قيمة المشتقة تطابق ميل قاطع قصير جدًا:`, `Check with numbers at ${M(`<i>x</i> = ${mn(x)}`)}: the derivative matches the slope of a very short secant:`), [Qe(`<i>y</i>′(${mn(x)}) = ${sig(d[0][1](x), 5)}`), Qe(`${FRAC(`Δ<i>y</i>`, `Δ<i>x</i>`)} = ${sig(n, 5)}`)]]); }
            setSt($('[data-st]'), L);
        };
        const calc = () => { f = comp(e); d = []; let x = e; for (let i = 0; i < 3; i++) { x = D(x); d.push([x, comp(x)]); if (size(x) > 160) { while (d.length < 3) d.push([x, () => NaN]); break; } } g = d[DV.o - 1][1]; };
        const top = () => { $('[data-y]').innerHTML = `<i>y</i> = ${H(e)}`; $('[data-d]').innerHTML = `<i>y</i>${PRM[DV.o - 1]} = <b>${H(d[DV.o - 1][0])}</b>`; $('[data-kd]').innerHTML = M(`<i>y</i>${PRM[DV.o - 1]}`); fitEq($('.lab-bench')); };
        const view = () => { for (const a of hasTrig(e) ? [3.4, 1.8] : [3.2, 2.2, 1.5, 1]) { const y = autoY([f, g], -a, a, 0.2); DV.r = [-a, a, ...y]; if (y[1] - y[0] < 45) break; } };
        const all = () => { calc(); top(); view(); G.set(DV.r); rd(); st(); };
        G = chart($('[data-ch]'), {
            r: DV.r, k: 0.6, label: T('الدالة ومشتقتها', 'The function and its derivative'), ax: ['<tspan class="it">x</tspan>', '<tspan class="it">y</tspan>'], pi: () => hasTrig(e), hover: true,
            base: G => { const c = curve(f, G.r, G.w, G.h); return c.asy.map(x => `<path class="mg-as" d="M${f1(G.X(x))} 0V${G.h}"/>`).join('') + `<path class="mg-c c1" d="${curve(g, G.r, G.w, G.h).d}"/><path class="mg-c c0" d="${c.d}"/>`; },
            over: G => { const x = DV.x, y = f(x), m = d[0][1](x), z = g(x); return `<path class="mg-r" d="M${f1(G.X(x))} 0V${G.h}"/>${isFinite(y) && isFinite(m) && Math.abs(m) < 1e6 ? G.line(m, x, y, 'mg-l c2 d') : ''}${isFinite(z) ? G.dot(x, z, 'mg-p c1', 5) : ''}${isFinite(y) ? G.dot(x, y, 'mg-p c0', 5.5) : ''}`; },
            read: (x, y, first, px) => { const s = hasTrig(e) ? Math.PI / 12 : STEP(G.r[1] - G.r[0], G.w / 48) / 5, n = Math.round(x / s) * s; DV.x = Math.abs(G.X(n) - px) < 4 ? +n.toPrecision(12) : +x.toPrecision(4); G.over(); rd(); }
        });
        const m = bindMath(ctl, { s: { set: (x, s) => { e = x; DV.s = s; mark(b, () => false); all(); } } });
        bindSeg(ctl.querySelector('.seg'), v => { DV.o = +v; all(); });
        bindPre(b, id => { const p = DVP.find(q => q[0] === id); DV.s = p[2]; e = m.put('s', nice1(DV.s)); DV.x = 1; all(); mark(b, q => q === id); });
        quizBox($('[data-quiz]'), DV.q, derivQuiz);
        e = parse(DV.s); if (e.err) { DV.s = 'x^2'; e = parse(DV.s); }
        all(); mark(b, q => DVP.find(z => z[0] === q)[2] === DV.s);
    }
    function derivQuiz() {
        const n = () => pick([2, 3, 4, 5]), c = () => pick([1, 2, 3, -1, -2, 4]), a = n(), k = c(), p = pick([2, 3, 4, 5, 6]), F = pick([`(${a}x+${k})^${p}`, `(x^2+${Math.abs(k)})^${p}`, `sin(${a}x)`, `cos(${a}x)`, `tan(${a}x)`, `cos(x^2)`, `sin(x^${n()})`, `ln(${a}x+${Math.abs(k)})`, `e^(${a}x)`, `e^(x^2)`, `x*e^x`, `x*ln(x)`, `x^2*sin(x)`, `x/(x+${Math.abs(k)})`, `√(${a}x+${Math.abs(k)})`, `${a}^x`, `1/x^${n()}`, `sec(${a}x)`, `ln(x^2+1)`, `${a}x^3-${n()}x^2+${n()}`]), e = parse(F), r = D(e), T0 = [0.37, 0.81, 1.43], at = x => { const f = comp(x); return T0.map(f); }, R = at(r);
        const top = e.k === '^' || e.k === 'f', inner = top ? nice(rule(e, DX, () => U).d) : null, u = e.k === 'f' ? e.a : e.k === '^' ? (has(e.b, 'x') ? e.b : e.a) : null, naive = e.k === '*' ? nice(mm(...e.a.map(x => (has(x, 'x') ? D(x) : x)))) : e.k === '/' ? nice(div(D(e.a), D(e.b))) : null;
        const cand = [inner, naive, u && e.k === '^' && e.b.k === 'n' ? nice(mm(e.b, D(u), pow(u, e.b))) : null, u && has(u, 'x') ? nice(mm(e, D(u))) : null, nice(mm(NEG, r)), nice(mm(V('x'), r)), nice(mm(TWO, r)), nice(div(r, TWO)), nice(add(r, U)), nice(add(r, V('x')))].filter(Boolean), ok = [];
        cand.forEach(x => { const v = at(x); if (v.every(isFinite) && v.some((y, i) => Math.abs(y - R[i]) > 1e-6) && !ok.some(o => at(o).every((y, i) => Math.abs(y - v[i]) < 1e-6))) ok.push(x); });
        const w = walk(e, DX, 'x')[0].r;
        return Object.assign(mix(HM(r), ok.map(HM)), { h: `<p class="q">${T('ما مشتقة الدالة الآتية؟', 'What is the derivative of this function?')}</p>${ME(`<i>y</i> = ${H(e)}`, 'mt-big')}`, why: RUH(w).join('') + ME(`<i>y</i>′ = <b>${H(r)}</b>`) });
    }

    // ===================================================================== الاشتقاق الضمني: المعادلة ترسم منحنيًا، ونلاقي ميله عند أي نقطة عليه
    const YP = V('y\''), IMP = [['a', '<i>x</i><sup>2</sup><i>y</i><sup>2</sup> = <i>x</i><sup>2</sup> + <i>y</i><sup>2</sup>', 'x^2y^2', 'x^2+y^2', [Math.SQRT2, Math.SQRT2], [-5, 5, -4, 4]], ['b', '(<i>x</i>+<i>y</i>)<sup>3</sup> + (<i>x</i>−<i>y</i>)<sup>3</sup> = <i>x</i><sup>4</sup> + <i>y</i><sup>4</sup>', '(x+y)^3+(x-y)^3', 'x^4+y^4', [2, 0], [-1.6, 3.6, -2.1, 2.1]], ['c', `(<i>x</i>−<i>y</i>)/(<i>x</i>−2<i>y</i>) = 2`, '(x-y)/(x-2y)', '2', [3, 1], [-5, 5, -4, 4]], ['d', '<i>xy</i> + 2<i>x</i> − 5<i>y</i> = 2', 'xy+2x-5y', '2', [3, 2], [-3, 13, -8.4, 4.4]],
        ['l', `<i>y</i> + ln(<i>xy</i>) = 1`, 'y+ln(xy)', '1', [1, 1], [-1.4, 6, -1, 4]], ['t', `<i>x</i> + tan(<i>xy</i>) = 0`, 'x+tan(xy)', '0', [1, -Math.PI / 4], [-4, 4, -4, 4]], ['o', '<i>x</i><sup>2</sup> + <i>y</i><sup>2</sup> = 25', 'x^2+y^2', '25', [3, 4], [-7.5, 7.5, -6, 6]]];
    // منحني F(x, y) = 0: مربعات صغيرة، وبكل مربع يتغيّر الإشارة قطعة مستقيم
    function contour(F, r, w, h) {
        const n = Math.round(w / 3.4), m = Math.round(h / 3.4), dx = (r[1] - r[0]) / n, dy = (r[3] - r[2]) / m, X = i => r[0] + i * dx + 1e-7, Y = j => r[2] + j * dy + 1e-7, V0 = [];
        for (let j = 0; j <= m; j++) { const l = new Float64Array(n + 1); for (let i = 0; i <= n; i++) l[i] = F(X(i), Y(j)); V0.push(l); }
        const pt = (i, j, k, l) => {   // تقاطع على ضلع بين نقطتين
            const a = V0[j][i], b = V0[l][k];
            if (!(a * b < 0)) return null;
            const at = t => [X(i) + t * (X(k) - X(i)), Y(j) + t * (Y(l) - Y(j))], G = t => F(...at(t)), m = Math.min(Math.abs(a), Math.abs(b));
            let t = a / (a - b), z = G(t);
            if (!(Math.abs(z) < m * 0.25)) {   // مشكوك بيه: تنصيف. الصفر الحقيقي تصغر يمّه القيمة، والخط المقارب تكبر
                let p = 0, q = 1, u = a;
                for (let n = 0; n < 16; n++) { t = (p + q) / 2; z = G(t); if (!isFinite(z)) return null; if (z * u > 0) { p = t; u = z; } else q = t; }
                if (Math.abs(z) > m * 0.1 + 1e-9) return null;
            }
            const [x, y] = at(t);
            return f1((x - r[0]) / (r[1] - r[0]) * w) + ' ' + f1(h - (y - r[2]) / (r[3] - r[2]) * h);
        };
        let s = '';
        for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const p = [pt(i, j, i + 1, j), pt(i + 1, j, i + 1, j + 1), pt(i, j + 1, i + 1, j + 1), pt(i, j, i, j + 1)].filter(Boolean); if (p.length > 1) s += `M${p[0]}L${p[1]}`; if (p.length > 3) s += `M${p[2]}L${p[3]}`; }
        return s;
    }
    function implTab(b) {
        let l, m, F, fx, fy, Fx, Fy, slope, G = null;
        const env = { y: 0 }, two = g => (x, y) => { env.y = y; return g(x); };
        b.innerHTML = `<div class="card lab-bench"><div data-ch></div>${zoomBar()}<div data-rd></div></div>` +
            card('', `<div class="mt-2">${mfield('l', '', nice1(DV.l), T('الطرف الأيسر', 'Left side'))}<b>=</b>${mfield('m', '', nice1(DV.m), T('الطرف الأيمن', 'Right side'))}</div>${keypad().replace('data-key="π"', 'data-key="y"').replace('>π<', '><i>y</i><')}<div class="mt-2">${nfield('x', '<i>x</i><sub>0</sub> =', '', T('إحداثي x للنقطة', 'x of the point'))}${nfield('y', '<i>y</i><sub>0</sub> =', '', T('إحداثي y للنقطة', 'y of the point'))}</div>${preChips(IMP.map(p => [p[0], M(p[1])]))}`, { cls: 'lab-ctl' }) +
            card(SOLVE(), '<div data-st></div>', { side: 1, cls: 'lab-res' }) + card(TEST(), '<div data-quiz></div>', { pic: 'deriv' }) +
            idea(T('المعادلة الضمنية تربط x و y دون أن نعزل y. نشتق الطرفين بالنسبة إلى x ونتذكر أن y تتغير مع x، لذلك تظهر y′ كلما اشتققنا y. ثم نعزل y′. اضغط على أي مكان من المنحني لترى المماس فيه.', 'An implicit equation links x and y without isolating y. Differentiate both sides with respect to x, remembering that y changes with x, so y′ appears each time y is differentiated. Then isolate y′. Tap anywhere on the curve to see its tangent.'));
        const $ = q => b.querySelector(q), ctl = $('.lab-ctl'), LT = ['x', 'y'];
        const calc = () => {
            const e = add(l, mul(NEG, m)), f0 = comp(e, 'x', env); F = two(f0);
            fx = D(e, { x: U }); fy = D(e, { y: U }); Fx = two(comp(fx, 'x', env)); Fy = two(comp(fy, 'x', env));
            slope = is(fy, 0) ? null : nice(div(mm(NEG, fx), fy));
        };
        const near = (x, y) => {   // أقرب نقطة على المنحني: خطوات نيوتن باتجاه الميل
            for (let i = 0; i < 40; i++) { const v = F(x, y), a = Fx(x, y), c = Fy(x, y), n = a * a + c * c; if (![v, a, c].every(isFinite) || n < 1e-18) return null; const k = v / n, s = Math.min(1, 0.5 * (G.r[1] - G.r[0]) / 4 / Math.max(1e-12, Math.abs(k) * Math.sqrt(n))); x -= a * k * s; y -= c * k * s; if (Math.abs(v) < 1e-13) break; }
            return Math.abs(F(x, y)) < 1e-8 ? [x, y] : null;
        };
        const nearY = (x, y) => { for (let i = 0; i < 40; i++) { const v = F(x, y), c = Fy(x, y); if (!isFinite(v) || !isFinite(c) || Math.abs(c) < 1e-12) return null; const d = v / c; y -= d; if (Math.abs(d) < 1e-14) break; } return Math.abs(F(x, y)) < 1e-8 ? y : null; };
        const on = () => Math.abs(F(...DV.p)) < 1e-6 * Math.max(1, Math.abs(two(comp(m, 'x', env))(...DV.p)));
        const at = () => { const a = Fx(...DV.p), c = Fy(...DV.p); return Math.abs(c) < 1e-9 * Math.max(1, Math.abs(a)) ? (Math.abs(a) < 1e-9 ? NaN : Infinity) : -a / c || 0; };
        const rd = () => { const k = on() ? at() : NaN; $('[data-rd]').innerHTML = `<div class="lt-rd mt-rd uc-3">${[[val(DV.p[0], 4), '<i>x</i><sub>0</sub>', ''], [val(DV.p[1], 4), '<i>y</i><sub>0</sub>', ''], [k === Infinity ? '∞' : isNaN(k) ? '—' : val(k, 4), '<i>y</i>′', 'c1']].map(([v, t, c]) => `<div><b class="ltr mx ${c}">${v}</b><span class="ltr mx">${t}</span></div>`).join('')}</div>`; };
        const st = () => {
            const c = { x: U, y: YP }, [x, y] = DV.p, k = at(), t = comp(l, 'x', env), L = [
                [T('نشتق الطرفين بالنسبة إلى x. وكلما اشتققنا y نضرب في y′ لأنها دالة في x:', 'Differentiate both sides with respect to x. Each time y is differentiated, multiply by y′ because y depends on x:'), [Qe(`${PAR(H(l))}′ = ${PAR(H(m))}′`), Qe(`${H(aa(...[dr(l, c)]))} = ${H(dr(m, c))}`)]]];
            if (!slope) { L.push([T('لا تحتوي المعادلة على y، فلا يوجد ميل نحسبه.', 'The equation does not contain y, so there is no slope to find.')]); setSt($('[data-st]'), L); return; }
            L.push([T('نجمع حدود y′ في طرف والباقي في الطرف الآخر:', 'Collect the y′ terms on one side and the rest on the other:'), Qe(`${H(mm(fy, YP))} = ${H(nice(mm(NEG, fx)))}`)], [T('نقسم على معامل y′ ونرتّب:', 'Divide by the coefficient of y′ and simplify:'), Qe(`<i>y</i>′ = <b>${H(slope)}</b>`)]);
            env.y = y;
            if (!on()) L.push([T('النقطة المكتوبة لا تحقق المعادلة، فهي ليست على المنحني. اضغط على المنحني لاختيار نقطة منه:', 'The point typed does not satisfy the equation, so it is not on the curve. Tap the curve to choose a point on it:'), Qe(`${val(t(x), 4)} ≠ ${val(comp(m, 'x', env)(x), 4)}`)]);
            else L.push([T('نعوّض بإحداثيي النقطة لنجد ميل المماس فيها:', 'Substitute the point to get the slope of the tangent there:'), [Qe(`(<i>x</i><sub>0</sub> , <i>y</i><sub>0</sub>) = (${val(x, 4)} , ${val(y, 4)})`), Qe(k === Infinity ? T('<i>y</i>′ → ∞', '<i>y</i>′ → ∞') : isNaN(k) ? '<i>y</i>′ = 0 / 0' : `<i>y</i>′ = <b>${valB(k)}</b>`)], k === Infinity ? T('المماس عمودي عند هذه النقطة.', 'The tangent is vertical at this point.') : isNaN(k) ? T('الميل غير محدد لأن المنحني يقطع نفسه أو ينتهي هنا.', 'The slope is undetermined because the curve crosses itself or ends here.') : '']);
            setSt($('[data-st]'), L);
        };
        const pt = () => { putNum(ctl, 'x', numTxt(DV.p[0])); putNum(ctl, 'y', numTxt(DV.p[1])); };
        const upd = () => { G.over(); rd(); st(); };
        // أقرب نقطة من المنحني المرسوم للإصبع (النقاط المعزولة مثل (0، 0) بمثال المحاضرة ما مرسومة، فما تنلقط)
        let Cd = '', Cp = null;
        const drawn = (px, py) => { if (!Cp) Cp = Cd ? Cd.slice(1).split(/[ML]/).map(s => s.split(' ').map(Number)) : []; let b = null, m = 8100; for (const p of Cp) { const q = (p[0] - px) ** 2 + (p[1] - py) ** 2; if (q < m) { m = q; b = p; } } return b; };
        G = chart($('[data-ch]'), {
            r: DV.ir, k: 0.8, eq: true, label: T('منحني المعادلة الضمنية', 'Curve of the implicit equation'), ax: ['<tspan class="it">x</tspan>', '<tspan class="it">y</tspan>'],
            base: G => { Cd = contour(F, G.r, G.w, G.h); Cp = null; return `<path class="mg-c c0" d="${Cd}"/>`; },
            over: G => { const [x, y] = DV.p, k = at(); return on() ? (k === Infinity ? `<path class="mg-l c1" d="M${f1(G.X(x))} 0V${G.h}"/>` : isNaN(k) ? '' : G.line(k, x, y, 'mg-l c1')) + G.dot(x, y, 'mg-p c0', 6.5) : `<g opacity=".5">${G.dot(x, y, 'mg-p c2', 6)}</g>`; },
            read: (x, y, first, px, py) => {
                const q = drawn(px, py), p = q && near(G.x(q[0]), G.y(q[1])); if (!p) return;
                const s = STEP(G.r[1] - G.r[0], G.w / 48) / 4, X0 = +(Math.round(p[0] / s) * s).toPrecision(12), y1 = nearY(X0, p[1]);
                DV.p = y1 != null && Math.hypot(G.X(X0) - G.X(p[0]), G.Y(y1) - G.Y(p[1])) < 14 ? [X0, y1 || 0] : p; pt(); upd();
            }, moved: G => { DV.ir = G.r.slice(); }
        });
        const all = () => { calc(); G.set(DV.ir); rd(); st(); };
        const fixP = () => { if (on()) return; for (const [x, y] of [DV.p, [1, 1], [2, 1], [1, 2], [-1, 1], [3, 1], [0.5, 0.5], [2, -1], [4, 3], [-2, -2]]) { const p = near(x, y); if (p) { DV.p = p; pt(); return; } } };
        const mt = bindMath(ctl, { l: { let: LT, set: (x, s) => { l = x; DV.l = s; mark(b, () => false); calc(); fixP(); all(); } }, m: { let: LT, set: (x, s) => { m = x; DV.m = s; mark(b, () => false); calc(); fixP(); all(); } } });
        bindNum(ctl, (k, v) => { DV.p[k === 'x' ? 0 : 1] = v; if (k === 'x') { const y = nearY(v, DV.p[1]); if (y != null) { DV.p[1] = y || 0; putNum(ctl, 'y', numTxt(DV.p[1])); } } upd(); }, (k, v) => isFinite(v) && Math.abs(v) < 1e4);
        bindPre(b, id => { const p = IMP.find(q => q[0] === id); [DV.l, DV.m, DV.p, DV.ir] = [p[2], p[3], p[4].slice(), p[5].slice()]; l = mt.put('l', nice1(DV.l)); m = mt.put('m', nice1(DV.m)); pt(); all(); mark(b, q => q === id); });
        bindZoom(b, G, () => { const p = IMP.find(q => q[2] === DV.l && q[3] === DV.m); DV.ir = p ? p[5].slice() : [-5, 5, -4, 4]; G.set(DV.ir); });
        quizBox($('[data-quiz]'), DV.iq, implQuiz);
        l = parse(DV.l, LT); m = parse(DV.m, LT); if (l.err || m.err) { DV.l = 'x^2+y^2'; DV.m = '25'; DV.p = [3, 4]; l = parse(DV.l, LT); m = parse(DV.m, LT); }
        pt(); all(); mark(b, q => { const p = IMP.find(z => z[0] === q); return p[2] === DV.l && p[3] === DV.m; });
    }
    function implQuiz() {
        const n = pick([2, 3]), a = pick([1, 3, 4]), k = rnd(3), c = a === 1 ? '' : a, L = k === 0 ? `x^${n}+${c}y^${n}` : k === 1 ? `x^2+${c}xy+y^2` : `x*y^2+${c}x`, R = pick([4, 7, 9, 12, 25]), e = parse(L, ['x', 'y']), fx = D(e, { x: U }), fy = D(e, { y: U }), r = nice(div(mm(NEG, fx), fy)), at = x => { const env = { y: 0.83 }, g = comp(x, 'x', env); return [g(0.7), (env.y = 1.9, g(1.3))]; }, R0 = at(r), ok = [];
        [nice(div(fx, fy)), nice(div(mm(NEG, fy), fx)), nice(div(fy, fx)), nice(mm(NEG, fx)), nice(div(V('x'), V('y'))), nice(fx), nice(div(mm(NEG, fx), mm(TWO, fy)))].forEach(x => { const v = at(x); if (v.some((y, i) => Math.abs(y - R0[i]) > 1e-6) && !ok.some(o => at(o).every((y, i) => Math.abs(y - v[i]) < 1e-6))) ok.push(x); });
        return Object.assign(mix(HM(r), ok.map(HM)), { h: `<p class="q">${T('ما قيمة y′ بالاشتقاق الضمني؟', 'What is y′ by implicit differentiation?')}</p>${ME(`${H(e)} = ${R}`, 'mt-big')}`, why: T('نشتق الطرفين، ومشتقة العدد في الطرف الأيمن صفر:', 'Differentiate both sides. The derivative of the number on the right is zero:') + ME(`${H(aa(fx, mm(fy, YP)))} = 0`) + ME(`<i>y</i>′ = <b>${H(r)}</b>`) });
    }

    // ===================================================================== قاعدة السلسلة: x تغيّر t، و t تغيّر y
    const CHP = [['a', T('مثال 3 – أ', 'Example 3 a'), 't^2/(t^2+1)', 't', '√(2x+1)', 4], ['b', T('مثال 3 – ب', 'Example 3 b'), '1/(t^2+1)', 'x', '√(4t+1)', 2], ['c', T('مثال 3 – ج', 'Example 3 c'), '((t-1)/(t+1))^2', 'x', '1/t^2-1', 2], ['d', T('مثال 3 – د', 'Example 3 d'), '1-1/t', 't', '1/(1-x)', 2]];
    function chainTab(b) {
        let y, g;
        b.innerHTML = `<div class="card lab-bench"><div data-uc></div></div>` + card('', `${mfield('y', '<i>y</i> =', nice1(DV.y), T('y بدلالة t', 'y in terms of t'))}${segBtns('mini', [['t', M('<i>t</i> = <i>g</i>(<i>x</i>)')], ['x', M('<i>x</i> = <i>g</i>(<i>t</i>)')]], DV.w)}<div data-g></div><div data-kp></div><div data-at></div>${preChips(CHP.map(p => [p[0], p[1]]))}`, { cls: 'lab-ctl' }) +
            card(SOLVE(), '<div data-st></div>', { side: 1, cls: 'lab-res' }) + card(TEST(), '<div data-quiz></div>', { pic: 'deriv' }) +
            idea(T('إذا تغيّرت y مع t، وتغيّرت t مع x، فمعدل تغيّر y مع x هو حاصل ضرب المعدلين. مثل ترسين متصلين: سرعة الأخير هي سرعة الأول مضروبة في نسبة التعشيق.', 'If y changes with t, and t changes with x, then the rate of y with x is the product of the two rates. It works like gears in a chain: the last one turns at the speed of the first times the gear ratio.'));
        const $ = q => b.querySelector(q), ctl = $('.lab-ctl'), Dt = e => inV('t', () => D(e, { t: U })), Ht = e => inV('t', () => H(e));
        const vals = () => {
            const inT = DV.w === 't', x = inT ? DV.at : comp(g, 't')(DV.at), t = inT ? comp(g)(DV.at) : DV.at, yt = Dt(y), gt = inT ? D(g) : Dt(g), a = comp(yt, 't')(t), c = inT ? comp(gt)(DV.at) : comp(gt, 't')(t);
            return { inT, x, t, y: comp(y, 't')(t), yt, gt, a, c, m: inT ? a * c : a / c };
        };
        const draw = () => {
            const v = vals(), n = x => (isFinite(x) ? sig(x) : '—'), box = (x, l, k) => `<rect class="ch-b ${k}" x="${x}" y="46" width="84" height="56" rx="16"/><text class="uc-l ${k}" x="${x + 42}" y="70" text-anchor="middle"><tspan class="it">${l}</tspan></text><text class="ch-v" x="${x + 42}" y="91" text-anchor="middle">${n(v[l])}</text>`, ar = (x, h, z) => `<path class="uc-r th" d="M${x} 74h38"/><path class="ch-h" d="M${x + 46} 74l-10 -5.500v11z"/><text class="ch-t" x="${x + 23}" y="26" text-anchor="middle">${h}</text><text class="ch-v" x="${x + 23}" y="44" text-anchor="middle">${n(z)}</text>`, it = s => `<tspan class="it">${s}</tspan>`;
            $('[data-uc]').innerHTML = `<svg class="lsv uc" viewBox="0 10 372 98" role="img" aria-label="${T('سلسلة المتغيرات', 'Chain of variables')}">${box(4, 'x', 'c1')}${ar(93, it('dt/dx'), v.inT ? v.c : 1 / v.c)}${box(144, 't', 'c2')}${ar(233, it('dy/dt'), v.a)}${box(284, 'y', 'c0')}</svg><div class="uc-an"><span class="ltr mx">${FRAC('<i>dy</i>', '<i>dx</i>')}</span><b class="ltr mx">${isFinite(v.m) ? `${n(v.a)} × ${n(v.inT ? v.c : 1 / v.c)} = ${valB(v.m)}` : '—'}</b></div>`;
            const dy = FRAC('<i>dy</i>', '<i>dt</i>'), dg = v.inT ? FRAC('<i>dt</i>', '<i>dx</i>') : FRAC('<i>dx</i>', '<i>dt</i>'), dd = FRAC('<i>dy</i>', '<i>dx</i>'), hg = v.inT ? H(v.gt) : Ht(v.gt), full = v.inT ? nice(mm(subst(v.yt, 't', g), v.gt)) : null;
            const L = [[T('نشتق y بالنسبة إلى t:', 'Differentiate y with respect to t:'), Qe(`${dy} = <b>${Ht(v.yt)}</b>`)], [v.inT ? T('نشتق t بالنسبة إلى x:', 'Differentiate t with respect to x:') : T('نشتق x بالنسبة إلى t:', 'Differentiate x with respect to t:'), Qe(`${dg} = <b>${hg}</b>`)],
                [v.inT ? T('نطبق قاعدة السلسلة: نضرب المشتقتين:', 'Apply the chain rule: multiply the two derivatives:') : T('نطبق قاعدة السلسلة: نقسم المشتقتين لأن t هو المتغير المشترك:', 'Apply the chain rule: divide the derivatives, because t is the shared variable:'), [Qe(v.inT ? `${dd} = ${dy} · ${dg}` : `${dd} = ${FRAC('<i>dy</i>/<i>dt</i>', '<i>dx</i>/<i>dt</i>')}`), Qe(v.inT ? `${dd} = ${PAR(Ht(v.yt))} · ${PAR(hg)}` : `${dd} = <b>${inV('t', () => H(nice(div(v.yt, v.gt))))}</b>`)]]];
            if (v.inT) L.push([T(`نعوّض عن t بقيمتها ${M(`<i>t</i> = ${H(g)}`)} ونرتّب:`, `Replace t with ${M(`<i>t</i> = ${H(g)}`)} and simplify:`), Qe(`${dd} = <b>${H(full)}</b>`)]);
            else if (DV.y === '1/(t^2+1)' && DV.g === '√(4t+1)') L.push([T('نكتب الناتج بدلالة x و y كما في المحاضرة:', 'Write the result in terms of x and y, as in the lecture:'), [Qe(`<i>t</i> = ${FRAC('<i>x</i><sup>2</sup> − 1', '4')} ,&nbsp; ${FRAC('1', '(<i>t</i><sup>2</sup> + 1)<sup>2</sup>')} = <i>y</i><sup>2</sup>`), Qe(`${dd} = <b>−${FRAC('<i>x</i><i>y</i><sup>2</sup>(<i>x</i><sup>2</sup> − 1)', '4')}</b>`)]]);
            L.push([T('القيمة عند النقطة المختارة:', 'The value at the chosen point:'), [Qe(v.inT ? `<i>x</i> = ${val(v.x, 4)} &nbsp;⇒&nbsp; <i>t</i> = ${isFinite(v.t) ? val(v.t, 4) : '—'}` : `<i>t</i> = ${val(v.t, 4)} &nbsp;⇒&nbsp; <i>x</i> = ${isFinite(v.x) ? val(v.x, 4) : '—'}`), Qe(isFinite(v.m) ? `${dd} = <b>${valB(v.m)}</b>` : `${dd} = —`)], isFinite(v.m) ? '' : T('إحدى الدالتين غير معرّفة عند هذه القيمة. اختر قيمة أخرى.', 'One of the functions is undefined at this value. Choose another.')]);
            setSt($('[data-st]'), L);
        };
        const field2 = () => { const v = DV.w === 't' ? 'x' : 't'; $('[data-g]').innerHTML = mfield('g', `<i>${DV.w}</i> =`, nice1(DV.g), T(`${DV.w} بدلالة ${v}`, `${DV.w} in terms of ${v}`)); $('[data-kp]').innerHTML = keypad(v).replace('data-key="π"', `data-key="${DV.w === 't' ? 't' : 'x'}"`).replace('>π<', `><i>${DV.w === 't' ? 't' : 'x'}</i><`); $('[data-at]').innerHTML = nfield('at', `<i>${v}</i> =`, numTxt(DV.at), T('القيمة عند', 'Evaluate at')); };
        const mt = bindMath(ctl, { y: { let: ['t'], set: (x, s) => { y = x; DV.y = s; mark(b, () => false); draw(); } }, g: { let: () => [DV.w === 't' ? 'x' : 't'], set: (x, s) => { g = x; DV.g = s; mark(b, () => false); draw(); } } });
        const load = () => { field2(); y = parse(DV.y, ['t']); g = parse(DV.g, [DV.w === 't' ? 'x' : 't']); if (y.err) { DV.y = 't^2'; y = parse(DV.y, ['t']); } if (g.err) { DV.g = DV.w === 't' ? 'x' : 't'; g = parse(DV.g, [DV.w === 't' ? 'x' : 't']); } mt.all(); draw(); };
        bindSeg(ctl.querySelector('.seg'), w => { if (w === DV.w) return; DV.w = w; DV.g = DV.g.replace(/[xt]/g, w === 't' ? 'x' : 't'); mark(b, () => false); load(); });
        bindNum(ctl, (k, v) => { DV.at = v; draw(); }, (k, v) => isFinite(v) && Math.abs(v) < 1e6);
        bindPre(b, id => { const p = CHP.find(q => q[0] === id); [DV.y, DV.w, DV.g, DV.at] = [p[2], p[3], p[4], p[5]]; mt.put('y', nice1(DV.y)); ctl.querySelectorAll('.seg button').forEach(x => x.classList.toggle('on', x.getAttribute('data-v') === DV.w)); load(); mark(b, q => q === id); });
        quizBox($('[data-quiz]'), DV.cq, chainQuiz);
        load(); mark(b, q => { const p = CHP.find(z => z[0] === q); return p[2] === DV.y && p[4] === DV.g; });
    }
    function chainQuiz() {
        const n = pick([2, 3]), a = pick([2, 3, 4]), c = pick([1, 2, -1, 3]), g = pick([`${a}x+${c}`, `x^2+${Math.abs(c)}`, `x^2-${a}x`]), G0 = parse(g), r = nice(mm(N(n), pow(G0, n - 1), D(G0))), x0 = pick([1, 2, 3, 0]), v = comp(r)(x0), t0 = comp(G0)(x0), w = comp(D(G0))(x0);
        if (rnd(2)) return Object.assign(mix(mn(v), near4(v, [n * t0 ** (n - 1), t0 ** n, w, n * t0 ** (n - 1) + w]).map(mn)), { h: `<p class="q">${T(`ما قيمة ${M('<i>dy</i>/<i>dx</i>')} عند ${M(`<i>x</i> = ${x0}`)}؟`, `What is ${M('<i>dy</i>/<i>dx</i>')} at ${M(`<i>x</i> = ${x0}`)}?`)}</p>${ME(`<i>y</i> = <i>t</i><sup>${n}</sup> ,&nbsp; <i>t</i> = ${H(G0)}`, 'mt-big')}`, why: ME(`<i>t</i> = ${mn(t0)}`) + ME(`${FRAC('<i>dy</i>', '<i>dt</i>')} · ${FRAC('<i>dt</i>', '<i>dx</i>')} = ${mn(n * t0 ** (n - 1))} · ${w < 0 ? `(${mn(w)})` : mn(w)} = <b>${mn(v)}</b>`) });
        const at = x => { const f = comp(x); return [0.7, 1.9, 2.6].map(f); }, R0 = at(r), ok = [];
        [nice(mm(N(n), pow(G0, n - 1))), nice(mm(N(n), pow(X, n - 1), D(G0))), nice(D(G0)), nice(mm(pow(G0, n), D(G0))), nice(mm(NEG, r)), nice(mm(TWO, r))].forEach(x => { const u = at(x); if (u.some((y, i) => Math.abs(y - R0[i]) > 1e-6) && !ok.some(o => at(o).every((y, i) => Math.abs(y - u[i]) < 1e-6))) ok.push(x); });
        return Object.assign(mix(HM(r), ok.map(HM)), { h: `<p class="q">${T(`ما ${M('<i>dy</i>/<i>dx</i>')} بدلالة x؟`, `What is ${M('<i>dy</i>/<i>dx</i>')} in terms of x?`)}</p>${ME(`<i>y</i> = <i>t</i><sup>${n}</sup> ,&nbsp; <i>t</i> = ${H(G0)}`, 'mt-big')}`, why: ME(`${FRAC('<i>dy</i>', '<i>dt</i>')} · ${FRAC('<i>dt</i>', '<i>dx</i>')} = ${n}<i>t</i>${n > 2 ? `<sup>${n - 1}</sup>` : ''} · ${PAR(H(D(G0)))}`) + ME(`${FRAC('<i>dy</i>', '<i>dx</i>')} = <b>${H(r)}</b>`) });
    }

    // ===================================================================== النهايات وقاعدة لوبيتال
    const LI = { f: 'sin(x)/x', to: '0', s: 0, k: 0.25, q: {} };
    const LIP = [['s', '(sin <i>x</i>)/<i>x</i>', 'sin(x)/x', '0', 0], ['r', '(√(<i>x</i><sup>2</sup>+5)−3)/(<i>x</i><sup>2</sup>−4)', '(√(x^2+5)-3)/(x^2-4)', '2', 0], ['c', '(<i>x</i>−sin <i>x</i>)/<i>x</i><sup>3</sup>', '(x-sin(x))/x^3', '0', 0], ['t', '−(<i>x</i>−π/2) tan <i>x</i>', '-(x-π/2)*tan(x)', 'π/2', 0], ['p', '(<i>x</i><sup>2</sup>−9)/(<i>x</i>−3)', '(x^2-9)/(x-3)', '3', 0],
        ['q', '(3<i>x</i><sup>2</sup>+2<i>x</i>)/(5<i>x</i><sup>2</sup>−1)', '(3x^2+2x)/(5x^2-1)', '∞', 0], ['l', '(ln <i>x</i>)/<i>x</i>', 'ln(x)/x', '∞', 0], ['e', '<i>x</i><sup>2</sup>/<i>e<sup>x</sup></i>', 'x^2/e^x', '∞', 0], ['z', '<i>x</i> ln <i>x</i>', 'x*ln(x)', '0', 1], ['n', '(1+1/<i>x</i>)<sup><i>x</i></sup>', '(1+1/x)^x', '∞', 0], ['a', '|<i>x</i>|/<i>x</i>', 'abs(x)/x', '0', 0], ['i', '1/(<i>x</i>−1)', '1/(x-1)', '1', 0]];
    const LIM = (a, side) => `<span class="mt-lim"><span>lim</span><small><i>x</i> → ${isFinite(a) ? numTxt(a) : limTo(a)}${side ? `<sup>${side > 0 ? '+' : '−'}</sup>` : ''}</small></span>`;
    const NOL = () => T('غير موجودة', 'does not exist'), limV = v => (v === null || v === undefined ? NOL() : v === 'pm' ? '±∞' : v === Infinity ? '∞' : v === -Infinity ? '−∞' : valB(v)), wrapE = e => (e.k === '+' ? PAR(H(e)) : H(e)), quo = (p, d) => (is(d, 1) ? wrapE(p) : FRAC(H(p), H(d)));
    // خطوات limit() بكلام الطالب
    function limRows(e, R, a, side) {
        const L = LIM(a, side), rows = [], ar = v => /[ء-ي]/.test(v), R1 = LIM(a, 1), L1 = LIM(a, -1);
        let lh = 0, tail = [], k = '';
        const both = (r, l) => [Qe(`${R1} = ${limV(r)}`), Qe(`${L1} = ${limV(l)}`)], fin = v => (v === null || v === 'pm' ? [T('إذن النهاية غير موجودة.', 'So the limit does not exist.')] : null);
        R.st.forEach(s => {
            const eqL = (h, v) => Qe(`${k ? k + ' · ' : ''}${L} ${h}${v === undefined ? '' : ` = <b>${v}</b>`}`);
            if (s.t === 'sub') {
                const v = s.v;
                rows.push([typeof v === 'number' && isFinite(v) ? T('نعوّض مباشرة، فالقيمة محددة وهي النهاية:', 'Substitute directly. The value is definite, so it is the limit:') : v === null ? T('عند الاقتراب لا تستقر الدالة على قيمة واحدة:', 'The function does not settle on one value as x approaches:') : v === 'pm' ? T('تكبر القيمة بلا حد، وإشارتها تختلف بين الجهتين:', 'The value grows without bound, with a different sign on each side:') : T('نعوّض، فتكبر القيمة بلا حد:', 'Substitute. The value grows without bound:'), ar(limV(v)) ? Qe(`${L} ${wrapE(e)} &nbsp;⇒&nbsp; ${limV(v)}`) : eqL(wrapE(e), limV(v))]);
                if (v === null || v === 'pm') rows.push(fin(v));
            } else if (s.t === 'two') rows.push([T('نحسب النهاية من كل جهة وحدها:', 'Find the limit from each side separately:'), both(s.r, s.l)], [T('القيمتان مختلفتان، إذن النهاية غير موجودة.', 'The two values are different, so the limit does not exist.')]);
            else if (s.t === 'zi') rows.push([T(`التعويض يعطي الشكل ${ltr('0 · ∞')}، فنكتب المقدار على صورة كسر:`, 'Substitution gives the form 0 · ∞, so rewrite the expression as a fraction:'), [Qe(`${L} ${wrapE(e)}`), Qe(`= ${L} ${quo(s.p, s.q)}`)]]);
            else if (s.t === 'ex') { rows.push([T(`التعويض يعطي الشكل ${M(s.f.replace(/\^(.+)/, '<sup>$1</sup>'))}، والمتغير موجود في الأس. نأخذ ln للطرفين:`, `Substitution gives the form ${M(s.f.replace(/\^(.+)/, '<sup>$1</sup>'))} with the variable in the power. Take ln of both sides:`), [Qe(`<i>y</i> = ${H(s.e)}`), Qe(`ln <i>y</i> = ${H(s.g)}`)]]); tail.push(() => { const g = R.ex; rows.push([T(`وجدنا نهاية ${M('ln <i>y</i>')}، فنرجع إلى y برفع e إلى الناتج:`, `That is the limit of ${M('ln <i>y</i>')}. Raise e to it to get y:`), Qe(`${L} <i>y</i> = <i>e</i><sup>${limV(g)}</sup>${is(nd(isFinite(g) ? g : 2), 1) ? '' : ''} = <b>${limV(R.v)}</b>`)]); }); }
            else if (s.t === 'un') rows.push([T(`التعويض يعطي الشكل ${ltr('∞ − ∞')}، فنوحّد المقامات أولًا:`, 'Substitution gives ∞ − ∞, so use a common denominator first:'), Qe(`${L} ${quo(s.p, s.q)}`)]);
            else if (s.t === 'mm') rows.push([T(`التعويض يعطي الشكل ${ltr('∞ − ∞')}. والقيم في الجدول تبيّن إلى أين تتجه الدالة:`, 'Substitution gives ∞ − ∞. The values in the table show where the function goes:'), eqL(wrapE(e), limV(s.v))]);
            else if (s.t === 'out') { rows.push([T('في المقدار عامل نهايته معروفة، فنحسبها ونخرجها قبل الاشتقاق:', 'One factor has a known limit. Take it out before differentiating:'), [Qe(`${L} ${wrapE(s.k)} = ${valB(s.kv)}`), Qe(`${val(s.kv)} · ${L} ${quo(s.p, s.q)}`)]]); k = val(s.kv); }
            else if (s.t === 'lh') {
                const same = FRAC(H(s.p1), H(s.q1)) === quo(s.n, s.d), q1 = is(s.q1, 1) ? wrapE(s.p1) : FRAC(H(s.p1), H(s.q1));
                rows.push([lh++ ? T(`ما زال الشكل ${ltr(s.f)}، فنطبق القاعدة مرة أخرى:`, `The form is still ${ltr(s.f)}, so apply the rule again:`) : T(`التعويض يعطي الشكل ${ltr(s.f)}، فنطبق قاعدة لوبيتال: نشتق البسط وحده والمقام وحده:`, `Substitution gives ${ltr(s.f)}, so apply L'Hôpital's rule: differentiate the top and the bottom separately:`), [eqL(FRAC(H(s.p), H(s.q))), Qe(`= ${k ? k + ' · ' : ''}${L} ${q1}`)].concat(same || q1 === quo(s.n, s.d) ? [] : [Qe(`= ${k ? k + ' · ' : ''}${L} ${quo(s.n, s.d)}`)])]);
            } else if (s.t === 'no') rows.push([T('بعد الاشتقاق صار الناتج يتذبذب، فقاعدة لوبيتال لا تفيد هنا. والقيم في الجدول تقترب من:', 'After differentiating, the result oscillates, so the rule does not help here. The values in the table approach:'), Qe(`${L} ${wrapE(e)} = <b>${limV(s.v)}</b>`)]);
            else if (s.t === 'sq') rows.push([T('البسط محصور بين عددين، والمقام يكبر بلا حد، فيقترب الكسر من الصفر:', 'The top stays between two numbers while the bottom grows without bound, so the fraction approaches zero:'), eqL(quo(s.p, s.q), '0')]);
            else if (s.t === 'c0') {
                rows.push([T('البسط يقترب من عدد، والمقام يقترب من الصفر، فيكبر الكسر بلا حد. نفحص الإشارة:', 'The top approaches a number and the bottom approaches zero, so the fraction grows without bound. Check the sign:'), side ? Qe(`${L} ${quo(s.p, s.q)} = <b>${limV(side > 0 ? s.r : s.l)}</b>`) : isFinite(a) ? both(s.r, s.l) : Qe(`${L} ${quo(s.p, s.q)} = <b>${limV(s.r)}</b>`)]);
                if (!side && isFinite(a)) rows.push(s.r === s.l ? [T('الجهتان متفقتان، إذن:', 'Both sides agree, so:'), Qe(`${L} ${quo(s.p, s.q)} = <b>${limV(s.r)}</b>`)] : [T('الجهتان مختلفتان، إذن النهاية غير موجودة.', 'The two sides differ, so the limit does not exist.')]);
            } else if (s.t === 'end') {
                const v = s.v, h = s.e.k === '/' ? quo(s.e.a, s.e.b) : wrapE(s.e), full = k && typeof v === 'number' && isFinite(v);
                rows.push([s.inf ? T('المقام يكبر بلا حد والبسط محدود، فيقترب الكسر من الصفر:', 'The bottom grows without bound and the top is bounded, so the fraction approaches zero:') : typeof v === 'number' && isFinite(v) ? (lh ? T('نعوّض الآن، فالقيمة محددة:', 'Substitute now. The value is definite:') : T('نعوّض مباشرة، فالقيمة محددة وهي النهاية:', 'Substitute directly. The value is definite, so it is the limit:')) : v === null || v === 'pm' ? T('عند الاقتراب لا تستقر الدالة على قيمة واحدة:', 'The function does not settle on one value:') : T('تكبر القيمة بلا حد:', 'The value grows without bound:'),
                    full ? [Qe(`${k} · ${L} ${h} = ${k} · ${v < 0 ? PAR(val(v)) : val(v)}`), Qe(`= <b>${valB(R.k * v)}</b>`)] : ar(limV(v)) ? Qe(`${L} ${h}`) : Qe(`${k ? k + ' · ' : ''}${L} ${h} = <b>${limV(v)}</b>`)]);
                if (v === null || v === 'pm') rows.push(fin(v));
            }
        });
        if (R.v === undefined) { const v = lval(e, 'x', a, side); rows.push([v === null || v === 'pm' ? T('لا تنتهي هذه الدالة إلى شكل بسيط، والقيم في الجدول لا تستقر على عدد واحد.', 'This function does not reduce to a simple form, and the values in the table do not settle on one number.') : T('لا تنتهي هذه الدالة إلى شكل بسيط بالاشتقاق. والقيم في الجدول تقترب من:', 'Differentiating does not reduce this function to a simple form. The values in the table approach:'), v === null || v === 'pm' ? null : Qe(`${L} ${wrapE(e)} = <b>${limV(v)}</b>`)]); }
        tail.forEach(t => t());
        return rows.filter(Boolean).map(r => r.filter(x => x !== null));
    }
    function limPage(b) {
        let e, f, a = 0, R, G = null, Lv, Lr, Ll, tm = 0;
        const QT = [['0', '0'], ['∞', '∞'], ['−∞', '−∞'], ['π/2', 'π/2']];
        b.innerHTML = `<div class="card lab-bench"><div class="lab-eq ltr mx mt-big" data-y></div><div data-ch></div><div data-rd></div></div>` +
            card('', `${mfield('f', '<i>f</i>(<i>x</i>) =', nice1(LI.f), T('الدالة', 'Function'))}${keypad()}<div class="mt-to">${nfield('a', '<i>x</i> →', nice1(LI.to), T('العدد الذي تقترب منه x', 'The number x approaches'))}<div class="mt-qs" dir="ltr">${QT.map(([v, t]) => `<button data-to="${v}">${t}</button>`).join('')}</div></div><div data-sd></div>${msl('k', `<span data-kl>${T('قرّب x أكثر', 'Move x closer')}</span>`, T('قرّب x أكثر', 'Move x closer'), 0, 1, 0.01, LI.k)}<div class="btns mt-b"><button class="btn sm" data-go>${T('شغّل الاقتراب', 'Play the approach')}</button></div>${preChips(LIP.map(p => [p[0], M(p[1])]))}`, { cls: 'lab-ctl' }) +
            card(SOLVE(), '<div data-st></div>', { side: 1, cls: 'lab-res' }) + card(T('التحقق بالأرقام', 'Check with numbers'), '<div data-tb></div>', { side: 1 }) + card(TEST(), '<div data-quiz></div>', { pic: 'limit' }) +
            idea(T('النهاية هي القيمة التي تقترب منها الدالة حين تقترب x من عدد ما، حتى لو كانت الدالة غير معرّفة عند ذلك العدد نفسه. وقاعدة لوبيتال تعمل في الشكلين 0/0 و ∞/∞ فقط: نشتق البسط وحده والمقام وحده، ولا نستعمل قاعدة القسمة.', 'A limit is the value a function approaches as x approaches a number, even when the function is undefined at that number itself. L\'Hôpital\'s rule works only for 0/0 and ∞/∞: differentiate the top and the bottom separately, not with the quotient rule.').replace('0/0 و ∞/∞', `${EN ? '0/0 و ∞/∞' : ltr('0/0') + ' و ' + ltr('∞/∞')}`));
        const $ = q => b.querySelector(q), ctl = $('.lab-ctl'), inf = () => !isFinite(a), sg = () => (a > 0 ? 1 : -1);
        const W0 = () => (hasTrig(e) ? 2 * Math.PI : 4), gap = () => W0() * 0.62 * Math.pow(10, -3.2 * LI.k), far = () => 2 * Math.pow(10, 2.7 * LI.k);
        const pts = () => (inf() ? [[sg() * far(), 'c1']] : [LI.s >= 0 && [a + gap(), 'c2'], LI.s <= 0 && [a - gap(), 'c1']].filter(Boolean));
        const rd = () => {
            const n = v => (v === Infinity ? '∞' : v === -Infinity ? '−∞' : isFinite(v) ? (Math.abs(v) >= 1e7 || (v && Math.abs(v) < 1e-5) ? sig(v, 3) : sig(v, 6)) : '—'), cell = (v, t, c, on) => `<div${on ? ' class="on"' : ''}><b class="ltr mx ${c}">${v}</b><span>${t}</span></div>`, P0 = pts();
            $('[data-rd]').innerHTML = `<div class="lt-rd mt-rd uc-3">${inf() ? cell(n(+P0[0][0].toPrecision(3)), M('<i>x</i>'), 'c1') + cell(n(f(P0[0][0])), M('<i>f</i>(<i>x</i>)'), 'c1') : [LI.s <= 0 && cell(n(f(a - gap())), T('من اليسار', 'from the left'), 'c1'), LI.s >= 0 && cell(n(f(a + gap())), T('من اليمين', 'from the right'), 'c2')].filter(Boolean).join('')}${cell(Lv === null || Lv === undefined || Lv === 'pm' ? `<span class="mt-un">${NOL()}</span>` : limV(Lv).split(' = ')[0], T('النهاية', 'limit'), Lv === null || Lv === 'pm' ? 'mt-un' : 'c3', true)}</div>`;
            out(b, 'k', inf() ? `x = ${n(+P0[0][0].toPrecision(3))}` : `|x − a| = ${n(+gap().toPrecision(2))}`);
        };
        const tb = () => {
            const n = v => (isFinite(v) ? sig(v, 7) : '—'), end = v => `<b>${v === undefined || v === null ? '—' : limV(v).split(' = ')[0]}</b>`;
            $('[data-tb]').innerHTML = inf() ? `<table class="lab-tbl mt-tb" dir="ltr"><tr><th><i>x</i></th><th><i>f</i>(<i>x</i>)</th></tr>${[10, 100, 1000, 1e4, 1e5].map(x => `<tr><td>${mn(sg() * x)}</td><td>${n(f(sg() * x))}</td></tr>`).join('')}<tr class="on mx"><td>→ ${limTo(a)}</td><td>${end(Lv)}</td></tr></table>` :
                `<table class="lab-tbl mt-tb" dir="ltr"><tr><th>|<i>x</i> − <i>a</i>|</th>${LI.s <= 0 ? `<th>${T('من اليسار', 'left')}</th>` : ''}${LI.s >= 0 ? `<th>${T('من اليمين', 'right')}</th>` : ''}</tr>${[0.1, 0.01, 0.001, 0.0001].map(h => `<tr><td>${h}</td>${LI.s <= 0 ? `<td>${n(f(a - h))}</td>` : ''}${LI.s >= 0 ? `<td>${n(f(a + h))}</td>` : ''}</tr>`).join('')}<tr class="on mx"><td>→ 0</td>${LI.s <= 0 ? `<td>${end(Ll)}</td>` : ''}${LI.s >= 0 ? `<td>${end(Lr)}</td>` : ''}</tr></table>`;
        };
        const view = () => {
            if (inf()) { const w = Math.max(8, far() * 1.2), r = a > 0 ? [-0.07 * w, w] : [-w, 0.07 * w], y = autoY([f, () => (isFinite(Lv) && Lv !== null ? Lv : 0)], a > 0 ? 0.35 : -8, a > 0 ? 8 : -0.35, 0.06); return [...r, ...y]; }
            const w = W0(), y = autoY([f, () => (typeof Lv === 'number' && isFinite(Lv) ? Lv : 0)], a - w, a + w, [Lr, Ll].some(v => v === Infinity || v === -Infinity) ? 0.035 : 0.07); return [a - w, a + w, ...y];
        };
        const head = () => { const box = $('[data-y]'), v = Lv === undefined ? lval(e, 'x', a, LI.s) : Lv, t = limV(v); box.innerHTML = `${LIM(a, LI.s)} ${wrapE(e)} ${/[ء-ي]|not/.test(t) ? `<span class="mt-ne">${t}</span>` : `= <b>${t}</b>`}`; fitEq($('.lab-bench')); };
        const side = () => { const s = $('[data-sd]'); $('[data-kl]').textContent = !inf() ? T('قرّب x أكثر', 'Move x closer') : a > 0 ? T('كبّر x أكثر', 'Make x larger') : T('صغّر x أكثر', 'Make x smaller'); s.innerHTML = inf() ? '' : segBtns('mini', [[-1, T('من اليسار', 'From left')], [0, T('من الجهتين', 'Both sides')], [1, T('من اليمين', 'From right')]].map(x => [x[0], x[1]]), LI.s); if (!inf()) bindSeg(s.querySelector('.seg'), v => { LI.s = +v; mark(b, () => false); all(); }); };
        const calc = () => { f = comp(e); const s = inf() ? 0 : LI.s; R = limit(e, 'x', a, s); Lv = R.v; if (Lv === undefined) { const v = lval(e, 'x', a, s); Lv = v === 'pm' ? null : v; } const sd = q => { if (typeof Lv === 'number' && (!s || s === q)) return Lv; const r = limit(e, 'x', a, q).v; if (r !== undefined) return r; const w = lval(e, 'x', a, q); return w === 'pm' ? null : w; }; Lr = inf() ? Lv : sd(1); Ll = inf() ? Lv : sd(-1); };
        const all = () => { calc(); head(); G.r = view(); G.draw(); rd(); tb(); setSt($('[data-st]'), limRows(e, R, a, inf() ? 0 : LI.s)); ctl.querySelectorAll('[data-to]').forEach(x => x.classList.toggle('on', numExpr(x.getAttribute('data-to')).v === a)); };
        const move = () => { if (inf()) { G.r = view(); G.draw(); } else G.over(); rd(); };
        G = chart($('[data-ch]'), {
            r: [-4, 4, -2, 2], k: 0.62, label: T('سلوك الدالة قرب النقطة', 'The function near the point'), ax: ['<tspan class="it">x</tspan>', '<tspan class="it">y</tspan>'], pi: () => hasTrig(e) && !inf(),
            base: G => {
                const c = curve(f, G.r, G.w, G.h), y0 = inf() ? NaN : f(a), at = [Lr, Ll].some(v => typeof v === 'number' && isFinite(v) && Math.abs(y0 - v) < 1e-6 * Math.max(1, Math.abs(v))) ? y0 : NaN, L = v => (typeof v === 'number' && isFinite(v) && !isFinite(at) ? `<circle class="mg-o c0" cx="${f1(G.X(a))}" cy="${f1(G.Y(v))}" r="5"/>` : ''), h = v => (typeof v === 'number' && isFinite(v) ? `<path class="mg-l c3 d" d="M0 ${f1(G.Y(v))}H${G.w}"/>` : '');
                return (inf() ? h(Lv) : `<path class="mg-r" d="M${f1(G.X(a))} 0V${G.h}"/>` + h(Lv)) + c.asy.map(x => `<path class="mg-as" d="M${f1(G.X(x))} 0V${G.h}"/>`).join('') + `<path class="mg-c c0" d="${c.d}"/>` + (inf() ? '' : L(Lr) + (Ll === Lr ? '' : L(Ll)) + (isFinite(at) ? G.dot(a, at, 'mg-p c0', 4) : ''));
            },
            over: G => pts().map(([x, c]) => { const y = f(x); return isFinite(y) ? `<path class="mg-l ${c} d" d="M${f1(G.X(x))} ${f1(clamp(G.Y(0), 0, G.h))}V${f1(clamp(G.Y(y), -20, G.h + 20))}"/>` + G.dot(x, y, 'mg-p ' + c, 6) : ''; }).join(''),
            read: x => { if (inf()) return; const h = Math.abs(x - a); LI.k = clamp(Math.log10(Math.max(h, 1e-9) / (W0() * 0.62)) / -3.2, 0, 1); ctl.querySelector('[data-k="k"]').value = LI.k; move(); }
        });
        const m = bindMath(ctl, { f: { set: (x, s) => { e = x; LI.f = s; mark(b, () => false); all(); } } });
        bindNum(ctl, (k, v, s) => { a = v; LI.to = s; mark(b, () => false); side(); all(); });
        bindSliders(ctl, (k, v) => { LI.k = v; }, move);
        ctl.addEventListener('click', ev => {
            const t = ev.target.closest('[data-to]');
            if (t) { LI.to = t.getAttribute('data-to'); a = numExpr(LI.to).v; const i = ctl.querySelector('[data-e="a"]'); i.value = LI.to; i.classList.remove('bad'); mark(b, () => false); side(); all(); }
            if (ev.target.closest('[data-go]')) {   // النقطة تمشي لحد ما توصل يم العدد
                clearInterval(tm); const set = k => { LI.k = k; ctl.querySelector('[data-k="k"]').value = k; move(); };
                if (!K.motionOn()) { set(1); return; }
                let k = 0; set(0); tm = setInterval(() => { if (!b.isConnected || (k += 0.02) >= 1) { clearInterval(tm); if (b.isConnected) set(1); return; } set(k); }, 40);
            }
        });
        bindPre(b, id => { const p = LIP.find(q => q[0] === id); [LI.f, LI.to, LI.s, LI.k] = [p[2], p[3], p[4], 0.25]; clearInterval(tm); ctl.querySelector('[data-k="k"]').value = LI.k; e = m.put('f', nice1(LI.f)); a = numExpr(LI.to).v; const i = ctl.querySelector('[data-e="a"]'); i.value = LI.to; i.classList.remove('bad'); side(); all(); mark(b, q => q === id); });
        quizBox($('[data-quiz]'), LI.q, limQuiz);
        e = parse(LI.f); if (e.err) { LI.f = 'sin(x)/x'; e = parse(LI.f); }
        const n0 = numExpr(LI.to); a = n0.err ? 0 : n0.v;
        side(); all(); mark(b, q => { const p = LIP.find(z => z[0] === q); return p[2] === LI.f && p[3] === LI.to && p[4] === LI.s; });
    }
    function limQuiz() {
        const n = () => pick([2, 3, 4, 5]), a = n(), k = pick([2, 3, 5, 7].filter(x => x !== a)), form = rnd(4) === 0;
        if (form) {
            const DF = T('قيمة محددة', 'a definite value'), NZ = T('عدد على صفر', 'a number over zero'), Q = pick([[`sin(${a}x)/x`, '0', '0/0'], [`(x^2-${a * a})/(x-${a})`, String(a), '0/0'], ['ln(x)/x', '∞', '∞/∞'], [`x^${a}/e^x`, '∞', '∞/∞'], [`(x+${a})/(x+${k})`, '0', DF], [`(${a}x^2+1)/(x^2-${k})`, '∞', '∞/∞'], [`(e^x-1)/(${a}x)`, '0', '0/0'], [`${a}/x^2`, '0', NZ], [`cos(x)/x`, '0', NZ], [`(x^2+${a})/(x+${k})`, '1', DF], [`(√(x+${a * a})-${a})/x`, '0', '0/0']]), e = parse(Q[0]), v = numExpr(Q[1]).v, o = ['0/0', '∞/∞', DF, NZ];
            return Object.assign(mix(Q[2], o.filter(x => x !== Q[2])), { h: `<p class="q">${T('ما الشكل الذي يعطيه التعويض المباشر؟', 'Which form does direct substitution give?')}</p>${ME(`${LIM(v, 0)} ${wrapE(e)}`, 'mt-big')}`, why: (Q[2] === '0/0' || Q[2] === '∞/∞' ? T('هذا شكل غير محدد، فتصلح له قاعدة لوبيتال.', 'This is an indeterminate form, so L\'Hôpital\'s rule applies.') : Q[2] === DF ? T('المقام لا يساوي صفرًا، فالناتج هو النهاية مباشرة ولا نحتاج إلى لوبيتال.', 'The bottom is not zero, so the result is the limit and the rule is not needed.') : T('البسط عدد غير الصفر والمقام يقترب من الصفر، فالكسر يكبر بلا حد، ولا تصلح قاعدة لوبيتال.', 'The top is a non-zero number and the bottom approaches zero, so the fraction grows without bound. The rule does not apply.')) });
        }
        const Q = pick([[`sin(${a}x)/x`, '0'], [`sin(${a}x)/sin(${k}x)`, '0'], [`(1-cos(${a}x))/x^2`, '0'], [`(e^(${a}x)-1)/x`, '0'], [`(x^2-${a * a})/(x-${a})`, String(a)], [`tan(${a}x)/(${k}x)`, '0'], [`ln(1+${a}x)/x`, '0'], [`(√(x+${a * a})-${a})/x`, '0'], [`(${a}x^2+${k})/(${k}x^2+1)`, '∞'], ['ln(x)/x', '∞'], [`x^2/e^x`, '∞'], ['(x-sin(x))/x^3', '0'], [`(x^3-1)/(x-1)`, '1'], [`(x^2-${a + 1}x+${a})/(x-1)`, '1'], [`(${a}x+1)/(x^2+${k})`, '∞']]), e = parse(Q[0]), v = numExpr(Q[1]).v, R = limit(e, 'x', v, 0), r = R.v;
        const o = [r ? 1 / r : 1, -r, r * 2, r / 2, 0, 1, r + 1, r - 1, a, k, a * k].filter(x => Math.abs(x - r) > 1e-9).map(x => (x === 0 ? '0' : val(x)));
        o.splice(2, 0, '∞');
        return Object.assign(mix(r === 0 ? '0' : val(r), [...new Set(o)].map(x => (x === '∞' ? x : `<span class="mx">${x}</span>`)).slice(0, 7)), { h: `<p class="q">${T('ما قيمة هذه النهاية؟', 'What is this limit?')}</p>${ME(`${LIM(v, 0)} ${wrapE(e)}`, 'mt-big')}`, why: steps(limRows(e, R, v, 0)) });
    }

    // ===================================================================== المستقيم: الميل والزاوية والمعادلة، والبعد عن نقطة، والنقاط على استقامة واحدة
    const SL = { mode: 'pp', A: [2, 1], B: [-1, 3], m: -2, a: 60, eq: '3x+4y=12', r: [-5, 6, -4, 5], q: {}, L: 'y=x+2', P: [2, 1], pr: [-4, 6, -3, 5], pq: {}, C: [[1, 0], [0, 1], [2, 1]], cr: [-4, 5, -3, 4], cq: {} };
    S.slx = 'l';
    const it = v => `<i>${v}</i>`, sb = (v, n) => `<i>${v}</i><sub>${n}</sub>`, r2 = v => +v.toPrecision(12), svgPt = (box, e) => { const m = box.querySelector('svg.mg').getScreenCTM(); return [(e.clientX - m.e) / m.a, (e.clientY - m.f) / m.d]; };
    const ptT = p => `(${numTxt(p[0])} , ${numTxt(p[1])})`, ptV = p => `(${val(p[0], 4)} , ${val(p[1], 4)})`, dif = (a, b) => `${val(a, 4)}${b < 0 ? ` − ${PAR(val(b, 4))}` : ` − ${val(b, 4)}`}`;
    // مدى يضم النقاط كلها، والصفر، بمقياس واحد
    const around = (P, min) => { const x = P.map(p => p[0]).concat(0), y = P.map(p => p[1]).concat(0), a = Math.min(...x), b = Math.max(...x), c = Math.min(...y), d = Math.max(...y), w = Math.max((b - a) * 1.35, (d - c) * 1.6, min || 9), mx = (a + b) / 2, my = (c + d) / 2; return [mx - w / 2, mx + w / 2, my - 1, my + 1]; };
    // سطر مثل 3x + 4y = 12 أو y = 2x + 1 ← [A، B، C] بحيث Ax + By = C، أو null إذا مو مستقيم
    function lineEq(s) {
        const t = String(s).split('=');
        if (t.length !== 2) return { err: T('اكتب معادلة فيها علامة =، مثل 3x + 4y = 12', 'Write an equation with an = sign, such as 3x + 4y = 12').replace(/3x \+ 4y = 12/, ltr('3x + 4y = 12')) };
        const l = parse(t[0], ['x', 'y']), r = parse(t[1], ['x', 'y']);
        if (l.err || r.err) return { err: l.err || r.err };
        const env = { y: 0 }, f = comp(add(l, mul(NEG, r)), 'x', env), F = (x, y) => { env.y = y; return f(x); }, k = F(0, 0), A = r2(F(1, 0) - k), B = r2(F(0, 1) - k), bad = { err: T('هذه ليست معادلة مستقيم. في معادلة المستقيم يكون x و y من الدرجة الأولى فقط.', 'This is not a straight line. In a line, x and y appear only to the first power.') };
        if (![k, A, B].every(isFinite) || (!A && !B)) return bad;
        for (const [x, y] of [[2.3, 1.7], [-3.1, 4.9], [7.7, -2.2]]) if (!(Math.abs(F(x, y) - (A * x + B * y + k)) < 1e-7 * (1 + Math.abs(A * x) + Math.abs(B * y) + Math.abs(k)))) return bad;
        return { A, B, C: r2(-k) || 0, l, r };
    }
    const cf = (k, v, first) => (k === 0 ? '' : `${k < 0 ? (first ? '−' : ' − ') : first ? '' : ' + '}${Math.abs(k) === 1 ? '' : val(Math.abs(k), 4) + (/class="m[fr]"/.test(val(Math.abs(k), 4)) ? TH : '')}<i>${v}</i>`), gen = (A, B, C) => `${cf(A, 'x', true)}${cf(B, 'y', !A)} = ${val(C, 4)}`;
    const yForm = L => (L.v ? `<i>x</i> = ${val(L.x, 4)}` : `<i>y</i> = ${lineY(L.m, L.c)}`), perp = L => (L.v ? { m: 0 } : L.m === 0 ? { v: true } : { m: -1 / L.m }), thru = (L, p) => (L.v ? { v: true, x: p[0] } : { m: L.m, c: r2(p[1] - L.m * p[0]) || 0 }), lDeg = L => (L.v ? 90 : upTo180(L.m)), dg = v => `${sig(v, 4)}°`;
    // خطوات معادلة النقطة والميل
    const psRows = (L, p, i) => { const g = L.v ? null : lineG(L.m, L.c), s = L.v ? '' : `${it('y')}${minus(p[1])} = ${br(L.m)} · ${xMinus('x', p[0])}`; return L.v ? [Qe(`<b><i>x</i> = ${val(p[0], 4)}</b>`)] : [Qe(`${it('y')} − ${sb('y', i || 1)} = ${it('m')}(${it('x')} − ${sb('x', i || 1)})`), Qe(s), Qe(`<b>${yForm(L)}</b>`)].concat(g ? [Qe(`<b>${g}</b>`)] : []); };
    // مستقيم على الرسم، ومقبض نقطة تنسحب
    const drawL = (G, L, cls) => (L.v ? `<path class="${cls}" d="M${f1(G.X(L.x))} 0V${G.h}"/>` : G.line(L.m, 0, L.c, cls)), grab = (G, p, i, cls, name) => { const x = f1(G.X(p[0])), y = f1(G.Y(p[1])), up = G.Y(p[1]) > 30; return `<circle class="mg-hl" cx="${x}" cy="${y}" r="12"/><circle class="mg-p ${cls}" cx="${x}" cy="${y}" r="6.5"/><text class="uc-l ${cls}" x="${f1(clamp(+x + 13, 13, G.w - 16))}" y="${f1(+y + (up ? -10 : 21))}" text-anchor="start">${name}</text><circle class="uc-h" data-h="${i}" cx="${x}" cy="${y}" r="24"/>`; };
    const dragPts = (box, G, set, done) => dragBox(box, e => { const h = e.target.closest('[data-h]'); if (!h) return null; const i = +h.getAttribute('data-h'); return { move(ev) { const [px, py] = svgPt(box, ev), s = STEP(G.r[1] - G.r[0], G.w / 48) / 2, f = (v, a, b) => r2(clamp(Math.round(v / s) * s, Math.ceil(a / s) * s, Math.floor(b / s) * s)); set(i, [f(G.x(px), G.r[0], G.r[1]), f(G.y(py), G.r[2], G.r[3])]); }, end() { if (done) done(); } }; });
    const pf = (k, n, p) => `<div class="mt-pt"><b class="ltr">${n}</b>${nfield(k + 'x', '<i>x</i>', numTxt(p[0]), `${n}: x`)}${nfield(k + 'y', '<i>y</i>', numTxt(p[1]), `${n}: y`)}</div>`;
    const putPt = (root, k, p) => { putNum(root, k + 'x', numTxt(p[0])); putNum(root, k + 'y', numTxt(p[1])); };
    // خانة معادلة كاملة (بيها =)
    const eqField = (k, v, label) => `<div class="mt-f"><div class="mt-in"><input class="inp ltr" data-q="${k}" type="text" autocapitalize="none" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" value="${esc(nice1(v))}" aria-label="${esc(label)}"></div><div class="mt-pv" data-qv="${k}"></div></div>`;
    const readEq = (root, k, quiet) => { const i = root.querySelector(`[data-q="${k}"]`), pv = root.querySelector(`[data-qv="${k}"]`), r = lineEq(i.value); i.classList.toggle('bad', !!r.err); pv.classList.toggle('err', !!r.err); pv.innerHTML = r.err ? `<span>${r.err}</span>` : `<span class="ltr mx">${H(r.l)} = ${H(r.r)}</span>`; return quiet || !r.err ? r : null; };
    const bindEq = (root, set) => { root.addEventListener('input', e => { const k = e.target.getAttribute('data-q'); if (!k) return; const r = readEq(root, k); if (r) set(k, r, e.target.value); }); root.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('[data-q]')) e.target.blur(); }); };
    const ofEq = r => (r.B === 0 ? { v: true, x: r2(r.C / r.A) || 0 } : { m: r2(-r.A / r.B) || 0, c: r2(r.C / r.B) || 0 });
    // خطوات استخراج الميل من المعادلة
    const isoRows = r => {
        if (!r.B) return [[T('لا يوجد y في المعادلة، فالمستقيم عمودي وميله غير معرّف:', 'There is no y in the equation, so the line is vertical and its slope is undefined:'), Qe(`<i>x</i> = ${val(r.C / r.A, 4)}`)]];
        const L = ofEq(r), rhs = `${r.C || !r.A ? val(r.C, 4) : ''}${r.A ? (r.C ? cf(-r.A, 'x', false) : cf(-r.A, 'x', true)) : ''}`, rows = [], done = r.l.k === 'v' && r.l.n === 'y';
        if (r.B !== 1) rows.push(Qe(`${cf(r.B, 'y', true)} = ${rhs}`), Qe(`<i>y</i> = ${FRAC(rhs, val(r.B, 4))}`));
        return [[done ? T(`المعادلة جاهزة بالصورة ${M('<i>y</i> = <i>mx</i> + <i>c</i>')}، فالميل هو معامل x:`, `The equation is already in the form ${M('<i>y</i> = <i>mx</i> + <i>c</i>')}, so the slope is the coefficient of x:`) : T('نعزل y في طرف وحده، فيكون الميل هو معامل x:', 'Isolate y on one side. The slope is then the coefficient of x:'), rows.concat(Qe(`<i>y</i> = ${lineY(L.m, L.c)}`), Qe(`<i>m</i> = <b>${valB(L.m)}</b>`))]];
    };
    const SLP = [['a', T('مثال 1', 'Example 1'), 'pp', { A: [2, 1], B: [-1, 3] }], ['b', T('مثال 3 – أ', 'Example 3 a'), 'pm', { A: [-1, 3], m: -2 }], ['c', T('مثال 3 – ب', 'Example 3 b'), 'pp', { A: [-2, 0], B: [2, -2] }], ['d', T('مثال 4', 'Example 4'), 'eq', { eq: '3x+4y=12' }], ['f', T('مثال 6', 'Example 6'), 'eq', { eq: '√3x+y=-3' }], ['g', T('مثال 7', 'Example 7'), 'pa', { A: [1, 4], a: 60 }], ['v', T('مستقيم عمودي', 'Vertical line'), 'pp', { A: [2, -1], B: [2, 3] }]];
    function slopeTab(b) {
        let G = null, E0 = null;
        b.innerHTML = `<div class="card lab-bench"><div data-ch></div>${zoomBar()}<div data-rd></div></div>` + card('', `<div class="lab-lbl">${T('المعلوم', 'What is given')}</div>${segBtns('mini', [['pp', T('نقطتان', 'Two points')], ['pm', T('نقطة وميل', 'Point + slope')], ['pa', T('نقطة وزاوية', 'Point + angle')], ['eq', T('معادلة', 'Equation')]], SL.mode)}<div data-in></div>${preChips(SLP.map(p => [p[0], p[1]]))}`, { cls: 'lab-ctl' }) +
            card(SOLVE(), '<div data-st></div>', { side: 1, cls: 'lab-res' }) + card(TEST(), '<div data-quiz></div>', { pic: 'slope' }) +
            idea(T('الميل يقيس انحدار المستقيم: كم يرتفع y حين يزيد x بمقدار واحد. الميل الموجب يصعد إلى اليمين، والسالب ينزل، والصفر أفقي، والمستقيم العمودي ميله غير معرّف. وهو نفسه ظل الزاوية التي يصنعها المستقيم مع محور x الموجب.', 'Slope measures steepness: how much y rises when x increases by one. A positive slope rises to the right, a negative one falls, zero is horizontal, and a vertical line has no defined slope. It is also the tangent of the angle the line makes with the positive x-axis.'));
        const $ = q => b.querySelector(q), ctl = $('.lab-ctl'), box = $('[data-ch]');
        const line = () => { const { A, B } = SL; if (SL.mode === 'pp') return A[0] === B[0] ? { v: true, x: A[0], same: A[1] === B[1] } : thru({ m: r2((B[1] - A[1]) / (B[0] - A[0])) || 0 }, A); if (SL.mode === 'eq') return ofEq(E0); const a = SL.a; if (SL.mode === 'pa') return a === 90 ? { v: true, x: A[0] } : thru({ m: r2(Math.tan(a * RAD)) || 0 }, A); return thru({ m: SL.m }, A); };
        const pts = () => (SL.mode === 'pp' ? [SL.A, SL.B] : SL.mode === 'eq' ? [] : [SL.A]);
        const cut = L => ({ x: L.v ? L.x : L.m === 0 ? null : r2(-L.c / L.m) || 0, y: L.v ? null : L.c });
        const rd = () => { const L = line(), c = cut(L); $('[data-rd]').innerHTML = `<div class="lt-rd mt-rd">${[[L.v ? `<span class="mt-un">${T('غير معرّف', 'undefined')}</span>` : val(L.m, 4), T('الميل', 'slope') + ' ' + M('<i>m</i>'), 'c0'], [dg(lDeg(L)), T('الزاوية', 'angle') + ' ' + M('Φ'), 'c3'], [c.x === null ? '—' : val(c.x, 4), T('يقطع محور x', 'x-intercept'), ''], [c.y === null ? '—' : val(c.y, 4), T('يقطع محور y', 'y-intercept'), '']].map(([v, t, k]) => `<div><b class="ltr mx ${k}">${v}</b><span>${t}</span></div>`).join('')}</div>`; };
        const st = () => {
            const L = line(), { A, B, mode } = SL, R0 = [], c = cut(L), p = perp(L), dy = B[1] - A[1];
            if (mode === 'pp' && L.same) { setSt($('[data-st]'), [[T('النقطتان متطابقتان، ونقطة واحدة لا تحدد مستقيمًا. حرّك إحداهما.', 'The two points are the same, and one point does not fix a line. Move one of them.')]]); return; }
            if (mode === 'pp') R0.push([T('الميل هو فرق الصادات مقسومًا على فرق السينات:', 'The slope is the change in y over the change in x:'), [Qe(`<i>m</i> = ${FRAC('Δ<i>y</i>', 'Δ<i>x</i>')} = ${FRAC(`${sb('y', 2)} − ${sb('y', 1)}`, `${sb('x', 2)} − ${sb('x', 1)}`)}`), Qe(`<i>m</i> = ${FRAC(dif(B[1], A[1]), dif(B[0], A[0]))} = ${L.v ? FRAC(val(dy, 4), '0') : `<b>${valB(L.m)}</b>`}`)], L.v ? T('القسمة على صفر غير معرّفة، فالمستقيم عمودي ولا ميل له.', 'Division by zero is undefined, so the line is vertical and has no slope.') : '']);
            if (mode === 'pm') R0.push([T('الميل معلوم، والمستقيم يمر بالنقطة:', 'The slope is known, and the line passes through the point:'), Qe(`<i>m</i> = <b>${valB(L.m)}</b> ,&nbsp; ${sb('P', 1)}${ptV(A)}`)]);
            if (mode === 'pa') R0.push([T('الميل هو ظل الزاوية مع محور x الموجب:', 'The slope is the tangent of the angle with the positive x-axis:'), Qe(L.v ? `<i>m</i> = tan 90° = ∞` : `<i>m</i> = tan ${dg(SL.a)} = <b>${valB(L.m)}</b>`), L.v ? T('الزاوية قائمة، فالمستقيم عمودي وميله غير معرّف.', 'The angle is a right angle, so the line is vertical and its slope is undefined.') : '']);
            if (mode === 'eq') R0.push(...isoRows(E0)); else R0.push([L.v ? T('معادلة المستقيم العمودي:', 'Equation of the vertical line:') : T('نكتب المعادلة من النقطة والميل ثم نرتّبها:', 'Write the equation from the point and the slope, then tidy it:'), psRows(L, A)]);
            if (mode !== 'pa' && !L.v) R0.push([T('زاوية المستقيم مع محور x الموجب:', 'Angle of the line with the positive x-axis:'), ...phiRow(L.m)]);
            if (!L.v) { const q = []; if (c.x !== null) q.push(Qe(`<i>y</i> = 0 &nbsp;⇒&nbsp; <i>x</i> = <b>${val(c.x, 4)}</b>`)); q.push(Qe(`<i>x</i> = 0 &nbsp;⇒&nbsp; <i>y</i> = <b>${val(c.y, 4)}</b>`)); R0.push([T('نقطتا التقاطع مع المحورين:', 'Where the line crosses the axes:'), q]); }
            R0.push([T('ميل المستقيم الموازي يساوي الميل نفسه، وميل العمودي سالب مقلوبه:', 'A parallel line has the same slope. A perpendicular line has the negative reciprocal:'), Qe(L.v ? `${sb('m', '⊥')} = 0` : p.v ? T('العمودي عليه مستقيم رأسي', 'its perpendicular is vertical') : `${sb('m', '⊥')} = −${FRAC('1', '<i>m</i>')} = <b>${valB(p.m)}</b>`)]);
            setSt($('[data-st]'), R0);
        };
        const inputs = () => {
            const m = SL.mode;
            $('[data-in]').innerHTML = (m === 'pp' ? pf('a', 'A', SL.A) + pf('b', 'B', SL.B) : m === 'eq' ? eqField('l', SL.eq, T('معادلة المستقيم', 'Equation of the line')) : pf('a', 'A', SL.A) + (m === 'pm' ? nfield('m', '<i>m</i> =', numTxt(SL.m), T('الميل', 'Slope')) : slider('ang', T('الزاوية مع محور x', 'Angle with the x-axis'), 0, 179, 1, SL.a)));
            if (m === 'pa') { out(b, 'ang', SL.a + '°'); bindSliders($('[data-in]'), (k, v) => { SL.a = v; out(b, k, v + '°'); mark(b, () => false); }, () => upd()); }
            if (m === 'eq') E0 = readEq(ctl, 'l', true);
            if (E0 && E0.err) { SL.eq = '3x+4y=12'; E0 = lineEq(SL.eq); }
        };
        const fit0 = () => { const L = line(), c = cut(L), P0 = pts().slice(); if (!P0.length || SL.mode !== 'pp') { if (c.x !== null) P0.push([c.x, 0]); if (c.y !== null) P0.push([0, c.y]); } const near = P0.filter(p => Math.abs(p[0]) < 1e4 && Math.abs(p[1]) < 1e4); SL.r = around(near.length ? near : [[0, 0]], 9); };
        const upd = () => { G.over(); rd(); st(); }, all = () => { fit0(); G.set(SL.r); rd(); st(); };
        G = chart(box, {
            r: SL.r, k: 0.8, eq: true, label: T('المستقيم على المحاور', 'The line on the axes'), ax: ['<tspan class="it">x</tspan>', '<tspan class="it">y</tspan>'],
            over: G => {
                const L = line(), { A, B } = SL, c = cut(L);
                if (L.same) return grab(G, A, 0, 'c1', 'A') + grab(G, B, 1, 'c2', 'B');
                let s = '';
                if (SL.mode === 'pp' && !L.v && B[1] !== A[1]) { const [p, q] = A[0] < B[0] ? [A, B] : [B, A], X0 = G.X(p[0]), X1 = G.X(q[0]), Y0 = G.Y(p[1]), Y1 = G.Y(q[1]); s += `<path class="mg-t3" d="M${f1(X0)} ${f1(Y0)}H${f1(X1)}V${f1(Y1)}z"/>${X1 - X0 > 30 ? `<text class="uc-l c2" x="${f1((X0 + X1) / 2)}" y="${f1(Y0 + (q[1] > p[1] ? 16 : -7))}" text-anchor="middle">${numTxt(r2(q[0] - p[0]))}</text>` : ''}${Math.abs(Y1 - Y0) > 24 && X1 < G.w - 34 ? `<text class="uc-l c2" x="${f1(X1 + 7)}" y="${f1((Y0 + Y1) / 2 + 4)}">${numTxt(r2(q[1] - p[1]))}</text>` : ''}`; }
                s += drawL(G, L, 'mg-c c0');
                if (c.x !== null && !L.v && L.m !== 0 && G.X(c.x) > 6 && G.X(c.x) < G.w - 40 && G.Y(0) > 30 && G.Y(0) < G.h - 6) { const a = lDeg(L) * RAD, x = G.X(c.x), y = G.Y(0), R0 = 24; s += `<path class="uc-a" d="M${f1(x + R0)} ${f1(y)}A${R0} ${R0} 0 0 0 ${f1(x + R0 * Math.cos(a))} ${f1(y - R0 * Math.sin(a))}"/>` + (G.dot(c.x, 0, 'mg-o c0', 4)); }
                if (c.y !== null && !(c.x === 0)) s += G.dot(0, c.y, 'mg-o c0', 4);
                return s + (SL.mode === 'eq' ? '' : grab(G, A, 0, 'c1', 'A') + (SL.mode === 'pp' ? grab(G, B, 1, 'c2', 'B') : ''));
            }, moved: G => { SL.r = G.r.slice(); }
        });
        dragPts(box, G, (i, p) => { const k = i ? 'B' : 'A'; if (SL[k][0] === p[0] && SL[k][1] === p[1]) return; SL[k] = p; putPt(ctl, i ? 'b' : 'a', p); mark(b, () => false); G.over(); rd(); later(); });
        const later = each(b, st);
        bindSeg(ctl.querySelector('.seg'), m => { if (m === SL.mode) return; const L = SL.mode === 'eq' && !E0 ? null : line(); if (L && !L.v) { if (m === 'pm') SL.m = L.m; if (m === 'pa') SL.a = Math.round(lDeg(L)) % 180; } SL.mode = m; mark(b, () => false); inputs(); all(); });
        bindNum(ctl, (k, v) => { if (k === 'm') SL.m = v; else SL[k[0] === 'a' ? 'A' : 'B'][k[1] === 'x' ? 0 : 1] = v; mark(b, () => false); all(); }, (k, v) => isFinite(v) && Math.abs(v) < 1e5);
        bindEq(ctl, (k, r, s) => { E0 = r; SL.eq = s; mark(b, () => false); all(); });
        bindZoom(b, G, () => { fit0(); G.set(SL.r); });
        bindPre(b, id => { const p = SLP.find(q => q[0] === id); SL.mode = p[2]; Object.keys(p[3]).forEach(k => { SL[k] = Array.isArray(p[3][k]) ? p[3][k].slice() : p[3][k]; }); ctl.querySelectorAll('.seg button').forEach(x => x.classList.toggle('on', x.getAttribute('data-v') === SL.mode)); inputs(); all(); mark(b, q => q === id); });
        quizBox($('[data-quiz]'), SL.q, slopeQuiz);
        inputs(); all(); mark(b, q => { const p = SLP.find(z => z[0] === q); return p[2] === SL.mode && Object.keys(p[3]).every(k => String(p[3][k]) === String(SL[k])); });
    }
    const iR = (a, b) => a + rnd(b - a + 1);
    function slopeQuiz() {
        const t = rnd(6), x1 = iR(-4, 3), y1 = iR(-4, 4), dx = iR(1, 5), dy = pick([-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6]), m = dy / dx, A = [x1, y1], B = [x1 + dx, y1 + dy], v = x => `<span class="mx">${val(x)}</span>`;
        if (t === 0) return Object.assign(mix(v(m), [1 / m, -m, -1 / m, m + 1, m + 2, m - 2].filter(x => Math.abs(x - m) > 1e-9).map(v)), { h: `<p class="q">${T('ما ميل المستقيم المار بالنقطتين؟', 'What is the slope of the line through these points?')}</p>${ME(`<i>A</i>${ptT(A)} , <i>B</i>${ptT(B)}`, 'mt-big')}`, why: ME(`<i>m</i> = ${FRAC(dif(B[1], A[1]), dif(B[0], A[0]))} = <b>${val(m)}</b>`) });
        if (t === 1) { const a = iR(2, 6), c = pick([1, 2, 3, 4, 5, -2, -3, -4]), k = a * Math.abs(c), g = gen(a, c, k), s = -a / c; return Object.assign(mix(v(s), [-s, 1 / s, -1 / s, a, s + 1, s - 2, s + 2].filter(x => Math.abs(x - s) > 1e-9).map(v)), { h: `<p class="q">${T('ما ميل هذا المستقيم؟', 'What is the slope of this line?')}</p>${ME(g, 'mt-big')}`, why: T('نعزل y، فيكون الميل هو معامل x:', 'Isolate y. The slope is the coefficient of x:') + ME(`<i>y</i> = ${lineY(s, k / c)}`) }); }
        if (t === 2) return Object.assign(mix(v(-1 / m), [m, -m, 1 / m, -1 / m + 1, -1 / m + 2, -1 / m - 1].filter(x => Math.abs(x + 1 / m) > 1e-9).map(v)), { h: `<p class="q">${T(`مستقيم ميله ${M(val(m))}. ما ميل المستقيم العمودي عليه؟`, `A line has slope ${M(val(m))}. What is the slope of a line perpendicular to it?`)}</p>`, why: ME(`${sb('m', 1)} · ${sb('m', 2)} = −1 &nbsp;⇒&nbsp; ${sb('m', 2)} = <b>${val(-1 / m)}</b>`) });
        if (t === 3) { const a = pick([30, 45, 60, 120, 135, 150]); return angQ(a, Math.tan(a * RAD), v); }
        if (t === 4) { const L = thru({ m: pick([-3, -2, -1, 2, 3, 4]) }, A), o = [thru({ m: -L.m }, A), { m: L.m, c: -L.c }, { m: L.m, c: L.c + L.m }, { m: L.m, c: y1 }, thru({ m: L.m }, [y1, x1]), { m: L.m, c: L.c + 2 }, { m: L.m, c: L.c - 3 }].filter(q => q.m !== L.m || q.c !== L.c).map(q => M(yForm(q))); return Object.assign(mix(M(yForm(L)), [...new Set(o)]), { h: `<p class="q">${T(`ما معادلة المستقيم المار بالنقطة ${M(ptT(A))} وميله ${M(mn(L.m))}؟`, `What is the equation of the line through ${M(ptT(A))} with slope ${M(mn(L.m))}?`)}</p>`, why: ME(`<i>y</i>${minus(y1)} = ${br(L.m)} · ${xMinus('x', x1)}`) + ME(`<b>${yForm(L)}</b>`) }); }
        const k = pick([2, 3, 4, -2, -3]), c = pick([2, 4, 6, -6, 12, -12]) * (Math.abs(k) === 3 ? 1 : 1) * (Math.abs(k) === 4 ? 2 : 1), x0 = -c / k;
        return Object.assign(mix(v(x0), [c, -c, -x0, k, c / k + 1].filter(x => Math.abs(x - x0) > 1e-9).map(v)), { h: `<p class="q">${T('عند أي قيمة لـ x يقطع هذا المستقيم محور x؟', 'At which x does this line cross the x-axis?')}</p>${ME(`<i>y</i> = ${lineY(k, c)}`, 'mt-big')}`, why: T('على محور x تكون y = 0:', 'On the x-axis y = 0:').replace('y = 0', ltr('y = 0')) + ME(`0 = ${lineY(k, c)} &nbsp;⇒&nbsp; <i>x</i> = <b>${val(x0)}</b>`) });
    }
    // سؤال الزاوية: من الزاوية للميل أو بالعكس
    function angQ(a, s, v) {
        const A = [30, 45, 60, 120, 135, 150].filter(x => x !== a).sort(() => Math.random() - 0.5), why = ME(`<i>m</i> = tan ${a}° = <b>${val(s)}</b>`) + (a > 90 ? T('الزاوية منفرجة، فالميل سالب.', 'The angle is obtuse, so the slope is negative.') : '');
        if (rnd(2)) return Object.assign(mix(v(s), A.map(x => v(Math.tan(x * RAD)))), { h: `<p class="q">${T(`ما ميل المستقيم الذي يصنع زاوية ${a}° مع محور x الموجب؟`, `What is the slope of a line at ${a}° to the positive x-axis?`)}</p>`, why });
        return Object.assign(mix(`${a}°`, A.map(x => `${x}°`)), { h: `<p class="q">${T(`مستقيم ميله ${M(val(s))}. ما زاويته مع محور x الموجب؟`, `A line has slope ${M(val(s))}. What is its angle with the positive x-axis?`)}</p>`, why });
    }

    // ===================================================================== نقطة ومستقيم: الموازي والعمودي ونقطة التقاطع والبعد
    const PNP = [['a', T('مثال 5', 'Example 5'), 'y=x+2', [2, 1]], ['b', '3x + 4y = 12', '3x+4y=12', [5, 4]], ['c', 'y = −2x + 1', 'y=-2x+1', [3, 2]], ['d', T('مستقيم أفقي', 'Horizontal line'), 'y=3', [1, -1]], ['e', T('مستقيم عمودي', 'Vertical line'), 'x=-2', [3, 1]]];
    function distTab(b) {
        let G = null, E0 = null;
        b.innerHTML = `<div class="card lab-bench"><div data-ch></div><div class="lt-key"><i style="--c:var(--m0)"></i>${T('المستقيم', 'Line')}<i style="--c:var(--m1)"></i>${T('الموازي', 'Parallel')}<i style="--c:var(--m2)"></i>${T('العمودي', 'Perpendicular')}<i style="--c:var(--m3)"></i>${T('البعد', 'Distance')}</div><div data-rd></div></div>` +
            card('', `<div class="lab-lbl">${T('معادلة المستقيم', 'Equation of the line')}</div>${eqField('l', SL.L, T('معادلة المستقيم', 'Equation of the line'))}${pf('p', 'P', SL.P)}${preChips(PNP.map(p => [p[0], /[ء-ي]|Ex|line/.test(p[1]) ? p[1] : M(p[1].replace(/[xy]/g, '<i>$&</i>'))]))}`, { cls: 'lab-ctl' }) +
            card(SOLVE(), '<div data-st></div>', { side: 1, cls: 'lab-res' }) + card(TEST(), '<div data-quiz></div>', { pic: 'slope' }) +
            idea(T('أقصر طريق من النقطة إلى المستقيم هو العمودي عليه. لذلك نكتب معادلة العمودي المار بالنقطة، ونجد أين يقطع المستقيم، ثم نحسب المسافة بين النقطتين. اسحب النقطة P وراقب كيف يتغير البعد.', 'The shortest way from a point to a line is the perpendicular. So write the perpendicular through the point, find where it meets the line, then take the distance between the two points. Drag P and watch the distance change.'));
        const $ = q => b.querySelector(q), ctl = $('.lab-ctl'), box = $('[data-ch]');
        const calc = () => { const L = ofEq(E0), P0 = SL.P, a = thru(L, P0), n = thru(perp(L), P0), D0 = E0.A * E0.A + E0.B * E0.B, k = (E0.A * P0[0] + E0.B * P0[1] - E0.C) / D0, Q = [r2(P0[0] - E0.A * k) || 0, r2(P0[1] - E0.B * k) || 0]; return { L, a, n, Q, k, d: Math.abs(k) * Math.sqrt(D0) }; };
        const dV = (d, r) => { const q = r * r, f = asFrac(q, 200); return exact(d) || !f || f.q === 1 ? valB(d) : `${ROOT(H(N(f.p, f.q)))} ≈ ${sig(d, 5)}`; };
        const rd = () => { const c = calc(); $('[data-rd]').innerHTML = `<div class="lt-rd mt-rd uc-3">${[[val(c.d, 4), T('البعد', 'distance') + ' ' + M('<i>d</i>'), 'c3'], [ptT(c.Q.map(v => +v.toPrecision(4))), T('نقطة التقاطع', 'foot') + ' ' + M('<i>Q</i>'), 'c2'], [c.L.v ? '—' : val(c.L.m, 4), T('ميل المستقيم', 'slope'), 'c0']].map(([v, t, k]) => `<div><b class="ltr mx ${k}">${v}</b><span>${t}</span></div>`).join('')}</div>`; };
        const st = () => {
            const { L, a, n, Q, d } = calc(), P0 = SL.P, R0 = isoRows(E0), dx = r2(Q[0] - P0[0]), dy = r2(Q[1] - P0[1]), on = d < 1e-9;
            R0.push([T('الموازي المار بالنقطة P له الميل نفسه:', 'The parallel through P has the same slope:'), psRows(a, P0)], [L.v || L.m === 0 ? T('العمودي عليه يمر بالنقطة P ويوازي المحور الآخر:', 'The perpendicular through P is parallel to the other axis:') : T('العمودي المار بالنقطة P ميله سالب المقلوب:', 'The perpendicular through P has the negative reciprocal slope:'), L.v || L.m === 0 ? Qe(`<b>${yForm(n)}</b>`) : [Qe(`${sb('m', '⊥')} = −${FRAC('1', '<i>m</i>')} = ${val(n.m)}`)].concat(psRows(n, P0).slice(1))]);
            R0.push([T('نقطة التقاطع Q: نساوي المعادلتين ونحل:', 'Intersection point Q: set the two equations equal and solve:'), L.v || L.m === 0 ? Qe(`<b><i>Q</i>${ptV(Q)}</b>`) : [Qe(`${lineY(L.m, L.c)} = ${lineY(n.m, n.c)}`), Qe(`<i>x</i> = ${val(Q[0], 4)} ,&nbsp; <i>y</i> = ${val(Q[1], 4)}`), Qe(`<b><i>Q</i>${ptV(Q)}</b>`)]]);
            R0.push([T('البعد هو المسافة بين P و Q:', 'The distance is the length from P to Q:'), [Qe(`<i>d</i> = ${ROOT(`(${sb('x', 'Q')} − ${sb('x', 'P')})<sup>2</sup> + (${sb('y', 'Q')} − ${sb('y', 'P')})<sup>2</sup>`)}`), Qe(`<i>d</i> = ${ROOT(`${PAR(val(dx, 4))}<sup${supUp(val(dx, 4))}>2</sup> + ${PAR(val(dy, 4))}<sup${supUp(val(dy, 4))}>2</sup>`)}`), Qe(`<i>d</i> = <b>${dV(d, d)}</b>`)], on ? T('البعد صفر، فالنقطة تقع على المستقيم نفسه.', 'The distance is zero, so the point lies on the line itself.') : '']);
            const s = E0.A * P0[0] + E0.B * P0[1] - E0.C;
            R0.push([T('التحقق بالقانون المباشر:', 'Check with the direct formula:'), [Qe(`<i>d</i> = ${FRAC(`|<i>A</i>${sb('x', 'P')} + <i>B</i>${sb('y', 'P')} − <i>C</i>|`, ROOT('<i>A</i><sup>2</sup> + <i>B</i><sup>2</sup>'))}`), Qe(`<i>d</i> = ${FRAC(`|${val(r2(s), 4)}|`, ROOT(val(r2(E0.A * E0.A + E0.B * E0.B), 4)))} = <b>${sig(d, 5)}</b>`)]]);
            setSt($('[data-st]'), R0);
        };
        const fit0 = () => { SL.pr = around([SL.P, calc().Q], 8.5); };
        const all = () => { fit0(); G.set(SL.pr); rd(); st(); }, later = each(b, st);
        G = chart(box, {
            r: SL.pr, k: 0.84, eq: true, label: T('النقطة والمستقيم', 'The point and the line'), ax: ['<tspan class="it">x</tspan>', '<tspan class="it">y</tspan>'],
            over: G => {
                const { L, a, n, Q, d } = calc(), P0 = SL.P, on = d < 1e-9, X = G.X(Q[0]), Y = G.Y(Q[1]), h = Math.hypot(G.X(P0[0]) - X, G.Y(P0[1]) - Y) || 1, ux = (G.X(P0[0]) - X) / h * 10, uy = (G.Y(P0[1]) - Y) / h * 10;
                return (on ? '' : drawL(G, a, 'mg-l c1 d')) + drawL(G, n, 'mg-l c2 d') + drawL(G, L, 'mg-c c0') + (on ? '' : `<path class="uc-s c3" d="M${f1(X)} ${f1(Y)}L${G.P(...P0)}"/>${h > 24 ? `<path class="uc-m" d="M${f1(X + ux)} ${f1(Y + uy)}l${f1(-uy)} ${f1(ux)}l${f1(-ux)} ${f1(-uy)}"/>` : ''}<text class="uc-l c3" x="${f1((X + G.X(P0[0])) / 2 + (uy > 0 ? 9 : 9))}" y="${f1((Y + G.Y(P0[1])) / 2 + (ux * uy < 0 ? 16 : -6))}">${sig(d, 3)}</text>`) + G.dot(...Q, 'mg-p c2', 5.5) + `<text class="uc-l c2" x="${f1(X + (ux > 0 ? -12 : 12))}" y="${f1(Y + (uy > 0 ? -9 : 19))}" text-anchor="${ux > 0 ? 'end' : 'start'}"><tspan class="it">Q</tspan></text>` + grab(G, P0, 0, 'c3', 'P');
            }
        });
        dragPts(box, G, (i, p) => { if (SL.P[0] === p[0] && SL.P[1] === p[1]) return; SL.P = p; putPt(ctl, 'p', p); mark(b, () => false); G.over(); rd(); later(); });
        bindNum(ctl, (k, v) => { SL.P[k[1] === 'x' ? 0 : 1] = v; mark(b, () => false); all(); }, (k, v) => isFinite(v) && Math.abs(v) < 1e5);
        bindEq(ctl, (k, r, s) => { E0 = r; SL.L = s; mark(b, () => false); all(); });
        bindPre(b, id => { const p = PNP.find(q => q[0] === id); SL.L = p[2]; SL.P = p[3].slice(); ctl.querySelector('[data-q]').value = nice1(SL.L); E0 = readEq(ctl, 'l', true); putPt(ctl, 'p', SL.P); all(); mark(b, q => q === id); });
        quizBox($('[data-quiz]'), SL.pq, distQuiz);
        E0 = readEq(ctl, 'l', true); if (E0.err) { SL.L = 'y=x+2'; ctl.querySelector('[data-q]').value = SL.L; E0 = readEq(ctl, 'l', true); }
        all(); mark(b, q => { const p = PNP.find(z => z[0] === q); return p[2] === SL.L && String(p[3]) === String(SL.P); });
    }
    function distQuiz() {
        const v = x => `<span class="mx">${val(x)}</span>`, t = rnd(3), P0 = [iR(-4, 5), iR(-4, 5)];
        if (t === 0) { const [A, B, h] = pick([[3, 4, 5], [4, 3, 5], [6, 8, 10], [5, 12, 13], [4, -3, 5], [3, -4, 5]]), d = iR(1, 4), C = A * P0[0] + B * P0[1] - pick([-1, 1]) * d * h; return Object.assign(mix(v(d), [d * h, d + 1, d / h, d + 2, h].filter(x => x !== d).map(v)), { h: `<p class="q">${T(`ما بعد النقطة ${M(ptT(P0))} عن هذا المستقيم؟`, `How far is ${M(ptT(P0))} from this line?`)}</p>${ME(gen(A, B, C), 'mt-big')}`, why: ME(`<i>d</i> = ${FRAC(`|${val(A * P0[0] + B * P0[1] - C)}|`, ROOT(val(A * A + B * B)))} = ${FRAC(val(d * h), val(h))} = <b>${val(d)}</b>`) }); }
        const m = pick([-3, -2, 2, 3, 4]), L = { m, c: iR(-4, 5) }, par = t === 1, R0 = par ? thru(L, P0) : thru(perp(L), P0), o = [par ? thru(perp(L), P0) : thru(L, P0), thru({ m: -R0.m }, P0), { m: R0.m, c: L.c === R0.c ? L.c + 1 : L.c }, { m: R0.m, c: R0.c + 2 }].filter(q => q.m !== R0.m || Math.abs(q.c - R0.c) > 1e-9).map(q => M(yForm(q)));
        return Object.assign(mix(M(yForm(R0)), [...new Set(o)]), { h: `<p class="q">${par ? T(`أي مستقيم يمر بالنقطة ${M(ptT(P0))} ويوازي المستقيم الآتي؟`, `Which line passes through ${M(ptT(P0))} and is parallel to this one?`) : T(`أي مستقيم يمر بالنقطة ${M(ptT(P0))} ويعامد المستقيم الآتي؟`, `Which line passes through ${M(ptT(P0))} and is perpendicular to this one?`)}</p>${ME(yForm(L), 'mt-big')}`, why: (par ? T('الميل نفسه، ثم نعوّض بالنقطة:', 'Same slope, then use the point:') : T('الميل سالب المقلوب، ثم نعوّض بالنقطة:', 'Negative reciprocal slope, then use the point:')) + ME(`<i>m</i> = ${val(R0.m)}`) + ME(`<b>${yForm(R0)}</b>`) });
    }

    // ===================================================================== هل تقع النقاط على استقامة واحدة؟
    const COP = [['a', T('مثال 2 – أ', 'Example 2 a'), [[1, 0], [0, 1], [2, 1]]], ['b', T('مثال 2 – ب', 'Example 2 b'), [[-3, -2], [-2, 0], [-1, 2], [1, 6]]], ['c', T('ثلاث نقاط', 'Three points'), [[-2, 3], [0, 2], [4, 0]]]], NM = ['A', 'B', 'C', 'D'];
    function lineTab(b) {
        let G = null;
        b.innerHTML = `<div class="card lab-bench"><div data-ch></div><div data-rd></div></div>` + card('', `<div data-in></div>${preChips(COP.map(p => [p[0], p[1]]))}`, { cls: 'lab-ctl' }) + card(SOLVE(), '<div data-st></div>', { side: 1, cls: 'lab-res' }) + card(TEST(), '<div data-quiz></div>', { pic: 'slope' }) +
            idea(T('إذا كان الميل بين كل نقطتين متتاليتين هو نفسه، فالنقاط كلها على مستقيم واحد. ويكفي أن يختلف ميل واحد حتى تخرج النقاط عن الاستقامة.', 'If the slope between each pair of neighbouring points is the same, all the points lie on one line. One different slope is enough to break it.'));
        const $ = q => b.querySelector(q), ctl = $('.lab-ctl'), box = $('[data-ch]'), P0 = () => SL.C, sl = () => P0().slice(1).map((p, i) => { const a = P0()[i], dx = r2(p[0] - a[0]), dy = r2(p[1] - a[1]); return { a, b: p, dx, dy, m: dx ? r2(dy / dx) || 0 : null, same: !dx && !dy }; }), ok = () => { const s = sl().filter(x => !x.same); return s.every(x => (x.m === null ? s[0].m === null : s[0].m !== null && Math.abs(x.m - s[0].m) < 1e-9)); };
        const rd = () => { $('[data-rd]').innerHTML = `<div class="uc-an"><b class="${ok() ? 'c3' : 'no'}">${ok() ? T('النقاط على استقامة واحدة', 'The points are collinear') : T('النقاط ليست على استقامة واحدة', 'The points are not collinear')}</b></div>`; };
        const st = () => {
            const s = sl(), R0 = s.map((x, i) => { const n = NM[i] + NM[i + 1]; return [T(`ميل القطعة ${ltr(n)}:`, `Slope of ${n}:`), x.same ? T('النقطتان متطابقتان، فلا يوجد ميل.', 'The two points are the same, so there is no slope.') : Qe(`${sb('m', n)} = ${FRAC(dif(x.b[1], x.a[1]), dif(x.b[0], x.a[0]))} = ${x.m === null ? FRAC(val(x.dy, 4), '0') + ` &nbsp;(${T('عمودي', 'vertical')})` : `<b>${valB(x.m)}</b>`}`)]; }), A = P0()[0], f = s.find(x => !x.same);
            R0.push(ok() ? [T('الميول كلها متساوية، إذن النقاط على استقامة واحدة. ومعادلة المستقيم:', 'All the slopes are equal, so the points are collinear. The line is:'), f ? Qe(`<b>${yForm(f.m === null ? { v: true, x: A[0] } : thru({ m: f.m }, A))}</b>`) : ''] : [T('الميول مختلفة، إذن النقاط ليست على استقامة واحدة:', 'The slopes differ, so the points are not collinear:'), Qe(s.filter(x => !x.same).map(x => (x.m === null ? '∞' : val(x.m, 4))).join(' &nbsp;≠&nbsp; '))]);
            setSt($('[data-st]'), R0.map(r => r.filter(x => x !== '')));
        };
        const inputs = () => { $('[data-in]').innerHTML = P0().map((p, i) => pf('abcd'[i], NM[i], p)).join('') + `<div class="btns mt-b">${P0().length < 4 ? `<button class="btn sm ghost" data-add>${I('plus')} ${T('نقطة رابعة', 'Fourth point')}</button>` : `<button class="btn sm ghost" data-del>${I('x')} ${T('احذف D', 'Remove D')}</button>`}</div>`; };
        const all = () => { SL.cr = around(P0(), 8); G.set(SL.cr); rd(); st(); }, later = each(b, st);
        G = chart(box, {
            r: SL.cr, k: 0.8, eq: true, label: T('النقاط على المحاور', 'The points on the axes'), ax: ['<tspan class="it">x</tspan>', '<tspan class="it">y</tspan>'],
            over: G => { const o = ok(), s = sl(), f = s.find(x => !x.same); return (o && f ? drawL(G, f.m === null ? { v: true, x: P0()[0][0] } : thru({ m: f.m }, P0()[0]), 'mg-l c3') : s.map((x, i) => (x.same ? '' : `<path class="mg-l ${CLR[i]}" d="M${G.P(...x.a)}L${G.P(...x.b)}"/>`)).join('')) + P0().map((p, i) => grab(G, p, i, ['c0', 'c1', 'c2', 'c3'][i], NM[i])).join(''); }
        });
        dragPts(box, G, (i, p) => { const o = P0()[i]; if (o[0] === p[0] && o[1] === p[1]) return; SL.C[i] = p; putPt(ctl, 'abcd'[i], p); mark(b, () => false); G.over(); rd(); later(); });
        bindNum(ctl, (k, v) => { SL.C['abcd'.indexOf(k[0])][k[1] === 'x' ? 0 : 1] = v; mark(b, () => false); all(); }, (k, v) => isFinite(v) && Math.abs(v) < 1e5);
        ctl.addEventListener('click', e => { if (e.target.closest('[data-add]')) { const [p, q] = SL.C.slice(-2); SL.C.push([r2(2 * q[0] - p[0]), r2(2 * q[1] - p[1])]); } else if (e.target.closest('[data-del]')) SL.C.pop(); else return; mark(b, () => false); inputs(); all(); });
        bindPre(b, id => { SL.C = COP.find(q => q[0] === id)[2].map(p => p.slice()); inputs(); all(); mark(b, q => q === id); });
        quizBox($('[data-quiz]'), SL.cq, lineQuiz);
        inputs(); all(); mark(b, q => JSON.stringify(COP.find(z => z[0] === q)[2]) === JSON.stringify(SL.C));
    }
    function lineQuiz() {
        const m = pick([-3, -2, -1, 1, 2, 3]), x = [iR(-4, -1), iR(0, 2), iR(3, 5)], c = iR(-3, 3), y = x.map(v => m * v + c), L = v => `<span class="mx">${mn(v)}</span>`;
        if (rnd(2)) { const good = rnd(2), P0 = x.map((v, i) => [v, y[i] + (good || i !== 2 ? 0 : pick([-2, -1, 1, 2]))]), s = [0, 1].map(i => (P0[i + 1][1] - P0[i][1]) / (P0[i + 1][0] - P0[i][0])), Y = T('نعم', 'Yes'), N0 = T('لا', 'No'); return { h: `<p class="q">${T('هل تقع هذه النقاط على استقامة واحدة؟', 'Are these points collinear?')}</p>${ME(P0.map((p, i) => `<i>${NM[i]}</i>${ptT(p)}`).join(' , '), 'mt-big')}`, o: [Y, N0], ok: good ? 0 : 1, why: ME(`${sb('m', 'AB')} = ${val(s[0])} ,&nbsp; ${sb('m', 'BC')} = ${val(s[1])}`) + (good ? T('الميلان متساويان، فالنقاط على استقامة واحدة.', 'The slopes are equal, so the points are collinear.') : T('الميلان مختلفان، فالنقاط ليست على استقامة واحدة.', 'The slopes differ, so the points are not collinear.')) }; }
        return Object.assign(mix(L(y[2]), near4(y[2], [y[1] + m, y[1] + x[2], -y[2]]).map(L)), { h: `<p class="q">${T(`ما قيمة ${M('<i>k</i>')} التي تجعل هذه النقاط على استقامة واحدة؟`, `Which value of ${M('<i>k</i>')} makes these points collinear?`)}</p>${ME(`<i>A</i>${ptT([x[0], y[0]])} , <i>B</i>${ptT([x[1], y[1]])} , <i>C</i>(${x[2]} , <i>k</i>)`, 'mt-big')}`, why: ME(`${sb('m', 'AB')} = ${FRAC(dif(y[1], y[0]), dif(x[1], x[0]))} = ${mn(m)}`) + ME(`<i>k</i> = ${mn(y[1])}${m < 0 ? ` + (${mn(m)})` : ` + ${m}`} · ${x[2] - x[1]} = <b>${mn(y[2])}</b>`) });
    }

    // ===================================================================== الأسية واللوغاريتم: المنحنيان المتعاكسان، والقوانين، وحل المعادلات
    const EX = { a: 2, x: 1.5, q: {}, g: 'e', i: '2', la: 2, lx: 3, ly: 2, lq: {}, t: 'x', ea: '2', em: 1, en: 0, eb: 8, ec: 3, ep: 1, er: 1, eq: {} };
    S.exx = 'g';
    const BASES = [['2', '2', 2], ['e', '<i>e</i>', Math.E], ['3', '3', 3], ['10', '10', 10], ['h', '½', 0.5]];
    const aT = a => (Math.abs(a - Math.E) < 1e-9 ? '<i>e</i>' : a === 0.5 ? '½' : Math.abs(a - 1 / 3) < 1e-9 ? '⅓' : mn(+a.toFixed(4))), lnT = a => (Math.abs(a - Math.E) < 1e-9 ? 'ln' : `log<sub>${aT(a)}</sub>`), lg = (a, x) => (a === 10 ? Math.log10(x) : a === 2 ? Math.log2(x) : Math.log(x) / Math.log(a));
    const wrapB = a => (a > 0 && a < 1 && aT(a).length > 1 ? `(${aT(a)})` : aT(a));
    function expTab(b) {
        let G = null;
        b.innerHTML = `<div class="card lab-bench"><div data-ch></div><div class="lt-key" data-ky></div><div data-rd></div></div>` +
            card('', `${msl('a', `${T('الأساس', 'Base')} <span class="mx"><i>a</i></span>`, T('الأساس a', 'Base a'), 0.1, 5, 0.05, EX.a)}${msl('x', '<span class="mx"><i>x</i></span>', 'x', -4, 4, 0.05, EX.x)}${preChips(BASES.map(p => [p[0], M(`<i>a</i> = ${p[1]}`)]))}`, { cls: 'lab-ctl' }) +
            card(T('خصائص الدالتين', 'Properties of the two functions'), '<div data-in></div>', { side: 1, cls: 'lab-res' }) + card(TEST(), '<div data-quiz></div>', { pic: 'expo' }) +
            idea(T('اللوغاريتم هو السؤال المعاكس للأسية: إلى أي قوة نرفع الأساس حتى نحصل على هذا العدد؟ لذلك تتبادل الدالتان الأدوار، ويكون رسم إحداهما صورة الأخرى في مرآة المستقيم y = x. إذا كان الأساس أكبر من واحد فالدالتان متزايدتان، وإذا كان بين صفر وواحد فهما متناقصتان.', 'A logarithm asks the reverse question: to which power must the base be raised to get this number? So the two functions swap roles, and each graph is the mirror image of the other in the line y = x. If the base is greater than one both functions rise. If it is between zero and one both fall.').replace('y = x', ltr('y = x')));
        const $ = q => b.querySelector(q), ctl = $('.lab-ctl');
        const one = () => Math.abs(EX.a - 1) < 1e-9, f = x => Math.pow(EX.a, x), g = x => (x > 0 ? lg(EX.a, x) : NaN);
        const rd = () => {
            const y = f(EX.x), A = wrapB(EX.a);
            $('[data-ky]').innerHTML = `<i style="--c:var(--m0)"></i>${M(`<i>y</i> = ${A}<sup><i>x</i></sup>`)}${one() ? '' : `<i style="--c:var(--m1)"></i>${M(`<i>y</i> = ${lnT(EX.a)} <i>x</i>`)}`}<i style="--c:rgba(148,163,184,.8)"></i>${M('<i>y</i> = <i>x</i>')}`;
            $('[data-rd]').innerHTML = `<div class="lt-rd mt-rd uc-3">${[[mn(K.num6(EX.x)), '<i>x</i>', ''], [sig(y, 5), `${A}<sup><i>x</i></sup>`, 'c0'], [one() ? '—' : mn(K.num6(EX.x)), `${lnT(EX.a)}(${sig(y, 5)})`, 'c1']].map(([v, t, c]) => `<div><b class="ltr mx ${c}">${v}</b><span class="ltr mx">${t}</span></div>`).join('')}</div>`;
            out(b, 'a', Math.abs(EX.a - Math.E) < 1e-9 ? 'e ≈ 2.718' : mn(+EX.a.toFixed(3))); out(b, 'x', mn(K.num6(EX.x)));
        };
        const info = () => {
            const up = EX.a > 1, R0 = T('كل الأعداد الحقيقية', 'all real numbers'), row = (k, a, l) => `<tr><td>${k}</td><td>${a}</td><td>${l}</td></tr>`, p = (x, y) => M(`(${x} , ${y})`);
            $('[data-in]').innerHTML = one() ? `<p class="note lab-note">${T('إذا كان الأساس 1 فالدالة ثابتة: 1 مرفوعًا إلى أي قوة يساوي 1. لذلك لا يُؤخذ الواحد أساسًا للوغاريتم.', 'With base 1 the function is constant: 1 to any power is 1. That is why 1 is never used as the base of a logarithm.')}</p>` :
                `<div class="mt-sc"><table class="lab-tbl mt-pr"><tr><th></th><th>${M(`${wrapB(EX.a)}<sup><i>x</i></sup>`)}</th><th>${M(`${lnT(EX.a)} <i>x</i>`)}</th></tr>${row(T('المجال', 'Domain'), R0, M('<i>x</i> &gt; 0'))}${row(T('المدى', 'Range'), M('<i>y</i> &gt; 0'), R0)}${row(T('يمر بالنقطة', 'Passes through'), p(0, 1), p(1, 0))}${row(T('خط مقارب', 'Asymptote'), M('<i>y</i> = 0'), M('<i>x</i> = 0'))}${row(T('السلوك', 'Behaviour'), up ? T('متزايدة', 'increasing') : T('متناقصة', 'decreasing'), up ? T('متزايدة', 'increasing') : T('متناقصة', 'decreasing'))}${row(M('<i>x</i> → ∞'), M(up ? '→ ∞' : '→ 0'), M(up ? '→ ∞' : '→ −∞'))}${row(up ? M('<i>x</i> → −∞') + ` ${T('أو', 'or')} ` + M('0<sup>+</sup>') : M('<i>x</i> → −∞') + ` ${T('أو', 'or')} ` + M('0<sup>+</sup>'), M(up ? '→ 0' : '→ ∞'), M(up ? '→ −∞' : '→ ∞'))}</table></div>`;
        };
        const upd = () => { G.draw(); rd(); };
        G = chart($('[data-ch]'), {
            r: [-4.6, 5.4, -4, 5], k: 0.86, eq: true, label: T('الدالة الأسية واللوغاريتم', 'The exponential and the logarithm'), ax: ['<tspan class="it">x</tspan>', '<tspan class="it">y</tspan>'],
            base: G => `<path class="mg-r" d="M${G.P(-20, -20)}L${G.P(20, 20)}"/>` + (one() ? '' : `<path class="mg-c c1" d="${curve(g, G.r, G.w, G.h).d}"/>`) + `<path class="mg-c c0" d="${curve(f, G.r, G.w, G.h).d}"/>`,
            over: G => { const y = f(EX.x), inn = y < G.r[3] + 1 && y > G.r[2] - 1; return one() ? G.dot(EX.x, 1, 'mg-p c0', 6) : (inn || y < G.r[1] ? `<path class="mg-l c2 d" d="M${G.P(EX.x, y)}L${G.P(y, EX.x)}"/>` : '') + G.dot(EX.x, y, 'mg-p c0', 6) + G.dot(y, EX.x, 'mg-p c1', 6); },
            read: x => { EX.x = clamp(Math.round(x * 20) / 20, -4, 4); ctl.querySelector('[data-k="x"]').value = EX.x; G.over(); rd(); }
        });
        bindSliders(ctl, (k, v) => { EX[k] = v; if (k === 'a') { info(); mark(b, id => Math.abs(BASES.find(p => p[0] === id)[2] - v) < 1e-9); } }, upd);
        bindPre(b, id => { EX.a = BASES.find(p => p[0] === id)[2]; ctl.querySelector('[data-k="a"]').value = EX.a; info(); upd(); mark(b, q => q === id); });
        quizBox($('[data-quiz]'), EX.q, expQuiz);
        info(); upd(); mark(b, id => Math.abs(BASES.find(p => p[0] === id)[2] - EX.a) < 1e-9);
    }
    function expQuiz() {
        const t = rnd(4), v = x => `<span class="mx">${x}</span>`, a = pick([2, 3, 5, 10]), k = pick(a === 10 ? [2, 3, -1, -2] : a === 5 ? [2, 3, -1] : [2, 3, 4, -1, -2]), y = a ** k, Y = k < 0 ? val(y) : mn(y);
        if (t === 0) return Object.assign(mix(v(mn(k)), [-k, a, k + 1, y > 1 ? y / a : k - 1, k - 1].filter(x => x !== k).map(x => v(mn(x)))), { h: `<p class="q">${T('ما قيمة هذا اللوغاريتم؟', 'What is this logarithm?')}</p>${ME(`log<sub>${a}</sub> ${k < 0 ? PAR(Y) : Y}`, 'mt-big')}`, why: T('نسأل: إلى أي قوة نرفع الأساس حتى نحصل على العدد؟', 'Ask: to which power must the base be raised to get the number?') + ME(`${a}<sup>${mn(k)}</sup> = ${Y} &nbsp;⇒&nbsp; log<sub>${a}</sub> ${k < 0 ? PAR(Y) : Y} = <b>${mn(k)}</b>`) });
        if (t === 1) return Object.assign(mix(v(`log<sub>${a}</sub> ${k < 0 ? PAR(Y) : Y} = ${mn(k)}`), [v(`log<sub>${a}</sub> ${mn(k)} = ${Y}`), v(`log<sub>${mn(Math.abs(k) === 1 ? 7 : Math.abs(k))}</sub> ${a} = ${Y}`), v(`log<sub>${a}</sub> ${k < 0 ? PAR(Y) : Y} = ${mn(-k)}`), v(`ln ${a} = ${mn(k)}`)]), { h: `<p class="q">${T('أي عبارة تكافئ هذه المساواة؟', 'Which statement is equivalent to this one?')}</p>${ME(`${a}<sup>${mn(k)}</sup> = ${Y}`, 'mt-big')}`, why: ME(`<i>y</i> = <i>a</i><sup><i>x</i></sup> &nbsp;⇔&nbsp; <i>x</i> = log<sub><i>a</i></sub> <i>y</i>`) });
        if (t === 2) { const q = pick([[T('ما مجال الدالة الأسية؟', 'What is the domain of an exponential function?'), 0], [T('ما مدى الدالة الأسية؟', 'What is the range of an exponential function?'), 1], [T('ما مجال دالة اللوغاريتم؟', 'What is the domain of a logarithm?'), 1], [T('ما مدى دالة اللوغاريتم؟', 'What is the range of a logarithm?'), 0]]), O0 = [T('كل الأعداد الحقيقية', 'all real numbers'), T('الأعداد الموجبة فقط', 'positive numbers only'), T('الأعداد السالبة فقط', 'negative numbers only'), T('من 1 فما فوق', '1 and above')]; return Object.assign(mix(O0[q[1]], O0.filter((_, i) => i !== q[1])), { h: `<p class="q">${q[0]}</p>`, why: T('الأسية تقبل أي قيمة لـ x وناتجها موجب دائمًا. واللوغاريتم عكسها، فيقبل الموجب فقط ويعطي أي عدد.', 'An exponential accepts any x and its result is always positive. A logarithm is its inverse, so it accepts only positive numbers and can give any number.') }); }
        const s = rnd(2), p = pick([[M('<i>x</i> = 0'), s ? '(⅓)<sup><i>x</i></sup>' : '4<sup><i>x</i></sup>', '1', ['0', T('غير معرّفة', 'undefined'), s ? '⅓' : '4']], [M('<i>x</i> = 1'), s ? 'ln <i>x</i>' : 'log<sub>7</sub> <i>x</i>', '0', ['1', T('غير معرّفة', 'undefined'), s ? '<i>e</i>' : '7']], [M(s ? '<i>x</i> = <i>e</i>' : '<i>x</i> = 7'), s ? 'ln <i>x</i>' : 'log<sub>7</sub> <i>x</i>', '1', ['0', s ? '<i>e</i>' : '7', T('غير معرّفة', 'undefined')]], [M('<i>x</i> = 0'), s ? 'ln <i>x</i>' : 'log<sub>2</sub> <i>x</i>', T('غير معرّفة', 'undefined'), ['0', '1', s ? '<i>e</i>' : '2']]]), w = x => (/[ء-ي]|und/.test(x) ? x : v(x));
        return Object.assign(mix(w(p[2]), p[3].map(w)), { h: `<p class="q">${T(`ما قيمة الدالة عند ${p[0]}؟`, `What is the function's value at ${p[0]}?`)}</p>${ME(`<i>y</i> = ${p[1]}`, 'mt-big')}`, why: ME(`<i>a</i><sup>0</sup> = 1 ,&nbsp; log<sub><i>a</i></sub> 1 = 0 ,&nbsp; log<sub><i>a</i></sub> <i>a</i> = 1`) });
    }

    // القوانين كما هي مرقمة في المحاضرة: [رقمه، المجموعة، نصه، الطرف الأيسر(a، x، y) بالرموز والقيمة، الأيمن، الحروف المستعملة، شرط]
    const ax = (a, x) => `${a}<sup>${x}</sup>`, IA = '<i>a</i>', IX = '<i>x</i>', IY = '<i>y</i>', LA = a => `log<sub>${a}</sub> `, nB = v => (v < 0 ? `(${mn(K.num6(v))})` : mn(K.num6(v)));
    const LAWS = [
        ['2', 'e', `${ax(IA, IX)} · ${ax(IA, IY)} = ${ax(IA, `${IX}+${IY}`)}`, (a, x, y) => [`${ax(a, x)} · ${ax(a, y)}`, `${ax(a, `${x} + ${y}`)}`], (a, x, y) => [a ** x * a ** y, a ** (x + y)], 'axy', T('نجمع الأسس عند الضرب إذا كان الأساس نفسه.', 'With the same base, add the powers when multiplying.')],
        ['3', 'e', `${FRAC(ax(IA, IX), ax(IA, IY))} = ${ax(IA, `${IX}−${IY}`)}`, (a, x, y) => [FRAC(ax(a, x), ax(a, y)), ax(a, `${x} − ${y}`)], (a, x, y) => [a ** x / a ** y, a ** (x - y)], 'axy', T('نطرح الأسس عند القسمة إذا كان الأساس نفسه.', 'With the same base, subtract the powers when dividing.')],
        ['4', 'e', `(${ax(IA, IX)})<sup>${IY}</sup> = ${ax(IA, IX + IY)}`, (a, x, y) => [`(${ax(a, x)})<sup>${y}</sup>`, ax(a, `${x} · ${y}`)], (a, x, y) => [(a ** x) ** y, a ** (x * y)], 'axy', T('نضرب الأسس عند رفع القوة إلى قوة.', 'Multiply the powers when raising a power to a power.')],
        ['5', 'e', `(${IA}<i>b</i>)<sup>${IX}</sup> = ${ax(IA, IX)} · ${ax('<i>b</i>', IX)}`, (a, x, y, b) => [`(${a} · ${b})<sup>${x}</sup>`, `${ax(a, x)} · ${ax(b, x)}`], (a, x, y, b) => [(a * b) ** x, a ** x * b ** x], 'abx', T('الأس يتوزع على الضرب، ولا يتوزع على الجمع.', 'A power distributes over multiplication, not over addition.')],
        ['6', 'e', `${ax(IA, `${IX}/${IY}`)} = ${ROOT(ax(IA, IX), IY)}`, (a, x, y) => [ax(a, `${x}/${y}`), ROOT(ax(a, x), y)], (a, x, y) => [a ** (x / y), (a ** x) ** (1 / y)], 'axy', T('الأس الكسري جذر: المقام درجة الجذر، والبسط قوة ما بداخله.', 'A fractional power is a root: the bottom is the order of the root and the top is the power inside.'), (a, x, y) => y >= 2 && Number.isInteger(y)],
        ['7', 'e', `${ax(IA, `−${IX}`)} = ${FRAC('1', ax(IA, IX))}`, (a, x) => [ax(a, `−${x[0] === '−' ? `(${x})` : x}`), FRAC('1', ax(a, x))], (a, x) => [a ** -x, 1 / a ** x], 'ax', T('الأس السالب يعني مقلوب العدد، ولا يجعل الناتج سالبًا.', 'A negative power means the reciprocal. It does not make the result negative.')],
        ['9', 'e', `${ax(IA, '0')} = 1`, a => [ax(a, '0'), '1'], a => [a ** 0, 1], 'a', T('أي عدد غير الصفر مرفوع إلى صفر يساوي واحدًا.', 'Any non-zero number to the power zero is one.')],
        ['3', 'l', `${LA(IA)}${IX} = ${FRAC(`ln ${IX}`, `ln ${IA}`)}`, (a, x) => [`${LA(a)}${x}`, FRAC(`ln ${x}`, `ln ${a}`)], (a, x) => [lg(a, x), Math.log(x) / Math.log(a)], 'ax', T('تحويل الأساس: بهذا القانون نحسب أي لوغاريتم من زر ln في الحاسبة.', 'Change of base: this gives any logarithm from the ln key of a calculator.')],
        ['4', 'l', `ln(${IX}·${IY}) = ln ${IX} + ln ${IY}`, (a, x, y) => [`ln(${x} · ${y})`, `ln ${x} + ln ${y}`], (a, x, y) => [Math.log(x * y), Math.log(x) + Math.log(y)], 'xy', T('لوغاريتم الضرب مجموع اللوغاريتمات.', 'The log of a product is the sum of the logs.')],
        ['5', 'l', `ln(${IX}/${IY}) = ln ${IX} − ln ${IY}`, (a, x, y) => [`ln(${x}/${y})`, `ln ${x} − ln ${y}`], (a, x, y) => [Math.log(x / y), Math.log(x) - Math.log(y)], 'xy', T('لوغاريتم القسمة فرق اللوغاريتمات.', 'The log of a quotient is the difference of the logs.')],
        ['6', 'l', `ln ${IX}<sup><i>n</i></sup> = <i>n</i> ln ${IX}`, (a, x, y) => [`ln ${x}<sup>${y}</sup>`, `${y} · ln ${x}`], (a, x, y) => [Math.log(x ** y), y * Math.log(x)], 'xn', T('الأس ينزل أمام اللوغاريتم. هذا هو القانون الذي نحل به المعادلات الأسية.', 'The power comes down in front of the log. This law is how exponential equations are solved.')],
        ['7', 'l', `${LA(IA)}${IA} = 1 ,&nbsp; ${LA(IA)}1 = 0`, a => [`${LA(a)}${a}`, '1'], a => [lg(a, a), 1], 'a', T('لوغاريتم الأساس نفسه واحد، ولوغاريتم الواحد صفر.', 'The log of the base itself is one, and the log of one is zero.')],
        ['8', 'l', `${ax(IA, IX)} = <i>e</i><sup>${IX} ln ${IA}</sup>`, (a, x) => [ax(a, x), `<i>e</i><sup>${x} · ln ${a}</sup>`], (a, x) => [a ** x, Math.exp(x * Math.log(a))], 'ax', T('أي أسية تُكتب بالأساس e. نستعمله في الاشتقاق.', 'Any exponential can be written with base e. It is used in differentiation.')],
        ['9', 'l', `<i>e</i><sup>ln ${IX}</sup> = ${IX}`, (a, x) => [`<i>e</i><sup>ln ${x}</sup>`, x], (a, x) => [Math.exp(Math.log(x)), x], 'x', T('الأسية واللوغاريتم متعاكسان، فأحدهما يلغي الآخر.', 'The exponential and the logarithm are inverses, so each cancels the other.')]
    ];
    function lawTab(b) {
        const L = () => LAWS.filter(x => x[1] === EX.g), cur = () => L().find(x => x[0] === EX.i) || L()[0];
        b.innerHTML = `<div class="card lab-bench"><div class="lab-eq ltr mx mt-big" data-y></div><div data-rd></div><p class="lab-desc" data-tx></p></div>` + card('', `${segBtns('mini', [['e', T('قوانين الأسس', 'Exponent laws')], ['l', T('قوانين اللوغاريتم', 'Logarithm laws')]], EX.g)}<div data-ids></div>`, { cls: 'lab-ctl' }) +
            card(T('جرّب بأرقامك', 'Try your own numbers'), '<div data-in></div><div data-st></div>', { side: 1, cls: 'lab-res' }) + card(TEST(), '<div data-quiz></div>', { pic: 'expo' }) + idea(T('القانون صحيح لكل الأرقام المسموحة، لذلك يتساوى الطرفان مهما غيّرت القيم. والأرقام بجانب القوانين هي أرقامها في المحاضرة.', 'A law holds for every allowed number, so both sides stay equal whatever you type. The numbers beside the laws are their numbers in the lecture.'));
        const $ = q => b.querySelector(q), nm = { a: 'la', b: 'lb', x: 'lx', y: 'ly', n: 'ly' };
        EX.lb = EX.lb || 3;
        const calc = () => {
            const l = cur(), { la, lx, ly, lb } = EX, n = v => mn(K.num6(v)), bad = (/[ab]/.test(l[5]) && !(la > 0)) || (l[5].includes('b') && !(lb > 0)) || (l[1] === 'l' && /[x]/.test(l[5]) && !(lx > 0) && l[0] !== '8') || (l[5] === 'xy' && !(ly > 0)) || (l[1] === 'l' && l[5].includes('a') && la === 1 && l[0] !== '8') || (l[7] && !l[7](la, lx, ly));
            $('[data-y]').innerHTML = l[2]; $('[data-tx]').innerHTML = l[6];
            const [p, q] = l[3](n(la), l[0] === '2' && l[1] === 'e' ? n(lx) : n(lx), l[0] === '2' && l[1] === 'e' ? nB(ly) : l[0] === '3' && l[1] === 'e' ? n(ly) : nB(ly), n(lb)), [u, v] = bad ? [NaN, NaN] : l[4](la, lx, ly, lb), q1 = l[0] === '3' && l[1] === 'e' && ly < 0 ? ax(n(la), `${n(lx)} − (${n(ly)})`) : q;
            $('[data-rd]').innerHTML = `<div class="lt-rd mt-rd mt-two ltrg">${[[bad ? '—' : sig(u, 6), T('الطرف الأيسر', 'Left side'), 'c0'], [bad ? '—' : sig(v, 6), T('الطرف الأيمن', 'Right side'), 'c1']].map(([x, t, c]) => `<div><b class="ltr ${c}">${x}</b><span>${t}</span></div>`).join('')}</div>`;
            if (bad) { $('[data-st]').innerHTML = `<p class="note lab-note">${l[7] ? T('في هذا القانون تكون y درجة الجذر، فيجب أن تكون عددًا صحيحًا من 2 فما فوق.', 'In this law y is the order of the root, so it must be a whole number from 2 up.') : T('الأساس يجب أن يكون موجبًا ولا يساوي واحدًا في اللوغاريتم، ولوغاريتم العدد السالب أو الصفر غير معرّف.', 'The base must be positive, and not one for a logarithm. The log of zero or a negative number is undefined.')}</p>`; return; }
            setSt($('[data-st]'), [[T('الطرف الأيسر:', 'Left side:'), Qe(`${p} = <b>${sig(u, 6)}</b>`)], [T('الطرف الأيمن:', 'Right side:'), Qe(`${q1} = <b>${sig(v, 6)}</b>`)], [T('الطرفان متساويان، فالقانون محقَّق لهذه القيم.', 'Both sides are equal, so the law holds for these values.')]]);
        };
        const inputs = () => { const l = cur(); $('[data-in]').innerHTML = `<div class="mt-3">${l[5].split('').map(k => nfield(nm[k], `<i>${k}</i> =`, numTxt(EX[nm[k]]), k)).join('')}</div>`; };
        const list = () => { $('[data-ids]').innerHTML = `<div class="mt-ids">${L().map(l => `<button data-id="${l[0]}" class="${l === cur() ? 'on' : ''}"><i class="mt-no">${l[0]}</i><span class="mx">${l[2]}</span></button>`).join('')}</div>`; };
        const all = () => { list(); inputs(); calc(); };
        b.addEventListener('click', e => { const t = e.target.closest('[data-id]'); if (!t || t.getAttribute('data-id') === EX.i) return; EX.i = t.getAttribute('data-id'); b.querySelectorAll('[data-id]').forEach(x => x.classList.toggle('on', x === t)); inputs(); calc(); });
        bindSeg($('.lab-ctl .seg'), v => { EX.g = v; EX.i = L()[0][0]; if (v === 'l') { EX.lx = Math.max(EX.lx, 2); EX.ly = Math.max(EX.ly, 2); } all(); });
        bindNum($('.lab-res'), (k, v) => { EX[k] = v; calc(); }, (k, v) => isFinite(v) && Math.abs(v) <= 60);
        quizBox($('[data-quiz]'), EX.lq, lawQuiz);
        all();
    }
    function lawQuiz() {
        const L = Math.log, a = pick([2, 3, 5]), x = iR(3, 7), y = iR(2, 4), z = x + 6, w = x + 5, Q = pick([   // [المقدار، [الصحيح، قيمته]، الخيارات ويّه قيمها، رقم القانون، مجموعته]
            [`${ax(a, x)} · ${ax(a, y)}`, [ax(a, x + y), a ** (x + y)], [[ax(a, x * y), a ** (x * y)], [ax(a * a, x + y), a ** (2 * x + 2 * y)], [ax(a, x - y), a ** (x - y)], [ax(2 * a, x + y), (2 * a) ** (x + y)], [ax(a, x + y + 1), a ** (x + y + 1)]], '2', 'e'],
            [FRAC(ax(a, x + y), ax(a, y)), [ax(a, x), a ** x], [[ax(a, x + 2 * y), a ** (x + 2 * y)], [ax(a, (x + y) * y), a ** ((x + y) * y)], ['1', 1], [ax(a, y), a ** y]], '3', 'e'],
            [`(${ax(a, x)})<sup>${y}</sup>`, [ax(a, x * y), a ** (x * y)], [[ax(a, x + y), a ** (x + y)], [ax(a * y, x), (a * y) ** x], [ax(a, x - y), a ** (x - y)], [`${y} · ${ax(a, x)}`, y * a ** x], [ax(a, x * y + 1), a ** (x * y + 1)]], '4', 'e'],
            [ax(a, '−' + y), [FRAC('1', a ** y), a ** -y], [[`−${a ** y}`, -(a ** y)], [FRAC('1', a * y), 1 / a / y], [`−${FRAC('1', a ** y)}`, -(a ** -y)], [a ** y, a ** y]], '7', 'e'],
            [ax(a * a, '1/2'), [a, a], [[mn(a * a / 2), a * a / 2], [a ** 3, a ** 3], [FRAC('1', a), 1 / a], [a * a, a * a], [a + 1, a + 1]], '6', 'e'],
            [`ln ${a} + ln ${y}`, [`ln ${a * y}`, L(a * y)], [[`ln ${a + y}`, L(a + y)], [`ln ${a} · ln ${y}`, L(a) * L(y)], [`ln(${a}/${y})`, L(a / y)], [`ln ${a * y + 1}`, L(a * y + 1)]], '4', 'l'],
            [`ln ${a * y} − ln ${y}`, [`ln ${a}`, L(a)], [[`ln ${a * y - y}`, L(a * y - y)], [FRAC(`ln ${a * y}`, `ln ${y}`), L(a * y) / L(y)], [`ln ${a * y * y}`, L(a * y * y)], [`ln ${a + y}`, L(a + y)]], '5', 'l'],
            [`ln ${a}<sup>${x}</sup>`, [`${x} ln ${a}`, x * L(a)], [[`(ln ${a})<sup>${x}</sup>`, L(a) ** x], [`ln ${a * x}`, L(a * x)], [`${a} ln ${x}`, a * L(x)], [`ln ${a} + ${x}`, L(a) + x]], '6', 'l'],
            [`<i>e</i><sup>ln ${w}</sup>`, [w, w], [['<i>e</i>', Math.E], ['1', 1], [`ln ${w}`, L(w)]], '9', 'l'],
            [`<i>e</i><sup>2 ln ${x}</sup>`, [x * x, x * x], [[2 * x, 2 * x], [x + 2, x + 2], [`2<sup>${x}</sup>`, 2 ** x], [`${x}<i>e</i><sup>2</sup>`, x * Math.exp(2)]], '9', 'l'],
            [`${LA(a)}${z}`, [FRAC(`ln ${z}`, `ln ${a}`), L(z) / L(a)], [[FRAC(`ln ${a}`, `ln ${z}`), L(a) / L(z)], [`ln ${z} − ln ${a}`, L(z / a)], [`ln ${z * a}`, L(z * a)]], '3', 'l'],
            [`${LA(a)}1`, ['0', 0], [['1', 1], [a, a], [FRAC('1', a), 1 / a]], '7', 'l']
        ]), l = LAWS.find(q => q[0] === Q[3] && q[1] === Q[4]), M1 = s => `<span class="mx">${s}</span>`, ok = [Q[1]];
        Q[2].forEach(o => { if (!ok.some(p => Math.abs(p[1] - o[1]) < 1e-9 * Math.max(1, Math.abs(o[1])))) ok.push(o); });   // خيار قيمته مثل الصحيح ما ينحسب غلط
        return Object.assign(mix(M1(Q[1][0]), ok.slice(1).map(o => M1(o[0]))), { h: `<p class="q">${T('أي عبارة تساوي هذا المقدار؟', 'Which expression equals this one?')}</p>${ME(Q[0], 'mt-big')}`, why: l[6] + ME(l[2]) });
    }

    // حل المعادلة: a^(mx+n) = b ، و log_a(mx+n) = b ، و a^(mx+n) = c^(px+r)
    const EQP = [['a', '2<sup><i>x</i></sup> = 8', 'x', { ea: '2', em: 1, en: 0, eb: 8 }], ['b', '5<sup><i>x</i></sup> = 12', 'x', { ea: '5', em: 1, en: 0, eb: 12 }], ['c', '3<sup>2<i>x</i>−1</sup> = 27', 'x', { ea: '3', em: 2, en: -1, eb: 27 }], ['d', '<i>e</i><sup>−0.5<i>x</i></sup> = 0.2', 'x', { ea: 'e', em: -0.5, en: 0, eb: 0.2 }], ['l', 'log<sub>2</sub>(<i>x</i>+3) = 5', 'l', { ea: '2', em: 1, en: 3, eb: 5 }], ['n', 'ln(2<i>x</i>−1) = 3', 'l', { ea: 'e', em: 2, en: -1, eb: 3 }], ['t', '2<sup><i>x</i>+1</sup> = 3<sup><i>x</i></sup>', 't', { ea: '2', em: 1, en: 1, ec: 3, ep: 1, er: 0 }]];
    const linH = (m, n) => (m === 0 ? val(n) : `${m === 1 ? '' : m === -1 ? '−' : /class="m/.test(val(m)) ? mn(K.num6(m)) : val(m)}<i>x</i>${n === 0 ? '' : n < 0 ? ` − ${mn(K.num6(-n))}` : ` + ${mn(K.num6(n))}`}`);
    function eqTab(b) {
        let G = null;
        b.innerHTML = `<div class="card lab-bench"><div class="lab-eq ltr mx mt-big" data-y></div><div data-ch></div><div data-rd></div></div>` + card('', `${segBtns('mini', [['x', M('<i>a</i><sup><i>mx</i>+<i>n</i></sup> = <i>b</i>')], ['l', M('log<sub><i>a</i></sub>(<i>mx</i>+<i>n</i>) = <i>b</i>')], ['t', M('<i>a</i><sup><i>mx</i>+<i>n</i></sup> = <i>c</i><sup><i>px</i>+<i>r</i></sup>')]], EX.t)}<div data-in></div>${preChips(EQP.map(p => [p[0], M(p[1])]))}`, { cls: 'lab-ctl mt-eqs' }) +
            card(SOLVE(), '<div data-st></div>', { side: 1, cls: 'lab-res' }) + card(TEST(), '<div data-quiz></div>', { pic: 'expo' }) + idea(T('إذا كان المجهول في الأس نأخذ ln للطرفين فينزل الأس. وإذا كان المجهول داخل اللوغاريتم نرفع الأساس إلى الطرفين فيختفي اللوغاريتم. ثم نتحقق دائمًا أن ما بداخل اللوغاريتم موجب.', 'If the unknown is in the power, take ln of both sides to bring it down. If it is inside a logarithm, raise the base to both sides to remove the log. Then always check that the inside of the log is positive.'));
        const $ = q => b.querySelector(q), ctl = $('.lab-ctl'), base = s => (/^e$/i.test(String(s).trim()) ? Math.E : (r => (r.err ? NaN : r.v))(numExpr(s)));
        const calc = () => { const a = base(EX.ea), { em: m, en: n, eb: v, ec: c, ep: p, er: r, t } = EX, good = a > 0 && Math.abs(a - 1) > 1e-9; let x = NaN, why = ''; if (!good) why = 'a'; else if (t === 'x') { if (!(v > 0)) why = 'b'; else if (!m) why = 'm'; else x = (Math.log(v) / Math.log(a) - n) / m; } else if (t === 'l') { if (!m) why = 'm'; else x = (a ** v - n) / m; } else if (!(c > 0)) why = 'c'; else { const d = m * Math.log(a) - p * Math.log(c); if (Math.abs(d) < 1e-12) why = 'p'; else x = (r * Math.log(c) - n * Math.log(a)) / d; } return { a, m, n, v, c, p, r, t, x: +x.toPrecision(14) || (x === 0 ? 0 : x) || 0, bad: why }; };
        const sideL = c => (c.t === 'l' ? `${lnT(c.a)}(${linH(c.m, c.n)})` : `${wrapB(c.a)}<sup>${linH(c.m, c.n)}</sup>`), sideR = c => (c.t === 't' ? `${wrapB(c.c)}<sup>${linH(c.p, c.r)}</sup>` : val(c.v));
        const fL = c => x => (c.t === 'l' ? (c.m * x + c.n > 0 ? lg(c.a, c.m * x + c.n) : NaN) : c.a ** (c.m * x + c.n)), fR = c => x => (c.t === 't' ? c.c ** (c.p * x + c.r) : c.v);
        const WHY = { a: T('الأساس يجب أن يكون موجبًا ولا يساوي واحدًا.', 'The base must be positive and not equal to one.'), b: T('لا يوجد حل: العدد الموجب مرفوعًا إلى أي قوة يبقى موجبًا، فلا يساوي صفرًا ولا عددًا سالبًا.', 'No solution: a positive number to any power stays positive, so it never equals zero or a negative number.'), m: T('معامل x صفر، فلا يوجد مجهول في المعادلة.', 'The coefficient of x is zero, so there is no unknown in the equation.'), c: T('الأساس الثاني يجب أن يكون موجبًا.', 'The second base must be positive.'), p: T('الأسان متوازيان، فالطرفان لا يلتقيان في نقطة واحدة.', 'The two sides are parallel in log form, so they do not meet at a single point.') };
        const st = c => {
            if (c.bad) { $('[data-st]').innerHTML = `<p class="note lab-note">${WHY[c.bad]}</p>`; return; }
            const L = [], nat = Math.abs(c.a - Math.E) < 1e-9, A = aT(c.a), lin = linH(c.m, c.n), X1 = h => Qe(`<i>x</i> = <b>${h}</b>`), num = v => mn(K.num6(v));
            const iso = (rhs, v) => { const R0 = []; if (c.n) R0.push(Qe(`${linH(c.m, 0)} = ${rhs}${c.n < 0 ? ` + ${num(-c.n)}` : ` − ${num(c.n)}`}`)); if (c.m !== 1) R0.push(Qe(`<i>x</i> = ${FRAC(`${rhs}${c.n ? (c.n < 0 ? ` + ${num(-c.n)}` : ` − ${num(c.n)}`) : ''}`, num(c.m))}`)); return R0.concat(X1(valB(v))); };
            if (c.t === 'x') {
                const k = lg(c.a, c.v), kr = Math.round(k * 12) / 12, whole = Math.abs(k - kr) < 1e-10 && Number.isInteger(c.v) && Number.isInteger(c.a) && !nat && Number.isInteger(kr);
                if (whole) L.push([T(`نكتب الطرف الأيمن قوة للأساس نفسه، لأن ${M(`${num(c.v)} = ${A}<sup>${num(kr)}</sup>`)}:`, `Write the right side as a power of the same base, because ${M(`${num(c.v)} = ${A}<sup>${num(kr)}</sup>`)}:`), Qe(`${sideL(c)} = ${A}<sup>${num(kr)}</sup>`)], [T('الأساسان متساويان، فالأسان متساويان:', 'The bases are equal, so the powers are equal:'), Qe(`${lin} = ${num(kr)}`)], ...(c.m === 1 && !c.n ? [] : [[T('نحل المعادلة الخطية:', 'Solve the linear equation:'), iso(num(kr), c.x)]]));
                else {
                    const lnb = `ln ${/class="frc"/.test(val(c.v)) ? PAR(val(c.v)) : val(c.v)}`, q = nat ? lnb : FRAC(lnb, `ln ${A}`);
                    L.push([T('المجهول في الأس، فنأخذ ln للطرفين:', 'The unknown is in the power, so take ln of both sides:'), Qe(`ln ${wrapB(c.a)}<sup>${lin}</sup> = ${lnb}`)], [T('ننزل الأس أمام اللوغاريتم:', 'Bring the power down in front of the log:'), nat ? Qe(`${lin} = ${lnb}`) : [Qe(`${c.n || c.m !== 1 ? `(${lin})` : lin} · ln ${A} = ${lnb}`), Qe(`${lin} = ${q} = ${sig(k, 6)}`)]], [T('نحسب x:', 'Work out x:'), iso(sig(k, 6), c.x)]);
                }
            } else if (c.t === 'l') {
                L.push([T('نحوّل من صورة اللوغاريتم إلى الصورة الأسية:', 'Change from log form to exponential form:'), [Qe(`${lnT(c.a)} <i>u</i> = ${val(c.v)} &nbsp;⇒&nbsp; <i>u</i> = ${wrapB(c.a)}<sup>${num(c.v)}</sup>`), Qe(`${lin} = ${wrapB(c.a)}<sup>${num(c.v)}</sup> = ${sig(c.a ** c.v, 6)}`)]], ...(c.m === 1 && !c.n ? [] : [[T('نحل المعادلة الخطية:', 'Solve the linear equation:'), iso(sig(c.a ** c.v, 6), c.x)]]), [T('نتحقق أن ما بداخل اللوغاريتم موجب:', 'Check that the inside of the log is positive:'), Qe(`${linH(c.m, c.n)} = ${sig(c.m * c.x + c.n, 6)} &gt; 0 ✓`)]);
            } else {
                const la = `ln ${A}`, lc = `ln ${aT(c.c)}`, P1 = (m, n) => (n || Math.abs(m) !== 1 ? `(${linH(m, n)})` : linH(m, n)), D0 = c.m * Math.log(c.a) - c.p * Math.log(c.c), N1 = c.r * Math.log(c.c) - c.n * Math.log(c.a), tm = (k, l, f) => (k === 0 ? '' : `${k < 0 ? (f ? '−' : ' − ') : f ? '' : ' + '}${Math.abs(k) === 1 ? '' : num(Math.abs(k)) + ' '}${l}`), top = `${tm(c.r, lc, true)}${tm(-c.n, la, !c.r)}` || '0', bot = `${tm(c.m, la, true)}${tm(-c.p, lc, !c.m)}`;
                L.push([T('الأساسان مختلفان، فنأخذ ln للطرفين وننزل الأسين:', 'The bases differ, so take ln of both sides and bring both powers down:'), Qe(`${P1(c.m, c.n)} ${la} = ${P1(c.p, c.r)} ${lc}`)], [T('نجمع حدود x في طرف والأعداد في الطرف الآخر:', 'Collect the x terms on one side and the numbers on the other:'), Qe(`<i>x</i>(${bot}) = ${top}`)], [T('نقسم على معامل x:', 'Divide by the coefficient of x:'), [Qe(`<i>x</i> = ${FRAC(top, bot)}`), Qe(`<i>x</i> = ${FRAC(sig(N1, 6), sig(D0, 6))} = <b>${sig(c.x, 6)}</b>`)]]);
            }
            const l = fL(c)(c.x), r = fR(c)(c.x);
            L.push([T('التحقق بالتعويض في المعادلة الأصلية:', 'Check by substituting into the original equation:'), Qe(`${sig(l, 5)} = ${sig(r, 5)} ✓`)]);
            setSt($('[data-st]'), L);
        };
        const all = () => {
            const c = calc();
            $('[data-y]').innerHTML = c.bad === 'a' ? '—' : `${sideL(c)} = ${sideR(c)}`; fitEq($('.lab-bench'));
            $('[data-rd]').innerHTML = `<div class="uc-an"><span>${T('الحل', 'Solution')}</span><b class="ltr mx">${c.bad ? '—' : `<i>x</i> = ${valB(c.x)}`}</b></div>`;
            if (!c.bad) { const y = fR(c)(c.x), w = Math.max(2.5, Math.abs(c.x) * 0.8, 3 / Math.max(0.3, Math.abs(c.m) * Math.abs(Math.log(c.a)))), h = c.t === 'l' ? Math.max(3, Math.abs(y) * 1.3) : Math.max(Math.abs(y) * 1.9, 1); G.r = [Math.min(c.x - w, -0.12 * w), Math.max(c.x + w, 0.12 * w), c.t === 'l' ? Math.min(-h * 0.4, y - 1) : -h * 0.16, h]; }
            G.c = c; G.draw(); st(c);
        };
        G = chart($('[data-ch]'), {
            r: [-1, 5, -1, 10], k: 0.56, label: T('الطرفان على الرسم', 'Both sides on the graph'), ax: ['<tspan class="it">x</tspan>', '<tspan class="it">y</tspan>'],
            base: G => (!G.c || G.c.bad ? '' : `<path class="mg-c c1" d="${curve(fR(G.c), G.r, G.w, G.h).d}"/><path class="mg-c c0" d="${curve(fL(G.c), G.r, G.w, G.h).d}"/>`),
            over: G => { const c = G.c; if (!c || c.bad) return ''; const y = fR(c)(c.x); return `<path class="mg-l c2 d" d="M${f1(G.X(c.x))} ${f1(G.Y(y))}V${f1(clamp(G.Y(0), 0, G.h))}"/>` + G.dot(c.x, y, 'mg-p c2', 6.5); }
        });
        const inputs = () => {
            const f = (k, l, v) => nfield(k, l, v, l.replace(/<[^>]*>|[ =]/g, '')), n = k => numTxt(EX[k]);
            $('[data-in]').innerHTML = `<div class="mt-g2 ltrg">${f('ea', '<i>a</i> =', EX.ea)}${EX.t === 't' ? f('ec', '<i>c</i> =', n('ec')) : f('eb', '<i>b</i> =', n('eb'))}${f('em', '<i>m</i> =', n('em'))}${EX.t === 't' ? f('ep', '<i>p</i> =', n('ep')) : ''}${f('en', '<i>n</i> =', n('en'))}${EX.t === 't' ? f('er', '<i>r</i> =', n('er')) : ''}</div>`;
        };
        const same = () => mark(b, id => { const p = EQP.find(q => q[0] === id); return p[2] === EX.t && Object.keys(p[3]).every(k => p[3][k] === EX[k]); });
        bindSeg(ctl.querySelector('.seg'), v => { EX.t = v; if (v === 'l' && Math.abs(EX.eb) > 12) EX.eb = 3; inputs(); all(); same(); });
        ctl.addEventListener('input', e => { if (e.target.getAttribute('data-e') === 'ea' && /^\s*e\s*$/i.test(e.target.value)) { EX.ea = 'e'; all(); same(); } }, true);
        bindNum(ctl, (k, v, s) => { EX[k] = k === 'ea' ? s.trim() : v; all(); same(); }, (k, v) => isFinite(v) && Math.abs(v) < 1e7);
        bindPre(b, id => { const p = EQP.find(q => q[0] === id); EX.t = p[2]; Object.assign(EX, p[3]); ctl.querySelectorAll('.seg button').forEach(x => x.classList.toggle('on', x.getAttribute('data-v') === EX.t)); inputs(); all(); same(); });
        quizBox($('[data-quiz]'), EX.eq, eqQuiz);
        inputs(); all(); same();
    }
    function eqQuiz() {
        const v = x => `<span class="mx">${typeof x === 'number' ? val(x) : x}</span>`, t = rnd(4), a = pick([2, 3, 5]), k = iR(2, a === 5 ? 3 : 4), m = pick([1, 2, 3]), n = pick([-2, -1, 0, 1, 2]);
        if (t === 0) { const x = (k - n) / m; return Object.assign(mix(v(x), [k, (k + n) / m, x + 1, a ** k / a, -x, x - 1, x + 2].filter(z => Math.abs(z - x) > 1e-9).map(v)), { h: `<p class="q">${T('ما قيمة x؟', 'What is x?')}</p>${ME(`${a}<sup>${linH(m, n)}</sup> = ${a ** k}`, 'mt-big')}`, why: ME(`${a ** k} = ${a}<sup>${k}</sup> &nbsp;⇒&nbsp; ${linH(m, n)} = ${k}`) + ME(`<i>x</i> = <b>${val(x)}</b>`) }); }
        if (t === 1) { const x = (a ** k - n) / m; return Object.assign(mix(v(x), [a ** k, (k * a - n) / m, (k ** a - n) / m, x + 2 * n, (a ** k + n) / m, x + 1, x - 1, x + 2].filter(z => Math.abs(z - x) > 1e-9).map(v)), { h: `<p class="q">${T('ما قيمة x؟', 'What is x?')}</p>${ME(`log<sub>${a}</sub>(${linH(m, n)}) = ${k}`, 'mt-big')}`, why: ME(`${linH(m, n)} = ${a}<sup>${k}</sup> = ${a ** k}`) + ME(`<i>x</i> = <b>${val(x)}</b>`) }); }
        const c = pick([7, 11, 6, 13].filter(z => z !== a)), F = (p, q) => FRAC(`ln ${p}`, `ln ${q}`);
        if (t === 2) return Object.assign(mix(v(F(c, a)), [F(a, c), `ln ${c} − ln ${a}`, `${FRAC(c, a)}`, `ln ${FRAC(c, a)}`].map(v)), { h: `<p class="q">${T('ما قيمة x المضبوطة؟', 'What is the exact value of x?')}</p>${ME(`${a}<sup><i>x</i></sup> = ${c}`, 'mt-big')}`, why: ME(`<i>x</i> ln ${a} = ln ${c} &nbsp;⇒&nbsp; <i>x</i> = ${F(c, a)}`) + ME(`<i>x</i> ≈ ${sig(Math.log(c) / Math.log(a), 4)}`) });
        const q = pick([[`${a}<sup><i>x</i></sup> = −${a * a}`, 0], [`${a}<sup><i>x</i></sup> = 0`, 0], [`${a}<sup><i>x</i></sup> = ${FRAC('1', a * a)}`, 1]]), N0 = T('لا يوجد حل', 'no solution');
        return Object.assign(mix(q[1] ? v(-2) : N0, (q[1] ? [v(2), N0, v(-1 / 2), v(0)] : [v(-2), v(0), v(2)])), { h: `<p class="q">${T('ما حل هذه المعادلة؟', 'What is the solution of this equation?')}</p>${ME(q[0], 'mt-big')}`, why: q[1] ? ME(`${FRAC('1', a * a)} = ${a}<sup>−2</sup> &nbsp;⇒&nbsp; <i>x</i> = <b>−2</b>`) : T('ناتج الأسية موجب دائمًا، فلا يساوي صفرًا ولا عددًا سالبًا.', 'An exponential is always positive, so it never equals zero or a negative number.') });
    }

    // ===================================================================== قانون نيوتن للتبريد: ‎T − Ts = (T0 − Ts)·e^(kt)
    const CO = { T0: 80, Ts: 20, t1: 20, T1: 70, t: 30, g: 30, q: {} };
    const CLP = [['a', T('مثال المحاضرة', 'Lecture example'), [80, 20, 20, 70, 30, 30]], ['b', T('كوب شاي', 'A cup of tea'), [90, 25, 5, 70, 10, 50]], ['c', T('ماء بارد يدفأ', 'Cold water warming up'), [5, 30, 10, 12, 25, 25]]];
    const CLK = ['T0', 'Ts', 't1', 'T1', 't', 'g'], TS = sb('T', 's'), T00 = sb('T', '0'), dC = v => `${mn(K.num6(+v.toPrecision(5)))}&nbsp;°C`;
    const mins = m => { const h = Math.floor(m / 60 + 1e-9), r = Math.round(m - h * 60); return m < 90 ? `${sig(m, 4)} min` : r === 60 ? `${h + 1} h` : `${h} h${r ? ` ${r} min` : ''}`; };
    function coolPage(b) {
        let G = null, tm = 0, k = 0, end = 100, bad = '';
        b.innerHTML = `<div class="card lab-bench"><div class="co-top">${K.PIC('tea', 76)}<div class="co-th" data-th></div></div><div data-ch></div><div class="lt-key"><i style="--c:var(--m0)"></i>${T('حرارة الجسم', 'Object')}<i style="--c:var(--m3)"></i>${T('حرارة المحيط', 'Surroundings')}<i style="--c:var(--m1)"></i>${T('القراءة', 'Reading')}<i style="--c:var(--m2)"></i>${T('الآن', 'Now')}</div><div data-rd></div></div>` +
            card('', `${slider('t', T('الزمن', 'Time'), 0, 100, 1, 0)}<div class="btns mt-b"><button class="btn sm" data-go>${T('شغّل الزمن', 'Run the time')}</button></div><div class="lt-fs" data-in></div>${preChips(CLP.map(p => [p[0], p[1]]))}`, { cls: 'lab-ctl' }) +
            card(SOLVE(), '<div data-st></div>', { side: 1, cls: 'lab-res' }) + card(TEST(), '<div data-quiz></div>', { pic: 'tea' }) +
            idea(T('الجسم الساخن يبرد بسرعة في البداية لأن الفرق بينه وبين المحيط كبير، ثم يبطؤ كلما صغر الفرق، ولا ينزل عن حرارة المحيط. لذلك يتناقص الفرق تناقصًا أسيًا، ويكفي قياس واحد بعد زمن معلوم لنجد الثابت k ونعرف الحرارة في أي لحظة. والقانون نفسه يصف الجسم البارد حين يدفأ.', 'A hot object cools quickly at first because it is far from the temperature around it. It slows down as the gap shrinks, and it never drops below the surroundings. The gap decays exponentially, so one reading after a known time is enough to find k and the temperature at any moment. The same law describes a cold object warming up.'));
        const $ = q => b.querySelector(q), ctl = $('.lab-ctl'), at = t => CO.Ts + (CO.T0 - CO.Ts) * Math.exp(k * t), inside = v => (v - CO.Ts) * (CO.T0 - CO.Ts) > 0 && Math.abs(v - CO.Ts) < Math.abs(CO.T0 - CO.Ts), when = v => Math.log((v - CO.Ts) / (CO.T0 - CO.Ts)) / k;
        const calc = () => {
            bad = CO.T0 === CO.Ts ? 's' : !inside(CO.T1) ? 'r' : '';
            k = bad ? 0 : Math.log((CO.T1 - CO.Ts) / (CO.T0 - CO.Ts)) / CO.t1;
            const need = bad ? 100 : Math.max(3.4 / -k, CO.t1 * 1.5, inside(CO.g) ? Math.min(when(CO.g) * 1.12, 9 / -k) : 0), st = STEP(need, 8);
            end = Math.ceil(need / st) * st; CO.t = Math.min(CO.t, end);
            const i = ctl.querySelector('input[data-k="t"]'), s = STEP(end, 160); i.max = end; i.step = s; i.value = CO.t; out(b, 't', mins(CO.t).replace(/<[^>]*>/g, ''));
        };
        // المحرار: من الأبرد للأسخن، ومؤشر على درجة الجسم هسه
        const therm = () => {
            const lo = Math.min(CO.T0, CO.Ts), hi = Math.max(CO.T0, CO.Ts), w = bad ? 0 : clamp((at(CO.t) - lo) / (hi - lo), 0, 1), hot = CO.T0 > CO.Ts;
            $('[data-th]').innerHTML = `<b class="ltr">${bad ? '—' : `${sig(at(CO.t), 4)} °C`}</b><div class="co-bar" dir="ltr"><i style="width:${f1(w * 100)}%"></i><u style="left:${f1(w * 100)}%"></u></div><div class="co-lb" dir="ltr"><span>${dC(lo)}</span><span>${dC(hi)}</span></div><div class="co-lb" dir="ltr"><span>${hot ? T('المحيط', 'surroundings') : T('البداية', 'start')}</span><span>${hot ? T('البداية', 'start') : T('المحيط', 'surroundings')}</span></div>`;
            const p = $('.co-top img'); if (p) p.style.opacity = bad ? 0.5 : '';
        };
        const rd = () => {
            const cell = [[bad ? '—' : `${sig(at(CO.t), 4)} °C`, T('الحرارة الآن', 'temperature now'), 'c2'], [bad ? '—' : mn(k.toFixed(Math.abs(k) < 0.001 ? 6 : 5)), T('الثابت', 'constant') + ' ' + M('<i>k</i>'), 'c0'], [bad ? '—' : mins(+(Math.LN2 / -k).toPrecision(3)), T('ينصف الفرق كل', 'gap halves every'), 'c3']];
            $('[data-rd]').innerHTML = `<div class="lt-rd mt-rd uc-3">${cell.map(([v, t, c]) => `<div><b class="ltr ${c}">${v}</b><span>${t}</span></div>`).join('')}</div>`;
        };
        const st = () => {
            if (bad) { $('[data-st]').innerHTML = `<p class="note lab-note">${bad === 's' ? T('حرارة الجسم تساوي حرارة المحيط، فلا يبرد ولا يسخن. اختر درجتين مختلفتين.', 'The object is already at the temperature of its surroundings, so it neither cools nor warms. Choose two different temperatures.') : T('القراءة المعلومة يجب أن تقع بين حرارة البداية وحرارة المحيط، لأن الجسم يتجه نحو حرارة المحيط ولا يتجاوزها.', 'The known reading must lie between the starting temperature and the surroundings, because the object moves towards the surroundings and never passes them.')}</p>`; return; }
            const { T0, Ts, t1, T1, t, g } = CO, D0 = r2(T0 - Ts), D = r2(T1 - Ts), q = asFrac(D / D0, 400), qh = q ? FRAC(mn(q.p), mn(q.q)) : sig(D / D0, 6), n = v => mn(K.num6(v)), sub = (a, c) => `${n(a)}${c < 0 ? ` + ${n(-c)}` : ` − ${n(c)}`}`, K0 = mn(k.toPrecision(5)), L = [];
            L.push([T('قانون نيوتن للتبريد: الفرق بين حرارة الجسم وحرارة المحيط يتناقص أسيًا مع الزمن:', 'Newton\'s law of cooling: the gap between the object and its surroundings decays exponentially:'), Qe(`${it('T')} − ${TS} = (${T00} − ${TS}) <i>e</i><sup><i>kt</i></sup>`)]);
            L.push([T('نعوّض القراءة المعلومة لنجد الثابت k:', 'Use the known reading to find the constant k:'), [Qe(`${sub(T1, Ts)} = (${sub(T0, Ts)}) <i>e</i><sup>${n(t1)}<i>k</i></sup>`), Qe(`${n(D)} = ${n(D0)} <i>e</i><sup>${n(t1)}<i>k</i></sup> &nbsp;⇒&nbsp; <i>e</i><sup>${n(t1)}<i>k</i></sup> = ${qh}`), Qe(`<i>k</i> = ${FRAC(`ln${PAR(qh)}`, n(t1))} = <b>${K0}</b>`)], T('الثابت سالب لأن الفرق يصغر مع الزمن.', 'The constant is negative because the gap shrinks with time.')]);
            L.push([T(`الحرارة بعد ${ltr(mins(t))}:`, `Temperature after ${mins(t)}:`), [Qe(`${it('T')} = ${TS} + (${T00} − ${TS}) <i>e</i><sup><i>kt</i></sup>`), Qe(`${it('T')} = ${n(Ts)} ${D0 < 0 ? '−' : '+'} ${n(Math.abs(D0))} · <i>e</i><sup>${K0} · ${n(t)}</sup>`), Qe(`${it('T')} = ${n(Ts)} ${D0 < 0 ? '−' : '+'} ${n(Math.abs(D0))} · ${sig(Math.exp(k * t), 5)} = <b>${sig(at(t), 5)} °C</b>`)]]);
            const Gt = T(`الزمن اللازم حتى تصبح الحرارة ${n(g)} °C:`, `Time needed to reach ${n(g)} °C:`);
            if (inside(g)) { const w = r2(g - Ts), z = asFrac(w / D0, 400), zh = z ? FRAC(mn(z.p), mn(z.q)) : sig(w / D0, 6), tt = when(g); L.push([Gt, [Qe(`${sub(g, Ts)} = ${n(D0)} <i>e</i><sup><i>kt</i></sup> &nbsp;⇒&nbsp; <i>e</i><sup><i>kt</i></sup> = ${zh}`), Qe(`${it('t')} = ${FRAC(`ln${PAR(zh)}`, '<i>k</i>')}`), Qe(`${it('t')} = ${FRAC(sig(Math.log(w / D0), 6), K0)} = <b>${sig(tt, 5)} min</b>`)].concat(tt >= 90 ? [Qe(`${it('t')} ≈ <b>${mins(tt)}</b>`)] : [])]); } else L.push([Gt, g === T0 ? T('هذه هي حرارة البداية نفسها، فالزمن صفر.', 'This is the starting temperature itself, so the time is zero.') : g === Ts ? T('يقترب الجسم من حرارة المحيط ولا يساويها تمامًا مهما طال الزمن.', 'The object keeps approaching the temperature of its surroundings but never quite reaches it.') : T('هذه الدرجة خارج المدى بين حرارة البداية وحرارة المحيط، فلا يصل إليها الجسم أبدًا.', 'This temperature is outside the range between the start and the surroundings, so the object never reaches it.')]);
            setSt($('[data-st]'), L);
        };
        const move = () => { out(b, 't', mins(CO.t)); G.over(); therm(); rd(); }, later = each(b, st);
        const all = () => { calc(); const lo = Math.min(CO.T0, CO.Ts, CO.T1), hi = Math.max(CO.T0, CO.Ts, CO.T1), p = Math.max(hi - lo, 1) * 0.13; G.r = [-0.035 * end, end * 1.01, lo - p * (CO.T0 > CO.Ts ? 2.3 : 1), hi + p]; G.draw(); therm(); rd(); st(); };
        G = chart($('[data-ch]'), {
            r: [0, 100, 0, 100], k: 0.56, label: T('منحني الحرارة مع الزمن', 'Temperature against time'), ax: ['<tspan class="it">t</tspan> (min)', '<tspan class="it">T</tspan> °C'], ay: 15,
            base: G => (bad ? '' : `<path class="mg-l c3 d" d="M0 ${f1(G.Y(CO.Ts))}H${G.w}"/><path class="mg-c c0" d="${curve(x => (x < 0 ? NaN : at(x)), G.r, G.w, G.h).d}"/>`) + G.dot(0, CO.T0, 'mg-p c0', 4.5) + (bad ? '' : G.dot(CO.t1, CO.T1, 'mg-p c1', 5.5)),
            over: G => { if (bad) return ''; const y = at(CO.t), t = inside(CO.g) ? when(CO.g) : NaN; return (isFinite(t) && t < end * 1.01 ? G.dot(t, CO.g, 'mg-o c3', 5) : '') + `<path class="mg-l c2 d" d="M${G.P(CO.t, G.r[2])}V${f1(G.Y(y))}H${f1(clamp(G.X(0), 0, G.w))}"/>` + G.dot(CO.t, y, 'mg-p c2', 6.5); },
            read: x => { if (bad) return; stop(); const s = STEP(end, 160); CO.t = r2(clamp(Math.round(x / s) * s, 0, end)); ctl.querySelector('input[data-k="t"]').value = CO.t; move(); later(); }
        });
        const stop = () => clearInterval(tm), same = () => mark(b, id => CLP.find(p => p[0] === id)[2].slice(0, 4).every((v, i) => v === CO[CLK[i]]));
        const inputs = () => { $('[data-in]').innerHTML = field('T0', T('حرارة الجسم في البداية', 'Starting temperature'), mn(CO.T0), '°C') + field('Ts', T('حرارة المحيط', 'Surroundings'), mn(CO.Ts), '°C') + field('t1', T('القراءة: بعد زمن', 'Reading: after a time of'), mn(CO.t1), 'min') + field('T1', T('القراءة: أصبحت الحرارة', 'Reading: temperature became'), mn(CO.T1), '°C') + field('g', T('متى تصل إلى', 'When does it reach'), mn(CO.g), '°C'); };
        bindFields(ctl, (key, v) => { stop(); CO[key] = v; all(); same(); }, (key, v) => (key === 't1' ? v > 0 && v <= 1e5 : v >= -273 && v <= 5000));
        bindSliders(ctl, (key, v) => { stop(); CO.t = v; }, () => { move(); later(); });
        ctl.addEventListener('click', e => {
            if (!e.target.closest('[data-go]') || bad) return;
            stop(); const i = ctl.querySelector('input[data-k="t"]'), s = STEP(end, 160), put = v => { CO.t = v; i.value = v; move(); };
            if (!K.motionOn()) { put(end); st(); return; }
            let n = 0; put(0); tm = setInterval(() => { if (!b.isConnected) { stop(); return; } n++; put(r2(Math.min(end, Math.round(end * n / 90 / s) * s))); if (n >= 90) { stop(); st(); } }, 45);
        });
        bindPre(b, id => { stop(); CLP.find(p => p[0] === id)[2].forEach((v, i) => { CO[CLK[i]] = v; }); inputs(); all(); same(); });
        quizBox($('[data-quiz]'), CO.q, coolQuiz);
        inputs(); all(); same();
    }
    function coolQuiz() {
        const Ts = pick([20, 25, 30]), D = pick([40, 80, 160]), t1 = pick([5, 10, 15, 20]), T0 = Ts + D, T1 = Ts + D / 2, d = v => `<span class="ltr">${mn(v)} °C</span>`, t = rnd(5);
        if (t < 2) {
            const n = t + 2, v = Ts + D / 2 ** n;
            return Object.assign(mix(d(v), [Ts, Ts + D / 2 ** (n + 1), Ts + D / 2 ** (n - 1), v + 5, v / 2].filter(x => x !== v).map(d)), { h: `<p class="q">${T(`جسم حرارته ${T0} °C وضع في غرفة حرارتها ${Ts} °C، فأصبحت حرارته ${T1} °C بعد ${t1} min. كم تصبح بعد ${t1 * n} min من البداية؟`, `An object at ${T0} °C is left in a room at ${Ts} °C. After ${t1} min it is at ${T1} °C. What is its temperature ${t1 * n} min after the start?`)}</p>`, why: T(`الفرق نصف كل ${t1} min:`, `The gap halves every ${t1} min:`) + ME(`${D} → ${Array.from({ length: n }, (_, i) => mn(D / 2 ** (i + 1))).join(' → ')}`) + ME(`${it('T')} = ${Ts} + ${mn(D / 2 ** n)} = <b>${mn(v)} °C</b>`) });
        }
        if (t === 2) { const T2 = Ts + D * pick([0.25, 0.5, 0.75]), v = s => `<span class="mx">${s}</span>`, a = T2 - Ts; return Object.assign(mix(v(FRAC(`ln(${a}/${D})`, t1)), [v(FRAC(`ln(${D}/${a})`, t1)), v(FRAC(`ln(${T2}/${T0})`, t1)), v(`${t1} · ln(${a}/${D})`), v(FRAC(`${T2} − ${T0}`, t1))]), { h: `<p class="q">${T(`جسم حرارته ${T0} °C في محيط حرارته ${Ts} °C، وبعد ${t1} min أصبحت ${T2} °C. أي عبارة تعطي الثابت ${M('<i>k</i>')}؟`, `An object at ${T0} °C sits in surroundings at ${Ts} °C. After ${t1} min it is at ${T2} °C. Which expression gives the constant ${M('<i>k</i>')}?`)}</p>`, why: ME(`${T2} − ${Ts} = (${T0} − ${Ts}) <i>e</i><sup>${t1}<i>k</i></sup>`) + ME(`<i>k</i> = ${FRAC(`ln(${a}/${D})`, t1)}`) }); }
        if (t === 3) return Object.assign(mix(d(Ts), ['0 °C', d(D / 2), d((T0 + Ts) / 2), d(Ts / 2)].map(x => (x[0] === '0' ? `<span class="ltr">0 °C</span>` : x))), { h: `<p class="q">${T(`كوب حرارته ${T0} °C تُرك في غرفة حرارتها ${Ts} °C. إلى أي درجة تقترب حرارته بعد زمن طويل جدًا؟`, `A cup at ${T0} °C is left in a room at ${Ts} °C. Which temperature does it approach after a very long time?`)}</p>`, why: T('حين يكبر الزمن يقترب الحد الأسي من الصفر، فلا يبقى إلا حرارة المحيط:', 'As time grows the exponential term approaches zero, so only the temperature of the surroundings is left:') + ME(`${it('T')} → ${TS} = <b>${Ts} °C</b>`) });
        const q = pick([[T('متى يكون التبريد أسرع؟', 'When is the cooling fastest?'), T('في البداية، حين يكون الفرق أكبر', 'at the start, when the gap is largest'), [T('في النهاية، حين تقترب الحرارتان', 'at the end, when the temperatures are close'), T('في منتصف الزمن', 'half-way through'), T('سرعته ثابتة طوال الوقت', 'it is the same all the time')], T('سرعة التبريد تتناسب مع الفرق بين حرارة الجسم وحرارة المحيط، والفرق أكبر ما يكون في البداية.', 'The rate of cooling is proportional to the gap between the object and its surroundings, and the gap is largest at the start.')],
            [T('أي قيمة للثابت k تعني أسرع تبريد؟', 'Which value of k means the fastest cooling?'), '<span class="ltr">−0.2</span>', ['−0.1', '−0.05', '−0.01'].map(x => `<span class="ltr">${x}</span>`), T('كلما كبر مقدار k من دون إشارته تناقص الفرق أسرع.', 'The larger the size of k, ignoring its sign, the faster the gap shrinks.')],
            [T('لماذا يكون الثابت k سالبًا؟', 'Why is the constant k negative?'), T('لأن الفرق بين الحرارتين يتناقص مع الزمن', 'because the gap between the temperatures shrinks with time'), [T('لأن حرارة الجسم سالبة', 'because the object is below zero'), T('لأن الزمن سالب', 'because time is negative'), T('لأن حرارة المحيط تنخفض', 'because the surroundings get colder')], T('إذا كان k سالبًا تناقص الحد الأسي مع الزمن. وهذا صحيح للجسم الذي يبرد وللجسم الذي يدفأ.', 'With k negative the exponential term shrinks as time passes. This is true both for an object that cools and for one that warms up.')]]);
        return Object.assign(mix(q[1], q[2]), { h: `<p class="q">${q[0]}</p>`, why: q[3] });
    }
    window.Lab.add({ plot: plotPage, tan: tabbed('tnx', [['tan', T('المماس', 'Tangent'), tanTab], ['mv', T('الحركة', 'Motion'), moveTab]]), unit: tabbed('unx', [['c', T('الدائرة', 'Circle'), unitTab], ['r', T('من نسبة واحدة', 'From one ratio'), ratioTab], ['i', T('المتطابقات', 'Identities'), idTab], ['e', T('المعادلات', 'Equations'), trigEq]]),
        deriv: tabbed('dvx', [['d', T('المشتقة', 'Derivative'), derivTab], ['i', T('الاشتقاق الضمني', 'Implicit'), implTab], ['c', T('قاعدة السلسلة', 'Chain rule'), chainTab]]),
        limit: limPage, slope: tabbed('slx', [['l', T('المستقيم', 'The line'), slopeTab], ['p', T('نقطة ومستقيم', 'Point and line'), distTab], ['c', T('استقامة النقاط', 'Collinear points'), lineTab]]),
        expo: tabbed('exx', [['g', T('الرسم', 'Graph'), expTab], ['l', T('القوانين', 'Laws'), lawTab], ['e', T('حل المعادلة', 'Solve'), eqTab]]),
        cool: coolPage });
})();
