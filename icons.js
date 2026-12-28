/* icons.js — أيقونات التطبيق (خطوط بيضاء بسيطة، بدل الإيموجي)
 *
 * Icons.svg('pin')           ← أيقونة بحجم النص
 * Icons.svg('cpu', 30)       ← بحجم محدد بالبكسل
 * Icons.SUBJECT              ← الأيقونات المتاحة للمواد (مع اسمها بالعربي) للوحة المشرف
 */
(function () {
    const P = {
        // واجهة
        mega: '<path d="M4 10h3l9-5v14l-9-5H4z"/><path d="M7 14l1.5 5h2.5l-1-5"/><path d="M19.5 9.5a3 3 0 0 1 0 5"/>',
        tack: '<path d="M12 17v5"/><path d="M9 3h6l-1 6 3 3v2H7v-2l3-3z"/>',
        cal: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
        download: '<path d="M12 4v11"/><path d="M7 10l5 5 5-5"/><path d="M5 20h14"/>',
        chat: '<path d="M4 20l1.3-3.9A8 8 0 1 1 8 19.1z"/><path d="M9 10h.01M12 10h.01M15 10h.01"/>',
        bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
        out: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>',
        lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
        phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
        dict: '<path d="M6 3h12a1 1 0 0 1 1 1v17H7a2 2 0 0 1-2-2V4a1 1 0 0 1 1-1z"/><path d="M5 19a2 2 0 0 1 2-2h12"/><path d="M9.3 13L12 6.6l2.7 6.4M10.3 10.8h3.4"/>',
        speak: '<path d="M4 9.5v5h3.6L12 18.5v-13L7.6 9.5z"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6"/><path d="M18 6.5a7.8 7.8 0 0 1 0 11"/>',
        eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
        pin: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
        users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 3-5.5 6.5-5.5s6.5 1.9 6.5 5.5"/><path d="M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.8c2.2.6 3.5 2.4 3.5 5.2"/>',
        file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
        quiz: '<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
        shield: '<path d="M12 3l7 3v5.5c0 4.6-3 8-7 9.5-4-1.5-7-4.9-7-9.5V6z"/><path d="M9 12l2.2 2.2L15.5 10"/>',
        check: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.5 2.5L16 9.5"/>',
        play: '<path d="M8 5.5v13l10.5-6.5z"/>',
        bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>',
        map: '<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/>',
        image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
        clip: '<path d="M21 11.5l-8.5 8.5a5 5 0 0 1-7-7l9-9a3.3 3.3 0 0 1 4.7 4.7l-9 9a1.7 1.7 0 0 1-2.4-2.4l8.3-8.3"/>',
        link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
        x: '<path d="M6 6l12 12M18 6L6 18"/>',
        home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
        dock: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 14.5h18M7.5 17.3h.01M12 17.3h.01M16.5 17.3h.01"/>',
        undo: '<path d="M4 12a8 8 0 1 0 2.3-5.7"/><path d="M4 4v5h5"/>',
        plus: '<path d="M12 5v14M5 12h14"/>',
        spark: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16v4M17 18h4"/>',
        sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
        trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 21h8M9 17h6v4H9z"/>',
        // المواد
        book: '<path d="M4 19V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zm0 0a2 2 0 0 0 2 2h13"/>',
        cpu: '<rect x="5" y="5" width="14" height="14" rx="2"/><rect x="9" y="9" width="6" height="6" rx="1"/><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/>',
        zap: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
        code: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/>',
        calc: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h.01M12 12h.01M16 12h.01M8 16h.01M12 16h.01M16 16h.01"/>',
        sigma: '<path d="M18 5H6l6 7-6 7h12"/>',
        atom: '<circle cx="12" cy="12" r="1.5"/><ellipse cx="12" cy="12" rx="10" ry="4"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(120 12 12)"/>',
        wave: '<path d="M2 12h2.5l2.5-7 4 14 4-14 2.5 7H22"/>',
        net: '<rect x="9" y="2" width="6" height="5" rx="1"/><rect x="2" y="17" width="6" height="5" rx="1"/><rect x="16" y="17" width="6" height="5" rx="1"/><path d="M12 7v5M5 17v-3h14v3"/>',
        db: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
        monitor: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
        globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
        flask: '<path d="M9 3h6M10 3v6L4.5 18.5A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-2.5L14 9V3"/><path d="M7 15h10"/>',
        ruler: '<path d="M3 17L17 3l4 4L7 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/>',
        chart: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',
        gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
        pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'
    };
    // الأيقونات اللي يختار منها المشرف للمادة
    const SUBJECT = [
        ['book', 'كتاب'], ['cpu', 'معالج / رقمية'], ['zap', 'كهرباء'], ['wave', 'إشارات / إلكترونيات'], ['code', 'برمجة'],
        ['calc', 'رياضيات'], ['sigma', 'رياضيات متقدمة'], ['atom', 'فيزياء'], ['net', 'شبكات'], ['db', 'قواعد بيانات'],
        ['monitor', 'حاسوب'], ['globe', 'لغة / إنترنت'], ['flask', 'كيمياء / مختبر'], ['ruler', 'رسم هندسي'], ['chart', 'إحصاء'],
        ['gear', 'ميكانيك'], ['pen', 'كتابة / لغة عربية']
    ];
    function svg(name, size) {
        const p = P[name] || P.book;
        const s = size ? `style="width:${size}px;height:${size}px"` : '';
        return `<svg class="i" ${s} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
    }
    // ===== المجسمات (مجلد img): رسومات ثلاثية الأبعاد مسوّيها للتطبيق، نسختين من كل وحدة: <اسم>.webp للصفحات و <اسم>-s.webp للقوائم =====
    // ART نفسه بـ sw.js: يتغير إذا تغيّرت الرسومات نفسها بس، فتحديثات التطبيق العادية ما تنزّلها من جديد
    const ART = 1, FOR = { zap: 'electrical', cpu: 'digital', sigma: 'math', calc: 'math', ruler: 'drawing', pen: 'drawing', gear: 'workshops', globe: 'english' };
    const PAGES = ['meter', 'board', 'bulb', 'gate', 'seg', 'cpu', 'flask', 'exams', 'bell', 'search', 'tea', 'trophy', 'soon', 'cloud', 'hall', 'dict'];
    const picOn = () => !window.Prefs || window.Prefs.get('pics') !== 'off';   // من الإعدادات ← المظهر
    const picUrl = (name, small) => `img/${name}${small ? '-s' : ''}.webp?a=${ART}`;
    const plain = (html, size) => (html ? `<span class="pic-ic" style="--ps:${size}px">${html}</span>` : '');
    const attr = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    const bad = new Set();   // مجسم ما تحمّل (بدون إنترنت): ما نعيد نطلبه بكل تحديث للصفحة، إلا إذا رجع الإنترنت
    window.addEventListener('online', () => bad.clear());
    // html: الأيقونة اللي تطلع بدل المجسم إذا الطالب طفّى المجسمات أو ما تحمّل، وبدونها ينشال المجسم وتكمل الصفحة بدونه
    const pic = (name, size, html) => !name || !picOn() || bad.has(picUrl(name, size <= 56)) ? plain(html, size)
        : `<img class="pic" src="${picUrl(name, size <= 56)}" width="${size}" height="${size}" alt="" decoding="async" draggable="false"${html ? ` data-ic="${attr(html)}"` : ''}>`;
    document.addEventListener('error', e => {
        const i = e.target;
        if (!i || i.tagName !== 'IMG') return;
        // انقطعت بالطريق (نت ضعيف، أو التطبيق چان يحدّث نفسه): محاولة ثانية بعد لحظة قبل ما نبدلها بأيقونة
        if (navigator.onLine && !i.dataset.re && /^img\//.test(i.getAttribute('src'))) {
            i.dataset.re = 1; e.stopImmediatePropagation();
            setTimeout(() => { if (i.isConnected) i.src = i.getAttribute('src'); }, 900);
            return;
        }
        if (!i.classList.contains('pic')) return;
        bad.add(i.getAttribute('src'));
        const box = i.closest('.with-pic');
        if (i.dataset.ic) i.outerHTML = plain(i.dataset.ic, i.width); else { i.remove(); if (box) box.classList.remove('with-pic'); }
    }, true);
    const picAll = () => [...new Set(Object.values(FOR))].flatMap(n => [picUrl(n), picUrl(n, true)]).concat(PAGES.map(n => picUrl(n)), ['helmet', 'dict', 'trophy', 'bell'].map(n => picUrl(n, true)));
    window.Icons = { svg, SUBJECT, has: n => !!P[n], pic, picOn, picAll, picFor: n => FOR[n] || '', ART };
})();
