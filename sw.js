/* sw.js — يحفظ التطبيق على الجهاز حتى يفتح بسرعة ويشتغل بدون إنترنت
 * - الصفحة (index.html): من الشبكة أولًا (وتتجاوز كاش المتصفح حتى توصل النسخة الجديدة فورًا)، وإذا تأخرت أكثر من ثانيتين ونص تنفتح النسخة المحفوظة.
 * - ملفات التطبيق المرقّمة (?v=…) والخطوط: من الجهاز مباشرة (لا تتغير إلا برقم جديد).
 * - seed.json والملفات الثانية: من الجهاز فورًا، وتتحدث بالخلفية.
 * - المجسمات وأغلفة الملفات (img/): من الجهاز، وما تنزل من جديد ويا كل تحديث.
 * - ملفات المحاضرات (content/ و Supabase Storage): تنحفظ بعد أول فتح، إلا الفيديو: من الشبكة مباشرة (حجمه كبير ويتحمّل قطع).
 * - طلبات قاعدة البيانات لا تنحفظ هنا (data.js يحفظ آخر نسخة بنفسه).
 * عند أي تعديل: شغّل tools/bump.py حتى يتغير الرقم V بكل الملفات.
 */
const V = '89';
const CACHE = 'lectures-app-v' + V;
const FILES_CACHE = 'lectures-files-v1';
const ART_CACHE = 'cte-art1';   // المجسمات وأغلفة الملفات (img/): تبقى على الجهاز بين التحديثات. الرقم = ART بـ icons.js، ويتغيرون سوة
const CORE = [
    './', 'index.html', 'manifest.webmanifest', 'data/seed.json',
    ...['prefs.js', 'i18n.js', 'style.css', 'config.js', 'data.js', 'icons.js', 'names.js', 'campus3d.js', 'chat.js', 'app.js', 'glass.js', 'glossary.js'].map(f => `${f}?v=${V}`),
    'icons/icon-192.png?v=4', 'icons/favicon-64.png?v=4',
    'fonts/plex-arabic-400.woff2', 'fonts/plex-arabic-600.woff2', 'fonts/plex-arabic-700.woff2',
    'fonts/plex-latin-400.woff2', 'fonts/plex-latin-600.woff2', 'fonts/plex-latin-700.woff2'
];

self.addEventListener('install', e => {
    e.waitUntil(caches.open(CACHE).then(c => Promise.all(CORE.map(u => c.add(u).catch(() => { })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
    e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== FILES_CACHE && k !== ART_CACHE && !/^cte-(admin|chat|face)$/.test(k)).map(k => caches.delete(k))))
        .then(() => self.clients.claim()));
});

