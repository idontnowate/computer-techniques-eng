/* campus3d.js — خريطة الجامعة: مجسّم ثلاثي الأبعاد يرسمه كارت الشاشة (WebGL)، مو صورة ومو عناصر بالصفحة
 * كل المجسّم كتلة وحدة بالذاكرة وثلاث رسمات بس. الطلاب والسيارات يمشون كم ثانية لمن تنفتح الخارطة أو تلمسها، وبعدها ما يشتغل شي وهي واقفة.
 * الغامق: ليل بشبابيك مضوية وحواف منوّرة. الفاتح: نهار بأبيض وأخضر. ولكل بناية لونها (نفس لون زرّها تحت الخارطة).
 * الاستخدام: const m = Campus3D.mount(el, { roles, onPick, interactive, tag }); m.focus('B'); m.select('B'); m.floor(3); m.focus(null)
 * الإحداثيات: x للشرق، y للجنوب (البوابة جنوب)، z للأعلى. إذا الجهاز ما بيه WebGL تختفي الخارطة وتبقى أزرار البنايات.
 */
(function () {
    'use strict';
    const RAD = Math.PI / 180, FL = 22, HB = 5 * FL + 2, PARA = 5;      // ارتفاع الطابق، والبناية (5 طوابق)، والسياج فوق السطح
    const FOV = 1 / Math.tan(13 * RAD), YAW0 = -26, EL0 = 41, EL1 = 27; // عدسة طويلة (26 درجة)، والزاوية الأصلية، وميلان المنظر الكامل والتقريب
    const SUN = [-.5, .6, .92], SH = [.5 / .92, -.6 / .92];             // الشمس من الجنوب الغربي، وإزاحة الظل لكل وحدة ارتفاع
    const MAP = { x: 500, y: 430, r: 640 };                             // دائرة المنظر: بعدها الأرض تذوب بالخلفية
    const IDS = ['A', 'B', 'C', 'D'];
    // القواعد (مع عقرب الساعة من فوق). share = رقم الضلع المشترك ويا بناية ثانية، pin = مكان الاسم، yaw = الجهة اللي تبين واجهتها
    const BLD = {
        A: { poly: [[560, 400], [920, 400], [920, 560], [560, 560]], share: 0, rects: [[560, 400, 920, 560]], pin: [690, 498], yaw: -30 },
        B: { poly: [[560, 275], [700, 275], [700, 335], [780, 335], [780, 275], [920, 275], [920, 400], [560, 400]], share: 6, rects: [[560, 335, 920, 400], [560, 275, 700, 335], [780, 275, 920, 335]], pin: [856, 322], yaw: -118 },
        C: { poly: [[90, 70], [400, 70], [400, 160], [90, 160]], share: -1, rects: [[90, 70, 400, 160]], pin: [245, 115], yaw: -26 },
        D: { poly: [[500, 60], [810, 60], [810, 160], [500, 160]], share: -1, rects: [[500, 60, 810, 160]], pin: [655, 110], yaw: -56 }
    };
    const NIGHT = {
        land: '#0e1522', grid: '#1a263b', plate: '#17443a', plate2: '#1f5a4a', curb: '#4a5a7c', road: '#2a3650', street: '#1e2942', dash: '#a9b8d6', zebra: '#90a1c4', plaza: '#3a4866', path: '#4b5a7a', ring: '#7f90b4', water: '#38c6f0',
        wall: '#4b5876', slab: '#7a8ab0', deck: '#414e70', unit: '#66759b', win: ['#ffd08a', '#ffdca4', '#ffc46e'], cool: '#8fdcff', off: '#28344f', door: '#ffe2ae', glass: '#79dcff', mull: '#33405e',
        tree: '#2f8a62', tree2: '#46a878', trunk: '#6a5442', palm: '#3fa877', hedge: '#256b51', gaz: '#e08d6c', post: '#9fb0d2', gate: '#5f6d90', hi: '#ffffff', tail: '#ff5a5f', car: ['#c9d4ea', '#4f7fd6', '#d8615f'], tire: '#141b2b', bus: '#f2c14e',
        wood: '#b98a5e', leg: '#4a5878', hair: '#3a2c2a', skin: ['#f3c29b', '#dfa577'], wear: ['#38d6f5', '#ffc14d', '#ff8fc0', '#f2f6ff', '#a994ff', '#5be3a6'], cap: '#6573e6', petal: ['#ff8fb8', '#ffd166', '#c9b6ff'],
        amb: [.54, .59, .7], sun: [.42, .44, .5], id: { A: '#fbbf24', B: '#22d3ee', C: '#34d399', D: '#a78bfa' }, shadow: .62, warm: [.62, .44, .2], cold: [.12, .5, .66], fog: [.035, .05, .085, .62]
    };
    const DAY = {
        land: '#e4ebf4', grid: '#d3dcea', plate: '#c3e6b2', plate2: '#b0dc9d', curb: '#ffffff', road: '#cbd3e0', street: '#c6cfdd', dash: '#ffffff', zebra: '#ffffff', plaza: '#f3eee3', path: '#fffaf0', ring: '#ffffff', water: '#6ecbf3',
        wall: '#ffffff', slab: '#ffffff', deck: '#dde5f0', unit: '#f3f6fa', win: ['#7db0e6', '#8dbbec', '#6fa3dc'], cool: '#9cc8f2', off: '#86b3e2', door: '#4d7db0', glass: '#8fcdf6', mull: '#ffffff',
        tree: '#5fb85c', tree2: '#86d074', trunk: '#a98b6d', palm: '#57b364', hedge: '#79c56b', gaz: '#f39a78', post: '#c3ccd8', gate: '#ffffff', hi: '#ffffff', tail: '#ef4444', car: ['#ffffff', '#5b8def', '#f0736f'], tire: '#55617a', bus: '#ffc94d',
        wood: '#c99a6b', leg: '#5d6c8c', hair: '#4a3730', skin: ['#f6c6a0', '#dda37a'], wear: ['#22b8dc', '#f7a823', '#f0669f', '#ffffff', '#8b6cf0', '#2dbd85'], cap: '#5264dd', petal: ['#ff7fae', '#ffc23d', '#b79bff'],
        amb: [.66, .7, .78], sun: [.42, .39, .32], id: { A: '#f59e0b', B: '#06b6d4', C: '#10b981', D: '#8b5cf6' }, shadow: .34, warm: [0, 0, 0], cold: [0, 0, 0], fog: [.89, .92, .96, .66]
    };
    // اللي يتحركون (الشارع والطلاب). p = الطريق، v = السرعة، s = وين يبدي، k = شنو. الرقم بالقائمة = رقمه بالمظلل (uniform mv)
    const bez = (a, b, c, d) => Array.from({ length: 15 }, (_, k) => { const t = k / 14, u = 1 - t; return [0, 1].map(q => u * u * u * a[q] + 3 * u * u * t * b[q] + 3 * u * t * t * c[q] + t * t * t * d[q]); });
    const PARK = [...bez([430, 330], [300, 326], [168, 352], [172, 440]), ...bez([172, 440], [176, 520], [236, 520], [232, 548]).slice(1), ...bez([232, 548], [226, 600], [300, 650], [430, 652]).slice(1)];
    const MOVE = [
        { k: 'car', c: 0, v: 86, s: 360, p: [[-170, 808], [1170, 808]] }, { k: 'bus', v: 62, s: 960, p: [[-170, 808], [1170, 808]] }, { k: 'car', c: 1, v: 94, s: 420, p: [[1170, 846], [-170, 846]] },
        { k: 0, c: 0, v: 21, s: 800, p: [[-150, 777], [470, 777], [494, 758], [494, 668], [520, 648], [716, 647], [740, 624], [740, 552]] },              // من البوابة للعمادة
        { k: 1, c: 2, v: 18, s: 150, p: [[750, 552], [750, 640], [728, 660], [512, 662], [484, 684], [484, 762], [500, 777], [1130, 777]] },          // طالعة من العمادة
        { k: 0, c: 1, v: 20, s: 190, p: [[655, 154], [655, 190], [636, 203], [264, 203], [245, 188], [245, 154]] },                                   // من القسم للمختبرات
        { k: 1, c: 4, v: 19, s: 470, p: [[255, 154], [255, 196], [280, 214], [418, 214], [440, 238], [440, 762], [426, 777], [-150, 777]] },
        { k: 0, c: 5, v: 17, s: 120, p: [...PARK, [437, 640], [437, 342], PARK[0]] }, { k: 1, c: 3, v: 16, s: 640, p: [PARK[0], [443, 342], [443, 640], ...PARK.slice().reverse()] },
        { k: 0, c: 3, v: 16, s: 30, p: Array.from({ length: 33 }, (_, k) => [222 + 35 * Math.cos(k * Math.PI / 16), 494 + 35 * Math.sin(k * Math.PI / 16)]) },
        { k: 1, c: 0, v: 17, s: 250, p: [[792, 604], [792, 700], [806, 715], [906, 715], [921, 700], [921, 604], [906, 586], [806, 586], [792, 604]] }
    ].map(m => { m.d = [0]; m.p.forEach((a, i) => { if (i) m.d.push(m.d[i - 1] + Math.hypot(a[0] - m.p[i - 1][0], a[1] - m.p[i - 1][1])); }); return m; });
    const MV = new Float32Array(MOVE.length * 4);
    // مكان كل واحد واتجاهه بعد t ثانية: يمشي على طريقه وإذا خلص يرجع من الأول
    function walk(t) {
        const on = (m, s) => { let i = 1; while (i < m.d.length - 1 && m.d[i] < s) i++; const a = m.p[i - 1], b = m.p[i], k = (s - m.d[i - 1]) / (m.d[i] - m.d[i - 1] || 1); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; };
        MOVE.forEach((m, i) => { const l = m.d[m.d.length - 1], s = (m.s + m.v * t) % l, a = on(m, Math.max(0, s - 4)), b = on(m, Math.min(l, s + 4)), p = on(m, s), h = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; MV.set([p[0], p[1], (b[0] - a[0]) / h, (b[1] - a[1]) / h], i * 4); });
        return MV;
    }
    const hex = h => [1, 3, 5].map(k => parseInt(h.substr(k, 2), 16)), clamp = t => Math.min(1, Math.max(0, t)), lerp = (a, b, t) => a + (b - a) * t;
    const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
    const LEN = Math.hypot(...SUN), L = SUN.map(v => v / LEN);

    // ===== المشهد: كل شي يتحوّل لمثلثات بكتلة وحدة. الترتيب: الأرض، ثم الأجسام، ثم التوهج =====
    function build(night) {
        const src = night ? NIGHT : DAY, T = {};
        for (const k in src) T[k] = typeof src[k] === 'string' ? hex(src[k]) : typeof src[k][0] === 'string' ? src[k].map(hex) : src[k];
        T.id = {}; IDS.forEach(b => { T.id[b] = hex(src.id[b]); });
        const buf = new ArrayBuffer(30000 * 20), F = new Float32Array(buf), U = new Uint8ClampedArray(buf), I = new Uint16Array(72000), ON = night ? 255 : 0;   // كل نقطة 20 بايت: المكان (3 أرقام)، اللون ورقم المتحرك (255 = ثابت)، ورقم البناية والطابق والضوء والأرض
        let nv = 0, ni = 0, id = 0, fl = 0, em = 0, gd = 0, seed = 7;                    // رقم البناية، الطابق، ضوء ذاتي، أرض
        const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        let ox = 0, oy = 0, cs = 1, sn = 0, mv = 255;                                    // مكان الشي اللي ينرسم هسه واتجاهه، ورقمه إذا يتحرك
        const place = (x, y, deg, f) => { ox = x; oy = y; cs = Math.cos(deg * RAD); sn = Math.sin(deg * RAD); f(); ox = oy = sn = 0; cs = 1; };
        const v = (x, y, z, c) => { const f = nv * 5, u = nv * 20 + 12; F[f] = ox + x * cs - y * sn; F[f + 1] = oy + x * sn + y * cs; F[f + 2] = z; U[u] = c[0]; U[u + 1] = c[1]; U[u + 2] = c[2]; U[u + 3] = mv; U[u + 4] = id; U[u + 5] = fl; U[u + 6] = em; U[u + 7] = gd; return nv++; };
        const tri = (a, b, c) => { I[ni++] = a; I[ni++] = b; I[ni++] = c; };
        const quad = (a, b, c, d, ca, cb, cc, cd) => { const i = v(a[0], a[1], a[2], ca), j = v(b[0], b[1], b[2], cb || ca), k = v(c[0], c[1], c[2], cc || ca), l = v(d[0], d[1], d[2], cd || ca); tri(i, j, k); tri(i, k, l); };
        const lit = (c, nx, ny, nz) => { const d = Math.max(0, (nx * cs - ny * sn) * L[0] + (nx * sn + ny * cs) * L[1] + nz * L[2]); const a = T.amb, s = T.sun, e = d * 1.15; return [c[0] * (a[0] + s[0] * e), c[1] * (a[1] + s[1] * e), c[2] * (a[2] + s[2] * e)]; };
        const fan = (pts, z, c, cc) => { let x = 0, y = 0; pts.forEach(p => { x += p[0]; y += p[1]; }); const o = v(x / pts.length, y / pts.length, z, cc || c), f = pts.map(p => v(p[0], p[1], z, c)); f.forEach((a, i) => tri(o, a, f[(i + 1) % f.length])); };
        const rr = (x, y, w, h, r) => { const o = []; [[x + w - r, y + r, -90], [x + w - r, y + h - r, 0], [x + r, y + h - r, 90], [x + r, y + r, 180]].forEach(([cx, cy, a]) => { for (let k = 0; k <= 6; k++) o.push([cx + r * Math.cos((a + k * 15) * RAD), cy + r * Math.sin((a + k * 15) * RAD)]); }); return o; };
        const disc = (x, y, r, n) => Array.from({ length: n }, (_, k) => [x + r * Math.cos(k / n * 2 * Math.PI), y + r * Math.sin(k / n * 2 * Math.PI)]);
        const rect = (x, y, w, h, c, z) => quad([x, y, z || 0], [x + w, y, z || 0], [x + w, y + h, z || 0], [x, y + h, z || 0], c);
        const ribbon = (pts, w, c) => { const s = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * w / 2, ny = (b[0] - a[0]) / l * w / 2; return [v(p[0] + nx, p[1] + ny, 0, c), v(p[0] - nx, p[1] - ny, 0, c)]; }); for (let i = 1; i < s.length; i++) { tri(s[i - 1][0], s[i - 1][1], s[i][1]); tri(s[i - 1][0], s[i][1], s[i][0]); } };
        // زاوية مدوّرة بين شارعين
        const fillet = (x, y, sx, sy, r, c) => { const o = v(x, y, 0, c); let p = -1; for (let k = 0; k <= 7; k++) { const a = k / 7 * Math.PI / 2, q = v(x + sx * r * (1 - Math.sin(a)), y + sy * r * (1 - Math.cos(a)), 0, c); if (p >= 0) tri(o, p, q); p = q; } };
        const box = (x0, y0, x1, y1, z0, z1, c, top) => {
            [[x0, y1, x1, y1, 0, 1], [x1, y1, x1, y0, 1, 0], [x1, y0, x0, y0, 0, -1], [x0, y0, x0, y1, -1, 0]].forEach(([ax, ay, bx, by, nx, ny]) => { const k = lit(c, nx, ny, 0), d = mul(k, .84); quad([ax, ay, z0], [bx, by, z0], [bx, by, z1], [ax, ay, z1], d, d, k, k); });
            rect(x0, y0, x1 - x0, y1 - y0, lit(top || c, 0, 0, 1), z1);
        };

        // ---- الأرض ----
        gd = 255;
        rect(-900, -900, 2800, 2800, T.land);
        for (let k = -640; k <= 1640; k += 60) { rect(k - .7, -900, 1.4, 2800, T.grid); rect(-900, k - .7, 2800, 1.4, T.grid); }
        rect(-900, 786, 2800, 84, T.curb); rect(-900, 792, 2800, 72, T.street);
        fan(rr(30, 28, 940, 732, 46), 0, T.plate, mix(T.plate, T.plate2, .7));
        // الشارع الداخلي: من البوابة للشمال، وبعدين يمين ويسار قدّام C و D
        const road = (g, c) => { fan(rr(70 - g, 190 - g, 782 + 2 * g, 72 + 2 * g, 36 + g), 0, c); rect(434 - g, 226, 72 + 2 * g, 570, c); fillet(434 - g, 262 + g, -1, 1, 34, c); fillet(506 + g, 262 + g, 1, 1, 34, c); };
        road(6, T.curb); fillet(428, 786, -1, -1, 40, T.curb); fillet(512, 786, 1, -1, 40, T.curb);
        road(0, T.road); fillet(434, 792, -1, -1, 40, T.street); fillet(506, 792, 1, -1, 40, T.street); rect(434, 760, 72, 40, T.street);
        // الأرصفة قدّام البنايات والساحة
        rect(90, 160, 310, 24, T.path); rect(500, 160, 310, 24, T.path); fan(rr(548, 562, 384, 170, 26), 0, T.plaza); rect(512, 632, 60, 30, T.plaza); rect(700, 268, 80, 68, T.plaza);
        fan(rr(580, 594, 112, 112, 24), 0, T.plate, T.plate2); fan(rr(800, 594, 112, 112, 24), 0, T.plate, T.plate2);
        // الحديقة: ممرات ونافورة
        fan(rr(58, 282, 354, 446, 44), 0, T.plate2, mix(T.plate2, T.tree2, .22));
        ribbon(PARK, 13, T.path);
        ribbon(bez([222, 500], [180, 476], [110, 420], [86, 300]), 11, T.path);
        [[222, 494, 44], [292, 612, 24], [450, 118, 26], [856, 650, 25]].forEach(([x, y, r]) => fan(disc(x, y, r, 28), 0, T.path)); fan(rr(590, 604, 92, 92, 20), 0, T.path);
        // الورد: حول النافورة، وعلى حافات الحديقة والحدائق الصغيرة
        const bloom = (x, y, k) => fan(disc(x, y, 2.7, 5), 0, T.petal[k % 3], T.hi);
        for (let k = 0; k < 20; k++) bloom(222 + 50 * Math.cos(k * 18 * RAD), 494 + 50 * Math.sin(k * 18 * RAD), k);
        for (let k = 0; k < 11; k++) { bloom(806 + k * 10, 600, k); bloom(806 + k * 10, 701, k + 1); } for (let k = 0; k < 9; k++) { bloom(400, 366 + k * 11, k); bloom(400, 500 + k * 11, k + 2); }
        // الخطوط
        for (let y = 288; y < 700; y += 38) rect(468.4, y, 3.2, 19, T.dash);
        for (let x = 104; x < 830; x += 38) if (x < 402 || x > 520) rect(x, 224.4, 19, 3.2, T.dash);
        for (let x = -520; x < 1500; x += 46) if (x < 410 || x > 512) rect(x, 826.4, 24, 3.2, T.dash);
        for (let x = 441; x < 500; x += 11.4) rect(x, 762, 5.6, 26, T.zebra);
        const nGround = ni;

        // ---- الأجسام ----
        gd = 0;
        const top = c => lit(c, 0, 0, 1);
        // النافورة
        const cyl = (x, y, r, z0, z1, c, n, r1) => { const q = disc(x, y, r, n), w = r1 == null ? q : disc(x, y, r1, n); q.forEach((a, i) => { const j = (i + 1) % n, b = q[j], nx = (a[0] + b[0]) / 2 - x, ny = (a[1] + b[1]) / 2 - y, l = Math.hypot(nx, ny), k = lit(c, nx / l, ny / l, 0), d = mul(k, .86); quad([a[0], a[1], z0], [b[0], b[1], z0], [w[j][0], w[j][1], z1], [w[i][0], w[i][1], z1], d, d, k, k); }); fan(w, z1, top(c)); };
        const pool = (r, z, k) => { em = ON; fan(disc(222, 494, r, 24), z, T.water, mix(T.water, T.hi, k)); em = 0; };
        cyl(222, 494, 25, 0, 6, T.ring, 24); pool(20, 6.4, .45); cyl(222, 494, 4, 6, 17, T.ring, 10); pool(8.5, 17.4, .7);
        // الأشجار: كرة ناعمة على ساق، ونخيل على جانبي الشارع
        const ball = (x, y, z, r, c, n = 9, m = 5, tall = 1.06, lo = -80) => {
            const g = []; for (let j = 0; j <= m; j++) { const a = (lo + j / m * (90 - lo)) * RAD, row = []; for (let i = 0; i < n; i++) { const t = i / n * 2 * Math.PI, nx = Math.cos(a) * Math.cos(t), ny = Math.cos(a) * Math.sin(t), nz = Math.sin(a); row.push(v(x + r * nx, y + r * ny, z + r * tall * nz, mul(lit(c, nx, ny, nz), .95 + .15 * nz))); } g.push(row); }
            for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const k = (i + 1) % n; tri(g[j][i], g[j][k], g[j + 1][k]); tri(g[j][i], g[j + 1][k], g[j + 1][i]); }
        };
        const trees = [], tree = (x, y, r) => { trees.push([x, y, r * .95, r * 1.7]); const h = r * .62, k = .9 + rnd() * .2, c = mix(T.tree, T.tree2, rnd()); box(x - 1.5, y - 1.5, x + 1.5, y + 1.5, 0, h + 3, T.trunk); ball(x, y, h + r * .9, r, mul(c, k)); };
        const palm = (x, y) => {
            const h = 33 + rnd() * 7, a0 = rnd() * 40, n = 9; trees.push([x, y, 10, h]);
            [[1.9, 0], [1.5, h * .5], [1.3, h]].reduce((a, b) => { const q = disc(x, y, a[0], 5), w = disc(x, y, b[0], 5); q.forEach((s, i) => { const j = (i + 1) % 5; quad([s[0], s[1], a[1]], [q[j][0], q[j][1], a[1]], [w[j][0], w[j][1], b[1]], [w[i][0], w[i][1], b[1]], lit(T.trunk, (s[0] - x) / a[0], (s[1] - y) / a[0], 0)); }); return b; });
            for (let i = 0; i < n; i++) {
                const t = (a0 + i * 360 / n) * RAD, dx = Math.cos(t), dy = Math.sin(t), at = (d, z, s) => [[x + dx * d - dy * s, y + dy * d + dx * s, z], [x + dx * d + dy * s, y + dy * d - dx * s, z]], c = lit(T.palm, dx * .35, dy * .35, .9), lo = mul(c, .82), hi = mul(c, 1.08), en = mul(c, .9);
                const a = at(.5, h, 1), b = at(6, h + 4.6, 2.9), d = at(12, h + 1.6, 2.3), e = at(16.5, h - 5, .3);
                quad(a[0], a[1], b[1], b[0], lo, lo, c, c); quad(b[0], b[1], d[1], d[0], c, c, hi, hi); quad(d[0], d[1], e[1], e[0], hi, hi, en, en);
            }
        };
        for (let y = 306; y <= 706; y += 57) { palm(417, y); palm(523, y); }
        [[98, 330, 13], [150, 308, 11], [206, 322, 13], [268, 306, 11], [334, 306, 12], [92, 412, 13], [130, 462, 15], [92, 540, 13], [128, 604, 15], [94, 680, 13], [152, 700, 11], [214, 690, 14], [272, 702, 11], [342, 698, 13], [368, 574, 13], [350, 470, 14], [296, 412, 15], [372, 392, 11], [228, 392, 12], [172, 566, 13], [300, 520, 12],
            [600, 612, 9], [672, 612, 9], [600, 690, 9], [672, 690, 9], [820, 612, 9], [892, 612, 9], [820, 690, 9], [892, 690, 9], [424, 82, 10], [474, 150, 9], [860, 84, 14], [902, 122, 12], [868, 158, 10], [936, 70, 10], [62, 104, 10], [62, 158, 11], [60, 212, 10]].forEach(t => tree(...t));
        for (let y = 250; y <= 716; y += 58) tree(946, y, 10);
        for (let x = 44; x <= 980; x += 104) tree(x, 892, 9);
        // سياج أخضر واطي حوالي الجامعة، وفتحته عند البوابة
        const ring = g => { const p = rr(34 + g, 32 + g, 932 - 2 * g, 724 - 2 * g, 42 - g), k = 13; return [[584, 756 - g], ...p.slice(7, 14).reverse(), ...p.slice(0, 7).reverse(), ...p.slice(21).reverse(), ...p.slice(k + 1, 21).reverse(), [356, 756 - g]]; }, ho = ring(0), hi = ring(7), ht = mix(T.hedge, T.tree2, .5);
        for (let i = 1; i < ho.length; i++) [[ho[i], ho[i - 1], hi[i - 1], hi[i]], [hi[i - 1], hi[i], ho[i], ho[i - 1]]].forEach(([a, b, c, d], k) => {
            const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, q = lit(T.hedge, (b[1] - a[1]) / l, -(b[0] - a[0]) / l, 0); quad([a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], 8], [a[0], a[1], 8], q); if (!k) quad([a[0], a[1], 8], [b[0], b[1], 8], [c[0], c[1], 8], [d[0], d[1], 8], top(ht));
        });
        // البوابة: غرفتا حراسة وعمودان وسقف بخط ضوء
        [[356, 734, 404, 768], [536, 734, 584, 768]].forEach(([a, b, c, d]) => { box(a, b, c, d, 0, 24, T.gate); em = ON; quad([a + 10, d + .5, 7], [c - 10, d + .5, 7], [c - 10, d + .5, 17], [a + 10, d + .5, 17], T.win[0]); em = 0; });
        box(406, 742, 418, 760, 0, 44, T.gate); box(522, 742, 534, 760, 0, 44, T.gate); box(402, 740, 538, 762, 44, 51, T.gate); em = ON; quad([402, 762.5, 45.6], [538, 762.5, 45.6], [538, 762.5, 48.6], [402, 762.5, 48.6], T.water); em = 0;
        // سيارات وباص: هيكل وزجاج وعجلات، والأضوية تشتغل بالليل
        const lights = (l, w, z) => { em = ON; box(l, -w, l + .8, w, z, z + 2, T.hi); box(-l - .8, -w, -l, w, z, z + 2, T.tail); em = 0; }, tires = (l, w) => [-l, l].forEach(q => box(q - 2.6, -w, q + 2.6, w, 0, 4.4, T.tire));
        const car = c => { tires(8.6, 6.8); box(-15, -6.5, 15, 6.5, 2, 7.5, c); box(-9, -5.5, 8, 5.5, 7.5, 12.5, T.mull, c); lights(15, 5.5, 4); };
        const bus = () => { tires(14, 8); box(-24, -7.8, 24, 7.8, 2.4, 19, T.hi, T.hi); box(-24.2, -8, 24.2, 8, 5, 8.6, T.bus); em = ON && 120; box(-22, -8, 24.3, 8, 11, 16.4, mix(T.glass, T.mull, night ? .35 : 0)); em = 0; lights(24, 6.5, 3); };
        place(300, 208, 180, () => car(T.car[1])); place(452, 560, 270, () => car(T.car[0]));

        // ---- الناس: طالب أو طالبة (g = 1)، واقف أو يمشي أو قاعد (sit)، وبعضهم حامل جنطة ----
        const crowd = [], person = (g, w, sit, bag) => {
            const c = T.wear[w % 6], skin = T.skin[(w >> 1) % 2], z = sit ? -2.2 : 0;
            if (sit) { box(-.6, -2, 4.2, 2, 4.1, 6, g ? c : T.leg); box(3, -1.9, 4.4, 1.9, 0, 4.4, g ? c : T.leg); } else if (g) cyl(0, 0, 3, 0, 8, c, 7, 2.2); else { box(.1, -1.9, 2, -.2, 0, 6, T.leg); box(-1.6, .2, .3, 1.9, 0, 6, T.leg); }
            ball(0, 0, 8.7 + z, 2.6, g ? mul(c, 1.04) : c, 7, 3, 1.45);
            if (g) { ball(-.55, 0, 14 + z, 2.55, T.wear[(w + 3) % 6], 7, 3); ball(.75, 0, 13.9 + z, 1.85, skin, 6, 3); } else { ball(0, 0, 13.8 + z, 2.2, skin, 7, 3); ball(-.35, 0, 14.2 + z, 2.4, T.hair, 7, 2, 1, 8); }
            if (bag) box(-4.4, -1.7, -2.1, 1.7, 7 + z, 11.6 + z, T.wear[(w + 2) % 6]);
        }, stand = (x, y, deg, g, w, bag) => { crowd.push([x, y, 6]); place(x, y, deg, () => person(g, w, 0, bag)); };
        const bench = (x, y, deg, ...who) => { crowd.push([x, y, 9]); place(x, y, deg, () => { box(-1.8, -9, 2.6, 9, 3.4, 4.4, T.wood); box(-2.8, -9, -1.8, 9, 4.4, 9.5, T.wood); [-7, 6].forEach(q => box(-1.6, q, 2.2, q + 1.2, 0, 3.4, T.post)); }); who.forEach(([d, g, w]) => { const a = deg * RAD; place(x - d * Math.sin(a), y + d * Math.cos(a), deg, () => person(g, w, 1)); }); };
        // واقفين يسولفون: قدّام العمادة، وعند المختبرات والقسم، وبالحديقة، وبين جناحي B
        [[706, 604, 25, 0, 0, 1], [716, 610, 215, 0, 3, 0], [708, 613, 300, 1, 2, 0], [772, 676, 200, 1, 4, 1], [762, 672, 20, 0, 1, 0], [300, 172, 90, 0, 5, 1], [309, 175, 190, 0, 1, 0], [196, 173, 60, 1, 0, 1], [598, 172, 100, 1, 5, 0], [607, 175, 170, 1, 2, 1], [716, 173, 80, 0, 4, 1],
            [724, 300, 0, 0, 1, 0], [734, 301, 180, 1, 3, 0], [752, 316, 250, 0, 0, 1], [262, 532, 210, 0, 4, 0], [254, 536, 300, 1, 0, 0], [286, 560, 150, 1, 5, 1], [330, 346, 100, 0, 2, 1], [512, 700, 180, 0, 3, 1], [530, 778, 100, 0, 0, 0]].forEach(q => stand(...q));
        // الكراسي: حول النافورة، وعلى ممر الحديقة، وبالحديقة الصغيرة
        bench(222, 456, 90, [-3.6, 0, 1], [3.6, 1, 2]); bench(259, 482, 198, [2, 1, 4]); bench(188, 516, -34); bench(332, 664, 262, [-3.4, 0, 0], [3.4, 0, 5]); bench(300, 316, 82, [0, 1, 0]); bench(830, 626, 40, [-3.5, 1, 1], [3.5, 1, 5]); bench(882, 676, 222, [0, 0, 4]);
        // الكافتيريا: كشك بمظلة مخططة وكوب فوقه، وطاولات بمظلات ملونة
        place(636, 617, 0, () => {
            box(-17, -7, 17, 6, 0, 13, T.wall); em = night ? 225 : 0; quad([-13, 6.4, 5.4], [13, 6.4, 5.4], [13, 6.4, 11.6], [-13, 6.4, 11.6], T.win[0], T.win[0], T.win[1], T.win[1]); em = 0; box(-14, 6, 14, 8.4, 4.2, 5.4, T.wood);
            for (let k = 0; k < 8; k++) { const a = -18 + k * 4.5, c = k % 2 ? T.hi : T.petal[0], t = lit(c, 0, .5, .8), d = mul(t, .86); quad([a, 6, 15.4], [a + 4.5, 6, 15.4], [a + 4.5, 15, 11.8], [a, 15, 11.8], t, t, d, d); }
            box(-18, -8, 18, 6, 13, 15.4, T.hi); cyl(0, -1, 2.3, 15.4, 22.4, T.hi, 9, 3.3); fan(disc(0, -1, 2.7, 9), 22.6, mul(T.wood, .7));
        });
        const parasol = (x, y, c, ...who) => { crowd.push([x + 4, y - 5, 15]); place(x, y, 0, () => {
            box(-.6, -.6, .6, .6, 0, 20, T.post); cyl(0, 0, 4.6, 5.4, 6.4, T.hi, 9);
            for (let k = 0; k < 8; k++) { const a = k * 45 * RAD, b = a + 45 * RAD, m = a + 22.5 * RAD, q = lit(k % 2 ? T.hi : c, Math.cos(m) * .5, Math.sin(m) * .5, .85), e = mul(q, .88); tri(v(11.5 * Math.cos(a), 11.5 * Math.sin(a), 15.6, e), v(11.5 * Math.cos(b), 11.5 * Math.sin(b), 15.6, e), v(0, 0, 21.5, q)); }
        }); who.forEach(([deg, g, w]) => { const a = deg * RAD, X = x - 8.6 * Math.cos(a), Y = y - 8.6 * Math.sin(a); place(X, Y, deg, () => { cyl(0, 0, 2, 0, 4, T.wood, 6); person(g, w, 1); }); }); };
        parasol(612, 652, T.id.B, [20, 0, 1], [200, 1, 3]); parasol(646, 646, T.id.A, [80, 0, 4]); parasol(664, 674, T.id.D, [-30, 1, 5], [150, 1, 0]); parasol(626, 682, T.id.C, [100, 0, 2]); stand(628, 634, 270, 0, 3, 1); stand(643, 633, 262, 1, 1, 0);
        // لوحة دلالة عند التقاطع: سهم بلون كل بناية
        place(519, 252, 0, () => { box(-1, -1, 1, 1, 0, 30, T.post); }); [['D', -50, 25], ['C', 188, 20], ['B', 24, 15], ['A', 58, 10]].forEach(([b, deg, z]) => place(519, 252, deg, () => { const c = T.id[b]; em = ON && 150; box(1, -.7, 15, .7, z, z + 4.4, c); quad([15, 0, z - 1], [19, 0, z + 2.2], [15, 0, z + 5.4], [15, 0, z + 2.2], c); em = 0; }));
        // المتحركين: ينبنون بنقطة الأصل والمظلل يوديهم لمكانهم
        MOVE.forEach((m, i) => { mv = i; if (m.k === 'car') car(T.car[m.c]); else if (m.k === 'bus') bus(); else person(m.k, m.c, 0, i % 2); }); mv = 255;
        // الاستراحات: مظلات هرمية
        [[450, 118], [292, 612], [856, 650]].forEach(([x, y]) => {
            const r = 17; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => box(x + a * 12 - .8, y + b * 12 - .8, x + a * 12 + .8, y + b * 12 + .8, 0, 15, T.post));
            [[-1, 1, 1, 1, 0, 1], [1, 1, 1, -1, 1, 0], [1, -1, -1, -1, 0, -1], [-1, -1, -1, 1, -1, 0]].forEach(([a, b, c, d, nx, ny]) => { const k = lit(T.gaz, nx * .6, ny * .6, .8), e = mul(k, .88), i = v(x + a * r, y + b * r, 15, e), j = v(x + c * r, y + d * r, 15, e), o = v(x, y, 29, k); tri(i, j, o); });
        });
        // أعمدة الإنارة
        const lamps = []; for (let y = 334; y <= 700; y += 114) lamps.push([428, y], [512, y]); for (let x = 130; x <= 400; x += 130) lamps.push([x, 268]); for (let x = 570; x <= 830; x += 130) lamps.push([x, 268]);
        lamps.forEach(([x, y]) => { box(x - .8, y - .8, x + .8, y + .8, 0, 22, T.post); em = ON; box(x - 2.4, y - 2.4, x + 2.4, y + 2.4, 22, 25, night ? mul(T.win[1], 1.3) : T.hi); em = 0; });
        // رايات صغيرة على أعمدة الشارع بألوان البنايات
        lamps.slice(0, 8).forEach(([x, y], i) => { const c = mul(T.id[IDS[(i >> 1) % 4]], .95), d = mul(c, .8); em = ON && 90; quad([x, y + 1, 9], [x, y + 8, 9], [x, y + 8, 20], [x, y + 1, 20], d, d, c, c); em = 0; });

        // البنايات
        const glow = [];
        IDS.forEach((b, bi) => {
            const o = BLD[b], n = o.poly.length, C = T.id[b], out = i => { const a = o.poly[i], c = o.poly[(i + 1) % n], l = Math.hypot(c[0] - a[0], c[1] - a[1]); return [(c[1] - a[1]) / l, -(c[0] - a[0]) / l, l]; };
            const rim = o.poly.map((p, i) => { const e = out(i), q = out((i + n - 1) % n); return [p[0] - 6 * (e[0] + q[0]), p[1] - 6 * (e[1] + q[1])]; });
            id = bi + 1;
            for (let i = 0; i < n; i++) {
                const a = o.poly[i], c = o.poly[(i + 1) % n], [nx, ny, len] = out(i), ux = (c[0] - a[0]) / len, uy = (c[1] - a[1]) / len, k = lit(T.wall, nx, ny, 0), sunny = nx * L[0] + ny * L[1] > 0;
                const at = (s, z, d) => [a[0] + ux * s + nx * d, a[1] + uy * s + ny * d, z];
                const face = (s0, s1, z0, z1, d, c0, c1) => quad(at(s0, z0, d), at(s1, z0, d), at(s1, z1, d), at(s0, z1, d), c0, c0, c1 || c0, c1 || c0);
                const main = b === 'A' && i === 2, door = (b === 'C' || b === 'D') && i === 2, mid = len / 2;
                if (i !== o.share) {
                    const cnt = Math.max(1, Math.round((len - 14) / 19)), st = (len - 14) / cnt;
                    for (let f = 1; f <= 5; f++) {
                        fl = f; const z = (f - 1) * FL, g = .74 + f * .052;
                        face(0, len, f === 1 ? 0 : z + 2, z + FL + 2, 0, mul(k, g), mul(k, g + .052));
                        for (let q = 0; q < cnt; q++) {
                            const s = 7 + st * (q + .5), r = rnd(); if (main && Math.abs(s - mid) < 42 || door && f === 1 && Math.abs(s - mid) < 24) continue;
                            const on = night && r < .66, w = on ? (r < .07 ? T.cool : T.win[Math.floor(r * 40) % 3]) : night ? T.off : mul(T.win[Math.floor(r * 9) % 3], sunny ? 1.04 : .9);
                            em = on ? 255 : 5; face(s - st * .33, s + st * .33, z + 7.5, z + 19, .5, mul(w, .88), on ? w : mul(w, 1.12)); em = 0;
                        }
                        if (f < 5) face(0, len, z + FL + .6, z + FL + 2.6, .7, lit(T.slab, nx, ny, .2));
                    }
                    fl = 0; face(0, len, HB, HB + PARA, 0, mul(k, 1.02));
                    if (main) {   // مدخل العمادة: واجهة زجاج بطول أربع طوابق
                        const h = 4 * FL + 15; em = night ? 200 : 0; face(mid - 36, mid + 36, 3, h, 1, mul(T.glass, .92), mul(T.glass, night ? .55 : 1.1)); em = 0;
                        for (let q = -36; q <= 36; q += 14.4) face(mid + q - .8, mid + q + .8, 3, h, 1.6, T.mull); for (let f = 1; f < 5; f++) face(mid - 36, mid + 36, f * FL - .6, f * FL + 1.2, 1.7, T.mull);
                    }
                    if (main || door) { const w = main ? 46 : 26, p = at(mid - w, 0, 0), q = at(mid + w, 0, main ? 30 : 20); em = night ? 230 : 0; face(mid - w * .5, mid + w * .5, 0, 16, 2, T.door); em = 0; box(Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1]), 19, 23, T.gate, T.hi); }
                    const pv = out((i + n - 1) % n), nt = out((i + 1) % n), m = (j, e) => (j === o.share ? [nx * .72, ny * .72] : [(nx + e[0]) * .72, (ny + e[1]) * .72]); glow.push([a, c, m((i + n - 1) % n, pv), m((i + 1) % n, nt), nx, ny, C, id]);
                }
                // حافة السطح بلون البناية
                const r0 = rim[i], r1 = rim[(i + 1) % n]; em = ON; quad([a[0], a[1], HB + PARA], [c[0], c[1], HB + PARA], [r1[0], r1[1], HB + PARA], [r0[0], r0[1], HB + PARA], C); em = 0;
                quad([r0[0], r0[1], HB + PARA], [r1[0], r1[1], HB + PARA], [r1[0], r1[1], HB], [r0[0], r0[1], HB], mul(lit(T.wall, -nx, -ny, 0), .9));
            }
            o.rects.forEach(([x0, y0, x1, y1]) => rect(x0, y0, x1 - x0, y1 - y0, top(T.deck), HB));
            ({ A: [[592, 420, 640, 452, 15], [856, 508, 878, 530, 8], [826, 508, 848, 530, 8], [796, 508, 818, 530, 8]], B: [[712, 350, 756, 380, 13], [584, 292, 606, 314, 8], [614, 292, 636, 314, 8]], C: [[116, 86, 156, 112, 14], [340, 118, 362, 140, 8], [310, 118, 332, 140, 8]], D: [[750, 78, 788, 106, 14], [522, 116, 544, 138, 8], [552, 116, 574, 138, 8]] })[b]
                .forEach(q => box(q[0], q[1], q[2], q[3], HB, HB + q[4], T.unit));
            // مجسم يعرّف البناية: قبعة تخرج للعمادة، ودورق لمختبرات B، وبرق لمختبر الأسس C، ومعالج لقسم الهندسة D
            const z = HB;
            if (b === 'A') place(828, 452, 22, () => { cyl(0, 0, 15, z, z + 11, mul(T.cap, .86), 14); box(-25, -25, 25, 25, z + 11, z + 14.5, T.cap, mix(T.cap, T.hi, .16)); em = ON && 170; cyl(0, 0, 2.6, z + 14.5, z + 17, C, 8); box(0, -.9, 25.6, .9, z + 14.6, z + 15.6, C); box(24.6, -1.6, 27, 1.6, z + 1, z + 15.6, C); em = 0; });
            if (b === 'B') place(664, 352, 0, () => { em = ON && 190; cyl(0, 0, 20, z, z + 15, mul(C, .95), 16, 12.4); em = 0; cyl(0, 0, 12.4, z + 15, z + 27, mix(T.glass, T.hi, .55), 16, 5.6); cyl(0, 0, 5.6, z + 27, z + 38, mix(T.glass, T.hi, .7), 12); cyl(0, 0, 7.6, z + 38, z + 41, T.hi, 12); });
            if (b === 'C') place(182, 118, 26, () => { const P = [[4, 48], [-13, 21], [-2, 21], [-8, 0], [14, 28], [3, 28], [13, 48]], y = T.win[1], f = night ? [255, 206, 92] : [255, 186, 40], at = (k, d) => [P[k][0], d, z + 2 + P[k][1]]; em = ON && 215; [[0, 1, 2], [0, 2, 5], [0, 5, 6], [2, 3, 4], [2, 4, 5]].forEach(t => [4, -4].forEach(d => tri(...t.map(k => v(...at(k, d), f))))); P.forEach((_, k) => quad(at(k, 4), at((k + 1) % 7, 4), at((k + 1) % 7, -4), at(k, -4), mul(f, .78))); em = 0; });
            if (b === 'D') place(607, 106, 0, () => { [-10, 0, 10].forEach(q => { const c = T.petal[1]; box(q - 1.6, -23, q + 1.6, 23, z + 4, z + 6, c); box(-23, q - 1.6, 23, q + 1.6, z + 4, z + 6, c); }); box(-17, -17, 17, 17, z + 1, z + 9, mul(C, .8), mul(C, .92)); em = ON && 200; box(-8.5, -8.5, 8.5, 8.5, z + 9, z + 11, mix(C, T.hi, .55)); em = 0; });
        });
        const nObj = ni - nGround;

        // ---- التوهج (الغامق فقط): ضوء ناعم حوالي حواف السطوح ----
        if (night) glow.forEach(([a, b, ma, mb, nx, ny, C, g]) => {
            id = g; em = 255; const z = HB + PARA, c = mul(C, .5), h = mul(C, .3), e = mul(C, .32), o = [0, 0, 0], w = 24;
            quad([a[0], a[1], z], [b[0], b[1], z], [b[0], b[1], z + 15], [a[0], a[1], z + 15], c, c, o, o);
            quad([a[0], a[1], z], [b[0], b[1], z], [b[0] + mb[0] * w, b[1] + mb[1] * w, z - 5], [a[0] + ma[0] * w, a[1] + ma[1] * w, z - 5], h, h, o, o);
            quad([a[0] + nx, a[1] + ny, z], [b[0] + nx, b[1] + ny, z], [b[0] + nx, b[1] + ny, z - 34], [a[0] + nx, a[1] + ny, z - 34], e, e, o, o);
        });
        if (night) { id = 0; em = 255; MOVE.forEach((m, i) => { if (typeof m.k !== 'string') return; mv = i; const x = m.k === 'bus' ? 25 : 16, c = [96, 84, 56], o = [0, 0, 0]; quad([x, -5, .4], [x, 5, .4], [x + 52, 15, .4], [x + 52, -15, .4], c, c, o, o); }); mv = 255; }
        return { buf: buf.slice(0, nv * 20), ix: I.slice(0, ni), n: [nGround, nObj, ni - nGround - nObj], nv, T, trees, lamps, crowd, night };
    }

    // ===== خارطة الضوء: صورة صغيرة ناعمة تنولد مرة وحدة. أحمر = ظل، أخضر = ضوء دافي، أزرق = ضوء بارد =====
    function lightmap(S) {
        const N = 320, OFF = 1.5 * N, c = document.createElement('canvas'), g = c.getContext('2d', { alpha: false }), k = N / (2 * MAP.r), X = x => (x - MAP.x) * k + N / 2, Y = y => (y - MAP.y) * k + N / 2;
        c.width = c.height = N; g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.globalCompositeOperation = 'lighten';
        const soft = (pts, blur, col) => { g.save(); g.shadowColor = col; g.shadowBlur = blur * k * 2; g.shadowOffsetX = OFF; g.fillStyle = '#fff'; g.beginPath(); pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](X(p[0]) - OFF, Y(p[1]))); g.closePath(); g.fill(); g.restore(); };
        const blob = (x, y, r, col) => { const q = g.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), r * k); q.addColorStop(0, col); q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(X(x) - r * k, Y(y) - r * k, 2 * r * k, 2 * r * k); };
        IDS.forEach(b => BLD[b].rects.forEach(([x0, y0, x1, y1]) => {
            const f = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
            soft(hull([...f, ...f.map(([x, y]) => [x + SH[0] * HB, y + SH[1] * HB])]), 5, 'rgb(205,0,0)');
            soft(f, 17, S.night ? 'rgb(60,190,0)' : 'rgb(120,0,0)');
        }));
        S.trees.forEach(([x, y, r, h]) => blob(x + SH[0] * h * .7, y + SH[1] * h * .7, r * 1.75, 'rgb(150,0,0)'));
        [380, 560].forEach(x => soft([[x - 24, 737], [x + 24, 737], [x + 36, 721], [x + 36, 757], [x + 24, 768], [x - 24, 768]], 5, 'rgb(150,0,0)'));
        [[450, 118], [292, 612], [856, 650]].forEach(([x, y]) => blob(x + 9, y - 10, 27, 'rgb(150,0,0)')); S.crowd.forEach(([x, y, r]) => blob(x + 2, y - 2.5, r * 1.3, 'rgb(135,0,0)')); soft([[619, 612], [653, 612], [660, 600], [627, 600]], 4, 'rgb(150,0,0)');
        if (S.night) { S.lamps.forEach(([x, y]) => blob(x, y, 52, 'rgb(0,150,0)')); blob(222, 494, 78, 'rgb(0,0,190)'); blob(470, 762, 100, 'rgb(0,60,120)'); blob(740, 590, 90, 'rgb(0,60,120)'); blob(636, 646, 62, 'rgb(0,190,30)'); }
        return c;
    }
    // غلاف محدّب (للظلال)
    function hull(P) {
        const p = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
        const half = q => { const h = []; q.forEach(s => { while (h.length > 1 && cr(h[h.length - 2], h[h.length - 1], s) <= 0) h.pop(); h.push(s); }); h.pop(); return h; };
        return half(p).concat(half(p.reverse()));
    }

    const VS = `attribute vec3 p; attribute vec4 c, k; uniform mat4 m; uniform float g[5]; uniform vec4 s, fo, mv[NM]; uniform vec3 tc, o; varying vec3 v, w;
        void main() {
            int id = int(k.x * 255. + .5); float f = k.y * 255., e = k.z, on = abs(k.x * 255. - s.x) < .5 ? 1. : 0.;
            float n = c.a * 255.; vec3 q = p, r = c.rgb * mix(1., .16 + .84 * s.w, e); q.z *= g[id];
            if (n < float(NM)) { vec4 t = mv[int(n + .5)]; q.xy = vec2(q.x * t.z - q.y * t.w, q.x * t.w + q.y * t.z) + t.xy; }
            float fl = on * (f > .5 && abs(f - s.y) < .5 ? 1. : 0.);
            r = mix(r, mix(tc, vec3(1.), step(.01, e) * .66 + .1), fl * .9);
            v = mix(r * (1. + .08 * s.z * on), fo.rgb, fo.a * s.z * (1. - on));
            w = vec3(id > 0 ? vec2(0.) : (q.xy - o.xy) / o.z, k.w); gl_Position = m * vec4(q, 1.);
        }`.replace(/NM/g, MOVE.length);
    const FS = `precision mediump float; uniform sampler2D t; uniform vec4 h; uniform vec3 a, b; varying vec3 v, w;
        void main() {
            vec3 l = texture2D(t, w.xy * .5 + .5).rgb, c = mix(v, v * (1. - l.r * h.x * vec3(1., .93, .8)) + (a * l.g + b * l.b) * h.z, w.z);
            float f = 1. - smoothstep(.8, 1.14, length(w.xy)); gl_FragColor = vec4(c * f, f * h.y);
        }`;

    // ===== الرسّام: لوحة وحدة لكل التطبيق تنتقل بين الصفحات، فما تنبني من جديد كل مرة =====
    let G = null;
    const cache = {};
    function painter() {
        if (G) return G;
        const cv = document.createElement('canvas'), at = { alpha: true, antialias: true, premultipliedAlpha: true, stencil: false, powerPreference: 'low-power' };
        let gl = null; try { gl = cv.getContext('webgl', at) || cv.getContext('experimental-webgl', at); } catch (e) { /* ما مدعوم */ }
        if (!gl) return null;
        cv.className = 'c3-cv'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'خريطة الجامعة ثلاثية الأبعاد');
        const R = { cv, lost: false, night: null, U: null, S: null, redraw: null };
        R.setup = () => {
            const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; }, pr = gl.createProgram();
            gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
            ['p', 'c', 'k'].forEach((n, i) => gl.bindAttribLocation(pr, i, n)); gl.linkProgram(pr);
            if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return false;
            gl.useProgram(pr); R.U = {}; ['m', 'g', 's', 'fo', 'tc', 'o', 't', 'h', 'a', 'b', 'mv'].forEach(n => { R.U[n] = gl.getUniformLocation(pr, n); });
            gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
            [[3, gl.FLOAT, false, 0], [4, gl.UNSIGNED_BYTE, true, 12], [4, gl.UNSIGNED_BYTE, true, 16]].forEach(([n, t, z, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, z, 20, o); });
            gl.clearColor(0, 0, 0, 0); gl.depthFunc(gl.LEQUAL); gl.blendFunc(gl.ONE, gl.ONE); gl.uniform1i(R.U.t, 0); gl.uniform3f(R.U.o, MAP.x, MAP.y, MAP.r); R.night = null; return true;
        };
        // المشهد حسب الوضع (غامق أو فاتح)
        R.theme = night => {
            if (R.night === night) return; R.night = night;
            const S = R.S = cache[night] || (cache[night] = build(night)); if (!S.lm) S.lm = lightmap(S);
            gl.bufferData(gl.ARRAY_BUFFER, S.buf, gl.STATIC_DRAW); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, S.ix, gl.STATIC_DRAW);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, S.lm);
            [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(q => gl.texParameteri(gl.TEXTURE_2D, q[0], q[1]));
            gl.uniform3fv(R.U.a, S.T.warm); gl.uniform3fv(R.U.b, S.T.cold);
        };
        R.draw = (M, q) => {
            const U = R.U, S = R.S, [a, b, c] = S.n, tri = (n, o) => gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, o * 2);
            gl.viewport(0, 0, cv.width, cv.height); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
            gl.uniformMatrix4fv(U.m, false, M); gl.uniform4fv(U.mv, walk(q.time)); gl.uniform1fv(U.g, q.grow); gl.uniform4f(U.s, q.sel, q.floor, q.dim, q.lights); gl.uniform3fv(U.tc, q.tint); gl.uniform4f(U.h, S.T.shadow, 1, q.lights, 0); gl.uniform4fv(U.fo, S.T.fog);
            gl.disable(gl.DEPTH_TEST); tri(a, 0); gl.enable(gl.DEPTH_TEST); tri(b, a);
            if (c) { gl.enable(gl.BLEND); gl.depthMask(false); gl.uniform4f(U.h, 0, 0, 0, 0); gl.uniform4f(U.fo, 0, 0, 0, S.T.fog[3]); tri(c, a + b); gl.depthMask(true); gl.disable(gl.BLEND); }
        };
        if (!R.setup()) return null;
        // النظام يسحب الذاكرة من التطبيق وهو بالخلفية أحياناً: نبني من جديد لمن يرجع
        cv.addEventListener('webglcontextlost', e => { e.preventDefault(); R.lost = true; });
        cv.addEventListener('webglcontextrestored', () => { R.lost = !R.setup(); if (R.redraw) R.redraw(); });
        return (G = R);
    }

    function mount(host, opts) {
        opts = opts || {};
        const R = painter(), roles = opts.roles || {}, interactive = opts.interactive !== false;
        if (!R) { host.hidden = true; return null; }
        const { cv } = R, root = document.documentElement, motion = () => (window.Prefs ? window.Prefs.motionOn() : true);
        const lite = () => !!window.Prefs && window.Prefs.lite(), calm = () => lite() || (!!window.Prefs && window.Prefs.get('mapLife') === 'off');   // من الإعدادات: الوضع الخفيف، أو حركة الطلاب والسيارات
        host.classList.add('c3d'); host.innerHTML = ''; host.appendChild(cv);

        // ===== أسماء البنايات وأزرار التدوير: عناصر عادية فوق الرسم =====
        const pins = {}, near = (cur, t) => t + 360 * Math.round((cur - t) / 360);
        IDS.forEach(b => {
            const c = document.createElement(interactive ? 'button' : 'span'); c.className = 'c3-pin'; c.dataset.b = b; c.innerHTML = `<b>${b}</b><span></span>`; host.appendChild(c); pins[b] = c;
            if (interactive) { c.type = 'button'; c.setAttribute('aria-label', `البناية ${b}`); c.addEventListener('click', e => { e.stopPropagation(); if (opts.onPick) opts.onPick(b); }); }
        });
        const gate = document.createElement('span'); gate.className = 'c3-gate'; gate.textContent = 'البوابة'; host.appendChild(gate);
        let needle = null; if (!interactive) host.setAttribute('aria-hidden', 'true');
        if (interactive) {
            const ctl = document.createElement('div'); ctl.className = 'c3-ctl';
            ctl.innerHTML = `<button type="button" data-r="0" aria-label="الوضع الأصلي"><svg viewBox="0 0 24 24"><path class="n" d="M12 1.5l5 10.5H7z"/><path class="z" d="M12 22.5L7 12h10z"/></svg></button>
                <button type="button" data-r="-45" aria-label="تدوير لليسار"><svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 2.3-5.7M4 4v5h5"/></svg></button><button type="button" data-r="45" aria-label="تدوير لليمين"><svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5"/></svg></button>`;
            ctl.addEventListener('click', e => { const q = e.target.closest('[data-r]'); if (!q) return; e.stopPropagation(); turn(+q.dataset.r ? aim + +q.dataset.r : near(S.yaw, YAW0), 620); });
            host.appendChild(ctl); needle = ctl.querySelector('svg'); needle.classList.add('c3-n');
        }

        // ===== الكاميرا: كل مرة تختار البعد اللي يخلي الكل بالإطار مهما كانت زاوية الدوران =====
        const ALL = [[60, 60, 0], [900, 60, HB], [90, 70, HB], [920, 275, HB], [920, 560, 0], [920, 560, HB], [90, 160, 0], [62, 700, 0], [380, 768, 0], [580, 768, 0], [930, 720, 0], [810, 60, HB]];
        const PTS = { '': ALL }; IDS.forEach(b => { PTS[b] = [].concat(...BLD[b].poly.map(([x, y]) => [[x, y, 0], [x, y, HB + 10]])); });
        let clock = 0, life = 0, weak = 0, hold = 0, seen = true;   // وقت اللي يمشون (ثواني)، ولحد إمتى يمشون، وإذا الجهاز ضعيف يوكفون
        const S = { yaw: YAW0, z: 0, cov: 0, grow: [1, 1, 1, 1, 1], lights: 1, dim: 0 }, M = new Float32Array(16);
        let vw = 0, vh = 0, zm = 1, raf = 0, goal = '', from = null, run = 0, cur = null, W = null, active = null, level = 0, q = 1, slow = 0, lastT = 0, rest = 0, aim = YAW0, back = YAW0, dead = false;
        function fit(pts, yaw, el, tight) {
            const c = Math.cos(yaw * RAD), s = Math.sin(yaw * RAD), ce = Math.cos(el * RAD), se = Math.sin(el * RAD), asp = vw / vh;
            const o = [0, 1, 2].map(k => { const a = pts.map(p => p[k]); return (Math.min(...a) + Math.max(...a)) / 2; });
            const r = pts.map(p => { const x = p[0] - o[0], y = p[1] - o[1], z = p[2] - o[2], Y = x * s + y * c; return [x * c - y * s, ce * z - se * Y, ce * Y + se * z]; });
            const up = tight ? 44 : interactive ? 40 : 34, lo = (tight ? 20 : 12) * (S.cov > 90 ? .5 : 1) + S.cov, side = tight ? 34 : 10;   // حواف بالبكسل: مكان للأسماء فوق، وللنافذة جوه
            const wx = 2 * (1 - 2 * side / vw), wy = 2 * (1 - (up + lo) / vh); let D = 2600, b;
            for (let k = 0; k < 6; k++) { b = [9, -9, 9, -9]; r.forEach(p => { const w = D - p[2], x = FOV * p[0] / w / asp, y = FOV * p[1] / w; b = [Math.min(b[0], x), Math.max(b[1], x), Math.min(b[2], y), Math.max(b[3], y)]; }); D *= Math.max((b[1] - b[0]) / wx, (b[3] - b[2]) / wy); }
            return { o, D, x: -(b[0] + b[1]) / 2, y: (lo - up) / vh - (b[2] + b[3]) / 2 };
        }
        function camera() {
            const el = lerp(EL0, EL1, S.z), a = fit(PTS[goal], S.yaw, el, !!goal), v = from ? { o: from.o.map((n, k) => lerp(n, a.o[k], run)), D: lerp(from.D, a.D, run), x: lerp(from.x, a.x, run), y: lerp(from.y, a.y, run) } : a;
            const c = Math.cos(S.yaw * RAD), s = Math.sin(S.yaw * RAD), ce = Math.cos(el * RAD), se = Math.sin(el * RAD), [ox, oy, oz] = v.o, asp = vw / vh, n = v.D * .35, f = v.D + 1900;
            const rx = [c, -s, 0, -c * ox + s * oy], ry = [s, c, 0, -s * ox - c * oy], vy = [-se * ry[0], -se * ry[1], ce, -ce * oz - se * ry[3]], cw = [-ce * ry[0], -ce * ry[1], -se, v.D + se * oz - ce * ry[3]];
            const cx = rx.map((t, k) => t * FOV / asp + v.x * cw[k]), cy = vy.map((t, k) => t * FOV + v.y * cw[k]), cz = cw.map((t, k) => t * (f + n) / (f - n) - (k === 3 ? 2 * f * n / (f - n) : 0));
            for (let k = 0; k < 4; k++) { M[k * 4] = cx[k]; M[k * 4 + 1] = cy[k]; M[k * 4 + 2] = cz[k]; M[k * 4 + 3] = cw[k]; }
            cur = v; W = { cx, cy, cw, c, s, ce, se, v, asp };
        }
        const px = (x, y, z) => { const d = k => k[0] * x + k[1] * y + k[2] * z + k[3], w = d(W.cw); return [(d(W.cx) / w + 1) / 2 * vw, (1 - d(W.cy) / w) / 2 * vh]; };
        const put = (el, x, y, z) => { const p = px(x, y, z); el.style.transform = `translate3d(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px,0) translate(-50%,-100%)`; };

        function render() {
            raf = 0; if (dead || cv.parentNode !== host || !vw || R.lost) return;
            R.theme(root.dataset.theme !== 'light'); size(); camera();
            R.draw(M, { grow: S.grow, sel: active ? IDS.indexOf(active) + 1 : -1, floor: level, dim: S.dim, lights: S.lights, time: clock, tint: active ? R.S.T.id[active].map(n => n / 255) : [1, 1, 1] });
            IDS.forEach((b, k) => { const p = BLD[b].pin; put(pins[b], p[0], p[1], (HB + PARA + 4) * S.grow[k + 1]); });
            put(gate, 470, 751, 66); if (needle) needle.style.transform = `rotate(${S.yaw.toFixed(1)}deg)`;
            if (!host.classList.contains('ready')) host.classList.add('ready');
        }
        const draw = () => { if (!raf && !loop) raf = requestAnimationFrame(render); };
        // دقة الرسم: كاملة وهو واقف، وتقل وحدها أثناء الحركة إذا الجهاز ضعيف
        function size() { const k = Math.min((window.devicePixelRatio || 1) * zm, lite() ? 1.6 : 2.5) * q, w = Math.max(1, Math.round(vw * k)), h = Math.max(1, Math.round(vh * k)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } }
        function pace(now) {
            const d = now - lastT; lastT = now; clearTimeout(rest); rest = setTimeout(() => { if (q < 1) { q = 1; draw(); } }, 260);
            if (d > 200) return; slow = d > 36 ? slow + 1 : Math.max(0, slow - .5); if (slow > 4 && q > .45) { q *= .72; slow = 0; }
        }

        // ===== الحركة: كل حركة بقناة وحدها (الدوران، التقريب، طلوع البنايات)، ورسمة وحدة بكل لقطة =====
        const jobs = {}, ease = t => 1 - Math.pow(1 - t, 3); let loop = 0;
        function anim(ch, ms, f, done) {
            if (!motion()) { delete jobs[ch]; f(1, 1); if (done) done(); draw(); return; }
            jobs[ch] = { t0: performance.now(), ms, f, done }; if (!loop) { lastT = performance.now(); loop = requestAnimationFrame(step); }
        }
        // الطلاب والسيارات يمشون ms ثانية وبعدها يوكفون على هونهم. لوحدهم: 30 لقطة بالثانية تكفي، ويوكفون إذا الجهاز ضعيف أو الصفحة دتنسحب
        function live(ms) { if (!interactive || weak > 5 || !seen || !motion() || calm()) return; life = Math.max(life, performance.now() + ms); if (!loop && !dead) { lastT = performance.now(); loop = requestAnimationFrame(step); } }
        function step(now) {
            loop = 0; if (dead) return; const d = now - lastT, busy = (st && st.drag) || Object.keys(jobs).length, end = [];
            if (!busy && (d < 30 || now < hold)) { if (now < life) loop = requestAnimationFrame(step); return; }
            if (busy) pace(now); else { lastT = now; if (d < 400) weak = d > 64 ? weak + 1 : Math.max(0, weak - .25); if (weak > 5) life = 0; }
            if (now < life) clock += Math.min(d, 90) / 1000 * Math.min(1, (life - now) / 1300);
            for (const ch in jobs) { const j = jobs[ch], t = clamp((now - j.t0) / j.ms); j.f(ease(t), t); if (t >= 1) { delete jobs[ch]; if (j.done) end.push(j.done); } }
            render(); end.forEach(f => f()); if (!loop && (now < life || Object.keys(jobs).length)) loop = requestAnimationFrame(step);
        }
        function turn(to, ms) { const a = S.yaw; aim = to; live(6000); anim('yaw', ms, e => { S.yaw = lerp(a, to, e); }); }

        // السحب يمين ويسار يدوّر المجسّم ويكمل شوي بعد ما ترفع إصبعك (السحب لفوق وجوه يبقى تمرير للصفحة)
        let st = null, moved = false;
        cv.onpointerdown = !interactive ? null : e => { if (e.button > 0) return; moved = false; delete jobs.yaw; st = { x: e.clientX, y: e.clientY, yaw: S.yaw, id: e.pointerId, drag: false, v: 0, t: e.timeStamp, lx: e.clientX }; };
        cv.onpointermove = !interactive ? null : e => {
            if (!st) { if (e.pointerType === 'mouse') cv.style.cursor = under(e) ? 'pointer' : 'grab'; return; }
            if (e.pointerId !== st.id) return; const dx = e.clientX - st.x, dy = e.clientY - st.y;
            if (!st.drag) { if (Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) { st.drag = true; st.x = st.lx = e.clientX; st.t = e.timeStamp; host.classList.add('dragging'); lastT = performance.now(); try { cv.setPointerCapture(e.pointerId); } catch (_) { /* */ } } return; }
            const dt = Math.max(1, e.timeStamp - st.t); st.v = st.v * .6 + (e.clientX - st.lx) / dt * .4; st.t = e.timeStamp; st.lx = e.clientX; S.yaw = aim = st.yaw - dx * .42; if (!raf && !loop) raf = requestAnimationFrame(n => { pace(n); render(); });
        };
        cv.onpointerup = cv.onpointercancel = !interactive ? null : e => {
            if (!st) return; const w = st; st = null; live(6000); moved = w.drag || Math.hypot(e.clientX - w.x, e.clientY - w.y) > 7; host.classList.remove('dragging');
            if (w.drag) { const k = e.timeStamp - w.t > 90 ? 0 : Math.max(-1.6, Math.min(1.6, w.v)); if (Math.abs(k) > .06 && motion()) turn(S.yaw - k * 95, 760); }
        };
        cv.onclick = !interactive ? null : e => { if (moved) { moved = false; return; } const b = under(e); if (b && opts.onPick) opts.onPick(b); };
        // مكان الخارطة على الشاشة. حجم العرض من الإعدادات يكبّر الصفحة، والآيفون القديم (قبل 26.4) يرجّع المكان بالصفحة قبل التكبير وينقص منه التمرير بعده
        const box = () => { const r = host.getBoundingClientRect(), k = Math.abs(r.width / vw - zm) < .03 ? 1 : zm, x = window.scrollX * (k - 1), y = window.scrollY * (k - 1); return { left: r.left * k + x, top: r.top * k + y, right: r.right * k + x, bottom: r.bottom * k + y }; };
        const under = e => { const b = box(); return hit((e.clientX - b.left) / zm, (e.clientY - b.top) / zm); };
        // اللمسة على أي بناية؟ شعاع من الكاميرا يقطع صناديق البنايات، والأقرب هو المقصود
        function hit(x, y) {
            if (!W) return ''; const { c, s, ce, se, v: V, asp } = W, ax = (x / vw * 2 - 1 - V.x) * asp / FOV, ay = (1 - y / vh * 2 - V.y) / FOV, Y = -se * ay - ce;
            const d = [c * ax + s * Y, -s * ax + c * Y, ce * ay - se], o = [V.o[0] + s * ce * V.D, V.o[1] + c * ce * V.D, V.o[2] + se * V.D];
            const pick = g => { let best = '', bt = Infinity; IDS.forEach(b => BLD[b].rects.forEach(([x0, y0, x1, y1]) => { let a = 0, z = Infinity; [[x0 - g, x1 + g], [y0 - g, y1 + g], [0, HB + PARA + g]].forEach(([l, h], k) => { const t0 = (l - o[k]) / d[k], t1 = (h - o[k]) / d[k]; a = Math.max(a, Math.min(t0, t1)); z = Math.min(z, Math.max(t0, t1)); }); if (a <= z && a < bt) { bt = a; best = b; } })); return best; };
            return pick(1) || pick(12);   // على البناية بالضبط، وإذا لا فاللي قريبة من الإصبع
        }

        // ===== واجهة التطبيق =====
        const mark = () => { IDS.forEach(b => { const on = b === active, t = on && level && opts.tag ? opts.tag(level) : roles[b] || '', e = pins[b].lastChild; pins[b].classList.toggle('on', on); if (e.dataset.t !== t) e.textContent = e.dataset.t = t; }); };
        const dim = to => { const a = S.dim; if (a !== to) anim('dim', 380, e => { S.dim = lerp(a, to, e); }); };
        function select(b) { active = b || null; if (!b) level = 0; mark(); dim(b ? 1 : 0); draw(); }
        function floor(f) { level = f || 0; mark(); draw(); }
        function cover(h) { const a = S.cov, to = Math.max(0, Math.min((h || 0) / zm, vh - 104)); if (Math.abs(a - to) > 1) anim('cov', 460, e => { S.cov = lerp(a, to, e); }); }
        // تقريب على بناية (والكاميرا تنزل حتى تبين الواجهة)، وبدون بناية يرجع للمنظر الكامل
        function focus(b) {
            const to = b && BLD[b] ? b : ''; if (to) { active = to; dim(1); } else cover(0); host.classList.toggle('zoomed', !!to); mark(); if (to === goal) { draw(); return; }
            if (!goal) back = aim; turn(near(S.yaw, to ? BLD[to].yaw : back), 780);
            const z = S.z; from = cur; run = 0; goal = to; anim('cam', 720, e => { run = e; S.z = lerp(z, to ? 1 : 0, e); }, () => { from = null; });
        }

        const measure = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return false; vw = w; vh = h; zm = 1; for (let n = host; n; n = n.parentElement) zm *= parseFloat(getComputedStyle(n).zoom) || 1; host.classList.toggle('wide', vw >= 480); return true; };
        const close = () => { if (dead) return; dead = true; ro.disconnect(); if (io) { io.disconnect(); window.removeEventListener('scroll', scrolled); } mo.disconnect(); document.removeEventListener('visibilitychange', draw); clearTimeout(rest); if (cv.parentNode === host || !cv.isConnected) cv.width = cv.height = 1; if (R.redraw === draw) R.redraw = null; };
        const check = () => { if (!host.isConnected || cv.parentNode !== host) close(); else if (measure()) draw(); };
        const io = window.IntersectionObserver && interactive ? new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; if (!seen) life = 0; else if (host.classList.contains('ready')) live(5000); }, { threshold: .2 }) : null, scrolled = () => { hold = performance.now() + 180; };
        if (io) { io.observe(host); window.addEventListener('scroll', scrolled, { passive: true }); }
        const ro = window.ResizeObserver ? new ResizeObserver(check) : { observe() { window.addEventListener('resize', check); }, disconnect() { window.removeEventListener('resize', check); } }, mo = new MutationObserver(draw);
        mo.observe(root, { attributes: true, attributeFilter: ['data-theme'] }); document.addEventListener('visibilitychange', draw); R.redraw = draw; ro.observe(host); measure(); mark();
        // أول مرة بالجلسة: البنايات تطلع من الأرض وحدة ورا الثانية، وبعدها تضوي الشبابيك
        let first = () => { render(); live(9000); };
        if (interactive && motion() && !sessionStorage.getItem('c3d:intro')) {
            sessionStorage.setItem('c3d:intro', '1'); S.yaw = YAW0 - 34; S.grow = [.02, .02, .02, .02, .02]; S.lights = 0;
            first = () => { render(); if (!goal) turn(YAW0, 1200); anim('up', 1200, (e, t) => { S.grow = S.grow.map((_, i) => Math.max(.02, ease(clamp(t * 1.5 - i * .11)))); }, () => { anim('on', 520, e => { S.lights = e; }); live(9000); }); };
        }
        requestAnimationFrame(() => setTimeout(() => { if (!dead) first(); }, 0));   // الصفحة تطلع أول، والمجسّم وراها
        const api = { select, focus, floor, cover, box, hit, el: host, render: draw, set: o => { if ('time' in o) clock = o.time; Object.assign(S, o); from = null; render(); }, info: () => ({ yaw: S.yaw, goal, active, level, q, size: [cv.width, cv.height], tris: R.S ? R.S.ix.length / 3 : 0, verts: R.S ? R.S.nv : 0, busy: Object.keys(jobs).length > 0, alive: performance.now() < life, clock }) };
        host.__c3d = api;
        return api;
    }

    window.Campus3D = { mount };
})();
