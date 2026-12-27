/* prefs.js — إعدادات هذا الجهاز (الطالب يغيّرها من صفحة الإعدادات #/settings):
 * المظهر واللون وحجم العرض والشفافية والحركة واللغة، وترتيب الشريط السفلي، والأقسام المخفية بكل صفحة.
 * يتحمّل بالـ <head> قبل رسم الصفحة، حتى ما يومض اللون الغلط لحظة الفتح. وهو اللي يقرر لحظة الفتح: أول زيارة، والانميشن، والملفات اللي تنطلب من البداية.
 * Prefs.get('theme') / Prefs.set('theme', 'light') / Prefs.hidden('homeOff', 'next') / Prefs.hide('homeOff', 'next', true)
 */
(function () {
    const KEY = 'prefs:v1';
    const DEFAULTS = {
        theme: 'dark', lang: 'ar', motion: 'on', sound: 'on',
        accent: 'cyan', zoom: '100', solid: 'off', glass: 'on', splash: 'on', pics: 'on',
        tabs: [], tabsOff: [], tabLabels: 'on',          // ترتيب الشريط السفلي (فارغ = الافتراضي)، والأقسام المخفية منه، وأسماؤها تحت الأيقونات
        homeOff: [], subjOff: [], labOff: [],            // أقسام الرئيسية والمواد وتجارب المختبر المخفية
        quiz: 'on', saver: 'off', clock: '12', ttWeek: 'off', map3d: 'on',
        flow: 'on', newsBadge: 'on', dict: 'on',
        // المحادثة: حجم الكتابة والخلفية، وشنو ينفتح أول، والعدّاد والإشعارات والصور والحركات والأصوات، وإخفاء النشاط
        chatText: 'm', chatWall: 'circuit', chatStart: 'list', chatAll: 'on', chatBadge: 'on', chatPush: 'all', chatPhotos: 'on', chatFaces: 'on',
        chatSwipe: 'on', chatTap: 'on', chatSound: 'off', chatHide: 'off', enterSend: 'on'
    };
    const ACCENTS = ['cyan', 'blue', 'violet', 'pink', 'orange', 'green'], ZOOMS = ['90', '100', '110', '125'];
    const fresh = () => JSON.parse(JSON.stringify(DEFAULTS));
    let p;
    try { p = Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { p = fresh(); }
    // قيم تالفة أو قديمة ترجع للافتراضي
    Object.keys(DEFAULTS).forEach(k => { if (Array.isArray(DEFAULTS[k]) ? !Array.isArray(p[k]) : typeof p[k] !== 'string') p[k] = fresh()[k]; });
    if (!ACCENTS.includes(p.accent)) p.accent = 'cyan';
    if (!ZOOMS.includes(p.zoom)) p.zoom = '100';
    if (!['s', 'm', 'l', 'xl'].includes(p.chatText)) p.chatText = 'm';
    if (!['circuit', 'dots', 'grid', 'plain'].includes(p.chatWall)) p.chatWall = 'circuit';
    if (['group', 'all'].includes(p.chatRoom)) p.chatStart = p.chatRoom;   // الاسم القديم قبل v81
    delete p.chatRoom;
    const sysLight = window.matchMedia ? matchMedia('(prefers-color-scheme: light)') : { matches: false };
    const sysReduce = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) { /* التخزين ممتلئ أو ممنوع */ } };

    function apply() {
        const r = document.documentElement;
        const theme = p.theme === 'auto' ? (sysLight.matches ? 'light' : 'dark') : p.theme;
        r.dataset.theme = theme;
        r.dataset.motion = p.motion === 'off' || sysReduce.matches ? 'off' : 'on';
        r.dataset.accent = p.accent;
        r.dataset.zoom = p.zoom;
        r.dataset.solid = p.solid === 'on' ? 'on' : 'off';
        r.dataset.tablabels = p.tabLabels === 'off' ? 'off' : 'on';
        r.dataset.flow = p.flow === 'off' ? 'off' : 'on';
        r.dataset.chattext = p.chatText;
        r.dataset.chatwall = p.chatWall;
        r.lang = p.lang;
        r.dir = p.lang === 'en' ? 'ltr' : 'rtl';
        const meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.content = theme === 'light' ? '#F2F2F4' : '#050608';
    }
    apply();

    // ===== لحظة الفتح =====
    const root = document.documentElement, stored = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
    // أول زيارة (بعده ما وافق): أول شاشة مكتوبة بالـ index.html نفسه، فتبين ويا أول رسمة بدون ما تنتظر ملفات التطبيق ولا الانميشن
    const first = !stored('terms:v2') && !/^#\/?(admin|groups|privacy)(\/|$)/.test(location.hash);
    if (!first) {   // الخط من الجهاز قبل أول رسمة، حتى ما يومض خط ثاني. وأول زيارة تنزّله بعد ما تبين الشاشة
        const l = document.createElement('link');
        l.rel = 'preload'; l.as = 'font'; l.type = 'font/woff2'; l.crossOrigin = 'anonymous'; l.href = 'fonts/plex-arabic-400.woff2';
        document.head.appendChild(l);
    } else {
        root.classList.add('first');
        // «متابعة» انضغطت والتطبيق بعده ينزل (نت ضعيف): تتسجل على الزر، و app.js يكملها أول ما يجهز
        document.addEventListener('click', e => {
            const go = !window.App && e.target.closest && e.target.closest('#tgo'), ok = document.getElementById('tok');
            if (go && ok && ok.checked) { go.dataset.go = '1'; go.classList.add('wait'); }
        });
    }
    // شاشة الفتح: أول فتحة باليوم بس (on)، أو كل فتحة إذا الطالب اختارها من الإعدادات (all)، ومو بكل تحديث للصفحة
    const day = new Date().toDateString();
    let play = !first && p.splash !== 'off';
    try {
        if (sessionStorage.getItem('splash:v1') || (p.splash !== 'all' && localStorage.getItem('splash:v1') === day)) play = false;
        sessionStorage.setItem('splash:v1', '1');
        if (play) localStorage.setItem('splash:v1', day);
    } catch (e) { /* التخزين ممنوع: تطلع مثل العادة */ }
    if (!play) root.classList.add('no-splash');

    // ===== ملفات تنطلب وقت الحاجة =====
    // loadJs('chat.js') يحمّل الملف برقم نسخة هذا الملف نفسه، مرة وحدة، ويرجع وعد. الطالب المسجّل تنطلب إله المحادثة والخارطة
    // من هسه حتى تكون جاهزة ويا أول رسمة (من الجهاز)، والطالب الجديد ما ينتظرها. والترجمة تنطلب للواجهة الإنكليزية بس
    const ver = (/\?v=\d+$/.exec((document.currentScript || {}).src || '') || [''])[0], jobs = {};
    window.loadJs = f => jobs[f] || (jobs[f] = new Promise((ok, no) => {
        const s = document.createElement('script');
        s.src = f + ver; s.onload = () => ok();
        s.onerror = () => { delete jobs[f]; s.remove(); no(new Error('ما تحمّل ' + f)); };
        document.head.appendChild(s);
    }));
    const inn = stored('student:v2') || /(?:^|; )cte_student=/.test(document.cookie);
    window.bootJs = [...(inn ? ['chat.js', 'campus3d.js'] : []), ...(p.lang === 'en' ? ['i18n.js'] : [])].map(f => window.loadJs(f).catch(() => {}));
    if (sysLight.addEventListener) sysLight.addEventListener('change', () => { if (p.theme === 'auto') apply(); });

    window.Prefs = {
        defaults: fresh,
        get: k => (Array.isArray(p[k]) ? p[k].slice() : p[k]),
        set(k, v) {
            const langChanged = k === 'lang' && p.lang !== v;
            p[k] = Array.isArray(v) ? v.slice() : v;
            save();
            // تغيير اللغة يعيد تحميل الصفحة حتى تنترجم كلها من البداية
            if (langChanged) { location.reload(); return; }
            // انتقال ناعم بين الفاتح والداكن
            if (k === 'theme' && document.startViewTransition && document.documentElement.dataset.motion !== 'off') document.startViewTransition(apply);
            else apply();
        },
        // القوائم: هل العنصر مخفي؟ وإخفاؤه أو إظهاره
        hidden: (k, id) => Array.isArray(p[k]) && p[k].includes(String(id)),
        hide(k, id, off) {
            const l = (Array.isArray(p[k]) ? p[k] : []).filter(x => x !== String(id));
            if (off) l.push(String(id));
            p[k] = l;
            save(); apply();
        },
        // إرجاع كل الإعدادات للافتراضي (اللغة تبقى نفسها)
        reset() { const lang = p.lang; p = fresh(); p.lang = lang; save(); apply(); },
        motionOn: () => document.documentElement.dataset.motion !== 'off'
    };
})();