// ===== التنبيهات: محاضرة جديدة أو إعلان (يرسلها tools/push_send.mjs) =====
// إشعار دخول طالب (للمشرف): الاسم يطلع من قائمة محفوظة على جهاز المشرف بس (app.js ← صفحة الكروبات والأسماء)
async function loginTitle(d) {
    try {
        const r = await caches.match('./__admin-names.json');
        const map = r ? await r.json() : {};
        const hit = map[d.h];
        if (hit) { d.title = `دخل: ${hit[0]}`; d.body = `${hit[1]} · أول مرة يدخل التطبيق`; }
    } catch (err) { /* يبقى العنوان العام */ }
    return d;
}
// ترتيب نص الإشعار قبل لا يطلع (مهما كان المرسل): عنوان الإعلان نفسه بدون «إعلان:»، والنص بدون رموز التنسيق،
// والمحاضرة الجديدة عنوانها اسم المحاضرة وتحته المادة
const RLM = '‏';
const plain = s => String(s || '').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\*\*|__|~~|`/g, '')
    .split('\n').map(l => l.replace(/^\s*(#{1,6}|[-*•])\s+/, '').replace(/\s+/g, ' ').trim()).filter(Boolean).join(' · ');
function tidy(d) {
    const en = d.lang === 'en', tag = String(d.tag || '');
    let title = plain(d.title), body = plain(d.body);
    if (tag.startsWith('a-')) {
        title = title.replace(/^(إعلان|Announcement)\s*[:·]\s*/, '') || (en ? 'New announcement' : 'إعلان جديد');
        body = body || (en ? 'New announcement · open the app to read it' : 'إعلان جديد · افتح التطبيق حتى تقراه');
        if (tag.startsWith('a-exam-')) d = { ...d, url: './#/exams' };
    } else if (tag.startsWith('l-')) {
        const subj = title.split(' · ').slice(1).join(' · ');
        if (body) { title = body; body = (en ? 'New lecture' : 'محاضرة جديدة') + (subj ? ' · ' + subj : ''); }
    }
    // تذكير امتحان وصل متأخر (الموبايل كان مطفي): بيوم الامتحان «باجر» تصير «اليوم»
    const x = /^(?:a-)?exam-.*?(\d{4}-\d{2}-\d{2})/.exec(tag), t = new Date(), today = [t.getFullYear(), t.getMonth() + 1, t.getDate()].map(n => String(n).padStart(2, '0')).join('-');
    if (x && x[1] <= today) title = title.replace(/^(باجر |Tomorrow: )/, x[1] < today ? '' : en ? 'Today: ' : 'اليوم ');
    if (!en) { title = RLM + title; body = body && RLM + body; }
    return { ...d, title, body };
}
// رسالة بالمحادثة: الاسم والنص يطلعون بس إذا صاحبها بعده مسجّل دخول بهذا الجهاز (chat.js يحط العلامة، وتنمسح ويا الخروج)
async function chatNote(d) {
    const r = await caches.match('./__chat').catch(() => null), en = d.lang === 'en';
    if (r) return { ...d, count: await r.text() === '1' };
    return { ...d, n: 0, url: './#/chat/list', title: en ? 'New chat message' : 'رسالة جديدة بالمحادثة', body: en ? 'Open the app to read it' : 'افتح التطبيق حتى تقراها' };
}
// بعد ما يطلع: التطبيق إذا مفتوح يعرف، وعدد غير المقروء يطلع على أيقونته. واحد ورا الثاني، حتى لو وصل إشعارين سوة يطلع مجموعهم
let line = Promise.resolve();
const chatShown = d => (line = line.then(() => shownOne(d)).catch(() => {}));
async function shownOne(d) {
    (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).forEach(w => w.postMessage({ chat: String(d.tag).slice(5) }));
    if (!d.count || !self.navigator.setAppBadge) return;
    const un = new Map((await self.registration.getNotifications()).map(x => [x.tag, (x.data || {}).n || 0])).set(d.tag, +d.n || 0);
    const n = [...un.values()].reduce((a, x) => a + x, 0);
    if (n) await self.navigator.setAppBadge(n);
}
self.addEventListener('push', e => {
    let d = {};
    try { d = e.data ? e.data.json() : {}; } catch (err) { d = { body: e.data && e.data.text() }; }
    e.waitUntil((d.kind === 'login' && d.h ? loginTitle(d) : d.kind === 'chat' ? chatNote(d) : Promise.resolve(d)).then(tidy).then(d => self.registration.showNotification(d.title || 'CTE', {
        body: d.body || '', tag: d.tag, lang: d.lang || 'ar', dir: d.dir || 'rtl',
        icon: 'icons/icon-192.png?v=4', badge: 'icons/badge-96.png', timestamp: Date.now(), data: { url: d.url || './', n: +d.n || 0 },
        // صوت واهتزاز: الصوت نفسه صوت إشعارات الجهاز (المتصفح ما يسمح بصوت خاص)، و renotify يخلّي الإشعار اللي يحل محل
        // إشعار قديم بنفس الـ tag (مثل «محاضرات جديدة») يرن من جديد بدل ما ينزل ساكت
        silent: false, renotify: !!d.tag, vibrate: [180, 80, 180]
    }).then(() => (d.kind === 'chat' ? chatShown(d) : 0))));
});
self.addEventListener('notificationclick', e => {
    e.notification.close();
    const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
    e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
        const w = ws.find(c => c.url.startsWith(self.registration.scope));
        if (!w) return self.clients.openWindow(url);
        const to = new URL(w.url); to.hash = new URL(url).hash || '#/';   // التطبيق مفتوح: تتغير الصفحة بيه بدون ما يعيد التحميل
        return w.focus().then(() => w.navigate(to.href)).catch(() => self.clients.openWindow(url));
    }));
});

const put = (name, req, res) => { if (res && res.ok && res.status === 200) { const copy = res.clone(); caches.open(name).then(c => c.put(req, copy)); } return res; };

self.addEventListener('fetch', e => {
    const req = e.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);
    const isStorage = /\.supabase\.co$/.test(url.hostname) && url.pathname.includes('/storage/v1/object/public/');
    if (url.origin !== location.origin && !isStorage) return;   // قاعدة البيانات وأي موقع ثاني: بدون تدخل

    // الفيديو: من الشبكة مباشرة وبدون حفظ. المتصفح يطلبه قطعًا (Range)، والآيفون ما يشغّله إذا رجعناله الملف كامل من الحفظ
    if (req.headers.has('range') || /\.(mp4|webm|m4v|mov)$/i.test(url.pathname)) return;

    // ملفات المحاضرات: المحفوظة أولًا
    if (isStorage || url.pathname.includes('/content/')) {
        e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => put(FILES_CACHE, req, res))));
        return;
    }
    // المجسمات وأغلفة الملفات: من الجهاز مباشرة، وتنحفظ أول مرة
    if (url.pathname.includes('/img/')) {
        e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => put(ART_CACHE, req, res))));
        return;
    }
    // الصفحة: الشبكة أولًا مع مهلة
    if (req.mode === 'navigate') {
        e.respondWith(new Promise(resolve => {
            let done = false;
            const fallback = () => caches.match('index.html').then(r => r || caches.match('./'));
            const t = setTimeout(() => fallback().then(r => { if (r && !done) { done = true; resolve(r); } }), 2500);
            fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then(res => { put(CACHE, 'index.html', res); if (!done) { done = true; clearTimeout(t); resolve(res); } })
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
