/* lab.js — المختبر: ستة مختبرات بأدوات تفاعلية تشتغل على الجهاز نفسه
 * (يتحمّل هو و lab.css أول مرة يفتح الطالب تبويب «المختبر»، مثل admin.js، وبعدها ينحفظ بالجهاز ويشتغل بدون إنترنت)
 *
 * #/lab            المختبرات الستة (وبالحاسبة: المختبرات بالجنب وأول مختبر مفتوح)
 * #/lab/el         مختبر: طاولة الأجهزة، والتجارب، والحل بالخطوات (el dg cp dr ws mt)
 * #/lab/meter      أداة. القائمة كلها بـ app.js ← LABS، والأدوات الأساسية هنا (DRAW)، وأدوات كل مختبر الجديدة بملفه:
 *                  lab-el.js الكهرباء، lab-dg.js الرقمي، lab-cp.js المعالجات، lab-dr.js الرسم، lab-ws.js الورش، lab-mt.js الرياضيات
 * #/lab/build/1_…  رابط مشاركة دائرة
 * روابط قبل v92: eelab ← meter، circuits ← el، digital ← dg
 *
 * - بدون قاعدة بيانات: القيم والقراءات والبرنامج تبقى بالذاكرة طول ما التطبيق مفتوح. عدا مختبر الدوائر: دوائر الطالب والمقاومات
 *   اللي يصنعها تنحفظ بجهازه نفسه (localStorage: lab:bld:v1 و lab:my:v1 و lab:kit:v1)، وهم رسومه (lab:draw:v1) وأحسن وقت بتمرين المطفأة
 *   (lab:drill:v1)، وتنمسح كلها بتسجيل الخروج (app.js ← LAB_KEYS).
 * - النصوص عربي وإنكليزي هنا مباشرة: T('عربي', 'English') حسب لغة التطبيق.
 * - الرسوم SVG من اليسار لليمين (اتجاه سريان الإشارة) حتى بالواجهة العربية. التنسيق بـ lab.css.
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

    // ===== الحالة: تبقى طول ما التطبيق مفتوح =====
    const S = {
        gate: 'AND', mt: 'bench', kx: 'kcl', ax: 'half', mx: 'mux',   // المفتوح بكل أداة بيها أكثر من تجربة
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
        ee: {                                                  // المنضدة: الوضع والمقاومات بالخانات والمصدر والمفتاح الدوّار والمجسّان والقراءات
            mode: 'one', slots: ['f3', 'k47', 'k10'], sel: 0, vs: 5, il: 3, on: false, jumper: true, dial: 'off', rng: { V: 'v200', A: 'a2', R: 'r2M' },
            jack: 'v', hold: null, light: false, drag: null, red: null, blk: null, next: 'red', fuse: true, rec: [], kit: null, nk: 0,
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
    // الرقم مع البادئة المناسبة: 4700 Ω ← 4.7 kΩ. والتيار دائمًا بالأمبير بدون ملي (0.0128 A)
    function fmt(x, unit) {
        const a = Math.abs(x);
        if (!isFinite(x)) return '∞ ' + unit;
        if (a < 1e-12) return '0 ' + unit;
        if (unit === 'A') return sig(x) + ' A';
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
    // الرسمة تنرسم من جديد بكل لقطة، فنقيس كلفتها: 30 لقطة بالثانية بالكثير، وأقل على الجهاز الضعيف حتى ما ينشغل ربع وقته. وتوكف إذا الدائرة برّه الشاشة
    const flowPhase = {};
    let flowRaf = 0, flowLast = 0, flowGap = 33, flowSee = 0;
    const flowNext = ms => { flowRaf = setTimeout(() => { flowRaf = requestAnimationFrame(flowTick); }, Math.max(0, ms - 12)); };
    const speed = i => clamp(22 * (Math.log10(i) + 5), 10, 120);
    const flowOn = () => motionOn() && !(window.Prefs && window.Prefs.get('flow') === 'off');   // حركة التيار من الإعدادات
    const flow = (id, d, i) => (i > 1e-9 ? `<path class="flow" data-f="${id}" data-v="${speed(i).toFixed(1)}" d="${d}"/>` : '');
    function flowTick(ts) {
        const els = document.querySelectorAll('.lsv .flow');
        if (!els.length || !flowOn()) { flowRaf = 0; return; }
        if (--flowSee < 0) {
            const r = els[0].ownerSVGElement.getBoundingClientRect();
            if (r.bottom < 0 || r.top > window.innerHeight) { flowLast = 0; flowNext(400); return; }
            flowSee = 10;
        }
        const dt = flowLast ? Math.min(0.2, (ts - flowLast) / 1000) : 0, t0 = performance.now();
        flowLast = ts;
        els.forEach(el => {
            const id = el.getAttribute('data-f'), p = ((flowPhase[id] || 0) + Math.min(5, (+el.getAttribute('data-v') || 0) * dt)) % 12;   // أكثر من نص المسافة بين نقطتين باللقطة يبين كأنها ترجع
            flowPhase[id] = p;
            el.style.strokeDashoffset = String(-p);
        });
        setTimeout(() => { flowGap += (clamp((performance.now() - t0) * 4, 33, 110) - flowGap) * 0.25; }, 0);   // بعد ما تنرسم اللقطة
        flowNext(flowGap);
    }
    function startFlow() { flowSee = 0; if (!flowRaf && flowOn()) { flowLast = 0; flowRaf = requestAnimationFrame(flowTick); } }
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
    const wait = [], placed = fn => wait.push(fn);   // رسوم تنقاس من جديد بعد ما تاخذ مكانها بالعمود
    function cols(root, skip) { split(root, skip); wait.splice(0).forEach(fn => fn()); }
    function split(root, skip) {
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

    // ===================================================================== واجهة المختبر: ستة مختبرات، وكل مختبر بأجهزته وتجاربه والحل بالخطوات
    // القائمة نفسها بـ app.js (LABS) حتى يستعملها البحث والإعدادات. الموبايل: #/lab المختبرات الستة، و#/lab/el مختبر الكهرباء.
    // والحاسبة: المختبرات بالجنب والمختبر المفتوح يمّهن، و#/lab يفتح أول مختبر ظاهر.
    const PIC = (name, size, html) => (window.Icons.pic ? window.Icons.pic(name, size, html) : html || '');   // المجسم، أو الأيقونة إذا الطالب مطفّي المجسمات
    const L10 = (x, k) => (EN ? x[k === 'n' ? 'en' : k + 'En'] : x[k]) || x[k];   // اسم أو وصف حسب اللغة
    const LABS = () => (window.App && window.App.labs) || [];
    const isOff = id => !!window.Prefs && window.Prefs.hidden('labOff', id);
    const ready = l => l.tools.filter(t => !t.soon), shown = l => ready(l).filter(t => !isOff(t.id));
    const labsOn = () => LABS().filter(l => !isOff(l.id) && (shown(l).length || !ready(l).length));
    const nTools = n => (EN ? (n === 1 ? '1 tool' : n + ' tools') : n === 1 ? 'أداة وحدة' : n === 2 ? 'أداتين' : n < 11 ? n + ' أدوات' : n + ' أداة');
    const wide = window.matchMedia('(min-width: 1024px)');
    const SEEN = 'lab:seen:v1';   // الأدوات الجديدة اللي فتحها الطالب (تروح عنها كلمة «جديد»)
    const seenIds = () => { const l = lsGet(SEEN); return Array.isArray(l) ? l : []; };
    const isNew = (t, seen) => t.fresh && !seen.includes(t.id), NEWT = () => `<i class="lb-new">${T('جديد', 'New')}</i>`;
    const newLab = (l, seen) => shown(l).length > 0 && shown(l).every(t => isNew(t, seen));   // مختبر كل أدواته جديدة وما انفتح منها شي: «جديد» عليه هو، مو على كل أداة
    const KINDS = { d: T('الأجهزة', 'Devices'), x: T('التجارب', 'Experiments'), c: T('الحل بالخطوات', 'Step by step') };
    // طاولة الأجهزة: صورة وحدة، وكل جهاز رابط فوق مكانه (يسار، فوق، عرض، ارتفاع بالمئة) واسمه بمكانه (x، y بالمئة من الصورة)
    const BENCH = {
        ph: { src: 'bench', w: 840, h: 1003, at: {
            scope: [10, 11, 33.5, 20.5, 29, 30.8], psu: [57.5, 11, 23, 20.5, 69.6, 30.3], fgen: [12, 42, 30, 14.5, 26.9, 56.7], colors: [48, 37.5, 28.5, 19, 66.9, 55.7],
            build: [8, 72, 47, 21, 33.4, 90.6], meter: [62.5, 59, 18, 19, 55.3, 67.4], ictest: [61, 78.5, 31.5, 14, 78.3, 91.4] } },
        dk: { src: 'bench-w', w: 1500, h: 642, at: {
            psu: [9, 18, 11.5, 31, 14.4, 47.3], scope: [21, 16, 19.5, 32.5, 30.8, 46.8], fgen: [42, 24.5, 16, 23.5, 49.7, 46.5], colors: [59, 20, 13.5, 26, 64.4, 44.5],
            ictest: [10, 66.5, 19, 21.5, 19, 87.9], build: [30, 62.5, 27, 27.5, 42, 90.9], meter: [60.5, 47.5, 9, 31, 64.7, 79.5], cpu: [71.5, 46.5, 20, 34, 80, 80.1], probe: [84, 19, 9.5, 19, 86.1, 43.3] } }
    };
    const onBench = id => benchOn() && !!BENCH[wide.matches ? 'dk' : 'ph'].at[id];
    const benchOn = () => !(window.Prefs && window.Prefs.get('labBench') === 'off') && !!PIC('bench', 100);
    function benchHTML(l) {
        const B = BENCH[wide.matches ? 'dk' : 'ph'], all = LABS().flatMap(x => (isOff(x.id) ? [] : shown(x))), on = all.filter(t => B.at[t.id]);
        // جهاز بمختبر الكهرباء ما إله مكان بالطاولة: الطاولة ما تكفي
        if (shown(l).some(t => t.k === 'd' && !B.at[t.id])) return '';
        const pic = PIC(B.src, 1000).replace(/ (width|height)="\d+"/g, '').replace('<img ', `<img width="${B.w}" height="${B.h}" fetchpriority="high" `);
        return `<div class="lb-scene" role="group" aria-label="${T('طاولة الأجهزة', 'Device bench')}">${pic}${on.map(t => {
            const [x, y, w, h, tx, ty] = B.at[t.id];
            return `<a href="#/lab/${t.id}" style="left:${x}%;top:${y}%;width:${w}%;height:${h}%"><span class="lb-tag" style="left:${f1((tx - x) / w * 100)}%;top:${f1((ty - y) / h * 100)}%">${{ ictest: T('فاحص 74xx', 'IC tester'), fgen: T('مولّد الإشارة', 'Generator') }[t.id] || L10(t, 'n')}</span></a>`;
        }).join('')}</div>`;
    }
    const tileHTML = (t, l, seen) => `<a class="lb-tl" href="#/lab/${t.id}" style="--glow:${l.glow}">${isNew(t, seen) && !l.tools.every(x => x.fresh) ? NEWT() : ''}${PIC(t.pic, 92, I(l.ic))}<b>${L10(t, 'n')}</b><span>${L10(t, 'd')}</span></a>`;
    const groupHTML = (l, k, seen) => { const a = shown(l).filter(t => t.k === k); return a.length ? `<section class="lb-gr${a.length < 2 ? ' solo' : ''}" data-k="${k}" style="--n:${a.length}"><h3 class="lb-gh">${KINDS[k]} <i>${nTools(a.length)}</i></h3><div class="lb-tls">${a.map(t => tileHTML(t, l, seen)).join('')}</div></section>` : ''; };
    const hiddenNote = n => (n ? `<p class="faint hid-note">${EN ? (n === 1 ? 'One tool is hidden' : n + ' tools are hidden') : n === 1 ? 'أداة وحدة مخفية' : n === 2 ? 'أداتين مخفية' : n < 11 ? n + ' أدوات مخفية' : n + ' أداة مخفية'} · <a href="#/settings/lab">${T('الإعدادات', 'Settings')}</a></p>` : '');
    const soonHTML = () => `<em class="soon">${T('قريبًا', 'Soon')}</em>`;
    // الموبايل: المختبرات الستة
    function homeHTML() {
        const ls = labsOn(), seen = seenIds(), all = ls.reduce((n, l) => n + shown(l).length, 0), hid = LABS().flatMap(l => (isOff(l.id) ? ready(l) : ready(l).filter(t => isOff(t.id)))).length;
        const six = ls.length === 6 ? T('<b>ستة مختبرات</b>، وكل واحد بأدوات مادته', '<b>Six labs</b>, each with its subject’s tools') : T('كل مختبر بأدوات مادته', 'Each lab has its subject’s tools');
        return `<p class="lb-lead"><span>${six}</span><span>${nTools(all)}</span></p>${hiddenNote(hid)}
            <div class="lb-labs">${ls.map(l => {
                const n = shown(l).length, body = `${newLab(l, seen) ? NEWT() : ''}${PIC(l.pic, 122, I(l.ic))}<b>${L10(l, 'n')}${n ? `<em>${n}</em>` : soonHTML()}</b><span>${L10(l, 'hint')}</span>`;
                return n ? `<a class="lb-lab" href="#/lab/${l.id}" style="--glow:${l.glow}">${body}</a>` : `<div class="lb-lab off" style="--glow:${l.glow}">${body}</div>`;
            }).join('')}</div>`;
    }
    function labHTML(l) {
        const seen = seenIds(), bench = l.id === 'el' && benchOn() ? benchHTML(l) : '';
        const x = groupHTML(l, 'x', seen), c = groupHTML(l, 'c', seen);
        return `${bench || groupHTML(l, 'd', seen)}<div class="lb-two">${x}${c}</div>${hiddenNote(ready(l).filter(t => isOff(t.id)).length)}`;
    }
    const sideHTML = (cur, seen = seenIds()) => `<nav class="lb-side" aria-label="${T('المختبرات', 'Labs')}">${labsOn().map(l => {
        const n = shown(l).length, body = `${PIC(l.pic, 50, I(l.ic))}<b>${L10(l, 'n')}</b>${newLab(l, seen) ? NEWT() : n ? `<i>${nTools(n)}</i>` : soonHTML()}`;
        return n ? `<a href="#/lab/${l.id}" style="--glow:${l.glow}"${l === cur ? ' class="on" aria-current="page"' : ''}>${body}</a>` : `<div class="off" style="--glow:${l.glow}">${body}</div>`;
    }).join('')}</nav>`;
    function framePage(view, l) {
        const first = labsOn().find(x => shown(x).length), cur = l || (wide.matches ? first : null);
        view.innerHTML = !labsOn().length || !first ? `<div class="empty">${T('كل أدوات المختبر مخفية من الإعدادات.', 'All lab tools are hidden in the settings.')} <a href="#/settings/lab">${T('الإعدادات', 'Settings')}</a></div>`
            : wide.matches ? `<div class="lb-desk">${sideHTML(cur)}<div class="lb-main">${labHTML(cur)}</div></div>` : cur ? `<div class="lb-page">${labHTML(cur)}</div>` : `<div class="lb-page">${homeHTML()}</div>`;
        const pic = view.querySelector('.lb-scene > img');   // صورة الطاولة ما تحمّلت (بدون إنترنت أول مرة): الأجهزة تطلع قائمة
        if (pic) pic.addEventListener('error', () => { const s = view.querySelector('.lb-scene'); if (s) { s.outerHTML = groupHTML(cur, 'd', seenIds()); } });
    }
    // محاضرات الأداة: رابط لكل محاضرة موجودة بالتطبيق
    function lecHTML(t) {
        const db = window.App && window.App.db, ls = db ? (t.lec || []).map(id => db.lectures.find(x => x.id === id)).filter(Boolean) : [];
        return ls.length ? `<p class="lb-lec">${I('file')}<span>${ls.length > 1 ? T('من المحاضرات', 'From the lectures') : T('من المحاضرة', 'From the lecture')}</span>${ls.map(x => `<a href="#/l/${esc(x.id)}">${esc(EN && x.title_en ? x.title_en : x.title)}</a>`).join('')}</p>` : '';
    }
    // أدوات كل مختبر الجديدة بملف وحده، ينطلب أول ما تنفتح وحدة منها
    const TOOL_FILE = { el: 'lab-el.js', dg: 'lab-dg.js', cp: 'lab-cp.js', dr: 'lab-dr.js', ws: 'lab-ws.js', mt: 'lab-mt.js' };
    const DRAW = {};   // المعرّف ← الدالة اللي ترسمها. الأدوات الأساسية هنا، والباقي يضيفها lab-*.js بـ Lab.add
    // لوحة المفاتيح: الأداة تعيد رسم أزرارها بعد كل ضغطة، فالتركيز يرجع لنفس الزر بالرسم الجديد (مو لأول الصفحة). اللمس والماوس ما يتأثرون
    let byKey = false;
    addEventListener('keydown', () => { byKey = true; }, true);
    addEventListener('pointerdown', () => { byKey = false; }, true);
    function keepFocus(root) {
        const CAN = 'button:not([disabled]),[tabindex="0"],input,select,a[href]';
        let el = null, q = '', at = 0, up = [];
        root.addEventListener('focusin', e => {
            el = e.target; q = el.tagName + [...el.attributes].filter(a => a.name.startsWith('data-')).map(a => `[${a.name}="${CSS.escape(a.value)}"]`).join('');
            at = [...root.querySelectorAll(q)].indexOf(el); up = [];
            for (let p = el.parentNode; p && p !== root.parentNode; p = p.parentNode) up.push(p);
        });
        new MutationObserver(() => {
            // الزر انمسح، أو صار معطّل بعد ضغطته (المعطّل يبقى هو المركّز عليه لحد الإطار الجاي)
            const lost = () => document.activeElement === document.body || (el.disabled && document.activeElement === el);
            if (!byKey || !el || (el.isConnected && !el.disabled) || !lost()) return;
            const same = [...root.querySelectorAll(q)], n = same[at] || same[0], box = up.find(p => p.isConnected);
            if (n) n.focus({ preventScroll: true });
            if (lost() && box) { const f = ((n && n.parentNode) || box).querySelector(CAN) || box.querySelector(CAN); if (f) f.focus({ preventScroll: true }); }
        }).observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled'] });
    }
    function toolPage(view, t, l, extra) {
        const draw = DRAW[t.id];
        if (!draw) {
            const here = () => location.hash.replace(/^#\/?/, '').split('/')[1] === t.id && !(view.firstElementChild && view.firstElementChild.getAttribute('data-lab') === t.id);
            // ملف المختبر بعده ما وصل: app.js ← need (زر، ويبقى يحاول لوحده)، وبعدها ترجع تنرسم الصفحة
            const load = () => window.loadJs(TOOL_FILE[l.id]), up = () => !!DRAW[t.id];
            if (!window.App.need) return load().then(() => { if (here() && up()) toolPage(view, t, l, extra); }, () => {});   // صفحة قديمة بعدها ما تحدثت
            return window.App.need(load, here, up, T('ما كمل تحميل الأداة، النت مقطوع أو ضعيف. راح تفتح لوحدها أول ما يرجع.', 'The tool did not finish loading: your internet is off or weak. It will open by itself once it is back.'));
        }
        view.innerHTML = `<div class="lab-body" data-lab="${t.id}"></div>${lecHTML(t)}`;
        const body = view.firstElementChild;
        draw(body, extra); cols(body); keepFocus(body);
        if (t.fresh) { const s = seenIds(); if (!s.includes(t.id)) lsSet(SEEN, s.concat(t.id)); }
    }
    // بعد أول فتحة للمختبر: باقي ملفاته وصوره تنحفظ بهدوء، حتى تشتغل كل أدواته بدون إنترنت (إلا بتوفير البيانات أو الشبكة الضعيفة)
    let kept = false;
    function keepLab() {
        const c = navigator.connection || {};
        if (kept || !navigator.onLine || !('serviceWorker' in navigator) || !navigator.serviceWorker.controller || c.saveData || /2g/.test(c.effectiveType || '') || (window.Prefs && window.Prefs.get('saver') === 'on')) return;
        kept = true;
        setTimeout(async () => {
            const on = LABS().filter(l => ready(l).length), url = (n, size) => (/src="([^"]+)"/.exec(PIC(n, size)) || [])[1];
            const list = on.map(l => TOOL_FILE[l.id]).map(f => window.fileUrl(f)).filter(u => u.includes('?v='))
                .concat([wide.matches ? 'bench-w' : 'bench', 'scope-front', 'fgen-front', 'psu-front', 'ictest-front', 'probe-front', 'io-front', 'dip14', 'dip16'].map(n => url(n, 100)), LABS().map(l => url(l.pic, wide.matches ? 50 : 122)), on.flatMap(l => ready(l).map(t => url(t.pic, 92))));
            for (const u of new Set(list.filter(Boolean))) if (!(await caches.match(u))) { try { await fetch(u, { priority: 'low' }); } catch (e) { kept = false; return; } }
        }, 2500);
    }

    // ===================================================================== الدوائر الكهربائية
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
        const x0 = 46, x1 = 328, y0 = 170, y1 = 22;
        const X = v => +(x0 + v / 12 * (x1 - x0)).toFixed(1), Y = c => +(y0 - c / top * (y0 - y1)).toFixed(1);
        let s = svgOpen(340, 200, T('رسم العلاقة بين الجهد والتيار', 'Voltage–current graph'));
        for (let v = 0; v <= 12; v += 2) s += `<line class="gl" x1="${X(v)}" y1="${y1}" x2="${X(v)}" y2="${y0}"/>` + txt(X(v), y0 + 14, v, 'tk');
        for (let j = 0; j <= n; j++) { const c = j * step; s += `<line class="gl" x1="${x0}" y1="${Y(c)}" x2="${x1}" y2="${Y(c)}"/>` + txt(x0 - 6, Y(c) + 3.5, sig(c), 'tk', 'end'); }
        s += `<path class="ax" d="M${x0} ${y1 - 6}V${y0}H${x1 + 6}"/>` + txt(x1, y0 + 28, 'V (V)', 'tk b', 'end') + txt(x0 + 6, 12, 'I (A)', 'tk b', 'start');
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
        const u = 'A', m = 1, n = x => kNum(x);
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
        const u = ['A', 1], ia = x => sig(x * u[1]);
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
        ADC: ['r', 0x88], SBB: ['r', 0x98], ACI: ['n', 0xCE], SBI: ['n', 0xDE],
        RLC: ['', 0x07], RRC: ['', 0x0F], RAL: ['', 0x17], RAR: ['', 0x1F], CMA: ['', 0x2F], STC: ['', 0x37], CMC: ['', 0x3F],
        IN: ['p', 0xDB], OUT: ['p', 0xD3],   // المنافذ: تشتغل في «لوحة الإدخال والإخراج» فقط (c.io)
        LDA: ['a', 0x3A], STA: ['a', 0x32], JMP: ['a', 0xC3], JNZ: ['a', 0xC2], JZ: ['a', 0xCA], JNC: ['a', 0xD2], JC: ['a', 0xDA],
        JP: ['a', 0xF2], JM: ['a', 0xFA], JPE: ['a', 0xEA], JPO: ['a', 0xE2]
    };
    const SIZE = { '': 1, rr: 1, d: 1, r: 1, rn: 2, n: 2, p: 2, a: 3 };
    const NEED = { '': 0, rr: 2, rn: 2, d: 1, r: 1, n: 1, p: 1, a: 1 };
    const ALU = { ADI: 'ADD', ACI: 'ADC', SUI: 'SUB', SBI: 'SBB', ANI: 'ANA', XRI: 'XRA', ORI: 'ORA', CPI: 'CMP' };
    const DEC = [];   // البايت ← التعليمة
    Object.keys(OPS).forEach(m => {
        const [k, base] = OPS[m], regs = [0, 1, 2, 3, 4, 5, 7];
        if (k === 'rr') regs.forEach(d => regs.forEach(s => { DEC[base | d << 3 | s] = { m, k, d, s }; }));
        else if (k === 'rn' || k === 'd') regs.forEach(d => { DEC[base | d << 3] = { m, k, d }; });
        else if (k === 'r') regs.forEach(s => { DEC[base | s] = { m, k, s }; });
        else DEC[base] = { m, k };
    });
    const sample = (op, k) => ({ '': op, rr: 'MOV B, A', rn: op + ' B, 05H', d: op + ' B', r: op + ' B', n: op + ' 05H', p: op + (op === 'IN' ? ' 00H' : ' 01H'), a: op + (op[0] === 'J' ? ' LOOP' : ' 0030H') }[k]);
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
                else if (k === 'n' || k === 'p') bytes = [base, byte(a[0], it.i)];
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
            case 'n': case 'p': return `${d.m} ${h2(n)}`;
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
        } else if (d.k === 'p') {
            if (!c.io) return fail(T(`التعليمة ${m} تتعامل مع أجهزة خارجية، وهذه الصفحة بلا أجهزة. جرّبها في أداة «لوحة الإدخال والإخراج».`, `${m} talks to outside devices and this page has none. Try it in the “I/O board” tool.`));
            if (m === 'IN') { setR(7, c.io.read(n)); ex = T(`اقرأ المنفذ ${h2(n)} إلى المركّم: A = ${h2(R[7])} = ${bin(R[7])}`, `Read port ${h2(n)} into the accumulator: A = ${h2(R[7])} = ${bin(R[7])}`); }
            else { c.io.write(n, A0); ex = T(`أرسل A = ${h2(A0)} = ${bin(A0)} إلى المنفذ ${h2(n)}`, `Send A = ${h2(A0)} = ${bin(A0)} to port ${h2(n)}`); }
        } else if (m === 'RLC' || m === 'RRC' || m === 'RAL' || m === 'RAR') {
            const left = m[1] === 'L' || m === 'RAL', out = left ? A0 >> 7 : A0 & 1, inn = m[1] === 'A' ? f.CY : out;
            f.CY = out; setR(7, left ? (A0 << 1 | inn) & 255 : A0 >> 1 | inn << 7);
            ex = T(`دوّر بتات A خانة واحدة ${left ? 'يسارًا' : 'يمينًا'}: ${bin(A0)} ← ${bin(R[7])}، والبت الخارج صار CY = ${out}`, `Rotate A one place ${left ? 'left' : 'right'}: ${bin(A0)} → ${bin(R[7])}; the bit that left becomes CY = ${out}`);
        } else if (m === 'CMA') { setR(7, A0 ^ 255); ex = T(`اقلب كل بتات A: ${bin(A0)} ← ${bin(R[7])}`, `Flip every bit of A: ${bin(A0)} → ${bin(R[7])}`); }
        else if (m === 'STC' || m === 'CMC') { f.CY = m === 'STC' ? 1 : f.CY ^ 1; ex = m === 'STC' ? T('اجعل CY = 1', 'Set CY = 1') : T(`اقلب علم الحمل، فصار CY = ${f.CY}`, `Flip the carry flag, so CY = ${f.CY}`); }
        else if (m[0] === 'J') {
            const cond = { JMP: [true, ''], JZ: [f.Z === 1, 'Z = 1'], JNZ: [f.Z === 0, 'Z = 0'], JC: [f.CY === 1, 'CY = 1'], JNC: [f.CY === 0, 'CY = 0'], JM: [f.S === 1, 'S = 1'], JP: [f.S === 0, 'S = 0'], JPE: [f.P === 1, 'P = 1'], JPO: [f.P === 0, 'P = 0'] }[m];
            const tgt = dis.split(' ')[1];
            if (cond[0]) { c.pc = ad; ex = m === 'JMP' ? T(`اقفز إلى ${tgt}`, `Jump to ${tgt}`) : T(`الشرط ${cond[1]} متحقق، فاقفز إلى ${tgt}`, `${cond[1]} holds, so jump to ${tgt}`); }
            else ex = T(`الشرط ${cond[1]} غير متحقق، فلا قفز ونكمل للتعليمة التالية`, `${cond[1]} does not hold, so no jump; carry on with the next instruction`);
        } else {   // ADD SUB ANA XRA ORA CMP (والمباشرة منها)
            const v = d.k === 'n' ? n : R[d.s], src = d.k === 'n' ? h2(n) : rn(d.s);
            let res;
            const cy = m === 'ADC' || m === 'SBB' ? f.CY : 0, plus = m === 'ADD' || m === 'ADC', cyT = m === 'ADC' || m === 'SBB' ? [plus ? ' + CY' : ' − CY', (plus ? ' + ' : ' − ') + cy] : ['', ''];   // ADC و SBB يحسبان CY القديم أيضًا
            if (plus) { res = A0 + v + cy; f.CY = res > 255 ? 1 : 0; }
            else if (m === 'SUB' || m === 'SBB' || m === 'CMP') { res = A0 - v - cy; f.CY = res < 0 ? 1 : 0; }
            else { res = m === 'ANA' ? A0 & v : m === 'ORA' ? A0 | v : A0 ^ v; f.CY = 0; }
            res &= 255; szp(res);
            if (m !== 'CMP') setR(7, res);
            if (plus) ex = `A = A + ${src}${cyT[0]} = ${h2(A0)} + ${h2(v)}${cyT[1]} = ${h2(res)}` + (f.CY ? T(' (تجاوز 0FFH فصار CY = 1)', ' (passed 0FFH, so CY = 1)') : '');
            else if (m === 'SUB' || m === 'SBB') ex = `A = A − ${src}${cyT[0]} = ${h2(A0)} − ${h2(v)}${cyT[1]} = ${h2(res)}` + (f.CY ? T(' (استلاف فصار CY = 1)', ' (borrow, so CY = 1)') : '');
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
        if (c.halted || c.io) return;   // ويّه الأجهزة الخارجية الحلقة الدائمة مقصودة (البرنامج يراقب المفاتيح)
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
    // المعادلة داخل الشرح قطعة وحدة من اليسار لليمين، حتى ما تنعكس إذا نزلت لسطر ثاني
    const exLtr = x => esc(x).replace(/[A-Z]{1,2}\S* = [^\u0600-\u06ff،؛:(]*[^\s\u0600-\u06ff،؛:(]/g, m => `<span class="ltr">${m}</span>`);
    function expHTML(c) {
        if (c.err) return `<div class="lab-err">${esc(c.err)}</div>`;
        if (!c.last) return `<h4 class="lab-h">${IC.step} ${T('دورة التعليمة', 'Instruction cycle')}</h4><p class="lab-desc">${T('اضغط «خطوة» لتنفيذ أول تعليمة وترى مراحلها الثلاث: الجلب ثم فك التشفير ثم التنفيذ. أو اضغط «تشغيل» لتنفيذ البرنامج كله.', 'Press “Step” to run the first instruction and see its three stages: fetch, decode, execute. Or press “Run” to run the whole program.')}</p>`;
        const L = c.last, by = L.bytes.map(hx2).join(' ');
        return `<h4 class="lab-h">${IC.step} ${T('آخر تعليمة', 'Last instruction')} <span class="ltr">${esc(L.dis)}</span></h4><div class="cpu-exp">
            <div class="cpu-ph"><b>${T('1. الجلب', '1. Fetch')}</b><span>${T(`من العنوان ${h4(L.pc)} (قيمة PC) قُرئ <span class="ltr mono">${by}</span>`, `read <span class="ltr mono">${by}</span> from ${h4(L.pc)} (the PC)`)}</span></div>
            <div class="cpu-ph"><b>${T('2. فك التشفير', '2. Decode')}</b><span><span class="ltr mono">${esc(L.dis)}</span> · ${L.size} ${T('بايت', L.size > 1 ? 'bytes' : 'byte')}</span></div>
            <div class="cpu-ph"><b>${T('3. التنفيذ', '3. Execute')}</b><span>${exLtr(L.ex)}</span></div></div>`;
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
        ['JP · JM', T('اقفز إذا S = 0 (موجب) أو إذا S = 1 (سالب)', 'Jump if S = 0 (plus) / if S = 1 (minus)')],
        ['ADC · SBB', T('جمع أو طرح يحسب علم الحمل CY أيضًا (ومعهما ACI و SBI)', 'Add or subtract including the carry flag (also ACI, SBI)')],
        ['RLC · RRC · RAL · RAR', T('دوّر بتات A خانة واحدة يسارًا أو يمينًا', 'Rotate A one place left or right')],
        ['CMA · STC · CMC', T('اقلب بتات A، أو اجعل CY = 1، أو اقلب CY', 'Flip the bits of A, set CY = 1, or flip CY')],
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
    // - المصدر يحدّ التيار عند ما يضبطه الطالب بمقبض CURRENT (CC). الدائرة خطية بمصدر واحد، فعند التحديد تنخفض كل الجهود بالنسبة نفسها.
    // - التيار يُقاس ويُعرض بالأمبير: السلك الأحمر بمقبس A (فيوز 2 A)، والجهد والمقاومة من مقبس VΩ.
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

    // المفتاح الدوّار: الوظيفة والمدى (fs أعلى قيمة، dec خانات بعد الفارزة، k من الوحدة الأساسية إلى وحدة الشاشة). التيار كله بالأمبير
    const EE_DIAL = [
        { id: 'off', f: 'off', lab: 'OFF', ang: 0 },
        { id: 'v200', f: 'V', fs: 200, dec: 1, u: 'V', k: 1, lab: '200', ang: 30 },
        { id: 'v20', f: 'V', fs: 20, dec: 2, u: 'V', k: 1, lab: '20', ang: 60 },
        { id: 'v2', f: 'V', fs: 2, dec: 3, u: 'V', k: 1, lab: '2', ang: 90 },
        { id: 'a2', f: 'A', fs: 2, dec: 3, u: 'A', k: 1, lab: '2', ang: 120 },
        { id: 'a02', f: 'A', fs: 0.2, dec: 4, u: 'A', k: 1, lab: '0.2', ang: 150 },
        { id: 'a002', f: 'A', fs: 0.02, dec: 5, u: 'A', k: 1, lab: '0.02', ang: 180 },
        { id: 'r2M', f: 'R', fs: 2e6, dec: 3, u: 'MΩ', k: 1e-6, lab: '2M', ang: 210 },
        { id: 'r200k', f: 'R', fs: 2e5, dec: 1, u: 'kΩ', k: 1e-3, lab: '200k', ang: 240 },
        { id: 'r20k', f: 'R', fs: 2e4, dec: 2, u: 'kΩ', k: 1e-3, lab: '20k', ang: 270 },
        { id: 'r2k', f: 'R', fs: 2e3, dec: 3, u: 'kΩ', k: 1e-3, lab: '2k', ang: 300 },
        { id: 'r200', f: 'R', fs: 200, dec: 1, u: 'Ω', k: 1, lab: '200', ang: 330 }
    ];
    const dialAt = id => EE_DIAL.find(p => p.id === id) || EE_DIAL[0];
    const rangeName = p => fmt(p.fs, p.f === 'R' ? 'Ω' : p.f);
    const dialName = p => (p.f === 'off' ? T('إطفاء', 'Off') : `${{ V: T('الجهد', 'Voltage'), A: T('التيار', 'Current'), R: T('المقاومة', 'Resistance') }[p.f]} ${rangeName(p)}`);
    // حد تيار مصادر مختبر الدوائر، ومقاومة الجهاز بين مقبسَي A و COM، وتيار انقطاع فيوز مقبس A (أمبير وأوم). مصدر المنضدة حده بمقبضه
    const ILIM = 3, RM = 0.1, FUSE = 2;
    const PSV = { min: 0, max: 20, step: 0.1 }, PSI = { min: 0.1, max: 3, step: 0.05 };   // مقبضا المصدر: الجهد وحد التيار
    // تبديل المفتاح الدوّار (مثل الجهاز الحقيقي: يلغي تثبيت القراءة HOLD)
    function dmmSetDial(mm, id) { mm.dial = id; const p = dialAt(id); if (p.f !== 'off') mm.rng[p.f] = id; mm.hold = null; }
    // اللي على الشاشة: القراءة المثبتة (HOLD) أو الحية
    const dmmShown = (mm, m) => (m.p.f !== 'off' && mm.hold && mm.hold.d === mm.dial ? mm.hold.s : m.lcd);

    // نص الشاشة: 3½ خانة (أعلى قراءة 1999)، و OL إذا القيمة أكبر من المدى. التيار بالأمبير فتسبقه أصفار مثل 0.00503
    function lcdStr(p, x) {
        if (p.f === 'off') return '';
        if (!isFinite(x)) return 'OL';
        const y = x * p.k, n = Math.round(Math.abs(y) * Math.pow(10, p.dec));
        if (n > 1999) return 'OL';
        return (y < 0 && n ? '-' : '') + (n / Math.pow(10, p.dec)).toFixed(p.dec);
    }
    const LCD7 = { '-': 'g', O: 'abcdef', L: 'def' };
    // خانات العارض السباعي (الفراغات يسارًا) ← {neg، cells: [{c، dp}]}
    function cellsOf(s, n) {
        const neg = s[0] === '-' && s !== '----', body = neg ? s.slice(1) : s, cells = [];
        if (body === 'OL') cells.push({ c: ' ' }, { c: 'O' }, { c: 'L' }, { c: ' ' });
        else for (const ch of body) { if (ch === '.' && cells.length) cells[cells.length - 1].dp = true; else cells.push({ c: ch }); }
        while (cells.length < n) cells.unshift({ c: ' ' });
        return { neg, cells: cells.slice(-n) };
    }
    const segsOf = c => (/\d/.test(c) ? SEG7[+c] : LCD7[c] || '');
    // شاشة الأفوميتر: 6 خانات (حتى يطلع التيار بالأمبير كاملًا)، والإشارة السالبة بالخانة اللي قبل أول رقم
    function lcdSVG(s, x0, y0) {
        const { neg, cells } = cellsOf(s, 6);
        let sign = false;
        if (neg) { const i = cells.findIndex(q => q.c !== ' '); if (i > 0) cells[i - 1].c = '-'; else sign = true; }
        let h = `<rect class="lcd-m${sign ? ' on' : ''}" x="${x0 - 12}" y="${y0 + 18.2}" width="8" height="3.6" rx="1"/>`;
        cells.forEach((q, i) => {
            const x = x0 + i * 25;
            h += digitSVG(x, y0, 18.5, 40, 4.3, segsOf(q.c)) + `<circle class="lcd-dp${q.dp ? ' on' : ''}" cx="${x + 21.6}" cy="${y0 + 38.4}" r="2.1"/>`;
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
    // جهود العقد والمصدر بجهد V (null: مطفأ) وحد تيار ilim. at(عقدة) ← الجهد، و NaN للعقدة المعزولة
    function eeSolve(el, V, ilim) {
        const U = uf(), v = {}, IL = ilim > 0 ? ilim : ILIM;
        el.forEach(e => { if (!e[2]) U.u(e[0], e[1]); });
        const gP = U.f('P'), gN = U.f('N');
        const R = el.filter(e => e[2] > 0).map(e => [U.f(e[0]), U.f(e[1]), 1 / e[2]]).filter(e => e[0] !== e[1]);
        const out = { I: 0, cc: false, vout: V || 0, at: n => { const g = U.f(n); return g in v ? v[g] : NaN; } };
        const live = reach(R, [gP, gN]);
        if (V == null || gP === gN) {   // مطفأ، أو قصر بالأسلاك على المصدر (يحدّ التيار وينزل جهده للصفر)
            live.forEach(x => { v[x] = 0; });
            if (V != null) { out.I = IL; out.cc = true; out.vout = 0; }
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
        if (I > IL) { const k = IL / I; Object.keys(v).forEach(x => { v[x] *= k; }); out.I = IL; out.cc = true; out.vout = V * k; }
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
    // قراءة الجهاز الآن. السلك الأحمر بمقبس A يخلي الجهاز بين المجسّين «سلكًا» مقاومته RM (أيًّا كان المفتاح، مثل الجهاز الحقيقي)،
    // وبمقبس VΩ لا يغيّر الدائرة، فعلى التيار يقرأ صفرًا. والفيوز ينقطع إذا مرّ بمقبس A أكثر من FUSE
    function eeMeasure(st) {
        const p = dialAt(st.dial), el = eeNet(st), V = st.on ? st.vs : null, both = !!(st.red && st.blk), ja = st.jack === 'a';
        const shunt = ja && st.fuse && both;
        const sol = eeSolve(shunt ? el.concat([[st.red, st.blk, RM, 'M']]) : el, V, st.il);
        const vr = both ? sol.at(st.red) : NaN, vb = both ? sol.at(st.blk) : NaN;
        const dv = isNaN(vr) || isNaN(vb) ? 0 : vr - vb;
        const m = { p, el, sol, x: 0, live: false, open: false, blow: false, shunt, ia: shunt ? dv / RM : 0, ctx: eeCtx(st, el) };
        m.blow = Math.abs(m.ia) > FUSE;
        if (p.f === 'V') m.x = ja ? 0 : dv;
        else if (p.f === 'A') m.x = m.ia;
        else if (p.f === 'R') {
            if (!both || ja) { m.x = Infinity; m.open = true; }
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

    // ----- الرسم: أجهزة مجسّمة (تدرّجات وظلال ولمعة، بدون فلاتر حتى تبقى خفيفة على الموبايل) -----
    // مقاومة بألوانها [أرقام، مضاعف، سماحية]: البيج للأربع حلقات والأزرق (غشاء معدني) للخمس (لأزرار علبة المقاومات)
    function resC(cx, cy, c, ang, o) {
        o = o || {};
        const L = o.len || 56, H = o.h || 16, five = c.length === 5, bw = +(L * 0.09).toFixed(1);
        const pos = five ? [-0.31, -0.19, -0.07, 0.05, 0.31] : [-0.28, -0.14, 0, 0.29];
        let s = `<g class="res${five ? ' mf' : ''}${o.hot ? ' hot' : ''}" transform="translate(${cx} ${cy})${ang ? ` rotate(${ang})` : ''}"><rect class="res-body" x="${-L / 2}" y="${-H / 2}" width="${L}" height="${H}" rx="${(H * 0.38).toFixed(1)}"/>`;
        c.forEach((k, j) => { if (k >= 0) s += `<rect x="${(pos[j] * L - bw / 2).toFixed(1)}" y="${-H / 2 + 0.6}" width="${bw}" height="${H - 1.2}" fill="${BC[k][0]}"/>`; });
        return s + '</g>';
    }
    const f1 = x => +x.toFixed(1), f2 = x => +x.toFixed(2);
    // ظل ناعم: طبقات شفافة تكبر تدريجيًا (بدل فلتر التمويه)
    const shadowRR = (x, y, w, h, r, dx, dy) => [8, 5.5, 3, 1].map(k => `<rect x="${f1(x + dx - k)}" y="${f1(y + dy - k)}" width="${f1(w + 2 * k)}" height="${f1(h + 2 * k)}" rx="${f1(r + k)}" fill="#000" fill-opacity=".075"/>`).join('');
    // نقطة على دائرة (الزاوية بالدرجات مع عقارب الساعة من الأعلى)، وقوس بين زاويتين
    const onC = (cx, cy, r, a) => [f2(cx + r * Math.sin(a * Math.PI / 180)), f2(cy - r * Math.cos(a * Math.PI / 180))];
    const arcD = (cx, cy, r, a0, a1) => { const [x0, y0] = onC(cx, cy, r, a0), [x1, y1] = onC(cx, cy, r, a1); return `M${x0} ${y0}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1} ${y1}`; };
    // التدرّجات المشتركة بين المنضدة والأفوميتر (معرّفاتها تبدأ بـ ee)
    const stops = s => s.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a == null ? '' : ` stop-opacity="${a}"`}/>`).join('');
    const LG = (id, s, x2, y2) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2 == null ? 0 : x2}" y2="${y2 == null ? 1 : y2}">${stops(s)}</linearGradient>`;
    const RG = (id, s, cx, cy, r) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${stops(s)}</radialGradient>`;
    const eeDefs = () => '<defs>' +
        LG('eeHol', [[0, '#ffd75e'], [0.5, '#f5a20a'], [1, '#c46806']]) + LG('eeHolSide', [[0, '#9a4d05'], [1, '#5e2e03']]) +
        LG('eeFace', [[0, '#41454d'], [1, '#1b1d21']]) + LG('eeBezel', [[0, '#060709'], [1, '#2b2e35']]) +
        LG('eeGlass', [[0, '#d4dfbf'], [1, '#a9b991']]) + LG('eeGlassL', [[0, '#dcfff4'], [1, '#78dcc2']]) +
        LG('eeGlare', [[0, '#fff', 0.55], [0.55, '#fff', 0.07], [1, '#fff', 0]], 1, 1) +
        RG('eeKnob', [[0, '#70757e'], [0.55, '#3a3e45'], [1, '#15171a']], 0.38, 0.32, 0.75) +
        LG('eeGrip', [[0, '#202227'], [0.3, '#5f646d'], [0.55, '#464a51'], [1, '#17191c']], 1, 0) +
        RG('eeMetal', [[0, '#fbfbfb'], [0.5, '#a9aeb6'], [1, '#474c54']], 0.35, 0.3, 0.8) +
        RG('eeGold', [[0, '#fff5c8'], [0.45, '#e2b64a'], [1, '#865f12']], 0.35, 0.3, 0.8) +
        RG('eeHole', [[0, '#000'], [0.7, '#0d0d0d'], [1, '#3a3a3a']], 0.5, 0.4, 0.6) +
        RG('eeShade', [[0, '#000', 0.5], [1, '#000', 0]], 0.5, 0.5, 0.5) +
        RG('eeDome', [[0, '#fff', 0.55], [0.45, '#fff', 0], [1, '#000', 0.4]], 0.36, 0.3, 0.75) +
        RG('eeHot', [[0, '#ff7a18', 0.85], [0.6, '#ff3d00', 0.25], [1, '#ff3d00', 0]], 0.5, 0.5, 0.5) +
        LG('eeCyl', [[0, '#fff', 0.55], [0.3, '#fff', 0.1], [0.55, '#000', 0], [1, '#000', 0.45]]) +
        LG('eePcb', [[0, '#1e6e3e'], [1, '#124628']]) + LG('eeCase', [[0, '#4b5361'], [0.07, '#373d48'], [1, '#1f232a']]) +
        LG('eeBtn', [[0, '#5d636d'], [1, '#2a2e35']]) + LG('eeGreen', [[0, '#4ade80'], [1, '#15803d']]) + LG('eeTB', [[0, '#4f8df7'], [1, '#1d4ed8']]) +
        LG('eePrR', [[0, '#7f1d1d'], [0.35, '#ef4444'], [0.55, '#fca5a5'], [0.75, '#dc2626'], [1, '#7f1d1d']], 1, 0) +
        LG('eePrB', [[0, '#050505'], [0.35, '#2f2f34'], [0.55, '#6e6e76'], [0.75, '#242428'], [1, '#050505']], 1, 0) +
        LG('eeTip', [[0, '#6b6b73'], [0.5, '#f4f4f5'], [1, '#6b6b73']], 1, 0) + LG('eeGoldL', [[0, '#fff1b8'], [0.45, '#e0b23c'], [1, '#7a560f']]) +
        RG('eeBulb', [[0, '#ffffff'], [0.35, '#fff3a3'], [1, '#f59e0b', 0.85]], 0.5, 0.45, 0.6) + RG('eeBulbG', [[0, '#fde047', 0.75], [0.5, '#facc15', 0.3], [1, '#facc15', 0]], 0.5, 0.5, 0.5) +
        '<pattern id="eeDots" width="8" height="8" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r=".75" fill="#fff" fill-opacity=".07"/></pattern></defs>';

    // ----- الأفوميتر: جسم مطاطي، شاشة LCD بشريط تناظري، زرّا HOLD والإضاءة، مفتاح دوّار، ومقابس A و COM و VΩ (250 × 380) -----
    const DMM = { w: 250, h: 380, cx: 125, cy: 236, kr: 38, lr: 60, jy: 345, jx: { a: 55, com: 125, v: 195 } };
    const dmmAria = (mm, m) => T('جهاز الأفوميتر الرقمي', 'Digital multimeter') + (m.p.f !== 'off' ? `: ${dmmShown(mm, m)} ${m.p.u}` : '');
    const plugG = (x, y, red) => `<g pointer-events="none"><circle cx="${x + 1.2}" cy="${y + 2.4}" r="10.5" fill="#000" fill-opacity=".4"/><circle cx="${x}" cy="${y}" r="10" fill="${red ? '#dc2626' : '#1f1f23'}"/>` +
        `<circle cx="${x}" cy="${y}" r="10" fill="url(#eeDome)"/><circle cx="${x}" cy="${y}" r="5.6" fill="${red ? '#a51818' : '#0d0d10'}" stroke="#000" stroke-opacity=".3"/></g>`;
    // mm: حالة الجهاز {dial، jack، fuse، hold، light}، m: القراءة الحية
    function dmmG(mm, m) {
        const p = m.p, D = DMM, on = p.f !== 'off', held = on && !!mm.hold && mm.hold.d === mm.dial, shown = dmmShown(mm, m), lit = on && !!mm.light;
        let s = shadowRR(0, 0, D.w, D.h, 32, 5, 11) +
            `<rect x="0" y="6" width="${D.w}" height="${D.h}" rx="32" fill="url(#eeHolSide)"/><rect x="0" y="0" width="${D.w}" height="${D.h}" rx="32" fill="url(#eeHol)"/>` +
            `<rect x="1.2" y="1.2" width="${D.w - 2.4}" height="${D.h - 2.4}" rx="31" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="1.4"/>`;
        for (let y = 158; y <= 300; y += 11) s += `<path d="M4.6 ${y}h4.2M${D.w - 8.8} ${y}h4.2" stroke="#7a3803" stroke-opacity=".5" stroke-width="2.4" stroke-linecap="round"/>`;
        s += '<rect x="13" y="13" width="224" height="356" rx="21" fill="#0c0d0f"/><rect x="15" y="15" width="220" height="352" rx="19.5" fill="url(#eeFace)"/><path d="M36 15.9H214" stroke="#fff" stroke-opacity=".16"/>';
        // الشاشة: الأرقام والوحدة والمؤشرات، وشريط تناظري يكبر مع القراءة
        const num = !on || !shown || shown === '----' ? 0 : shown === 'OL' ? Infinity : Math.abs(parseFloat(shown)) / p.k;
        const nb = !on ? 0 : num === Infinity ? 25 : Math.min(25, Math.round(num / p.fs * 25));
        let lcd = '';
        if (on) {
            if (p.f === 'V' || p.f === 'A') lcd += txt(46, 43, 'DC', 'lcd-i', 'start');
            if (held) lcd += txt(66, 43, 'HOLD', 'lcd-i', 'start');
            if (!mm.fuse && (p.f === 'A' || mm.jack === 'a')) lcd += txt(100, 43, 'FUSE', 'lcd-i bad', 'start');
            lcd += txt(204, 88, p.u, 'lcd-u') + '<rect class="lcd-bat" x="194" y="36.5" width="13" height="6.5" rx="1.2"/><rect class="lcd-bat" x="207" y="38.3" width="1.8" height="2.9"/>';
        }
        for (let i = 0; i < 25; i++) lcd += `<rect class="bgs${i < nb ? ' on' : ''}" x="${46 + i * 6}" y="100" width="4.2" height="6" rx=".8"/>`;
        s += '<rect x="26" y="26" width="198" height="94" rx="12" fill="url(#eeBezel)"/>' +
            `<g class="lcd${lit ? ' lit' : ''}"><rect x="31" y="31" width="188" height="84" rx="8" fill="url(#${lit ? 'eeGlassL' : 'eeGlass'})"/>${lcd}${lcdSVG(on ? shown : '', 46, 49)}</g>` +
            '<path d="M31 39a8 8 0 0 1 8-8h104l-34 84H39a8 8 0 0 1-8-8z" fill="url(#eeGlare)" opacity=".45" pointer-events="none"/>';
        // زرّا تثبيت القراءة والإضاءة، وبينهما اسم الجهاز
        const btn = (id, x, pr, lab, inner) => `<g class="dmm-b${pr ? ' on' : ''}" data-mb="${id}" role="switch" tabindex="0" aria-checked="${pr}" aria-label="${esc(lab)}">` +
            `<rect class="hit" x="${x - 5}" y="121" width="68" height="35" rx="11"/><rect x="${x}" y="130" width="58" height="22" rx="9" fill="#060708"/>` +
            `<g transform="translate(0 ${pr ? 1.6 : 0})"><rect class="dmm-bk" x="${x}" y="127" width="58" height="22" rx="9" fill="url(#eeBtn)"/><path d="M${x + 9} 127.9H${x + 49}" stroke="#fff" stroke-opacity=".22"/>${inner}` +
            (pr ? `<circle cx="${x + 50}" cy="133" r="2" fill="#fbbf24"/>` : '') + '</g></g>';
        const sun = (cx, cy) => `<circle class="dmm-ic" cx="${cx}" cy="${cy}" r="3.6"/>` + [0, 45, 90, 135, 180, 225, 270, 315].map(a => { const [x0, y0] = onC(cx, cy, 5.8, a), [x1, y1] = onC(cx, cy, 8.2, a); return `<path class="dmm-icl" d="M${x0} ${y0}L${x1} ${y1}"/>`; }).join('');
        s += btn('hold', 27, held, 'HOLD', txt(56, 141.5, 'HOLD', 'dmm-bt')) + btn('light', 165, lit, T('إضاءة الشاشة', 'Backlight'), sun(194, 138)) +
            txt(125, 139, 'CTE', 'dmm-brand') + txt(125, 149.5, 'DMM-26', 'dmm-model');
        // لوحة المفتاح: أقواس ملوّنة لكل وظيفة ومواضع المدى حولها
        s += `<circle cx="${D.cx}" cy="${D.cy + 1.5}" r="80" fill="#0b0c0e"/><circle cx="${D.cx}" cy="${D.cy}" r="78" fill="url(#eeFace)"/><circle cx="${D.cx}" cy="${D.cy}" r="78" fill="none" stroke="#fff" stroke-opacity=".07"/>`;
        [['V', 15, 105, '#facc15'], ['A', 105, 195, '#38bdf8'], ['R', 195, 345, '#4ade80']].forEach(([f, a0, a1, c]) => {
            s += `<path d="${arcD(D.cx, D.cy, 73, a0 + 3, a1 - 3)}" fill="none" stroke="${c}" stroke-opacity="${p.f === f ? 0.95 : 0.35}" stroke-width="3" stroke-linecap="round"/>`;
        });
        [['DCV', 60, 'V'], ['DCA', 142, 'A'], ['Ω', 270, 'R']].forEach(([t, a, f]) => { const [x, y] = onC(D.cx, D.cy, 93, a); s += txt(x, f2(y + 3.5), t, 'dmm-fn ' + f); });
        s += `<g role="radiogroup" aria-label="${T('مفتاح الاختيار', 'Selector dial')}">`;
        EE_DIAL.forEach(q => {
            const [x, y] = onC(D.cx, D.cy, D.lr, q.ang), sel = q.id === p.id;
            s += `<g class="dp ${q.f}${sel ? ' on' : ''}" data-dial="${q.id}" role="radio" aria-checked="${sel}" tabindex="${sel ? 0 : -1}" aria-label="${esc(dialName(q))}">` +
                `<circle class="hit" cx="${x}" cy="${y}" r="14"/>${sel ? `<circle class="dp-on" cx="${x}" cy="${y}" r="12.5"/>` : ''}${txt(x, f2(y + 3.4), q.lab, 'dp-t')}</g>`;
        });
        s += '</g>';
        // المقبض: قرص بحزوز، ومسكة طويلة بسهم، ولمعة ثابتة فوقه (الضوء ما يدور ويا المقبض)
        const kr = D.kr;
        s += `<g class="dmm-knob" data-knob="dial"><circle cx="${D.cx + 1.5}" cy="${D.cy + 4.5}" r="${kr + 1}" fill="#000" fill-opacity=".5"/><circle class="kc" cx="${D.cx}" cy="${D.cy}" r="${kr}" fill="url(#eeKnob)"/>` +
            `<g transform="rotate(${p.ang} ${D.cx} ${D.cy})">`;
        for (let a = 0; a < 360; a += 12) { const [x0, y0] = onC(D.cx, D.cy, kr - 4.5, a), [x1, y1] = onC(D.cx, D.cy, kr - 0.8, a); s += `<path d="M${x0} ${y0}L${x1} ${y1}" stroke="#000" stroke-opacity=".35" stroke-width="1.6"/>`; }
        s += `<rect x="${D.cx - 11}" y="${D.cy - kr - 5}" width="22" height="${2 * kr + 10}" rx="10" fill="#000" fill-opacity=".45" transform="translate(1.4 3.2)"/>` +
            `<rect x="${D.cx - 11}" y="${D.cy - kr - 5}" width="22" height="${2 * kr + 10}" rx="10" fill="url(#eeGrip)"/><path d="M${D.cx - 6} ${D.cy - kr + 3}H${D.cx + 6}" stroke="#fff" stroke-opacity=".2"/>` +
            `<path d="M${D.cx} ${D.cy - kr - 2}l-5 9.5h10z" fill="#fbbf24"/></g><circle cx="${D.cx}" cy="${D.cy}" r="${kr}" fill="url(#eeDome)" opacity=".3" pointer-events="none"/></g>`;
        // المقابس: A و VΩ ينضغطان لنقل السلك الأحمر، و COM ثابت للأسود. الحلقة النابضة على المقبس المطلوب
        const want = p.f === 'A' && mm.jack !== 'a' ? 'a' : on && p.f !== 'A' && mm.jack === 'a' ? 'v' : '';
        [['a', 'A', '#e11d48'], ['com', 'COM', '#1c1c1f'], ['v', 'VΩ', '#e11d48']].forEach(([id, lb, c]) => {
            const x = D.jx[id], y = D.jy, pick = id !== 'com';
            s += (pick ? `<g class="jk${want === id ? ' want' : ''}" data-jack="${id}" role="radio" aria-checked="${mm.jack === id || (id === 'v' && mm.jack !== 'a')}" tabindex="0" aria-label="${T('المقبس', 'Jack')} ${lb}"><circle class="hit" cx="${x}" cy="${y}" r="19"/>` : '<g>') +
                txt(x, 327, lb, 'dmm-jl') + (want === id ? `<circle class="jk-ring" cx="${x}" cy="${y}" r="16.5"/>` : '') +
                `<circle cx="${x + 0.8}" cy="${y + 1.8}" r="13" fill="#000" fill-opacity=".55"/><circle cx="${x}" cy="${y}" r="12.5" fill="${c}"/><circle cx="${x}" cy="${y}" r="12.5" fill="url(#eeDome)"/>` +
                `<circle cx="${x}" cy="${y}" r="7.8" fill="url(#eeMetal)"/><circle cx="${x}" cy="${y}" r="3.9" fill="url(#eeHole)"/></g>`;
        });
        s += txt(D.jx.a, 365.5, '2A MAX · FUSED', 'dmm-r') + txt(D.jx.v, 365.5, '600V MAX', 'dmm-r');
        return s + plugG(D.jx.com, D.jy, false) + plugG(D.jx[mm.jack === 'a' ? 'a' : 'v'], D.jy, true);
    }

    // ----- مصدر الجهد المستمر: عارضان (الجهد والتيار)، مقبضان (الجهد وحد التيار)، زر الإخراج، ومربطان (140 × 380) -----
    const PSU = { w: 140, h: 380, vk: [70, 184, 25], ik: [70, 258, 19], pn: [44, 354], pp: [96, 354] };
    function psDisp(x, y, str, unit, cls, dim) {
        const { cells } = cellsOf(str, 4);
        let h = `<rect x="${x}" y="${y}" width="106" height="42" rx="6" fill="#050607" stroke="#000"/><rect x="${x + 1}" y="${y + 1}" width="104" height="40" rx="5" fill="none" stroke="#fff" stroke-opacity=".07"/><g class="ps-d ${cls}${dim ? ' dim' : ''}">`;
        cells.forEach((q, i) => { const cx = x + 8 + i * 19; h += digitSVG(cx, y + 8, 14, 26, 3.4, segsOf(q.c)) + `<circle class="ps-dp${q.dp ? ' on' : ''}" cx="${cx + 16.2}" cy="${y + 32.6}" r="1.6"/>`; });
        return h + '</g>' + txt(x + 96, y + 34, unit, 'ps-u');
    }
    const psLed = (x, y, on, lab, c) => (on ? `<circle cx="${x}" cy="${y}" r="9" fill="${c}" fill-opacity=".22"/>` : '') +
        `<circle cx="${x}" cy="${y}" r="4.6" fill="${on ? c : '#2b2f36'}"/><circle cx="${x - 1.4}" cy="${y - 1.6}" r="1.5" fill="#fff" fill-opacity="${on ? 0.8 : 0.18}"/>` + txt(x + 9, y + 3.2, lab, 'ps-l', 'start');
    // مقبض دوّار: t من 0 إلى 1 يدوّره من −135° إلى +135°
    function knobG(cx, cy, r, t, id, label, aria, R, v, vt) {
        const a = f1(-135 + 270 * clamp(t, 0, 1));
        let s = `<g class="kn" data-knob="${id}" role="slider" tabindex="0" aria-label="${esc(aria)}" aria-valuemin="${R.min}" aria-valuemax="${R.max}" aria-valuenow="${v}" aria-valuetext="${esc(vt)}"><circle class="hit" cx="${cx}" cy="${cy}" r="${r + 11}"/>`;
        for (let i = 0; i <= 10; i++) { const q = -135 + 27 * i, [x0, y0] = onC(cx, cy, r + 3.5, q), [x1, y1] = onC(cx, cy, r + (i % 5 ? 6.5 : 8.5), q); s += `<path class="kn-tk" d="M${x0} ${y0}L${x1} ${y1}"/>`; }
        s += `<circle cx="${cx + 1.4}" cy="${cy + 3.4}" r="${r}" fill="#000" fill-opacity=".5"/><circle class="kc" cx="${cx}" cy="${cy}" r="${r}" fill="#16181c"/><g transform="rotate(${a} ${cx} ${cy})">`;
        for (let q = 0; q < 360; q += 15) { const [x0, y0] = onC(cx, cy, r - 3, q), [x1, y1] = onC(cx, cy, r - 0.6, q); s += `<path d="M${x0} ${y0}L${x1} ${y1}" stroke="#4b5059" stroke-width="1.5"/>`; }
        return s + `<circle cx="${cx}" cy="${cy}" r="${f1(r * 0.7)}" fill="url(#eeMetal)"/><path d="M${cx} ${f1(cy - r + 2.5)}V${f1(cy - r * 0.32)}" stroke="#f97316" stroke-width="2.6" stroke-linecap="round"/></g>` +
            `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#eeDome)" opacity=".45" pointer-events="none"/>${txt(cx, cy + r + 17, label, 'ps-l')}</g>`;
    }
    const hexPts = (x, y, r) => [30, 90, 150, 210, 270, 330].map(a => onC(x, y, r, a).join(',')).join(' ');
    const postG = (x, y, c) => `<circle cx="${x + 1.2}" cy="${y + 3}" r="12.5" fill="#000" fill-opacity=".45"/><polygon points="${hexPts(x, y, 12.5)}" fill="url(#eeMetal)"/>` +
        `<circle cx="${x}" cy="${y}" r="8.6" fill="${c}"/><circle cx="${x}" cy="${y}" r="8.6" fill="url(#eeDome)"/><circle cx="${x}" cy="${y}" r="2.8" fill="url(#eeHole)"/>`;
    function psuG(st, m) {
        const P = PSU, on = st.on, cc = on && m.sol.cc;
        let s = shadowRR(0, 0, P.w, P.h, 16, 5, 11) + `<rect x="0" y="6" width="${P.w}" height="${P.h}" rx="16" fill="#101318"/><rect x="0" y="0" width="${P.w}" height="${P.h}" rx="16" fill="url(#eeCase)"/>` +
            `<rect x="1" y="1" width="${P.w - 2}" height="${P.h - 2}" rx="15" fill="none" stroke="#fff" stroke-opacity=".2"/><rect x="9" y="9" width="${P.w - 18}" height="${P.h - 18}" rx="10" fill="#1a1e25" stroke="#000" stroke-opacity=".5"/>` +
            txt(70, 26, 'DC POWER SUPPLY', 'ps-t') + txt(70, 37, '0–20 V · 0–3 A', 'ps-s');
        // المصدر مطفأ: العارضان يبينان القيم المضبوطة باهتة
        s += psDisp(17, 45, (on ? m.sol.vout : st.vs).toFixed(2), 'V', 'v', !on) + psDisp(17, 93, (on ? m.sol.I : st.il).toFixed(3), 'A', 'a', !on);
        s += psLed(34, 146, on && !cc, 'CV', '#4ade80') + psLed(88, 146, cc, 'CC', '#f87171');
        s += knobG(P.vk[0], P.vk[1], P.vk[2], (st.vs - PSV.min) / (PSV.max - PSV.min), 'vs', 'VOLTAGE', T('جهد المصدر', 'Supply voltage'), PSV, st.vs, fmt(st.vs, 'V')) +
            knobG(P.ik[0], P.ik[1], P.ik[2], (st.il - PSI.min) / (PSI.max - PSI.min), 'il', 'CURRENT', T('حد التيار', 'Current limit'), PSI, st.il, fmt(st.il, 'A'));
        s += `<g class="ps-out${on ? ' on' : ''}" data-act="pwr" role="switch" tabindex="0" aria-checked="${on}" aria-label="OUTPUT"><rect class="hit" x="18" y="294" width="104" height="38" rx="12"/>` +
            `<rect x="24" y="305" width="92" height="25" rx="9" fill="#060708"/><g transform="translate(0 ${on ? 1.6 : 0})"><rect class="ps-key" x="24" y="301" width="92" height="25" rx="9"/>` +
            `<path d="M33 302H107" stroke="#fff" stroke-opacity=".25"/><circle class="ps-kl" cx="38" cy="313.5" r="3.6"/>${txt(76, 317.6, 'OUTPUT', 'ps-k')}</g></g>`;
        return s + postG(P.pn[0], P.pn[1], '#1f1f23') + txt(P.pn[0] - 21, P.pn[1] + 5, '−', 'ps-pm') + postG(P.pp[0], P.pp[1], '#dc2626') + txt(P.pp[0] + 21, P.pp[1] + 5, '+', 'ps-pm');
    }

    // ----- لوحة الدائرة (PCB) بإحداثيات نقاط القياس نفسها -----
    // مربط المصدر: فوق اللوحة على الشاشة الضيقة (المصدر فوقها)، وتحتها على العريضة (المصدر يسارها والأسلاك تمر من الأسفل)
    const PCB = { x: 72, y: 18, w: 278, h: 214 };
    const eeTerm = wide => (wide ? { P: [84, 213], N: [102, 213], e: 232, d: 1 } : { P: [102, 37], N: [84, 37], e: 18, d: -1 });
    const RES_BODY = 'M84 30C64 30 58 42 58 58C58 74 64 86 84 86C100 86 104 79 116 79H224C236 79 240 86 256 86C276 86 282 74 282 58C282 42 276 30 256 30C240 30 236 37 224 37H116C104 37 100 30 84 30Z';
    // مقاومة مجسّمة أفقية حول (0، 0): أرجل فضية لحد الوسادتين (±28)، وجسم بانتفاخين، وحلقات ألوان، وتظليل أسطواني
    function res3D(c, id) {
        const five = c.length === 5, xs = five ? [104, 132, 160, 188, 246] : [110, 142, 174, 246];
        return '<path d="M-28 0H-18.5M18.5 0H28" stroke="#9ea3ab" stroke-width="2.4" stroke-linecap="round"/><path d="M-27.5 -.6H-19M19 -.6H27.5" stroke="#f4f4f5" stroke-width=".8" stroke-linecap="round"/>' +
            `<g transform="scale(.1786 .25) translate(-170 -58)"><clipPath id="${id}"><path d="${RES_BODY}"/></clipPath><path class="rb${five ? ' mf' : ''}" d="${RES_BODY}"/>` +
            xs.map((x, j) => (c[j] >= 0 ? `<rect clip-path="url(#${id})" x="${x - 7}" y="26" width="14" height="64" fill="${BC[c[j]][0]}"/>` : '')).join('') +
            `<path d="${RES_BODY}" fill="url(#eeCyl)"/><path d="M92 40H248" stroke="#fff" stroke-opacity=".4" stroke-width="4" stroke-linecap="round"/></g>`;
    }
    function pcbG(st, m, wide, tgt) {
        const P = EE_PTS[st.mode], on = st.on, I = m.sol.I, bx = P.B[0], jx = (124 + bx) / 2, B = PCB, tm = eeTerm(wide);
        const va = n => { const x = m.sol.at(n); return isNaN(x) ? 0 : x; };
        let s = shadowRR(B.x, B.y, B.w, B.h, 12, 4, 9) + `<rect x="${B.x}" y="${B.y + 4}" width="${B.w}" height="${B.h}" rx="12" fill="#092414"/>` +
            `<rect x="${B.x}" y="${B.y}" width="${B.w}" height="${B.h}" rx="12" fill="url(#eePcb)"/><rect x="${B.x}" y="${B.y}" width="${B.w}" height="${B.h}" rx="12" fill="url(#eeDots)"/>` +
            `<rect x="${B.x + 0.8}" y="${B.y + 0.8}" width="${B.w - 1.6}" height="${B.h - 1.6}" rx="11.2" fill="none" stroke="#a7f3c4" stroke-opacity=".3" stroke-width="1.2"/>`;
        [[340, 28], [340, 222], wide ? [82, 28] : [82, 222]].forEach(([x, y]) => { s += `<circle cx="${x}" cy="${y}" r="4.6" fill="url(#eeGold)"/><circle cx="${x}" cy="${y}" r="2.2" fill="#04120a"/>`; });
        s += txt(330, 229, 'CTE · LAB-1', 'pcb-n', 'end');
        // المسارات النحاسية تحت الطلاء الأخضر، والتيار يمشي عليها نقاطًا
        const [px, py] = tm.P, [nx, ny] = tm.N;
        let w = `M${px} ${py}V60H124`, fl = on ? flowP('ee-pa', [[px, py], [px, 60], [124, 60]], I) : '';
        if (st.mode === 'one') { w += `M168 60H215M271 60H318V196H${nx}V${ny}`; if (on) fl += flowP('ee-rt', [[318, 60], [318, 196], [nx, 196], [nx, ny]], I); }
        else if (st.mode === 'series') { w += `M168 60H215M271 60H318V100M318 156V196H271M215 196H${nx}V${ny}`; if (on) fl += flowP('ee-rt', [[168, 196], [nx, 196], [nx, ny]], I); }
        else { w += `M176 60V164M304 60V196H${nx}V${ny}` + [60, 112, 164].map(y => `M176 ${y}H212M268 ${y}H304`).join(''); if (on) fl += flowP('ee-rt', [[304, 164], [304, 196], [nx, 196], [nx, ny]], I); }
        s += `<path class="tr-s" d="${w}" transform="translate(.7 1.3)"/><path class="tr" d="${w}"/><path class="tr-h" d="${w}"/>`;
        // المربط الأزرق بلولبين، والأسلاك تدخله من الحافة
        const ty = Math.min(py, ny) - 12;
        s += `<rect x="75.5" y="${ty + 3}" width="38" height="25" rx="3.5" fill="#000" fill-opacity=".4"/><rect x="74" y="${ty}" width="38" height="25" rx="3.5" fill="url(#eeTB)"/>` +
            `<rect x="74.8" y="${ty + 0.8}" width="36.4" height="23.4" rx="3" fill="none" stroke="#fff" stroke-opacity=".28"/>` +
            [[px, '+'], [nx, '−']].map(([x, sg]) => `<circle cx="${x}" cy="${ty + 10}" r="5.6" fill="url(#eeMetal)"/><path d="M${x - 3.6} ${ty + 12.2}L${x + 3.6} ${ty + 7.8}" stroke="#3f3f46" stroke-width="1.5" stroke-linecap="round"/>${txt(x, ty + 22.5, sg, 'pcb-tb')}`).join('');
        // الوصلة J: سلك معزول مقوّس بين A و B (تنشال حتى يتوصل الأميتر مكانها على التوالي)
        const jd = `M124 60Q${jx} 22 ${bx} 60`;
        s += `<g class="ee-jmp${st.jumper ? ' on' : ''}" data-act="jmp" role="switch" tabindex="0" aria-checked="${st.jumper}" aria-label="${T('الوصلة J', 'Link J')}"><rect class="hit" x="116" y="20" width="${bx - 108}" height="36" rx="8"/>` +
            (st.jumper ? `<path class="jw-s" d="${jd}" transform="translate(2 4)"/><path class="jw-m" d="${jd}"/><path class="jw-h" d="${jd}" transform="translate(-.6 -.9)"/>` : `<path class="jw-g" d="${jd}"/>`) +
            txt(jx, 31, 'J', 'pcb-l') + '</g>';
        if (on && st.jumper) fl += flow('ee-j', jd, I);
        // خانات المقاومات: وسادتان، والمقاومة أو سلك (التوالي) أو مكانها فارغ
        let parts = '';
        EE_SLOTS[st.mode].forEach(([cx, cy, vert, a, b, pts], k) => {
            const kd = eeKind(st.slots[k]), sel = st.mode !== 'one' && st.sel === k, name = 'R' + (k + 1);
            const lx = vert ? cx - 14 : cx, an = vert ? 'end' : 'middle', rot = vert ? ` transform="rotate(90 ${cx} ${cy})"` : '';
            let g = `<g transform="translate(${cx} ${cy})${vert ? ' rotate(90)' : ''}">`, sh = '';
            const pads = '<circle cx="-28" cy="0" r="4.4" fill="url(#eeMetal)"/><circle cx="28" cy="0" r="4.4" fill="url(#eeMetal)"/><circle cx="-28" cy="0" r="1.5" fill="#3f3f46"/><circle cx="28" cy="0" r="1.5" fill="#3f3f46"/>';
            if (kd) {
                const R = actualR(kd, k), i = (va(a) - va(b)) / R;
                if (on) fl += flowP('ee-r' + k, pts, i);
                g += (on && i * i * R > 0.25 ? '<ellipse class="res-glow" cx="0" cy="0" rx="36" ry="19" fill="url(#eeHot)"/>' : '') + pads + res3D(kd.c, 'eeRc' + k);
                sh = vert ? `<ellipse cx="${cx + 5}" cy="${cy + 2}" rx="6.5" ry="23" fill="url(#eeShade)"/>` : `<ellipse cx="${cx + 2}" cy="${cy + 7}" rx="23" ry="5.5" fill="url(#eeShade)"/>`;
            } else if (st.mode === 'series') {
                if (on) fl += flowP('ee-r' + k, pts, I);
                g += pads + '<path d="M-28 0C-14 -4.5 14 -4.5 28 0" fill="none" stroke="#b9bec6" stroke-width="2.2" stroke-linecap="round"/><path d="M-27 -.8C-14 -5.2 14 -5.2 27 -.8" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width=".7"/>';
            } else g += '<rect class="fp" x="-20" y="-7.5" width="40" height="15" rx="7"/>' + pads;
            parts += `<g class="ee-slot" data-slot="${k}" role="button" tabindex="0" aria-pressed="${sel}" aria-label="${name}: ${esc(kd ? fmtR(rSpec(kd.c).v) : T('فارغة', 'empty'))}">` +
                `<rect class="hit" x="${cx - 32}" y="${cy - 17}" width="64" height="34" rx="8"${rot}/>` +
                (sel ? `<rect class="ee-selbox" x="${cx - 34}" y="${cy - 14}" width="68" height="28" rx="10"${rot}/>` : '') +
                sh + g + '</g>' + txt(lx, vert ? cy - 3 : cy - 14, name, 'pcb-l', an) + txt(lx, vert ? cy + 12 : cy + 25, kd ? fmtR(rSpec(kd.c).v) : T('فارغة', 'empty'), 'pcb-v', an) + '</g>';
        });
        // نقاط القياس: وسادات ذهبية بثقب، وحلقة بلون المجس اللي عليها
        let pt = '';
        Object.keys(P).forEach(k => {
            const [x, y, dx, dy] = P[k];
            pt += `<g class="ee-pt${st.red === k ? ' r' : ''}${st.blk === k ? ' b' : ''}${tgt === k ? ' tgt' : ''}" data-pt="${k}" role="button" tabindex="0" aria-label="${T('النقطة', 'Point')} ${k}">` +
                `<circle class="hit" cx="${x}" cy="${y}" r="15"/><circle cx="${x + 0.8}" cy="${y + 1.7}" r="6.6" fill="#000" fill-opacity=".4"/>` +
                `<circle class="tp" cx="${x}" cy="${y}" r="6.3" fill="url(#eeGold)"/><circle cx="${x}" cy="${y}" r="2.3" fill="#3a2905"/></g>` +
                txt(x + dx, y + dy, k, 'pcb-p', dx > 0 ? 'start' : dx < 0 ? 'end' : 'middle');
        });
        return s + fl + parts + pt;
    }

    // ----- المجسّان والأسلاك (بإحداثيات المشهد) -----
    const PR_L = 74;   // طول المجس من رأسه إلى مخرج السلك
    const prAxis = a => [Math.sin(a * Math.PI / 180), -Math.cos(a * Math.PI / 180)];
    const prBack = (x, y, a, s) => { const [ux, uy] = prAxis(a); return [x + ux * PR_L * s, y + uy * PR_L * s]; };
    const PR_SHAPE = 'M-1.3 -15L0 0L1.3 -15ZM-7.5 -26h15v6.5h-15zM-5 -62h10v37h-10zM-4.2 -61.5L-2.6 -74H2.6L4.2 -61.5Z';
    function probe3D(pr, x, y, a, s, label, passive) {
        const col = pr === 'red' ? 'eePrR' : 'eePrB', tr = (dx, dy) => `translate(${f1(x + dx)} ${f1(y + dy)}) rotate(${f1(a)}) scale(${s})`;
        return `<g class="pr3-sh" data-psh="${pr}" transform="${tr(5, 4)}" fill="#000" fill-opacity=".28"><path d="${PR_SHAPE}"/></g>` + (passive
            ? `<g class="pr3 ${pr === 'red' ? 'r' : 'b'}" pointer-events="none" transform="${tr(0, 0)}">`
            : `<g class="pr3 ${pr === 'red' ? 'r' : 'b'}" data-probe="${pr}" role="button" tabindex="0" aria-label="${esc(label)}" transform="${tr(0, 0)}"><rect class="hit" x="-12" y="-82" width="24" height="64" rx="9"/>`) +
            '<path d="M-1.3 -15L0 0L1.3 -15Z" fill="url(#eeTip)"/><rect x="-2.6" y="-19.5" width="5.2" height="5" rx="1" fill="url(#eeTip)"/>' +
            `<rect x="-7.5" y="-26" width="15" height="6.5" rx="3" fill="url(#${col})"/><rect x="-5" y="-62" width="10" height="37" rx="4.5" fill="url(#${col})"/>` +
            [-55, -50, -45, -40].map(q => `<path d="M-4.6 ${q}H4.6" stroke="#000" stroke-opacity=".28" stroke-width="1.1"/>`).join('') +
            `<path d="M-4.2 -61.5L-2.6 -74H2.6L4.2 -61.5Z" fill="url(#${col})"/></g>`;
    }
    // سلك بين نقطتين: d0 و d1 اتجاه خروجه من كل طرف، والعنصر الثالث (اختياري) طول الانحناء
    function cableD(x0, y0, d0, x1, y1, d1) {
        const L = Math.hypot(x1 - x0, y1 - y0), k0 = d0[2] || clamp(L * 0.42, 18, 110), k1 = d1[2] || clamp(L * 0.42, 18, 110);
        return `M${f1(x0)} ${f1(y0)}C${f1(x0 + d0[0] * k0)} ${f1(y0 + d0[1] * k0)} ${f1(x1 + d1[0] * k1)} ${f1(y1 + d1[1] * k1)} ${f1(x1)} ${f1(y1)}`;
    }
    // مسار يمر بنقاط بزوايا مدوّرة (لترتيب أسلاك الأفوميتر حول اللوحة على الشاشة العريضة)
    function routeD(p, r) {
        let d = `M${f1(p[0][0])} ${f1(p[0][1])}`;
        for (let i = 1; i < p.length - 1; i++) {
            const [x0, y0] = p[i - 1], [x1, y1] = p[i], [x2, y2] = p[i + 1], l1 = Math.hypot(x1 - x0, y1 - y0) || 1, l2 = Math.hypot(x2 - x1, y2 - y1) || 1, q = Math.min(r, l1 / 2, l2 / 2);
            d += `L${f1(x1 - (x1 - x0) / l1 * q)} ${f1(y1 - (y1 - y0) / l1 * q)}Q${f1(x1)} ${f1(y1)} ${f1(x1 + (x2 - x1) / l2 * q)} ${f1(y1 + (y2 - y1) / l2 * q)}`;
        }
        const e = p[p.length - 1];
        return d + `L${f1(e[0])} ${f1(e[1])}`;
    }
    const cableG = (cls, d, w, data) => `<g class="cb ${cls}"${data ? ` data-cable="${data}"` : ''}><path class="cb-s" d="${d}" transform="translate(3 5)" stroke-width="${f1(w + 1.6)}"/>` +
        `<path class="cb-m" d="${d}" stroke-width="${w}"/><path class="cb-h" d="${d}" transform="translate(-.7 -1)" stroke-width="${f1(w * 0.3)}"/></g>`;
    // الأفوميتر لوحده (مختبر الدوائر): الجهاز وسلكاه نازلين نحو اللوحة
    function eeMeterSVG(mm, m) {
        const D = DMM, red = D.jx[mm.jack === 'a' ? 'a' : 'v'];
        return `<svg class="lsv ee-dmm" viewBox="0 0 ${D.w + 12} ${D.h + 44}" role="group" aria-label="${esc(dmmAria(mm, m))}">${eeDefs()}<g transform="translate(6 2)">${dmmG(mm, m)}` +
            cableG('b', cableD(D.jx.com, D.jy, [0, 1, 26], D.jx.com - 26, D.h + 44, [0, -1, 22]), 4.2) + cableG('r', cableD(red, D.jy, [0, 1, 26], red + 26, D.h + 44, [0, -1, 22]), 4.2) + '</g></svg>';
    }

    // ----- المنضدة كلها مشهد واحد: المصدر واللوحة والأفوميتر والأسلاك بينهم -----
    // الضيقة: المصدر والأفوميتر فوق واللوحة تحتهما. العريضة: الثلاثة بصف، وأسلاك الأفوميتر تلتف حول اللوحة حتى ما تغطي الجهاز
    function eeLay(wide) {
        return wide ? { wide, W: 846, H: 404, psu: { x: 6, y: 10, s: 0.9 }, pcb: { x: 150, y: 24, s: 1.55 }, dmm: { x: 602, y: 8, s: 0.94 }, ps: 1.15, park: { blk: [614, 388, 90], red: [718, 388, 90] }, top: 6, gap: 592, bench: 396 }
            : { wide, W: 360, H: 654, psu: { x: 4, y: 4, s: 0.84 }, pcb: { x: 4, y: 374, s: 352 / 278 }, dmm: { x: 128, y: 4, s: 0.912 }, ps: 1, park: { blk: [136, 365, 90], red: [238, 365, 90] } };
    }
    const layPt = (q, x, y, ox, oy) => [f2(q.x + ((x - (ox || 0)) * q.s)), f2(q.y + ((y - (oy || 0)) * q.s))];
    const pcbPt = (L, x, y) => layPt(L.pcb, x, y, PCB.x, PCB.y);
    // ميلان المجس على النقطة: لفوق ولليمين نحو الأفوميتر (والأسود يميل لليسار إذا المجسّان على النقطة نفسها).
    // على العريضة نقاط الصف السفلي يميل مجسها لتحت حتى يمشي سلكه تحت اللوحة
    function prLean(st, L, pr) {
        const P = EE_PTS[st.mode], me = P[st[pr]], same = pr === 'blk' && st.red === st.blk;
        if (L.wide && me[1] > 128) return same ? 205 : 155;
        return same ? -28 : 28;
    }
    // موضع المجس (الرأس والميلان) والسلك من مقبسه إليه
    function prPlace(st, L, pr) {
        const d = st.drag && st.drag.pr === pr && !st[pr] ? st.drag : null;
        if (d) return { x: d.x, y: d.y, a: d.a, free: true };
        if (st[pr]) { const q = EE_PTS[st.mode][st[pr]], [x, y] = pcbPt(L, q[0], q[1]); return { x, y, a: prLean(st, L, pr), on: true }; }
        const k = L.park[pr];
        return { x: k[0], y: k[1], a: k[2] };
    }
    function prCable(st, L, pr, q) {
        const D = DMM, red = pr === 'red', [jx, jy] = layPt(L.dmm, D.jx[red ? (st.jack === 'a' ? 'a' : 'v') : 'com'], D.jy), [bx, by] = prBack(q.x, q.y, q.a, L.ps), ax = prAxis(q.a);
        if (!L.wide || !q.on) return cableD(jx, jy, [0, 1, L.wide ? 30 : 40], bx, by, [ax[0], ax[1], q.on ? 26 : 30]);
        // العريضة: من رأس المجس لفوق ثم يمين فوق اللوحة، ونازل بالفراغ بين اللوحة والأفوميتر، ثم تحت الجهاز ويصعد للمقبس
        const o = red ? 0 : 6, bench = L.bench - o, gap = L.gap - o;
        if (ax[1] > 0) return routeD([[bx, by], [bx + ax[0] * 14, by + ax[1] * 14], [bx + ax[0] * 14 + 6, bench], [jx, bench], [jx, jy]], 14);
        const top = L.top + o;
        return routeD([[bx, by], [bx + ax[0] * 10, Math.max(top + 14, by + ax[1] * 10)], [bx + ax[0] * 10 + 8, top], [gap, top], [gap, bench], [jx, bench], [jx, jy]], 14);
    }
    function eeSceneSVG(st, m, L, tgt) {
        const b = L.pcb, tm = eeTerm(L.wide), names = { red: T('المجس الأحمر', 'Red probe'), blk: T('المجس الأسود', 'Black probe') };
        let s = `<svg class="lsv ee-scene${L.wide ? ' wide' : ''}" viewBox="0 0 ${L.W} ${L.H}" role="group" aria-label="${T('منضدة القياس: مصدر جهد، ولوحة دائرة، وأفوميتر', 'The bench: a power supply, a circuit board and a multimeter')}">` + eeDefs();
        s += `<g transform="translate(${L.psu.x} ${L.psu.y}) scale(${L.psu.s})">${psuG(st, m)}</g>`;
        s += `<g class="ee-board" transform="translate(${f2(b.x - PCB.x * b.s)} ${f2(b.y - PCB.y * b.s)}) scale(${f2(b.s)})">${pcbG(st, m, L.wide, tgt)}</g>`;
        s += `<g class="ee-dmm" role="group" aria-label="${esc(dmmAria(st, m))}" transform="translate(${L.dmm.x} ${L.dmm.y}) scale(${L.dmm.s})">${dmmG(st, m)}</g>`;
        // سلكا المصدر إلى مربط اللوحة
        [['b', PSU.pn, tm.N], ['r', PSU.pp, tm.P]].forEach(([c, p, t]) => {
            const [x0, y0] = layPt(L.psu, p[0], p[1]), [x1, y1] = pcbPt(L, t[0], tm.e);
            s += cableG(c, cableD(x0, y0, [0, 1, L.wide ? (c === 'b' ? 44 : 26) : 20], x1, y1, [0, tm.d, L.wide ? (c === 'b' ? 44 : 26) : 20]), 3.6);
        });
        // المجسّان: الأسلاك أولًا ثم المجسّان فوقها (الأحمر آخرًا)
        const pl = { blk: prPlace(st, L, 'blk'), red: prPlace(st, L, 'red') };
        s += ['blk', 'red'].map(pr => cableG(pr === 'red' ? 'r' : 'b', prCable(st, L, pr, pl[pr]), 4, pr)).join('');
        s += ['blk', 'red'].map(pr => probe3D(pr, pl[pr].x, pl[pr].y, pl[pr].a, L.ps, names[pr] + (st[pr] ? ` ${T('على', 'on')} ${st[pr]}` : ''))).join('');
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
        const say = [], warn = [], tips = [], ja = st.jack === 'a';
        const fuseTxt = T('انقطع فيوز مقبس A: الجهاز وُصل على التوازي والسلك الأحمر في مقبس A (ولو لحظة أثناء نقل المجسّين)، ومقاومته هناك صغيرة جدًا فصار قصرًا ومرّ فيه أكثر من 2 A. بدّل الفيوز، ثم صِل الأميتر على التوالي: أطفئ المصدر، وافتح الوصلة J، وضع المجسّين على النقطتين A و B، ثم شغّل المصدر.',
            'The A-jack fuse blew: the meter was connected in parallel with the red lead in the A jack (even for a moment while moving the probes); its resistance there is tiny, so it made a short circuit and more than 2 A flowed through it. Replace the fuse, then connect the ammeter in series: turn the supply off, remove link J, put the probes on points A and B, then turn the supply on.');
        if (p.f === 'off') say.push(T('الجهاز مطفأ. أدر المفتاح إلى ما تريد قياسه: V للجهد، و A للتيار، و Ω للمقاومة.', 'The meter is off. Turn the dial to what you want to measure: V for voltage, A for current, Ω for resistance.'));
        else if (c.none) say.push(T('ركّب المجسّين على نقطتين في الدائرة: اسحب المجس إلى النقطة، أو اختره ثم اضغط النقطة.', 'Put both probes on two points of the circuit: drag a probe onto a point, or pick it and tap the point.'));
        else if (p.f === 'V') {
            if (ja) say.push(T('السلك الأحمر في مقبس A، فدائرة الفولتميتر غير موصولة والقراءة صفر. أرجعه إلى مقبس VΩ (اضغط المقبس في الجهاز).', 'The red lead is in the A jack, so the voltmeter is not connected and reads zero. Move it back to the VΩ jack (tap the jack on the meter).'));
            else say.push(c.same ? T('المجسّان على النقطة نفسها، فالجهد بينهما صفر.', 'Both probes are on the same point, so the voltage between them is zero.')
                : c.gap ? T('الفولتميتر على طرفي الوصلة المفتوحة J: يقرأ جهد المصدر كله، لأن الدائرة مفتوحة فلا يمر تيار ولا يهبط جهد على المقاومات.', 'The voltmeter is across the open link J: it reads the whole supply voltage, because the circuit is open, no current flows and no voltage drops across the resistors.')
                    : c.across.length ? T(`الفولتميتر على التوازي مع ${names(c.across)}: يقرأ الجهد عليها${c.supply ? '، وهو هنا جهد المصدر نفسه لأنها موصولة على طرفيه مباشرة' : ''}.`,
                        `The voltmeter is in parallel with ${names(c.across)}: it reads the voltage across it${c.supply ? ', which here equals the supply voltage because it sits directly across the supply' : ''}.`)
                        : c.supply ? T('الفولتميتر على طرفي المصدر: يقرأ جهده.', 'The voltmeter is across the supply: it reads its voltage.')
                            : T(`الفولتميتر يقرأ فرق الجهد بين ${L(st.red)} و ${L(st.blk)}.`, `The voltmeter reads the potential difference between ${st.red} and ${st.blk}.`));
            if (!st.on) tips.push(T('المصدر مطفأ فلا يوجد جهد. شغّله من زر OUTPUT.', 'The supply is off, so there is no voltage. Turn it on with OUTPUT.'));
        } else if (p.f === 'A') {
            if (!st.fuse) warn.push(fuseTxt);
            else if (!ja) say.push(T('السلك الأحمر في مقبس VΩ، والتيار لا يمر في الجهاز من هذا المقبس فالقراءة صفر. لقياس التيار انقل السلك إلى مقبس A (اضغط المقبس في الجهاز).', 'The red lead is in the VΩ jack; current does not flow through the meter from this jack, so it reads zero. To measure current, move the lead to the A jack (tap the jack on the meter).'));
            else if (c.gap) say.push(T('الأميتر على التوالي مكان الوصلة J، فيمر فيه تيار الدائرة كله.', 'The ammeter is in series in place of link J, so the whole circuit current flows through it.'));
            else if (c.same) say.push(st.jumper && c.ab ? T('الوصلة J ما زالت موصولة، فالتيار يمر فيها لا في الأميتر. افتح الوصلة ليمر التيار في الأميتر.', 'Link J is still in place, so the current goes through it instead of the ammeter. Remove the link so the current flows through the ammeter.')
                : T('المجسّان على النقطة نفسها، فلا يمر تيار في الأميتر.', 'Both probes are on the same point, so no current flows through the ammeter.'));
            else if ((c.across.length || c.supply) && st.on && Math.abs(m.x) > 1e-9) warn.push(T(`الأميتر موصول على التوازي مع ${c.across.length ? names(c.across) : 'المصدر'}: مقاومته شبه صفر، فصار قصرًا عليها وتغيّرت الدائرة. الأميتر يوصل دائمًا على التوالي.`,
                `The ammeter is in parallel with ${c.across.length ? names(c.across) : 'the supply'}: its resistance is almost zero, so it shorts it out and changes the circuit. An ammeter always goes in series.`) + (m.sol.cc ? T(' والمصدر وصل حد تياره فدخل وضع CC ونزل جهده.', ' The supply hit its current limit (CC) and its voltage dropped.') : ''));
            else say.push(T('لقياس تيار الدائرة: أطفئ المصدر، وافتح الوصلة J، وضع الأميتر مكانها (أي على التوالي)، ثم شغّل المصدر.', 'To measure the circuit current: turn the supply off, remove link J, put the ammeter in its place (in series), then turn the supply on.'));
            if (st.fuse && !st.on) tips.push(T('المصدر مطفأ فلا يمر تيار.', 'The supply is off, so no current flows.'));
        } else if (ja) say.push(T('السلك الأحمر في مقبس A، فالأوميتر غير موصول ويقرأ OL. أرجعه إلى مقبس VΩ لقياس المقاومة.', 'The red lead is in the A jack, so the ohmmeter is not connected and reads OL. Move it back to the VΩ jack to measure resistance.'));
        else if (m.live) warn.push(T('أطفئ المصدر قبل قياس المقاومة: الأوميتر يقيس بتيار من بطاريته الداخلية، والجهد الموجود في الدائرة يفسد القراءة وقد يضر الجهاز.', 'Turn the supply off before measuring resistance: the ohmmeter measures with a current from its own battery, and the voltage in the circuit spoils the reading and may damage the meter.'));
        else if (c.same) say.push(T('المجسّان متلامسان (على النقطة نفسها) فالقراءة صفر. لا تتركهما هكذا مدة طويلة، لأن تيار البطارية الداخلية يبقى يمر فتفرغ.', 'The probes are touching (on the same point), so it reads zero. Do not leave them like this for long: the internal battery keeps supplying current and runs down.'));
        else if (m.open) say.push(T('لا يوجد مسار بين النقطتين، فالأوميتر يقرأ OL (مقاومة لا نهائية).', 'There is no path between the two points, so the ohmmeter reads OL (infinite resistance).'));
        else say.push(eeOhmSay(st, m));
        if (ja && p.f !== 'A') {   // السلك الأحمر بمقبس A والمفتاح على غير التيار: الجهاز سلك بين المجسّين
            if (!st.fuse) warn.push(fuseTxt);
            else if (!c.none && Math.abs(m.ia) > 1e-6) warn.push(T('انتبه: السلك الأحمر في مقبس A، فالجهاز الآن مثل سلك بين المجسّين (مقاومته صغيرة جدًا) يقصّر ما بينهما، ويمر فيه تيار.', 'Careful: the red lead is in the A jack, so the meter is now like a wire between the probes (a tiny resistance): it shorts whatever is between them, and current flows through it.'));
        }
        if (p.f !== 'off' && st.hold && st.hold.d === st.dial) tips.push(T('القراءة مثبتة (HOLD): الشاشة لا تتغير حتى تضغط HOLD مرة أخرى أو تدير المفتاح.', 'The reading is held (HOLD): the display will not change until you press HOLD again or turn the dial.'));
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

    // ----- التحكم بالسحب: المقابض والمجسّان -----
    // سحب داخل حاوية ثابتة (الرسم يتبدل تحتها، فالمؤشر ينمسك بالحاوية). start(e) يرجع {move، end} أو null.
    // يمنع الضغطة اللي تجي بعد السحب، ويوقف تمرير الصفحة أثناءه
    function dragBox(box, start) {
        let d = null;
        const hold = e => { if (d && e.cancelable) e.preventDefault(); };
        box.addEventListener('pointerdown', e => {
            if (e.button > 0 || d) return;
            const h = start(e);
            if (!h) return;
            d = Object.assign(h, { id: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false });
            try { box.setPointerCapture(e.pointerId); } catch (_) { /* المتصفح ما يدعم الإمساك */ }
            // باللمس: الرسم يتبدل والإصبع بعده عليه، وحركة الإصبع تبقى توصل للقطعة القديمة وحدها. إذا ما منعت التمرير، المتصفح يقطع السحب
            if (e.pointerType !== 'mouse') e.target.addEventListener('touchmove', hold, { passive: false });
            e.preventDefault();
        });
        box.addEventListener('pointermove', e => {
            if (!d || e.pointerId !== d.id) return;
            if (!d.moved && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 5) return;
            d.moved = true;
            d.move(e);
        });
        const end = e => {
            if (!d || e.pointerId !== d.id) return;
            const h = d;
            d = null;
            if (h.moved) { box._noClick = true; setTimeout(() => { box._noClick = false; }, 0); }
            h.end(e, h.moved);
        };
        box.addEventListener('pointerup', end);
        box.addEventListener('pointercancel', end);
        box.addEventListener('touchmove', hold, { passive: false });
        if (!box._clickGuard) { box._clickGuard = true; box.addEventListener('click', e => { if (box._noClick) { e.stopPropagation(); e.preventDefault(); } }, true); }
    }
    // زاوية المؤشر حول مركز (مع عقارب الساعة من الأعلى)، ومركز عنصر على الشاشة
    const angOf = (e, cx, cy) => (Math.atan2(e.clientX - cx, -(e.clientY - cy)) * 180 / Math.PI + 360) % 360;
    const centerOf = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
    // تحكم الأفوميتر (مشترك بين المنضدة ومختبر الدوائر): المفتاح بالضغط أو السحب أو العجلة أو الأسهم، والمقبسان، و HOLD والإضاءة.
    // upd(محدد) يرسم من جديد ويرجّع التركيز، cur() القراءة الحية الأخيرة
    function bindDmm(box, mm, upd, cur) {
        const near = a => EE_DIAL.reduce((b, q) => { const d = Math.abs(((a - q.ang + 540) % 360) - 180); return d < b[0] ? [d, q] : b; }, [999, EE_DIAL[0]])[1];
        const step = k => { const n = EE_DIAL.length, i = Math.max(0, EE_DIAL.findIndex(q => q.id === mm.dial)); return EE_DIAL[(i + k + n) % n]; };
        const press = id => {
            if (id === 'light') { mm.light = !mm.light; return; }
            if (mm.hold) { mm.hold = null; return; }
            const m = cur();
            if (m && m.p.f !== 'off') mm.hold = { d: mm.dial, s: m.lcd };
        };
        box.addEventListener('click', e => {
            const d = e.target.closest('[data-dial]'), j = e.target.closest('[data-jack]'), b = e.target.closest('[data-mb]');
            if (d) dmmSetDial(mm, d.getAttribute('data-dial'));
            else if (j) mm.jack = j.getAttribute('data-jack');
            else if (b) press(b.getAttribute('data-mb'));
            else return;
            upd();
        });
        box.addEventListener('keydown', e => {
            const d = e.target.closest('[data-dial]'), j = e.target.closest('[data-jack]'), b = e.target.closest('[data-mb]'), ok = e.key === 'Enter' || e.key === ' ';
            if (d) {
                const k = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
                if (!k && !ok) return;
                e.preventDefault();
                dmmSetDial(mm, k ? step(k).id : d.getAttribute('data-dial'));
                upd(`[data-dial="${mm.dial}"]`);
            } else if ((j || b) && ok) {
                e.preventDefault();
                if (j) mm.jack = j.getAttribute('data-jack'); else press(b.getAttribute('data-mb'));
                upd(j ? `[data-jack="${mm.jack}"]` : `[data-mb="${b.getAttribute('data-mb')}"]`);
            }
        });
        // سحب المقبض: يقف على أقرب موضع لاتجاه الإصبع
        dragBox(box, e => {
            const k = e.target.closest('[data-knob="dial"]');
            if (!k) return null;
            const [cx, cy] = centerOf(k.querySelector('.kc'));
            return { move: ev => { const q = near(angOf(ev, cx, cy)); if (q.id !== mm.dial) { dmmSetDial(mm, q.id); upd(); } }, end: () => {} };
        });
        box.addEventListener('wheel', e => {
            if (!e.target.closest('[data-knob="dial"]')) return;
            e.preventDefault();
            dmmSetDial(mm, step(e.deltaY > 0 ? 1 : -1).id);
            upd();
        }, { passive: false });
    }

    // ----- منضدة القياس -----
    // الطالب يتحكم بكل شي: يسحب المجسّين على النقاط، ويدوّر مفتاح الأفوميتر ومقبضَي المصدر، وينقل السلك الأحمر بين المقبسين،
    // ويثبّت القراءة ويضيء الشاشة، ويشغّل المصدر وينزع الوصلة J ويبدّل المقاومات. والمشهد يترتب حسب عرض الشاشة
    const WIDE_Q = '(min-width: 760px)';
    function eeBench(body) {
        const st = S.ee;
        body.innerHTML = `
            <div class="card lab-bench ee-bcard">
                <div class="ee-scene-box" data-scene></div>
                <div class="ee-dock">
                    <div class="ee-probes">
                        <button class="ee-pr r" data-pr="red"><i></i>${T('المجس الأحمر', 'Red probe')}<b class="ltr" data-at="red"></b></button>
                        <button class="ee-pr b" data-pr="blk"><i></i>${T('المجس الأسود', 'Black probe')}<b class="ltr" data-at="blk"></b></button>
                        <button class="btn sm ghost" data-act="unplug">${T('افصلهما', 'Unplug')}</button>
                    </div>
                    <div class="ee-mctl">
                        ${segBtns('mini ee-fn', [['off', T('إطفاء', 'Off')], ['V', T('جهد V', 'Volts V')], ['A', T('تيار A', 'Amps A')], ['R', T('مقاومة Ω', 'Ohms Ω')]], dialAt(st.dial).f)}
                        <div class="chips ee-rng" data-rng></div>
                    </div>
                    <div class="btns ee-mbtns"><button class="btn sm" data-act="rec">${I('plus')} ${T('سجّل القراءة', 'Record reading')}</button>
                        <button class="btn sm danger" data-act="fuse" hidden>${T('بدّل الفيوز', 'Replace the fuse')}</button></div>
                </div>
                <p class="faint lab-hint" data-tip></p>
            </div>
            <div class="lab-cols">
                <div class="lab-main">
                    <div class="card lab-ctl ee-ctl">
                        <h4 class="lab-h">${I('zap')} ${T('لوحة الدائرة', 'The circuit board')}</h4>
                        ${segBtns('mini ee-mode', [['one', T('مقاومة واحدة', 'One resistor')], ['series', T('توالي', 'Series')], ['par', T('توازي', 'Parallel')]], st.mode)}
                        <div data-slotsel></div>
                        <h4 class="lab-h ee-kh">${T('علبة المقاومات', 'Resistor box')} <span class="faint" data-kfor></span></h4>
                        <div class="ee-kit" data-kit></div>
                        <p class="faint ee-note">${T('اضغط مقاومة في اللوحة ثم اختر من العلبة لتبديلها. وتصنع مقاومة جديدة من «ألوان المقاومات».', 'Tap a resistor on the board, then pick one from the box to swap it. Make new resistors in “Color code”.')}</p>
                        <h4 class="lab-h ee-kh">${T('مصدر الجهد المستمر', 'DC power supply')}</h4>
                        ${slider('vs', T('جهد المصدر', 'Supply voltage') + ' V', PSV.min, PSV.max, PSV.step, st.vs)}
                        ${slider('il', T('حد التيار', 'Current limit') + ' A', PSI.min, PSI.max, PSI.step, st.il)}
                        <div class="btns ee-cbtns"><button class="btn sm" data-act="pwr"></button><button class="btn sm ghost" data-act="jmp"></button></div>
                        <a class="ee-go" href="#/lab/build">${IC.build} ${T('تريد دائرة أخرى؟ ابنِها بنفسك في «مختبر الدوائر»', 'Want another circuit? Build it yourself in the circuit lab')}</a>
                    </div>
                </div>
                <div class="lab-side">
                    ${results()}
                    <div class="card lab-res" data-res></div>
                    ${idea(T('الأفوميتر (AVO) جهاز واحد يقيس الأمبير والفولت والأوم. الفولتميتر يوصل على التوازي مع العنصر، ومقاومته كبيرة جدًا فلا يسحب تيارًا يُذكر، والسلك الأحمر في مقبس VΩ. الأميتر يوصل على التوالي والسلك الأحمر في مقبس A، ومقاومته صغيرة جدًا، فلو وُصل على التوازي لصار قصرًا وانقطع فيوزه. والأوميتر يقيس المقاومة بتيار من بطاريته الداخلية، لذلك يجب أن يكون المصدر مطفأً. ابدأ دائمًا بأعلى مدى ثم اخفضه حتى تحصل على أدق قراءة.',
                        'A multimeter (AVO) measures amps, volts and ohms in one instrument. A voltmeter goes in parallel with the component with the red lead in the VΩ jack; its resistance is very high, so it draws almost no current. An ammeter goes in series with the red lead in the A jack; its resistance is tiny, so in parallel it would make a short circuit and blow its fuse. The ohmmeter measures resistance with a current from its own battery, so the supply must be off. Always start on the highest range, then lower it for the most precise reading.'))}
                </div>
            </div>`;
        const $ = q => body.querySelector(q);
        const box = $('[data-scene]'), res = $('[data-res]'), kit = $('[data-kit]'), rng = $('[data-rng]'), slotSel = $('[data-slotsel]');
        const mq = window.matchMedia(WIDE_Q);
        let L = eeLay(mq.matches), last = null, tgt = null;
        const tipFor = () => (!st.red && !st.blk ? T('اسحب مجسًّا من جنب الأفوميتر وضعه على نقطة في الدائرة، أو اختره من الزرّين ثم اضغط النقطة.', 'Drag a probe from beside the meter onto a point of the circuit, or pick it with the buttons and tap the point.')
            : !st.red || !st.blk ? (st.next === 'red' ? T('ضع المجس الأحمر: اسحبه إلى نقطة، أو اضغط النقطة.', 'Place the red probe: drag it to a point, or tap the point.') : T('ضع المجس الأسود: اسحبه إلى نقطة، أو اضغط النقطة.', 'Place the black probe: drag it to a point, or tap the point.'))
                : T('اسحب أي مجس إلى نقطة أخرى. ودوّر مفتاح الأفوميتر ومقبضَي المصدر بالسحب، واضغط المقبس A أو VΩ لتنقل السلك الأحمر.', 'Drag either probe to another point. Turn the meter’s dial and the supply knobs by dragging, and tap the A or VΩ jack to move the red lead.'));
        const upd = focus => {
            let m = eeMeasure(st);
            if (m.blow) { st.fuse = false; st.hold = null; toast(T('انقطع فيوز مقبس A في الأفوميتر!', 'The meter’s A-jack fuse blew!')); m = eeMeasure(st); }
            last = m;
            box.innerHTML = eeSceneSVG(st, m, L, tgt);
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
            ['vs', 'il'].forEach(k => { const inp = $(`input[data-k="${k}"]`); if (inp && +inp.value !== st[k]) inp.value = st[k]; });
            out(body, 'vs', fmt(st.vs, 'V')); out(body, 'il', fmt(st.il, 'A'));
            res.innerHTML = eeRes(st, m);
            eeCheck(st, m);
            if (focus) { const n = body.querySelector(focus); if (n) n.focus(); }
            startFlow();
        };
        // الشاشة تكبر أو تصغر: يتبدل ترتيب المشهد (وينشال المستمع إذا الصفحة انسدت)
        const onMq = () => {
            if (!box.isConnected) { if (mq.removeEventListener) mq.removeEventListener('change', onMq); else mq.removeListener(onMq); return; }
            L = eeLay(mq.matches);
            upd();
        };
        if (mq.addEventListener) mq.addEventListener('change', onMq); else mq.addListener(onMq);
        // المشهد: نقطة ← تركيب المجس المختار، مقاومة ← اختيارها للتبديل، الوصلة والمصدر ← قلب حالتهما، المجس (بالكيبورد) ← اختياره
        const place = k => { const pr = st.next || 'red', o = pr === 'red' ? 'blk' : 'red'; st[pr] = k; if (!st[o]) st.next = o; };
        const act = (t, key) => {
            const pt = t.closest('[data-pt]'), sl = t.closest('[data-slot]'), a = t.closest('[data-act]'), pb = t.closest('[data-probe]');
            if (pt) { const k = pt.getAttribute('data-pt'); place(k); upd(key && `[data-pt="${k}"]`); }
            else if (sl) {
                if (st.mode !== 'one') st.sel = +sl.getAttribute('data-slot');
                upd(key && `[data-slot="${sl.getAttribute('data-slot')}"]`);
                if (!key) $('[data-tip]').textContent = T(`اخترت R${st.sel + 1}: اختر لها مقاومة من «علبة المقاومات».`, `R${st.sel + 1} selected: pick a resistor for it from the resistor box.`);
            } else if (a) {
                const x = a.getAttribute('data-act');
                if (x === 'pwr') st.on = !st.on; else if (x === 'jmp') st.jumper = !st.jumper;
                upd(key && `[data-scene] [data-act="${x}"]`);
            } else if (pb && key) { st.next = pb.getAttribute('data-probe'); upd(`[data-probe="${st.next}"]`); }
        };
        box.addEventListener('click', e => act(e.target, false));
        const setKnob = (k, v) => { const R = k === 'vs' ? PSV : PSI; st[k] = clamp(+(Math.round(v / R.step) * R.step).toFixed(2), R.min, R.max); };
        box.addEventListener('keydown', e => {
            if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('[data-pt],[data-slot],[data-act],[data-probe]')) { e.preventDefault(); act(e.target, true); return; }
            const kn = e.target.closest('[data-knob="vs"],[data-knob="il"]');
            if (!kn) return;
            const k = kn.getAttribute('data-knob'), R = k === 'vs' ? PSV : PSI, n = e.shiftKey ? 10 : 1;
            const v = { ArrowUp: st[k] + R.step * n, ArrowRight: st[k] + R.step * n, ArrowDown: st[k] - R.step * n, ArrowLeft: st[k] - R.step * n, PageUp: st[k] + R.step * 10, PageDown: st[k] - R.step * 10, Home: R.min, End: R.max }[e.key];
            if (v == null) return;
            e.preventDefault();
            setKnob(k, v);
            upd(`[data-knob="${k}"]`);
        });
        box.addEventListener('wheel', e => {
            const kn = e.target.closest('[data-knob="vs"],[data-knob="il"]');
            if (!kn) return;
            e.preventDefault();
            const k = kn.getAttribute('data-knob'), R = k === 'vs' ? PSV : PSI;
            setKnob(k, st[k] + (e.deltaY < 0 ? 1 : -1) * R.step * (e.shiftKey ? 10 : 1));
            upd();
        }, { passive: false });
        bindDmm(box, st, upd, () => last);
        // سحب مقبضَي المصدر (دوران نسبي: لفة 270° تغطي المدى كله) والمجسّين (الرأس يلقط أقرب نقطة)
        const toScene = e => { const svg = box.querySelector('svg'), c = svg && svg.getScreenCTM(); return c ? [(e.clientX - c.e) / c.a, (e.clientY - c.f) / c.d] : [0, 0]; };
        const snap = (x, y) => {
            const b = L.pcb, lx = PCB.x + (x - b.x) / b.s, ly = PCB.y + (y - b.y) / b.s, P = EE_PTS[st.mode];
            let best = null, bd = 17;
            Object.keys(P).forEach(k => { const d = Math.hypot(P[k][0] - lx, P[k][1] - ly); if (d < bd) { bd = d; best = k; } });
            return best;
        };
        const moveProbe = pr => {   // أثناء السحب بين النقاط: نحرّك المجس وسلكه فقط بدل رسم المشهد كله
            const svg = box.querySelector('svg');
            if (!svg) return;
            const q = prPlace(st, L, pr), tr = (dx, dy) => `translate(${f1(q.x + dx)} ${f1(q.y + dy)}) rotate(${f1(q.a)}) scale(${L.ps})`;
            const g = svg.querySelector(`[data-probe="${pr}"]`), sh = svg.querySelector(`[data-psh="${pr}"]`), cb = svg.querySelector(`[data-cable="${pr}"]`);
            if (g) g.setAttribute('transform', tr(0, 0));
            if (sh) sh.setAttribute('transform', tr(5, 4));
            if (cb) { const d = prCable(st, L, pr, q); cb.querySelectorAll('path').forEach(p => p.setAttribute('d', d)); }
        };
        dragBox(box, e => {
            const kn = e.target.closest('[data-knob="vs"],[data-knob="il"]'), pb = e.target.closest('[data-probe]');
            if (kn) {
                const k = kn.getAttribute('data-knob'), R = k === 'vs' ? PSV : PSI, [cx, cy] = centerOf(kn.querySelector('.kc')), v0 = st[k];
                let prev = angOf(e, cx, cy), acc = 0;
                return {
                    move: ev => {
                        const a = angOf(ev, cx, cy);
                        let da = a - prev;
                        if (da > 180) da -= 360; else if (da < -180) da += 360;
                        prev = a; acc += da;
                        const was = st[k];
                        setKnob(k, v0 + acc / 270 * (R.max - R.min));
                        if (st[k] !== was) upd();
                    },
                    end: () => {}
                };
            }
            if (!pb) return null;
            const pr = pb.getAttribute('data-probe'), q = prPlace(st, L, pr), a = q.on ? q.a : 28, ax = prAxis(a), grab = 40 * L.ps;
            const at = ev => { const [x, y] = toScene(ev); return [x - ax[0] * grab, y - ax[1] * grab]; };
            return {
                move: ev => {
                    const [x, y] = at(ev), k = snap(x, y);
                    st.drag = { pr, x, y, a };
                    if (k !== st[pr]) { st[pr] = k; tgt = k; upd(); } else if (!k) moveProbe(pr);
                },
                end: (ev, moved) => {
                    st.drag = null; tgt = null;
                    if (!moved) st.next = pr;   // ضغطة بدون سحب: اختيار المجس، والضغطة الجاية على نقطة تركّبه عليها
                    else if (st[pr]) { const o = pr === 'red' ? 'blk' : 'red'; st.next = st[o] ? pr : o; }
                    upd();
                }
            };
        });
        // أزرار المجسّين والأفوميتر تحت المشهد
        $('.ee-probes').addEventListener('click', e => {
            const b = e.target.closest('[data-pr]');
            if (b) { st.next = b.getAttribute('data-pr'); upd(); return; }
            if (e.target.closest('[data-act="unplug"]')) { st.red = st.blk = null; st.next = 'red'; upd(); }
        });
        bindSeg($('.ee-fn'), f => { dmmSetDial(st, f === 'off' ? 'off' : st.rng[f]); upd(); });
        rng.addEventListener('click', e => { const b = e.target.closest('[data-rg]'); if (b) { dmmSetDial(st, b.getAttribute('data-rg')); upd(); } });
        $('.ee-mbtns').addEventListener('click', e => {
            const b = e.target.closest('[data-act]');
            if (!b) return;
            if (b.getAttribute('data-act') === 'fuse') {   // لتبديل الفيوز تنفصل أسلاك الجهاز عن الدائرة
                Object.assign(st, { fuse: true, red: null, blk: null, next: 'red', hold: null });
                toast(T('بدّلت الفيوز وفصلت المجسّين. صِل الأميتر على التوالي هذه المرة.', 'Fuse replaced and probes unplugged. Connect the ammeter in series this time.'));
                upd(); return;
            }
            const m = last || eeMeasure(st), p = m.p, c = m.ctx, shown = dmmShown(st, m);
            if (p.f === 'off') { toast(T('أدر مفتاح الأفوميتر أولًا.', 'Turn the meter’s dial first.')); return; }
            if (c.none) { toast(T('ركّب المجسّين أولًا.', 'Connect both probes first.')); return; }
            st.rec.push({ f: p.f, lcd: shown, u: p.u, red: st.red, blk: st.blk, val: shown === '----' || shown === 'OL' ? null : parseFloat(shown) / p.k, on: st.on, gap: !!c.gap, acr: c.across.slice(), cfg: eeCfg(st),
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
        const go = x => { const b = document.querySelector(`.lab-pick button[data-x="${x}"]`); if (b) { b.click(); window.scrollTo(0, 0); } else location.hash = '#/lab/' + x; };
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
                `<b>${T('الجهد:', 'Voltage:')}</b>${ol([T('ركّب السلك الأسود في COM والأحمر في VΩ.', 'Plug the black lead into COM and the red into VΩ.'), T('أدر المفتاح إلى V (DC) وابدأ بأعلى مدى.', 'Turn the dial to V (DC), starting on the highest range.'), T('صِل المجسّين على التوازي مع العنصر: الأحمر على طرفه الموجب والأسود على السالب.', 'Connect the probes in parallel with the component: red on its positive end, black on the negative.'), T('اخفض المدى حتى تحصل على أدق قراءة من غير OL.', 'Lower the range for the most precise reading without OL.')])}` +
                `<b>${T('التيار:', 'Current:')}</b>${ol([T('أطفئ المصدر وافتح الدائرة في المكان الذي تريد قياس تياره.', 'Turn the supply off and open the circuit where you want the current.'), T('انقل السلك الأحمر إلى مقبس A (والأسود يبقى في COM).', 'Move the red lead to the A jack (the black stays in COM).'), T('أدر المفتاح إلى A (DC) وابدأ بأعلى مدى.', 'Turn the dial to A (DC), starting on the highest range.'), T('صِل الأميتر على التوالي في الفتحة، بحيث يدخل التيار من المجس الأحمر ويخرج من الأسود.', 'Connect the ammeter in series across the gap, so the current enters the red probe and leaves the black.'), T('شغّل المصدر واقرأ، ثم اخفض المدى إن أمكن. ولا تصل الأميتر على التوازي أبدًا.', 'Turn the supply on and read, then lower the range if you can. Never connect an ammeter in parallel.')])}`)}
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
                    st.done[3] ? `<p class="lab-desc">${T('أحمر، أخضر، أحمر، بني:', 'Red, green, red, brown:')} ${L('25 × 100 = 2.5 kΩ ±1%')}</p>` : `<p class="faint">${T('اصنعها في «ألوان المقاومات» بأربع حلقات.', 'Build it in “Color code” with four bands.')}</p>`, 'colors', T('افتح ألوان المقاومة', 'Open the color code')) +
                step(4, T('سلّط جهدًا مستمرًا على المقاومة، ثم سجّل التيار المار فيها والجهد عليها.', 'Apply a DC voltage to the resistor, then record the current through it and the voltage across it.'),
                    `<p class="faint">${T('شغّل المصدر وقِس الجهد على المقاومة (فولتميتر على التوازي) وسجّله. ثم أطفئ المصدر، وافتح الوصلة J، وضع المجسّين على النقطتين A و B، وأدر المفتاح إلى A وانقل السلك الأحمر إلى مقبس A، وشغّل المصدر وسجّل التيار (أميتر على التوالي).', 'Turn the supply on, measure the voltage across the resistor (voltmeter in parallel) and record it. Then turn the supply off, remove link J, put the probes on points A and B, set the dial to A and move the red lead to the A jack, turn the supply on and record the current (ammeter in series).')}</p>`, 'bench', T('افتح منضدة القياس', 'Open the bench'));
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

    // ===================================================================== مختبر الدوائر: ابنِ دائرتك
    // لوحة نقاط مفتوحة (8 أعمدة A–H × 6 صفوف): كل عنصر يربط نقطتين متجاورتين أفقيًا أو عموديًا. الضغط بين نقطتين يضع العنصر،
    // أو نقطة ثم نقطة ثانية بالسطر أو العمود نفسه (العنصر بالوسط وأسلاك على الباقي). كل الأطراف على النقطة نفسها متصلة.
    // الحل (ckSolve): الأسلاك والمفاتيح المغلقة والأميترات توصيل مثالي (تندمج نقاطها)، والباقي بتحليل العقد مع:
    //  - المصدر: جهد ثابت لحد 3 A ثم يحدّ تياره (CC)، وبمقاومة داخلية صغيرة جدًا حتى ما يستحيل الحل عند القصر.
    //  - الـ LED: مطفأ (مفتوح) أو مضيء (جهد أمامي + مقاومة صغيرة)، والحل يتكرر لحد ما تثبت الحالات. يحترق فوق 0.05 A.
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
    // الحل مع قراءة الأفوميتر: السلك الأحمر بمقبس A يخلي الجهاز «سلكًا» مقاومته RM بين المجسّين، وبمقبس VΩ فولتميتر (10 MΩ) أو أوميتر
    function ckRun(B) {
        const mm = B.m, p = dialAt(mm.dial), both = mm.red != null && mm.blk != null, ja = mm.jack === 'a';
        const role = !both ? null : ja ? (mm.fuse ? 'A' : null) : p.f === 'V' ? 'V' : null;
        const sol = ckSolve(B.els, { real: B.real, dmm: role ? { f: role, red: mm.red, blk: mm.blk, fuse: true } : null });
        const m = { p, x: 0, lcd: '', live: false, open: false, blow: false, ia: role === 'A' ? ckClean(sol.dmI, 1e-11) : 0 };
        m.blow = Math.abs(m.ia) > FUSE;
        if (p.f === 'V') m.x = both && !ja ? ckClean(sol.v(mm.red) - sol.v(mm.blk), 1e-9) : 0;
        else if (p.f === 'A') m.x = m.ia;
        else if (p.f === 'R') {
            if (!both || ja) { m.x = Infinity; m.open = true; }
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
                ev.push(T(`احترق ${ckLbl(e)}: مرّ فيه ${fmt(I[e.id], 'A')} وهو يتحمّل نحو 0.02 A. ضع مقاومة على التوالي معه.`, `${ckLbl(e)} burned out: ${fmt(I[e.id], 'A')} flowed through it, but it takes about 0.02 A. Put a resistor in series with it.`));
            } else if (e.t === 'l' && I[e.id] * I[e.id] * LAMP_R > 2 * LAMP_P) {
                e.bad = true;
                ev.push(T(`احترق المصباح ${ckLbl(e)}: جهده أعلى بكثير من 6 V.`, `Lamp ${ckLbl(e)} burned out: its voltage is far above 6 V.`));
            }
        });
        if (R.m.blow) { B.m.fuse = false; B.m.hold = null; ev.push(T('انقطع فيوز الأفوميتر! الأميتر يوصل على التوالي.', 'The meter’s fuse blew! An ammeter goes in series.')); }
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
            m: { dial: 'off', rng: { V: 'v20', A: 'a2', R: 'r2k' }, jack: 'v', hold: null, light: false, red: null, blk: null, next: null, fuse: true }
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

    // ----- الرسم: لوحة تجارب خضراء بثقوب ذهبية، وأسلاك معزولة ملوّنة، وعناصر مجسّمة (المحور المحلي من a إلى b) -----
    // ألوان الأسلاك: كل الأسلاك المتصلة ببعض (نفس العقدة) بلون واحد. الموصولة بموجب مصدر حمراء، وبسالبه سوداء، والباقي من هذي الألوان
    const CK_WC = ['#2563eb', '#16a34a', '#eab308', '#9333ea', '#f97316', '#0ea5e9', '#e5e7eb'];
    // رجلا العنصر من النقطتين (±25) لحد جسمه (±h)
    const ckLeads = h => `<path d="M-25 0H${-h}M${h} 0H25" stroke="#a7acb4" stroke-width="2.2" stroke-linecap="round"/><path d="M-24.6 -.6H${-h}M${h} -.6H24.6" stroke="#fff" stroke-opacity=".55" stroke-width=".7" stroke-linecap="round"/>`;
    function ckBody(B, e, R) {
        const [xa, ya] = ckPos(e.a), [xb, yb] = ckPos(e.b), mx = (xa + xb) / 2, my = (ya + yb) / 2, hz = ya === yb;
        const ux = Math.sign(xb - xa), uy = Math.sign(yb - ya), ang = Math.round(Math.atan2(uy, ux) * 180 / Math.PI), i = R.sol.I[e.id] || 0;
        const rot = inner => `<g transform="translate(${mx} ${my}) rotate(${ang})">${inner}</g>`;
        const shd = (l, w) => `<ellipse cx="${mx + (hz ? 2 : 4)}" cy="${my + (hz ? 6 : 2)}" rx="${hz ? l : w}" ry="${hz ? w : l}" fill="url(#eeShade)"/>`;   // ظل العنصر على اللوحة
        const side = ckX(e.a) === CK.c - 1 ? -1 : 1;   // العمودي: الكتابة يمينه، إلا بآخر عمود فيساره
        const lab = (name, val, vc) => (hz
            ? (name ? txt(mx, my - 15, name, 'ck-lb') : '') + (val ? txt(mx, my + 23, val, vc || 'ck-val') : '')
            : (name ? txt(mx + side * 15, my - 2, name, 'ck-lb', side > 0 ? 'start' : 'end') : '') + (val ? txt(mx + side * 15, my + 10, val, vc || 'ck-val', side > 0 ? 'start' : 'end') : ''));
        const plus = s => (hz ? txt(mx + ux * 11 * s, my - 6, '+', 'ck-pl') : txt(mx - side * 10, my + uy * 11 * s + 4, '+', 'ck-pl'));   // s=1 جهة b، و−1 جهة a
        const at = d => [mx + ux * d, my + uy * d];   // نقطة على محور العنصر بإحداثيات اللوحة
        if (e.t === 'r') {
            const hot = i * i * ckR(e, B.real) > 0.25;
            return shd(18, 4.5) + rot((hot ? '<ellipse class="res-glow" rx="30" ry="16" fill="url(#eeHot)"/>' : '') + `<g transform="scale(.893)">${res3D(e.c, 'ckRc' + e.id)}</g>`) + lab(ckLbl(e), fmtR(rSpec(e.c).v));
        }
        if (e.t === 'e') {   // بطارية أسطوانية: الغطاء الذهبي والنتوء جهة الموجب (b)
            const st = R.sol.src[e.id], cc = e.on && st && st !== 'cv', [px, py] = at(8.5), [nx, ny] = at(-10);
            return shd(18, 5.5) + `<g class="ck-src${e.on ? '' : ' off'}">` + rot(ckLeads(16.5) + '<rect x="-17" y="-8.5" width="31" height="17" rx="3.5" fill="#171a21"/><rect x="3.5" y="-8.5" width="10.5" height="17" fill="url(#eeGoldL)"/>' +
                '<rect x="14" y="-3.6" width="3.2" height="7.2" rx="1" fill="url(#eeTip)"/><rect x="-17" y="-8.5" width="31" height="17" rx="3.5" fill="url(#eeCyl)"/>') +
                txt(px, py + 3.6, '+', 'ck-bp') + txt(nx, ny + 3.6, '−', 'ck-bn') + '</g>' + lab(ckLbl(e), e.on ? sig(e.v) + ' V' + (cc ? ' CC' : '') : 'OFF', cc ? 'ck-cc' : '');
        }
        if (e.t === 's') {   // مفتاح سكين: قاعدة ولولبان وذراع معدني بمقبض أحمر يرتفع إذا انفتح
            const lever = '<path d="M-12 0H13" stroke="#000" stroke-opacity=".3" stroke-width="3.6" stroke-linecap="round" transform="translate(1 2)"/><path d="M-12 0H13" stroke="#cbd5e1" stroke-width="3.4" stroke-linecap="round"/>' +
                '<path d="M-11 -.9H12" stroke="#fff" stroke-opacity=".6" stroke-width="1" stroke-linecap="round"/><rect x="9.5" y="-3.6" width="9.5" height="7.2" rx="3.2" fill="#ef4444"/><rect x="9.5" y="-3.6" width="9.5" height="7.2" rx="3.2" fill="url(#eeCyl)"/>';
            return shd(17, 5) + `<g class="ck-swg${e.on ? ' on' : ''}">` + rot(ckLeads(16) + '<rect x="-17" y="-6.5" width="34" height="13" rx="3" fill="#202938"/><rect x="-17" y="-6.5" width="34" height="13" rx="3" fill="url(#eeCyl)" opacity=".55"/>' +
                '<circle cx="-12" cy="0" r="3.4" fill="url(#eeMetal)"/><circle cx="12" cy="0" r="3.4" fill="url(#eeMetal)"/>' + `<g transform="rotate(${e.on ? 0 : -32} -12 0)">${lever}</g>`) + '</g>' +
                lab(ckLbl(e), e.on ? T('مغلق', 'closed') : T('مفتوح', 'open'));
        }
        if (e.t === 'l') {   // مصباح: قاعدة معدنية وزجاج وفتيلة، يتوهج حسب قدرته
            const k = e.bad ? 0 : Math.min(1, i * i * LAMP_R / LAMP_P);
            return shd(13, 9) + `<g class="ck-lampg${e.bad ? ' bad' : ''}">` + rot(ckLeads(11)) +
                (k > 0.02 ? `<circle class="ck-halo" cx="${mx}" cy="${my}" r="${(14 + 12 * k).toFixed(1)}" fill="url(#eeBulbG)" style="opacity:${(0.35 + 0.65 * k).toFixed(2)}"/>` : '') +
                `<circle cx="${mx}" cy="${my}" r="12.5" fill="url(#eeMetal)"/><circle cx="${mx}" cy="${my}" r="10.2" fill="${e.bad ? '#3f3f46' : '#e2e8f0'}" fill-opacity="${e.bad ? 0.9 : 0.25}"/>` +
                (k > 0.02 ? `<circle cx="${mx}" cy="${my}" r="10.2" fill="url(#eeBulb)" style="opacity:${(0.25 + 0.75 * k).toFixed(2)}"/>` : '') +
                rot(`<path class="ck-fil" d="M-7 0L-5 -3.2L-2.5 3.2L0 -3.2L2.5 3.2L5 -3.2L7 0" style="stroke:${e.bad ? '#71717a' : k > 0.02 ? '#fff7cc' : '#b45309'}${e.bad ? ';stroke-dasharray:2.5 2' : ''}"/>`) +
                `<circle cx="${mx}" cy="${my}" r="10.2" fill="url(#eeDome)" opacity=".55"/></g>` + lab(ckLbl(e), e.bad ? T('محترق', 'burnt') : '', 'ck-cc');
        }
        if (e.t === 'd') {   // LED: قبة ملوّنة شفافة، والحافة المسطحة والخط جهة الكاثود (b)
            const c = LED_C[e.col || 0][0], on = !e.bad && i > 1e-6, k = Math.min(1, i / 0.02), sc = e.bad ? '#71717a' : c;
            return shd(10, 7) + `<g class="ck-led${e.bad ? ' bad' : ''}">` + rot(ckLeads(7)) +
                (on ? [1, 0.62, 0.36].map(q => `<circle cx="${mx}" cy="${my}" r="${((11 + 12 * k) * q + 4).toFixed(1)}" style="fill:${c};fill-opacity:${((0.1 + 0.16 * k) * (1.4 - q)).toFixed(2)}"/>`).join('') : '') +
                rot(`<circle r="9.6" fill="#000" fill-opacity=".25" transform="translate(1 1.5)"/><path d="M7.6 -5.87A9.6 9.6 0 1 0 7.6 5.87Z" style="fill:${sc};fill-opacity:${on ? 1 : 0.55}"/>` +
                    '<path d="M7.6 -5.87A9.6 9.6 0 1 0 7.6 5.87Z" fill="url(#eeDome)"/><path d="M7.6 -5.87V5.87" stroke="#000" stroke-opacity=".45" stroke-width="1.4"/>' +
                    `<path d="M-3.6 -3.6L-3.6 3.6L2.4 0Z" fill="#fff" fill-opacity="${on ? 0.85 : 0.5}"/><path d="M2.8 -3.9V3.9" stroke="#fff" stroke-opacity="${on ? 0.9 : 0.55}" stroke-width="1.3"/>` +
                    (e.bad ? '<path d="M-5 -2L-1 1L1 -1L5 2.5" fill="none" stroke="#111" stroke-width="1.1"/>' : '')) +
                '</g>' + lab(ckLbl(e), e.bad ? T('محترق', 'burnt') : '', 'ck-cc');
        }
        if (e.t === 'A' || e.t === 'V') {   // جهاز قياس صغير: إطار معدني ووجه أسود بالحرف
            const val = e.t === 'A' ? fmtS(ckClean(i, 1e-9), 'A') : fmtS(ckClean(R.sol.v(e.a) - R.sol.v(e.b), 1e-9), 'V');
            return shd(12, 10) + rot(ckLeads(11)) + `<circle cx="${mx}" cy="${my}" r="12.2" fill="url(#eeMetal)"/><circle cx="${mx}" cy="${my}" r="9.6" fill="#0b0f14"/>` +
                `<circle cx="${mx}" cy="${my}" r="9.6" fill="url(#eeDome)" opacity=".35"/>${txt(mx, my + 4.2, e.t, 'ck-ml ' + e.t)}` + plus(-1) + lab(ckLbl(e), val, 'ck-rd');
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
        s += eeDefs() + shadowRR(3, 3, Wd - 6, Ht - 6, 14, 3, 7) + `<rect x="3" y="7" width="${Wd - 6}" height="${Ht - 6}" rx="14" fill="#092414"/>` +
            `<rect x="3" y="3" width="${Wd - 6}" height="${Ht - 6}" rx="14" fill="url(#eePcb)"/><rect x="3" y="3" width="${Wd - 6}" height="${Ht - 6}" rx="14" fill="url(#eeDots)"/>` +
            `<rect x="3.8" y="3.8" width="${Wd - 7.6}" height="${Ht - 7.6}" rx="13.2" fill="none" stroke="#a7f3c4" stroke-opacity=".3" stroke-width="1.2"/>`;
        for (let x = 0; x < C; x++) s += txt(P + x * G, 13, 'ABCDEFGH'[x], 'ck-co');
        for (let y = 0; y < Rw; y++) s += txt(11, P + y * G + 3.5, String(y + 1), 'ck-co');
        for (let n = 0; n < CK_NN; n++) { const [x, y] = ckPos(n); s += `<circle cx="${x}" cy="${y}" r="4.3" fill="url(#eeGold)"/><circle cx="${x}" cy="${y}" r="1.7" fill="#3a2905"/>`; }
        if (B.pend != null) { const [x, y] = ckPos(B.pend); s += `<path class="ck-guide" d="M${P} ${y}H${P + (C - 1) * G}M${x} ${P}V${P + (Rw - 1) * G}"/>`; }
        let wires = '', fl = '', body = '';
        const WU = uf(), minOf = {}, pos = new Set(), neg = new Set();
        B.els.forEach(e => { if (e.t === 'w') WU.u(e.a, e.b); });
        B.els.forEach(e => {
            if (e.t === 'w') { const r = WU.f(e.a); minOf[r] = Math.min(minOf[r] == null ? CK_NN : minOf[r], e.a, e.b); }
            else if (e.t === 'e') { pos.add(WU.f(e.b)); neg.add(WU.f(e.a)); }
        });
        const nets = Object.keys(minOf).filter(r => !pos.has(+r) && !neg.has(+r)).sort((p, q) => minOf[p] - minOf[q]).map(Number);
        const wcol = r => (pos.has(r) ? '#dc2626' : neg.has(r) ? '#16181d' : CK_WC[nets.indexOf(r) % CK_WC.length]);
        B.els.forEach(e => {
            const [xa, ya] = ckPos(e.a), [xb, yb] = ckPos(e.b), i = sol.I[e.id] || 0;
            if (e.t !== 'V' && Math.abs(i) > 5e-6) fl += flowP('ck' + e.id, [[xa, ya], [xb, yb]], i);   // تيار الفولتميتر الصغير (µA) ما يتحرك
            if (e.t === 'w') {   // سلك معزول بلون ثابت له، بظل ولمعة
                const d = `M${xa} ${ya}L${xb} ${yb}`;
                wires += `<path class="ck-wire" d="${d}" stroke="#000" stroke-opacity=".3" stroke-width="5" transform="translate(1.5 2.5)"/><path class="ck-wire" d="${d}" stroke="${wcol(WU.f(e.a))}" stroke-width="4"/>` +
                    `<path class="ck-wire" d="${d}" stroke="#fff" stroke-opacity=".42" stroke-width="1.2" transform="translate(-.6 -.7)"/>`;
                return;
            }
            body += ckBody(B, e, R);
        });
        s += wires + fl + body;
        Object.keys(deg).forEach(n => { if (deg[n] >= 3) { const [x, y] = ckPos(+n); s += `<circle cx="${x}" cy="${y}" r="4.8" fill="url(#eeMetal)"/>`; } });   // لحام عند التفرع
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
            const ax = prAxis(a), [bx, by] = prBack(x, y, a, 0.75);   // سلك قصير من ظهر المجس (الجهاز ببطاقة لوحده)
            return cableG(red ? 'r' : 'b', cableD(bx, by, [ax[0], ax[1], 10], bx + ax[0] * 24 + sg * 9, by + ax[1] * 24, [-ax[0], -ax[1], 9]), 2.8) + probe3D(red ? 'red' : 'blk', x, y, a, 0.75, '', true);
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
        <p class="faint ee-note">${T('أو اصنعها بالألوان من', 'Or build it from its colors in')} <a href="#/lab/colors" data-act="colors">${T('ألوان المقاومات', 'Resistor colors')}</a>${T('، وستجدها في هذه العلبة.', ', and you will find it in this box.')}</p>`;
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
            case 'e': return h(T('مصدر جهد مستمر', 'DC voltage source'), T('اللوح الطويل هو الموجب (+). بالضغط بين نقطتين يكون الموجب يمينًا أو فوق، وبالضغط على نقطتين يكون جهة النقطة الثانية. يحدّ تياره عند 3 A.', 'The long plate is the positive (+). Tapping between two dots puts + to the right or top; tapping two dots puts it toward the second dot. Its current is limited to 3 A.')) +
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
            if (e.on && st && st !== 'cv') h += `<p class="ee-tip">${I('bulb')}<span>${T('المصدر وصل حد التيار (3 A) فنزل جهده (وضع CC): هناك قصر أو مقاومة صغيرة جدًا.', 'The source hit its 3 A limit and its voltage dropped (CC mode): there is a short circuit or a very small resistance.')}</span></p>`;
            acts += btn('pwr', e.on ? T('أطفئ المصدر', 'Turn it off') : T('شغّل المصدر', 'Turn it on'), e.on ? 'ghost' : '') + btn('flip', T('اعكس القطبية', 'Reverse polarity'), 'ghost');
        } else if (e.t === 's') acts += btn('tog', e.on ? T('افتح المفتاح', 'Open the switch') : T('أغلق المفتاح', 'Close the switch'));
        else if (e.t === 'l') {
            const k = Math.round(Math.min(1, ckVals(B, e, R).p / LAMP_P) * 100);
            h += `<p class="ck-p">${T('مصباح 6 V بقدرة 0.36 W (مقاومته 100 Ω). ', 'A 6 V, 0.36 W lamp (100 Ω). ')}${e.bad ? T('محترق: بدّله بعد إصلاح الدائرة.', 'Burnt out: replace it after fixing the circuit.') : T(`إضاءته ${k}%.`, `Brightness ${k}%.`)}</p>`;
            if (e.bad) acts += btn('fix', T('بدّل المصباح', 'Replace the lamp'));
        } else if (e.t === 'd') {
            const vf = LED_C[e.col || 0][2];
            h += ckLedSeg(e.col || 0) + `<p class="ck-p">${T(`جهده الأمامي نحو <span class="ltr">${vf} V</span>، ويضيء إذا كان الأنود (المثلث) جهة الموجب. يتحمّل نحو <span class="ltr">0.02 A</span> ويحترق فوق <span class="ltr">0.05 A</span>.`, `Its forward voltage is about ${vf} V, and it lights when the anode (triangle side) faces the positive. It takes about 0.02 A and burns out above 0.05 A.`)}${e.bad ? ' ' + T('<b>محترق</b>: بدّله بعد إصلاح الدائرة.', '<b>Burnt out</b>: replace it after fixing the circuit.') : ''}</p>`;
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
        const mm = B.m, mp = R.m.p;   // السلك الأحمر بالمقبس الغلط
        if (mp.f === 'A' && mm.jack !== 'a') tips.push(T('الأفوميتر على التيار والسلك الأحمر في مقبس VΩ، فلا يمر فيه تيار. اضغط المقبس A في الجهاز لتنقل السلك إليه.', 'The meter is set to current but the red lead is in the VΩ jack, so no current flows through it. Tap the A jack on the meter to move the lead there.'));
        else if (mm.jack === 'a' && mp.f !== 'A' && Math.abs(R.m.ia) > 1e-6) tips.push(T('السلك الأحمر في مقبس A والمفتاح على غير التيار: الجهاز الآن مثل سلك بين المجسّين يقصّر ما بينهما. أرجعه إلى مقبس VΩ.', 'The red lead is in the A jack while the dial is not on current: the meter is now like a wire between the probes, shorting whatever is between them. Move it back to the VΩ jack.'));
        let flowing = false, rev = false;
        els.forEach(e => {
            const { v, i, p } = ckVals(B, e, R), nm = L(ckLbl(e));
            if (Math.abs(i) > 1e-9 && e.t !== 'V') flowing = true;
            if (e.t === 'e' && e.on && s.src[e.id] !== 'cv') tips.push(T(`${nm} وصل حد التيار (3 A) فنزل جهده إلى ${L(fmt(Math.abs(v), 'V'))}: هناك قصر أو مقاومة صغيرة جدًا.`, `${nm} hit its 3 A current limit and its voltage dropped to ${L(fmt(Math.abs(v), 'V'))}: there is a short circuit or a very small resistance.`));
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
                    ${idea(T('مختبر مفتوح: ابنِ أي دائرة تريدها. كل الأطراف التي تقع على النقطة نفسها متصلة، ومقاومة السلك صفر. المصدر يحدّ تياره عند 3 A، والأميتر يوصل على التوالي والفولتميتر على التوازي، والأوميتر يحتاج المصادر مطفأة. الدائرة تُحفظ في جهازك تلقائيًا، ويمكنك حفظ أكثر من دائرة في «دوائري» أو مشاركتها مع زملائك برابط.',
                        'An open lab: build any circuit you like. Everything on the same dot is connected, and wires have zero resistance. Sources limit their current to 3 A; the ammeter goes in series and the voltmeter in parallel, and the ohmmeter needs the sources off. The circuit is saved on your device automatically; keep more circuits in “My circuits” or share one with classmates by link.'))}
                </div>
            </div>`;
        const $ = q => view.querySelector(q);
        const board = $('[data-board]'), panel = $('[data-panel]'), meter = $('[data-meter]'), res = $('[data-res]'), rng = $('[data-rng]');
        const FORM = ['data-mv', 'data-mu', 'data-mt', 'data-myname'], smooth = () => (motionOn() ? 'smooth' : 'auto');
        let lastM = null;
        const upd = keep => {
            let R = ckRun(B);
            const ev = ckBurn(B, R);
            if (ev.length) { ckSave(B); R = ckRun(B); toast(ev.join(' '), 6000); }
            board.innerHTML = ckBoardSVG(B, R);
            lastM = R.m;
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
                if (act === 'colors') return;   // الرابط نفسه يفتح أداة الألوان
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
        // الأفوميتر: المفتاح بالضغط أو السحب أو العجلة أو الأسهم، والمقبسان، و HOLD والإضاءة
        bindDmm(meter, mm, sel => { upd(); const f = sel && meter.querySelector(sel); if (f) f.focus(); }, () => lastM);
        bindSeg($('.ee-fn'), f => { dmmSetDial(mm, f === 'off' ? 'off' : mm.rng[f]); upd(); });
        rng.addEventListener('click', e => { const b = e.target.closest('[data-rg]'); if (b) { dmmSetDial(mm, b.getAttribute('data-rg')); upd(); } });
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
                Object.assign(mm, { fuse: true, red: null, blk: null, next: null, hold: null });
                toast(T('بدّلت الفيوز وفصلت المجسّين. صِل الأميتر على التوالي هذه المرة.', 'Fuse replaced and probes unplugged. Connect the ammeter in series this time.'));
            } else Object.assign(mm, { red: null, blk: null, next: null });
            upd();
        });
        upd();
        if (msg) toast(msg, 4000);
    }

    // ===================================================================== أجزاء أدوات المختبرات الجديدة (يستعملها lab-el.js وأخواتها)
    const ltr = s => `<span class="ltr">${s}</span>`;   // رقم أو معادلة داخل نص عربي
    const eq = (s, cls) => `<div class="lab-eq ltr${cls ? ' ' + cls : ''}">${s}</div>`;
    const okBadge = (ok = true) => `<span class="badge ${ok ? 'ok' : 'danger'}">${ok ? T('صحيح', 'checks') : T('خطأ', 'wrong')}</span>`;
    const mini = n => PIC(n, 92).replace('width="92" height="92"', 'width="34" height="34"');   // مجسم صغير جنب عنوان
    // بطاقة. o: pic مجسم العنوان، end شي بنهاية سطر العنوان، side أول بطاقة بعمود النتائج على الحاسبة، k اسم للوصول إلها (data-k)
    const card = (title, html, o) => { o = o || {}; return `<div class="card lt-card${o.cls ? ' ' + o.cls : ''}"${o.side ? ' data-side' : ''}${o.k ? ` data-k="${o.k}"` : ''}>${title ? `<h4 class="lt-h">${o.pic ? mini(o.pic) : ''}<span>${title}</span>${o.end || ''}</h4>` : ''}${html}</div>`; };
    const reads = (list, cls) => `<div class="lt-rd${cls ? ' ' + cls : ''}">${list.map(([v, t]) => `<div><b class="ltr">${v}</b><span>${t}</span></div>`).join('')}</div>`;
    // خطوات الحل: [الشرح، المعادلة أو أكثر من وحدة (أو {h} لرسم أو جدول)، ملاحظة]
    const steps = list => `<ol class="lt-st">${list.filter(Boolean).map(([t, f, n]) => `<li><p>${t}</p>${f ? [].concat(f).map(x => (x.h != null ? x.h : eq(x))).join('') : ''}${n ? `<p class="faint">${n}</p>` : ''}</li>`).join('')}</ol>`;
    const preChips = (list, cur) => `<div class="lt-pre">${list.map(([id, t]) => `<button data-pre="${id}"${id === cur ? ' class="on"' : ''}>${t}</button>`).join('')}</div>`;   // أمثلة جاهزة
    const bindPre = (root, pick) => root.addEventListener('click', e => { const b = e.target.closest('[data-pre]'); if (b && root.contains(b)) pick(b.getAttribute('data-pre')); });
    // رقم يكتبه الطالب: يقبل الأرقام العربية (٠–٩) والفاصلة العربية، ويرجع NaN إذا مو رقم
    const latin = s => String(s).replace(/[٠-٩۰-۹]/g, d => '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹'.indexOf(d) % 10).replace(/[٫,،]/g, '.').replace(/[−–]/g, '-').replace(/[\s٬\u200e\u200f]/g, '');
    const num = s => { const t = latin(s); return /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(t) ? +t : NaN; };
    // خانات الأرقام بوحداتها. القيمة تنحفظ دائمًا بالوحدة الأساسية، والطالب يبدّل الوحدة من القائمة
    const UNITS = { V: [['V', 1], ['mV', 1e-3], ['kV', 1e3]], A: [['A', 1], ['mA', 1e-3], ['µA', 1e-6]], Ω: [['Ω', 1], ['kΩ', 1e3], ['MΩ', 1e6]], W: [['W', 1], ['mW', 1e-3], ['kW', 1e3]], s: [[T('ثانية', 's'), 1], [T('دقيقة', 'min'), 60], [T('ساعة', 'h'), 3600], [T('يوم', 'days'), 86400]] };
    const unitOf = (list, v) => { const a = Math.abs(v), o = list.map((u, i) => [u[1], i]).sort((x, y) => x[0] - y[0]); if (!a || (a >= 0.0999 && a < 1000) || list[0][0] === 'A' && a >= 1e-3) return 0; let k = o[0][1]; o.forEach(([m, i]) => { if (a >= m * 0.9999) k = i; }); return k; };
    const num6 = x => String(+(+x).toPrecision(6));
    function field(k, label, v, unit, o) {
        const list = Array.isArray(unit) ? unit : UNITS[unit] || [[unit || '', 1]], u = o && o.u != null ? o.u : unitOf(list, v);
        return `<label class="lt-f"><span class="lt-fl">${label}</span><span class="lt-in"><input class="inp ltr" type="text" inputmode="decimal" autocomplete="off" data-n="${k}" value="${v == null || !isFinite(v) ? '' : num6(v / list[u][1])}" aria-label="${esc(String(label).replace(/<[^>]+>/g, ''))}">` +
            (list.length > 1 ? `<select class="lt-u" data-u="${k}" aria-label="${T('الوحدة', 'Unit')}">${list.map(([n, m], i) => `<option value="${m}"${i === u ? ' selected' : ''}>${n}</option>`).join('')}</select>` : list[0][0] ? `<i class="ltr">${list[0][0]}</i>` : '') + '</span></label>';
    }
    // set(الاسم، القيمة) لكل رقم صحيح ينكتب. ok(الاسم، القيمة) ترجع false إذا القيمة ما تصير (مثل مقاومة سالبة)
    function bindFields(root, set, ok) {
        const read = k => {
            const i = root.querySelector(`[data-n="${k}"]`), u = root.querySelector(`[data-u="${k}"]`), v = num(i.value) * (u ? +u.value : 1), good = isFinite(v) && (!ok || ok(k, v) !== false);
            i.classList.toggle('bad', !good); i.setAttribute('aria-invalid', String(!good));
            if (good) set(k, +v.toPrecision(12));
        };
        root.addEventListener('input', e => { const k = e.target.getAttribute('data-n'); if (k) read(k); });
        root.addEventListener('change', e => { const k = e.target.getAttribute('data-u'); if (k) read(k); });
        root.addEventListener('focusin', e => { if (e.target.matches('[data-n]')) setTimeout(() => { try { e.target.select(); } catch (_) { /* الخانة انشالت */ } }, 0); });
    }
    // واجهة جهاز: صورته من الأمام وفوكاها رسم حي بنفس مقاسها (الشاشة ومؤشرات الأزرار). إذا الصورة مو موجودة يطلع شكل الجهاز مرسوم (fb)
    const front = (name, w, h, label, fb) => {
        const p = PIC(name + '-front', 860).replace('width="860" height="860"', `width="${w}" height="${h}"`);
        return `<div class="lt-dev${p ? ' with-pic' : ''}" data-dev><svg class="lt-fb" viewBox="0 0 ${w} ${h}" aria-hidden="true" style="aspect-ratio:${w}/${h}"><rect width="${w}" height="${h}" rx="62" fill="#c9d3ee"/><rect x="26" y="26" width="${w - 52}" height="${h - 52}" rx="44" fill="#1c2545"/>${fb || ''}</svg>${p}<svg class="lsv lt-face" viewBox="0 0 ${w} ${h}" role="group" aria-label="${esc(label)}"></svg></div>`;
    };
    const fbKn = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r * 1.18}" fill="${c || '#0f1528'}"/><circle cx="${x}" cy="${y}" r="${r}" fill="#2b3a5c"/>`;
    // زر دوّار فوق صورته: k الاسم، n من max، والمؤشر من −135° إلى +135°
    const knob = (k, x, y, r, n, max, label, text, dark) => `<g class="lt-kn" data-knob="${k}" role="slider" tabindex="0" aria-label="${esc(label)}" aria-valuemin="0" aria-valuemax="${max}" aria-valuenow="${n}" aria-valuetext="${esc(text)}"><circle class="hit" cx="${x}" cy="${y}" r="${f1(r * 1.38)}"/>` +
        `<rect class="p${dark ? ' dk' : ''}" x="${f1(x - r * 0.1)}" y="${f1(y - r * 0.84)}" width="${f1(r * 0.2)}" height="${f1(r * 0.56)}" rx="${f1(r * 0.1)}" transform="rotate(${f1(-135 + 270 * n / max)} ${x} ${y})"/></g>`;
    // K: لكل زر {max، by خطوة الضغطة، get، set}. يدور بالسحب، وبالضغط (يمينه يزيد ويساره ينقص)، وبالعجلة، وبالأسهم
    function bindKnobs(box, K, upd) {
        const of = e => { const g = e.target.closest('[data-knob]'), id = g && g.getAttribute('data-knob'); return id && K[id] ? [g, id, K[id]] : []; };
        const put = (k, v) => { const n = clamp(Math.round(v), 0, k.max); if (n === k.get()) return false; k.set(n); return true; };
        const turn = (id, k, d, focus) => { if (put(k, k.get() + d)) { upd(); const n = focus && box.querySelector(`[data-knob="${id}"]`); if (n) n.focus({ preventScroll: true }); } };
        dragBox(box, e => {
            const [g, id, k] = of(e);
            if (!k) return null;
            const [cx, cy] = centerOf(g.querySelector('.hit')), v0 = k.get();
            let prev = angOf(e, cx, cy), acc = 0;
            return {
                move: ev => { const a = angOf(ev, cx, cy); let d = a - prev; if (d > 180) d -= 360; else if (d < -180) d += 360; prev = a; acc += d; if (put(k, v0 + acc / 270 * k.max)) upd(); },
                end: (ev, moved) => { if (!moved && ev.type !== 'pointercancel') turn(id, k, (ev.clientX >= cx ? 1 : -1) * (k.by || 1)); }
            };
        });
        box.addEventListener('wheel', e => { const [, id, k] = of(e); if (!k) return; e.preventDefault(); turn(id, k, (e.deltaY < 0 ? 1 : -1) * (k.by || 1)); }, { passive: false });
        box.addEventListener('keydown', e => {
            const [, id, k] = of(e), by = k && (k.by || 1), d = k && { ArrowUp: by, ArrowRight: by, ArrowDown: -by, ArrowLeft: -by, PageUp: by * 4, PageDown: -by * 4, Home: -k.max, End: k.max }[e.key];
            if (d) { e.preventDefault(); turn(id, k, d, true); }
        });
    }
    // نفس الأزرار الدوّارة بأزرار + و − تحت الجهاز (أسهل بالإبهام): list = [الاسم، العنوان، لون]
    const stepRow = list => `<div class="lt-sps">${list.map(([k, t, c]) => `<div class="lt-sp" data-sp="${k}"${c ? ` style="--c:${c}"` : ''}><button data-d="-1" aria-label="${esc(t)} −">−</button><span><b class="ltr" data-v="${k}"></b><i>${t}</i></span><button data-d="1" aria-label="${esc(t)} +">+</button></div>`).join('')}</div>`;
    const bindSteps = (root, K, upd) => root.addEventListener('click', e => { const b = e.target.closest('[data-sp] button'); if (!b) return; const k = K[b.closest('[data-sp]').getAttribute('data-sp')], n = clamp(k.get() + +b.getAttribute('data-d') * (k.by || 1), 0, k.max); if (n !== k.get()) { k.set(n); upd(); } });
    // سؤال باختيارات: make() ← {h السؤال، o الخيارات، ok رقم الصحيح، why الشرح}. النتيجة st = {q، n، r} تبقى طول ما التطبيق مفتوح
    function quizBox(box, st, make) {
        const draw = () => {
            const fit = () => { const g = box.querySelector('.ee-qo.two'); if (g && [...g.children].some(o => { const a = o.getBoundingClientRect(), t = o.lastElementChild.getBoundingClientRect(); return t.left < a.left + 6 || t.right > a.right - 6; })) g.classList.remove('two'); };   // أرقام أطول من نص السطر: جواب بكل سطر
            if (!st.q) st.q = Object.assign(make(), { a: -1 });
            const q = st.q, done = q.a >= 0;
            box.innerHTML = `<div class="lab-q">${q.h}<div class="ee-qo${q.o.every(x => x.length < 13) ? ' two' : ''}">${q.o.map((x, i) => `<button class="opt${done ? (i === q.ok ? ' right' : i === q.a ? ' wrong' : '') : ''}" data-ans="${i}"${done ? ' disabled' : ''}><span class="l">${T('أبجد', 'ABCD')[i]}</span><span class="${/[ء-ي]/.test(x) ? '' : 'ltr'}">${x}</span></button>`).join('')}</div>` +
                (done ? `<p class="msg ${q.a === q.ok ? 'ok' : 'bad'}">${q.a === q.ok ? T('صحيح!', 'Correct!') : T('غير صحيح.', 'Not quite.')}</p><div class="lab-desc">${q.why}</div>` : '') +
                `<div class="btns ee-qbtns"><span class="faint">${T('صح', 'Correct')} ${ltr(`${st.r || 0} / ${st.n || 0}`)}</span>${done ? `<button class="btn sm" data-act="next">${T('سؤال جديد', 'Next question')}</button>` : ''}</div></div>`;
            fit();
        };
        box.addEventListener('click', e => {
            const a = e.target.closest('[data-ans]');
            if (a && st.q.a < 0) { st.q.a = +a.getAttribute('data-ans'); st.n = (st.n || 0) + 1; if (st.q.a === st.q.ok) st.r = (st.r || 0) + 1; draw(); const n = box.querySelector('[data-act="next"]'); if (n) n.focus({ preventScroll: true }); }
            else if (e.target.closest('[data-act="next"]')) { st.q = null; draw(); const f = box.querySelector('[data-ans]'); if (f) f.focus({ preventScroll: true }); }
        });
        draw();
    }
    const rnd = n => Math.floor(Math.random() * n), pick = a => a[rnd(a.length)];
    // خيارات سؤال: الصحيح ويّه ثلاثة غيره مختلفة، مخلوطة
    function mix(right, others) {
        const o = [right];
        others.forEach(x => { if (o.length < 4 && !o.includes(x)) o.push(x); });
        for (let i = o.length - 1; i > 0; i--) { const j = rnd(i + 1); [o[i], o[j]] = [o[j], o[i]]; }
        return { o, ok: o.indexOf(right) };
    }
    // رقم بثلاث خانات مثل شاشات الأجهزة (6.00 V و 1.00 kHz)
    function dig(x, unit, n) {
        const a = Math.abs(x);
        if (!isFinite(x)) return '— ' + unit;
        if (a < 1e-12) return '0.00 ' + unit;
        const r = +a.toPrecision(n || 3), [m, p] = r >= 1e6 ? [1e-6, 'M'] : r >= 1e3 ? [1e-3, 'k'] : r >= 1 ? [1, ''] : r >= 1e-3 ? [1e3, 'm'] : [1e6, 'µ'];
        return (x < 0 ? '−' : '') + (r * m).toPrecision(n || 3) + ' ' + p + unit;
    }

    // ===================================================================== الدخول
    const one = f => (body => f(body));   // صفحة تجربة وحدة
    const tabs = (key, list) => (body => subPage(body, key, list.map(([id, t]) => [id, t]), (b, x) => (list.find(q => q[0] === x) || list[0])[2](b)));
    Object.assign(DRAW, {
        meter: tabs('mt', [['bench', T('القياس بالأفوميتر', 'Measuring'), b => eeBench(b)], ['steps', T('خطوات التجربة', 'Procedure'), b => eeSteps(b)]]),
        build: ckPage, colors: one(eeColors), ohm: one(ohm), kir: tabs('kx', [['kcl', T('للتيار (KCL)', 'Current (KCL)'), b => kcl(b)], ['kvl', T('للجهد (KVL)', 'Voltage (KVL)'), b => kvl(b)]]),
        sp: one(seriesParallel), yd: one(starDelta), gates: gatesPage, cpu: cpuPage,
        adder: tabs('ax', [['half', T('نصف الجامع', 'Half adder'), b => halfAdder(b)], ['full', T('الجامع الكامل', 'Full adder'), b => fullAdder(b)]]),
        seg: one(sevenSeg), muxcnt: tabs('mx', [['mux', T('المختار <span class="ltr">4×1</span>', '4×1 multiplexer'), b => muxExp(b)], ['ff', T('القلابات', 'Flip-flops'), b => flipFlop(b)], ['cnt', T('العداد', 'Counter'), b => counter(b)]])
    });
    // روابط قبل v92 (محفوظة أو مُرسلة بالمحادثة): كل صفحة تروح لأداتها أو لمختبرها
    const WAS = { eelab: 'meter', circuits: 'el', digital: 'dg' };
    let last = null, came = '';   // came: آخر مختبر فتحه الطالب (فاحص 74xx ينفتح من طاولة الكهرباء، فالرجوع إلها)
    // view: عنصر الصفحة، parts: ما بعد #/lab/ (وبعد الأداة: رابط دائرة مشاركة)، ctx.setHead من app.js
    function render(view, parts, ctx) {
        last = [view, parts, ctx];
        const id = WAS[parts[0]] || parts[0] || '', extra = parts.slice(1).filter(Boolean);
        const lab = LABS().find(l => l.id === id && ready(l).length), of = lab ? null : LABS().find(l => ready(l).some(t => t.id === id)), tool = of && of.tools.find(t => t.id === id);
        const name = T('المختبر', 'Lab');
        ctx.setHead(tool ? L10(tool, 'n') : lab && !wide.matches ? L10(lab, 'full') : name, tool ? '#/lab/' + (came === 'el' && onBench(tool.id) ? came : of.id) : lab && !wide.matches ? '#/lab' : '');
        if (!tool) came = lab ? lab.id : wide.matches ? 'el' : '';
        const first = view.firstElementChild;
        if (tool) {
            if (!first || first.getAttribute('data-lab') !== tool.id || extra.length) toolPage(view, tool, of, extra);   // نفس الأداة (تحديث بيانات التطبيق): تبقى كما هي حتى ما تضيع القراءات
        } else if (!first || first.getAttribute('data-lab') !== 'lb:' + id) {
            framePage(view, lab);
            if (view.firstElementChild) view.firstElementChild.setAttribute('data-lab', 'lb:' + id);
        }
        keepLab();
    }
    // الشاشة صارت عريضة أو ضيقة: الواجهة تنرسم بالترتيب الثاني (والأداة المفتوحة تبقى)
    const reflow = () => { if (!last) return; const f = last[0].firstElementChild, m = f && f.getAttribute('data-lab'); if (m && m.startsWith('lb:') && /^#\/?lab\b/.test(location.hash)) { f.removeAttribute('data-lab'); render(...last); } };
    if (wide.addEventListener) wide.addEventListener('change', reflow);
    // الأدوات المشتركة لملفات المختبرات (lab-el.js وأخواتها)
    const kit = { EN, T, L10, esc, clamp, I, IC, motionOn, toast, ov, ic, S, sig, fmt, fmtS, hx, hx2, h2, h4, bin, RVALS, COLORS, GOLD, SILVER, bands, multColor, svgOpen, W, dot, txt, arrowDown, arrowAt, meter, battery, resistor, sw, led, gate, SEG7, digitSVG, timingSVG,
        flow, flowP, poly, startFlow, slider, out, bindSliders, idea, results, segBtns, bindSeg, bindSwitches, bindRows, every, ttHTML, subPage, cols, PIC, PALETTE, dragBox, gauss, lsGet, lsSet, GATES, icName, dipSVG, rSpec, resC, f1, f2, angOf, centerOf, ltr, eq, okBadge, mini, card, reads, steps, preChips, bindPre, latin, num, UNITS, num6, field, bindFields, front, fbKn, knob, bindKnobs, stepRow, bindSteps, quizBox, rnd, pick, mix, dig, placed,
        cpu: { MEM, DATA, OPS, SIZE, DEC, assemble, cpuNew, cpuLoad, cpuStep, cpuTick, cpuReset, disasm, regsHTML, expHTML, listHTML, FLAGS, RN } };
    window.Lab = { render, kit, add: o => Object.assign(DRAW, o) };
    window.Lab.forget = () => { S.bld = null; S.ee.kit = null; S.ee.nk = 0; ['drb', 'drp', 'drcl', 'drks'].forEach(k => { delete S[k]; }); };   // تسجيل الخروج: تنسى دوائر الطالب ومقاوماته ورسومه من الذاكرة أيضًا
})();
