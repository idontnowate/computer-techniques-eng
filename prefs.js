/* prefs.js — إعدادات هذا الجهاز: المظهر (داكن/فاتح/تلقائي)، اللغة، والحركة.
 * يتحمّل بالـ <head> قبل رسم الصفحة، حتى ما يومض اللون الغلط لحظة الفتح.
 * Prefs.get('theme') / Prefs.set('theme', 'light')
 */
(function () {
    const KEY = 'prefs:v1';
    const DEFAULTS = { theme: 'dark', lang: 'ar', motion: 'on', sound: 'on' };
    let p;
    try { p = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) { p = { ...DEFAULTS }; }
    const sysLight = window.matchMedia ? matchMedia('(prefers-color-scheme: light)') : { matches: false };
    const sysReduce = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

    function apply() {
        const r = document.documentElement;
        const theme = p.theme === 'auto' ? (sysLight.matches ? 'light' : 'dark') : p.theme;
        r.dataset.theme = theme;
        r.dataset.motion = p.motion === 'off' || sysReduce.matches ? 'off' : 'on';
        r.lang = p.lang;
        r.dir = p.lang === 'en' ? 'ltr' : 'rtl';
        const meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.content = theme === 'light' ? '#F2F2F4' : '#050608';
    }
    apply();
    // شاشة الفتح مرة وحدة بكل فتحة للتطبيق (مو بكل تحديث للصفحة)
    try { if (sessionStorage.getItem('splash:v1')) document.documentElement.classList.add('no-splash'); else sessionStorage.setItem('splash:v1', '1'); } catch (e) { /* */ }
    if (sysLight.addEventListener) sysLight.addEventListener('change', () => { if (p.theme === 'auto') apply(); });

    window.Prefs = {
        get: k => p[k],
        set(k, v) {
            const langChanged = k === 'lang' && p.lang !== v;
            p[k] = v;
            try { localStorage.setItem(KEY, JSON.stringify(p)); } catch (e) { /* */ }
            // تغيير اللغة يعيد تحميل الصفحة حتى تنترجم كلها من البداية
            if (langChanged) { location.reload(); return; }
            // انتقال ناعم بين الفاتح والداكن
            if (k === 'theme' && document.startViewTransition && document.documentElement.dataset.motion !== 'off') document.startViewTransition(apply);
            else apply();
        },
        motionOn: () => document.documentElement.dataset.motion !== 'off'
    };
})();
