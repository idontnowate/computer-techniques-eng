/* lab-dg.js — أدوات المختبر الرقمي الجديدة (v92): فاحص الدوائر المتكاملة، قلم الفحص، محلّل النبضة، منشئ الدوائر المنطقية، محوّل أنظمة العد، الحساب الثنائي، أنظمة الترميز
 * يتحمّل أول ما تنفتح وحدة منها (lab.js ← toolPage). الأجزاء المشتركة من Lab.kit، والأمثلة الجاهزة أمثلة محاضرات «المبادئ الرقمية» نفسها.
 */
(function () {
    'use strict';
    const K = window.Lab.kit;
    const { esc, clamp, I, sig, svgOpen, W, dot, txt, sw, led, gate, digitSVG, slider, out, bindSliders, idea, segBtns, bindSeg, bindSwitches, bindRows, every, ttHTML, subPage, PIC, motionOn, toast, rnd,
        f1, ltr, eq, okBadge, card, reads, steps, preChips, bindPre, num6, field, bindFields, front, quizBox, pick, mix, dig, latin } = K;
    const S = K.S;
    // الأرقام والرموز اللاتينية داخل نص عربي تنعزل باتجاهها حتى ما ينقلب ترتيبها (0110 + 1001)
    const NU = /[0-9][0-9.]*(?:\s?[+−×÷=]\s?[0-9][0-9.]*)+|\d+(?:\.\d+)?\s(?:k?Hz|m?V|[mµn]?s)(?!\w)/g, T = (ar, en) => K.T(ar.replace(NU, '<span class="ltr">$&</span>'), en);
    const mark = (b, is) => b.querySelectorAll('[data-pre]').forEach(x => x.classList.toggle('on', !!is(x.getAttribute('data-pre'))));
    const urlOf = n => (/src="([^"]+)"/.exec(PIC(n, 300)) || [])[1] || '';   // صورة داخل الرسم (فارغ إذا الصور مطفأة)
    const bits = (n, w) => n.toString(2).padStart(w, '0');
    const tabbed = (key, list) => body => subPage(body, key, list.map(x => [x[0], x[1]]), (b, id) => (list.find(x => x[0] === id) || list[0])[2](b));
    const SOLVE = () => T('الحل بالخطوات', 'Step-by-step solution');
    const segOn = (b, q, v) => b.querySelectorAll(q + ' button').forEach(x => x.classList.toggle('on', x.getAttribute('data-v') === String(v)));

    // ===================================================================== فاحص الدوائر المتكاملة
    const Q2 = [[1, 2, 3], [4, 5, 6], [9, 10, 8], [12, 13, 11]], T3 = [[1, 2, 13, 12], [3, 4, 5, 6], [9, 10, 11, 8]], D4 = [[1, 2, 4, 5, 6], [9, 10, 12, 13, 8]];   // أطراف كل بوابة: المداخل ثم المخرج
    const GF = { AND: a => +a.every(Boolean), OR: a => +a.some(Boolean), NOT: a => a[0] ^ 1, XOR: a => a.reduce((x, y) => x ^ y) };
    GF.NAND = a => GF.AND(a) ^ 1; GF.NOR = a => GF.OR(a) ^ 1; GF.XNOR = a => GF.XOR(a) ^ 1;
    const SEG47 = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'cdefg', 'abc', 'abcdefg', 'abcfg', 'deg', 'cdg', 'bfg', 'adfg', 'defg', ''];
    const GC = { 1: T('بوابة واحدة', 'One'), 2: T('بوابتا', 'Two'), 3: T('ثلاث بوابات', 'Three'), 4: T('أربع بوابات', 'Four'), 6: T('ست بوابات', 'Six') }, GI = { 1: '', 2: T('بمدخلين', '2-input'), 3: T('بثلاثة مداخل', '3-input'), 4: T('بأربعة مداخل', '4-input'), 8: T('بثمانية مداخل', '8-input') };
    const QN = { 1: '', 2: 'DUAL', 3: 'TRIPLE', 4: 'QUAD', 6: 'HEX' };
    const CHIP = {};
    [['7400', 'NAND', Q2], ['7402', 'NOR', [[2, 3, 1], [5, 6, 4], [8, 9, 10], [11, 12, 13]]], ['7404', 'NOT', [[1, 2], [3, 4], [5, 6], [9, 8], [11, 10], [13, 12]]], ['7408', 'AND', Q2], ['7410', 'NAND', T3], ['7411', 'AND', T3], ['7420', 'NAND', D4], ['7421', 'AND', D4],
        ['7427', 'NOR', T3], ['7430', 'NAND', [[1, 2, 3, 4, 5, 6, 11, 12, 8]]], ['7432', 'OR', Q2], ['7486', 'XOR', Q2], ['74266', 'XNOR', [[1, 2, 3], [5, 6, 4], [8, 9, 10], [12, 13, 11]]]].forEach(([id, t, g]) => {
        const lab = Array(14).fill('NC'), n = g.length, k = g[0].length - 1;
        lab[6] = 'GND'; lab[13] = 'VCC';
        g.forEach((p, i) => { p.slice(0, -1).forEach((x, j) => { lab[x - 1] = (n > 1 ? i + 1 : '') + 'ABCDEFGH'[j]; }); lab[p[k] - 1] = (n > 1 ? i + 1 : '') + 'Y'; });
        CHIP[id] = { t, g, lab, n: 14, in: g.flatMap(p => p.slice(0, -1)), out: g.map(p => p[k]), init: {}, f: v => Object.fromEntries(g.map(p => [p[k], GF[t](p.slice(0, -1).map(x => v[x]))])),
            name: K.EN ? `${GC[n]} ${GI[k]} ${t} gate${n > 1 ? 's' : ''}`.replace('  ', ' ') : `${GC[n]} ${ltr(t)} ${GI[k]}`, lcd: `${QN[n]} ${t === 'NOT' ? 'INVERTER' : k + '-IN ' + t}`.trim() };
    });
    // العلامة ~ قبل اسم الطرف: فعّال عند 0 (ينرسم فوكاه خط)
    const add = (id, lab, inp, o, init, f, name, lcd) => { CHIP[id] = { lab: lab.split(' '), n: 16, in: inp, out: o, init, f, name, lcd }; };
    add('7447', 'B C ~LT ~BI ~RBI D A GND ~e ~d ~c ~b ~a ~g ~f VCC', [7, 1, 2, 6, 3, 4, 5], [13, 12, 11, 10, 9, 15, 14], { 3: 1, 4: 1, 5: 1 }, v => {
        const n = v[7] | v[1] << 1 | v[2] << 2 | v[6] << 3, on = !v[4] ? '' : !v[3] ? 'abcdefg' : !v[5] && !n ? '' : SEG47[n];
        return Object.fromEntries([['a', 13], ['b', 12], ['c', 11], ['d', 10], ['e', 9], ['f', 15], ['g', 14]].map(([s, p]) => [p, on.includes(s) ? 0 : 1]));
    }, T('محوّل BCD إلى عارض سباعي', 'BCD to 7-segment decoder'), 'BCD TO 7-SEG');
    add('7483', 'A4 S3 A3 B3 VCC S2 B2 A2 S1 A1 B1 GND C0 C4 S4 B4', [10, 8, 3, 1, 11, 7, 4, 16, 13], [9, 6, 2, 15, 14], {}, v => { const s = (v[10] | v[8] << 1 | v[3] << 2 | v[1] << 3) + (v[11] | v[7] << 1 | v[4] << 2 | v[16] << 3) + v[13]; return { 9: s & 1, 6: s >> 1 & 1, 2: s >> 2 & 1, 15: s >> 3 & 1, 14: s >> 4 }; }, T('جامع كامل لأربعة بتات', '4-bit full adder'), '4-BIT ADDER');
    const Y138 = [15, 14, 13, 12, 11, 10, 9, 7], D151 = [4, 3, 2, 1, 15, 14, 13, 12];
    add('74138', 'A B C ~G2A ~G2B G1 ~Y7 GND ~Y6 ~Y5 ~Y4 ~Y3 ~Y2 ~Y1 ~Y0 VCC', [1, 2, 3, 6, 4, 5], Y138, { 6: 1 }, v => { const k = v[6] && !v[4] && !v[5] ? v[1] | v[2] << 1 | v[3] << 2 : -1; return Object.fromEntries(Y138.map((p, i) => [p, i === k ? 0 : 1])); }, T('مفكك شفرة من 3 إلى 8', '3-to-8 decoder'), '3 TO 8 DECODER');
    add('74151', 'D3 D2 D1 D0 Y ~Y ~G GND C B A D7 D6 D5 D4 VCC', [11, 10, 9, 7, ...D151], [5, 6], {}, v => { const y = v[7] ? 0 : v[D151[v[11] | v[10] << 1 | v[9] << 2]]; return { 5: y, 6: y ^ 1 }; }, T('مختار من 8 مداخل إلى مخرج', '8-to-1 multiplexer'), '8 TO 1 MUX');
    add('74153', '~1G B 1C3 1C2 1C1 1C0 1Y GND 2Y 2C0 2C1 2C2 2C3 A ~2G VCC', [14, 2, 1, 15, 6, 5, 4, 3, 10, 11, 12, 13], [7, 9], {}, v => { const n = v[14] | v[2] << 1; return { 7: v[1] ? 0 : v[[6, 5, 4, 3][n]], 9: v[15] ? 0 : v[[10, 11, 12, 13][n]] }; }, T('مختاران من 4 مداخل إلى مخرج', 'Dual 4-to-1 multiplexer'), 'DUAL 4 TO 1 MUX');
    const IDS = Object.keys(CHIP).sort((a, b) => a.length - b.length || a - b), GATEC = IDS.filter(x => CHIP[x].g), SHORT = { 7447: '7-SEG', 7483: 'ADDER', 74138: '3 → 8', 74151: 'MUX 8', 74153: 'MUX 4 ×2' }, ls = id => '74LS' + id.slice(2);
    const IC = { id: '7408', v: {}, g: 0, res: null, mode: '', bad: null, opt: [], ans: null, r: 0, n: 0, lcd: '' };
    const icReset = id => { const c = CHIP[id]; IC.id = id; IC.v = {}; c.in.forEach(p => { IC.v[p] = c.init[p] || 0; }); IC.g = 0; IC.res = null; IC.lcd = ''; };
    icReset('7408');
    const icOut = v => { const c = CHIP[IC.id], o = c.f(v); if (IC.bad) o[c.g[IC.bad.g][c.g[0].length - 1]] = IC.bad.s; return o; };
    // قيم الفحص التلقائي: كل التوافيق للبوابات، وعينات كافية لباقي الدوائر
    function icSeq() {
        const c = CHIP[IC.id], set = (p, n) => Object.fromEntries(p.map((x, i) => [x, n >> i & 1]));
        if (c.g) { const k = c.g[0].length - 1, all = k > 4 ? [0, 255].concat([...Array(8)].map((_, i) => 255 ^ 1 << i)) : [...Array(1 << k)].map((_, i) => i); return all.map(n => Object.assign({}, ...c.g.map(g => set(g.slice(0, -1).reverse(), n)))); }
        const N = { 7447: 16, 7483: 24, 74138: 8, 74151: 16, 74153: 16 }[IC.id], base = Object.assign(Object.fromEntries(c.in.map(p => [p, 0])), c.init);
        return [...Array(N)].map((_, n) => Object.assign({}, base, IC.id === '7447' ? set([7, 1, 2, 6], n) : IC.id === '7483' ? set([10, 8, 3, 1, 11, 7, 4, 16, 13], n * 37 + 5 & 511) : IC.id === '74138' ? set([1, 2, 3], n)
            : IC.id === '74151' ? Object.assign(set([11, 10, 9], n >> 1), { [D151[n >> 1]]: n & 1 }) : Object.assign(set([14, 2], n >> 2), { [[6, 5, 4, 3][n >> 2]]: n & 1, [[10, 11, 12, 13][n >> 2]]: n >> 1 & 1 })));
    }
    const pinTxt = (l, x, y, c) => (l[0] === '~' ? `<text x="${x}" y="${y}" class="${c}" text-anchor="middle" style="text-decoration:overline">${l.slice(1)}</text>` : txt(x, y, l, c));
    function icFace(o) {
        const c = CHIP[IC.id], h = c.n / 2, P = 71.7, x0 = 430 - (h - 1) / 2 * P, unk = IC.mode === 'unk' && IC.ans == null, u = urlOf('dip' + c.n), w = h * P + 6, res = IC.res;
        let s = `<g class="lcd ic0"><text x="74" y="106" class="ic1">${unk ? '74LS??' : ls(IC.id)}</text><text x="74" y="149" class="s">${unk ? 'UNKNOWN IC' : c.lcd}</text><text x="502" y="104" class="s" text-anchor="end">${IC.lcd || (res ? (res.some(x => !x) ? 'FAIL' : 'PASS') : 'READY')}</text></g>`;
        s += u ? `<image href="${u}" x="${f1(430 - w / 2)}" y="278" width="${f1(w)}" height="200" preserveAspectRatio="none"/>` : `<rect x="${f1(430 - w / 2)}" y="314" width="${f1(w)}" height="128" rx="12" fill="#10131d" stroke="#3b4663" stroke-width="3"/>`;
        s += `<text x="440" y="389" class="ic2">${unk ? '? ? ?' : 'SN' + ls(IC.id) + 'N'}</text>`;
        for (let p = 1; p <= c.n; p++) {
            const bot = p <= h, x = +f1(x0 + (bot ? p - 1 : c.n - p) * P), y = bot ? 505 : 251, l = c.lab[p - 1], pw = l === 'VCC' || l === 'GND', isIn = p in IC.v, isO = p in o, v = isIn ? IC.v[p] : isO ? o[p] : null, live = c.g && !unk && c.g[IC.g].includes(p);
            s += txt(x, bot ? 434 : 337, p, 'ic3') + pinTxt(unk && !pw ? '' + p : l, x, bot ? 553 : 221, 'ic4' + (pw ? ' pw' : live ? ' on' : ''));
            if (pw) s += `<circle cx="${x}" cy="${y}" r="22" fill="${l === 'VCC' ? '#ef4444' : '#0b1020'}" stroke="#fff" stroke-opacity=".5" stroke-width="2"/>${txt(x, y + 10, l === 'VCC' ? '+' : '−', 'ic5 lt')}`;
            else if (v == null) s += `<circle cx="${x}" cy="${y}" r="8" fill="#0b1020" fill-opacity=".5"/>`;
            else s += `<g class="ic-p${v ? ' on' : ''}${isO && !unk ? ' o' : ''}" data-in="${p}" role="${isIn && !unk ? 'switch' : 'button'}" tabindex="${isO && !unk ? -1 : 0}"${isIn && !unk ? ` aria-checked="${!!v}"` : ''} aria-label="${T('الطرف', 'Pin')} ${p}: ${v}"><rect class="hit" x="${f1(x - P / 2)}" y="${bot ? 452 : 192}" width="${P}" height="${bot ? 114 : 112}"/>${isO && !unk ? `<rect class="b" x="${x - 22}" y="${y - 22}" width="44" height="44" rx="9"/>` : `<circle class="b" cx="${x}" cy="${y}" r="22"/>`}${txt(x, y + 10, v, 'ic5')}</g>`;
        }
        return s + `<g class="lt-bt" data-b="auto" role="button" tabindex="0" aria-label="${T('فحص تلقائي', 'Automatic test')}"><rect class="hit b" x="559" y="60" width="120" height="92" rx="26"/><text class="ic6" x="619" y="114">TEST</text></g><g class="lt-bt" data-b="unk" role="button" tabindex="0" aria-label="${T('دائرة مجهولة', 'Unknown chip')}"><rect class="hit b" x="703" y="60" width="120" height="92" rx="26"/><text class="ic6 q" x="763" y="122">?</text></g>`;
    }
    function icSide(o) {   // جدول البوابة المختارة، أو شرح ما تفعله الدائرة الآن
        const c = CHIP[IC.id], v = IC.v, id = IC.id;
        if (IC.mode === 'unk' && IC.ans == null) return `<p class="lab-desc">${T('غيّر الأطراف وراقب أي طرف يستجيب. سجّل الحالات في ورقة كما تفعل في المختبر، ثم اختر اسم الدائرة من الخيارات.', 'Change the pins and watch which one responds. Write the states down as you would in the lab, then pick the chip name from the options.')}</p>`;
        if (c.g) {
            const g = c.g[IC.g], ins = g.slice(0, -1), k = ins.length, nm = ins.map(p => c.lab[p - 1]), y = c.lab[g[k] - 1];
            const f = x => { const r = GF[c.t](x); return IC.bad && IC.bad.g === IC.g && IC.mode !== 'bad' ? IC.bad.s : r; };
            return (c.g.length > 1 ? segBtns('mini', c.g.map((_, i) => [i, String(i + 1)]), IC.g, true) : '') + (k > 4 ? eq(`Y = <span class="ov">A·B·C·D·E·F·G·H</span>`) + `<p class="lab-desc">${T('المخرج 0 في حالة واحدة فقط: عندما تكون المداخل الثمانية كلها 1. وفي بقية الحالات (255 حالة) يكون المخرج 1.', 'The output is 0 in a single case: when all eight inputs are 1. In the other 255 cases it is 1.')}</p>`
                : `<div class="ic-tt">${ttHTML(nm, [y], x => [f(x)], ins.map(p => v[p]), k > 3 ? 'tight' : '')}</div>`) + `<p class="faint">${T(`الأطراف: المداخل ${ltr(ins.join(', '))} والمخرج ${ltr(g[k])}.`, `Pins: inputs ${ins.join(', ')}, output ${g[k]}.`)}</p>`;
        }
        const b = p => p.map(x => v[x]).join('');
        if (id === '7447') {
            const n = v[7] | v[1] << 1 | v[2] << 2 | v[6] << 3, on = 'abcdefg'.split('').filter((s, i) => !o[[13, 12, 11, 10, 9, 15, 14][i]]).join('');
            return `<svg class="lsv ic-7s" viewBox="0 0 110 150" role="img" aria-label="${n}">${digitSVG(20, 12, 66, 122, 13, on)}</svg>` + eq(`D C B A = ${b([6, 2, 1, 7])} = <b>${n}</b>`) + `<p class="lab-desc">${!v[4] ? T('الطرف BI = 0، فتنطفئ كل القطع.', 'BI = 0, so every segment is off.') : !v[3] ? T('الطرف LT = 0: فحص المصابيح، فتضيء كل القطع.', 'LT = 0 is the lamp test, so every segment lights.') : n > 9 ? T('القيمة أكبر من 9، فيظهر رمز لا معنى له في BCD.', 'The value is above 9, so a symbol with no BCD meaning appears.') : T(`القطع المضيئة: ${ltr(on.split('').join(' '))}. المخارج فعّالة عند 0.`, `Lit segments: ${on.split('').join(' ')}. The outputs are active low.`)}</p>`;
        }
        if (id === '7483') { const A = parseInt(b([1, 3, 8, 10]), 2), B = parseInt(b([16, 4, 7, 11]), 2), s = A + B + v[13]; return eq(`A = ${b([1, 3, 8, 10])} = ${A}`) + eq(`B = ${b([16, 4, 7, 11])} = ${B}`) + eq(`A + B + C0 = ${A} + ${B} + ${v[13]} = <b>${s}</b>`) + eq(`C4 S4 S3 S2 S1 = <b>${[14, 15, 2, 6, 9].map(p => o[p]).join(' ')}</b>`); }
        if (id === '74138') { const en = v[6] && !v[4] && !v[5], n = v[1] | v[2] << 1 | v[3] << 2; return en ? eq(`C B A = ${b([3, 2, 1])} = <b>${n}</b>`) + `<p class="lab-desc">${T(`المخرج ${ltr('Y' + n)} وحده صار 0، والباقي 1.`, `Only output Y${n} is 0; all the others are 1.`)}</p>` : `<p class="lab-desc">${T(`الدائرة غير ممكّنة، فكل المخارج 1. للتمكين يجب أن يكون ${ltr('G1 = 1')} و ${ltr('G2A = 0')} و ${ltr('G2B = 0')}.`, 'The chip is not enabled, so all outputs are 1. To enable it: G1 = 1, G2A = 0 and G2B = 0.')}</p>`; }
        if (id === '74151') { const n = v[11] | v[10] << 1 | v[9] << 2; return eq(`C B A = ${b([9, 10, 11])} = <b>${n}</b>`) + (v[7] ? `<p class="lab-desc">${T(`الطرف ${ltr('G = 1')} يعطل الدائرة، فالمخرج 0.`, 'G = 1 disables the chip, so the output is 0.')}</p>` : eq(`Y = D${n} = <b>${o[5]}</b>`)); }
        const n = v[14] | v[2] << 1; return eq(`B A = ${b([2, 14])} = <b>${n}</b>`) + eq(v[1] ? '1G = 1 → 1Y = <b>0</b>' : `1Y = 1C${n} = <b>${o[7]}</b>`) + eq(v[15] ? '2G = 1 → 2Y = <b>0</b>' : `2Y = 2C${n} = <b>${o[9]}</b>`);
    }
    function icPage(body) {
        body.innerHTML = front('ictest', 860, 608, T('فاحص الدوائر المتكاملة', 'IC tester'), '<rect x="54" y="46" width="465" height="120" rx="16" fill="#03140e"/><rect x="559" y="60" width="120" height="92" rx="26" fill="#22c55e"/><rect x="703" y="60" width="120" height="92" rx="26" fill="#ff4f9d"/><rect x="54" y="192" width="752" height="373" rx="30" fill="#2b5fe0"/>') +
            `<div class="card lt-card" data-msg></div>` + card(T('اختر الدائرة', 'Pick a chip'), `<div class="lt-pk ic-l" dir="ltr" data-ids></div>`, { cls: 'lab-ctl' }) +
            card('', '<h4 class="lt-h"><span data-t></span></h4><div data-tb></div>', { side: 1, cls: 'lab-res' }) + card(T('تحديات', 'Challenges'), `<p class="lab-desc">${T('دائرة مجهولة: اكتشف نوعها من أطرافها. بوابة عاطلة: اكتشف أي بوابة لا تعمل.', 'Unknown chip: find its type from its pins. Faulty gate: find which gate does not work.')}</p><div class="btns"><button class="btn sm" data-b="unk">${T('دائرة مجهولة', 'Unknown chip')}</button><button class="btn sm ghost" data-b="bad">${T('بوابة عاطلة', 'Faulty gate')}</button></div>`, { pic: 'ictest' }) +
            idea(T('الدائرة المتكاملة تجمع بوابات عدة في قطعة واحدة بطرفي تغذية مشتركين: الطرف VCC على ‎+5 V‎ والطرف GND على الأرضي. الحز أو النقطة يحدد الطرف رقم 1، ثم يكون العد عكس عقارب الساعة. والفاحص يجرب كل حالات المداخل ويقارن المخرج بجدول الحقيقة.', 'A chip packs several gates into one part with shared supply pins: VCC on +5 V and GND on ground. The notch or the dot marks pin 1, and counting goes anticlockwise. The tester tries every input state and compares the output with the truth table.'));
        const $ = q => body.querySelector(q), face = $('.lt-face');
        let timer = 0;
        const upd = () => {
            const o = icOut(IC.v), c = CHIP[IC.id], unk = IC.mode === 'unk', bad = IC.mode === 'bad', done = IC.ans != null;
            face.innerHTML = icFace(o);
            $('[data-tb]').innerHTML = icSide(o);
            $('[data-t]').innerHTML = unk && !done ? T('دائرة مجهولة', 'Unknown chip') : `${ltr(ls(IC.id))} · ${c.name}`;
            $('[data-ids]').innerHTML = IDS.map(id => `<button data-id="${id}"${id === IC.id && !(unk && !done) ? ' class="on"' : ''}><b>${id}</b><span>${SHORT[id] || CHIP[id].t + (CHIP[id].g[0].length > 3 ? ' ' + (CHIP[id].g[0].length - 1) : '')}</span></button>`).join('');
            const m = $('[data-msg]');
            if (unk || bad) {
                const right = IC.ans === IC.ok, name = x => (unk ? ltr(ls(x)) + ' · ' + CHIP[x].name : T('البوابة', 'Gate') + ' ' + (x + 1));
                m.innerHTML = `<p class="q ic-q">${unk ? T('ما اسم هذه الدائرة؟', 'Which chip is this?') : T('أي بوابة لا تعمل كما في جدول الحقيقة؟', 'Which gate does not follow the truth table?')}</p><div class="ee-qo${bad ? ' two' : ''}">${IC.opt.map(x => `<button class="opt${done ? (x === IC.ok ? ' right' : x === IC.ans ? ' wrong' : '') : ''}" data-a="${x}"${done ? ' disabled' : ''}><span>${name(x)}</span></button>`).join('')}</div>` +
                    (done ? `<p class="msg ${right ? 'ok' : 'bad'}">${right ? T('صحيح!', 'Correct!') : T('غير صحيح.', 'Not quite.')}${bad ? ' ' + T(`مخرج البوابة ${IC.ok + 1} ثابت على ${IC.bad.s}.`, `The output of gate ${IC.ok + 1} is stuck at ${IC.bad.s}.`) : ''}</p>` : '') +
                    `<div class="btns ee-qbtns"><span class="faint">${T('صح', 'Correct')} ${ltr(`${IC.r} / ${IC.n}`)}</span><span class="btns">${done ? `<button class="btn sm" data-b="${IC.mode}">${T('جرّب غيرها', 'Another one')}</button>` : ''}<button class="btn sm ghost" data-b="end">${T('إنهاء', 'Finish')}</button></span></div>`;
            } else m.innerHTML = IC.res ? (c.g ? `<div class="ic-r">${IC.res.map((ok, i) => `<span class="badge ${ok ? 'ok' : 'danger'}">${T('البوابة', 'Gate')} ${i + 1}: ${ok ? T('سليمة', 'good') : T('عاطلة', 'faulty')}</span>`).join('')}</div>` : `<span class="badge ok">${T('الدائرة سليمة', 'The chip is good')}</span>`) + `<p class="lab-desc">${T(`جرّب الفاحص ${icSeq().length} حالة وقارن كل مخرج بالقيمة الصحيحة.`, `The tester tried ${icSeq().length} states and compared every output with the correct value.`)}</p>`
                : `<p class="lab-desc">${T('اضغط أي طرف دائري لتبديله بين 0 و 1 وراقب المخرج المربع، أو اضغط TEST للفحص التلقائي.', 'Tap a round pin to switch it between 0 and 1 and watch the square output, or press TEST for the automatic test.')}</p>`;
        };
        const stop = () => { clearInterval(timer); timer = 0; IC.lcd = ''; };
        const auto = () => {
            if (timer || (IC.mode && IC.ans == null)) { if (IC.mode) toast(T('الفحص التلقائي متوقف أثناء التحدي.', 'The automatic test is off during a challenge.')); return; }
            const seq = icSeq(), c = CHIP[IC.id], keep = Object.assign({}, IC.v), ok = Array(c.g ? c.g.length : 1).fill(true);
            let k = 0;
            IC.res = null;
            timer = setInterval(() => {
                if (!face.isConnected) return stop();
                if (k === seq.length) { stop(); IC.v = keep; IC.res = ok; return upd(); }
                Object.assign(IC.v, seq[k]); k++;
                const o = icOut(IC.v), w = c.f(IC.v);
                if (c.g) c.g.forEach((g, i) => { const p = g[g.length - 1]; if (o[p] !== w[p]) ok[i] = false; }); else if (c.out.some(p => o[p] !== w[p])) ok[0] = false;
                IC.lcd = `${k}/${seq.length}`; upd();
            }, motionOn() ? 85 : 15);
        };
        const chal = m => {
            stop(); IC.bad = null; IC.mode = m; IC.ans = null;
            if (m === 'unk') { const id = pick(GATEC); icReset(id); IC.ok = id; IC.opt = mix(id, GATEC.filter(x => x !== id).sort(() => Math.random() - 0.5)).o; } else { icReset(pick(GATEC.filter(x => CHIP[x].g.length > 2))); IC.ok = rnd(CHIP[IC.id].g.length); IC.opt = CHIP[IC.id].g.map((_, i) => i); IC.bad = { g: IC.ok, s: rnd(2) }; }
        };
        const act = b => { if (b === 'auto') auto(); else if (b === 'end') { stop(); IC.mode = ''; IC.bad = null; icReset(IC.id); upd(); } else { chal(b); upd(); $('[data-dev]').scrollIntoView({ block: 'nearest', behavior: motionOn() ? 'smooth' : 'auto' }); } };
        body.addEventListener('click', e => {
            const b = e.target.closest('[data-b]'), id = e.target.closest('[data-id]'), a = e.target.closest('[data-a]'), s = e.target.closest('[data-tb] .seg [data-v]');
            if (b) act(b.getAttribute('data-b'));
            else if (id) { stop(); IC.mode = ''; IC.bad = null; icReset(id.getAttribute('data-id')); upd(); }
            else if (a && IC.ans == null) { const x = a.getAttribute('data-a'); IC.ans = IC.mode === 'unk' ? x : +x; IC.n++; if (IC.ans === IC.ok) IC.r++; upd(); }
            else if (s) { IC.g = +s.getAttribute('data-v'); upd(); }
        });
        face.addEventListener('keydown', e => { const b = e.target.closest('[data-b]'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); act(b.getAttribute('data-b')); } });
        bindSwitches(face, p => {
            if (timer) return;
            const c = CHIP[IC.id];
            if (!(p in IC.v)) { if (IC.mode === 'unk' && IC.ans == null) toast(T(`الطرف ${p} لا يتبدل: إنه مخرج.`, `Pin ${p} does not switch: it is an output.`)); return; }
            IC.v[p] ^= 1; if (c.g) IC.g = c.g.findIndex(g => g.includes(+p)); upd();
        });
        bindRows($('[data-tb]'), r => { if (timer) return; CHIP[IC.id].g[IC.g].slice(0, -1).forEach((p, i) => { IC.v[p] = r[i]; }); upd(); });
        upd();
    }

    // ===================================================================== قلم الفحص المنطقي
    const PB = { a: 1, b: 1, clk: 0, tp: 3, fault: null, ans: null, r: 0, n: 0, fam: 'ttl', v: 3.2, q: {} };
    S.pb = 'tp';
    const TP = { 1: [24, 20], 2: [24, 252], 3: [150, 78], 4: [178, 104], 5: [80, 196], 6: [258, 128], 7: [178, 206] };
    // حالة كل نقطة: 1 أو 0 أو 'p' نبضات أو 'z' عائم
    function pbState(n) {
        const f = PB.fault, y1 = f === 'g' ? 0 : PB.a & PB.b, y1s = f === 'v' ? 'z' : y1, in2 = f === 'w' ? 'z' : y1s, ck = f === 'c' ? 0 : f === 'v' ? 'z' : 'p';
        const hi = in2 === 'z' ? 1 : in2;   // المدخل العائم في TTL يتصرف كأنه 1
        return { 1: f === 'v' ? 'z' : 1, 2: 0, 3: y1s, 4: in2, 5: ck, 6: f === 'v' ? 'z' : hi && ck === 'p' ? 'p' : 0, 7: 'z' }[n];
    }
    const PN2 = () => ({ 1: T('خط التغذية', 'Supply rail'), 2: T('الأرضي', 'Ground'), 3: T('مخرج البوابة الأولى', 'First gate output'), 4: T('مدخل البوابة الثانية', 'Second gate input'), 5: T('مولّد النبضات', 'Clock generator'), 6: T('مخرج البوابة الثانية', 'Second gate output'), 7: T('طرف غير موصول', 'Unconnected pin') });
    const SN = () => ({ 1: ['HIGH', T('مستوى عالٍ = 1', 'High level = 1'), '#ff5a6e'], 0: ['LOW', T('مستوى منخفض = 0', 'Low level = 0'), '#3df08a'], p: ['PULSE', T('نبضات متكررة بين 0 و 1', 'Repeating pulses between 0 and 1'), '#ffd43b'], z: ['—', T('عائم: لا 0 ولا 1، فلا يضيء أي مصباح', 'Floating: neither 0 nor 1, so no light is on'), '#94a3b8'] });
    function probeSVG(st, ck) {
        // جسم القلم على اليمين ومصابيحه الثلاثة: الأحمر 1، الأخضر 0، الأصفر نبضات
        const u = urlOf('probe-front'), on = [st === 1 || (st === 'p' && ck), st === 'p', st === 0 || (st === 'p' && !ck)], C = ['#ff3b52', '#ffd43b', '#3df08a'];
        let s = u ? `<image href="${u}" x="302" y="4" width="54" height="250" preserveAspectRatio="xMidYMid meet"/>` : '<rect x="313" y="62" width="32" height="92" rx="9" fill="#ffb521"/><rect x="312" y="146" width="34" height="38" rx="6" fill="#262e47"/><path d="M316 184h26l-9 34h-8z" fill="#262e47"/><path d="M329 218v34" stroke="#e8edf7" stroke-width="4"/>';
        [0, 1, 2].forEach(k => { const y = f1(93.8 + k * 23.4); s += (on[k] ? `<circle cx="323.6" cy="${y}" r="13" fill="${C[k]}" opacity=".35"/>` : '') + `<circle cx="323.6" cy="${y}" r="6.2" fill="${on[k] ? C[k] : '#3a2f16'}"/>` + (k === 1 ? `<path class="clk-w" d="M345 ${+y + 4}h3v-8h4v8h4"/>` : txt(350, +y + 4, k ? '0' : '1', 'tk b')); });
        return s;
    }
    function pbCircuit() {
        const { a, b, clk } = PB, s = n => { const v = pbState(n); return v === 'p' ? clk : v === 'z' ? 0 : v; }, G1 = gate('AND', 104, 58, 40, 40), G2 = gate('AND', 200, 108, 40, 40), cut = PB.fault === 'w' && PB.ans != null, st = pbState(PB.tp), [tx, ty] = TP[PB.tp];
        let g = svgOpen(362, 268, T('دائرة ونقاط الفحص وقلم الفحص', 'Circuit, test points and logic probe'));
        g += W('M12 20H292', s(1)) + txt(262, 14, '+5 V', 'lb sm') + W('M12 252H292', 0) + txt(232, 246, 'GND', 'lb sm');
        g += W(`M66 58H86V${G1.ins[0][1]}H${G1.ins[0][0]}`, a) + W(`M66 100H86V${G1.ins[1][1]}H${G1.ins[1][0]}`, b) + W(cut ? `M${G1.out[0]} 78H168M168 98V${G2.ins[0][1]}H${G2.ins[0][0]}` : `M${G1.out[0]} 78H168V${G2.ins[0][1]}H${G2.ins[0][0]}`, s(3)) + W(`M66 196H168V${G2.ins[1][1]}H${G2.ins[1][0]}`, s(5)) + W(`M${G2.out[0]} 128H280`, s(6)) + W('M178 206H198', 0) + W('M288 138V252', 0);
        g += G1.svg + G2.svg + sw('a', 48, 58, a, 'A') + sw('b', 48, 100, b, 'B') + `<rect class="clk-b" x="22" y="182" width="44" height="28" rx="7"/><path class="clk-w" d="M29 202h7v-12h9v12h8v-12h7"/>` + txt(44, 226, 'CLK', 'lb sm') + `<circle class="led-b" cx="288" cy="128" r="10" style="${s(6) ? 'fill:#ff5a6e' : ''}"/>${s(6) ? '<circle cx="288" cy="128" r="17" fill="#ff5a6e" opacity=".3"/>' : ''}` + txt(224, 206 + 4, T('طرف حر', 'free pin'), 'lb sm');
        // السلك من رأس القلم إلى النقطة
        g += `<path class="pb-w" d="M325 250C${Math.min(300, tx + 130)} 262 ${tx + 26} ${f1(Math.max(ty + 20, 250))} ${tx} ${ty}"/>`;
        Object.entries(TP).forEach(([n, [x, y]]) => { g += `<g class="pb-t${+n === PB.tp ? ' on' : ''}" data-tp="${n}" role="button" tabindex="0" aria-pressed="${+n === PB.tp}" aria-label="${T('نقطة الفحص', 'Test point')} ${n}"><circle class="hit" cx="${x}" cy="${y}" r="20"/><circle class="b" cx="${x}" cy="${y}" r="9.5"/>${txt(x, y + 4, n, 'pb-n')}</g>`; });
        return g + probeSVG(st, clk) + '</svg>';
    }
    function tpTab(b) {
        b.innerHTML = '<div class="card lab-bench" data-bench></div>' + card('', '<div data-rd></div>', { cls: 'lab-res' }) + card(T('اكتشف العطل', 'Find the fault'), '<div data-f></div>', { side: 1, pic: 'probe' }) +
            idea(T('قلم الفحص يخبرك بحالة أي نقطة في الدائرة: الأحمر يعني 1، والأخضر يعني 0، والأصفر يعني نبضات، وانطفاء الكل يعني نقطة عائمة أو سلكًا مقطوعًا. ولكشف عطل ابدأ من التغذية، ثم تتبع الإشارة نقطة بعد نقطة حتى تجد أول نقطة حالتها غير متوقعة.', 'A logic probe tells you the state of any point in a circuit: red means 1, green means 0, yellow means pulses, and no light means a floating point or a broken wire. To find a fault, start at the supply and follow the signal point by point until you reach the first one with an unexpected state.'));
        const $ = q => b.querySelector(q), FL = () => ({ g: T('البوابة الأولى عاطلة ومخرجها ثابت على 0', 'The first gate is faulty: its output is stuck at 0'), c: T('مولّد النبضات لا يعمل', 'The clock generator is not working'), w: T('السلك بين البوابتين مقطوع', 'The wire between the gates is broken'), v: T('التغذية مفصولة', 'The supply is disconnected') });
        const bench = () => { $('[data-bench]').innerHTML = pbCircuit(); };
        const upd = () => {
            const st = pbState(PB.tp), [n, t, c] = SN()[st], done = PB.ans != null;
            bench();
            const why = PB.fault && !done ? '' : { 1: '', 2: '', 3: eq(`A · B = ${PB.a} · ${PB.b} = <b>${PB.a & PB.b}</b>`), 4: '', 5: '', 6: `<p class="lab-desc">${PB.a & PB.b ? T('مدخلها الأول 1، فتمر النبضات إلى المخرج ويومض المصباح.', 'Its first input is 1, so the pulses pass to the output and the LED blinks.') : T('مدخلها الأول 0، فيبقى المخرج 0 مهما كانت النبضات.', 'Its first input is 0, so the output stays 0 whatever the pulses do.')}</p>`, 7: '' }[PB.tp];
            $('[data-rd]').innerHTML = `<div class="pb-r" style="--c:${c}"><b class="ltr">${n}</b><span><i>${T('النقطة', 'Point')} ${PB.tp}: ${PN2()[PB.tp]}</i>${t}</span></div>${why}`;
            $('[data-f]').innerHTML = PB.fault ? `<p class="lab-desc">${done ? '' : T('في الدائرة عطل واحد، والمصباح لا يعمل كما يجب. افحص النقاط بالقلم ثم اختر السبب.', 'The circuit has one fault and the LED does not behave as it should. Probe the points, then choose the cause.')}</p><div class="ee-qo">${Object.entries(FL()).map(([k, x]) => `<button class="opt${done ? (k === PB.fault ? ' right' : k === PB.ans ? ' wrong' : '') : ''}" data-a="${k}"${done ? ' disabled' : ''}><span>${x}</span></button>`).join('')}</div>${done ? `<p class="msg ${PB.ans === PB.fault ? 'ok' : 'bad'}">${PB.ans === PB.fault ? T('صحيح!', 'Correct!') : T('غير صحيح.', 'Not quite.')}</p>` : ''}<div class="btns ee-qbtns"><span class="faint">${T('صح', 'Correct')} ${ltr(`${PB.r} / ${PB.n}`)}</span><span class="btns">${done ? `<button class="btn sm" data-b="new">${T('عطل جديد', 'New fault')}</button>` : ''}<button class="btn sm ghost" data-b="end">${T('إنهاء', 'Finish')}</button></span></div>`
                : `<p class="lab-desc">${T('التطبيق يضع عطلًا واحدًا في الدائرة، وأنت تكتشفه بقلم الفحص كما في المختبر.', 'The app puts one fault in the circuit and you find it with the probe, as in the lab.')}</p><button class="btn sm" data-b="new">${T('ابدأ', 'Start')}</button>`;
        };
        b.addEventListener('click', e => {
            const t = e.target.closest('[data-tp]'), a = e.target.closest('[data-a]'), x = e.target.closest('[data-b]');
            if (t) PB.tp = +t.getAttribute('data-tp'); else if (a && PB.ans == null) { PB.ans = a.getAttribute('data-a'); PB.n++; if (PB.ans === PB.fault) PB.r++; } else if (x) { PB.fault = x.getAttribute('data-b') === 'new' ? pick(['g', 'c', 'w', 'v'].filter(k => k !== PB.fault)) : null; PB.ans = null; if (PB.fault) { PB.a = PB.b = 1; PB.tp = 1; } } else return;
            upd();
        });
        b.addEventListener('keydown', e => { const t = e.target.closest('[data-tp]'); if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); PB.tp = +t.getAttribute('data-tp'); upd(); const n = b.querySelector(`[data-tp="${PB.tp}"]`); if (n) n.focus({ preventScroll: true }); } });
        bindSwitches($('[data-bench]'), k => { PB[k] ^= 1; upd(); });
        every(520, b, () => { if (document.hidden || b.contains(document.activeElement) && document.activeElement.closest('[data-bench]')) return; PB.clk ^= 1; bench(); });
        upd();
    }
    const FAM = { ttl: ['TTL 5 V', 5, 0.8, 2], c5: ['CMOS 5 V', 5, 1.5, 3.5], c3: ['CMOS 3.3 V', 3.3, 0.8, 2] };
    const lvl = (f, v) => (v <= FAM[f][2] ? 0 : v >= FAM[f][3] ? 1 : 'x');
    function lvTab(b) {
        b.innerHTML = `<div class="card lab-bench" data-bench></div>` + card('', segBtns('mini', Object.entries(FAM).map(([k, x]) => [k, x[0]]), PB.fam, true) + slider('v', T('الجهد على المدخل', 'Input voltage'), 0, 5, 0.05, PB.v), { cls: 'lab-ctl' }) + card(T('كيف يفهمه المدخل؟', 'How does the input read it?'), '<div data-st></div>', { side: 1, cls: 'lab-res' }) + card(T('اختبر نفسك', 'Test yourself'), '<div data-quiz></div>', { pic: 'probe' }) +
            idea(T('البوابة لا ترى الجهد رقمًا دقيقًا، بل ترى مدى: مدى يعني 0 ومدى يعني 1. وبينهما منطقة غير مقبولة لا يُضمن فيها عمل البوابة. لكل عائلة حدودها، لذلك لا تُوصَل عائلتان مختلفتان إلا بعد مقارنة الحدود.', 'A gate does not see an exact voltage, it sees a range: one range means 0 and another means 1. Between them is an unacceptable region where the gate is not guaranteed to work. Each family has its own limits, so compare them before connecting two families.'));
        const $ = q => b.querySelector(q);
        const upd = () => {
            const [nm, vc, lo, hi] = FAM[PB.fam], v = Math.min(PB.v, vc), st = lvl(PB.fam, v), Y = x => f1(226 - x / 5 * 200), zone = (a, c, col, t, r) => `<rect x="60" y="${Y(c)}" width="150" height="${f1(Y(a) - Y(c))}" fill="${col}" fill-opacity=".3" stroke="${col}" stroke-width="1.4"/>${txt(135, f1((+Y(a) + +Y(c)) / 2 - 1), t, 'lb')}${txt(135, f1((+Y(a) + +Y(c)) / 2 + 13), r, 'lb sm')}`;
            const sl = $('input[data-k="v"]'); sl.max = vc; if (+sl.value !== v) sl.value = v; PB.v = v;
            $('[data-bench]').innerHTML = svgOpen(362, 268, T('مستويات الجهد', 'Voltage levels')) + zone(hi, vc, '#ff5a6e', 'HIGH = 1', `${hi} – ${vc} V`) + zone(lo, hi, '#fbbf24', T('غير مقبولة', 'Unacceptable'), `${lo} – ${hi} V`) + zone(0, lo, '#3df08a', 'LOW = 0', `0 – ${lo} V`) +
                [0, lo, hi, vc].map(x => txt(52, +Y(x) + 4, x + ' V', 'tk b', 'end')).join('') + `<path class="pb-m" d="M190 ${Y(v)}H222"/><path d="M232 ${f1(+Y(v) - 8)}l-14 8 14 8z" fill="#fff" stroke="#0b1226" stroke-width="1"/>` + txt(240, +Y(v) + 5, num6(v) + ' V', 'lb big', 'start') + txt(135, 252, nm, 'lb') + probeSVG(st === 'x' ? 'z' : st, 0) + '</svg>';
            out(b, 'v', num6(v) + ' V');
            $('[data-st]').innerHTML = `<div class="pb-r" style="--c:${st === 'x' ? '#fbbf24' : SN()[st][2]}"><b class="ltr">${st === 'x' ? '?' : st ? 'HIGH' : 'LOW'}</b><span>${st === 'x' ? T('منطقة غير مقبولة: قد تُفهم 0 أو 1', 'Unacceptable region: it may be read as 0 or 1') : SN()[st][1]}</span></div>` + eq(st === 'x' ? `${lo} V &lt; ${num6(v)} V &lt; ${hi} V` : st ? `${num6(v)} V ≥ V<sub>IH(min)</sub> = ${hi} V` : `${num6(v)} V ≤ V<sub>IL(max)</sub> = ${lo} V`);
        };
        bindSeg($('.seg'), k => { PB.fam = k; upd(); }); bindSliders(b, (k, v) => { PB.v = v; }, upd);
        quizBox($('[data-quiz]'), PB.q, () => { const f = pick(Object.keys(FAM)), [nm, vc, lo, hi] = FAM[f], v = +(pick([rnd(lo * 10) / 10, lo + 0.1 + rnd((hi - lo) * 10 - 1) / 10, hi + rnd((vc - hi) * 10) / 10])).toFixed(1), s = lvl(f, v), o = [T('صفر منطقي (LOW)', 'Logic 0 (LOW)'), T('واحد منطقي (HIGH)', 'Logic 1 (HIGH)'), T('غير مقبول', 'Unacceptable')]; return { h: `<p class="q">${T(`مدخل بوابة ${ltr(nm)} عليه ${ltr(v + ' V')}. ماذا يعني؟`, `A ${nm} gate input sees ${v} V. What does it mean?`)}</p>`, o, ok: s === 'x' ? 2 : s, why: eq(`LOW: 0 – ${lo} V &nbsp; HIGH: ${hi} – ${vc} V`) }; });
        upd();
    }

    // ===================================================================== محلّل النبضة
    const PU = { a: 5, r: 0.6, f: 1, w: 4, T: 10, u: 'µs', part: 'amp', bits: '10100110010', q: {} };
    S.pu = 'm';
    const PUU = { ns: 1e-9, 'µs': 1e-6, ms: 1e-3 };
    function puFix() { PU.r = Math.min(PU.r, PU.w); PU.f = Math.min(PU.f, PU.w); PU.T = Math.max(PU.T, Math.ceil((PU.w + (PU.r + PU.f) / 0.8 + 0.2) * 2 - 1e-9) / 2); }
    function pulseSVG() {
        // الزمن صفر عند بداية الصعود. الحافة خطية: من 0 إلى 100% بزمن tr/0.8
        const { r, f, w, T: Tp } = PU, R = r / 0.8, F = f / 0.8, X0 = 44, X1 = 330, end = Tp * 1.14 + R / 2 + w * 0.35, X = t => f1(X0 + 14 + t / (end + Tp * 0.04) * (X1 - X0 - 14)), yB = 168, yT = 62, Y = p => f1(yB - (yB - yT) * p), m = R / 2, t2 = m + w - F / 2;
        const pul = t => `L${X(t)} ${Y(0)}L${X(t + R)} ${Y(1)}L${X(Math.min(t + t2, end))} ${Y(1)}` + (t + t2 < end ? `L${X(t + t2 + F)} ${Y(0)}` : ''), dim = (a, b, y, s, c, up) => `<path class="arr2" style="stroke:${c}" d="M${X(a)} ${y}H${X(b)}M${X(a)} ${y - 4}v8M${X(b)} ${y - 4}v8"/>` + `<text x="${f1((+X(a) + +X(b)) / 2)}" y="${up ? y - 7 : y + 15}" class="lb" text-anchor="middle" style="fill:${c}">${s}</text>`;
        let g = svgOpen(340, 214, T('نبضة وقياساتها', 'A pulse and its measurements'));
        [[0.1, '10%'], [0.5, '50%'], [0.9, '90%']].forEach(([p, s]) => { g += `<path class="gl2 dash" d="M${X0} ${Y(p)}H${X1}"/>` + txt(X0 - 5, +Y(p) + 3.5, s, 'tk', 'end'); });
        g += `<path class="lt-wl pu" d="M${X0} ${Y(0)}${pul(0)}${pul(Tp)}"/>`;
        [[0.1, 0.1], [0.9, 0.9]].forEach(([p]) => { g += `<circle cx="${X(R * p)}" cy="${Y(p)}" r="3" fill="#34d399"/><circle cx="${X(t2 + F * (1 - p))}" cy="${Y(p)}" r="3" fill="#fbbf24"/>`; });
        g += `<path class="gl2" d="M${X(R * 0.1)} ${Y(0.1)}V44M${X(R * 0.9)} ${Y(0.9)}V44M${X(t2 + F * 0.1)} ${Y(0.9)}V44M${X(t2 + F * 0.9)} ${Y(0.1)}V44M${X(m)} ${Y(0.5)}V200M${X(Tp + m)} ${Y(0.5)}V200"/>`;
        g += dim(R * 0.1, R * 0.9, 44, 'tr', '#34d399', true) + dim(t2 + F * 0.1, t2 + F * 0.9, 44, 'tf', '#fbbf24', true) + dim(m, m + w, +Y(0.5), 'tw', '#22d3ee', true) + dim(m, m + Tp, 196, 'T', '#f472b6', true);
        return g + `<path class="arr2" d="M${X1 - 2} ${Y(0)}V${Y(1)}M${X1 - 6} ${Y(0)}h8M${X1 - 6} ${Y(1)}h8"/>` + txt(X1 - 6, 114 + 26, num6(PU.a) + ' V', 'rd', 'end') + '</svg>';
    }
    function mTab(b) {
        b.innerHTML = '<div class="card lab-bench" data-bench></div><div data-rd></div>' + card('', segBtns('mini', Object.keys(PUU).map(x => [x, x]), PU.u, true) + slider('a', T('السعة', 'Amplitude'), 1, 12, 0.5, PU.a) + slider('r', T('زمن الصعود tr', 'Rise time tr'), 0.1, 3, 0.1, PU.r) + slider('f', T('زمن الهبوط tf', 'Fall time tf'), 0.1, 3, 0.1, PU.f) + slider('w', T('عرض النبضة tw', 'Pulse width tw'), 0.5, 15, 0.1, PU.w) + slider('T', T('زمن الدورة T', 'Period T'), 2, 30, 0.5, PU.T), { cls: 'lab-ctl' }) +
            card(SOLVE(), '<div data-st></div>', { side: 1, cls: 'lab-res' }) + card(T('اختبر نفسك', 'Test yourself'), '<div data-quiz></div>', { pic: 'pulse' }) +
            idea(T('زمن الصعود يُقاس من 10% إلى 90% من السعة، وزمن الهبوط من 90% إلى 10%، لأن بداية الحافة ونهايتها ليستا حادتين في النبضة الحقيقية. أما عرض النبضة فيُقاس عند 50% من السعة. ودورة التشغيل هي نسبة عرض النبضة إلى زمن الدورة.', 'Rise time is measured from 10% to 90% of the amplitude and fall time from 90% to 10%, because the ends of a real edge are not sharp. Pulse width is measured at 50% of the amplitude. The duty cycle is the pulse width as a share of the period.'));
        const $ = q => b.querySelector(q);
        const upd = () => {
            puFix();
            const { a, r, f, w, T: Tp, u } = PU, k = PUU[u], fr = 1 / (Tp * k), D = w / Tp * 100, n = num6;
            $('[data-bench]').innerHTML = pulseSVG();
            $('[data-rd]').innerHTML = reads([[dig(fr, 'Hz'), T('التردد', 'Frequency')], [sig(D) + ' %', T('دورة التشغيل', 'Duty cycle')], [`${n(w)} ${u}`, T('عرض النبضة', 'Pulse width')], [`${n(r)} ${u}`, T('زمن الصعود', 'Rise time')]]);
            ['r', 'f', 'w', 'T'].forEach(x => { const i = $(`input[data-k="${x}"]`); if (+i.value !== PU[x]) i.value = PU[x]; out(b, x, `${n(PU[x])} ${u}`); }); out(b, 'a', n(a) + ' V');
            $('[data-st]').innerHTML = steps([
                [T('مستويات القياس من السعة:', 'Measuring levels from the amplitude:'), [`10% = ${n(+(a * 0.1).toFixed(3))} V &nbsp; 90% = ${n(+(a * 0.9).toFixed(3))} V`, `50% = ${n(a / 2)} V`]],
                [T('زمن الصعود بين 10% و 90%، وزمن الهبوط بين 90% و 10%:', 'Rise time from 10% to 90%, fall time from 90% to 10%:'), `t<sub>r</sub> = <b>${n(r)} ${u}</b>, &nbsp; t<sub>f</sub> = <b>${n(f)} ${u}</b>`],
                [T('عرض النبضة عند 50% من السعة:', 'Pulse width at 50% of the amplitude:'), `t<sub>w</sub> = <b>${n(w)} ${u}</b>`],
                [T('التردد مقلوب زمن الدورة:', 'Frequency is one over the period:'), `f = 1 / T = 1 / ${n(Tp)} ${u} = <b>${dig(fr, 'Hz')}</b>`],
                [T('دورة التشغيل:', 'Duty cycle:'), [`D = t<sub>w</sub> / T × 100%`, `D = ${n(w)} / ${n(Tp)} × 100% = <b>${sig(D)} %</b>`]]]);
        };
        bindSeg($('.seg'), v => { PU.u = v; upd(); }); bindSliders(b, (k, v) => { PU[k] = v; if (k === 'T') PU.w = Math.min(PU.w, +Math.max(0.5, v - (PU.r + PU.f) / 0.8 - 0.2).toFixed(1)); }, upd);
        quizBox($('[data-quiz]'), PU.q, () => {
            const u = pick(['ms', 'µs']), Tp = pick([2, 4, 5, 8, 10, 20, 25, 40, 50]), w = pick([0.1, 0.2, 0.25, 0.4, 0.5, 0.6, 0.75]) * Tp, ask = pick(['f', 'D']), fr = 1 / (Tp * PUU[u]), D = w / Tp * 100, h = T(`قطار نبضات عرض نبضته ${ltr(num6(w) + ' ' + u)} وزمن دورته ${ltr(Tp + ' ' + u)}. ${ask === 'f' ? 'كم التردد؟' : 'كم دورة التشغيل؟'}`, `A pulse train has a pulse width of ${num6(w)} ${u} and a period of ${Tp} ${u}. What is the ${ask === 'f' ? 'frequency' : 'duty cycle'}?`), P = x => sig(x) + ' %', H = x => dig(x, 'Hz');
            return Object.assign({ h: `<p class="q">${h}</p>`, why: eq(ask === 'f' ? `f = 1 / T = 1 / ${Tp} ${u} = ${H(fr)}` : `D = ${num6(w)} / ${Tp} × 100% = ${P(D)}`) }, ask === 'f' ? mix(H(fr), [fr * 10, 1 / (w * PUU[u]), fr / 10, fr * 2].map(H)) : mix(P(D), [100 - D, D / 2, D * 1.5, D + 5].map(P)));
        });
        upd();
    }
    const PARTS = () => ({ amp: [T('السعة', 'Amplitude'), T('ارتفاع النبضة من خط الأساس إلى المستوى المستقر.', 'The height of the pulse from the base line to its steady level.')], base: [T('خط الأساس', 'Base line'), T('المستوى الذي تبدأ منه النبضة وترجع إليه.', 'The level the pulse starts from and returns to.')], lead: [T('الحافة الأمامية', 'Leading edge'), T('أول انتقال: في النبضة الموجبة هو الصعود من LOW إلى HIGH.', 'The first transition: in a positive pulse it is the rise from LOW to HIGH.')], trail: [T('الحافة الخلفية', 'Trailing edge'), T('الانتقال الثاني: رجوع النبضة إلى خط الأساس.', 'The second transition: the return to the base line.')],
        over: [T('التجاوز', 'Overshoot'), T('ارتفاع لحظي فوق المستوى المستقر بعد الصعود السريع، سببه المحاثة والسعة الشاردة.', 'A brief peak above the steady level after a fast rise, caused by stray inductance and capacitance.')], ring: [T('الرنين', 'Ringing'), T('تذبذب متناقص حول المستوى المستقر بعد كل حافة.', 'A decaying oscillation around the steady level after an edge.')], droop: [T('الهبوط التدريجي', 'Droop'), T('نزول قمة النبضة ببطء أثناء فترة HIGH، سببه تفريغ متسعة في الدائرة.', 'The slow sag of the pulse top while it is HIGH, caused by a capacitor discharging.')], under: [T('التجاوز السفلي', 'Undershoot'), T('نزول لحظي تحت خط الأساس بعد الحافة الخلفية.', 'A brief dip below the base line after the trailing edge.')] });
    function partSVG() {
        const p = PU.part, yB = 164, yT = 74, ring = (x0, y0, a, k) => { let d = ''; for (let i = 1; i <= 34; i++) d += `L${f1(x0 + i * 1.5)} ${f1(y0 - a * Math.exp(-i / 11) * Math.cos(i * 0.72 + k))}`; return d; };
        const top = x => yT + (x - 96) * 0.075, rise = `M80 ${yB}L94 ${yT - 22}`, r1 = ring(94, yT, 24, 0.1).replace(/L([\d.]+) ([\d.]+)/g, (m, x, y) => `L${x} ${f1(+y + (x - 96) * 0.075)}`), fl = `L208 ${yB + 18}`, r2 = ring(208, yB, -20, 0.1);
        const H = { amp: `M66 ${yB}V${yT}`, base: `M22 ${yB}H80M262 ${yB}H330`, lead: `M80 ${yB}L94 ${yT - 22}`, trail: `M196 ${f1(top(196))}L208 ${yB + 18}`, over: `M91 ${yT}L94 ${yT - 22}L99 ${yT - 4}`, ring: `M94 ${yT - 22}` + r1, droop: `M146 ${f1(top(146))}L196 ${f1(top(196))}`, under: `M206 ${yB}L208 ${yB + 18}L213 ${yB + 2}` }[p];
        const L = { amp: T('', 'e') ? [48, yT - 12, 'middle'] : [58, 124, 'end'], base: [296, yB - 10, 'middle'], lead: [76, 110, 'end'], trail: [212, 118, 'start'], over: [100, yT - 30, 'start'], ring: [122, yT - 18, 'start'], droop: [172, top(172) - 12, 'middle'], under: [216, yB + 28, 'start'] }[p];
        return svgOpen(340, 210, T('النبضة الحقيقية', 'A real pulse')) + `<path class="gl2 dash" d="M22 ${yB}H330M80 ${yT}H262"/><path class="lt-wl pu" d="M22 ${yB}H80${rise.slice(rise.indexOf('L'))}${r1}L196 ${f1(top(196))}${fl}${r2}H330"/>` + (p === 'amp' ? `<path class="pu-h" d="${H}M61 ${yB}h10M61 ${yT}h10"/>` : `<path class="pu-h" d="${H}"/>`) + txt(L[0], f1(L[1]), PARTS()[p][0], 'pu-l', L[2]) + '</svg>';
    }
    function partTab(b) {
        b.innerHTML = `<div class="card lab-bench" data-bench></div>` + card(T('اختر جزءًا', 'Pick a part'), `<div class="lt-pre">${Object.entries(PARTS()).map(([k, x]) => `<button data-pre="${k}">${x[0]}</button>`).join('')}</div><p class="lab-desc pu-d" data-d></p>`, { cls: 'lab-ctl' }) + card(T('المثالية والحقيقية', 'Ideal and real'), `<div class="lt-two">${['M8 60H34V14H84V60H112', 'M8 60H32L38 6L43 20L48 11L53 16L80 19L86 68L91 57L96 62L112 60'].map((d, i) => `<div><svg class="lsv" viewBox="0 0 120 76" aria-hidden="true"><path class="lt-wl${i ? ' pu' : ''}" d="${d}"/></svg><span>${i ? T('نبضة حقيقية', 'Real pulse') : T('نبضة مثالية', 'Ideal pulse')}</span></div>`).join('')}</div>`, { side: 1 }) +
            idea(T('النبضة المثالية تنتقل بين المستويين في لحظة واحدة. أما الحقيقية فتحتاج زمنًا للصعود والهبوط، ويظهر عليها تجاوز ورنين بسبب المحاثة والسعة الشاردة في الأسلاك، ولهذا تُستعمل أسلاك قصيرة في الدوائر السريعة.', 'An ideal pulse jumps between levels in an instant. A real one needs time to rise and fall, and it shows overshoot and ringing caused by stray inductance and capacitance in the wires. That is why fast circuits use short wires.'));
        const upd = () => { b.querySelector('[data-bench]').innerHTML = partSVG(); b.querySelector('[data-d]').innerHTML = PARTS()[PU.part][1]; mark(b, id => id === PU.part); };
        bindPre(b, id => { PU.part = id; upd(); });
        upd();
    }
    const CNT = ['10101010', '01100110', '00011110'];   // مثل شكل المحاضرة الأولى: A و B و C كلها 1 بالفترة السابعة
    S.puB = 'one';
    const TB = { rows: CNT.map(x => x.split('').map(Number)) };
    function bitTab(b) {
        b.innerHTML = `${segBtns('mini', [['one', T('سلسلة بتات', 'Bit sequence')], ['tri', T('مخطط توقيت A و B و C', 'Timing diagram A, B, C')]], S.puB)}<div class="card lab-bench" data-bench></div>` + card('', '<div data-f></div>', { cls: 'lab-ctl' }) + card(T('القراءة', 'Reading'), '<div data-st></div>', { side: 1, cls: 'lab-res' }) +
            idea(T('موجة الساعة نبضات دورية تضبط توقيت النظام، وكل بت من البيانات يشغل دورة ساعة واحدة. مخطط التوقيت يعرض الموجات كلها على محور زمن واحد، فيظهر أي الإشارات تتغير معًا ومتى.', 'The clock is a periodic waveform that sets the timing of the system, and each data bit takes one clock period. A timing diagram shows all the waveforms on one time axis, so you can see which signals change together and when.'));
        const $ = q => b.querySelector(q);
        const draw = rows => {
            const n = rows[0][1].length, LW = 34, cw = (334 - LW) / n, H = 26, G = 12, h = (rows.length + 1) * (H + G) + 22;
            let s = svgOpen(340, h, T('مخطط التوقيت', 'Timing diagram')), ck = `M${LW} ${H + 2}`;
            for (let i = 0; i <= n; i++) s += `<path class="gl2" d="M${f1(LW + i * cw)} 2V${h - 16}"/>` + (i < n ? txt(f1(LW + (i + 0.5) * cw), h - 4, i + 1, 'tk') : '');
            for (let i = 0; i < n; i++) ck += `V6H${f1(LW + (i + 0.5) * cw)}V${H + 2}H${f1(LW + (i + 1) * cw)}`;
            s += `<path class="wave clk" d="${ck}"/>` + txt(LW - 6, 20, 'CLK', 'tk b', 'end');
            rows.forEach(([nm, r], k) => {
                const y = (k + 1) * (H + G), hi = y + 5, lo = y + H + 1;
                s += txt(LW - 6, y + 19, nm, 'tk b', 'end') + `<path class="wave" style="stroke:${['#ff6fb0', '#34d399', '#fbbf24'][k]}" d="${r.map((v, i) => (i ? `V${v ? hi : lo}` : `M${LW} ${v ? hi : lo}`) + `H${f1(LW + (i + 1) * cw)}`).join('')}"/>`;
                r.forEach((v, i) => { s += `<g class="bt-c" data-c="${k}.${i}" role="switch" tabindex="0" aria-checked="${!!v}" aria-label="${nm} ${i + 1}"><rect class="hit" x="${f1(LW + i * cw)}" y="${y - 3}" width="${f1(cw)}" height="${H + 8}"/>${txt(f1(LW + (i + 0.5) * cw), v ? y + 22 : y + 15, v, 'tk')}</g>`; });
            });
            return s + '</svg>';
        };
        const upd = () => {
            const one = S.puB === 'one';
            if (one) {
                const r = PU.bits.split('').map(Number), n = r.length;
                $('[data-bench]').innerHTML = draw([['A', r]]);
                $('[data-st]').innerHTML = eq(r.join(' '), 'big') + `<p class="lab-desc">${T(`${n} بتات في ${n} دورات ساعة، وفيها ${r.filter(Boolean).length} من الآحاد.`, `${n} bits in ${n} clock periods, ${r.filter(Boolean).length} of them are ones.`)}</p>` + eq(`t = n × T<sub>CLK</sub> = ${n} × T<sub>CLK</sub>`);
            } else {
                const n = TB.rows[0].length, all = [...Array(n)].map((_, i) => i).filter(i => TB.rows.every(r => r[i]));
                $('[data-bench]').innerHTML = draw(['A', 'B', 'C'].map((x, k) => [x, TB.rows[k]]));
                $('[data-st]').innerHTML = `<p class="lab-desc">${all.length ? T(`الموجات الثلاث كلها HIGH في الفترة: ${ltr(all.map(i => i + 1).join(', '))}.`, `All three waveforms are HIGH in interval ${all.map(i => i + 1).join(', ')}.`) : T('لا توجد فترة تكون فيها الموجات الثلاث كلها HIGH.', 'There is no interval where all three waveforms are HIGH.')}</p>` + `<table class="lab-tbl tt" dir="ltr"><tr><th>${T('الفترة', 'Interval')}</th><th>C</th><th>B</th><th>A</th><th>${T('العدد', 'Value')}</th></tr>${[...Array(n)].map((_, i) => `<tr${all.includes(i) ? ' class="on"' : ''}><td>${i + 1}</td><td>${TB.rows[2][i]}</td><td>${TB.rows[1][i]}</td><td>${TB.rows[0][i]}</td><td>${TB.rows[2][i] * 4 + TB.rows[1][i] * 2 + TB.rows[0][i]}</td></tr>`).join('')}</table>`;
            }
        };
        const fields = () => { $('[data-f]').innerHTML = S.puB === 'one' ? preChips([['10100110010', T('مثال المحاضرة', 'Lecture example')], ['11001010', '11001010']]) + `<label class="lt-f"><span class="lt-fl">${T('اكتب البتات (حتى 12)', 'Type the bits (up to 12)')}</span><span class="lt-in"><input class="inp ltr" inputmode="numeric" autocomplete="off" maxlength="12" data-bits value="${PU.bits}"></span></label><p class="faint">${T('أو اضغط على البت داخل الرسم ليتبدل.', 'Or tap a bit in the drawing to flip it.')}</p>` : preChips([['cnt', T('مثال المحاضرة', 'Lecture example')], ['rnd', T('عشوائي', 'Random')]]) + `<p class="faint">${T('اضغط على أي بت داخل الرسم ليتبدل.', 'Tap any bit in the drawing to flip it.')}</p>`; };
        bindSeg($('.seg'), v => { S.puB = v; fields(); upd(); });
        bindPre(b, id => { if (S.puB === 'one') PU.bits = id; else TB.rows = id === 'cnt' ? CNT.map(x => x.split('').map(Number)) : CNT.map(x => x.split('').map(() => rnd(2))); fields(); upd(); });
        const flip = c => { const [k, i] = c.getAttribute('data-c').split('.').map(Number); if (S.puB === 'one') { const r = PU.bits.split(''); r[i] = r[i] === '1' ? '0' : '1'; PU.bits = r.join(''); $('[data-bits]').value = PU.bits; } else TB.rows[k][i] ^= 1; upd(); return `[data-c="${k}.${i}"]`; };
        b.addEventListener('click', e => { const c = e.target.closest('[data-c]'); if (c) flip(c); });
        b.addEventListener('keydown', e => { const c = e.target.closest('[data-c]'); if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); const n = b.querySelector(flip(c)); if (n) n.focus({ preventScroll: true }); } });
        b.addEventListener('input', e => { if (!e.target.matches('[data-bits]')) return; const v = latin(e.target.value).replace(/[^01]/g, ''); e.target.classList.toggle('bad', !v || v !== latin(e.target.value)); if (v) { PU.bits = v.slice(0, 12); upd(); } });
        fields(); upd();
    }

    // خانة نص (أرقام بأي أساس أو معادلة). read(الاسم، النص بعد التنظيف) ترجع false إذا ما صالح
    const tidy = s => latin(s).toUpperCase();
    const tf = (k, label, v, o) => { o = o || {}; return `<label class="lt-f"><span class="lt-fl">${label}</span><span class="lt-in"><input class="inp ltr dg-in" type="text" inputmode="${o.im || 'text'}" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" maxlength="${o.max || 26}" data-t="${k}" value="${esc(v)}" aria-label="${esc(String(label).replace(/<[^>]+>/g, ''))}">${o.end || ''}</span></label>`; };
    const bad = (i, good) => { i.classList.toggle('bad', !good); i.setAttribute('aria-invalid', String(!good)); };
    const bindT = (root, read) => root.addEventListener('input', e => { if (e.target.matches('[data-t]')) bad(e.target, read(e.target.getAttribute('data-t'), tidy(e.target.value)) !== false); });
    const putT = (root, k, v) => { const i = root.querySelector(`[data-t="${k}"]`); if (i && i.value !== v) { i.value = v; bad(i, true); } };

    // ===================================================================== منشئ الدوائر المنطقية
    const LG = { src: "X + Y'Z", v: { X: 0, Y: 0, Z: 1 }, n: 3, t: [0, 1, 0, 0, 1, 1, 1, 1], q: {} };
    S.lg = 'x';
    const LGCH = { '*': '·', '.': '·', '×': '·', '•': '·', '&': '·', '|': '+', '^': '⊕', '’': "'", '‘': "'", '′': "'", '`': "'", '!': '~', '¬': '~', '[': '(', ']': ')' };
    const lgClean = s => [...tidy(s)].map(c => LGCH[c] || c).join('');
    // المعادلة ← شجرة: v متغير، c ثابت، not، and، or، xor
    function lgParse(src) {
        const s = lgClean(src), E = m => { throw { m }; }, one = (t, a) => (a.length > 1 ? { t, a } : a[0]);
        let i = 0, n = 0;
        const or = () => { const a = [xr()]; while (s[i] === '+') { i++; a.push(xr()); } return one('or', a); };
        const xr = () => { const a = [and()]; while (s[i] === '⊕') { i++; a.push(and()); } return one('xor', a); };
        const and = () => { const a = [fac()]; for (;;) { if (s[i] === '·') i++; else if (!/^[A-Z01(~]$/.test(s[i] || '')) break; a.push(fac()); } return one('and', a); };
        const fac = () => {
            const c = s[i] || '';
            let x;
            if (c === '~') { i++; return { t: 'not', a: [fac()] }; }
            if (c === '(') { i++; x = or(); if (s[i] !== ')') E(T('القوس غير مغلق.', 'A bracket is not closed.')); i++; } else if (/^[A-Z]$/.test(c)) { i++; n++; x = { t: 'v', n: c }; } else if (c === '0' || c === '1') { i++; n++; x = { t: 'c', v: +c }; } else E(c ? T(`الرمز ${ltr(esc(c))} في غير مكانه.`, `The symbol ${esc(c)} is out of place.`) : T('المعادلة ناقصة، أكملها.', 'The expression is incomplete.'));
            while (s[i] === "'") { i++; x = { t: 'not', a: [x] }; }
            return x;
        };
        try {
            if (!s) E(T('اكتب معادلة، مثل: ' + ltr('AB + C'), 'Type an expression, such as AB + C'));
            const ast = or(), vars = [...new Set(s.match(/[A-Z]/g) || [])].sort();
            if (i < s.length) E(T(`الرمز ${ltr(esc(s[i]))} في غير مكانه.`, `The symbol ${esc(s[i])} is out of place.`));
            if (vars.length > 4) E(T('الحد الأعلى أربعة متغيرات.', 'Four variables at most.'));
            if (n > 14) E(T('المعادلة طويلة. الحد الأعلى 14 حرفًا.', 'The expression is too long: 14 letters at most.'));
            return { ast, vars };
        } catch (e) { if (!e || !e.m) throw e; return { err: e.m }; }
    }
    const lgEv = (n, v) => (n.t === 'v' ? v[n.n] || 0 : n.t === 'c' ? n.v : n.t === 'not' ? lgEv(n.a[0], v) ^ 1 : GF[n.t.toUpperCase()](n.a.map(x => lgEv(x, v))));
    const LP = { or: 1, xor: 2, and: 3 }, XO = ' <span class="xo">⊕</span> ';
    const lgH = (n, p) => { if (n.t === 'v' || n.t === 'c') return String(n.t === 'v' ? n.n : n.v); if (n.t === 'not') return `<span class="nt">${lgH(n.a[0])}</span>`; const s = n.a.map(x => lgH(x, LP[n.t] + 0.5)).join({ and: '', or: ' + ', xor: XO }[n.t]); return LP[n.t] < (p || 0) ? `(${s})` : s; };
    const leaf = n => n.t === 'v' || n.t === 'c', lgG = n => { const x = n.t === 'not' ? n.a[0] : n; return n.t === 'not' && (leaf(x) || x.t === 'not') ? { g: 'NOT', k: n.a } : { g: (n.t === 'not' ? { and: 'NAND', or: 'NOR', xor: 'XNOR' } : { and: 'AND', or: 'OR', xor: 'XOR' })[x.t], k: x.a }; };
    const lgGates = n => (leaf(n) ? [] : (x => [[x.g, x.k.length], ...x.k.flatMap(lgGates)])(lgG(n)));
    // رسم الدائرة: كل متغير بسطره وله قضيب عمودي على اليسار، والبوابات أعمدة من المداخل للمخرج
    function lgDraw(ast, vars, v, still) {
        const LH = 18, GAP = 24;
        let bx = [], lv = [];
        const place = (n, top, d) => {
            if (leaf(n)) { const o = { n, leaf: 1, y: top + LH / 2, top, bot: top + LH }; lv.push(o); return o; }
            const { g, k } = lgG(n), q = k.length;
            let at = top;
            const ks = k.map((x, i) => { const b = place(x, at, d + 1); at = b.bot + (b.leaf && k[i + 1] && leaf(k[i + 1]) ? 0 : 9); return b; });
            const h = g === 'NOT' ? 22 : Math.max(36, q * LH), y = (ks[0].y + ks[q - 1].y) / 2, b = { g, d, h, y, y0: y - h / 2, ks, top, bot: Math.max(ks[q - 1].bot, y + h / 2), on: lgEv(n, v) };
            ks.forEach((c, i) => { const w = b.y0 + h * (i + 0.5) / q, p = ks[i - 1], x = ks[i + 1]; if (c.leaf && (!p || w >= p.bot + (p.leaf ? LH / 2 : 5)) && (!x || w <= x.top - (x.leaf ? -LH / 2 : 5))) c.y = w; });
            bx.push(b); return b;
        };
        const h0 = place(ast, 0, 1).bot, n = vars.length, H = Math.max(h0 + 26, n * 38 + 8, 92);
        bx = []; lv = [];
        const root = place(ast, (H - h0) / 2, 1), D = Math.max(0, ...bx.map(b => b.d)), rx = i => 80 + i * 11, sy = i => H / 2 + (i - (n - 1) / 2) * 38, X = {};
        let x = rx(Math.max(n, 1) - 1) + 24, s = '';
        for (let d = D; d; d--) { X[d] = x; x += Math.max(...bx.filter(b => b.d === d).map(b => (b.g === 'NOT' ? 26 : /^(N|XN)/.test(b.g) ? 47 : 40))) + GAP; }
        const lx = x - GAP + 30, tap = l => rx(vars.indexOf(l.n.n));
        const bent = (x0, y0, x1, y1, mx) => (Math.abs(y0 - y1) < 0.6 ? `M${f1(x0)} ${f1(y1)}H${f1(x1)}` : `M${f1(x0)} ${f1(y0)}H${f1(mx)}V${f1(y1)}H${f1(x1)}`);
        bx.forEach(b => { b.x = X[b.d]; b.w = b.g === 'NOT' ? 26 : 40; b.G = gate(b.g, b.x, +b.y0.toFixed(1), b.w, b.h); b.out = b.G.out[0]; });
        bx.forEach(b => b.ks.forEach((c, i) => {
            const q = b.ks.length, t = (i + 0.5) / q, cv = /AND|NOT/.test(b.g) ? 0 : 2 * t * (1 - t) * b.w * 0.24 - (/^X/.test(b.g) ? b.w * 0.14 : 0), ix = b.x + cv, iy = b.y0 + b.h * t, on = c.leaf ? lgEv(c.n, v) : c.on;
            if (c.leaf && c.n.t === 'c') { s += W(`M${f1(ix - 12)} ${f1(iy)}H${f1(ix)}`, on) + txt(f1(ix - 17), f1(iy + 4), c.n.v, 'tk b'); return; }
            s += W(bent(c.leaf ? tap(c) : c.out, c.y, ix, iy, b.x - 9 - 4 * (c.y < iy ? i : q - 1 - i)), on);
        }));
        s += W(root.leaf ? (root.n.t === 'c' ? `M${lx - 34} ${f1(root.y)}H${lx - 10}` : `M${tap(root)} ${f1(root.y)}H${lx - 10}`) : `M${root.out} ${f1(root.y)}H${lx - 10}`, lgEv(ast, v));
        vars.forEach((m, i) => {
            const y = sy(i), on = v[m] || 0, ys = lv.filter(l => l.n.n === m).map(l => l.y), a = Math.min(y, ...ys), z = Math.max(y, ...ys), px = rx(i);
            s += W(`M${still ? 58 : 65} ${f1(y)}H${px}`, on);
            if (z - a > 0.5) s += W(`M${px} ${f1(a)}V${f1(z)}`, on) + ys.concat(ys.some(q => q < y - 0.5) && ys.some(q => q > y + 0.5) ? [y] : []).filter(q => (q > a + 0.5 && q < z - 0.5) || (Math.abs(q - y) < 0.5 && z - a > 1)).map(q => dot(px, f1(q), on)).join('');
            s += still ? txt(48, f1(y + 5), m, 'lb') : sw(m, 48, f1(y), on, m);
        });
        const w = lx + 24;
        return `<div class="lg-sc">${svgOpen(w, f1(H), T('رسم الدائرة', 'Circuit drawing')).replace('<svg ', `<svg style="min-width:${Math.round(w * 0.82)}px;max-width:${Math.round(w * 1.55)}px" `)}${s}${bx.map(b => b.G.svg).join('')}${led(lx, +f1(root.y), lgEv(ast, v), 'F').replace(still ? /<text[^>]*class="rd".*$/ : /$^/, '')}</svg></div>`;
    }
    // أقل صيغة مجموع ضرب (Quine–McCluskey). ones: أرقام الأسطر اللي مخرجها 1
    function lgMin(vars, ones) {
        const n = vars.length, all = 1 << n;
        if (!ones.length) return { t: 'c', v: 0 };
        if (ones.length === all) return { t: 'c', v: 1 };
        let cur = new Map(ones.map(v => [v + '/0', { v, m: 0, c: [v] }]));
        const pr = [];
        while (cur.size) {
            const nx = new Map(), used = new Set(), a = [...cur];
            for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) { const [p, q] = [a[i][1], a[j][1]], d = p.v ^ q.v; if (p.m === q.m && d && !(d & (d - 1))) { used.add(a[i][0]); used.add(a[j][0]); nx.set((p.v & ~d) + '/' + (p.m | d), { v: p.v & ~d, m: p.m | d, c: [...new Set(p.c.concat(q.c))] }); } }
            a.forEach(([k, x]) => { if (!used.has(k)) pr.push(x); });
            cur = nx;
        }
        const lit = p => { let k = 0; for (let b = 0; b < n; b++) if (!(p.m >> b & 1)) k++; return k; };
        let best = null;
        const go = (left, from, got) => {
            if (!left.length) { const c = got.length * 100 + got.reduce((s, p) => s + lit(p), 0); if (!best || c < best.c) best = { c, got }; return; }
            if (best && (got.length + 1) * 100 > best.c) return;
            pr.filter(p => p.c.includes(left[0])).forEach(p => go(left.filter(x => !p.c.includes(x)), 0, got.concat(p)));
        };
        go(ones, 0, []);
        const one = (t, a) => (a.length > 1 ? { t, a } : a[0]);
        return one('or', best.got.sort((a, b) => b.v - a.v).map(p => one('and', vars.map((x, i) => { const b = n - 1 - i; return p.m >> b & 1 ? null : p.v >> b & 1 ? { t: 'v', n: x } : { t: 'not', a: [{ t: 'v', n: x }] }; }).filter(Boolean))));
    }
    const lgOnes = (ast, vars) => [...Array(1 << vars.length)].map((_, i) => i).filter(i => lgEv(ast, Object.fromEntries(vars.map((x, k) => [x, i >> (vars.length - 1 - k) & 1]))));
    const lits = n => (leaf(n) ? 1 : n.a.reduce((s, x) => s + lits(x), 0));
    // هل الدالة XOR أو XNOR لكل المتغيرات؟
    const lgPar = (vars, ones) => { const n = vars.length, od = i => bits(i, n).replace(/0/g, '').length & 1; if (n < 2 || ones.length !== 1 << (n - 1)) return null; const o = ones.every(i => od(i)), e = ones.every(i => !od(i)), x = { t: 'xor', a: vars.map(q => ({ t: 'v', n: q })) }; return o ? x : e ? { t: 'not', a: [x] } : null; };
    // الدوائر المتكاملة المطلوبة: [النوع، المداخل] ← قطع 74xx
    function lgChips(gs) {
        const need = {}, put = (id, k) => { need[id] = (need[id] || 0) + k; };
        gs.forEach(([g, k]) => {
            if (g === 'NOT') put('7404', 1);
            else if (k === 2) put({ AND: '7408', OR: '7432', XOR: '7486', NAND: '7400', NOR: '7402', XNOR: '74266' }[g], 1);
            else if (g === 'AND' && k < 5) put(k === 3 ? '7411' : '7421', 1); else if (g === 'NAND' && k < 5) put(k === 3 ? '7410' : '7420', 1); else if (g === 'NOR' && k === 3) put('7427', 1);
            else { const b = { AND: '7408', NAND: '7408', OR: '7432', NOR: '7432', XOR: '7486', XNOR: '7486' }[g], inv = /^(N|XN)/.test(g); put(b, k - (inv ? 2 : 1)); if (inv) put({ NAND: '7400', NOR: '7402', XNOR: '74266' }[g], 1); }
        });
        return Object.entries(need).sort((a, b) => a[0] - b[0]).map(([id, k]) => { const per = CHIP[id].g.length; return { id, k, per, n: Math.ceil(k / per) }; });
    }
    const lgChipHTML = gs => { const c = lgChips(gs), q = c.reduce((s, x) => s + x.n, 0); return c.length ? `<div class="lg-ch">${c.map(x => `<div><b class="ltr">${x.n} × ${ls(x.id)}</b><span>${CHIP[x.id].name}</span><i>${T(`تُستعمل ${x.k} من ${x.n * x.per}`, `${x.k} of ${x.n * x.per} used`)}</i></div>`).join('')}</div><p class="faint">${T(`المجموع: ${q === 1 ? 'دائرة متكاملة واحدة' : q === 2 ? 'دائرتان متكاملتان' : q + ' دوائر متكاملة'}، ولكل واحدة طرفا تغذية.`, `Total: ${q} chip${q > 1 ? 's' : ''}, each with its two supply pins.`)}</p>` : `<p class="lab-desc">${T('لا تحتاج الدائرة إلى أي بوابة.', 'The circuit needs no gates.')}</p>`; };
    const LGP = ["X + Y'Z", "XY' + X'Z", "A'B + AB'", '(A + B)(A + C)', "(AB)' + C", 'AB + BC + CA'], lgSrcH = s => { const p = lgParse(s); return p.err ? esc(s) : lgH(p.ast); };
    function lgTab(b) {
        const KEYS = ['A', 'B', 'C', 'D', '+', 'X', 'Y', 'Z', '·', '⊕', "'", '(', ')', 'del', 'clr'];
        b.innerHTML = `<div class="card lab-bench" data-bench></div>` + card(T('اكتب المعادلة', 'Write the expression'), tf('src', ltr('F ='), LG.src, { im: 'none', max: 40 }) + `<p class="lg-er faint" data-er></p><div class="lg-kb" dir="ltr">${KEYS.map(k => `<button type="button" data-key="${esc(k)}"${k === 'del' ? ` aria-label="${T('مسح آخر رمز', 'Delete')}"` : ''}>${k === 'del' ? '⌫' : k === 'clr' ? T('مسح', 'Clear') : k === "'" ? '<span class="nt">A</span>' : k === '⊕' ? XO : k}</button>`).join('')}</div><div class="lt-pre lg-p" dir="ltr">${LGP.map(s => `<button data-pre="${esc(s)}">${lgSrcH(s)}</button>`).join('')}</div>`, { cls: 'lab-ctl' }) +
            card(T('جدول الحقيقة', 'Truth table'), '<div data-tt></div>', { side: 1, cls: 'lab-res' }) + card(T('التبسيط', 'Simplification'), '<div data-mn></div>', { cls: 'lab-res' }) + card(T('الدوائر المتكاملة المطلوبة', 'Chips you need'), '<div data-ch></div>', { pic: 'ictest' }) + card(T('اختبر نفسك', 'Test yourself'), '<div data-quiz></div>', { pic: 'logic' }) +
            idea(T(`لرسم دائرة من معادلة ابدأ بالمتممات، فلكل متغير فوقه خط بوابة ${ltr('NOT')}. ثم ارسم بوابة ${ltr('AND')} لكل حد فيه ضرب، وأخيرًا اجمع الحدود ببوابة ${ltr('OR')}. وعدد صفوف جدول الحقيقة ${ltr('N = 2<sup>n</sup>')} حيث ${ltr('n')} عدد المتغيرات.`, 'To draw a circuit from an expression, start with the complements: each variable with a bar needs a NOT gate. Then draw an AND gate for each product term, and join the terms with an OR gate. The truth table has N = 2<sup>n</sup> rows, where n is the number of variables.'));
        const $ = q => b.querySelector(q), inp = $('[data-t="src"]');
        let P = lgParse(LG.src);
        if (P.err) { LG.src = LGP[0]; inp.value = LG.src; P = lgParse(LG.src); }
        const live = () => {
            const { ast, vars } = P, subs = [], seen = new Set([lgH(ast)]);
            (function go(n) { if (leaf(n)) return; n.a.forEach(go); const h = lgH(n); if (!seen.has(h)) { seen.add(h); subs.push(n); } })(ast);
            const cols = subs.length < 4 ? subs : [];
            $('[data-bench]').innerHTML = `<div class="lg-f">${eq(`F = ${lgH(ast)} = <b>${lgEv(ast, LG.v)}</b>`, 'big')}</div>` + lgDraw(ast, vars, LG.v);
            $('[data-tt]').innerHTML = vars.length ? ttHTML(vars, cols.map(x => lgH(x)).concat('<b>F</b>'), r => { const o = Object.fromEntries(vars.map((x, i) => [x, r[i]])); return cols.concat(ast).map(x => lgEv(x, o)); }, vars.map(x => LG.v[x] || 0), vars.length > 3 ? 'tight' : '') : `<p class="lab-desc">${T('لا توجد متغيرات في المعادلة.', 'There are no variables in the expression.')}</p>`;
        };
        const upd = () => {
            const { ast, vars } = P, ones = lgOnes(ast, vars), m = lgMin(vars, ones), par = lgPar(vars, ones), g0 = lgGates(ast), g1 = lgGates(m), less = lits(m) < lits(ast) || (lits(m) === lits(ast) && g1.length < g0.length);
            live();
            $('[data-mn]').innerHTML = (vars.length ? eq(`F = Σm(${ones.join(', ')})`) + `<p class="faint lg-n">${T('أرقام صفوف الجدول التي مخرجها 1.', 'The table rows whose output is 1.')}</p>` : '') + (less ? `<p class="lab-desc">${T('يمكن كتابة الدالة بصيغة أبسط تعطي الجدول نفسه:', 'The function has a simpler form with the same truth table:')}</p>` + eq(`F = <b>${lgH(m)}</b>`, 'big') + `<p class="lab-desc">${T(`عدد البوابات ينزل من ${g0.length} إلى ${g1.length}.`, `The gate count goes from ${g0.length} to ${g1.length}.`)}</p><button class="btn sm" data-use="${esc(lgSrc(m))}">${T('ارسم الصيغة المبسطة', 'Draw the simpler form')}</button>` : `<p class="lab-desc">${T('هذه أبسط صيغة لمجموع حدود الضرب.', 'This is already the simplest sum-of-products form.')}</p>`) + (par && lgH(par) !== lgH(ast) ? `<p class="lab-desc">${T('وتكافئ بوابة واحدة:', 'It is also equal to a single gate:')}</p>` + eq(`F = ${lgH(par)}`) : '');
            $('[data-ch]').innerHTML = lgChipHTML(g0);
            mark(b, id => lgClean(id) === lgClean(LG.src));
        };
        const read = src => { const p = lgParse(src); $('[data-er]').innerHTML = p.err || T('الشرطة العلوية تعني NOT، والحروف المتجاورة تعني AND.', 'A bar means NOT, and letters side by side mean AND.'); $('[data-er]').classList.toggle('bad', !!p.err); if (p.err) return false; P = p; LG.src = src; upd(); return true; };
        const set = src => { inp.value = src; bad(inp, read(src)); };
        bindT(b, () => read(inp.value));
        bindPre(b, set);
        const kb = $('.lg-kb');
        kb.addEventListener('pointerdown', e => e.preventDefault());
        kb.addEventListener('click', e => {
            const x = e.target.closest('[data-key]'), k = x && x.getAttribute('data-key'), v = inp.value, a = inp.selectionStart == null || (document.activeElement !== inp && inp.selectionStart === 0) ? v.length : inp.selectionStart, z = Math.max(a, inp.selectionEnd || a);
            if (!k) return;
            const [n, at] = k === 'clr' ? ['', 0] : k === 'del' ? (z > a ? [v.slice(0, a) + v.slice(z), a] : [v.slice(0, Math.max(0, a - 1)) + v.slice(a), Math.max(0, a - 1)]) : [v.slice(0, a) + k + v.slice(z), a + 1];
            inp.value = n; try { inp.setSelectionRange(at, at); } catch (_) { /* الخانة مو ظاهرة */ } bad(inp, read(n));
        });
        b.addEventListener('click', e => { const u = e.target.closest('[data-use]'); if (u) { set(u.getAttribute('data-use')); $('[data-bench]').scrollIntoView({ block: 'nearest', behavior: motionOn() ? 'smooth' : 'auto' }); } });
        bindSwitches($('[data-bench]'), k => { LG.v[k] = (LG.v[k] || 0) ^ 1; live(); });
        bindRows($('[data-tt]'), r => { P.vars.forEach((x, i) => { LG.v[x] = r[i]; }); live(); });
        quizBox($('[data-quiz]'), LG.q, () => { const L = ['AB + C', 'A(B + C)', "A + B'C", "AB' + C", '(A + B)C', "(AB)'C", "A'B + C", "(A + B)'C", "AB + A'C", "A'B + AB'", 'A ⊕ BC', "(A ⊕ B)C'"], s = pick(L), p = lgParse(s); return Object.assign({ h: `<p class="q">${T('أي معادلة تمثل هذه الدائرة؟', 'Which expression matches this circuit?')}</p>` + lgDraw(p.ast, p.vars, {}, true), why: eq(`F = ${lgH(p.ast)}`) }, mix(lgH(p.ast), L.filter(x => x !== s).sort(() => Math.random() - 0.5).map(lgSrcH))); });
        read(LG.src); inp.value = LG.src;
    }
    const lgSrc = (n, p) => { if (leaf(n)) return String(n.t === 'v' ? n.n : n.v); if (n.t === 'not') return leaf(n.a[0]) ? lgSrc(n.a[0]) + "'" : `(${lgSrc(n.a[0])})'`; const s = n.a.map(x => lgSrc(x, LP[n.t] + 0.5)).join({ and: '', or: ' + ', xor: ' ⊕ ' }[n.t]); return LP[n.t] < (p || 0) ? `(${s})` : s; };
    function ltTab(b) {
        b.innerHTML = card(T('جدول الحقيقة', 'Truth table'), `${segBtns('mini', [[2, T('متغيران', '2 variables')], [3, T('ثلاثة', '3')], [4, T('أربعة', '4')]], LG.n)}<p class="lab-desc">${T('اضغط على قيمة المخرج F لتبديلها، والتطبيق يستخرج المعادلة ويرسم الدائرة.', 'Tap a value of F to flip it. The app works out the expression and draws the circuit.')}</p><div data-tt></div>`, { cls: 'lab-res' }) + '<div class="card lab-bench" data-side data-bench></div>' + card(SOLVE(), '<div data-st></div>', { cls: 'lab-res' }) + card(T('الدوائر المتكاملة المطلوبة', 'Chips you need'), '<div data-ch></div>', { pic: 'ictest' });
        const $ = q => b.querySelector(q), V = () => 'ABCD'.slice(0, LG.n).split('');
        const upd = () => {
            const vars = V(), n = LG.n, ones = LG.t.map((x, i) => (x ? i : -1)).filter(i => i >= 0), m = lgMin(vars, ones), cur = vars.map(x => LG.v[x] || 0), k = parseInt(cur.join(''), 2), par = lgPar(vars, ones), term = i => vars.map((x, q) => (i >> (n - 1 - q) & 1 ? x : `<span class="nt">${x}</span>`)).join('');
            $('[data-tt]').innerHTML = `<table class="lab-tbl tt${n > 3 ? ' tight' : ''}" dir="ltr"><tr><th>#</th>${vars.map(x => `<th>${x}</th>`).join('')}<th class="sep">F</th></tr>${LG.t.map((f, i) => `<tr data-r="${i}"${i === k ? ' class="on"' : ''}><td class="faint">${i}</td>${bits(i, n).split('').map(x => `<td>${x}</td>`).join('')}<td class="sep"><button class="lg-o${f ? ' on' : ''}" data-o="${i}" role="switch" aria-checked="${!!f}" aria-label="F ${bits(i, n)}">${f}</button></td></tr>`).join('')}</table>`;
            $('[data-bench]').innerHTML = `<div class="lg-f">${eq(`F = ${lgH(m)}`, 'big')}</div>` + lgDraw(m, vars, LG.v);
            $('[data-st]').innerHTML = ones.length && ones.length < 1 << n ? steps([
                [T('حدد الصفوف التي فيها المخرج 1:', 'Pick the rows where the output is 1:'), `F = Σm(${ones.join(', ')})`],
                ones.length < 9 ? [T('اكتب لكل صف حد ضرب: المتغير كما هو إذا كانت قيمته 1، ومتممه إذا كانت 0. ثم اجمع الحدود:', 'Write a product term for each row: the variable as it is when it is 1, and its complement when it is 0. Then add the terms:'), `F = ${ones.map(term).join(' + ')}`] : null,
                [T('اختصر الحدود التي تختلف في متغير واحد فقط:', 'Combine the terms that differ in a single variable:'), `F = <b>${lgH(m)}</b>`],
                par ? [T('وتكافئ بوابة واحدة:', 'It is equal to a single gate:'), `F = ${lgH(par)}`] : null]) : `<p class="lab-desc">${ones.length ? T('المخرج 1 في كل الصفوف، فالدالة ثابتة ولا تحتاج إلى بوابات.', 'The output is 1 in every row, so the function is constant and needs no gates.') : T('المخرج 0 في كل الصفوف، فالدالة ثابتة ولا تحتاج إلى بوابات.', 'The output is 0 in every row, so the function is constant and needs no gates.')}</p>`;
            $('[data-ch]').innerHTML = lgChipHTML(lgGates(m));
        };
        bindSeg($('.seg'), v => { LG.n = +v; LG.t = [...Array(1 << LG.n)].map((_, i) => { const c = bits(i, LG.n).replace(/0/g, '').length; return LG.n === 2 ? +(c === 1) : +(c > 1); }); upd(); });
        b.addEventListener('click', e => {
            const o = e.target.closest('[data-o]'), r = e.target.closest('tr[data-r]');
            if (o) { const i = o.getAttribute('data-o'); LG.t[i] ^= 1; upd(); const x = b.querySelector(`[data-o="${i}"]`); if (x) x.focus({ preventScroll: true }); } else if (r) { bits(+r.getAttribute('data-r'), LG.n).split('').forEach((x, i) => { LG.v['ABCD'[i]] = +x; }); upd(); }
        });
        bindSwitches($('[data-bench]'), k => { LG.v[k] = (LG.v[k] || 0) ^ 1; upd(); });
        upd();
    }

    // ===================================================================== محوّل أنظمة العد. الحساب بأعداد صحيحة (بسط ومقام) حتى تطلع الكسور مضبوطة
    const CV = { s: '156', b: 10, to: 2, q: {} }, DG = '0123456789ABCDEF', BN = b => ({ 2: T('ثنائي', 'Binary'), 8: T('ثماني', 'Octal'), 10: T('عشري', 'Decimal'), 16: T('سداسي عشر', 'Hexadecimal') })[b], MAXD = { 2: 24, 8: 12, 10: 9, 16: 9 }, BASES = [2, 8, 10, 16];
    const okB = (s, b, max) => /^[0-9A-F]*\.?[0-9A-F]*$/.test(s) && /[0-9A-F]/.test(s) && [...s].every(c => c === '.' || DG.indexOf(c) < b) && s.replace('.', '').length <= (max || MAXD[b]);
    const rat = (s, b) => { const [i, f = ''] = s.split('.'); return { N: [...i + f].reduce((a, c) => a * b + DG.indexOf(c), 0), D: Math.pow(b, f.length) }; };
    const inB = (n, b) => n.toString(b).toUpperCase();
    const toB = ({ N, D }, b, max) => { let r = N % D, f = ''; while (r && f.length < (max || 8)) { r *= b; f += DG[Math.floor(r / D)]; r %= D; } return { s: inB(Math.floor(N / D), b) + (f ? '.' + f : ''), more: r > 0 }; };
    const nb = (s, b) => `(${s})<sub>${b}</sub>`, trim0 = s => { let [i, f] = s.split('.'); i = (i || '0').replace(/^0+(?=.)/, ''); return i + (f ? '.' + f : ''); };
    // مجموعات من ثلاثة أو أربعة بتات حول الفاصلة
    const chunks = (s, k) => { let [i, f = ''] = trim0(s).split('.'); i = i.padStart(Math.ceil(i.length / k) * k, '0'); if (f) f = f.padEnd(Math.ceil(f.length / k) * k, '0'); const c = x => x.match(new RegExp(`.{${k}}`, 'g')) || []; return [c(i), c(f)]; };
    const gRow = (I2, F, f) => ({ h: `<div class="cv-gs" dir="ltr">${I2.map(f).join('')}${F.length ? '<em>.</em>' + F.map(f).join('') : ''}</div>` }), gBox = (a, b, c) => `<span class="cv-g${c ? ' ' + c : ''}"><b>${a}</b><i>${b}</i></span>`;
    const tbl = (head, rows, cls) => ({ h: `<table class="lab-tbl tt cv-t${cls ? ' ' + cls : ''}" dir="ltr"><tr>${head.map(x => `<th>${x}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</table>` });
    function cvSteps(s, b, to) {
        s = trim0(s);
        const v = rat(s, b), r = toB(v, to, to === 10 ? 10 : 8), res = `${nb(s, b)} ${r.more ? '≈' : '='} <b>${nb(r.s + (r.more ? '…' : ''), to)}</b>`, k = { 8: 3, 16: 4 };
        if (to === 10) {
            const [i, f = ''] = s.split('.'), d = [...i + f].map((c, n) => [DG.indexOf(c), i.length - 1 - n]), t = d.length > 6 ? d.filter(x => x[0]) : d;
            return [b === 16 && /[A-F]/.test(s) ? [T('الحروف تمثل الأرقام من 10 إلى 15:', 'Letters stand for the digits 10 to 15:'), [...new Set(s.match(/[A-F]/g))].map(c => `${c} = ${DG.indexOf(c)}`).join(', &nbsp; ')] : null,
                [T('اضرب كل رقم في وزن منزلته، والوزن هو الأساس مرفوعًا إلى رقم المنزلة:', 'Multiply each digit by its place weight, which is the base raised to the place number:'), t.map(([c, p]) => `${c}×${b}<sup>${p < 0 ? '−' + -p : p}</sup>`).join(' + ') || '0', t.length < d.length ? T('كُتبت الحدود غير الصفرية فقط.', 'Only the non-zero terms are written.') : ''],
                [T('اجمع النواتج:', 'Add the products:'), t.map(([c, p]) => num6(c * Math.pow(b, p))).join(' + ') || '0'], [T('الناتج:', 'Result:'), res]];
        }
        if (b === 10) {
            const a = [], fr = [];
            let q = Math.floor(v.N / v.D), m = v.N % v.D;
            do { a.push([`${q} ÷ ${to}`, Math.floor(q / to), `<b>${q % to > 9 ? `${q % to} = ${DG[q % to]}` : q % to}</b>`]); q = Math.floor(q / to); } while (q);
            while (m && fr.length < 8) { const x = m * to, d = Math.floor(x / v.D); fr.push([`${num6(m / v.D)} × ${to}`, num6(x / v.D), `<b>${d > 9 ? `${d} = ${DG[d]}` : d}</b>`]); m = x % v.D; }
            return [[T(`اقسم الجزء الصحيح على ${to} مرة بعد مرة، وسجّل الباقي حتى يصبح الناتج صفرًا. ثم اقرأ البواقي من الأسفل إلى الأعلى:`, `Divide the whole part by ${to} again and again, writing down each remainder until the quotient is zero. Then read the remainders from bottom to top:`), tbl([T('القسمة', 'Division'), T('الناتج', 'Quotient'), T('الباقي', 'Remainder')], a, 'up')],
                fr.length ? [T(`اضرب الجزء الكسري في ${to} مرة بعد مرة، وسجّل الجزء الصحيح. ثم اقرأ الأرقام من الأعلى إلى الأسفل:`, `Multiply the fraction by ${to} again and again, writing down the whole part. Then read the digits from top to bottom:`), tbl([T('الضرب', 'Multiplication'), T('الناتج', 'Product'), T('الجزء الصحيح', 'Whole part')], fr, 'dn'), m ? T('الكسر لا ينتهي في هذا النظام، فتوقفنا عند ثماني مراتب.', 'The fraction does not end in this base, so it stops at eight places.') : ''] : null, [T('الناتج:', 'Result:'), res]];
        }
        const up = (x, n) => { const [i, f] = chunks(x, k[n]); return [T(`قسّم الأرقام الثنائية إلى مجموعات من ${k[n] === 3 ? 'ثلاثة' : 'أربعة'} بتات بدءًا من الفاصلة، وأكمل الناقص بأصفار، ثم اكتب قيمة كل مجموعة:`, `Split the bits into groups of ${k[n]}, starting at the point and padding with zeros. Then write the value of each group:`), gRow(i, f, g => gBox(g, DG[parseInt(g, 2)]))]; };
        const down = (x, n) => [T(`اكتب كل رقم ${n === 8 ? 'ثماني بثلاثة' : 'سداسي عشر بأربعة'} بتات:`, `Write each ${n === 8 ? 'octal digit as 3' : 'hexadecimal digit as 4'} bits:`), gRow([...x.split('.')[0]], [...(x.split('.')[1] || '')], c => gBox(c, bits(DG.indexOf(c), k[n]), 'r'))];
        const two = toB(v, 2, 40).s;
        return [b !== 2 ? down(s, b) : null, to !== 2 ? up(two, to) : null, [T('الناتج:', 'Result:'), res]];
    }
    const CVP = [['101010', 2], ['101.01', 2], ['1100.101', 2], ['59', 10], ['35.375', 10], ['0.78125', 10], ['127.4', 8], ['153.6875', 10], ['B65F', 16], ['101110.1010', 2]];
    function convert(b) {
        b.innerHTML = card('', `<div data-f></div>${segBtns('mini', BASES.map(x => [x, x]), CV.b, true)}<p class="faint cv-h" data-h></p><div class="cv-rs" data-rs></div>`, { cls: 'lab-ctl' }) + card(T('لوحة البتات', 'Bit board'), '<div class="cv-bt" dir="ltr" data-bt></div>', { k: 'bt' }) + card(T('أمثلة من المحاضرات', 'Lecture examples'), `<div class="lt-pre cv-p" dir="ltr">${CVP.map(([s, x]) => `<button data-pre="${s}/${x}">${nb(s, x)}</button>`).join('')}</div>`) +
            card(SOLVE(), `<div data-to></div><div data-st></div>`, { side: 1, cls: 'lab-res' }) + card(T('اختبر نفسك', 'Test yourself'), '<div data-quiz></div>', { pic: 'convert' }) + idea(T(`كل نظام عدّ له أساس، ووزن كل منزلة هو الأساس مرفوعًا إلى رقمها. وبما أن ${ltr('8 = 2³')} و ${ltr('16 = 2⁴')} فإن كل رقم ثماني يقابل ثلاثة بتات، وكل رقم سداسي عشر يقابل أربعة بتات، لذلك يكون التحويل بينها بالتجميع بلا قسمة.`, 'Every number system has a base, and each place is worth the base raised to its position. Because 8 = 2³ and 16 = 2⁴, each octal digit matches three bits and each hexadecimal digit matches four, so converting between them is just grouping, with no division.'));
        const $ = q => b.querySelector(q);
        const fld = () => { $('[data-f]').innerHTML = tf('n', T('العدد', 'Number'), CV.s, { im: CV.b === 16 ? 'text' : 'decimal', max: 25 }); };
        const upd = () => {
            const v = rat(CV.s, CV.b), n = Math.floor(v.N / v.D), to = CV.to === CV.b ? (CV.b === 10 ? 2 : 10) : CV.to, wd = n > 255 ? 16 : 8;
            $('[data-h]').textContent = T(`الأساس ${CV.b}: الأرقام المسموحة من 0 إلى ${DG[CV.b - 1]}`, `Base ${CV.b}: digits 0 to ${DG[CV.b - 1]}`);
            $('[data-rs]').innerHTML = BASES.map(x => { const r = x === CV.b ? { s: trim0(CV.s) } : toB(v, x, x === 10 ? 10 : 8); return `<button data-b="${x}"${x === CV.b ? ' class="on"' : ''}><span>${BN(x)}</span><b class="ltr">${x === 2 ? r.s.replace(/\B(?=(\d{4})+(?!\d)(?=\.|$|\d*$))/g, r.s.includes('.') ? '' : '\u2009') : r.s}${r.more ? '…' : ''}<sub>${x}</sub></b></button>`; }).join('');
            $('[data-k="bt"]').hidden = n > 65535;
            $('[data-bt]').className = 'cv-bt' + (wd > 8 ? ' w' : '');
            $('[data-bt]').innerHTML = [...Array(wd)].map((_, i) => { const k = wd - 1 - i, on = Math.floor(n / Math.pow(2, k)) & 1; return `<button data-bit="${k}" class="${on ? 'on' : ''}" role="switch" aria-checked="${!!on}" aria-label="2^${k} = ${1 << k}"><i>${1 << k}</i><b>${on}</b></button>`; }).join('');
            $('[data-to]').innerHTML = segBtns('mini', BASES.filter(x => x !== CV.b).map(x => [x, T('إلى ', 'to ') + ltr(x)]), to);
            $('[data-st]').innerHTML = steps(cvSteps(CV.s, CV.b, to));
            mark(b, id => id === CV.s + '/' + CV.b);
        };
        const base = nw => { if (!okB(CV.s, nw)) { const r = toB(rat(CV.s, CV.b), nw, nw === 10 ? 6 : 5); CV.s = okB(r.s, nw) ? r.s : '0'; } CV.b = nw; segOn(b, '.lab-ctl .seg', nw); fld(); upd(); };
        bindSeg($('.lab-ctl .seg'), v => base(+v));
        bindT(b, (k, s) => { if (!okB(s, CV.b)) return false; CV.s = s; upd(); return true; });
        bindPre(b, id => { const [s, x] = id.split('/'); CV.s = s; CV.b = +x; segOn(b, '.lab-ctl .seg', x); fld(); upd(); });
        b.addEventListener('click', e => {
            const r = e.target.closest('[data-b]'), t = e.target.closest('[data-to] [data-v]'), x = e.target.closest('[data-bit]');
            if (r) { const nw = +r.getAttribute('data-b'); if (nw !== CV.b) { const q = toB(rat(CV.s, CV.b), nw, nw === 10 ? 6 : 5).s; if (okB(q, nw)) { CV.s = q; CV.b = nw; segOn(b, '.lab-ctl .seg', nw); fld(); upd(); } } } else if (t) { CV.to = +t.getAttribute('data-v'); upd(); } else if (x) {
                const k = +x.getAttribute('data-bit'), v = rat(CV.s, CV.b), n = Math.floor(v.N / v.D) ^ 1 << k, f = CV.s.split('.')[1], s = inB(n, CV.b) + (f ? '.' + f : '');
                if (okB(s, CV.b)) { CV.s = s; putT(b, 'n', s); upd(); const y = b.querySelector(`[data-bit="${k}"]`); if (y) y.focus({ preventScroll: true }); }
            }
        });
        quizBox($('[data-quiz]'), CV.q, () => { const f = pick(BASES), t = pick(BASES.filter(x => x !== f)), n = 9 + rnd(230), W2 = [n, n + 1, n - 1, n ^ 6, n + 8, n ^ 3, n + 16]; return Object.assign({ h: `<p class="q">${T(`كم يساوي ${ltr(nb(inB(n, f), f))} في النظام ال${BN(t)}؟`, `What is ${nb(inB(n, f), f)} in ${BN(t).toLowerCase()}?`)}</p>`, why: steps(cvSteps(inB(n, f), f, t)) }, mix(inB(n, t), W2.map(x => inB(x, t)))); });
        fld(); upd();
    }

    // ===================================================================== الحساب الثنائي (وبقية الأسس) والمتممات
    const BA = { b: 2, op: '+', x: '111011', y: '10010', q: {} }, CO = { b: 2, k: 1, m: '11100', n: '111', q: {} };
    S.ba = 'op';
    const BAL = { '+': 12, '−': 12, '×': 7, '÷': 10 };
    // جدول أعمدة: كل سطر [الصنف، الخانات من اليسار، العلامة]
    const grid = rows => { const n = Math.max(...rows.map(r => r[1].length)); return `<div class="ba-w"><table class="ba" dir="ltr">${rows.map(([c, a, sg]) => `<tr${c ? ` class="${c}"` : ''}><th>${sg || ''}</th>${'<td></td>'.repeat(n - a.length)}${a.map(x => `<td${x === '.' ? ' class="p"' : ''}>${x === ' ' ? '' : x}</td>`).join('')}</tr>`).join('')}</table></div>`; };
    const val10 = (s, b) => { const v = rat(s, b), r = toB(v, 10, 6); return r.s + (r.more ? '…' : ''); };
    // الرقمان بنفس عدد المنازل قبل الفاصلة وبعدها
    const pair = (x, y) => { const [a, f = ''] = trim0(x).split('.'), [c, g = ''] = trim0(y).split('.'), F = Math.max(f.length, g.length), I2 = Math.max(a.length, c.length); return { F, I: I2, A: a.padStart(I2, '0') + f.padEnd(F, '0'), B: c.padStart(I2, '0') + g.padEnd(F, '0'), a: a.length, c: c.length }; };
    const cells = (s, F, hide) => { const o = [...s].map((c, i) => (i < (hide || 0) ? ' ' : c)); if (F) o.splice(s.length - F, 0, '.'); return o; };
    function baAdd(x, y, b) {
        const p = pair(x, y), n = p.A.length, C = Array(n + 1).fill(' ');
        let c = 0, r = '', k = 0;
        for (let i = n - 1; i >= 0; i--) { const s = DG.indexOf(p.A[i]) + DG.indexOf(p.B[i]) + c; r = DG[s % b] + r; c = s >= b ? 1 : 0; if (c) { C[i] = '1'; k++; } }
        if (c) r = '1' + r;
        const cy = C.slice(); if (p.F) cy.splice(n + 1 - p.F, 0, ' ');
        const w = r.length, pad = s => ' '.repeat(w - n) + s;
        return { r: p.F ? r.slice(0, -p.F) + '.' + r.slice(-p.F) : r, k, h: grid([['c', c ? cy : cy.slice(1)], ['', cells(pad(p.A), p.F, w - n + p.I - p.a)], ['', cells(pad(p.B), p.F, w - n + p.I - p.c), '+'], ['r', cells(r, p.F)]]) };
    }
    function baSub(x, y, b) {   // x ≥ y
        const p = pair(x, y), n = p.A.length, C = Array(n).fill(' ');
        let c = 0, r = '', k = 0;
        for (let i = n - 1; i >= 0; i--) { let d = DG.indexOf(p.A[i]) - DG.indexOf(p.B[i]) - c; c = d < 0 ? 1 : 0; if (c) { d += b; k++; if (i) C[i - 1] = '1'; } r = DG[d] + r; }
        const cy = C.slice(); if (p.F) cy.splice(n - p.F, 0, ' ');
        return { r: trim0(p.F ? r.slice(0, -p.F) + '.' + r.slice(-p.F) : r), k, h: grid([['c', cy], ['', cells(p.A, p.F, p.I - p.a)], ['', cells(p.B, p.F, p.I - p.c), '−'], ['r', cells(r, p.F)]]) };
    }
    function baMul(x, y, b) {
        x = trim0(x); y = trim0(y);
        const X = x.replace('.', '').replace(/^0+(?=.)/, ''), Y = y.replace('.', '').replace(/^0+(?=.)/, ''), fx = (x.split('.')[1] || '').length, fy = (y.split('.')[1] || '').length, a = parseInt(X, b), P = inB(a * parseInt(Y, b), b), F = fx + fy, full = P.padStart(F + 1, '0'), r = trim0(F ? full.slice(0, -F) + '.' + full.slice(-F) : full);
        const rows = [...Y].reverse().map((d, i) => ['', [...inB(a * DG.indexOf(d), b).padStart(X.length, '0'), ...'0'.repeat(i)], i && i === Y.length - 1 ? '+' : '']);
        if (rows.length) rows[0][0] = 'l';
        return { r: r.includes('.') ? r.replace(/0+$/, '').replace(/\.$/, '') : r, F, fx, fy, P, h: grid([['', [...X]], ['', [...Y], '×'], ...rows, ...(rows.length > 1 ? [['r', [...P]]] : [])]) };
    }
    function baDiv(x, y, b) {   // ← جدول القسمة المطولة. الفاصلة تنزاح من القاسم أولًا
        const p = pair(x, y), D = parseInt(p.B, b), N = p.A.replace(/^0+(?=.)/, ''), rows = [];
        let r = 0, q = '', f = '';
        [...N].forEach(d => { const t = r * b + DG.indexOf(d), k = Math.floor(t / D); if (k || q) { q += DG[k]; rows.push([inB(t, b), `<b>${DG[k]}</b>`, inB(k * D, b), inB(t - k * D, b)]); } r = t - k * D; });
        const rem = r;
        while (r && f.length < 6) { const t = r * b, k = Math.floor(t / D); f += DG[k]; r = t - k * D; }
        return { q: q || '0', rem: inB(rem, b), f, more: r > 0, rows, sh: p.F, N, D: inB(D, b) };
    }
    const BAP = [['111011', '+', '10010', 2], ['111.1101', '+', '11.01', 2], ['10110', '−', '1001', 2], ['111', '×', '101', 2], ['1.111', '×', '1.001', 2], ['11110', '÷', '101', 2], ['735', '−', '224', 8], ['58', '+', '24', 16], ['AC44.22', '−', 'CDF.26', 16]];
    function opTab(b) {
        const OPS = [['+', '+'], ['−', '−'], ['×', '×'], ['÷', '÷']];
        b.innerHTML = card('', `<div class="ba-sg">${segBtns('mini ba-b', BASES.map(x => [x, x]), BA.b, true)}${segBtns('mini ba-o', OPS, BA.op, true)}</div><div class="lt-fs" data-f></div><p class="faint lg-er" data-er></p><div class="lt-pre cv-p" dir="ltr">${BAP.map((x, i) => `<button data-pre="${i}">${x[0]} ${x[1]} ${x[2]}${x[3] !== 2 ? `<sub>${x[3]}</sub>` : ''}</button>`).join('')}</div>`, { cls: 'lab-ctl' }) +
            card(T('الحل بالأعمدة', 'Column working'), '<div data-g></div>', { cls: 'lab-res' }) + card(T('التحقق بالعشري', 'Check in decimal'), '<div data-ck></div>', { side: 1, cls: 'lab-res' }) + card(T('القاعدة', 'The rule'), '<div data-ru></div>', { cls: 'lab-res' }) + card(T('اختبر نفسك', 'Test yourself'), '<div data-quiz></div>', { pic: 'binary' });
        const $ = q => b.querySelector(q), er = $('[data-er]');
        const RU = () => ({ '+': BA.b === 2 ? eq('0 + 0 = 0 &nbsp;&nbsp; 0 + 1 = 1') + eq('1 + 1 = 10 &nbsp;&nbsp; 1 + 1 + 1 = 11') : `<p class="lab-desc">${T(`اجمع الرقمين بالعشري. إذا كان المجموع أصغر من ${BA.b} فاكتبه كما هو، وإذا كان ${BA.b} أو أكثر فاطرح منه ${BA.b} واحمل 1 إلى المنزلة التالية.`, `Add the two digits in decimal. If the sum is below ${BA.b}, write it down. If it is ${BA.b} or more, subtract ${BA.b} and carry 1 to the next place.`)}</p>`,
            '−': BA.b === 2 ? eq('0 − 0 = 0 &nbsp;&nbsp; 1 − 0 = 1') + eq('1 − 1 = 0 &nbsp;&nbsp; 10 − 1 = 1') : `<p class="lab-desc">${T(`إذا كان الرقم العلوي أصغر من السفلي فاستعر 1 من المنزلة التالية، وقيمة المستعار ${BA.b}.`, `If the top digit is smaller than the bottom one, borrow 1 from the next place. The borrowed 1 is worth ${BA.b}.`)}</p>`,
            '×': `<p class="lab-desc">${T('اضرب العدد الأول في كل رقم من الثاني، وأزح كل سطر منزلة إلى اليسار، ثم اجمع الأسطر. وعدد منازل الكسر في الناتج يساوي مجموعها في العددين.', 'Multiply the first number by each digit of the second, shift each row one place to the left, then add the rows. The result has as many fraction places as the two numbers together.')}</p>`,
            '÷': `<p class="lab-desc">${T('أنزل أرقام المقسوم واحدًا بعد آخر. إذا كان الجزء أكبر من القاسم أو يساويه فاكتب عدد مرات احتوائه واطرح، وإلا فاكتب 0.', 'Bring the digits down one at a time. If the part is at least the divisor, write how many times it fits and subtract. Otherwise write 0.')}</p>` })[BA.op];
        const flds = () => { const im = BA.b === 16 ? 'text' : 'decimal'; $('[data-f]').innerHTML = tf('x', T('العدد الأول', 'First number'), BA.x, { im, max: BAL[BA.op] + 1 }) + tf('y', T('العدد الثاني', 'Second number'), BA.y, { im, max: BAL[BA.op] + 1 }); };
        const good = s => okB(s, BA.b, BAL[BA.op]);
        const upd = () => {
            const { x, y, b: B, op } = BA, N = s => nb(trim0(s), B), X = rat(x, B), Y = rat(y, B), less = X.N * Y.D < Y.N * X.D;
            let g, res, chk;
            $('[data-ru]').innerHTML = RU();
            if (op === '÷' && !Y.N) { er.innerHTML = T('القسمة على صفر غير معرّفة.', 'Division by zero is undefined.'); er.classList.add('bad'); $('[data-g]').innerHTML = $('[data-ck]').innerHTML = '<p class="faint">—</p>'; return; }
            er.classList.remove('bad'); er.innerHTML = T(`الأرقام المسموحة من 0 إلى ${DG[B - 1]}، وحتى ${BAL[op]} مراتب.`, `Digits 0 to ${DG[B - 1]}, up to ${BAL[op]} places.`);
            if (op === '+') { const r = baAdd(x, y, B); res = r.r; g = r.h + `<p class="faint">${r.k ? T('السطر الصغير في الأعلى هو المحمول.', 'The small row on top is the carry.') : T('لا يوجد محمول في هذا الجمع.', 'There is no carry in this addition.')}</p>`; } else if (op === '−') { const r = less ? baSub(y, x, B) : baSub(x, y, B); res = (less ? '−' : '') + r.r; g = (less ? `<p class="lab-desc">${T('العدد الأول أصغر، فاطرح الأصغر من الأكبر وضع إشارة سالبة:', 'The first number is smaller, so subtract the smaller from the larger and add a minus sign:')}</p>` : '') + r.h + `<p class="faint">${r.k ? T('السطر الصغير في الأعلى يبيّن المنازل التي استُعير منها 1.', 'The small row on top shows the places that lent a 1.') : T('لا توجد استعارة في هذا الطرح.', 'There is no borrow in this subtraction.')}</p>`; } else if (op === '×') {
                const r = baMul(x, y, B); res = r.r; g = r.h + (r.F ? `<p class="lab-desc">${T(`منازل الكسر: ${ltr(`${r.fx} + ${r.fy} = ${r.F}`)}، فنضع الفاصلة قبل آخر ${r.F} أرقام:`, `Fraction places: ${r.fx} + ${r.fy} = ${r.F}, so the point goes ${r.F} digits from the right:`)}</p>` + eq(`<b>${r.r}</b>`) : '');
            } else {
                const r = baDiv(x, y, B); res = r.q + (r.f ? '.' + r.f + (r.more ? '…' : '') : '');
                g = (r.sh ? `<p class="lab-desc">${T('أزح الفاصلة في العددين حتى يصبح القاسم عددًا صحيحًا:', 'Shift the point in both numbers until the divisor is whole:')}</p>` + eq(`${r.N} ÷ ${r.D}`) : '') + (r.rows.length ? tbl([T('الجزء', 'Part'), T('الرقم', 'Digit'), T('المطروح', 'Subtract'), T('الباقي', 'Left')], r.rows).h : '') + (r.rem === '0' ? '' : eq(T(`الناتج ${ltr(`<b>${r.q}</b>`)} والباقي ${ltr(`<b>${r.rem}</b>`)}`, `Quotient <b>${r.q}</b>, remainder <b>${r.rem}</b>`)));
            }
            $('[data-g]').innerHTML = g + eq(`${N(x)} ${op} ${N(y)} = <b>${res[0] === '−' ? '−' + nb(res.slice(1), B) : nb(res, B)}</b>`);
            const fx = X.N / X.D, fy = Y.N / Y.D, v = op === '+' ? fx + fy : op === '−' ? fx - fy : op === '×' ? fx * fy : fx / fy;
            chk = num6(v).replace('-', '−');
            $('[data-ck]').innerHTML = B === 10 ? `<p class="lab-desc">${T('العددان عشريان أصلًا، والناتج صحيح.', 'Both numbers are already decimal, and the result checks.')} ${okBadge()}</p>` : eq(`${N(x)} = ${val10(x, B)}`) + eq(`${N(y)} = ${val10(y, B)}`) + eq(`${val10(x, B)} ${op} ${val10(y, B)} = <b>${chk}</b>`) + okBadge();
            mark(b, id => { const q = BAP[id]; return q[0] === x && q[1] === op && q[2] === y && q[3] === B; });
        };
        const fit = () => { ['x', 'y'].forEach(k => { if (!good(BA[k])) BA[k] = { 2: { x: '1101', y: '101' }, 8: { x: '735', y: '224' }, 10: { x: '89', y: '34' }, 16: { x: 'A5', y: '3C' } }[BA.b][k]; }); flds(); upd(); };
        bindSeg($('.ba-b'), v => { BA.b = +v; fit(); }); bindSeg($('.ba-o'), v => { BA.op = v; fit(); });
        bindT(b, (k, s) => { if (!good(s)) return false; BA[k] = s; upd(); return true; });
        bindPre(b, id => { [BA.x, BA.op, BA.y, BA.b] = BAP[id]; segOn(b, '.ba-b', BA.b); segOn(b, '.ba-o', BA.op); flds(); upd(); });
        quizBox($('[data-quiz]'), BA.q, () => { const op = pick(['+', '−', '×']), a = 5 + rnd(op === '×' ? 9 : 40), c = 2 + rnd(op === '×' ? 6 : a - 3), x = Math.max(a, c), y = Math.min(a, c), f = { '+': baAdd, '−': baSub, '×': baMul }[op](inB(x, 2), inB(y, 2), 2), v = parseInt(f.r, 2); return Object.assign({ h: `<p class="q">${T('كم ناتج العملية؟', 'What is the result?')}</p>` + eq(`(${inB(x, 2)})<sub>2</sub> ${op} (${inB(y, 2)})<sub>2</sub>`), why: f.h + eq(`${x} ${op} ${y} = ${v}`) }, mix(inB(v, 2), [v + 1, Math.abs(v - 1), v ^ 2, v + 4, v ^ 5].filter(q => q !== v).map(q => inB(q, 2)))); });
        flds(); upd();
    }
    // المتممات: متمم (الأساس − 1) ومتمم الأساس، والطرح بهما
    const cName = (b, k) => (K.EN ? `${b - 1 + k}'s complement` : `متمم ${b - 1 + k}`);
    const cmp = (s, b, k) => { const r = [...s].map(c => DG[b - 1 - DG.indexOf(c)]).join(''); return k ? inB((parseInt(r, b) + 1) % Math.pow(b, s.length), b).padStart(s.length, '0') : r; };
    const cmp0 = (s, b, k) => (k && !parseInt(s, b) ? '1' + s : cmp(s, b, k));   // متمم الأساس للصفر هو الأساس نفسه مرفوع لعدد المنازل: 100
    const COP = [['11011', '1101', 2, 0], ['1011', '1110', 2, 0], ['11100', '111', 2, 1], ['1111', '10000', 2, 1], ['72532', '3250', 10, 1], ['3250', '72532', 10, 1]];
    function coSteps(m, n, b, k) {   // m − n بالمتمم
        const w = Math.max(m.length, n.length), M = m.padStart(w, '0'), N = n.padStart(w, '0'), C = cmp0(N, b, k), a = baAdd(M, C, b), full = parseInt(M, b) + parseInt(C, b), top = Math.pow(b, w), cy = full >= top, low = inB(full % top, b).padStart(w, '0'), out1 = [];
        out1.push([T(`اجعل العددين بعدد المنازل نفسه (${w}):`, `Give both numbers the same number of places (${w}):`), `${M} − ${N}`], [T(`خذ ${cName(b, k)} للمطروح:`, `Take the ${cName(b, k)} of the number being subtracted:`), `${N} → <b>${C}</b>`], [T('اجمع المطروح منه مع المتمم:', 'Add the first number to the complement:'), [{ h: a.h }, `${M} + ${C} = ${cy ? '<b class="ba-cy">1</b> ' : ''}${low}`]]);
        let r;
        if (cy) { r = k ? low : inB(full % top + 1, b).padStart(w, '0'); out1.push([k ? T('ظهر محمول (1)، فالناتج موجب، ونهمل المحمول:', 'There is a carry of 1, so the result is positive and the carry is dropped:') : T('ظهر محمول (1)، فالناتج موجب، ونضيف المحمول إلى الناتج:', 'There is a carry of 1, so the result is positive and the carry is added to it:'), k ? `<b>${r}</b>` : `${low} + 1 = <b>${r}</b>`]); } else { r = cmp(low, b, k); const z = !parseInt(r, b); out1.push([T(`لا يوجد محمول، فالناتج سالب، ونأخذ ${cName(b, k)} للناتج:`, `There is no carry, so the result is negative. Take the ${cName(b, k)} of it:`), `${low} → ${z ? '' : '−'}<b>${r}</b>`]); r = (z ? '' : '−') + r; }
        const v = parseInt(m, b) - parseInt(n, b);
        out1.push([T('التحقق بالعشري:', 'Check in decimal:'), `${parseInt(m, b)} − ${parseInt(n, b)} = ${String(v).replace('-', '−')} ${okBadge()}`]);
        return { r, st: out1 };
    }
    function coTab(b) {
        b.innerHTML = card('', `<div class="ba-sg">${segBtns('mini ba-b', BASES.map(x => [x, x]), CO.b, true)}<div data-k></div></div><div class="lt-fs" data-f></div><div class="lt-pre cv-p" dir="ltr">${COP.map((x, i) => `<button data-pre="${i}">${x[0]} − ${x[1]}${x[2] === 2 ? '' : `<sub>${x[2]}</sub>`}</button>`).join('')}</div>`, { cls: 'lab-ctl' }) + card(T('متمم العدد الثاني', 'Complement of the second number'), '<div data-c></div>', { cls: 'lab-res' }) + card(T('الطرح بالمتمم', 'Subtraction with the complement'), '<div data-st></div>', { side: 1, cls: 'lab-res' }) + card(T('اختبر نفسك', 'Test yourself'), '<div data-quiz></div>', { pic: 'binary' }) +
            idea(T('الحاسوب لا يحتاج إلى دائرة طرح منفصلة: يحوّل الطرح إلى جمع باستعمال المتمم، فتكفيه دائرة الجامع. ومتمم 2 هو الأكثر استعمالًا لأن المحمول فيه يُهمل ولا يحتاج إلى خطوة إضافية.', 'A computer needs no separate subtraction circuit: it turns subtraction into addition with the complement, so the adder is enough. The 2’s complement is used most because its carry is simply dropped, with no extra step.'));
        const $ = q => b.querySelector(q), good = s => okB(s, CO.b, 8) && !s.includes('.'), im = () => (CO.b === 16 ? 'text' : 'numeric');
        const flds = () => { $('[data-f]').innerHTML = tf('m', T('المطروح منه', 'First number'), CO.m, { im: im(), max: 8 }) + tf('n', T('المطروح', 'Subtract'), CO.n, { im: im(), max: 8 }); $('[data-k]').innerHTML = segBtns('mini ba-k', [[0, cName(CO.b, 0)], [1, cName(CO.b, 1)]], CO.k); };
        const upd = () => {
            const B = CO.b, w = Math.max(CO.m.length, CO.n.length), N = CO.n.padStart(w, '0'), c1 = cmp(N, B, 0), c2 = cmp0(N, B, 1);
            $('[data-c]').innerHTML = `<p class="lab-desc">${B === 2 ? T('متمم 1: اقلب كل بت، فالصفر يصبح 1 والواحد يصبح 0. ومتمم 2: أضف 1 إلى متمم 1.', 'For the 1’s complement, flip every bit: 0 becomes 1 and 1 becomes 0. For the 2’s complement, add 1 to it.') : T(`${cName(B, 0)}: اطرح كل رقم من ${DG[B - 1]}${B === 16 ? ' (أي 15)' : ''}. و${cName(B, 1)}: أضف 1 إلى الناتج.`, `For the ${cName(B, 0)}, subtract each digit from ${DG[B - 1]}${B === 16 ? ' (15)' : ''}. For the ${cName(B, 1)}, add 1 to that.`)}</p>` + grid([['', [...N]], ['l', [...c1], T('متمم ' + (B - 1), (B - 1) + "'s")], ['r', [...c2], T('متمم ' + B, B + "'s")]]);
            $('[data-st]').innerHTML = steps(coSteps(CO.m, CO.n, B, CO.k).st);
            mark(b, id => { const q = COP[id]; return q[0] === CO.m && q[1] === CO.n && q[2] === B && q[3] === CO.k; });
        };
        bindSeg($('.ba-b'), v => { CO.b = +v; if (!good(CO.m)) CO.m = { 2: '1101', 8: '735', 10: '853', 16: 'A5' }[CO.b]; if (!good(CO.n)) CO.n = { 2: '101', 8: '224', 10: '267', 16: '3C' }[CO.b]; flds(); upd(); });
        b.addEventListener('click', e => { const x = e.target.closest('.ba-k [data-v]'); if (x) { CO.k = +x.getAttribute('data-v'); segOn(b, '.ba-k', CO.k); upd(); } });
        bindT(b, (k, s) => { if (!good(s)) return false; CO[k] = s; upd(); return true; });
        bindPre(b, id => { [CO.m, CO.n, CO.b, CO.k] = COP[id]; segOn(b, '.ba-b', CO.b); flds(); upd(); });
        quizBox($('[data-quiz]'), CO.q, () => { const k = rnd(2), B = pick([2, 2, 10]), w = B === 2 ? 5 + rnd(3) : 3 + rnd(2), s = inB(1 + rnd(Math.pow(B, w) - 2), B).padStart(w, '0'), r = cmp(s, B, k); return Object.assign({ h: `<p class="q">${T(`ما ${cName(B, k)} للعدد ${ltr(nb(s, B))}؟`, `What is the ${cName(B, k)} of ${nb(s, B)}?`)}</p>`, why: eq(`${s} → ${cmp(s, B, 0)}${k ? ` + 1 = ${r}` : ''}`) }, mix(r, [cmp(s, B, k ^ 1), s, inB((parseInt(r, B) + 2) % Math.pow(B, w), B).padStart(w, '0'), [...r].reverse().join(''), inB((parseInt(r, B) + 5) % Math.pow(B, w), B).padStart(w, '0')])); });
        flds(); upd();
    }

    // ===================================================================== أنظمة الترميز: BCD و 2421 و Excess-3 وغراي والأعداد بإشارة
    const CD = { c: 'bcd', d: '937.25', r: '1000101.011001', a: '47', b: '35', g: '10110', dir: 'bg', w: 8, v: -45, q: {}, gq: {}, sq: {} };
    S.cd = 'd';
    const CN = { bcd: 'BCD 8421', 2421: '2421', xs3: 'Excess-3' }, codeOf = (c, d) => bits(c === 'bcd' ? d : c === 'xs3' ? d + 3 : d < 5 ? d : d + 6, 4), CT = { bcd: 1, 2421: 1, xs3: 1 };
    Object.keys(CT).forEach(c => { CT[c] = [...Array(10)].map((_, d) => codeOf(c, d)); });
    const deco = (c, s) => { const [i, f] = chunksRaw(s), one = g => CT[c].indexOf(g); return { I: i, F: f, d: i.map(one), e: f.map(one) }; };
    function chunksRaw(s) { let [i, f = ''] = s.split('.'); i = i || '0'; i = i.padStart(Math.ceil(i.length / 4) * 4, '0'); f = f.padEnd(Math.ceil(f.length / 4) * 4, '0'); const c = x => x.match(/.{4}/g) || []; return [c(i), c(f)]; }
    function dTab(b) {
        b.innerHTML = card('', segBtns('mini', Object.entries(CN), CD.c, true) + '<div data-f></div><div data-o></div><div data-pr></div>', { cls: 'lab-ctl' }) + card(T('من الرمز إلى العشري', 'From code to decimal'), '<div data-rf></div><div data-ro></div>', { cls: 'lab-res' }) + card(T('جدول الرموز', 'Code table'), '<div data-tb></div>', { side: 1, cls: 'lab-res' }) + card(T('اختبر نفسك', 'Test yourself'), '<div data-quiz></div>', { pic: 'gray' }) + '<div data-id></div>';
        const $ = q => b.querySelector(q);
        const PR = { bcd: [['937.25', T('مثال 1', 'Ex 1')], ['1000101.011001', T('مثال 2', 'Ex 2')]], 2421: [['34.5', T('مثال 4', 'Ex 4')], ['11011.01', T('مثال 5', 'Ex 5')]], xs3: [['12', T('مثال 7', 'Ex 7')], ['29', T('مثال 8', 'Ex 8')], ['11000110', T('مثال 9', 'Ex 9')]] };
        const fwd = () => {
            const [i, f = ''] = trim0(CD.d).split('.'), bx = d => gBox(d, CT[CD.c][+d], 'r'), all = x => [...x].map(d => CT[CD.c][+d]).join(' ');
            $('[data-o]').innerHTML = gRow([...i], [...f], bx).h + (CD.c === 'xs3' ? `<p class="faint">${T('كل رقم + 3، ثم يُكتب بأربعة بتات.', 'Each digit + 3, then written in four bits.')}</p>` : '') + eq(`(${i}${f ? '.' + f : ''})<sub>10</sub> = (<b>${all(i)}${f ? ' . ' + all(f) : ''}</b>)<sub>${CN[CD.c]}</sub>`);
            mark(b, id => id === CD.d || id === CD.r);
        };
        const rev = () => {
            const r = deco(CD.c, CD.r), wrong = r.d.concat(r.e).includes(-1), s = r.d.map(x => (x < 0 ? '?' : x)).join('') + (r.e.length ? '.' + r.e.map(x => (x < 0 ? '?' : x)).join('') : ''), L = r.I.concat(r.F), D = r.d.concat(r.e);
            let k = 0;
            $('[data-ro]').innerHTML = gRow(r.I, r.F, g => { const d = D[k++]; return gBox(g, d < 0 ? '×' : d, d < 0 ? 'bad' : ''); }).h + (wrong ? `<p class="lg-er bad">${T(`المجموعة ${ltr(L[D.indexOf(-1)])} غير صالحة في ${ltr(CN[CD.c])}.`, `The group ${L[D.indexOf(-1)]} is invalid in ${CN[CD.c]}.`)}</p>` : eq(`(${CD.r})<sub>${CN[CD.c]}</sub> = (<b>${s}</b>)<sub>10</sub>`));
            mark(b, id => id === CD.d || id === CD.r);
        };
        const all = () => {
            $('[data-f]').innerHTML = tf('d', T('العدد العشري', 'Decimal number'), CD.d, { im: 'decimal', max: 9 }); $('[data-rf]').innerHTML = tf('r', T('البتات', 'Bits'), CD.r, { im: 'decimal', max: 25 }); $('[data-pr]').innerHTML = preChips(PR[CD.c]);
            $('[data-tb]').innerHTML = `<table class="lab-tbl tt tight" dir="ltr"><tr><th>${T('الرقم', 'Digit')}</th>${Object.entries(CN).map(([c, n]) => `<th class="${c === CD.c ? 'hot' : ''}">${n.replace(' 8421', '')}</th>`).join('')}</tr>${[...Array(10)].map((_, d) => `<tr><td>${d}</td>${Object.keys(CN).map(c => `<td class="${c === CD.c ? 'hot' : ''}">${CT[c][d]}</td>`).join('')}</tr>`).join('')}</table><p class="lab-desc cd-iv">${T('الرموز غير الصالحة في ', 'Invalid codes in ')}${ltr(CN[CD.c])}: ${ltr([...Array(16)].map((_, i) => bits(i, 4)).filter(x => !CT[CD.c].includes(x)).join(', '))}</p>`;
            $('[data-id]').innerHTML = idea({ bcd: T('في BCD يُكتب كل رقم عشري وحده بأربعة بتات أوزانها 8 و 4 و 2 و 1. لذلك يحتاج العدد المكوّن من K أرقام إلى 4K من البتات، والتركيبات من 1010 إلى 1111 لا معنى لها.', 'In BCD each decimal digit is written on its own in four bits weighted 8, 4, 2 and 1. A number with K digits needs 4K bits, and the combinations 1010 to 1111 have no meaning.'), 2421: T('أوزان البتات في هذا الرمز 2 و 4 و 2 و 1. وهو ذاتي التتميم: إذا قلبت كل بتات رمز الرقم حصلت على رمز متممه إلى 9.', 'The bit weights in this code are 2, 4, 2 and 1. It is self-complementing: flip every bit of a digit’s code and you get the code of its 9’s complement.'), xs3: T('نضيف 3 إلى كل رقم عشري ثم نكتبه بأربعة بتات. وهو رمز ذاتي التتميم أيضًا، ولا أوزان لبتاته.', 'Add 3 to each decimal digit, then write it in four bits. It is self-complementing too, and its bits have no weights.') }[CD.c]);
            fwd(); rev();
        };
        const DEF = { bcd: ['937.25', '1000101.011001'], 2421: ['34.5', '11011.01'], xs3: ['29', '11000110'] };
        bindSeg($('.seg'), c => { CD.c = c; [CD.d, CD.r] = DEF[c]; all(); });
        bindT(b, (k, s) => { if (k === 'd') { if (!okB(s, 10, 8)) return false; CD.d = s; fwd(); } else { if (!okB(s, 2, 24)) return false; CD.r = s; rev(); } return true; });
        bindPre(b, id => { if (PR[CD.c].findIndex(x => x[0] === id) === 0 || (CD.c === 'xs3' && id.length < 3)) { CD.d = id; putT(b, 'd', id); fwd(); } else { CD.r = id; putT(b, 'r', id); rev(); } });
        quizBox($('[data-quiz]'), CD.q, () => { const c = pick(Object.keys(CN)), n = 10 + rnd(90), f = x => [...String(x)].map(d => CT[c][+d]).join(' '), O = Object.keys(CN).filter(x => x !== c).map(x => [...String(n)].map(d => CT[x][+d]).join(' ')); return Object.assign({ h: `<p class="q">${T(`كيف يُكتب العدد ${ltr(n)} في رمز ${ltr(CN[c])}؟`, `How is ${n} written in ${CN[c]}?`)}</p>`, why: [...String(n)].map(d => eq(`${d} → ${CT[c][+d]}`)).join('') }, mix(f(n), O.concat([bits(n, 8).replace(/(.{4})/, '$1 '), f(n + 1), f(n - 1)]))); });
        all();
    }
    // جمع BCD: كل منزلة لوحدها، وإذا تجاوزت 9 ينضاف 0110
    function aTab(b) {
        b.innerHTML = card('', `<div class="lt-fs">${tf('a', T('العدد الأول', 'First number'), CD.a, { im: 'numeric', max: 4 })}${tf('b', T('العدد الثاني', 'Second number'), CD.b, { im: 'numeric', max: 4 })}</div>${preChips(['45+33', '47+35', '59+38', '67+53'].map(x => [x, ltr(x.replace('+', ' + '))]))}`, { cls: 'lab-ctl' }) + card(SOLVE(), '<div data-st></div>', { cls: 'lab-res' }) + card(T('الناتج', 'Result'), '<div data-r></div>', { side: 1, cls: 'lab-res' }) + idea(T('مجموع أربعة بتات قد يصل إلى 1111، لكن BCD يستعمل عشرة رموز فقط ويترك ستة. لذلك نضيف 6 ‏(0110) كلما تجاوز المجموع 9 أو خرج محمول، حتى نقفز فوق الرموز الستة غير الصالحة.', 'Four bits can count up to 1111, but BCD uses only ten codes and leaves six unused. So whenever a sum goes past 9 or gives a carry, we add 6 (0110) to jump over the six invalid codes.'));
        const $ = q => b.querySelector(q);
        const upd = () => {
            const w = Math.max(CD.a.length, CD.b.length), A = CD.a.padStart(w, '0'), B = CD.b.padStart(w, '0'), st = [], NM = [T('الآحاد', 'Ones'), T('العشرات', 'Tens'), T('المئات', 'Hundreds'), T('الآلاف', 'Thousands')];
            let c = 0, r = '';
            for (let i = w - 1; i >= 0; i--) { const x = +A[i], y = +B[i], s = x + y + c, big = s > 9, d = big ? s - 10 : s; st.push([`${NM[w - 1 - i]}: ${ltr(`${x} + ${y}${c ? ' + 1' : ''}`)}`, [`${bits(x, 4)} + ${bits(y, 4)}${c ? ' + 1' : ''} = ${bits(s, 4)}`].concat(big ? `${bits(s, 4)} + 0110 = <b class="ba-cy">1</b> <b>${bits(d, 4)}</b>` : []), big ? T(`المجموع ${s} أكبر من 9، فنضيف 6 ونحمل 1.`, `The sum ${s} is above 9, so add 6 and carry 1.`) : T(`المجموع ${s} لا يتجاوز 9، فيبقى كما هو.`, `The sum ${s} is not above 9, so it stays.`)]); r = d + r; c = big ? 1 : 0; }
            if (c) { r = '1' + r; st.push([T('المحمول الأخير يصبح منزلة جديدة:', 'The last carry becomes a new digit:'), '0001']); }
            $('[data-st]').innerHTML = steps(st);
            $('[data-r]').innerHTML = gRow([...r], [], d => gBox(bits(+d, 4), d)).h + eq(`${+A} + ${+B} = <b>${+r}</b>`) + okBadge(+A + +B === +r);
            mark(b, id => id === CD.a + '+' + CD.b);
        };
        bindT(b, (k, s) => { if (!/^\d{1,4}$/.test(s)) return false; CD[k] = s; upd(); return true; });
        bindPre(b, id => { [CD.a, CD.b] = id.split('+'); putT(b, 'a', CD.a); putT(b, 'b', CD.b); upd(); });
        upd();
    }
    const toGray = s => [...s].map((c, i) => (i ? +c ^ +s[i - 1] : +c)).join(''), fromGray = s => { let p = 0; return [...s].map(c => (p ^= +c)).join(''); };
    function gTab(b) {
        b.innerHTML = `<div class="card lab-bench" data-bench></div>` + card('', segBtns('mini', [['bg', T('ثنائي ← غراي', 'Binary → Gray')], ['gb', T('غراي ← ثنائي', 'Gray → Binary')]], CD.dir) + tf('g', T('البتات (حتى 8)', 'Bits (up to 8)'), CD.g, { im: 'numeric', max: 8 }) + preChips([['bg/10110', '10110'], ['gb/11011', T('مثال المحاضرة', 'Lecture example')], ['bg/1111', '1111']]), { cls: 'lab-ctl' }) + card(SOLVE(), '<div data-st></div>', { side: 1, cls: 'lab-res' }) + card(T('الأعداد من 0 إلى 15', 'Numbers 0 to 15'), '<div data-tb></div>', { cls: 'lab-res' }) + card(T('اختبر نفسك', 'Test yourself'), '<div data-quiz></div>', { pic: 'gray' }) +
            idea(T('في رمز غراي يتغير بت واحد فقط بين كل عدد والذي يليه. لذلك يُستعمل في مقاييس الدوران والموضع: لو تغيرت بتات عدة في وقت واحد لقرأ الجهاز قيمة خاطئة في لحظة الانتقال.', 'In Gray code only one bit changes from each number to the next. That is why it is used in rotary and position encoders: if several bits changed at once, the device could read a wrong value during the change.'));
        const $ = q => b.querySelector(q);
        const upd = () => {
            const s = CD.g, bg = CD.dir === 'bg', r = bg ? toGray(s) : fromGray(s), n = s.length, cw = Math.min(46, 300 / n), x = i => f1(170 - (n - 1) / 2 * cw + i * cw + 8), yA = 44, yB = 132;
            let g = svgOpen(340, 176, T('تحويل رمز غراي', 'Gray code conversion'));
            g += txt(8, yA + 5, bg ? 'B' : 'G', 'lb', 'start') + txt(8, yB + 5, bg ? 'G' : 'B', 'lb', 'start');
            [...s].forEach((c, i) => {
                if (i) { const X = x(i), P = x(i - 1), Y = (yA + yB) / 2; g += `<path class="gy-l" d="M${P} ${bg ? yA + 15 : yB - 15}L${f1(+X - 8)} ${bg ? Y - 5 : Y + 5}"/><circle class="gy-x" cx="${X}" cy="${Y}" r="9"/><path class="gy-p" d="M${f1(+X - 5)} ${Y}h10M${X} ${Y - 5}v10"/><path class="gy-l" d="M${X} ${yA + 15}V${Y - 9}M${X} ${Y + 9}V${yB - 15}"/>`; } else g += `<path class="gy-l" d="M${x(0)} ${yA + 15}V${yB - 15}"/>`;
            });
            [...s].forEach((c, i) => { g += `<g class="gy-b${c === '1' ? ' on' : ''}" data-in="${i}" role="switch" tabindex="0" aria-checked="${c === '1'}" aria-label="${T('البت', 'Bit')} ${n - 1 - i}"><rect x="${f1(+x(i) - 15)}" y="${yA - 15}" width="30" height="30" rx="8"/>${txt(x(i), yA + 5.5, c, 'gy-t')}</g><g class="gy-b r${r[i] === '1' ? ' on' : ''}"><rect x="${f1(+x(i) - 15)}" y="${yB - 15}" width="30" height="30" rx="8"/>${txt(x(i), yB + 5.5, r[i], 'gy-t')}</g>`; });
            $('[data-bench]').innerHTML = g + '</svg>';
            $('[data-st]').innerHTML = steps([[T('البت الأيسر (MSB) ينزل كما هو:', 'The leftmost bit (MSB) comes down unchanged:'), `${s[0]}`], n > 1 ? [bg ? T('كل بت بعده يساوي جمع البت الثنائي والبت الذي قبله، مع إهمال المحمول:', 'Each next bit is the sum of a binary bit and the one before it, dropping the carry:') : T('كل بت بعده يساوي جمع بت غراي والبت الثنائي الناتج قبله، مع إهمال المحمول:', 'Each next bit is the sum of the Gray bit and the binary bit just found, dropping the carry:'), [...s].slice(1).map((c, i) => `<span class="nw">${bg ? s[i] : r[i]}${XO}${c} = <b>${r[i + 1]}</b></span>`).join(' &nbsp; ')] : null, [T('الناتج:', 'Result:'), bg ? `(${s})<sub>2</sub> = (<b>${r}</b>)<sub>Gray</sub>` : `(${s})<sub>Gray</sub> = (<b>${r}</b>)<sub>2</sub> = ${parseInt(r, 2)}`]]);
            const cur = parseInt(bg ? s : r, 2);
            $('[data-tb]').innerHTML = `<table class="lab-tbl tt tight" dir="ltr"><tr><th>${T('العدد', 'Number')}</th><th>${T('ثنائي', 'Binary')}</th><th>Gray</th></tr>${[...Array(16)].map((_, i) => `<tr data-row="${bits(i, 4)}"${i === cur ? ' class="on"' : ''}><td>${i}</td><td>${bits(i, 4)}</td><td>${toGray(bits(i, 4))}</td></tr>`).join('')}</table>`;
            mark(b, id => id === CD.dir + '/' + s);
        };
        const set = (d, s) => { CD.dir = d; CD.g = s; segOn(b, '.lab-ctl .seg', d); putT(b, 'g', s); upd(); };
        bindSeg($('.lab-ctl .seg'), v => { CD.dir = v; upd(); });
        bindT(b, (k, s) => { if (!/^[01]{1,8}$/.test(s)) return false; CD.g = s; upd(); return true; });
        bindPre(b, id => set(...id.split('/')));
        bindSwitches($('[data-bench]'), i => { const a = [...CD.g]; a[i] = a[i] === '1' ? '0' : '1'; set(CD.dir, a.join('')); });
        bindRows($('[data-tb]'), r => { const s = r.join(''); set(CD.dir, CD.dir === 'bg' ? s : toGray(s)); });
        quizBox($('[data-quiz]'), CD.gq, () => { const w = 4 + rnd(2), s = '1' + bits(rnd(1 << (w - 1)), w - 1), bg = rnd(2), r = bg ? toGray(s) : fromGray(s), fl = (z, i) => [...z].map((c, k) => (k === i ? 1 - c : c)).join(''); return Object.assign({ h: `<p class="q">${bg ? T(`حوّل العدد الثنائي ${ltr(s)} إلى رمز غراي.`, `Convert binary ${s} to Gray code.`) : T(`حوّل رمز غراي ${ltr(s)} إلى الثنائي.`, `Convert Gray code ${s} to binary.`)}</p>`, why: eq(`${s} → ${r}`) }, mix(r, [bg ? fromGray(s) : toGray(s), fl(r, 1), fl(r, w - 1), fl(r, 2), s])); });
        upd();
    }
    // الأعداد بإشارة: ثلاثة أشكال لنفس البتات
    const sgOf = (v, w, f) => { const m = Math.abs(v), t = Math.pow(2, w); return v >= 0 ? bits(m, w) : bits(f === 'sm' ? m + t / 2 : f === 'c1' ? t - 1 - m : t - m, w); };
    const sgVal = (s, f) => { const w = s.length, u = parseInt(s, 2), t = Math.pow(2, w); return s[0] === '0' ? u : f === 'sm' ? -(u - t / 2) : f === 'c1' ? -(t - 1 - u) : u - t; };
    function sTab(b) {
        const F = () => ({ sm: T('الإشارة والمقدار', 'Sign-magnitude'), c1: T('متمم 1', "1's complement"), c2: T('متمم 2', "2's complement") });
        b.innerHTML = card('', `${segBtns('mini', [[4, T('4 بتات', '4 bits')], [8, T('8 بتات', '8 bits')]], CD.w)}<div data-sl></div><div class="cv-rs sg" data-rs></div>`, { cls: 'lab-ctl' }) + card(T('كيف نكتب العدد السالب؟', 'How is a negative number written?'), '<div data-st></div>', { side: 1, cls: 'lab-res' }) + card(T('المدى', 'Range'), '<div data-rg></div>', { cls: 'lab-res' }) + card(T('اختبر نفسك', 'Test yourself'), '<div data-quiz></div>', { pic: 'gray' }) +
            idea(T('البت الأيسر هو بت الإشارة: 0 يعني موجبًا و 1 يعني سالبًا. والعدد الموجب يُكتب بالشكل نفسه في الطرق الثلاث، والفرق في العدد السالب فقط. وتستعمل الحواسيب متمم 2 لأن فيه صفرًا واحدًا، ولأن الجمع والطرح يتمان بالدائرة نفسها.', 'The leftmost bit is the sign: 0 means positive and 1 means negative. A positive number looks the same in all three forms; only negatives differ. Computers use the 2’s complement because it has a single zero and because the same circuit adds and subtracts.'));
        const $ = q => b.querySelector(q), M = s => String(s).replace('-', '−'), max = () => Math.pow(2, CD.w - 1) - 1;
        const sl = () => { CD.v = clamp(CD.v, -max() - 1, max()); $('[data-sl]').innerHTML = slider('v', T('العدد', 'Number'), -max() - 1, max(), 1, CD.v); bindSliders($('[data-sl]'), (k, v) => { CD.v = v; }, upd); };
        const upd = () => {
            const v = CD.v, w = CD.w, m = Math.abs(v), low = v === -max() - 1, P = bits(m, w);
            out(b, 'v', M(v > 0 ? '+' + v : v));
            $('[data-rs]').innerHTML = Object.entries(F()).map(([f, n]) => { const s = low && f !== 'c2' ? null : sgOf(v, w, f); return `<div><span>${n}</span><b class="ltr">${s ? [...s].map((c, i) => `<button data-bit="${f}.${i}" class="${i ? '' : 'sg-s'}${c === '1' ? ' on' : ''}" role="switch" aria-checked="${c === '1'}" aria-label="${T('البت', 'Bit')} ${w - 1 - i}">${c}</button>`).join('') : `<i class="faint">${T('خارج المدى', 'out of range')}</i>`}</b></div>`; }).join('');
            $('[data-st]').innerHTML = v >= 0 ? `<p class="lab-desc">${T('العدد موجب (أو صفر)، فيُكتب بالشكل نفسه في الطرق الثلاث، وبت الإشارة 0. حرّك العدد إلى السالب لترى الفرق.', 'The number is positive or zero, so it looks the same in all three forms, with a sign bit of 0. Move it below zero to see the difference.')}</p>` + eq(`+${m} = <b>${P}</b>`) : steps([
                [T('اكتب المقدار بالثنائي:', 'Write the magnitude in binary:'), `${m} = ${P}`], low ? null : [T('الإشارة والمقدار: ضع 1 في بت الإشارة فقط:', 'Sign-magnitude: put 1 in the sign bit only:'), `<b>${sgOf(v, w, 'sm')}</b>`], [T('متمم 1: اقلب كل البتات:', "1's complement: flip every bit:"), low ? sgOf(m - 1, w, 'c1') : `<b>${sgOf(v, w, 'c1')}</b>`], [T('متمم 2: أضف 1 إلى متمم 1:', "2's complement: add 1 to the 1's complement:"), `<b>${sgOf(v, w, 'c2')}</b>`]]);
            $('[data-rg]').innerHTML = tbl([T('الطريقة', 'Form'), T('من', 'From'), T('إلى', 'To')], Object.entries(F()).map(([f, n]) => [n, '−' + (f === 'c2' ? max() + 1 : max()), '+' + max()]), 'nm').h;
        };
        bindSeg($('.seg'), x => { CD.w = +x; sl(); upd(); });
        b.addEventListener('click', e => { const x = e.target.closest('[data-bit]'); if (!x) return; const [f, i] = x.getAttribute('data-bit').split('.'), a = [...sgOf(CD.v, CD.w, f)]; a[i] = a[i] === '1' ? '0' : '1'; CD.v = sgVal(a.join(''), f) || 0; const r = $('input[data-k="v"]'); r.value = CD.v; upd(); const y = b.querySelector(`[data-bit="${f}.${i}"]`); if (y) y.focus({ preventScroll: true }); });
        quizBox($('[data-quiz]'), CD.sq, () => { const f = pick(['sm', 'c1', 'c2']), v = -(1 + rnd(100)), O = ['sm', 'c1', 'c2'].filter(x => x !== f).map(x => sgOf(v, 8, x)); return Object.assign({ h: `<p class="q">${T(`كيف يُكتب ${ltr(M(v))} بثمانية بتات بطريقة ${F()[f]}؟`, `How is ${M(v)} written in 8 bits in ${F()[f]} form?`)}</p>`, why: eq(`${-v} = ${bits(-v, 8)}`) + eq(`${M(v)} → ${sgOf(v, 8, f)}`) }, mix(sgOf(v, 8, f), O.concat([bits(-v, 8), sgOf(v - 1, 8, f)]))); });
        sl(); upd();
    }

    window.Lab.add({
        ictest: icPage,
        probe: tabbed('pb', [['tp', T('نقاط الفحص', 'Test points'), tpTab], ['lv', T('مستويات الجهد', 'Voltage levels'), lvTab]]),
        pulse: tabbed('pu', [['m', T('القياسات', 'Measurements'), mTab], ['p', T('أجزاء النبضة', 'Parts of a pulse'), partTab], ['b', T('الساعة والبتات', 'Clock and bits'), bitTab]]),
        logic: tabbed('lg', [['x', T('من المعادلة', 'From an expression'), lgTab], ['t', T('من جدول الحقيقة', 'From a truth table'), ltTab]]),
        convert,
        binary: tabbed('ba', [['op', T('العمليات الأربع', 'Four operations'), opTab], ['co', T('المتممات', 'Complements'), coTab]]),
        codes: tabbed('cd', [['d', T('رموز الأرقام', 'Digit codes'), dTab], ['a', T('جمع BCD', 'BCD addition'), aTab], ['g', T('رمز غراي', 'Gray code'), gTab], ['s', T('الأعداد بإشارة', 'Signed numbers'), sTab]])
    });
})();
