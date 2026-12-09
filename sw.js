/* sw.js — يحفظ التطبيق على الجهاز حتى يفتح بسرعة ويشتغل بدون إنترنت
 * - الصفحة (index.html): من الشبكة أولًا، وإذا تأخرت أكثر من ثانيتين ونص تنفتح النسخة المحفوظة.
 * - ملفات التطبيق المرقّمة (?v=…) والخطوط: من الجهاز مباشرة (لا تتغير إلا برقم جديد).
 * - seed.json والملفات الثانية: من الجهاز فورًا، وتتحدث بالخلفية.
 * - ملفات المحاضرات (content/ و Supabase Storage): تنحفظ بعد أول فتح.
 * - طلبات قاعدة البيانات لا تنحفظ هنا (data.js يحفظ آخر نسخة بنفسه).
 * عند أي تعديل: شغّل tools/bump.py حتى يتغير الرقم V بكل الملفات.
 */
const V = '16';
const CACHE = 'lectures-app-v' + V;
const FILES_CACHE = 'lectures-files-v1';
const CORE = [
    './', 'index.html', 'manifest.webmanifest', 'data/seed.json',
    ...['prefs.js', 'i18n.js', 'style.css', 'config.js', 'data.js', 'icons.js', 'names.js', 'app.js'].map(f => `${f}?v=${V}`),
    'icons/icon-192.png?v=4', 'icons/favicon-64.png?v=4',
    'fonts/plex-arabic-400.woff2', 'fonts/plex-arabic-600.woff2', 'fonts/plex-arabic-700.woff2',
    'fonts/plex-latin-400.woff2', 'fonts/plex-latin-600.woff2', 'fonts/plex-latin-700.woff2'
];

self.addEventListener('install', e => {
    e.waitUntil(caches.open(CACHE).then(c => Promise.all(CORE.map(u => c.add(u).catch(() => { })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
    e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== FILES_CACHE).map(k => caches.delete(k))))
        .then(() => self.clients.claim()));
});

const put = (name, req, res) => { if (res && res.ok && res.status === 200) { const copy = res.clone(); caches.open(name).then(c => c.put(req, copy)); } return res; };

self.addEventListener('fetch', e => {
    const req = e.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);
    const isStorage = /\.supabase\.co$/.test(url.hostname) && url.pathname.includes('/storage/v1/object/public/');
    if (url.origin !== location.origin && !isStorage) return;   // قاعدة البيانات وأي موقع ثاني: بدون تدخل

    // ملفات المحاضرات: المحفوظة أولًا
    if (isStorage || url.pathname.includes('/content/')) {
        e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => put(FILES_CACHE, req, res))));
        return;
    }
    // الصفحة: الشبكة أولًا مع مهلة
    if (req.mode === 'navigate') {
        e.respondWith(new Promise(resolve => {
            let done = false;
            const fallback = () => caches.match('index.html').then(r => r || caches.match('./'));
            const t = setTimeout(() => fallback().then(r => { if (r && !done) { done = true; resolve(r); } }), 2500);
            fetch(req).then(res => { put(CACHE, 'index.html', res); if (!done) { done = true; clearTimeout(t); resolve(res); } })
                .catch(() => fallback().then(r => { if (!done) { done = true; clearTimeout(t); resolve(r || Response.error()); } }));
        }));
        return;
    }
    // الملفات المرقّمة والخطوط: من الجهاز مباشرة
    if (url.searchParams.has('v') || url.pathname.includes('/fonts/') || url.pathname.includes('/vendor/')) {
        e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => put(CACHE, req, res))));
        return;
    }
    // الباقي (seed.json، manifest...): المحفوظ فورًا ويتحدث بالخلفية
    e.respondWith(caches.match(req).then(hit => {
        const net = fetch(req).then(res => put(CACHE, req, res)).catch(() => hit || Response.error());
        return hit || net;
    }));
});
