/* lab-ws.js — أدوات مختبر الورش (v93): دائرة الإنارة، السلم، الجرس، الفلورسنت، مقاسات الأسلاك، القدمة ذات الورنية، السلامة والمطافئ
 * يتحمّل أول ما تنفتح وحدة منها (lab.js ← toolPage). الأجزاء المشتركة من Lab.kit، ولوح التوصيل (الحل والرسم والفحص) هنا.
 * الدوائر والجداول من محاضرتي «الورش الهندسية» نفسها: السلامة والصحة المهنية، والورشة الكهربائية.
 */
(function () {
    'use strict';
    const K = window.Lab.kit;
    const { clamp, I, IC, motionOn, svgOpen, txt, flow, startFlow, slider, out, bindSliders, idea, segBtns, bindSeg, subPage, dragBox, f1, f2, ltr, eq, card, reads, steps, preChips, bindPre, field, bindFields, stepRow, quizBox, rnd, pick, mix, num, gauss, lsGet, lsSet } = K;
    const S = K.S, EN = K.EN;
    // رقم ويّاه وحدته داخل نص عربي ينعزل باتجاهه حتى ما ينقلب
    const NU = /\d+(?:\.\d+)?\s(?:k?Ω|k?V|m?A|k?W|mm²|mm|cm|m|Hz|ft)(?![\w²])|\d+(?:\.\d+)?%/g, T = (ar, en) => K.T(ar.replace(NU, '<span class="ltr">$&</span>'), en);
    const PIN = { a1: 'A1', a2: 'A2', b1: 'B1', b2: 'B2' };   // أطراف الأنبوب
    const mn = x => String(x).replace(/-/g, '−'), num6 = x => mn(K.num6(x)), sig = (x, n) => mn(K.sig(x, n));
    const mark = (b, is) => b.querySelectorAll('[data-pre]').forEach(x => x.classList.toggle('on', !!is(x.getAttribute('data-pre'))));   // المثال الشغّال بلون
    const TEST = () => T('اختبر نفسك', 'Test yourself'), SOLVE = () => T('الحل بالخطوات', 'Step by step');
    const plain = s => String(s).replace(/<[^>]+>/g, '');   // نص بلا وسوم (لأسماء الأزرار)

    // ===================================================================== لوح التوصيل: الحل الكهربائي
    // الدائرة C: القطع P = [الاسم، النوع، مكان وسطها]، و tap أماكن أطراف المصدر (L الطور، N المحايد، E الأرضي)، و st خطوات التوصيل.
    // التوصيل W: كل طرف ← رقم سلكه. الأطراف بنفس الرقم موصولة ببعضها (نفس العقدة).
    const VS = 220;
    // أنواع القطع: low = صف المفاتيح (تحت)، و t الأطراف [الاسم، بُعده عن وسط القطعة]
    const KIND = {
        lamp: { t: [['a', -17], ['b', 17]] }, bell: { t: [['a', -15], ['b', 15]] }, trafo: { t: [['P1', -46], ['P2', -20], ['S1', 20], ['S2', 46]] }, lcs: { t: [['L', -21], ['N', 0], ['O', 21]] },
        tube: { t: [['a1', -158], ['a2', -132], ['b1', 132], ['b2', 158]] }, choke: { t: [['a', -21], ['b', 21]] }, starter: { t: [['a', -12], ['b', 12]] }, fix: { t: [['L', -24], ['E', 0], ['N', 24]] },
        sw1: { low: 1, t: [['L', -16], ['1', 16]] }, sw2: { low: 1, t: [['L', -29], ['1', 0], ['2', 29]] }, co: { low: 1, t: [['1', -26], ['C', 0], ['2', 26]] },
        im: { low: 1, t: [['1', -39], ['2', -13], ['3', 13], ['4', 39]] }, push: { low: 1, t: [['1', -16], ['2', 16]] }, sock: { low: 1, t: [['L', -24], ['E', 0], ['N', 24]] }
    };
    const TUBE = { 20: { v: 57, i: 0.37 }, 40: { v: 103, i: 0.43 } };   // جهد الأنبوب وتياره وهو مضيء
    // التلامسات المغلقة حسب وضعية المفتاح s
    const CLOSED = {
        sw1: s => (s ? [['L', '1']] : []), sw2: s => [['L', '1'], ['L', '2']].filter((_, i) => (s >> i) & 1), co: s => [['C', s ? '2' : '1']],
        im: s => (s ? [['1', '4'], ['3', '2']] : [['1', '2'], ['3', '4']]), push: s => (s ? [['1', '2']] : []), lcs: s => (s ? [['L', 'O']] : [])
    };
    // الأحمال: [اسم الحمل، طرف، طرف، مقاومته، قدرته] (المقاومة من القدرة: R = V²/P)
    function loadsOf(p, st) {
        const [id, k, , o] = p, q = o || {}, r = (v, w) => v * v / w;
        if (k === 'lamp') return st.out && st.out[id] ? [] : [[id, 'a', 'b', r(q.v || VS, q.w || 60), q.w || 60]];   // out: مصباح محترق (سلكه مقطوع)
        if (k === 'bell') return [[id, 'a', 'b', r(q.v || VS, q.w || 8), q.w || 8]];
        if (k === 'lcs') return [[id, 'L', 'N', r(VS, 1), 1]];
        if (k === 'choke') return [[id, 'a', 'b', (VS - TUBE[20].v) / TUBE[20].i, 0]];
        if (k === 'fix') return [[id, 'L', 'N', VS / TUBE[q.w || 20].i, VS * TUBE[q.w || 20].i]];
        if (k === 'starter') return st.tube === 'heat' ? [[id, 'a', 'b', 1, 0]] : [];
        if (k === 'tube') return [[id + ':a', 'a1', 'am', 3, 0], [id + ':A', 'am', 'a2', 3, 0], [id + ':b', 'b1', 'bm', 3, 0], [id + ':B', 'bm', 'b2', 3, 0]].concat(st.tube === 'arc' ? [[id, 'am', 'bm', TUBE[20].v / TUBE[20].i, 0]] : []);
        return [];
    }
    // يحل الدائرة بجهود العقد. st: وضعية كل مفتاح باسمه، brk القاطع، night الليل، tube حالة الفلورسنت (heat البادئ مغلق، arc الأنبوب مضيء)
    // النتيجة: v جهد كل طرف، i تيار كل طرف داخل للقطعة، k قدرة كل حمل نسبةً لقدرته، It تيار المصدر، short قصر
    function solve(C, W, st) {
        const run = lcs => {
            const node = t => (W[t] ? '#' + W[t] : t), V = {}, R = { v: {}, i: {}, k: {}, w: {}, It: 0 };
            if (node('L') === node('N') || node('L') === node('E')) return { ...R, short: 1 };
            V[node('L')] = VS; V[node('N')] = 0; V[node('E')] = 0;
            const el = [], tr = [];
            C.P.forEach(p => {
                const at = t => node(p[0] + '.' + t), s = p[1] === 'lcs' ? lcs[p[0]] : st[p[0]];
                (CLOSED[p[1]] ? CLOSED[p[1]](s || 0) : []).forEach(([a, b]) => el.push([null, p[0] + '.' + a, p[0] + '.' + b, 1e-3, 0, at(a), at(b)]));
                loadsOf(p, st).forEach(([id, a, b, r, w]) => el.push([id, p[0] + '.' + a, p[0] + '.' + b, r, w, at(a), at(b)]));
                if (p[1] === 'trafo') { tr.push([p[0], ['P1', 'P2', 'S1', 'S2'].map(at), VS / ((p[3] || {}).v || 12)]); el.push([null, p[0] + '.P1', p[0] + '.P2', VS * VS / 1.5, 0, at('P1'), at('P2')]); }
            });
            const ix = {}, nd = [], put = n => { if (V[n] === undefined && ix[n] === undefined) { ix[n] = nd.length; nd.push(n); } };
            el.forEach(e => { put(e[5]); put(e[6]); }); tr.forEach(t => t[1].forEach(put));
            const n = nd.length, m = n + tr.length, M = Array.from({ length: m }, () => new Array(m).fill(0)), B = new Array(m).fill(0);
            const add = (r, nn, g) => { if (ix[nn] !== undefined) M[r][ix[nn]] += g; else B[r] -= g * V[nn]; };   // حد بمعادلة: جهد العقدة nn بمعامل g
            for (let j = 0; j < n; j++) M[j][j] += 1e-9;   // تسريب صغير جدًا حتى العقدة المعلّقة يكون إلها حل
            el.forEach(([, , , r, , a, b]) => { if (a === b) return; [[a, b], [b, a]].forEach(([x, y]) => { if (ix[x] === undefined) return; add(ix[x], x, 1 / r); add(ix[x], y, -1 / r); }); });
            tr.forEach(([, [p1, p2, s1, s2], a], j) => {
                const q = n + j;
                [[p1, 1 / a], [p2, -1 / a], [s1, -1], [s2, 1]].forEach(([x, g]) => { if (ix[x] !== undefined) M[ix[x]][q] += g; });
                add(q, s1, 1); add(q, s2, -1); add(q, p1, -1 / a); add(q, p2, 1 / a); M[q][q] += 0.4;
            });
            const x = m ? gauss(M, B) : [];
            if (!x) return { ...R, short: 1 };
            nd.forEach((d, j) => { V[d] = x[j]; });
            const cur = (t, c) => { R.i[t] = (R.i[t] || 0) + c; };
            el.forEach(([id, a, b, r, w, na, nb]) => { const c = (V[na] - V[nb]) / r; cur(a, c); cur(b, -c); if (id) { R.k[id] = w ? c * c * r / w : 0; R.w[id] = c * c * r; R.i[id] = Math.abs(c); } });
            tr.forEach(([id, , a], j) => { const c = x[n + j]; cur(id + '.S1', -c); cur(id + '.S2', c); cur(id + '.P1', c / a); cur(id + '.P2', -c / a); R.sec = Math.max(R.sec || 0, Math.abs(c)); });
            Object.keys(geo(C).T).forEach(t => { const d = node(t); R.v[t] = V[d] === undefined ? 0 : V[d]; });
            // تيار أطراف المصدر: كل الداخل للقطع من نفس العقدة
            ['L', 'N', 'E'].forEach(t => { let c = 0; const d = node(t); Object.keys(R.i).forEach(q => { if (q.includes('.') && node(q) === d) c += R.i[q]; }); R.i[t] = -c; });
            R.It = Math.abs(R.i.L);
            if (R.It > 16) R.short = 1;
            return R;
        };
        if (st.brk === 0) { const z = { v: {}, i: {}, k: {}, w: {}, It: 0, off: 1 }; Object.keys(geo(C).T).forEach(t => { z.v[t] = 0; }); return z; }
        const cells = C.P.filter(p => p[1] === 'lcs'), r = run({});
        if (!cells.length || r.short || !st.night) return r;
        const on = {};
        cells.forEach(p => { on[p[0]] = r.k[p[0]] > 0.6 ? 1 : 0; });   // الخلية تشتغل إذا هي نفسها تاخذ جهد المصدر (L و N)
        return run(on);
    }
    // درجة شغل الحمل: 0 طافي، 1 ضعيف، 2 طبيعي، 3 يحترق
    const lev = k => (k < 0.02 ? 0 : k < 0.6 ? 1 : k < 1.7 ? 2 : 3);

    // ===== الفلورسنت على اللوح: يضيء إذا الملف الخانق والفتيلتان والبادئ كلها بمسار واحد =====
    // ok يضيء، bang ماكو ملف خانق يحدد التيار، why السبب إذا ما اشتغل
    function tubeTest(C, W, st) {
        const tb = C.P.find(p => p[1] === 'tube');
        if (!tb) return null;
        const ch = C.P.find(p => p[1] === 'choke')[0], sr = C.P.find(p => p[1] === 'starter')[0], id = tb[0];
        const h = solve(C, W, { ...st, tube: 'heat' });
        if (h.off) return { ok: 0, why: 'off' };
        const fa = Math.max(h.i[id + ':a'] || 0, h.i[id + ':A'] || 0), fb = Math.max(h.i[id + ':b'] || 0, h.i[id + ':B'] || 0), cc = h.i[ch] || 0, cs = h.i[sr] || 0;
        if (h.short || fa > 2 || fb > 2) return { ok: 0, bang: 1, why: 'choke' };
        const all = [h.i[id + ':a'], h.i[id + ':A'], h.i[id + ':b'], h.i[id + ':B'], cc, cs].map(x => x || 0);
        if (Math.min(...all) < 0.2) return { ok: 0, why: Math.max(...all) < 0.05 ? 'open' : cc < 0.2 ? 'choke' : 'part' };
        const a = solve(C, W, { ...st, tube: 'arc' });
        return (a.i[id] || 0) > 0.2 && Math.abs((a.i[ch] || 0) - a.i[id]) < 0.05 ? { ok: 1 } : { ok: 0, why: 'part' };
    }

    // ===================================================================== فحص توصيل الطالب: نقارنه بالحل بكل وضعيات المفاتيح
    const CTRL = { sw1: 2, sw2: 4, co: 2, im: 2, push: 2 };
    function statesOf(C) {
        let L = [{ brk: 1, night: 0 }];
        C.P.forEach(p => { const n = CTRL[p[1]]; if (n) L = L.flatMap(s => Array.from({ length: n }, (_, i) => ({ ...s, [p[0]]: i }))); });
        if (C.P.some(p => p[1] === 'lcs')) L = L.flatMap(s => [s, { ...s, night: 1 }]);
        return L;
    }
    // السلك من خطوات الحل: كل خطوة توصل أطرافها ببعضها
    function wired(list) {
        const W = {}; let n = 0;
        list.forEach(s => join(W, s[0].split(' '), () => ++n));
        return W;
    }
    function join(W, ts, next) {
        const ks = [...new Set(ts.map(t => W[t]).filter(Boolean))], k = ks.length ? Math.min(...ks) : next();
        Object.keys(W).forEach(t => { if (ks.includes(W[t])) W[t] = k; });
        ts.forEach(t => { W[t] = k; });
        return W;
    }
    const netOf = C => C.W || (C.W = wired(C.st));
    const LOAD = ['lamp', 'bell', 'fix'];
    function check(C, W) {
        const A = netOf(C), all = Object.keys(geo(C).T), SS = statesOf(C);
        const lone = all.find(t => A[t] && t.includes('.') && !W[t]);
        for (const st of SS) {
            const a = solve(C, W, st);
            if (a.short) return { bad: 'short', st };
        }
        if (lone) return { bad: 'open', t: lone };
        for (const st of SS) {
            const a = solve(C, W, st), b = solve(C, A, st);
            for (const p of C.P) {
                if (!LOAD.includes(p[1])) continue;
                const x = lev(a.k[p[0]] || 0), y = lev(b.k[p[0]] || 0);
                if (x !== y) return { bad: x === 3 ? 'burn' : y === 0 ? 'on' : x === 0 ? 'off' : 'dim', id: p[0], st };
            }
            const tb = C.P.find(p => p[1] === 'tube');
            if (tb) { const x = tubeTest(C, W, st), y = tubeTest(C, A, st); if (x.bang) return { bad: 'bang', id: tb[0], st }; if (x.ok !== y.ok) return { bad: y.ok ? 'tube' : 'on', id: tb[0], st, why: x.why }; }
            const sk = C.P.find(p => p[1] === 'sock');
            if (sk && Math.abs(a.v[sk[0] + '.L'] - a.v[sk[0] + '.N']) < 200) return { bad: 'sock', id: sk[0], st };
        }
        // الطرف يبقى مكهرب والمصباح طافي: المفتاح على المحايد
        for (const st of SS) {
            const a = solve(C, W, st), b = solve(C, A, st);
            for (const p of C.P) if (LOAD.concat('tube', 'trafo').includes(p[1])) for (const [t] of KIND[p[1]].t) { const q = p[0] + '.' + t; if (t !== 'E' && a.v[q] > 60 && b.v[q] < 20 && !lev(b.k[p[0]] || 0)) return { bad: 'neutral', id: p[0], st }; }
        }
        for (const p of C.P) if (KIND[p[1]].t.some(t => t[0] === 'E') && A[p[0] + '.E'] && (!W.E || W[p[0] + '.E'] !== W.E)) return { bad: 'earth', id: p[0] };
        const sk = C.P.find(p => p[1] === 'sock');
        if (sk && solve(C, W, SS[0]).v[sk[0] + '.L'] < 200) return { bad: 'swap', id: sk[0] };
        return { ok: 1 };
    }

    // ===================================================================== لوح التوصيل: الأماكن ومسارات الأسلاك
    const WB = 360, TY = 148, CY = 161, RAIL = { L: 17, N: 31, E: 45 };
    // مكان كل طرف [x، y، اتجاه خروج السلك: 1 نازل من القطع الفوق، −1 صاعد من المفاتيح]. و h طول اللوح
    function geo(C) {
        if (C.g) return C.g;
        const ch = C.ch || 80, by = CY + ch + 13, T = {}, low = C.P.some(p => KIND[p[1]].low);
        ['L', 'N', 'E'].forEach(k => { if (C.tap[k]) T[k] = [C.tap[k], TY, 1]; });
        C.P.forEach(([id, k, x]) => KIND[k].t.forEach(([t, dx]) => { T[id + '.' + t] = KIND[k].low ? [x + dx, by, -1] : [x + dx, TY, 1]; }));
        return (C.g = { T, by, ch, h: low ? by + 126 : by + 4 });
    }
    // كل عقدة تاخذ سطر أفقي لوحدها داخل علبة التوزيع، وترتيب الأسطر اللي بيه أقل تقاطعات
    function route(C, W) {
        const g = geo(C), N = {};
        Object.keys(W).forEach(t => { if (g.T[t]) (N[W[t]] = N[W[t]] || []).push(t); });
        const L = Object.keys(N).filter(k => N[k].length > 1).map(k => { const t = N[k].sort((a, b) => g.T[a][0] - g.T[b][0]); return { k, t, a: g.T[t[0]][0], b: g.T[t[t.length - 1]][0] }; });
        const inn = (i, j, d) => j.t.filter(t => g.T[t][2] === d && g.T[t][0] > i.a - 5 && g.T[t][0] < i.b + 5).length, cost = (i, j) => inn(i, j, 1) + inn(j, i, -1);   // i فوق j
        const all = o => { let s = 0; for (let a = 0; a < o.length; a++) for (let b = a + 1; b < o.length; b++) s += cost(o[a], o[b]); return s; };
        let best = L, bc = all(L);
        for (let go = true, n = 0; go && n < 12; n++) {
            go = false;
            for (let a = 0; a < best.length; a++) for (let b = 0; b < best.length; b++) {
                if (a === b) continue;
                const o = best.slice(), [m] = o.splice(a, 1); o.splice(b, 0, m);
                const c = all(o);
                if (c < bc) { best = o; bc = c; go = true; }
            }
        }
        best.forEach((q, i) => { q.y = f1(CY + g.ch * (i + 1) / (best.length + 1)); });
        return best;
    }
    // لون السلك: أحمر من الطور، أزرق محايد، أخضر أرضي، أصفر بين مفاتيح السلم، بنفسجي 12 فولت، والأسود راجع من المفتاح للحمل
    function hue(C, t) {
        const kind = q => (C.P.find(p => p[0] === q.split('.')[0]) || [])[1];
        if (t.includes('L')) return 'L';
        if (t.includes('N')) return 'N';
        if (t.includes('E')) return 'E';
        if (t.some(q => /\.S[12]$/.test(q))) return 'V';
        return t.every(q => ['co', 'im'].includes(kind(q))) ? 'Y' : 'K';
    }
    const WC = { L: ['#dc2626', '#7f1d1d'], N: ['#2563eb', '#1e3a8a'], E: ['#16a34a', '#14532d'], Y: ['#facc15', '#854d0e'], V: ['#a855f7', '#581c87'], K: ['#27303f', '#05070a'] };
    // سلك معزول: حافة غامقة ولون ولمعة، وتوهج إذا عليه جهد
    const cable = (d, c, live, dim) => (live ? `<path class="ws-gl" d="${d}" stroke="${c === 'K' ? '#f59e0b' : WC[c][0]}"/>` : '') + `<g class="ws-w${dim ? ' dim' : ''}"><path d="${d}" stroke="${WC[c][1]}" stroke-width="5.6"/><path d="${d}" stroke="${WC[c][0]}" stroke-width="3.8"/>` +
        (c === 'E' ? `<path d="${d}" stroke="#fde047" stroke-width="1.7" stroke-dasharray="5 7" stroke-linecap="butt"/>` : `<path d="${d}" stroke="#fff" stroke-opacity="${c === 'Y' ? 0.55 : 0.32}" stroke-width="1.1" transform="translate(-.7 -.8)"/>`) + '</g>';
    // مسار من طرف لسطر العقدة ثم لطرف ثاني، بزوايا مدوّرة
    function bend(p, q, y) {
        const r = Math.min(6, Math.abs(q[0] - p[0]) / 2, Math.abs(y - p[1]), Math.abs(y - q[1])), s = q[0] > p[0] ? 1 : -1, u = p[1] < y ? -1 : 1, v = q[1] < y ? -1 : 1;
        return `M${p[0]} ${p[1]}V${f1(y + u * r)}Q${p[0]} ${y} ${f1(p[0] + s * r)} ${y}H${f1(q[0] - s * r)}Q${q[0]} ${y} ${q[0]} ${f1(y + v * r)}V${q[1]}`;
    }

    // ===================================================================== لوح التوصيل: رسم القطع
    const stop = s => s.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a == null ? '' : ` stop-opacity="${a}"`}/>`).join('');
    const lin = (id, s, h) => `<linearGradient id="${id}" x1="0" y1="0" x2="${h ? 1 : 0}" y2="${h ? 0 : 1}">${stop(s)}</linearGradient>`, rad = (id, s, x, y, r) => `<radialGradient id="${id}" cx="${x}" cy="${y}" r="${r}">${stop(s)}</radialGradient>`;
    const wsDefs = () => '<defs>' + lin('wsWd', [[0, '#dcb680'], [0.5, '#cda168'], [1, '#b98a4e']]) + lin('wsPl', [[0, '#ffffff'], [1, '#d5dae3']]) + lin('wsUp', [[0, '#ffffff'], [1, '#eceff4']]) + lin('wsIn', [[0, '#aeb6c3'], [1, '#d9dee7']]) + lin('wsOut', [[0, '#cfd5df'], [1, '#a9b1be']]) +
        rad('wsBr', [[0, '#fff5c8'], [0.45, '#e2b64a'], [1, '#865f12']], 0.35, 0.3, 0.8) + rad('wsBell', [[0, '#fffbe0'], [0.35, '#f3c94f'], [0.75, '#c58a16'], [1, '#7c5208']], 0.36, 0.25, 0.95) + lin('wsMt', [[0, '#f8fafc'], [0.45, '#b6bdc9'], [1, '#6b7280']]) + lin('wsMh', [[0, '#7b8494'], [0.3, '#eef1f5'], [0.6, '#aab2bf'], [1, '#5d6675']], 1) +
        rad('wsGo', [[0, '#ffffff', 0.85], [0.55, '#e8f0f8', 0.42], [1, '#9fb0c4', 0.62]], 0.38, 0.32, 0.8) + rad('wsOn', [[0, '#ffffff'], [0.4, '#fff2a8'], [1, '#ffb01f']], 0.5, 0.5, 0.62) + rad('wsHa', [[0, '#fff3b0', 0.95], [0.4, '#ffd84d', 0.45], [1, '#ffc933', 0]], 0.5, 0.5, 0.5) +
        lin('wsTb', [[0, '#cfd8e3'], [0.35, '#ffffff'], [1, '#aab6c6']]) + lin('wsTo', [[0, '#e6f7ff'], [0.4, '#ffffff'], [1, '#bfe6ff']]) + rad('wsHb', [[0, '#d9f3ff', 0.9], [1, '#7dd3fc', 0]], 0.5, 0.5, 0.5) + rad('wsHr', [[0, '#ffb36b', 0.95], [0.5, '#fb7a1e', 0.5], [1, '#fb7a1e', 0]], 0.5, 0.5, 0.5) + '</defs>';
    const wood = (h, w) => `<rect x="2" y="5" width="${(w || WB) - 4}" height="${h - 6}" rx="16" fill="#4a2f12" opacity=".75"/><rect x="2" y="2" width="${(w || WB) - 4}" height="${h - 6}" rx="16" fill="url(#wsWd)"/>` +
        [0.14, 0.31, 0.47, 0.66, 0.85].map((k, i) => `<path class="ws-gr" d="M6 ${f1(h * k)}C${90 + i * 14} ${f1(h * k - 7 + i * 3)} ${210 - i * 9} ${f1(h * k + 9 - i * 3)} ${(w || WB) - 6} ${f1(h * k - 2)}"/>`).join('') + `<rect x="2.8" y="2.8" width="${(w || WB) - 5.600}" height="${f1(h - 7.6)}" rx="15.400" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1.200"/>`;
    const wtx = (x, y, s, cls) => txt(f1(x), f1(y), s, 'wt' + (cls ? ' ' + cls : ''));
    const plate = (x, y, w, h) => `<rect x="${x - w / 2}" y="${y + 2.500}" width="${w}" height="${h}" rx="9" fill="#2a1a08" opacity=".45"/><rect x="${x - w / 2}" y="${y}" width="${w}" height="${h}" rx="9" fill="url(#wsPl)"/><rect x="${x - w / 2 + 0.8}" y="${y + 0.8}" width="${w - 1.600}" height="${h - 1.600}" rx="8.200" fill="none" stroke="#fff" stroke-width="1.200"/>`;
    // الزر المتأرجح: نصه المضغوط غامق ونصه الثاني مرتفع. led: نقطة برتقالية للمفتاح الشغّال
    const rocker = (x, y, w, h, on, led) => {
        const x0 = x - w / 2, m = y + h / 2, a = on ? 'wsUp' : 'wsIn', b = on ? 'wsOut' : 'wsUp';
        return `<rect x="${x0 - 1.500}" y="${y - 1.500}" width="${w + 3}" height="${h + 3}" rx="5.500" fill="#8f98a8"/><path d="M${x0} ${m}V${y + 4}a4 4 0 0 1 4 -4H${x0 + w - 4}a4 4 0 0 1 4 4V${m}Z" fill="url(#${a})"/><path d="M${x0} ${m}V${y + h - 4}a4 4 0 0 0 4 4H${x0 + w - 4}a4 4 0 0 0 4 -4V${m}Z" fill="url(#${b})"/>` +
            `<path d="M${x0} ${m}H${x0 + w}" stroke="#7d8696" stroke-width=".9"/>` + (led ? `<circle cx="${x}" cy="${on ? y + h - 8 : y + 8}" r="2.600" fill="${on ? '#f97316' : '#8b94a3'}"/>` : `<path d="M${x - 5} ${y + 9}l5 -4.500l5 4.500M${x - 5} ${y + h - 9}l5 4.500l5 -4.500" fill="none" stroke="#7d8696" stroke-width="1.300"/>`);
    };
    // نافذة التلامسات (الرمز التنفيذي): خطوط ثابتة، والذراع المتحرك برتقالي
    function contacts(k, x, y, s) {
        const l = d => `<path class="ws-cl" d="${d}"/>`, m = d => `<path class="ws-cm" d="${d}"/>`, c = (...p) => p.map(([a, b]) => `<circle class="ws-cd" cx="${a}" cy="${b}" r="2.300"/>`).join('');
        if (k === 'sw1') return l(`M${x - 16} ${y}V${y + 17}M${x + 16} ${y}V${y + 17}`) + m(s ? `M${x - 16} ${y + 17}H${x + 16}` : `M${x - 16} ${y + 17}L${x + 11} ${y + 30}`) + c([x - 16, y + 17], [x + 16, y + 17]);
        if (k === 'sw2') return l(`M${x - 29} ${y}V${y + 30}H${x + 15}M${x} ${y}V${y + 13}M${x + 29} ${y}V${y + 13}`) + [0, 1].map(j => { const px = x - 14 + 29 * j; return m((s >> j) & 1 ? `M${px} ${y + 30}L${px + 14} ${y + 13}` : `M${px} ${y + 30}L${px - 7} ${y + 13}`) + c([px, y + 30], [px + 14, y + 13]); }).join('');
        if (k === 'co') return l(`M${x} ${y}V${y + 29}M${x - 26} ${y}V${y + 14}M${x + 26} ${y}V${y + 14}`) + m(`M${x} ${y + 29}L${x + (s ? 26 : -26)} ${y + 14}`) + c([x, y + 29], [x - 26, y + 14], [x + 26, y + 14]);
        if (k === 'im') { const u = (a, b, d) => m(`M${x + a} ${y + 7}V${y + d - 5}q0 5 5 5H${x + b - 5}q5 0 5 -5V${y + 7}`); return l([-39, -13, 13, 39].map(d => `M${x + d} ${y}V${y + 8}`).join('')) + (s ? u(-39, 39, 31) + u(-13, 13, 19) : u(-39, -13, 25) + u(13, 39, 25)) + c(...[-39, -13, 13, 39].map(d => [x + d, y + 8])); }
        if (k === 'push') { const b = s ? 14 : 21; return l(`M${x - 16} ${y}V${y + 14}M${x + 16} ${y}V${y + 14}`) + m(`M${x - 19} ${y + b}H${x + 19}M${x} ${y + b}V${y + 34}`) + c([x - 16, y + 14], [x + 16, y + 14]); }
        return '';
    }
    const box = (x, y, w, h) => `<rect class="ws-bx" x="${x - w / 2}" y="${y}" width="${w}" height="${h}" rx="5"/>`;
    // المصباح: قاعدة بيضاء وقلب معدني وزجاج. k شدة الإضاءة من 0 إلى 1، و bad محترق
    function lampG(x, k, bad, y) {
        y = y || 0;
        const b = `M${x - 7.500} ${y + 116}C${x - 8} ${y + 106} ${x - 19} ${y + 103} ${x - 19} ${y + 89}A19 19 0 1 1 ${x + 19} ${y + 89}C${x + 19} ${y + 103} ${x + 8} ${y + 106} ${x + 7.500} ${y + 116}Z`, o = clamp(Math.pow(k, 0.6), 0, 1);
        return (k > 0.004 ? `<circle cx="${x}" cy="${y + 90}" r="${f1(30 + 14 * o)}" fill="url(#wsHa)" opacity="${f2(0.25 + 0.75 * o)}"/>` : '') + `<path d="${b}" fill="${bad ? '#3f3f46' : 'url(#wsGo)'}"/>` + (k > 0.004 ? `<path d="${b}" fill="url(#wsOn)" opacity="${f2(0.2 + 0.8 * o)}"/>` : '') + `<path d="${b}" fill="none" stroke="#64748b" stroke-opacity=".7" stroke-width="1"/>` +
            `<path d="M${x - 4} ${y + 114}L${x - 7} ${y + 93}l3 -4l3 4l3 -4l3 4l3 -4l-1 4L${x + 4} ${y + 114}" fill="none" stroke="${bad ? '#18181b' : k > 0.004 ? '#fffbe6' : '#92400e'}" stroke-width="1.200"${bad ? ' stroke-dasharray="4 3"' : ''}/><path d="M${x - 12} ${y + 84}a13 13 0 0 1 8 -9" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="2" stroke-linecap="round"/>` +
            `<rect x="${x - 8.500}" y="${y + 114}" width="17" height="10" rx="1.500" fill="url(#wsMh)"/><path d="M${x - 8.500} ${y + 117.500}h17M${x - 8.500} ${y + 120.500}h17" stroke="#475569" stroke-opacity=".6"/><path d="M${x - 13} ${y + 123}H${x + 13}L${x + 22} ${y + 138}a3 3 0 0 1 -3 4H${x - 19}a3 3 0 0 1 -3 -4Z" fill="url(#wsPl)" stroke="#94a3b8" stroke-width=".8"/>`;
    }
    const bellG = (x, on, bad) => `<g class="ws-bl${on ? ' on' : ''}">` + (on ? [32, 39].map(r => `<path class="ws-rg" d="M${x - r} 112A${r} ${r} 0 0 1 ${f1(x - r * 0.7)} ${f1(112 - r * 0.72)}M${x + r} 112A${r} ${r} 0 0 0 ${f1(x + r * 0.7)} ${f1(112 - r * 0.72)}"/>`).join('') : '') +
        `<path d="M${x - 25} 118A25 25 0 0 1 ${x + 25} 118Z" fill="url(#wsBell)"${bad ? ' opacity=".45"' : ''}/><path d="M${x - 16} 106a16 14 0 0 1 9 -9" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="2.200" stroke-linecap="round"/><circle cx="${x}" cy="91.500" r="3.400" fill="url(#wsMt)"/><rect x="${x - 29}" y="117" width="58" height="7" rx="3" fill="url(#wsMt)"/><path d="M${x - 19} 124H${x + 19}V138a3 3 0 0 1 -3 3H${x - 16}a3 3 0 0 1 -3 -3Z" fill="url(#wsPl)" stroke="#94a3b8" stroke-width=".8"/></g>`;
    const coil = (x, y, n, s, c) => `<path d="M${x} ${y}${Array.from({ length: n }, () => `a5 5 0 0 ${s > 0 ? 1 : 0} 0 9`).join('')}" fill="none" stroke="${c}" stroke-width="2.200"/>`;
    const trafoG = (x, on, v2) => `<rect x="${x - 58}" y="74" width="116" height="68" rx="8" fill="#2a1a08" opacity=".4"/><rect x="${x - 58}" y="71" width="116" height="68" rx="8" fill="url(#wsPl)" stroke="#94a3b8" stroke-width=".8"/><path d="M${x - 46} 142V126H${x - 13}M${x - 20} 142V134M${x + 46} 142V126H${x + 13}M${x + 20} 142V134" fill="none" stroke="#475569" stroke-width="1.400" opacity="0"/>` +
        `<rect x="${x - 3.500}" y="82" width="2.400" height="42" fill="#475569"/><rect x="${x + 1.100}" y="82" width="2.400" height="42" fill="#475569"/>` + coil(x - 9, 85, 4, 1, on ? '#dc2626' : '#64748b') + coil(x + 9, 89.500, 3, -1, on ? '#a855f7' : '#64748b') + `<path d="M${x - 9} 85H${x - 46}V142M${x - 9} 121H${x - 20}V142" fill="none" stroke="${on ? '#dc2626' : '#64748b'}" stroke-width="1.600"/><path d="M${x + 9} 89.500H${x + 46}V142M${x + 9} 116.500H${x + 20}V142" fill="none" stroke="${on ? '#a855f7' : '#64748b'}" stroke-width="1.600"/>` +
        txt(x - 33, 104, VS + ' V', 'ws-pt') + txt(x + 33, 104, v2 + ' V', 'ws-pt');
    const lcsG = (x, night, on) => `<path d="M${x - 17} 116V96A17 19 0 0 1 ${x + 17} 96V116Z" fill="${night ? '#64748b' : '#fff7d6'}" fill-opacity=".92" stroke="#64748b"/><path d="M${x - 11} 110V97a11 12 0 0 1 6 -11" fill="none" stroke="#fff" stroke-width="2.200" stroke-opacity=".9" stroke-linecap="round"/><circle cx="${x}" cy="101" r="5" fill="${on ? '#22c55e' : '#475569'}"/><rect x="${x - 32}" y="113" width="64" height="28" rx="4" fill="url(#wsPl)" stroke="#94a3b8" stroke-width=".8"/>` + txt(x, 125, 'LCS', 'ws-pt') + [['L', -21], ['N', 0], ['OUT', 21]].map(([t, d]) => txt(x + d, 137, t, 'ws-tt2')).join('');
    // مصباح الفلورسنت الكامل (مجهّز من الداخل): الأنبوب فوق جسم أبيض. on مرحلة التشغيل: heat الطرفين جمر، arc مضيء
    const fixG = (x, w, on, len) => { const L = len || 62; const lit = on === 'arc' || on === 'kick'; return (lit ? `<ellipse cx="${x}" cy="98" rx="${L + 16}" ry="27" fill="url(#wsHb)" opacity=".9"/>` : '') + `<rect x="${x - L}" y="108" width="${2 * L}" height="33" rx="5" fill="url(#wsPl)" stroke="#94a3b8" stroke-width=".8"/><rect x="${x - L - 3}" y="88" width="9" height="24" rx="3" fill="url(#wsMt)"/><rect x="${x + L - 6}" y="88" width="9" height="24" rx="3" fill="url(#wsMt)"/><rect x="${x - L + 5}" y="92" width="${2 * L - 10}" height="12" rx="6" fill="url(#${lit ? 'wsTo' : 'wsTb'})" stroke="#94a3b8" stroke-width=".6"/>` + (on === 'heat' ? [x - L + 13, x + L - 13].map(q => `<ellipse cx="${q}" cy="98" rx="13" ry="8" fill="url(#wsHr)"/>`).join('') : '') + txt(x, 126, w + ' W', 'ws-pt') + [['L', -24], ['PE', 0], ['N', 24]].map(([t, d]) => txt(x + d, 138, t, 'ws-tt2')).join(''); };

    // ===================================================================== لوح التوصيل: الرسم الكامل
    const kindOf = (C, id) => (C.P.find(p => p[0] === id) || [])[1];
    // اسم الطرف مثل ما مكتوب على اللوح: S1-L
    const TN = { a: '1', b: '2', E: 'PE', P1: '220 V', P2: '220 V', S1: '12 V', S2: '12 V', O: 'OUT' };
    const tn = t => (t === 'L' ? 'L1' : t === 'N' ? 'N' : t === 'E' ? 'PE' : t.replace('.', '-').replace(/-(a1|a2|b1|b2|a|b|E|P1|P2|S1|S2|O)$/, (_, k) => '-' + (PIN[k] || TN[k])));
    function breaker(st) {
        const on = st.brk !== 0, y = on ? 12 : 30;
        return `<g class="ws-bk${st.trip ? ' trip' : ''}" data-brk role="switch" tabindex="0" aria-checked="${on}" aria-label="${T('القاطع الرئيسي', 'Main breaker')}"><rect class="hit" x="34" y="-2" width="60" height="66"/><rect x="45" y="7.500" width="36" height="50" rx="5" fill="#2a1a08" opacity=".45"/><rect x="45" y="5" width="36" height="50" rx="5" fill="url(#wsPl)" stroke="#94a3b8" stroke-width=".8"/>` +
            `<rect x="54" y="10" width="18" height="40" rx="4" fill="#1f2937"/><rect x="55.500" y="${y}" width="15" height="16" rx="3" fill="${st.trip ? '#ef4444' : on ? '#2563eb' : '#64748b'}"/><path d="M58 ${y + 5}h10M58 ${y + 8}h10M58 ${y + 11}h10" stroke="#fff" stroke-opacity=".55" stroke-width="1"/>` + txt(63, on ? 45 : 23, on ? 'ON' : 'OFF', 'ws-on') + '</g>';
    }
    const skyG = night => `<g class="ws-sky" data-night role="switch" tabindex="0" aria-checked="${!!night}" aria-label="${T('الليل', 'Night')}"><rect class="hit" x="288" y="0" width="68" height="64"/><rect x="300" y="8" width="48" height="46" rx="12" fill="${night ? '#0f1b3d' : '#7cc7f5'}" stroke="#fff" stroke-opacity=".6"/>` +
        (night ? '<path d="M329 20a12 12 0 1 0 6 19a10 10 0 0 1 -6 -19z" fill="#fef3c7"/><circle cx="310" cy="20" r="1.300" fill="#fff"/><circle cx="339" cy="17" r="1.100" fill="#fff"/><circle cx="312" cy="43" r="1" fill="#fff"/>' : `<circle cx="324" cy="31" r="9" fill="#fde047"/><path d="${[0, 45, 90, 135, 180, 225, 270, 315].map(a => { const c = Math.cos(a * Math.PI / 180), n = Math.sin(a * Math.PI / 180); return `M${f1(324 + 12 * c)} ${f1(31 + 12 * n)}L${f1(324 + 16 * c)} ${f1(31 + 16 * n)}`; }).join('')}" stroke="#fde047" stroke-width="2" stroke-linecap="round"/>`) + '</g>';
    // ui: make توصيل الطالب، sel الطرف المختار، cut أداة القطع، hot أطراف تلمع (تلميح)، step الخطوة المبيّنة
    function boardSVG(C, W, st, R, ui) {
        const g = geo(C), nets = route(C, W), dead = R.off || R.short, sky = C.P.some(p => p[1] === 'lcs'), xe = sky ? 288 : 350, V = t => Math.abs(R.v[t] || 0), cur = t => R.i[t] || 0;
        let s = svgOpen(WB, g.h, T('لوح التوصيل', 'Wiring board'), 'wsb' + (ui.make ? ' make' : '') + (ui.cut ? ' cut' : '') + (ui.sel ? ' sel' : '')) + wsDefs() + wood(g.h), fl = '';
        // اسم علبة التوزيع يروح للركن اللي ما يمر بيه سلك
        const free = (a, b, y0, y1) => !nets.some(q => (q.a < b && q.b > a && q.y > y0 - 4 && q.y < y1 + 4) || q.t.some(t => { const [x, , d] = g.T[t]; return x > a - 3 && x < b + 3 && (d > 0 ? q.y > y0 : q.y < y1); }));
        const cn = [[17, 84, 0], [276, 343, 1]].flatMap(([a, b, e]) => [[a, b, e, CY + 2, CY + 14], [a, b, e, CY + g.ch - 14, CY + g.ch - 2]]).find(c => free(c[0], c[1], c[3], c[4]));
        s += `<rect class="ws-jb" x="9" y="${CY - 1}" width="342" height="${g.ch + 2}" rx="9"/>` + (cn ? wtx(cn[2] ? 343 : 17, cn[4] - 3, T('علبة التوزيع', 'Junction box'), 'jb').replace('"middle"', cn[2] ? '"end"' : '"start"') : '');
        // خطوط المصدر الثلاثة ونزلاتها
        ['E', 'N', 'L'].forEach(k => {
            const y = RAIL[k];
            s += cable(`M32 ${y}H${xe}`, k) + `<rect x="8" y="${y - 6.500}" width="25" height="13" rx="3.500" fill="${WC[k][0]}"/>` + txt(20.5, y + 3.600, k === 'L' ? 'L1' : k === 'E' ? 'PE' : 'N', 'ws-rl');
        });
        ['E', 'N', 'L'].forEach(k => {
            const y = RAIL[k], x = C.tap[k];
            if (!x) return;
            s += cable(`M${x} ${y}V${TY}`, k, k === 'L' && !dead) + `<circle cx="${x}" cy="${y}" r="4" fill="${WC[k][1]}"/><circle cx="${x}" cy="${y}" r="2.300" fill="#fff" fill-opacity=".8"/>`;
            const i = Math.abs(cur(k));
            if (!dead && i > 1e-3) fl += flow('ws' + C.id + k, k === 'L' ? `M34 ${y}H${x}V${TY}` : `M${x} ${TY}V${y}H34`, i);
        });
        // الأسلاك: كل عقدة سطرها ولونها
        let cuts = '';
        nets.forEach(q => {
            const P = q.t.map(t => g.T[t]), n = P.length, c = hue(C, q.t), live = !dead && V(q.t[0]) > (c === 'V' ? 4 : 50), dim = ui.step && !ui.step.every(t => q.t.includes(t));
            const mid = P.slice(1, -1);
            s += cable(bend(P[0], P[n - 1], q.y) + mid.map(p => `M${p[0]} ${p[1]}V${q.y}`).join(''), c, live && !dim, dim) + mid.map(p => `<circle cx="${p[0]}" cy="${q.y}" r="3.800" fill="${WC[c][1]}"${dim ? ' opacity=".3"' : ''}/>`).join('');
            if (ui.cut) cuts += q.t.map((t, i) => `<path class="ws-cut" data-cut="${t}" d="M${P[i][0]} ${P[i][1]}V${q.y}"/>`).join('');
            if (dead) return;
            // التيار: من الطرف اللي يدخل منه للعقدة إلى الأطراف اللي يطلع منها
            const I = q.t.map(cur), id = i => 'ws' + C.id + q.t[0] + i;
            if (n === 2) { if (Math.abs(I[0]) > 1e-3) fl += flow(id(0), I[0] < 0 ? bend(P[0], P[1], q.y) : bend(P[1], P[0], q.y), Math.abs(I[0])); return; }
            const turn = (p, x, back) => { const r = Math.min(6, Math.abs(x - p[0]) / 2, Math.abs(q.y - p[1])), d = x > p[0] ? 1 : -1, u = p[1] < q.y ? -1 : 1; return back ? `M${x} ${q.y}H${f1(p[0] + d * r)}Q${p[0]} ${q.y} ${p[0]} ${f1(q.y + u * r)}V${p[1]}` : `M${p[0]} ${p[1]}V${f1(q.y + u * r)}Q${p[0]} ${q.y} ${f1(p[0] + d * r)} ${q.y}H${x}`; };
            let a = 0;
            P.forEach((p, i) => {
                const last = i === n - 1;
                if (i && !last && Math.abs(I[i]) > 1e-3) fl += flow(id('s' + i), I[i] < 0 ? `M${p[0]} ${p[1]}V${q.y}` : `M${p[0]} ${q.y}V${p[1]}`, Math.abs(I[i]));
                if (last) return;
                a -= I[i];
                if (Math.abs(a) < 1e-3) return;
                const x = P[i + 1][0], y = q.y;
                fl += flow(id('t' + i), i === 0 ? turn(p, x, a < 0) : i === n - 2 ? turn(P[n - 1], p[0], a > 0) : a > 0 ? `M${p[0]} ${y}H${x}` : `M${x} ${y}H${p[0]}`, Math.abs(a));
            });
        });
        s += fl;
        // القطع
        C.P.forEach(([id, k, x, o]) => {
            const q = o || {}, kk = R.k[id] || 0, L = lev(kk), sv = st[id] || 0;
            if (k === 'lamp') s += lampG(x, L === 3 ? 0 : clamp(kk, 0, 1), L === 3) + wtx(x, TY + 4, id, 'nm');
            else if (k === 'bell') s += bellG(x, L === 2, L === 3) + wtx(x, TY + 4, id, 'nm');
            else if (k === 'trafo') s += trafoG(x, V(id + '.P1') + V(id + '.P2') > 100 && !dead && Math.abs((R.v[id + '.P1'] || 0) - (R.v[id + '.P2'] || 0)) > 100, q.v || 12) + wtx(x, TY + 4, id, 'nm');
            else if (k === 'lcs') s += lcsG(x, st.night, kk > 0.6);
            else if (k === 'fix') s += fixG(x, id + ' · ' + (q.w || 20), ui.lit && ui.lit[id], q.len);
            else if (k === 'tube') s += tubeG(ui.tube);
            else if (k === 'choke') s += chokeG(x, ui.tube);
            else if (k === 'starter') s += starterG(x, ui.tube);
            if (!KIND[k].low) return;
            const by = g.by, w = k === 'sw2' ? 82 : k === 'im' ? 96 : k === 'sock' ? 74 : 66, py = by + 49;
            s += box(x, by + 7, w, 37) + (k === 'sock' ? `<path d="M${x - 24} ${by}V${py + 6}" stroke="${WC.L[0]}" stroke-width="2.600"/><path d="M${x} ${by}V${py + 6}" stroke="${WC.E[0]}" stroke-width="2.600"/><path d="M${x + 24} ${by}V${py + 6}" stroke="${WC.N[0]}" stroke-width="2.600"/>` : contacts(k, x, by, sv));
            KIND[k].t.forEach(([t, dx]) => { s += (k === 'sock' ? wtx(x + dx + 4, by + 21, t === 'E' ? 'PE' : t, 'tl') : wtx(x + dx + 8.5, by + 3.5, t, 'tl')).replace('"middle"', '"start"'); });
            if (k === 'sock') { const ok = !dead && Math.abs(V(id + '.L') - V(id + '.N')) > 200; s += plate(x, py, 56, 54) + `<circle cx="${x}" cy="${py + 27}" r="21" fill="#dfe4ec" stroke="#aab2bf"/><circle cx="${x - 8}" cy="${py + 27}" r="3.200" fill="#1f2937"/><circle cx="${x + 8}" cy="${py + 27}" r="3.200" fill="#1f2937"/><rect x="${x - 2.500}" y="${py + 6}" width="5" height="6" rx="1" fill="url(#wsMt)"/><rect x="${x - 2.500}" y="${py + 42}" width="5" height="6" rx="1" fill="url(#wsMt)"/>` + wtx(x, py + 65.5, id + ' · ' + (ok ? VS + ' V' : '0 V'), 'nm' + (ok ? ' ok' : '')); return; }
            s += plate(x, py, k === 'sw2' ? 66 : 54, 54);
            if (k === 'push') s += `<g class="ws-ps${sv ? ' on' : ''}" data-push="${id}" role="button" tabindex="0" aria-pressed="${!!sv}" aria-label="${T('ضاغط', 'Push button')} ${id}"><rect class="hit" x="${x - 34}" y="${py - 4}" width="68" height="62"/><circle cx="${x}" cy="${py + 27}" r="17" fill="#8f98a8"/><circle cx="${x}" cy="${py + (sv ? 28 : 26)}" r="15.500" fill="url(#${sv ? 'wsIn' : 'wsPl'})"/><path d="M${x - 6.500} ${py + (sv ? 31 : 29)}a6.500 6.500 0 0 1 13 0zM${x - 2} ${py + (sv ? 33 : 31)}h4" fill="#64748b" stroke="#64748b"/></g>`;
            else if (k === 'sw2') s += [0, 1].map(j => { const on = (sv >> j) & 1, cx = x - 15 + 30 * j; return `<g class="ws-sw" data-sw="${id}" data-j="${j}" role="switch" tabindex="0" aria-checked="${!!on}" aria-label="${T('مفتاح', 'Switch')} ${id}-${j + 1}"><rect class="hit" x="${cx - 15 - (j ? 0 : 6)}" y="${py - 4}" width="36" height="62"/>${rocker(cx, py + 7, 24, 40, on, 1)}</g>`; }).join('');
            else s += `<g class="ws-sw" data-sw="${id}" role="switch" tabindex="0" aria-checked="${!!sv}" aria-label="${T('مفتاح', 'Switch')} ${id}"><rect class="hit" x="${x - 34}" y="${py - 4}" width="68" height="62"/>${rocker(x, py + 7, 26, 40, sv, k === 'sw1')}</g>`;
            s += wtx(x, py + 65.5, id, 'nm');
        });
        // الأطراف النحاسية
        Object.keys(g.T).forEach(t => {
            const [x, y] = g.T[t], on = ui.sel === t, hot = ui.hot && ui.hot.includes(t), hit = ui.make ? `<circle class="hit" cx="${x}" cy="${y}" r="${t[0] === 'L' || t[0] === 'N' || t[0] === 'E' ? 13 : 14}"/>` : '';
            s += `<g class="ws-tm${on ? ' on' : ''}${hot ? ' hot' : ''}"${ui.make ? ` data-t="${t}" role="button" tabindex="0" aria-pressed="${on}" aria-label="${T('الطرف', 'Terminal')} ${tn(t)}"` : ''}>${on || hot ? `<circle class="ws-rn" cx="${x}" cy="${y}" r="11"/>` : ''}${hit}<circle cx="${x}" cy="${y}" r="6.300" fill="#5b3c0c"/><circle cx="${x}" cy="${y}" r="5.600" fill="url(#wsBr)"/><path d="M${x - 3.200} ${y + 1.800}L${x + 3.200} ${y - 1.800}" stroke="#5b3c0c" stroke-width="1.500" stroke-linecap="round"/></g>`;
            if (!t.includes('.')) s += wtx(x + 9, TY - 8, t === 'L' ? 'L1' : t === 'E' ? 'PE' : 'N', 'tp').replace('"middle"', '"start"');
        });
        s += cuts + breaker(st) + (sky ? skyG(st.night) : '') + (R.short && ui.boom ? `<g class="ws-boom"><path d="M63 56l5 12l12 -4l-6 11l12 6l-13 3l2 13l-10 -8l-9 9l1 -13l-13 -1l10 -8l-8 -10l13 3z" fill="#fde047" stroke="#f97316" stroke-width="1.600"/></g>` : '');
        return s + '<path class="ws-rb" data-rb d=""/></svg>';
    }

    // ===================================================================== الدائرة الرمزية: خط واحد وعليه عدد الأسلاك (نفس رموز جدول المحاضرة)
    const sl = d => `<path class="sy" d="${d}"/>`, arm = (x, y, a, b) => sl(`M${x + 5 * a} ${y + 5 * b}L${x + 13 * a} ${y + 17 * b}l${6 * a} ${-5 * b}`);
    const SYM = {
        sup: (x, y) => sl(`M${x - 22} ${y - 10}h44v20h-44zM${x - 22} ${y - 10}l44 20`), box: (x, y) => `<rect class="sy bg" x="${x - 18}" y="${y - 13}" width="36" height="26"/>`, jn: (x, y) => `<circle class="sy bg" cx="${x}" cy="${y}" r="5.500"/>`,
        lamp: (x, y) => `<circle class="sy bg" cx="${x}" cy="${y}" r="10"/>` + sl(`M${x - 7} ${y - 7}l14 14M${x + 7} ${y - 7}l-14 14`),
        sw1: (x, y) => `<circle class="sy bg" cx="${x}" cy="${y}" r="7"/>` + arm(x, y, 1, -1), sw2: (x, y) => `<circle class="sy bg" cx="${x}" cy="${y}" r="7"/>` + arm(x, y, 1, -1) + arm(x, y, -1, -1),
        co: (x, y) => `<circle class="sy bg" cx="${x}" cy="${y}" r="7"/>` + arm(x, y, 1, -1) + arm(x, y, -1, 1), im: (x, y) => `<circle class="sy bg" cx="${x}" cy="${y}" r="7"/>` + arm(x, y, 1, -1) + arm(x, y, -1, 1) + arm(x, y, -1, -1) + arm(x, y, 1, 1),
        push: (x, y) => `<circle class="sy bg" cx="${x}" cy="${y}" r="9"/><circle class="sy dt" cx="${x}" cy="${y}" r="4.200"/>`,
        sock: (x, y) => sl(`M${x - 12} ${y}h24M${x - 12} ${y + 12}a12 12 0 0 1 24 0`), bell: (x, y) => `<path class="sy bg" d="M${x - 12} ${y + 8}v-6a12 12 0 0 1 24 0v6z"/>`,
        trafo: (x, y) => `<circle class="sy bg" cx="${x}" cy="${y - 6}" r="9"/><circle class="sy" cx="${x}" cy="${y + 6}" r="9"/>`, lcs: (x, y) => `<path class="sy bg" d="M${x - 14} ${y + 14}v-18a14 10 0 0 1 28 0v18z"/>` + txt(x, y + 6, 'LCS', 'syt'),
        fix: (x, y, w) => `<rect class="sy bg" x="${x - 34}" y="${y - 9}" width="68" height="18" rx="9"/>` + sl(`M${x + 6} ${y - 5}l12 10M${x + 18} ${y - 5}l-12 10`) + txt(x - 12, y + 3.6, w, 'syt')
    };
    function symSVG(C) {
        const q = C.sy;
        let s = svgOpen(360, q.h, T('الدائرة الرمزية', 'Single-line diagram'), 'ws-sym');
        q.l.forEach(([d, n, x, y, v]) => {   // [المسار، عدد الأسلاك، مكان العلامة، الخط هناك عمودي]
            s += sl(d);
            const m = n > 3 ? 1 : n;   // شرطة لكل سلك إلى الثلاثة، وبعدها رقم (مثل مخططات المحاضرة)
            s += sl(Array.from({ length: m }, (_, i) => { const o = (i - (m - 1) / 2) * 5.5; return v ? `M${x - 6} ${f1(y + o + 3.5)}l12 -7` : `M${f1(x + o - 3.5)} ${y + 6}l7 -12`; }).join('')) + (n > 3 ? txt(v ? x + 13 : x + 6, v ? y + 6 : y - 8, n, 'syn') : '');
        });
        q.s.forEach(([k, x, y, w]) => { s += SYM[k](x, y, w); });
        (q.t || []).forEach(([x, y, t]) => { s += txt(x, y, t, 'syl'); });
        return s + '</svg>';
    }

    // ===================================================================== صفحة اللوح: دائرة جاهزة، ورمزها، و«وصّلها بنفسك»
    const and = l => l.join(T(' و ', ' and '));
    const stTxt = (C, st) => and(C.P.filter(p => CTRL[p[1]]).flatMap(([id, k]) => {
        const s = st[id] || 0;
        if (k === 'sw2') return [0, 1].map(j => `${ltr(id + '-' + (j + 1))} ${(s >> j) & 1 ? T('مغلق', 'closed') : T('مفتوح', 'open')}`);
        return [`${ltr(id)} ${k === 'sw1' ? (s ? T('مغلق', 'closed') : T('مفتوح', 'open')) : k === 'push' ? (s ? T('مضغوط', 'pressed') : T('غير مضغوط', 'released')) : T(`على الوضع ${s + 1}`, `in position ${s + 1}`)}`];
    }).concat(C.P.some(p => p[1] === 'lcs') ? [st.night ? T('الوقت ليل', 'it is night') : T('الوقت نهار', 'it is day')] : []));
    // رسالة الفحص: شنو الغلط ووين
    function verdict(C, r) {
        const w = r.id ? ltr(r.id) : '', when = r.st ? stTxt(C, r.st) : '';
        switch (r.bad) {
            case 'open': return T(`الطرف ${ltr(tn(r.t))} غير موصول.`, `Terminal ${ltr(tn(r.t))} is not connected.`);
            case 'short': return T(`قصر: يلتقي الطور بالمحايد أو بالأرضي مباشرة عندما يكون ${when}.`, `Short circuit: the phase meets the neutral or the earth directly when ${when}.`);
            case 'on': return T(`${w} يعمل في وضعية يجب أن يكون فيها مطفأً: ${when}.`, `${w} is on when it should be off: ${when}.`);
            case 'off': return T(`${w} لا يعمل في وضعية يجب أن يعمل فيها: ${when}.`, `${w} is off when it should be on: ${when}.`);
            case 'dim': return T(`${w} يأخذ أقل من جهده لأنه موصول على التوالي مع حمل آخر.`, `${w} gets less than its voltage because it is in series with another load.`);
            case 'burn': return T(`${w} مصنوع على 12 V، ووصل إليه 220 V: يحترق. خذ جهده من الملف الثانوي.`, `${w} is made for 12 V but gets 220 V: it burns out. Feed it from the secondary winding.`);
            case 'neutral': return T(`الدائرة تعمل، لكن المفتاح يقطع المحايد لا الطور، فيبقى ${w} مكهربًا وهو مطفأ. انقل المفتاح إلى خط الطور ${ltr('L1')}.`, `The circuit works, but the switch breaks the neutral instead of the phase, so ${w} stays live while it is off. Move the switch to the phase line ${ltr('L1')}.`);
            case 'earth': return T(`وصّل طرف الأرضي في ${w} بخط الحماية ${ltr('PE')}.`, `Connect the earth terminal of ${w} to the protective line ${ltr('PE')}.`);
            case 'sock': return T(`البريزة ${w} لا يصل إليها جهد 220 V بين ${ltr('L')} و ${ltr('N')}.`, `Socket ${w} does not get 220 V between ${ltr('L')} and ${ltr('N')}.`);
            case 'swap': return T(`الطور والمحايد معكوسان في البريزة ${w}.`, `The phase and the neutral are swapped at socket ${w}.`);
            case 'bang': return T('الأنبوب موصول بلا ملف خانق يحدد التيار: يرتفع التيار كثيرًا ويتلف الأنبوب. اجعل الملف الخانق على التوالي معه.', 'The tube has no choke to limit the current: the current shoots up and destroys it. Put the choke in series with it.');
            case 'tube': return r.why === 'choke' ? T('الملف الخانق ليس في مسار التيار. ضعه على التوالي بين المفتاح والأنبوب.', 'The choke is not in the current path. Put it in series between the switch and the tube.') : T('الأنبوب لا يضيء: يجب أن يمر تيار البداية في الفتيلة الأولى ثم البادئ ثم الفتيلة الثانية.', 'The tube does not light: the starting current must flow through the first filament, then the starter, then the second filament.');
        }
        return '';
    }
    // حالة كل لوح تبقى طول ما التطبيق مفتوح
    const boardState = id => { const A = S.wsb = S.wsb || {}; return A[id] = A[id] || { v: 'x', W: {}, n: 0, old: [], show: { brk: 1, night: 0 }, make: { brk: 0, night: 0 } }; };
    // تتابع إضاءة الفلورسنت على اللوح: البادئ يتوهج، ثم يغلق وتسخن الفتيلتان، ثم يفتح ويضيء
    const TSEQ = [['glow', 650], ['heat', 1100], ['kick', 140], ['arc', 0]];
    function tubeRun(B, id, ok, redraw, el) {
        const A = B.tb = B.tb || {}, a = A[id] = A[id] || { p: 'off' };
        if (!ok) { clearTimeout(a.t); A[id] = { p: 'off' }; return 'off'; }
        if (a.p !== 'off') return a.p;
        if (!motionOn()) { a.p = 'arc'; return a.p; }
        const go = i => { a.p = TSEQ[i][0]; if (TSEQ[i][1]) a.t = setTimeout(() => { if (el.isConnected) { go(i + 1); redraw(); } else A[id] = { p: 'off' }; }, TSEQ[i][1]); };
        go(0);
        return a.p;
    }
    // C الدائرة، o: rd(R,st,B) القراءات، extra بطاقات بعد الخطوات، quiz [الحالة، صانع السؤال، المجسم]، idea [فقرة، سطر المعادلة]، wire دالة بعد كل تحديث
    function boardPage(b, C, o) {
        const B = boardState(C.id), only = C.show;   // show: بلا توصيل (دائرة كبيرة على أصابع الطالب)
        if (only && B.v === 'm') B.v = 'x';
        C.P.forEach(p => { if (p[1] === 'push') B.make[p[0]] = B.show[p[0]] = 0; });   // ضاغط بقى «مضغوط» لأن الصفحة انتركت والإصبع عليه
        const make = () => B.v === 'm', st = () => (make() ? B.make : B.show), W = () => (make() ? B.W : netOf(C)), ui = { sel: '', cut: 0, hot: null, step: null, msg: '', cls: '', done: 0 };
        b.innerHTML = '<div class="card lab-bench ws-bench">' + segBtns('ws-md', [['x', T('التنفيذية', 'Wiring')], ['y', T('الرمزية', 'Symbolic')]].concat(only ? [] : [['m', T('وصّلها بنفسك', 'Wire it yourself')]]), B.v) +
            `<div class="ws-tb" data-tb>${segBtns('mini', [['0', T('وصل', 'Join')], ['1', T('قطع', 'Cut')]], '0')}<button class="btn sm ghost ws-ib" data-a="undo" aria-label="${T('تراجع', 'Undo')}">${IC.undo}</button><button class="btn sm ghost ws-ib" data-a="clear" aria-label="${T('مسح الأسلاك', 'Remove all wires')}">${IC.reset}</button><button class="btn sm ghost" data-a="hint">${T('تلميح', 'Hint')}</button><button class="btn sm" data-a="check">${T('تحقّق', 'Check')}</button></div>` +
            '<div class="ws-bd" data-bd></div><p class="ws-ms" data-ms role="status"></p><div data-rd></div></div>' +
            card(T('خطوات التوصيل', 'Wiring steps'), `<ol class="ws-st" data-st>${C.st.map((s, i) => `<li><button data-step="${i}"><i style="--c:${WC[hue(C, s[0].split(' '))][0]}"></i><span>${T(s[1], s[2])}</span></button></li>`).join('')}</ol><p class="faint">${T('اضغط على أي خطوة لترى سلكها وحده.', 'Tap a step to see its wire alone.')}</p>`, { side: 1, cls: 'lab-res' }) +
            (o.extra ? o.extra(C, B) : '') + card(TEST(), '<div data-quiz></div>', { pic: o.quiz[2] }) + idea(...o.idea);
        const q = s => b.querySelector(s), bd = q('[data-bd]'), say = (t, c) => { ui.msg = t; ui.cls = c || ''; };
        let R = null;
        const lit = () => C.P.filter(p => LOAD.includes(p[1]) && p[1] !== 'fix' && lev(R.k[p[0]] || 0) > 0).map(p => p[0]).concat(C.P.filter(p => p[1] === 'fix' && ui.lit[p[0]] === 'arc').map(p => p[0]), ui.tube === 'arc' ? C.P.filter(p => p[1] === 'tube').map(p => p[0]) : []);
        function auto() {   // السطر تحت اللوح إذا ماكو رسالة خاصة
            const s = st();
            if (make() && !Object.keys(B.W).length) return T('اضغط على طرف ثم على الطرف الثاني لتوصل بينهما، أو اسحب من طرف إلى طرف.', 'Tap a terminal, then tap another to join them, or drag from one to the other.');
            if (!s.brk) return s.trip ? '' : make() ? T('القاطع مفصول، والعمل آمن. بعد التوصيل اضغط «تحقّق»، ثم شغّل القاطع وجرّب.', 'The breaker is off, so it is safe to work. When you finish, tap Check, then switch the breaker on and try it.') : T('القاطع مفصول: لا جهد بعده في الدائرة.', 'The breaker is off: there is no voltage after it.');
            const l = lit();
            if (ui.tube && ui.tube !== 'off' && ui.tube !== 'arc') return TUBEMSG()[ui.tube];
            return (o.say && o.say(R, s, l)) || (l.length ? T(`يعمل الآن: ${and(l.map(ltr))}.`, `Working now: ${and(l.map(ltr))}.`) : T('لا شيء يعمل الآن: اضغط على المفاتيح.', 'Nothing is on now: press the switches.'));
        }
        function upd() {
            const s = st(), w = W(), sy = B.v === 'y';
            R = solve(C, w, s);
            const tb = C.P.find(p => p[1] === 'tube');
            if (R.short && s.brk) { ui.boom = 1; s.brk = 0; s.trip = 1; say(T('قصر! التقى الطور بالمحايد أو بالأرضي مباشرة، ففصل القاطع فورًا. أصلح السلك الخطأ ثم أعد القاطع.', 'Short circuit! The phase met the neutral or the earth directly, so the breaker tripped at once. Fix the wrong wire, then reset the breaker.'), 'bad'); R = { ...solve(C, w, s), short: 1 }; }
            if (tb) { const t = tubeTest(C, w, s); if (t.bang && s.brk) { s.brk = 0; s.trip = 1; ui.boom = 1; say(verdict(C, { bad: 'bang' }), 'bad'); R = solve(C, w, s); R.short = 1; } ui.tube = tubeRun(B, tb[0], t.ok, upd, bd); if (ui.tube === 'heat' || ui.tube === 'arc') R = solve(C, w, { ...s, tube: ui.tube }); }
            ui.lit = {};
            C.P.forEach(p => { if (p[1] === 'fix') { ui.lit[p[0]] = tubeRun(B, p[0], lev(R.k[p[0]] || 0) === 2, upd, bd); } });
            ui.make = make();
            const f = document.activeElement, fk = f && bd.contains(f) ? ['data-t', 'data-sw', 'data-push', 'data-brk', 'data-night'].map(a => (f.hasAttribute(a) ? `[${a}="${f.getAttribute(a)}"]${f.hasAttribute('data-j') ? `[data-j="${f.getAttribute('data-j')}"]` : ''}` : '')).join('') : '';
            bd.innerHTML = sy ? symSVG(C) : boardSVG(C, w, s, R, ui);
            if (fk) { const n = bd.querySelector(fk); if (n) n.focus({ preventScroll: true }); }
            q('[data-tb]').hidden = !make();
            const m = q('[data-ms]'); m.className = 'ws-ms' + (ui.cls ? ' ' + ui.cls : ''); m.innerHTML = sy ? T('كل خط يمثل مجموعة أسلاك: عدد الشرطات عليه هو عدد الأسلاك، وإذا زاد على ثلاثة يُكتب رقمًا.', 'Each line stands for a group of wires: the strokes on it give the number of wires, and above three it is written as a number.') : ui.msg || auto();
            q('[data-rd]').innerHTML = sy ? '' : o.rd(R, s, ui);
            const J = w, ok = ui.done;
            b.querySelectorAll('[data-step]').forEach((e, i) => { const ts = C.st[i][0].split(' '); e.parentNode.className = (make() && (ok || (J[ts[0]] && ts.every(t => J[t] === J[ts[0]]))) ? 'ok' : '') + (ui.step && ui.si === i ? ' on' : ''); });
            if (o.upd) o.upd(b, R, s, C);
            startFlow();
        }
        const save = () => { B.old.push(JSON.stringify(B.W)); if (B.old.length > 40) B.old.shift(); }, live = () => { if (!B.make.brk) return false; say(T('القاطع يعمل! افصله أولًا قبل أن تلمس أي سلك.', 'The breaker is on! Switch it off before you touch any wire.'), 'bad'); return true; };
        const clear = () => { ui.msg = ''; ui.cls = ''; ui.hot = null; ui.step = null; ui.boom = 0; ui.done = 0; };
        function link(a, c) {
            clear();
            if (live()) { ui.sel = ''; return; }
            if (B.W[a] && B.W[a] === B.W[c]) { ui.sel = ''; say(T(`${ltr(tn(a))} و ${ltr(tn(c))} موصولان أصلًا.`, `${ltr(tn(a))} and ${ltr(tn(c))} are already joined.`)); return; }
            save(); join(B.W, [a, c], () => { B.n = Math.max(0, ...Object.values(B.W)) + 1; return B.n; });
            ui.sel = ''; B.make.trip = 0;
            say(T(`وُصل ${ltr(tn(a))} مع ${ltr(tn(c))}.`, `Joined ${ltr(tn(a))} to ${ltr(tn(c))}.`));
        }
        function cutAt(t) {
            clear();
            if (live() || !B.W[t]) return;
            save(); const k = B.W[t]; delete B.W[t];
            const rest = Object.keys(B.W).filter(x => B.W[x] === k); if (rest.length < 2) rest.forEach(x => delete B.W[x]);
            B.make.trip = 0; say(T(`فُصل السلك عن ${ltr(tn(t))}.`, `Wire removed from ${ltr(tn(t))}.`));
        }
        function tap(t) {
            if (ui.cut) return cutAt(t);
            if (!ui.sel) { clear(); if (!live()) { ui.sel = t; say(T(`اخترت ${ltr(tn(t))}. اضغط على الطرف الثاني.`, `${ltr(tn(t))} selected. Tap the other terminal.`)); } }
            else if (ui.sel === t) { clear(); ui.sel = ''; } else link(ui.sel, t);
        }
        const act = {
            undo: () => { clear(); if (B.old.length && !live()) B.W = JSON.parse(B.old.pop()); ui.sel = ''; },
            clear: () => { clear(); ui.sel = ''; if (live()) return; if (Object.keys(B.W).length) save(); B.W = {}; B.make.trip = 0; },
            hint: () => { clear(); ui.sel = ''; if (check(C, B.W).ok) { ui.done = 1; say(T('الدائرة صحيحة ولا ينقصها شيء.', 'The circuit is right; nothing is missing.'), 'ok'); return; } const i = C.st.findIndex(s => { const t = s[0].split(' '); return !B.W[t[0]] || !t.every(x => B.W[x] === B.W[t[0]]); }); if (i < 0) { say(T('كل الخطوات موصولة، لكن يوجد سلك زائد في غير مكانه. اضغط «تحقّق».', 'Every step is wired, but there is an extra wire somewhere. Tap Check.'), 'bad'); return; } ui.hot = C.st[i][0].split(' '); say(T(C.st[i][1], C.st[i][2])); },
            check: () => { clear(); ui.sel = ''; const r = check(C, B.W); if (r.ok) { ui.done = 1; say(T('توصيل صحيح وآمن. شغّل القاطع وجرّب المفاتيح.', 'Correct and safe. Switch the breaker on and try the switches.'), 'ok'); } else { say(verdict(C, r), 'bad'); if (r.t) ui.hot = [r.t]; else if (r.id) ui.hot = KIND[kindOf(C, r.id)].t.map(t => r.id + '.' + t[0]); } }
        };
        bindSeg(q('.ws-md'), v => { B.v = v; clear(); ui.sel = ''; upd(); });
        bindSeg(q('[data-tb] .seg'), v => { ui.cut = +v; clear(); ui.sel = ''; upd(); });
        q('[data-tb]').addEventListener('click', e => { const a = e.target.closest('[data-a]'); if (a) { act[a.getAttribute('data-a')](); upd(); } });
        q('[data-st]').addEventListener('click', e => { const a = e.target.closest('[data-step]'); if (!a) return; const i = +a.getAttribute('data-step'), same = ui.step && ui.si === i; clear(); if (B.v === 'y') { B.v = 'x'; b.querySelectorAll('.ws-md button').forEach(x => x.classList.toggle('on', x.getAttribute('data-v') === 'x')); } if (!same) { ui.si = i; ui.step = C.st[i][0].split(' '); if (make()) { ui.hot = ui.step; ui.step = null; say(T(C.st[i][1], C.st[i][2])); } } upd(); });
        const flip = e => {
            const s = st(), sw = e.closest('[data-sw]'), at = e.closest('[data-t]'), ct = e.closest('[data-cut]');
            if (e.closest('[data-brk]')) { clear(); s.brk = s.brk ? 0 : 1; s.trip = 0; }
            else if (e.closest('[data-night]')) { clear(); s.night = s.night ? 0 : 1; }
            else if (sw) { const id = sw.getAttribute('data-sw'), j = sw.getAttribute('data-j'); clear(); s[id] = (s[id] || 0) ^ (j === '1' ? 2 : 1); }
            else if (ct) cutAt(ct.getAttribute('data-cut'));
            else if (at) tap(at.getAttribute('data-t'));
            else return false;
            upd(); return true;
        };
        // اللمسة على الطرف تشتغل عند رفع الإصبع، فالنقرة اللي تجي وراها على نفس الطرف ما تنحسب مرتين
        let done = null;
        bd.addEventListener('click', e => { const t = e.target.closest('[data-t]'); if (t && done && done[0] === t.getAttribute('data-t') && Date.now() - done[1] < 500) { done = null; return; } flip(e.target); });
        bd.addEventListener('keydown', e => {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            const p = e.target.closest('[data-push]');
            if (p) { e.preventDefault(); if (!e.repeat) press(p.getAttribute('data-push'), 1); } else if (flip(e.target)) e.preventDefault();
        });
        bd.addEventListener('keyup', e => { const p = e.target.closest('[data-push]'); if (p) press(p.getAttribute('data-push'), 0); });
        // الضاغط: يوصل ما دام مضغوط (ونبقيه ثلث ثانية على الأقل حتى الضغطة السريعة تبين)
        let pt = 0, hold = 0;
        function press(id, on) { clearTimeout(hold); if (on) { clear(); pt = Date.now(); st()[id] = 1; upd(); } else if (st()[id]) hold = setTimeout(() => { st()[id] = 0; if (bd.isConnected) upd(); }, Math.max(0, 350 - (Date.now() - pt))); }
        // السحب من طرف إلى طرف، والضغط المستمر على الضاغط
        dragBox(bd, e => {
            const p = e.target.closest('[data-push]'), t = make() && !ui.cut && e.target.closest('[data-t]');
            if (p) { const id = p.getAttribute('data-push'); press(id, 1); return { move() { /* يبقى مضغوط */ }, end() { press(id, 0); } }; }
            if (!t) return null;
            const from = t.getAttribute('data-t'), g = geo(C), svg = bd.querySelector('svg'), pos = ev => { const r = svg.getBoundingClientRect(), k = WB / r.width; return [(ev.clientX - r.left) * k, (ev.clientY - r.top) * k]; };
            const near = ev => { const [x, y] = pos(ev); let m = 26, z = ''; Object.keys(g.T).forEach(q => { const d = Math.hypot(g.T[q][0] - x, g.T[q][1] - y); if (d < m && q !== from) { m = d; z = q; } }); return z; };
            return {
                move: ev => { const [x, y] = pos(ev), z = near(ev), a = g.T[from], c = z ? g.T[z] : [x, y]; svg.querySelector('[data-rb]').setAttribute('d', `M${a[0]} ${a[1]}L${f1(c[0])} ${f1(c[1])}`); svg.querySelectorAll('.ws-tm').forEach(n => n.classList.toggle('to', n.getAttribute('data-t') === z)); },
                end: (ev, moved) => { if (!moved) { if (ev.type === 'pointerup') { done = [from, Date.now()]; tap(from); upd(); } return; } const z = ev.type === 'pointerup' && near(ev); if (z) link(from, z); else clear(); ui.sel = ''; upd(); }
            };
        });
        const Q = S.wsq = S.wsq || {}; Q[o.quiz[0]] = Q[o.quiz[0]] || {};
        quizBox(q('[data-quiz]'), Q[o.quiz[0]], o.quiz[1]);
        if (o.wire) o.wire(b, C, B, upd);
        upd();
    }

    // ===================================================================== دائرة الإنارة
    const amp = x => sig(x) + ' A', wat = x => (x < 0.01 ? '0' : sig(x)) + ' W', sumW = R => Object.values(R.w).reduce((a, x) => a + x, 0);
    const TX = {
        L: s => [`من خط الطور ${ltr('L1')} إلى الطرف ${ltr('L')} في المفتاح ${ltr(s)}.`, `From the phase line ${ltr('L1')} to terminal ${ltr('L')} of switch ${ltr(s)}.`],
        ret: (s, n, h) => [`من الطرف ${ltr(n)} في المفتاح ${ltr(s)} إلى المصباح ${ltr(h)}: هذا هو السلك الراجع.`, `From terminal ${ltr(n)} of switch ${ltr(s)} to lamp ${ltr(h)}: this is the switched wire.`]
    };
    const LIGHT = {
        one: { id: 'one', tap: { L: 112, N: 140 }, P: [['S1', 'sw1', 182], ['H1', 'lamp', 250]], st: [['L S1.L', ...TX.L('S1')], ['S1.1 H1.a', ...TX.ret('S1', '1', 'H1')], ['H1.b N', `من الطرف الثاني للمصباح إلى المحايد ${ltr('N')}.`, `From the other side of the lamp to the neutral ${ltr('N')}.`]],
            sy: { h: 176, l: [['M130 34V74', 2, 130, 54, 1], ['M135 80H232V62', 2, 184, 80], ['M130 86V138', 2, 130, 112, 1]], s: [['sup', 130, 24], ['jn', 130, 80], ['lamp', 232, 52], ['sw1', 130, 146]] } },
        two: { id: 'two', tap: { L: 112, N: 140 }, P: [['S1', 'sw2', 196], ['H1', 'lamp', 232], ['H2', 'lamp', 306]], st: [['L S1.L', ...TX.L('S1')], ['S1.1 H1.a', ...TX.ret('S1', '1', 'H1')], ['S1.2 H2.a', ...TX.ret('S1', '2', 'H2')], ['N H1.b H2.b', `من المحايد ${ltr('N')} إلى الطرف الثاني لكل مصباح.`, `From the neutral ${ltr('N')} to the other side of each lamp.`]],
            sy: { h: 186, l: [['M180 34V77', 2, 180, 56, 1], ['M162 90H70V62', 2, 116, 90], ['M198 90H290V62', 2, 244, 90], ['M180 103V148', 3, 180, 126, 1]], s: [['sup', 180, 24], ['box', 180, 90], ['lamp', 70, 52], ['lamp', 290, 52], ['sw2', 180, 156]] } },
        ex1: { id: 'ex1', tap: { L: 150, N: 178, E: 206 }, P: [['X1', 'sock', 58], ['S1', 'sw2', 166], ['S2', 'sw1', 285], ['H1', 'lamp', 30], ['H2', 'lamp', 108], ['H3', 'lamp', 262]],
            st: [['L S1.L S2.L X1.L', `من خط الطور ${ltr('L1')} إلى الطرف ${ltr('L')} في المفتاحين وفي البريزة.`, `From the phase line ${ltr('L1')} to terminal ${ltr('L')} of both switches and of the socket.`], ['N H1.b H2.b H3.b X1.N', `من المحايد ${ltr('N')} إلى المصابيح الثلاثة وإلى البريزة.`, `From the neutral ${ltr('N')} to the three lamps and to the socket.`], ['E X1.E', `من خط الحماية ${ltr('PE')} إلى طرف الأرضي في البريزة.`, `From the protective line ${ltr('PE')} to the earth terminal of the socket.`], ['S1.1 H1.a', ...TX.ret('S1', '1', 'H1')], ['S1.2 H2.a', ...TX.ret('S1', '2', 'H2')], ['S2.1 H3.a', ...TX.ret('S2', '1', 'H3')]],
            sy: { h: 196, l: [['M180 34V83', 3, 180, 58, 1], ['M98 96H162', 5, 130, 96], ['M198 96H262', 2, 230, 96], ['M62 96H24V62', 2, 43, 96], ['M80 83V62', 2, 80, 74, 1], ['M280 83V62', 2, 280, 74, 1], ['M80 109V150', 3, 80, 130, 1], ['M180 109V156', 3, 180, 132, 1], ['M280 109V156', 2, 280, 132, 1]], s: [['sup', 180, 24], ['box', 80, 96], ['box', 180, 96], ['box', 280, 96], ['lamp', 24, 52], ['lamp', 80, 52], ['lamp', 280, 52], ['sock', 80, 150], ['sw2', 180, 164], ['sw1', 280, 164]] } },
        lcs: { id: 'lcs', tap: { L: 112, N: 140 }, P: [['K1', 'lcs', 206], ['H1', 'lamp', 292]], st: [['L K1.L', `من خط الطور ${ltr('L1')} إلى السلك الأحمر في الخلية ${ltr('K1')}.`, `From the phase line ${ltr('L1')} to the red wire of the photocell ${ltr('K1')}.`], ['N K1.N H1.b', `من المحايد ${ltr('N')} إلى السلك الأزرق في الخلية وإلى المصباح.`, `From the neutral ${ltr('N')} to the blue wire of the cell and to the lamp.`], ['K1.O H1.a', `من خرج الخلية ${ltr('OUT')} إلى المصباح ${ltr('H1')}.`, `From the cell output ${ltr('OUT')} to lamp ${ltr('H1')}.`]],
            sy: { h: 150, l: [['M180 34V104', 2, 180, 66, 1], ['M175 110H80V88', 3, 128, 110], ['M185 110H280V88', 2, 232, 110]], s: [['sup', 180, 24], ['jn', 180, 110], ['lcs', 80, 74], ['lamp', 280, 78]] } }
    };
    const lightRd = (R, s, ui) => reads([[amp(R.It), T('تيار المصدر', 'Supply current')], [wat(sumW(R)), T('القدرة الكلية', 'Total power')], [R.off || R.short ? '0 V' : VS + ' V', T('جهد المصدر', 'Supply voltage')]]);
    const LIDEA = () => [T('المفتاح يقطع خط الطور دائمًا، والمحايد يصل إلى المصباح مباشرة. فإذا أطفأنا المصباح لا يبقى عليه جهد، ويصبح تبديله آمنًا.', 'The switch always breaks the phase line, while the neutral goes straight to the lamp. When the lamp is off there is no voltage left on it, so it is safe to replace.'), [ltr('L1'), T('مفتاح', 'switch'), T('مصباح', 'lamp'), ltr('N')].join(T(' ← ', ' → '))];
    // سطر الخلية الضوئية (بلا مفتاح: الضوء هو اللي يشغّلها)
    const LSAY = { lcs: (R, s) => (s.night ? T(`حلّ الليل، فأغلقت الخلية ${ltr('K1')} تلامسها ووصلت الطور إلى المصباح. اضغط على القمر ليعود النهار.`, `It is night, so cell ${ltr('K1')} closed its contact and fed the phase to the lamp. Tap the moon to bring the day back.`) : T(`في النهار يفتح ضوء الشمس تلامس الخلية ${ltr('K1')}، فيبقى المصباح مطفأً. اضغط على الشمس ليحل الليل.`, `In daylight the sun keeps the contact of cell ${ltr('K1')} open, so the lamp stays off. Tap the sun to make it night.`)) };
    const lightTab = k => b => boardPage(b, LIGHT[k], { rd: lightRd, say: LSAY[k], quiz: ['light', lightQuiz, 'light'], idea: LIDEA() });
    function lightQuiz() {
        const w = pick([25, 40, 60, 75, 100]), n = 2 + rnd(4);
        return pick([
            () => { const k = pick(['L', 'N', 'E']), N = { L: T('خط الطور L1', 'the phase line L1'), N: T('الخط المحايد N', 'the neutral line N'), E: T('خط الحماية PE', 'the protective line PE') }, c = { L: T('الأحمر', 'Red'), N: T('الأزرق', 'Blue'), E: T('الأخضر', 'Green') }; return Object.assign(mix(c[k], Object.values(c).concat(T('الأسود', 'Black'))), { h: `<p class="q">${T(`ما لون سلك ${N[k]} في مخططات المحاضرة؟`, `What colour is ${N[k]} in the lecture diagrams?`)}</p>`, why: T('الأحمر للطور، والأزرق للمحايد، والأخضر للأرضي، والأسلاك الأخرى تخرج من المفاتيح إلى المصابيح.', 'Red is the phase, blue the neutral, green the earth, and the other wires go from the switches to the lamps.') }); },
            () => Object.assign(mix(T('خط الطور', 'The phase line'), [T('الخط المحايد', 'The neutral line'), T('خط الحماية', 'The protective line'), T('أي خط منها', 'Any of them')]), { h: `<p class="q">${T('أي خط يجب أن يقطعه المفتاح؟', 'Which line must the switch break?')}</p>`, why: T('إذا قطع المفتاح المحايد ينطفئ المصباح، لكن طرفه يبقى متصلًا بالطور ومكهربًا.', 'If the switch breaks the neutral the lamp goes off, but its terminal stays connected to the phase and live.') }),
            () => { const i = n * w / VS, f = x => sig(x, 3) + ' A'; return Object.assign(mix(f(i), [f(w / VS), f(n * w / 110), f(VS / (n * w)), f(i * 10)]), { h: `<p class="q">${T(`${n === 2 ? 'مصباحان' : n + ' مصابيح'} على التوازي، قدرة كل مصباح ${w} W، والجهد 220 V. ما تيار المصدر؟`, `${n} lamps in parallel, ${w} W each, run on 220 V. What is the supply current?`)}</p>`, why: eq(`I = P / V = ${n} × ${w} / ${VS} = <b>${f(i)}</b>`) }); },
            () => { const v = VS / n; return Object.assign(mix(sig(v) + ' V', [VS + ' V', sig(VS * n) + ' V', sig(VS / (n + 1)) + ' V', sig(VS / (n - 1 || 3)) + ' V']), { h: `<p class="q">${T(`${n === 2 ? 'مصباحان متشابهان موصولان' : n + ' مصابيح متشابهة موصولة'} على التوالي مع مصدر 220 V. ما الجهد على كل مصباح؟`, `${n} identical lamps are in series across 220 V. What voltage does each lamp get?`)}</p>`, why: eq(`V = ${VS} / ${n} = <b>${sig(v)} V</b>`) + T('على التوالي يبقى التيار نفسه ويتوزع الجهد.', 'In series the current is the same and the voltage is shared.') }); },
            () => Object.assign(mix('3', ['2', '4', '5']), { h: `<p class="q">${T('كم سلكًا يصل إلى المفتاح المزدوج الذي يشغّل مصباحين؟', 'How many wires go to a double switch that runs two lamps?')}</p>`, why: T('سلك واحد للطور، وسلكان راجعان: واحد لكل مصباح.', 'One phase wire and two switched wires, one for each lamp.') }),
            () => Object.assign(mix(T('عند حلول الظلام', 'When it gets dark'), [T('في ضوء النهار', 'In daylight'), T('عند ارتفاع الحرارة', 'When it gets hot'), T('عند مرور شخص', 'When someone walks by')]), { h: `<p class="q">${T('متى تشغّل الخلية الضوئية المصباح؟', 'When does the photocell switch the lamp on?')}</p>`, why: T('الخلية الضوئية مفتاح يتحكم به ضوء النهار: يفتح نهارًا ويغلق ليلًا.', 'A photocell is a switch controlled by daylight: open in the day, closed at night.') }),
            () => Object.assign(mix(T('نفصل التيار من المصدر', 'Cut the supply'), [T('نشغّل المفتاح', 'Turn the switch on'), T('نلمس السلك لنتأكد', 'Touch the wire to check'), T('نوصل المحايد', 'Connect the neutral')]), { h: `<p class="q">${T('ما أول شيء نفعله قبل توصيل الدائرة؟', 'What do we do first, before wiring a circuit?')}</p>`, why: T('من إرشادات المحاضرة: التأكد من فصل التيار من المصدر في موقع العمل قبل البدء.', 'From the lecture rules: make sure the supply is cut at the work place before you start.') }),
            symQuiz, symQuiz
        ])();
    }

    // ===== التوالي والتوازي: نفس اللوح، بعدد المصابيح وقدراتها، والضغط على المصباح يحرقه =====
    const SPW = [15, 25, 40, 60, 75, 100, 150, 200];
    function spC(q) {
        const X = { 2: [176, 268], 3: [168, 236, 304], 4: [36, 168, 236, 304] }[q.n], P = X.map((x, i) => ['H' + (i + 1), 'lamp', x, { w: SPW[q.w[i]] }]), st = [], h = P.map(p => p[0]);
        if (q.c === 'p') st.push(['L ' + h.map(x => x + '.a').join(' ')], ['N ' + h.map(x => x + '.b').join(' ')]);
        else { st.push(['L H1.a']); h.slice(1).forEach((x, i) => st.push([h[i] + '.b ' + x + '.a'])); st.push([h[h.length - 1] + '.b N']); }
        return { id: 'sp' + q.c + q.n, tap: { L: 104, N: 130 }, P, st, ch: 58 };
    }
    function spTab(b) {
        const q = S.wsp = S.wsp || { n: 3, c: 's', w: [3, 3, 3, 3], out: {}, brk: 1, z: {} };
        b.innerHTML = '<div class="card lab-bench ws-bench">' + segBtns('ws-md', [['s', T('على التوالي', 'Series')], ['p', T('على التوازي', 'Parallel')]], q.c) + '<div class="ws-bd" data-bd></div><p class="ws-ms" data-ms role="status"></p><div data-rd></div></div>' +
            card('', `<div class="lab-lbl">${T('عدد المصابيح', 'Number of lamps')}</div>` + segBtns('ws-n', [['2', '2'], ['3', '3'], ['4', '4']], q.n, true) + '<div data-pw></div>' + `<p class="faint">${T('اضغط على أي مصباح في اللوح ليحترق، واضغط عليه مرة ثانية لتبدّله.', 'Tap any lamp on the board to burn it out, and tap it again to replace it.')}</p>`, { cls: 'lab-ctl' }) +
            card(SOLVE(), '<div data-st></div>', { side: 1, cls: 'lab-res' }) + card(TEST(), '<div data-quiz></div>', { pic: 'light' }) +
            idea(T('على التوالي يمر التيار نفسه في كل المصابيح ويتوزع عليها الجهد، وانقطاع واحد يطفئها كلها. وعلى التوازي يأخذ كل مصباح 220 V كاملة ويعمل وحده، لذلك توصل مصابيح البيوت على التوازي.', 'In series the same current flows through every lamp and the voltage is shared, so one break puts them all out. In parallel each lamp gets the full 220 V and works on its own, which is why house lamps are wired in parallel.'), T(`${ltr('R = V² / P')}`, `${ltr('R = V² / P')}`));
        const bd = b.querySelector('[data-bd]'), pw = b.querySelector('[data-pw]');
        const draw = () => { pw.innerHTML = K.stepRow(Array.from({ length: q.n }, (_, i) => ['w' + i, 'H' + (i + 1)])); };
        const KN = {}; [0, 1, 2, 3].forEach(i => { KN['w' + i] = { max: SPW.length - 1, get: () => q.w[i], set: v => { q.w[i] = v; } }; });
        function upd() {
            const C = spC(q), W = netOf(C), st = { brk: q.brk, out: q.out }, R = solve(C, W, st), ids = C.P.map(p => p[0]), ok = ids.filter(h => !q.out[h]), P = i => SPW[q.w[i]], r = i => VS * VS / P(i);
            bd.innerHTML = boardSVG(C, W, st, R, {}).replace(/<circle class="hit"[^>]*>/g, '');
            const svg = bd.querySelector('svg');
            C.P.forEach(p => { const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.setAttribute('data-lamp', p[0]); g.setAttribute('role', 'button'); g.setAttribute('tabindex', '0'); g.setAttribute('aria-pressed', String(!!q.out[p[0]])); g.setAttribute('aria-label', T('مصباح', 'Lamp') + ' ' + p[0]); g.innerHTML = `<rect class="hit" x="${p[2] - 26}" y="64" width="52" height="80"/>` + (q.out[p[0]] ? `<path d="M${p[2] - 9} 81l18 18M${p[2] + 9} 81l-18 18" stroke="#ef4444" stroke-width="3" stroke-linecap="round"/>` : ''); svg.appendChild(g); });
            pw.querySelectorAll('[data-v]').forEach(e => { e.textContent = P(+e.getAttribute('data-v').slice(1)) + ' W'; });
            const lit = ids.filter(h => lev(R.k[h] || 0) > 0), m = b.querySelector('[data-ms]');
            m.className = 'ws-ms' + (q.brk && ok.length < q.n ? ' bad' : '');
            m.innerHTML = !q.brk ? T('القاطع مفصول.', 'The breaker is off.') : ok.length < q.n ? (q.c === 's' ? T('احترق مصباح فانقطع المسار الوحيد للتيار، وانطفأت المصابيح كلها.', 'One lamp burnt out and broke the only path, so every lamp went off.') : lit.length ? T(`احترق ${and(ids.filter(h => q.out[h]).map(ltr))}، وبقي ${and(lit.map(ltr))} يعمل كما كان.`, `${and(ids.filter(h => q.out[h]).map(ltr))} burnt out, but ${and(lit.map(ltr))} still works as before.`) : T('احترقت المصابيح كلها.', 'Every lamp has burnt out.')) :
                q.c === 's' ? T(`التيار نفسه ${ltr(amp(R.It))} يمر في كل المصابيح، والأقل قدرة هو الأكثر إضاءة لأن مقاومته أكبر.`, `The same ${ltr(amp(R.It))} flows through every lamp, and the lowest-wattage lamp is the brightest because its resistance is the largest.`) : T('كل مصباح يأخذ 220 V كاملة، والأعلى قدرة هو الأكثر إضاءة.', 'Every lamp gets the full 220 V, and the highest-wattage lamp is the brightest.');
            const same = ids.every((_, i) => P(i) === P(0));
            if (q.c === 's' && same && ok.length === q.n && q.brk) m.innerHTML = T(`المصابيح متشابهة، فيأخذ كل منها ${ltr(sig(VS / q.n) + ' V')} فقط من 220 V، ويضيء ضعيفًا.`, `The lamps are identical, so each gets only ${ltr(sig(VS / q.n) + ' V')} of the 220 V and glows dimly.`);
            b.querySelector('[data-rd]').innerHTML = `<table class="lab-tbl" dir="ltr"><tr><th></th>${ids.map(h => `<th>${h}</th>`).join('')}</tr>` + [['V', h => { const v = R.off ? 0 : Math.abs((R.v[h + '.a'] || 0) - (R.v[h + '.b'] || 0)); return q.out[h] ? '—' : sig(v < 0.01 ? 0 : v); }], ['I (A)', h => (q.out[h] ? '0' : sig((R.i[h] || 0) < 1e-5 ? 0 : R.i[h]))], ['P (W)', h => (q.out[h] ? '0' : sig((R.w[h] || 0) < 1e-3 ? 0 : R.w[h]))]].map(([n, f]) => `<tr><th>${n}</th>${ids.map(h => `<td>${f(h)}</td>`).join('')}</tr>`).join('') + '</table>' + reads([[amp(R.It < 1e-5 ? 0 : R.It), T('تيار المصدر', 'Supply current')], [wat(sumW(R)), T('القدرة الكلية', 'Total power')]]);
            const u = ids.map((_, i) => i).filter(i => !q.out[ids[i]]), list = f => u.map(f), n = i => `<sub>${i + 1}</sub>`;
            let L;
            if (!u.length || (q.c === 's' && u.length < q.n)) L = [[T('المسار مقطوع، فالمقاومة الكلية لا نهائية:', 'The path is broken, so the total resistance is infinite:'), ['R = ∞', 'I = V / R = <b>0 A</b>']]];
            else {
                const Rt = q.c === 's' ? u.reduce((a, i) => a + r(i), 0) : 1 / u.reduce((a, i) => a + 1 / r(i), 0), It = VS / Rt;
                L = [[T('مقاومة كل مصباح من قدرته وجهده:', 'Find each lamp resistance from its power and voltage:'), ['R = V² / P'].concat(same ? [`R = ${VS}² / ${P(0)} = <b>${sig(r(0))} Ω</b>`] : list(i => `R${n(i)} = ${VS}² / ${P(i)} = <b>${sig(r(i))} Ω</b>`))]].concat(q.c === 's' ? [
                    [T('على التوالي نجمع المقاومات:', 'In series the resistances add up:'), `R = ${list(i => sig(r(i))).join(' + ')} = <b>${sig(Rt)} Ω</b>`], [T('التيار واحد في الدائرة كلها:', 'There is one current in the whole circuit:'), `I = V / R = ${VS} / ${sig(Rt)} = <b>${amp(It)}</b>`],
                    [T('جهد كل مصباح:', 'Voltage of each lamp:'), same ? [`V = I · R = ${sig(It)} × ${sig(r(0))} = <b>${sig(It * r(0))} V</b>`] : list(i => `V${n(i)} = ${sig(It)} × ${sig(r(i))} = <b>${sig(It * r(i))} V</b>`)], [T('والقدرة الفعلية أقل من المكتوبة عليه:', 'The actual power is less than the rated one:'), same ? [`P = I² · R = ${sig(It)}² × ${sig(r(0))} = <b>${wat(It * It * r(0))}</b>`] : list(i => `P${n(i)} = ${sig(It)}² × ${sig(r(i))} = <b>${wat(It * It * r(i))}</b>`)]
                ] : [[T('جهد كل مصباح هو جهد المصدر، فتياره:', 'Each lamp gets the supply voltage, so its current is:'), same ? [`I = P / V = ${P(0)} / ${VS} = <b>${amp(P(0) / VS)}</b>`] : list(i => `I${n(i)} = ${P(i)} / ${VS} = <b>${amp(P(i) / VS)}</b>`)], [T('تيار المصدر مجموع تيارات الفروع:', 'The supply current is the sum of the branch currents:'), `I = ${list(i => sig(P(i) / VS)).join(' + ')} = <b>${amp(It)}</b>`], [T('المقاومة المكافئة:', 'Equivalent resistance:'), `R = V / I = ${VS} / ${sig(It)} = <b>${sig(Rt)} Ω</b>`]]);
            }
            b.querySelector('[data-st]').innerHTML = steps(L) + `<p class="faint">${T('الحساب يعتبر مقاومة المصباح ثابتة. في الحقيقة تقل مقاومة الفتيلة عندما تكون أبرد.', 'This treats the lamp resistance as constant. In reality a cooler filament has a lower resistance.')}</p>`;
            startFlow();
        }
        bindSeg(b.querySelector('.ws-md'), v => { q.c = v; upd(); });
        bindSeg(b.querySelector('.ws-n'), v => { q.n = +v; q.out = {}; draw(); upd(); });
        K.bindSteps(pw, KN, upd);
        const hit = e => { const l = e.target.closest('[data-lamp]'), k = e.target.closest('[data-brk]'), id = l && l.getAttribute('data-lamp'); if (l) q.out[id] = q.out[id] ? 0 : 1; else if (k) q.brk = q.brk ? 0 : 1; else return false; upd(); const f = bd.querySelector(l ? `[data-lamp="${id}"]` : '[data-brk]'); if (f && e.type === 'keydown') f.focus({ preventScroll: true }); return true; };
        bd.addEventListener('click', hit);
        bd.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && hit(e)) e.preventDefault(); });
        quizBox(b.querySelector('[data-quiz]'), q.z, lightQuiz);
        draw(); upd();
    }

    // ===== رموز المحاضرة: الرمزي والتنفيذي =====
    const db = (w, h) => `<rect class="ws-bx" x="${30 - w / 2}" y="${27 - h / 2}" width="${w}" height="${h}" rx="3"/>`, cr = (x, y, f) => `<circle class="sy${f ? ' dt' : ' bg'}" cx="${x}" cy="${y}" r="3"/>`, push = (y, d) => sl(`M3 ${y - 8}v16M3 ${y}h${d}`) + sl(`M${3 + d} ${y}l3 5l3 -5`);
    const EXE = {
        sw1: db(34, 46) + sl('M36 13v4M36 38L28 17') + cr(36, 11) + cr(36, 41) + push(27, 13) + sl('M22 27h10'), sw2: db(40, 46) + sl('M24 15v4M44 15v4M24 38L18 19M44 38L38 19M24 41h20') + cr(24, 12) + cr(44, 12) + cr(24, 41) + cr(44, 41) + sl('M3 22v10M3 27h16'),
        co: db(36, 46) + sl('M24 15v4h4M44 15v5M36 38L28 18') + cr(24, 12) + cr(44, 12) + cr(36, 41) + push(27, 10) + sl('M19 27h12'), im: db(42, 48) + sl('M17 12V8H43V12M17 15v4l5 18M35 15v4l5 18M27 15v4M43 15v4') + cr(17, 13) + cr(26, 13, 1) + cr(35, 13) + cr(43, 13, 1) + cr(22, 41) + cr(40, 41) + sl('M3 22v10M3 27h16'),
        push: db(34, 46) + sl('M36 13v4M36 38L28 17') + cr(36, 11) + cr(36, 41) + sl('M7 19H3V35H7M3 27H11M15 27h5M24 27h7'), lamp: db(40, 40) + sl('M17 27h26M25 19l10 16M35 19l-10 16') + cr(17, 27) + cr(43, 27),
        sock: db(40, 42) + sl('M20 16V34M30 16V34M40 16V34M16 40a4 5 0 0 1 8 0M26 40a4 5 0 0 1 8 0M36 40a4 5 0 0 1 8 0M25 34h10') + cr(20, 14) + cr(30, 14) + cr(40, 14), bell: sl('M18 28v-8a12 11 0 0 1 24 0v8zM25 28v9M35 28v9') + cr(25, 40) + cr(35, 40),
        trafo: '<rect class="sy dt" x="16" y="16" width="28" height="7"/><rect class="sy dt" x="16" y="32" width="28" height="7"/>' + sl('M16 26h28M16 29h28M16 16V9M44 16V9M16 39v7M44 39v7') + cr(16, 6) + cr(44, 6) + cr(16, 49) + cr(44, 49), lcs: sl('M16 34v-12a14 12 0 0 1 28 0v12zM22 34v11M30 34v13M38 34v11') + txt(30, 29, 'LCS', 'syt')
    };
    const SYN = [['sw1', T('مفتاح مفرد', 'Single switch'), 'Single switch'], ['sw2', T('مفتاح مزدوج', 'Double switch'), 'Double switch'], ['co', T('مفتاح طرف سلم', 'Change-over switch'), 'Change-over switch'], ['im', T('مفتاح وسط سلم', 'Intermediate switch'), 'Intermediate switch'], ['push', T('ضاغط', 'Push button'), 'Push button'], ['lamp', T('مصباح', 'Lamp'), 'Lamp'], ['sock', T('بريزة', 'Socket'), 'Plug'], ['bell', T('جرس', 'Bell'), 'Door bell'], ['trafo', T('محوّل', 'Transformer'), 'Transformer'], ['lcs', T('خلية ضوئية', 'Photocell'), 'Light control switch']];
    const symPic = (k, cls) => `<svg class="lsv ws-si${cls || ''}" viewBox="0 0 60 54" aria-hidden="true">${(k === 'sock' ? sl('M30 10V27') : k === 'bell' ? sl('M30 35V46') : k === 'trafo' ? sl('M30 4V12M30 42V50') : '') + SYM[k](30, k === 'sw1' || k === 'sw2' ? 36 : 27)}</svg>`, exePic = k => `<svg class="lsv ws-si" viewBox="0 0 60 54" aria-hidden="true">${EXE[k]}</svg>`;
    function symTab(b) {
        const q = S.wsy = S.wsy || { z: {} };
        b.innerHTML = card(T('رموز الدوائر الكهربائية', 'Electrical symbols'), `<p class="lab-desc">${T('الرمزي يستعمل في مخطط الخط الواحد، والتنفيذي في مخطط التوصيل الفعلي.', 'The symbolic shape is used in single-line diagrams, and the wiring shape in the actual wiring diagram.')}</p><table class="lab-tbl ws-tbs"><tr><th>${T('الاسم', 'Name')}</th><th>${T('الرمزي', 'Symbolic')}</th><th>${T('التنفيذي', 'Wiring')}</th></tr>${SYN.map(([k, n, en]) => `<tr><td><b>${n}</b>${EN ? '' : `<small class="ltr">${en}</small>`}</td><td>${symPic(k)}</td><td>${exePic(k)}</td></tr>`).join('')}</table>`) +
            card(TEST(), '<div data-quiz></div>', { pic: 'light', side: 1 }) + idea(T('الرمز لا يبيّن شكل القطعة، بل وظيفتها: الدائرة هي جسم المفتاح، وكل ذراع مائل يمثل تلامسًا.', 'A symbol does not show how a part looks but what it does: the circle is the switch body, and each slanted arm is a contact.'), '');
        quizBox(b.querySelector('[data-quiz]'), q.z, symQuiz);
    }
    function symQuiz() {
        const [k, n] = pick(SYN), exe = rnd(2);
        return Object.assign(mix(n, SYN.filter(x => x[0] !== k).sort(() => Math.random() - 0.5).map(x => x[1])), { h: `<p class="q">${T('ما اسم القطعة التي يمثلها هذا الرمز؟', 'Which part does this symbol stand for?')}</p><div class="ws-qp">${exe ? exePic(k) : symPic(k)}</div>`, why: T(`هذا هو الشكل ${exe ? 'التنفيذي' : 'الرمزي'} لـ«${n}».`, `This is the ${exe ? 'wiring' : 'symbolic'} shape of the ${n.toLowerCase()}.`) });
    }

    // ===================================================================== دائرة السلم
    const trav = (a, b, x, y, n) => [`سلك مراسل بين ${ltr(a + '-' + x)} و ${ltr(b + '-' + y)}.`, `A traveller wire between ${ltr(a + '-' + x)} and ${ltr(b + '-' + y)}.`];
    const STAIRS = {
        s2: { id: 's2', tap: { L: 122, N: 150 }, P: [['S1', 'co', 70], ['S2', 'co', 284], ['H1', 'lamp', 214]], st: [['L S1.C', `من خط الطور ${ltr('L1')} إلى الطرف المشترك ${ltr('C')} في المفتاح ${ltr('S1')}.`, `From the phase line ${ltr('L1')} to the common terminal ${ltr('C')} of switch ${ltr('S1')}.`], ['S1.1 S2.1', ...trav('S1', 'S2', 1, 1)], ['S1.2 S2.2', ...trav('S1', 'S2', 2, 2)], ['S2.C H1.a', `من الطرف المشترك ${ltr('C')} في المفتاح ${ltr('S2')} إلى المصباح ${ltr('H1')}.`, `From the common terminal ${ltr('C')} of switch ${ltr('S2')} to lamp ${ltr('H1')}.`], ['H1.b N', `من الطرف الثاني للمصباح إلى المحايد ${ltr('N')}.`, `From the other side of the lamp to the neutral ${ltr('N')}.`]],
            sy: { h: 186, l: [['M54 34V77', 2, 54, 56, 1], ['M72 90H162', 3, 116, 90], ['M198 90H288', 3, 244, 90], ['M180 77V62', 2, 180, 71, 1], ['M54 103V146', 3, 54, 126, 1], ['M306 103V146', 3, 306, 126, 1]], s: [['sup', 54, 24], ['box', 54, 90], ['box', 180, 90], ['box', 306, 90], ['lamp', 180, 52], ['co', 54, 156], ['co', 306, 156]] } },
        s3: { id: 's3', tap: { L: 98, N: 123 }, P: [['S1', 'co', 56], ['S2', 'im', 176], ['S3', 'co', 304], ['H1', 'lamp', 246]], st: [['L S1.C', `من خط الطور ${ltr('L1')} إلى الطرف المشترك ${ltr('C')} في المفتاح ${ltr('S1')}.`, `From the phase line ${ltr('L1')} to the common terminal ${ltr('C')} of switch ${ltr('S1')}.`], ['S1.1 S2.1', ...trav('S1', 'S2', 1, 1)], ['S1.2 S2.3', ...trav('S1', 'S2', 2, 3)], ['S2.2 S3.1', ...trav('S2', 'S3', 2, 1)], ['S2.4 S3.2', ...trav('S2', 'S3', 4, 2)], ['S3.C H1.a', `من الطرف المشترك ${ltr('C')} في المفتاح ${ltr('S3')} إلى المصباح ${ltr('H1')}.`, `From the common terminal ${ltr('C')} of switch ${ltr('S3')} to lamp ${ltr('H1')}.`], ['H1.b N', `من الطرف الثاني للمصباح إلى المحايد ${ltr('N')}.`, `From the other side of the lamp to the neutral ${ltr('N')}.`]],
            sy: { h: 186, l: [['M54 34V77', 2, 54, 56, 1], ['M72 90H162', 3, 116, 90], ['M198 90H288', 3, 244, 90], ['M180 77V62', 2, 180, 73, 1], ['M54 103V146', 3, 54, 126, 1], ['M180 103V146', 4, 180, 126, 1], ['M306 103V146', 3, 306, 126, 1]], s: [['sup', 54, 24], ['box', 54, 90], ['box', 180, 90], ['box', 306, 90], ['lamp', 180, 52], ['co', 54, 156], ['im', 180, 156], ['co', 306, 156]] } },
        ex2: { id: 'ex2', tap: { L: 96, N: 121 }, ch: 92, P: [['S1', 'co', 56], ['S2', 'im', 176], ['S3', 'co', 312], ['H1', 'lamp', 164], ['H2', 'lamp', 241], ['H3', 'lamp', 312]], st: [['L S1.C', `من خط الطور ${ltr('L1')} إلى الطرف المشترك ${ltr('C')} في المفتاح ${ltr('S1')}.`, `From the phase line ${ltr('L1')} to the common terminal ${ltr('C')} of switch ${ltr('S1')}.`], ['S1.1 S2.1', ...trav('S1', 'S2', 1, 1)], ['S1.2 S2.3', ...trav('S1', 'S2', 2, 3)], ['S2.2 S3.1', ...trav('S2', 'S3', 2, 1)], ['S2.4 S3.2', ...trav('S2', 'S3', 4, 2)], ['S3.C H1.a H2.a H3.a', `من الطرف المشترك ${ltr('C')} في المفتاح ${ltr('S3')} إلى المصابيح الثلاثة: كلها على التوازي.`, `From the common terminal ${ltr('C')} of switch ${ltr('S3')} to all three lamps, in parallel.`], ['N H1.b H2.b H3.b', `من المحايد ${ltr('N')} إلى الطرف الثاني لكل مصباح.`, `From the neutral ${ltr('N')} to the other side of each lamp.`]],
            sy: { h: 186, l: [['M196 34V77', 2, 196, 56, 1], ['M36 62V90H82', 2, 36, 76, 1], ['M100 77V62', 2, 100, 71, 1], ['M118 90H178', 5, 146, 90], ['M214 90H288', 4, 250, 90], ['M306 77V62', 2, 306, 71, 1], ['M100 103V146', 3, 100, 126, 1], ['M196 103V146', 4, 196, 126, 1], ['M306 103V146', 3, 306, 126, 1]], s: [['sup', 196, 24], ['box', 100, 90], ['box', 196, 90], ['box', 306, 90], ['lamp', 36, 52], ['lamp', 100, 52], ['lamp', 306, 52], ['co', 100, 156], ['im', 196, 156], ['co', 306, 156]] } },
        s4: { id: 's4', show: 1, tap: { L: 100, N: 126 }, ch: 96, P: [['S1', 'co', 37], ['S2', 'im', 126], ['S3', 'im', 226], ['S4', 'co', 319], ['H1', 'lamp', 213]], st: [['L S1.C', `من خط الطور ${ltr('L1')} إلى الطرف المشترك ${ltr('C')} في المفتاح ${ltr('S1')}.`, `From the phase line ${ltr('L1')} to the common terminal ${ltr('C')} of switch ${ltr('S1')}.`], ['S1.1 S2.1', ...trav('S1', 'S2', 1, 1)], ['S1.2 S2.3', ...trav('S1', 'S2', 2, 3)], ['S2.2 S3.1', ...trav('S2', 'S3', 2, 1)], ['S2.4 S3.3', ...trav('S2', 'S3', 4, 3)], ['S3.2 S4.1', ...trav('S3', 'S4', 2, 1)], ['S3.4 S4.2', ...trav('S3', 'S4', 4, 2)], ['S4.C H1.a', `من الطرف المشترك ${ltr('C')} في المفتاح ${ltr('S4')} إلى المصباح ${ltr('H1')}.`, `From the common terminal ${ltr('C')} of switch ${ltr('S4')} to lamp ${ltr('H1')}.`], ['H1.b N', `من الطرف الثاني للمصباح إلى المحايد ${ltr('N')}.`, `From the other side of the lamp to the neutral ${ltr('N')}.`]],
            sy: { h: 186, l: [['M40 34V77', 2, 40, 56, 1], ['M58 90H115', 3, 84, 90], ['M151 90H209', 3, 178, 90], ['M245 90H302', 3, 270, 90], ['M133 77V62', 2, 133, 71, 1], ['M40 103V146', 3, 40, 126, 1], ['M133 103V146', 4, 133, 126, 1], ['M227 103V146', 4, 227, 126, 1], ['M320 103V146', 3, 320, 126, 1]], s: [['sup', 40, 24], ['box', 40, 90], ['box', 133, 90], ['box', 227, 90], ['box', 320, 90], ['lamp', 133, 52], ['co', 40, 156], ['im', 133, 156], ['im', 227, 156], ['co', 320, 156]] } }
    };
    const STN = { s2: 2, s3: 3, ex2: 3, s4: 4 };
    // جدول كل الوضعيات، والسطر الحالي ملوّن
    function stairTbl(C, s) {
        const ids = C.P.filter(p => CTRL[p[1]]).map(p => p[0]), n = ids.length, W = netOf(C), H = C.P.find(p => p[1] === 'lamp')[0];
        return `<table class="lab-tbl ws-tt" dir="ltr"><tr>${ids.map(i => `<th>${i}</th>`).join('')}<th>${T('المصباح', 'Lamp')}</th></tr>` + Array.from({ length: 1 << n }, (_, k) => {
            const v = ids.map((_, i) => (k >> (n - 1 - i)) & 1), st = { brk: 1 }; ids.forEach((id, i) => { st[id] = v[i]; });
            const on = lev(solve(C, W, st).k[H] || 0) === 2, cur = ids.every((id, i) => (s[id] || 0) === v[i]);
            return `<tr class="${cur ? 'cur' : ''}">${v.map(x => `<td>${x + 1}</td>`).join('')}<td class="${on ? 'on' : ''}">${on ? T('مضيء', 'on') : T('مطفأ', 'off')}</td></tr>`;
        }).join('') + '</table>';
    }
    const stairRd = (R, s, ui) => reads([[amp(R.It), T('تيار المصدر', 'Supply current')], [wat(sumW(R)), T('القدرة الكلية', 'Total power')]]);
    const stairSay = (R, s, l) => (l.length ? T(`المسار مغلق، و${l.length > 1 ? 'المصابيح مضيئة' : 'المصباح مضيء'}. اضغط على أي مفتاح لتطفئ${l.length > 1 ? 'ها' : 'ه'}.`, `The path is closed and the ${l.length > 1 ? 'lamps are' : 'lamp is'} on. Press any switch to turn ${l.length > 1 ? 'them' : 'it'} off.`) : T('المسار مقطوع عند أحد المفاتيح. اضغط على أي مفتاح ليعود الضوء.', 'The path is broken at one of the switches. Press any switch to bring the light back.'));
    const stairTab = k => b => boardPage(b, STAIRS[k], {
        rd: stairRd, say: stairSay, quiz: ['stairs', stairQuiz, 'stairs'],
        extra: C => card(k === 's4' ? T('كم مفتاحًا نحتاج؟', 'How many switches do we need?') : T('كل الوضعيات', 'Every position'), (k === 's4' ? '' : '<div data-tt></div>') + `<table class="lab-tbl ws-ct"><tr><th>${T('عدد الأماكن', 'Places')}</th><th>${T('طرف سلم', 'Change-over')}</th><th>${T('وسط سلم', 'Intermediate')}</th></tr>${[2, 3, 4, 5].map(n => `<tr class="${n === STN[k] ? 'cur' : ''}"><td>${n}</td><td>2</td><td>${n - 2}</td></tr>`).join('')}<tr><td class="ltr">n</td><td>2</td><td class="ltr">n − 2</td></tr></table>`),
        upd: (b, R, s, C) => { const t = b.querySelector('[data-tt]'); if (t) t.innerHTML = stairTbl(C, s); },
        idea: [T('مفتاح طرف السلم ينقل الطرف المشترك بين سلكين، ومفتاح وسط السلم يبدّل السلكين أحدهما بالآخر. لذلك كل ضغطة في أي مكان تعكس حالة المصباح، ونشغّله من أسفل الدرج ونطفئه من أعلاه.', 'A change-over switch moves the common terminal between two wires, and an intermediate switch swaps the two wires. So every press, anywhere, reverses the lamp: turn it on at the bottom of the stairs and off at the top.'), T('كل ضغطة تعكس الحالة', 'Every press reverses the lamp')]
    });
    function stairQuiz() {
        const n = 3 + rnd(5), lit = rnd(2), ON = T('مضيء', 'On'), OFF = T('مطفأ', 'Off');
        return pick([
            () => Object.assign(mix(T(`2 طرف سلم و ${n - 2} وسط سلم`, `2 change-over and ${n - 2} intermediate`), [T(`${n} طرف سلم`, `${n} change-over`), T(`2 وسط سلم و ${n - 2 === 2 ? n : n - 2} طرف سلم`, `2 intermediate and ${n - 2 === 2 ? n : n - 2} change-over`), T(`2 طرف سلم و ${n} وسط سلم`, `2 change-over and ${n} intermediate`), T(`${n} مفتاح مفرد`, `${n} single switches`)].filter(x => x !== T(`2 طرف سلم و ${n - 2} وسط سلم`, `2 change-over and ${n - 2} intermediate`))), { h: `<p class="q">${T(`نريد التحكم بمصباح واحد من ${n} أماكن. ما المفاتيح التي نحتاجها؟`, `We want to control one lamp from ${n} places. Which switches do we need?`)}</p>`, why: T(`نضع مفتاحي طرف سلم في البداية والنهاية، وبينهما ${ltr(`${n} − 2 = ${n - 2}`)} من مفاتيح وسط السلم.`, `Two change-over switches go at the ends, with ${n} − 2 = ${n - 2} intermediate switches between them.`) }),
            () => { const k = 2 + rnd(3), P = Array.from({ length: k }, () => 'S' + (1 + rnd(3))), on = (lit + k) % 2; return Object.assign(mix(on ? ON : OFF, [on ? OFF : ON]), { h: `<p class="q">${T(`المصباح ${lit ? 'مضيء' : 'مطفأ'}، ثم ضغطنا المفاتيح ${ltr(P.join(' ، '))} بالترتيب. ما حالته الآن؟`, `The lamp is ${lit ? 'on' : 'off'}. We then press ${P.join(', ')} in turn. What is its state now?`)}</p>`, why: T(`عدد الضغطات ${k}: ${k % 2 ? 'عدد فردي فتنعكس الحالة' : 'عدد زوجي فتعود الحالة كما كانت'}.`, `There were ${k} presses: ${k % 2 ? 'an odd number, so the state is reversed' : 'an even number, so the state is back where it was'}.`) }); },
            () => { const im = rnd(2); return Object.assign(mix(im ? '4' : '3', ['2', im ? '3' : '4', '5', '6']), { h: `<p class="q">${T(`كم طرفًا في مفتاح ${im ? 'وسط السلم' : 'طرف السلم'}؟`, `How many terminals does ${im ? 'an intermediate' : 'a change-over'} switch have?`)}</p>`, why: im ? T('سلكان داخلان وسلكان خارجان: 4 أطراف.', 'Two wires in and two wires out: 4 terminals.') : T(`طرف مشترك ${ltr('C')} وطرفان ${ltr('1')} و ${ltr('2')}: 3 أطراف.`, `One common terminal ${ltr('C')} and two others, ${ltr('1')} and ${ltr('2')}: 3 terminals.`) }); },
            () => Object.assign(mix(T('إلى الطرف المشترك في المفتاح الأول', 'To the common terminal of the first switch'), [T('إلى الطرف 1 في المفتاح الأول', 'To terminal 1 of the first switch'), T('إلى المصباح مباشرة', 'Straight to the lamp'), T('إلى مفتاح وسط السلم', 'To the intermediate switch')]), { h: `<p class="q">${T('إلى أين يذهب سلك الطور القادم من المصدر في دائرة السلم؟', 'Where does the phase wire from the supply go in a staircase circuit?')}</p>`, why: T(`الطور يدخل من الطرف المشترك ${ltr('C')} في أول مفتاح، ويخرج إلى المصباح من الطرف المشترك في آخر مفتاح.`, `The phase enters at the common terminal ${ltr('C')} of the first switch and leaves for the lamp from the common terminal of the last one.`) }),
            () => Object.assign(mix(T('بين المفتاحين', 'Between the switches'), [T('من المصدر إلى المفتاح', 'From the supply to the switch'), T('من المصباح إلى المحايد', 'From the lamp to the neutral'), T('إلى الأرضي', 'To the earth')]), { h: `<p class="q">${T('أين توجد الأسلاك المراسلة (الصفراء في المخطط)؟', 'Where are the traveller wires (yellow in the diagram)?')}</p>`, why: T('الأسلاك المراسلة تصل بين مفاتيح السلم فقط: سلكان بين كل مفتاحين متجاورين.', 'Travellers only join the staircase switches: two wires between each pair of neighbours.') }),
            () => Object.assign(mix(T('على التوازي', 'In parallel'), [T('على التوالي', 'In series'), T('كل واحد مع مفتاح', 'One with each switch'), T('بين الطور والأرضي', 'Between phase and earth')]), { h: `<p class="q">${T('في التمرين الثاني ثلاثة مصابيح تعمل معًا من ثلاثة أماكن. كيف تُوصَل المصابيح؟', 'In exercise 2, three lamps work together from three places. How are the lamps connected?')}</p>`, why: T('على التوازي حتى يأخذ كل مصباح 220 V كاملة.', 'In parallel, so that each lamp gets the full 220 V.') })
        ])();
    }

    // ===================================================================== دائرة الجرس
    const BELL = {
        b1: { id: 'b1', tap: { L: 112, N: 140 }, P: [['P1', 'push', 182], ['B1', 'bell', 256]], st: [['L P1.1', `من خط الطور ${ltr('L1')} إلى الطرف ${ltr('1')} في الضاغط ${ltr('P1')}.`, `From the phase line ${ltr('L1')} to terminal ${ltr('1')} of push button ${ltr('P1')}.`], ['P1.2 B1.a', `من الطرف ${ltr('2')} في الضاغط إلى الجرس ${ltr('B1')}.`, `From terminal ${ltr('2')} of the push button to bell ${ltr('B1')}.`], ['B1.b N', `من الطرف الثاني للجرس إلى المحايد ${ltr('N')}.`, `From the other side of the bell to the neutral ${ltr('N')}.`]],
            sy: { h: 176, l: [['M130 34V74', 2, 130, 54, 1], ['M135 80H232V60', 2, 184, 80], ['M130 86V138', 2, 130, 112, 1]], s: [['sup', 130, 24], ['jn', 130, 80], ['bell', 232, 52], ['push', 130, 147]] } },
        b3: { id: 'b3', tap: { L: 104, N: 132 }, P: [['P1', 'push', 60], ['P2', 'push', 180], ['P3', 'push', 300], ['B1', 'bell', 236]], st: [['L P1.1 P2.1 P3.1', `من خط الطور ${ltr('L1')} إلى الطرف ${ltr('1')} في كل ضاغط.`, `From the phase line ${ltr('L1')} to terminal ${ltr('1')} of every push button.`], ['P1.2 P2.2 P3.2 B1.a', `من الطرف ${ltr('2')} في كل ضاغط إلى الجرس: الضواغط على التوازي.`, `From terminal ${ltr('2')} of every push button to the bell: the buttons are in parallel.`], ['B1.b N', `من الطرف الثاني للجرس إلى المحايد ${ltr('N')}.`, `From the other side of the bell to the neutral ${ltr('N')}.`]],
            sy: { h: 186, l: [['M180 34V77', 2, 180, 56, 1], ['M198 86H300V62', 2, 246, 86], ['M162 90H70V146', 2, 70, 122, 1], ['M180 103V146', 2, 180, 122, 1], ['M198 96H290V146', 2, 290, 122, 1]], s: [['sup', 180, 24], ['box', 180, 90], ['bell', 300, 54], ['push', 70, 156], ['push', 180, 156], ['push', 290, 156]] } },
        bt: { id: 'bt', tap: { L: 98, N: 124 }, P: [['P1', 'push', 154], ['T1', 'trafo', 236], ['B1', 'bell', 326, { v: 12, w: 6 }]], st: [['L P1.1', `من خط الطور ${ltr('L1')} إلى الطرف ${ltr('1')} في الضاغط ${ltr('P1')}.`, `From the phase line ${ltr('L1')} to terminal ${ltr('1')} of push button ${ltr('P1')}.`], ['P1.2 T1.P1', `من الطرف ${ltr('2')} في الضاغط إلى الملف الابتدائي في المحوّل (220 V).`, `From terminal ${ltr('2')} of the push button to the transformer primary (220 V).`], ['N T1.P2', `من المحايد ${ltr('N')} إلى الطرف الثاني للملف الابتدائي.`, `From the neutral ${ltr('N')} to the other end of the primary.`], ['T1.S1 B1.a', `من الملف الثانوي (12 V) إلى الجرس ${ltr('B1')}.`, `From the secondary (12 V) to bell ${ltr('B1')}.`], ['T1.S2 B1.b', 'من الطرف الثاني للملف الثانوي إلى الطرف الثاني للجرس.', 'From the other end of the secondary to the other side of the bell.']],
            sy: { h: 186, l: [['M150 34V77', 2, 150, 56, 1], ['M168 90H262V74', 2, 214, 90], ['M262 44V38', 2, 262, 200], ['M150 103V146', 2, 150, 124, 1]], s: [['sup', 150, 24], ['box', 150, 90], ['trafo', 262, 58], ['bell', 262, 30], ['push', 150, 156]], t: [[318, 62, '220 V / 12 V']] } },
        bl: { id: 'bl', tap: { L: 96, N: 121 }, P: [['P1', 'push', 151], ['H1', 'lamp', 34, { w: 15 }], ['T1', 'trafo', 227], ['B1', 'bell', 325, { v: 12, w: 6 }]], st: [['L P1.1', `من خط الطور ${ltr('L1')} إلى الطرف ${ltr('1')} في الضاغط ${ltr('P1')}.`, `From the phase line ${ltr('L1')} to terminal ${ltr('1')} of push button ${ltr('P1')}.`], ['P1.2 T1.P1 H1.a', `من الطرف ${ltr('2')} في الضاغط إلى الملف الابتدائي وإلى مصباح البيان ${ltr('H1')}: هما على التوازي.`, `From terminal ${ltr('2')} of the push button to the primary and to the indicator lamp ${ltr('H1')}, in parallel.`], ['N T1.P2 H1.b', `من المحايد ${ltr('N')} إلى الطرف الثاني لكل منهما.`, `From the neutral ${ltr('N')} to the other end of both.`], ['T1.S1 B1.a', `من الملف الثانوي (12 V) إلى الجرس ${ltr('B1')}.`, `From the secondary (12 V) to bell ${ltr('B1')}.`], ['T1.S2 B1.b', 'من الطرف الثاني للملف الثانوي إلى الطرف الثاني للجرس.', 'From the other end of the secondary to the other side of the bell.']],
            sy: { h: 186, l: [['M180 34V77', 2, 180, 56, 1], ['M162 90H70V64', 2, 114, 90], ['M198 90H284V74', 2, 240, 90], ['M284 44V38', 2, 284, 200], ['M180 103V146', 2, 180, 124, 1]], s: [['sup', 180, 24], ['box', 180, 90], ['lamp', 70, 54], ['trafo', 284, 58], ['bell', 284, 30], ['push', 180, 156]], t: [[284, 108, '220 V / 12 V']] } }
    };
    // رنين الجرس: نغمتان متبادلتان، ويطفي أول ما ينرفع الضاغط أو تنترك الصفحة
    const RING = { on: 0, ac: null, stop: null };
    function ring(on, el) {
        if (!on) { if (RING.stop) { RING.stop(); RING.stop = null; } return; }
        if (RING.stop || !RING.on) return;
        try {
            const A = RING.ac = RING.ac || new (window.AudioContext || window.webkitAudioContext)(), g = A.createGain(), m = A.createOscillator(), mg = A.createGain(), o = [1180, 1765, 2650].map((f, i) => { const x = A.createOscillator(), y = A.createGain(); x.type = i ? 'sine' : 'triangle'; x.frequency.value = f; y.gain.value = [0.5, 0.3, 0.14][i]; x.connect(y); y.connect(g); x.start(); return x; });
            if (A.state === 'suspended') A.resume();
            m.type = 'square'; m.frequency.value = 21; mg.gain.value = 0.07; g.gain.value = 0.08; m.connect(mg); mg.connect(g.gain); g.connect(A.destination); m.start();
            RING.stop = () => { const t = A.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16); mg.gain.value = 0; [...o, m].forEach(x => x.stop(t + 0.18)); };
            const w = setInterval(() => { if (!RING.stop || !el || !el.isConnected || document.hidden) { clearInterval(w); ring(0); } }, 250);
        } catch (e) { /* الجهاز ما يسمح بالصوت */ }
    }
    const bellRd = k => (R, s) => { const v = R.off || R.short ? 0 : Math.abs((R.v['B1.a'] || 0) - (R.v['B1.b'] || 0)); return reads([[(v < 0.05 ? '0' : sig(v)) + ' V', T('جهد الجرس', 'Bell voltage')], [amp((R.i.B1 || 0) < 1e-5 ? 0 : R.i.B1), T('تيار الجرس', 'Bell current')], [amp(R.It < 1e-5 ? 0 : R.It), T('تيار المصدر', 'Supply current')]]); };
    const bellSay = k => (R, s, l) => (l.includes('B1') ? (k === 'b1' || k === 'b3' ? T('الجرس يرن ما دام الضاغط مضغوطًا.', 'The bell rings as long as the button is held.') : T('المحوّل يخفض 220 V إلى 12 V، والجرس يرن ما دام الضاغط مضغوطًا.', 'The transformer steps 220 V down to 12 V, and the bell rings as long as the button is held.')) : k === 'b3' ? T('اضغط على أي ضاغط واستمر: كل واحد منها يشغّل الجرس وحده.', 'Press and hold any button: each one rings the bell on its own.') : T('اضغط على الضاغط واستمر بالضغط ليرن الجرس.', 'Press and hold the button to ring the bell.'));
    function trafoCard() {
        const q = S.wst = S.wst || { v1: 220, v2: 12, p: 6, n1: 1100 };
        return card(T('حساب المحوّل', 'Transformer calculation'), `<div class="lt-fs">${field('v1', 'V₁', q.v1, 'V')}${field('v2', 'V₂', q.v2, 'V')}${field('p', T('قدرة الجرس', 'Bell power'), q.p, 'W')}${field('n1', 'N₁', q.n1, T('لفة', 'turns'))}</div><div data-tr></div>`, { cls: 'lab-res' });
    }
    function trafoWire(b) {
        const q = S.wst, box = b.querySelector('[data-tr]');
        if (!box) return;
        const upd = () => { const a = q.v1 / q.v2, i2 = q.p / q.v2, n2 = q.n1 / a; box.innerHTML = steps([[T('نسبة التحويل بين الملفين:', 'The turns ratio between the windings:'), `a = V₁ / V₂ = ${num6(q.v1)} / ${num6(q.v2)} = <b>${sig(a)}</b>`], [T('عدد لفات الملف الثانوي:', 'Number of secondary turns:'), `N₂ = N₁ / a = ${num6(q.n1)} / ${sig(a)} = <b>${sig(n2)}</b>`], [T('تيار الجرس من الملف الثانوي:', 'Bell current from the secondary:'), `I₂ = P / V₂ = ${num6(q.p)} / ${num6(q.v2)} = <b>${amp(i2)}</b>`], [T('تيار الملف الابتدائي (محوّل مثالي):', 'Primary current (ideal transformer):'), `I₁ = I₂ / a = ${sig(i2)} / ${sig(a)} = <b>${amp(i2 / a)}</b>`, a > 1 ? T('الجهد يقل والتيار يزداد بالنسبة نفسها، لأن القدرة لا تتغير.', 'The voltage drops and the current rises by the same ratio, because the power stays the same.') : a < 1 ? T('هذا محوّل رافع: الجهد يزداد والتيار يقل.', 'This is a step-up transformer: the voltage rises and the current drops.') : '']]); };
        bindFields(b, (k, v) => { q[k] = v; upd(); }, (k, v) => v > 0);
        upd();
    }
    const bellTab = k => b => boardPage(b, BELL[k], {
        rd: bellRd(k), say: bellSay(k), quiz: ['bell2', bellQuiz, 'bell2'],
        extra: () => `<div class="card ws-snd"><button class="btn sm ghost" data-snd aria-pressed="${!!RING.on}">${I('bell')}<span></span></button></div>` + (k === 'bt' || k === 'bl' ? trafoCard() : ''),
        wire: b => {
            trafoWire(b);
            const x = b.querySelector('[data-snd]'), show = () => { x.setAttribute('aria-pressed', !!RING.on); x.classList.toggle('on', !!RING.on); x.querySelector('span').textContent = RING.on ? T('صوت الجرس يعمل', 'Bell sound is on') : T('شغّل صوت الجرس', 'Turn the bell sound on'); };
            x.addEventListener('click', () => { RING.on = RING.on ? 0 : 1; if (!RING.on) ring(0); show(); });
            show();
        },
        upd: (b, R) => ring(lev(R.k.B1 || 0) === 2 && !R.off, b),
        idea: k === 'b1' || k === 'b3' ? [T('الضاغط يصل الدائرة ما دام مضغوطًا، وعندما نرفع اليد يعيده النابض فتنقطع الدائرة. وإذا أردنا تشغيل الجرس من أماكن كثيرة نوصل الضواغط على التوازي.', 'A push button closes the circuit only while it is held; when released, its spring opens it again. To ring the bell from several places, connect the buttons in parallel.'), T('يعمل ما دام مضغوطًا', 'On only while held')] : [T('المحوّل يخفض الجهد من 220 V إلى 12 V، فيعمل الجرس بجهد منخفض وآمن. ومصباح البيان مصنوع على 220 V، لذلك يوصل على التوازي مع الملف الابتدائي لا مع الثانوي.', 'The transformer steps 220 V down to 12 V, so the bell runs on a low, safe voltage. The indicator lamp is made for 220 V, so it goes in parallel with the primary, not the secondary.'), ltr('V₁ / V₂ = N₁ / N₂ = I₂ / I₁')]
    });
    function bellQuiz() {
        const v2 = pick([6, 8, 12, 24]), a = 220 / v2, n1 = pick([550, 1100, 2200]), p = pick([3, 6, 12]);
        return pick([
            () => Object.assign(mix(T('على التوازي', 'In parallel'), [T('على التوالي', 'In series'), T('مع المحايد', 'On the neutral'), T('مع الأرضي', 'With the earth')]), { h: `<p class="q">${T('نريد أن يرن الجرس من ثلاثة أبواب. كيف نوصل الضواغط الثلاثة؟', 'We want the bell to ring from three doors. How do we connect the three push buttons?')}</p>`, why: T('على التوازي يكفي ضغط واحد منها. أما على التوالي فلا يرن الجرس إلا إذا ضُغطت كلها معًا.', 'In parallel, pressing any one is enough. In series the bell would ring only if all of them were pressed together.') }),
            () => Object.assign(mix(T('يعود وتنقطع الدائرة', 'It springs back and the circuit opens'), [T('يبقى مغلقًا', 'It stays closed'), T('يحترق الجرس', 'The bell burns out'), T('يفصل القاطع', 'The breaker trips')]), { h: `<p class="q">${T('ماذا يحدث عندما نرفع اليد عن الضاغط؟', 'What happens when we release the push button?')}</p>`, why: T('في الضاغط نابض يعيده إلى وضعه، أما المفتاح العادي فيبقى على وضعه.', 'A push button has a spring that returns it, while an ordinary switch stays where it is put.') }),
            () => Object.assign(mix(T('مع الملف الثانوي', 'With the secondary'), [T('مع الملف الابتدائي', 'With the primary'), T('بين الطور والمحايد', 'Between phase and neutral'), T('على التوالي مع الضاغط', 'In series with the push button')]), { h: `<p class="q">${T('جرس مكتوب عليه 12 V ومحوّل 220 V / 12 V. أين نوصل الجرس؟', 'A bell is marked 12 V and the transformer is 220 V / 12 V. Where do we connect the bell?')}</p>`, why: T('الملف الثانوي يعطي 12 V. ولو وصلناه على 220 V لاحترق.', 'The secondary gives 12 V. On 220 V the bell would burn out.') }),
            () => Object.assign(mix(T('على التوازي مع الملف الابتدائي', 'In parallel with the primary'), [T('على التوازي مع الملف الثانوي', 'In parallel with the secondary'), T('على التوالي مع الجرس', 'In series with the bell'), T('على التوالي مع الملف الابتدائي', 'In series with the primary')]), { h: `<p class="q">${T('مصباح البيان في التمرين السادس يعمل على 220 V. كيف يوصل؟', 'The indicator lamp in exercise 6 runs on 220 V. How is it connected?')}</p>`, why: T('الملف الابتدائي عليه 220 V، فيأخذ المصباح جهده الكامل ويضيء كلما رن الجرس.', 'The primary carries 220 V, so the lamp gets its full voltage and lights whenever the bell rings.') }),
            () => { const f = x => sig(x, 3); return Object.assign(mix(f(n1 / a), [f(n1 * a), f(n1 / a / 2), f(n1 / a * 2), f(n1 - 220)]), { h: `<p class="q">${T(`محوّل 220 V / ${v2} V وعدد لفات ملفه الابتدائي ${n1} لفة. كم لفة في الملف الثانوي؟`, `A 220 V / ${v2} V transformer has ${n1} primary turns. How many turns are on the secondary?`)}</p>`, why: eq(`N₂ = N₁ × V₂ / V₁ = ${n1} × ${v2} / 220 = <b>${f(n1 / a)}</b>`) }); },
            () => { const f = x => sig(x, 3) + ' A'; return Object.assign(mix(f(p / v2), [f(p / 220), f(p * v2), f(v2 / p), f(p / v2 * 10)]), { h: `<p class="q">${T(`جرس قدرته ${p} W يعمل على ${v2} V من محوّل. ما تيار الجرس؟`, `A ${p} W bell runs on ${v2} V from a transformer. What is the bell current?`)}</p>`, why: eq(`I₂ = P / V₂ = ${p} / ${v2} = <b>${f(p / v2)}</b>`) }); },
            () => Object.assign(mix(T('خفض الجهد', 'Steps the voltage down'), [T('رفع الجهد', 'Steps the voltage up'), T('تحويل المتناوب إلى مستمر', 'Turns AC into DC'), T('قطع التيار عند القصر', 'Breaks the current in a short circuit')]), { h: `<p class="q">${T('ما وظيفة المحوّل 220 V / 12 V في دائرة الجرس؟', 'What does the 220 V / 12 V transformer do in the bell circuit?')}</p>`, why: T('الجرس في التمرينين الخامس والسادس يعمل على 12 V.', 'The bell in exercises 5 and 6 runs on 12 V.') })
        ])();
    }

    // ===================================================================== مصباح الفلورسنت: قطعه على اللوح
    const HEAT = p => p === 'heat', LIT = p => p === 'arc' || p === 'kick';
    function tubeG(p) {   // الأنبوب بين قاعدتين، والفتيلتان بطرفيه
        const hold = x => `<rect x="${x - 24}" y="60" width="48" height="84" rx="7" fill="#2a1a08" opacity=".4"/><rect x="${x - 24}" y="57" width="48" height="84" rx="7" fill="url(#wsPl)" stroke="#94a3b8" stroke-width=".8"/><path d="M${x - 13} 104V141M${x + 13} 104V141" stroke="#94a3b8" stroke-width="2"/>`;
        const fil = x => `<path d="M${x - 9} 78l3 -5l3 10l3 -10l3 10l3 -10l3 5" fill="none" stroke="${HEAT(p) ? '#fff3d6' : '#64748b'}" stroke-width="${HEAT(p) ? 2 : 1.3}" stroke-linejoin="round"/>`;
        return (LIT(p) ? `<ellipse cx="180" cy="78" rx="172" ry="44" fill="url(#wsHb)"/>` : '') + hold(35) + hold(325) + `<rect x="52" y="63" width="256" height="30" rx="8" fill="url(#${LIT(p) ? 'wsTo' : 'wsTb'})" stroke="#94a3b8" stroke-width=".8"/>` + [[56, 1], [304, -1]].map(([x, d]) => `<rect x="${d > 0 ? 48 : 298}" y="62" width="14" height="32" rx="3" fill="url(#wsMt)"/>`).join('') +
            (HEAT(p) ? [78, 282].map(x => `<ellipse cx="${x}" cy="78" rx="30" ry="17" fill="url(#wsHr)"/>`).join('') : '') + fil(74) + fil(286) + txt(180, 82, 'T1 · 20 W', 'ws-pt') + [['A1', 22], ['A2', 48], ['B1', 312], ['B2', 338]].map(([t, x]) => txt(x, 137, t, 'ws-tt2')).join('');
    }
    const chokeG = (x, p) => `<rect x="${x - 33}" y="106" width="66" height="35" rx="4" fill="#2a1a08" opacity=".4"/><rect x="${x - 33}" y="103" width="66" height="35" rx="4" fill="url(#wsMh)" stroke="#475569" stroke-width=".8"/><path d="M${x - 24} 103V138M${x + 24} 103V138" stroke="#475569" stroke-opacity=".5"/><path d="M${x - 17} 121a4.250 4.250 0 0 1 8.500 0a4.250 4.250 0 0 1 8.500 0a4.250 4.250 0 0 1 8.500 0a4.250 4.250 0 0 1 8.500 0" fill="none" stroke="${p && p !== 'off' ? '#b91c1c' : '#1f2937'}" stroke-width="2.200"/>` + wtx(x, TY + 4, 'CH', 'nm');
    const starterG = (x, p) => `<rect x="${x - 14}" y="100" width="28" height="41" rx="5" fill="#2a1a08" opacity=".4"/><rect x="${x - 14}" y="97" width="28" height="41" rx="5" fill="url(#wsPl)" stroke="#94a3b8" stroke-width=".8"/><rect x="${x - 9}" y="103" width="18" height="18" rx="4" fill="${p === 'glow' ? '#fb923c' : '#1f2937'}"/>` + (p === 'glow' ? `<ellipse cx="${x}" cy="112" rx="21" ry="17" fill="url(#wsHr)"/>` : '') + `<path d="M${x - 4} 119V107M${x + 4} 119V${HEAT(p) ? '113L' + (x - 3) + ' 108' : '107'}" fill="none" stroke="#e2e8f0" stroke-width="1.600" stroke-linecap="round"/>` + txt(x, 133, 'ST', 'ws-pt');
    const TUBEMSG = () => ({
        glow: T('البادئ يتوهج، وشريحته المعدنية تسخن.', 'The starter glows and its metal strip heats up.'), heat: T('أغلق البادئ، والتيار يسخّن الفتيلتين في طرفي الأنبوب.', 'The starter has closed, and the current heats the filaments at both ends of the tube.'),
        kick: T('فتح البادئ، فأعطى الملف الخانق دفعة جهد عالية.', 'The starter opened, and the choke gave a high-voltage kick.')
    });
    const FLUO = {
        f1: { id: 'f1', tap: { L: 100, N: 126 }, ch: 96, P: [['T1', 'tube', 180], ['CH', 'choke', 174], ['ST', 'starter', 250], ['S1', 'sw1', 97]], st: [['L S1.L', ...TX.L('S1')], ['S1.1 CH.a', `من الطرف ${ltr('1')} في المفتاح إلى الملف الخانق ${ltr('CH')}.`, `From terminal ${ltr('1')} of the switch to the choke ${ltr('CH')}.`], ['CH.b T1.a1', `من الملف الخانق إلى الطرف الأول للفتيلة الأولى ${ltr('T1-A1')}.`, `From the choke to the first pin of the first filament ${ltr('T1-A1')}.`], ['T1.a2 ST.a', `من الطرف الثاني للفتيلة الأولى ${ltr('T1-A2')} إلى البادئ ${ltr('ST')}.`, `From the second pin of the first filament ${ltr('T1-A2')} to the starter ${ltr('ST')}.`], ['ST.b T1.b1', `من البادئ إلى الفتيلة الثانية ${ltr('T1-B1')}.`, `From the starter to the second filament ${ltr('T1-B1')}.`], ['T1.b2 N', `من الطرف الأخير ${ltr('T1-B2')} إلى المحايد ${ltr('N')}.`, `From the last pin ${ltr('T1-B2')} to the neutral ${ltr('N')}.`]],
            sy: { h: 176, l: [['M130 34V74', 2, 130, 54, 1], ['M135 80H244V63', 2, 184, 80], ['M130 86V138', 2, 130, 112, 1]], s: [['sup', 130, 24], ['jn', 130, 80], ['fix', 244, 54, '20 W'], ['sw1', 130, 146]] } },
        f2: { id: 'f2', tap: { L: 183, N: 206, E: 229 }, P: [['S1', 'sw2', 164], ['T1', 'fix', 92, { w: 40, len: 78 }], ['T2', 'fix', 294, { w: 20, len: 57 }]], st: [['L S1.L', ...TX.L('S1')], ['S1.1 T1.L', `من الطرف ${ltr('1')} في المفتاح إلى المصباح الأول ${ltr('T1')} (40 W).`, `From terminal ${ltr('1')} of the switch to the first lamp ${ltr('T1')} (40 W).`], ['S1.2 T2.L', `من الطرف ${ltr('2')} في المفتاح إلى المصباح الثاني ${ltr('T2')} (20 W).`, `From terminal ${ltr('2')} of the switch to the second lamp ${ltr('T2')} (20 W).`], ['N T1.N T2.N', `من المحايد ${ltr('N')} إلى المصباحين.`, `From the neutral ${ltr('N')} to both lamps.`], ['E T1.E T2.E', `من خط الحماية ${ltr('PE')} إلى جسم كل مصباح لأنه معدني.`, `From the protective line ${ltr('PE')} to the body of each lamp, because it is metal.`]],
            sy: { h: 186, l: [['M180 34V77', 3, 180, 56, 1], ['M162 90H66V63', 3, 114, 90], ['M198 90H294V63', 3, 246, 90], ['M180 103V148', 3, 180, 126, 1]], s: [['sup', 180, 24], ['box', 180, 90], ['fix', 66, 54, '40 W'], ['fix', 294, 54, '20 W'], ['sw2', 180, 156]] } }
    };
    const FID = () => [T('الأنبوب لا يشتغل بـ 220 V وحدها: يحتاج إلى تسخين طرفيه ودفعة جهد عالية ليبدأ، ثم إلى ملف يحدد تياره. البادئ والملف الخانق يقومان بهذا كله.', 'A tube will not start on 220 V alone: its ends must be heated and it needs a high-voltage kick, and then a coil to limit its current. The starter and the choke do all of this.'), T('الخانق على التوالي، والبادئ على التوازي', 'Choke in series, starter in parallel')];
    const fluRd = k => (R, s, ui) => (k === 'f1' ? reads([[ui.tube === 'arc' ? TUBE[20].v + ' V' : ui.tube === 'heat' ? '0 V' : ui.tube === 'glow' ? VS + ' V' : '0 V', T('الجهد على البادئ', 'Voltage on the starter')], [ui.tube === 'arc' ? amp(TUBE[20].i) : ui.tube === 'heat' ? amp(R.It) : '0 A', T('تيار المصدر', 'Supply current')], [ui.tube === 'arc' ? '20 W' : '0 W', T('قدرة الأنبوب', 'Tube power')]]) :
        reads([[amp(R.It), T('تيار المصدر', 'Supply current')], [['T1', 'T2'].filter(t => ui.lit[t] === 'arc').length, T('مصابيح مضيئة', 'Lamps on')]]));
    const fluTab = k => b => boardPage(b, FLUO[k], {
        rd: fluRd(k), quiz: ['fluor', fluQuiz, 'fluor'], idea: k === 'f1' ? FID() : [T('كل مصباح جاهز من الداخل بملفه الخانق وبادئه، فلا يخرج منه إلا ثلاثة أسلاك: الطور الراجع من المفتاح، والمحايد، والأرضي. والأرضي ضروري لأن جسم المصباح معدني.', 'Each lamp is already wired inside with its own choke and starter, so only three wires come out: the switched phase, the neutral and the earth. The earth is essential because the body is metal.'), T('جسم معدني = سلك أرضي', 'Metal body = earth wire')],
        say: (R, s, l) => (k === 'f1' ? (l.length ? T(`الأنبوب مضيء: جهده نحو 57 V، والبادئ مفتوح ولا يعمل، والملف الخانق يحدد التيار.`, `The tube is on: it carries about 57 V, the starter is open and idle, and the choke limits the current.`) : T('الأنبوب مطفأ: أغلق المفتاح وراقب البادئ ثم الفتيلتين.', 'The tube is off: close the switch and watch the starter, then the filaments.')) : '')
    });

    // ===== طريقة العمل: خمس مراحل على مخطط الدائرة =====
    const PH = ['off', 'glow', 'heat', 'kick', 'arc'];
    const STG = () => [
        [T('مطفأ', 'Off'), T('المفتاح مفتوح: لا تيار ولا جهد على الأنبوب.', 'The switch is open: no current, and no voltage on the tube.'), '0 V', '0 A'],
        [T('توهج البادئ', 'Starter glows'), T('أُغلق المفتاح فوصل جهد المصدر كله إلى البادئ، لأن الأنبوب لم يوصل بعد. يتوهج الغاز داخل البادئ وتسخن شريحته المعدنية.', 'The switch closes and the full supply voltage appears on the starter, because the tube does not conduct yet. The gas in the starter glows and its metal strip heats up.'), '220 V', '≈ 0.02 A'],
        [T('تسخين الفتيلتين', 'Filaments heat'), T('انثنت الشريحة ولامست القطب الثاني، فأغلق البادئ. يمر التيار في الملف الخانق والفتيلتين معًا، فتسخنان وتطلقان إلكترونات.', 'The strip bends until it touches the other electrode, so the starter closes. The current runs through the choke and both filaments, which heat up and release electrons.'), '0 V', '≈ 0.5 A'],
        [T('دفعة الجهد', 'Voltage kick'), T('توقف التوهج لأن البادئ مغلق، فبردت الشريحة وابتعدت. انقطع التيار فجأة، فولّد الملف الخانق جهدًا عاليًا جدًا بين طرفي الأنبوب.', 'The glow stopped because the starter was closed, so the strip cooled and sprang back. The current was cut suddenly, and the choke produced a very high voltage across the tube.'), '≈ 800 V', '0 A'],
        [T('الإضاءة', 'Tube lights'), T('تأيّن الغاز ومر التيار داخل الأنبوب. ينزل جهده إلى نحو 57 V، وهذا لا يكفي لتوهج البادئ فيبقى مفتوحًا. والملف الخانق يمنع التيار من الارتفاع.', 'The gas ionises and the current flows inside the tube. Its voltage drops to about 57 V, too low to make the starter glow, so it stays open. The choke keeps the current from rising.'), '≈ 57 V', '0.37 A']
    ];
    // o: ph المرحلة، bad القطعة العاطلة (ch, st, fa, tb)، dark طرفا الأنبوب أسودان، fl رجفة، cut قطع بالقطعة، boom احتراق
    function fluSVG(o) {
        const p = o.ph, on = p !== 'off', loop = p === 'heat' || o.stuck, arc = LIT(p), cur = loop || p === 'arc', bad = k => (o.bad === k ? ' bad' : '');
        let s = svgOpen(360, 206, T('دائرة مصباح الفلورسنت', 'Fluorescent lamp circuit'), 'ws-fl') + wsDefs() + '<g transform="translate(0 -62)">';
        const w = (d, k) => `<path class="w${k ? ' on' : ''}" d="${d}"/>`;
        s += w('M194 236H44V212', on) + w('M44 184V168', on) + w('M44 112V104H92', on) + w('M92 124V176H186', on) + w('M230 176H324V124', on) + w('M324 104H350V236H222', on);
        // المفتاح والملف الخانق
        s += `<g class="pm-x${bad('sw')}"><path class="w${on ? ' on' : ''}" d="M44 212L${on ? 44 : 60} 186"/><circle class="jn" cx="44" cy="212" r="3"/><circle class="jn" cx="44" cy="184" r="3"/></g>` + txt(74, 203, T('المفتاح', 'Switch'), 'lb sm');
        s += `<g class="ws-ch${bad('ch')}"><path class="w${on ? ' on' : ''}" d="M44 168${'a7 7 0 0 0 0 -14'.repeat(4)}"/><path class="w" d="M57 166V114M62 166V114" stroke-width="2"/></g>` + (o.cut === 'ch' ? '<path class="ws-x" d="M35 132l18 18M53 132l-18 18"/>' : '');
        s += `<text class="lb sm" x="18" y="140" text-anchor="middle" transform="rotate(-90 18 140)">${T('الملف الخانق', 'Choke')}</text>`;
        // الأنبوب
        if (arc || o.fl) s += `<ellipse class="${o.fl ? 'ws-fk' : ''}" cx="208" cy="114" rx="132" ry="48" fill="url(#wsHb)"/>`;
        s += `<g class="ws-tb${bad('tb')}"><rect x="102" y="92" width="212" height="44" rx="12" fill="url(#wsTb)"/>${arc || o.fl ? `<rect class="${o.fl ? 'ws-fk' : ''}" x="102" y="92" width="212" height="44" rx="12" fill="url(#wsTo)"/>` : ''}${o.dark ? '<rect x="104" y="93" width="34" height="42" rx="10" fill="#1f2937" opacity=".55"/><rect x="278" y="93" width="34" height="42" rx="10" fill="#1f2937" opacity=".55"/>' : ''}<rect class="ol" x="102" y="92" width="212" height="44" rx="12"/><rect x="94" y="91" width="16" height="46" rx="4" fill="url(#wsMt)"/><rect x="306" y="91" width="16" height="46" rx="4" fill="url(#wsMt)"/></g>`;
        const hot = loop || o.warm;
        [[116, 1], [300, -1]].forEach(([x, d], i) => {
            const cut = o.cut === 'fa' && !i;
            s += (hot ? `<ellipse cx="${x + 10 * d}" cy="114" rx="30" ry="22" fill="url(#wsHr)"/>` : '') + `<path class="ws-fi${hot ? ' hot' : ''}" d="M${x - 8 * d} 104H${x}l${6 * d} 3l${-6 * d} 3l${6 * d} 3${cut ? 'M' + (x + 6 * d) + ' 117' : ''}l${-6 * d} ${cut ? 1 : 3}l${6 * d} 3l${-6 * d} 3H${x - 8 * d}"/>`;
        });
        if (o.cut === 'fa') s += '<path class="ws-x" d="M108 104l20 20M128 104l-20 20"/>';
        if (p === 'kick') s += '<path class="ws-zp" d="M126 114l22 -12l10 20l26 -24l12 26l24 -20l10 18l26 -22l14 16"/>' + txt(208, 82, '600 – 1000 V', 'rd');
        else if (p === 'arc') s += txt(208, 82, '≈ 57 V', 'rd'); else s += txt(208, 82, T('الأنبوب', 'Tube'), 'lb sm');
        // البادئ: قطبان، والمتحرك شريحة تنثني بالحرارة
        const cl = p === 'heat' || o.stuck, gl = p === 'glow' || o.blink;
        s += `<g class="ws-sr${bad('st')}">${gl ? `<circle class="${o.blink ? 'ws-fk' : ''}" cx="208" cy="176" r="32" fill="url(#wsHr)"/>` : ''}<circle class="bd" cx="208" cy="176" r="22"/>${gl ? `<circle class="${o.blink ? 'ws-fk' : ''}" cx="208" cy="176" r="21" fill="#fb923c" opacity=".55"/>` : ''}<path class="ct" d="M186 176H200V164"/><path class="ct mv" d="M230 176H216${cl ? 'Q216 166 201 165' : 'Q216 168 214 162'}"/></g>` + (o.cut === 'st' ? '<path class="ws-x" d="M198 166l20 20M218 166l-20 20"/>' : '') + txt(208, 214, T('البادئ', 'Starter'), 'lb sm');
        if (p === 'glow') s += txt(262, 168, '220 V', 'rd');
        // المصدر
        s += '<circle class="ws-ac" cx="208" cy="236" r="14"/><path class="ws-sn" d="M200 236q4 -8 8 0t8 0"/>' + txt(208, 263, '220 V · 50 Hz', 'lb sm') + txt(182, 230, 'L1', 'lb sm') + txt(234, 230, 'N', 'lb sm');
        if (o.boom) s += '<path d="M208 92l9 14l18 -8l-6 17l19 5l-19 7l7 17l-18 -7l-8 17l-9 -16l-17 8l5 -18l-20 -4l18 -8l-7 -17l18 7z" fill="#fde047" stroke="#f97316" stroke-width="2"/>';
        if (cur && !o.dead) s += flow('wsfa', 'M194 236H44V104H92', loop ? 0.5 : 0.37) + flow('wsfb', loop ? 'M92 104H116V124H92V176H324V124H300V104H324' : 'M92 104H116V114H300V104H324', loop ? 0.5 : 0.37) + flow('wsfc', 'M324 104H350V236H222', loop ? 0.5 : 0.37);
        return s + '</g></svg>';
    }
    function howTab(b) {
        const q = S.wsh = S.wsh || { i: 0, z: {} };
        b.innerHTML = `<div class="card lab-bench"><div class="ws-hw" data-bd></div><div class="ws-hs"><button class="btn sm" data-go>${IC.play}<span>${T('شغّل المصباح', 'Switch the lamp on')}</span></button>${segBtns('mini', PH.map((_, i) => [i, i + 1]), q.i, true)}</div><div class="ws-ht" data-ms role="status"></div><div data-rd></div></div>` +
            card(T('مقاسات الأنابيب', 'Tube sizes'), `<table class="lab-tbl"><tr><th>${T('الشكل', 'Shape')}</th><th>${T('القدرة', 'Power')}</th><th>${T('الطول', 'Length')}</th><th>${T('بالقدم', 'In feet')}</th></tr>${[['10 W', '30 cm', '1 ft'], ['20 W', '60 cm', '2 ft'], ['40 W', '120 cm', '4 ft']].map(r => [T('مستقيم', 'Straight')].concat(r)).concat([[T('حرف U', 'U-shaped'), '—', '120 cm', '4 ft'], [T('دائري', 'Circular'), '32 W', '—', '—']]).map(r => `<tr>${r.map((x, i) => `<td>${i ? ltr(x) : x}</td>`).join('')}</tr>`).join('')}</table>`, { side: 1 }) +
            card(TEST(), '<div data-quiz></div>', { pic: 'fluor' }) + idea(...FID());
        const bd = b.querySelector('[data-bd]'), go = b.querySelector('[data-go]');
        let t = 0;
        const upd = () => { const s = STG()[q.i]; bd.innerHTML = fluSVG({ ph: PH[q.i] }); b.querySelector('[data-ms]').innerHTML = `<b>${q.i + 1}. ${s[0]}</b><p>${s[1]}</p>`; b.querySelector('[data-rd]').innerHTML = reads([[s[2], T('الجهد على البادئ', 'Voltage on the starter')], [s[3], T('التيار', 'Current')]]); b.querySelectorAll('.ws-hs .seg button').forEach(x => x.classList.toggle('on', +x.getAttribute('data-v') === q.i)); startFlow(); };
        const run = i => { q.i = i; upd(); if (i < 4) t = setTimeout(() => { if (bd.isConnected) run(i + 1); }, [500, 2600, 2800, 900][i]); };
        go.addEventListener('click', () => { clearTimeout(t); if (motionOn()) run(0); else { q.i = 4; upd(); } });
        bindSeg(b.querySelector('.ws-hs .seg'), v => { clearTimeout(t); q.i = +v; upd(); });
        quizBox(b.querySelector('[data-quiz]'), q.z, fluQuiz);
        upd();
    }

    // ===== الأعطال: نختار العطل ونشوف شكل المصباح =====
    const FLT = () => [
        ['st1', T('البادئ ملتصق', 'Starter stuck'), { ph: 'heat', stuck: 1, bad: 'st' }, T('طرفا الأنبوب يحمرّان ووسطه لا يضيء.', 'Both ends of the tube glow, but the middle never lights.'), T('تلامسا البادئ ملتصقان، فلا تحدث دفعة الجهد.', 'The starter contacts are welded together, so there is no voltage kick.'), T('بدّل البادئ بسرعة حتى لا تتلف الفتيلتان.', 'Replace the starter soon, before the filaments burn out.')],
        ['st0', T('البادئ لا يغلق', 'Starter dead'), { ph: 'glow', bad: 'st', cut: 'st', dead: 1, nog: 1 }, T('لا يحدث أي شيء عند غلق المفتاح.', 'Nothing at all happens when the switch is closed.'), T('البادئ تالف أو غير مثبت في مكانه.', 'The starter is faulty or not seated properly.'), T('ثبّت البادئ بربع دورة، أو بدّله.', 'Seat the starter with a quarter turn, or replace it.')],
        ['fil', T('فتيلة مقطوعة', 'Broken filament'), { ph: 'off', sw: 1, bad: 'fa', cut: 'fa' }, T('لا يحدث أي شيء حتى مع بادئ جديد.', 'Nothing happens, even with a new starter.'), T('انقطعت إحدى الفتيلتين، فلا يكتمل مسار التيار.', 'One filament is broken, so the current has no complete path.'), T('بدّل الأنبوب.', 'Replace the tube.')],
        ['old', T('أنبوب قديم', 'Worn-out tube'), { ph: 'off', sw: 1, fl: 1, blink: 1, dark: 1, bad: 'tb' }, T('يرتجف ويحاول الإضاءة مرات كثيرة، وطرفاه أسودان.', 'It flickers and keeps trying to start, and its ends are black.'), T('استُهلكت مادة الفتيلتين، فيرتفع جهد الأنبوب ويعود البادئ إلى العمل.', 'The filament coating is used up, so the tube voltage rises and the starter keeps working.'), T('بدّل الأنبوب، والأفضل أن تبدّل البادئ معه.', 'Replace the tube, and preferably the starter with it.')],
        ['ch0', T('الخانق مقطوع', 'Choke open'), { ph: 'off', sw: 1, bad: 'ch', cut: 'ch' }, T('لا يحدث أي شيء مع أنبوب وبادئ سليمين.', 'Nothing happens with a good tube and a good starter.'), T('انقطع سلك الملف الخانق، وهو على التوالي مع الأنبوب.', 'The choke winding is broken, and it is in series with the tube.'), T('افصل القاطع ثم بدّل الملف الخانق.', 'Switch the breaker off, then replace the choke.')],
        ['ch1', T('الخانق مقصور', 'Choke shorted'), { ph: 'kick', nokick: 1, boom: 1, bad: 'ch' }, T('يومض الأنبوب بشدة ثم يحترق.', 'The tube flashes brightly, then burns out.'), T('لم يبق ما يحدد التيار، فارتفع كثيرًا.', 'Nothing is left to limit the current, so it shoots up.'), T('بدّل الملف الخانق أولًا، ثم الأنبوب.', 'Replace the choke first, then the tube.')]
    ];
    function faultTab(b) {
        const q = S.wsf = S.wsf || { f: 'st1', z: {} };
        b.innerHTML = `<div class="card lab-bench"><div class="ws-hw" data-bd></div>${preChips(FLT().map(f => [f[0], f[1]]), q.f)}<div data-tx></div></div>` + card(TEST(), '<div data-quiz></div>', { pic: 'fluor', side: 1 }) +
            idea(T('ابدأ دائمًا بفصل القاطع. جرّب الأرخص والأسهل أولًا: البادئ، ثم الأنبوب، ثم الملف الخانق.', 'Always start by switching the breaker off. Try the cheapest and easiest part first: the starter, then the tube, then the choke.'), T('البادئ ثم الأنبوب ثم الخانق', 'Starter, then tube, then choke'));
        const upd = () => {
            const f = FLT().find(x => x[0] === q.f), o = f[2], u = { ...o, ph: o.nog || o.sw ? 'glow' : o.ph };
            let s = fluSVG(o.nog || o.sw ? { ...u, ph: 'idle' } : o.nokick ? { ...o, ph: 'arc', dead: 1 } : o);
            if (o.nokick) s = s.replace('≈ 57 V', '');
            b.querySelector('[data-bd]').innerHTML = s;
            b.querySelector('[data-tx]').innerHTML = `<dl class="ws-dl"><dt>${T('ما نراه', 'What we see')}</dt><dd>${f[3]}</dd><dt>${T('السبب', 'Cause')}</dt><dd>${f[4]}</dd><dt>${T('الإصلاح', 'Fix')}</dt><dd>${f[5]}</dd></dl>`;
            mark(b, x => x === q.f); startFlow();
        };
        bindPre(b, id => { q.f = id; upd(); });
        quizBox(b.querySelector('[data-quiz]'), q.z, () => (rnd(3) ? faultQuiz() : fluQuiz()));
        upd();
    }
    function faultQuiz() {
        const F = FLT(), i = rnd(F.length), f = F[i], same = { st0: ['fil', 'ch0'], fil: ['st0', 'ch0'], ch0: ['fil', 'st0'] }[f[0]] || [];
        return Object.assign(mix(f[1], F.filter(x => x[0] !== f[0] && !same.includes(x[0])).sort(() => Math.random() - 0.5).map(x => x[1])), { h: `<p class="q">${T(`مصباح فلورسنت: ${f[3]} ما العطل المحتمل؟`, `A fluorescent lamp: ${f[3]} What is the likely fault?`)}</p>`, why: f[4] + ' ' + f[5] });
    }
    function fluQuiz() {
        return pick([
            () => { const [w, l] = pick([['10 W', 30], ['20 W', 60], ['40 W', 120]]); return rnd(2) ? Object.assign(mix(l + ' cm', ['30 cm', '60 cm', '90 cm', '120 cm'].filter(x => x !== l + ' cm')), { h: `<p class="q">${T(`ما طول أنبوب الفلورسنت الذي قدرته ${w}؟`, `How long is a ${w} fluorescent tube?`)}</p>`, why: T('من جدول المحاضرة: 10 W طوله 30 cm، و 20 W طوله 60 cm، و 40 W طوله 120 cm.', 'From the lecture table: 10 W is 30 cm, 20 W is 60 cm and 40 W is 120 cm.') }) : Object.assign(mix(w, ['10 W', '20 W', '40 W', '60 W'].filter(x => x !== w)), { h: `<p class="q">${T(`أنبوب فلورسنت طوله ${l} cm. ما قدرته؟`, `A fluorescent tube is ${l} cm long. What is its power?`)}</p>`, why: T('من جدول المحاضرة: 30 cm لـ 10 W، و 60 cm لـ 20 W، و 120 cm لـ 40 W.', 'From the lecture table: 30 cm for 10 W, 60 cm for 20 W and 120 cm for 40 W.') }); },
            () => Object.assign(mix(T('على التوالي', 'In series'), [T('على التوازي', 'In parallel'), T('بين الطور والأرضي', 'Between phase and earth'), T('مع البادئ على التوازي', 'In parallel with the starter')]), { h: `<p class="q">${T('كيف يوصل الملف الخانق مع أنبوب الفلورسنت؟', 'How is the choke connected with the fluorescent tube?')}</p>`, why: T('على التوالي، لأن وظيفته تحديد تيار الأنبوب وتوليد دفعة الجهد.', 'In series, because its job is to limit the tube current and produce the voltage kick.') }),
            () => Object.assign(mix(T('على التوازي بين طرفي الأنبوب', 'In parallel, across the tube ends'), [T('على التوالي مع المفتاح', 'In series with the switch'), T('على التوازي مع الخانق', 'In parallel with the choke'), T('بين المحايد والأرضي', 'Between neutral and earth')]), { h: `<p class="q">${T('كيف يوصل البادئ؟', 'How is the starter connected?')}</p>`, why: T('البادئ بين الفتيلتين، فيمر تيار البداية فيهما، وبعد الإضاءة يبقى مفتوحًا.', 'The starter sits between the two filaments so that the starting current heats them; once the tube is lit it stays open.') }),
            () => Object.assign(mix(T('يحدد تيار الأنبوب', 'It limits the tube current'), [T('يخزن الشحنة', 'It stores charge'), T('يحول التيار إلى مستمر', 'It turns the current into DC'), T('يحمي من الصعق', 'It protects from shock')]), { h: `<p class="q">${T('بعد أن يضيء الأنبوب، ما عمل الملف الخانق؟', 'Once the tube is lit, what does the choke do?')}</p>`, why: T('الغاز المتأين مقاومته قليلة جدًا، ولولا الخانق لارتفع التيار واحترق الأنبوب.', 'Ionised gas has a very low resistance. Without the choke the current would rise until the tube burns out.') }),
            () => Object.assign(mix(T('مفتوح ولا يمر فيه تيار', 'Open, with no current through it'), [T('مغلق ويمر فيه التيار كله', 'Closed, carrying all the current'), T('يتوهج باستمرار', 'Glowing all the time'), T('يرفع الجهد باستمرار', 'Raising the voltage all the time')]), { h: `<p class="q">${T('ما حالة البادئ والأنبوب مضيء؟', 'What state is the starter in while the tube is on?')}</p>`, why: T('جهد الأنبوب المضيء نحو 57 V فقط، ولا يكفي ليتوهج البادئ. يمكن حتى رفعه والمصباح يبقى مضيئًا.', 'A lit tube carries only about 57 V, too little to make the starter glow. You could even remove it and the lamp would stay on.') }),
            () => Object.assign(mix('3', ['2', '4', '5']), { h: `<p class="q">${T('كم سلكًا يصل إلى مصباح الفلورسنت الجاهز ذي الجسم المعدني؟', 'How many wires go to a ready-made fluorescent lamp with a metal body?')}</p>`, why: T('الطور الراجع من المفتاح، والمحايد، والأرضي لجسم المصباح.', 'The switched phase, the neutral, and the earth for the metal body.') })
        ])();
    }

    // ===================================================================== مقاسات الأسلاك
    // جدول المحاضرة: [المساحة mm²، الحمولة A، عدد الشعيرات، قطر الشعيرة بالإنش]
    // بالملزمة مكتوب 2150 لـ120 و 350 لـ150 (أكبر من اللي بعدها)، والمقصود على الأرجح 215 و 250. وقطر الـ35 مكتوب 0.046 وحسابه يطلع 0.064
    const WT = [[1, 5, 1, 0.044], [1.5, 7, 3, 0.029], [2, 10, 3, 0.036], [3, 15, 7, 0.029], [4, 22, 7, 0.036], [6, 28, 7, 0.044], [10, 35, 7, 0.052], [16, 42, 7, 0.064], [19, 45, 19, 0.044], [25, 65, 19, 0.052], [35, 80, 19, 0.064], [50, 110, 19, 0.072], [70, 140, 19, 0.083], [95, 180, 37, 0.072], [120, 215, 37, 0.083], [150, 250, 37, 0.093], [185, 310, 37, 0.103], [240, 360, 61, 0.093], [300, 435, 61, 0.103]];
    const BRK = [6, 10, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400], RHO = 0.0175;
    const byLoad = i => WT.findIndex(r => r[1] >= i), brkFor = (i, iz) => BRK.find(b => b >= i && b <= iz);
    // المقطع العملي: القاطع ينحصر بين تيار الحمل وحمولة السلك، وهبوط الجهد ما يزيد على 3%
    function sizing(p, v, len) {
        const I = p / v, a = byLoad(I);
        if (a < 0) return { I, a };
        let k = a; const drop = j => 2 * RHO * len * I / WT[j][0];
        while (k < WT.length && !brkFor(I, WT[k][1])) k++;
        const kb = k;
        while (k < WT.length && drop(k) > 0.03 * v) k++;
        return { I, a, kb, k: k < WT.length ? k : -1, br: k < WT.length ? brkFor(I, WT[k][1]) : 0, drop };
    }
    // أماكن الشعيرات: وحدة بالنص وحولها حلقات 6 و 12 و 18 و 24
    function strands(n, r) {
        if (n === 1) return [[0, 0]];
        if (n === 3) return [0, 1, 2].map(i => { const a = -Math.PI / 2 + i * 2 * Math.PI / 3; return [r * 1.155 * Math.cos(a), r * 1.155 * Math.sin(a)]; });
        const L = [[0, 0]];
        for (let k = 1; L.length < n; k++) for (let i = 0; i < 6 * k; i++) { const a = (i / (6 * k)) * 2 * Math.PI + (k % 2 ? 0 : Math.PI / (6 * k)); L.push([2 * k * r * Math.cos(a), 2 * k * r * Math.sin(a)]); }
        return L;
    }
    const rings = n => ({ 1: 1, 3: 2.155, 7: 3, 19: 5, 37: 7, 61: 9 }[n]);   // نصف قطر الحزمة بوحدة نصف قطر الشعيرة
    // السلك من الجنب ومقطعه مكبّر. hot نسبة التيار إلى الحمولة (فوق 1 يحترق عازله)
    function cableSVG(r, c, hot) {
        const [a, , n] = r, R = 9 + 17 * Math.sqrt(a / 300) * 1.25, cu = R * 0.72, k = rings(n), rs = 47 / k, over = hot > 1, col = over ? ['#7f1d1d', '#1c0a0a'] : WC[c], y = 78, base = col[0], id = 'wsJ' + c + (over ? 'x' : '');
        let s = svgOpen(360, 156, T('السلك ومقطعه', 'The wire and its cross-section'), 'ws-cb') + '<defs>' + lin(id, [[0, col[1]], [0.28, base], [0.42, c === 'K' ? '#64748b' : '#ffffff', c === 'K' ? 0.8 : 0.85], [0.55, base], [1, col[1]]]) + lin('wsCu', [[0, '#7c3f12'], [0.3, '#f0a35e'], [0.42, '#ffe2c2'], [0.6, '#d9803a'], [1, '#6b3410']]) + rad('wsCc', [[0, '#ffe7cd'], [0.5, '#e08f4b'], [1, '#8a4a1a']], 0.36, 0.32, 0.8) + '</defs>';
        if (over) s += [40, 78, 116].map((x, i) => `<path class="ws-smk" style="animation-delay:${i * 0.5}s" d="M${x} ${y - R - 4}q-9 -12 0 -22t0 -22"/>`).join('');
        s += `<rect x="6" y="${f1(y - R)}" width="142" height="${f1(2 * R)}" rx="${f1(Math.min(6, R / 2))}" fill="url(#${id})"/>` + (c === 'E' && !over ? `<rect x="6" y="${f1(y - R * 0.28)}" width="142" height="${f1(R * 0.5)}" fill="#fde047" opacity=".9"/>` : '') + `<rect x="148" y="${f1(y - cu)}" width="52" height="${f1(2 * cu)}" fill="url(#wsCu)"/>`;
        const m = n === 1 ? 0 : n === 3 ? 1 : { 7: 2, 19: 4, 37: 6, 61: 8 }[n];
        for (let i = 1; i <= m; i++) { const q = y - cu + 2 * cu * i / (m + 1); s += `<path d="M148 ${f1(q)}L200 ${f1(q - 2)}" stroke="#5b2c0c" stroke-width="1" opacity=".75"/>`; }
        s += `<ellipse cx="200" cy="${y}" rx="${f1(cu * 0.24 + 1)}" ry="${f1(cu)}" fill="url(#wsCc)" stroke="#5b2c0c" stroke-width=".8"/><path class="ws-ld" d="M206 ${f1(y - cu)}L272 ${y - 58}M206 ${f1(y + cu)}L272 ${y + 58}"/>`;
        s += `<circle cx="290" cy="${y}" r="62" fill="${base}" stroke="${col[1]}" stroke-width="2"/>` + (c === 'E' && !over ? `<path d="M290 ${y - 56.5}A56.5 56.5 0 0 1 346.5 ${y}" fill="none" stroke="#fde047" stroke-width="10"/><path d="M290 ${y + 56.5}A56.5 56.5 0 0 1 233.5 ${y}" fill="none" stroke="#fde047" stroke-width="10"/>` : '') + `<circle cx="290" cy="${y}" r="49" fill="#2a1608"/>`;
        s += strands(n, rs).map(([u, v]) => `<circle cx="${f1(290 + u)}" cy="${f1(y + v)}" r="${f1(rs - 0.4)}" fill="url(#wsCc)" stroke="#5b2c0c" stroke-width=".6"/>`).join('');
        return s + '</svg>';
    }
    const WCN = () => [['L', T('الطور', 'Phase')], ['N', T('المحايد', 'Neutral')], ['E', T('الأرضي', 'Earth')], ['Y', T('بين مفاتيح السلم', 'Between stair switches')], ['K', T('الراجع إلى المصباح', 'Switched to the lamp')]];
    const mm2 = a => num6(a) + ' mm²';
    // ===== اختيار السلك حسب الحمل =====
    const LOADS = () => [['a', T('10 مصابيح', '10 lamps'), 600, 25], ['b', T('مدفأة', 'Heater'), 2000, 12], ['c', T('مكيّف', 'Air conditioner'), 2800, 18], ['d', T('سخان ماء', 'Water heater'), 4000, 15], ['e', T('محل كامل', 'A whole shop'), 11000, 30]];
    function pickTab(b) {
        const q = S.wsw = S.wsw || { p: 2800, v: 220, len: 18, z: {} };
        b.innerHTML = '<div class="card lab-bench"><div data-ch></div><div data-rd></div></div>' + card('', `<div class="lt-fs">${field('p', T('قدرة الحمل', 'Load power'), q.p, 'W', { u: 0 })}${field('v', T('الجهد', 'Voltage'), q.v, 'V')}${field('len', T('طول السلك', 'Wire length'), q.len, 'm')}</div>${preChips(LOADS().map(l => [l[0], l[1]]), '')}`, { cls: 'lab-ctl' }) +
            card(SOLVE(), '<div data-st></div>', { side: 1, cls: 'lab-res' }) + card(TEST(), '<div data-quiz></div>', { pic: 'wires' }) + idea(T('التيار هو الذي يسخّن السلك، لا الجهد. فكلما زاد تيار الحمل احتجنا إلى مساحة أكبر. ونأخذ دائمًا المقطع الذي حمولته أكبر من تيار الحمل، لا أقل منه.', 'It is the current that heats a wire, not the voltage. The larger the load current, the larger the area needed. Always take the section whose capacity is above the load current, never below it.'), ltr('I = P / V'));
        const upd = () => {
            const r = sizing(q.p, q.v, q.len), I = r.I, L = [[T('نحسب تيار الحمل:', 'Find the load current:'), `I = P / V = ${num6(q.p)} / ${num6(q.v)} = <b>${amp(I)}</b>`]];
            if (r.a < 0) {
                L.push([T(`هذا التيار أكبر من آخر حمولة في الجدول ${ltr('435 A')}. نقسم الحمل على أكثر من سلك أو نرفع الجهد.`, `This current is above the largest capacity in the table, ${ltr('435 A')}. Split the load over several wires or raise the voltage.`)]);
                b.querySelector('[data-ch]').innerHTML = cableSVG(WT[WT.length - 1], 'L', 2); b.querySelector('[data-rd]').innerHTML = reads([[amp(I), T('تيار الحمل', 'Load current')]]);
            } else {
                const w = WT[r.a], prev = r.a ? WT[r.a - 1] : null, f = r.k >= 0 ? WT[r.k] : null, d = j => sig(r.drop(j)) + ' V', pc = j => sig(r.drop(j) / q.v * 100, 2) + '%';
                L.push([T('من جدول المحاضرة نأخذ أول مقطع حمولته لا تقل عن هذا التيار:', 'From the lecture table, take the first section whose capacity is not below this current:'), [prev ? `${mm2(prev[0])} → ${prev[1]} A &lt; ${amp(I)}` : null, `${mm2(w[0])} → ${w[1]} A ≥ ${amp(I)}`, `A = <b>${mm2(w[0])}</b>`].filter(Boolean)]);
                const lo = r.kb < WT.length ? r.kb : -1;
                L.push([T('إضافة على المحاضرة، القاطع: يجب أن يكون أكبر من تيار الحمل وأصغر من حمولة السلك.', 'Beyond the lecture, the breaker: it must be above the load current and below the wire capacity.'), lo < 0 ? null : lo === r.a ? `${amp(I)} ≤ <b>${brkFor(I, w[1])} A</b> ≤ ${w[1]} A` : [`${amp(I)} – ${w[1]} A: ${T('لا قاطع قياسي بينهما', 'no standard breaker in between')}`, `${mm2(WT[lo][0])}: ${amp(I)} ≤ <b>${brkFor(I, WT[lo][1])} A</b> ≤ ${WT[lo][1]} A`]]);
                if (lo >= 0) L.push([T('هبوط الجهد في السلكين معًا، والأفضل ألا يزيد على 3%:', 'Voltage drop in both wires together; it should stay within 3%:'), ['ΔV = 2 · ρ · L · I / A', `ΔV = 2 × ${RHO} × ${num6(q.len)} × ${sig(I)} / ${num6(WT[lo][0])} = <b>${d(lo)}</b> (${pc(lo)})`].concat(r.k > lo ? [`${mm2(f[0])}: ΔV = <b>${d(r.k)}</b> (${pc(r.k)})`] : []), r.k < 0 ? T('حتى أكبر مقطع لا يكفي لهذا الطول.', 'Even the largest section is not enough for this length.') : r.k > lo ? T('الهبوط كبير، فنكبّر المقطع حتى ينزل عن الحد.', 'The drop is too large, so we increase the section until it falls below the limit.') : '']);
                b.querySelector('[data-ch]').innerHTML = cableSVG(f || w, 'L', I / (f || w)[1]);
                b.querySelector('[data-rd]').innerHTML = reads([[amp(I), T('تيار الحمل', 'Load current')], [mm2(w[0]), T('المقطع من الجدول', 'Section from the table')], [f ? mm2(f[0]) : '—', T('المقطع العملي', 'Practical section')], [r.br ? r.br + ' A' : '—', T('القاطع', 'Breaker')]]);
            }
            b.querySelector('[data-st]').innerHTML = steps(L);
            const c = LOADS().find(l => l[2] === q.p && l[3] === q.len && q.v === 220); mark(b, x => c && x === c[0]);
        };
        bindFields(b, (k, v) => { q[k] = v; upd(); }, (k, v) => v > 0);
        bindPre(b, id => { const l = LOADS().find(x => x[0] === id); q.p = l[2]; q.v = 220; q.len = l[3]; b.querySelectorAll('[data-n]').forEach(e => { const k = e.getAttribute('data-n'); e.value = num6(q[k]); const u = b.querySelector(`[data-u="${k}"]`); if (u) u.selectedIndex = [...u.options].findIndex(o => o.text === { p: 'W', v: 'V', len: 'm' }[k]); }); upd(); });
        quizBox(b.querySelector('[data-quiz]'), q.z, wireQuiz);
        upd();
    }
    // ===== جدول المقاطع: نمر عليها وحدة وحدة =====
    function sizeTab(b) {
        const q = S.wsx = S.wsx || { i: 4, c: 'L', z: {} };
        b.innerHTML = '<div class="card lab-bench"><div data-ch></div><div data-rd></div></div>' + card('', slider('i', T('المقطع', 'Section'), 0, WT.length - 1, 1, q.i) + `<div class="lab-lbl">${T('لون العازل حسب عمل السلك', 'Insulation colour by the wire job')}</div><div class="ws-cs" role="group">${WCN().map(([k, t]) => `<button data-c="${k}"><i style="--c:${WC[k][0]}"></i>${t}</button>`).join('')}</div>`, { cls: 'lab-ctl' }) +
            card(T('كيف تُحسب المساحة؟', 'How is the area found?'), '<div data-st></div>', { side: 1, cls: 'lab-res' }) +
            card(T('جدول الموصلات النحاسية', 'Copper conductor table'), `<table class="lab-tbl ws-wt" dir="ltr"><tr><th>mm²</th><th>A</th><th>${T('الشعيرات', 'Strands')}</th></tr>${WT.map((r, i) => `<tr data-row="${i}"><td>${num6(r[0])}</td><td>${r[1]}</td><td>${r[2]} / ${r[3].toFixed(3)}</td></tr>`).join('')}</table><p class="faint">${T(`في الملزمة كُتبت حمولة ${ltr('120 mm²')} على أنها ${ltr('2150 A')} وحمولة ${ltr('150 mm²')} على أنها ${ltr('350 A')}، والمقصود على الأرجح ${ltr('215 A')} و ${ltr('250 A')} حتى يبقى الجدول متدرجًا. وقطر شعيرة ${ltr('35 mm²')} مكتوب ${ltr('0.046')}، وحساب المساحة يعطي ${ltr('0.064')}.`, `The handout gives ${ltr('2150 A')} for ${ltr('120 mm²')} and ${ltr('350 A')} for ${ltr('150 mm²')}; most likely ${ltr('215 A')} and ${ltr('250 A')} were meant, so that the table keeps rising. The strand of ${ltr('35 mm²')} is printed as ${ltr('0.046')}, while the area works out with ${ltr('0.064')}.`)}</p>`) + card(TEST(), '<div data-quiz></div>', { pic: 'wires' }) +
            idea(T('السلك الكبير يُصنع من شعيرات كثيرة لا من قضيب واحد حتى يبقى مرنًا وسهل السحب. والحمولة لا تزيد بنسبة المساحة نفسها، لأن السلك الكبير يبرد أبطأ.', 'A large wire is made of many strands rather than one rod, so that it stays flexible and easy to pull. The capacity does not grow in step with the area, because a thick wire cools more slowly.'), ltr('A = n · π · d² / 4'));
        const upd = () => {
            const r = WT[q.i], d = r[3] * 25.4, A = r[2] * Math.PI * d * d / 4;
            b.querySelector('[data-ch]').innerHTML = cableSVG(r, q.c, 0); out(b, 'i', mm2(r[0]));
            b.querySelector('[data-rd]').innerHTML = reads([[mm2(r[0]), T('المساحة', 'Area')], [r[1] + ' A', T('الحمولة', 'Capacity')], [r[2], T('عدد الشعيرات', 'Strands')], [sig(d) + ' mm', T('قطر الشعيرة', 'Strand diameter')]]);
            b.querySelector('[data-st]').innerHTML = steps([[T(`الكتابة ${ltr(r[2] + ' / ' + r[3].toFixed(3))} تعني ${r[2] === 1 ? 'شعيرة واحدة قطرها' : 'عدد الشعيرات ' + r[2] + ' وقطر كل منها'} ${ltr(r[3].toFixed(3) + ' in')}. نحوّل القطر إلى mm:`, `The marking ${ltr(r[2] + ' / ' + r[3].toFixed(3))} means ${r[2]} strand${r[2] > 1 ? 's' : ''} of ${ltr(r[3].toFixed(3) + ' in')} diameter. Convert the diameter to mm:`), `d = ${r[3].toFixed(3)} × 25.4 = <b>${sig(d)} mm</b>`], [T('مساحة الشعيرات كلها:', 'Area of all the strands:'), ['A = n · π · d² / 4', `A = ${r[2]} × π × ${sig(d)}² / 4 = <b>${sig(A)} mm²</b>`], T(`المقطع القياسي القريب منها هو ${ltr(mm2(r[0]))}.`, `The nearest standard section is ${ltr(mm2(r[0]))}.`)], [T('أكبر قدرة على 220 V بهذا السلك:', 'Largest power on 220 V with this wire:'), `P = V · I = 220 × ${r[1]} = <b>${num6(220 * r[1])} W</b>`]]);
            b.querySelectorAll('[data-row]').forEach(e => e.classList.toggle('cur', +e.getAttribute('data-row') === q.i));
            b.querySelectorAll('[data-c]').forEach(e => { const on = e.getAttribute('data-c') === q.c; e.classList.toggle('on', on); e.setAttribute('aria-pressed', on); });
        };
        bindSliders(b, (k, v) => { q.i = v; }, upd);
        b.querySelector('.ws-cs').addEventListener('click', e => { const c = e.target.closest('[data-c]'); if (c) { q.c = c.getAttribute('data-c'); upd(); } });
        b.querySelector('.ws-wt').addEventListener('click', e => { const t = e.target.closest('[data-row]'); if (t) { q.i = +t.getAttribute('data-row'); const s = b.querySelector('[data-k="i"]'); if (s) s.value = q.i; upd(); } });
        quizBox(b.querySelector('[data-quiz]'), q.z, wireQuiz);
        upd();
    }
    function wireQuiz() {
        const near = (i, f) => [i - 1, i + 1, i + 2, i - 2].map(j => WT[j]).filter(Boolean).map(f), A = r => mm2(r[0]), I = r => r[1] + ' A';
        return pick([
            () => { const i = 1 + rnd(7), lo = WT[i - 1][1], hi = WT[i][1], c = lo + 0.5 + rnd(Math.max(1, Math.floor((hi - lo - 0.5) * 2))) / 2; return Object.assign(mix(A(WT[i]), near(i, A)), { h: `<p class="q">${T(`حمل تياره ${ltr(num6(c) + ' A')}. ما أصغر مقطع نحاسي يكفيه حسب جدول المحاضرة؟`, `A load draws ${ltr(num6(c) + ' A')}. What is the smallest copper section that suits it in the lecture table?`)}</p>`, why: T(`${ltr(A(WT[i - 1]))} تتحمل ${ltr(lo + ' A')} فقط، و ${ltr(A(WT[i]))} تتحمل ${ltr(hi + ' A')}.`, `${ltr(A(WT[i - 1]))} carries only ${ltr(lo + ' A')}, while ${ltr(A(WT[i]))} carries ${ltr(hi + ' A')}.`) }); },
            () => { const i = rnd(8); return Object.assign(mix(I(WT[i]), near(i, I)), { h: `<p class="q">${T(`كم أمبيرًا يتحمل السلك النحاسي ${ltr(A(WT[i]))}؟`, `How many amperes does a ${ltr(A(WT[i]))} copper wire carry?`)}</p>`, why: T(`من جدول المحاضرة: ${ltr(A(WT[i]) + ' → ' + I(WT[i]))}.`, `From the lecture table: ${ltr(A(WT[i]) + ' → ' + I(WT[i]))}.`) }); },
            () => { const p = pick([880, 1100, 1760, 2200, 3300, 4400]), i = p / 220, k = byLoad(i); return Object.assign(mix(A(WT[k]), near(k, A)), { h: `<p class="q">${T(`جهاز قدرته ${p} W يعمل على 220 V. ما المقطع المناسب له من الجدول؟`, `A ${p} W appliance runs on 220 V. Which section from the table suits it?`)}</p>`, why: eq(`I = P / V = ${p} / 220 = <b>${num6(i)} A</b>`) + T(`وأول حمولة لا تقل عنه هي ${ltr(I(WT[k]))} للمقطع ${ltr(A(WT[k]))}.`, `The first capacity not below it is ${ltr(I(WT[k]))}, for ${ltr(A(WT[k]))}.`) }); },
            () => { const r = pick(WT.filter(x => x[2] > 1).slice(0, 8)), t = r[2] + ' / ' + r[3].toFixed(3); return Object.assign(mix(T(`${r[2]} شعيرات قطر كل منها ${ltr(r[3].toFixed(3) + ' in')}`, `${r[2]} strands, each ${ltr(r[3].toFixed(3) + ' in')} in diameter`), [T(`شعيرة واحدة مساحتها ${ltr(r[2] + ' mm²')}`, `One strand of ${ltr(r[2] + ' mm²')}`), T(`${r[2]} شعيرات طول كل منها ${ltr(r[3].toFixed(3) + ' m')}`, `${r[2]} strands, each ${ltr(r[3].toFixed(3) + ' m')} long`), T(`سلك يتحمل ${ltr(r[2] + ' A')}`, `A wire that carries ${ltr(r[2] + ' A')}`)]), { h: `<p class="q">${T(`ماذا تعني الكتابة ${ltr(t)} على السلك؟`, `What does the marking ${ltr(t)} on a wire mean?`)}</p>`, why: T('الرقم الأول عدد الشعيرات، والثاني قطر الشعيرة بالإنش.', 'The first number is the strand count, and the second is the strand diameter in inches.') }); },
            () => Object.assign(mix(T('يسخن ويحترق عازله', 'It heats up and its insulation burns'), [T('يزداد الجهد على الحمل', 'The load voltage rises'), T('يعمل الجهاز أسرع', 'The appliance runs faster'), T('لا يحدث شيء', 'Nothing happens')]), { h: `<p class="q">${T('ماذا يحدث إذا مر في السلك تيار أكبر من حمولته؟', 'What happens if a wire carries more current than its capacity?')}</p>`, why: T('الحرارة تزداد مع مربع التيار، لذلك نختار مقطعًا أكبر ونضع قاطعًا يحمي السلك.', 'The heat grows with the square of the current, so we choose a larger section and fit a breaker to protect the wire.') }),
            () => { const [k, n] = pick(WCN()), N = { L: T('الأحمر', 'Red'), N: T('الأزرق', 'Blue'), E: T('الأخضر', 'Green'), Y: T('الأصفر', 'Yellow'), K: T('الأسود', 'Black') }; return Object.assign(mix(N[k], Object.keys(N).filter(x => x !== k).map(x => N[x]).sort(() => Math.random() - 0.5)), { h: `<p class="q">${T(`ما لون هذا السلك في مخططات المحاضرة: ${n}؟`, `What colour is this wire in the lecture diagrams: ${n.toLowerCase()}?`)}</p>`, why: T('الأحمر للطور، والأزرق للمحايد، والأخضر للأرضي، والأصفر بين مفاتيح السلم، والأسود من المفتاح إلى المصباح.', 'Red is the phase, blue the neutral, green the earth, yellow runs between staircase switches, and black goes from the switch to the lamp.') }); }
        ])();
    }

    // ===================================================================== القدمة ذات الورنية
    // الورنية n قسمًا طولها n − 1 مم، فدقتها 1/n مم. كل الحساب بأعداد صحيحة من الدقة (P = القراءة ÷ الدقة) حتى ما تطلع كسور
    const VN = [10, 20, 50], VK = 2.7, VX = 34, VO = 46, VE = 248.5, ZM = [15, 30, 60];   // VK مقياس الرسم، VX وجه الفك الثابت، VO صفر المقياس، VE آخر الذراع، ZM تكبير العدسة (بكسل لكل مم)
    const vmax = n => (n === 50 ? 25 : 36), vf = (P, n) => mn((P / n).toFixed(n === 10 ? 1 : 2)), vmm = (P, n) => vf(P, n) + ' mm', vlc = n => (1 / n).toFixed(n === 10 ? 1 : 2);
    const vrd = (P, n) => { const M = Math.floor(P / n); return [M, P - M * n]; };   // [قراءة المقياس الرئيسي، رقم الخط المنطبق]
    const vdefs = () => '<defs>' + lin('wsV1', [[0, '#f8fafc'], [0.3, '#dbe2ec'], [0.7, '#b4bfcf'], [1, '#8391a7']]) + lin('wsV2', [[0, '#ffffff'], [0.45, '#e6ebf2'], [1, '#a9b5c6']]) + lin('wsV3', [[0, '#7c4a03'], [0.22, '#e2ab45'], [0.42, '#fff0bd'], [0.62, '#d2952b'], [1, '#6b3f06']], 1) + lin('wsV4', [[0, '#64748b'], [0.5, '#e2e8f0'], [1, '#475569']], 1) + lin('wsV5', [[0, '#eef2f7'], [1, '#cdd6e2']]) + '</defs>';
    // القدمة كاملة. o: {n, P القراءة، D الفتحة الحقيقية (بالدقة)، u القياس: o خارجي، i داخلي، d عمق، lens [الوسط، العرض] بالمم، part رقم الجزء المختار، drag}
    function calSVG(o) {
        const n = o.n, d = o.D / n, p = o.P / n, xd = f1(VX + d * VK), zv = VO + p * VK, L = n - 1, W = Math.max(64, L * VK + 24), e = VE + d * VK, on = i => (o.part === i ? ' sel' : ''), g = (i, h, x) => `<g class="ws-vp${on(i)}"${x || ''}>${h}</g>`, st = 'stroke="#5b6b82" stroke-width="1"';
        let s = svgOpen(360, 206, T('قدمة ذات ورنية', 'Vernier caliper'), 'ws-vc') + vdefs();
        // القطعة المقاسة
        if (d > 0) {
            const w = f1(d * VK);
            if (o.u === 'o') { const r = f1(Math.min(6, w * 0.16)); s += `<path d="M${VX} 130V178A${f1(w / 2)} ${r} 0 0 0 ${xd} 178V130Z" fill="url(#wsV3)" stroke="#6b3f06" stroke-width=".8"/><ellipse cx="${f1(VX + w / 2)}" cy="130" rx="${f1(w / 2)}" ry="${r}" fill="#ffe9a8" stroke="#6b3f06" stroke-width=".8"/>`; }
            else if (o.u === 'i') s += `<rect x="${VX}" y="8" width="${w}" height="34" fill="#8a5a12" opacity=".55"/><rect x="${VX - 13}" y="8" width="13" height="34" fill="url(#wsV3)" stroke="#6b3f06" stroke-width=".8"/><rect x="${xd}" y="8" width="13" height="34" fill="url(#wsV3)" stroke="#6b3f06" stroke-width=".8"/>`;
            else s += `<path d="M${VE} 50H${f1(e + 9)}V112H${VE}V89H${f1(e)}V69H${VE}Z" fill="url(#wsV3)" stroke="#6b3f06" stroke-width=".8"/>`;
        }
        // ذراع العمق، والذراع الثابت بمقياسه، والفك الثابت
        s += g(3, `<rect x="190" y="76" width="${f1(e - 190)}" height="6" rx="1" fill="url(#wsV1)" ${st}/>`);
        s += g(1, `<path d="M8 62H${VX}V190Q22 184 14 158Q8 138 8 118Z" fill="url(#wsV2)" ${st}/>`) + g(2, `<path d="M${VX} 64V16L${VX + 5} 26Q${VX + 7} 44 ${VX + 16} 52V64Z" fill="url(#wsV2)" ${st}/>`);
        s += `<rect x="8" y="60" width="${VE - 8}" height="38" rx="3" fill="url(#wsV2)" ${st}/>`;
        let t = '', tx = '';
        for (let i = 0; i <= 74; i++) { const x = f1(VO + i * VK); t += `M${x} 94v${i % 10 ? (i % 5 ? -7 : -10) : -14}`; if (i % 10 === 0) tx += txt(x, 77.5, i, 'ws-vt'); }
        s += g(4, `<path class="ws-tkl" d="${t}"/>${tx}`);
        // المنزلق: إطاره وفكاه والورنية
        const fr = `M${f1(xd - 6)} 52H${f1(xd + W)}V112H${f1(xd - 6)}ZM${f1(xd + 6)} 62V94H${f1(xd + W - 8)}V62Z`;
        s += `<g${o.drag ? ` class="ws-vj" data-h="j" role="slider" tabindex="0" aria-label="${T('المنزلق', 'Slider')}" aria-valuemin="0" aria-valuemax="${vmax(n)}" aria-valuenow="${vf(o.P, n).replace('−', '-')}"` : ''}>` + (o.drag ? `<rect x="${f1(xd - 16)}" y="36" width="${f1(W + 26)}" height="156" fill="transparent"/>` : '');
        s += g(2, `<path d="M${xd} 58V16L${f1(xd - 5)} 26Q${f1(xd - 7)} 42 ${f1(xd - 6)} 58Z" fill="url(#wsV1)" ${st}/>`) + g(1, `<path d="M${xd} 104V190Q${f1(xd + 12)} 184 ${f1(xd + 20)} 158Q${f1(xd + 26)} 138 ${f1(xd + 26)} 108Z" fill="url(#wsV1)" ${st}/>`);
        s += g(6, `<rect x="${f1(xd + 26)}" y="38" width="16" height="9" rx="2" fill="url(#wsV4)" ${st}/><rect x="${f1(xd + 31)}" y="46" width="6" height="7" fill="#94a3b8"/>`) + g(7, `<rect x="${f1(xd + W - 26)}" y="108" width="18" height="12" rx="4" fill="url(#wsV4)" ${st}/><path d="M${f1(xd + W - 22)} 110v8m4 -8v8m4 -8v8" stroke="#475569" stroke-width="1"/>`);
        s += `<path d="${fr}" fill="url(#wsV1)" fill-rule="evenodd" ${st}/>`;
        let v = '', vt = '';
        for (let j = 0; j <= n; j++) { const x = f1(zv + j * (1 - 1 / n) * VK), m = j * 10 / n, whole = Number.isInteger(m); v += `M${x} 94v${whole ? 7 : 4.5}`; if (whole && (n === 50 ? true : n === 20 ? m % 5 === 0 : m % 10 === 0)) vt += txt(x, 109, m, 'ws-vt sm'); }
        s += g(5, `<path class="ws-tkl" d="${v}"/>${vt}`) + '</g>';
        if (o.lens) { const w = o.lens[1] * VK; s += `<rect class="ws-vl" x="${f1(VO + o.lens[0] * VK - w / 2)}" y="66" width="${f1(w)}" height="47" rx="7"/>`; }
        if (o.badge) s += [[1, xd + 13, 148], [2, xd + 1, 26], [3, Math.min(e + 8, 346), 79], [4, VO + 46 * VK, 72], [5, zv + L * VK * 0.76, 103], [6, xd + 50, 40], [7, xd + W - 17, 128]].map(([i, x, y]) => `<g class="ws-vb${on(i)}" data-part="${i}"><circle cx="${f1(x)}" cy="${y}" r="18" fill="transparent"/><circle class="c" cx="${f1(x)}" cy="${y}" r="9"/>${txt(f1(x), y + 3.6, i, 'n')}</g>`).join('');
        return s + '</svg>';
    }
    // العدسة: نفس المقياسين مكبّرين. c وسطها بالمم، z بكسل لكل مم، hi يلوّن خط القراءة والخط المنطبق
    function lensSVG(o) {
        const { n, P, z, c, hi } = o, p = P / n, X = mm => f1(180 + (mm - c) * z), hw = 180 / z, [M, k] = vrd(P, n), vis = x => x > -4 && x < 364;
        let s = svgOpen(360, 124, T('العدسة المكبّرة على المقياسين', 'Magnified view of both scales'), 'ws-vz') + '<defs>' + lin('wsZ1', [[0, '#d5dde8'], [0.4, '#f8fafc'], [1, '#e2e8f0']]) + lin('wsZ2', [[0, '#cbd5e1'], [0.5, '#dfe6ee'], [1, '#aab6c7']]) + lin('wsZs', [[0, '#000', 0.34], [0.06, '#000', 0], [0.94, '#000', 0], [1, '#000', 0.34]], 1) + '</defs><rect width="360" height="124" fill="#131c2e"/><rect width="360" height="72" fill="url(#wsZ1)"/>';
        const a = Math.max(-10, X(p - 3)), b = Math.min(370, X(p + (n - 1) + 4)), big = z > 20;
        if (b > a) s += `<rect x="${a}" y="62" width="${f1(b - a)}" height="70" fill="url(#wsZ2)" stroke="#64748b" stroke-width="1"/>`;
        let t = '', tx = '', v = '', vt = '';
        for (let i = Math.max(0, Math.floor(c - hw)); i <= Math.min(80, Math.ceil(c + hw)); i++) { const x = X(i); if (!vis(x)) continue; t += `M${x} 62v${i % 10 ? (i % 5 ? -17 : -25) : -32}`; if (i % 10 === 0 || (big && i % 5 === 0) || z > 50) tx += txt(x, i % 10 ? (i % 5 ? 40 : 32) : 24, i, 'ws-zt' + (i % 10 ? ' sm' : '')); }
        for (let j = 0; j <= n; j++) { const x = X(p + j * (1 - 1 / n)); if (!vis(x)) continue; const m = j * 10 / n, whole = Number.isInteger(m); v += `M${x} 62v${whole ? 24 : 15}`; if (whole) vt += txt(x, 101, m, 'ws-zt'); }
        s += `<path class="ws-zk" d="${t}"/><path class="ws-zk" d="${v}"/><path d="M0 62H360" stroke="#475569" stroke-width="1"/>${tx}${vt}`;
        if (hi) {
            const xm = X(M), xk = X(M + k), x0 = X(p);
            if (M >= 0 && vis(xm)) s += `<path class="ws-zm" d="M${xm} 62V${M % 10 ? (M % 5 ? 45 : 37) : 30}"/><path class="ws-zm f" d="M${xm} 14l-5 -8h10z"/>`;
            if (vis(x0)) s += `<path class="ws-z0" d="M${x0} 62v24"/>`;
            if (vis(xk)) s += `<path class="ws-zh" d="M${xk} ${(M + k) % 10 ? ((M + k) % 5 ? 45 : 37) : 30}V${Number.isInteger(k * 10 / n) ? 86 : 77}"/><circle class="ws-zh" cx="${xk}" cy="62" r="4.5" fill="none"/><path class="ws-zh f" d="M${xk} 108l-6 10h12z"/>`;
            else s += xk < 0 ? '<path class="ws-zh f" d="M8 62l12 -8v16z"/>' : '<path class="ws-zh f" d="M352 62l-12 -8v16z"/>';
        }
        return s + '<rect width="360" height="124" fill="url(#wsZs)"/></svg>';
    }
    // العدسة وأزرارها: q.o بُعد وسطها عن صفر الورنية بالمم، و q.z رقم التكبير
    const lensAt = (q, k) => { const w = 360 / ZM[q.z], full = q.n - 1 + 4 <= w; q.o = full ? w / 2 - 3 : k ? k * (1 - 1 / q.n) : w / 2 - Math.min(3, w / 4); };
    const lensRow = jump => `<div class="ws-vr">${jump ? `<button class="btn sm ghost" data-lz="0">${T('صفر الورنية', 'Vernier zero')}</button><button class="btn sm ghost" data-lz="k">${T('الخط المنطبق', 'Matching line')}</button>` : `<span class="faint">${T('اسحب العدسة يمينًا ويسارًا.', 'Drag the lens left and right.')}</span>`}<span class="sp"></span><button class="btn sm ghost ws-ib" data-zm="-1" aria-label="${T('تصغير', 'Zoom out')}">−</button><button class="btn sm ghost ws-ib" data-zm="1" aria-label="${T('تكبير', 'Zoom in')}">+</button></div>`;
    // سحب أفقي يترك تمرير الصفحة العمودي للمتصفح (touch-action: pan-y بالستايل)
    function slide(box, start) {
        let id = null, x0 = 0, mv = null;
        box.addEventListener('pointerdown', e => { if (e.button > 0 || id !== null) return; id = e.pointerId; x0 = e.clientX; mv = start(); try { box.setPointerCapture(id); } catch (_) { /* ما يدعم الإمساك */ } });
        box.addEventListener('pointermove', e => { if (e.pointerId === id) mv(e.clientX - x0); });
        const end = e => { if (e.pointerId === id) id = null; };
        box.addEventListener('pointerup', end); box.addEventListener('pointercancel', end);
    }
    // يربط السحب والأزرار. get() ← {P, D} الحاليين، و set(D) يغيّر الفتحة (إذا مسموح)
    function bindLens(b, q, get, draw, set) {
        const lz = b.querySelector('[data-lz-box]'), ch = b.querySelector('[data-ch]'), lim = () => { q.o = clamp(q.o, -4, q.n + 3); };
        const px = (el, ev, x0, k) => (ev.clientX - x0) * 360 / el.getBoundingClientRect().width / k;
        slide(lz, () => { const o0 = q.o; return dx => { q.o = o0 - dx * 360 / lz.getBoundingClientRect().width / ZM[q.z]; lim(); draw(1); }; });
        if (set) {
            dragBox(ch, e => { if (!e.target.closest('[data-h="j"]')) return null; const x0 = e.clientX, d0 = get().D; return { move: ev => { const v = clamp(Math.round(d0 + px(ch, ev, x0, VK) * q.n), 0, vmax(q.n) * q.n); if (v !== get().D) { set(v); draw(); } }, end() { /* يبقى بمكانه */ } }; });
            ch.addEventListener('keydown', e => { if (!e.target.closest('[data-h="j"]')) return; const s = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: q.n, PageDown: -q.n }[e.key]; if (!s) return; e.preventDefault(); set(clamp(get().D + s, 0, vmax(q.n) * q.n)); draw(); const h = ch.querySelector('[data-h="j"]'); if (h) h.focus({ preventScroll: true }); });
        }
        b.addEventListener('click', e => {
            const a = e.target.closest('[data-lz]'), m = e.target.closest('[data-zm]');
            if (a) { const k = vrd(get().P, q.n)[1]; if (a.getAttribute('data-lz') === 'k' && ZM[q.z] < 25 && q.n === 50) q.z = 1; lensAt(q, a.getAttribute('data-lz') === 'k' ? k : 0); draw(1); }
            if (m) { const z = clamp(q.z + +m.getAttribute('data-zm'), 0, ZM.length - 1); if (z !== q.z) { q.z = z; lim(); draw(1); } }
        });
    }
    const VU = () => [['o', T('خارجي', 'Outside')], ['i', T('داخلي', 'Inside')], ['d', T('عمق', 'Depth')]], VL = () => VN.map(n => [n, vlc(n)]);
    // خطوات القراءة، e خطأ الصفر بوحدة الدقة
    function verSteps(P, n, e) {
        const [M, k] = vrd(P, n), lc = vlc(n), neg = P < 0;
        return steps([[T('دقة الورنية: قسم واحد من المقياس الرئيسي على عدد أقسام الورنية.', 'Least count: one main-scale division over the number of vernier divisions.'), `1 mm / ${n} = <b>${lc} mm</b>`],
            [T(`المقياس الرئيسي: ${neg ? 'صفر الورنية قبل صفر المقياس، فنأخذ الخط الذي قبله' : 'آخر خط قبل صفر الورنية (أو عنده)'}.`, `Main scale: ${neg ? 'the vernier zero is before the main zero, so take the line before it' : 'the last line before the vernier zero (or level with it)'}.`), `<b class="ws-c1">${mn(M)} mm</b>`],
            [T(`الورنية: الخط رقم ${k} هو الذي ينطبق على خط من المقياس الرئيسي.`, `Vernier: line number ${k} is the one that lines up with a main-scale line.`), `${k} × ${lc} = <b class="ws-c2">${vf(k, n)} mm</b>`, n > 10 ? T('الأرقام المطبوعة على الورنية أعشار المليمتر، وليست أرقام الخطوط.', 'The numbers printed on the vernier are tenths of a millimetre, not line numbers.') : ''],
            [T('نجمع الجزأين:', 'Add the two parts:'), `${mn(M)} + ${vf(k, n)} = <b>${vmm(P, n)}</b>`],
            e ? [T('نطرح خطأ الصفر من القراءة:', 'Subtract the zero error from the reading:'), `${vf(P, n)} − (${e > 0 ? '+' : ''}${vf(e, n)}) = <b>${vmm(P - e, n)}</b>`] : null]);
    }
    const VOBJ = () => [['w', T('سلك', 'Wire'), 'o', 2.25], ['b', T('برغي', 'Bolt'), 'o', 7.9], ['p', T('قلم', 'Pen'), 'o', 9.35], ['r', T('حلقة', 'Ring'), 'i', 16.45], ['h', T('ثقب', 'Hole'), 'd', 12.7], ['z', T('الفكان مغلقان', 'Jaws closed'), '', 0]];
    function readTab(b) {
        const q = S.wsv = S.wsv || { n: 20, D: 247, e: 0, u: 'o', z: 0, o: 9, z2: {} };
        const KS = () => ({ D: { max: vmax(q.n) * q.n, get: () => q.D, set: v => { q.D = v; } }, e: { max: 12, get: () => q.e + 6, set: v => { q.e = v - 6; } } });
        b.innerHTML = `<div class="card lab-bench"><div class="ws-cv" data-ch></div><div class="ws-lz" data-lz-box></div>${lensRow(1)}<div data-rd></div></div>` + card('', `<div class="lab-lbl">${T('دقة القدمة (mm)', 'Least count (mm)')}</div>${segBtns('ws-vn', VL(), q.n, true)}<div class="lab-lbl">${T('ما الذي نقيسه؟', 'What do we measure?')}</div>${segBtns('ws-vu', VU(), q.u)}<div class="ws-s2">${stepRow([['D', T('فتحة الفكين', 'Jaw opening')], ['e', T('خطأ الصفر', 'Zero error')]])}</div>${preChips(VOBJ().map(o => [o[0], o[1]]), '')}`, { cls: 'lab-ctl' }) +
            card(SOLVE(), '<div data-st></div>', { side: 1, cls: 'lab-res' }) + card(TEST(), '<div data-quiz></div>', { pic: 'vernier' }) +
            idea(T('أقسام الورنية أقصر قليلًا من أقسام المقياس الرئيسي، والفرق بينهما هو الدقة نفسها. لذلك كلما تقدم المنزلق بمقدار الدقة انتقل الانطباق إلى الخط التالي، فيخبرنا رقم الخط المنطبق بالكسر.', 'Vernier divisions are slightly shorter than main-scale divisions, and the difference is the least count itself. Each time the slider moves by one least count, the match shifts to the next line, so the number of the matching line tells us the fraction.'), T('القراءة = الرئيسي + رقم الخط × الدقة', 'Reading = main + line number × least count'));
        const draw = only => {
            const P = q.D + q.e, w = 360 / ZM[q.z], c = P / q.n + q.o;
            b.querySelector('[data-lz-box]').innerHTML = lensSVG({ n: q.n, P, z: ZM[q.z], c, hi: 1 });
            b.querySelector('[data-ch]').innerHTML = calSVG({ n: q.n, P, D: q.D, u: q.u, lens: [c, w], drag: 1 });
            if (only) return;
            const [M, k] = vrd(P, q.n);
            b.querySelector('[data-rd]').innerHTML = reads([[vmm(P, q.n), T('القراءة', 'Reading')], [`<span class="ws-c1">${mn(M)} mm</span>`, T('المقياس الرئيسي', 'Main scale')], [`<span class="ws-c2">${vmm(k, q.n)}</span>`, T(`الورنية: الخط ${k}`, `Vernier: line ${k}`)]].concat(q.e ? [[vmm(q.D, q.n), T('بعد التصحيح', 'Corrected')]] : []));
            b.querySelector('[data-st]').innerHTML = verSteps(P, q.n, q.e);
            b.querySelector('[data-v="D"]').textContent = vmm(q.D, q.n); b.querySelector('[data-v="e"]').textContent = (q.e > 0 ? '+' : '') + vmm(q.e, q.n);
            mark(b, x => { const o = VOBJ().find(z => z[0] === x); return Math.round(o[3] * q.n) === q.D && (!o[2] || o[2] === q.u); });
        };
        bindSeg(b.querySelector('.ws-vn'), v => { const d = q.D / q.n; q.n = +v; q.D = Math.min(vmax(q.n) * q.n, Math.round(d * q.n)); q.e = clamp(q.e, -6, 6); q.z = q.n === 50 ? 1 : 0; lensAt(q, 0); draw(); });
        bindSeg(b.querySelector('.ws-vu'), v => { q.u = v; draw(); });
        bindPre(b, id => { const o = VOBJ().find(z => z[0] === id); q.D = Math.round(o[3] * q.n); if (o[2]) { q.u = o[2]; b.querySelectorAll('.ws-vu button').forEach(x => { const on = x.getAttribute('data-v') === q.u; x.classList.toggle('on', on); if (x.hasAttribute('aria-pressed')) x.setAttribute('aria-pressed', on); }); } lensAt(q, 0); draw(); });
        b.addEventListener('click', e => { const x = e.target.closest('[data-sp] button'); if (!x) return; const k = KS()[x.closest('[data-sp]').getAttribute('data-sp')], v = clamp(k.get() + +x.getAttribute('data-d'), 0, k.max); if (v !== k.get()) { k.set(v); draw(); } });
        bindLens(b, q, () => ({ P: q.D + q.e, D: q.D }), draw, v => { q.D = v; });
        quizBox(b.querySelector('[data-quiz]'), q.z2, verQuiz);
        draw();
    }

    // ===== تمرّن: قطعة مجهولة، والطالب يكتب القراءة =====
    function newPiece(q) {
        const n = q.n, mx = vmax(n) - 1; let D = 0;
        do D = n + rnd(mx * n - n); while (D % n === 0);   // حتى يصير الها كسر
        const e = q.zero ? (rnd(2) ? 1 : -1) * (1 + rnd(4)) : 0;
        Object.assign(q, { D, e, u: pick(['o', 'o', 'i', 'd']), ans: '', st: 0, tried: 0, msg: '', cls: '' });
        q.z = n === 50 ? 1 : 0; lensAt(q, 0);
    }
    function tryTab(b) {
        const q = S.wsvt = S.wsvt || { n: 20, zero: 0, z: 0, o: 9, c: 0, r: 0 };
        if (q.D == null) newPiece(q);
        b.innerHTML = `<div class="card lab-bench"><div class="ws-cv" data-ch></div><div class="ws-lz" data-lz-box></div>${lensRow(0)}<div class="ws-an"><p class="q" data-qq></p><div class="ws-ar"><span class="lt-in"><input class="inp ltr" type="text" inputmode="decimal" autocomplete="off" data-n="ans" aria-label="${T('القراءة', 'Reading')}"><i class="ltr">mm</i></span><button class="btn sm" data-a="ok">${T('تحقّق', 'Check')}</button><button class="btn sm ghost" data-a="show">${T('أرني الحل', 'Show me')}</button></div><p class="ws-ms" data-ms role="status"></p></div></div>` +
            card('', `<div class="lab-lbl">${T('دقة القدمة (mm)', 'Least count (mm)')}</div>${segBtns('ws-vn', VL(), q.n, true)}${segBtns('ws-ze', [['0', T('بلا خطأ صفر', 'No zero error')], ['1', T('مع خطأ صفر', 'With zero error')]], q.zero)}<div class="btns ws-nx"><button class="btn sm" data-a="new">${T('قطعة جديدة', 'New piece')}</button><span class="faint" data-sc></span></div>`, { cls: 'lab-ctl' }) +
            card(SOLVE(), '<div data-st></div>', { side: 1, cls: 'lab-res' });
        const $ = s => b.querySelector(s), inp = $('[data-n="ans"]');
        const draw = only => {
            const P = q.D + q.e, w = 360 / ZM[q.z];
            $('[data-lz-box]').innerHTML = lensSVG({ n: q.n, P, z: ZM[q.z], c: P / q.n + q.o, hi: q.st });
            $('[data-ch]').innerHTML = calSVG({ n: q.n, P, D: q.D, u: q.u, lens: [P / q.n + q.o, w] });
            if (only) return;
            $('[data-qq]').innerHTML = q.e ? T(`خطأ الصفر في هذه القدمة ${ltr((q.e > 0 ? '+' : '') + vmm(q.e, q.n))}. ما القياس الصحيح للقطعة؟`, `This caliper has a zero error of ${ltr((q.e > 0 ? '+' : '') + vmm(q.e, q.n))}. What is the true size of the piece?`) : T('كم تقرأ القدمة؟ اكتب القراءة بالمليمتر.', 'What does the caliper read? Type the reading in millimetres.');
            const m = $('[data-ms]'); m.hidden = !q.msg; m.className = 'ws-ms ' + q.cls; m.innerHTML = q.msg;
            $('[data-sc]').innerHTML = T('صح من أول محاولة:', 'Right first time:') + ' ' + ltr(`${q.r} / ${q.c}`);
            $('[data-st]').innerHTML = q.st ? verSteps(P, q.n, q.e) : `<p class="faint">${T('يظهر الحل هنا بعد أن تتحقق من إجابتك أو تطلب عرضه.', 'The solution appears here once your answer is right or you ask for it.')}</p>`;
            $('[data-a="ok"]').disabled = $('[data-a="show"]').disabled = !!q.st; inp.disabled = !!q.st;
        };
        const reveal = () => { q.st = 1; const k = vrd(q.D + q.e, q.n)[1], w = 360 / ZM[q.z]; if (k * (1 - 1 / q.n) > q.o + w / 2 - 0.5 || k * (1 - 1 / q.n) < q.o - w / 2 + 0.5) lensAt(q, k); };
        const act = {
            ok: () => {
                const v = num(inp.value), n = q.n, P = q.D + q.e, near = (a, B) => Math.abs(a * n - B) < 0.02;
                if (!isFinite(v)) { q.msg = T('اكتب رقمًا بالمليمتر، مثل 12.35', 'Type a number in millimetres, such as 12.35'); q.cls = ''; return; }
                if (!q.tried) q.c++;
                if (near(v, q.D)) { if (!q.tried) q.r++; q.msg = T('صحيح! قراءة مضبوطة.', 'Correct! A precise reading.'); q.cls = 'ok'; reveal(); }
                else {
                    const lcm = ltr(vlc(n) + ' mm'); q.cls = 'bad';
                    q.msg = q.e && near(v, P) ? T('هذه قراءة القدمة قبل التصحيح. اطرح منها خطأ الصفر.', 'That is the reading before correction. Subtract the zero error from it.') : q.e && near(v, P + q.e) ? T('جمعت خطأ الصفر، والصحيح أن نطرحه.', 'You added the zero error; it should be subtracted.')
                        : Math.floor(v + 1e-9) !== Math.floor((q.e ? q.D : P) / n) ? T('راجع الجزء الصحيح: هو آخر خط على المقياس الرئيسي قبل صفر الورنية.', 'Check the whole part: it is the last main-scale line before the vernier zero.')
                            : Math.abs(v * n - Math.round(v * n)) > 0.02 ? T(`دقة هذه القدمة ${lcm}، فالجزء الكسري يكون من مضاعفاتها.`, `This caliper reads to ${lcm}, so the fraction must be a multiple of that.`) : T('الجزء الصحيح مضبوط. كبّر العدسة وابحث عن الخط الذي ينطبق تمامًا.', 'The whole part is right. Zoom in and look for the line that matches exactly.');
                }
                q.tried = 1;
            },
            show: () => { if (!q.tried) { q.c++; q.tried = 1; } reveal(); q.msg = T('القياس الصحيح:', 'The right size is:') + ` <b class="ltr">${vmm(q.D, q.n)}</b>`; q.cls = ''; },
            new: () => { newPiece(q); inp.value = ''; }
        };
        b.addEventListener('click', e => { const a = e.target.closest('[data-a]'); if (a && !a.disabled) { act[a.getAttribute('data-a')](); draw(); } });
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); act.ok(); draw(); } });
        inp.addEventListener('input', () => { q.ans = inp.value; }); inp.value = q.ans || '';
        bindSeg($('.ws-vn'), v => { q.n = +v; act.new(); draw(); });
        bindSeg($('.ws-ze'), v => { q.zero = +v; act.new(); draw(); });
        bindLens(b, q, () => ({ P: q.D + q.e, D: q.D }), draw);
        draw();
    }
    // ===== أجزاء القدمة وطريقة استعمالها =====
    const VPART = () => [
        [T('الفكان الخارجيان', 'Outside jaws'), T('يقيسان القطر الخارجي والسُّمك: قطر برغي، أو سُمك صفيحة.', 'Measure outside diameters and thickness: a bolt, or a plate.'), 'o'],
        [T('الفكان الداخليان', 'Inside jaws'), T('يدخلان في الفتحة ويقيسان القطر الداخلي للأنابيب والحلقات.', 'Go inside an opening and measure the bore of pipes and rings.'), 'i'],
        [T('ذراع العمق', 'Depth rod'), T('يخرج من نهاية القدمة، ويقيس عمق الثقوب.', 'Comes out of the end of the caliper and measures the depth of holes.'), 'd'],
        [T('المقياس الرئيسي', 'Main scale'), T('ثابت على الذراع ومدرّج بالمليمتر، ومنه نأخذ الجزء الصحيح.', 'Fixed on the beam and marked in millimetres; it gives the whole part.'), ''],
        [T('الورنية', 'Vernier scale'), T('تتحرك مع المنزلق، ومنها نأخذ الجزء الكسري.', 'Moves with the slider; it gives the fraction.'), ''],
        [T('برغي التثبيت', 'Locking screw'), T('يثبّت المنزلق حتى لا تتغير القراءة عند رفع القدمة.', 'Holds the slider so that the reading does not change when you lift the caliper.'), ''],
        [T('عجلة الإبهام', 'Thumb wheel'), T('تحرّك المنزلق حركة ناعمة.', 'Moves the slider smoothly.'), '']
    ];
    const VUSE = () => [T('نظّف الفكين والقطعة من الغبار والبرادة.', 'Clean the jaws and the piece from dust and chips.'), T('أغلق الفكين وتأكد أن الصفرين منطبقان، وإلا فسجّل خطأ الصفر.', 'Close the jaws and check that the two zeros match; if not, note the zero error.'), T('افتح الفكين أكبر من القطعة، ثم قرّبهما حتى يلامساها من غير ضغط زائد.', 'Open the jaws wider than the piece, then bring them to touch it without pressing hard.'), T('ثبّت المنزلق بالبرغي.', 'Lock the slider with the screw.'), T('انظر إلى الخطوط عموديًا، فالنظر المائل يغيّر الخط المنطبق.', 'Look straight at the lines; looking at an angle changes which line seems to match.'), T('كرر القياس ثلاث مرات وخذ المعدل.', 'Measure three times and take the average.')];
    function partsTab(b) {
        const q = S.wsvp = S.wsvp || { i: 1, z: {} };
        b.innerHTML = `<div class="card lab-bench"><div class="ws-cv" data-ch></div><p class="ws-ms" data-ms role="status"></p></div>` + card(T('أجزاء القدمة', 'Parts of the caliper'), `<ol class="ws-st ws-pl" data-pl>${VPART().map((p, i) => `<li><button data-part="${i + 1}"><i class="n">${i + 1}</i><span>${p[0]}</span></button></li>`).join('')}</ol>`, { cls: 'lab-ctl' }) +
            card(T('القياس الصحيح خطوة بخطوة', 'Measuring correctly, step by step'), `<ol class="lt-st">${VUSE().map(t => `<li><p>${t}</p></li>`).join('')}</ol>`, { side: 1, cls: 'lab-res' }) + card(TEST(), '<div data-quiz></div>', { pic: 'vernier' });
        const draw = () => {
            const p = VPART()[q.i - 1]; b.querySelector('[data-ch]').innerHTML = calSVG({ n: 20, P: 400, D: 400, u: p[2] || 'o', part: q.i, badge: 1 });
            b.querySelector('[data-ms]').innerHTML = `<b>${p[0]}:</b> ${p[1]}`;
            b.querySelectorAll('[data-pl] li').forEach((e, i) => { e.className = i + 1 === q.i ? 'on' : ''; });
        };
        b.addEventListener('click', e => { const t = e.target.closest('[data-part]'); if (t) { q.i = +t.getAttribute('data-part'); draw(); } });
        quizBox(b.querySelector('[data-quiz]'), q.z, verQuiz);
        draw();
    }
    function verQuiz() {
        const n = pick(VN), lc = vlc(n), M = 3 + rnd(20), k = 1 + rnd(n - 1), P = M * n + k, A = x => vmm(x, n);
        return pick([
            () => Object.assign(mix(lc + ' mm', ['0.1 mm', '0.05 mm', '0.02 mm', '0.01 mm', '0.5 mm'].sort(() => Math.random() - 0.5)), { h: `<p class="q">${T(`ورنية فيها ${n} قسمًا، وطولها كله ${ltr(n - 1 + ' mm')}. ما دقتها؟`, `A vernier has ${n} divisions with a total length of ${ltr(n - 1 + ' mm')}. What is its least count?`)}</p>`, why: eq(`1 − ${n - 1}/${n} = 1/${n} = <b>${lc} mm</b>`) }),
            () => Object.assign(mix(A(P), [A(P + n), A(M * n + (k > 1 ? k - 1 : k + 1)), `${M}.${String(k).padStart(2, '0')} mm`, A(P - n), A(P + 2)]), { h: `<p class="q">${T(`صفر الورنية بعد الخط ${ltr(M + ' mm')}، والخط رقم ${k} هو المنطبق، والدقة ${ltr(lc + ' mm')}. كم القراءة؟`, `The vernier zero is just past the ${ltr(M + ' mm')} line, line number ${k} matches, and the least count is ${ltr(lc + ' mm')}. What is the reading?`)}</p>`, why: eq(`${M} + ${k} × ${lc} = <b>${A(P)}</b>`) }),
            () => { const e = (rnd(2) ? 1 : -1) * (1 + rnd(4)); return Object.assign(mix(A(P - e), [A(P + e), A(P), A(P - 2 * e)]), { h: `<p class="q">${T(`قراءة القدمة ${ltr(A(P))}، وخطأ الصفر ${ltr((e > 0 ? '+' : '') + A(e))}. ما القياس الصحيح؟`, `The caliper reads ${ltr(A(P))} and its zero error is ${ltr((e > 0 ? '+' : '') + A(e))}. What is the true size?`)}</p>`, why: eq(`${vf(P, n)} − (${e > 0 ? '+' : ''}${vf(e, n)}) = <b>${A(P - e)}</b>`) }); },
            () => { const L = [[T('القطر الخارجي لبرغي', 'the outside diameter of a bolt'), 0], [T('القطر الداخلي لأنبوب', 'the bore of a pipe'), 1], [T('عمق ثقب', 'the depth of a hole'), 2], [T('سُمك صفيحة', 'the thickness of a plate'), 0]], [t, i] = pick(L), V = VPART(); return Object.assign(mix(V[i][0], [V[0][0], V[1][0], V[2][0], V[5][0]].filter(x => x !== V[i][0])), { h: `<p class="q">${T(`أي جزء من القدمة نقيس به ${t}؟`, `Which part of the caliper measures ${t}?`)}</p>`, why: V[i][1] }); },
            () => { const m = 2 + rnd(9), j = 1 + rnd(9), Q = m * 10 + j, B = x => vmm(x, 10); return Object.assign(mix(B(Q), [B(Q + 1), B(Q - 1), B(Q + 10), B(Q - 10)].sort(() => Math.random() - 0.5)), { h: `<p class="q">${T('ما قراءة هذه القدمة؟ دقتها 0.1 mm', 'What does this caliper read? Its least count is 0.1 mm')}</p><div class="ws-lz still">${lensSVG({ n: 10, P: Q, z: 24, c: Q / 10 + 5.6, hi: 0 })}</div>`, why: T(`آخر خط قبل الصفر ${ltr(m + ' mm')}، والخط المنطبق رقمه ${j}:`, `The last line before the zero is ${ltr(m + ' mm')}, and line ${j} matches:`) + eq(`${m} + ${j} × 0.1 = <b>${B(Q)}</b>`) }); }
        ])();
    }

    // ===================================================================== السلامة والمطافئ
    const sfDefs = () => '<defs>' + lin('sfF1', [[0, '#fbbf24', 0.75], [0.45, '#f97316'], [1, '#dc2626']]) + lin('sfF2', [[0, '#fff3b0'], [0.5, '#fde047'], [1, '#fb923c']]) + lin('sfF3', [[0, '#ffffff'], [0.6, '#e0f2fe'], [1, '#93c5fd']]) +
        lin('sfR', [[0, '#7f1d1d'], [0.2, '#ef4444'], [0.36, '#fecaca'], [0.5, '#ef4444'], [1, '#7f1d1d']], 1) + lin('sfM', [[0, '#64748b'], [0.35, '#f1f5f9'], [1, '#475569']], 1) + lin('sfW', [[0, '#8a5a2b'], [0.5, '#c08a4e'], [1, '#6b4320']]) + rad('sfG', [[0, '#fdba74', 0.85], [1, '#f97316', 0]], 0.5, 0.5, 0.5) + '</defs>';
    // لسان لهب حول (x،0) قاعدته تحت، ولهب كامل (ألسنة برّه وجوه). mg لهب المعادن الأبيض
    const tongue = (x, w, h, c, d) => `<path class="sf-t" style="animation-delay:-${d}s" fill="url(#${c})" d="M${x} 0C${f1(x - w * 0.75)} 0 ${f1(x - w * 0.62)} ${f1(-h * 0.42)} ${f1(x - w * 0.2)} ${f1(-h * 0.62)}C${f1(x - w * 0.02)} ${f1(-h * 0.72)} ${f1(x - w * 0.1)} ${f1(-h * 0.9)} ${f1(x + w * 0.04)} ${f1(-h)}C${f1(x + w * 0.16)} ${f1(-h * 0.8)} ${f1(x + w * 0.62)} ${f1(-h * 0.62)} ${f1(x + w * 0.58)} ${f1(-h * 0.28)}C${f1(x + w * 0.56)} ${f1(-h * 0.1)} ${f1(x + w * 0.3)} 0 ${x} 0Z"/>`;
    const blaze = (w, h, mg) => { const a = mg ? 'sfF3' : 'sfF1', b = mg ? 'sfF3' : 'sfF2'; return tongue(-w * 0.28, w * 0.5, h * 0.7, a, 0.2) + tongue(w * 0.28, w * 0.5, h * 0.78, a, 0.5) + tongue(0, w * 0.72, h, a, 0) + tongue(-w * 0.18, w * 0.27, h * 0.4, b, 0.35) + tongue(w * 0.2, w * 0.27, h * 0.46, b, 0.7) + tongue(0, w * 0.42, h * 0.62, b, 0.15); };
    const smoke = (x, y, n) => [0, 1, 2].slice(0, n || 3).map(i => `<circle class="sf-sm" style="animation-delay:${i * 0.8}s" cx="${x + (i - 1) * 9}" cy="${y}" r="${9 + i * 3}"/>`).join('');
    // المطافئ: الاسم، ومختصر الشريط، ولونه، وكيف تطفئ
    const EXT = () => [
        ['w', T('ماء', 'Water'), 'H₂O', '#dc2626', T('تبريد', 'cooling')], ['m', T('رغوة', 'Foam'), 'FOAM', '#d8c48f', T('خنق وتبريد', 'smothering and cooling')], ['p', T('بودرة جافة', 'Dry powder'), 'ABC', '#2563eb', T('إيقاف تفاعل الاحتراق', 'stopping the reaction')],
        ['g', T('ثاني أكسيد الكربون', 'Carbon dioxide'), 'CO₂', '#111827', T('خنق', 'smothering')], ['k', T('كيميائي رطب', 'Wet chemical'), 'WET', '#eab308', T('طبقة عازلة وتبريد', 'a sealing layer and cooling')], ['s', T('بودرة المعادن', 'Metal powder'), 'D', '#7c3aed', T('عزل المعدن عن الهواء', 'sealing the metal from air')]
    ];
    // الحرائق: [الحرف، الاسم، أمثلة، مكان اللهب [x، y، عرض، طول]]
    const FIRES = () => [
        ['a', 'A', T('مواد صلبة', 'Solids'), T('خشب وورق وقماش', 'wood, paper, cloth'), [112, 134, 84, 86]], ['b', 'B', T('سوائل', 'Liquids'), T('بنزين وأصباغ ومذيبات', 'petrol, paint, solvents'), [128, 156, 100, 88]], ['c', 'C', T('غازات', 'Gases'), T('غاز الطبخ', 'cooking gas'), [112, 76, 46, 58]],
        ['d', 'D', T('معادن', 'Metals'), T('برادة المغنيسيوم والألمنيوم', 'magnesium and aluminium swarf'), [112, 142, 78, 74]], ['e', T('كهرباء', 'Electrical'), T('كهرباء', 'Electrical'), T('لوحة أو جهاز كهربائي', 'a panel or an appliance'), [112, 104, 62, 72]], ['f', 'F', T('زيت الطبخ', 'Cooking oil'), T('مقلاة أو قلاية', 'a pan or a fryer'), [106, 118, 70, 82]]
    ];
    // الشيء اللي يحترق (القاعدة y = 166)
    const BURN = {
        a: '<ellipse cx="112" cy="167" rx="66" ry="6" fill="#000" opacity=".25"/><g stroke="#4a2c12" stroke-width="1"><rect x="62" y="146" width="100" height="19" rx="9" fill="url(#sfW)"/><rect x="74" y="128" width="78" height="19" rx="9" fill="url(#sfW)"/></g><g fill="#e8c79a" stroke="#6b4320"><circle cx="70" cy="155.500" r="8"/><circle cx="82" cy="137.500" r="8"/></g><g fill="none" stroke="#a9763f"><circle cx="70" cy="155.500" r="4"/><circle cx="82" cy="137.500" r="4"/></g><path d="M150 165l26 -11l8 11z" fill="#f8fafc" stroke="#94a3b8" stroke-width=".8"/>',
        b: '<ellipse cx="128" cy="163" rx="74" ry="8" fill="#b45309" opacity=".85"/><ellipse cx="112" cy="161" rx="34" ry="3" fill="#fcd34d" opacity=".5"/><g transform="rotate(-78 60 150)"><rect x="42" y="122" width="38" height="48" rx="6" fill="url(#sfR)" stroke="#7f1d1d"/><path d="M50 122v-8h14v8" fill="none" stroke="#7f1d1d" stroke-width="4"/><path d="M49 134l24 26M73 134l-24 26" stroke="#7f1d1d" stroke-width="2.500" opacity=".6"/></g>',
        c: '<ellipse cx="112" cy="167" rx="34" ry="5" fill="#000" opacity=".25"/><rect x="86" y="96" width="52" height="70" rx="16" fill="url(#sfM)" stroke="#334155"/><rect x="86" y="118" width="52" height="20" fill="#ea580c"/><rect x="92" y="160" width="40" height="7" rx="2" fill="#334155"/><path d="M97 96v-10q0 -5 5 -5h20q5 0 5 5v10" fill="none" stroke="#475569" stroke-width="4"/><rect x="106" y="78" width="12" height="18" rx="2" fill="#ca8a04"/>',
        d: '<ellipse cx="112" cy="167" rx="58" ry="5" fill="#000" opacity=".25"/><path d="M60 166Q74 146 92 142Q104 130 118 138Q140 142 152 154L166 166Z" fill="#94a3b8" stroke="#475569"/><path d="M76 160q6 -10 12 0t12 0M104 150q6 -10 12 0t12 0M124 162q5 -8 10 0t10 0M92 164q4 -7 8 0" fill="none" stroke="#f1f5f9" stroke-width="2"/>',
        e: '<rect x="72" y="66" width="80" height="100" rx="6" fill="#cbd5e1" stroke="#475569" stroke-width="1.500"/><rect x="80" y="74" width="64" height="84" rx="3" fill="#475569"/><g fill="#f1f5f9"><rect x="86" y="82" width="12" height="22" rx="2"/><rect x="102" y="82" width="12" height="22" rx="2"/><rect x="118" y="82" width="12" height="22" rx="2"/></g><g fill="#0f172a"><rect x="89" y="86" width="6" height="8"/><rect x="105" y="86" width="6" height="8"/><rect x="121" y="86" width="6" height="8"/></g><path d="M92 104v30q0 8 8 8h20M108 104v20M124 104v44" fill="none" stroke="#dc2626" stroke-width="2.500"/><path d="M112 66V44" stroke="#475569" stroke-width="5"/>',
        f: '<rect x="50" y="136" width="124" height="30" rx="5" fill="#cbd5e1" stroke="#475569"/><rect x="50" y="136" width="124" height="6" fill="#334155"/><g fill="#1e293b"><circle cx="74" cy="155" r="5"/><circle cx="96" cy="155" r="5"/><circle cx="118" cy="155" r="5"/></g><path d="M66 116H146L138 135H74Z" fill="#334155" stroke="#0f172a"/><path d="M146 119l44 -9v7l-45 8z" fill="#1e293b"/><ellipse cx="106" cy="117" rx="39" ry="4.500" fill="#d97706"/>'
    };
    // مطفأة قاعدتها (x، y). pin: 1 المسمار بمكانه. nz رأس الخرطوم
    function extG(x, y, t, o) {
        const e = EXT().find(z => z[0] === t), [nx, ny] = (o && o.nz) || [x - 40, y - 52], horn = t === 'g';
        let s = `<ellipse cx="${x}" cy="${y + 1}" rx="22" ry="4" fill="#000" opacity=".28"/><path d="M${x - 5} ${y - 84}Q${x - 26} ${y - 92} ${x - 28} ${y - 72}T${nx + 8} ${ny + 2}" fill="none" stroke="#1f2937" stroke-width="5" stroke-linecap="round"/>`;
        s += `<rect x="${x - 17}" y="${y - 74}" width="34" height="74" rx="10" fill="url(#sfR)" stroke="#7f1d1d"/><rect x="${x - 17}" y="${y - 54}" width="34" height="17" fill="${e[3]}"/>` + txt(x, y - 42, e[2], 'sf-bn') + `<rect x="${x - 7}" y="${y - 83}" width="14" height="11" rx="2" fill="url(#sfM)" stroke="#475569"/>`;
        s += `<path d="M${x - 4} ${y - 84}h26q4 0 3 4l-1 3h-28z" fill="#334155"/><path d="M${x - 4} ${y - 90}l27 -${o && o.press ? 1 : 7}q4 0 3 4l-2 3l-28 6z" fill="#475569"/>` + (horn ? '' : `<circle cx="${x + 12}" cy="${y - 66}" r="5" fill="#f8fafc" stroke="#334155"/><path d="M${x + 12} ${y - 66}l2.500 -3" stroke="#16a34a" stroke-width="1.500"/>`);
        if (o && o.pin) s += `<g class="sf-pin" data-pin role="button" tabindex="0" aria-label="${T('اسحب مسمار الأمان', 'Pull the safety pin')}"><circle cx="${x + 26}" cy="${y - 86}" r="17" fill="transparent"/><path d="M${x + 4} ${y - 86}h16" stroke="#facc15" stroke-width="3"/><circle cx="${x + 26}" cy="${y - 86}" r="6" fill="none" stroke="#facc15" stroke-width="3"/></g>`;
        const a = o && o.to ? Math.atan2(o.to[1] - ny, o.to[0] - nx) * 180 / Math.PI : 172;
        return s + `<g data-nz transform="translate(${nx} ${ny}) rotate(${f1(a)})">${horn ? '<path d="M-8 -4H2L20 -10V10L2 4H-8Z" fill="#111827" stroke="#475569"/>' : '<path d="M-8 -4H8L16 -3V3L8 4H-8Z" fill="#111827" stroke="#475569"/>'}</g>`;
    }
    const AGENT = { w: ['#7dd3fc', 0.75], m: ['#fdf6e0', 0.95], p: ['#dbeafe', 0.9], g: ['#f1f5f9', 0.8], k: ['#fef08a', 0.85], s: ['#ddd6fe', 0.9] };
    const jet = (t, n, to, w) => { const [c, o] = AGENT[t], a = Math.atan2(to[1] - n[1], to[0] - n[0]), p = [-Math.sin(a), Math.cos(a)], W = w || (t === 'w' ? 7 : 17), s = [n[0] + 15 * Math.cos(a), n[1] + 15 * Math.sin(a)]; return `M${f1(s[0] + p[0] * 2)} ${f1(s[1] + p[1] * 2)}L${f1(to[0] + p[0] * W)} ${f1(to[1] + p[1] * W)}L${f1(to[0] - p[0] * W)} ${f1(to[1] - p[1] * W)}L${f1(s[0] - p[0] * 2)} ${f1(s[1] - p[1] * 2)}Z` + '|' + c + '|' + o; };
    // الحكم: 3 الأنسب، 2 مناسبة، 1 عند الضرورة، 0 لا تنفع، −1 خطر. والشرح لكل حريق ويّه كل مطفأة
    const FX = () => ({
        a: { w: [3, T('الماء يبرّد المادة الصلبة وينفذ إلى داخلها، فلا يعود الجمر إلى الاشتعال.', 'Water cools the solid and soaks into it, so the embers do not catch fire again.')], m: [2, T('الرغوة تبرّد السطح وتمنع عنه الهواء.', 'Foam cools the surface and keeps the air away.')], p: [2, T('البودرة توقف اللهب بسرعة، لكنها لا تبرّد: راقب الجمر حتى لا يشتعل ثانية.', 'Powder knocks the flames down quickly but does not cool: watch the embers in case they reignite.')], g: [1, T('يطفئ اللهب الظاهر فقط ولا يبرّد، فيشتعل الجمر ثانية.', 'It puts out the visible flames only and does not cool, so the embers reignite.')], k: [2, T('يصلح للمواد الصلبة أيضًا، لكنه مصنوع أساسًا لزيوت الطبخ.', 'It works on solids too, but it is made mainly for cooking oil.')], s: [0, T('هذه البودرة مصنوعة للمعادن المشتعلة فقط.', 'This powder is made for burning metals only.')] },
        b: { w: [-1, T('الوقود أخف من الماء، فيطفو فوقه وينتشر الحريق معه.', 'Fuel is lighter than water, so it floats on top and the fire spreads with it.')], m: [3, T('الرغوة تغطي سطح السائل، فتحبس أبخرته وتمنع عنه الهواء.', 'Foam covers the surface, holding the vapour in and keeping the air out.')], p: [2, T('البودرة توقف تفاعل الاحتراق بسرعة.', 'Powder stops the burning reaction quickly.')], g: [2, T('يخنق اللهب في المساحة الصغيرة. وغادر المكان بعدها، لأنه يقلل الأوكسجين.', 'It smothers the fire in a small space. Leave afterwards, because it lowers the oxygen.')], k: [0, T('مصنوع لزيوت الطبخ، لا لسوائل الوقود.', 'Made for cooking oil, not for fuels.')], s: [0, T('مصنوعة للمعادن المشتعلة فقط.', 'Made for burning metals only.')] },
        c: { w: [0, T('الماء لا يطفئ غازًا متدفقًا. أغلق الصمام أولًا، والماء يفيد في تبريد الأسطوانة من بعيد فقط.', 'Water cannot put out flowing gas. Close the valve first; water only helps to cool the cylinder from a distance.')], m: [0, T('الرغوة لا تستطيع أن تغطي غازًا متدفقًا.', 'Foam cannot cover a stream of gas.')], p: [3, T('أغلق الصمام إن استطعت، فهذا هو الإطفاء الحقيقي، والبودرة توقف اللهب.', 'Close the valve if you can: that is what really stops the fire, and powder knocks the flame down.')], g: [0, T('قد ينطفئ اللهب، لكن الغاز يبقى يتسرب ويتجمع، وقد ينفجر.', 'The flame may go out, but the gas keeps leaking, collects and may explode.')], k: [0, T('مصنوع لزيوت الطبخ فقط.', 'Made for cooking oil only.')], s: [0, T('مصنوعة للمعادن المشتعلة فقط.', 'Made for burning metals only.')] },
        d: { w: [-1, T('المعدن المشتعل يحلل الماء ويطلق غاز الهيدروجين، فيشتد الحريق وقد ينفجر.', 'Burning metal splits water and releases hydrogen, so the fire flares and may explode.')], m: [-1, T('الرغوة معظمها ماء، ففيها الخطر نفسه.', 'Foam is mostly water, so it carries the same danger.')], p: [0, T('البودرة العادية لا تكفي للمعادن، واندفاعها ينثر البرادة المشتعلة.', 'Ordinary powder is not enough for metals, and its force scatters the burning swarf.')], g: [-1, T('المغنيسيوم المشتعل يأخذ الأوكسجين من الغاز نفسه، فيستمر بالاشتعال.', 'Burning magnesium takes oxygen from the gas itself and keeps burning.')], k: [-1, T('محلول مائي، وفيه خطر الماء نفسه.', 'It is a water solution, with the same danger as water.')], s: [3, T('بودرة خاصة تغطي المعدن وتعزله عن الهواء. ضعها بهدوء من غير أن تنثر البرادة.', 'A special powder that covers the metal and seals it from the air. Apply it gently, without scattering the swarf.')] },
        e: { w: [-1, T('الماء يوصل الكهرباء، فيصعق من يحمل المطفأة.', 'Water conducts electricity and can shock the person holding the extinguisher.')], m: [-1, T('الرغوة فيها ماء، فهي توصل الكهرباء أيضًا.', 'Foam contains water, so it conducts too.')], p: [2, T('لا توصل الكهرباء، لكنها تترك غبارًا يتلف الأجهزة.', 'It does not conduct, but it leaves a dust that damages equipment.')], g: [3, T('لا يوصل الكهرباء ولا يترك أثرًا على الأجهزة.', 'It does not conduct electricity and leaves nothing on the equipment.')], k: [-1, T('محلول مائي يوصل الكهرباء.', 'It is a water solution and conducts electricity.')], s: [0, T('مصنوعة للمعادن المشتعلة فقط.', 'Made for burning metals only.')] },
        f: { w: [-1, T('يتبخر الماء فجأة تحت الزيت، فيقذف الزيت المشتعل في كل مكان.', 'Water flashes to steam under the oil and throws burning oil everywhere.')], m: [-1, T('الرغوة فيها ماء، فتقذف الزيت المشتعل أيضًا.', 'Foam contains water, so it throws burning oil too.')], p: [0, T('ينطفئ اللهب لحظة، ثم يشتعل الزيت ثانية لأنه ما زال ساخنًا.', 'The flame goes out for a moment, then the oil reignites because it is still hot.')], g: [0, T('اندفاعه ينثر الزيت، ولا يبرّده فيشتعل ثانية.', 'Its force splashes the oil, and it does not cool it, so it reignites.')], k: [3, T('يكوّن فوق الزيت طبقة تشبه الصابون تعزله عن الهواء وتبرّده.', 'It forms a soap-like layer on the oil that seals it from the air and cools it.')], s: [0, T('مصنوعة للمعادن المشتعلة فقط.', 'Made for burning metals only.')] }
    });
    const FTIP = () => ({ a: T('تأكد في النهاية أن الجمر برد تمامًا.', 'At the end, make sure the embers are completely cold.'), b: T('ابدأ من الحافة القريبة منك، ولا توجّه المطفأة إلى وسط السائل حتى لا يتناثر.', 'Start at the edge nearest to you, and do not aim into the middle of the liquid or it will splash.'), c: T('إذا لم تستطع إغلاق الصمام فأخلِ المكان واتصل بالدفاع المدني 115.', 'If you cannot close the valve, clear the area and call civil defence on 115.'), d: T('لا تلمس البرادة ولا تحركها، واستعمل رملًا جافًا تمامًا إذا لم توجد البودرة الخاصة.', 'Do not touch or move the swarf; use completely dry sand if there is no special powder.'), e: T('أول خطوة دائمًا فصل التيار من المصدر. وبعد فصله يصبح حريق مواد صلبة.', 'The first step is always to cut the power at the source. After that it is a fire of solids.'), f: T('للمقلاة الصغيرة: أطفئ الطباخ وغطّها بغطاء معدني أو ببطانية حريق، ولا تحملها.', 'For a small pan: turn off the stove and cover it with a metal lid or a fire blanket; do not carry it.') });
    const VDT = () => ({ 3: [T('الأنسب', 'Best choice'), 'ok'], 2: [T('مناسبة', 'Suitable'), 'ok'], 1: [T('عند الضرورة فقط', 'Only if nothing else'), 'warn'], 0: [T('لا تنفع', 'No use'), 'bad'], '-1': [T('خطر! لا تستعملها', 'Danger! Do not use it'), 'bad'] });
    const miniExt = t => `<svg class="lsv" viewBox="0 0 44 62" aria-hidden="true"><rect x="10" y="16" width="24" height="44" rx="7" fill="url(#sfR)" stroke="#7f1d1d"/><rect x="10" y="28" width="24" height="13" fill="${EXT().find(z => z[0] === t)[3]}"/>${txt(22, 37.5, EXT().find(z => z[0] === t)[2], 'sf-bn sm')}<rect x="17" y="10" width="10" height="7" rx="1.500" fill="url(#sfM)"/><path d="M19 9h17M19 6l17 -4" stroke="#475569" stroke-width="3" stroke-linecap="round"/></svg>`;
    const miniFire = f => { const [, , , , [x, y, w, h]] = FIRES().find(z => z[0] === f); return `<svg class="lsv" viewBox="40 34 150 138" aria-hidden="true">${BURN[f]}<g transform="translate(${x} ${y}) scale(.8)">${blaze(w, h, f === 'd')}</g></svg>`; };
    function extTab(b) {
        const q = S.wsfx = S.wsfx || { f: 'e', x: '', off: 0, z: {} };
        b.innerHTML = `<div class="card lab-bench"><div class="sf-sc" data-ch></div><p class="ws-ms" data-ms role="status"></p></div>` + card(T('ما الذي يحترق؟', 'What is burning?'), `<div class="sf-pk" data-fs>${FIRES().map(f => `<button data-f="${f[0]}">${miniFire(f[0])}<b>${f[2]}</b><span>${f[3]}</span></button>`).join('')}</div>`, { cls: 'lab-ctl' }) + card(T('اختر المطفأة', 'Choose the extinguisher'), `<div class="sf-pk ex" data-es>${EXT().map(e => `<button data-e="${e[0]}">${miniExt(e[0])}<b>${e[1]}</b><span>${e[4]}</span></button>`).join('')}</div>`, { cls: 'lab-ctl' }) +
            card(T('ماذا نفعل؟', 'What do we do?'), '<div data-st></div>', { side: 1, cls: 'lab-res' }) + card(T('الجدول الكامل', 'The full table'), `<table class="lab-tbl sf-mx"><tr><th></th>${FIRES().map(f => `<th>${f[0] === 'e' ? I('zap') : `<b class="ltr">${f[1]}</b>`}<span>${f[2]}</span></th>`).join('')}</tr>${EXT().map(e => `<tr><th>${e[1]}</th>${FIRES().map(f => { const v = FX()[f[0]][e[0]][0]; return `<td><button data-m="${f[0]}${e[0]}" class="v${v < 0 ? 'x' : v}" aria-label="${plain(e[1])} · ${plain(f[2])}: ${plain(VDT()[v][0])}">${v > 1 ? '✓' : v === 1 ? '~' : v ? '!' : '×'}</button></td>`; }).join('')}</tr>`).join('')}</table><p class="sf-lg"><span><i class="v3">✓</i>${T('مناسبة', 'Suitable')}</span><span><i class="v1">~</i>${T('عند الضرورة', 'If nothing else')}</span><span><i class="v0">×</i>${T('لا تنفع', 'No use')}</span><span><i class="vx">!</i>${T('خطر', 'Danger')}</span></p><p class="faint">${T('الحروف على المطافئ حسب التصنيف الأوروبي. في التصنيف الأمريكي الحرف C للكهرباء والحرف K لزيوت الطبخ، فاقرأ الملصق دائمًا.', 'The letters follow the European classes. In the American system C means electrical and K means cooking oil, so always read the label.')}</p>`) +
            card(TEST(), '<div data-quiz></div>', { pic: 'safety' });
        const draw = () => {
            const F = FIRES().find(z => z[0] === q.f), [x, y, w, h] = F[4], v = q.x ? FX()[q.f][q.x] : null, live = q.f === 'e' && !q.off, wait = v && live && v[0] > 0, k = !v ? 1 : wait ? 1 : v[0] > 1 ? 0 : v[0] === 1 ? 0.45 : v[0] === 0 ? 0.92 : 1.4, nz = [264, 112], to = [x + 14, q.f === 'c' ? y + 2 : y - 6];
            let s = svgOpen(360, 184, T('مشهد الحريق', 'The fire scene'), 'sf-v') + sfDefs() + '<rect class="sf-wall" width="360" height="184"/><rect class="sf-floor" y="150" width="360" height="34"/>';
            s += `<circle data-gl cx="${x}" cy="${y - h * 0.4}" r="${h}" fill="url(#sfG)" opacity="${k ? 0.9 : 0}"/>` + BURN[q.f];
            s += `<g transform="translate(${x} ${y})"><g class="sf-fl" data-fl>${blaze(w, h, q.f === 'd')}</g></g>` + (v && k === 0 ? smoke(x, y - 20) : '');
            if (v && !wait) { const [p, c, o] = jet(q.x, nz, to).split('|'); s += `<path class="sf-jet" d="${p}" fill="${c}" opacity="${o}"/>`; }
            if (v && v[0] < 0 && !wait) s += `<path class="sf-bm" d="M${x} ${y - h * 0.5 - 30}l9 16l19 -8l-7 19l20 6l-20 8l7 19l-19 -8l-9 17l-9 -17l-19 8l7 -19l-20 -8l20 -6l-7 -19l19 8z"/>`;
            if (q.f === 'e') s += `<g class="sf-brk" data-off role="switch" tabindex="0" aria-checked="${!q.off}" aria-label="${T('قاطع التيار', 'Power breaker')}"><rect x="182" y="52" width="34" height="52" rx="6" fill="#f8fafc" stroke="#64748b"/><rect x="191" y="59" width="16" height="29" rx="3" fill="#1f2937"/><rect x="193" y="${q.off ? 74 : 61}" width="12" height="12" rx="2" fill="${q.off ? '#ef4444' : '#22c55e'}"/>${txt(199, 99.5, q.off ? 'OFF' : 'ON', 'sf-of')}</g>`;
            if (q.f === 'e' && !q.off) s += '<path class="ws-fk" d="M130 62l-7 13h9l-8 15" fill="none" stroke="#fde047" stroke-width="3" stroke-linejoin="round"/>';
            s += extG(312, 170, q.x || 'g', { nz, to, press: v && !wait }) + '</svg>';
            b.querySelector('[data-ch]').innerHTML = s;
            const fl = b.querySelector('[data-fl]'); fl.style.transform = 'scale(1)'; if (k !== 1) { if (motionOn()) requestAnimationFrame(() => requestAnimationFrame(() => { fl.style.transform = `scale(${k})`; })); else fl.style.transform = `scale(${k})`; }
            const m = b.querySelector('[data-ms]'), d = v && VDT()[v[0]];
            m.className = 'ws-ms' + (!v ? '' : wait ? ' bad' : ' ' + d[1]);
            m.innerHTML = !v ? (q.f === 'e' ? T('لوحة كهربائية تحترق. ابدأ بالقاطع، ثم اختر المطفأة.', 'An electrical panel is on fire. Start with the breaker, then choose the extinguisher.') : T(`حريق ${F[2]}: ${F[3]}. اختر المطفأة وشاهد النتيجة.`, `${F[2]} fire: ${F[3]}. Choose an extinguisher and see what happens.`)) : wait ? T('توقف! التيار ما زال يعمل. اضغط على القاطع وافصله أولًا.', 'Stop! The power is still on. Tap the breaker and switch it off first.') : `<b>${d[0]}:</b> ${v[1]}`;
            const best = EXT().filter(e => FX()[q.f][e[0]][0] >= 2).sort((a, c) => FX()[q.f][c[0]][0] - FX()[q.f][a[0]][0]), no = EXT().filter(e => FX()[q.f][e[0]][0] < 0);
            b.querySelector('[data-st]').innerHTML = steps([[T(`نوع الحريق: <b>${F[2]}</b> (${F[3]}).`, `Type of fire: <b>${F[2]}</b> (${F[3]}).`)], q.f === 'e' ? [T('نفصل التيار من القاطع قبل أي شيء.', 'Cut the power at the breaker before anything else.')] : q.f === 'c' ? [T('نغلق صمام الأسطوانة إن كان الوصول إليه آمنًا.', 'Close the cylinder valve if it is safe to reach it.')] : q.f === 'f' ? [T('نطفئ مصدر الحرارة، ولا نحرك المقلاة.', 'Turn off the heat and do not move the pan.')] : null, [T(`المطفأة المناسبة: <b>${best.map(e => e[1]).join('، ')}</b>.`, `Suitable extinguishers: <b>${best.map(e => e[1]).join(', ')}</b>.`)], no.length ? [T(`ممنوع: <b>${no.map(e => e[1]).join('، ')}</b>.`, `Never use: <b>${no.map(e => e[1]).join(', ')}</b>.`)] : null, [FTIP()[q.f]]]);
            b.querySelectorAll('[data-f]').forEach(e => e.classList.toggle('on', e.getAttribute('data-f') === q.f)); b.querySelectorAll('[data-e]').forEach(e => e.classList.toggle('on', e.getAttribute('data-e') === q.x)); b.querySelectorAll('[data-m]').forEach(e => e.classList.toggle('on', e.getAttribute('data-m') === q.f + q.x));
        };
        const off = () => { q.off = q.off ? 0 : 1; draw(); };
        b.addEventListener('click', e => { const f = e.target.closest('[data-f]'), x = e.target.closest('[data-e]'), m = e.target.closest('[data-m]'); if (e.target.closest('[data-off]')) off(); else if (f) { q.f = f.getAttribute('data-f'); q.x = ''; q.off = 0; draw(); } else if (x) { q.x = x.getAttribute('data-e'); draw(); } else if (m) { const k = m.getAttribute('data-m'); if (q.f !== k[0]) q.off = 0; q.f = k[0]; q.x = k[1]; draw(); } });
        b.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('[data-off]')) { e.preventDefault(); off(); const n = b.querySelector('[data-off]'); if (n) n.focus({ preventScroll: true }); } });
        quizBox(b.querySelector('[data-quiz]'), q.z, safeQuiz);
        draw();
    }

    // ===== تدريب على المطفأة: اسحب، وجّه، اضغط، حرّك =====
    const GX = [52, 78, 104, 130, 156, 182], GY = 172, GN = [262, 112], PASS = () => [T('اسحب المسمار', 'Pull the pin'), T('وجّه إلى القاعدة', 'Aim at the base'), T('اضغط المقبض', 'Squeeze the lever'), T('حرّك يمينًا ويسارًا', 'Sweep side to side')];
    function drillTab(b) {
        const best = () => +lsGet('lab:drill:v1') || 0;
        let q, raf = 0, last = 0;
        const fresh = () => { q = { f: GX.map(() => 1), heat: GX.map(() => 0), pin: 1, on: 0, ax: 118, ay: 96, ch: 100, t: 0, end: '', seen: {}, high: 0, base: 0 }; };
        b.innerHTML = `<div class="card lab-bench"><div class="sf-sc sf-dr" data-ch tabindex="0" role="application" aria-label="${T('تدريب المطفأة: الأسهم للتوجيه والمسافة للرش', 'Extinguisher drill: arrows aim, space sprays')}"></div><div class="sf-ch"><span>${T('المطفأة', 'Extinguisher')}</span><i><b data-ch-bar></b></i></div><p class="ws-ms" data-ms role="status"></p><ol class="sf-ps" data-ps>${PASS().map((t, i) => `<li><i>${i + 1}</i><span>${t}</span></li>`).join('')}</ol><div class="btns ws-nx"><button class="btn sm" data-pull>${T('اسحب المسمار', 'Pull the pin')}</button><button class="btn sm ghost" data-again>${IC.reset} ${T('من جديد', 'Again')}</button><span class="faint" data-best></span></div></div>` +
            card(T('متى تكافح الحريق بنفسك؟', 'When should you fight a fire yourself?'), `<ol class="lt-st">${[T('فقط إذا كان الحريق صغيرًا، والمخرج خلفك، ومعك المطفأة المناسبة.', 'Only when the fire is small, the exit is behind you and you have the right extinguisher.'), T('أنذر الآخرين أولًا، واتصل بالدفاع المدني على الرقم 115.', 'Warn the others first and call civil defence on 115.'), T('قف على بُعد مترين إلى ثلاثة أمتار، والدخان يتجه بعيدًا عنك.', 'Stand two to three metres away, with the smoke moving away from you.'), T('إذا فرغت المطفأة والحريق مستمر فاخرج فورًا وأغلق الباب خلفك.', 'If the extinguisher runs out and the fire is still burning, get out at once and close the door behind you.'), T('لا تستعمل المصعد، ولا ترجع لأخذ أغراضك.', 'Do not use the lift, and do not go back for your things.')].map(t => `<li><p>${t}</p></li>`).join('')}</ol>`, { side: 1, cls: 'lab-res' }) +
            card(TEST(), '<div data-quiz></div>', { pic: 'safety' });
        const box = b.querySelector('[data-ch]'), $ = s => box.querySelector(s);
        const say = () => {
            const m = b.querySelector('[data-ms]'), left = Math.round(q.ch);
            const [t, c] = q.end === 'win' ? [T(`انطفأ الحريق خلال ${ltr(q.t.toFixed(1) + ' s')} وبقي ${left}% من المطفأة. راقب المكان حتى لا يشتعل ثانية.`, `The fire is out in ${ltr(q.t.toFixed(1) + ' s')} with ${left}% left. Watch the spot in case it reignites.`), 'ok']
                : q.end === 'lose' ? [T('فرغت المطفأة والحريق مستمر. اخرج فورًا وأغلق الباب واتصل بالدفاع المدني 115.', 'The extinguisher is empty and the fire is still burning. Get out, close the door and call civil defence on 115.'), 'bad']
                    : q.pin ? [T('حريق صغير أمامك. اسحب مسمار الأمان أولًا، فالمقبض لا يعمل قبله.', 'There is a small fire in front of you. Pull the safety pin first; the lever will not move before that.'), '']
                        : q.on && q.ay < 138 ? [T('ترش أعلى اللهب! أنزل الفوهة إلى القاعدة، فهناك الوقود.', 'You are spraying the top of the flames! Lower the nozzle to the base, where the fuel is.'), 'bad']
                            : q.on ? [Object.keys(q.seen).length < 5 ? T('جيد. حرّك الفوهة يمينًا ويسارًا على طول القاعدة.', 'Good. Now sweep the nozzle side to side along the base.') : T('ممتاز، استمر حتى ينطفئ كل اللهب.', 'Excellent, keep going until every flame is out.'), 'ok']
                                : [T('ضع إصبعك على قاعدة اللهب واستمر بالضغط، ثم حرّكه يمينًا ويسارًا.', 'Press and hold on the base of the flames, then move from side to side.'), ''];
            if (m._t !== t) { m._t = t; m.className = 'ws-ms ' + c; m.innerHTML = t; }
            const ok = [!q.pin, q.base > 0.2, q.base > 0.2 || q.high > 0.2, Object.keys(q.seen).length >= 5], cur = ok.indexOf(false);
            b.querySelectorAll('[data-ps] li').forEach((e, i) => { const k = ok[i] ? 'ok' : i === cur ? 'on' : ''; if (e.className !== k) e.className = k; });
            b.querySelector('[data-ch-bar]').style.width = left + '%';
        };
        const paint = () => {
            q.f.forEach((v, i) => { const g = $(`[data-c="${i}"]`); g.setAttribute('transform', `translate(${GX[i]} ${GY}) scale(${f2(0.45 + 0.55 * v)} ${f2(Math.max(0.02, v))})`); g.setAttribute('opacity', v > 0.02 ? 1 : 0); });
            const sum = q.f.reduce((a, c) => a + c, 0) / GX.length; $('[data-gl]').setAttribute('opacity', f2(sum * 0.9)); $('[data-smk]').setAttribute('opacity', q.pin || sum > 0.92 ? 0 : 1);
            const j = $('[data-jet]'); if (q.on && !q.end) { j.setAttribute('d', jet('p', GN, [q.ax, q.ay], 17).split('|')[0]); j.setAttribute('opacity', 0.9); } else j.setAttribute('opacity', 0);
            $('[data-nz]').setAttribute('transform', `translate(${GN[0]} ${GN[1]}) rotate(${f1(Math.atan2(q.ay - GN[1], q.ax - GN[0]) * 180 / Math.PI)})`);
            const a = $('[data-aim]'); a.setAttribute('transform', `translate(${f1(q.ax)} ${f1(q.ay)})`); a.setAttribute('opacity', q.pin || q.end ? 0 : 1);
        };
        const draw = () => {
            let s = svgOpen(360, 206, T('حريق صغير ومطفأة بودرة', 'A small fire and a powder extinguisher'), 'sf-v') + sfDefs() + '<rect class="sf-wall" width="360" height="206"/><rect class="sf-floor" y="154" width="360" height="52"/>';
            s += '<circle data-gl cx="117" cy="134" r="104" fill="url(#sfG)"/><ellipse cx="117" cy="175" rx="92" ry="7" fill="#000" opacity=".3"/><g stroke="#4a2c12"><rect x="34" y="164" width="166" height="11" rx="5" fill="url(#sfW)"/><rect x="52" y="172" width="130" height="10" rx="5" fill="url(#sfW)"/></g>';
            s += `<g data-smk opacity="0">${smoke(96, 120, 2)}${smoke(150, 116, 2)}</g>` + GX.map((x, i) => `<g data-c="${i}">${blaze(38, [74, 92, 104, 98, 88, 70][i])}</g>`).join('');
            s += '<path class="sf-jet" data-jet fill="#dbeafe" opacity="0"/><g class="sf-aim" data-aim><circle r="11"/><path d="M-16 0h9M7 0h9M0 -16v9M0 7v9"/></g>' + extG(312, 188, 'p', { nz: GN, to: [q.ax, q.ay], pin: q.pin }) + '</svg>';
            box.innerHTML = s; box.classList.toggle('go', !q.pin && !q.end); paint(); say();
            b.querySelector('[data-pull]').disabled = !q.pin; const r = best(); b.querySelector('[data-best]').innerHTML = r ? T(`أفضل زمن: ${ltr(r.toFixed(1) + ' s')}`, `Best time: ${ltr(r.toFixed(1) + ' s')}`) : '';
        };
        const step = dt => {
            q.t += dt;
            if (q.on && q.ch > 0) {
                const low = q.ay >= 138; q.ch = Math.max(0, q.ch - dt * 7); if (low) q.base += dt; else q.high += dt;
                q.f = q.f.map((v, i) => { const d = (q.ax - GX[i]) / 18; if (low && Math.abs(d) < 0.8) q.seen[i] = 1; return v - dt * 2.1 * (low ? 1 : 0.1) * Math.exp(-d * d); });
            }
            // اللهب يكبر، ويرجع يشعل جاره إذا بقى قوي
            q.f = q.f.map((v, i) => { if (v > 0.03) return Math.min(1, v + dt * 0.08); const hot = Math.max(q.f[i - 1] || 0, q.f[i + 1] || 0) > 0.55; q.heat[i] = Math.max(0, q.heat[i] + dt * (hot ? 0.45 : -0.5)); if (q.heat[i] >= 1) { q.heat[i] = 0; return 0.16; } return 0; });
            if (q.f.every(v => v <= 0)) { q.end = 'win'; q.on = 0; const r = best(); if (!r || q.t < r) lsSet('lab:drill:v1', +q.t.toFixed(1)); draw(); } else if (q.ch <= 0) { q.end = 'lose'; q.on = 0; draw(); }
        };
        const run = now => { raf = 0; if (!box.isConnected || q.pin || q.end) return; const dt = Math.min(0.05, (now - last) / 1000); last = now; step(dt); if (!q.end) { paint(); say(); } go(); };
        const go = () => { if (!raf) raf = requestAnimationFrame(run); };
        const pull = () => { if (!q.pin) return; q.pin = 0; draw(); last = performance.now(); go(); };
        const aim = e => { const r = box.querySelector('svg').getBoundingClientRect(), k = 360 / r.width; q.ax = clamp((e.clientX - r.left) * k, 24, 232); q.ay = clamp((e.clientY - r.top) * k, 40, 184); };
        dragBox(box, e => { if (q.pin || q.end) return null; aim(e); q.on = 1; paint(); return { move: aim, end() { q.on = 0; paint(); say(); } }; });
        box.addEventListener('click', e => { if (e.target.closest('[data-pin]')) pull(); });
        box.addEventListener('keydown', e => {
            const k = e.key, m = { ArrowLeft: [-9, 0], ArrowRight: [9, 0], ArrowUp: [0, -9], ArrowDown: [0, 9] }[k];
            if (q.pin && (k === 'Enter' || k === ' ')) { e.preventDefault(); pull(); box.focus({ preventScroll: true }); return; }
            if (k === ' ' || k === 'Enter') { e.preventDefault(); if (!e.repeat && !q.end) { q.on = 1; paint(); } } else if (m && !q.pin) { e.preventDefault(); q.ax = clamp(q.ax + m[0], 24, 232); q.ay = clamp(q.ay + m[1], 40, 184); paint(); }
        });
        box.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') { q.on = 0; paint(); say(); } });
        b.addEventListener('click', e => { if (e.target.closest('[data-pull]')) pull(); else if (e.target.closest('[data-again]')) { fresh(); draw(); } });
        const Q = S.wsf2 = S.wsf2 || {}; quizBox(b.querySelector('[data-quiz]'), Q, safeQuiz);
        fresh(); draw();
    }
    // ===== مثلث الحريق =====
    const TRI = () => ({
        h: [T('الحرارة', 'Heat'), '#ef4444', T('التبريد', 'Cooling'), T('رش الماء على الخشب المشتعل', 'spraying water on burning wood')], o: [T('الأوكسجين', 'Oxygen'), '#0ea5e9', T('الخنق', 'Smothering'), T('غطاء المقلاة، وبطانية الحريق، وثاني أكسيد الكربون', 'a pan lid, a fire blanket, carbon dioxide')], u: [T('الوقود', 'Fuel'), '#f59e0b', T('إبعاد الوقود', 'Starving'), T('إغلاق صمام الغاز، وإبعاد المواد القابلة للاشتعال', 'closing the gas valve, moving combustibles away')]
    });
    function triTab(b) {
        const q = S.wsf3 = S.wsf3 || { h: 1, o: 1, u: 1, z: {} };
        b.innerHTML = `<div class="card lab-bench"><div class="sf-sc" data-ch></div><div class="sf-tg">${Object.entries(TRI()).map(([k, v]) => `<button data-s="${k}" style="--c:${v[1]}"><i></i>${v[0]}</button>`).join('')}</div><p class="ws-ms" data-ms role="status"></p></div>` +
            card(T('ثلاث طرائق للإطفاء', 'Three ways to put a fire out'), `<table class="lab-tbl sf-tb"><tr><th>${T('نزيل', 'Remove')}</th><th>${T('الطريقة', 'Method')}</th><th>${T('مثال', 'Example')}</th></tr>${Object.entries(TRI()).map(([k, v]) => `<tr data-r="${k}"><td>${v[0]}</td><td>${v[2]}</td><td>${v[3]}</td></tr>`).join('')}</table>`, { side: 1, cls: 'lab-res' }) + card(TEST(), '<div data-quiz></div>', { pic: 'safety' }) +
            idea(T('لا يبدأ الحريق ولا يستمر إلا إذا اجتمعت الثلاثة. لذلك تمنع الوقاية اجتماعها من الأساس: نبعد الوقود عن الحرارة والشرر.', 'A fire can neither start nor go on unless all three meet. Prevention therefore keeps them from meeting at all: keep fuel away from heat and sparks.'), T('ثلاثة أضلاع: أزل واحدًا فقط', 'Three sides: remove just one'));
        const P = { h: [[180, 24], [64, 190], [-0.82, -0.57]], o: [[180, 24], [296, 190], [0.82, -0.57]], u: [[64, 190], [296, 190], [0, 1]] };
        const draw = () => {
            const on = q.h && q.o && q.u, Q = TRI(); let s = svgOpen(360, 226, T('مثلث الحريق', 'The fire triangle'), 'sf-v') + sfDefs() + '<rect class="sf-wall" width="360" height="226"/>';
            if (on) s += '<circle cx="180" cy="134" r="78" fill="url(#sfG)"/>';
            s += `<g transform="translate(180 176)"><g class="sf-fl" style="transform:scale(${on ? 1 : 0})">${blaze(78, 96)}</g></g>` + (on ? '' : smoke(180, 146));
            Object.keys(P).forEach(k => { const [a, c, n] = P[k], d = q[k] ? 0 : 13, m = [(a[0] + c[0]) / 2 + n[0] * d, (a[1] + c[1]) / 2 + n[1] * d]; s += `<g class="sf-sd${q[k] ? '' : ' off'}" data-s="${k}" role="switch" tabindex="0" aria-checked="${!!q[k]}" aria-label="${Q[k][0]}" transform="translate(${f1(n[0] * d)} ${f1(n[1] * d)})"><path d="M${a[0]} ${a[1]}L${c[0]} ${c[1]}" stroke="transparent" stroke-width="40"/><path class="l" d="M${a[0]} ${a[1]}L${c[0]} ${c[1]}" stroke="${Q[k][1]}"/></g><g class="sf-lb" transform="translate(${f1(m[0])} ${f1(m[1])})"><rect x="-38" y="-13" width="76" height="26" rx="13" fill="${q[k] ? Q[k][1] : '#475569'}"/>${txt(0, 4.5, Q[k][0], 'n')}</g>`; });
            b.querySelector('[data-ch]').innerHTML = s + '</svg>';
            const off = Object.keys(P).filter(k => !q[k]), m = b.querySelector('[data-ms]');
            m.className = 'ws-ms' + (on ? '' : ' ok'); m.innerHTML = on ? T('الأضلاع الثلاثة موجودة، والحريق مستمر. اضغط على أي ضلع لتزيله.', 'All three sides are there and the fire goes on. Tap any side to remove it.') : off.length === 1 ? T(`انطفأ الحريق. أزلت ${Q[off[0]][0]}، وهذه طريقة <b>${Q[off[0]][2]}</b>، مثل: ${Q[off[0]][3]}.`, `The fire is out. You removed the ${Q[off[0]][0].toLowerCase()}: this is <b>${Q[off[0]][2].toLowerCase()}</b>, such as ${Q[off[0]][3]}.`) : T('يكفي أن نزيل ضلعًا واحدًا. أعد الأضلاع لترى الحريق يشتعل ثانية.', 'Removing one side is enough. Put the sides back to see the fire start again.');
            b.querySelectorAll('.sf-tg [data-s]').forEach(e => { const k = e.getAttribute('data-s'); e.classList.toggle('on', !!q[k]); e.setAttribute('aria-pressed', !!q[k]); });
            b.querySelectorAll('[data-r]').forEach(e => e.classList.toggle('cur', off.includes(e.getAttribute('data-r'))));
        };
        const flip = (e, key) => { const s = e.target.closest('[data-s]'); if (!s) return; if (key) e.preventDefault(); const k = s.getAttribute('data-s'), svg = s.tagName === 'g'; q[k] = q[k] ? 0 : 1; draw(); if (key && svg) { const n = b.querySelector(`g[data-s="${k}"]`); if (n) n.focus({ preventScroll: true }); } };
        b.addEventListener('click', e => flip(e)); b.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('g[data-s]')) flip(e, 1); });
        quizBox(b.querySelector('[data-quiz]'), q.z, safeQuiz);
        draw();
    }

    // ===== اكتشف المخاطر: ورشة فيها تسع مخالفات =====
    // [الاسم، المكان x، y، نصف القطر، الموضوع، الصنف، السبب، الإصابة، الوقاية]
    const HZ = () => { const C = T('ظرف عمل غير آمن', 'unsafe condition'), A = T('تصرف غير آمن', 'unsafe act'), M = T('خلل في الإدارة', 'management fault'), E = T('كهربائي', 'Electrical'), K = T('ميكانيكي', 'Mechanical'), P = T('فيزيائي', 'Physical'), H = T('كيميائي', 'Chemical'); return [
        ['el', 40, 74, 27, T('لوحة مفتوحة وسلك مكشوف', 'Open panel with a bare wire'), E, C, T('الصعق والحروق والحريق', 'electric shock, burns and fire'), T('فصل التيار، وعزل الأسلاك، وإغلاق اللوحة، والتأريض', 'cut the power, insulate the wires, close the panel, earth it')],
        ['me', 128, 118, 22, T('حجر جلخ بلا حاجز حماية', 'Grinding wheel without a guard'), K, C, T('الجروح والبتر وتطاير الشظايا', 'cuts, amputation and flying chips'), T('تركيب حاجز الحماية، وزر إيقاف للطوارئ، وصيانة دورية', 'fit the guard, an emergency stop and regular maintenance')],
        ['pp', 181, 70, 20, T('عامل بلا نظارات واقية', 'Worker without safety glasses'), K, A, T('إصابة العين بالشرر والبرادة', 'eye injuries from sparks and swarf'), T('لبس معدات الحماية الشخصية، والتدريب، والمتابعة', 'wear protective equipment, train and supervise')],
        ['ch', 232, 118, 20, T('عبوة كيميائية مفتوحة بلا ملصق', 'Open chemical bottle without a label'), H, C, T('حروق الجلد والتسمم بالأبخرة', 'skin burns and poisoning by fumes'), T('غطاء محكم وملصق واضح، وتهوية جيدة، وكمامة وقفازات', 'a tight lid, a clear label, good ventilation, mask and gloves')],
        ['fa', 272, 34, 22, T('صندوق ثقيل على حافة الرف', 'Heavy box on the edge of a shelf'), K, A, T('إصابة الرأس بسبب سقوطه', 'head injury when it falls'), T('خزن الأشياء الثقيلة في الأسفل، ولبس الخوذة', 'store heavy things low down and wear a helmet')],
        ['ex', 322, 168, 28, T('مخرج الطوارئ مسدود', 'Blocked emergency exit'), P, M, T('الاختناق والاحتجاز عند الحريق', 'being trapped and choked in a fire'), T('إبقاء المخارج والممرات خالية دائمًا', 'keep exits and walkways clear at all times')],
        ['no', 42, 196, 27, T('ضاغط هواء صوته عالٍ', 'Loud air compressor'), P, C, T('ضعف السمع والإجهاد', 'hearing loss and stress'), T('عزل الآلة أو إبعادها، وواقيات الأذن، وتقليل مدة التعرض', 'enclose or move the machine, ear protection, shorter exposure')],
        ['sl', 128, 244, 25, T('زيت مسكوب على الأرض', 'Oil spilled on the floor'), P, C, T('الانزلاق والكسور', 'slipping and fractures'), T('تنظيف الأرض فورًا، ووضع لافتة تحذير', 'clean the floor at once and put up a warning sign')],
        ['tr', 238, 244, 25, T('سلك ممدود في الممر', 'Cable lying across the walkway'), P, A, T('التعثر والسقوط', 'tripping and falling'), T('تثبيت الأسلاك على الجدار أو تغطيتها', 'fix cables to the wall or cover them')]
    ]; };
    const HCLS = () => [[T('فيزيائية', 'Physical'), T('الضوضاء والحرارة والإشعاع والأرض الزلقة', 'noise, heat, radiation, slippery floors')], [T('كيميائية', 'Chemical'), T('المواد السامة والحارقة والأبخرة', 'toxic and corrosive substances, fumes')], [T('بيولوجية', 'Biological'), T('الفيروسات والبكتيريا', 'viruses and bacteria')], [T('ميكانيكية', 'Mechanical'), T('الأجزاء المتحركة والحادة في الآلات', 'moving and sharp machine parts')], [T('كهربائية', 'Electrical'), T('الأسلاك المكشوفة وغياب التأريض', 'bare wires and missing earthing')], [T('نفسية', 'Psychological'), T('ضغط العمل والإجهاد', 'work pressure and stress')]];
    const shop = () => sfDefs() + '<rect class="sf-wall" width="360" height="270"/><rect class="sf-floor" y="184" width="360" height="86"/><path class="sf-fln" d="M0 184H360M40 184L0 236M110 184L70 270M180 184V270M250 184L292 270M320 184L360 232"/>' +
        // شباك ورف
        '<rect x="84" y="22" width="62" height="42" rx="3" fill="#7dd3fc" opacity=".55" stroke="#64748b" stroke-width="2.500"/><path d="M115 22v42M84 43h62" stroke="#64748b" stroke-width="2"/><rect x="214" y="50" width="66" height="6" rx="2" fill="#8a5a2b"/><path d="M222 56v9M268 56v9" stroke="#64748b" stroke-width="3"/><rect x="220" y="34" width="18" height="16" rx="2" fill="#0ea5e9"/><rect x="241" y="38" width="12" height="12" rx="2" fill="#22c55e"/>' +
        '<g transform="rotate(9 280 50)"><rect x="258" y="22" width="34" height="28" rx="2" fill="#b7793e" stroke="#6b4320"/><path d="M275 22v28M258 34h34" stroke="#6b4320" stroke-width="1.500"/></g>' +
        // لوحة كهرباء مفتوحة
        '<rect x="18" y="40" width="44" height="58" rx="3" fill="#475569" stroke="#1e293b" stroke-width="2"/><path d="M18 40l-12 -5v68l12 -5z" fill="#94a3b8" stroke="#1e293b"/><g fill="#f1f5f9"><rect x="24" y="47" width="8" height="14"/><rect x="36" y="47" width="8" height="14"/><rect x="48" y="47" width="8" height="14"/></g><path d="M28 61v20q0 12 14 12q10 0 12 14M40 61v14M52 61v24" fill="none" stroke="#ef4444" stroke-width="2.500"/><path d="M54 107v6" stroke="#fbbf24" stroke-width="3"/><path class="ws-fk" d="M62 100l-6 7h6l-5 8" fill="none" stroke="#fde047" stroke-width="2.500"/>' +
        // باب الطوارئ وصناديق قدامه
        '<rect x="294" y="74" width="54" height="112" fill="#15803d" stroke="#14532d" stroke-width="2"/><rect x="302" y="84" width="38" height="36" rx="2" fill="#86efac" opacity=".5"/><rect x="298" y="60" width="46" height="12" rx="2" fill="#22c55e"/>' + txt(321, 69.500, 'EXIT', 'sf-ex') + '<g stroke="#6b4320"><rect x="288" y="152" width="40" height="40" fill="#c08a4e"/><rect x="322" y="162" width="32" height="34" fill="#a9763f"/><rect x="298" y="126" width="30" height="26" fill="#d09a5a"/></g><path d="M308 152v40M288 170h40M338 162v34M313 126v26" stroke="#6b4320" fill="none"/>' +
        // العامل (بلا نظارات) خلف المنضدة
        '<path d="M156 140Q154 98 172 92H190Q208 98 206 140Z" fill="#1d4ed8" stroke="#1e3a8a"/><path d="M160 108L138 126M202 108L214 134" stroke="#e8b48a" stroke-width="8" stroke-linecap="round"/><path d="M160 104l-6 8M202 104l5 10" stroke="#1d4ed8" stroke-width="11" stroke-linecap="round"/><circle cx="181" cy="74" r="16" fill="#e8b48a" stroke="#a16b43"/><path d="M165 70Q166 54 182 55Q198 56 197 71Q190 62 181 63Q171 62 165 70Z" fill="#3b2415"/><circle cx="175" cy="75" r="1.800" fill="#1f2937"/><circle cx="187" cy="75" r="1.800" fill="#1f2937"/><path d="M176 83q5 3 10 0" fill="none" stroke="#7c4a2a" stroke-width="1.500"/>' +
        // المنضدة والجلاخة والعبوة
        '<rect x="96" y="138" width="160" height="10" rx="2" fill="url(#sfW)" stroke="#4a2c12"/><path d="M106 148v58M246 148v58" stroke="#6b4320" stroke-width="8"/><rect x="112" y="156" width="128" height="6" fill="#8a5a2b"/><rect x="134" y="118" width="26" height="20" rx="4" fill="#475569" stroke="#1e293b"/><circle cx="126" cy="122" r="16" fill="#9ca3af" stroke="#4b5563" stroke-width="2"/><circle cx="126" cy="122" r="4" fill="#374151"/><path d="M126 106a16 16 0 0 1 15 11" fill="none" stroke="#e5e7eb" stroke-width="2"/><g class="ws-fk" stroke="#fbbf24" stroke-width="2"><path d="M136 106l12 -14M140 108l18 -8M132 104l3 -14"/></g>' +
        '<path d="M224 138v-20q0 -5 4 -7v-8h10v8q4 2 4 7v20z" fill="#a3e635" fill-opacity=".85" stroke="#3f6212"/><path d="M226 122h14v13h-14z" fill="#f8fafc" opacity=".35"/><g class="sf-fm" fill="none" stroke="#bef264" stroke-width="2" stroke-linecap="round"><path d="M229 98q-4 -6 0 -11t0 -10"/><path d="M237 97q4 -6 0 -11t1 -10"/></g>' +
        // الضاغط وصوته
        '<rect x="14" y="184" width="54" height="26" rx="13" fill="#dc2626" stroke="#7f1d1d"/><rect x="26" y="170" width="24" height="15" rx="3" fill="#475569" stroke="#1e293b"/><circle cx="24" cy="212" r="6" fill="#1f2937"/><circle cx="58" cy="212" r="6" fill="#1f2937"/><g fill="none" stroke="#fbbf24" stroke-width="2.500" stroke-linecap="round"><path d="M56 166q6 6 5 14M64 160q9 9 8 22"/></g>' +
        // الزيت والسلك
        '<path d="M92 246q4 -12 24 -11q14 -6 28 1q22 0 20 11q-4 11 -30 9q-36 4 -42 -10z" fill="#1f2937" opacity=".9"/><path d="M106 243q12 -5 26 -3" fill="none" stroke="#94a3b8" stroke-width="2.500" stroke-linecap="round"/><path d="M212 206q-6 22 18 30t52 2q22 -4 38 15" fill="none" stroke="#0f172a" stroke-width="4.500" stroke-linecap="round"/><path d="M212 206q-6 22 18 30t52 2q22 -4 38 15" fill="none" stroke="#f97316" stroke-width="2" stroke-linecap="round"/><g transform="translate(322 255) rotate(40)"><rect x="-2" y="-6" width="13" height="12" rx="3" fill="#1f2937"/><path d="M11 -3h6M11 3h6" stroke="#cbd5e1" stroke-width="2"/></g>';
    function hazTab(b) {
        const q = S.wsh2 = S.wsh2 || { on: [], cur: '', z: {}, miss: 0 }, L = HZ();
        b.innerHTML = `<div class="card lab-bench"><div class="sf-sc" data-ch></div><p class="ws-ms" data-ms role="status"></p><div class="btns ws-nx"><b class="ltr" data-n9></b><button class="btn sm ghost" data-hint>${T('تلميح', 'Hint')}</button><button class="btn sm ghost" data-all>${T('أظهر الكل', 'Show all')}</button><button class="btn sm ghost ws-ib" data-again aria-label="${T('من جديد', 'Again')}">${IC.reset}</button></div></div>` + card(T('ما وجدته', 'What you found'), '<div data-fd></div>', { side: 1, cls: 'lab-res' }) +
            `<details class="card lab-ref"><summary>${T('أصناف المخاطر الستة', 'The six classes of hazards')}</summary><table class="lab-tbl sf-tb"><tr><th>${T('الصنف', 'Class')}</th><th>${T('أمثلة', 'Examples')}</th></tr>${HCLS().map(c => `<tr><td>${c[0]}</td><td>${c[1]}</td></tr>`).join('')}</table></details>` + card(TEST(), '<div data-quiz></div>', { pic: 'safety' });
        const draw = msg => {
            const n = q.on.length, all = n === L.length; let s = svgOpen(360, 270, T('ورشة فيها مخاطر', 'A workshop with hazards'), 'sf-v') + shop();
            s += L.map((h, i) => { const f = q.on.includes(h[0]); return `<g class="sf-hz${f ? ' f' : ''}${q.cur === h[0] ? ' cur' : ''}${q.hint === h[0] ? ' tip' : ''}" data-hz="${h[0]}" role="button" tabindex="0" aria-label="${f ? plain(h[4]) : T('مكان للفحص', 'A place to check') + ' ' + (i + 1)}"><circle cx="${h[1]}" cy="${h[2]}" r="${h[3]}"/>${f ? `<circle class="bg" cx="${h[1] + h[3] * 0.7}" cy="${h[2] - h[3] * 0.7}" r="9"/>${txt(h[1] + h[3] * 0.7, h[2] - h[3] * 0.7 + 4, L.indexOf(h) + 1, 'n')}` : ''}</g>`; }).join('');
            b.querySelector('[data-ch]').innerHTML = s + '</svg>'; b.querySelector('[data-n9]').textContent = `${n} / ${L.length}`;
            const m = b.querySelector('[data-ms]'), c = L.find(h => h[0] === q.cur);
            m.className = 'ws-ms' + (msg ? '' : all || c ? ' ok' : ''); m.innerHTML = msg || (c ? `<b>${c[4]}.</b> ${T('الصنف', 'Class')}: ${c[5]}، ${T('والسبب', 'cause')}: ${c[6]}.` : T('في هذه الورشة 9 مخاطر. اضغط على كل خطر تراه.', 'There are 9 hazards in this workshop. Tap every one you see.')) + (all && !msg ? ' ' + T('وجدتها كلها!', 'You found them all!') : '');
            b.querySelector('[data-fd]').innerHTML = n ? q.on.map(id => L.find(h => h[0] === id)).map(h => `<details class="sf-dt"${h[0] === q.cur ? ' open' : ''}><summary><i>${L.indexOf(h) + 1}</i><span>${h[4]}</span><em>${h[5]}</em></summary><dl class="ws-dl"><dt>${T('الإصابة', 'Injury')}</dt><dd>${h[7]}</dd><dt>${T('الوقاية', 'Prevention')}</dt><dd>${h[8]}</dd></dl></details>`).join('') : `<p class="faint">${T('كل خطر تجده يظهر هنا مع الإصابة التي يسببها وطريقة الوقاية منه.', 'Every hazard you find appears here with the injury it causes and how to prevent it.')}</p>`;
        };
        const hit = id => { q.hint = ''; if (!q.on.includes(id)) q.on.unshift(id); q.cur = id; draw(); };
        b.addEventListener('click', e => {
            const h = e.target.closest('[data-hz]');
            if (h) hit(h.getAttribute('data-hz'));
            else if (e.target.closest('[data-hint]')) { const r = L.filter(x => !q.on.includes(x[0])); if (r.length) { const x = pick(r); q.hint = x[0]; draw(T(`ابحث عن خطر ${x[5]} في المكان المضيء.`, `Look for a hazard of this class in the lit spot: ${x[5].toLowerCase()}.`)); } }
            else if (e.target.closest('[data-all]')) { q.on = L.map(x => x[0]); q.cur = ''; q.hint = ''; draw(); } else if (e.target.closest('[data-again]')) { q.on = []; q.cur = ''; q.hint = ''; draw(); }
            else if (e.target.closest('[data-ch] svg')) { q.cur = ''; q.hint = ''; draw(T('لا خطر هنا. دقق في الأسلاك والأرض والعامل والمخرج.', 'No hazard here. Check the wires, the floor, the worker and the exit.')); }
        });
        b.addEventListener('keydown', e => { const h = e.target.closest('[data-hz]'); if (h && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); const id = h.getAttribute('data-hz'); hit(id); const n = b.querySelector(`[data-hz="${id}"]`); if (n) n.focus({ preventScroll: true }); } });
        quizBox(b.querySelector('[data-quiz]'), q.z, safeQuiz);
        draw();
    }
    // ===== هرم التحكم بالمخاطر =====
    const LVL = () => [[T('الإزالة', 'Elimination'), T('نزيل الخطر من أساسه، وهي الأقوى.', 'Remove the hazard altogether; the most effective.'), '#16a34a'], [T('الاستبدال', 'Substitution'), T('نستبدل به شيئًا أقل خطرًا.', 'Replace it with something less dangerous.'), '#65a30d'], [T('التحكم الهندسي', 'Engineering controls'), T('نعزل الناس عن الخطر بحاجز أو جهاز.', 'Separate people from the hazard with a guard or a device.'), '#ca8a04'], [T('التحكم الإداري', 'Administrative controls'), T('نغيّر طريقة العمل: تدريب ولافتات ووقت محدد.', 'Change the way people work: training, signs, limited time.'), '#ea580c'], [T('معدات الحماية الشخصية', 'Protective equipment (PPE)'), T('آخر خط دفاع: تحمي من يلبسها فقط.', 'The last line of defence: it protects only the wearer.'), '#dc2626']];
    const CASE = () => [
        ['s', T('الصعق الكهربائي', 'Electric shock'), [T('فصل التيار من المصدر قبل العمل', 'Cut the power at the source before working'), T('أدوات تعمل ببطارية أو بجهد منخفض', 'Battery or low-voltage tools'), T('قاطع تسرب أرضي، وتأريض، وعزل الأسلاك', 'Earth-leakage breaker, earthing, insulated wires'), T('لافتة «لا تشغّل» على القاطع، وتدريب', 'A “do not switch on” sign on the breaker, and training'), T('قفازات وحذاء عازلان', 'Insulating gloves and shoes')]],
        ['f', T('أبخرة اللحام', 'Soldering fumes'), [T('ربط ميكانيكي بالبراغي بدل اللحام', 'Join with screws instead of solder'), T('سلك لحام خالٍ من الرصاص', 'Lead-free solder'), T('شفاط أبخرة قرب نقطة العمل وتهوية جيدة', 'A fume extractor near the work and good ventilation'), T('تقليل مدة العمل، وغسل اليدين بعده', 'Shorter sessions, and washing hands afterwards'), T('كمامة ونظارات واقية', 'A mask and safety glasses')]],
        ['n', T('الضوضاء', 'Noise'), [T('الاستغناء عن الآلة الصاخبة تمامًا', 'Do without the noisy machine altogether'), T('شراء آلة أهدأ', 'Buy a quieter machine'), T('غطاء عازل للصوت حول الآلة', 'A sound-proof cover around the machine'), T('تبديل العاملين حتى تقل مدة التعرض', 'Rotate workers to shorten exposure'), T('واقيات الأذن', 'Ear protection')]],
        ['m', T('الأجزاء الدوّارة', 'Rotating parts'), [T('شراء القطعة جاهزة بدل قصّها في الورشة', 'Buy the part ready-made instead of cutting it'), T('أداة أبطأ وأصغر تكفي للعمل نفسه', 'A slower, smaller tool that does the same job'), T('حاجز حماية وزر إيقاف للطوارئ', 'A guard and an emergency stop'), T('تدريب وصيانة دورية', 'Training and regular maintenance'), T('نظارات واقية وملابس غير فضفاضة', 'Safety glasses and close-fitting clothes')]]
    ];
    function pyrTab(b) {
        const q = S.wspy = S.wspy || { c: 's', i: 0, z: {} };
        b.innerHTML = `<div class="card lab-bench">${preChips(CASE().map(c => [c[0], c[1]]), q.c)}<div class="sf-sc" data-ch></div><p class="ws-ms" data-ms role="status"></p></div>` + card(T('الحلول من الأقوى إلى الأضعف', 'Solutions from strongest to weakest'), '<ol class="ws-st sf-ly" data-ly></ol>', { side: 1, cls: 'lab-res' }) + card(TEST(), '<div data-quiz></div>', { pic: 'safety' }) +
            idea(T('ابدأ دائمًا من أعلى الهرم، ولا تنزل درجة إلا إذا لم تستطع ما فوقها. وغالبًا نجمع أكثر من مستوى معًا.', 'Always start at the top and go down a level only when the one above is not possible. Usually several levels are used together.'), T('أزل الخطر قبل أن تحمي نفسك منه', 'Remove the hazard before protecting yourself from it'));
        const draw = () => {
            const V = LVL(), c = CASE().find(x => x[0] === q.c); let s = svgOpen(360, 214, T('هرم التحكم بالمخاطر', 'Hierarchy of hazard controls'), 'sf-v') + '<rect class="sf-wall" width="360" height="214"/>';
            V.forEach((v, i) => { const y = 10 + i * 40, h = 36, a = 162 - i * 30, d = 162 - (i + 0.9) * 30; s += `<g class="sf-pv${q.i === i ? ' on' : ''}" data-l="${i}" role="button" tabindex="0" aria-label="${v[0]}"><path d="M${180 - a} ${y}H${180 + a}L${180 + d} ${y + h}H${180 - d}Z" fill="${v[2]}"/>${txt(180, y + 22.500, i === 4 ? T('الحماية', 'PPE') : i === 3 ? T('الإداري', 'Admin') : v[0], 'n')}</g>`; });
            b.querySelector('[data-ch]').innerHTML = s + '</svg>';
            b.querySelector('[data-ms]').innerHTML = `<b>${V[q.i][0]}:</b> ${V[q.i][1]}`;
            b.querySelector('[data-ly]').innerHTML = V.map((v, i) => `<li class="${q.i === i ? 'on' : ''}"><button data-l="${i}"><i style="--c:${v[2]}"></i><span><b>${v[0]}</b>${c[2][i]}</span></button></li>`).join(''); mark(b, x => x === q.c);
        };
        bindPre(b, id => { q.c = id; draw(); });
        const go = e => { const l = e.target.closest('[data-l]'); if (!l) return; const i = l.getAttribute('data-l'), g = l.tagName; q.i = +i; draw(); const n = b.querySelector(`${g}[data-l="${i}"]`); if (n) n.focus({ preventScroll: true }); };
        b.addEventListener('click', go); b.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('g[data-l]')) { e.preventDefault(); go(e); } });
        quizBox(b.querySelector('[data-quiz]'), q.z, safeQuiz);
        draw();
    }
    function safeQuiz() {
        const F = FIRES(), E = EXT(), X = FX(), sh = a => a.slice().sort(() => Math.random() - 0.5), P = PASS();
        return pick([
            () => { const D = { h: T('خطر', 'Hazard'), a: T('حادث', 'Accident'), i: T('إصابة', 'Injury'), r: T('وقاية', 'Prevention') }, [t, k] = pick([[T('سلك كهربائي مكشوف في الممر', 'A bare wire in the corridor'), 'h'], [T('أرضية زلقة قرب المنضدة', 'A slippery floor near the bench'), 'h'], [T('سقط صندوق من الرف ولم يُصب أحد', 'A box fell off a shelf and nobody was hurt'), 'a'], [T('انزلق عامل على الزيت ونهض سليمًا', 'A worker slipped on oil and got up unhurt'), 'a'], [T('كُسرت يد عامل', 'A worker’s hand was broken'), 'i'], [T('حرق في الجلد بسبب مادة كيميائية', 'A skin burn caused by a chemical'), 'i'], [T('تركيب حاجز على آلة دوّارة', 'Fitting a guard on a rotating machine'), 'r']]); return Object.assign(mix(D[k], sh(Object.keys(D).filter(x => x !== k).map(x => D[x]))), { h: `<p class="q">${t}: ${T('ماذا نسمي هذا؟', 'what do we call this?')}</p>`, why: T('الخطر مصدر قد يسبب ضررًا، والحادث حدث غير مخطط له قد يسبب خسائر أو إصابات وقد لا يسببها، والإصابة هي الضرر الذي يقع على الإنسان.', 'A hazard is a source that may cause harm; an accident is an unplanned event that may or may not cause losses or injuries; an injury is the harm done to a person.') }); },
            () => { const f = pick(F), r = E.find(e => X[f[0]][e[0]][0] === 3), o = sh(E.filter(e => X[f[0]][e[0]][0] <= 1)); return Object.assign(mix(r[1], o.map(e => e[1])), { h: `<p class="q">${T(`حريق من نوع «${f[2]}» (${f[3]}). ما المطفأة الأنسب له؟`, `Which extinguisher suits this fire best: ${f[2].toLowerCase()} (${f[3]})?`)}</p>`, why: X[f[0]][r[0]][1] }); },
            () => { const f = pick(F.filter(z => ['b', 'd', 'e', 'f'].includes(z[0]))), bad = pick(E.filter(e => X[f[0]][e[0]][0] < 0)), o = sh(E.filter(e => X[f[0]][e[0]][0] >= 0)); return Object.assign(mix(bad[1], o.map(e => e[1])), { h: `<p class="q">${T(`حريق من نوع «${f[2]}» (${f[3]}). أي مطفأة يكون استعمالها خطرًا؟`, `Which extinguisher is dangerous to use on this fire: ${f[2].toLowerCase()} (${f[3]})?`)}</p>`, why: X[f[0]][bad[0]][1] }); },
            () => { const R = TRI(), [t, k] = pick([[T('غطّينا المقلاة المشتعلة بغطائها', 'We covered the burning pan with its lid'), 'o'], [T('أغلقنا صمام أسطوانة الغاز', 'We closed the gas cylinder valve'), 'u'], [T('رششنا الماء على الخشب المشتعل', 'We sprayed water on the burning wood'), 'h'], [T('أبعدنا الكارتون عن النار', 'We moved the cardboard away from the fire'), 'u'], [T('استعملنا بطانية الحريق', 'We used a fire blanket'), 'o']]); return Object.assign(mix(R[k][0], Object.keys(R).filter(x => x !== k).map(x => R[x][0])), { h: `<p class="q">${t}. ${T('أي ضلع من مثلث الحريق أزلنا؟', 'Which side of the fire triangle did we remove?')}</p>`, why: T(`هذه طريقة ${R[k][2]}: أزلنا ${R[k][0]}.`, `This is ${R[k][2].toLowerCase()}: we removed the ${R[k][0].toLowerCase()}.`) }); },
            () => { const i = rnd(3); return Object.assign(mix(P[i + 1], sh(P.filter((_, j) => j !== i + 1 && j !== i).concat(T('اقلب المطفأة رأسًا على عقب', 'Turn the extinguisher upside down')))), { h: `<p class="q">${T(`في استعمال المطفأة، ما الخطوة التي تأتي مباشرة بعد «${P[i]}»؟`, `When using an extinguisher, which step comes right after “${P[i]}”?`)}</p>`, why: EN ? P.join(' → ') : P.join(' ← ') }); },
            () => { const V = LVL(), c = pick(CASE()), i = rnd(5); return Object.assign(mix(V[i][0], sh(V.filter((_, j) => j !== i).map(v => v[0]))), { h: `<p class="q">${T(`الخطر: ${c[1]}. الحل: ${c[2][i]}. أي مستوى من هرم التحكم هذا؟`, `Hazard: ${c[1].toLowerCase()}. Solution: ${c[2][i]}. Which level of the hierarchy is it?`)}</p>`, why: V[i][1] }); },
            () => { const C = HCLS(), i = rnd(6), t = [T('الضوضاء العالية', 'Loud noise'), T('أبخرة الأحماض', 'Acid fumes'), T('البكتيريا والفيروسات', 'Bacteria and viruses'), T('ترس يدور بلا غطاء', 'An uncovered rotating gear'), T('جهاز معدني بلا تأريض', 'A metal device without earthing'), T('ضغط العمل المستمر', 'Constant work pressure')][i]; return Object.assign(mix(C[i][0], sh(C.filter((_, j) => j !== i).map(c => c[0]))), { h: `<p class="q">${T(`من أي صنف من المخاطر: ${t}؟`, `Which class of hazard is this: ${t.toLowerCase()}?`)}</p>`, why: `${C[i][0]}: ${C[i][1]}.` }); }
        ])();
    }

    const tabbed = (key, list) => b => { S[key] = S[key] || list[0][0]; subPage(b, key, list.map(x => [x[0], x[1]]), (e, id) => (list.find(x => x[0] === id) || list[0])[2](e)); };   // أول تبويب هو المختار عند الفتح
    window.Lab.add({
        light: tabbed('wsLight', [['1', T('مفتاح مفرد', 'One switch'), lightTab('one')], ['2', T('مفتاح مزدوج', 'Double switch'), lightTab('two')], ['3', T('التمرين الأول', 'Exercise 1'), lightTab('ex1')], ['c', T('الخلية الضوئية', 'Photocell'), lightTab('lcs')], ['sp', T('توالي وتوازي', 'Series & parallel'), spTab], ['sy', T('الرموز', 'Symbols'), symTab]]),
        stairs: tabbed('wsStairs', [['2', T('مكانان', 'Two places'), stairTab('s2')], ['3', T('ثلاثة أماكن', 'Three places'), stairTab('s3')], ['4', T('أربعة أماكن', 'Four places'), stairTab('s4')], ['x', T('التمرين الثاني', 'Exercise 2'), stairTab('ex2')]]),
        bell2: tabbed('wsBell', [['1', T('ضاغط واحد', 'One button'), bellTab('b1')], ['3', T('عدة ضواغط', 'Several buttons'), bellTab('b3')], ['t', T('مع محوّل', 'With transformer'), bellTab('bt')], ['l', T('مع مصباح بيان', 'With indicator'), bellTab('bl')]]),
        fluor: tabbed('wsFluor', [['h', T('طريقة العمل', 'How it works'), howTab], ['1', T('التوصيل', 'Wiring'), fluTab('f1')], ['2', T('مصباحان', 'Two lamps'), fluTab('f2')], ['x', T('الأعطال', 'Faults'), faultTab]]),
        wires: tabbed('wsWires', [['p', T('اختر السلك', 'Choose the wire'), pickTab], ['t', T('جدول المقاطع', 'Section table'), sizeTab]]),
        vernier: tabbed('wsVer', [['r', T('القراءة', 'Reading'), readTab], ['p', T('تمرّن', 'Practise'), tryTab], ['a', T('الأجزاء والاستعمال', 'Parts & use'), partsTab]]),
        safety: tabbed('wsSafe', [['x', T('المطافئ', 'Extinguishers'), extTab], ['d', T('درّب نفسك', 'Drill'), drillTab], ['t', T('مثلث الحريق', 'Fire triangle'), triTab], ['h', T('اكتشف المخاطر', 'Find hazards'), hazTab], ['p', T('هرم التحكم', 'Controls'), pyrTab]])
    });
})();
