/* campus3d.js — خريطة الجامعة: مجسّم ثلاثي الأبعاد مرسوم بالكود (مو صورة)
 * أرض وشوارع وحديقة، والبنايات A B C D بطوابقها الخمسة وشبابيكها، وأشجار وسور وبوابة بدون اسم.
 * الإسقاط متعامد: كل وجه مستوٍ ينرسم بمصفوفة SVG وحدة، فالرسم يبقى حاد بأي حجم شاشة.
 * يدور بالسحب يمين ويسار أو بالأزرار، والضغط على البناية يفتح طوابقها (onPick).
 * الاستخدام: const m = Campus3D.mount(el, { roles, onPick, interactive }); m.focus('B'); m.select('B'); m.focus(null)
 * الإحداثيات: x للشرق، y للجنوب (البوابة جنوب)، z للأعلى. الألوان كلها من style.css (الوضع الفاتح والغامق).
 */
(function () {
    'use strict';
    const NS = 'http://www.w3.org/2000/svg', RAD = Math.PI / 180;
    const FLOOR = 15, PARA = 4, HB = PARA + 5 * FLOOR;              // 5 طوابق
    const ELEV = 46 * RAD, SE = Math.sin(ELEV), CE = Math.cos(ELEV);  // ميلان الكاميرا
    const YAW0 = -22;                                               // الزاوية الافتراضية
    const SH = { x: 0.62, y: -0.72 };                               // إزاحة الظل لكل وحدة ارتفاع (الشمس من الجنوب الغربي)
    const SLAB = { x0: -40, y0: -40, x1: 1040, y1: 940, h: 18 };    // قاعدة المجسّم
    const MID = { x: 500, y: 450 };
    const RH = Math.hypot((SLAB.x1 - SLAB.x0) / 2, (SLAB.y1 - SLAB.y0) / 2);
    const ZOOM = 1.75;
    let uid = 0;

    // ===== المشهد =====
    // صندوق: القاعدة x0 y0 x1 y1، والارتفاع z0 → z1. m = المادة (لونها من CSS). skip = أوجه داخلية ما تنرسم (n s e w)
    const box = (x0, y0, x1, y1, z1, m, o) => Object.assign({ t: 'box', x0, y0, x1, y1, z0: 0, z1, m, skip: '' }, o || {});

    function buildScene() {
        const O = [];
        const add = o => (O.push(o), o);
        // البنايات (A قدّام B ومتصلة بيها، والجهة المفتوحة من B على الشمال)
        const A = add(box(560, 400, 920, 560, HB, 'bld', { id: 'A', skip: 'n', door: 'atrium', letter: [740, 512] }));
        add(box(560, 275, 700, 335, HB, 'bld', { id: 'B', skip: 's', letter: [630, 307] }));
        add(box(780, 275, 920, 335, HB, 'bld', { id: 'B', skip: 's' }));
        add(box(560, 335, 700, 400, HB, 'bld', { id: 'B', skip: 'nes' }));
        const Bm = add(box(700, 335, 780, 400, HB, 'bld', { id: 'B', skip: 'ews' }));
        add(box(780, 335, 920, 400, HB, 'bld', { id: 'B', skip: 'nws' }));
        const C = add(box(90, 70, 400, 160, HB, 'bld', { id: 'C', door: 'door', letter: [215, 128] }));
        const D = add(box(500, 60, 810, 160, HB, 'bld', { id: 'D', door: 'door', letter: [625, 122] }));
        // على السطوح: غرف الدرج والمكيفات
        [[A, 590, 418, 628, 446, 11], [A, 872, 500, 900, 528, 8], [Bm, 716, 350, 744, 372, 9], [C, 112, 84, 144, 108, 11], [C, 360, 120, 384, 144, 7],
         [D, 768, 76, 796, 100, 11], [D, 520, 120, 544, 144, 7]].forEach(([p, x0, y0, x1, y1, h]) =>
            add(box(x0, y0, x1, y1, HB + h, 'unit', { z0: HB, id: p.id, after: p })));
        // مظلة مدخل العمادة
        add(box(712, 560, 768, 586, 31, 'canopy', { z0: 26, id: 'A', after: A }));
        // السور: قطع قصيرة حتى يصير الترتيب صحيح من كل الجهات
        const wall = (x0, y0, x1, y1) => {
            const horiz = x1 - x0 > y1 - y0, len = horiz ? x1 - x0 : y1 - y0, n = Math.max(1, Math.round(len / 92));
            for (let k = 0; k < n; k++) {
                const a = k / n, b = (k + 1) / n;
                add(horiz ? box(x0 + len * a, y0, x0 + len * b, y1, 16, 'wall', { skip: (k ? 'w' : '') + (k < n - 1 ? 'e' : '') })
                    : box(x0, y0 + len * a, x1, y0 + len * b, 16, 'wall', { skip: (k ? 'n' : '') + (k < n - 1 ? 's' : '') }));
            }
        };
        wall(40, 40, 960, 46); wall(40, 46, 46, 740); wall(954, 46, 960, 740);
        wall(40, 740, 352, 746); wall(588, 740, 960, 746);
        // البوابة الرئيسية (بدون اسم): غرفتا حراسة وعمودان وفوقهن سقف
        add(box(352, 722, 404, 754, 24, 'gate', { door: 'door' }));
        add(box(536, 722, 588, 754, 24, 'gate', { door: 'door' }));
        const p1 = add(box(398, 728, 410, 750, 38, 'gate2'));
        const p2 = add(box(530, 728, 542, 750, 38, 'gate2'));
        add(box(392, 726, 548, 752, 44, 'gate2', { z0: 38, after: [p1, p2] }));
        // استراحات (مظلات)
        [[450, 118], [292, 612], [640, 655], [880, 655]].forEach(([x, y]) => add({ t: 'gz', x, y, r: 15 }));
        // سيارات بالشارع
        [[120, 800, 1], [700, 838, -1], [905, 800, 1]].forEach(([x, y, dir]) => {
            const body = add(box(x - 17, y - 7, x + 17, y + 7, 8, 'car', { z0: 1.5 }));
            const cx = x - dir * 2;
            add(box(cx - 9, y - 6, cx + 9, y + 6, 13, 'cab', { z0: 8, after: body }));
        });
        // الأشجار: n = مدورة، p = نخلة
        const T = (x, y, r, k) => add({ t: 'tree', x, y, r: r || 11, k: k || 'n' });
        for (let x = -20; x <= 1020; x += 64) if (x < 320 || x > 620) T(x, 771, 10, 'p');
        for (let x = 10; x <= 1000; x += 90) T(x, 872, 9);
        for (let y = 300; y <= 700; y += 56) { T(405, y, 9, 'p'); T(538, y, 9, 'p'); }
        for (let y = 192; y <= 730; y += 48) T(938, y, 10);
        for (let x = 116; x <= 392; x += 55) { T(x, 179, 9); T(x, 270, 10); }
        for (let x = 520; x <= 800; x += 56) T(x, 179, 9);
        [[62, 72, 9], [62, 128, 9], [62, 186, 10], [62, 238, 10], [425, 62, 9], [482, 172, 8], [842, 74, 11], [900, 118, 11], [934, 66, 9], [884, 178, 10],
         [96, 318], [146, 302], [204, 326], [262, 304], [328, 318], [372, 352], [86, 402, 12], [132, 448, 13], [84, 532, 12], [124, 600, 13], [88, 676, 12],
         [148, 706], [214, 690, 12], [262, 708], [340, 706, 12], [370, 566, 12], [352, 460, 12], [302, 404, 13], [184, 404, 12], [176, 566, 13], [206, 636, 10],
         [560, 592, 10], [748, 700, 10], [560, 712, 10], [690, 712, 9], [820, 712, 9], [920, 596, 10]].forEach(([x, y, r]) => T(x, y, r || 11));
        return O;
    }

    // الأرض: كلها بمستوى z = 0، وتنرسم بمصفوفة وحدة
    function groundSVG(id) {
        const g = [];
        const W = SLAB.x1 - SLAB.x0;
        g.push(`<rect class="g-land" x="${SLAB.x0}" y="${SLAB.y0}" width="${W}" height="${SLAB.y1 - SLAB.y0}"/>`);
        g.push(`<rect class="g-walk" x="${SLAB.x0}" y="752" width="${W}" height="38"/><rect class="g-street" x="${SLAB.x0}" y="790" width="${W}" height="70"/>`);
        g.push(`<path class="g-dash" d="M${SLAB.x0 + 10} 825H${SLAB.x1 - 10}"/><rect class="g-walk" x="${SLAB.x0}" y="860" width="${W}" height="22"/>`);
        g.push(`<path class="g-zebra" d="M440 793V857M452 793V857M464 793V857M476 793V857M488 793V857M500 793V857"/>`);
        g.push(`<rect class="g-base" x="40" y="40" width="920" height="706"/>`);
        // المساحات الخضراء
        g.push(`<rect class="g-lawn" x="60" y="276" width="348" height="452" rx="20"/>`);
        g.push(`<rect class="g-lawn2" x="48" y="48" width="904" height="16" rx="6"/><rect class="g-lawn2" x="48" y="64" width="38" height="200" rx="8"/>`);
        g.push(`<rect class="g-lawn2" x="90" y="164" width="310" height="28" rx="6"/><rect class="g-lawn2" x="500" y="164" width="310" height="28" rx="6"/>`);
        g.push(`<rect class="g-lawn2" x="520" y="272" width="32" height="456" rx="8"/><rect class="g-lawn2" x="924" y="170" width="28" height="560" rx="8"/>`);
        g.push(`<rect class="g-lawn2" x="820" y="64" width="132" height="120" rx="12"/><rect class="g-lawn2" x="404" y="64" width="92" height="96" rx="10"/>`);
        // الساحة قدّام العمادة
        g.push(`<rect class="g-plaza" x="560" y="586" width="360" height="142" rx="12"/><rect class="g-plaza" x="514" y="640" width="50" height="30"/>`);
        g.push(`<rect class="g-lawn" x="582" y="604" width="96" height="98" rx="14"/><rect class="g-lawn" x="822" y="604" width="78" height="98" rx="14"/>`);
        g.push(`<path class="g-path" d="M740 560V728"/><rect class="g-plaza" x="700" y="276" width="80" height="58"/>`);
        // الطريق: من البوابة للشمال، وبعدين يمين ويسار قدّام C و D
        g.push(`<path class="g-curb" d="M470 760V226M104 226H818"/><path class="g-road" d="M470 760V226M104 226H818"/>`);
        g.push(`<path class="g-dash" d="M470 740V240M120 226H804"/>`);
        // ممرات الحديقة والنافورة
        g.push(`<path class="g-path" d="M408 330C300 326 168 352 172 440C176 520 236 520 232 548C226 600 300 650 408 652"/>`);
        g.push(`<path class="g-path" d="M232 500C190 470 120 420 84 300M232 500C260 560 230 640 292 612"/>`);
        g.push(`<circle class="g-plaza" cx="232" cy="500" r="38"/><circle class="g-ring" cx="232" cy="500" r="20"/><circle class="g-water" cx="232" cy="500" r="15"/>`);
        // أرضيات الاستراحات
        [[450, 118], [292, 612], [640, 655], [880, 655]].forEach(([x, y]) => g.push(`<circle class="g-plaza" cx="${x}" cy="${y}" r="24"/>`));
        return `<g class="c3-ground">${g.join('')}<g class="c3-shadows"></g></g>`;
    }

    // ===== الرسم =====
    const el = (tag, attrs, html) => {
        const e = document.createElementNS(NS, tag);
        for (const k in attrs) e.setAttribute(k, attrs[k]);
        if (html) e.innerHTML = html;
        return e;
    };
    const f2 = v => Math.round(v * 100) / 100;

    function mount(host, opts) {
        opts = opts || {};
        const id = 'c3' + (++uid);
        const roles = opts.roles || {};
        const interactive = opts.interactive !== false;
        host.classList.add('c3d');
        host.innerHTML = '';
        const svg = el('svg', { class: 'c3-svg', role: 'img', 'aria-label': 'خريطة الجامعة ثلاثية الأبعاد' });
        svg.innerHTML = `<defs>
            <pattern id="${id}w" patternUnits="userSpaceOnUse" x="0" y="${PARA}" width="18" height="${FLOOR}"><rect class="win" x="4" y="3.5" width="10" height="8.5" rx="1"/></pattern>
            <pattern id="${id}l" patternUnits="userSpaceOnUse" x="0" y="${PARA}" width="54" height="${FLOOR * 2}"><rect class="win-lit" x="4" y="3.5" width="10" height="8.5" rx="1"/><rect class="win-lit" x="40" y="${FLOOR + 3.5}" width="10" height="8.5" rx="1"/></pattern>
            <pattern id="${id}f" patternUnits="userSpaceOnUse" width="23" height="16"><rect class="fence" x="0" y="0" width="3" height="16"/></pattern>
            <radialGradient id="${id}t" cx=".38" cy=".34" r=".75"><stop offset="0" class="tg1"/><stop offset=".7" class="tg2"/><stop offset="1" class="tg3"/></radialGradient>
        </defs>`;
        const slabG = el('g', { class: 'c3-slab' });
        const gnd = el('g', {}, groundSVG(id));
        const objG = el('g', { class: 'c3-objs' });
        const comp = el('g', { class: 'c3-compass' }, '<circle r="13"/><path class="cn" d="M0 -10L3.6 0H-3.6Z"/><path class="cs" d="M0 10L3.6 0H-3.6Z"/><text dy=".35em">' + (window.I18n && window.I18n.on ? 'N' : 'ش') + '</text>');
        const lead = el('g', { class: 'c3-leads' });
        svg.append(slabG, gnd, objG, lead, comp);
        host.appendChild(svg);
        const ground = gnd.firstChild, shadowsG = ground.querySelector('.c3-shadows');

        // القاعدة: أوجه جانبية بس (السطح هو الأرض)
        const slabFaces = ['s', 'e', 'w', 'n'].map(k => { const p = el('polygon', { class: 'c3-slab-' + k }); slabG.appendChild(p); return { k, p }; });

        const objs = buildScene();
        const shadow = [];
        objs.forEach((o, i) => {
            o.i = i;
            if (o.t === 'box') makeBox(o);
            else if (o.t === 'tree') makeTree(o);
            else if (o.t === 'gz') makeGazebo(o);
            if (o.after) o.after = [].concat(o.after);
            objG.appendChild(o.g);
        });
        shadowsG.innerHTML = shadow.join('');

        function makeBox(o) {
            const g = el('g', { class: `obj o-${o.m}${o.id && o.m === 'bld' ? ' c3b' : ''}` });
            if (o.id && (o.m === 'bld' || o.m === 'unit' || o.m === 'canopy')) g.setAttribute('data-b', o.id);
            const w = o.x1 - o.x0, d = o.y1 - o.y0, h = o.z1 - o.z0;
            o.faces = {};
            const side = (k, W) => {
                if (o.skip.includes(k)) return;
                const fg = el('g', { class: 'fc' });
                let s = `<rect class="f f-${k}" width="${f2(W)}" height="${f2(h)}"/>`;
                if (o.m === 'bld') {
                    s += `<rect fill="url(#${id}w)" x="4" y="${PARA}" width="${f2(W - 8)}" height="${f2(h - PARA - 2)}"/>`;
                    s += `<rect fill="url(#${id}l)" x="4" y="${PARA}" width="${f2(W - 8)}" height="${f2(h - PARA - 2)}"/>`;
                    s += `<path class="sill" d="M0 ${PARA}H${f2(W)}M0 ${h - 1}H${f2(W)}"/>`;
                    if (k === 's' && o.door === 'atrium') s += `<rect class="atrium" x="${f2(W / 2 - 30)}" y="${PARA + FLOOR}" width="60" height="${f2(h - PARA - FLOOR)}"/><path class="mull" d="M${f2(W / 2 - 10)} ${PARA + FLOOR}V${h}M${f2(W / 2 + 10)} ${PARA + FLOOR}V${h}M${f2(W / 2 - 30)} ${PARA + 3 * FLOOR}H${f2(W / 2 + 30)}"/>`;
                    if (k === 's' && o.door === 'door') s += `<rect class="door" x="${f2(W / 2 - 13)}" y="${f2(h - 13)}" width="26" height="13"/>`;
                } else if (o.m === 'wall') {
                    s += `<rect fill="url(#${id}f)" width="${f2(W)}" height="${f2(h)}"/><path class="sill" d="M0 1.5H${f2(W)}"/>`;
                } else if (o.m === 'gate' && k === 's') {
                    s += `<rect class="door" x="${f2(W / 2 - 8)}" y="${f2(h - 14)}" width="16" height="14"/><rect class="win-lit" x="6" y="5" width="10" height="7"/>`;
                } else if (o.m === 'cab') {
                    s += `<rect class="glass" x="1.5" y="1" width="${f2(W - 3)}" height="${f2(h - 1.5)}" rx="1"/>`;
                }
                fg.innerHTML = s;
                g.appendChild(fg);
                o.faces[k] = { g: fg, on: true };
            };
            side('n', w); side('e', d); side('w', d); side('s', w);
            // السطح
            const tg = el('g', { class: 'fc' });
            let t = `<rect class="f f-t" width="${f2(w)}" height="${f2(d)}"${o.m === 'car' ? ' rx="4"' : ''}/>`;
            if (o.m === 'bld') {
                const e = [];
                if (!o.skip.includes('n')) e.push(`M0 2.5H${w}`);
                if (!o.skip.includes('s')) e.push(`M0 ${d - 2.5}H${w}`);
                if (!o.skip.includes('w')) e.push(`M2.5 0V${d}`);
                if (!o.skip.includes('e')) e.push(`M${w - 2.5} 0V${d}`);
                if (e.length) t += `<path class="para" d="${e.join('')}"/>`;
                if (o.letter) { o.lx = o.letter[0] - o.x0; o.ly = o.letter[1] - o.y0; t += `<text class="rl" x="${f2(o.lx)}" y="${f2(o.ly)}" dy=".35em">${o.id}</text>`; }
            }
            tg.innerHTML = t;
            g.appendChild(tg);
            o.faces.t = { g: tg, on: true };
            o.letterEl = tg.querySelector('.rl');
            o.g = g;
            o.foot = [[o.x0, o.y0], [o.x1, o.y0], [o.x1, o.y1], [o.x0, o.y1]];
            // الظل (ثابت بالعالم): غلاف القاعدة والقاعدة المزاحة
            if (o.z0 === 0 && h > 3) {
                const dx = SH.x * h, dy = SH.y * h;
                const pts = hull([...o.foot, ...o.foot.map(([x, y]) => [x + dx, y + dy])]);
                shadow.push(`<polygon class="g-shadow" points="${pts.map(p => p.map(f2).join(',')).join(' ')}"/>`);
            }
        }
        function makeTree(o) {
            const th = (o.k === 'p' ? 24 : 9) * CE, r = o.r;
            const g = el('g', { class: 'obj tree' });
            if (o.k === 'p') {
                let leaves = '';
                for (let a = 0; a < 360; a += 45) leaves += `<ellipse class="palm" rx="${r * 0.62}" ry="${r * 0.2}" transform="rotate(${a}) translate(${r * 0.5} 0)"/>`;
                g.innerHTML = `<path class="trunk" d="M-1.3 0Q1 ${-th / 2} 0 ${-th}" stroke-width="2.6"/><g transform="translate(0 ${-th}) scale(1 ${0.72})">${leaves}<circle class="palm-c" r="${r * 0.22}"/></g>`;
            } else {
                g.innerHTML = `<rect class="trunk-r" x="-1.4" y="${-th}" width="2.8" height="${th}"/><circle fill="url(#${id}t)" cy="${-th - r * 0.8}" r="${r}"/>`;
            }
            o.g = g;
            o.h = th + r * 1.6;
            const sh = (o.k === 'p' ? 24 : 9 + r * 0.9);
            shadow.push(`<ellipse class="g-shadow t" cx="${f2(o.x + SH.x * sh)}" cy="${f2(o.y + SH.y * sh)}" rx="${f2(r * (o.k === 'p' ? 0.9 : 1))}" ry="${f2(r * 0.75)}"/>`);
        }
        function makeGazebo(o) {
            const g = el('g', { class: 'obj gz' });
            o.posts = [0, 1, 2, 3].map(() => { const l = el('line', { class: 'gz-post' }); g.appendChild(l); return l; });
            o.roof = ['n', 'e', 'w', 's'].map(k => { const p = el('polygon', { class: 'gz-roof f-' + k }); g.appendChild(p); return { k, p }; });
            o.g = g;
            o.foot = [[o.x - o.r, o.y - o.r], [o.x + o.r, o.y - o.r], [o.x + o.r, o.y + o.r], [o.x - o.r, o.y + o.r]];
            shadow.push(`<ellipse class="g-shadow t" cx="${f2(o.x + SH.x * 20)}" cy="${f2(o.y + SH.y * 20)}" rx="${o.r + 3}" ry="${o.r}"/>`);
        }

        // ===== الملصقات (أسماء البنايات) وأزرار التدوير =====
        // نقطة اسم البناية على سطحها (بعيد عن الحرف)، والتقريب يتمركز على مركز البناية
        const LBL = { A: [740, 440], B: [850, 305], C: [330, 100], D: [740, 92] };
        const MIDB = { A: [740, 480], B: [740, 337], C: [245, 115], D: [655, 110] };
        const chips = {}, leads = {};
        Object.keys(LBL).forEach(b => {
            leads[b] = el('g', { class: 'c3-lead', 'data-l': b }, '<line/><circle r="2.2"/>');
            lead.appendChild(leads[b]);
            const c = document.createElement('button');
            c.type = 'button'; c.className = 'bld-chip'; c.dataset.b = b;
            c.textContent = (b === 'B' ? 'B · ' : '') + (roles[b] || b);
            c.addEventListener('click', e => { e.stopPropagation(); if (opts.onPick) opts.onPick(b); });
            host.appendChild(c);
            chips[b] = c;
        });
        const gateChip = document.createElement('span');
        gateChip.className = 'bld-chip c3-gate'; gateChip.textContent = 'البوابة';
        host.appendChild(gateChip);
        if (interactive) {
            const ctl = document.createElement('div');
            ctl.className = 'c3-ctl';
            ctl.innerHTML = `<button type="button" data-r="-45" aria-label="تدوير لليسار"><svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.3-5.7M4 4v5h5"/></svg></button>
                <button type="button" data-r="45" aria-label="تدوير لليمين"><svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5"/></svg></button>
                <button type="button" data-r="0" aria-label="الوضع الأصلي"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 7l2.5 6h-5z"/></svg></button>`;
            ctl.addEventListener('click', e => {
                const b = e.target.closest('[data-r]'); if (!b) return;
                e.stopPropagation();
                const r = +b.dataset.r;
                tween({ yaw: r ? S.yaw + r : nearest(S.yaw, YAW0) }, 520);
            });
            host.appendChild(ctl);
        }
        const nearest = (cur, target) => target + 360 * Math.round((cur - target) / 360);

        // ===== الكاميرا =====
        const S = { yaw: YAW0, cx: MID.x, cy: MID.y, zoom: 1, zs: 1 };
        let vw = 0, vh = 0, fit = 0.2, raf = 0, anim = null, order = '', active = null;

        const size = {};
        function measure() {
            const r = host.getBoundingClientRect();
            if (!r.width) return false;
            Object.keys(chips).forEach(b => { const q = chips[b].getBoundingClientRect(); if (q.width) size[b] = [q.width, q.height]; });
            vw = r.width; vh = r.height || r.width / 1.3;
            svg.setAttribute('viewBox', `0 0 ${f2(vw)} ${f2(vh)}`);
            fit = Math.min(0.97 * vw / (2 * RH), 0.94 * vh / (2 * RH * SE + (HB + SLAB.h) * CE));
            return true;
        }
        function render() {
            raf = 0;
            if (!vw && !measure()) return;
            const T = S.yaw * RAD, ct = Math.cos(T), st = Math.sin(T), s = fit * S.zoom, zs = S.zs;
            const ox = vw / 2, oy = vh / 2 + s * (HB * CE * 0.42);
            const P = (x, y, z) => { const dx = x - S.cx, dy = y - S.cy; return [ox + s * (dx * ct - dy * st), oy + s * ((dx * st + dy * ct) * SE - z * zs * CE)]; };
            const J = (x, y, z) => [s * (x * ct - y * st), s * ((x * st + y * ct) * SE - z * zs * CE)];
            const mat = (O, U, V) => { const o = P(...O), u = J(...U), v = J(...V); return `matrix(${f2(u[0] * 1000) / 1000} ${f2(u[1] * 1000) / 1000} ${f2(v[0] * 1000) / 1000} ${f2(v[1] * 1000) / 1000} ${f2(o[0])} ${f2(o[1])})`; };
            const see = (nx, ny) => nx * st + ny * ct > 0.001;   // الوجه مقابل الكاميرا؟
            ground.setAttribute('transform', mat([0, 0, 0], [1, 0, 0], [0, 1, 0]));
            // جوانب القاعدة
            const sb = SLAB, sz = -sb.h;
            const SF = { s: [[sb.x0, sb.y1], [sb.x1, sb.y1], 0, 1], e: [[sb.x1, sb.y1], [sb.x1, sb.y0], 1, 0], w: [[sb.x0, sb.y0], [sb.x0, sb.y1], -1, 0], n: [[sb.x1, sb.y0], [sb.x0, sb.y0], 0, -1] };
            slabFaces.forEach(({ k, p }) => {
                const [a, b, nx, ny] = SF[k];
                if (!see(nx, ny)) { p.setAttribute('points', ''); return; }
                const q = [P(a[0], a[1], 0), P(b[0], b[1], 0), P(b[0], b[1], sz / zs), P(a[0], a[1], sz / zs)];
                p.setAttribute('points', q.map(v => v.map(f2).join(',')).join(' '));
            });
            for (const o of objs) {
                if (o.t === 'box') {
                    const F = o.faces;
                    const show = (k, vis, m) => { const f = F[k]; if (!f) return; if (f.on !== vis) { f.g.style.display = vis ? '' : 'none'; f.on = vis; } if (vis) f.g.setAttribute('transform', m); };
                    show('s', see(0, 1), see(0, 1) && mat([o.x0, o.y1, o.z1], [1, 0, 0], [0, 0, -1]));
                    show('n', see(0, -1), see(0, -1) && mat([o.x1, o.y0, o.z1], [-1, 0, 0], [0, 0, -1]));
                    show('e', see(1, 0), see(1, 0) && mat([o.x1, o.y1, o.z1], [0, -1, 0], [0, 0, -1]));
                    show('w', see(-1, 0), see(-1, 0) && mat([o.x0, o.y0, o.z1], [0, 1, 0], [0, 0, -1]));
                    F.t.g.setAttribute('transform', mat([o.x0, o.y0, o.z1], [1, 0, 0], [0, 1, 0]));
                    if (o.letterEl) o.letterEl.setAttribute('transform', `rotate(${f2(-S.yaw)} ${f2(o.lx)} ${f2(o.ly)})`);
                } else if (o.t === 'tree') {
                    const [x, y] = P(o.x, o.y, 0);
                    o.g.setAttribute('transform', `translate(${f2(x)} ${f2(y)}) scale(${f2(s * 100) / 100} ${f2(s * zs * 100) / 100})`);
                } else if (o.t === 'gz') {
                    const r = o.r, zb = 16, za = 29, c = [[o.x - r, o.y - r], [o.x + r, o.y - r], [o.x + r, o.y + r], [o.x - r, o.y + r]];
                    o.posts.forEach((l, k) => {
                        const [x, y] = c[k], a = P(x * 0.86 + o.x * 0.14, y * 0.86 + o.y * 0.14, 0), b = P(x * 0.86 + o.x * 0.14, y * 0.86 + o.y * 0.14, zb);
                        l.setAttribute('x1', f2(a[0])); l.setAttribute('y1', f2(a[1])); l.setAttribute('x2', f2(b[0])); l.setAttribute('y2', f2(b[1]));
                    });
                    const ap = P(o.x, o.y, za), Q = c.map(([x, y]) => P(x, y, zb));
                    const tri = { n: [Q[0], Q[1]], e: [Q[1], Q[2]], s: [Q[2], Q[3]], w: [Q[3], Q[0]] }, N = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };
                    o.roof.forEach(({ k, p }) => {
                        // ميلان السقف: الوجه يبين إذا مقابل الكاميرا أو الكاميرا عالية بما يكفي
                        const vis = (N[k][0] * st + N[k][1] * ct) * CE * 13 + SE * r > 0;
                        p.setAttribute('points', vis ? [...tri[k], ap].map(v => v.map(f2).join(',')).join(' ') : '');
                    });
                }
            }
            sortObjects(T, ct, st);
            // الملصقات
            const lift = 26 / (s * CE * Math.max(zs, 0.05));   // ارتفاع الاسم فوق السطح: ثابت بالبكسل تقريباً
            const L = Object.keys(chips).filter(b => !host.classList.contains('zoomed') || b === active).map(b => {
                const [x0, y0] = P(LBL[b][0], LBL[b][1], HB), [x, y] = P(LBL[b][0], LBL[b][1], HB + lift);
                return { b, x0, y0, x, y, w: size[b] ? size[b][0] : 60, h: size[b] ? size[b][1] : 20 };
            });
            for (let pass = 0; pass < 4; pass++) {
                for (const p of L) for (const q of L) {
                    if (p === q || p.y > q.y || (p.y === q.y && p.b > q.b)) continue;   // p هو الأعلى
                    const ox2 = (p.w + q.w) / 2 + 4 - Math.abs(p.x - q.x), oy2 = (p.h + q.h) / 2 + 3 - (q.y - p.y);
                    if (ox2 > 0 && oy2 > 0) p.y -= oy2;
                }
            }
            L.forEach(({ b, x0, y0, x, y }) => {
                chips[b].style.left = f2(x) + 'px'; chips[b].style.top = f2(y) + 'px';
                const ln = leads[b].firstChild, dot = leads[b].lastChild;
                ln.setAttribute('x1', f2(x0)); ln.setAttribute('y1', f2(y0)); ln.setAttribute('x2', f2(x)); ln.setAttribute('y2', f2(y));
                dot.setAttribute('cx', f2(x0)); dot.setAttribute('cy', f2(y0));
            });
            const [gx, gy] = P(470, 739, 64);
            gateChip.style.left = f2(gx) + 'px'; gateChip.style.top = f2(gy) + 'px';
            const nv = J(0, -1, 0), ang = Math.atan2(nv[1], nv[0]) / RAD + 90;
            comp.setAttribute('transform', `translate(26 28) rotate(${f2(ang)})`);
            comp.querySelector('text').setAttribute('transform', `translate(0 -19) rotate(${f2(-ang)})`);
        }

        // ترتيب الرسم: البعيد أول. لكل جسمين يتداخلان بالعرض نقارن بخط عمودي مشترك (الأقرب يترسم بعدين)
        function sortObjects(T, ct, st) {
            const key = Math.round(S.yaw * 4);
            if (key === order) return;
            order = key;
            const n = objs.length, R = objs.map(o => {
                if (o.t === 'tree') { const X = o.x * ct - o.y * st, Y = o.x * st + o.y * ct; return { minX: X - o.r, maxX: X + o.r, cy: Y, c: [X, Y, o.r] }; }
                const pts = o.foot.map(([x, y]) => [x * ct - y * st, x * st + y * ct]);
                const xs = pts.map(p => p[0]);
                return { minX: Math.min(...xs), maxX: Math.max(...xs), cy: pts.reduce((a, p) => a + p[1], 0) / pts.length, pts };
            });
            const yAt = (r, X) => {
                if (r.c) return r.c[1];
                let lo = Infinity, hi = -Infinity;
                const p = r.pts;
                for (let k = 0; k < p.length; k++) {
                    const a = p[k], b = p[(k + 1) % p.length];
                    if ((a[0] - X) * (b[0] - X) <= 0 && a[0] !== b[0]) { const y = a[1] + (b[1] - a[1]) * (X - a[0]) / (b[0] - a[0]); lo = Math.min(lo, y); hi = Math.max(hi, y); }
                    else if (a[0] === X) { lo = Math.min(lo, a[1]); hi = Math.max(hi, a[1]); }
                }
                return lo === Infinity ? r.cy : (lo + hi) / 2;
            };
            const adj = Array.from({ length: n }, () => []), indeg = new Array(n).fill(0);
            const link = (a, b) => { adj[a].push(b); indeg[b]++; };
            const idx = [...Array(n).keys()].sort((a, b) => R[a].minX - R[b].minX);
            for (let i = 0; i < n; i++) {
                const a = idx[i], ra = R[a];
                for (let j = i + 1; j < n; j++) {
                    const b = idx[j], rb = R[b];
                    if (rb.minX >= ra.maxX) break;
                    const oa = objs[a], ob = objs[b];
                    if ((oa.after && oa.after.includes(ob)) || (ob.after && ob.after.includes(oa))) continue;
                    const X0 = Math.max(ra.minX, rb.minX), X1 = Math.min(ra.maxX, rb.maxX);
                    if (X1 - X0 < 0.3) continue;
                    const X = (X0 + X1) / 2, ya = yAt(ra, X), yb = yAt(rb, X);
                    if (ya < yb || (ya === yb && ra.cy < rb.cy)) link(a, b); else link(b, a);
                }
            }
            objs.forEach((o, i) => { if (o.after) o.after.forEach(p => link(p.i, i)); });
            // Kahn: من المتاح نختار الأبعد (أصغر y')
            const out = [], ready = [];
            for (let i = 0; i < n; i++) if (!indeg[i]) ready.push(i);
            const done = new Uint8Array(n);
            while (out.length < n) {
                let pick = -1;
                if (ready.length) {
                    let k = 0;
                    for (let q = 1; q < ready.length; q++) if (R[ready[q]].cy < R[ready[k]].cy) k = q;
                    pick = ready.splice(k, 1)[0];
                } else {   // حلقة (نادرة): ناخذ الأبعد من الباقي
                    for (let i = 0; i < n; i++) if (!done[i] && (pick < 0 || R[i].cy < R[pick].cy)) pick = i;
                }
                done[pick] = 1; out.push(pick);
                for (const b of adj[pick]) if (!done[b] && --indeg[b] === 0) ready.push(b);
            }
            out.forEach(i => objG.appendChild(objs[i].g));
        }

        // ===== الحركة =====
        const motion = () => (window.Prefs ? window.Prefs.motionOn() : true);
        const ease = t => 1 - Math.pow(1 - t, 3);
        function tween(to, ms) {
            if (!motion() || !ms) { Object.assign(S, to); schedule(); return; }
            const from = { ...S }, t0 = performance.now();
            anim = { to };
            const step = now => {
                if (!anim || anim.to !== to || !host.isConnected) return;
                const k = Math.min(1, (now - t0) / ms), e = ease(k);
                for (const key in to) S[key] = from[key] + (to[key] - from[key]) * e;
                render();
                if (k < 1) requestAnimationFrame(step); else anim = null;
            };
            requestAnimationFrame(step);
        }
        const schedule = () => { if (!raf) raf = requestAnimationFrame(render); };

        // السحب يمين ويسار يدوّر المجسّم (السحب لفوق وجوه يبقى تمرير للصفحة)
        if (interactive) {
            let st = null;
            svg.addEventListener('pointerdown', e => {
                if (e.button > 0) return;
                st = { x: e.clientX, y: e.clientY, yaw: S.yaw, drag: false, id: e.pointerId };
            });
            svg.addEventListener('pointermove', e => {
                if (!st || e.pointerId !== st.id) return;
                const dx = e.clientX - st.x, dy = e.clientY - st.y;
                if (!st.drag && Math.abs(dx) > 7 && Math.abs(dx) > Math.abs(dy)) {
                    st.drag = true; anim = null; host.classList.add('dragging');
                    try { svg.setPointerCapture(e.pointerId); } catch (_) { /* */ }
                }
                if (st.drag) { S.yaw = st.yaw - dx * 0.45; schedule(); }
            });
            const end = e => {
                if (!st) return;
                const was = st.drag, moved = Math.hypot(e.clientX - st.x, e.clientY - st.y);
                st = null; host.classList.remove('dragging');
                if (was || moved > 7 || e.type === 'pointercancel') return;
                // الإصبع أعرض من اسم البناية: إذا اللمسة جنب اسم (لحد 10 بكسل) ينفتح الأقرب، وإلا البناية اللي تحت الإصبع
                let b = '', near = 10;
                if (!host.classList.contains('zoomed')) for (const k in chips) {
                    const q = chips[k].getBoundingClientRect();
                    const d = Math.hypot(Math.max(q.left - e.clientX, 0, e.clientX - q.right), Math.max(q.top - e.clientY, 0, e.clientY - q.bottom));
                    if (d < near) { near = d; b = k; }
                }
                const t = !b && e.target.closest && e.target.closest('[data-b]');
                if (t) b = t.getAttribute('data-b');
                if (b && opts.onPick) opts.onPick(b);
            };
            svg.addEventListener('pointerup', end);
            svg.addEventListener('pointercancel', end);
        }

        // ===== واجهة التطبيق =====
        function select(b) {
            active = b || null;
            host.classList.toggle('focus', !!active);
            objs.forEach(o => { if (o.g && o.g.hasAttribute('data-b')) o.g.classList.toggle('on', o.g.getAttribute('data-b') === active); });
            Object.keys(chips).forEach(k => { chips[k].classList.toggle('on', k === active); leads[k].classList.toggle('on', k === active); });
        }
        function focus(b) {
            select(b);
            const L = b && LBL[b];
            host.classList.toggle('zoomed', !!L);
            if (L) tween({ cx: MIDB[b][0], cy: MIDB[b][1] + 30, zoom: ZOOM }, 620);
            else tween({ cx: MID.x, cy: MID.y, zoom: 1 }, 520);
        }

        const ro = window.ResizeObserver ? new ResizeObserver(() => {
            if (!host.isConnected) { ro.disconnect(); return; }
            if (measure()) { order = ''; render(); }
        }) : null;
        if (ro) ro.observe(host);
        measure();
        // أول مرة بالجلسة: البنايات تطلع من الأرض والمجسّم يلف لمكانه
        if (interactive && motion() && !sessionStorage.getItem('c3d:intro')) {
            sessionStorage.setItem('c3d:intro', '1');
            S.zs = 0.02; S.yaw = YAW0 - 38;
            render();
            tween({ zs: 1, yaw: YAW0 }, 1300);
        } else render();
        const api = { select, focus, render, el: host, set: o => { Object.assign(S, o); order = ''; render(); } };
        host.__c3d = api;
        return api;
    }

    // غلاف محدب (للظلال)
    function hull(P) {
        const p = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
        const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
        const lo = [], up = [];
        for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
        for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
        return lo.slice(0, -1).concat(up.slice(0, -1));
    }

    window.Campus3D = { mount };
})();
