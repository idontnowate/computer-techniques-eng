/* lab.js — المختبر الافتراضي: تجارب تفاعلية تشتغل على الجهاز نفسه
 * (يتحمّل أول مرة يفتح الطالب تبويب «المختبر»، مثل admin.js، وبعدها ينحفظ بالجهاز ويشتغل بدون إنترنت)
 *
 * #/lab            قائمة التجارب
 * #/lab/eelab      العملي (مبادئ الهندسة الكهربائية): منضدة قياس بأفوميتر ومصدر ومقاومات تُبدَّل وتُصنع، وألوان المقاومة، وخطوات التجربة الأولى
 * #/lab/build      مختبر الدوائر: لوحة مفتوحة يبني عليها الطالب أي دائرة (مصادر، مقاومات يصنعها، مفاتيح، مصابيح، LED، أميتر وفولتميتر) ويقيسها بالأفوميتر
 *                  (#/lab/build/1_… رابط مشاركة دائرة)
 * #/lab/circuits   الدوائر الكهربائية: قانون أوم وألوان المقاومة، كيرشوف للتيار وللجهد، التوالي والتوازي والمختلط، النجمة والمثلث
 * #/lab/gates      البوابات المنطقية: مفاتيح ومصباح، جدول الحقيقة، أرجل الدائرة المتكاملة، تحدَّ نفسك
 * #/lab/digital    المحاكاة الرقمية: نصف وكامل الجامع، المختار، عارض الأرقام، القلابات، العداد
 * #/lab/cpu        تجارب المعالج: معالج 8085 مبسّط (مجمّع، سجلات، أعلام، ذاكرة، خطوة بخطوة)
 *
 * - بدون قاعدة بيانات: القيم والقراءات والبرنامج تبقى بالذاكرة طول ما التطبيق مفتوح. عدا مختبر الدوائر: دوائر الطالب والمقاومات
 *   اللي يصنعها تنحفظ بجهازه نفسه (localStorage: lab:bld:v1 و lab:my:v1 و lab:kit:v1) وتنمسح بتسجيل الخروج.
 * - النصوص عربي وإنكليزي هنا مباشرة: T('عربي', 'English') حسب لغة التطبيق.
 * - الرسوم SVG من اليسار لليمين (اتجاه سريان الإشارة) حتى بالواجهة العربية. التنسيق بـ style.css ← «المختبر الافتراضي».
 * - على الشاشات العريضة تنقسم التجربة عمودين (cols): التجربة نفسها، وجنبها النتائج والشرح.
 * - لا نضيف مستمعين على #view نفسه (يبقى بين الصفحات)، فقط على عناصر داخله تنمسح ويا الصفحة.
 */
(function () {
    'use strict';
    const EN = document.documentElement.lang === 'en';
    const T = (ar, en) => (EN ? en : ar);
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
    const I = (n, size) => (window.Icons ? window.Icons.svg(n, size) : '');
    const motionOn = () => !window.Prefs || window.Prefs.motionOn();
    const toast = (m, ms) => window.App && window.App.toast ? window.App.toast(m, ms) : null;
    const ov = s => `<span class="ov">${s}</span>`;   // خط فوق الرمز (النفي)
    const ic = d => `<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
    const IC = {
        play: ic('<path d="M7 4.5l12 7.5-12 7.5z"/>'),
        pause: ic('<path d="M8 5v14M16 5v14"/>'),
        step: ic('<path d="M5 5l10 7-10 7z"/><path d="M19 5v14"/>'),
        reset: ic('<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4.5v4h4"/>'),
        clock: ic('<path d="M2.5 16h4V8h5v8h5V8h5"/>'),
        gate: ic('<path d="M5 5h6a7 7 0 0 1 0 14H5z"/><path d="M1.5 9H5M1.5 15H5M18 12h4.5"/>'),
        meter: ic('<rect x="5" y="2.5" width="14" height="19" rx="3"/><rect x="8" y="5.5" width="8" height="4.5" rx="1"/><circle cx="12" cy="15.5" r="3"/><path d="M12 15.5l1.7-1.7"/>'),
        build: ic('<circle cx="5" cy="5" r="1.4"/><circle cx="12" cy="5" r="1.4"/><circle cx="19" cy="5" r="1.4"/><circle cx="5" cy="19" r="1.4"/><circle cx="19" cy="19" r="1.4"/><path d="M3.5 12h3l1.4-3.2 2.8 6.4 2.8-6.4 1.4 3.2h4.6"/>'),
        undo: ic('<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
        redo: ic('<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>')
    };
    const CHEV = '<svg class="chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 6l-6 6 6 6"/></svg>';

    // ===== الحالة: تبقى طول ما التطبيق مفتوح =====
    const S = {
        circuits: 'ohm', gate: 'AND', digital: 'half',
        ohm: { v: 6, ri: 20, rec: [] },                       // ri: رقم القيمة بقائمة RVALS (20 ← 470 Ω)
        kir: { e: [12, 9], r: [24, 26, 24], loop: 'L', k: 0 },  // كيرشوف (التيار والجهد يتشاركونها): E1 E2، و R1 R2 R3 = 1 و1.5 و1 kΩ، الحلقة، خطوة المشي
        sp: { mode: 'series', v: 12, r: [12, 16, 18] },       // 100 و220 و330 Ω
        yd: { dir: 'd2y', d: [18, 16, 12], y: [12, 16, 20] },  // المثلث Ra Rb Rc، النجمة R1 R2 R3
        g: { a: 0, b: 0, q: null, score: [0, 0] },
        half: { A: 0, B: 0 }, full: { A: 0, B: 0, Ci: 0 },
        mux: { D: [0, 1, 0, 1], S1: 0, S0: 0 },
        bcd: [0, 1, 0, 1],                                     // D C B A
        ff: { t: 'JK', in: { S: 0, R: 0, D: 0, J: 0, K: 0, T: 0 }, q: 0, hist: [] },
        cnt: { n: 0, mod: 16, dir: 1, auto: 0, hist: [] },
        cpu: null,
        eex: 'bench',                                          // العملي: القياس، الألوان، الخطوات
        ee: {                                                  // المنضدة: الوضع والمقاومات بالخانات والمصدر والمفتاح الدوّار والمجسّان والقراءات
            mode: 'one', slots: ['f3', 'k47', 'k10'], sel: 0, vs: 5, on: false, jumper: true, dial: 'off', rng: { V: 'v200', A: 'a200m', R: 'r2M' },
            red: null, blk: null, next: 'red', fuse: true, rec: [], kit: null, nk: 0,
            bld: { c: [1, 0, 2, 10], k: 0 }, q: null, qn: 0, qs: [0, 0], s1: null, done: {}   // صانع المقاومات، الاختبار، وخطوات التجربة المنجزة
        }
    };

    // ===== أرقام ووحدات =====
    // ثلاث خانات مهمة بدون أصفار زايدة: 12.8، 0.0256، 470
    function sig(x, n) {
        if (!isFinite(x)) return '∞';
        if (Math.abs(x) < 1e-12) return '0';
        const d = clamp((n || 3) - 1 - Math.floor(Math.log10(Math.abs(x))), 0, 6);
        return String(+x.toFixed(d));
    }
    // الرقم مع البادئة المناسبة: 0.0128 A ← 12.8 mA، 4700 Ω ← 4.7 kΩ
    function fmt(x, unit) {
        const a = Math.abs(x);
        if (!isFinite(x)) return '∞ ' + unit;
        if (a < 1e-12) return '0 ' + unit;
        const [m, p] = a >= 1e6 ? [1e-6, 'M'] : a >= 1e3 ? [1e-3, 'k'] : a >= 1 ? [1, ''] : a >= 1e-3 ? [1e3, 'm'] : [1e6, 'µ'];
        return sig(x * m) + ' ' + p + unit;
    }
    const fmtS = (x, unit) => (x < -1e-12 ? '−' : '') + fmt(Math.abs(x), unit);   // بإشارة سالبة صحيحة (−) مثل قراءة الأميتر الرقمي
    const hx = (n, w) => n.toString(16).toUpperCase().padStart(w, '0');
    const hx2 = n => hx(n, 2);
    const h2 = n => { const s = hx(n, 2); return (/^[A-F]/.test(s) ? '0' : '') + s + 'H'; };   // مثل 0FH (الرقم الست عشري يبدأ برقم)
    const h4 = n => hx(n, 4) + 'H';
    const bin = (n, w) => n.toString(2).padStart(w || 8, '0');

    // ===== قيم المقاومات القياسية (E12) وألوانها =====
    const RVALS = [];   // 10 Ω … 10 kΩ
    [1, 10, 100].forEach(m => [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82].forEach(v => RVALS.push(v * m)));
    RVALS.push(10000);
    const COLORS = [['#1a1a1a', 'أسود', 'black'], ['#8b4513', 'بني', 'brown'], ['#e53935', 'أحمر', 'red'], ['#fb8c00', 'برتقالي', 'orange'], ['#fdd835', 'أصفر', 'yellow'],
        ['#43a047', 'أخضر', 'green'], ['#1e88e5', 'أزرق', 'blue'], ['#8e24aa', 'بنفسجي', 'violet'], ['#9e9e9e', 'رمادي', 'grey'], ['#fafafa', 'أبيض', 'white']];
    const GOLD = ['#d4af37', 'ذهبي', 'gold'], SILVER = ['#c0c0c0', 'فضي', 'silver'];
    // 470 ← [4, 7, 1]: رقمان ومضاعف (القيمة = الرقمين × 10 أس المضاعف)
    function bands(r) {
        if (!(r >= 0.1)) return null;
        let m = 0;
        while (r >= 99.5) { r /= 10; m++; }
        while (r < 9.95) { r *= 10; m--; }
        let v = Math.round(r);
        if (v >= 100) { v = 10; m++; }
        return m < -2 || m > 9 ? null : [Math.floor(v / 10), v % 10, m];
    }
    const multColor = m => (m >= 0 ? COLORS[m] : m === -1 ? GOLD : SILVER);

    // ===== أدوات الرسم (SVG) =====
    const svgOpen = (w, h, label, cls) => `<svg class="lsv${cls ? ' ' + cls : ''}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">`;
    const W = (d, on, cls) => `<path class="w${on ? ' on' : ''}${cls ? ' ' + cls : ''}" d="${d}"/>`;
    const dot = (x, y, on) => `<circle class="jn${on ? ' on' : ''}" cx="${x}" cy="${y}" r="3.4"/>`;
    const txt = (x, y, s, cls, anchor) => `<text x="${x}" y="${y}"${cls ? ` class="${cls}"` : ''} text-anchor="${anchor || 'middle'}">${s}</text>`;
    const arrowDown = (x, y) => `<path class="arr" d="M${x - 5} ${y - 5}L${x} ${y + 4}L${x + 5} ${y - 5}Z"/>`;
    // سهم بأي اتجاه (0 نزول، −90 يمين، 90 يسار، 180 صعود) ولون من PALETTE
    const arrowAt = (x, y, deg, c) => `<path class="arr" style="fill:${PALETTE[c]}" transform="translate(${x} ${y}) rotate(${deg})" d="M-5 -5L0 4L5 -5Z"/>`;
    const meter = (x, y, ch) => `<g class="meter"><circle cx="${x}" cy="${y}" r="14"/>${txt(x, y + 5, ch, 'ml')}</g>`;
    const qbar = (x, y, cls) => txt(x, y, 'Q', cls || 'lb') + `<line class="ovl" x1="${x - 4.5}" y1="${y - 11}" x2="${x + 4.5}" y2="${y - 11}"/>`;
    // البطارية عمودية: اللوح الطويل موجب (فوق) والقصير سالب. right: علامتا + و − على يمينها (للبطارية اللي على يمين الرسم)
    function battery(x, yc, right) {
        const lx = right ? x + 23 : x - 23;
        return `<line class="plate" x1="${x - 16}" y1="${yc - 6}" x2="${x + 16}" y2="${yc - 6}"/><line class="plate thick" x1="${x - 9}" y1="${yc + 6}" x2="${x + 9}" y2="${yc + 6}"/>` +
            txt(lx, yc - 4, '+', 'pm') + txt(lx, yc + 17, '−', 'pm');
    }
    // مقاومة بشكلها الحقيقي: جسم بيج وحلقات الألوان (plain: بدون ألوان، للقيم المحسوبة)
    function resistor(cx, cy, r, ang, o) {
        o = o || {};
        const L = o.len || 52, H = 15, b = o.plain ? null : bands(r);
        let s = `<g class="res${o.hot ? ' hot' : ''}${o.plain ? ' plain' : ''}" transform="translate(${cx} ${cy}) rotate(${(ang || 0).toFixed(1)})"><rect class="res-body" x="${-L / 2}" y="${-H / 2}" width="${L}" height="${H}" rx="6"/>`;
        if (b) [COLORS[b[0]], COLORS[b[1]], multColor(b[2]), GOLD].forEach((c, k) => {
            s += `<rect x="${([-0.27, -0.12, 0.03, 0.27][k] * L - 2.3).toFixed(1)}" y="${-H / 2 + 0.6}" width="4.6" height="${H - 1.2}" fill="${c[0]}"/>`;
        });
        return s + '</g>';
    }
    // مفتاح (0/1) يتقلب بالضغط أو بالكيبورد
    function sw(id, x, y, on, label) {
        return `<g class="sw${on ? ' on' : ''}" data-in="${id}" role="switch" tabindex="0" aria-checked="${on ? 'true' : 'false'}" aria-label="${esc(label)}">` +
            `<rect class="hit" x="${x - 44}" y="${y - 18}" width="70" height="36" rx="8"/>` + txt(x - 30, y + 4.5, label, 'sw-l') +
            `<rect class="sw-t" x="${x - 17}" y="${y - 9}" width="34" height="18" rx="9"/><circle class="sw-k" cx="${x + (on ? 8 : -8)}" cy="${y}" r="7"/>` +
            txt(x + (on ? 8 : -8), y + 3.3, on ? '1' : '0', 'sw-v') + '</g>';
    }
    // زر نبضة الساعة داخل الرسم
    function clkBtn(x, y, on) {
        return `<g class="clkb${on ? ' on' : ''}" data-in="clk" role="button" tabindex="0" aria-label="CLK"><rect class="hit" x="${x - 44}" y="${y - 18}" width="70" height="36" rx="8"/>` +
            txt(x - 31, y + 4.5, 'CLK', 'sw-l sm') + `<rect class="clk-b" x="${x - 17}" y="${y - 11}" width="34" height="22" rx="6"/>` +
            `<path class="clk-w" d="M${x - 12} ${y + 5}H${x - 6}V${y - 5}H${x + 3}V${y + 5}H${x + 12}"/></g>`;
    }
    function led(x, y, on, label) {
        return `<g class="led${on ? ' on' : ''}"><circle class="led-g" cx="${x}" cy="${y}" r="17"/><circle class="led-b" cx="${x}" cy="${y}" r="10"/><circle class="led-h" cx="${x - 3.2}" cy="${y - 3.2}" r="2.6"/></g>` +
            (label ? txt(x, y - 17, label, 'lb') : '') + txt(x, y + 25, on ? '1' : '0', 'rd');
    }
    // رمز البوابة (الشكل المعتمد بالكتب): يرجع الرسم ومواقع الأرجل (ins للمداخل و out للمخرج)
    function gate(type, x0, y0, w, h) {
        const base = { AND: 'AND', NAND: 'AND', OR: 'OR', NOR: 'OR', XOR: 'XOR', XNOR: 'XOR', NOT: 'NOT' }[type];
        const inv = type[0] === 'N' || type === 'XNOR';
        const r = +(w * 0.085).toFixed(2), k = w * 0.24, d = w * 0.14, yM = y0 + h / 2, yA = y0 + h / 4, yB = y0 + h * 3 / 4;
        let body, ins, ox;
        if (base === 'AND') {
            const f = w - h / 2;
            body = `M${x0} ${y0}H${x0 + f}A${h / 2} ${h / 2} 0 0 1 ${x0 + f} ${y0 + h}H${x0}Z`; ins = [[x0, yA], [x0, yB]]; ox = x0 + w;
        } else if (base === 'NOT') {
            body = `M${x0} ${y0 + h * 0.12}L${x0 + w * 0.75} ${yM}L${x0} ${y0 + h * 0.88}Z`; ins = [[x0, yM]]; ox = x0 + w * 0.75;
        } else {
            body = `M${x0} ${y0}Q${x0 + k} ${yM} ${x0} ${y0 + h}Q${x0 + w * 0.64} ${y0 + h} ${x0 + w} ${yM}Q${x0 + w * 0.64} ${y0} ${x0} ${y0}Z`;
            const e = +(x0 + (base === 'XOR' ? -d : 0) + k * 0.375).toFixed(2);   // السلك يوصل للقوس الخلفي
            ins = [[e, yA], [e, yB]]; ox = x0 + w;
        }
        let svg = `<path class="g" d="${body}"/>`;
        if (base === 'XOR') svg += `<path class="g2" d="M${x0 - d} ${y0}Q${x0 - d + k} ${yM} ${x0 - d} ${y0 + h}"/>`;
        if (inv) { svg += `<circle class="g" cx="${ox + r}" cy="${yM}" r="${r}"/>`; ox += 2 * r; }
        return { svg, ins, out: [+ox.toFixed(2), yM] };
    }
    // رقم بالعارض السباعي: القطع المضاءة بالنص segs (مثل 'abcdefg')
    const SEG7 = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg'];
    function digitSVG(ox, oy, w, h, t, segs) {
        const hs = t / 2, g = Math.max(1, t * 0.12);
        const H = (x1, x2, y) => `${x1},${y} ${x1 + hs},${y - hs} ${x2 - hs},${y - hs} ${x2},${y} ${x2 - hs},${y + hs} ${x1 + hs},${y + hs}`;
        const V = (x, y1, y2) => `${x},${y1} ${x + hs},${y1 + hs} ${x + hs},${y2 - hs} ${x},${y2} ${x - hs},${y2 - hs} ${x - hs},${y1 + hs}`;
        const L = ox + hs, R = ox + w - hs, Tp = oy + hs, M = oy + h / 2, B = oy + h - hs;
        const P = { a: H(L + g, R - g, Tp), b: V(R, Tp + g, M - g), c: V(R, M + g, B - g), d: H(L + g, R - g, B), e: V(L, M + g, B - g), f: V(L, Tp + g, M - g), g: H(L + g, R - g, M) };
        // ميلان خفيف مثل العارض الحقيقي
        return `<g transform="matrix(1 0 -0.08 1 ${(0.08 * M).toFixed(1)} 0)">` + Object.keys(P).map(k => `<polygon class="sg${segs.includes(k) ? ' on' : ''}" points="${P[k]}"/>`).join('') + '</g>';
    }
    // مخطط التوقيت: rows = [{name, v:[0/1...], clk}] و n عدد النبضات المعروضة
    function timingSVG(rows, n) {
        const LW = 44, Wd = 340, RH = 24, G = 7, cw = (Wd - LW - 8) / n, H = rows.length * (RH + G) + 6, len = rows[0] ? rows[0].v.length : 0;
        const f = x => x.toFixed(1);
        let s = svgOpen(Wd, H, T('مخطط التوقيت', 'Timing diagram'), 'lab-timing');
        if (len) s += `<rect class="cur" x="${f(LW + (len - 1) * cw)}" y="0" width="${f(cw)}" height="${H}"/>`;
        for (let i = 0; i <= n; i++) s += `<line class="gl" x1="${f(LW + i * cw)}" y1="0" x2="${f(LW + i * cw)}" y2="${H}"/>`;
        rows.forEach((r, k) => {
            const top = 3 + k * (RH + G), yH = top + 3, yL = top + RH - 3;
            s += txt(LW - 8, top + RH / 2 + 4, r.name, 'tk b', 'end');
            let d = '';
            r.v.forEach((v, i) => {
                const x = LW + i * cw;
                if (r.clk) d += (i ? '' : `M${f(x)} ${yL}`) + `V${yH}H${f(x + cw / 2)}V${yL}H${f(x + cw)}`;
                else d += (i ? `V${v ? yH : yL}` : `M${f(x)} ${v ? yH : yL}`) + `H${f(x + cw)}`;
            });
            if (d) s += `<path class="wave${r.clk ? ' clk' : ''}" d="${d}"/>`;
        });
        return s + '</svg>';
    }

    // ===== حركة التيار: نقاط تمشي على الأسلاك، أسرع كلما زاد التيار (تنطفي إذا الحركة مطفأة) =====
    const flowPhase = {};
    let flowRaf = 0, flowLast = 0;
    const speed = i => clamp(22 * (Math.log10(i) + 5), 10, 120);
    const flow = (id, d, i) => (i > 1e-9 ? `<path class="flow" data-f="${id}" data-v="${speed(i).toFixed(1)}" d="${d}"/>` : '');
    function flowTick(ts) {
        const els = document.querySelectorAll('.lsv .flow');
        if (!els.length || !motionOn()) { flowRaf = 0; return; }
        const dt = flowLast ? Math.min(0.1, (ts - flowLast) / 1000) : 0;
        flowLast = ts;
        els.forEach(el => {
            const id = el.getAttribute('data-f'), p = ((flowPhase[id] || 0) + (+el.getAttribute('data-v') || 0) * dt) % 12;
            flowPhase[id] = p;
            el.style.strokeDashoffset = String(-p);
        });
        flowRaf = requestAnimationFrame(flowTick);
    }
    function startFlow() { if (!flowRaf && motionOn()) { flowLast = 0; flowRaf = requestAnimationFrame(flowTick); } }
    // مسار من نقاط (null = فجوة، مثل مكان البطارية)
    function poly(pts) {
        let d = '', mv = true;
        pts.forEach(p => { if (!p) { mv = true; return; } d += (mv ? 'M' : 'L') + p[0] + ' ' + p[1]; mv = false; });
        return d;
    }
    // النقاط تمشي باتجاه التيار الحقيقي: إذا طلع التيار سالبًا ينقلب المسار
    const flowP = (id, pts, i) => flow(id, poly(i < 0 ? pts.slice().reverse() : pts), Math.abs(i));

    // ===== أجزاء الصفحة =====
    function slider(k, label, min, max, step, val) {
        return `<label class="lab-sl"><span class="lab-sl-h"><b>${label}</b><output class="ltr" data-out="${k}"></output></span>` +
            `<input type="range" dir="ltr" data-k="${k}" min="${min}" max="${max}" step="${step}" value="${val}" aria-label="${esc(label)}"></label>`;
    }
    const out = (root, k, s) => { const o = root.querySelector(`[data-out="${k}"]`); if (o) o.textContent = s; };
    function bindSliders(root, set, upd) {
        root.querySelectorAll('input[type=range][data-k]').forEach(inp => inp.addEventListener('input', () => { set(inp.getAttribute('data-k'), +inp.value); upd(); }));
    }
    const idea = (p, h) => `<div class="card lab-idea"><h4>${I('bulb')} ${h || T('الفكرة', 'The idea')}</h4><p>${p}</p></div>`;
    const results = () => `<div class="section-title"><h3>${I('chart')} ${T('النتائج', 'Results')}</h3></div>`;
    const segBtns = (cls, list, cur, ltr) => `<div class="seg ${cls}"${ltr ? ' dir="ltr"' : ''}>${list.map(([v, t]) => `<button data-v="${v}"${String(v) === String(cur) ? ' class="on"' : ''}>${t}</button>`).join('')}</div>`;
    function bindSeg(el, pick) {
        el.addEventListener('click', e => {
            const b = e.target.closest('button[data-v]');
            if (!b) return;
            el.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
            pick(b.getAttribute('data-v'));
        });
    }
    // مفاتيح الرسم: الضغط أو Enter/مسافة
    function bindSwitches(root, toggle) {
        const go = (e, key) => {
            const s = e.target.closest('[data-in]');
            if (!s || !root.contains(s)) return;
            if (key) e.preventDefault();
            const id = s.getAttribute('data-in');
            toggle(id);
            if (key) { const n = root.querySelector(`[data-in="${id}"]`); if (n) n.focus(); }
        };
        root.addEventListener('click', e => go(e, false));
        root.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') go(e, true); });
    }
    // الضغط على سطر بجدول الحقيقة يجرّب مداخله
    function bindRows(root, set) {
        root.addEventListener('click', e => { const r = e.target.closest('tr[data-row]'); if (r && root.contains(r)) set(r.getAttribute('data-row').split('').map(Number)); });
    }
    // مؤقت يوقف نفسه إذا انسدت الصفحة اللي شغّلته
    function every(ms, el, fn) {
        const id = setInterval(() => { if (!el.isConnected) { clearInterval(id); return; } fn(); }, ms);
        return id;
    }
    // جدول الحقيقة: ins أسماء المداخل، outs أسماء المخارج، f(صف) ← قيم المخارج، cur المداخل الحالية
    function ttHTML(ins, outs, f, cur, cls) {
        const n = ins.length, rows = [];
        for (let i = 0; i < 1 << n; i++) rows.push(ins.map((_, k) => (i >> (n - 1 - k)) & 1));
        return `<table class="lab-tbl tt${cls ? ' ' + cls : ''}" dir="ltr"><tr class="grp"><th colspan="${n}">${T('المداخل', 'Inputs')}</th><th class="sep" colspan="${outs.length}">${T('المخارج', 'Outputs')}</th></tr>` +
            `<tr>${ins.map(h => `<th>${h}</th>`).join('')}${outs.map((h, k) => `<th${k ? '' : ' class="sep"'}>${h}</th>`).join('')}</tr>` +
            rows.map(r => {
                const o = f(r), on = r.every((v, k) => v === cur[k]);
                return `<tr data-row="${r.join('')}"${on ? ' class="on"' : ''}>${r.map(v => `<td>${v}</td>`).join('')}${o.map((v, k) => `<td${k ? '' : ' class="sep"'}>${v}</td>`).join('')}</tr>`;
            }).join('') + '</table>';
    }
    // صفحة فيها تجارب فرعية: أزرار فوق، وجسم يتبدل (جسم جديد كل مرة حتى ما تتكرر المستمعات)
    function subPage(view, key, list, draw, ltr) {
        view.innerHTML = `<div class="chips lab-pick"${ltr ? ' dir="ltr"' : ''}>${list.map(([id, t]) => `<button data-x="${id}"${id === S[key] ? ' class="on"' : ''}>${t}</button>`).join('')}</div><div class="lab-body"></div>`;
        let body = view.querySelector('.lab-body');
        view.querySelector('.lab-pick').addEventListener('click', e => {
            const b = e.target.closest('button[data-x]');
            if (!b || b.getAttribute('data-x') === S[key]) return;
            S[key] = b.getAttribute('data-x');
            view.querySelectorAll('.lab-pick button').forEach(x => x.classList.toggle('on', x === b));
            const nb = body.cloneNode(false);
            body.replaceWith(nb); body = nb;
            draw(body, S[key]); cols(body);
        });
        draw(body, S[key]); cols(body);
    }
    // على الكمبيوتر تنقسم التجربة عمودين: التجربة نفسها، وجنبها النتائج والشرح (من أول عنصر عليه data-side، وإلا من عنوان «النتائج»)
    // skip: عدد العناصر الأولى اللي تبقى فوق العمودين. وبالموبايل يبقى الترتيب نفسه عمودًا واحدًا
    function cols(root, skip) {
        const kids = [...root.children].slice(skip || 0);
        if (!kids.length || kids.some(k => k.classList.contains('lab-cols'))) return;
        const at = kids.findIndex(k => k.hasAttribute('data-side')), cut = at > 0 ? at : kids.findIndex(k => k.classList.contains('section-title'));
        if (cut < 1) return;
        const wrap = document.createElement('div'), main = document.createElement('div'), side = document.createElement('div');
        wrap.className = 'lab-cols'; main.className = 'lab-main'; side.className = 'lab-side';
        root.insertBefore(wrap, kids[0]);
        kids.forEach((k, i) => (i < cut ? main : side).appendChild(k));
        wrap.append(main, side);
    }

    // ===================================================================== الصفحة الرئيسية للمختبر
    function home(view) {
        const items = [
            ['eelab', IC.meter, '251, 113, 133', T('العملي: مبادئ الهندسة الكهربائية', 'Electrical principles: practical'), T('التجربة الأولى: اصنع المقاومات وبدّلها، وقِس المقاومة والجهد والتيار بالأفوميتر بنفسك', 'Experiment 1: make and swap resistors, and measure resistance, voltage and current with the multimeter yourself')],
            ['build', IC.build, '96, 165, 250', T('مختبر الدوائر: ابنِ دائرتك', 'Circuit lab: build your own'), T('لوحة مفتوحة: صِل مصادر ومقاومات تصنعها بنفسك ومفاتيح ومصابيح وLED، وقِسها بالأفوميتر واحفظها وشاركها', 'An open board: wire up sources, resistors you make, switches, lamps and LEDs, then measure, save and share')],
            ['circuits', I('zap', 24), '251, 191, 36', T('تجارب الدوائر الكهربائية', 'Electric circuit experiments'), T('قانون أوم وألوان المقاومة، قانونا كيرشوف للتيار والجهد، التوالي والتوازي، تحويل النجمة والمثلث', "Ohm's law and the color code, Kirchhoff's current and voltage laws, series and parallel, star–delta")],
            ['gates', IC.gate, '34, 211, 238', T('البوابات المنطقية', 'Logic gates'), T('سبع بوابات: جدول الحقيقة وأرجل الدائرة المتكاملة واختبار سريع', 'Seven gates: truth tables, chip pinouts and a quick quiz')],
            ['digital', I('wave', 24), '167, 139, 250', T('المحاكاة الرقمية', 'Digital simulation'), T('الجامع، المختار، عارض الأرقام، القلابات والعداد', 'Adders, multiplexer, 7-segment, flip-flops and counter')],
            ['cpu', I('cpu', 24), '52, 211, 153', T('تجارب المعالجات', 'Processor experiments'), T('معالج 8085 مبسّط: اكتب برنامجًا ونفّذه خطوة بخطوة', 'A simplified 8085: write a program and run it step by step')]
        ];
        const feats = [
            T('مختبر دوائر مفتوح: ابنِ أي دائرة وقِسها، واحفظها في جهازك أو شاركها مع زملائك برابط', 'An open circuit lab: build and measure any circuit, then save it on your device or share it with classmates by link'),
            T('منضدة عملي فيها مصدر جهد وأفوميتر بمفتاح دوّار، ومقاومات تصنعها من ألوانها وتقيسها', 'A practical bench with a power supply, a multimeter with a rotary dial, and resistors you build from their colors and measure'),
            T('جداول الحقيقة تتلوّن مع كل تغيير، واضغط أي سطر لتجربته', 'Truth tables highlight with every change; tap any row to try it'),
            T('أجهزة قياس ورسم بياني للعلاقة بين الجهد والتيار', 'Meters and a live voltage–current graph'),
            T('ميزان التيارات عند العقدة، ومشي خطوة بخطوة حول الحلقة لقانوني كيرشوف', 'A current balance at the node and a step-by-step walk around the loop for Kirchhoff’s laws'),
            T('مخطط التوقيت للقلابات والعدادات مع كل نبضة ساعة', 'Timing diagrams for flip-flops and counters on every clock pulse'),
            T('سجلات المعالج وذاكرته تتغير أمامك خطوة بخطوة', 'Processor registers and memory change in front of you, step by step')
        ];
        view.innerHTML = `
            <section class="hero lab-hero">
                <div class="hero-ic">${I('flask', 34)}</div>
                <h2 style="margin-top:8px">${T('المختبر الافتراضي', 'Virtual Lab')}</h2>
                <p>${T('جرّب تجارب المختبر بنفسك من الموبايل: غيّر القيم وشغّل المفاتيح، والنتائج تظهر وتتغير مباشرة.', 'Try the lab experiments yourself on your phone: change values and flip switches, and the results update instantly.')}</p>
            </section>
            <div class="list lab-list">${items.map(([id, icon, glow, t, sub]) => `
                <a class="row" href="#/lab/${id}"><span class="lab-ic" style="--glow:${glow}">${icon}</span>
                    <span class="body"><span class="title">${t}</span><span class="sub">${sub}</span></span>${CHEV}</a>`).join('')}</div>
            <div class="card lab-idea">
                <h4>${I('chart')} ${T('توضيح النتائج بشكل تفاعلي', 'Interactive results')}</h4>
                <ul class="lab-feats">${feats.map(f => `<li>${I('check')}<span>${f}</span></li>`).join('')}</ul>
            </div>`;
    }

    // ===================================================================== الدوائر الكهربائية
    function circuitsPage(view) {
        subPage(view, 'circuits', [['ohm', T('قانون أوم', "Ohm's law")], ['kcl', T('كيرشوف للتيار', 'Kirchhoff: current')], ['kvl', T('كيرشوف للجهد', 'Kirchhoff: voltage')],
            ['sp', T('التوالي والتوازي', 'Series & parallel')], ['yd', T('النجمة والمثلث', 'Star–delta')]],
            (body, x) => ({ kcl, kvl, sp: seriesParallel, yd: starDelta }[x] || ohm)(body));
    }

    // ----- قانون أوم -----
    function ohm(body) {
        const st = S.ohm;
        body.innerHTML = `
            <div class="card lab-bench" data-bench></div>
            <div class="card lab-ctl">
                ${slider('v', T('جهد المصدر', 'Source voltage') + ' V', 0, 12, 0.5, st.v)}
                ${slider('ri', T('المقاومة', 'Resistance') + ' R', 0, RVALS.length - 1, 1, st.ri)}
                <div data-bands></div>
                <div class="btns"><button class="btn sm" data-act="rec">${I('plus')} ${T('سجّل القراءة', 'Record reading')}</button>
                    <button class="btn sm ghost" data-act="clr">${T('امسح القراءات', 'Clear readings')}</button></div>
            </div>
            ${results()}
            <div class="card lab-res" data-res></div>
            ${idea(T('قانون أوم: التيار المار في المقاومة يساوي الجهد عليها مقسومًا على قيمتها، <span class="ltr">I = V / R</span>. إذا ضاعفت الجهد يتضاعف التيار، وإذا ضاعفت المقاومة يقل التيار إلى النصف. سجّل عدة قراءات بجهود مختلفة وستجد النقاط على خط مستقيم ميله <span class="ltr">1/R</span>.',
                "Ohm's law: the current through a resistor equals the voltage across it divided by its resistance, I = V / R. Double the voltage and the current doubles; double the resistance and the current halves. Record several readings at different voltages and the points fall on a straight line with slope 1/R."))}`;
        const bench = body.querySelector('[data-bench]'), res = body.querySelector('[data-res]'), bandsEl = body.querySelector('[data-bands]');
        const upd = () => {
            const R = RVALS[st.ri], V = st.v, i = V / R, P = V * i;
            out(body, 'v', fmt(V, 'V')); out(body, 'ri', fmt(R, 'Ω'));
            bench.innerHTML = ohmSVG(V, R, i, P);
            bandsEl.innerHTML = bandsHTML(R);
            res.innerHTML = ohmRes(V, R, i, P);
            startFlow();
        };
        bindSliders(body, (k, v) => { st[k] = v; }, upd);
        body.querySelector('.lab-ctl .btns').addEventListener('click', e => {
            const a = e.target.closest('[data-act]');
            if (!a) return;
            if (a.getAttribute('data-act') === 'rec') { st.rec.push({ v: st.v, r: RVALS[st.ri] }); if (st.rec.length > 12) st.rec.shift(); }
            else st.rec = [];
            upd();
        });
        upd();
    }
    function ohmSVG(V, R, i, P) {
        const X1 = 36, X2 = 304, Y1 = 62, Y2 = 178, YB = 120;
        const loop = `M${X1} ${YB - 6}V${Y1}H${X2}V${Y2}H${X1}V${YB + 6}`;
        let s = svgOpen(340, 196, T('دائرة قانون أوم: بطارية وأميتر ومقاومة وفولتميتر', "Ohm's law circuit: battery, ammeter, resistor and voltmeter"));
        s += W(loop) + W(`M156 ${Y1}V120H192M220 120H256V${Y1}`) + flow('ohm', loop, i);
        s += dot(156, Y1) + dot(256, Y1) + battery(X1, YB);
        s += meter(112, Y1, 'A') + resistor(206, Y1, R, 0, { hot: P > 0.25 }) + meter(206, 120, 'V');
        s += txt(112, 36, fmt(i, 'A'), 'rd') + txt(206, 36, 'R = ' + fmt(R, 'Ω'), 'lb') + txt(206, 154, fmt(V, 'V'), 'rd');
        s += txt(X1 + 26, YB + 5, fmt(V, 'V'), 'lb big', 'start') + arrowDown(X2, YB) + txt(X2 - 10, YB + 4, 'I', 'lb', 'end');
        return s + '</svg>';
    }
    function bandsHTML(r) {
        const b = bands(r), cs = [COLORS[b[0]], COLORS[b[1]], multColor(b[2]), GOLD];
        return `<div class="lab-bands"><span class="faint">${T('ألوان الحلقات:', 'Color bands:')}</span>${cs.map(c => `<span class="band"><i style="background:${c[0]}"></i>${T(c[1], c[2])}</span>`).join('')}` +
            `<span class="faint ltr">${b[0]}${b[1]} × 10<sup>${b[2]}</sup> Ω ±5%</span></div>`;
    }
    function ohmRes(V, R, i, P) {
        const rec = S.ohm.rec;
        let h = `<div class="lab-eq ltr">I = V / R = ${sig(V)} / ${sig(R)} = <b>${fmt(i, 'A')}</b></div>
            <div class="lab-eq ltr">P = V × I = <b>${fmt(P, 'W')}</b></div>`;
        if (P > 0.25) h += `<div class="note lab-note">${T('القدرة أكبر من ربع واط، وهي قدرة المقاومة الاعتيادية في المختبر، فالمقاومة الحقيقية ستسخن وقد تحترق. قلّل الجهد أو كبّر المقاومة.', 'The power is above a quarter watt, the usual rating of lab resistors, so a real resistor would overheat and may burn. Lower the voltage or raise the resistance.')}</div>`;
        h += ivGraph(V, R);
        h += rec.length
            ? `<table class="lab-tbl" dir="ltr"><tr><th>#</th><th>V</th><th>R</th><th>I</th><th>V / I</th></tr>${rec.map((p, k) => `<tr><td>${k + 1}</td><td>${fmt(p.v, 'V')}</td><td>${fmt(p.r, 'Ω')}</td><td>${fmt(p.v / p.r, 'A')}</td><td>${p.v ? fmt(p.r, 'Ω') : '—'}</td></tr>`).join('')}</table>`
            : `<p class="faint lab-hint">${T('غيّر الجهد واضغط «سجّل القراءة» عدة مرات حتى يمتلئ الجدول والرسم.', 'Change the voltage and press “Record reading” a few times to fill the table and graph.')}</p>`;
        return h;
    }
    // أعلى قيمة مقرّبة للمحور، ومسافة التدريج، وعدد التدريجات
    function nice(max) {
        if (!(max > 0)) return [1, 0.2, 5];
        const p = Math.pow(10, Math.floor(Math.log10(max)));
        for (const [m, n] of [[1, 5], [2, 4], [2.5, 5], [5, 5], [10, 5]]) if (m * p >= max * 0.9999) return [m * p, m * p / n, n];
        return [10 * p, 2 * p, 5];
    }
    const PALETTE = ['#22d3ee', '#a78bfa', '#fbbf24', '#34d399', '#f472b6'];
    function ivGraph(V, R) {
        const rec = S.ohm.rec, keep = [...new Set([...rec.map(p => p.r), R])].slice(-5);
        const [top, step, n] = nice(Math.max(...keep.map(r => 12 / r)));
        const mA = top < 1, k = mA ? 1000 : 1, x0 = 46, x1 = 328, y0 = 170, y1 = 22;
        const X = v => +(x0 + v / 12 * (x1 - x0)).toFixed(1), Y = c => +(y0 - c / top * (y0 - y1)).toFixed(1);
        let s = svgOpen(340, 200, T('رسم العلاقة بين الجهد والتيار', 'Voltage–current graph'));
        for (let v = 0; v <= 12; v += 2) s += `<line class="gl" x1="${X(v)}" y1="${y1}" x2="${X(v)}" y2="${y0}"/>` + txt(X(v), y0 + 14, v, 'tk');
        for (let j = 0; j <= n; j++) { const c = j * step; s += `<line class="gl" x1="${x0}" y1="${Y(c)}" x2="${x1}" y2="${Y(c)}"/>` + txt(x0 - 6, Y(c) + 3.5, sig(c * k), 'tk', 'end'); }
        s += `<path class="ax" d="M${x0} ${y1 - 6}V${y0}H${x1 + 6}"/>` + txt(x1, y0 + 28, 'V (V)', 'tk b', 'end') + txt(x0 + 6, 12, mA ? 'I (mA)' : 'I (A)', 'tk b', 'start');
        keep.forEach((r, c) => { s += `<line class="ln" stroke="${PALETTE[c]}" x1="${X(0)}" y1="${Y(0)}" x2="${X(12)}" y2="${Y(12 / r)}"/>`; });
        rec.forEach(p => { const c = keep.indexOf(p.r); if (c >= 0) s += `<circle class="pt" fill="${PALETTE[c]}" cx="${X(p.v)}" cy="${Y(p.v / p.r)}" r="4.5"/>`; });
        s += `<circle class="live" cx="${X(V)}" cy="${Y(V / R)}" r="7"/></svg>`;
        return `<div>${s}<div class="lab-legend ltr">${keep.map((r, c) => `<span class="lg"><i style="background:${PALETTE[c]}"></i>R = ${fmt(r, 'Ω')}</span>`).join('')}</div></div>`;
    }

    // ----- قانونا كيرشوف: دائرة بمصدرين (شبكة T) يتشاركها تبويبا التيار والجهد -----
    // E1 مع R1 يسارًا، E2 مع R2 يمينًا، و R3 بالوسط من العقدة a إلى b (الأرضي).
    // الاتجاهات المفروضة: I1 و I2 داخلان إلى a، و I3 خارج منها نزولًا. جهد a من معادلة العقدة ومنه التيارات،
    // والتيار السالب اتجاهه الحقيقي عكس المفروض (مثل ما يقرأ الأميتر الرقمي إذا انربط بالعكس).
    function kirSolve(E, R) {
        const [E1, E2] = E, [R1, R2, R3] = R;
        const Va = (E1 / R1 + E2 / R2) / (1 / R1 + 1 / R2 + 1 / R3);
        const I = [(E1 - Va) / R1, (E2 - Va) / R2, Va / R3];
        return { Va, I, V: I.map((i, k) => i * R[k]), P: I.map((i, k) => i * i * R[k]) };
    }
    // الحلقات مع عقارب الساعة ابتداءً من b: المرور بالمصدر من السالب إلى الموجب ارتفاع (+E)، وبالمقاومة باتجاه تيارها
    // المفروض انخفاض (−IR) وبعكسه ارتفاع (+IR). النقطة c فوق E1 و d فوق E2.
    const LOOPS = { L: ['E1+', 'R1-', 'R3-'], R: ['R3+', 'R2+', 'E2-'], O: ['E1+', 'R1-', 'R2+', 'E2-'] };
    const LNODES = { L: 'bcab', R: 'badb', O: 'bcadb' };
    function kirLoop(loop, E, s) {
        return LOOPS[loop].map((x, j) => {
            const id = x.slice(0, 2), k = +x[1] - 1, src = x[0] === 'E', sg = x[2] === '+' ? 1 : -1, val = src ? E[k] : s.V[k];
            return { id, src, sg, val, d: sg * val, sym: src ? id : `I${k + 1}·R${k + 1}`, node: LNODES[loop][j + 1] };
        });
    }
    // داخل المعادلات: إشارة قبل كل حد، والقيمة السالبة بين قوسين
    const kNum = x => (x < -1e-12 ? `(−${sig(-x)})` : sig(x));
    const kSg = (p, first) => (p > 0 ? (first ? '+' : ' + ') : (first ? '−' : ' − '));
    const okBadge = () => `<span class="badge ok">${T('صحيح', 'checks')}</span>`;
    const hotNote = () => `<div class="note lab-note">${T('إحدى المقاومات قدرتها أكبر من ربع واط (ملوّنة بالأحمر في الرسم)، وفي المختبر الحقيقي ستسخن.', 'A resistor dissipates more than a quarter watt (red in the drawing); a real one would overheat.')}</div>`;
    const kirSliders = st => slider('e0', T('المصدر', 'Source') + ' E1', 0, 24, 0.5, st.e[0]) + slider('e1', T('المصدر', 'Source') + ' E2', 0, 24, 0.5, st.e[1]) +
        [0, 1, 2].map(k => slider('r' + k, 'R' + (k + 1), 0, RVALS.length - 1, 1, st.r[k])).join('');
    const kirSet = st => (k, v) => { (k[0] === 'e' ? st.e : st.r)[+k.slice(1)] = v; };
    function kirOut(root, st, R) {
        st.e.forEach((v, k) => out(root, 'e' + k, fmt(v, 'V')));
        R.forEach((r, k) => out(root, 'r' + k, fmt(r, 'Ω')));
    }

    // كيرشوف للتيار: العقدة a، وميزان الداخل والخارج
    function kcl(body) {
        const st = S.kir;
        body.innerHTML = `
            <div class="card lab-bench" data-bench></div>
            <div class="card lab-ctl">${kirSliders(st)}</div>
            ${results()}
            <div class="card lab-res" data-res></div>
            ${idea(T('قانون كيرشوف للتيار: المجموع الجبري للتيارات الداخلة إلى أي عقدة يساوي صفرًا، أي أن مجموع التيارات الداخلة إلى العقدة يساوي مجموع التيارات الخارجة منها، لأن الشحنة لا تتجمع في العقدة ولا تختفي. عند الحل نفرض اتجاهًا لكل تيار، فإذا ظهر أحدها سالبًا فاتجاهه الحقيقي عكس المفروض والقانون يبقى صحيحًا. اخفض E2 حتى يصبح I2 سالبًا، وراقب كيف ينتقل من «الداخل» إلى «الخارج».',
                "Kirchhoff's current law: the algebraic sum of the currents entering any node is zero; in other words, the currents flowing into a node add up to the currents flowing out of it, because charge neither piles up at the node nor disappears. When solving, we assume a direction for each current; if one comes out negative, its real direction is the opposite one and the law still holds. Lower E2 until I2 turns negative and watch it move from “Into a” to “Out of a”."))}`;
        const bench = body.querySelector('[data-bench]'), res = body.querySelector('[data-res]');
        const hint = `<p class="faint lab-hint">${T('الأسهم الملونة عند a هي الاتجاهات المفروضة للتيارات، والأميتر يقرأ موجبًا إذا كان التيار باتجاه سهمه وسالبًا إذا كان بعكسه.', 'The colored arrows at a are the assumed current directions; each ammeter reads positive when its current flows along the arrow and negative when it flows the other way.')}</p>`;
        const upd = () => {
            const R = st.r.map(k => RVALS[k]), s = kirSolve(st.e, R);
            kirOut(body, st, R);
            bench.innerHTML = kirSVG(false, st.e, R, s) + hint;
            res.innerHTML = kclRes(st.e, R, s);
            startFlow();
        };
        bindSliders(body, kirSet(st), upd);
        upd();
    }
    function kclRes(E, R, s) {
        const [I1, I2, I3] = s.I, mx = Math.max(...s.I.map(Math.abs));
        if (mx < 1e-12) return `<p class="faint lab-hint">${T('المصدران على صفر فلا يمر تيار. ارفع جهد أحدهما.', 'Both sources are at zero, so no current flows. Raise one of them.')}</p>`;
        const big = mx >= 1, u = big ? 'A' : 'mA', m = big ? 1 : 1000, n = x => kNum(x * m);
        // الداخل والخارج بالاتجاه الحقيقي: I1 و I2 مفروضان داخلين، و I3 خارجًا
        const ins = [], outs = [];
        [I1, I2, -I3].forEach((v, c) => { if (v > 1e-12) ins.push([c, v]); else if (v < -1e-12) outs.push([c, -v]); });
        const tin = ins.reduce((a, x) => a + x[1], 0), tout = outs.reduce((a, x) => a + x[1], 0);
        const bar = arr => `<span class="kb-bar" dir="ltr">${arr.map(([c, v]) => `<i style="flex:${Math.max(1, Math.round(v / tin * 1000))} 1 0;background:${PALETTE[c]}">${v / tin >= 0.14 ? 'I' + (c + 1) : ''}</i>`).join('')}</span>`;
        let h = `<div class="lab-eq ltr">ΣI = I1 + I2 − I3 = ${n(I1)} + ${n(I2)} − ${n(I3)} = <b>${sig((I1 + I2 - I3) * m)} ${u}</b> ${okBadge()}</div>`;
        h += `<div class="kcl-bal"><span class="kb-h">${T('الداخل إلى a', 'Into a')}</span>${bar(ins)}<b class="ltr">${sig(tin * m)} ${u}</b>` +
            `<span class="kb-h">${T('الخارج من a', 'Out of a')}</span>${bar(outs)}<b class="ltr">${sig(tout * m)} ${u}</b></div>`;
        [0, 1].forEach(k => {
            if (s.I[k] >= -1e-12) return;
            const nm = 'I' + (k + 1), src = 'E' + (k + 1), chg = E[k] > 0;
            h += `<div class="note lab-note">${T(`التيار ${nm} ظهر سالبًا: اتجاهه الحقيقي عكس السهم المفروض، فهو يخرج من العقدة a نحو ${src}` + (chg ? `، أي أن المصدر ${src} يُشحن بدل أن يجهّز الدائرة.` : '.'),
                `${nm} came out negative: its real direction is opposite to the assumed arrow, so it leaves node a towards ${src}` + (chg ? `; ${src} is being charged instead of supplying the circuit.` : '.'))}</div>`;
        });
        if (s.P.some(p => p > 0.25)) h += hotNote();
        return h + `<table class="lab-tbl" dir="ltr"><tr><th></th><th>R</th><th>I</th><th>${T('الاتجاه الحقيقي', 'Real direction')}</th></tr>` +
            s.I.map((i, k) => {
                const v = k < 2 ? i : -i;   // موجب = داخل إلى a
                return `<tr><th>I${k + 1}</th><td>${fmt(R[k], 'Ω')}</td><td>${fmtS(i, 'A')}</td><td dir="auto">${Math.abs(v) < 1e-12 ? '—' : v > 0 ? T('داخل إلى a', 'into a') : T('خارج من a', 'out of a')}</td></tr>`;
            }).join('') + '</table>';
    }

    // كيرشوف للجهد: نختار حلقة ونمشي حولها خطوة خطوة
    function kvl(body) {
        const st = S.kir;
        body.innerHTML = `
            ${segBtns('lab-mode', [['L', T('الحلقة اليسرى', 'Left loop')], ['R', T('الحلقة اليمنى', 'Right loop')], ['O', T('الحلقة الخارجية', 'Outer loop')]], st.loop)}
            <div class="card lab-bench" data-bench></div>
            <div class="card kvl-walk">
                <h4 class="lab-h">${IC.step} ${T('امشِ حول الحلقة', 'Walk around the loop')}</h4>
                <div data-walk></div>
                <div class="btns"><button class="btn sm" data-act="next">${IC.step} ${T('الخطوة التالية', 'Next step')}</button>
                    <button class="btn sm ghost" data-act="reset">${IC.reset} ${T('من البداية', 'Start over')}</button></div>
            </div>
            <div class="card lab-ctl" data-side>${kirSliders(st)}</div>
            ${results()}
            <div class="card lab-res" data-res></div>
            ${idea(T('قانون كيرشوف للجهد: المجموع الجبري لجميع الجهود حول أي مسار مغلق يساوي صفرًا. ابدأ من نقطة ودُر حول الحلقة باتجاه واحد: عند المرور بالمصدر من قطبه السالب إلى الموجب يرتفع الجهد فنكتبه موجبًا، وعند المرور بمقاومة باتجاه تيارها ينخفض الجهد فنكتبه سالبًا، وبعكس تيارها يرتفع. وعندما ترجع إلى نقطة البداية يعود الجهد إلى قيمته الأولى، لذلك يكون المجموع صفرًا. جرّب الحلقات الثلاث، فالقانون يتحقق في أي مسار مغلق.',
                "Kirchhoff's voltage law: the algebraic sum of all the voltages around any closed path is zero. Start at a point and go round the loop in one direction: crossing a source from its negative to its positive terminal raises the potential, so it is written positive; crossing a resistor in the direction of its current lowers the potential, so it is written negative, and against its current it rises. Back at the starting point the potential returns to its first value, so the sum is zero. Try all three loops: the law holds for any closed path."))}`;
        const bench = body.querySelector('[data-bench]'), walk = body.querySelector('[data-walk]'), res = body.querySelector('[data-res]');
        const next = body.querySelector('[data-act="next"]'), reset = body.querySelector('[data-act="reset"]');
        const hint = `<p class="faint lab-hint">${T('الأسهم على الحلقة اتجاه الدوران، والإشارتان (+) و(−) على كل مقاومة قطبية الجهد عليها: التيار يدخل من طرفها الموجب.', 'The arrows on the loop show the direction of travel; the (+) and (−) on each resistor show the polarity of its voltage: current enters at the positive end.')}</p>`;
        const upd = () => {
            const R = st.r.map(k => RVALS[k]), s = kirSolve(st.e, R), steps = kirLoop(st.loop, st.e, s);
            kirOut(body, st, R);
            bench.innerHTML = kirSVG(true, st.e, R, s, st.loop, st.k, steps) + hint;
            walk.innerHTML = kvlWalk(steps, st.k);
            res.innerHTML = kvlRes(steps, s);
            const had = document.activeElement === next;
            next.disabled = st.k >= steps.length;
            if (had && next.disabled) reset.focus();
            startFlow();
        };
        bindSliders(body, kirSet(st), upd);
        bindSeg(body.querySelector('.lab-mode'), m => { st.loop = m; st.k = 0; upd(); });
        body.querySelector('.kvl-walk .btns').addEventListener('click', e => {
            const a = e.target.closest('[data-act]');
            if (!a) return;
            st.k = a.getAttribute('data-act') === 'next' ? Math.min(LOOPS[st.loop].length, st.k + 1) : 0;
            upd();
        });
        upd();
    }
    // رسم الجهد عند كل نقطة حول الحلقة: المصدر قفزة، والمقاومة منحدر، والسلك مستوٍ
    function kvlWalk(steps, k) {
        const n = steps.length, pts = [0];
        steps.forEach(x => pts.push(pts[pts.length - 1] + x.d));
        const [top, stp, nt] = nice(Math.max(...pts));
        const x0 = 44, x1 = 328, y0 = 150, y1 = 26, w = (x1 - x0) / n;
        const X = j => +(x0 + j * w).toFixed(1), Y = v => +(y0 - Math.max(0, v) / top * (y0 - y1)).toFixed(1);
        let g = svgOpen(340, 176, T('الجهد عند كل نقطة حول الحلقة', 'Potential at each point around the loop'));
        for (let j = 0; j <= nt; j++) { const v = j * stp; g += `<line class="gl" x1="${x0}" y1="${Y(v)}" x2="${x1}" y2="${Y(v)}"/>` + txt(x0 - 6, Y(v) + 3.5, sig(v), 'tk', 'end'); }
        g += `<path class="ax" d="M${x0} ${y1 - 8}V${y0}H${x1 + 4}"/>` + txt(x0 + 6, 14, 'V (V)', 'tk b', 'start');
        steps.forEach((x, j) => {
            const xa = X(j), xb = X(j + 1), xc = +((xa + xb) / 2).toFixed(1), ya = Y(pts[j]), yb = Y(pts[j + 1]);
            const d = x.src ? `M${xa} ${ya}H${xc}V${yb}H${xb}` : `M${xa} ${ya}H${(xa + 0.2 * w).toFixed(1)}L${(xa + 0.8 * w).toFixed(1)} ${yb}H${xb}`;
            const cls = j < k ? (x.d >= 0 ? 'up' : 'dn') : 'dim';
            g += `<path class="pot ${cls}" d="${d}"/>` + txt(xc, y0 + 17, x.id, 'lb sm');
            if (j < k) g += txt(xc, Math.min(ya, yb) - 8, (x.d >= 0 ? '+' : '−') + sig(Math.abs(x.d)), cls);
        });
        pts.forEach((v, j) => { g += `<circle class="pnode" cx="${X(j)}" cy="${Y(v)}" r="3.6"/>` + txt(X(j), y0 + 17, j ? steps[j - 1].node : 'b', 'tk b'); });
        g += `<circle class="walker" cx="${X(k)}" cy="${Y(pts[k])}" r="8"/></svg>`;
        const run = k ? steps.slice(0, k).map((x, j) => kSg(x.sg, !j) + kNum(x.val)).join('') + ` = <b>${sig(pts[k])} V</b>` : 'V<sub>b</sub> = <b>0 V</b>';
        const msg = !k ? T('ابدأ من النقطة b وجهدها صفر، ثم اضغط «الخطوة التالية» لتمر بعناصر الحلقة واحدًا بعد الآخر.', 'Start at point b, whose potential is zero, then press “Next step” to pass the elements of the loop one by one.')
            : k < n ? T(`مررت بـ ${steps[k - 1].id} ووصلت إلى النقطة ${steps[k - 1].node}، وجهدها <span class="ltr">${sig(pts[k])} V</span>.`, `You passed ${steps[k - 1].id} and reached point ${steps[k - 1].node}, at <span class="ltr">${sig(pts[k])} V</span>.`)
                : T('رجعت إلى النقطة b: المجموع صفر، وهذا هو قانون كيرشوف للجهد.', 'Back at point b: the sum is zero, and that is Kirchhoff’s voltage law.') + ' ' + okBadge();
        return g + `<div class="lab-eq ltr">${run}</div><p class="lab-desc">${msg}</p>`;
    }
    function kvlRes(steps, s) {
        const sum = steps.reduce((a, x) => a + x.d, 0);
        let h = `<div class="lab-eq ltr">${steps.map((x, j) => kSg(x.sg, !j) + x.sym).join('')} = 0<br>${steps.map((x, j) => kSg(x.sg, !j) + kNum(x.val)).join('')} = <b>${sig(sum)} V</b> ${okBadge()}</div>`;
        // الصيغة نفسها بشكل ΣE = ΣIR: المصادر يسارًا والهبوط على المقاومات يمينًا (نقلب الإشارات إذا كانت المصادر كلها سالبة)
        let src = steps.filter(x => x.src).map(x => [x.sg, x]), drp = steps.filter(x => !x.src).map(x => [-x.sg, x]);
        if (src.every(([p]) => p < 0)) { src = src.map(([p, x]) => [-p, x]); drp = drp.map(([p, x]) => [-p, x]); }
        const side = (a, f) => a.map(([p, x], j) => (p > 0 ? (j ? ' + ' : '') : (j ? ' − ' : '−')) + f(x)).join('');
        const tot = src.reduce((a, [p, x]) => a + p * x.val, 0);
        h += `<div class="lab-eq ltr">ΣE = ΣIR: ${side(src, x => x.sym)} = ${side(drp, x => x.sym)}<br>${side(src, x => kNum(x.val))} = ${side(drp, x => kNum(x.val))} = <b>${sig(tot)} V</b> ${okBadge()}</div>`;
        return s.P.some(p => p > 0.25) ? h + hotNote() : h;
    }
    // الدائرة نفسها للتجربتين: للتيار أميترات وأسهم عند a، وللجهد الحلقة المختارة وقطبية كل مقاومة ومكان المشي
    const KBOX = { E1: [14, 118, 40, 28], E2: [286, 118, 40, 28], R1: [93, 53, 54, 22], R2: [193, 53, 54, 22], R3: [159, 89, 22, 54] };
    const KLOOP = {
        L: { d: 'M34 200V64H170V200Z', walk: [[34, 200], [34, 64], [170, 64], [170, 200]], arr: [[34, 96, -90], [78, 64, 0], [170, 168, 90], [100, 200, 180]] },
        R: { d: 'M170 200V64H306V200Z', walk: [[170, 200], [170, 64], [306, 64], [306, 200]], arr: [[170, 168, -90], [266, 64, 0], [306, 96, 90], [238, 200, 180]] },
        O: { d: 'M34 200V64H306V200Z', walk: [[34, 200], [34, 64], [170, 64], [306, 64], [306, 200]], arr: [[34, 96, -90], [78, 64, 0], [266, 64, 0], [306, 96, 90], [238, 200, 180], [100, 200, 180]] }
    };
    function kirSVG(kvlMode, E, R, s, loop, k, steps) {
        const X1 = 34, XM = 170, X3 = 306, Y1 = 64, Y2 = 200, YB = 132, [I1, I2, I3] = s.I;
        const left = [[XM, Y2], [X1, Y2], [X1, YB + 6], null, [X1, YB - 6], [X1, Y1], [XM, Y1]];
        const right = [[XM, Y2], [X3, Y2], [X3, YB + 6], null, [X3, YB - 6], [X3, Y1], [XM, Y1]];
        const mid = [[XM, Y1], [XM, Y2]];
        let g = svgOpen(340, 228, T('دائرة بمصدرين: E1 و R1 يسارًا، E2 و R2 يمينًا، و R3 بين العقدتين a و b', 'Two-source circuit: E1 and R1 on the left, E2 and R2 on the right, R3 between nodes a and b'));
        if (kvlMode) {
            g += `<path class="loop-hl" d="${KLOOP[loop].d}"/>`;
            if (k > 0) { const [x, y, w, h] = KBOX[steps[k - 1].id]; g += `<rect class="step-hl" x="${x}" y="${y}" width="${w}" height="${h}" rx="8"/>`; }
        } else g += `<circle class="node-hl" cx="${XM}" cy="${Y1}" r="12"/>`;
        g += W(poly(left)) + W(poly(right)) + W(poly(mid)) + flowP('k1', left, I1) + flowP('k2', right, I2) + flowP('k3', mid, I3);
        g += dot(XM, Y1) + dot(XM, Y2) + battery(X1, YB) + battery(X3, YB, true);
        g += resistor(120, Y1, R[0], 0, { hot: s.P[0] > 0.25, len: 44 }) + resistor(220, Y1, R[1], 0, { hot: s.P[1] > 0.25, len: 44 }) + resistor(XM, 116, R[2], 90, { hot: s.P[2] > 0.25, len: 44 });
        g += txt(120, Y1 + 27, 'R1', 'lb') + txt(120, Y1 + 41, fmt(R[0], 'Ω'), 'lb sm') + txt(220, Y1 + 27, 'R2', 'lb') + txt(220, Y1 + 41, fmt(R[1], 'Ω'), 'lb sm') +
            txt(XM + 14, 112, 'R3', 'lb', 'start') + txt(XM + 14, 126, fmt(R[2], 'Ω'), 'lb sm', 'start');
        g += txt(X1 + 24, YB - 5, 'E1', 'lb', 'start') + txt(X1 + 24, YB + 13, fmt(E[0], 'V'), 'lb big', 'start') +
            txt(X3 - 24, YB - 5, 'E2', 'lb', 'end') + txt(X3 - 24, YB + 13, fmt(E[1], 'V'), 'lb big', 'end');
        g += txt(XM, Y1 - 16, 'a', 'tk b') + txt(XM, Y2 + 18, 'b', 'tk b');
        if (kvlMode) {
            const pm = (x, y, plus) => txt(x, y, plus ? '+' : '−', 'pm');
            if (Math.abs(I1) > 1e-12) g += pm(92, Y1 - 6, I1 > 0) + pm(148, Y1 - 6, I1 < 0);       // I1 مفروض من اليسار لليمين
            if (Math.abs(I2) > 1e-12) g += pm(248, Y1 - 6, I2 > 0) + pm(192, Y1 - 6, I2 < 0);      // I2 مفروض من اليمين لليسار
            if (Math.abs(I3) > 1e-12) g += pm(XM - 13, 101, I3 > 0) + pm(XM - 13, 143, I3 < 0);    // I3 مفروض نزولًا
            g += txt(120, Y1 - 24, 'V1 = ' + fmt(Math.abs(s.V[0]), 'V'), 'rd') + txt(220, Y1 - 24, 'V2 = ' + fmt(Math.abs(s.V[1]), 'V'), 'rd') + txt(XM + 14, 162, 'V3 = ' + fmt(Math.abs(s.V[2]), 'V'), 'rd', 'start');
            g += txt(X1 - 8, Y1 - 7, 'c', 'tk b', 'end') + txt(X3 + 8, Y1 - 7, 'd', 'tk b', 'start');
            g += KLOOP[loop].arr.map(([x, y, a]) => `<path class="loop-arr" transform="translate(${x} ${y}) rotate(${a})" d="M-5 -4.5L4.5 0L-5 4.5Z"/>`).join('');
            const [wx, wy] = KLOOP[loop].walk[k];
            g += `<circle class="walker" cx="${wx}" cy="${wy}" r="9"/>`;
        } else {
            g += meter(70, Y1, 'A') + meter(270, Y1, 'A') + meter(XM, 166, 'A');
            g += txt(70, Y1 - 24, 'I1 = ' + fmtS(I1, 'A'), 'rd') + txt(270, Y1 - 24, 'I2 = ' + fmtS(I2, 'A'), 'rd') + txt(XM + 20, 170, 'I3 = ' + fmtS(I3, 'A'), 'rd', 'start');
            g += arrowAt(152, Y1, -90, 0) + arrowAt(188, Y1, 90, 1) + arrowAt(XM, 82, 0, 2);
        }
        return g + '</svg>';
    }

    // ----- التوالي والتوازي والمختلط -----
    function spSolve(mode, V, R) {
        const [R1, R2, R3] = R;
        let RT, Vk, Ik;
        if (mode === 'series') { RT = R1 + R2 + R3; const I0 = V / RT; Ik = [I0, I0, I0]; Vk = R.map(r => I0 * r); }
        else if (mode === 'parallel') { RT = 1 / (1 / R1 + 1 / R2 + 1 / R3); Vk = [V, V, V]; Ik = R.map(r => V / r); }
        else { const Rp = R2 * R3 / (R2 + R3), I0 = V / (R1 + Rp), Vp = I0 * Rp; RT = R1 + Rp; Vk = [I0 * R1, Vp, Vp]; Ik = [I0, Vp / R2, Vp / R3]; }
        const I0 = V / RT;
        return { RT, I: I0, Vk, Ik, Pk: Vk.map((v, k) => v * Ik[k]), P: V * I0 };
    }
    function seriesParallel(body) {
        const st = S.sp;
        body.innerHTML = `
            ${segBtns('lab-mode', [['series', T('توالي', 'Series')], ['parallel', T('توازي', 'Parallel')], ['mixed', T('مختلط', 'Mixed')]], st.mode)}
            <div class="card lab-bench" data-bench></div>
            <div class="card lab-ctl">
                ${slider('v', T('جهد المصدر', 'Source voltage') + ' V', 0, 24, 0.5, st.v)}
                ${[0, 1, 2].map(k => slider('r' + k, 'R' + (k + 1), 0, RVALS.length - 1, 1, st.r[k])).join('')}
            </div>
            ${results()}
            <div class="card lab-res" data-res></div>
            <div data-idea></div>`;
        const bench = body.querySelector('[data-bench]'), res = body.querySelector('[data-res]'), ideaEl = body.querySelector('[data-idea]');
        const IDEAS = {
            series: T('في التوالي يمر التيار نفسه في كل المقاومات، ويتوزع جهد المصدر عليها بنسبة قيمها، فالمقاومة الأكبر يكون عليها جهد أكبر. ومجموع الجهود يساوي جهد المصدر، وهذا قانون كيرشوف للجهد.', "In series the same current flows through every resistor, and the source voltage divides among them in proportion to their values, so the larger resistor takes the larger voltage. The voltages add up to the source voltage: Kirchhoff's voltage law."),
            parallel: T('في التوازي يكون الجهد نفسه على كل المقاومات، ويتوزع التيار عليها، والمقاومة الأصغر يمر فيها التيار الأكبر. والتيار الداخل إلى نقطة التفرع يساوي مجموع التيارات الخارجة منها، وهذا قانون كيرشوف للتيار.', "In parallel every resistor has the same voltage, and the current splits among them; the smaller resistor carries the larger current. The current entering a junction equals the sum of the currents leaving it: Kirchhoff's current law."),
            mixed: T('هنا R2 و R3 على التوازي، ومكافئهما على التوالي مع R1. نحسب مكافئ التوازي أولًا، ثم نجمعه مع R1 لنحصل على المقاومة الكلية.', 'Here R2 and R3 are in parallel, and their equivalent is in series with R1. Work out the parallel equivalent first, then add R1 to get the total resistance.')
        };
        const upd = () => {
            const R = st.r.map(k => RVALS[k]), s = spSolve(st.mode, st.v, R);
            out(body, 'v', fmt(st.v, 'V')); R.forEach((r, k) => out(body, 'r' + k, fmt(r, 'Ω')));
            bench.innerHTML = spSVG(st.mode, st.v, R, s);
            res.innerHTML = spRes(st.mode, st.v, R, s);
            ideaEl.innerHTML = idea(IDEAS[st.mode]);
            startFlow();
        };
        bindSliders(body, (k, v) => { if (k === 'v') st.v = v; else st.r[+k.slice(1)] = v; }, upd);
        bindSeg(body.querySelector('.lab-mode'), m => { st.mode = m; upd(); });
        upd();
    }
    function spSVG(mode, V, R, s) {
        const X1 = 36, hot = k => s.Pk[k] > 0.25;
        let g = svgOpen(340, 224, T('دائرة المقاومات', 'Resistor circuit'));
        if (mode === 'series') {
            const Y1 = 66, Y2 = 192, YB = 129, X2 = 304, xs = [108, 178, 248];
            const loop = `M${X1} ${YB - 6}V${Y1}H${X2}V${Y2}H${X1}V${YB + 6}`;
            g += W(loop) + flow('s0', loop, s.I) + battery(X1, YB);
            xs.forEach((x, k) => { g += resistor(x, Y1, R[k], 0, { hot: hot(k), len: 50 }) + txt(x, Y1 - 30, 'R' + (k + 1), 'lb') + txt(x, Y1 - 16, fmt(R[k], 'Ω'), 'lb sm') + txt(x, Y1 + 28, fmt(s.Vk[k], 'V'), 'rd'); });
            g += txt(X1 + 26, YB + 5, fmt(V, 'V'), 'lb big', 'start') + arrowDown(X2, YB) + txt(X2 - 10, YB + 4, 'I', 'lb', 'end') + txt(170, Y2 + 22, 'I = ' + fmt(s.I, 'A'), 'rd');
        } else if (mode === 'parallel') {
            const Y1 = 50, Y2 = 196, YB = 123, bx = [122, 194, 266], I23 = s.Ik[1] + s.Ik[2];
            g += W(`M${X1} ${YB - 6}V${Y1}H${bx[2]}V${Y2}H${X1}V${YB + 6}`) + W(`M${bx[0]} ${Y1}V${Y2}M${bx[1]} ${Y1}V${Y2}`);
            g += flow('p0', `M${X1} ${YB - 6}V${Y1}H${bx[0]}`, s.I) + flow('p1', `M${bx[0]} ${Y1}H${bx[1]}`, I23) + flow('p2', `M${bx[1]} ${Y1}H${bx[2]}`, s.Ik[2]);
            bx.forEach((x, k) => { g += flow('pb' + k, `M${x} ${Y1}V${Y2}`, s.Ik[k]); });
            g += flow('p3', `M${bx[2]} ${Y2}H${bx[1]}`, s.Ik[2]) + flow('p4', `M${bx[1]} ${Y2}H${bx[0]}`, I23) + flow('p5', `M${bx[0]} ${Y2}H${X1}V${YB + 6}`, s.I);
            g += dot(bx[0], Y1) + dot(bx[1], Y1) + dot(bx[0], Y2) + dot(bx[1], Y2) + battery(X1, YB);
            bx.forEach((x, k) => { g += resistor(x, YB, R[k], 90, { hot: hot(k), len: 46 }) + txt(x + 13, YB - 15, 'R' + (k + 1), 'lb', 'start') + txt(x + 13, YB - 1, fmt(R[k], 'Ω'), 'lb sm', 'start') + txt(x + 13, YB + 24, fmt(s.Ik[k], 'A'), 'rd', 'start'); });
            g += txt(X1 + 26, YB + 5, fmt(V, 'V'), 'lb big', 'start') + txt(80, Y2 + 20, 'I = ' + fmt(s.I, 'A'), 'rd');
        } else {
            const Y1 = 50, Y2 = 196, YB = 123, xr = 108, bx = [206, 276];
            g += W(`M${X1} ${YB - 6}V${Y1}H${bx[1]}V${Y2}H${X1}V${YB + 6}`) + W(`M${bx[0]} ${Y1}V${Y2}`);
            g += flow('m0', `M${X1} ${YB - 6}V${Y1}H${bx[0]}`, s.I) + flow('m1', `M${bx[0]} ${Y1}H${bx[1]}`, s.Ik[2]) + flow('mb1', `M${bx[0]} ${Y1}V${Y2}`, s.Ik[1]) +
                flow('mb2', `M${bx[1]} ${Y1}V${Y2}`, s.Ik[2]) + flow('m2', `M${bx[1]} ${Y2}H${bx[0]}`, s.Ik[2]) + flow('m3', `M${bx[0]} ${Y2}H${X1}V${YB + 6}`, s.I);
            g += dot(bx[0], Y1) + dot(bx[0], Y2) + battery(X1, YB);
            g += resistor(xr, Y1, R[0], 0, { hot: hot(0), len: 50 }) + txt(xr, Y1 - 16, 'R1 = ' + fmt(R[0], 'Ω'), 'lb') + txt(xr, Y1 + 28, fmt(s.Vk[0], 'V'), 'rd');
            bx.forEach((x, k) => { g += resistor(x, YB, R[k + 1], 90, { hot: hot(k + 1), len: 46 }) + txt(x + 13, YB - 15, 'R' + (k + 2), 'lb', 'start') + txt(x + 13, YB - 1, fmt(R[k + 1], 'Ω'), 'lb sm', 'start') + txt(x + 13, YB + 24, fmt(s.Ik[k + 1], 'A'), 'rd', 'start'); });
            g += txt(X1 + 26, YB + 5, fmt(V, 'V'), 'lb big', 'start') + txt(150, Y2 + 20, 'I = ' + fmt(s.I, 'A'), 'rd');
        }
        return g + '</svg>';
    }
    function spRes(mode, V, R, s) {
        const ok = `<span class="badge ok">${T('صحيح', 'checks')}</span>`;
        const u = s.I >= 1 ? ['A', 1] : ['mA', 1000], ia = x => sig(x * u[1]);
        const sum = a => a.map(x => sig(x)).join(' + ');
        let eq;
        if (mode === 'series') eq = `<div class="lab-eq ltr">R<sub>T</sub> = R1 + R2 + R3 = ${sum(R)} = <b>${fmt(s.RT, 'Ω')}</b></div>
            <div class="lab-eq ltr">I = V / R<sub>T</sub> = <b>${fmt(s.I, 'A')}</b></div>
            <div class="lab-eq ltr">V1 + V2 + V3 = ${sum(s.Vk)} = ${sig(s.Vk[0] + s.Vk[1] + s.Vk[2])} V = V ${ok}</div>`;
        else if (mode === 'parallel') eq = `<div class="lab-eq ltr">1 / R<sub>T</sub> = 1/R1 + 1/R2 + 1/R3 → R<sub>T</sub> = <b>${fmt(s.RT, 'Ω')}</b></div>
            <div class="lab-eq ltr">I = V / R<sub>T</sub> = <b>${fmt(s.I, 'A')}</b></div>
            <div class="lab-eq ltr">I1 + I2 + I3 = ${s.Ik.map(ia).join(' + ')} = ${ia(s.Ik[0] + s.Ik[1] + s.Ik[2])} ${u[0]} = I ${ok}</div>`;
        else eq = `<div class="lab-eq ltr">R<sub>T</sub> = R1 + (R2 ∥ R3) = ${sig(R[0])} + ${sig(s.RT - R[0])} = <b>${fmt(s.RT, 'Ω')}</b></div>
            <div class="lab-eq ltr">I = I1 = I2 + I3 = ${ia(s.Ik[1])} + ${ia(s.Ik[2])} = ${ia(s.Ik[1] + s.Ik[2])} ${u[0]} ${ok}</div>
            <div class="lab-eq ltr">V = V1 + V2 = ${sig(s.Vk[0])} + ${sig(s.Vk[1])} = ${sig(s.Vk[0] + s.Vk[1])} V ${ok}</div>`;
        const rows = [0, 1, 2].map(k => `<tr><th>R${k + 1}</th><td>${fmt(R[k], 'Ω')}</td><td>${fmt(s.Vk[k], 'V')}</td><td>${fmt(s.Ik[k], 'A')}</td><td>${fmt(s.Pk[k], 'W')}</td></tr>`).join('');
        const hot = s.Pk.some(p => p > 0.25) ? hotNote() : '';
        return eq + hot + `<table class="lab-tbl" dir="ltr"><tr><th></th><th>R</th><th>V</th><th>I</th><th>P</th></tr>${rows}<tr class="tot"><th>${T('الكلي', 'Total')}</th><td>${fmt(s.RT, 'Ω')}</td><td>${fmt(V, 'V')}</td><td>${fmt(s.I, 'A')}</td><td>${fmt(s.P, 'W')}</td></tr></table>`;
    }

    // ----- النجمة والمثلث (بنفس تسمية المحاضرة الثانية: Ra مقابل R1، Rb مقابل R2، Rc مقابل R3) -----
    const toStar = ([Ra, Rb, Rc]) => { const s = Ra + Rb + Rc; return [Rb * Rc / s, Ra * Rc / s, Ra * Rb / s]; };
    const toDelta = ([R1, R2, R3]) => { const p = R1 * R2 + R2 * R3 + R3 * R1; return [p / R1, p / R2, p / R3]; };
    function starDelta(body) {
        const st = S.yd;
        body.innerHTML = `
            ${segBtns('lab-mode', [['d2y', T('من المثلث إلى النجمة', 'Delta to star')], ['y2d', T('من النجمة إلى المثلث', 'Star to delta')]], st.dir)}
            <div class="card lab-bench" data-bench></div>
            <div class="card lab-ctl" data-ctl></div>
            ${results()}
            <div class="card lab-res" data-res></div>
            ${idea(T('عندما لا تكون المقاومات على التوالي ولا على التوازي (مثل دائرة القنطرة)، نحوّل جزءًا من الدائرة من شكل المثلث Δ إلى النجمة Y أو بالعكس ثم نكمل الحل. الشبكتان متكافئتان: المقاومة بين أي طرفين هي نفسها في الاثنتين، كما يظهر في جدول التحقق.',
                'When resistors are neither in series nor in parallel (like a bridge circuit), convert part of the circuit from a delta Δ to a star Y or back, then carry on. The two networks are equivalent: the resistance between any two terminals is the same in both, as the check table shows.'))}`;
        const bench = body.querySelector('[data-bench]'), ctl = body.querySelector('[data-ctl]'), res = body.querySelector('[data-res]');
        const upd = () => {
            const d2y = st.dir === 'd2y';
            const D = d2y ? st.d.map(k => RVALS[k]) : toDelta(st.y.map(k => RVALS[k]));
            const Y = d2y ? toStar(D) : st.y.map(k => RVALS[k]);
            (d2y ? D : Y).forEach((r, k) => out(ctl, 'x' + k, fmt(r, 'Ω')));
            bench.innerHTML = ydSVG(D, Y, d2y);
            res.innerHTML = ydRes(D, Y, d2y);
        };
        const controls = () => {
            const d2y = st.dir === 'd2y', arr = d2y ? st.d : st.y;
            ctl.innerHTML = (d2y ? ['Ra', 'Rb', 'Rc'] : ['R1', 'R2', 'R3']).map((n, k) => slider('x' + k, n, 0, RVALS.length - 1, 1, arr[k])).join('');
            bindSliders(ctl, (k, v) => { arr[+k.slice(1)] = v; }, upd);
        };
        bindSeg(body.querySelector('.lab-mode'), m => { st.dir = m; controls(); upd(); });
        controls(); upd();
    }
    function ydSVG(D, Y, fromDelta) {
        const dn = [[70, 46], [170, 46], [120, 156]], yn = [[230, 46], [330, 46], [280, 156]], O = [280, 92];
        const ang = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
        const edge = (a, b, r, plain) => `<line class="w" x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/>` + resistor((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, r, ang(a, b), { len: 34, plain });
        const lab = (x, y, name, r, anchor) => txt(x, y, name, 'lb', anchor) + txt(x, y + 13, fmt(r, 'Ω'), 'lb sm', anchor);
        const term = (p, n, dx, dy) => `<circle class="term" cx="${p[0]}" cy="${p[1]}" r="4.5"/>` + txt(p[0] + dx, p[1] + dy, n, 'tk b');
        let g = svgOpen(360, 196, T('شبكتا المثلث والنجمة', 'Delta and star networks'));
        // المثلث: Rc بين 1 و2، Rb بين 1 و3، Ra بين 2 و3
        g += `<g class="${fromDelta ? 'src' : 'dst'}">` + edge(dn[0], dn[1], D[2], !fromDelta) + edge(dn[0], dn[2], D[1], !fromDelta) + edge(dn[1], dn[2], D[0], !fromDelta) + '</g>';
        // النجمة: R1 من 1 للمركز، R2 من 2، R3 من 3
        g += `<g class="${fromDelta ? 'dst' : 'src'}">` + edge(yn[0], O, Y[0], fromDelta) + edge(yn[1], O, Y[1], fromDelta) + edge(O, yn[2], Y[2], fromDelta) + dot(O[0], O[1]) + '</g>';
        g += term(dn[0], '1', -12, 4) + term(dn[1], '2', 12, 4) + term(dn[2], '3', 0, 20) + term(yn[0], '1', -12, 4) + term(yn[1], '2', 12, 4) + term(yn[2], '3', 0, 20);
        g += lab(120, 17, 'Rc', D[2]) + lab(84, 100, 'Rb', D[1], 'end') + lab(156, 100, 'Ra', D[0], 'start');
        g += lab(250, 96, 'R1', Y[0], 'end') + lab(312, 96, 'R2', Y[1], 'start') + lab(292, 128, 'R3', Y[2], 'start');
        g += txt(120, 190, 'Δ', 'lb big') + txt(280, 190, 'Y', 'lb big');
        g += `<path class="arr2" d="M184 150H216M210 145L216 150L210 155M190 145L184 150L190 155"/>`;
        return g + '</svg>';
    }
    function ydRes(D, Y, fromDelta) {
        const [Ra, Rb, Rc] = D, [R1, R2, R3] = Y, s = Ra + Rb + Rc, p = R1 * R2 + R2 * R3 + R3 * R1;
        const ok = `<span class="badge ok">${T('متساوية', 'equal')}</span>`;
        const eqs = fromDelta ? [
            `R1 = (Rb × Rc) / (Ra + Rb + Rc) = (${sig(Rb)} × ${sig(Rc)}) / ${sig(s)} = <b>${fmt(R1, 'Ω')}</b>`,
            `R2 = (Ra × Rc) / (Ra + Rb + Rc) = (${sig(Ra)} × ${sig(Rc)}) / ${sig(s)} = <b>${fmt(R2, 'Ω')}</b>`,
            `R3 = (Ra × Rb) / (Ra + Rb + Rc) = (${sig(Ra)} × ${sig(Rb)}) / ${sig(s)} = <b>${fmt(R3, 'Ω')}</b>`
        ] : [
            `R1R2 + R2R3 + R3R1 = ${sig(p, 4)} Ω²`,
            `Ra = (R1R2 + R2R3 + R3R1) / R1 = <b>${fmt(Ra, 'Ω')}</b>`,
            `Rb = (R1R2 + R2R3 + R3R1) / R2 = <b>${fmt(Rb, 'Ω')}</b>`,
            `Rc = (R1R2 + R2R3 + R3R1) / R3 = <b>${fmt(Rc, 'Ω')}</b>`
        ];
        const par = (a, b) => a * b / (a + b);
        const pairs = [['1 – 2', par(Rc, Ra + Rb), R1 + R2], ['1 – 3', par(Rb, Ra + Rc), R1 + R3], ['2 – 3', par(Ra, Rb + Rc), R2 + R3]];
        const src = fromDelta ? D : Y, bal = src[0] === src[1] && src[1] === src[2];
        return eqs.map(e => `<div class="lab-eq ltr">${e}</div>`).join('') +
            (bal ? `<div class="note lab-note">${T('الشبكة متوازنة (المقاومات الثلاث متساوية)، لذلك', 'The network is balanced (all three equal), so')} <span class="ltr">R<sub>Y</sub> = R<sub>Δ</sub> / 3</span></div>` : '') +
            `<h4 class="lab-h">${T('التحقق: المقاومة بين كل طرفين', 'Check: resistance between each pair of terminals')}</h4>
            <table class="lab-tbl" dir="ltr"><tr><th>${T('الطرفان', 'Terminals')}</th><th>Δ</th><th>Y</th><th></th></tr>${pairs.map(([n, a, b]) => `<tr><td>${n}</td><td>${fmt(a, 'Ω')}</td><td>${fmt(b, 'Ω')}</td><td>${ok}</td></tr>`).join('')}</table>
            <p class="faint lab-hint ltr">Δ: R<sub>12</sub> = Rc ∥ (Ra + Rb) &nbsp; · &nbsp; Y: R<sub>12</sub> = R1 + R2</p>`;
    }

    // ===================================================================== البوابات المنطقية
    const QUAD = ['1A', '1B', '1Y', '2A', '2B', '2Y', 'GND', '3Y', '3A', '3B', '4Y', '4A', '4B', 'VCC'];   // 7400 و 7408 و 7432 و 7486
    const GATES = {
        AND: { ic: '7408', pins: QUAD, f: (a, b) => a & b, ex: 'Y = A · B', d: T('المخرج 1 فقط عندما يكون المدخلان كلاهما 1.', 'The output is 1 only when both inputs are 1.') },
        OR: { ic: '7432', pins: QUAD, f: (a, b) => a | b, ex: 'Y = A + B', d: T('المخرج 1 عندما يكون أحد المدخلين على الأقل 1.', 'The output is 1 when at least one input is 1.') },
        NOT: { ic: '7404', pins: ['1A', '1Y', '2A', '2Y', '3A', '3Y', 'GND', '4Y', '4A', '5Y', '5A', '6Y', '6A', 'VCC'], f: a => 1 - a, ex: 'Y = ' + ov('A'), d: T('تعكس المدخل: 1 يصبح 0، و0 يصبح 1.', 'Inverts the input: 1 becomes 0 and 0 becomes 1.') },
        NAND: { ic: '7400', pins: QUAD, f: (a, b) => 1 - (a & b), ex: 'Y = ' + ov('A · B'), d: T('عكس AND: المخرج 0 فقط عندما يكون المدخلان 1. تسمى بوابة عامة لأن أي دائرة منطقية يمكن بناؤها منها وحدها.', 'The inverse of AND: the output is 0 only when both inputs are 1. It is a universal gate: any logic circuit can be built from NAND alone.') },
        NOR: { ic: '7402', pins: ['1Y', '1A', '1B', '2Y', '2A', '2B', 'GND', '3A', '3B', '3Y', '4A', '4B', '4Y', 'VCC'], f: (a, b) => 1 - (a | b), ex: 'Y = ' + ov('A + B'), d: T('عكس OR: المخرج 1 فقط عندما يكون المدخلان 0. وهي أيضًا بوابة عامة.', 'The inverse of OR: the output is 1 only when both inputs are 0. It is also a universal gate.') },
        XOR: { ic: '7486', pins: QUAD, f: (a, b) => a ^ b, ex: 'Y = A <span class="xo">⊕</span> B', d: T('المخرج 1 عندما يختلف المدخلان، وهي أساس دائرة الجمع.', 'The output is 1 when the inputs differ; it is the heart of the adder.') },
        XNOR: { ic: '74266', pins: ['1A', '1B', '1Y', '2Y', '2A', '2B', 'GND', '3A', '3B', '3Y', '4Y', '4A', '4B', 'VCC'], f: (a, b) => 1 - (a ^ b), ex: 'Y = ' + ov('A <span class="xo">⊕</span> B'), d: T('المخرج 1 عندما يتساوى المدخلان، لذلك تستخدم للمقارنة.', 'The output is 1 when the inputs are equal, so it is used for comparison.') }
    };
    const icName = G => '74LS' + G.ic.slice(2);
    function gatesPage(view) {
        subPage(view, 'gate', Object.keys(GATES).map(g => [g, g]), gatesBody, true);
    }
    function gatesBody(body, t) {
        const st = S.g, G = GATES[t];
        body.innerHTML = `
            <div class="card lab-bench" data-bench></div>
            <div class="lab-2col">
                <div class="card lab-res">
                    <div class="lab-eq ltr big">${G.ex}</div>
                    <p class="lab-desc">${G.d}</p>
                    <div data-tt></div>
                </div>
                <div class="card lab-res">
                    <h4 class="lab-h">${I('cpu')} ${T('الدائرة المتكاملة', 'The chip')} <span class="ltr">${icName(G)}</span></h4>
                    ${dipSVG(G)}
                    <p class="lab-desc">${wiring(t)}</p>
                </div>
            </div>
            <div class="section-title"><h3>${I('trophy')} ${T('تحدَّ نفسك', 'Challenge yourself')}</h3></div>
            <div class="card lab-q" data-quiz></div>`;
        const bench = body.querySelector('[data-bench]'), tt = body.querySelector('[data-tt]'), qz = body.querySelector('[data-quiz]');
        const one = t === 'NOT';
        const upd = () => {
            bench.innerHTML = gateSVG(t, st.a, st.b);
            tt.innerHTML = ttHTML(one ? ['A'] : ['A', 'B'], ['Y'], r => [G.f(r[0], r[1])], one ? [st.a] : [st.a, st.b]);
        };
        bindSwitches(bench, id => { st[id] ^= 1; upd(); });
        bindRows(tt, r => { st.a = r[0]; if (r.length > 1) st.b = r[1]; upd(); });
        qz.addEventListener('click', e => {
            const b = e.target.closest('button');
            if (!b) return;
            const q = st.q;
            if (b.hasAttribute('data-ans') && q.ans == null) { q.ans = +b.getAttribute('data-ans'); st.score[1]++; if (q.ans === GATES[q.t].f(q.a, q.b)) st.score[0]++; }
            if (b.getAttribute('data-act') === 'next') st.q = newQ();
            qz.innerHTML = quizHTML();
        });
        upd();
        qz.innerHTML = quizHTML();
    }
    function gateSVG(t, a, b) {
        const one = t === 'NOT', G = gate(t, 150, 45, 60, 60), y = GATES[t].f(a, b);
        let s = svgOpen(340, 152, T(`بوابة ${t}`, `${t} gate`));
        if (one) s += W(`M61 75H${G.ins[0][0]}`, a);
        else s += W(`M61 45H110V60H${G.ins[0][0]}`, a) + W(`M61 105H110V90H${G.ins[1][0]}`, b);
        s += W(`M${G.out[0]} 75H289`, y) + G.svg + led(300, 75, y, 'Y');
        s += one ? sw('a', 44, 75, a, 'A') : sw('a', 44, 45, a, 'A') + sw('b', 44, 105, b, 'B');
        s += txt(178, 130, t, 'lb') + txt(178, 145, icName(GATES[t]), 'lb sm');
        return s + '</svg>';
    }
    // الدائرة المتكاملة من فوق: الأرجل 1–7 تحت من اليسار، و8–14 فوق من اليمين (الحز على اليسار)
    function dipSVG(G) {
        let s = svgOpen(340, 134, 'IC ' + icName(G));
        s += '<rect class="dip-body" x="40" y="34" width="260" height="64" rx="6"/><path class="dip-notch" d="M40 56A10 10 0 0 1 40 76Z"/><circle class="dip-dot" cx="58" cy="84" r="3.5"/>';
        s += txt(176, 71, icName(G), 'dip-name');
        G.pins.forEach((lab, k) => {
            const bottom = k < 7, x = (64 + (bottom ? k : 13 - k) * 35.3).toFixed(1);
            const cls = lab === 'VCC' ? 'vcc' : lab === 'GND' ? 'gnd' : lab[0] === '1' ? 'use' : '';
            s += `<rect class="dip-pin${cls ? ' ' + cls : ''}" x="${(+x - 5).toFixed(1)}" y="${bottom ? 98 : 22}" width="10" height="12" rx="1.5"/>`;
            s += txt(x, bottom ? 93 : 45, k + 1, 'dip-num') + txt(x, bottom ? 125 : 15, lab, 'dip-lab' + (cls ? ' ' + cls : ''));
        });
        return s + '</svg>';
    }
    function wiring(t) {
        const p = GATES[t].pins, n = l => p.indexOf(l) + 1;
        const ins = t === 'NOT' ? T(`المدخل على الرجل ${n('1A')}`, `the input on pin ${n('1A')}`) : T(`المدخلان على الرجلين ${n('1A')} و${n('1B')}`, `the inputs on pins ${n('1A')} and ${n('1B')}`);
        let s = T(`وصّل الرجل 14 (VCC) بـ <span class="ltr">+5 V</span> والرجل 7 (GND) بالأرضي. للبوابة الأولى: ${ins}، والمخرج من الرجل ${n('1Y')} إلى LED عبر مقاومة <span class="ltr">330 Ω</span>.`,
            `Connect pin 14 (VCC) to +5 V and pin 7 (GND) to ground. For the first gate: ${ins}, and the output from pin ${n('1Y')} to an LED through a 330 Ω resistor.`);
        if (t === 'XNOR') s += ' ' + T('مخارج 74LS266 من نوع المجمّع المفتوح (open collector)، فتحتاج مقاومة سحب (pull-up) بحدود <span class="ltr">1 kΩ</span> إلى <span class="ltr">+5 V</span>.', 'The 74LS266 has open-collector outputs, so add a pull-up resistor of about 1 kΩ to +5 V.');
        return s;
    }
    function newQ() {
        const ks = Object.keys(GATES), t = ks[Math.floor(Math.random() * ks.length)];
        return { t, a: Math.random() < 0.5 ? 1 : 0, b: Math.random() < 0.5 ? 1 : 0, ans: null };
    }
    function quizHTML() {
        const st = S.g, q = st.q || (st.q = newQ()), y = GATES[q.t].f(q.a, q.b), done = q.ans != null;
        const cls = v => (!done ? 'ghost' : v === y ? 'ok' : v === q.ans ? 'bad' : 'ghost');
        return `<p class="faint lab-hint">${T('ما مخرج هذه البوابة؟', 'What is the output of this gate?')}</p>
            <div class="lab-q-p ltr"><b>${q.t}</b> &nbsp; A = ${q.a}${q.t === 'NOT' ? '' : `, B = ${q.b}`} &nbsp;→&nbsp; Y = ${done ? y : '?'}</div>
            <div class="btns">${[0, 1].map(v => `<button class="btn ${cls(v)}" data-ans="${v}"${done ? ' disabled' : ''}>${v}</button>`).join('')}${done ? `<button class="btn sm" data-act="next">${T('سؤال جديد', 'Next question')}</button>` : ''}</div>
            ${done ? `<p class="msg ${q.ans === y ? 'ok' : 'bad'}">${q.ans === y ? T('صحيح!', 'Correct!') : T(`خطأ، الجواب ${y}`, `Not quite, the answer is ${y}`)}</p>` : ''}
            <p class="faint lab-hint">${T(`النتيجة: ${st.score[0]} من ${st.score[1]}`, `Score: ${st.score[0]} of ${st.score[1]}`)}</p>`;
    }

    // ===================================================================== المحاكاة الرقمية
    function digitalPage(view) {
        subPage(view, 'digital', [['half', T('نصف الجامع', 'Half adder')], ['full', T('الجامع الكامل', 'Full adder')], ['mux', T('المختار 4 إلى 1', '4-to-1 MUX')],
            ['bcd', T('عارض الأرقام', '7-segment')], ['ff', T('القلابات', 'Flip-flops')], ['cnt', T('العداد', 'Counter')]],
            (body, x) => ({ half: halfAdder, full: fullAdder, mux: muxExp, bcd: sevenSeg, ff: flipFlop, cnt: counter })[x](body));
    }
    // تجربة منطقية: رسم بمفاتيح، ونتائج فيها جدول حقيقة يُضغط
    function logicExp(body, o) {
        body.innerHTML = `<div class="card lab-bench" data-bench></div>${results()}<div class="card lab-res" data-res></div>${idea(o.idea)}`;
        const bench = body.querySelector('[data-bench]'), res = body.querySelector('[data-res]');
        const upd = () => { bench.innerHTML = o.svg(); res.innerHTML = o.res(); };
        bindSwitches(bench, id => { o.toggle(id); upd(); });
        bindRows(res, r => { o.row(r); upd(); });
        upd();
    }
    // ----- نصف الجامع -----
    function halfAdder(body) {
        const st = S.half;
        logicExp(body, {
            idea: T('نصف الجامع يجمع بتين: المجموع <span class="ltr">S = A <span class="xo">⊕</span> B</span> من بوابة XOR، والحمل <span class="ltr">C = A · B</span> من بوابة AND. عندما يكون <span class="ltr">A = B = 1</span> يكون الناتج 2، وهو 10 بالثنائي، فيظهر 0 في S و1 في الحمل. في المختبر نبنيه بالدائرتين 7486 و7408.',
                'A half adder adds two bits: the sum S = A <span class="xo">⊕</span> B from an XOR gate and the carry C = A · B from an AND gate. When A = B = 1 the result is 2, which is 10 in binary, so S shows 0 and the carry shows 1. In the lab it is built with the 7486 and 7408 chips.'),
            svg: () => halfSVG(st.A, st.B),
            res: () => {
                const s = st.A ^ st.B, c = st.A & st.B;
                return `<div class="lab-eq ltr">S = A <span class="xo">⊕</span> B = <b>${s}</b> &nbsp;·&nbsp; C = A · B = <b>${c}</b></div>
                    <div class="lab-eq ltr">${st.A} + ${st.B} = ${st.A + st.B} = (${c}${s})<sub>2</sub></div>` + ttHTML(['A', 'B'], ['C', 'S'], r => [r[0] & r[1], r[0] ^ r[1]], [st.A, st.B]);
            },
            toggle: id => { st[id] ^= 1; },
            row: r => { st.A = r[0]; st.B = r[1]; }
        });
    }
    function halfSVG(A, B) {
        const s = A ^ B, c = A & B, X = gate('XOR', 150, 40, 50, 40), N = gate('AND', 150, 120, 50, 40);
        let g = svgOpen(340, 186, T('نصف الجامع', 'Half adder'));
        g += W(`M61 50H${X.ins[0][0]}`, A) + W(`M110 50V130H124A6 6 0 0 1 136 130H${N.ins[0][0]}`, A);   // قفزة فوق سلك B
        g += W(`M61 150H${N.ins[1][0]}`, B) + W(`M130 150V70H${X.ins[1][0]}`, B) + dot(110, 50, A) + dot(130, 150, B);
        g += W(`M${X.out[0]} 60H289`, s) + W(`M${N.out[0]} 140H289`, c) + X.svg + N.svg;
        g += sw('A', 44, 50, A, 'A') + sw('B', 44, 150, B, 'B') + led(300, 60, s, 'S') + led(300, 140, c, 'C');
        g += txt(175, 100, 'XOR', 'lb xs') + txt(175, 180, 'AND', 'lb xs');
        return g + '</svg>';
    }
    // ----- الجامع الكامل -----
    function fullAdder(body) {
        const st = S.full;
        logicExp(body, {
            idea: T('الجامع الكامل يجمع ثلاثة بتات: A و B والحمل الداخل Cin القادم من المرتبة السابقة. يتكون من نصفي جامع وبوابة OR. وبربط أربعة منه نحصل على جامع لعددين من أربعة بتات مثل الدائرة 7483.',
                'A full adder adds three bits: A, B and the carry-in Cin from the previous stage. It is made of two half adders and an OR gate. Chain four of them and you get a 4-bit adder like the 7483 chip.'),
            svg: () => fullSVG(st.A, st.B, st.Ci),
            res: () => {
                const p = st.A ^ st.B, s = p ^ st.Ci, co = (st.A & st.B) | (p & st.Ci), n = st.A + st.B + st.Ci;
                return `<div class="lab-eq ltr">S = A <span class="xo">⊕</span> B <span class="xo">⊕</span> C<sub>in</sub> = <b>${s}</b></div>
                    <div class="lab-eq ltr">C<sub>out</sub> = A · B + C<sub>in</sub> · (A <span class="xo">⊕</span> B) = <b>${co}</b></div>
                    <div class="lab-eq ltr">${st.A} + ${st.B} + ${st.Ci} = ${n} = (${co}${s})<sub>2</sub></div>` +
                    ttHTML(['A', 'B', 'Cin'], ['Cout', 'S'], r => { const q = r[0] ^ r[1]; return [(r[0] & r[1]) | (q & r[2]), q ^ r[2]]; }, [st.A, st.B, st.Ci]);
            },
            toggle: id => { st[id] ^= 1; },
            row: r => { st.A = r[0]; st.B = r[1]; st.Ci = r[2]; }
        });
    }
    function fullSVG(A, B, Ci) {
        const P = A ^ B, s = P ^ Ci, G1 = A & B, G2 = P & Ci, Co = G1 | G2;
        const X1 = gate('XOR', 140, 80, 50, 40), A1 = gate('AND', 140, 160, 50, 40), X2 = gate('XOR', 245, 40, 50, 40), A2 = gate('AND', 245, 110, 50, 40), O = gate('OR', 305, 150, 50, 40);
        let g = svgOpen(400, 214, T('الجامع الكامل', 'Full adder'));
        g += W(`M61 30H225V120H${A2.ins[0][0]}`, Ci) + W(`M225 50H${X2.ins[0][0]}`, Ci) + dot(225, 50, Ci);
        g += W(`M61 90H${X1.ins[0][0]}`, A) + W(`M125 90V170H${A1.ins[0][0]}`, A) + dot(125, 90, A);
        g += W(`M61 140H110V110H119A6 6 0 0 1 131 110H${X1.ins[1][0]}`, B) + W(`M110 140V190H${A1.ins[1][0]}`, B) + dot(110, 140, B);
        g += W(`M${X1.out[0]} 100H210V70H219A6 6 0 0 1 231 70H${X2.ins[1][0]}`, P) + W(`M210 100V140H${A2.ins[1][0]}`, P) + dot(210, 100, P);
        g += W(`M${A2.out[0]} 130H300V160H${O.ins[0][0]}`, G2) + W(`M${A1.out[0]} 180H${O.ins[1][0]}`, G1);
        g += W(`M${X2.out[0]} 60H369`, s) + W(`M${O.out[0]} 170H369`, Co);
        g += X1.svg + A1.svg + X2.svg + A2.svg + O.svg;
        g += sw('Ci', 44, 30, Ci, 'Cin') + sw('A', 44, 90, A, 'A') + sw('B', 44, 140, B, 'B') + led(380, 60, s, 'S') + led(380, 170, Co, 'Cout');
        return g + '</svg>';
    }
    // ----- المختار 4 إلى 1 -----
    function muxExp(body) {
        const st = S.mux;
        logicExp(body, {
            idea: T('المختار (Multiplexer) يمرر مدخلًا واحدًا من عدة مداخل إلى المخرج، وخطوط الاختيار تحدد أيّها. بخطّي اختيار نختار من أربعة مداخل لأن <span class="ltr">2² = 4</span>. الدائرة المتكاملة 74153 فيها مختاران من هذا النوع.',
                'A multiplexer passes one of several inputs to the output, and the select lines decide which. Two select lines choose among four inputs because 2² = 4. The 74153 chip contains two of these.'),
            svg: () => muxSVG(st),
            res: () => {
                const sel = st.S1 * 2 + st.S0;
                return `<div class="lab-eq ltr">S1 S0 = ${st.S1}${st.S0} → Y = D${sel} = <b>${st.D[sel]}</b></div>
                    <div class="lab-eq ltr sm">Y = ${ov('S1')}·${ov('S0')}·D0 + ${ov('S1')}·S0·D1 + S1·${ov('S0')}·D2 + S1·S0·D3</div>
                    <table class="lab-tbl tt" dir="ltr"><tr><th>S1</th><th>S0</th><th class="sep">Y</th><th></th></tr>${[0, 1, 2, 3].map(k => `<tr data-row="${k >> 1}${k & 1}"${k === sel ? ' class="on"' : ''}><td>${k >> 1}</td><td>${k & 1}</td><td class="sep">D${k}</td><td>${st.D[k]}</td></tr>`).join('')}</table>`;
            },
            toggle: id => { if (id[0] === 'd') st.D[+id[1]] ^= 1; else if (id === 's1') st.S1 ^= 1; else st.S0 ^= 1; },
            row: r => { st.S1 = r[0]; st.S0 = r[1]; }
        });
    }
    function muxSVG(st) {
        const sel = st.S1 * 2 + st.S0, y = st.D[sel], ys = [40, 80, 120, 160];
        const edge = x => +(178 - (x - 150) * 0.375).toFixed(2);   // الحافة السفلى للمختار
        let g = svgOpen(340, 236, T('المختار 4 إلى 1', '4-to-1 multiplexer'));
        ys.forEach((yy, k) => { g += W(`M61 ${yy}H150`, st.D[k]); });
        g += W(`M160 206V${edge(160)}`, st.S1) + W(`M250 206V196H205V${edge(205)}`, st.S0);
        g += '<path class="g blk" d="M150 22L230 52V148L150 178Z"/>' + txt(200, 32, 'MUX', 'lb xs');
        g += W(`M158 ${ys[sel]}L222 100`, y) + dot(158, ys[sel], y) + dot(222, 100, y);
        g += W('M230 100H289', y) + led(300, 100, y, 'Y');
        ys.forEach((yy, k) => { g += sw('d' + k, 44, yy, st.D[k], 'D' + k); });
        g += sw('s1', 160, 215, st.S1, 'S1') + sw('s0', 250, 215, st.S0, 'S0');
        return g + '</svg>';
    }
    // ----- عارض الأرقام (BCD إلى سبع قطع) -----
    function sevenSeg(body) {
        const b = S.bcd;
        logicExp(body, {
            idea: T('كل رقم عشري يُكتب بأربعة بتات (BCD)، والمفكك يحولها إلى سبع إشارات تضيء القطع a إلى g. في المختبر تستخدم الدائرة 7447 مع العارض ذي الأنود المشترك، أو 7448 مع العارض ذي الكاثود المشترك.',
                'Each decimal digit is written as four bits (BCD), and the decoder turns them into seven signals that light segments a to g. In the lab the 7447 drives a common-anode display and the 7448 a common-cathode one.'),
            svg: () => bcdSVG(b),
            res: () => {
                const v = b[0] * 8 + b[1] * 4 + b[2] * 2 + b[3];
                let h = `<div class="lab-eq ltr">DCBA = ${b.join('')} = 8·${b[0]} + 4·${b[1]} + 2·${b[2]} + 1·${b[3]} = <b>${v}</b></div>`;
                if (v > 9) h += `<div class="note lab-note">${T(`القيمة ${v} ليست رقمًا عشريًا، فترميز BCD يقبل من 0 إلى 9 فقط، لذلك يبقى العارض مطفأ هنا.`, `${v} is not a decimal digit: BCD only covers 0 to 9, so the display stays dark here.`)}</div>`;
                h += `<table class="lab-tbl tt sm" dir="ltr"><tr class="grp"><th colspan="4">${T('المداخل', 'Inputs')}</th><th class="sep" colspan="7">${T('المخارج', 'Outputs')}</th><th></th></tr>
                    <tr><th>D</th><th>C</th><th>B</th><th>A</th>${'abcdefg'.split('').map((g, k) => `<th${k ? '' : ' class="sep"'}>${g}</th>`).join('')}<th></th></tr>`;
                for (let n = 0; n < 10; n++) h += `<tr data-row="${bin(n, 4)}"${n === v ? ' class="on"' : ''}>${bin(n, 4).split('').map(x => `<td>${x}</td>`).join('')}${'abcdefg'.split('').map((g, k) => `<td${k ? '' : ' class="sep"'}>${SEG7[n].includes(g) ? 1 : 0}</td>`).join('')}<td><b>${n}</b></td></tr>`;
                return h + '</table>';
            },
            toggle: id => { b[+id[1]] ^= 1; },
            row: r => { r.forEach((v, k) => { b[k] = v; }); }
        });
    }
    function bcdSVG(b) {
        const v = b[0] * 8 + b[1] * 4 + b[2] * 2 + b[3], segs = v < 10 ? SEG7[v] : '';
        const ys = [36, 76, 116, 156], names = ['D', 'C', 'B', 'A'], wts = [8, 4, 2, 1];
        let g = svgOpen(340, 196, T('مفكك BCD إلى العارض السباعي', 'BCD to 7-segment decoder'));
        ys.forEach((y, k) => { g += W(`M61 ${y}H112`, b[k]) + sw('b' + k, 44, y, b[k], names[k]) + txt(14, y + 21, '(' + wts[k] + ')', 'lb xs'); });
        g += '<rect class="g blk" x="112" y="18" width="76" height="160" rx="8"/>' + txt(146, 94, 'BCD', 'lb') + txt(146, 110, '7-SEG', 'lb xs');
        'abcdefg'.split('').forEach((s, k) => { const y = 30 + k * 22; g += txt(182, y + 4, s, 'lb xs', 'end') + W(`M188 ${y}H214`, segs.includes(s)); });
        g += '<rect class="seg7-box" x="214" y="12" width="112" height="172" rx="12"/>' + digitSVG(240, 28, 64, 140, 13, segs);
        return g + '</svg>';
    }
    // ----- القلابات -----
    const FF = {
        SR: { ins: ['S', 'R'], next: (i, q) => (i.S && i.R ? q : i.S ? 1 : i.R ? 0 : q), rows: [['00', 'Q', T('لا تغيير', 'no change')], ['01', '0', T('تصفير', 'reset')], ['10', '1', T('ضبط', 'set')], ['11', '?', T('غير مسموح', 'not allowed')]],
            idea: T('القلاب SR يحفظ بتًا واحدًا: S تجعل <span class="ltr">Q = 1</span> و R تجعل <span class="ltr">Q = 0</span>، وبدونهما يبقى Q كما هو. الحالة <span class="ltr">S = R = 1</span> غير مسموحة لأنها تجعل المخرجين Q و Q̅ غير متعاكسين.', 'The SR flip-flop stores one bit: S sets Q = 1, R resets Q = 0, and with neither Q holds. S = R = 1 is not allowed because Q and Q̅ would no longer be opposites.') },
        D: { ins: ['D'], next: i => i.D, rows: [['0', '0', T('تصفير', 'reset')], ['1', '1', T('ضبط', 'set')]],
            idea: T('القلاب D ينسخ قيمة D إلى Q عند حافة نبضة الساعة ويحفظها حتى النبضة التالية، ولذلك تُبنى منه السجلات والذاكرة.', 'The D flip-flop copies D to Q on the clock edge and keeps it until the next pulse, which is why registers and memory are built from it.') },
        JK: { ins: ['J', 'K'], next: (i, q) => (i.J && i.K ? 1 - q : i.J ? 1 : i.K ? 0 : q), rows: [['00', 'Q', T('لا تغيير', 'no change')], ['01', '0', T('تصفير', 'reset')], ['10', '1', T('ضبط', 'set')], ['11', ov('Q'), T('عكس', 'toggle')]],
            idea: T('القلاب JK مثل SR، لكن الحالة <span class="ltr">J = K = 1</span> مسموحة فيه وتعكس المخرج مع كل نبضة، ولهذا تُبنى منه العدادات. في المختبر تستخدم الدائرة 7476.', 'The JK flip-flop is like SR, but J = K = 1 is allowed and toggles the output on every pulse, which is why counters are built from it. In the lab you use the 7476 chip.') },
        T: { ins: ['T'], next: (i, q) => (i.T ? 1 - q : q), rows: [['0', 'Q', T('لا تغيير', 'no change')], ['1', ov('Q'), T('عكس', 'toggle')]],
            idea: T('القلاب T يعكس المخرج مع كل نبضة إذا كان <span class="ltr">T = 1</span>، فيقسم تردد الساعة على 2. نحصل عليه بربط J و K معًا في القلاب JK.', 'The T flip-flop toggles its output on every pulse when T = 1, dividing the clock frequency by 2. You get it by tying J and K together on a JK flip-flop.') }
    };
    function flipFlop(body) {
        const st = S.ff;
        body.innerHTML = `
            ${segBtns('lab-mode', Object.keys(FF).map(t => [t, t]), st.t, true)}
            <div class="card lab-bench" data-bench></div>
            <div class="btns lab-act"><button class="btn" data-act="clk">${IC.clock} ${T('نبضة ساعة', 'Clock pulse')}</button><button class="btn ghost" data-act="clr">${IC.reset} ${T('تصفير', 'Clear')}</button></div>
            ${results()}
            <div class="card lab-res" data-res></div>
            <div data-idea></div>`;
        const bench = body.querySelector('[data-bench]'), res = body.querySelector('[data-res]'), ideaEl = body.querySelector('[data-idea]');
        let pulse = false;
        const upd = () => { bench.innerHTML = ffSVG(st, pulse); res.innerHTML = ffRes(st); ideaEl.innerHTML = idea(FF[st.t].idea); };
        const clock = () => {
            st.q = FF[st.t].next(st.in, st.q);
            st.hist.push({ in: { ...st.in }, q: st.q });
            if (st.hist.length > 12) st.hist.shift();
            pulse = true; upd();
            setTimeout(() => { pulse = false; if (bench.isConnected) upd(); }, 320);
        };
        bindSwitches(bench, id => { if (id === 'clk') clock(); else { st.in[id] ^= 1; upd(); } });
        bindSeg(body.querySelector('.lab-mode'), t => { st.t = t; st.hist = []; upd(); });
        body.querySelector('.lab-act').addEventListener('click', e => {
            const a = e.target.closest('[data-act]');
            if (!a) return;
            if (a.getAttribute('data-act') === 'clk') clock(); else { st.q = 0; st.hist = []; upd(); }
        });
        upd();
    }
    function ffSVG(st, pulse) {
        const F = FF[st.t], two = F.ins.length === 2, yIn = two ? [46, 124] : [56], yClk = two ? 85 : 112;
        let g = svgOpen(340, 170, T(`القلاب ${st.t}`, `${st.t} flip-flop`));
        F.ins.forEach((n, k) => { g += W(`M61 ${yIn[k]}H140`, st.in[n]); });
        g += W(`M61 ${yClk}H140`, pulse);
        g += '<rect class="g" x="140" y="24" width="80" height="122" rx="8"/>';
        F.ins.forEach((n, k) => { g += txt(150, yIn[k] + 4.5, n, 'lb', 'start'); });
        g += `<path class="g2" d="M140 ${yClk - 7}L151 ${yClk}L140 ${yClk + 7}"/>` + txt(155, yClk + 4, 'CLK', 'lb xs', 'start');
        g += txt(206, 60, 'Q', 'lb') + qbar(206, 120) + txt(180, 140, st.t, 'lb xs');
        g += W('M220 56H289', st.q) + W('M220 116H289', 1 - st.q) + led(300, 56, st.q, 'Q') + led(300, 116, 1 - st.q, '') + qbar(300, 99);
        F.ins.forEach((n, k) => { g += sw(n, 44, yIn[k], st.in[n], n); });
        g += clkBtn(44, yClk, pulse);
        return g + '</svg>';
    }
    function ffRes(st) {
        const F = FF[st.t], cur = F.ins.map(n => st.in[n]).join('');
        const bad = st.t === 'SR' && cur === '11';
        let h = `<h4 class="lab-h">${T('جدول القلاب', 'Characteristic table')} <span class="faint">${T('(السطر الملوّن: ما سيحدث عند النبضة القادمة)', '(highlighted: what the next pulse will do)')}</span></h4>
            <table class="lab-tbl tt" dir="ltr"><tr>${F.ins.map(n => `<th>${n}</th>`).join('')}<th class="sep">Q<sub>n+1</sub></th><th></th></tr>` +
            F.rows.map(([k, q, m]) => `<tr${k === cur ? ` class="${bad ? 'bad' : 'on'}"` : ''}>${k.split('').map(v => `<td>${v}</td>`).join('')}<td class="sep">${q}</td><td>${m}</td></tr>`).join('') + '</table>';
        if (bad) h += `<div class="note lab-note">${T('S = R = 1 حالة غير مسموحة في القلاب SR. غيّر أحد المدخلين قبل النبضة.', 'S = R = 1 is not allowed on an SR flip-flop. Change one input before the pulse.')}</div>`;
        h += `<h4 class="lab-h">${T('مخطط التوقيت', 'Timing diagram')}</h4>`;
        h += st.hist.length
            ? timingSVG([{ name: 'CLK', clk: 1, v: st.hist.map(() => 1) }, ...F.ins.map(n => ({ name: n, v: st.hist.map(x => x.in[n]) })), { name: 'Q', v: st.hist.map(x => x.q) }], 12)
            : `<p class="faint lab-hint">${T('غيّر المداخل واضغط «نبضة ساعة» عدة مرات ليُرسم المخطط.', 'Set the inputs and press “Clock pulse” a few times to draw the diagram.')}</p>`;
        return h;
    }
    // ----- العداد -----
    function counter(body) {
        const st = S.cnt;
        st.auto = 0;   // التشغيل التلقائي يتوقف لمن تطلع من الصفحة
        body.innerHTML = `
            <div class="card lab-bench" data-bench></div>
            <div class="btns lab-act">
                <button class="btn" data-act="clk">${IC.clock} ${T('نبضة ساعة', 'Clock pulse')}</button>
                <button class="btn ghost" data-act="auto"></button>
                <button class="btn ghost" data-act="rst">${IC.reset} ${T('تصفير', 'Reset')}</button>
            </div>
            ${segBtns('lab-dir', [[1, T('تصاعدي', 'Count up')], [-1, T('تنازلي', 'Count down')]], st.dir)}
            ${segBtns('lab-mod', [[16, T('ثنائي MOD-16', 'Binary MOD-16')], [10, T('عشري MOD-10', 'Decade MOD-10')]], st.mod)}
            ${results()}
            <div class="card lab-res" data-res></div>
            ${idea(T('العداد مجموعة قلابات: Q0 يتغير مع كل نبضة، وQ1 كل نبضتين، وQ2 كل أربع، وQ3 كل ثمان. لذلك تردد Q0 نصف تردد الساعة وتردد Q3 جزء من 16 منه، فيُستخدم العداد أيضًا لتقسيم التردد. العداد الثنائي مثل الدائرة 7493، والعشري مثل 7490 يرجع إلى الصفر بعد 9.',
                'A counter is a chain of flip-flops: Q0 changes on every pulse, Q1 every two, Q2 every four and Q3 every eight. So Q0 runs at half the clock frequency and Q3 at one sixteenth, which is why counters also divide frequency. A binary counter is like the 7493, and a decade counter like the 7490 goes back to zero after 9.'))}`;
        const bench = body.querySelector('[data-bench]'), res = body.querySelector('[data-res]'), autoBtn = body.querySelector('[data-act="auto"]');
        let pulse = false;
        const upd = () => {
            bench.innerHTML = cntSVG(st, pulse);
            autoBtn.innerHTML = st.auto ? `${IC.pause} ${T('إيقاف', 'Stop')}` : `${IC.play} ${T('تشغيل تلقائي', 'Auto run')}`;
            res.innerHTML = `<div class="lab-eq ltr">Q3 Q2 Q1 Q0 = <b>${bin(st.n, 4)}</b><sub>2</sub> = <b>${st.n}</b></div>
                <h4 class="lab-h">${T('مخطط التوقيت', 'Timing diagram')}</h4>` + (st.hist.length
                ? timingSVG([{ name: 'CLK', clk: 1, v: st.hist.map(() => 1) }, ...[0, 1, 2, 3].map(b => ({ name: 'Q' + b, v: st.hist.map(n => n >> b & 1) }))], 16)
                : `<p class="faint lab-hint">${T('اضغط «نبضة ساعة» أو «تشغيل تلقائي» ليُرسم المخطط.', 'Press “Clock pulse” or “Auto run” to draw the diagram.')}</p>`);
        };
        const clock = () => {
            st.n = (st.n + st.dir + st.mod) % st.mod;
            st.hist.push(st.n);
            if (st.hist.length > 16) st.hist.shift();
            pulse = true; upd();
            setTimeout(() => { pulse = false; if (bench.isConnected) upd(); }, 220);
        };
        const stopAuto = () => { if (st.auto) { clearInterval(st.auto); st.auto = 0; } };
        bindSwitches(bench, id => { if (id === 'clk') clock(); });
        body.querySelector('.lab-act').addEventListener('click', e => {
            const a = e.target.closest('[data-act]');
            if (!a) return;
            const act = a.getAttribute('data-act');
            if (act === 'clk') clock();
            else if (act === 'auto') { if (st.auto) stopAuto(); else st.auto = every(650, bench, clock); upd(); }
            else { stopAuto(); st.n = 0; st.hist = []; upd(); }
        });
        bindSeg(body.querySelector('.lab-dir'), v => { st.dir = +v; });
        bindSeg(body.querySelector('.lab-mod'), v => { st.mod = +v; st.n = 0; st.hist = []; upd(); });
        upd();
    }
    function cntSVG(st, pulse) {
        let g = svgOpen(340, 146, T('عداد 4 بت', '4-bit counter'));
        g += W('M61 70H84', pulse) + '<rect class="g" x="84" y="22" width="164" height="100" rx="10"/>' + `<path class="g2" d="M84 63L95 70L84 77"/>` + txt(166, 138, '4-BIT COUNTER', 'lb xs');
        [3, 2, 1, 0].forEach((b, k) => { const x = 120 + k * 36; g += led(x, 58, st.n >> b & 1, 'Q' + b) + txt(x, 108, 1 << b, 'lb xs'); });
        g += '<rect class="seg7-box" x="258" y="22" width="76" height="100" rx="10"/>';
        const tens = Math.floor(st.n / 10);
        g += digitSVG(268, 36, 26, 72, 6, tens ? SEG7[tens] : '') + digitSVG(299, 36, 26, 72, 6, SEG7[st.n % 10]);
        return g + clkBtn(44, 70, pulse) + '</svg>';
    }

    // ===================================================================== المعالج: 8085 مبسّط
    const MEM = 64, DATA = 0x30, MAX_STEPS = 3000;
    const RN = ['B', 'C', 'D', 'E', 'H', 'L', 'M', 'A'];   // ترقيم السجلات بتشفير 8085 (M غير مدعوم هنا)
    const OPS = {
        NOP: ['', 0x00], HLT: ['', 0x76], MOV: ['rr', 0x40], MVI: ['rn', 0x06], INR: ['d', 0x04], DCR: ['d', 0x05],
        ADD: ['r', 0x80], SUB: ['r', 0x90], ANA: ['r', 0xA0], XRA: ['r', 0xA8], ORA: ['r', 0xB0], CMP: ['r', 0xB8],
        ADI: ['n', 0xC6], SUI: ['n', 0xD6], ANI: ['n', 0xE6], XRI: ['n', 0xEE], ORI: ['n', 0xF6], CPI: ['n', 0xFE],
        LDA: ['a', 0x3A], STA: ['a', 0x32], JMP: ['a', 0xC3], JNZ: ['a', 0xC2], JZ: ['a', 0xCA], JNC: ['a', 0xD2], JC: ['a', 0xDA]
    };
    const SIZE = { '': 1, rr: 1, d: 1, r: 1, rn: 2, n: 2, a: 3 };
    const NEED = { '': 0, rr: 2, rn: 2, d: 1, r: 1, n: 1, a: 1 };
    const ALU = { ADI: 'ADD', SUI: 'SUB', ANI: 'ANA', XRI: 'XRA', ORI: 'ORA', CPI: 'CMP' };
    const DEC = [];   // البايت ← التعليمة
    Object.keys(OPS).forEach(m => {
        const [k, base] = OPS[m], regs = [0, 1, 2, 3, 4, 5, 7];
        if (k === 'rr') regs.forEach(d => regs.forEach(s => { DEC[base | d << 3 | s] = { m, k, d, s }; }));
        else if (k === 'rn' || k === 'd') regs.forEach(d => { DEC[base | d << 3] = { m, k, d }; });
        else if (k === 'r') regs.forEach(s => { DEC[base | s] = { m, k, s }; });
        else DEC[base] = { m, k };
    });
    const sample = (op, k) => ({ '': op, rr: 'MOV B, A', rn: op + ' B, 05H', d: op + ' B', r: op + ' B', n: op + ' 05H', a: op + (op[0] === 'J' ? ' LOOP' : ' 0030H') }[k]);
    function asmNum(t) {
        t = String(t).trim().toUpperCase();
        if (/^[0-9][0-9A-F]*H$/.test(t)) return parseInt(t, 16);
        if (/^0X[0-9A-F]+$/.test(t)) return parseInt(t.slice(2), 16);
        if (/^[0-9]+$/.test(t)) return parseInt(t, 10);
        return NaN;
    }
    // المجمّع: مرور أول للعناوين والتسميات، وثاني للتشفير
    function assemble(src) {
        const labels = Object.create(null), items = [], found = [];
        const err = (i, m) => { found.push([i, m]); };
        let pc = 0, pend = null;
        src.split('\n').forEach((raw, i) => {
            let s = raw.replace(/;.*/, '').trim();
            if (!s) return;
            const lm = s.match(/^([A-Za-z_]\w*)\s*:\s*(.*)$/);
            if (lm) {
                const L = lm[1].toUpperCase();
                if (L in labels) err(i, T(`التسمية ${L} معرّفة مرتين`, `Label ${L} is defined twice`));
                labels[L] = pc; pend = L; s = lm[2].trim();
                if (!s) return;
            }
            const om = s.match(/^([A-Za-z]+)\b\s*(.*)$/);
            if (!om) { err(i, T('سطر غير مفهوم', 'Unreadable line')); return; }
            const op = om[1].toUpperCase(), args = om[2].trim() ? om[2].split(',').map(x => x.trim()) : [];
            const it = { i, op, args, addr: pc, label: pend };
            pend = null;
            if (op === 'ORG') {
                const a = args.length === 1 ? asmNum(args[0]) : NaN;
                if (!(a >= 0 && a < MEM)) err(i, T('ORG يحتاج عنوانًا من 0000H إلى 003FH', 'ORG needs an address from 0000H to 003FH'));
                else pc = a;
                return;
            }
            if (op === 'DB') {
                if (!args.length) { err(i, T('DB يحتاج رقمًا واحدًا على الأقل، مثل DB 05H', 'DB needs at least one number, e.g. DB 05H')); return; }
                it.size = args.length;
            } else if (OPS[op]) it.size = SIZE[OPS[op][0]];
            else { err(i, T(`تعليمة غير معروفة: ${op}`, `Unknown instruction: ${op}`)); return; }
            pc += it.size; items.push(it);
        });
        const mem = new Array(MEM).fill(0), kind = new Array(MEM).fill(''), list = [];
        const byte = (t, i) => {
            const v = asmNum(t);
            if (v >= 0 && v <= 255) return v;
            err(i, isNaN(v) ? T(`رقم غير صحيح: ${t} (الست عشري ينتهي بـ H ويبدأ برقم، مثل 0FH)`, `Invalid number: ${t} (hex ends with H and starts with a digit, e.g. 0FH)`)
                : T(`${t} أكبر من بايت (00H إلى 0FFH)`, `${t} does not fit in a byte (00H to 0FFH)`));
            return null;
        };
        const reg = (t, i) => {
            const r = String(t).toUpperCase(), k = RN.indexOf(r);
            if (r === 'M') err(i, T('السجل M (الذاكرة عن طريق HL) غير مدعوم في هذا المحاكي، استخدم LDA و STA', 'Register M (memory via HL) is not supported here; use LDA and STA'));
            else if (k < 0) err(i, T(`سجل غير معروف: ${t} (السجلات: A B C D E H L)`, `Unknown register: ${t} (registers: A B C D E H L)`));
            return k < 0 || k === 6 ? null : k;
        };
        items.forEach(it => {
            let bytes;
            if (it.op === 'DB') bytes = it.args.map(a => byte(a, it.i));
            else {
                const [k, base] = OPS[it.op], a = it.args;
                if (a.length !== NEED[k] || a.some(x => !x)) { err(it.i, T(`صيغة ${it.op} غير صحيحة. مثال: ${sample(it.op, k)}`, `Wrong ${it.op} format. Example: ${sample(it.op, k)}`)); return; }
                if (k === '') bytes = [base];
                else if (k === 'rr') { const d = reg(a[0], it.i), s = reg(a[1], it.i); bytes = [d == null || s == null ? null : base | d << 3 | s]; }
                else if (k === 'rn') { const d = reg(a[0], it.i); bytes = [d == null ? null : base | d << 3, byte(a[1], it.i)]; }
                else if (k === 'd') { const d = reg(a[0], it.i); bytes = [d == null ? null : base | d << 3]; }
                else if (k === 'r') { const s = reg(a[0], it.i); bytes = [s == null ? null : base | s]; }
                else if (k === 'n') bytes = [base, byte(a[0], it.i)];
                else {
                    const v = asmNum(a[0]), ad = isNaN(v) ? labels[a[0].toUpperCase()] : v;
                    if (ad == null) { err(it.i, T(`تسمية غير معرّفة: ${a[0]}`, `Undefined label: ${a[0]}`)); return; }
                    if (!(ad >= 0 && ad < MEM)) { err(it.i, T(`العنوان ${a[0]} خارج ذاكرة المحاكي (0000H إلى 003FH)`, `Address ${a[0]} is outside the simulator memory (0000H to 003FH)`)); return; }
                    bytes = [base, ad & 255, ad >> 8];
                }
            }
            if (bytes.some(b => b == null)) return;
            if (it.addr + bytes.length > MEM) { err(it.i, T('البرنامج أكبر من ذاكرة المحاكي (64 بايت)', 'The program does not fit in the 64-byte memory')); return; }
            bytes.forEach((b, k) => { mem[it.addr + k] = b; kind[it.addr + k] = it.op === 'DB' ? 'data' : 'code'; });
            list.push({ addr: it.addr, bytes, label: it.label, db: it.op === 'DB', text: (it.op + ' ' + it.args.map(x => x.toUpperCase()).join(', ')).trim() });
        });
        list.sort((a, b) => a.addr - b.addr);
        // الأخطاء مرتبة حسب السطر (أول 6 فقط)
        const errs = found.sort((a, b) => a[0] - b[0]).slice(0, 6).map(([i, m]) => T(`السطر ${i + 1}: `, `Line ${i + 1}: `) + m);
        return { mem, kind, list, labels, errs };
    }
    // سطر الوصف بالعربي قصير وبحروف وأرقام فقط، وتعليقات الأسطر بالرموز (A ← A + B): المحرر من اليسار لليمين،
    // والحروف الإنكليزية وسط جملة عربية تقلب ترتيب كلماتها، والجملة الطويلة يختفي أولها على الموبايل
    const EXAMPLES = [
        { t: T('جمع عددين', 'Add two numbers'), src: [
            `; ${T('جمع عددين من الذاكرة', 'Add two numbers from memory')}`,
            '; [0032H] ← [0030H] + [0031H]',
            '        LDA 0030H     ; A ← [0030H]',
            '        MOV B, A      ; B ← A',
            '        LDA 0031H     ; A ← [0031H]',
            '        ADD B         ; A ← A + B',
            '        STA 0032H     ; [0032H] ← A',
            '        HLT',
            '        ORG 0030H',
            '        DB 05H, 03H'] },
        { t: T('عدّ تنازلي', 'Countdown loop'), src: [
            `; ${T('عدّ تنازلي من 5 إلى 0', 'Count down from 5 to 0')}`,
            '        MVI B, 05H    ; B ← 5',
            'LOOP:   DCR B         ; B ← B − 1  (Z = 1 ⇔ B = 0)',
            '        JNZ LOOP      ; Z = 0 → LOOP',
            '        HLT'] },
        { t: T('الضرب بالجمع', 'Multiply by adding'), src: [
            `; ${T('ضرب 4 في 3 بالجمع المتكرر', '4 × 3 by repeated addition')}`,
            '; A = 4 + 4 + 4',
            '        MVI A, 00H    ; A ← 0',
            '        MVI B, 04H    ; B ← 4',
            '        MVI C, 03H    ; C ← 3',
            'LOOP:   ADD B         ; A ← A + B',
            '        DCR C         ; C ← C − 1',
            '        JNZ LOOP      ; Z = 0 → LOOP',
            '        STA 0030H     ; [0030H] ← A = 0CH = 12',
            '        HLT'] },
        { t: T('الأكبر بين عددين', 'Larger of two'), src: [
            `; ${T('الأكبر بين عددين في الذاكرة', 'The larger of two numbers')}`,
            '; [0032H] ← max([0030H], [0031H])',
            '        LDA 0030H     ; A ← [0030H]',
            '        MOV B, A      ; B ← A',
            '        LDA 0031H     ; A ← [0031H]',
            '        CMP B         ; A − B  (A < B → CY = 1)',
            '        JNC DONE      ; CY = 0 → DONE',
            '        MOV A, B      ; A ← B',
            'DONE:   STA 0032H     ; [0032H] ← A',
            '        HLT',
            '        ORG 0030H',
            '        DB 09H, 0EH'] }
    ].map(e => ({ t: e.t, src: e.src.join('\n') }));
    function cpuReset(c) {
        c.mem = c.prog.mem.slice(); c.r = [0, 0, 0, 0, 0, 0, 0, 0]; c.f = { S: 0, Z: 0, P: 0, CY: 0 };
        c.pc = 0; c.ir = null; c.halted = false; c.err = ''; c.steps = 0; c.last = null; c.lastPc = -1;
        c.chg = new Set(); c.fchg = new Set(); c.mchg = new Set(); c.seen = new Set();
    }
    function cpuLoad(c, src) {
        const p = assemble(src);
        if (p.errs.length) return p.errs;
        if (!p.list.some(L => !L.db)) return [T('لا توجد تعليمات في البرنامج', 'The program has no instructions')];
        c.src = src; c.prog = p; cpuReset(c);
        return null;
    }
    function cpuNew(k) { const c = { ex: k, running: 0, speed: 1 }; cpuLoad(c, EXAMPLES[k].src); return c; }
    function disasm(c, d, n, ad) {
        const lab = () => { for (const k in c.prog.labels) if (c.prog.labels[k] === ad) return k; return h4(ad); };
        switch (d.k) {
            case '': return d.m;
            case 'rr': return `MOV ${RN[d.d]}, ${RN[d.s]}`;
            case 'rn': return `MVI ${RN[d.d]}, ${h2(n)}`;
            case 'd': return `${d.m} ${RN[d.d]}`;
            case 'r': return `${d.m} ${RN[d.s]}`;
            case 'n': return `${d.m} ${h2(n)}`;
            default: return `${d.m} ${d.m[0] === 'J' ? lab() : h4(ad)}`;
        }
    }
    // تنفيذ تعليمة واحدة: جلب ← فك التشفير ← تنفيذ
    function cpuStep(c) {
        if (c.halted) return;
        c.chg = new Set(); c.fchg = new Set(); c.mchg = new Set();
        const pc = c.pc, fail = m => { c.err = m; c.halted = true; c.last = null; };
        const pastEnd = T('عداد البرنامج PC خرج عن الذاكرة. هل نسيت HLT في نهاية البرنامج؟', 'PC ran past the end of memory. Did you forget HLT at the end?');
        if (pc >= MEM) return fail(pastEnd);
        const op = c.mem[pc], d = DEC[op];
        if (!d) return fail(T(`البايت ${h2(op)} في العنوان ${h4(pc)} ليس تعليمة يعرفها المحاكي. ربما قفز البرنامج إلى منطقة البيانات.`, `Byte ${h2(op)} at ${h4(pc)} is not an instruction this simulator knows. The program may have jumped into data.`));
        const size = SIZE[d.k];
        if (pc + size > MEM) return fail(pastEnd);
        const bytes = c.mem.slice(pc, pc + size), n = bytes[1], ad = size === 3 ? bytes[1] | bytes[2] << 8 : 0;
        const R = c.r, f = c.f, A0 = R[7], F0 = { ...f }, rn = k => RN[k];
        const dis = disasm(c, d, n, ad);
        c.ir = op; c.lastPc = pc; c.pc = pc + size; c.steps++; c.chg.add('PC'); c.chg.add('IR');
        const setR = (k, v) => { if (R[k] !== v) c.chg.add(RN[k]); R[k] = v; };
        const szp = v => { f.S = v >> 7 & 1; f.Z = v ? 0 : 1; let p = 0; for (let x = v; x; x >>= 1) p ^= x & 1; f.P = p ? 0 : 1; };
        const m = ALU[d.m] || d.m;
        let ex;
        if (m === 'NOP') ex = T('لا شيء، ينتقل المعالج للتعليمة التالية فقط.', 'Nothing; the processor just moves to the next instruction.');
        else if (m === 'HLT') { c.halted = true; ex = T('توقف المعالج وانتهى البرنامج.', 'The processor halted; the program is finished.'); }
        else if (m === 'MOV') { setR(d.d, R[d.s]); ex = T(`انسخ ${rn(d.s)} إلى ${rn(d.d)}، فصار ${rn(d.d)} = ${h2(R[d.d])}`, `Copy ${rn(d.s)} into ${rn(d.d)}, so ${rn(d.d)} = ${h2(R[d.d])}`); }
        else if (m === 'MVI') { setR(d.d, n); ex = T(`ضع الرقم ${h2(n)} في السجل ${rn(d.d)}`, `Put ${h2(n)} into register ${rn(d.d)}`); }
        else if (m === 'INR' || m === 'DCR') {
            const old = R[d.d], v = (old + (m === 'INR' ? 1 : 255)) & 255;
            setR(d.d, v); szp(v);
            ex = `${rn(d.d)} = ${h2(old)} ${m === 'INR' ? '+' : '−'} 1 = ${h2(v)}` + (f.Z ? T('، والناتج صفر فصار Z = 1', '; the result is zero, so Z = 1') : '');
        } else if (m === 'LDA' || m === 'STA') {
            if (ad >= MEM) return fail(T(`العنوان ${h4(ad)} خارج ذاكرة المحاكي`, `Address ${h4(ad)} is outside the simulator memory`));
            if (m === 'LDA') { setR(7, c.mem[ad]); ex = T(`اقرأ البايت من العنوان ${h4(ad)} إلى المركّم: A = ${h2(R[7])}`, `Read the byte at ${h4(ad)} into the accumulator: A = ${h2(R[7])}`); }
            else { if (c.mem[ad] !== A0) c.mchg.add(ad); c.mem[ad] = A0; ex = T(`اكتب A = ${h2(A0)} في الذاكرة عند العنوان ${h4(ad)}`, `Write A = ${h2(A0)} to memory at ${h4(ad)}`); }
        } else if (m[0] === 'J') {
            const cond = { JMP: [true, ''], JZ: [f.Z === 1, 'Z = 1'], JNZ: [f.Z === 0, 'Z = 0'], JC: [f.CY === 1, 'CY = 1'], JNC: [f.CY === 0, 'CY = 0'] }[m];
            const tgt = dis.split(' ')[1];
            if (cond[0]) { c.pc = ad; ex = m === 'JMP' ? T(`اقفز إلى ${tgt}`, `Jump to ${tgt}`) : T(`الشرط ${cond[1]} متحقق، فاقفز إلى ${tgt}`, `${cond[1]} holds, so jump to ${tgt}`); }
            else ex = T(`الشرط ${cond[1]} غير متحقق، فلا قفز ونكمل للتعليمة التالية`, `${cond[1]} does not hold, so no jump; carry on with the next instruction`);
        } else {   // ADD SUB ANA XRA ORA CMP (والمباشرة منها)
            const v = d.k === 'n' ? n : R[d.s], src = d.k === 'n' ? h2(n) : rn(d.s);
            let res;
            if (m === 'ADD') { res = A0 + v; f.CY = res > 255 ? 1 : 0; }
            else if (m === 'SUB' || m === 'CMP') { res = A0 - v; f.CY = res < 0 ? 1 : 0; }
            else { res = m === 'ANA' ? A0 & v : m === 'ORA' ? A0 | v : A0 ^ v; f.CY = 0; }
            res &= 255; szp(res);
            if (m !== 'CMP') setR(7, res);
            if (m === 'ADD') ex = `A = A + ${src} = ${h2(A0)} + ${h2(v)} = ${h2(res)}` + (f.CY ? T(' (تجاوز 0FFH فصار CY = 1)', ' (passed 0FFH, so CY = 1)') : '');
            else if (m === 'SUB') ex = `A = A − ${src} = ${h2(A0)} − ${h2(v)} = ${h2(res)}` + (f.CY ? T(' (استلاف فصار CY = 1)', ' (borrow, so CY = 1)') : '');
            else if (m === 'CMP') ex = T(`قارن A مع ${src}: نطرح ${h2(A0)} − ${h2(v)} بدون تغيير A، فصار Z = ${f.Z} و CY = ${f.CY}`, `Compare A with ${src}: subtract ${h2(A0)} − ${h2(v)} without changing A, so Z = ${f.Z} and CY = ${f.CY}`);
            else ex = `A = ${bin(A0)} ${{ ANA: 'AND', ORA: 'OR', XRA: 'XOR' }[m]} ${bin(v)} = ${bin(res)} = ${h2(res)}`;
        }
        ['S', 'Z', 'P', 'CY'].forEach(k => { if (f[k] !== F0[k]) c.fchg.add(k); });
        c.last = { pc, bytes, dis, size, ex };
    }
    // خطوة مع حماية من الحلقات اللانهائية: المعالج بدون مداخل خارجية، فإذا رجع لنفس الحالة بالضبط فسيكرر نفسه للأبد
    function cpuTick(c) {
        if (c.halted) return;
        cpuStep(c);
        if (c.halted) return;
        const key = c.pc + '|' + c.r.join(',') + '|' + c.f.S + c.f.Z + c.f.P + c.f.CY + '|' + c.mem.join(',');
        if (c.seen.has(key)) { c.halted = true; c.err = T('دخل البرنامج في حلقة لا تنتهي: عاد إلى الحالة نفسها تمامًا (PC والسجلات والأعلام والذاكرة)، فسيكرر نفسه إلى الأبد. تأكد من شرط القفز.', 'The program is in an endless loop: it came back to exactly the same state (PC, registers, flags and memory), so it would repeat forever. Check the jump condition.'); }
        else if (c.steps >= MAX_STEPS) { c.halted = true; c.err = T(`توقف التشغيل بعد ${MAX_STEPS} خطوة، ربما البرنامج في حلقة لا تنتهي.`, `Stopped after ${MAX_STEPS} steps; the program may be stuck in an endless loop.`); }
        else c.seen.add(key);
    }
    const FLAGS = [['S', T('الإشارة', 'sign')], ['Z', T('الصفر', 'zero')], ['P', T('التكافؤ', 'parity')], ['CY', T('الحمل', 'carry')]];
    function regsHTML(c) {
        const box = (k, label, cls) => `<div class="cpu-reg${cls ? ' ' + cls : ''}${c.chg.has(RN[k]) ? ' chg' : ''}"><b>${label}</b><span class="ltr">${hx2(c.r[k])}</span><small class="ltr">${c.r[k]}</small></div>`;
        const status = c.err ? `<span class="badge danger">${T('خطأ', 'Error')}</span>` : c.halted ? `<span class="badge ok">${T('توقف (HLT)', 'Halted (HLT)')}</span>`
            : c.running ? `<span class="badge">${T('يعمل…', 'Running…')}</span>` : `<span class="badge warn">${T('جاهز', 'Ready')}</span>`;
        return `<div class="cpu-regs">${box(7, T('A · المركّم', 'A · accumulator'), 'acc')}${[0, 1, 2, 3, 4, 5].map(k => box(k, RN[k])).join('')}
            <div class="cpu-reg wide${c.chg.has('PC') ? ' chg' : ''}"><b>PC · ${T('عداد البرنامج', 'program counter')}</b><span class="ltr">${hx(c.pc, 4)}</span></div>
            <div class="cpu-reg wide${c.chg.has('IR') ? ' chg' : ''}"><b>IR · ${T('سجل التعليمة', 'instruction register')}</b><span class="ltr">${c.ir == null ? '--' : hx2(c.ir)}</span></div></div>
            <div class="cpu-flags">${FLAGS.map(([k, t]) => `<div class="cpu-flag${c.f[k] ? ' on' : ''}${c.fchg.has(k) ? ' chg' : ''}"><b>${k}</b><span>${c.f[k]}</span><small>${t}</small></div>`).join('')}</div>
            <div class="cpu-st">${status}<span class="faint">${T('الخطوات', 'Steps')}: ${c.steps}</span></div>`;
    }
    function expHTML(c) {
        if (c.err) return `<div class="lab-err">${esc(c.err)}</div>`;
        if (!c.last) return `<h4 class="lab-h">${IC.step} ${T('دورة التعليمة', 'Instruction cycle')}</h4><p class="lab-desc">${T('اضغط «خطوة» لتنفيذ أول تعليمة وترى مراحلها الثلاث: الجلب ثم فك التشفير ثم التنفيذ. أو اضغط «تشغيل» لتنفيذ البرنامج كله.', 'Press “Step” to run the first instruction and see its three stages: fetch, decode, execute. Or press “Run” to run the whole program.')}</p>`;
        const L = c.last, by = L.bytes.map(hx2).join(' ');
        return `<h4 class="lab-h">${IC.step} ${T('آخر تعليمة', 'Last instruction')} <span class="ltr">${esc(L.dis)}</span></h4><div class="cpu-exp">
            <div class="cpu-ph"><b>${T('1. الجلب', '1. Fetch')}</b><span>${T(`من العنوان ${h4(L.pc)} (قيمة PC) قُرئ <span class="ltr mono">${by}</span>`, `read <span class="ltr mono">${by}</span> from ${h4(L.pc)} (the PC)`)}</span></div>
            <div class="cpu-ph"><b>${T('2. فك التشفير', '2. Decode')}</b><span><span class="ltr mono">${esc(L.dis)}</span> · ${L.size} ${T('بايت', L.size > 1 ? 'bytes' : 'byte')}</span></div>
            <div class="cpu-ph"><b>${T('3. التنفيذ', '3. Execute')}</b><span>${esc(L.ex)}</span></div></div>`;
    }
    function listHTML(c) {
        return `<div class="cpu-list ltr">${c.prog.list.map(L => {
            const cls = L.db ? 'db' : !c.halted && L.addr === c.pc ? 'pc' : L.addr === c.lastPc ? 'last' : '';
            return `<div class="cpu-pl${cls ? ' ' + cls : ''}"><span class="ad">${hx(L.addr, 4)}</span><span class="by">${L.bytes.map(hx2).join(' ')}</span><span class="tx">${L.label ? `<i>${esc(L.label)}:</i> ` : ''}${esc(L.text)}</span></div>`;
        }).join('')}</div>`;
    }
    function memHTML(c) {
        const dc = !c.halted && c.pc < MEM ? DEC[c.mem[c.pc]] : null, cur = dc ? SIZE[dc.k] : 0;
        let h = `<div class="cpu-mem ltr"><span></span>${[0, 1, 2, 3, 4, 5, 6, 7].map(k => `<span class="cpu-mh">+${k}</span>`).join('')}`;
        for (let row = 0; row < MEM; row += 8) {
            h += `<span class="cpu-mh">${hx(row, 4)}</span>`;
            for (let a = row; a < row + 8; a++) {
                const kd = c.prog.kind[a] || (a >= DATA ? 'data' : '');
                h += `<button class="cpu-mc${kd ? ' ' + kd : ''}${a >= c.pc && a < c.pc + cur ? ' pc' : ''}${c.mchg.has(a) ? ' chg' : ''}" data-a="${a}" aria-label="${hx(a, 4)}H">${hx2(c.mem[a])}</button>`;
            }
        }
        return h + `</div><div class="lab-legend"><span class="lg"><i class="code"></i>${T('تعليمات', 'code')}</span><span class="lg"><i class="data"></i>${T('بيانات', 'data')}</span><span class="lg"><i class="pc"></i>${T('التعليمة التالية', 'next instruction')}</span></div>
            <p class="faint lab-hint">${T('اضغط أي خانة لتغيير قيمتها.', 'Tap any cell to change its value.')}</p>`;
    }
    const REF = [
        ['MVI r, n', T('ضع الرقم n في السجل r', 'Put the number n into register r')],
        ['MOV r1, r2', T('انسخ محتوى r2 إلى r1', 'Copy r2 into r1')],
        ['LDA addr', T('حمّل A من الذاكرة', 'Load A from memory')],
        ['STA addr', T('خزّن A في الذاكرة', 'Store A into memory')],
        ['ADD r · ADI n', 'A ← A + r'],
        ['SUB r · SUI n', 'A ← A − r'],
        ['INR r · DCR r', T('زيادة أو نقصان السجل بمقدار 1', 'Add or subtract 1')],
        ['ANA · ORA · XRA', T('AND و OR و XOR مع A (ومعها ANI و ORI و XRI)', 'AND, OR, XOR with A (also ANI, ORI, XRI)')],
        ['CMP r · CPI n', T('قارن مع A: يطرح بدون أن يغيّر A، ويغيّر الأعلام فقط', 'Compare with A: subtracts without changing A, sets the flags only')],
        ['JMP addr', T('اقفز دائمًا', 'Always jump')],
        ['JZ · JNZ', T('اقفز إذا Z = 1 أو إذا Z = 0', 'Jump if Z = 1 / if Z = 0')],
        ['JC · JNC', T('اقفز إذا CY = 1 أو إذا CY = 0', 'Jump if CY = 1 / if CY = 0')],
        ['HLT', T('أوقف المعالج', 'Halt the processor')],
        ['ORG addr · DB n', T('ضع بيانات في عنوان معيّن من الذاكرة', 'Place data at a memory address')]
    ];
    function cpuPage(view) {
        const c = S.cpu || (S.cpu = cpuNew(0));
        if (c.running) { clearInterval(c.running); c.running = 0; }
        view.innerHTML = `
            <div class="chips lab-pick">${EXAMPLES.map((e, k) => `<button data-ex="${k}"${c.ex === k ? ' class="on"' : ''}>${e.t}</button>`).join('')}</div>
            <div class="card lab-bench cpu-box" data-regs></div>
            <div class="cpu-ctl">
                <button class="btn" data-act="step">${IC.step} ${T('خطوة', 'Step')}</button>
                <button class="btn" data-act="run"></button>
                <button class="btn ghost" data-act="reset">${IC.reset} ${T('إعادة', 'Reset')}</button>
            </div>
            ${segBtns('mini cpu-speed', [[0, T('بطيء', 'Slow')], [1, T('عادي', 'Normal')], [2, T('سريع', 'Fast')]], c.speed)}
            <div class="card" data-exp></div>
            <div class="lab-2col">
                <div class="card"><h4 class="lab-h">${I('file')} ${T('البرنامج في الذاكرة', 'Program in memory')}</h4><div data-list></div></div>
                <div class="card"><h4 class="lab-h">${I('db')} ${T('الذاكرة', 'Memory')} <span class="faint ltr">0000H – 003FH</span></h4><div data-mem></div></div>
            </div>
            <div class="card" data-side>
                <h4 class="lab-h">${I('pen')} ${T('محرر البرنامج', 'Program editor')}</h4>
                <textarea class="cpu-src" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" dir="ltr" rows="11" aria-label="${T('محرر البرنامج', 'Program editor')}"></textarea>
                <div data-err></div>
                <div class="btns" style="margin-top:10px"><button class="btn sm" data-act="load">${T('جمّع وحمّل البرنامج', 'Assemble and load')}</button></div>
            </div>
            <details class="card lab-ref"><summary>${T('التعليمات المتاحة', 'Available instructions')}</summary>
                <table class="lab-tbl">${REF.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</table>
                <p class="faint">${T('السجلات: A B C D E H L. الرقم الست عشري ينتهي بـ H ويبدأ برقم (مثل 0FH)، والتسمية تنتهي بنقطتين (<span class="ltr">LOOP:</span>)، والتعليق يبدأ بفاصلة منقوطة. الذاكرة هنا 64 بايت فقط.', 'Registers: A B C D E H L. Hex numbers end with H and start with a digit (e.g. 0FH), labels end with a colon (LOOP:), comments start with a semicolon. Memory here is just 64 bytes.')}</p>
            </details>
            ${idea(T('المعالج ينفّذ البرنامج تعليمة بعد أخرى، وكل تعليمة تمر بثلاث مراحل: يجلبها من الذاكرة من العنوان الموجود في عداد البرنامج PC، ثم يفك تشفيرها ليعرف المطلوب، ثم ينفّذها فتتغير السجلات أو الذاكرة أو الأعلام. لاحظ أن التعليمات والبيانات كلها بايتات في الذاكرة نفسها.',
                'The processor runs a program one instruction at a time, and each instruction goes through three stages: it is fetched from memory at the address held in the program counter PC, decoded to work out what it means, then executed, changing registers, memory or flags. Notice that instructions and data are all bytes in the same memory.'))}`;
        cols(view, 1);
        const $ = sel => view.querySelector(sel);
        const regs = $('[data-regs]'), exp = $('[data-exp]'), list = $('[data-list]'), mem = $('[data-mem]'), src = $('.cpu-src'), errb = $('[data-err]'), runBtn = $('[data-act="run"]');
        src.value = c.src;
        const draw = () => {
            regs.innerHTML = regsHTML(c); exp.innerHTML = expHTML(c); list.innerHTML = listHTML(c); mem.innerHTML = memHTML(c);
            runBtn.innerHTML = c.running ? `${IC.pause} ${T('إيقاف', 'Pause')}` : `${IC.play} ${T('تشغيل', 'Run')}`;
        };
        const stop = () => { if (c.running) { clearInterval(c.running); c.running = 0; } };
        const step = () => {
            cpuTick(c);
            if (c.halted) stop();
            draw();
        };
        const start = () => { stop(); c.running = every([700, 250, 40][c.speed], regs, step); };
        $('.cpu-ctl').addEventListener('click', e => {
            const b = e.target.closest('[data-act]');
            if (!b) return;
            const a = b.getAttribute('data-act');
            if (a === 'step') { stop(); if (c.halted) toast(T('انتهى البرنامج. اضغط «إعادة» حتى يبدأ من جديد.', 'The program has finished. Press “Reset” to start again.')); else step(); }
            else if (a === 'run') { if (c.running) stop(); else { if (c.halted) cpuReset(c); start(); } draw(); }
            else { stop(); cpuReset(c); draw(); }
        });
        bindSeg($('.cpu-speed'), v => { c.speed = +v; if (c.running) start(); });
        const pickEx = k => { view.querySelectorAll('.lab-pick button').forEach(x => x.classList.toggle('on', +x.getAttribute('data-ex') === k)); };
        $('.lab-pick').addEventListener('click', e => {
            const b = e.target.closest('button[data-ex]');
            if (!b) return;
            const k = +b.getAttribute('data-ex');
            stop(); cpuLoad(c, EXAMPLES[k].src); c.ex = k; src.value = c.src; errb.innerHTML = ''; pickEx(k); draw();
        });
        view.querySelector('[data-act="load"]').addEventListener('click', () => {
            stop();
            const errs = cpuLoad(c, src.value);
            if (errs) { errb.innerHTML = `<div class="lab-err">${errs.map(x => `<div>${esc(x)}</div>`).join('')}</div>`; return; }
            c.ex = EXAMPLES.findIndex(x => x.src === c.src); pickEx(c.ex);
            errb.innerHTML = `<p class="lab-ok">${T('تم التجميع والتحميل في الذاكرة. اضغط «خطوة» أو «تشغيل».', 'Assembled and loaded into memory. Press “Step” or “Run”.')}</p>`;
            draw();
        });
        mem.addEventListener('click', e => {
            const b = e.target.closest('[data-a]');
            if (!b || c.running) return;
            const a = +b.getAttribute('data-a');
            const v = window.prompt(T(`القيمة الجديدة للعنوان ${h4(a)} (رقم ست عشري من 00 إلى FF):`, `New value for ${h4(a)} (hex 00 to FF):`), hx2(c.mem[a]));
            if (v == null) return;
            const t = v.trim().replace(/h$/i, '').replace(/^0x/i, '');
            if (!/^0?[0-9a-f]{1,2}$/i.test(t)) { toast(T('اكتب رقمًا ست عشريًا من 00 إلى FF', 'Type a hex number from 00 to FF')); return; }
            c.mem[a] = c.prog.mem[a] = parseInt(t, 16);   // يبقى بعد «إعادة» أيضًا
            c.mchg = new Set([a]); c.seen = new Set();
            draw();
        });
        draw();
    }

    // ===================================================================== العملي: مبادئ الهندسة الكهربائية
    // التجربة الأولى في ورقة المختبر: استخدام الأفوميتر لقياس الجهد والتيار والمقاومة، ومعرفة قيمة المقاومة من ألوانها.
    // منضدة افتراضية: مصدر جهد مستمر، ولوحة توصيل بمقاومات تتبدل من «علبة المقاومات»، وأفوميتر رقمي (3½ خانة) بمفتاح دوّار ومجسّين.
    // - المقاومة الحقيقية تختلف قليلًا عن المكتوب عليها (ضمن سماحيتها)، والأوميتر يقرأ الحقيقية.
    // - الأميتر مقاومته صغيرة جدًا: إذا وُصل على التوازي صار قصرًا وانقطع فيوزه. والأوميتر يحتاج المصدر مطفأً.
    // - المصدر يحدّ التيار عند 1 A (CC). الدائرة خطية بمصدر واحد، فعند التحديد تنخفض كل الجهود بالنسبة نفسها.
    const BC = COLORS.concat([GOLD, SILVER]);   // ألوان الحلقات: 0–9 ثم 10 ذهبي و11 فضي
    const TOL = { 1: 1, 2: 2, 5: 0.5, 6: 0.25, 7: 0.1, 8: 0.05, 10: 5, 11: 10, '-1': 20 };   // لون حلقة السماحية ← النسبة (‎-1: بدون حلقة)
    const TOL_ORDER = [10, 11, 1, 2, 5, 6, 7, 8, -1];
    const multExp = k => (k === 10 ? -1 : k === 11 ? -2 : k);
    const expColor = m => (m === -1 ? 10 : m === -2 ? 11 : m);
    const bandName = k => (k < 0 ? T('بدون حلقة', 'no band') : T(BC[k][1], BC[k][2]));
    const fmtR = v => (v < 1 ? sig(v) + ' Ω' : fmt(v, 'Ω'));
    const tolTxt = t => '±' + t + '%';
    const multTxt = m => '×' + (m < 0 ? (m === -1 ? '0.1' : '0.01') : ['1', '10', '100', '1k', '10k', '100k', '1M', '10M', '100M', '1G'][m]);
    const plain = v => String(+v.toPrecision(12));
    // الألوان [أرقام…، مضاعف، سماحية] ← القيمة والسماحية
    function rSpec(c) {
        const n = c.length, ds = c.slice(0, n - 2), m = multExp(c[n - 2]);
        return { v: +(+ds.join('') * Math.pow(10, m)).toPrecision(12), tol: TOL[c[n - 1]], n, ds, m };
    }
    // القيمة ← ألوان n حلقات (t لون السماحية). null إذا ما تنكتب بالألوان
    function toBands(v, n, t) {
        const dc = n - 2;
        if (!(v > 0) || !isFinite(v)) return null;
        let m = Math.floor(Math.log10(v) + 1e-9) - (dc - 1), s = Math.round(v / Math.pow(10, m));
        if (s >= Math.pow(10, dc)) { s = Math.round(s / 10); m++; }
        if (m < -2 || m > 9) return null;
        return String(s).padStart(dc, '0').split('').map(Number).concat([expColor(m), t]);
    }
    // علبة المقاومات: مقاومة الشكل 3 والمقاومات (أ–د) من سؤال المناقشة الرابع، وتنضاف لها اللي يصنعها الطالب
    const EE_KIT = [
        { id: 'f3', c: [1, 0, 2, 10], tag: T('الشكل 3', 'Fig. 3') },
        { id: 'qa', c: [2, 2, 0, 0, 1], tag: T('(أ)', '(a)') },
        { id: 'qb', c: [1, 0, 1, 10], tag: T('(ب)', '(b)') },
        { id: 'qc', c: [6, 2, 0, 0, 1], tag: T('(ج)', '(c)') },
        { id: 'qd', c: [2, 7, 1, 10], tag: T('(د)', '(d)') },
        { id: 'k47', c: [4, 7, 2, 10], tag: '' },
        { id: 'k10', c: [1, 0, 3, 10], tag: '' }
    ];
    // المقاومات اللي يصنعها الطالب (حدها 8) تنحفظ بجهازه وتتشارك بين المنضدة ومختبر الدوائر
    const KIT_KEY = 'lab:kit:v1', KIT_MAX = 8;
    const lsGet = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
    const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* التخزين ممتلئ أو ممنوع */ } };
    function eeKit() {
        if (S.ee.kit) return S.ee.kit;
        const kit = S.ee.kit = EE_KIT.map(k => Object.assign({}, k)), saved = lsGet(KIT_KEY);
        (Array.isArray(saved) ? saved : []).slice(-KIT_MAX).forEach(u => {
            if (!u || !/^u\d{1,6}$/.test(u.id) || !ckBandsOk(u.c) || kit.some(k => k.id === u.id || k.c.join() === u.c.join())) return;
            kit.push({ id: u.id, c: u.c.slice(), tag: T('صنعتها', 'yours') });
            S.ee.nk = Math.max(S.ee.nk || 0, +u.id.slice(1));
        });
        return kit;
    }
    const kitSave = () => lsSet(KIT_KEY, eeKit().filter(k => k.id[0] === 'u').map(k => ({ id: k.id, c: k.c })));
    // ← {kd، same}: المقاومة نفسها إذا موجودة بالعلبة، وإلا تنضاف (وتطلع أقدم وحدة صنعها إذا صارن أكثر من 8)
    function kitAdd(c) {
        const kit = eeKit(), same = kit.find(k => k.c.join() === c.join());
        if (same) return { kd: same, same: true };
        const kd = { id: 'u' + (S.ee.nk = (S.ee.nk || 0) + 1), c: c.slice(), tag: T('صنعتها', 'yours') };
        kit.push(kd);
        const mine = kit.filter(k => k.id[0] === 'u');
        if (mine.length > KIT_MAX) kit.splice(kit.indexOf(mine[0]), 1);
        kitSave();
        return { kd, same: false };
    }
    const eeKind = id => (id ? eeKit().find(k => k.id === id) || null : null);
    function hash01(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0) / 4294967296; }
    // القيمة الحقيقية لمقاومة بخانة معينة: ثابتة لكل مقاومة، وضمن 80% من سماحيتها
    const actualR = (kd, slot) => { const r = rSpec(kd.c); return r.v * (1 + r.tol / 100 * 0.8 * (2 * hash01(kd.id + '/' + kd.c.join('') + '/' + slot) - 1)); };

    // المفتاح الدوّار: الوظيفة والمدى (fs أعلى قيمة، dec خانات بعد الفارزة، k من الوحدة الأساسية إلى وحدة الشاشة)
    const EE_DIAL = [
        { id: 'off', f: 'off', lab: 'OFF', ang: 0 },
        { id: 'v200', f: 'V', fs: 200, dec: 1, u: 'V', k: 1, lab: '200', ang: 30 },
        { id: 'v20', f: 'V', fs: 20, dec: 2, u: 'V', k: 1, lab: '20', ang: 60 },
        { id: 'v2', f: 'V', fs: 2, dec: 3, u: 'V', k: 1, lab: '2', ang: 90 },
        { id: 'a200m', f: 'A', fs: 0.2, dec: 1, u: 'mA', k: 1e3, lab: '200m', ang: 120 },
        { id: 'a20m', f: 'A', fs: 0.02, dec: 2, u: 'mA', k: 1e3, lab: '20m', ang: 150 },
        { id: 'a2m', f: 'A', fs: 0.002, dec: 3, u: 'mA', k: 1e3, lab: '2m', ang: 180 },
        { id: 'r2M', f: 'R', fs: 2e6, dec: 3, u: 'MΩ', k: 1e-6, lab: '2M', ang: 210 },
        { id: 'r200k', f: 'R', fs: 2e5, dec: 1, u: 'kΩ', k: 1e-3, lab: '200k', ang: 240 },
        { id: 'r20k', f: 'R', fs: 2e4, dec: 2, u: 'kΩ', k: 1e-3, lab: '20k', ang: 270 },
        { id: 'r2k', f: 'R', fs: 2e3, dec: 3, u: 'kΩ', k: 1e-3, lab: '2k', ang: 300 },
        { id: 'r200', f: 'R', fs: 200, dec: 1, u: 'Ω', k: 1, lab: '200', ang: 330 }
    ];
    const dialAt = id => EE_DIAL.find(p => p.id === id) || EE_DIAL[0];
    const rangeName = p => fmt(p.fs, p.f === 'R' ? 'Ω' : p.f);
    const dialName = p => (p.f === 'off' ? T('إطفاء', 'Off') : `${{ V: T('الجهد', 'Voltage'), A: T('التيار', 'Current'), R: T('المقاومة', 'Resistance') }[p.f]} ${rangeName(p)}`);
    const ILIM = 1, RM = 0.1, FUSE = 0.25;   // حد تيار المصدر، مقاومة الأميتر، وتيار انقطاع الفيوز (أمبير وأوم)

    // نص الشاشة: 3½ خانة (أعلى قراءة 1999)، و OL إذا القيمة أكبر من المدى
    function lcdStr(p, x) {
        if (p.f === 'off') return '';
        if (!isFinite(x)) return 'OL';
        const y = x * p.k, n = Math.round(Math.abs(y) * Math.pow(10, p.dec));
        if (n > 1999) return 'OL';
        return (y < 0 && n ? '-' : '') + (n / Math.pow(10, p.dec)).toFixed(p.dec);
    }
    const LCD7 = { '-': 'g', O: 'abcdef', L: 'def' };
    function lcdSVG(s, x0, y0) {
        const neg = s[0] === '-' && s !== '----', body = neg ? s.slice(1) : s, cells = [];
        if (body === 'OL') cells.push({ c: ' ' }, { c: 'O' }, { c: 'L' }, { c: ' ' });
        else for (const ch of body) { if (ch === '.' && cells.length) cells[cells.length - 1].dp = true; else cells.push({ c: ch }); }
        while (cells.length < 4) cells.unshift({ c: ' ' });
        let h = `<rect class="lcd-m${neg ? ' on' : ''}" x="${x0 - 22}" y="${y0 + 20}" width="14" height="4.5" rx="1"/>`;
        cells.slice(-4).forEach((q, i) => {
            const x = x0 + i * 30, segs = /\d/.test(q.c) ? SEG7[+q.c] : LCD7[q.c] || '';
            h += digitSVG(x, y0, 24, 44, 5, segs) + `<circle class="lcd-dp${q.dp ? ' on' : ''}" cx="${x + 27}" cy="${y0 + 42}" r="2.4"/>`;
        });
        return h;
    }

    // ----- حل الدائرة -----
    // نقاط القياس بكل وضع: [x، y، إزاحة اسم النقطة dx، dy]
    const EE_PTS = {
        one: { A: [124, 60, 0, 24], B: [168, 60, 0, 24], C: [318, 60, 13, 4] },
        series: { A: [124, 60, 0, 24], B: [168, 60, 0, 24], C: [318, 60, 13, 4], D: [318, 196, 13, 4], E: [168, 196, 0, 24] },
        par: { A: [124, 60, 0, 24], B: [176, 60, -9, 22], C: [304, 60, 13, 4] }
    };
    const EE_LEAN = { A: -30, B: 30, C: 30, D: 30, E: -30 };   // ميلان المجس على كل نقطة (درجات) حتى ما يغطي اسم الوصلة أو المقاومة
    // خانات المقاومات: [x، y، عمودية، العقدة الأولى، الثانية، مسار التيار من الأولى إلى الثانية]
    const EE_SLOTS = {
        one: [[243, 60, 0, 'B', 'C', [[168, 60], [318, 60]]]],
        series: [[243, 60, 0, 'B', 'C', [[168, 60], [318, 60]]], [318, 128, 1, 'C', 'D', [[318, 60], [318, 196]]], [243, 196, 0, 'D', 'E', [[318, 196], [168, 196]]]],
        par: [60, 112, 164].map(y => [240, y, 0, 'B', 'C', [[176, y], [304, y]]])
    };
    // عناصر الدائرة: [عقدة، عقدة، مقاومة (0 = سلك)، الاسم]. P و N طرفا المصدر الموجب والسالب
    function eeNet(st) {
        const el = [['P', 'A', 0]], m = st.mode;
        if (st.jumper) el.push(['A', 'B', 0]);
        EE_SLOTS[m].forEach(([, , , a, b], k) => {
            const kd = eeKind(st.slots[k]);
            if (kd) el.push([a, b, actualR(kd, k), 'R' + (k + 1)]);
            else if (m === 'series') el.push([a, b, 0]);   // الخانة الفارغة بالتوالي تنوصل بسلك
        });
        el.push([m === 'series' ? 'E' : 'C', 'N', 0]);
        return el;
    }
    function uf() {
        const p = {}, f = x => { while (p[x] != null) x = p[x]; return x; };
        return { f, u: (a, b) => { a = f(a); b = f(b); if (a !== b) p[a] = b; } };
    }
    function gauss(M, b) {
        const n = b.length;
        for (let i = 0; i < n; i++) {
            let q = i;
            for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[q][i])) q = r;
            [M[i], M[q]] = [M[q], M[i]]; [b[i], b[q]] = [b[q], b[i]];
            if (Math.abs(M[i][i]) < 1e-18) return null;
            for (let r = i + 1; r < n; r++) {
                const f = M[r][i] / M[i][i];
                if (f) { for (let c = i; c < n; c++) M[r][c] -= f * M[i][c]; b[r] -= f * b[i]; }
            }
        }
        const x = new Array(n);
        for (let i = n - 1; i >= 0; i--) { let s = b[i]; for (let c = i + 1; c < n; c++) s -= M[i][c] * x[c]; x[i] = s / M[i][i]; }
        return x;
    }
    // العقد اللي توصلها من starts عبر المقاومات
    function reach(R, starts) {
        const adj = {};
        R.forEach(([a, b]) => { (adj[a] = adj[a] || []).push(b); (adj[b] = adj[b] || []).push(a); });
        const seen = new Set(starts), q = starts.slice();
        while (q.length) (adj[q.pop()] || []).forEach(y => { if (!seen.has(y)) { seen.add(y); q.push(y); } });
        return seen;
    }
    // جهود العقد والمصدر بجهد V (null: مطفأ). at(عقدة) ← الجهد، و NaN للعقدة المعزولة
    function eeSolve(el, V) {
        const U = uf(), v = {};
        el.forEach(e => { if (!e[2]) U.u(e[0], e[1]); });
        const gP = U.f('P'), gN = U.f('N');
        const R = el.filter(e => e[2] > 0).map(e => [U.f(e[0]), U.f(e[1]), 1 / e[2]]).filter(e => e[0] !== e[1]);
        const out = { I: 0, cc: false, vout: V || 0, at: n => { const g = U.f(n); return g in v ? v[g] : NaN; } };
        const live = reach(R, [gP, gN]);
        if (V == null || gP === gN) {   // مطفأ، أو قصر بالأسلاك على المصدر (يحدّ التيار وينزل جهده للصفر)
            live.forEach(x => { v[x] = 0; });
            if (V != null) { out.I = ILIM; out.cc = true; out.vout = 0; }
            return out;
        }
        const unk = [...live].filter(x => x !== gP && x !== gN), idx = {};
        unk.forEach((x, i) => { idx[x] = i; });
        const M = unk.map(() => unk.map(() => 0)), b = unk.map(() => 0);
        R.forEach(([a, c, g]) => [[a, c], [c, a]].forEach(([x, y]) => {
            if (!(x in idx)) return;
            M[idx[x]][idx[x]] += g;
            if (y in idx) M[idx[x]][idx[y]] -= g; else if (y === gP) b[idx[x]] += g * V;
        }));
        const sol = unk.length ? gauss(M, b) || unk.map(() => 0) : [];
        v[gP] = V; v[gN] = 0;
        unk.forEach((x, i) => { v[x] = sol[i]; });
        let I = 0;
        R.forEach(([a, c, g]) => { if (a === gP) I += g * (V - v[c]); else if (c === gP) I += g * (V - v[a]); });
        out.I = I;
        if (I > ILIM) { const k = ILIM / I; Object.keys(v).forEach(x => { v[x] *= k; }); out.I = ILIM; out.cc = true; out.vout = V * k; }
        return out;
    }
    // المقاومة المكافئة بين a و b. short: المصدر شغّال فطرفاه كأنهما سلك، وإلا فهو مفتوح
    function eeReq(el, a, b, short) {
        const U = uf();
        el.forEach(e => { if (!e[2]) U.u(e[0], e[1]); });
        if (short) U.u('P', 'N');
        const A = U.f(a), B = U.f(b);
        if (A === B) return 0;
        const R = el.filter(e => e[2] > 0).map(e => [U.f(e[0]), U.f(e[1]), 1 / e[2]]).filter(e => e[0] !== e[1]);
        const live = reach(R, [A]);
        if (!live.has(B)) return Infinity;
        const unk = [...live].filter(x => x !== B), idx = {};
        unk.forEach((x, i) => { idx[x] = i; });
        const M = unk.map(() => unk.map(() => 0)), rhs = unk.map(x => (x === A ? 1 : 0));
        R.forEach(([p, q, g]) => [[p, q], [q, p]].forEach(([x, y]) => {
            if (!(x in idx)) return;
            M[idx[x]][idx[x]] += g;
            if (y in idx) M[idx[x]][idx[y]] -= g;
        }));
        const sol = gauss(M, rhs);
        return sol ? sol[idx[A]] : Infinity;
    }
    // ماذا بين المجسّين: مقاومات مباشرة، المصدر، فتحة الوصلة J
    function eeCtx(st, el) {
        if (!(st.red && st.blk)) return { none: true, across: [] };
        const U = uf();
        el.forEach(e => { if (!e[2]) U.u(e[0], e[1]); });
        const r = U.f(st.red), b = U.f(st.blk), pair = (x, y) => { x = U.f(x); y = U.f(y); return (x === r && y === b) || (x === b && y === r); };
        return {
            same: r === b, ab: [st.red, st.blk].sort().join('') === 'AB',
            across: el.filter(e => e[2] > 0 && pair(e[0], e[1])).map(e => e[3]),
            supply: pair('P', 'N'), gap: !st.jumper && pair('A', 'B')
        };
    }
    // قراءة الجهاز الآن
    function eeMeasure(st) {
        const p = dialAt(st.dial), el = eeNet(st), V = st.on ? st.vs : null, both = !!(st.red && st.blk);
        const mIn = p.f === 'A' && both && st.fuse;   // الأميتر جزء من الدائرة
        const sol = eeSolve(mIn ? el.concat([[st.red, st.blk, RM, 'M']]) : el, V);
        const vr = both ? sol.at(st.red) : NaN, vb = both ? sol.at(st.blk) : NaN;
        const dv = isNaN(vr) || isNaN(vb) ? 0 : vr - vb;
        const m = { p, el, sol, x: 0, live: false, open: false, blow: false, ctx: eeCtx(st, el) };
        if (p.f === 'V') m.x = dv;
        else if (p.f === 'A') { m.x = mIn ? dv / RM : 0; m.blow = Math.abs(m.x) > FUSE; }
        else if (p.f === 'R') {
            if (!both) { m.x = Infinity; m.open = true; }
            else if (st.on && Math.abs(dv) > 1e-6) m.live = true;
            else { m.x = eeReq(el, st.red, st.blk, st.on); m.open = !isFinite(m.x); }
        }
        m.lcd = p.f === 'off' ? '' : m.live ? '----' : lcdStr(p, m.x);
        m.ol = m.lcd === 'OL';
        return m;
    }
    // أصغر مدى يعرض القيمة بدون OL
    function eeBest(p, x) {
        if (p.f === 'off' || !isFinite(x) || Math.abs(x) < 1e-12) return null;
        return EE_DIAL.filter(q => q.f === p.f && lcdStr(q, x) !== 'OL').sort((a, b) => a.fs - b.fs)[0] || null;
    }
    const eeBestNow = m => { const b = eeBest(m.p, m.x); return !m.ol && !!b && b.id === m.p.id; };   // القراءة على أنسب مدى
    const eeCfg = st => `${st.mode}|${st.slots.slice(0, st.mode === 'one' ? 1 : 3).join(',')}|${st.vs}`;
    // المقاومات اللي قدرتها أكبر من ربع واط (تسخن): [[الاسم، القدرة]]
    function eeHot(st, m) {
        const va = n => { const x = m.sol.at(n); return isNaN(x) ? 0 : x; }, hot = [];
        if (st.on) EE_SLOTS[st.mode].forEach(([, , , a, b], k) => {
            const kd = eeKind(st.slots[k]);
            if (!kd) return;
            const v = va(a) - va(b), P = v * v / actualR(kd, k);
            if (P > 0.25) hot.push(['R' + (k + 1), P]);
        });
        return hot;
    }

    // ----- الرسم -----
    // مقاومة بألوانها [أرقام، مضاعف، سماحية]: البيج للأربع حلقات والأزرق (غشاء معدني) للخمس
    function resC(cx, cy, c, ang, o) {
        o = o || {};
        const L = o.len || 56, H = o.h || 16, five = c.length === 5, bw = +(L * 0.09).toFixed(1);
        const pos = five ? [-0.31, -0.19, -0.07, 0.05, 0.31] : [-0.28, -0.14, 0, 0.29];
        let s = `<g class="res${five ? ' mf' : ''}${o.hot ? ' hot' : ''}" transform="translate(${cx} ${cy})${ang ? ` rotate(${ang})` : ''}"><rect class="res-body" x="${-L / 2}" y="${-H / 2}" width="${L}" height="${H}" rx="${(H * 0.38).toFixed(1)}"/>`;
        c.forEach((k, j) => { if (k >= 0) s += `<rect x="${(pos[j] * L - bw / 2).toFixed(1)}" y="${-H / 2 + 0.6}" width="${bw}" height="${H - 1.2}" fill="${BC[k][0]}"/>`; });
        return s + '</g>';
    }
    function eeBoardSVG(st, m) {
        const P = EE_PTS[st.mode], on = st.on, I = m.sol.I, bx = P.B[0], jx = (124 + bx) / 2;
        const va = n => { const x = m.sol.at(n); return isNaN(x) ? 0 : x; };
        let w = 'M92 60H124', fl = on ? flowP('ee-pa', [[92, 60], [124, 60]], I) : '', parts = '';
        if (st.mode === 'one') { w += 'M168 60H215M271 60H318V196H92'; if (on) fl += flowP('ee-rt', [[318, 60], [318, 196], [92, 196]], I); }
        else if (st.mode === 'series') { w += 'M168 60H215M271 60H318V100M318 156V196H271M215 196H92'; if (on) fl += flowP('ee-rt', [[168, 196], [92, 196]], I); }
        else { w += 'M176 60V164M304 60V196H92'; if (on) fl += flowP('ee-rt', [[304, 164], [304, 196], [92, 196]], I); }
        if (on && st.jumper) fl += flow('ee-j', `M124 60Q${jx} 30 ${bx} 60`, I);
        EE_SLOTS[st.mode].forEach(([cx, cy, vert, a, b, pts], k) => {
            const kd = eeKind(st.slots[k]), sel = st.mode !== 'one' && st.sel === k, name = 'R' + (k + 1);
            const lx = vert ? cx - 14 : cx, an = vert ? 'end' : 'middle', rot = vert ? ` transform="rotate(90 ${cx} ${cy})"` : '';
            let g = '';
            if (kd) {
                const R = actualR(kd, k), i = (va(a) - va(b)) / R;
                if (st.mode === 'par') w += `M176 ${cy}H212M268 ${cy}H304`;
                if (on) fl += flowP('ee-r' + k, pts, i);
                g += resC(cx, cy, kd.c, vert ? 90 : 0, { hot: i * i * R > 0.25 }) + txt(lx, vert ? cy + 12 : cy + 25, fmtR(rSpec(kd.c).v), 'lb sm', an);
            } else {
                if (st.mode === 'series') { w += vert ? `M${cx} ${cy - 28}V${cy + 28}` : `M${cx - 28} ${cy}H${cx + 28}`; if (on) fl += flowP('ee-r' + k, pts, I); }
                g += `<rect class="ee-ghost" x="${cx - 28}" y="${cy - 8}" width="56" height="16" rx="6"${rot}/>` + txt(lx, vert ? cy + 12 : cy + 25, T('فارغة', 'empty'), 'lb sm', an);
            }
            parts += `<g class="ee-slot" data-slot="${k}" role="button" tabindex="0" aria-pressed="${sel}" aria-label="${name}: ${esc(kd ? fmtR(rSpec(kd.c).v) : T('فارغة', 'empty'))}">` +
                `<rect class="hit" x="${cx - 32}" y="${cy - 17}" width="64" height="34" rx="8"${rot}/>` +
                (sel ? `<rect class="ee-selbox" x="${cx - 33}" y="${cy - 13}" width="66" height="26" rx="9"${rot}/>` : '') +
                g + txt(lx, vert ? cy - 3 : cy - 14, name, 'lb', an) + '</g>';
        });
        // الوصلة J بين A و B: تنشال حتى يتوصل الأميتر مكانها على التوالي
        parts += `<g class="ee-jmp${st.jumper ? ' on' : ''}" data-act="jmp" role="switch" tabindex="0" aria-checked="${st.jumper}" aria-label="${T('الوصلة J', 'Link J')}">` +
            `<rect class="hit" x="116" y="24" width="${bx - 108}" height="30" rx="8"/><path class="jw" d="M124 60Q${jx} 30 ${bx} 60"/>${txt(jx, 36, 'J', 'lb')}</g>`;
        // مصدر الجهد المستمر
        const vshow = on ? m.sol.vout : st.vs;
        parts += '<rect class="ps-box" x="8" y="24" width="84" height="196" rx="10"/>' + txt(50, 40, 'DC POWER', 'ps-t') +
            '<rect class="ps-lcd" x="14" y="47" width="58" height="30" rx="5"/>' + txt(43, 67, vshow.toFixed(1) + ' V', 'ps-v' + (on ? '' : ' dim')) +
            `<circle class="ps-led${on && !m.sol.cc ? ' on' : ''}" cx="25" cy="92" r="4"/>` + txt(33, 95.5, 'CV', 'ps-l', 'start') +
            `<circle class="ps-led cc${on && m.sol.cc ? ' on' : ''}" cx="57" cy="92" r="4"/>` + txt(65, 95.5, 'CC', 'ps-l', 'start') +
            `<g class="ps-btn${on ? ' on' : ''}" data-act="pwr" role="switch" tabindex="0" aria-checked="${on}" aria-label="OUTPUT"><rect class="hit" x="12" y="103" width="76" height="40" rx="10"/>` +
            `<rect class="ps-key" x="18" y="107" width="64" height="30" rx="9"/>${txt(50, 126.5, on ? 'ON' : 'OFF', 'ps-k')}</g>` + txt(50, 156, 'OUTPUT', 'ps-t') +
            '<circle class="post r" cx="92" cy="60" r="6.5"/><circle class="post b" cx="92" cy="196" r="6.5"/>' + txt(80, 65, '+', 'ps-pm') + txt(80, 201, '−', 'ps-pm');
        // نقاط القياس والمجسّان
        Object.keys(P).forEach(k => {
            const [x, y, dx, dy] = P[k];
            parts += `<g class="ee-pt${st.red === k ? ' r' : ''}${st.blk === k ? ' b' : ''}" data-pt="${k}" role="button" tabindex="0" aria-label="${T('النقطة', 'Point')} ${k}">` +
                `<circle class="hit" cx="${x}" cy="${y}" r="15"/><circle class="pt" cx="${x}" cy="${y}" r="5.5"/></g>` + txt(x + dx, y + dy, k, 'ee-pl', dx > 0 ? 'start' : dx < 0 ? 'end' : 'middle');
        });
        const probe = (k, red) => {
            const q = P[k];
            if (!q) return '';
            const a = (EE_LEAN[k] || 30) * (!red && st.red === st.blk ? -1 : 1), s = a < 0 ? -1 : 1;
            return `<g class="probe ${red ? 'r' : 'b'}" transform="translate(${q[0]} ${q[1]}) rotate(${a})"><path class="pr-lead" d="M0 -38C0 -50 ${5 * s} -56 ${12 * s} -62"/>` +
                '<rect class="pr-body" x="-4.5" y="-38" width="9" height="29" rx="4"/><path class="pr-tip" d="M-1.8 -9L0 0L1.8 -9Z"/></g>';
        };
        parts += probe(st.blk, false) + probe(st.red, true);
        return svgOpen(360, 236, T('لوحة التوصيل: مصدر جهد مستمر ومقاومات ونقاط للقياس', 'Breadboard: a DC supply, resistors and test points'), 'ee-board') + W(w) + fl + parts + '</svg>';
    }
    function eeMeterSVG(st, m) {
        const p = m.p, cx = 258, cy = 100, R = 62;
        // القراءة داخل وصف الجهاز حتى قارئ الشاشة يقراها
        let s = svgOpen(340, 196, T('جهاز الأفوميتر الرقمي', 'Digital multimeter') + (p.f !== 'off' ? `: ${m.lcd} ${p.u}` : ''), 'ee-dmm');
        s += '<rect class="dmm-body" x="2" y="2" width="336" height="192" rx="22"/><rect class="dmm-face" x="12" y="12" width="316" height="172" rx="14"/>';
        s += `<g class="lcd"><rect class="lcd-bg" x="24" y="24" width="150" height="74" rx="6"/>${lcdSVG(m.lcd, 52, 34)}` +
            (p.f === 'V' || p.f === 'A' ? txt(30, 37, 'DC', 'lcd-a', 'start') : '') +
            (p.f === 'A' && !st.fuse ? txt(30, 93, 'FUSE', 'lcd-a bad', 'start') : '') +
            (p.f !== 'off' ? txt(168, 93, p.u, 'lcd-u', 'end') : '') + '</g>';
        s += txt(99, 115, 'CTE · DMM-830', 'dmm-brand');
        [['10A', 44, ''], ['COM', 99, 'b'], ['VΩmA', 154, 'r']].forEach(([n, x, c]) => {
            s += txt(x, 134, n, 'dmm-l') + `<circle class="jack${c ? ' ' + c : ''}" cx="${x}" cy="152" r="11"/><circle class="jack-h" cx="${x}" cy="152" r="4.5"/>`;
        });
        s += '<path class="cable b" d="M99 152V188"/><path class="cable r" d="M154 152V188"/><rect class="plug b" x="93" y="143" width="12" height="17" rx="3"/><rect class="plug r" x="148" y="143" width="12" height="17" rx="3"/>';
        s += `<g class="dial" role="radiogroup" aria-label="${T('مفتاح الاختيار', 'Selector dial')}">`;
        EE_DIAL.forEach(q => {
            const a = q.ang * Math.PI / 180, x = +(cx + R * Math.sin(a)).toFixed(1), y = +(cy - R * Math.cos(a)).toFixed(1), on = q.id === p.id;
            s += `<g class="dp ${q.f}${on ? ' on' : ''}" data-dial="${q.id}" role="radio" aria-checked="${on}" tabindex="${on ? 0 : -1}" aria-label="${esc(dialName(q))}">` +
                `<circle class="hit" cx="${x}" cy="${y}" r="15"/><circle class="dp-bg" cx="${x}" cy="${y}" r="13.5"/>${txt(x, y + 3.6, q.lab, 'dp-t')}</g>`;
        });
        [['DCV', 60, 'V'], ['DCA', 150, 'A'], ['Ω', 270, 'R']].forEach(([t, ang, f]) => {
            const a = ang * Math.PI / 180;
            s += txt(+(cx + 43 * Math.sin(a)).toFixed(1), +(cy - 43 * Math.cos(a) + 3).toFixed(1), t, 'dg ' + f);
        });
        s += `<circle class="knob-ring" cx="${cx}" cy="${cy}" r="33"/><g transform="rotate(${p.ang} ${cx} ${cy})"><circle class="knob" cx="${cx}" cy="${cy}" r="27"/>` +
            `<rect class="knob-bar" x="${cx - 6}" y="${cy - 29}" width="12" height="58" rx="5"/><path class="knob-ptr" d="M${cx} ${cy - 28}l-4 8h8z"/></g></g>`;
        return s + '</svg>';
    }

    // ----- الشرح الحي: شنو يقيس الجهاز هسه، والأخطاء الشائعة -----
    function eeOhmSay(st, m) {
        const c = m.ctx, L = x => `<span class="ltr">${x}</span>`, near = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(a, b);
        const parts = c.across.map(n => { const k = +n.slice(1) - 1, kd = eeKind(st.slots[k]); return { n, R: actualR(kd, k), sp: rSpec(kd.c) }; });
        if (parts.length === 1 && near(m.x, parts[0].R)) {
            const q = parts[0], nom = L(fmtR(q.sp.v) + ' ' + tolTxt(q.sp.tol)), shown = m.ol ? NaN : parseFloat(m.lcd) / m.p.k;
            if (!(shown > 0) || !eeBestNow(m)) return T(`الأوميتر على طرفي ${L(q.n)} وحدها، والمكتوب عليها ${nom}.`, `The ohmmeter is across ${q.n} alone; it is marked ${nom}.`);
            const d = (shown - q.sp.v) / q.sp.v * 100, ok = Math.abs(d) <= q.sp.tol + 1e-9, dd = L((d > 0.05 ? '+' : d < -0.05 ? '−' : '') + Math.abs(d).toFixed(1) + '%');
            return T(`${L(q.n)} مكتوب عليها ${nom}، والأوميتر يقرأ قيمتها الحقيقية ${L(m.lcd + ' ' + m.p.u)}: الفرق ${dd}${ok ? '، وهو ضمن السماحية.' : '، وهو أكبر من السماحية!'}`,
                `${q.n} is marked ${nom}, and the ohmmeter reads its real value, ${m.lcd} ${m.p.u}: a difference of ${dd}${ok ? ', within the tolerance.' : ', beyond the tolerance!'}`);
        }
        if (parts.length > 1 && near(m.x, 1 / parts.reduce((s, q) => s + 1 / q.R, 0))) {
            const same = parts.every(q => q.sp.v === parts[0].sp.v), eq = L('R/n = ' + fmtR(parts[0].sp.v / parts.length));
            return T(`هذه المقاومة المكافئة لـ ${parts.length} مقاومات على التوازي (${L('1/R = 1/R1 + 1/R2 + …')})${same ? `، ولأنها متساوية فهي تقريبًا ${eq}` : ''}.`,
                `This is the equivalent of ${parts.length} resistors in parallel (1/R = 1/R1 + 1/R2 + …)${same ? `; they are equal, so it is about ${eq}` : ''}.`);
        }
        return T(`الأوميتر يقرأ المقاومة المكافئة بين ${L(st.red)} و ${L(st.blk)}.`, `The ohmmeter reads the equivalent resistance between ${st.red} and ${st.blk}.`);
    }
    function eeHelp(st, m) {
        const p = m.p, c = m.ctx, L = x => `<span class="ltr">${x}</span>`, names = a => a.map(L).join(T(' و', ', '));
        const say = [], warn = [], tips = [];
        if (p.f === 'off') say.push(T('الجهاز مطفأ. أدر المفتاح إلى ما تريد قياسه: V للجهد، و A للتيار، و Ω للمقاومة.', 'The meter is off. Turn the dial to what you want to measure: V for voltage, A for current, Ω for resistance.'));
        else if (c.none) say.push(T('ركّب المجسّين على نقطتين في الدائرة: اختر المجس ثم اضغط النقطة.', 'Put both probes on two points of the circuit: pick a probe, then tap the point.'));
        else if (p.f === 'V') {
            say.push(c.same ? T('المجسّان على النقطة نفسها، فالجهد بينهما صفر.', 'Both probes are on the same point, so the voltage between them is zero.')
                : c.gap ? T('الفولتميتر على طرفي الوصلة المفتوحة J: يقرأ جهد المصدر كله، لأن الدائرة مفتوحة فلا يمر تيار ولا يهبط جهد على المقاومات.', 'The voltmeter is across the open link J: it reads the whole supply voltage, because the circuit is open, no current flows and no voltage drops across the resistors.')
                    : c.across.length ? T(`الفولتميتر على التوازي مع ${names(c.across)}: يقرأ الجهد عليها${c.supply ? '، وهو هنا جهد المصدر نفسه لأنها موصولة على طرفيه مباشرة' : ''}.`,
                        `The voltmeter is in parallel with ${names(c.across)}: it reads the voltage across it${c.supply ? ', which here equals the supply voltage because it sits directly across the supply' : ''}.`)
                        : c.supply ? T('الفولتميتر على طرفي المصدر: يقرأ جهده.', 'The voltmeter is across the supply: it reads its voltage.')
                            : T(`الفولتميتر يقرأ فرق الجهد بين ${L(st.red)} و ${L(st.blk)}.`, `The voltmeter reads the potential difference between ${st.red} and ${st.blk}.`));
            if (!st.on) tips.push(T('المصدر مطفأ فلا يوجد جهد. شغّله من زر OUTPUT.', 'The supply is off, so there is no voltage. Turn it on with OUTPUT.'));
        } else if (p.f === 'A') {
            if (!st.fuse) warn.push(T('انقطع فيوز الأفوميتر: وُصل الأميتر على التوازي (ولو لحظة أثناء نقل المجسّين)، ومقاومته صغيرة جدًا فصار قصرًا ومرّ فيه تيار كبير. بدّل الفيوز، ثم صِل الأميتر على التوالي: أطفئ المصدر، وافتح الوصلة J، وضع المجسّين على طرفيها A و B، ثم شغّل المصدر.',
                'The meter’s fuse blew: the ammeter was connected in parallel (even for a moment while moving the probes), and its resistance is tiny, so it made a short circuit and a large current flowed through it. Replace the fuse, then connect the ammeter in series: turn the supply off, remove link J, put the probes on its ends A and B, then turn the supply on.'));
            else if (c.gap) say.push(T('الأميتر على التوالي مكان الوصلة J، فيمر فيه تيار الدائرة كله.', 'The ammeter is in series in place of link J, so the whole circuit current flows through it.'));
            else if (c.same) say.push(st.jumper && c.ab ? T('الوصلة J ما زالت موصولة، فالتيار يمر فيها لا في الأميتر. افتح الوصلة ليمر التيار في الأميتر.', 'Link J is still in place, so the current goes through it instead of the ammeter. Remove the link so the current flows through the ammeter.')
                : T('المجسّان على النقطة نفسها، فلا يمر تيار في الأميتر.', 'Both probes are on the same point, so no current flows through the ammeter.'));
            else if ((c.across.length || c.supply) && st.on && Math.abs(m.x) > 1e-9) warn.push(T(`الأميتر موصول على التوازي مع ${c.across.length ? names(c.across) : 'المصدر'}: مقاومته شبه صفر، فصار قصرًا عليها وتغيّرت الدائرة. الأميتر يوصل دائمًا على التوالي.`,
                `The ammeter is in parallel with ${c.across.length ? names(c.across) : 'the supply'}: its resistance is almost zero, so it shorts it out and changes the circuit. An ammeter always goes in series.`));
            else say.push(T('لقياس تيار الدائرة: أطفئ المصدر، وافتح الوصلة J، وضع الأميتر مكانها (أي على التوالي)، ثم شغّل المصدر.', 'To measure the circuit current: turn the supply off, remove link J, put the ammeter in its place (in series), then turn the supply on.'));
            if (st.fuse && !st.on) tips.push(T('المصدر مطفأ فلا يمر تيار.', 'The supply is off, so no current flows.'));
        } else if (m.live) warn.push(T('أطفئ المصدر قبل قياس المقاومة: الأوميتر يقيس بتيار من بطاريته الداخلية، والجهد الموجود في الدائرة يفسد القراءة وقد يضر الجهاز.', 'Turn the supply off before measuring resistance: the ohmmeter measures with a current from its own battery, and the voltage in the circuit spoils the reading and may damage the meter.'));
        else if (c.same) say.push(T('المجسّان متلامسان (على النقطة نفسها) فالقراءة صفر. لا تتركهما هكذا مدة طويلة، لأن تيار البطارية الداخلية يبقى يمر فتفرغ.', 'The probes are touching (on the same point), so it reads zero. Do not leave them like this for long: the internal battery keeps supplying current and runs down.'));
        else if (m.open) say.push(T('لا يوجد مسار بين النقطتين، فالأوميتر يقرأ OL (مقاومة لا نهائية).', 'There is no path between the two points, so the ohmmeter reads OL (infinite resistance).'));
        else say.push(eeOhmSay(st, m));
        if (p.f !== 'off' && !c.none && !m.live) {
            const best = eeBest(p, m.x);
            if (m.ol && isFinite(m.x)) tips.push(best ? T(`OL تعني أن القيمة أكبر من المدى ${L(rangeName(p))}. ارفع المدى إلى ${L(rangeName(best))}.`, `OL means the value is above the ${rangeName(p)} range. Move up to ${rangeName(best)}.`)
                : T('القيمة أكبر من أعلى مدى في الجهاز.', 'The value is above the meter’s highest range.'));
            else if (!m.ol && best && best.fs < p.fs) tips.push(T(`اخفض المدى إلى ${L(rangeName(best))} لتظهر أرقام عشرية أكثر وتكون القراءة أدق.`, `Lower the range to ${rangeName(best)} to see more decimals and get a more precise reading.`));
            if (!m.ol && m.x < 0 && p.f !== 'R') tips.push(p.f === 'V' ? T('القراءة سالبة لأن المجس الأحمر على الطرف الأقل جهدًا. اعكس المجسّين لتصبح موجبة.', 'The reading is negative because the red probe is on the lower-potential end. Swap the probes to make it positive.')
                : T('القراءة سالبة لأن التيار يدخل الأميتر من المجس الأسود. اعكس المجسّين.', 'The reading is negative because the current enters the ammeter through the black probe. Swap the probes.'));
        }
        eeHot(st, m).forEach(([n, P]) => warn.push(T(`${L(n)} تسخن: القدرة عليها ${L(fmt(P, 'W'))} أكبر من قدرتها المقننة ${L('¼ W')}. اخفض جهد المصدر.`,
            `${n} is overheating: it dissipates ${fmt(P, 'W')}, more than its ¼ W rating. Lower the supply voltage.`)));
        return warn.map(x => `<div class="note lab-note">${x}</div>`).join('') + say.map(x => `<p class="lab-desc">${x}</p>`).join('') + tips.map(x => `<p class="ee-tip">${I('bulb')}<span>${x}</span></p>`).join('');
    }
    function eeRes(st, m) {
        let h = `<div class="ee-now">${eeHelp(st, m)}</div>`;
        if (!st.rec.length) return h + `<p class="faint lab-hint">${T('اضغط «سجّل القراءة» بعد كل قياس ليظهر في الجدول.', 'Press “Record reading” after each measurement to add it to the table.')}</p>`;
        h += `<table class="lab-tbl ee-tbl" dir="ltr"><tr><th>#</th><th>${T('الجهاز', 'Meter')}</th><th>${T('المجسّان', 'Probes')}</th><th>${T('القراءة', 'Reading')}</th><th>${T('على', 'Across')}</th></tr>` +
            st.rec.map((r, i) => `<tr><td>${i + 1}</td><td>${r.f === 'R' ? 'Ω' : r.f}</td><td><i class="pd r"></i>${r.red} <i class="pd b"></i>${r.blk}</td>` +
                `<td>${r.lcd === '----' ? '—' : r.lcd}${r.val == null ? '' : ' ' + r.u}</td><td dir="auto">${esc(r.what)}</td></tr>`).join('') + '</table>';
        // قانون أوم من قراءتي الجهد والتيار لنفس الدائرة ونفس جهد المصدر
        const V = st.rec.slice().reverse().find(r => r.f === 'V' && r.on && r.acr.length && r.val > 0);
        const A = V && st.rec.slice().reverse().find(r => r.f === 'A' && r.on && r.gap && r.val > 0 && r.cfg === V.cfg);
        if (V && A) h += `<div class="lab-eq ltr">${V.acr.length > 1 ? 'R<sub>eq</sub>' : V.acr[0]} = V / I = ${fmt(V.val, 'V')} / ${fmt(A.val, 'A')} = <b>${fmtR(V.val / A.val)}</b></div>` +
            `<p class="faint">${T('من قراءتيك للجهد والتيار (قانون أوم). قارنها بقراءة الأوميتر للمقاومة نفسها.', 'From your voltage and current readings (Ohm’s law). Compare it with the ohmmeter reading of the same resistor.')}</p>`;
        return h + `<div class="btns ee-rbtns"><button class="btn sm ghost" data-act="clr">${T('امسح القراءات', 'Clear readings')}</button></div>`;
    }
    // خطوات ورقة التجربة اللي تنجز من المنضدة: 2 (قياس مقاومة الشكل 3 بالأوميتر) و4 (الجهد والتيار)
    function eeMark(k) {
        const dn = S.ee.done;
        if (dn[k]) return;
        dn[k] = true;
        toast(T(`أحسنت! أنجزت الخطوة ${k} من خطوات التجربة.`, `Well done! Procedure step ${k} is complete.`));
    }
    function eeCheck(st, m) {
        const c = m.ctx;
        if (m.p.f === 'R' && !m.live && !m.ol && !m.open && c.across.length === 1) {
            const k = +c.across[0].slice(1) - 1, kd = eeKind(st.slots[k]);
            if (kd && rSpec(kd.c).v === 1000 && Math.abs(m.x - actualR(kd, k)) <= 1e-9 * m.x && eeBestNow(m)) eeMark(2);
        }
        const V = st.rec.filter(r => r.f === 'V' && r.on && r.acr.length && r.val > 0), A = st.rec.filter(r => r.f === 'A' && r.on && r.gap && r.val > 0);
        if (V.some(v => A.some(a => a.cfg === v.cfg))) eeMark(4);
    }
    function eeKitHTML(st) {
        const cur = st.slots[st.sel] || '';
        const chip = (id, inner, lbl) => `<button class="ee-ki${cur === id ? ' on' : ''}" data-kit="${id}" aria-pressed="${cur === id}" aria-label="${esc(lbl)}">${inner}</button>`;
        return eeKit().map(k => {
            const r = rSpec(k.c);
            return chip(k.id, `<svg class="lsv ee-mini" viewBox="0 0 64 20" aria-hidden="true"><path class="w" d="M1 10H63"/>${resC(32, 10, k.c, 0, { len: 42, h: 13 })}</svg>` +
                `<b class="ltr">${fmtR(r.v)}</b><span class="ltr">${tolTxt(r.tol)}</span>${k.tag ? `<em>${k.tag}</em>` : ''}`, `${fmtR(r.v)} ${tolTxt(r.tol)} ${k.tag}`);
        }).join('') + chip('', `<svg class="lsv ee-mini" viewBox="0 0 64 20" aria-hidden="true"><rect class="ee-ghost" x="11" y="4" width="42" height="12" rx="5"/></svg>` +
            `<b>${T('بدون', 'None')}</b><span>${st.mode === 'series' ? T('سلك مكانها', 'a wire instead') : T('خانة فارغة', 'empty slot')}</span>`, T('بدون مقاومة', 'No resistor'));
    }

    // ----- منضدة القياس -----
    function eeBench(body) {
        const st = S.ee;
        body.innerHTML = `
            <div class="ee-top">
                <div class="card lab-bench ee-bcard">
                    <div data-board></div>
                    <div class="ee-probes">
                        <button class="ee-pr r" data-pr="red"><i></i>${T('المجس الأحمر', 'Red probe')}<b class="ltr" data-at="red"></b></button>
                        <button class="ee-pr b" data-pr="blk"><i></i>${T('المجس الأسود', 'Black probe')}<b class="ltr" data-at="blk"></b></button>
                        <button class="btn sm ghost" data-act="unplug">${T('افصلهما', 'Unplug')}</button>
                    </div>
                    <p class="faint lab-hint" data-tip></p>
                </div>
                <div class="card ee-meter">
                    <div data-meter></div>
                    ${segBtns('mini ee-fn', [['off', T('إطفاء', 'Off')], ['V', T('جهد V', 'Volts V')], ['A', T('تيار A', 'Amps A')], ['R', T('مقاومة Ω', 'Ohms Ω')]], dialAt(st.dial).f)}
                    <div class="chips ee-rng" data-rng></div>
                    <div class="btns ee-mbtns"><button class="btn sm" data-act="rec">${I('plus')} ${T('سجّل القراءة', 'Record reading')}</button>
                        <button class="btn sm danger" data-act="fuse" hidden>${T('بدّل الفيوز', 'Replace the fuse')}</button></div>
                </div>
            </div>
            <div class="lab-cols">
                <div class="lab-main">
                    <div class="card lab-ctl ee-ctl">
                        <h4 class="lab-h">${I('zap')} ${T('لوحة التوصيل', 'The board')}</h4>
                        ${segBtns('mini ee-mode', [['one', T('مقاومة واحدة', 'One resistor')], ['series', T('توالي', 'Series')], ['par', T('توازي', 'Parallel')]], st.mode)}
                        <div data-slotsel></div>
                        <h4 class="lab-h ee-kh">${T('علبة المقاومات', 'Resistor box')} <span class="faint" data-kfor></span></h4>
                        <div class="ee-kit" data-kit></div>
                        <p class="faint ee-note">${T('اضغط مقاومة في اللوحة ثم اختر من العلبة لتبديلها. وتصنع مقاومة جديدة من «ألوان المقاومة».', 'Tap a resistor on the board, then pick one from the box to swap it. Make new resistors in “Color code”.')}</p>
                        <h4 class="lab-h ee-kh">${T('مصدر الجهد المستمر', 'DC power supply')}</h4>
                        ${slider('vs', T('جهد المصدر', 'Supply voltage') + ' V', 0, 20, 0.5, st.vs)}
                        <div class="btns ee-cbtns"><button class="btn sm" data-act="pwr"></button><button class="btn sm ghost" data-act="jmp"></button></div>
                        <a class="ee-go" href="#/lab/build">${IC.build} ${T('تريد دائرة أخرى؟ ابنِها بنفسك في «مختبر الدوائر»', 'Want another circuit? Build it yourself in the circuit lab')}</a>
                    </div>
                </div>
                <div class="lab-side">
                    ${results()}
                    <div class="card lab-res" data-res></div>
                    ${idea(T('الأفوميتر (AVO) جهاز واحد يقيس الأمبير والفولت والأوم. الفولتميتر يوصل على التوازي مع العنصر، ومقاومته كبيرة جدًا فلا يسحب تيارًا يُذكر. الأميتر يوصل على التوالي، ومقاومته صغيرة جدًا، فلو وُصل على التوازي لصار قصرًا وانقطع فيوزه. والأوميتر يقيس المقاومة بتيار من بطاريته الداخلية، لذلك يجب أن يكون المصدر مطفأً. ابدأ دائمًا بأعلى مدى ثم اخفضه حتى تحصل على أدق قراءة.',
                        'A multimeter (AVO) measures amps, volts and ohms in one instrument. A voltmeter goes in parallel with the component; its resistance is very high, so it draws almost no current. An ammeter goes in series; its resistance is very low, so in parallel it would make a short circuit and blow its fuse. An ohmmeter measures resistance with a current from its own battery, so the supply must be off. Always start on the highest range, then lower it for the most precise reading.'))}
                </div>
            </div>`;
        const $ = q => body.querySelector(q);
        const board = $('[data-board]'), meter = $('[data-meter]'), res = $('[data-res]'), kit = $('[data-kit]'), rng = $('[data-rng]'), slotSel = $('[data-slotsel]');
        const tipFor = () => (!st.red && !st.blk ? T('اختر المجس ثم اضغط نقطة في الدائرة لتركّبه عليها.', 'Pick a probe, then tap a point of the circuit to clip it there.')
            : !st.red || !st.blk ? (st.next === 'red' ? T('اضغط النقطة التي تريد تركيب المجس الأحمر عليها.', 'Tap the point for the red probe.') : T('اضغط النقطة التي تريد تركيب المجس الأسود عليها.', 'Tap the point for the black probe.'))
                : T('لتحريك مجس: اختره من الزرين ثم اضغط نقطة أخرى، أو اضغط «افصلهما» وضعهما من جديد.', 'To move a probe, pick it with the buttons, then tap another point; or press “Unplug” and place both again.'));
        const upd = focus => {
            let m = eeMeasure(st);
            if (m.blow) { st.fuse = false; toast(T('انقطع فيوز الأفوميتر!', 'The meter’s fuse blew!')); m = eeMeasure(st); }
            board.innerHTML = eeBoardSVG(st, m);
            meter.innerHTML = eeMeterSVG(st, m);
            body.querySelectorAll('[data-pr]').forEach(b => { const k = b.getAttribute('data-pr'); b.classList.toggle('on', st.next === k); b.setAttribute('aria-pressed', String(st.next === k)); });
            $('[data-at="red"]').textContent = st.red || '—'; $('[data-at="blk"]').textContent = st.blk || '—';
            $('[data-tip]').textContent = tipFor();
            $('.ee-fn').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.getAttribute('data-v') === m.p.f));
            rng.hidden = m.p.f === 'off';
            rng.innerHTML = EE_DIAL.filter(q => q.f === m.p.f).sort((a, b) => a.fs - b.fs).map(q => `<button class="ltr${q.id === m.p.id ? ' on' : ''}" data-rg="${q.id}">${rangeName(q)}</button>`).join('');
            $('[data-act="fuse"]').hidden = st.fuse;
            const pw = $('.ee-cbtns [data-act="pwr"]'), jm = $('.ee-cbtns [data-act="jmp"]');
            pw.textContent = st.on ? T('أطفئ المصدر', 'Turn the supply off') : T('شغّل المصدر', 'Turn the supply on');
            pw.classList.toggle('ghost', st.on);
            jm.textContent = st.jumper ? T('افتح الوصلة J', 'Remove link J') : T('أرجع الوصلة J', 'Put link J back');
            slotSel.innerHTML = st.mode === 'one' ? '' : segBtns('mini ee-slotsel', [[0, 'R1'], [1, 'R2'], [2, 'R3']], st.sel, true);
            $('[data-kfor]').textContent = T(`(تتركّب مكان R${st.sel + 1})`, `(goes into R${st.sel + 1})`);
            kit.innerHTML = eeKitHTML(st);
            out(body, 'vs', fmt(st.vs, 'V'));
            res.innerHTML = eeRes(st, m);
            eeCheck(st, m);
            if (focus) { const n = body.querySelector(focus); if (n) n.focus(); }
            startFlow();
        };
        // اللوحة: نقطة ← تركيب المجس المختار، مقاومة ← اختيارها للتبديل، الوصلة والمصدر ← قلب حالتهما
        const act = (t, key) => {
            const pt = t.closest('[data-pt]'), sl = t.closest('[data-slot]'), a = t.closest('[data-act]');
            if (pt) {
                const k = pt.getAttribute('data-pt'), pr = st.next, o = pr === 'red' ? 'blk' : 'red';
                st[pr] = k;
                if (!st[o]) st.next = o;
                upd(key && `[data-pt="${k}"]`);
            } else if (sl) {
                if (st.mode !== 'one') st.sel = +sl.getAttribute('data-slot');
                upd(key && `[data-slot="${sl.getAttribute('data-slot')}"]`);
                if (!key) $('[data-tip]').textContent = T(`اخترت R${st.sel + 1}: اختر لها مقاومة من «علبة المقاومات».`, `R${st.sel + 1} selected: pick a resistor for it from the resistor box.`);
            } else if (a) {
                const x = a.getAttribute('data-act');
                if (x === 'pwr') st.on = !st.on; else if (x === 'jmp') st.jumper = !st.jumper;
                upd(key && `[data-board] [data-act="${x}"]`);
            }
        };
        board.addEventListener('click', e => act(e.target, false));
        board.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('[data-pt],[data-slot],[data-act]')) { e.preventDefault(); act(e.target, true); } });
        // المفتاح الدوّار: ضغط على المدى، أو الأسهم بالكيبورد
        const setDial = id => { st.dial = id; const p = dialAt(id); if (p.f !== 'off') st.rng[p.f] = id; };
        meter.addEventListener('click', e => { const d = e.target.closest('[data-dial]'); if (d) { setDial(d.getAttribute('data-dial')); upd(); } });
        meter.addEventListener('keydown', e => {
            const d = e.target.closest('[data-dial]');
            if (!d) return;
            const i = EE_DIAL.findIndex(q => q.id === st.dial), n = EE_DIAL.length;
            const j = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? (i + 1) % n : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? (i + n - 1) % n : e.key === 'Enter' || e.key === ' ' ? EE_DIAL.findIndex(q => q.id === d.getAttribute('data-dial')) : -1;
            if (j < 0) return;
            e.preventDefault();
            setDial(EE_DIAL[j].id);
            upd(`[data-dial="${st.dial}"]`);
        });
        bindSeg($('.ee-fn'), f => { setDial(f === 'off' ? 'off' : st.rng[f]); upd(); });
        rng.addEventListener('click', e => { const b = e.target.closest('[data-rg]'); if (b) { setDial(b.getAttribute('data-rg')); upd(); } });
        $('.ee-probes').addEventListener('click', e => {
            const b = e.target.closest('[data-pr]');
            if (b) { st.next = b.getAttribute('data-pr'); upd(); return; }
            if (e.target.closest('[data-act="unplug"]')) { st.red = st.blk = null; st.next = 'red'; upd(); }
        });
        $('.ee-mbtns').addEventListener('click', e => {
            const b = e.target.closest('[data-act]');
            if (!b) return;
            if (b.getAttribute('data-act') === 'fuse') {   // لتبديل الفيوز تنفصل أسلاك الجهاز عن الدائرة
                Object.assign(st, { fuse: true, red: null, blk: null, next: 'red' });
                toast(T('بدّلت الفيوز وفصلت المجسّين. صِل الأميتر على التوالي هذه المرة.', 'Fuse replaced and probes unplugged. Connect the ammeter in series this time.'));
                upd(); return;
            }
            const m = eeMeasure(st), p = m.p, c = m.ctx;
            if (p.f === 'off') { toast(T('أدر مفتاح الأفوميتر أولًا.', 'Turn the meter’s dial first.')); return; }
            if (c.none) { toast(T('ركّب المجسّين أولًا.', 'Connect both probes first.')); return; }
            st.rec.push({ f: p.f, lcd: m.lcd, u: p.u, red: st.red, blk: st.blk, val: m.live || m.ol ? null : parseFloat(m.lcd) / p.k, on: st.on, gap: !!c.gap, acr: c.across.slice(), cfg: eeCfg(st),
                what: c.gap ? T('مكان J', 'at J') : c.across.length ? c.across.join(', ') : c.supply ? T('المصدر', 'supply') : '—' });
            if (st.rec.length > 12) st.rec.shift();
            upd();
        });
        res.addEventListener('click', e => { if (e.target.closest('[data-act="clr"]')) { st.rec = []; upd(); } });
        bindSeg($('.ee-mode'), v => {
            st.mode = v;
            if (v === 'one') st.sel = 0;
            ['red', 'blk'].forEach(k => { if (st[k] && !EE_PTS[v][st[k]]) st[k] = null; });
            st.next = !st.red ? 'red' : !st.blk ? 'blk' : st.next;
            upd();
        });
        slotSel.addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (b) { st.sel = +b.getAttribute('data-v'); upd(); } });
        kit.addEventListener('click', e => { const b = e.target.closest('[data-kit]'); if (b) { st.slots[st.sel] = b.getAttribute('data-kit') || null; upd(); } });
        bindSliders(body, (k, v) => { st[k] = v; }, upd);
        $('.ee-cbtns').addEventListener('click', e => {
            const b = e.target.closest('[data-act]');
            if (!b) return;
            if (b.getAttribute('data-act') === 'pwr') st.on = !st.on; else st.jumper = !st.jumper;
            upd();
        });
        upd();
    }

    // ----- ألوان المقاومة: اصنعها بالألوان أو من قيمتها، واقرأ المقاومة -----
    const bandRole = (n, j) => (j === n - 1 ? T('السماحية', 'Tolerance') : j === n - 2 ? T('المضاعف', 'Multiplier') : T(['الرقم الأول', 'الرقم الثاني', 'الرقم الثالث'][j], ['1st digit', '2nd digit', '3rd digit'][j]));
    const bandMean = (n, j, k) => (j === n - 1 ? tolTxt(TOL[k]) : j === n - 2 ? multTxt(multExp(k)) : String(k));
    const bandOpts = (n, j) => (j === n - 1 ? TOL_ORDER : j === n - 2 ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] : j ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] : [1, 2, 3, 4, 5, 6, 7, 8, 9]);
    const colorsTxt = c => c.map(bandName).join(T('، ', ', '));
    // مقاومة كبيرة بشكلها الحقيقي: k الحلقة المختارة (−1 بدون)، labels معنى كل حلقة تحتها
    function eeBigSVG(c, k, labels, id) {
        const n = c.length, five = n === 5, xs = five ? [104, 132, 160, 188, 246] : [110, 142, 174, 246], cid = 'eecl' + (id || '');
        const body = 'M84 30C64 30 58 42 58 58C58 74 64 86 84 86C100 86 104 79 116 79H224C236 79 240 86 256 86C276 86 282 74 282 58C282 42 276 30 256 30C240 30 236 37 224 37H116C104 37 100 30 84 30Z';
        let s = svgOpen(340, labels ? 126 : 100, T('مقاومة بحلقات ألوان:', 'A resistor with color bands:') + ' ' + colorsTxt(c), 'ee-big');
        s += `<defs><clipPath id="${cid}"><path d="${body}"/></clipPath></defs><path class="ee-leg" d="M6 58H60M280 58H334"/><g class="res${five ? ' mf' : ''}"><path class="res-body" d="${body}"/></g>`;
        c.forEach((q, j) => {
            const x = xs[j], on = j === k, inner = q >= 0 ? `<rect clip-path="url(#${cid})" x="${x - 7}" y="26" width="14" height="64" fill="${BC[q][0]}"/>` : `<rect class="ee-noband" x="${x - 6}" y="40" width="12" height="36" rx="3"/>`;
            s += k < 0 ? inner : `<g class="ee-band${on ? ' on' : ''}" data-band="${j}" role="button" tabindex="0" aria-pressed="${on}" aria-label="${esc(bandRole(n, j) + ': ' + bandName(q))}">` +
                `<rect class="hit" x="${x - 14}" y="20" width="28" height="76" rx="6"/>${inner}${on ? `<rect class="ee-bsel" x="${x - 10}" y="23" width="20" height="70" rx="6"/>` : ''}</g>`;
            if (labels) s += txt(x, 112, bandMean(n, j, q), 'ee-bl' + (on ? ' on' : ''));
        });
        return s + '</svg>';
    }
    function eeValHTML(c) {
        const r = rSpec(c);
        return `<div class="ee-vb ltr">${fmtR(r.v)} <span>${tolTxt(r.tol)}</span></div>` +
            `<div class="lab-eq ltr">${r.ds.join('')} × 10<sup>${r.m < 0 ? '−' + -r.m : r.m}</sup> Ω = <b>${plain(r.v)} Ω</b></div>` +
            `<p class="faint ee-range">${T('القيمة الحقيقية بين', 'The real value lies between')} <span class="ltr">${fmtR(r.v * (1 - r.tol / 100))}</span> ${T('و', 'and')} <span class="ltr">${fmtR(r.v * (1 + r.tol / 100))}</span></p>`;
    }
    function eeQuizNew(st) {
        st.qn = (st.qn || 0) + 1;
        const rnd = n => Math.floor(Math.random() * n);
        let c, from = '';
        if (st.qn <= 4) { c = EE_KIT[st.qn].c.slice(); from = T('من سؤال المناقشة الرابع', 'From discussion question 4') + ' ' + EE_KIT[st.qn].tag; }
        else {
            const five = Math.random() < 0.4, ds = [1 + rnd(9), rnd(10)].concat(five ? [rnd(10)] : []);
            const m = rnd(five ? 4 : 6) - (Math.random() < 0.12 ? 1 : 0);
            c = ds.concat([expColor(Math.max(-1, m)), five ? [1, 2][rnd(2)] : [10, 10, 11][rnd(3)]]);
        }
        const r = rSpec(c), opts = [r.v];
        [r.v * 10, r.v / 10, +r.ds.slice().reverse().join('') * Math.pow(10, r.m), r.v * 100, r.v / 100].map(x => +x.toPrecision(6))
            .forEach(x => { if (opts.length < 4 && x > 0 && !opts.some(y => Math.abs(y - x) < 1e-9 * x)) opts.push(x); });
        for (let i = opts.length - 1; i > 0; i--) { const j = rnd(i + 1); [opts[i], opts[j]] = [opts[j], opts[i]]; }
        st.q = { c, from, opts, ok: opts.indexOf(r.v), ans: -1 };
    }
    function eeQuizHTML(st) {
        const q = st.q, r = rSpec(q.c), done = q.ans >= 0;
        return (q.from ? `<p class="faint lab-hint">${q.from}</p>` : '') + eeBigSVG(q.c, -1, false, 'q') +
            `<div class="ee-qo">${q.opts.map((x, i) => `<button class="opt${done ? (i === q.ok ? ' right' : i === q.ans ? ' wrong' : '') : ''}" data-ans="${i}"${done ? ' disabled' : ''}><span class="l">${T('أبجد', 'ABCD')[i]}</span><span class="ltr">${fmtR(x)} ${tolTxt(r.tol)}</span></button>`).join('')}</div>` +
            (done ? `<p class="msg ${q.ans === q.ok ? 'ok' : 'bad'}">${q.ans === q.ok ? T('صحيح!', 'Correct!') : T('غير صحيح.', 'Not quite.')}</p>` +
                `<p class="lab-desc">${q.c.map((k, j) => `${bandName(k)} <span class="ltr">(${bandMean(q.c.length, j, k)})</span>`).join(T('، ', ', '))} ← <span class="ltr">${r.ds.join('')} ${multTxt(r.m)} = ${fmtR(r.v)} ${tolTxt(r.tol)}</span></p>` : '') +
            `<div class="btns ee-qbtns"><span class="faint">${T('صح', 'Correct')} <span class="ltr">${st.qs[0]} / ${st.qs[1]}</span></span>${done ? `<button class="btn sm" data-act="next">${T('مقاومة أخرى', 'Another resistor')}</button>` : ''}</div>`;
    }
    function eeColors(body) {
        const st = S.ee, b = st.bld;
        body.innerHTML = `
            <div class="card lab-bench" data-big></div>
            <div class="card lab-ctl ee-bld">
                ${segBtns('mini ee-nb', [[4, T('أربع حلقات', '4 bands')], [5, T('خمس حلقات', '5 bands')]], b.c.length)}
                <h4 class="lab-h" data-bh></h4>
                <div class="ee-sw" data-sw></div>
                <div class="ee-val" data-val></div>
                <div class="btns"><button class="btn sm" data-act="add">${I('plus')} ${T('أضفها إلى علبة المقاومات', 'Add it to the resistor box')}</button></div>
            </div>
            <div class="card ee-rev" data-side>
                <h4 class="lab-h">${T('من القيمة إلى الألوان', 'From value to colors')}</h4>
                <div class="ee-rev-f">
                    <input class="inp ltr" type="number" inputmode="decimal" min="0" step="any" placeholder="${T('مثلًا 2.5', 'e.g. 2.5')}" aria-label="${T('القيمة', 'Value')}" data-rv>
                    <select class="inp" aria-label="${T('الوحدة', 'Unit')}" data-ru><option value="1">Ω</option><option value="1000" selected>kΩ</option><option value="1000000">MΩ</option></select>
                    <select class="inp" aria-label="${T('السماحية', 'Tolerance')}" data-rt>${TOL_ORDER.map(k => `<option value="${k}">${tolTxt(TOL[k])} · ${bandName(k)}</option>`).join('')}</select>
                    <button class="btn sm" data-act="rev">${T('اعرض ألوانها', 'Show its colors')}</button>
                </div>
                <p class="faint ee-rmsg" data-rmsg></p>
            </div>
            <div class="section-title"><h3>${I('trophy')} ${T('اقرأ المقاومة', 'Read the resistor')}</h3></div>
            <div class="card lab-q ee-quiz" data-quiz></div>
            ${idea(T('تُقرأ الحلقات من الطرف الأقرب إلى الحلقة الأولى، وحلقة السماحية تكون بعيدة قليلًا عن البقية. في مقاومة الأربع حلقات: الأولى والثانية رقمان، والثالثة المضاعف (عدد الأصفار)، والرابعة السماحية. وفي الخمس حلقات: ثلاثة أرقام ثم المضاعف ثم السماحية. الذهبي مضاعفًا يعني <span class="ltr">×0.1</span> والفضي <span class="ltr">×0.01</span>، وإذا لم توجد حلقة سماحية فهي <span class="ltr">±20%</span>.',
                'Read the bands from the end nearest the first band; the tolerance band sits a little apart from the others. On a 4-band resistor the first two bands are digits, the third is the multiplier (the number of zeros) and the fourth is the tolerance. On a 5-band resistor there are three digits, then the multiplier, then the tolerance. Gold as a multiplier means ×0.1 and silver ×0.01; with no tolerance band it is ±20%.'))}`;
        const $ = q => body.querySelector(q), big = $('[data-big]'), sw = $('[data-sw]'), quiz = $('[data-quiz]');
        if (!st.q) eeQuizNew(st);
        const upd = focus => {
            const n = b.c.length;
            b.k = clamp(b.k, 0, n - 1);
            big.innerHTML = eeBigSVG(b.c, b.k, true, 'b');
            $('[data-bh]').innerHTML = `${T('اختر لون', 'Pick the color of')} <b>${bandRole(n, b.k)}</b> <span class="faint">${T('(أو اضغط حلقة أخرى في الصورة)', '(or tap another band in the picture)')}</span>`;
            sw.innerHTML = bandOpts(n, b.k).map(q => `<button class="ee-swb${q === b.c[b.k] ? ' on' : ''}" data-c="${q}" aria-pressed="${q === b.c[b.k]}"><i${q >= 0 ? ` style="background:${BC[q][0]}"` : ' class="none"'}></i><span>${bandName(q)}</span><b class="ltr">${bandMean(n, b.k, q)}</b></button>`).join('');
            $('[data-val]').innerHTML = eeValHTML(b.c);
            $('[data-rt]').value = String(b.c[n - 1]);
            body.querySelectorAll('.ee-nb button').forEach(x => x.classList.toggle('on', +x.getAttribute('data-v') === n));
            if (n === 4 && b.c.join() === '2,5,2,1') eeMark(3);   // الخطوة 3: 2.5 kΩ ±1% = أحمر أخضر أحمر بني
            if (focus) { const e = body.querySelector(focus); if (e) e.focus(); }
        };
        const drawQuiz = () => { quiz.innerHTML = eeQuizHTML(st); };
        big.addEventListener('click', e => { const g = e.target.closest('[data-band]'); if (g) { b.k = +g.getAttribute('data-band'); upd(); } });
        big.addEventListener('keydown', e => {
            const g = e.target.closest('[data-band]');
            if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); b.k = +g.getAttribute('data-band'); upd(`[data-band="${b.k}"]`); }
        });
        sw.addEventListener('click', e => { const x = e.target.closest('[data-c]'); if (x) { b.c[b.k] = +x.getAttribute('data-c'); upd(`[data-c="${b.c[b.k]}"]`); } });
        bindSeg($('.ee-nb'), v => {
            const n = +v, t = b.c[b.c.length - 1];
            if (n === b.c.length) return;
            b.c = toBands(rSpec(b.c).v, n, t) || (n === 4 ? [1, 0, 2, 10] : [1, 0, 0, 1, 1]);
            upd();
        });
        $('[data-act="add"]').addEventListener('click', () => {
            const { kd, same } = kitAdd(b.c);
            st.slots[st.sel] = kd.id;
            if (S.bld) { S.bld.rc = kd.c.slice(); ckSave(S.bld); }   // وتصير المقاومة الجاهزة بمختبر الدوائر
            toast(same ? T(`موجودة في العلبة، وركّبتها مكان R${st.sel + 1}.`, `Already in the box; it is now in R${st.sel + 1}.`)
                : T(`أُضيفت إلى العلبة وركّبتها مكان R${st.sel + 1}. افتح «القياس بالأفوميتر» لتقيسها.`, `Added to the box and placed in R${st.sel + 1}. Open “Measuring” to measure it.`));
        });
        $('[data-act="rev"]').addEventListener('click', () => {
            const msg = $('[data-rmsg]'), v = parseFloat($('[data-rv]').value) * +$('[data-ru]').value, n = b.c.length, t = +$('[data-rt]').value;
            if (!(v > 0)) { msg.textContent = T('اكتب قيمة أكبر من صفر.', 'Enter a value above zero.'); return; }
            const c = toBands(v, n, t);
            if (!c) { msg.textContent = T('هذه القيمة خارج ما تكتبه الألوان.', 'The color code cannot show this value.'); return; }
            b.c = c;
            const got = rSpec(c).v, rounded = Math.abs(got - v) > 1e-9 * v;
            upd();
            msg.innerHTML = (rounded ? T(`الألوان تكتب ${n - 2} أرقام فقط، فقُرّبت إلى <span class="ltr">${fmtR(got)}</span>. `, `The bands hold only ${n - 2} digits, so it was rounded to ${fmtR(got)}. `) : '') +
                T('ألوانها:', 'Its colors:') + ' ' + colorsTxt(c) + '.';
        });
        quiz.addEventListener('click', e => {
            const a = e.target.closest('[data-ans]');
            if (a && st.q.ans < 0) { st.q.ans = +a.getAttribute('data-ans'); st.qs[1]++; if (st.q.ans === st.q.ok) st.qs[0]++; drawQuiz(); const nb = quiz.querySelector('[data-act="next"]'); if (nb) nb.focus(); return; }
            if (e.target.closest('[data-act="next"]')) { eeQuizNew(st); drawQuiz(); const f = quiz.querySelector('[data-ans]'); if (f) f.focus(); }
        });
        upd(); drawQuiz();
    }

    // ----- خطوات التجربة والمناقشة (من ورقة المختبر) -----
    function eeSteps(body) {
        const st = S.ee, L = x => `<span class="ltr">${x}</span>`;
        const go = x => { const b = document.querySelector(`.lab-pick button[data-x="${x}"]`); if (b) { b.click(); window.scrollTo(0, 0); } };
        const s1 = [100, 1000, 10000, 102];
        const q = (n, text, ans, extra) => `<div class="card ee-q"><p><b class="ltr">${n}.</b> ${text}</p><details><summary>${T('اعرض الجواب', 'Show the answer')}</summary><div class="ee-a">${ans}</div></details>${extra || ''}</div>`;
        const ol = a => `<ol>${a.map(x => `<li>${x}</li>`).join('')}</ol>`;
        body.innerHTML = `
            <div class="card ee-obj"><h4 class="lab-h">${I('flask')} ${T('التجربة الأولى: الهدف', 'Experiment 1: objective')}</h4>
                ${ol([T('استخدام الأفوميتر لقياس الجهد والتيار والمقاومة.', 'Using the multimeter to measure voltage, current and resistance.'), T('معرفة قيمة المقاومة من ألوانها.', 'Identifying a resistor’s value from its colors.')])}</div>
            <div class="section-title"><h3>${I('check')} ${T('خطوات العمل', 'Procedure')}</h3><span class="faint ltr" data-count></span></div>
            <div class="ee-steps" data-steps></div>
            <div class="section-title" data-side><h3>${I('chat')} ${T('المناقشة', 'Discussion')}</h3></div>
            ${q(1, T('اكتب بوضوح خطوات قياس الجهد والتيار باستخدام الأفوميتر.', 'Write clearly the steps for measuring voltage and current with the multimeter.'),
                `<b>${T('الجهد:', 'Voltage:')}</b>${ol([T('ركّب السلك الأسود في COM والأحمر في VΩmA.', 'Plug the black lead into COM and the red into VΩmA.'), T('أدر المفتاح إلى V (DC) وابدأ بأعلى مدى.', 'Turn the dial to V (DC), starting on the highest range.'), T('صِل المجسّين على التوازي مع العنصر: الأحمر على طرفه الموجب والأسود على السالب.', 'Connect the probes in parallel with the component: red on its positive end, black on the negative.'), T('اخفض المدى حتى تحصل على أدق قراءة من غير OL.', 'Lower the range for the most precise reading without OL.')])}` +
                `<b>${T('التيار:', 'Current:')}</b>${ol([T('أطفئ المصدر وافتح الدائرة في المكان الذي تريد قياس تياره.', 'Turn the supply off and open the circuit where you want the current.'), T('أدر المفتاح إلى A (DC) وابدأ بأعلى مدى.', 'Turn the dial to A (DC), starting on the highest range.'), T('صِل الأميتر على التوالي في الفتحة، بحيث يدخل التيار من المجس الأحمر ويخرج من الأسود.', 'Connect the ammeter in series across the gap, so the current enters the red probe and leaves the black.'), T('شغّل المصدر واقرأ، ثم اخفض المدى إن أمكن. ولا تصل الأميتر على التوازي أبدًا.', 'Turn the supply on and read, then lower the range if you can. Never connect an ammeter in parallel.')])}`)}
            ${q(2, T(`أثبت أن المقاومة المكافئة لعدد (n) من المقاومات المتساوية الموصولة على التوازي تساوي ${L('(1/n)')} من قيمة إحداها.`, 'Prove that the equivalent of (n) equal resistors in parallel is (1/n) of one of them.'),
                `<div class="lab-eq ltr">1/R<sub>eq</sub> = 1/R + 1/R + … (n) = n/R  ⇒  R<sub>eq</sub> = R/n</div><p>${T(`مثلًا ثلاث مقاومات ${L('1 kΩ')} على التوازي تعطي`, 'For example, three 1 kΩ resistors in parallel give')} ${L('1 kΩ / 3 ≈ 333 Ω')}.</p>`,
                `<div class="btns"><button class="btn sm ghost" data-try="par">${T('جرّبها على المنضدة', 'Try it on the bench')}</button></div>`)}
            ${q(3, T('هل يمكن ترك طرفي الأوميتر موصولين ببعض (قصر) مدة طويلة؟', 'Can the ohmmeter terminals be left shorted together for a long time?'),
                `<p>${T('لا. في وضع الأوميتر تمرّر بطارية الجهاز الداخلية تيارًا عبر المجسّين، فإذا بقيا متلامسين مدة طويلة يستمر مرور التيار فتفرغ البطارية، وفي الأفوميتر التناظري يكون هذا التيار أكبر ما يمكن عند القصر. لذلك نلمسهما لحظة فقط للتأكد من قراءة الصفر.', 'No. On the ohms range the meter’s internal battery drives a current through the probes; if they stay shorted, that current keeps flowing and the battery runs down, and in an analog meter the shorted current is the largest it can be. So touch them together only for a moment to check the zero.')}</p>`)}
            ${q(4, T('احسب قيمة كل مقاومة من المقاومات الموضحة في ورقة التجربة.', 'Calculate the value of each resistor shown in the lab sheet.'),
                EE_KIT.slice(1, 5).map(k => { const r = rSpec(k.c); return `<p>${k.tag} ${colorsTxt(k.c)}: ${L(`${r.ds.join('')} ${multTxt(r.m)} = ${fmtR(r.v)} ${tolTxt(r.tol)}`)}</p>`; }).join('') +
                `<p class="faint">${T('كلها في علبة المقاومات، فتستطيع التحقق منها بالأوميتر.', 'They are all in the resistor box, so you can check them with the ohmmeter.')}</p>`)}`;
        const steps = body.querySelector('[data-steps]');
        const step = (k, text, extra, x, lbl) => `<div class="card ee-step${st.done[k] ? ' done' : ''}"><span class="ee-sn">${st.done[k] ? I('check') : k}</span><div class="ee-sb"><p>${text}</p>${extra || ''}` +
            (x ? `<button class="btn sm ghost" data-go="${x}">${lbl}</button>` : '') + '</div></div>';
        const draw = () => {
            const a = st.s1;
            steps.innerHTML =
                step(1, T('حدّد قيمة المقاومة من ألوانها: بني، أسود، أحمر، ذهبي (الشكل 3).', 'Find the resistor’s value from its colors: brown, black, red, gold (Fig. 3).'),
                    eeBigSVG([1, 0, 2, 10], -1, false, 's1') + `<div class="ee-qo">${s1.map((v, i) => `<button class="opt${st.done[1] && v === 1000 ? ' right' : i === a && v !== 1000 ? ' wrong' : ''}" data-s1="${i}"${st.done[1] ? ' disabled' : ''}><span class="l">${T('أبجد', 'ABCD')[i]}</span><span class="ltr">${fmtR(v)} ±5%</span></button>`).join('')}</div>` +
                    (a != null ? `<p class="lab-desc">${s1[a] === 1000 ? T(`صحيح: ${L('10 × 100 = 1000 Ω')}، والذهبي سماحية ${L('±5%')}.`, 'Right: 10 × 100 = 1000 Ω, and gold means ±5%.') : T(`حاول مرة أخرى: الأحمر مضاعفًا يعني ${L('×100')}.`, 'Try again: red as a multiplier means ×100.')}</p>` : '')) +
                step(2, T('قِس قيمة المقاومة نفسها بالأوميتر.', 'Measure the same resistor with the ohmmeter.'),
                    `<p class="faint">${T('ركّب مقاومة الشكل 3 على اللوحة، وأطفئ المصدر، وأدر المفتاح إلى Ω، ثم ضع المجسّين على طرفيها واخفض المدى حتى تظهر أدق قراءة.', 'Put the Fig. 3 resistor on the board, turn the supply off, set the dial to Ω, put the probes on its ends, then lower the range for the most precise reading.')}</p>`, 'bench', T('افتح منضدة القياس', 'Open the bench')) +
                step(3, T(`مقاومة بأربع حلقات قيمتها ${L('2.5 kΩ ±1%')}: ما ألوانها؟`, 'A four-band resistor is 2.5 kΩ ±1%: what are its colors?'),
                    st.done[3] ? `<p class="lab-desc">${T('أحمر، أخضر، أحمر، بني:', 'Red, green, red, brown:')} ${L('25 × 100 = 2.5 kΩ ±1%')}</p>` : `<p class="faint">${T('اصنعها في «ألوان المقاومة» بأربع حلقات.', 'Build it in “Color code” with four bands.')}</p>`, 'colors', T('افتح ألوان المقاومة', 'Open the color code')) +
                step(4, T('سلّط جهدًا مستمرًا على المقاومة، ثم سجّل التيار المار فيها والجهد عليها.', 'Apply a DC voltage to the resistor, then record the current through it and the voltage across it.'),
                    `<p class="faint">${T('شغّل المصدر وقِس الجهد على المقاومة (فولتميتر على التوازي) وسجّله. ثم أطفئ المصدر، وافتح الوصلة J، وضع المجسّين على طرفيها A و B، وأدر المفتاح إلى A، وشغّل المصدر وسجّل التيار (أميتر على التوالي).', 'Turn the supply on, measure the voltage across the resistor (voltmeter in parallel) and record it. Then turn the supply off, remove link J, put the probes on its ends A and B, set the dial to A, turn the supply on and record the current (ammeter in series).')}</p>`, 'bench', T('افتح منضدة القياس', 'Open the bench'));
            body.querySelector('[data-count]').textContent = [1, 2, 3, 4].filter(k => st.done[k]).length + ' / 4';
        };
        body.addEventListener('click', e => {
            const a = e.target.closest('[data-s1]'), g = e.target.closest('[data-go]'), t = e.target.closest('[data-try]');
            if (a) { st.s1 = +a.getAttribute('data-s1'); if (s1[st.s1] === 1000) eeMark(1); draw(); }
            else if (g) go(g.getAttribute('data-go'));
            else if (t) {   // سؤال المناقشة 2: ثلاث مقاومات 1 kΩ على التوازي والأوميتر بين B و C
                Object.assign(st, { mode: 'par', slots: ['f3', 'f3', 'f3'], sel: 0, on: false, jumper: true, dial: 'r2k', red: 'B', blk: 'C', next: 'red' });
                st.rng.R = 'r2k';
                go('bench');
            }
        });
        draw();
    }

    function eePage(view) {
        subPage(view, 'eex', [['bench', T('القياس بالأفوميتر', 'Measuring')], ['colors', T('ألوان المقاومة', 'Color code')], ['steps', T('خطوات التجربة', 'Procedure')]],
            (body, x) => ({ colors: eeColors, steps: eeSteps }[x] || eeBench)(body));
    }

    // ===================================================================== مختبر الدوائر: ابنِ دائرتك
    // لوحة نقاط مفتوحة (8 أعمدة A–H × 6 صفوف): كل عنصر يربط نقطتين متجاورتين أفقيًا أو عموديًا. الضغط بين نقطتين يضع العنصر،
    // أو نقطة ثم نقطة ثانية بالسطر أو العمود نفسه (العنصر بالوسط وأسلاك على الباقي). كل الأطراف على النقطة نفسها متصلة.
    // الحل (ckSolve): الأسلاك والمفاتيح المغلقة والأميترات توصيل مثالي (تندمج نقاطها)، والباقي بتحليل العقد مع:
    //  - المصدر: جهد ثابت لحد 1 A ثم يحدّ تياره (CC)، وبمقاومة داخلية صغيرة جدًا حتى ما يستحيل الحل عند القصر.
    //  - الـ LED: مطفأ (مفتوح) أو مضيء (جهد أمامي + مقاومة صغيرة)، والحل يتكرر لحد ما تثبت الحالات. يحترق فوق 50 mA.
    //  - المصباح 100 Ω (6 V، 0.36 W): يضيء حسب قدرته ويحترق فوق ضعفها.
    //  - تيار الأسلاك والأميترات: توزيع التيار الداخل لكل نقطة على وصلاتها (السلك أسهل 100 مرة من الأميتر).
    // الأفوميتر نفس جهاز المنضدة: المجسّان على أي نقطتين. الدائرة تنحفظ بالجهاز (localStorage) وتنشارك برابط #/lab/build/1_…
    const CK = { c: 8, r: 6, g: 50, p: 26 }, CK_NN = CK.c * CK.r;
    const ckX = n => n % CK.c, ckY = n => Math.floor(n / CK.c), ckN = (x, y) => y * CK.c + x;
    const ckPos = n => [CK.p + ckX(n) * CK.g, CK.p + ckY(n) * CK.g];
    const ckName = n => 'ABCDEFGH'[ckX(n)] + (ckY(n) + 1);   // اسم النقطة مثل C3
    const ckAdj = (a, b) => a !== b && a >= 0 && b >= 0 && a < CK_NN && b < CK_NN && ((ckY(a) === ckY(b) && Math.abs(a - b) === 1) || (ckX(a) === ckX(b) && Math.abs(a - b) === CK.c));
    const ckKey = (a, b) => Math.min(a, b) + '-' + Math.max(a, b);
    // الأنواع: [الاسم، حرف الترقيم]. المصدر والـ LED والأميتر والفولتميتر لها اتجاه: الطرف b موجب المصدر، والطرف a موجب الأجهزة وأنود الـ LED
    const CK_T = {
        w: [T('سلك', 'Wire')], r: [T('مقاومة', 'Resistor'), 'R'], e: [T('مصدر جهد مستمر', 'DC voltage source'), 'E'], s: [T('مفتاح', 'Switch'), 'S'],
        l: [T('مصباح', 'Lamp'), 'L'], d: [T('ثنائي ضوئي (LED)', 'LED'), 'D'], A: [T('أميتر', 'Ammeter'), 'A'], V: [T('فولتميتر', 'Voltmeter'), 'V']
    };
    const CK_PLACE = ['w', 'r', 'e', 's', 'l', 'd', 'A', 'V'];
    const ckLbl = e => (CK_T[e.t][1] ? CK_T[e.t][1] + e.n : '');
    const ckTN = e => CK_T[e.t][0];
    const LED_C = [['#ff453a', T('أحمر', 'Red'), 1.8], ['#30d158', T('أخضر', 'Green'), 2.1], ['#ffd60a', T('أصفر', 'Yellow'), 2], ['#0a84ff', T('أزرق', 'Blue'), 3]];   // [اللون، الاسم، الجهد الأمامي]
    const LAMP_R = 100, LAMP_P = 0.36, LED_RS = 15, LED_MAX = 0.05;
    const RS = 1e-3, RV = 1e7, GMIN = 1e-12, GOFF = 1e-12, ITEST = 1e-3;   // مقاومة المصدر الداخلية، الفولتميتر 10 MΩ، تسريب صغير لكل نقطة، الـ LED المطفأ، وتيار الأوميتر
    const CK_HALF = { r: 15, e: 6, s: 11, l: 10.5, d: 7, A: 10.5, V: 10.5 };   // نصف طول جسم العنصر على حافته
    const B36 = '0123456789ab';
    const CK_KEY = 'lab:bld:v1', CK_MY = 'lab:my:v1';
    // قيمة المقاومة: المكتوبة، أو الحقيقية (ثابتة لكل مقاومة وضمن 80% من سماحيتها)
    const ckR = (e, real) => { const r = rSpec(e.c); return real ? r.v * (1 + r.tol / 100 * 0.8 * (2 * hash01('ck/' + e.id + '/' + e.c.join('')) - 1)) : r.v; };
    const ckClean = (x, eps) => (!isFinite(x) || Math.abs(x) < eps ? 0 : x);

    // ----- الحل -----
    // o.real: قيم المقاومات الحقيقية، o.dmm: {f، red، blk، fuse} الأفوميتر (جهد أو تيار) جزء من الدائرة، o.test: {red، blk} قياس المقاومة (المصادر مطفأة)
    // يرجع: v(نقطة) ← الجهد، I[id] ← التيار من a إلى b، src[id] ← cv/cc+/cc-، led[id] ← مضيء؟، dmI ← تيار الجهاز
    function ckSolve(els, o) {
        o = o || {};
        const U = uf(), used = new Set(), link = e => e.t === 'w' || e.t === 'A' || (e.t === 's' && e.on);
        els.forEach(e => { used.add(e.a); used.add(e.b); if (link(e)) U.u(e.a, e.b); });
        const dm = o.dmm && o.dmm.red != null && o.dmm.blk != null ? o.dmm : null, ts = o.test || null;
        [dm, ts].forEach(q => { if (q) { used.add(q.red); used.add(q.blk); } });
        const gl = [...new Set([...used].map(n => U.f(n)))], gi = {};
        gl.forEach((g, i) => { gi[g] = i; });
        const N = gl.length, gx = n => gi[U.f(n)];
        const src = {}, led = {}, I = {};
        els.forEach(e => { if (e.t === 'e') src[e.id] = 'cv'; else if (e.t === 'd') led[e.id] = false; });
        const dmA = !!dm && dm.f === 'A' && dm.fuse, dmIn = dmA && gx(dm.red) !== gx(dm.blk);   // الأميتر بين مجموعتين مختلفتين: مقاومة صغيرة بالحل
        const model = () => {   // [a، b، g، j، العنصر]: التيار من a إلى b = g(Va − Vb) − j
            const L = [];
            els.forEach(e => {
                const a = gx(e.a), b = gx(e.b);
                if (e.t === 'r') L.push([a, b, 1 / ckR(e, o.real), 0, e]);
                else if (e.t === 'l') { if (!e.bad) L.push([a, b, 1 / LAMP_R, 0, e]); }
                else if (e.t === 'V') L.push([a, b, 1 / RV, 0, e]);
                else if (e.t === 'd') { if (!e.bad) L.push(led[e.id] ? [a, b, 1 / LED_RS, LED_C[e.col || 0][2] / LED_RS, e] : [a, b, GOFF, 0, e]); }
                else if (e.t === 'e' && e.on && !ts) L.push(src[e.id] === 'cv' ? [a, b, 1 / RS, -e.v / RS, e] : [a, b, 0, src[e.id] === 'cc+' ? -ILIM : ILIM, e]);
            });
            if (dm && dm.f === 'V') L.push([gx(dm.red), gx(dm.blk), 1 / RV, 0, 'dmm']);
            if (dmIn) L.push([gx(dm.red), gx(dm.blk), 1 / RM, 0, 'dmm']);
            if (ts) L.push([gx(ts.red), gx(ts.blk), 0, ITEST, 'test']);   // الجهاز يدفع تياره من المجس الأحمر للدائرة ويرجع من الأسود
            return L;
        };
        let L = [], x = [];
        for (let it = 0; it < 40; it++) {
            L = model();
            const M = gl.map(() => new Array(N).fill(0)), rhs = new Array(N).fill(0);
            for (let i = 0; i < N; i++) M[i][i] = GMIN;
            L.forEach(([a, b, g, j]) => {
                if (a === b) return;
                M[a][a] += g; M[b][b] += g; M[a][b] -= g; M[b][a] -= g;
                rhs[a] += j; rhs[b] -= j;
            });
            x = N ? gauss(M, rhs) || new Array(N).fill(0) : [];
            let ch = false;
            els.forEach(e => {
                if (e.t === 'e' && e.on && !ts) {   // المصدر: جهد ثابت (CV) أو تيار محدود (CC)
                    const vab = x[gx(e.b)] - x[gx(e.a)], s = src[e.id];
                    let ns = s;
                    if (s === 'cv') { const i = (e.v - vab) / RS; ns = i > ILIM ? 'cc+' : i < -ILIM ? 'cc-' : 'cv'; }
                    else if ((s === 'cc+' && vab > e.v + 1e-9) || (s === 'cc-' && vab < e.v - 1e-9)) ns = 'cv';
                    if (ns !== s) { src[e.id] = ns; ch = true; }
                } else if (e.t === 'd' && !e.bad) {   // الـ LED: يضيء إذا جهده أكبر من جهده الأمامي، وينطفئ إذا انعكس تياره
                    const vf = LED_C[e.col || 0][2], vab = x[gx(e.a)] - x[gx(e.b)], on = led[e.id];
                    const nOn = on ? vab - vf >= -1e-12 : vab > vf + 1e-9;
                    if (nOn !== on) { led[e.id] = nOn; ch = true; }
                }
            });
            if (!ch) break;
        }
        let dmI = 0;
        L.forEach(([a, b, g, j, e]) => {
            const i = g * ((x[a] || 0) - (x[b] || 0)) - j;
            if (e === 'dmm') dmI = i; else if (e !== 'test') I[e.id] = i;
        });
        els.forEach(e => { if (!(e.id in I)) I[e.id] = 0; });
        // تيار الأسلاك والمفاتيح والأميترات: التيار الداخل لكل نقطة من باقي العناصر يتوزع على وصلاتها
        const inj = {}, add = (n, v) => { inj[n] = (inj[n] || 0) + v; };
        els.forEach(e => { if (!link(e)) { add(e.a, -I[e.id]); add(e.b, I[e.id]); } });
        if (dm && (dm.f === 'V' || dmIn)) { add(dm.red, -dmI); add(dm.blk, dmI); }
        if (ts) { add(ts.red, ITEST); add(ts.blk, -ITEST); }
        const edges = els.filter(link).map(e => [e.a, e.b, e.t === 'A' ? 1 : 100, e.id]);
        if (dmA && !dmIn) { dmI = 0; if (dm.red !== dm.blk) edges.push([dm.red, dm.blk, 1, 'dmm']); }   // الأميتر موازي لسلك: ياخذ جزءًا صغيرًا من التيار
        const byG = {};
        edges.forEach(ed => { const k = U.f(ed[0]); (byG[k] = byG[k] || []).push(ed); });
        Object.keys(byG).forEach(k => {
            const E = byG[k], ns = [...new Set(E.flatMap(ed => [ed[0], ed[1]]))], ix = {}, m = ns.length - 1;
            ns.forEach((n, i) => { ix[n] = i; });
            const M = Array.from({ length: m }, () => new Array(m).fill(0)), r = ns.slice(0, m).map(n => inj[n] || 0);
            E.forEach(([a, b, g]) => {
                const p = ix[a], q = ix[b];
                if (p < m) M[p][p] += g;
                if (q < m) M[q][q] += g;
                if (p < m && q < m) { M[p][q] -= g; M[q][p] -= g; }
            });
            const y = m ? gauss(M, r) || new Array(m).fill(0) : [], pot = n => (ix[n] < m ? y[ix[n]] : 0);
            E.forEach(([a, b, g, id]) => { const i = g * (pot(a) - pot(b)); if (id === 'dmm') dmI = i; else I[id] = i; });
        });
        return { v: n => { const i = gi[U.f(n)]; return i == null ? NaN : x[i]; }, I, src, led, dmI };
    }
    // الأوميتر: هل المجسّان على دائرة فيها مصدر شغّال؟ (عبر أي عنصر يوصّل، عدا الفولتميتر)
    function ckLive(els, red, blk) {
        const U = uf();
        els.forEach(e => { if (e.t === 'e' || e.t === 'V' || (e.t === 's' && !e.on) || e.bad) return; U.u(e.a, e.b); });
        const r = U.f(red), b = U.f(blk);
        return els.some(e => e.t === 'e' && e.on && [U.f(e.a), U.f(e.b)].some(g => g === r || g === b));
    }
    // الحل مع قراءة الأفوميتر
    function ckRun(B) {
        const mm = B.m, p = dialAt(mm.dial), both = mm.red != null && mm.blk != null;
        const sol = ckSolve(B.els, { real: B.real, dmm: both && (p.f === 'V' || p.f === 'A') ? { f: p.f, red: mm.red, blk: mm.blk, fuse: mm.fuse } : null });
        const m = { p, x: 0, lcd: '', live: false, open: false, blow: false };
        if (p.f === 'V') m.x = both ? ckClean(sol.v(mm.red) - sol.v(mm.blk), 1e-9) : 0;
        else if (p.f === 'A') { m.x = both && mm.fuse ? ckClean(sol.dmI, 1e-11) : 0; m.blow = Math.abs(m.x) > FUSE; }
        else if (p.f === 'R') {
            if (!both) { m.x = Infinity; m.open = true; }
            else if (ckLive(B.els, mm.red, mm.blk)) m.live = true;
            else {
                const t = ckSolve(B.els, { real: B.real, test: { red: mm.red, blk: mm.blk } }), d = (t.v(mm.red) - t.v(mm.blk)) / ITEST;
                m.x = d < 1e11 ? Math.max(0, d) : Infinity;   // NaN (نقطة فارغة) أو مسار مقطوع ← مفتوح
                m.open = !isFinite(m.x);
            }
        }
        m.lcd = p.f === 'off' ? '' : m.live ? '----' : lcdStr(p, m.x);
        m.ol = m.lcd === 'OL';
        return { sol, m };
    }
    // الاحتراق وانقطاع الفيوز: يتسجل بالعنصر نفسه (يبقى محترقًا لحد ما يتبدل)
    function ckBurn(B, R) {
        const ev = [], I = R.sol.I;
        B.els.forEach(e => {
            if (e.bad) return;
            if (e.t === 'd' && I[e.id] > LED_MAX) {
                e.bad = true;
                ev.push(T(`احترق ${ckLbl(e)}: مرّ فيه ${fmt(I[e.id], 'A')} وهو يتحمّل نحو 20 mA. ضع مقاومة على التوالي معه.`, `${ckLbl(e)} burned out: ${fmt(I[e.id], 'A')} flowed through it, but it takes about 20 mA. Put a resistor in series with it.`));
            } else if (e.t === 'l' && I[e.id] * I[e.id] * LAMP_R > 2 * LAMP_P) {
                e.bad = true;
                ev.push(T(`احترق المصباح ${ckLbl(e)}: جهده أعلى بكثير من 6 V.`, `Lamp ${ckLbl(e)} burned out: its voltage is far above 6 V.`));
            }
        });
        if (R.m.blow) { B.m.fuse = false; ev.push(T('انقطع فيوز الأفوميتر! الأميتر يوصل على التوالي.', 'The meter’s fuse blew! An ammeter goes in series.')); }
        return ev;
    }
    // الجهد على العنصر والتيار فيه والقدرة (المصدر: جهد طرفيه والتيار الخارج من موجبه والقدرة التي يعطيها)
    function ckVals(B, e, R) {
        const s = R.sol, i = ckClean(s.I[e.id] || 0, 1e-9);
        const v = ckClean(e.t === 'e' ? s.v(e.b) - s.v(e.a) : s.v(e.a) - s.v(e.b), 1e-9);
        return { v, i, p: v * i };
    }

    // ----- الحفظ والمشاركة: كل عنصر «نوع.a.b[.قيم][.nرقم][.x]» وبينهم _ (مثل 1_e.17.9.90.1.n1_w.9.10) -----
    const ckBandsOk = c => Array.isArray(c) && (c.length === 4 || c.length === 5) &&
        c.slice(0, c.length - 2).every((k, i) => Number.isInteger(k) && k >= (i ? 0 : 1) && k <= 9) &&
        Number.isInteger(c[c.length - 2]) && c[c.length - 2] >= 0 && c[c.length - 2] <= 11 && TOL_ORDER.includes(c[c.length - 1]);
    function ckEncode(els, full) {
        return ['1'].concat(els.map(e => {
            const f = [e.t, e.a, e.b];
            if (e.t === 'r') f.push(e.c.map(k => (k < 0 ? 'z' : B36[k])).join(''));
            else if (e.t === 'e') f.push(Math.round(e.v * 10), e.on ? 1 : 0);
            else if (e.t === 's') f.push(e.on ? 1 : 0);
            else if (e.t === 'd') f.push(e.col || 0);
            if (e.n) f.push('n' + e.n);
            if (full && e.bad) f.push('x');
            return f.join('.');
        })).join('_');
    }
    // ← عناصر سليمة فقط (null إذا الرابط مو مال دائرة). كل قيمة تتحقق، والحافة المكررة تنهمل
    function ckDecode(str) {
        const parts = String(str || '').split('_');
        if (parts[0] !== '1' || parts.length > 200) return null;
        const out = [], seen = new Set(), int = s => (/^\d{1,3}$/.test(s || '') ? +s : -1);
        parts.slice(1).forEach(tok => {
            const f = tok.split('.'), t = f[0], a = int(f[1]), b = int(f[2]);
            if (!Object.prototype.hasOwnProperty.call(CK_T, t) || a < 0 || b < 0 || a >= CK_NN || b >= CK_NN || !ckAdj(a, b) || seen.has(ckKey(a, b))) return;
            const el = { t, a, b }, np = { r: 1, e: 2, s: 1, d: 1 }[t] || 0, p = f.slice(3, 3 + np);
            if (p.length < np) return;
            if (t === 'r') { const c = p[0].split('').map(ch => (ch === 'z' ? -1 : B36.indexOf(ch))); if (!ckBandsOk(c)) return; el.c = c; }
            else if (t === 'e') { const v = int(p[0]); if (v < 0 || v > 300) return; el.v = v / 10; el.on = p[1] !== '0'; }
            else if (t === 's') el.on = p[0] === '1';
            else if (t === 'd') { const k = int(p[0]); el.col = k >= 0 && k < LED_C.length ? k : 0; }
            f.slice(3 + np).forEach(z => { const m = /^n(\d{1,2})$/.exec(z); if (m && CK_T[t][1]) el.n = +m[1]; else if (z === 'x' && (t === 'l' || t === 'd')) el.bad = true; });
            seen.add(ckKey(a, b));
            out.push(el);
        });
        return out;
    }
    // كل نوع يترقم 1، 2، 3… بدون تكرار (اللي إله رقم صحيح يحتفظ بيه)
    function ckNames(els) {
        const used = {};
        els.forEach(e => {
            if (!CK_T[e.t][1]) { delete e.n; return; }
            const u = used[e.t] = used[e.t] || new Set();
            if (Number.isInteger(e.n) && e.n > 0 && !u.has(e.n)) u.add(e.n); else e.n = 0;
        });
        els.forEach(e => { if (CK_T[e.t][1] && !e.n) { const u = used[e.t]; let k = 1; while (u.has(k)) k++; e.n = k; u.add(k); } });
        return els;
    }
    // الأمثلة الجاهزة: put عنصر على حافة (للمصدر: من السالب إلى الموجب)، و wire أسلاك على مسار نقاط
    const CK_EX = [
        ['ohm', T('قانون أوم', "Ohm's law"), T('مصدر ومقاومة، والأميتر على التوالي والفولتميتر على التوازي', 'A source and a resistor, with the ammeter in series and the voltmeter in parallel')],
        ['series', T('التوالي', 'Series'), T('ثلاث مقاومات على التوالي: التيار واحد والجهد يتوزع', 'Three resistors in series: one current, the voltage divides')],
        ['par', T('التوازي وقانون كيرشوف للتيار', 'Parallel and the current law'), T('أميتر لكل فرع: مجموع تياراتها يساوي التيار الكلي', 'An ammeter in each branch: they add up to the total current')],
        ['div', T('مقسّم الجهد', 'Voltage divider'), T('مقاومتان على التوالي والفولتميتر على الثانية', 'Two resistors in series with a voltmeter across the second')],
        ['bridge', T('قنطرة ويتستون', 'Wheatstone bridge'), T('متزنة: الفولتميتر بالوسط يقرأ صفرًا. غيّر R4 وراقب', 'Balanced: the middle voltmeter reads zero. Change R4 and watch')],
        ['kvl', T('مصدران وقانونا كيرشوف', 'Two sources and Kirchhoff'), T('E1 و E2 وثلاث مقاومات وأميتر لكل فرع', 'E1, E2, three resistors and an ammeter in each branch')],
        ['lamps', T('المصابيح: توالي وتوازي', 'Lamps: series and parallel'), T('أيهما يضيء أكثر؟', 'Which ones shine brighter?')],
        ['led', T('LED مع مقاومة ومفتاح', 'LED with a resistor and a switch'), T('المقاومة تحدّ التيار حتى لا يحترق', 'The resistor limits the current so it does not burn')]
    ];
    function ckEx(id) {
        const L = [], put = (t, x1, y1, x2, y2, o) => L.push(Object.assign({ t, a: ckN(x1, y1), b: ckN(x2, y2) }, o || {}));
        const wire = (...pts) => pts.slice(1).forEach(([x2, y2], k) => {
            let [x, y] = pts[k];
            const dx = Math.sign(x2 - x), dy = Math.sign(y2 - y);
            while (x !== x2 || y !== y2) { put('w', x, y, x + dx, y + dy); x += dx; y += dy; }
        });
        const E = (x1, y1, x2, y2, v) => put('e', x1, y1, x2, y2, { v, on: true });
        const R = (x1, y1, x2, y2, v) => put('r', x1, y1, x2, y2, { c: toBands(v, 4, 10) });
        const ex = {
            ohm() { E(1, 2, 1, 1, 10); wire([1, 2], [1, 3], [6, 3], [6, 2]); wire([1, 1], [2, 1]); put('A', 2, 1, 3, 1); wire([3, 1], [6, 1]); R(4, 1, 4, 2, 1000); wire([4, 2], [4, 3]); put('V', 6, 1, 6, 2); },
            series() {
                E(1, 2, 1, 1, 12); wire([1, 1], [2, 1]); R(2, 1, 3, 1, 1000); wire([3, 1], [4, 1]); R(4, 1, 5, 1, 2200); wire([5, 1], [6, 1]); R(6, 1, 6, 2, 3300);
                wire([6, 2], [6, 3], [3, 3]); put('A', 3, 3, 2, 3); wire([2, 3], [1, 3], [1, 2]); wire([4, 1], [4, 0]); put('V', 4, 0, 5, 0); wire([5, 0], [5, 1]);
            },
            par() {
                E(0, 3, 0, 2, 9); wire([0, 2], [0, 1]); put('A', 0, 1, 1, 1); wire([1, 1], [6, 1]);
                [[2, 1000], [4, 2200], [6, 4700]].forEach(([x, v]) => { put('A', x, 1, x, 2); R(x, 2, x, 3, v); wire([x, 3], [x, 4]); });
                wire([6, 4], [0, 4], [0, 3]);
            },
            div() { E(1, 3, 1, 2, 10); wire([1, 2], [1, 1], [4, 1]); R(4, 1, 4, 2, 4700); R(4, 2, 4, 3, 4700); wire([4, 3], [4, 4], [1, 4], [1, 3]); wire([4, 2], [6, 2]); put('V', 6, 2, 6, 3); wire([6, 3], [6, 4], [4, 4]); },
            bridge() {
                E(0, 3, 0, 2, 10); wire([0, 2], [0, 1], [5, 1]); R(2, 1, 2, 2, 1000); R(2, 2, 2, 3, 2200); R(5, 1, 5, 2, 1000); R(5, 2, 5, 3, 2200);
                wire([2, 2], [3, 2]); put('V', 3, 2, 4, 2); wire([4, 2], [5, 2]); wire([0, 3], [5, 3]);
            },
            kvl() {
                E(0, 4, 0, 3, 12); wire([0, 3], [0, 1], [1, 1]); put('A', 1, 1, 2, 1); R(2, 1, 3, 1, 1000); wire([3, 1], [5, 1]);
                R(5, 1, 6, 1, 1500); put('A', 7, 1, 6, 1); wire([7, 1], [7, 3]); E(7, 4, 7, 3, 9);
                put('A', 4, 1, 4, 2); R(4, 2, 4, 3, 1000); wire([4, 3], [4, 4]); wire([0, 4], [7, 4]);
            },
            lamps() {
                E(0, 3, 0, 2, 6); wire([0, 2], [0, 1]); put('l', 0, 1, 1, 1); put('l', 1, 1, 2, 1); wire([2, 1], [3, 1], [3, 3], [0, 3]);
                E(4, 3, 4, 2, 6); wire([4, 2], [4, 1], [7, 1]); put('l', 5, 1, 5, 2); put('l', 7, 1, 7, 2); wire([5, 2], [5, 3]); wire([7, 2], [7, 3], [4, 3]);
            },
            led() { E(1, 3, 1, 2, 5); wire([1, 2], [1, 1]); put('s', 1, 1, 2, 1, { on: true }); wire([2, 1], [3, 1]); R(3, 1, 4, 1, 330); wire([4, 1], [5, 1]); put('d', 5, 1, 5, 2, { col: 0 }); wire([5, 2], [5, 3], [1, 3]); }
        };
        if (ex[id]) ex[id]();
        return ckNames(L);
    }

    // ----- الحالة والتعديلات (كل تعديل يحفظ نسخة للتراجع، وينحفظ بالجهاز) -----
    function ckState() {
        if (S.bld) return S.bld;
        const sv = lsGet(CK_KEY) || {};
        const B = S.bld = {
            els: [], nid: 1, tool: 'sel', sel: null, pend: null, panel: '', hist: [], fut: [], drag: false,
            rc: ckBandsOk(sv.rc) ? sv.rc.slice() : [1, 0, 2, 10], ev: typeof sv.ev === 'number' && sv.ev >= 0 && sv.ev <= 30 ? sv.ev : 9,
            dc: Number.isInteger(sv.dc) && sv.dc >= 0 && sv.dc < LED_C.length ? sv.dc : 0, real: sv.real === true,
            m: { dial: 'off', rng: { V: 'v20', A: 'a20m', R: 'r2k' }, red: null, blk: null, next: null, fuse: true }
        };
        const els = typeof sv.code === 'string' ? ckDecode(sv.code) : null;
        ckLoad(B, els || (typeof sv.code === 'string' ? [] : ckEx('ohm')));   // أول مرة: مثال قانون أوم
        return B;
    }
    const ckSave = B => lsSet(CK_KEY, { code: ckEncode(B.els, true), rc: B.rc, ev: B.ev, dc: B.dc, real: B.real });
    function ckLoad(B, list) { B.els = ckNames(list.map(e => Object.assign({}, e, { id: B.nid++ }))); }
    function ckDo(B, fn) {
        B.hist.push(JSON.stringify(B.els));
        if (B.hist.length > 60) B.hist.shift();
        B.fut = [];
        fn();
        ckSave(B);
    }
    function ckBack(B, from, to) {   // تراجع (من hist) أو إعادة (من fut)
        if (!from.length) return false;
        to.push(JSON.stringify(B.els));
        B.els = JSON.parse(from.pop());
        if (!B.els.some(e => e.id === B.sel)) B.sel = null;
        ckSave(B);
        return true;
    }
    const ckSel = B => (B.sel == null ? null : B.els.find(e => e.id === B.sel) || null);
    function ckNew(B, t, a, b) {   // عنصر جديد بقيم الأداة الحالية، وأصغر رقم فارغ لنوعه
        const e = { id: B.nid++, t, a, b };
        if (t === 'r') e.c = B.rc.slice();
        else if (t === 'e') { e.v = B.ev; e.on = true; }
        else if (t === 's') e.on = false;
        else if (t === 'd') e.col = B.dc;
        if (CK_T[t][1]) { const used = new Set(B.els.filter(x => x.t === t).map(x => x.n)); let k = 1; while (used.has(k)) k++; e.n = k; }
        return e;
    }
    function ckPut(B, t, a, b, keep) {   // keep: السلك ما يبدّل عنصرًا موجودًا على الحافة
        const k = ckKey(a, b), old = B.els.find(e => ckKey(e.a, e.b) === k);
        if (old && keep) return null;
        if (old) B.els = B.els.filter(e => e !== old);
        const e = ckNew(B, t, a, b);
        B.els.push(e);
        return e;
    }
    // من النقطة s إلى f بالسطر أو العمود نفسه: العنصر بالوسط وأسلاك على الباقي (اتجاهه من s إلى f)
    function ckSpan(B, t, s, f) {
        const st = ckY(s) === ckY(f) ? Math.sign(f - s) : Math.sign(f - s) * CK.c, ns = [s];
        while (ns[ns.length - 1] !== f) ns.push(ns[ns.length - 1] + st);
        const k = ns.length - 1, mid = t === 'w' ? -1 : Math.floor((k - 1) / 2);
        let made = null;
        for (let i = 0; i < k; i++) { const e = ckPut(B, i === mid ? t : 'w', ns[i], ns[i + 1], i !== mid); if (i === mid) made = e; }
        return made;
    }
    // الضغط على نقطة: تركيب المجس المختار، أو بداية/نهاية عنصر ممتد
    function ckTapNode(B, n) {
        const mm = B.m;
        if (mm.next) { mm[mm.next] = n; const o = mm.next === 'red' ? 'blk' : 'red'; mm.next = mm[o] == null ? o : null; return; }
        if (!CK_PLACE.includes(B.tool)) { B.pend = null; B.sel = null; return; }
        if (B.pend == null || B.pend === n) { B.pend = B.pend === n ? null : n; return; }
        const s = B.pend;
        B.pend = null;
        if (ckX(s) !== ckX(n) && ckY(s) !== ckY(n)) { B.pend = n; toast(T('النقطتان يجب أن تكونا في السطر نفسه أو العمود نفسه.', 'Both dots must be on the same row or column.')); return; }
        let made = null;
        ckDo(B, () => { made = ckSpan(B, B.tool, s, n); });
        B.sel = made ? made.id : null;
    }
    // الضغط بين نقطتين: يضع عنصر الأداة، أو يختار العنصر الموجود (والمفتاح ينقلب)، أو يمسحه بالممحاة
    function ckTapEdge(B, key) {
        const [a, b] = key.split('-').map(Number), el = B.els.find(e => ckKey(e.a, e.b) === ckKey(a, b));
        B.pend = null;
        if (B.tool === 'x') { if (el) { ckDo(B, () => { B.els = B.els.filter(x => x !== el); }); if (B.sel === el.id) B.sel = null; } return; }
        if (el && (B.tool === 'sel' || el.t === B.tool)) { B.sel = el.id; if (el.t === 's') ckDo(B, () => { el.on = !el.on; }); return; }
        if (B.tool === 'sel') { B.sel = null; return; }
        // عنصر جديد: من اليسار لليمين، والعمودي من الأعلى للأسفل (التيار ينزل في الـ LED والأجهزة)، إلا المصدر فموجبه يمينًا أو فوق
        const hz = ckY(a) === ckY(b), up = !hz && B.tool === 'e', p = hz ? Math.min(a, b) : up ? Math.max(a, b) : Math.min(a, b), q = hz ? Math.max(a, b) : up ? Math.min(a, b) : Math.max(a, b);
        let made = null;
        ckDo(B, () => { made = ckPut(B, B.tool, p, q, false); });
        B.sel = B.tool === 'w' ? null : made.id;
    }

    // ----- الرسم -----
    function ckBody(B, e, R) {
        const [xa, ya] = ckPos(e.a), [xb, yb] = ckPos(e.b), mx = (xa + xb) / 2, my = (ya + yb) / 2, hz = ya === yb;
        const ux = Math.sign(xb - xa), uy = Math.sign(yb - ya), ang = Math.round(Math.atan2(uy, ux) * 180 / Math.PI), i = R.sol.I[e.id] || 0;
        const rot = inner => `<g transform="translate(${mx} ${my}) rotate(${ang})">${inner}</g>`;
        const side = ckX(e.a) === CK.c - 1 ? -1 : 1;   // العمودي: الكتابة يمينه، إلا بآخر عمود فيساره
        const lab = (name, val, vc) => (hz
            ? (name ? txt(mx, my - 15, name, 'ck-lb') : '') + (val ? txt(mx, my + 23, val, vc || 'ck-val') : '')
            : (name ? txt(mx + side * 15, my - 2, name, 'ck-lb', side > 0 ? 'start' : 'end') : '') + (val ? txt(mx + side * 15, my + 10, val, vc || 'ck-val', side > 0 ? 'start' : 'end') : ''));
        const plus = s => (hz ? txt(mx + ux * 11 * s, my - 6, '+', 'ck-pl') : txt(mx - side * 10, my + uy * 11 * s + 4, '+', 'ck-pl'));   // s=1 جهة b، و−1 جهة a
        if (e.t === 'r') return resC(mx, my, e.c, hz ? 0 : 90, { len: 30, h: 11, hot: i * i * ckR(e, B.real) > 0.25 }) + lab(ckLbl(e), fmtR(rSpec(e.c).v));
        if (e.t === 'e') {
            const st = R.sol.src[e.id], cc = e.on && st && st !== 'cv';
            return `<g class="ck-src${e.on ? '' : ' off'}">${rot('<line class="ck-bat" x1="5" y1="-11" x2="5" y2="11"/><line class="ck-bat thick" x1="-5" y1="-6" x2="-5" y2="6"/>')}</g>` +
                plus(1) + lab(ckLbl(e), e.on ? sig(e.v) + ' V' + (cc ? ' CC' : '') : 'OFF', cc ? 'ck-cc' : '');
        }
        if (e.t === 's') return `<g class="ck-swg${e.on ? ' on' : ''}">${rot(`<line class="ck-lev" x1="-9" y1="0" x2="${e.on ? 9 : 6.5}" y2="${e.on ? 0 : -9}"/><circle class="ck-ct" cx="-9" cy="0" r="2.6"/><circle class="ck-ct" cx="9" cy="0" r="2.6"/>`)}</g>` +
            lab(ckLbl(e), e.on ? T('مغلق', 'closed') : T('مفتوح', 'open'));
        if (e.t === 'l') {
            const k = e.bad ? 0 : Math.min(1, i * i * LAMP_R / LAMP_P);
            return `<g class="ck-lampg${e.bad ? ' bad' : ''}">` + (k > 0.02 ? `<circle class="ck-glow" cx="${mx}" cy="${my}" r="${(12 + 9 * k).toFixed(1)}" style="fill-opacity:${(0.15 + 0.45 * k).toFixed(2)}"/>` : '') +
                `<circle class="ck-lamp" cx="${mx}" cy="${my}" r="10.5"${k > 0.02 ? ` style="fill:rgba(253,224,71,${(0.3 + 0.7 * k).toFixed(2)})"` : ''}/>` +
                `<path class="ck-x" d="M${mx - 7} ${my - 7}L${mx + 7} ${my + 7}M${mx - 7} ${my + 7}L${mx + 7} ${my - 7}"/></g>` + lab(ckLbl(e), e.bad ? T('محترق', 'burnt') : '', 'ck-cc');
        }
        if (e.t === 'd') {
            const c = LED_C[e.col || 0][0], on = !e.bad && i > 1e-6, k = Math.min(1, i / 0.02), sc = e.bad ? '#71717a' : c;
            return `<g class="ck-led${e.bad ? ' bad' : ''}">` + (on ? `<circle cx="${mx}" cy="${my}" r="${(10 + 8 * k).toFixed(1)}" style="fill:${c};fill-opacity:${(0.15 + 0.45 * k).toFixed(2)}"/>` : '') +
                rot(`<path class="ck-led-b" d="M-7 -8L-7 8L6 0Z" style="fill:${on ? c : 'var(--lab-solid)'};stroke:${sc}"/><line class="ck-led-bar" x1="6" y1="-8.5" x2="6" y2="8.5" style="stroke:${sc}"/>` +
                    `<path class="ck-ray" d="M-1 -10.5l3.5 -4.5M2.5 -15l-2.4 .2M2.5 -15l-.2 2.4M4 -9l3.5 -4.5M7.5 -13.5l-2.4 .2M7.5 -13.5l-.2 2.4" style="stroke:${on ? c : 'var(--faint)'}"/>`) +
                '</g>' + lab(ckLbl(e), e.bad ? T('محترق', 'burnt') : '', 'ck-cc');
        }
        if (e.t === 'A' || e.t === 'V') {
            const val = e.t === 'A' ? fmtS(ckClean(i, 1e-9), 'A') : fmtS(ckClean(R.sol.v(e.a) - R.sol.v(e.b), 1e-9), 'V');
            return `<circle class="ck-m" cx="${mx}" cy="${my}" r="10.5"/>${txt(mx, my + 4.2, e.t, 'ck-ml')}` + plus(-1) + lab(ckLbl(e), val, 'ck-rd');
        }
        return '';
    }
    const ckDesc = e => [ckTN(e), ckLbl(e), e.t === 'r' ? fmtR(rSpec(e.c).v) : e.t === 'e' ? sig(e.v) + ' V' : e.t === 's' ? (e.on ? T('مغلق', 'closed') : T('مفتوح', 'open')) : ''].filter(Boolean).join(' ');
    function ckBoardSVG(B, R) {
        const { c: C, r: Rw, g: G, p: P } = CK, Wd = 2 * P + (C - 1) * G, Ht = 2 * P + (Rw - 1) * G, sol = R.sol, mm = B.m;
        const wait = mm.next != null || B.pend != null;   // ننتظر نقطة: النقاط أكبر للضغط، والحواف ما تنضغط
        const deg = {}, occ = {};
        B.els.forEach(e => { deg[e.a] = (deg[e.a] || 0) + 1; deg[e.b] = (deg[e.b] || 0) + 1; occ[ckKey(e.a, e.b)] = e; });
        let s = svgOpen(Wd, Ht, T('لوحة بناء الدوائر', 'Circuit building board'), 'ck-board' + (CK_PLACE.includes(B.tool) ? ' placing' : '') + (wait ? ' wait' : ''));
        for (let x = 0; x < C; x++) s += txt(P + x * G, 11, 'ABCDEFGH'[x], 'ck-co');
        for (let y = 0; y < Rw; y++) s += txt(9, P + y * G + 3.5, String(y + 1), 'ck-co');
        for (let n = 0; n < CK_NN; n++) { const [x, y] = ckPos(n); s += `<circle class="ck-dot" cx="${x}" cy="${y}" r="1.9"/>`; }
        if (B.pend != null) { const [x, y] = ckPos(B.pend); s += `<path class="ck-guide" d="M${P} ${y}H${P + (C - 1) * G}M${x} ${P}V${P + (Rw - 1) * G}"/>`; }
        let w = '', fl = '', body = '';
        B.els.forEach(e => {
            const [xa, ya] = ckPos(e.a), [xb, yb] = ckPos(e.b), i = sol.I[e.id] || 0;
            if (e.t !== 'V' && Math.abs(i) > 5e-6) fl += flowP('ck' + e.id, [[xa, ya], [xb, yb]], i);   // تيار الفولتميتر الصغير (µA) ما يتحرك
            if (e.t === 'w') { w += `M${xa} ${ya}L${xb} ${yb}`; return; }
            const h = CK_HALF[e.t], ux = Math.sign(xb - xa), uy = Math.sign(yb - ya), mx = (xa + xb) / 2, my = (ya + yb) / 2;
            w += `M${xa} ${ya}L${mx - ux * h} ${my - uy * h}M${mx + ux * h} ${my + uy * h}L${xb} ${yb}`;
            body += ckBody(B, e, R);
        });
        s += W(w) + fl + body;
        Object.keys(deg).forEach(n => { if (deg[n] >= 3) { const [x, y] = ckPos(+n); s += dot(x, y); } });
        const se = ckSel(B);
        if (se) {
            const [xa, ya] = ckPos(se.a), [xb, yb] = ckPos(se.b), mx = (xa + xb) / 2, my = (ya + yb) / 2, hz = ya === yb;
            s += `<rect class="ck-sel" x="${hz ? mx - 22 : mx - 16}" y="${hz ? my - 16 : my - 22}" width="${hz ? 44 : 32}" height="${hz ? 32 : 44}" rx="9"/>`;
        }
        if (B.pend != null) { const [x, y] = ckPos(B.pend); s += `<circle class="ck-pend" cx="${x}" cy="${y}" r="8"/>`; }
        // المجسّان: يميلان بعيدًا عن بعض، والأسفل منهما بالعمود نفسه ينزل لتحت (حتى ما يغطي العنصر بينهما)، وبالصف الأول ينزلان حتى ما ينقصّان
        const probe = (n, red) => {
            if (n == null) return '';
            const o = red ? mm.blk : mm.red, same = o === n, col = o != null && !same && ckX(o) === ckX(n);
            const lean = (o != null && !same && !col ? (ckX(n) < ckX(o) ? -30 : 30) : ckX(n) < C / 2 ? -30 : 30) * (!red && same ? -1 : 1);
            const down = ckY(n) === 0 || (col && ckY(n) > ckY(o) && ckY(n) < Rw - 1);
            const [x, y] = ckPos(n), a = down ? 180 - lean : lean, sg = lean < 0 ? -1 : 1;
            return `<g class="probe ${red ? 'r' : 'b'}" transform="translate(${x} ${y}) rotate(${a})"><path class="pr-lead" d="M0 -38C0 -50 ${5 * sg} -56 ${12 * sg} -62"/>` +
                '<rect class="pr-body" x="-4.5" y="-38" width="9" height="29" rx="4"/><path class="pr-tip" d="M-1.8 -9L0 0L1.8 -9Z"/></g>';
        };
        s += probe(mm.blk, false) + probe(mm.red, true);
        // أماكن الضغط: النقاط، والحواف بين كل نقطتين متجاورتين
        for (let n = 0; n < CK_NN; n++) { const [x, y] = ckPos(n); s += `<g class="ck-n" data-n="${n}"><circle class="hit" cx="${x}" cy="${y}" r="${wait ? 20 : 12}"/></g>`; }
        if (!wait) for (let n = 0; n < CK_NN; n++) [n + 1, n + C].forEach(m => {
            if (m >= CK_NN || (m === n + 1 && ckX(n) === C - 1)) return;
            const e = occ[ckKey(n, m)], [xa, ya] = ckPos(n), hz = m === n + 1;
            s += `<g class="ck-e${e ? ' on' : ''}" data-e="${n}-${m}"${e ? ` role="button" tabindex="0" aria-label="${esc(ckDesc(e))}"` : ''}>` +
                `<rect class="hit" x="${hz ? xa + 12 : xa - 14}" y="${hz ? ya - 14 : ya + 12}" width="${hz ? G - 24 : 28}" height="${hz ? 28 : G - 24}" rx="7"/></g>`;
        });
        return s + '</svg>';
    }

    // ----- اللوحة الجانبية: خيارات الأداة، أو العنصر المختار، أو الأمثلة ودوائري والمشاركة -----
    function ckRdHTML(B, e, R) {
        const { v, i, p } = ckVals(B, e, R), b = (k, x) => `<span><i>${k}</i> <b>${x}</b></span>`;
        if (e.t === 'A' || e.t === 'w' || e.t === 's') return b('I', fmtS(i, 'A'));
        if (e.t === 'V') return b('V', fmtS(v, 'V'));
        return b('V', fmtS(v, 'V')) + b('I', fmtS(i, 'A')) + b('P', fmtS(p, 'W'));
    }
    function ckKitHTML(cur) {
        const key = cur.join();
        return `<div class="ee-kit ck-kit">${eeKit().map(k => {
            const r = rSpec(k.c), on = k.c.join() === key;
            return `<button class="ee-ki${on ? ' on' : ''}" data-kit="${k.id}" aria-pressed="${on}" aria-label="${esc(`${fmtR(r.v)} ${tolTxt(r.tol)} ${k.tag}`)}">` +
                `<svg class="lsv ee-mini" viewBox="0 0 64 20" aria-hidden="true"><path class="w" d="M1 10H63"/>${resC(32, 10, k.c, 0, { len: 42, h: 13 })}</svg>` +
                `<b class="ltr">${fmtR(r.v)}</b><span class="ltr">${tolTxt(r.tol)}</span>${k.tag ? `<em>${k.tag}</em>` : ''}</button>`;
        }).join('')}</div>`;
    }
    const ckMakeHTML = () => `<h4 class="lab-h ee-kh">${T('اصنع مقاومة', 'Make a resistor')}</h4>
        <div class="ee-rev-f ck-make">
            <input class="inp ltr" type="number" inputmode="decimal" min="0" step="any" placeholder="${T('مثلًا 2.5', 'e.g. 2.5')}" aria-label="${T('القيمة', 'Value')}" data-mv>
            <select class="inp" aria-label="${T('الوحدة', 'Unit')}" data-mu><option value="1">Ω</option><option value="1000" selected>kΩ</option><option value="1000000">MΩ</option></select>
            <select class="inp" aria-label="${T('السماحية', 'Tolerance')}" data-mt>${TOL_ORDER.map(k => `<option value="${k}">${tolTxt(TOL[k])} · ${bandName(k)}</option>`).join('')}</select>
            <button class="btn sm" data-act="make">${I('plus')} ${T('اصنعها وضعها في العلبة', 'Make it and add it to the box')}</button>
        </div>
        <p class="faint ee-note">${T('أو اصنعها بالألوان من', 'Or build it from its colors in')} <a href="#/lab/eelab" data-act="colors">${T('ألوان المقاومة', 'Color code')}</a>${T('، وستجدها في هذه العلبة.', ', and you will find it in this box.')}</p>`;
    const ckRealHTML = B => `<h4 class="lab-h ee-kh">${T('قيم المقاومات', 'Resistor values')}</h4>` +
        segBtns('mini ck-real', [[0, T('المكتوبة عليها', 'As marked')], [1, T('الحقيقية', 'Real')]], B.real ? 1 : 0) +
        `<p class="faint ee-note">${T('الحقيقية تختلف قليلًا عن المكتوبة ضمن سماحيتها، مثل مقاومات المختبر.', 'Real values differ slightly from the marked ones, within their tolerance, like lab resistors.')}</p>`;
    const ckLedSeg = cur => segBtns('mini ck-dcol', LED_C.map((c, k) => [k, c[1]]), cur);
    function ckToolHTML(B) {
        const h = (t, p) => `<h4 class="lab-h">${t}</h4><p class="ck-p">${p}</p>`;
        const place = T('اضغط بين نقطتين متجاورتين لتضعه بينهما، أو اضغط نقطة ثم نقطة أخرى في السطر أو العمود نفسه فيمتد بينهما بأسلاك.', 'Tap between two neighbouring dots to put it there, or tap a dot and then another one on the same row or column to stretch it between them with wires.');
        switch (B.tool) {
            case 'w': return h(T('سلك', 'Wire'), T('اضغط بين نقطتين متجاورتين لتصل بينهما بسلك، أو اضغط نقطة ثم نقطة أخرى في السطر أو العمود نفسه لسلك طويل. كل الأطراف التي على النقطة نفسها متصلة.', 'Tap between two neighbouring dots to join them with a wire, or tap a dot and then another one on the same row or column for a long wire. Everything on the same dot is connected.'));
            case 'r': return h(T('مقاومة', 'Resistor'), T('اختر قيمتها من العلبة أو اصنع مقاومة جديدة، ثم ضعها على اللوحة. ', 'Pick its value from the box or make a new one, then put it on the board. ') + place) +
                `<h4 class="lab-h ee-kh">${T('علبة المقاومات', 'Resistor box')}</h4>` + ckKitHTML(B.rc) + ckMakeHTML() + ckRealHTML(B);
            case 'e': return h(T('مصدر جهد مستمر', 'DC voltage source'), T('اللوح الطويل هو الموجب (+). بالضغط بين نقطتين يكون الموجب يمينًا أو فوق، وبالضغط على نقطتين يكون جهة النقطة الثانية. يحدّ تياره عند 1 A.', 'The long plate is the positive (+). Tapping between two dots puts + to the right or top; tapping two dots puts it toward the second dot. Its current is limited to 1 A.')) +
                slider('ev', T('جهد المصدر الجديد', 'New source voltage') + ' V', 0, 30, 0.5, B.ev);
            case 's': return h(T('مفتاح', 'Switch'), T('يوضع مفتوحًا، واضغطه على اللوحة ليُغلق أو يُفتح. ', 'It is placed open; tap it on the board to close or open it. ') + place);
            case 'l': return h(T('مصباح', 'Lamp'), T('مصباح 6 V بقدرة 0.36 W: يضيء حسب القدرة التي يأخذها، ويحترق إذا زاد جهده كثيرًا عن 6 V. ', 'A 6 V, 0.36 W lamp: it shines according to the power it takes, and burns out far above 6 V. ') + place);
            case 'd': return h(T('ثنائي ضوئي (LED)', 'LED'), T('يمر التيار فيه باتجاه السهم فقط (من الأنود إلى الكاثود)، ويحتاج مقاومة على التوالي وإلا احترق. ', 'Current flows only in the arrow’s direction (anode to cathode), and it needs a series resistor or it burns out. ') + place) +
                `<h4 class="lab-h ee-kh">${T('لونه', 'Colour')}</h4>` + ckLedSeg(B.dc);
            case 'A': return h(T('أميتر', 'Ammeter'), T('يقيس التيار ويوصل على التوالي: افتح الدائرة وضعه مكان سلك. مقاومته شبه صفر، وطرفه (+) جهة دخول التيار. ', 'It measures current and goes in series: open the circuit and put it in place of a wire. Its resistance is almost zero, and its (+) end is where current enters. ') + place);
            case 'V': return h(T('فولتميتر', 'Voltmeter'), T('يقيس الجهد ويوصل على التوازي بين طرفي العنصر. مقاومته كبيرة جدًا (10 MΩ)، وطرفه (+) جهة الجهد الأعلى. ', 'It measures voltage and goes in parallel across the component. Its resistance is very high (10 MΩ), and its (+) end goes to the higher potential. ') + place);
            case 'x': return h(T('ممحاة', 'Eraser'), T('اضغط أي عنصر أو سلك لتمسحه، وزر «تراجع» يعيده.', 'Tap any component or wire to erase it; “Undo” brings it back.'));
            default: return h(T('ابنِ دائرتك', 'Build your circuit'), T('اختر أداة من الأعلى وضع العناصر على اللوحة، أو افتح «أمثلة». اضغط أي عنصر لترى جهده وتياره وتعدّله، والمفتاح يُفتح ويُغلق بالضغط.', 'Pick a tool above and put components on the board, or open “Examples”. Tap any component to see and edit its voltage and current; tap a switch to open or close it.')) + ckRealHTML(B);
        }
    }
    function ckElHTML(B, e, R) {
        const btn = (act, t, cls) => `<button class="btn sm${cls ? ' ' + cls : ''}" data-act="${act}">${t}</button>`;
        let h = `<h4 class="lab-h">${ckTN(e)} <span class="ltr">${ckLbl(e)}</span></h4><div class="ck-rd ltr" data-rd>${ckRdHTML(B, e, R)}</div>`, acts = '';
        if (e.t === 'r') {
            const r = rSpec(e.c);
            h += `<div class="ck-rinfo"><svg class="lsv ck-rbig" viewBox="0 0 120 30" aria-hidden="true"><path class="ee-leg" d="M2 15H118"/>${resC(60, 15, e.c, 0, { len: 76, h: 22 })}</svg>` +
                `<p class="ck-p"><b class="ltr">${fmtR(r.v)} ${tolTxt(r.tol)}</b> · ${colorsTxt(e.c)}${B.real ? ` · ${T('الحقيقية', 'actual')} <span class="ltr">${fmtR(ckR(e, true))}</span>` : ''}</p></div>` +
                `<h4 class="lab-h ee-kh">${T('غيّر قيمتها من العلبة', 'Change it from the resistor box')}</h4>` + ckKitHTML(e.c) + ckMakeHTML();
        } else if (e.t === 'e') {
            h += slider('sv', T('جهد المصدر', 'Source voltage') + ' V', 0, 30, 0.5, e.v);
            const st = R.sol.src[e.id];
            if (e.on && st && st !== 'cv') h += `<p class="ee-tip">${I('bulb')}<span>${T('المصدر وصل حد التيار (1 A) فنزل جهده (وضع CC): هناك قصر أو مقاومة صغيرة جدًا.', 'The source hit its 1 A limit and its voltage dropped (CC mode): there is a short circuit or a very small resistance.')}</span></p>`;
            acts += btn('pwr', e.on ? T('أطفئ المصدر', 'Turn it off') : T('شغّل المصدر', 'Turn it on'), e.on ? 'ghost' : '') + btn('flip', T('اعكس القطبية', 'Reverse polarity'), 'ghost');
        } else if (e.t === 's') acts += btn('tog', e.on ? T('افتح المفتاح', 'Open the switch') : T('أغلق المفتاح', 'Close the switch'));
        else if (e.t === 'l') {
            const k = Math.round(Math.min(1, ckVals(B, e, R).p / LAMP_P) * 100);
            h += `<p class="ck-p">${T('مصباح 6 V بقدرة 0.36 W (مقاومته 100 Ω). ', 'A 6 V, 0.36 W lamp (100 Ω). ')}${e.bad ? T('محترق: بدّله بعد إصلاح الدائرة.', 'Burnt out: replace it after fixing the circuit.') : T(`إضاءته ${k}%.`, `Brightness ${k}%.`)}</p>`;
            if (e.bad) acts += btn('fix', T('بدّل المصباح', 'Replace the lamp'));
        } else if (e.t === 'd') {
            const vf = LED_C[e.col || 0][2];
            h += ckLedSeg(e.col || 0) + `<p class="ck-p">${T(`جهده الأمامي نحو <span class="ltr">${vf} V</span>، ويضيء إذا كان الأنود (المثلث) جهة الموجب. يتحمّل نحو <span class="ltr">20 mA</span> ويحترق فوق <span class="ltr">50 mA</span>.`, `Its forward voltage is about ${vf} V, and it lights when the anode (triangle side) faces the positive. It takes about 20 mA and burns out above 50 mA.`)}${e.bad ? ' ' + T('<b>محترق</b>: بدّله بعد إصلاح الدائرة.', '<b>Burnt out</b>: replace it after fixing the circuit.') : ''}</p>`;
            if (e.bad) acts += btn('fix', T('بدّل الـ LED', 'Replace the LED'));
            acts += btn('flip', T('اعكس اتجاهه', 'Reverse it'), 'ghost');
        } else if (e.t === 'A' || e.t === 'V') acts += btn('flip', T('اعكس طرفيه', 'Swap its ends'), 'ghost');
        acts += btn('del', T('احذف', 'Delete'), 'ghost') + btn('desel', T('تم', 'Done'), 'ghost');
        return h + `<div class="btns ck-ebtns">${acts}</div>`;
    }
    const ckBack2 = () => `<div class="btns ck-close"><button class="btn sm ghost" data-act="close">${T('رجوع', 'Back')}</button></div>`;
    const ckExHTML = () => `<h4 class="lab-h">${T('أمثلة جاهزة', 'Ready-made examples')}</h4><p class="ck-p">${T('افتح مثالًا وعدّل عليه كما تريد. لوحتك الحالية تعود بزر «تراجع».', 'Open an example and change it as you like. “Undo” brings back your current board.')}</p>
        <div class="ck-exs">${CK_EX.map(([id, t, d]) => `<button class="ck-ex" data-ex="${id}"><b>${t}</b><span>${d}</span></button>`).join('')}</div>` + ckBack2();
    const ckMy = () => { const L = lsGet(CK_MY); return Array.isArray(L) ? L.filter(x => x && typeof x.n === 'string' && typeof x.c === 'string').slice(0, 30) : []; };
    const ckParts = n => T(n === 1 ? 'عنصر واحد' : n === 2 ? 'عنصران' : n <= 10 ? `${n} عناصر` : `${n} عنصرًا`, n === 1 ? '1 part' : `${n} parts`);
    function ckMyHTML() {
        const L = ckMy(), day = t => { const d = new Date(t); return isNaN(d) ? '' : `<span class="ltr">${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}</span> · `; };
        return `<h4 class="lab-h">${T('دوائري المحفوظة', 'My saved circuits')}</h4>
            <div class="ck-save"><input class="inp" maxlength="40" data-myname placeholder="${T(`دائرة ${L.length + 1}`, `Circuit ${L.length + 1}`)}" aria-label="${T('اسم الدائرة', 'Circuit name')}"><button class="btn sm" data-act="save">${T('احفظ اللوحة الحالية', 'Save the current board')}</button></div>
            ${L.length ? `<div class="ck-myl">${L.map((x, i) => `<div class="ck-myr"><span class="ck-myt"><b>${esc(x.n)}</b><small>${day(x.t)}${ckParts(x.c.split('_').slice(1).filter(z => z[0] !== 'w').length)}</small></span>` +
                `<button class="btn sm" data-open="${i}">${T('افتح', 'Open')}</button><button class="btn sm ghost" data-delmy="${i}" aria-label="${esc(T('احذف', 'Delete') + ' ' + x.n)}">${T('احذف', 'Delete')}</button></div>`).join('')}</div>`
                : `<p class="faint ck-p">${T('لم تحفظ دوائر بعد. الدوائر تُحفظ في هذا الجهاز فقط.', 'No saved circuits yet. Circuits are saved on this device only.')}</p>`}` + ckBack2();
    }
    function ckShareHTML(B) {
        if (!B.els.length) return `<h4 class="lab-h">${T('شارك دائرتك', 'Share your circuit')}</h4><p class="ck-p">${T('اللوحة فارغة: ابنِ دائرة أولًا.', 'The board is empty: build a circuit first.')}</p>` + ckBack2();
        const url = location.href.split('#')[0] + '#/lab/build/' + ckEncode(B.els);
        return `<h4 class="lab-h">${T('شارك دائرتك', 'Share your circuit')}</h4><p class="ck-p">${T('من يفتح هذا الرابط من زملائك يرى الدائرة نفسها ويعدّل عليها في جهازه.', 'Classmates who open this link get the same circuit and can edit it on their own device.')}</p>
            <input class="inp ltr ck-link" readonly value="${esc(url)}" data-link aria-label="${T('رابط الدائرة', 'Circuit link')}">
            <div class="btns ck-close"><button class="btn sm" data-act="copy">${T('انسخ الرابط', 'Copy the link')}</button>${navigator.share ? `<button class="btn sm ghost" data-act="sys">${T('أرسله', 'Send it')}</button>` : ''}<button class="btn sm ghost" data-act="close">${T('رجوع', 'Back')}</button></div>`;
    }
    function ckPanelHTML(B, R) {
        if (B.panel === 'ex') return ckExHTML();
        if (B.panel === 'my') return ckMyHTML();
        if (B.panel === 'share') return ckShareHTML(B);
        const e = ckSel(B);
        return e ? ckElHTML(B, e, R) : ckToolHTML(B);
    }
    // ----- النتائج: تنبيهات وجدول جهد وتيار وقدرة كل عنصر -----
    function ckResHTML(B, R) {
        const s = R.sol, els = B.els, tips = [], L = x => `<span class="ltr">${x}</span>`;
        const tip = t => `<p class="ee-tip">${I('bulb')}<span>${t}</span></p>`;
        if (!els.length) return tip(T('اللوحة فارغة: اختر أداة من الأعلى وابدأ، أو افتح «أمثلة» تحت اللوحة.', 'The board is empty: pick a tool above and start, or open “Examples” under the board.'));
        const srcs = els.filter(e => e.t === 'e');
        if (!srcs.length) tips.push(T('لا يوجد مصدر جهد بعد: أضف مصدرًا ليمر التيار.', 'There is no voltage source yet: add one so current can flow.'));
        else if (!srcs.some(e => e.on)) tips.push(T('المصادر كلها مطفأة.', 'All the sources are off.'));
        let flowing = false, rev = false;
        els.forEach(e => {
            const { v, i, p } = ckVals(B, e, R), nm = L(ckLbl(e));
            if (Math.abs(i) > 1e-9 && e.t !== 'V') flowing = true;
            if (e.t === 'e' && e.on && s.src[e.id] !== 'cv') tips.push(T(`${nm} وصل حد التيار (1 A) فنزل جهده إلى ${L(fmt(Math.abs(v), 'V'))}: هناك قصر أو مقاومة صغيرة جدًا.`, `${nm} hit its 1 A current limit and its voltage dropped to ${L(fmt(Math.abs(v), 'V'))}: there is a short circuit or a very small resistance.`));
            if (e.t === 'r' && Math.abs(p) > 0.25) tips.push(T(`${nm} تسخن: قدرتها ${L(fmt(p, 'W'))} أكبر من ربع واط.`, `${nm} is getting hot: ${L(fmt(p, 'W'))} is more than a quarter watt.`));
            if ((e.t === 'd' || e.t === 'l') && e.bad) tips.push(T(`${nm} محترق: اضغطه وبدّله بعد إصلاح الدائرة.`, `${nm} is burnt out: tap it and replace it after fixing the circuit.`));
            if (e.t === 'd' && !e.bad && v < -0.5 && (rev = true)) tips.push(T(`${nm} معكوس فلا يضيء: يمر التيار فيه من الأنود إلى الكاثود فقط.`, `${nm} is reversed, so it does not light: current only flows from anode to cathode.`));
        });
        els.filter(e => e.t === 'V').forEach(e => {   // فولتميتر على التوالي: يمر فيه تيار مصدر كامل (صغير جدًا)
            const iv = Math.abs(s.I[e.id] || 0);
            if (iv > 1e-8 && srcs.some(x => x.on && Math.abs(Math.abs(s.I[x.id] || 0) - iv) < iv * 0.02)) tips.push(T(`${L(ckLbl(e))} موصول على التوالي فقطع التيار تقريبًا: الفولتميتر يوصل على التوازي بين طرفي العنصر.`, `${L(ckLbl(e))} is in series and almost stops the current: a voltmeter goes in parallel across the component.`));
        });
        if (srcs.some(e => e.on) && !flowing && !rev) tips.push(T('لا يمر تيار: الدائرة مفتوحة. تأكد أن كل الأطراف موصولة وأن المفاتيح مغلقة.', 'No current flows: the circuit is open. Check that every end is connected and the switches are closed.'));
        let h = tips.map(tip).join('');
        const rows = els.filter(e => e.t !== 'w' && e.t !== 's').sort((a, b) => 'erldAV'.indexOf(a.t) - 'erldAV'.indexOf(b.t) || a.n - b.n);
        if (rows.length) {
            let ps = 0, pl = 0;
            h += `<table class="lab-tbl ck-tbl" dir="ltr"><tr><th></th><th>V</th><th>I</th><th>P</th></tr>` + rows.map(e => {
                const { v, i, p } = ckVals(B, e, R), m = e.t === 'A' || e.t === 'V';
                if (e.t === 'e') ps += p; else if (!m) pl += p;
                return `<tr${e.id === B.sel ? ' class="on"' : ''}><td><b>${ckLbl(e)}</b></td><td>${e.t === 'A' ? '—' : fmtS(v, 'V')}</td><td>${e.t === 'V' ? '—' : fmtS(i, 'A')}</td><td>${m ? '—' : fmtS(p, 'W')}</td></tr>`;
            }).join('') + '</table>';
            if (ps > 1e-9) h += `<p class="faint ck-pw">${T(`حفظ القدرة: المصادر تعطي ${L(fmt(ps, 'W'))}، والعناصر تستهلك ${L(fmt(pl, 'W'))}.`, `Power balance: the sources give ${L(fmt(ps, 'W'))} and the components use ${L(fmt(pl, 'W'))}.`)}</p>`;
        }
        return h;
    }
    function ckTip(B) {
        const mm = B.m;
        if (mm.next) return mm.next === 'red' ? T('اضغط النقطة التي تريد تركيب المجس الأحمر عليها.', 'Tap the dot for the red probe.') : T('اضغط النقطة التي تريد تركيب المجس الأسود عليها.', 'Tap the dot for the black probe.');
        if (B.pend != null) return T(`اخترت النقطة ${ckName(B.pend)}: اضغط نقطة ثانية في السطر أو العمود نفسه، أو اضغطها مرة أخرى للإلغاء.`, `Dot ${ckName(B.pend)} picked: tap another dot on the same row or column, or tap it again to cancel.`);
        if (B.tool === 'sel') return T('اضغط أي عنصر لترى قيمه وتعدّله. المفتاح يُفتح ويُغلق بالضغط.', 'Tap any component to see and edit its values. Tap a switch to open or close it.');
        if (B.tool === 'x') return T('اضغط العنصر الذي تريد مسحه.', 'Tap the component you want to erase.');
        return T(`اضغط بين نقطتين متجاورتين لتضع ${CK_T[B.tool][0]}، أو نقطة ثم نقطة ثانية في السطر نفسه.`, `Tap between two neighbouring dots to place a ${CK_T[B.tool][0]}, or tap a dot and then another on the same line.`);
    }
    function ckMake(B, panel, el) {
        const v = parseFloat(panel.querySelector('[data-mv]').value) * +panel.querySelector('[data-mu]').value, t = +panel.querySelector('[data-mt]').value;
        const c = toBands(v, [10, 11, -1].includes(t) ? 4 : 5, t);
        if (!c || !ckBandsOk(c)) { toast(T('اكتب قيمة صحيحة (مثل 2.5 kΩ).', 'Enter a valid value (e.g. 2.5 kΩ).')); return false; }
        const { same } = kitAdd(c), r = rSpec(c);
        B.rc = c.slice();
        if (el && el.t === 'r') ckDo(B, () => { el.c = c.slice(); }); else ckSave(B);
        toast(T(`${same ? 'موجودة في العلبة' : 'صُنعت'}: ${fmtR(r.v)} ${tolTxt(r.tol)} (${colorsTxt(c)}).`, `${same ? 'Already in the box' : 'Made'}: ${fmtR(r.v)} ${tolTxt(r.tol)} (${colorsTxt(c)}).`), 4000);
        return true;
    }
    function ckSaveMy(B, panel) {
        if (!B.els.length) { toast(T('اللوحة فارغة.', 'The board is empty.')); return false; }
        const inp = panel.querySelector('[data-myname]'), n = ((inp && inp.value) || '').trim().slice(0, 40) || (inp && inp.placeholder) || T('دائرتي', 'My circuit');
        const L = ckMy().filter(x => x.n !== n);
        L.unshift({ n, c: ckEncode(B.els), t: Date.now() });
        lsSet(CK_MY, L.slice(0, 30));
        if (inp) inp.value = '';
        toast(T(`حُفظت «${n}» في جهازك.`, `“${n}” saved on this device.`));
        return true;
    }
    function ckShare(panel, act) {
        const inp = panel.querySelector('[data-link]'), url = inp ? inp.value : '';
        if (!url) return;
        if (act === 'sys' && navigator.share) { navigator.share({ title: T('دائرتي من مختبر الدوائر', 'My circuit from the circuit lab'), url }).catch(() => {}); return; }
        const done = () => toast(T('نُسخ الرابط.', 'Link copied.')), pick = () => { inp.focus(); inp.select(); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, pick);
        else { pick(); try { if (document.execCommand('copy')) done(); } catch (x) { /* */ } }
    }

    // ----- الصفحة -----
    const CK_ICON = {
        sel: '<path d="M5.5 3.5l13 7.5-5.6 1.6 3.6 6.2-2.6 1.5-3.6-6.2-4.3 4z"/>',
        w: '<circle cx="4.5" cy="12" r="2"/><circle cx="19.5" cy="12" r="2"/><path d="M6.5 12h11"/>',
        r: '<path d="M1.5 12h3.5l1.6-4 3 8 3-8 3 8 1.6-4h4.3"/>',
        e: '<path d="M2 12h7.5M14.5 12H22M9.5 5.5v13"/><path d="M14.5 8.5v7" stroke-width="3.6"/><path d="M17.5 4h3.5M19.25 2.25v3.5"/>',
        s: '<circle cx="5" cy="15" r="1.8"/><circle cx="19" cy="15" r="1.8"/><path d="M1.5 15h1.7M20.8 15h1.7M6.6 14l11-6"/>',
        l: '<circle cx="12" cy="12" r="7"/><path d="M7 7l10 10M17 7L7 17M1.5 12H5M19 12h3.5"/>',
        d: '<path d="M2 13h5M16 13h6M7 7.5v11l9-5.5zM16 7.5v11M12 6l2.5-3M15.5 7.5l2.5-3"/>',
        A: '<circle cx="12" cy="12" r="8.5"/><path d="M8.7 16l3.3-8 3.3 8M9.9 13.2h4.2"/>',
        V: '<circle cx="12" cy="12" r="8.5"/><path d="M8.7 8l3.3 8 3.3-8"/>',
        x: '<path d="M15.5 4l5 5-9.5 9.5H6l-3-3zM11.5 8l5 5M10 20.5h10"/>'
    };
    const CK_TOOLS = [['sel', T('تحديد', 'Select')], ['w', T('سلك', 'Wire')], ['r', T('مقاومة', 'Resistor')], ['e', T('مصدر', 'Source')], ['s', T('مفتاح', 'Switch')],
        ['l', T('مصباح', 'Lamp')], ['d', 'LED'], ['A', T('أميتر', 'Ammeter')], ['V', T('فولتميتر', 'Voltmeter')], ['x', T('ممحاة', 'Eraser')]];
    function ckPage(view, extra) {
        const B = ckState(), mm = B.m;
        let msg = '';
        if (extra && extra[0]) {   // دائرة من رابط مشاركة: تحل محل اللوحة (والسابقة ترجع بالتراجع)
            const els = ckDecode(extra[0]);
            if (els && els.length) {
                ckDo(B, () => ckLoad(B, els));
                Object.assign(B, { sel: null, panel: '' });
                Object.assign(mm, { red: null, blk: null });
                msg = T('فُتحت الدائرة من الرابط. لوحتك السابقة تعود بزر «تراجع».', 'Circuit opened from the link. “Undo” brings back your previous board.');
            } else msg = T('رابط الدائرة غير صحيح.', 'The circuit link is not valid.');
            try { history.replaceState(null, '', '#/lab/build'); } catch (e) { /* */ }
        }
        B.pend = null; mm.next = null;
        view.innerHTML = `
            <div class="ck-tools" role="toolbar" aria-label="${T('الأدوات', 'Tools')}">${CK_TOOLS.map(([id, t]) => `<button class="ck-tool" data-tool="${id}" aria-pressed="false">${ic(CK_ICON[id])}<span>${t}</span></button>`).join('')}</div>
            <div class="lab-cols ck-cols">
                <div class="lab-main">
                    <div class="card lab-bench ck-bcard">
                        <div data-board></div>
                        <p class="faint lab-hint" data-tip></p>
                        <div class="btns ck-acts">
                            <button class="btn sm ghost" data-act="undo">${IC.undo}${T('تراجع', 'Undo')}</button><button class="btn sm ghost" data-act="redo">${IC.redo}${T('إعادة', 'Redo')}</button>
                            <button class="btn sm ghost" data-act="clear">${T('مسح', 'Clear')}</button><button class="btn sm ghost" data-act="ex">${T('أمثلة', 'Examples')}</button>
                            <button class="btn sm ghost" data-act="my">${T('دوائري', 'My circuits')}</button><button class="btn sm ghost" data-act="share">${T('مشاركة', 'Share')}</button>
                        </div>
                    </div>
                    <div class="card lab-ctl ck-panel" data-panel></div>
                </div>
                <div class="lab-side">
                    <div class="card ee-meter ck-meter">
                        <div data-meter></div>
                        ${segBtns('mini ee-fn', [['off', T('إطفاء', 'Off')], ['V', T('جهد V', 'Volts V')], ['A', T('تيار A', 'Amps A')], ['R', T('مقاومة Ω', 'Ohms Ω')]], dialAt(mm.dial).f)}
                        <div class="chips ee-rng" data-rng></div>
                        <div class="ee-probes ck-probes">
                            <button class="ee-pr r" data-pr="red"><i></i>${T('المجس الأحمر', 'Red probe')}<b class="ltr" data-at="red"></b></button>
                            <button class="ee-pr b" data-pr="blk"><i></i>${T('المجس الأسود', 'Black probe')}<b class="ltr" data-at="blk"></b></button>
                            <button class="btn sm ghost" data-act="unplug">${T('افصلهما', 'Unplug')}</button>
                            <button class="btn sm danger" data-act="fuse" hidden>${T('بدّل الفيوز', 'Replace the fuse')}</button>
                        </div>
                    </div>
                    ${results()}
                    <div class="card lab-res" data-res></div>
                    ${idea(T('مختبر مفتوح: ابنِ أي دائرة تريدها. كل الأطراف التي تقع على النقطة نفسها متصلة، ومقاومة السلك صفر. المصدر يحدّ تياره عند 1 A، والأميتر يوصل على التوالي والفولتميتر على التوازي، والأوميتر يحتاج المصادر مطفأة. الدائرة تُحفظ في جهازك تلقائيًا، ويمكنك حفظ أكثر من دائرة في «دوائري» أو مشاركتها مع زملائك برابط.',
                        'An open lab: build any circuit you like. Everything on the same dot is connected, and wires have zero resistance. Sources limit their current to 1 A; the ammeter goes in series and the voltmeter in parallel, and the ohmmeter needs the sources off. The circuit is saved on your device automatically; keep more circuits in “My circuits” or share one with classmates by link.'))}
                </div>
            </div>`;
        const $ = q => view.querySelector(q);
        const board = $('[data-board]'), panel = $('[data-panel]'), meter = $('[data-meter]'), res = $('[data-res]'), rng = $('[data-rng]');
        const FORM = ['data-mv', 'data-mu', 'data-mt', 'data-myname'], smooth = () => (motionOn() ? 'smooth' : 'auto');
        const upd = keep => {
            let R = ckRun(B);
            const ev = ckBurn(B, R);
            if (ev.length) { ckSave(B); R = ckRun(B); toast(ev.join(' '), 6000); }
            board.innerHTML = ckBoardSVG(B, R);
            meter.innerHTML = eeMeterSVG(mm, R.m);
            const e = ckSel(B);
            if (keep) { const rd = panel.querySelector('[data-rd]'); if (rd && e) rd.innerHTML = ckRdHTML(B, e, R); }
            else {   // نحتفظ باللي كتبه الطالب بالخانات
                const vals = {};
                FORM.forEach(a => { const x = panel.querySelector(`[${a}]`); if (x) vals[a] = x.value; });
                panel.innerHTML = ckPanelHTML(B, R);
                FORM.forEach(a => { const x = panel.querySelector(`[${a}]`); if (x && vals[a] != null) x.value = vals[a]; });
            }
            out(panel, 'ev', fmt(B.ev, 'V'));
            if (e && e.t === 'e') out(panel, 'sv', fmt(e.v, 'V'));
            res.innerHTML = ckResHTML(B, R);
            $('[data-tip]').textContent = ckTip(B);
            view.querySelectorAll('.ck-tool').forEach(b => { const on = b.getAttribute('data-tool') === B.tool; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
            view.querySelectorAll('[data-pr]').forEach(b => { const on = mm.next === b.getAttribute('data-pr'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
            $('[data-at="red"]').textContent = mm.red == null ? '—' : ckName(mm.red);
            $('[data-at="blk"]').textContent = mm.blk == null ? '—' : ckName(mm.blk);
            $('.ee-fn').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.getAttribute('data-v') === R.m.p.f));
            rng.hidden = R.m.p.f === 'off';
            rng.innerHTML = EE_DIAL.filter(q => q.f === R.m.p.f).sort((a, b) => a.fs - b.fs).map(q => `<button class="ltr${q.id === R.m.p.id ? ' on' : ''}" data-rg="${q.id}">${rangeName(q)}</button>`).join('');
            $('[data-act="fuse"]').hidden = mm.fuse;
            $('[data-act="undo"]').disabled = !B.hist.length;
            $('[data-act="redo"]').disabled = !B.fut.length;
            view.querySelectorAll('.ck-acts [data-act]').forEach(b => { const a = b.getAttribute('data-act'); b.classList.toggle('on', a === B.panel); });
            startFlow();
        };
        // اللوحة
        const tap = (t, key) => {
            const n = t.closest('[data-n]'), ed = t.closest('[data-e]');
            if (n) ckTapNode(B, +n.getAttribute('data-n'));
            else if (ed) ckTapEdge(B, ed.getAttribute('data-e'));
            else { B.pend = null; mm.next = null; if (B.tool === 'sel' || B.tool === 'x') B.sel = null; }
            upd();
            if (key && ed) { const f = board.querySelector(`[data-e="${ed.getAttribute('data-e')}"]`); if (f) f.focus(); }
        };
        board.addEventListener('click', e => tap(e.target, false));
        board.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('[data-e]')) { e.preventDefault(); tap(e.target, true); } });
        $('.ck-tools').addEventListener('click', e => {
            const b = e.target.closest('[data-tool]');
            if (!b) return;
            Object.assign(B, { tool: b.getAttribute('data-tool'), pend: null, sel: null, panel: '' });
            mm.next = null;
            upd();
        });
        $('.ck-acts').addEventListener('click', e => {
            const b = e.target.closest('[data-act]');
            if (!b) return;
            const a = b.getAttribute('data-act');
            B.pend = null;
            if (a === 'undo') ckBack(B, B.hist, B.fut);
            else if (a === 'redo') ckBack(B, B.fut, B.hist);
            else if (a === 'clear') { if (B.els.length) { ckDo(B, () => { B.els = []; }); B.sel = null; toast(T('مُسحت اللوحة. زر «تراجع» يعيدها.', 'Board cleared. “Undo” brings it back.')); } }
            else { B.panel = B.panel === a ? '' : a; B.sel = null; }
            upd();
            if (B.panel) panel.scrollIntoView({ block: 'nearest', behavior: smooth() });
        });
        // اللوحة الجانبية
        panel.addEventListener('click', e => {
            const q = s => e.target.closest(s), el = ckSel(B);
            const kit = q('[data-kit]'), sg = q('.ck-dcol button[data-v], .ck-real button[data-v]'), ex = q('[data-ex]'), op = q('[data-open]'), dm = q('[data-delmy]'), a = q('[data-act]');
            if (kit) {
                const kd = eeKind(kit.getAttribute('data-kit'));
                if (!kd) return;
                B.rc = kd.c.slice();
                if (el && el.t === 'r') ckDo(B, () => { el.c = kd.c.slice(); }); else ckSave(B);
            } else if (sg) {
                const v = +sg.getAttribute('data-v');
                if (sg.closest('.ck-real')) { B.real = v === 1; ckSave(B); }
                else if (el && el.t === 'd') ckDo(B, () => { el.col = v; });
                else { B.dc = v; ckSave(B); }
            } else if (ex || op) {
                const x = op ? ckMy()[+op.getAttribute('data-open')] : null, els = ex ? ckEx(ex.getAttribute('data-ex')) : x ? ckDecode(x.c) : null;
                if (!els) return;
                ckDo(B, () => ckLoad(B, els));
                Object.assign(B, { sel: null, panel: '' });
                Object.assign(mm, { red: null, blk: null, next: null });
                toast(x ? T(`فُتحت «${x.n}». لوحتك السابقة تعود بزر «تراجع».`, `Opened “${x.n}”. “Undo” brings back your previous board.`) : T('فُتح المثال. لوحتك السابقة تعود بزر «تراجع».', 'Example opened. “Undo” brings back your previous board.'));
                board.scrollIntoView({ block: 'nearest', behavior: smooth() });
            } else if (dm) {
                const L = ckMy(), k = +dm.getAttribute('data-delmy'), x = L[k];
                if (!x || !confirm(T(`حذف «${x.n}» من دوائرك؟`, `Delete “${x.n}” from your circuits?`))) return;
                L.splice(k, 1);
                lsSet(CK_MY, L);
            } else if (a) {
                const act = a.getAttribute('data-act');
                if (act === 'colors') { S.eex = 'colors'; return; }   // الرابط نفسه يفتح صفحة الألوان
                if (act === 'copy' || act === 'sys') { ckShare(panel, act); return; }
                if (act === 'make') { if (!ckMake(B, panel, el)) return; }
                else if (act === 'save') { if (!ckSaveMy(B, panel)) return; }
                else if (act === 'close') B.panel = '';
                else if (act === 'desel') B.sel = null;
                else if (el && act === 'del') { ckDo(B, () => { B.els = B.els.filter(x => x !== el); }); B.sel = null; }
                else if (el && act === 'flip') ckDo(B, () => { [el.a, el.b] = [el.b, el.a]; });
                else if (el && (act === 'pwr' || act === 'tog')) ckDo(B, () => { el.on = !el.on; });
                else if (el && act === 'fix') ckDo(B, () => { el.bad = false; });
                else return;
            } else return;
            upd();
        });
        panel.addEventListener('keydown', e => {
            if (e.key !== 'Enter') return;
            const f = e.target.closest('[data-mv], [data-myname]');
            if (!f) return;
            e.preventDefault();
            const b = panel.querySelector(f.hasAttribute('data-mv') ? '[data-act="make"]' : '[data-act="save"]');
            if (b) b.click();
        });
        // منزلقات الجهد: أثناء السحب ما تنرسم اللوحة الجانبية من جديد (حتى ما يضيع المنزلق)، وتنرسم عند الإفلات
        panel.addEventListener('input', e => {
            const inp = e.target.closest('input[type=range][data-k]');
            if (!inp) return;
            const k = inp.getAttribute('data-k'), v = +inp.value, el = ckSel(B);
            if (k === 'ev') { B.ev = v; out(panel, 'ev', fmt(v, 'V')); ckSave(B); return; }
            if (k === 'sv' && el && el.t === 'e') {
                if (!B.drag) { ckDo(B, () => {}); B.drag = true; }
                el.v = v;
                ckSave(B);
                out(panel, 'sv', fmt(v, 'V'));
                upd(true);
            }
        });
        panel.addEventListener('change', e => {
            if (!e.target.matches('input[type=range][data-k="sv"]')) return;
            B.drag = false;
            upd();
            const s = panel.querySelector('[data-k="sv"]');
            if (s && (!document.activeElement || document.activeElement === document.body)) s.focus();
        });
        // الأفوميتر
        const setDial = id => { mm.dial = id; const p = dialAt(id); if (p.f !== 'off') mm.rng[p.f] = id; };
        meter.addEventListener('click', e => { const d = e.target.closest('[data-dial]'); if (d) { setDial(d.getAttribute('data-dial')); upd(); } });
        meter.addEventListener('keydown', e => {
            const d = e.target.closest('[data-dial]');
            if (!d) return;
            const i = EE_DIAL.findIndex(q => q.id === mm.dial), n = EE_DIAL.length;
            const j = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? (i + 1) % n : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? (i + n - 1) % n : e.key === 'Enter' || e.key === ' ' ? EE_DIAL.findIndex(q => q.id === d.getAttribute('data-dial')) : -1;
            if (j < 0) return;
            e.preventDefault();
            setDial(EE_DIAL[j].id);
            upd();
            const f = meter.querySelector(`[data-dial="${mm.dial}"]`);
            if (f) f.focus();
        });
        bindSeg($('.ee-fn'), f => { setDial(f === 'off' ? 'off' : mm.rng[f]); upd(); });
        rng.addEventListener('click', e => { const b = e.target.closest('[data-rg]'); if (b) { setDial(b.getAttribute('data-rg')); upd(); } });
        $('.ck-probes').addEventListener('click', e => {
            const b = e.target.closest('[data-pr]');
            if (b) {
                const k = b.getAttribute('data-pr');
                mm.next = mm.next === k ? null : k;
                B.pend = null;
                upd();
                if (mm.next) board.scrollIntoView({ block: 'nearest', behavior: smooth() });
                return;
            }
            const a = e.target.closest('[data-act]');
            if (!a) return;
            if (a.getAttribute('data-act') === 'fuse') {   // لتبديل الفيوز تنفصل أسلاك الجهاز عن الدائرة
                Object.assign(mm, { fuse: true, red: null, blk: null, next: null });
                toast(T('بدّلت الفيوز وفصلت المجسّين. صِل الأميتر على التوالي هذه المرة.', 'Fuse replaced and probes unplugged. Connect the ammeter in series this time.'));
            } else Object.assign(mm, { red: null, blk: null, next: null });
            upd();
        });
        upd();
        if (msg) toast(msg, 4000);
    }

    // ===================================================================== الدخول
    const PAGES = {
        '': [T('المختبر الافتراضي', 'Virtual Lab'), home],
        eelab: [T('عملي مبادئ الكهرباء', 'Electrical practical'), eePage],
        build: [T('مختبر الدوائر', 'Circuit lab'), ckPage],
        circuits: [T('الدوائر الكهربائية', 'Electric circuits'), circuitsPage],
        gates: [T('البوابات المنطقية', 'Logic gates'), gatesPage],
        digital: [T('المحاكاة الرقمية', 'Digital simulation'), digitalPage],
        cpu: [T('تجارب المعالج', 'Processor lab'), cpuPage]
    };
    // view: عنصر الصفحة، parts: ما بعد #/lab/ (وبعد الصفحة: رابط دائرة مشاركة)، ctx.setHead من app.js
    function render(view, parts, ctx) {
        const page = PAGES[parts[0]] ? parts[0] : '';
        const [title, draw] = PAGES[page], extra = parts.slice(1).filter(Boolean);
        ctx.setHead(title, page ? '#/lab' : '');
        const first = view.firstElementChild;
        if (first && first.getAttribute('data-lab') === page && !extra.length) return;   // نفس الصفحة (تحديث بيانات التطبيق): تبقى كما هي حتى ما تضيع القراءات
        draw(view, extra);
        if (view.firstElementChild) view.firstElementChild.setAttribute('data-lab', page);
    }
    window.Lab = { render };
    window.Lab.forget = () => { S.bld = null; S.ee.kit = null; S.ee.nk = 0; };   // تسجيل الخروج: تنسى دوائر الطالب ومقاوماته من الذاكرة أيضًا
})();
