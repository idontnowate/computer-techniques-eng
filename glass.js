/* glass.js — زجاج سائل: حواف الشريط السفلي والنوافذ تكسر الضوء وتلوي اللي وراها (مثل iOS).
 * يشتغل على متصفحات Chrome (أندرويد والحاسبة) لأنها تدعم فلاتر SVG داخل backdrop-filter.
 * سفاري والآيفون ما يدعمونها، فيبقى عندهم الزجاج المضبب العادي من style.css.
 */
(function () {
    'use strict';
    const ua = navigator.userAgent;
    const ok = /Chrome\/\d/.test(ua) && !/iPhone|iPad|iPod|Firefox|FxiOS|CriOS/.test(ua) && window.ResizeObserver;
    // يطفي من الإعدادات: «تأثير الزجاج السائل» أو «تقليل الشفافية»
    const pref = k => window.Prefs && window.Prefs.get(k);
    if (!ok || document.documentElement.dataset.motion === 'off' || pref('glass') === 'off' || pref('solid') === 'on') return;

    // العناصر وإعداداتها: عرض الحافة اللي تنكسر، وقوة الانكسار، وضبابية الوسط
    const TARGETS = [
        ['.tabbar', { bezel: 24, scale: 70, blur: 6 }],
        ['.next', { bezel: 30, scale: 70, blur: 10 }],
        ['.sheet', { bezel: 34, scale: 90, blur: 10 }],
        ['.hero', { bezel: 30, scale: 70, blur: 8 }],
        ['.toast', { bezel: 16, scale: 40, blur: 6 }]
    ];
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('width', '0'); svg.setAttribute('height', '0'); svg.setAttribute('aria-hidden', 'true');
    svg.style.position = 'absolute';
    const defs = document.createElementNS(NS, 'defs'); svg.appendChild(defs);
    document.body.appendChild(svg);

    const maps = new Map();
    let n = 0;

    // خريطة الإزاحة: داخل الحافة تُقرأ الخلفية من نقطة أبعد للداخل، فتتكبّر وتنثني عند الحافة
    function lensMap(w, h, r, bezel) {
        const key = [w, h, r, bezel].join('x');
        if (maps.has(key)) return maps.get(key);
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const x = c.getContext('2d'); const im = x.createImageData(w, h); const d = im.data;
        const hw = w / 2, hh = h / 2;
        const sdf = (px, py) => {
            const qx = Math.abs(px - hw) - (hw - r), qy = Math.abs(py - hh) - (hh - r);
            return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
        };
        for (let y = 0; y < h; y++) for (let X = 0; X < w; X++) {
            const i = (y * w + X) * 4; d[i] = 128; d[i + 1] = 128; d[i + 2] = 128; d[i + 3] = 255;
            if (Math.min(X, y, w - X, h - y) > bezel + r) continue;
            const px = X + .5, py = y + .5, dist = -sdf(px, py);
            if (dist >= bezel || dist < -1) continue;
            const gx = sdf(px + .75, py) - sdf(px - .75, py), gy = sdf(px, py + .75) - sdf(px, py - .75);
            const L = Math.hypot(gx, gy) || 1, m = Math.pow(1 - Math.max(dist, 0) / bezel, 2.2);
            d[i] = 128 - gx / L * m * 127; d[i + 1] = 128 - gy / L * m * 127;
        }
        x.putImageData(im, 0, 0);
        const url = c.toDataURL();
        if (maps.size > 40) maps.clear();
        maps.set(key, url);
        return url;
    }

    function apply(el, o) {
        const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight);
        if (w < 8 || h < 8 || w * h > 900000) { el.classList.remove('lens'); return; }
        const cs = getComputedStyle(el);
        const r = Math.min(parseFloat(cs.borderTopLeftRadius) || 0, h / 2, w / 2);
        const sig = [w, h, r].join('x');
        if (el.dataset.lens === sig) return;
        el.dataset.lens = sig;
        let f = el._lensFilter;
        if (!f) { f = document.createElementNS(NS, 'filter'); f.id = 'lens' + (n++); defs.appendChild(f); el._lensFilter = f; }
        f.setAttribute('x', '0'); f.setAttribute('y', '0'); f.setAttribute('width', w); f.setAttribute('height', h);
        f.setAttribute('filterUnits', 'userSpaceOnUse'); f.setAttribute('color-interpolation-filters', 'sRGB');
        f.innerHTML = `<feImage href="${lensMap(w, h, r, Math.min(o.bezel, h / 2))}" x="0" y="0" width="${w}" height="${h}" result="map"/>
            <feGaussianBlur in="SourceGraphic" stdDeviation="${o.blur}" result="b"/>
            <feDisplacementMap in="b" in2="map" scale="${o.scale}" xChannelSelector="R" yChannelSelector="G" result="d"/>
            <feColorMatrix in="d" type="saturate" values="1.6"/>`;
        el.style.setProperty('--lens', `url(#${f.id})`);
        el.classList.add('lens');
    }

    const ro = new ResizeObserver(es => es.forEach(e => e.target._lensOpt && apply(e.target, e.target._lensOpt)));
    function scan() {
        TARGETS.forEach(([sel, o]) => document.querySelectorAll(sel).forEach(el => {
            if (el._lensOpt) return;
            el._lensOpt = o; ro.observe(el); apply(el, o);
        }));
        // تنظيف فلاتر العناصر اللي انشالت من الصفحة
        defs.querySelectorAll('filter').forEach(f => {
            if (!document.querySelector(`[style*="#${f.id})"]`)) f.remove();
        });
    }
    let t = 0;
    new MutationObserver(() => { clearTimeout(t); t = setTimeout(scan, 60); }).observe(document.body, { childList: true, subtree: true });
    scan();
})();
