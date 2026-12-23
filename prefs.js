/* prefs.js — إعدادات هذا الجهاز (الطالب يغيّرها من صفحة الإعدادات #/settings):
 * المظهر واللون وحجم العرض والشفافية والحركة واللغة، وترتيب الشريط السفلي، والأقسام المخفية بكل صفحة.
 * يتحمّل بالـ <head> قبل رسم الصفحة، حتى ما يومض اللون الغلط لحظة الفتح.
 * Prefs.get('theme') / Prefs.set('theme', 'light') / Prefs.hidden('homeOff', 'next') / Prefs.hide('homeOff', 'next', true)
 */
(function () {
    const KEY = 'prefs:v1';
    const DEFAULTS = {
        theme: 'dark', lang: 'ar', motion: 'on', sound: 'on',
        accent: 'cyan', zoom: '100', solid: 'off', glass: 'on', splash: 'on',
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
    // شاشة الفتح مرة وحدة بكل فتحة للتطبيق (مو بكل تحديث للصفحة)، وما تطلع أبدًا إذا الطالب طفّاها
    try { if (p.splash === 'off' || sessionStorage.getItem('splash:v1')) document.documentElement.classList.add('no-splash'); else sessionStorage.setItem('splash:v1', '1'); } catch (e) { /* */ }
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
