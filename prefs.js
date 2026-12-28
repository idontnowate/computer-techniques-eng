/* prefs.js — إعدادات هذا الجهاز (الطالب يغيّرها من صفحة الإعدادات #/settings):
 * المظهر واللون وحجم العرض والشفافية والحركة واللغة، وترتيب الشريط السفلي، والأقسام المخفية بكل صفحة.
 * يتحمّل بالـ <head> قبل رسم الصفحة، حتى ما يومض اللون الغلط لحظة الفتح. وهو اللي يقرر لحظة الفتح: أول زيارة، والانميشن، والملفات اللي تنطلب من البداية.
 * Prefs.get('theme') / Prefs.set('theme', 'light') / Prefs.hidden('homeOff', 'next') / Prefs.hide('homeOff', 'next', true)
 */
(function () {
    const KEY = 'prefs:v1';
    const DEFAULTS = {
        theme: 'dark', lang: 'ar', motion: 'on', sound: 'on',
        accent: 'cyan', zoom: '100', perf: 'auto', solid: 'off', glass: 'on', splash: 'on', pics: 'on',
        tabs: [], tabsOff: [], tabLabels: 'on',          // ترتيب الشريط السفلي (فارغ = الافتراضي)، والأقسام المخفية منه، وأسماؤها تحت الأيقونات
        homeOff: [], subjOff: [], labOff: [],            // أقسام الرئيسية والمواد والمختبرات وأدواتها المخفية
        quiz: 'on', saver: 'off', clock: '12', ttWeek: 'off', map3d: 'on', mapLife: 'on',
        flow: 'on', labBench: 'on', newsBadge: 'on', dict: 'on',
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
    if (!['auto', 'full', 'light'].includes(p.perf)) p.perf = 'auto';
    if (!['s', 'm', 'l', 'xl'].includes(p.chatText)) p.chatText = 'm';
    if (!['circuit', 'dots', 'grid', 'plain'].includes(p.chatWall)) p.chatWall = 'circuit';
    if (['group', 'all'].includes(p.chatRoom)) p.chatStart = p.chatRoom;   // الاسم القديم قبل v81
    delete p.chatRoom;
    // تجارب المختبر قبل v92 كانت ستة، وصارت كل وحدة أدوات منفصلة: المخفية تبقى مخفية
    const LAB_WAS = { eelab: ['meter', 'psu', 'colors'], circuits: ['ohm', 'kir', 'sp', 'yd'], digital: ['adder', 'seg', 'muxcnt'] };
    if (p.labOff.some(x => LAB_WAS[x])) p.labOff = [...new Set(p.labOff.flatMap(x => LAB_WAS[x] || [x]))];
    const sysLight = window.matchMedia ? matchMedia('(prefers-color-scheme: light)') : { matches: false };
    const sysReduce = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
    // الوضع الخفيف: بلا زجاج مضبب ولا حركة صفحات. باختيار الطالب، أو وحده إذا الجهاز ضعيف: ذاكرته قليلة، أو تأخر أثناء التمرير (app.js يقيسه)
    const SLOW = 'lite:v1';
    let slow = navigator.deviceMemory <= 2;
    try { slow = slow || localStorage.getItem(SLOW) === '1'; } catch (e) { /* التخزين ممنوع */ }
    const lite = () => p.perf === 'light' || (p.perf === 'auto' && slow);
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) { /* التخزين ممتلئ أو ممنوع */ } };

    // شاشة ضيقة: موبايل صغير، أو حجم العرض مكبّر، والمحتوى باقيله أقل من 350 بكسل. style.css يرتب الأسطر على هذا الأساس
    const fit = () => { const r = document.documentElement, t = window.innerWidth / (p.zoom / 100) < 350 ? 'on' : 'off'; if (r.dataset.tight !== t) r.dataset.tight = t; };
    window.addEventListener('resize', fit);

    function apply() {
        const r = document.documentElement;
        const theme = p.theme === 'auto' ? (sysLight.matches ? 'light' : 'dark') : p.theme;
        r.dataset.theme = theme;
        r.dataset.motion = p.motion === 'off' || sysReduce.matches ? 'off' : 'on';
        r.dataset.accent = p.accent;
        r.dataset.zoom = p.zoom;
        r.dataset.solid = p.solid === 'on' ? 'on' : 'off';
        r.dataset.lite = lite() ? 'on' : 'off';
        r.dataset.tablabels = p.tabLabels === 'off' ? 'off' : 'on';
        r.dataset.flow = p.flow === 'off' ? 'off' : 'on';
        r.dataset.chattext = p.chatText;
        r.dataset.chatwall = p.chatWall;
        fit();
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
    // loadJs('chat.js') يحمّل الملف برقم نسخته (index.html ← cte-files)، مرة وحدة، ويرجع وعد (و loadCss للتنسيق). الطالب المسجّل تنطلب إله المحادثة والخارطة
    // من هسه حتى تكون جاهزة ويا أول رسمة (من الجهاز)، والطالب الجديد ما ينتظرها. والترجمة تنطلب للواجهة الإنكليزية بس.
    // وإذا انقطع الملف وهو بالطريق (نت ضعيف، أو التطبيق رجع من الخلفية، أو چان يحدّث نفسه) يعيد المحاولة لوحده بعد نص ثانية وثانيتين وخمسة.
    // slip: ينادى أول ما تفشل محاولة، حتى فتح التطبيق ما يوكف على ملف ما وصل (يكمل بالخلفية)
    const GAPS = [500, 2000, 5000];
    const jobs = {}, vers = Object.fromEntries(((document.querySelector('meta[name="cte-files"]') || {}).content || '').split(' ').map(x => x.split('=')));
    window.fileUrl = f => (vers[f] ? `${f}?v=${vers[f]}` : f);
    window.loadJs = window.loadCss = (f, slip) => jobs[f] || (jobs[f] = new Promise((ok, no) => {
        const css = /\.css$/.test(f), go = n => {
            const s = document.createElement(css ? 'link' : 'script');
            if (css) s.rel = 'stylesheet';
            s[css ? 'href' : 'src'] = window.fileUrl(f); s.onload = () => ok();
            s.onerror = () => {
                s.remove(); if (slip) slip();
                if (n < GAPS.length && navigator.onLine) return setTimeout(go, GAPS[n], n + 1);
                delete jobs[f]; no(new Error('ما تحمّل ' + f));
            };
            document.head.appendChild(s);
        };
        go(0);
    }));
    const inn = stored('student:v2') || /(?:^|; )cte_student=/.test(document.cookie);
    window.bootJs = [...(inn ? ['chat.js', 'campus3d.js'] : []), ...(p.lang === 'en' ? ['i18n.js'] : [])].map(f => new Promise(ok => window.loadJs(f, ok).then(ok, ok)));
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
        motionOn: () => document.documentElement.dataset.motion !== 'off',
        get calm() { return sysReduce.matches; },   // الحركة مطفية من إعدادات الجهاز نفسه
        lite,
        slow() { slow = true; try { localStorage.setItem(SLOW, '1'); } catch (e) { /* */ } apply(); }   // الجهاز طلع بطيء
    };
})();
