/* sw.js — يحفظ التطبيق على الجهاز ليعمل بدون إنترنت
 * - ملفات التطبيق: من الشبكة أولًا (لتصل التحديثات)، ومن النسخة المحفوظة عند انقطاع الإنترنت.
 * - ملفات المحاضرات (content/ وملفات Supabase Storage): تُحفظ بعد أول فتح، فتفتح لاحقًا بدون إنترنت.
 * - طلبات قاعدة البيانات وتسجيل الدخول في Supabase لا تُحفظ (data.js يحفظ آخر نسخة بنفسه).
 */
const CACHE = 'lectures-app-v11';
const FILES_CACHE = 'lectures-files-v1';
const CORE = [
    './', 'index.html', 'style.css?v=7', 'config.js?v=7', 'data.js?v=7', 'icons.js?v=7', 'names.js?v=7', 'app.js?v=7', 'admin.js?v=7',
    'data/seed.json', 'manifest.webmanifest', 'vendor/supabase-js-2.45.4.js',
    'icons/icon-192.png?v=4', 'icons/icon-512.png?v=4', 'icons/apple-touch-icon.png?v=4', 'icons/favicon-64.png?v=4',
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

self.addEventListener('fetch', e => {
    const req = e.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);
    const isStorage = /\.supabase\.co$/.test(url.hostname) && url.pathname.includes('/storage/v1/object/public/');
    if (/\.supabase\.co$/.test(url.hostname) && !isStorage) return;
    if (url.origin !== location.origin && !isStorage) return;

    // ملفات المحاضرات: المحفوظة أولًا (كبيرة ونادرًا ما تتغير)
    if (isStorage || url.pathname.includes('/content/')) {
        e.respondWith(caches.open(FILES_CACHE).then(async c => {
            const hit = await c.match(req);
            if (hit) return hit;
            const res = await fetch(req);
            if (res.ok && res.status === 200) c.put(req, res.clone());
            return res;
        }));
        return;
    }
    // ملفات التطبيق: الشبكة أولًا
    e.respondWith(fetch(req).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
    }).catch(async () => (await caches.match(req)) || (req.mode === 'navigate' ? caches.match('index.html') : Response.error())));
});
