/* lab-el.js — أدوات مختبر الكهرباء الجديدة (v92): مجهّز القدرة، راسم الإشارة، مولّد الإشارة، مقسم الجهد والتيار، التراكب، تحويل المصادر، القدرة والطاقة
 * يتحمّل أول ما تنفتح وحدة منها (lab.js ← toolPage). الأجزاء المشتركة كلها من Lab.kit، والقيم تبقى بالذاكرة طول ما التطبيق مفتوح.
 * الأمثلة الجاهزة أمثلة محاضرات «مبادئ الهندسة الكهربائية» نفسها (الفصل الأول والثاني والثالث).
 */
(function () {
    'use strict';
    const K = window.Lab.kit;
    const { esc, clamp, I, svgOpen, W, dot, txt, arrowAt, battery, resistor, meter, flow, flowP, poly, startFlow, slider, out, bindSliders, idea, segBtns, bindSeg, subPage, dragBox,
        f1, f2, ltr, eq, okBadge, card, reads, steps, preChips, bindPre, field, bindFields, front, fbKn, knob, bindKnobs, stepRow, bindSteps, quizBox, pick, mix, dig } = K;
    const S = K.S;
    // «18 V» داخل نص عربي تنعزل باتجاهها حتى ما ينقلب الرقم والوحدة. وناقص المعادلات − (مو الشارحة)، والمقاومة أقل من أوم تنكتب 0.619 Ω مثل المحاضرات
    const NU = /\d+(?:\.\d+)?\s(?:k?Ω|k?V|m?A|kWh|k?W|mm²|mm|k?m|C|k?Hz|s)(?![\w²])/g, T = (ar, en) => K.T(ar.replace(NU, '<span class="ltr">$&</span>'), en);
    const mn = x => x.replace('-', '−'), sig = (x, n) => mn(K.sig(x, n)), num6 = x => mn(K.num6(x));
    const fmt = (x, u) => (u === 'Ω' && Math.abs(x) < 1 && Math.abs(x) >= 1e-3 ? sig(x) + ' Ω' : K.fmt(x, u)), fmtS = (x, u) => (x < -1e-12 ? '−' : '') + fmt(Math.abs(x), u);
    const mark = (b, is) => b.querySelectorAll('[data-pre]').forEach(x => x.classList.toggle('on', !!is(x.getAttribute('data-pre'))));   // المثال الشغّال بلون
    const near = (list, v) => list.reduce((b, x, i) => (Math.abs(Math.log(x / v)) < Math.abs(Math.log(list[b] / v)) ? i : b), 0);
    const par = a => 1 / a.reduce((s, r) => s + 1 / r, 0);   // مكافئ التوازي
    const pos = (k, v) => v > 0;   // المقاومة لازم أكبر من صفر

    // ===================================================================== الموجات: مشتركة بين المولّد وراسم الإشارة
    const FVALS = [];   // من 1 هرتز إلى 1 ميكاهرتز، عشر قيم بكل خانة
    for (let d = 0; d < 6; d++) [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8].forEach(x => FVALS.push(+(x * 10 ** d).toPrecision(3)));
    FVALS.push(1e6);
    const FG = { w: 'sin', f: 1000, a: 3, o: 0, d: 50, on: 1 };   // الشكل، التردد، السعة (من الصفر للقمة)، الإزاحة، نسبة التشغيل، الخرج
    const WAVES = [['sin', T('جيبية', 'Sine')], ['sqr', T('مربعة', 'Square')], ['tri', T('مثلثة', 'Triangle')]];
    const WICON = { sin: '<path d="M1 7.500C4-1 8-1 12.500 7.500S21 16 24 7.500"/>', sqr: '<path d="M1 13V2h7.500v11H16V2h8v11"/>', tri: '<path d="M1 10l5-8 8 12 8-12 2 4"/>' };
    const wIcon = w => `<svg class="lt-wi" viewBox="0 0 25 15" aria-hidden="true">${WICON[w]}</svg>`;
    const waveBtns = () => `<div class="lt-wv" data-wv>${WAVES.map(([w, t]) => `<button data-v="${w}"${FG.w === w ? ' class="on"' : ''}>${wIcon(w)}${t}</button>`).join('')}</div>`;
    const frac = x => x - Math.floor(x);
    // قيمة الموجة (−1 إلى 1) عند الجزء p من الدورة. D: نسبة التشغيل للمربعة، ونسبة الصعود للمثلثة
    function shape(w, p, D) {
        if (w === 'sin') return Math.sin(2 * Math.PI * p);
        if (w === 'sqr') return frac(p) < D ? 1 : -1;
        const q = frac(p + D / 2);
        return q < D ? 2 * q / D - 1 : 1 - 2 * (q - D) / (1 - D);
    }
    // القياسات: من القمة إلى القمة، زمن الدورة، المتوسط، القيمة الفعالة
    function stats(p) {
        const D = p.d / 100, c = { sin: 0.5, sqr: 1, tri: 1 / 3 }[p.w], dc = p.w === 'sqr' ? p.a * (2 * D - 1) : 0;
        return p.on ? { pp: 2 * p.a, T: 1 / p.f, f: p.f, avg: p.o + dc, rms: Math.sqrt(p.o * p.o + 2 * p.o * dc + p.a * p.a * c) } : { pp: 0, T: Infinity, f: 0, avg: 0, rms: 0 };
    }

    // ===================================================================== راسم الإشارة
    const VDIV = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10], TDIV = [];
    for (let d = -7; d < 0; d++) [1, 2, 5].forEach(x => TDIV.push(+(x * 10 ** d).toPrecision(1)));   // 0.1 µs إلى 0.5 s
    const vName = v => (v < 0.1 ? num6(v * 1e3) + ' mV' : num6(v) + ' V'), tName = t => (t >= 0.0999 ? num6(t) + ' s' : t >= 0.99e-4 ? num6(t * 1e3) + ' ms' : num6(t * 1e6) + ' µs');
    const SC = { v: [7, 7], t: 10, y: [0, 0], on: [1, 1], b: 'div', r2: 1000, ph: 60, hold: null, cur: 0, c: [2.5, 7.5, 2.5, 5.5], big: 0, ch: 0, q: {} };   // v و t أرقام بالقائمتين، c المؤشرات بالمربعات
    const SW = 487, SH = 383, DX = SW / 10, DY = SH / 8, CC = ['#ffe14d', '#36e8ff'];
    const GRID = (() => {
        let g = '';
        for (let i = 1; i < 10; i++) g += `<path d="M${f1(i * DX)} 0V${SH}"${i === 5 ? ' class="ax"' : ''}/>`;
        for (let i = 1; i < 8; i++) g += `<path d="M0 ${f1(i * DY)}H${SW}"${i === 4 ? ' class="ax"' : ''}/>`;
        let k = '';
        for (let i = 1; i < 50; i++) k += `M${f1(i * DX / 5)} ${SH / 2 - 4}v8`;
        for (let i = 1; i < 40; i++) k += `M${SW / 2 - 4} ${f1(i * DY / 5)}h8`;
        return `<g class="sc-gr">${g}<path d="${k}"/></g>`;
    })();
    // p: الموجة (ph تأخيرها كجزء من الدورة)، vd و td قيمة المربع، y إزاحة القناة بالمربعات
    function tracePath(p, vd, y, td) {
        const n = 10 * td * p.f, Y = v => f1(clamp(SH / 2 - (v / vd + y) * DY, -SH, 2 * SH)), D = p.d / 100, ph = p.ph || 0;
        if (!p.on || !p.a) return `M0 ${Y(p.on ? p.o : 0)}H${SW}`;
        const hi = Y(p.o + p.a), lo = Y(p.o - p.a);
        if (n > 40) return `M0 ${hi}H${SW}V${lo}H0Z`;   // دورات متلاصقة: تبين كشريط
        if (p.w === 'sqr') {
            let d = `M0 ${shape('sqr', -ph, D) > 0 ? hi : lo}`;
            for (let k = Math.floor(-ph) - 1; k <= n + 1; k++) [[k + ph, hi], [k + ph + D, lo]].forEach(([q, v]) => { if (q > 0 && q < n) d += `H${f1(q / n * SW)}V${v}`; });
            return d + `H${SW}`;
        }
        if (p.w === 'tri') {
            const at = q => Y(p.o + p.a * shape('tri', q - ph, D));
            let d = `M0 ${at(0)}`;
            for (let k = Math.floor(-ph) - 1; k <= n + 1; k++) [[k + ph - D / 2, lo], [k + ph + D / 2, hi]].forEach(([q, v]) => { if (q > 0 && q < n) d += `L${f1(q / n * SW)} ${v}`; });
            return d + `L${SW} ${at(n)}`;
        }
        const N = Math.max(200, Math.ceil(n * 24));
        let d = '';
        for (let i = 0; i <= N; i++) d += (i ? 'L' : 'M') + f1(i / N * SW) + ' ' + Y(p.o + p.a * shape(p.w, i / N * n - ph, D));
        return d;
    }
    // محتوى الشاشة. ch: [{p، vd، y}]، id لحدود القص (أكثر من شاشة بالصفحة)
    function screen(id, td, ch, o) {
        o = o || {};
        let s = `<clipPath id="${id}"><rect width="${SW}" height="${SH}" rx="16"/></clipPath>${GRID}<g clip-path="url(#${id})">`;
        ch.forEach((c, k) => {
            if (!c) return;
            const d = tracePath(c.p, c.vd, c.y, td), band = /Z$/.test(d);
            s += `<path d="${d}" style="stroke:${CC[k]}" class="${band ? 'sc-bd' : 'sc-gl'}"${band ? ` fill="${CC[k]}"` : ''}/>${band ? '' : `<path d="${d}" style="stroke:${CC[k]}" class="sc-tr"/>`}`;
            const y = clamp(SH / 2 - c.y * DY, 6, SH - 6);
            s += `<path d="M0 ${f1(y - 8)}L12 ${f1(y)}L0 ${f1(y + 8)}Z" fill="${CC[k]}"/>`;
        });
        s += '</g>';
        if (ch[0]) s += `<text x="16" y="28" class="sc-t" fill="${CC[0]}">CH1 ${vName(ch[0].vd)}</text>`;
        if (ch[1]) s += `<text x="16" y="${SH - 13}" class="sc-t" fill="${CC[1]}">CH2 ${vName(ch[1].vd)}</text>`;
        return s + `<text x="${SW - 14}" y="28" class="sc-t" text-anchor="end" fill="#d8fff8">${tName(td)}</text>${o.stop ? `<text x="${SW / 2}" y="28" class="sc-t" text-anchor="middle" fill="#ff7b8f">STOP</text>` : ''}`;
    }
    const ratio = () => SC.r2 / (1000 + SC.r2);   // مقسم الجهد: R1 ثابتة 1 kΩ
    const ch1 = () => Object.assign({}, FG);
    const ch2 = () => { const p = ch1(); if (SC.b === 'div') { const k = ratio(); p.a *= k; p.o *= k; } else p.ph = SC.ph / 360; return p; };
    function auto() {   // دورتين إلى أربع على الشاشة، وارتفاع ثلاث إلى خمس مربعات
        const p = [ch1(), ch2()], T0 = 1 / FG.f, i = TDIV.findIndex(t => t >= T0 * 0.1999);
        SC.t = i < 0 ? TDIV.length - 1 : i;
        p.forEach((q, k) => { const top = Math.max(Math.abs(q.o + q.a), Math.abs(q.o - q.a)) * 2 || 1, j = VDIV.findIndex(v => top / v <= 5.001); SC.v[k] = j < 0 ? VDIV.length - 1 : j; });
        SC.y = [0, 0]; SC.hold = null; SC.on = [1, SC.b === 'off' ? 0 : 1];
    }
    function scopePage(body) {
        const LB = { v0: T('فولت لكل مربع، القناة 1', 'Volts/div, channel 1'), v1: T('فولت لكل مربع، القناة 2', 'Volts/div, channel 2'), t: T('الزمن لكل مربع', 'Time per division'), y: T('موقع الموجة عموديًا', 'Vertical position') };
        body.innerHTML = front('scope', 860, 545, T('راسم الإشارة', 'Oscilloscope'), `<rect x="56" y="54" width="495" height="391" rx="18" fill="#0d4a4d"/>${fbKn(646, 126, 46, '#ffd43b')}${fbKn(768, 126, 46, '#36e8ff')}${fbKn(644, 254, 32)}${fbKn(765, 254, 32)}`) +
            `<div data-rd></div>` + stepRow([['v0', 'CH1 V/div', CC[0]], ['v1', 'CH2 V/div', CC[1]], ['t', 'Time/div']]) +
            `<div class="btns lt-bar"><button class="btn sm" data-b="auto">${T('ضبط تلقائي', 'Auto set')}</button><button class="btn sm ghost" data-b="run"></button><button class="btn sm ghost" data-b="cur">${T('المؤشرات', 'Cursors')}</button><button class="btn sm ghost" data-b="big"></button></div>` +
            card(T('مولّد الإشارة', 'Function generator'), waveBtns() + slider('f', T('التردد', 'Frequency'), 0, FVALS.length - 1, 1, near(FVALS, FG.f)) + slider('a', T('السعة (من الصفر إلى القمة)', 'Amplitude (zero to peak)'), 0, 10, 0.1, FG.a) +
                `<a class="lt-go" href="#/lab/fgen">${T('الإزاحة ونسبة التشغيل من «مولّد الإشارة»', 'Offset and duty cycle are in the function generator')}</a>`, { pic: 'fgen', cls: 'lab-ctl' }) +
            card(T('ماذا ترى الآن؟', 'What are you seeing?'), `${segBtns('mini', [['div', T('مقسم جهد', 'Divider')], ['ph', T('موجة متأخرة', 'Delayed wave')], ['off', T('بلا قناة 2', 'No CH2')]], SC.b)}<div data-two></div><p class="lab-desc" data-see></p>`, { pic: 'divider', k: 'two' }) +
            card(T('اقرأها من الشاشة', 'Read it from the screen'), `${segBtns('mini', [[0, T('القناة 1', 'Channel 1')], [1, T('القناة 2', 'Channel 2')]], SC.ch)}<div data-st></div>`, { side: 1, cls: 'lab-res' }) +
            card(T('اختبر قراءتك', 'Test your reading'), '<div data-quiz></div>', { pic: 'scope' }) +
            idea(T('راسم الإشارة يرسم الجهد مع الزمن: المحور العمودي للجهد والأفقي للزمن. تضبط قيمة المربع الواحد بمقبض Volts/Div ومقبض Time/Div، ثم تعدّ المربعات وتضربها في قيمة المربع، فتحصل على الجهد من القمة إلى القمة وعلى زمن الدورة، ومنه التردد.', 'An oscilloscope draws voltage against time: volts go up the screen and time goes across. You set what one square is worth with Volts/Div and Time/Div, then count squares and multiply. That gives the peak-to-peak voltage and the period, and from the period the frequency.'));
        const $ = q => body.querySelector(q), dev = $('[data-dev]'), face = $('.lt-face');
        const KN = {
            v0: { max: VDIV.length - 1, get: () => SC.v[0], set: n => { SC.v[0] = n; } }, v1: { max: VDIV.length - 1, get: () => SC.v[1], set: n => { SC.v[1] = n; } },
            t: { max: TDIV.length - 1, get: () => SC.t, set: n => { SC.t = n; } }, y: { max: 48, by: 2, get: () => Math.round(SC.y[SC.ch] * 8) + 24, set: n => { SC.y[SC.ch] = (n - 24) / 8; } }
        };
        const btn = (k, x, y, w, h, t, on) => `<g class="lt-bt${on ? ' on' : ''}" data-b="${k}" role="button" tabindex="0" aria-label="${esc(t)}"><rect class="hit" x="${x - 36}" y="${y - 32}" width="72" height="74" rx="12"/><rect class="b" x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="9"/></g>`;
        const drawTwo = () => {
            $('[data-two]').innerHTML = SC.b === 'div' ? slider('r2', 'R2', 0, K.RVALS.length - 1, 1, near(K.RVALS, SC.r2)) : SC.b === 'ph' ? slider('ph', T('زاوية التأخر', 'Phase lag'), 0, 180, 5, SC.ph) : '';
            bindSliders($('[data-two]'), (k, v) => { if (k === 'r2') SC.r2 = K.RVALS[v]; else SC.ph = v; }, upd);
        };
        const upd = () => {
            const live = { a: ch1(), b: ch2() }, sh = SC.hold || live, td = TDIV[SC.t], vd = SC.v.map(i => VDIV[i]);
            const list = [SC.on[0] ? { p: sh.a, vd: vd[0], y: SC.y[0] } : null, SC.on[1] && SC.b !== 'off' ? { p: sh.b, vd: vd[1], y: SC.y[1] } : null];
            let s = `<g transform="translate(60 58)">${SC.big ? `<rect x="-8" y="-8" width="${SW + 16}" height="${SH + 16}" rx="22" fill="#0b3f42" stroke="#123a55" stroke-width="6"/>` : ''}${screen('scMain', td, list, { stop: !!SC.hold })}`;
            if (SC.cur) {
                const [a, b, c, d] = SC.c, vk = vd[SC.ch], dv = Math.abs(c - d) * vk, dt = Math.abs(a - b) * td;
                s += [['x1', a], ['x2', b]].map(([k, v]) => `<g class="sc-cu" data-cu="${k}"><path class="hit2" d="M${f1(v * DX)} 0V${SH}"/><path d="M${f1(v * DX)} 0V${SH}"/></g>`).join('') + [['y1', c], ['y2', d]].map(([k, v]) => `<g class="sc-cu h" data-cu="${k}"><path class="hit2" d="M0 ${f1(v * DY)}H${SW}"/><path d="M0 ${f1(v * DY)}H${SW}"/></g>`).join('') +
                    `<rect x="${SW - 176}" y="${SH - 62}" width="168" height="54" rx="9" fill="#04181d" fill-opacity=".82"/><text x="${SW - 16}" y="${SH - 39}" class="sc-t" text-anchor="end" fill="#fff">ΔV ${dig(dv, 'V')}</text><text x="${SW - 16}" y="${SH - 16}" class="sc-t" text-anchor="end" fill="#fff">Δt ${dig(dt, 's')}</text>`;
            }
            s += '</g>';
            if (!SC.big) s += knob('v0', 646, 126, 46, SC.v[0], KN.v0.max, LB.v0, vName(vd[0])) + knob('v1', 768, 126, 46, SC.v[1], KN.v1.max, LB.v1, vName(vd[1])) + knob('t', 644, 253, 32, SC.t, KN.t.max, LB.t, tName(td)) + knob('y', 765, 253, 32, KN.y.get(), 48, LB.y, num6(SC.y[SC.ch])) +
                `<g class="lt-lb"><text x="705" y="63">VOLTS / DIV</text><text x="644" y="205">TIME</text><text x="765" y="205">POS</text><text x="632" y="366">RUN</text><text x="704" y="366">AUTO</text><text x="776" y="366">CURS</text><text x="644" y="488">CH1</text><text x="766" y="488">CH2</text></g>` +
                btn('run', 632, 330, 50, 28, T('تشغيل أو إيقاف', 'Run or stop'), !SC.hold) + btn('auto', 704, 330, 50, 28, T('ضبط تلقائي', 'Auto set')) + btn('cur', 776, 330, 50, 28, T('المؤشرات', 'Cursors'), SC.cur) +
                [0, 1].map(k => `<g class="lt-bt" data-b="ch${k}" role="switch" tabindex="0" aria-checked="${!!SC.on[k]}" aria-label="CH${k + 1}"><circle class="hit" cx="${k ? 766 : 644}" cy="422" r="50"/>${SC.on[k] ? '' : `<circle cx="${k ? 766 : 644}" cy="422" r="28" fill="#0b1226" fill-opacity=".72"/>`}</g>`).join('');
            face.setAttribute('viewBox', SC.big ? '46 44 515 411' : '0 0 860 545');
            dev.classList.toggle('big', !!SC.big);
            face.innerHTML = s;
            const p = SC.ch && SC.b !== 'off' ? sh.b : sh.a, q = stats(p), v = vd[SC.ch], ny = q.pp / v, nx = q.T / td;
            $('[data-rd]').innerHTML = reads([[dig(q.pp, 'V'), T('قمة لقمة', 'Peak to peak')], [dig(q.T, 's'), T('زمن الدورة', 'Period')], [dig(q.f, 'Hz'), T('التردد', 'Frequency')], [dig(q.rms, 'V'), T('القيمة الفعالة', 'RMS')]], SC.ch && SC.b !== 'off' ? 'c2' : 'c1');
            ['v0', 'v1'].forEach((k, i) => { $(`[data-v="${k}"]`).textContent = vName(vd[i]); }); $('[data-v="t"]').textContent = tName(td);
            $('.lt-bar [data-b="run"]').textContent = SC.hold ? T('شغّل', 'Run') : T('أوقف الصورة', 'Stop');
            $('.lt-bar [data-b="big"]').textContent = SC.big ? T('أظهر الجهاز', 'Show the device') : T('كبّر الشاشة', 'Enlarge screen');
            $('.lt-bar [data-b="cur"]').classList.toggle('on', !!SC.cur);
            out(body, 'f', dig(FG.f, 'Hz')); out(body, 'a', dig(FG.a, 'V')); out(body, 'r2', fmt(SC.r2, 'Ω')); out(body, 'ph', SC.ph + '°');
            const warn = !q.pp ? T('لا توجد إشارة: ارفع السعة أو شغّل خرج المولّد.', 'There is no signal: raise the amplitude or turn the generator output on.') : ny > 8 ? T('الموجة أعلى من الشاشة: كبّر Volts/Div.', 'The wave is taller than the screen: increase Volts/Div.') : ny < 0.6 ? T('الموجة صغيرة جدًا: صغّر Volts/Div.', 'The wave is very small: decrease Volts/Div.') : nx > 10 ? T('تظهر أقل من دورة واحدة: كبّر Time/Div.', 'Less than one period fits: increase Time/Div.') : nx < 0.7 ? T('الدورات متلاصقة: صغّر Time/Div.', 'The periods are packed together: decrease Time/Div.') : '';
            const vp = q.pp / 2, k = { sin: ['√2', 1.41421], sqr: ['1', 1], tri: ['√3', 1.73205] }[p.w];
            $('[data-st]').innerHTML = (warn ? `<div class="note lab-note">${warn} ${ltr(`<button class="lt-lk" data-b="auto">${T('ضبط تلقائي', 'Auto set')}</button>`)}</div>` : '') + (q.pp ? steps([
                [T('عُدّ المربعات العمودية من القمة إلى القمة واضربها في Volts/Div:', 'Count the squares from peak to peak and multiply by Volts/Div:'), `V<sub>pp</sub> = ${sig(ny)} × ${vName(v)} = <b>${dig(q.pp, 'V')}</b>`],
                [T('عُدّ المربعات الأفقية لدورة كاملة واضربها في Time/Div:', 'Count the squares of one full period and multiply by Time/Div:'), `T = ${sig(nx)} × ${tName(td)} = <b>${dig(q.T, 's')}</b>`],
                [T('التردد مقلوب زمن الدورة:', 'Frequency is one over the period:'), `f = 1 / T = 1 / ${dig(q.T, 's')} = <b>${dig(q.f, 'Hz')}</b>`],
                p.o ? [T('للموجة إزاحة، فتدخل في القيمة الفعالة:', 'The wave has an offset, which counts in the RMS value:'), `V<sub>rms</sub> = √(mean v²) = <b>${dig(q.rms, 'V')}</b>`]
                    : [T(`القيمة الفعالة للموجة ${WAVES.find(x => x[0] === p.w)[1]}:`, `RMS value of a ${WAVES.find(x => x[0] === p.w)[1].toLowerCase()} wave:`), `V<sub>rms</sub> = V<sub>p</sub> / ${k[0]} = ${dig(vp, 'V')} / ${sig(k[1], 4)} = <b>${dig(q.rms, 'V')}</b>`]]) : '');
            const g = ratio(), dt = SC.ph / 360 / FG.f;
            $('[data-see]').innerHTML = SC.b === 'div' ? T(`الأصفر دخل مقسم الجهد، والسمائي خرجه على R2. المقاومة R1 ثابتة على ${ltr('1 kΩ')}، والمقاومة الثانية ${ltr('R2 = ' + fmt(SC.r2, 'Ω'))}، فالخرج:`, `Yellow is the input of a voltage divider and cyan is its output across R2. R1 is fixed at ${ltr('1 kΩ')} and ${ltr('R2 = ' + fmt(SC.r2, 'Ω'))}, so the output is:`) + eq(`V<sub>2</sub> = V × R<sub>2</sub> / (R<sub>1</sub> + R<sub>2</sub>) = ${dig(2 * FG.a, 'V')} × ${sig(g)} = <b>${dig(2 * FG.a * g, 'V')}</b>`)
                : SC.b === 'ph' ? T('الموجتان بالتردد نفسه، والسمائية تتأخر عن الصفراء. الإزاحة الزمنية بينهما تعطيك زاوية الطور:', 'Both waves have the same frequency and the cyan one lags behind. The time shift gives you the phase angle:') + eq(`φ = Δt / T × 360° = ${dig(dt, 's')} / ${dig(1 / FG.f, 's')} × 360° = <b>${SC.ph}°</b>`)
                    : T('على الشاشة إشارة المولّد وحدها في القناة 1.', 'Only the generator signal is on the screen, on channel 1.');
        };
        const act = b => {
            if (b === 'auto') auto(); else if (b === 'run') SC.hold = SC.hold ? null : { a: ch1(), b: ch2() }; else if (b === 'cur') SC.cur = SC.cur ? 0 : 1; else if (b === 'big') SC.big = SC.big ? 0 : 1; else if (b === 'ch0' || b === 'ch1') SC.on[+b[2]] = SC.on[+b[2]] ? 0 : 1;
            upd();
        };
        body.addEventListener('click', e => { const b = e.target.closest('[data-b]'); if (b) act(b.getAttribute('data-b')); });
        face.addEventListener('keydown', e => { const b = e.target.closest('[data-b]'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); const k = b.getAttribute('data-b'); act(k); const n = face.querySelector(`[data-b="${k}"]`); if (n) n.focus({ preventScroll: true }); } });
        bindKnobs(face, KN, upd); bindSteps(body, KN, upd);
        // سحب المؤشرات على الشاشة
        dragBox(dev, e => {
            const g = e.target.closest('[data-cu]');
            if (!g) return null;
            const k = ['x1', 'x2', 'y1', 'y2'].indexOf(g.getAttribute('data-cu'));
            return { move: ev => { const m = face.getScreenCTM(); SC.c[k] = clamp(k < 2 ? ((ev.clientX - m.e) / m.a - 60) / DX : ((ev.clientY - m.f) / m.d - 58) / DY, 0, k < 2 ? 10 : 8); upd(); }, end: () => { } };
        });
        bindSeg($('[data-wv]'), w => { FG.w = w; upd(); });
        bindSeg($('[data-side] .seg'), v => { SC.ch = +v; upd(); });
        bindSeg($('[data-k="two"] .seg'), v => { SC.b = v; if (v === 'off') { SC.ch = 0; $('[data-side] .seg [data-v="0"]').click(); } else SC.on[1] = 1; drawTwo(); upd(); });
        bindSliders(body, (k, v) => { if (k === 'f') FG.f = FVALS[v]; else if (k === 'a') FG.a = v; }, upd);
        quizBox($('[data-quiz]'), SC.q, scopeQuiz);
        drawTwo(); upd();
    }
    // سؤال: شاشة جاهزة وقيمة مطلوبة، والحل بعدّ المربعات
    function scopeQuiz() {
        const w = pick(['sin', 'sin', 'sqr', 'tri']), vd = pick([0.1, 0.2, 0.5, 1, 2, 5]), td = pick([1e-5, 2e-5, 5e-5, 1e-4, 2e-4, 5e-4, 1e-3, 2e-3, 5e-3]), ny = pick([2, 3, 4, 5, 6]), nx = pick([2, 2.5, 4, 5]);
        const pp = ny * vd, T0 = nx * td, p = { w, f: 1 / T0, a: pp / 2, o: 0, d: 50, on: 1 }, ask = pick(['pp', 'T', 'f', w === 'sin' ? 'rms' : 'f']);
        const val = { pp, T: T0, f: 1 / T0, rms: pp / 2 / Math.SQRT2 }[ask], u = { pp: 'V', T: 's', f: 'Hz', rms: 'V' }[ask], q = x => dig(x, u);
        const wrong = { pp: [pp / 2, pp * 2, (ny + 1) * vd], T: [T0 / 2, T0 * 2, T0 * 10], f: [2 / T0, 0.5 / T0, 0.1 / T0], rms: [pp / Math.SQRT2, pp / 2, pp] }[ask];
        const name = { pp: T('كم الجهد من القمة إلى القمة؟', 'What is the peak-to-peak voltage?'), T: T('كم زمن الدورة؟', 'What is the period?'), f: T('كم التردد؟', 'What is the frequency?'), rms: T('كم القيمة الفعالة للجهد؟', 'What is the RMS voltage?') }[ask];
        const tq = `T = ${num6(nx)} × ${tName(td)} = ${dig(T0, 's')}`, vq = `V<sub>pp</sub> = ${ny} × ${vName(vd)} = ${dig(pp, 'V')}`;
        const why = { pp: eq(vq), T: eq(tq), f: eq(tq) + eq(`f = 1 / T = ${dig(1 / T0, 'Hz')}`), rms: eq(vq) + eq(`V<sub>rms</sub> = V<sub>pp</sub> / (2√2) = ${dig(val, 'V')}`) }[ask];
        return Object.assign({ h: `<svg class="lsv lt-qs" viewBox="-8 -8 ${SW + 16} ${SH + 16}" role="img" aria-label="${T('شاشة راسم الإشارة', 'Oscilloscope screen')}"><rect x="-6" y="-6" width="${SW + 12}" height="${SH + 12}" rx="20" fill="#0b3f42" stroke="#123a55" stroke-width="4"/>${screen('scQ', td, [{ p, vd, y: 0 }])}</svg><p class="q">${name}</p>`, why }, mix(q(val), wrong.map(q)));
    }

    // ===================================================================== مولّد الإشارة
    function fgenPage(body) {
        body.innerHTML = front('fgen', 860, 464, T('مولّد الإشارة', 'Function generator'), `<rect x="40" y="54" width="432" height="193" rx="16" fill="#04110c"/>${[106, 257, 407].map(x => `<rect x="${x - 66}" y="302" width="132" height="100" rx="22" fill="#4a3fa0"/>`).join('')}${fbKn(593, 152, 72)}${[574, 678, 783].map(x => fbKn(x, 335, 34)).join('')}`) +
            `<div data-rd></div>` +
            card('', waveBtns() + `<div class="lt-fs">${field('f', T('التردد', 'Frequency'), FG.f, [['Hz', 1], ['kHz', 1e3], ['MHz', 1e6]])}</div>` + slider('f', T('التردد', 'Frequency'), 0, FVALS.length - 1, 1, near(FVALS, FG.f)) + slider('a', T('السعة (من الصفر إلى القمة)', 'Amplitude (zero to peak)'), 0, 10, 0.1, FG.a) + slider('o', T('الإزاحة', 'Offset'), -5, 5, 0.1, FG.o) + `<div data-du>${slider('d', '', 10, 90, 5, FG.d)}</div>` +
                `<div class="btns"><button class="btn sm" data-b="on"></button><a class="btn sm ghost" href="#/lab/scope">${T('اعرضها على راسم الإشارة', 'View it on the scope')}</a></div>`, { cls: 'lab-ctl' }) +
            card(T('شكل الموجة', 'The waveform'), '<div data-wave></div>', { side: 1, cls: 'lab-bench' }) + card(T('القياسات بالخطوات', 'The measurements, step by step'), '<div data-st></div>', { cls: 'lab-res' }) +
            idea(T('مولّد الإشارة يعطي جهدًا يتغير مع الزمن بشكل يتكرر. السعة V<sub>p</sub> هي أعلى قيمة ابتداءً من الصفر، والتردد عدد الدورات في الثانية، والإزاحة جهد ثابت يرفع الموجة كلها أو يخفضها. ونسبة التشغيل في الموجة المربعة هي نسبة زمن الارتفاع إلى زمن الدورة.', 'A function generator gives a voltage that repeats over time. The amplitude V<sub>p</sub> is the highest value measured from zero, the frequency is the number of cycles per second, and the offset is a steady voltage that lifts or lowers the whole wave. The duty cycle of a square wave is the high time divided by the period.'));
        const $ = q => body.querySelector(q), face = $('.lt-face');
        const KN = {
            f: { max: FVALS.length - 1, get: () => near(FVALS, FG.f), set: n => { FG.f = FVALS[n]; } }, a: { max: 100, by: 5, get: () => Math.round(FG.a * 10), set: n => { FG.a = n / 10; } },
            o: { max: 100, by: 5, get: () => Math.round(FG.o * 10) + 50, set: n => { FG.o = (n - 50) / 10; } }, d: { max: 80, by: 5, get: () => FG.d - 10, set: n => { FG.d = n + 10; } }
        };
        let typing = false;
        const upd = () => {
            const f = FG.f, [m, u] = f >= 1e6 ? [1e6, 'MHz'] : f >= 1e3 ? [1e3, 'kHz'] : [1, 'Hz'], q = stats(FG), D = FG.d / 100, on = FG.on;
            const pre = tracePath(Object.assign({}, FG, { f: 1, on: 1, a: 1, o: 0 }), 1, 0, 0.2);
            face.innerHTML = `<g class="lcd${on ? '' : ' off'}"><text x="60" y="142" class="n">${(f / m).toPrecision(4)}</text><text x="292" y="142" class="u">${u}</text><g transform="translate(374 86) scale(.17 .16)"><path d="${pre}" class="w"/></g>` +
                `<text x="60" y="186" class="s">AMPL ${FG.a.toFixed(1)} V</text><text x="272" y="186" class="s">OFFS ${FG.o < 0 ? '−' : ''}${Math.abs(FG.o).toFixed(1)} V</text><text x="60" y="224" class="s">${FG.w === 'sqr' ? `DUTY ${FG.d} %` : FG.w === 'tri' ? `SYMM ${FG.d} %` : 'SINE'}</text><text x="272" y="224" class="s">${on ? 'OUTPUT ON' : 'OUTPUT OFF'}</text></g>` +
                WAVES.map(([w, t], i) => { const x = [106, 257, 407][i]; return `<g class="lt-bt fg${FG.w === w ? ' on' : ''}" data-b="${w}" role="button" tabindex="0" aria-label="${t}" aria-pressed="${FG.w === w}"><rect class="hit" x="${x - 68}" y="296" width="136" height="112" rx="24"/>${FG.w === w ? `<rect class="b" x="${x - 62}" y="306" width="124" height="90" rx="20"/>` : ''}<g transform="translate(${x - 41} 326) scale(3.300)">${WICON[w]}</g></g>`; }).join('') +
                knob('f', 593, 152, 70, KN.f.get(), KN.f.max, T('التردد', 'Frequency'), dig(f, 'Hz'), true) + knob('a', 575, 334, 33, KN.a.get(), 100, T('السعة', 'Amplitude'), dig(FG.a, 'V')) + knob('o', 679, 334, 33, KN.o.get(), 100, T('الإزاحة', 'Offset'), dig(FG.o, 'V')) + knob('d', 784, 334, 33, KN.d.get(), 80, T('نسبة التشغيل', 'Duty cycle'), FG.d + ' %') +
                `<g class="lt-lb"><text x="593" y="262">FREQUENCY</text><text x="762" y="238">OUTPUT</text><text x="575" y="402">AMPL</text><text x="679" y="402">OFFSET</text><text x="784" y="402">DUTY</text></g><g class="lt-bt" data-b="on" role="switch" tabindex="0" aria-checked="${!!on}" aria-label="${T('الخرج', 'Output')}"><circle class="hit" cx="762" cy="156" r="62"/>${on ? '' : '<circle cx="762" cy="156" r="36" fill="#0b1226" fill-opacity=".72"/>'}</g>`;
            $('[data-rd]').innerHTML = reads([[dig(q.pp, 'V'), T('قمة لقمة', 'Peak to peak')], [dig(q.T, 's'), T('زمن الدورة', 'Period')], [dig(q.avg, 'V'), T('المتوسط', 'Average')], [dig(q.rms, 'V'), T('القيمة الفعالة', 'RMS')]], 'c1');
            const du = $('[data-du]'); du.hidden = FG.w === 'sin'; du.querySelector('b').textContent = FG.w === 'sqr' ? T('نسبة التشغيل', 'Duty cycle') : T('نسبة زمن الصعود', 'Rise share of the period');
            body.querySelectorAll('[data-wv] button').forEach(b => b.classList.toggle('on', b.getAttribute('data-v') === FG.w));
            [['f', KN.f.get()], ['a', FG.a], ['o', FG.o], ['d', FG.d]].forEach(([k, v]) => { const i = $(`input[data-k="${k}"]`); if (+i.value !== +v) i.value = v; });
            if (!typing) { const i = $('[data-n="f"]'), un = $('[data-u="f"]'); un.value = String(m); i.value = num6(f / m); i.classList.remove('bad'); }
            out(body, 'f', dig(f, 'Hz')); out(body, 'a', dig(FG.a, 'V')); out(body, 'o', (FG.o > 0 ? '+' : '') + dig(FG.o, 'V')); out(body, 'd', FG.d + ' %');
            $('.lab-ctl [data-b="on"]').textContent = on ? T('أطفئ الخرج', 'Turn output off') : T('شغّل الخرج', 'Turn output on');
            $('[data-wave]').innerHTML = bigWave(q);
            const w = 2 * Math.PI * f, vt = FG.w === 'sin' ? `v(t) = ${FG.o ? num6(FG.o) + ' + ' : ''}${num6(FG.a)} sin(${sig(w, 4)} t) V` : '';
            $('[data-st]').innerHTML = steps([
                [T('زمن الدورة مقلوب التردد:', 'The period is one over the frequency:'), `T = 1 / f = 1 / ${dig(f, 'Hz')} = <b>${dig(1 / f, 's')}</b>`],
                [T('التردد الزاوي:', 'Angular frequency:'), `ω = 2πf = 2π × ${num6(f)} = <b>${sig(w, 4)} rad/s</b>`],
                [T('من القمة إلى القمة ضعف السعة:', 'Peak to peak is twice the amplitude:'), `V<sub>pp</sub> = 2 V<sub>p</sub> = 2 × ${num6(FG.a)} = <b>${dig(2 * FG.a, 'V')}</b>`],
                FG.w === 'sqr' ? [T('زمن الارتفاع وزمن الانخفاض من نسبة التشغيل:', 'High and low times from the duty cycle:'), [`t<sub>H</sub> = D × T = ${D} × ${dig(1 / f, 's')} = <b>${dig(D / f, 's')}</b>`, `t<sub>L</sub> = T − t<sub>H</sub> = <b>${dig((1 - D) / f, 's')}</b>`]] : null,
                [T('القيمة الفعالة (RMS):', 'RMS value:'), FG.o ? `V<sub>rms</sub> = √(mean v²) = <b>${dig(stats(Object.assign({}, FG, { on: 1 })).rms, 'V')}</b>` : `V<sub>rms</sub> = V<sub>p</sub> / ${{ sin: '√2', sqr: '1', tri: '√3' }[FG.w]} = <b>${dig(FG.a / { sin: Math.SQRT2, sqr: 1, tri: Math.sqrt(3) }[FG.w], 'V')}</b>`],
                vt ? [T('معادلة الموجة مع الزمن:', 'The wave as an equation:'), `<b>${vt}</b>`] : null]);
        };
        const act = b => { if (b === 'on') FG.on = FG.on ? 0 : 1; else FG.w = b; upd(); };
        body.addEventListener('click', e => { const b = e.target.closest('[data-b]'); if (b) act(b.getAttribute('data-b')); });
        face.addEventListener('keydown', e => { const b = e.target.closest('[data-b]'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); const k = b.getAttribute('data-b'); act(k); const n = face.querySelector(`[data-b="${k}"]`); if (n) n.focus({ preventScroll: true }); } });
        bindSeg($('[data-wv]'), w => { FG.w = w; upd(); });
        bindKnobs(face, KN, upd);
        bindSliders(body, (k, v) => { if (k === 'f') FG.f = FVALS[v]; else FG[k] = v; }, upd);
        bindFields(body, (k, v) => { FG.f = v; typing = true; upd(); typing = false; }, (k, v) => v >= 0.1 && v <= 1e7);
        upd();
    }
    // دورتان من الموجة وعليهما Vp و Vpp و T
    function bigWave() {
        const w = 340, h = 190, x0 = 44, x1 = 330, mid = 92, top = Math.max(Math.abs(FG.o) + FG.a, 0.1), k = 66 / top, Y = v => f1(mid - v * k), X = p => f1(x0 + p / 2 * (x1 - x0)), D = FG.d / 100;
        let d = '';
        if (FG.w === 'sqr') { d = `M${X(0)} ${Y(FG.o + FG.a)}`; for (let i = 0; i < 2; i++) d += `H${X(i + D)}V${Y(FG.o - FG.a)}H${X(i + 1)}` + (i ? '' : `V${Y(FG.o + FG.a)}`); }
        else [...Array(161)].map((_, i) => i / 80).concat(FG.w === 'tri' ? [D / 2, 1 - D / 2, 1 + D / 2, 2 - D / 2] : []).sort((a, c) => a - c).forEach((q, i) => { d += (i ? 'L' : 'M') + X(q) + ' ' + Y(FG.o + FG.a * shape(FG.w, q, D)); });
        const hi = +Y(FG.o + FG.a), lo = +Y(FG.o - FG.a), z = +Y(0);
        return svgOpen(w, h, T('شكل الموجة', 'Waveform')) + `<path class="gl2" d="M${x0} 14V${h - 22}M${x0} ${z}H${x1 + 4}"/>` + (FG.o ? `<path class="gl2 dash" d="M${x0} ${Y(FG.o)}H${x1}"/>` : '') +
            `<path d="${d}" class="lt-wl"/>` + txt(x0 - 6, hi + 4, num6(+(FG.o + FG.a).toFixed(2)), 'tk b', 'end') + txt(x0 - 6, lo + 4, num6(+(FG.o - FG.a).toFixed(2)), 'tk b', 'end') + (Math.abs(z - hi) > 12 && Math.abs(z - lo) > 12 ? txt(x0 - 6, z + 4, '0', 'tk b', 'end') : '') +
            `<path class="arr2" d="M${X(0)} ${h - 12}H${X(1)}M${X(0)} ${h - 16}v8M${X(1)} ${h - 16}v8"/>` + txt((+X(0) + +X(1)) / 2, h - 17, 'T = ' + dig(1 / FG.f, 's'), 'rd') + (FG.a ? `<path class="arr2" d="M${x1 + 2} ${hi}V${lo}M${x1 - 2} ${hi}h8M${x1 - 2} ${lo}h8"/>` + txt(x1 - 4, 13, 'Vpp = ' + dig(2 * FG.a, 'V'), 'rd', 'end') : '') + '</svg>';
    }

    // ===================================================================== مجهّز القدرة
    const LOADS = [1, 2.2, 4.7, 10, 15, 22, 33, 47, 68, 100, 150, 220, 330, 470, 1000], PS = { v: 5, i: 0.5, on: 1, ld: 'r', r: 22 };
    function psSolve(p) {
        if (!p.on) return { V: 0, I: 0, m: 'off' };
        if (p.ld === 'open') return { V: p.v, I: 0, m: 'CV' };
        if (p.ld === 'short') return { V: 0, I: p.v ? p.i : 0, m: p.v ? 'CC' : 'CV' };
        const i = p.v / p.r;
        return i > p.i + 1e-12 ? { V: p.i * p.r, I: p.i, m: 'CC' } : { V: p.v, I: i, m: 'CV' };
    }
    function psuPage(body) {
        body.innerHTML = front('psu', 860, 464, T('مجهّز القدرة', 'Power supply'), `<rect x="44" y="63" width="390" height="147" rx="16" fill="#04110c"/><rect x="44" y="254" width="390" height="147" rx="16" fill="#120508"/>${fbKn(552, 138, 57, '#59ff9d')}${fbKn(737, 138, 57, '#ff6b6b')}<rect x="471" y="316" width="114" height="60" rx="14" fill="#4a5680"/>${fbKn(667, 347, 36)}${fbKn(777, 347, 36, '#ff3b52')}`) +
            '<div class="card lab-bench lt-load" data-ld></div>' +
            card('', slider('v', T('الجهد المضبوط', 'Set voltage'), 0, 20, 0.1, PS.v) + slider('i', T('حد التيار', 'Current limit'), 0, 3, 0.01, PS.i) + `<h4 class="lab-h">${T('الحمل الموصول', 'The load')}</h4>` + segBtns('mini', [['r', T('مقاومة', 'Resistor')], ['open', T('بلا حمل', 'Open')], ['short', T('دائرة قصر', 'Short')]], PS.ld) + `<div data-rl>${slider('r', 'R', 0, LOADS.length - 1, 1, near(LOADS, PS.r))}</div>`, { cls: 'lab-ctl' }) +
            card(T('ماذا يفعل المجهّز؟', 'What is the supply doing?'), '<div data-st></div>', { side: 1, cls: 'lab-res' }) + card(T('منحني الجهد والتيار', 'Voltage–current curve'), '<div data-vi></div>', { cls: 'lab-bench' }) +
            idea(T('للمجهّز المختبري مقبضان: الجهد وحد التيار. ما دام الحمل يسحب أقل من الحد يبقى الجهد ثابتًا (CV)، وإذا أراد أكثر ثبّت المجهّز التيار عند الحد وخفض الجهد (CC). لذلك اضبط حد التيار قبل توصيل دائرتك، فهو يحميها عند الخطأ في التوصيل.', 'A bench supply has two knobs: voltage and current limit. While the load draws less than the limit, the voltage stays constant (CV). If it wants more, the supply holds the current at the limit and lets the voltage drop (CC). Set the current limit before connecting your circuit: it protects the circuit if something is wired wrong.'));
        const $ = q => body.querySelector(q), face = $('.lt-face'), KN = { v: { max: 200, by: 5, get: () => Math.round(PS.v * 10), set: n => { PS.v = n / 10; } }, i: { max: 300, by: 10, get: () => Math.round(PS.i * 100), set: n => { PS.i = n / 100; } } };
        const upd = () => {
            const q = psSolve(PS), on = PS.on, V = on ? q.V : PS.v, A = on ? q.I : PS.i, P = q.V * q.I;
            face.innerHTML = `<g class="lcd${on ? '' : ' off'}"><text x="352" y="166" class="n b" text-anchor="end">${V.toFixed(2)}</text><text x="404" y="166" class="u" text-anchor="middle">V</text></g><g class="lcd r${on ? '' : ' off'}"><text x="352" y="357" class="n b" text-anchor="end">${A.toFixed(3)}</text><text x="404" y="357" class="u" text-anchor="middle">A</text></g>` +
                knob('v', 552, 138, 55, KN.v.get(), 200, T('الجهد المضبوط', 'Set voltage'), dig(PS.v, 'V')) + knob('i', 738, 138, 55, KN.i.get(), 300, T('حد التيار', 'Current limit'), dig(PS.i, 'A')) +
                [[492, 'CV', '#4ade80'], [790, 'CC', '#ff7b7b']].map(([x, t, c], k) => `<circle cx="${x}" cy="258" r="9" fill="${q.m === t ? c : '#33405f'}"/>${q.m === t ? `<circle cx="${x}" cy="258" r="17" fill="${c}" fill-opacity=".25"/>` : ''}<text class="lt-cv" x="${k ? x - 18 : x + 18}" y="265" text-anchor="${k ? 'end' : 'start'}">${t}</text>`).join('') +
                `<g class="lt-lb"><text x="552" y="60">VOLTAGE</text><text x="737" y="60">CURRENT</text><text x="667" y="412">−</text><text x="777" y="412">+</text></g>` +
                `<g class="lt-bt${on ? ' on grn' : ''}" data-b="on" role="switch" tabindex="0" aria-checked="${!!on}" aria-label="${T('الخرج', 'Output')}"><rect class="hit" x="460" y="298" width="136" height="96" rx="20"/><rect class="b" x="474" y="319" width="108" height="54" rx="13"/><text class="lt-ot" x="528" y="353">OUTPUT</text></g>`;
            const wr = PS.ld !== 'open', hot = PS.ld === 'r' && P > 1;
            $('[data-ld]').innerHTML = svgOpen(340, 108, T('الحمل', 'Load')) + W('M90 22H50V78H290V22H250') + (wr ? '' : `<rect x="140" y="64" width="60" height="28" fill="var(--lab-solid)" stroke="none"/><path class="w" d="M140 72v12M200 72v12"/>`) + (wr ? flow('ps', 'M250 22H290V78H50V22H90', q.I) : '') +
                `<rect class="lt-tm" x="86" y="8" width="168" height="28" rx="10"/><circle cx="106" cy="22" r="6" fill="#3b4663"/><circle cx="234" cy="22" r="6" fill="#ff3b52"/>${txt(122, 27, '−', 'pm')}${txt(218, 27, '+', 'pm')}${txt(170, 26.5, fmt(q.V, 'V'), 'rd')}` +
                (PS.ld === 'r' ? resistor(170, 78, PS.r, 0, { hot, len: 58 }) + txt(170, 103, 'R = ' + fmt(PS.r, 'Ω'), 'lb') : txt(170, wr ? 98 : 60, wr ? T('سلك مباشر (قصر)', 'Direct wire (short)') : T('الدائرة مفتوحة', 'Open circuit'), 'lb')) + (q.I ? txt(250, 70, 'I = ' + fmt(q.I, 'A'), 'rd') : '') + '</svg>';
            out(body, 'v', dig(PS.v, 'V')); out(body, 'i', PS.i.toFixed(2) + ' A'); out(body, 'r', fmt(PS.r, 'Ω')); $('[data-rl]').hidden = PS.ld !== 'r';
            [['v', PS.v], ['i', PS.i]].forEach(([k, v]) => { const n = $(`input[data-k="${k}"]`); if (+n.value !== v) n.value = v; });
            const want = PS.v / PS.r, cc = q.m === 'CC';
            $('[data-st]').innerHTML = !on ? `<p class="lab-desc">${T('الخرج مطفأ: الشاشتان تعرضان القيم المضبوطة، ولا يصل جهد إلى الحمل. اضغط OUTPUT.', 'The output is off: the displays show the set values and no voltage reaches the load. Press OUTPUT.')}</p>`
                : PS.ld === 'open' ? steps([[T('لا يوجد مسار للتيار، فالجهد كله على الطرفين:', 'There is no path for current, so the full voltage is on the terminals:'), `V = <b>${fmt(q.V, 'V')}</b>, I = <b>0 A</b>`]])
                    : PS.ld === 'short' ? steps([[T('المقاومة قريبة من الصفر، فيحاول التيار أن يزيد بلا حد:', 'The resistance is almost zero, so the current tries to rise without limit:'), 'I = V / 0 → ∞'], [T('يتدخل حد التيار ويهبط الجهد إلى الصفر:', 'The current limit steps in and the voltage falls to zero:'), `I = <b>${fmt(q.I, 'A')}</b>, V = <b>0 V</b>`]])
                        : steps([[T('التيار الذي يطلبه الحمل عند الجهد المضبوط:', 'Current the load asks for at the set voltage:'), `I = V / R = ${num6(PS.v)} / ${num6(PS.r)} = <b>${fmt(want, 'A')}</b>`],
                            [cc ? T('أكبر من حد التيار، فيعمل المجهّز بثبات التيار (CC):', 'That is above the limit, so the supply runs in constant current (CC):') : T('أقل من حد التيار، فيعمل المجهّز بثبات الجهد (CV):', 'That is below the limit, so the supply runs in constant voltage (CV):'), cc ? `${sig(want)} A > ${num6(PS.i)} A` : `${sig(want)} A ≤ ${num6(PS.i)} A`],
                            [cc ? T('الجهد ينخفض إلى ما يكفي لهذا التيار:', 'The voltage drops to what this current needs:') : T('الجهد يبقى كما ضبطته:', 'The voltage stays where you set it:'), cc ? `V = I × R = ${num6(PS.i)} × ${num6(PS.r)} = <b>${fmt(q.V, 'V')}</b>` : `V = <b>${fmt(q.V, 'V')}</b>`],
                            [T('القدرة التي يأخذها الحمل:', 'Power taken by the load:'), `P = V × I = ${sig(q.V)} × ${sig(q.I)} = <b>${fmt(P, 'W')}</b>`]]);
            // المنحني: مستطيل الجهد وحد التيار، وخط الحمل يقطعه عند نقطة العمل
            const X0 = 40, X1 = 322, Y0 = 158, Y1 = 14, X = i => f1(X0 + i / 3 * (X1 - X0)), Y = v => f1(Y0 - v / 20 * (Y0 - Y1));
            let g = svgOpen(340, 190, T('منحني الجهد والتيار', 'Voltage–current curve'));
            for (let i = 0; i <= 3; i++) g += `<path class="gl2${i ? '' : ' ax'}" d="M${X(i)} ${Y1}V${Y0}"/>` + txt(X(i), Y0 + 15, i, 'tk'); for (let v = 0; v <= 20; v += 5) g += `<path class="gl2${v ? '' : ' ax'}" d="M${X0} ${Y(v)}H${X1}"/>` + txt(X0 - 6, +Y(v) + 3.5, v, 'tk', 'end');
            g += `<path class="lt-lim a" d="M${X(0)} ${Y(PS.v)}H${X(PS.i)}V${Y(0)}H${X(0)}Z"/><path class="lt-lim" d="M${X(0)} ${Y(PS.v)}H${X(PS.i)}V${Y(0)}"/>`;
            if (PS.ld === 'r') { const i2 = Math.min(3, 20 / PS.r); g += `<path class="lt-ll" d="M${X(0)} ${Y(0)}L${X(i2)} ${Y(i2 * PS.r)}"/>`; }
            if (on) g += `<circle class="lt-op" cx="${X(q.I)}" cy="${Y(q.V)}" r="6"/>`;
            $('[data-vi]').innerHTML = g + txt(X1, Y0 + 28, 'I (A)', 'tk b', 'end') + txt(X0 + 5, Y1 + 8, 'V (V)', 'tk b', 'start') + '</svg>' + `<p class="lt-key"><i style="--c:var(--lab-on)"></i>${T('حدود المجهّز', 'Supply limits')}${PS.ld === 'r' ? `<i style="--c:#fbbf24"></i>${T('خط الحمل', 'Load line')}` : ''}<i class="o"></i>${T('نقطة العمل', 'Operating point')}</p>`;
            startFlow();
        };
        const act = () => { PS.on = PS.on ? 0 : 1; upd(); };
        face.addEventListener('click', e => { if (e.target.closest('[data-b]')) act(); });
        face.addEventListener('keydown', e => { if (e.target.closest('[data-b]') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); act(); face.querySelector('[data-b]').focus({ preventScroll: true }); } });
        bindKnobs(face, KN, upd); bindSliders(body, (k, v) => { PS[k] = k === 'r' ? LOADS[v] : v; }, upd);
        bindSeg($('.lab-ctl .seg'), v => { PS.ld = v; upd(); });
        upd();
    }

    // ===================================================================== أجزاء مشتركة لصفحات الحل
    const BAR = ['#38bdf8', '#a78bfa', '#f472b6', '#fbbf24'];
    const curSrc = (x, y, up) => `<g class="lt-cs"><circle cx="${x}" cy="${y}" r="15"/><path d="M${x} ${y + 9}V${y - 9}M${x - 5} ${y - 4}L${x} ${y - 9.5}L${x + 5} ${y - 4}"${up ? '' : ` transform="rotate(180 ${x} ${y})"`}/></g>`;   // مصدر تيار
    const sub = (a, b) => `${a}<sub>${b}</sub>`;
    // حد داخل جمع أو طرح ناتجه t: مراتب تكفي حتى يطابق الجمع الناتج المكتوب (0.1671 − 0.1681 مو 0.167 − 0.168)، والسالب بين قوسين
    const tm = (x, t, first) => { const d = v => (Math.abs(v) < 1e-9 ? 0 : 2 - Math.floor(Math.log10(Math.abs(v)))), n = num6(+x.toFixed(clamp(Math.max(d(x), d(t)), 0, 9))).replace('-', '−'); return !first && n[0] === '−' ? `(${n})` : n; };
    const kOhm = R => (R.every(r => r >= 1000) ? [1e3, 'kΩ'] : [1, 'Ω']);   // إذا كل المقاومات بالكيلو، المعادلات تنكتب بالكيلو
    const SOLVE = () => T('الحل بالخطوات', 'Step-by-step solution');

    // ===================================================================== مقسم الجهد ومقسم التيار
    const DV = { e: 18, v: [6, 12, 7], i: 14, c: [1, 2, 4], q: {}, qc: {} };
    S.dv = 'vd';
    function vdSVG() {
        const R = DV.v, n = R.length, RT = R.reduce((a, b) => a + b, 0), i = DV.e / RT, H = 50 + n * 56, yc = H / 2, x = 184, y0 = 20, y1 = H - 20, cy = k => 25 + 56 * k + 28, p = `M44 ${yc - 6}V${y0}H${x}V${y1}H44V${yc + 6}`;
        let g = svgOpen(340, H, T('مقسم الجهد: مقاومات على التوالي', 'Voltage divider: resistors in series')) + W(p) + flow('vd', p, i) + battery(44, yc) + txt(66, yc - 5, 'E', 'lb', 'start') + txt(66, yc + 13, fmt(DV.e, 'V'), 'lb big', 'start') + arrowAt(112, y0, -90, 2) + txt(112, y0 + 19, 'I = ' + fmt(i, 'A'), 'lb sm');
        let at = y0;
        R.forEach((r, k) => {
            const y = cy(k), h = (y1 - y0) * r / RT;
            g += resistor(x, y, r, 90, { len: 42, hot: i * i * r > 0.25 }) + txt(x - 14, y - 2, 'R' + (k + 1), 'lb', 'end') + txt(x - 14, y + 12, fmt(r, 'Ω'), 'lb sm', 'end') + txt(x + 16, y + 5, `V${k + 1} = ${fmt(DV.e * r / RT, 'V')}`, 'rd', 'start') +
                `<rect x="296" y="${f1(at)}" width="14" height="${f1(Math.max(h - 1.5, 0.5))}" rx="3" fill="${BAR[k]}"/>` + (h > 12 ? txt(314, f1(at + h / 2 + 3.5), Math.round(100 * r / RT) + '%', 'tk', 'start') : '');
            at += h;
        });
        return g + '</svg>';
    }
    function cdSVG() {
        const R = DV.c, n = R.length, RT = par(R), y0 = 40, y1 = 168, xs = R.map((_, k) => (n === 2 ? [168, 276] : n === 3 ? [138, 212, 286] : [116, 178, 240, 302])[k]), xe = xs[n - 1];
        let g = svgOpen(340, 210, T('مقسم التيار: مقاومات على التوازي', 'Current divider: resistors in parallel')) + W(`M40 90V${y0}H${xe}V${y1}H40V120`) + xs.slice(0, -1).map(x => W(`M${x} ${y0}V${y1}`) + dot(x, y0) + dot(x, y1)).join('');
        const I = R.map(r => DV.i * RT / r), sum = k => I.slice(k).reduce((a, x) => a + x, 0);   // كل قطعة سلك تحمل مجموع تيارات الفروع التي بعدها
        xs.forEach((x, k) => {
            const p = xs[k - 1], up = k ? `M${p} ${y0}H${x}` : `M40 90V${y0}H${x}`, dn = k ? `H${p}` : 'H40V120';
            if (k === n - 1) { g += flow('cd' + k, `${up}V${y1}${dn}`, I[k]); return; }
            g += flow('cd' + k, `${up}M${x} ${y1}${dn}`, sum(k)) + flow('cb' + k, `M${x} ${y0}V${y1}`, I[k]);
        });
        g += curSrc(40, 105, true) + txt(62, 102, 'IT', 'lb', 'start') + txt(62, 118, fmt(DV.i, 'A'), 'lb big', 'start');
        R.forEach((r, k) => { g += resistor(xs[k], 112, r, 90, { len: 42, hot: (DV.i * RT) ** 2 / r > 0.25 }) + txt(xs[k] + 13, 110, 'R' + (k + 1), 'lb', 'start') + txt(xs[k] + 13, 124, fmt(r, 'Ω'), 'lb sm', 'start') + arrowAt(xs[k], 66, 0, 2) + txt(xs[k], 188, 'I' + (k + 1), 'lb sm') + txt(xs[k], 203, fmt(DV.i * RT / r, 'A'), 'rd'); });
        return g + '</svg>';
    }
    function divTab(b, cur) {
        const key = cur ? 'c' : 'v', sk = cur ? 'i' : 'e', su = cur ? 'A' : 'V';
        const PRE = cur ? { a: [14, [1, 2, 4]], b: [6, [6, 3]] } : { a: [18, [6, 12, 7]], b: [12, [1000, 2000]] };
        b.innerHTML = '<div class="card lab-bench" data-bench></div>' + card('', preChips([['a', cur ? T('مثال 2.9 من المحاضرة', 'Lecture example 2.9') : T('مثال 2.3 من المحاضرة', 'Lecture example 2.3')], ['b', T('مقاومتان', 'Two resistors')]]) + '<div data-f></div>', { cls: 'lab-ctl' }) +
            card(SOLVE(), '<div data-st></div>', { side: 1, cls: 'lab-res' }) + card(T('اختبر نفسك', 'Test yourself'), '<div data-quiz></div>', { pic: 'divider' }) +
            (cur ? idea(T('المقاومات المتوازية عليها جهد واحد، فالفرع الأصغر مقاومةً يأخذ التيار الأكبر. لذلك يُضرب التيار الكلي في المقاومة المكافئة ويُقسم على مقاومة الفرع نفسه.', 'Parallel resistors share one voltage, so the branch with the smallest resistance takes the largest current. That is why you multiply the total current by the equivalent resistance and divide by the resistance of that branch.'))
                : idea(T('المقاومات المتوالية يمر فيها تيار واحد، فالمقاومة الأكبر تأخذ الجهد الأكبر. نصيب كل مقاومة من جهد المصدر هو نسبتها من المقاومة الكلية، وهذا ما يعرضه الشريط الملون بجانب الدائرة.', 'Series resistors carry one current, so the largest resistance takes the largest voltage. Each resistor gets a share of the source voltage equal to its share of the total resistance. The coloured bar beside the circuit shows these shares.')));
        const $ = q => b.querySelector(q), f = $('[data-f]');
        const upd = () => {
            const R = DV[key], s = DV[sk], [m, u] = kOhm(R), n = R.length, r = R.map(x => num6(x / m)), N = R.map((_, k) => k);
            $('[data-bench]').innerHTML = cur ? cdSVG() : vdSVG();
            mark(b, id => PRE[id][0] === s && String(PRE[id][1]) === String(R));
            if (cur) {
                const RT = par(R), rt = sig(RT / m), i = R.map(x => s * RT / x);
                $('[data-st]').innerHTML = steps([
                    [T('المقاومات على التوازي، فالمقاومة الكلية:', 'The resistors are in parallel, so the total resistance is:'), n === 2 ? `R<sub>T</sub> = R<sub>1</sub> × R<sub>2</sub> / (R<sub>1</sub> + R<sub>2</sub>) = ${r[0]} × ${r[1]} / ${num6((R[0] + R[1]) / m)} = <b>${rt} ${u}</b>` : [`1/R<sub>T</sub> = ${r.map(x => '1/' + x).join(' + ')} = ${sig(m / RT)}`, `R<sub>T</sub> = <b>${rt} ${u}</b>`]],
                    n === 2 ? [T('قانون مقسم التيار لمقاومتين: المقاومة الأخرى في البسط:', 'Current divider rule for two resistors: the other resistor goes on top:'), [`I<sub>1</sub> = I<sub>T</sub> × R<sub>2</sub> / (R<sub>1</sub> + R<sub>2</sub>) = ${num6(s)} × ${r[1]} / ${num6((R[0] + R[1]) / m)} = <b>${fmt(i[0], 'A')}</b>`, `I<sub>2</sub> = I<sub>T</sub> × R<sub>1</sub> / (R<sub>1</sub> + R<sub>2</sub>) = ${num6(s)} × ${r[0]} / ${num6((R[0] + R[1]) / m)} = <b>${fmt(i[1], 'A')}</b>`]]
                        : [T('قانون مقسم التيار:', 'Current divider rule:') + ' ' + ltr('I<sub>x</sub> = I<sub>T</sub> × R<sub>T</sub> / R<sub>x</sub>'), N.map(k => `I<sub>${k + 1}</sub> = ${num6(s)} × ${rt} / ${r[k]} = <b>${fmt(i[k], 'A')}</b>`)],
                    [T('الجهد واحد على كل الفروع:', 'Every branch has the same voltage:'), `V = I<sub>T</sub> × R<sub>T</sub> = <b>${fmt(s * RT, 'V')}</b>`],
                    [T('التحقق بقانون كيرشوف للتيار: مجموع تيارات الفروع يساوي التيار الكلي:', 'Check with Kirchhoff’s current law: the branch currents add up to the total:'), `${i.map(x => sig(x)).join(' + ')} = <b>${fmt(s, 'A')}</b> ${okBadge()}`]]);
            } else {
                const RT = R.reduce((a, x) => a + x, 0), rt = num6(RT / m), v = R.map(x => s * x / RT);
                $('[data-st]').innerHTML = steps([
                    [T('المقاومات على التوالي، فالمقاومة الكلية مجموعها:', 'The resistors are in series, so the total resistance is their sum:'), `R<sub>T</sub> = ${r.join(' + ')} = <b>${rt} ${u}</b>`],
                    [T('قانون مقسم الجهد:', 'Voltage divider rule:') + ' ' + ltr('V<sub>x</sub> = E × R<sub>x</sub> / R<sub>T</sub>'), N.map(k => `V<sub>${k + 1}</sub> = ${num6(s)} × ${r[k]} / ${rt} = <b>${fmt(v[k], 'V')}</b>`)],
                    [T('التيار واحد في كل المقاومات:', 'The same current flows through all of them:'), `I = E / R<sub>T</sub> = <b>${fmt(s / RT, 'A')}</b>`],
                    [T('التحقق بقانون كيرشوف للجهد: مجموع الجهود يساوي جهد المصدر:', 'Check with Kirchhoff’s voltage law: the voltages add up to the source:'), `${v.map(x => sig(x)).join(' + ')} = <b>${fmt(s, 'V')}</b> ${okBadge()}`]]);
            }
            startFlow();
        };
        const fields = () => {
            const n = DV[key].length;
            f.innerHTML = `<div class="lt-fs">${field('s', cur ? T('التيار الكلي', 'Total current') : T('جهد المصدر', 'Source voltage'), DV[sk], su)}${DV[key].map((r, k) => field('r' + k, 'R' + (k + 1), r, 'Ω')).join('')}</div><div class="btns"><button class="btn sm ghost" data-more="1"${n > 3 ? ' disabled' : ''}>${I('plus')} ${T('مقاومة', 'Resistor')}</button><button class="btn sm ghost" data-more="-1"${n < 3 ? ' disabled' : ''}>${T('احذف الأخيرة', 'Remove last')}</button></div>`;
        };
        bindFields(f, (k, v) => { if (k === 's') DV[sk] = v; else DV[key][+k[1]] = v; upd(); }, pos);
        f.addEventListener('click', e => { const x = e.target.closest('[data-more]'); if (!x || x.disabled) return; if (+x.getAttribute('data-more') > 0) DV[key].push(DV[key][DV[key].length - 1]); else DV[key].pop(); fields(); upd(); });
        bindPre(b, id => { DV[sk] = PRE[id][0]; DV[key] = PRE[id][1].slice(); fields(); upd(); });
        quizBox($('[data-quiz]'), cur ? DV.qc : DV.q, () => divQuiz(cur));
        fields(); upd();
    }
    function divQuiz(cur) {
        const n = pick([2, 2, 3]), R = Array.from({ length: n }, () => pick([1, 2, 3, 4, 5, 6, 8, 10, 12])), s = cur ? pick([2, 3, 4, 6, 9, 10, 12]) : pick([6, 9, 10, 12, 18, 20, 24, 30]), x = K.rnd(n), sum = R.reduce((a, b) => a + b, 0), RT = par(R), u = cur ? 'A' : 'V';
        const val = r => (cur ? s * RT / r : s * r / sum), f = v => fmt(v, u), name = ltr(sub('R', x + 1)), L = R.map((r, k) => ltr(`${sub('R', k + 1)} = ${r} Ω`)).join(K.EN ? ', ' : '، ');
        const h = cur ? T(`تيار كلي ${ltr(s + ' A')} يدخل إلى مقاومات على التوازي: ${L}. كم التيار في ${name}؟`, `A total current of ${ltr(s + ' A')} enters these parallel resistors: ${L}. What is the current in ${name}?`) : T(`مصدر جهده ${ltr(s + ' V')} على مقاومات متوالية: ${L}. كم الجهد على ${name}؟`, `A ${ltr(s + ' V')} source feeds these series resistors: ${L}. What is the voltage across ${name}?`);
        const why = cur ? eq(`R<sub>T</sub> = ${sig(RT)} Ω`) + eq(`I<sub>${x + 1}</sub> = I<sub>T</sub> × R<sub>T</sub> / R<sub>${x + 1}</sub> = ${s} × ${sig(RT)} / ${R[x]} = ${f(val(R[x]))}`) : eq(`V<sub>${x + 1}</sub> = E × R<sub>${x + 1}</sub> / R<sub>T</sub> = ${s} × ${R[x]} / ${sum} = ${f(val(R[x]))}`);
        const v = val(R[x]);
        return Object.assign({ h: `<p class="q">${h}</p>`, why }, mix(f(v), [f(s - v), f(cur ? s * R[x] / sum : s / R[x]), f(s / n), f(v * 2), f(v / 2), f(v * 1.5), f(v * 3)]));
    }

    // ===================================================================== التراكب
    const SU = { st: 1, vv: { e1: 28, e2: 7, r1: 4, r2: 2, r3: 1 }, vi: { e: 6, i: 3, r1: 8, r2: 4 } };
    S.su = 'vv';
    // التيارات: I1 داخل للعقدة من اليسار، I3 داخل إلها من اليمين (أو من مصدر التيار)، I2 نازل. k: المصدر الشغّال وحده، أو 0 للاثنين
    const suVV = (k, p) => { const a = k === 2 ? 0 : p.e1, c = k === 1 ? 0 : p.e2, v = (a / p.r1 + c / p.r3) / (1 / p.r1 + 1 / p.r2 + 1 / p.r3); return { v, i1: (a - v) / p.r1, i2: v / p.r2, i3: (c - v) / p.r3 }; };
    const suVI = (k, p) => { const a = k === 2 ? 0 : p.e, c = k === 1 ? 0 : p.i, v = (a / p.r1 + c) / (1 / p.r1 + 1 / p.r2); return { v, i1: (a - v) / p.r1, i2: v / p.r2, i3: c }; };
    function supSVG(vi) {
        const p = vi ? SU.vi : SU.vv, k = SU.st, q = (vi ? suVI : suVV)(k, p), X1 = 34, XM = 170, X3 = 306, Y1 = 60, Y2 = 194, YB = 127, off1 = k === 2, off2 = k === 1;
        const side = (x, off, gap) => (off ? [[XM, Y2], [x, Y2], [x, Y1], [XM, Y1]] : [[XM, Y2], [x, Y2], [x, YB + gap], null, [x, YB - gap], [x, Y1], [XM, Y1]]);
        const L = side(X1, off1, 6), Rr = vi && off2 ? [[XM, Y2], [X3, Y2], [X3, YB + 17], null, [X3, YB - 17], [X3, Y1], [XM, Y1]] : side(X3, off2, vi ? 15 : 6), M = [[XM, Y1], [XM, Y2]], n = k ? String(k) : '';
        let g = svgOpen(340, 222, T('دائرة التراكب', 'Superposition circuit')) + W(poly(L)) + W(poly(Rr)) + W(poly(M)) + flowP('s1', L, q.i1) + flowP('s2', M, q.i2) + (vi && off2 ? '' : flowP('s3', Rr, q.i3)) + dot(XM, Y1) + dot(XM, Y2);
        const short = (x, e) => `<path class="lt-off" d="M${x} ${YB - 26}V${YB + 26}"/>` + txt(e ? x - 11 : x + 11, YB - 3, T('قصر', 'short'), 'lt-ofl', e ? 'end' : 'start') + txt(e ? x - 11 : x + 11, YB + 13, '0 V', 'lt-ofl', e ? 'end' : 'start');
        g += off1 ? short(X1) : battery(X1, YB) + txt(X1 + 24, YB - 5, vi ? 'E' : 'E1', 'lb', 'start') + txt(X1 + 24, YB + 13, fmtS(vi ? p.e : p.e1, 'V'), 'lb big', 'start');
        if (vi) g += off2 ? `<circle class="lt-ofd" cx="${X3}" cy="${YB - 17}" r="4"/><circle class="lt-ofd" cx="${X3}" cy="${YB + 17}" r="4"/>` + txt(X3 - 12, YB - 3, T('مفتوحة', 'open'), 'lt-ofl', 'end') + txt(X3 - 12, YB + 13, '0 A', 'lt-ofl', 'end') : curSrc(X3, YB, true) + txt(X3 - 22, YB - 5, 'I', 'lb', 'end') + txt(X3 - 22, YB + 13, fmtS(p.i, 'A'), 'lb big', 'end');
        else g += off2 ? short(X3, true) : battery(X3, YB, true) + txt(X3 - 24, YB - 5, 'E2', 'lb', 'end') + txt(X3 - 24, YB + 13, fmtS(p.e2, 'V'), 'lb big', 'end');
        const hot = (i, r) => i * i * r > 0.25;
        g += resistor(112, Y1, p.r1, 0, { len: 44, hot: hot(q.i1, p.r1) }) + txt(112, Y1 + 26, 'R1', 'lb') + txt(112, Y1 + 40, fmt(p.r1, 'Ω'), 'lb sm') + resistor(XM, 116, p.r2, 90, { len: 44, hot: hot(q.i2, p.r2) }) + txt(XM + 14, 113, 'R2', 'lb', 'start') + txt(XM + 14, 127, fmt(p.r2, 'Ω'), 'lb sm', 'start');
        if (!vi) g += resistor(228, Y1, p.r3, 0, { len: 44, hot: hot(q.i3, p.r3) }) + txt(228, Y1 + 26, 'R3', 'lb') + txt(228, Y1 + 40, fmt(p.r3, 'Ω'), 'lb sm');
        // السهم بالاتجاه المفروض، وبحالة المصدر الواحد بالاتجاه الحقيقي (مثل المحاضرة)
        const cur = (name, i, x, y, deg, tx, ty, a) => { const rev = k && i < 0; return Math.abs(i) < 1e-12 ? '' : arrowAt(x, y, rev ? deg + 180 : deg, 2) + txt(tx, ty, `${name}${n} = ${k ? fmt(Math.abs(i), 'A') : fmtS(i, 'A')}`, 'rd', a); };
        g += cur('I1', q.i1, 66, Y1, -90, 92, Y1 - 17, 'middle') + cur('I2', q.i2, XM, 164, 0, XM + 14, 169, 'start') + (vi && off2 ? '' : cur(vi ? 'I' : 'I3', q.i3, 274, Y1, 90, 248, Y1 - 17, 'middle').replace(vi ? `I${n} =` : '\u0000', 'I ='));
        if (vi) g += txt(XM - 14, 121, `v${n} = ${fmtS(q.v, 'V')}`, 'rd', 'end');
        return g + '</svg>';
    }
    function supTab(b, vi) {
        const p = vi ? SU.vi : SU.vv, nm = vi ? 'E' : 'E1';
        b.innerHTML = card('', segBtns('mini', [[1, T(nm + ' وحده', nm + ' alone')], [2, vi ? T('I وحده', 'I alone') : T('E2 وحده', 'E2 alone')], [0, T('الاثنان معًا', 'Both')]], SU.st) + '<div data-bench></div>', { cls: 'lab-bench' }) +
            card('', preChips([['a', T('مثال المحاضرة الثالثة', 'Lecture 3 example')]]) + '<div data-f></div>', { cls: 'lab-ctl' }) + card(SOLVE(), '<div data-st></div>', { side: 1, cls: 'lab-res' }) +
            idea(T('في الدائرة الخطية أثر المصادر مجتمعة يساوي مجموع أثر كل مصدر وحده. عند حساب أثر مصدر نطفئ الباقي: مصدر الجهد المطفأ يصبح دائرة قصر (0 V)، ومصدر التيار المطفأ يصبح دائرة مفتوحة (0 A). ثم نجمع النتائج مع مراعاة الاتجاه. ولا يصح جمع القدرات بهذه الطريقة، لأن القدرة تتناسب مع مربع التيار.', 'In a linear circuit the effect of all sources together equals the sum of the effects of each source alone. To find the effect of one source, turn the others off: a voltage source that is off becomes a short circuit (0 V) and a current source that is off becomes an open circuit (0 A). Then add the results, minding the directions. Powers cannot be added this way, because power depends on the square of the current.'), T('نظرية التراكب', 'Superposition theorem'));
        const $ = q => b.querySelector(q), f = $('[data-f]'), A = x => sig(x), par2 = (x, y) => x * y / (x + y), EX = vi ? { e: 6, i: 3, r1: 8, r2: 4 } : { e1: 28, e2: 7, r1: 4, r2: 2, r3: 1 };
        const upd = () => {
            mark(b, () => Object.keys(EX).every(k => EX[k] === p[k]));
            $('[data-bench]').innerHTML = supSVG(vi);
            const a = (vi ? suVI : suVV)(1, p), c = (vi ? suVI : suVV)(2, p), t = (vi ? suVI : suVV)(0, p), k = SU.st;
            let L;
            if (vi) {
                const s1 = [[T('أثر مصدر الجهد وحده: مصدر التيار يصبح دائرة مفتوحة، فتبقى المقاومتان على التوالي:', 'Voltage source alone: the current source becomes an open circuit, so the two resistors are in series:'), `i<sub>1</sub> = E / (R<sub>1</sub> + R<sub>2</sub>) = ${num6(p.e)} / (${num6(p.r1)} + ${num6(p.r2)}) = <b>${fmtS(a.i2, 'A')}</b>`], [T('جهد المقاومة الثانية من هذا المصدر:', 'Voltage across R2 from this source:'), `v<sub>1</sub> = i<sub>1</sub> × R<sub>2</sub> = ${A(a.i2)} × ${num6(p.r2)} = <b>${fmtS(a.v, 'V')}</b>`]];
                const s2 = [[T('أثر مصدر التيار وحده: مصدر الجهد يصبح دائرة قصر، فيتوزع التيار بين المقاومتين (مقسم التيار):', 'Current source alone: the voltage source becomes a short circuit, so the current splits between the two resistors (current divider):'), `i<sub>2</sub> = I × R<sub>1</sub> / (R<sub>1</sub> + R<sub>2</sub>) = ${num6(p.i)} × ${num6(p.r1)} / ${num6(p.r1 + p.r2)} = <b>${fmtS(c.i2, 'A')}</b>`], [T('جهد المقاومة الثانية من هذا المصدر:', 'Voltage across R2 from this source:'), `v<sub>2</sub> = i<sub>2</sub> × R<sub>2</sub> = ${A(c.i2)} × ${num6(p.r2)} = <b>${fmtS(c.v, 'V')}</b>`]];
                const s0 = [[T('نجمع الأثرين:', 'Add the two effects:'), [`v = v<sub>1</sub> + v<sub>2</sub> = ${tm(a.v, t.v, 1)} + ${tm(c.v, t.v)} = <b>${fmtS(t.v, 'V')}</b>`, `i = i<sub>1</sub> + i<sub>2</sub> = ${tm(a.i2, t.i2, 1)} + ${tm(c.i2, t.i2)} = <b>${fmtS(t.i2, 'A')}</b>`]], [T('التحقق: التيار الداخل إلى العقدة يساوي الخارج منها:', 'Check: the current into the node equals the current out of it:'), `(E − v) / R<sub>1</sub> + I = ${tm(t.i1, t.i2, 1)} + ${tm(p.i, t.i2)} = <b>${fmtS(t.i2, 'A')}</b> ${okBadge()}`]];
                L = k === 1 ? s1 : k === 2 ? s2 : s1.concat(s2, s0);
            } else {
                const r23 = par2(p.r2, p.r3), q1 = p.r1 + r23, r12 = par2(p.r1, p.r2), q2 = p.r3 + r12, m = num6;
                const s1 = [[T('المصدر الأول وحده، والثاني دائرة قصر، فالمقاومتان R2 و R3 على التوازي:', 'First source alone and the second one shorted, so R2 and R3 are in parallel:'), [`R<sub>23</sub> = ${m(p.r2)} × ${m(p.r3)} / (${m(p.r2)} + ${m(p.r3)}) = <b>${fmt(r23, 'Ω')}</b>`, `R<sub>eq</sub> = R<sub>1</sub> + R<sub>23</sub> = <b>${fmt(q1, 'Ω')}</b>`]],
                    [T('تيار المصدر، ثم مقسم التيار:', 'Source current, then the current divider:'), [`I<sub>11</sub> = E<sub>1</sub> / R<sub>eq</sub> = ${m(p.e1)} / ${A(q1)} = <b>${fmtS(a.i1, 'A')}</b>`, `I<sub>21</sub> = ${A(a.i1)} × ${m(p.r3)} / ${m(p.r2 + p.r3)} = <b>${fmtS(a.i2, 'A')}</b>`, `I<sub>31</sub> = ${A(a.i1)} × ${m(p.r2)} / ${m(p.r2 + p.r3)} = <b>${fmtS(-a.i3, 'A')}</b>`], T('التيار I31 خارج من العقدة نحو المصدر الثاني.', 'I31 leaves the node towards the second source.')]];
                const s2 = [[T('المصدر الثاني وحده، والأول دائرة قصر، فالمقاومتان R1 و R2 على التوازي:', 'Second source alone and the first one shorted, so R1 and R2 are in parallel:'), [`R<sub>12</sub> = ${m(p.r1)} × ${m(p.r2)} / (${m(p.r1)} + ${m(p.r2)}) = <b>${fmt(r12, 'Ω')}</b>`, `R<sub>eq</sub> = R<sub>3</sub> + R<sub>12</sub> = <b>${fmt(q2, 'Ω')}</b>`]],
                    [T('تيار المصدر، ثم مقسم التيار:', 'Source current, then the current divider:'), [`I<sub>32</sub> = E<sub>2</sub> / R<sub>eq</sub> = ${m(p.e2)} / ${A(q2)} = <b>${fmtS(c.i3, 'A')}</b>`, `I<sub>22</sub> = ${A(c.i3)} × ${m(p.r1)} / ${m(p.r1 + p.r2)} = <b>${fmtS(c.i2, 'A')}</b>`, `I<sub>12</sub> = ${A(c.i3)} × ${m(p.r2)} / ${m(p.r1 + p.r2)} = <b>${fmtS(-c.i1, 'A')}</b>`], T('التيار I12 خارج من العقدة نحو المصدر الأول.', 'I12 leaves the node towards the first source.')]];
                const s0 = [[T('نجمع الأثرين: ما يتفق مع الاتجاه المفروض موجب، وما يعاكسه سالب:', 'Add the two effects: positive along the assumed direction, negative against it:'), [`I<sub>1</sub> = I<sub>11</sub> − I<sub>12</sub> = ${tm(a.i1, t.i1, 1)} − ${tm(-c.i1, t.i1)} = <b>${fmtS(t.i1, 'A')}</b>`, `I<sub>2</sub> = I<sub>21</sub> + I<sub>22</sub> = ${tm(a.i2, t.i2, 1)} + ${tm(c.i2, t.i2)} = <b>${fmtS(t.i2, 'A')}</b>`, `I<sub>3</sub> = I<sub>32</sub> − I<sub>31</sub> = ${tm(c.i3, t.i3, 1)} − ${tm(-a.i3, t.i3)} = <b>${fmtS(t.i3, 'A')}</b>`], [t.i1, t.i2, t.i3].some(x => x < -1e-9) ? T('الإشارة السالبة تعني أن اتجاه التيار الحقيقي عكس السهم المرسوم.', 'A negative sign means the real current flows against the drawn arrow.') : ''],
                    [T('التحقق بقانون كيرشوف للتيار:', 'Check with Kirchhoff’s current law:'), `I<sub>1</sub> + I<sub>3</sub> = I<sub>2</sub>: ${tm(t.i1, t.i2, 1)} + ${tm(t.i3, t.i2)} = <b>${fmtS(t.i2, 'A')}</b> ${okBadge()}`]];
                L = k === 1 ? s1 : k === 2 ? s2 : s1.concat(s2, s0);
            }
            $('[data-st]').innerHTML = steps(L);
            startFlow();
        };
        const fields = () => { f.innerHTML = `<div class="lt-fs">${vi ? field('e', 'E', p.e, 'V') + field('i', T('مصدر التيار I', 'Current source I'), p.i, 'A') + field('r1', 'R1', p.r1, 'Ω') + field('r2', 'R2', p.r2, 'Ω') : field('e1', 'E1', p.e1, 'V') + field('e2', 'E2', p.e2, 'V') + ['r1', 'r2', 'r3'].map(k => field(k, k.toUpperCase(), p[k], 'Ω')).join('')}</div>`; };
        bindFields(f, (k, v) => { p[k] = v; upd(); }, (k, v) => k[0] !== 'r' || v > 0);
        bindPre(b, () => { Object.assign(p, EX); fields(); upd(); });
        bindSeg($('.seg'), v => { SU.st = +v; upd(); });
        fields(); upd();
    }

    // ===================================================================== تحويل المصادر
    const SR = { from: 'v', e: 48, rs: 10, rl: 40, q: {} }, PR = { b: [], ld: 0, rl: 20 };
    S.sr = 'cv';
    const PEX = { a: { b: [['I', 3, 6, 1], ['I', 2, 3, 0], ['I', 6, 6, 0]], ld: 0 }, b: { b: [['I', 0.2, 400, 1], ['E', 5, 100, 1]], ld: 1, rl: 20 } };
    const pexSet = id => { const x = PEX[id]; PR.b = x.b.map(([t, v, r, up]) => ({ t, v, r, up })); PR.ld = x.ld; if (x.rl) PR.rl = x.rl; };
    pexSet('a');
    // دائرة المصدر العملي ويّه الحمل: v مصدر جهد ومقاومته على التوالي، i مصدر تيار ومقاومته على التوازي
    function srcSVG(kind, E, Rs, RL, id) {
        const Is = E / Rs, i = E / (Rs + RL), y0 = 26, y1 = 116, yc = 71, v = kind === 'v', XL = 268, up = E >= 0;
        let g = svgOpen(340, 134, v ? T('مصدر جهد مع مقاومته على التوالي', 'Voltage source with its series resistance') : T('مصدر تيار مع مقاومته على التوازي', 'Current source with its parallel resistance'));
        const loop = v ? [[44, yc - 6], [44, y0], [XL, y0], [XL, y1], [44, y1], [44, yc + 6]] : [[44, yc - 15], [44, y0], [XL, y0], [XL, y1], [44, y1], [44, yc + 15]];
        g += W(poly(loop)) + (v ? '' : W(`M150 ${y0}V${y1}`) + dot(150, y0) + dot(150, y1)) + flowP(id, loop, i) + (v ? '' : flowP(id + 'r', [[44, yc - 15], [44, y0], [150, y0], [150, y1], [44, y1], [44, yc + 15]], Is - i));
        g += v ? (up ? battery(44, yc) : `<g transform="rotate(180 44 ${yc})">${battery(44, yc, true)}</g>`) + txt(68, yc - 4, 'E', 'lb', 'start') + txt(68, yc + 13, fmt(Math.abs(E), 'V'), 'lb big', 'start') + resistor(150, y0, Rs, 0, { len: 46 }) + txt(150, y0 + 25, 'Rs', 'lb') + txt(150, y0 + 39, fmt(Rs, 'Ω'), 'lb sm')
            : curSrc(44, yc, up) + txt(66, yc - 4, 'I', 'lb', 'start') + txt(66, yc + 13, fmt(Math.abs(Is), 'A'), 'lb big', 'start') + resistor(150, yc, Rs, 90, { len: 46 }) + txt(163, yc - 1, 'Rs', 'lb', 'start') + txt(163, yc + 13, fmt(Rs, 'Ω'), 'lb sm', 'start');
        return g + resistor(XL, yc, RL, 90, { len: 46, hot: i * i * RL > 0.25 }) + txt(XL + 13, yc - 1, 'RL', 'lb', 'start') + txt(XL + 13, yc + 13, fmt(RL, 'Ω'), 'lb sm', 'start') + (i ? arrowAt(222, y0, up ? -90 : 90, 2) + txt(222, y0 - 9, 'IL = ' + fmt(Math.abs(i), 'A'), 'rd') : '') + txt(XL - 14, yc + 5, 'VL = ' + fmt(Math.abs(i * RL), 'V'), 'rd', 'end').replace('class="rd"', 'class="rd" data-vl') + '</svg>';
    }
    function cvTab(b) {
        const PRE = { a: ['v', 48, 10, 40], b: ['i', 900, 3e4, 1e4] };
        b.innerHTML = card('', segBtns('mini', [['v', T('من جهد إلى تيار', 'Voltage to current')], ['i', T('من تيار إلى جهد', 'Current to voltage')]], SR.from) + '<div data-bench></div>', { cls: 'lab-bench' }) +
            card('', preChips([['a', T('مثال 2.12', 'Example 2.12')], ['b', T('مثال 2.13', 'Example 2.13')]]) + '<div data-f></div>', { cls: 'lab-ctl' }) + card(SOLVE(), '<div data-st></div>', { side: 1, cls: 'lab-res' }) + card(T('اختبر نفسك', 'Test yourself'), '<div data-quiz></div>', { pic: 'source' }) +
            idea(T('المصدر العملي له مقاومة داخلية. مصدر جهد مع مقاومة على التوالي يكافئ مصدر تيار مع المقاومة نفسها على التوازي: الحمل لا يميز بينهما، فيأخذ التيار نفسه والجهد نفسه. التكافؤ للحمل فقط، أما القدرة الضائعة داخل Rs فتختلف. ولا يمكن تحويل مصدر مثالي مقاومته الداخلية صفر.', 'A real source has an internal resistance. A voltage source with a series resistance is equivalent to a current source with the same resistance in parallel: the load cannot tell them apart and gets the same current and voltage. The equivalence holds only for the load; the power lost inside Rs is different. An ideal source with zero internal resistance cannot be converted.'));
        const $ = q => b.querySelector(q), f = $('[data-f]');
        const upd = () => {
            const { e, rs, rl } = SR, v = SR.from === 'v', Is = e / rs, i = e / (rs + rl), m = num6;
            const A = srcSVG('v', e, rs, rl, 'cv'), B = srcSVG('i', e, rs, rl, 'ci'), link = `<p class="lt-eqv">${T('يكافئ عند الحمل', 'is equivalent at the load to')}</p>`;
            $('[data-bench]').innerHTML = v ? A + link + B : B + link + A;
            mark(b, id => { const p = PRE[id]; return p[0] === SR.from && Math.abs(p[1] - e) < 1e-9 && p[2] === rs && p[3] === rl; });
            $('[data-st]').innerHTML = steps([
                [T('المقاومة الداخلية تبقى بالقيمة نفسها:', 'The internal resistance keeps the same value:'), `R<sub>s</sub> = <b>${fmt(rs, 'Ω')}</b>`],
                v ? [T('قيمة مصدر التيار المكافئ من قانون أوم:', 'The equivalent current source from Ohm’s law:'), `I = E / R<sub>s</sub> = ${m(e)} / ${m(rs)} = <b>${fmtS(Is, 'A')}</b>`] : [T('قيمة مصدر الجهد المكافئ من قانون أوم:', 'The equivalent voltage source from Ohm’s law:'), `E = I × R<sub>s</sub> = ${m(Is)} × ${m(rs)} = <b>${fmtS(e, 'V')}</b>`],
                [T('تيار الحمل في دائرة مصدر الجهد (على التوالي):', 'Load current in the voltage-source circuit (series):'), `I<sub>L</sub> = E / (R<sub>s</sub> + R<sub>L</sub>) = ${m(e)} / ${m(rs + rl)} = <b>${fmtS(i, 'A')}</b>`],
                [T('تيار الحمل في دائرة مصدر التيار (مقسم التيار):', 'Load current in the current-source circuit (current divider):'), `I<sub>L</sub> = I × R<sub>s</sub> / (R<sub>s</sub> + R<sub>L</sub>) = ${sig(Is)} × ${m(rs)} / ${m(rs + rl)} = <b>${fmtS(i, 'A')}</b> ${okBadge()}`],
                [T('جهد الحمل واحد في الدائرتين:', 'The load voltage is the same in both circuits:'), `V<sub>L</sub> = I<sub>L</sub> × R<sub>L</sub> = <b>${fmtS(i * rl, 'V')}</b>`]]);
            startFlow();
        };
        const fields = () => { f.innerHTML = `<div class="lt-fs">${SR.from === 'v' ? field('e', 'E', SR.e, 'V') : field('i', 'I', SR.e / SR.rs, 'A')}${field('rs', 'Rs', SR.rs, 'Ω')}${field('rl', T('الحمل RL', 'Load RL'), SR.rl, 'Ω')}</div>`; };
        bindFields(f, (k, v) => { if (k === 'i') SR.e = v * SR.rs; else if (k === 'rs' && SR.from === 'i') { SR.e = SR.e / SR.rs * v; SR.rs = v; } else SR[k] = v; upd(); }, (k, v) => (k[0] === 'r' ? v > 0 : v !== 0));
        bindPre(b, id => { [SR.from, SR.e, SR.rs, SR.rl] = PRE[id]; b.querySelectorAll('.seg button').forEach(x => x.classList.toggle('on', x.getAttribute('data-v') === SR.from)); fields(); upd(); });
        bindSeg($('.seg'), v => { SR.from = v; fields(); upd(); });
        quizBox($('[data-quiz]'), SR.q, () => {
            const v = pick([1, 0]), rs = pick([2, 3, 4, 5, 6, 8, 10, 20]), is = pick([0.5, 1, 1.5, 2, 3, 4, 5]), e = is * rs, F = x => fmt(x, v ? 'A' : 'V');
            return Object.assign({ h: `<p class="q">${v ? T(`مصدر جهد ${ltr(num6(e) + ' V')} مع ${ltr(`R<sub>s</sub> = ${rs} Ω`)} على التوالي. كم قيمة مصدر التيار المكافئ؟`, `A ${ltr(num6(e) + ' V')} source has ${ltr(`R<sub>s</sub> = ${rs} Ω`)} in series. What is the equivalent current source?`) : T(`مصدر تيار ${ltr(is + ' A')} مع ${ltr(`R<sub>s</sub> = ${rs} Ω`)} على التوازي. كم قيمة مصدر الجهد المكافئ؟`, `A ${ltr(is + ' A')} current source has ${ltr(`R<sub>s</sub> = ${rs} Ω`)} in parallel. What is the equivalent voltage source?`)}</p>`, why: eq(v ? `I = E / R<sub>s</sub> = ${num6(e)} / ${rs} = ${F(is)}` : `E = I × R<sub>s</sub> = ${is} × ${rs} = ${F(e)}`) },
                mix(F(v ? is : e), v ? [F(e * rs), F(rs / e), F(is * 2), F(is / 2), F(is + 1)] : [F(is / rs), F(rs / is), F(e * 2), F(e / 2), F(e + rs)]));
        });
        fields(); upd();
    }
    // مصادر على التوازي: كل فرع مصدر تيار ومقاومته، أو مصدر جهد ومقاومته على التوالي. up: التيار يصعد للعقدة العليا
    const brI = x => (x.t === 'E' ? x.v / x.r : x.v) * (x.up ? 1 : -1);
    function parSVG() {
        const col = [];
        PR.b.forEach((x, k) => { if (x.t === 'I') col.push(['I', x, k], ['R', x, k]); else col.push(['E', x, k]); });
        if (PR.ld) col.push(['L', { r: PR.rl }, 0]);
        const n = col.length, gap = Math.min(62, 292 / Math.max(n - 1, 1)), x0 = 170 - gap * (n - 1) / 2, y0 = 22, y1 = 146, yc = 84, RT = par(PR.b.map(x => x.r)), It = PR.b.reduce((s, x) => s + brI(x), 0), V = It * (PR.ld ? par([RT, PR.rl]) : RT);
        let g = svgOpen(340, 186, T('مصادر على التوازي', 'Sources in parallel')) + W(`M${f1(x0)} ${y0}H${f1(x0 + gap * (n - 1))}M${f1(x0)} ${y1}H${f1(x0 + gap * (n - 1))}`);
        col.forEach(([t, x, k], c) => {
            const X = +f1(x0 + c * gap), i = t === 'I' ? (x.up ? -x.v : x.v) : t === 'E' ? (V - (x.up ? x.v : -x.v)) / x.r : V / x.r;   // موجب: نازل
            g += (t === 'I' ? W(`M${X} ${y0}V${yc - 15}M${X} ${yc + 15}V${y1}`) : t === 'E' ? W(`M${X} ${y0}V${yc + 24}M${X} ${yc + 36}V${y1}`) : W(`M${X} ${y0}V${y1}`)) + (c && c < n - 1 ? dot(X, y0) + dot(X, y1) : '') + flowP('p' + c, [[X, y0], [X, y1]], i);
            g += t === 'I' ? curSrc(X, yc, x.up) : t === 'E' ? resistor(X, 62, x.r, 90, { len: 38 }) + (x.up ? battery(X, yc + 30) : `<g transform="rotate(180 ${X} ${yc + 30})">${battery(X, yc + 30, true)}</g>`) : resistor(X, yc, x.r, 90, { len: 42, hot: i * i * x.r > 0.25 });
            const a = t === 'I' ? 'I' + (k + 1) : t === 'E' ? `E${k + 1} ${fmt(x.v, 'V')}` : t === 'L' ? 'RL' : 'R' + (k + 1), d = t === 'I' ? fmt(x.v, 'A') : t === 'E' ? `R${k + 1} ${fmt(x.r, 'Ω')}` : fmt(x.r, 'Ω');
            g += txt(X, y1 + 18, a, t === 'E' ? 'lb sm' : 'lb') + txt(X, y1 + 33, d, 'lb sm');
        });
        return g + '</svg>';
    }
    function parTab(b) {
        b.innerHTML = '<div class="card lab-bench" data-bench></div>' + card('', preChips([['a', T('مثال 2.11', 'Example 2.11')], ['b', T('مثال 2.14', 'Example 2.14')]]) + '<div data-f></div>', { cls: 'lab-ctl' }) +
            card(SOLVE(), '<div data-st></div>', { side: 1, cls: 'lab-res' }) + card(T('المصدر المكافئ', 'The equivalent source'), '<div data-eq></div>', { cls: 'lab-bench' }) +
            idea(T('مصادر التيار المتوازية تُختصر إلى مصدر واحد: نجمع التيارات التي بالاتجاه نفسه ونطرح المعاكسة، ونحسب المقاومات على التوازي. وإذا كان أحد الفروع مصدر جهد نحوله أولًا إلى مصدر تيار.', 'Parallel current sources reduce to a single source: add the currents that point the same way, subtract the opposite ones, and combine the resistances in parallel. If a branch holds a voltage source, convert it to a current source first.'));
        const $ = q => b.querySelector(q), f = $('[data-f]');
        const upd = () => {
            const B = PR.b, RT = par(B.map(x => x.r)), It = B.reduce((s, x) => s + brI(x), 0), m = num6, ld = PR.ld, il = ld ? It * RT / (RT + PR.rl) : 0;
            $('[data-bench]').innerHTML = parSVG();
            mark(b, id => { const x = PEX[id]; return x.ld === ld && (!ld || x.rl === PR.rl) && JSON.stringify(x.b) === JSON.stringify(B.map(z => [z.t, z.v, z.r, z.up])); });
            $('[data-eq]').innerHTML = ld && It ? srcSVG('i', It * RT, RT, PR.rl, 'pe') : eq(`I = ${fmt(Math.abs(It), 'A')} ${It ? (It > 0 ? '↑' : '↓') : ''} &nbsp; ∥ &nbsp; R = ${fmt(RT, 'Ω')}`, 'big');
            const cv = B.map((x, k) => (x.t === 'E' ? `I<sub>${k + 1}</sub> = E<sub>${k + 1}</sub> / R<sub>${k + 1}</sub> = ${m(x.v)} / ${m(x.r)} = <b>${fmt(x.v / x.r, 'A')}</b>` : 0)).filter(Boolean), [k, u] = kOhm(B.map(x => x.r));
            $('[data-st]').innerHTML = steps([
                cv.length ? [T('نحول كل مصدر جهد إلى مصدر تيار:', 'Convert each voltage source to a current source:'), cv] : null,
                [T('نجمع التيارات، والصاعد موجب والنازل سالب:', 'Add the currents, up is positive and down is negative:'), `I = ${B.map((x, i) => (x.up ? (i ? '+ ' : '') : '− ') + tm(x.t === 'E' ? x.v / x.r : x.v, It, 1)).join(' ')} = <b>${fmtS(It, 'A')}</b>`, It < 0 ? T('الناتج سالب، فالمصدر المكافئ اتجاهه إلى الأسفل.', 'The result is negative, so the equivalent source points down.') : ''],
                [T('المقاومات كلها على التوازي:', 'All the resistances are in parallel:'), [`1/R = ${B.map(x => '1/' + m(x.r / k)).join(' + ')}`, `R = <b>${sig(RT / k)} ${u}</b>`]],
                ld ? [T('تيار الحمل من مقسم التيار:', 'Load current from the current divider:'), [`I<sub>L</sub> = I × R / (R + R<sub>L</sub>) = ${sig(It)} × ${sig(RT)} / ${sig(RT + PR.rl)} = <b>${fmtS(il, 'A')}</b>`, `V<sub>L</sub> = I<sub>L</sub> × R<sub>L</sub> = <b>${fmtS(il * PR.rl, 'V')}</b>`]] : [T('ويمكن تحويله إلى مصدر جهد:', 'It can also be written as a voltage source:'), `E = I × R = ${sig(It)} × ${sig(RT)} = <b>${fmtS(It * RT, 'V')}</b>`]]);
            startFlow();
        };
        const fields = () => {
            const n = PR.b.length;
            f.innerHTML = PR.b.map((x, k) => `<div class="lt-br"><div class="lt-brh"><b>${T('الفرع', 'Branch')} ${k + 1}</b><select class="lt-u" data-bt="${k}" aria-label="${T('نوع المصدر', 'Source type')}"><option value="I"${x.t === 'I' ? ' selected' : ''}>${T('مصدر تيار', 'Current')}</option><option value="E"${x.t === 'E' ? ' selected' : ''}>${T('مصدر جهد', 'Voltage')}</option></select><button class="btn sm ghost" data-up="${k}">${x.up ? T('للأعلى ↑', 'Up ↑') : T('للأسفل ↓', 'Down ↓')}</button></div><div class="lt-fs">${field('v' + k, x.t === 'E' ? 'E' + (k + 1) : 'I' + (k + 1), x.v, x.t === 'E' ? 'V' : 'A')}${field('r' + k, 'R' + (k + 1), x.r, 'Ω')}</div></div>`).join('') +
                `<div class="btns"><button class="btn sm ghost" data-more="1"${n > 2 ? ' disabled' : ''}>${I('plus')} ${T('فرع', 'Branch')}</button><button class="btn sm ghost" data-more="-1"${n < 3 ? ' disabled' : ''}>${T('احذف الأخير', 'Remove last')}</button></div><h4 class="lab-h">${T('الحمل RL', 'Load RL')}</h4>${segBtns('mini', [[0, T('بلا حمل', 'No load')], [1, T('مع حمل', 'With a load')]], PR.ld)}${PR.ld ? `<div class="lt-fs">${field('rl', 'RL', PR.rl, 'Ω')}</div>` : ''}`;
        };
        bindFields(f, (k, v) => { if (k === 'rl') PR.rl = v; else PR.b[+k[1]][k[0]] = v; upd(); }, pos);
        f.addEventListener('change', e => { const k = e.target.getAttribute('data-bt'); if (k != null) { PR.b[+k].t = e.target.value; fields(); upd(); } });
        f.addEventListener('click', e => {
            const u = e.target.closest('[data-up]'), n = e.target.closest('[data-more]'), l = e.target.closest('.seg [data-v]');
            if (u) { const x = PR.b[+u.getAttribute('data-up')]; x.up = x.up ? 0 : 1; } else if (n) { if (n.disabled) return; if (+n.getAttribute('data-more') > 0) PR.b.push({ t: 'I', v: 1, r: 10, up: 1 }); else PR.b.pop(); } else if (l) PR.ld = +l.getAttribute('data-v'); else return;
            fields(); upd();
        });
        bindPre(b, id => { pexSet(id); fields(); upd(); });
        fields(); upd();
    }

    // ===================================================================== القدرة والطاقة والشحنة ومقاومة السلك
    const PW = { on: ['I', 'R'], V: 20, I: 0.002, R: 1e4, P: 0.04, ep: 100, eh: 2, ed: 1, pr: 0, cu: 'q', ci: 5, ct: 120, cq: 600, m: 'cu', rho: 1.723e-8, l: 75, by: 'd', d: 1.63, a: 100, q: {} };
    S.pw = 'p';
    function pwSolve() {
        const g = PW.on.slice().sort((a, b) => 'VIRP'.indexOf(a) - 'VIRP'.indexOf(b)).join('');
        let { V, I: i, R, P } = PW;
        if (g === 'VI') { R = V / i; P = V * i; } else if (g === 'VR') { i = V / R; P = V * V / R; } else if (g === 'VP') { i = P / V; R = V * V / P; } else if (g === 'IR') { V = i * R; P = i * i * R; } else if (g === 'IP') { V = P / i; R = P / (i * i); } else { V = Math.sqrt(P * R); i = Math.sqrt(P / R); }
        return { g, V, I: i, R, P };
    }
    const PWF = {   // المعطيات ← [المطلوب، القانون، التعويض]
        VI: q => [['R', 'V / I', `${q.v} / ${q.i}`], ['P', 'V × I', `${q.v} × ${q.i}`]], VR: q => [['I', 'V / R', `${q.v} / ${q.r}`], ['P', 'V² / R', `${q.v}² / ${q.r}`]], VP: q => [['I', 'P / V', `${q.p} / ${q.v}`], ['R', 'V² / P', `${q.v}² / ${q.p}`]],
        IR: q => [['V', 'I × R', `${q.i} × ${q.r}`], ['P', 'I² × R', `${q.i}² × ${q.r}`]], IP: q => [['V', 'P / I', `${q.p} / ${q.i}`], ['R', 'P / I²', `${q.p} / ${q.i}²`]], RP: q => [['V', '√(P × R)', `√(${q.p} × ${q.r})`], ['I', '√(P / R)', `√(${q.p} / ${q.r})`]]
    };
    const UN = { V: 'V', I: 'A', R: 'Ω', P: 'W' }, PN = { V: T('الجهد', 'Voltage'), I: T('التيار', 'Current'), R: T('المقاومة', 'Resistance'), P: T('القدرة', 'Power') };
    const RATE = [0.125, 0.25, 0.5, 1, 2, 3, 5, 10, 25, 50, 100];
    function pwTab(b) {
        b.innerHTML = '<div class="card lab-bench" data-bench></div>' + card(T('اختر المعلومَين', 'Pick the two you know'), `<div class="lt-pk" data-pk></div><div data-f></div>${preChips([['a', T('مثال المحاضرة: 2 mA في 10 kΩ', 'Lecture example: 2 mA in 10 kΩ')]])}`, { cls: 'lab-ctl' }) +
            card(SOLVE(), '<div data-st></div>', { side: 1, cls: 'lab-res' }) + card(T('اختبر نفسك', 'Test yourself'), '<div data-quiz></div>', { pic: 'power' }) +
            idea(T('القدرة هي معدل تحويل الطاقة في كل ثانية، ووحدتها الواط. في المقاومة تتحول كلها إلى حرارة، لذلك لكل مقاومة حقيقية قدرة مقننة لا يجوز تجاوزها. ومعرفة أي اثنين من الجهد والتيار والمقاومة والقدرة تكفي لحساب الباقي.', 'Power is how much energy is converted each second, measured in watts. In a resistor all of it turns into heat, so every real resistor has a power rating it must not exceed. Knowing any two of voltage, current, resistance and power is enough to find the rest.'));
        const $ = q => b.querySelector(q), f = $('[data-f]');
        const upd = () => {
            const q = pwSolve(), o = { v: num6(q.V), i: num6(q.I), r: num6(q.R), p: num6(q.P) }, F = PWF[q.g](o), x = 'VIRP'.split('').filter(k => !q.g.includes(k)), p = 'M44 64V26H270V122H44V76';
            const rate = RATE.find(w => w >= 2 * q.P);
            mark(b, () => q.g === 'IR' && q.I === 0.002 && q.R === 1e4);
            $('[data-bench]').innerHTML = svgOpen(340, 148, T('مصدر ومقاومة وأميتر', 'Source, resistor and ammeter')) + W(p) + flow('pw', p, q.I) + battery(44, 70) + txt(68, 66, 'V', 'lb', 'start') + txt(68, 83, fmt(q.V, 'V'), 'lb big', 'start') + meter(160, 26, 'A') + txt(160, 58, 'I = ' + fmt(q.I, 'A'), 'rd') +
                (q.P > 0.25 ? `<ellipse class="lt-heat" cx="270" cy="74" rx="${f1(clamp(16 + 7 * Math.log10(q.P / 0.25), 16, 40))}" ry="${f1(clamp(34 + 5 * Math.log10(q.P / 0.25), 34, 52))}"/>` : '') + resistor(270, 74, q.R, 90, { len: 52, hot: q.P > 0.25 }) + txt(256, 72, 'R', 'lb', 'end') + txt(256, 86, fmt(q.R, 'Ω'), 'lb sm', 'end') + txt(286, 72, 'P', 'lb', 'start') + txt(286, 87, fmt(q.P, 'W'), 'rd', 'start') + '</svg>' +
                reads('VIRP'.split('').map(k => [fmt(q[k], UN[k]), PN[k]]));
            $('[data-st]').innerHTML = steps(F.map(([k, law, val]) => [T(`${PN[k]} من المعلومين:`, `${PN[k]} from the two known values:`), `${k} = ${law} = ${val} = <b>${fmt(q[k], UN[k])}</b>`]).concat([
                [T('التحقق:', 'Check:'), `V × I = ${sig(q.V)} × ${sig(q.I)} = <b>${fmt(q.V * q.I, 'W')}</b> ${okBadge()}`],
                [T('أي مقاومة تختار من السوق؟ اجعل قدرتها المقننة ضعف المحسوبة على الأقل:', 'Which resistor should you buy? Take a power rating at least twice the calculated value:'), rate ? `2 × ${fmt(q.P, 'W')} → <b>${num6(rate)} W</b>` : `2 × ${fmt(q.P, 'W')} &gt; 100 W`]]));
            if (x.length) startFlow();
        };
        const fields = () => {
            $('[data-pk]').innerHTML = 'VIRP'.split('').map(k => `<button data-kn="${k}" aria-pressed="${PW.on.includes(k)}"${PW.on.includes(k) ? ' class="on"' : ''}><b class="ltr">${k}</b><span>${PN[k]}</span></button>`).join('');
            f.innerHTML = `<div class="lt-fs">${'VIRP'.split('').filter(k => PW.on.includes(k)).map(k => field(k, PN[k], PW[k], UN[k])).join('')}</div>`;
        };
        bindFields(f, (k, v) => { PW[k] = v; upd(); }, pos);
        $('[data-pk]').addEventListener('click', e => { const x = e.target.closest('[data-kn]'), k = x && x.getAttribute('data-kn'); if (!k || PW.on.includes(k)) return; const q = pwSolve(); 'VIRP'.split('').forEach(z => { PW[z] = +q[z].toPrecision(6); }); PW.on = [PW.on[1], k]; fields(); upd(); });
        bindPre(b, () => { PW.on = ['I', 'R']; PW.I = 0.002; PW.R = 1e4; fields(); upd(); });
        quizBox($('[data-quiz]'), PW.q, () => {
            const i = pick([0.5, 1, 2, 3, 4, 5]), R = pick([2, 4, 5, 6, 8, 10, 12, 20]), g = pick(['VI', 'VR', 'IR', 'IP', 'VP']), q = { V: i * R, I: i, R, P: i * i * R }, need = pick('VIRP'.split('').filter(k => !g.includes(k))), Fm = k => fmt(q[k], UN[k]);
            const why = PWF[g]({ v: num6(q.V), i: num6(q.I), r: num6(q.R), p: num6(q.P) }).find(x => x[0] === need), v = q[need], u = UN[need];
            return Object.assign({ h: `<p class="q">${T(`إذا كان ${g.split('').map(k => ltr(`${k} = ${Fm(k)}`)).join(' و ')}، فكم ${PN[need]}؟`, `If ${g.split('').map(k => ltr(`${k} = ${Fm(k)}`)).join(' and ')}, what is the ${PN[need].toLowerCase()}?`)}</p>`, why: eq(`${need} = ${why[1]} = ${why[2]} = ${Fm(need)}`) }, mix(fmt(v, u), [v * 2, v / 2, v * q.I || v + 1, v + R, v * 4, v / 4, v + 1].map(x => fmt(x, u))));
        });
        fields(); upd();
    }
    const APPL = [['l', T('مصباح LED', 'LED lamp'), 10], ['f', T('مروحة', 'Fan'), 70], ['c', T('حاسبة محمولة', 'Laptop'), 65], ['t', T('تلفاز', 'TV'), 100], ['i', T('مكواة', 'Iron'), 1000], ['a', T('مكيف 1 طن', '1-ton AC'), 1200], ['h', T('سخان ماء', 'Water heater'), 2000]];
    function enTab(b) {
        b.innerHTML = '<div class="card lab-bench" data-bench></div>' + card('', `<h4 class="lab-h">${T('أجهزة شائعة (قدرات تقريبية)', 'Common devices (approximate power)')}</h4>${preChips(APPL.map(([id, t, w]) => [id, `${t} ${ltr(w + ' W')}`]).concat([['x', T('مثال المحاضرة', 'Lecture example')]]))}<div data-f></div>`, { cls: 'lab-ctl' }) + card(SOLVE(), '<div data-st></div>', { side: 1, cls: 'lab-res' }) +
            idea(T('الطاقة هي القدرة مضروبة في الزمن. وحدتها في المعادلات الجول (واط × ثانية)، أما عداد الكهرباء فيحسبها بالكيلوواط ساعة، وهي تساوي 3.6 مليون جول.', 'Energy is power multiplied by time. In equations its unit is the joule (watt × second), while the electricity meter counts kilowatt-hours. One kilowatt-hour equals 3.6 million joules.'));
        const $ = q => b.querySelector(q), f = $('[data-f]');
        const upd = () => {
            const h = PW.eh * PW.ed, wh = PW.ep * h, kwh = wh / 1000, m = num6, frac1 = clamp(PW.eh / 24, 0, 1), a = 2 * Math.PI * frac1, big = frac1 > 0.5 ? 1 : 0;
            mark(b, id => (id === 'x' ? PW.ep === 100 && h === 2 : APPL.find(x => x[0] === id)[2] === PW.ep && h !== 2));
            $('[data-bench]').innerHTML = `<div class="lt-en"><svg class="lsv" viewBox="0 0 120 120" role="img" aria-label="${T('ساعات التشغيل في اليوم', 'Hours used per day')}"><circle class="lt-ck" cx="60" cy="60" r="50"/>${frac1 >= 0.9999 ? '<circle class="lt-ckf" cx="60" cy="60" r="50"/>' : `<path class="lt-ckf" d="M60 60V10A50 50 0 ${big} 1 ${f1(60 + 50 * Math.sin(a))} ${f1(60 - 50 * Math.cos(a))}Z"/>`}${txt(60, 81, sig(PW.eh), 'lb big')}${txt(60, 95, T('ساعة / يوم', 'h / day'), 'lb sm')}</svg><div><b class="ltr">${sig(kwh, 4)} kWh</b><span>${T('الطاقة المستهلكة', 'Energy used')}</span>${PW.pr ? `<b class="ltr">${Math.round(kwh * PW.pr).toLocaleString('en-US')}</b><span>${T('الكلفة بالدينار', 'Cost in dinars')}</span>` : ''}</div></div>`;
            $('[data-st]').innerHTML = steps([
                PW.ed !== 1 ? [T('مجموع ساعات التشغيل:', 'Total running time:'), `t = ${m(PW.eh)} × ${m(PW.ed)} = <b>${sig(h, 4)} h</b>`] : null,
                [T('الطاقة = القدرة × الزمن:', 'Energy = power × time:'), `W = P × t = ${m(PW.ep)} W × ${sig(h, 4)} h = <b>${sig(wh, 4)} Wh</b>`],
                [T('بالكيلوواط ساعة (وحدة العداد):', 'In kilowatt-hours (the unit on the meter):'), `${sig(wh, 4)} / 1000 = <b>${sig(kwh, 4)} kWh</b>`],
                [T('بالجول، والساعة 3600 ثانية:', 'In joules, with 3600 seconds in an hour:'), `W = ${m(PW.ep)} × ${sig(h * 3600, 4)} = <b>${fmt(wh * 3600, 'J')}</b>`],
                PW.pr ? [T('الكلفة:', 'Cost:'), `${sig(kwh, 4)} × ${m(PW.pr)} = <b>${Math.round(kwh * PW.pr).toLocaleString('en-US')} ${T('دينار', 'dinars')}</b>`] : [T('للكلفة: اكتب سعر الكيلوواط ساعة من فاتورتك في الخانة الأخيرة.', 'For the cost, type the price per kilowatt-hour from your bill in the last box.'), '']]);
        };
        const fields = () => { f.innerHTML = `<div class="lt-fs">${field('ep', T('قدرة الجهاز', 'Device power'), PW.ep, 'W', { u: PW.ep >= 1e4 ? 2 : 0 })}${field('eh', T('ساعات في اليوم', 'Hours per day'), PW.eh, '')}${field('ed', T('عدد الأيام', 'Number of days'), PW.ed, '')}${field('pr', T('سعر الكيلوواط ساعة', 'Price per kWh'), PW.pr, '')}</div>`; };
        bindFields(f, (k, v) => { PW[k] = v; upd(); }, (k, v) => (k === 'pr' ? v >= 0 : k === 'eh' ? v > 0 && v <= 24 : v > 0));
        bindPre(b, id => { if (id === 'x') { PW.ep = 100; PW.eh = 2; PW.ed = 1; } else { PW.ep = APPL.find(x => x[0] === id)[2]; PW.eh = 5; PW.ed = 30; } fields(); upd(); });
        fields(); upd();
    }
    function chTab(b) {
        b.innerHTML = '<div class="card lab-bench" data-bench></div>' + card('', `<h4 class="lab-h">${T('المطلوب', 'Find')}</h4>${segBtns('mini', [['q', T('الشحنة q', 'Charge q')], ['i', T('التيار I', 'Current I')], ['t', T('الزمن t', 'Time t')]], PW.cu)}${preChips([['a', T('مثال المحاضرة: 5 A لمدة دقيقتين', 'Lecture example: 5 A for 2 minutes')]])}<div data-f></div>`, { cls: 'lab-ctl' }) + card(SOLVE(), '<div data-st></div>', { side: 1, cls: 'lab-res' }) +
            idea(T('التيار هو كمية الشحنة التي تعبر مقطع السلك في الثانية الواحدة. الأمبير الواحد يعني مرور كولوم واحد كل ثانية، أي نحو ستة مليارات مليار إلكترون.', 'Current is the amount of charge that crosses a section of the wire each second. One ampere means one coulomb per second, which is about six billion billion electrons.'));
        const $ = q => b.querySelector(q), f = $('[data-f]');
        const upd = () => {
            if (PW.cu === 'q') PW.cq = PW.ci * PW.ct; else if (PW.cu === 'i') PW.ci = PW.cq / PW.ct; else PW.ct = PW.cq / PW.ci;
            const { ci, ct, cq } = PW, m = num6, ne = cq / 1.602e-19, ex = Math.floor(Math.log10(ne)), p = 'M12 50H328';
            mark(b, () => PW.cu === 'q' && ci === 5 && ct === 120);
            $('[data-bench]').innerHTML = svgOpen(340, 100, T('شحنات تعبر مقطع سلك', 'Charges crossing a section of wire')) + '<rect class="lt-wr" x="10" y="32" width="320" height="36" rx="18"/>' + flow('ch', p, ci) + '<path class="lt-sec" d="M170 20V80"/>' + txt(170, 14, 'I = ' + fmt(ci, 'A'), 'rd') + txt(170, 95, `q = ${fmt(cq, 'C')}`, 'rd') + '</svg>';
            $('[data-st]').innerHTML = steps([
                ct % 60 === 0 && ct >= 60 && PW.cu !== 't' ? [T('الزمن بالثواني:', 'Time in seconds:'), `t = ${m(ct / 60)} × 60 = <b>${m(ct)} s</b>`] : null,
                PW.cu === 'q' ? [T('الشحنة = التيار × الزمن:', 'Charge = current × time:'), `q = I × t = ${m(ci)} × ${m(ct)} = <b>${fmt(cq, 'C')}</b>`] : PW.cu === 'i' ? [T('التيار = الشحنة / الزمن:', 'Current = charge / time:'), `I = q / t = ${m(cq)} / ${m(ct)} = <b>${fmt(ci, 'A')}</b>`] : [T('الزمن = الشحنة / التيار:', 'Time = charge / current:'), `t = q / I = ${m(cq)} / ${m(ci)} = <b>${sig(ct, 4)} s</b>`],
                [T(`عدد الإلكترونات، وشحنة الواحد ${ltr('1.602 × 10⁻¹⁹')} كولوم:`, 'Number of electrons, each carrying 1.602 × 10⁻¹⁹ C:'), `n = q / e = <b>${sig(ne / 10 ** ex)} × 10<sup>${ex}</sup></b>`]]);
            startFlow();
        };
        const fields = () => { f.innerHTML = `<div class="lt-fs">${PW.cu !== 'i' ? field('ci', T('التيار', 'Current'), PW.ci, 'A') : ''}${PW.cu !== 't' ? field('ct', T('الزمن', 'Time'), PW.ct, 's') : ''}${PW.cu !== 'q' ? field('cq', T('الشحنة', 'Charge'), PW.cq, 'C') : ''}</div>`; };
        bindFields(f, (k, v) => { PW[k] = v; upd(); }, pos);
        bindSeg($('.seg'), v => { PW.cu = v; fields(); upd(); });
        bindPre(b, () => { PW.cu = 'q'; PW.ci = 5; PW.ct = 120; b.querySelectorAll('.seg button').forEach(x => x.classList.toggle('on', x.getAttribute('data-v') === 'q')); fields(); upd(); });
        fields(); upd();
    }
    const MAT = [['ag', T('فضة', 'Silver'), 1.645e-8, '#dfe5ef'], ['cu', T('نحاس', 'Copper'), 1.723e-8, '#e0874a'], ['au', T('ذهب', 'Gold'), 2.443e-8, '#f0c14b'], ['al', T('ألمنيوم', 'Aluminium'), 3e-8, '#b9c4d6'], ['fe', T('حديد', 'Iron'), 12.3e-8, '#8b93a5'], ['nc', T('نيكروم', 'Nichrome'), 99.7e-8, '#7d6b8f']];
    function wrTab(b) {
        b.innerHTML = '<div class="card lab-bench" data-bench></div>' + card('', `${preChips([['a', T('ألمنيوم 2 km، 100 mm²', 'Aluminium 2 km, 100 mm²')], ['b', T('نحاس 75 m، قطر 1.63 mm', 'Copper 75 m, 1.63 mm')]])}<h4 class="lab-h">${T('مادة السلك', 'Wire material')}</h4><div class="lt-pre" data-mat></div><h4 class="lab-h">${T('المقطع معلوم بـ', 'Cross-section given by')}</h4>${segBtns('mini', [['d', T('القطر', 'Diameter')], ['a', T('المساحة', 'Area')]], PW.by)}<div data-f></div>`, { cls: 'lab-ctl' }) + card(SOLVE(), '<div data-st></div>', { side: 1, cls: 'lab-res' }) +
            idea(T('مقاومة السلك تزيد مع طوله وتقل مع مساحة مقطعه، وتعتمد على مادته من خلال المقاومية ρ. لذلك تُستعمل أسلاك أثخن للأحمال الكبيرة والمسافات الطويلة. وقيم المقاومية هنا عند 20 درجة مئوية.', 'The resistance of a wire grows with its length and falls with its cross-section. The material enters through the resistivity ρ. That is why thicker wires are used for large loads and long distances. The resistivity values here are for 20 °C.'));
        const $ = q => b.querySelector(q), f = $('[data-f]');
        const upd = () => {
            const mm2 = PW.by === 'd' ? Math.PI * PW.d * PW.d / 4 : PW.a, A = mm2 * 1e-6, R = PW.rho * PW.l / A, m = num6, mat = MAT.find(x => x[0] === PW.m), c = mat ? mat[3] : '#9fb0d0', L = clamp(70 + 42 * Math.log10(PW.l + 1), 80, 236), D = clamp(12 + 15 * Math.log10(mm2 + 1), 12, 58), x0 = 170 - L / 2, y = 58, e = D * 0.2;
            const sci = (x, n) => { const p = Math.floor(Math.log10(x)); return `${sig(x / 10 ** p, n)} × 10<sup>${p < 0 ? '−' + -p : p}</sup>`; };
            $('[data-bench]').innerHTML = svgOpen(340, 138, T('سلك بطوله ومقطعه', 'Wire with its length and cross-section')) + `<defs><linearGradient id="wrG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></linearGradient></defs>` +
                ['', 1].map(o => `<path d="M${f1(x0)} ${f1(y - D / 2)}H${f1(x0 + L)}A${f1(e)} ${f1(D / 2)} 0 0 1 ${f1(x0 + L)} ${f1(y + D / 2)}H${f1(x0)}Z" fill="${o ? 'url(#wrG)' : c}"/>`).join('') + `<ellipse cx="${f1(x0)}" cy="${y}" rx="${f1(e)}" ry="${f1(D / 2)}" fill="${c}" stroke="rgba(0,0,0,.35)"/>` +
                `<path class="arr2" d="M${f1(x0)} 104H${f1(x0 + L)}M${f1(x0)} 100v8M${f1(x0 + L)} 100v8"/>` + txt(170, 98, 'ℓ = ' + fmt(PW.l, 'm'), 'rd') + txt(170, 17, PW.by === 'd' ? `d = ${m(PW.d)} mm` : `A = ${m(PW.a)} mm²`, 'lb big') + txt(170, 129, 'R = ' + fmt(R, 'Ω'), 'lb big') + '</svg>';
            mark(b, id => (id === 'a' ? PW.m === 'al' && PW.l === 2000 && PW.by === 'a' && PW.a === 100 : PW.m === 'cu' && PW.l === 75 && PW.by === 'd' && PW.d === 1.63));
            $('[data-mat]').innerHTML = MAT.map(x => `<button data-mt="${x[0]}"${x[0] === PW.m ? ' class="on"' : ''}>${x[1]}</button>`).join('');
            $('[data-st]').innerHTML = steps([
                PW.by === 'd' ? [T('مساحة المقطع الدائري، والقطر بالمتر:', 'Area of the round section, with the diameter in metres:'), `A = π d² / 4 = π × (${m(PW.d)} × 10<sup>−3</sup>)² / 4 = <b>${sci(A)} m²</b>`] : [T('المساحة بالمتر المربع:', 'Area in square metres:'), `A = ${m(PW.a)} × 10<sup>−6</sup> = <b>${sci(A)} m²</b>`],
                [T('مقاومة السلك:', 'Resistance of the wire:'), `R = ρ ℓ / A = ${sci(PW.rho, 4)} × ${m(PW.l)} / (${sci(A)}) = <b>${fmt(R, 'Ω')}</b>`]]);
        };
        const fields = () => { f.innerHTML = `<div class="lt-fs">${field('l', T('طول السلك', 'Length'), PW.l, [['m', 1], ['km', 1e3], ['cm', 0.01]])}${PW.by === 'd' ? field('d', T('القطر', 'Diameter'), PW.d, 'mm') : field('a', T('مساحة المقطع', 'Cross-section'), PW.a, 'mm²')}${field('rho', T('المقاومية ρ', 'Resistivity ρ'), PW.rho, [['×10⁻⁸ Ω·m', 1e-8]])}</div>`; };
        bindFields(f, (k, v) => { PW[k] = v; if (k === 'rho') { const x = MAT.find(q => Math.abs(q[2] / v - 1) < 1e-6); PW.m = x ? x[0] : ''; } upd(); }, pos);
        b.addEventListener('click', e => { const x = e.target.closest('[data-mt]'); if (x) { PW.m = x.getAttribute('data-mt'); PW.rho = MAT.find(q => q[0] === PW.m)[2]; fields(); upd(); } });
        bindSeg($('.seg'), v => { if (v === 'd') PW.d = +Math.sqrt(4 * PW.a / Math.PI).toPrecision(4); else PW.a = +(Math.PI * PW.d * PW.d / 4).toPrecision(4); PW.by = v; fields(); upd(); });
        bindPre(b, id => { Object.assign(PW, id === 'a' ? { m: 'al', rho: 3e-8, l: 2000, by: 'a', a: 100 } : { m: 'cu', rho: 1.723e-8, l: 75, by: 'd', d: 1.63 }); b.querySelectorAll('.seg button').forEach(x => x.classList.toggle('on', x.getAttribute('data-v') === PW.by)); fields(); upd(); });
        fields(); upd();
    }

    const tabbed = (key, list) => body => subPage(body, key, list.map(x => [x[0], x[1]]), (b, id) => (list.find(x => x[0] === id) || list[0])[2](b));
    window.Lab.add({
        scope: scopePage, fgen: fgenPage, psu: psuPage,
        divider: tabbed('dv', [['vd', T('مقسم الجهد', 'Voltage divider'), b => divTab(b, false)], ['cd', T('مقسم التيار', 'Current divider'), b => divTab(b, true)]]),
        super: tabbed('su', [['vv', T('مصدرا جهد', 'Two voltage sources'), b => supTab(b, false)], ['vi', T('مصدر جهد ومصدر تيار', 'Voltage and current'), b => supTab(b, true)]]),
        source: tabbed('sr', [['cv', T('تحويل المصدر', 'Convert a source'), cvTab], ['pr', T('مصادر على التوازي', 'Sources in parallel'), parTab]]),
        power: tabbed('pw', [['p', T('القدرة', 'Power'), pwTab], ['e', T('الطاقة والكلفة', 'Energy and cost'), enTab], ['c', T('الشحنة', 'Charge'), chTab], ['w', T('مقاومة السلك', 'Wire resistance'), wrTab]])
    });
})();
