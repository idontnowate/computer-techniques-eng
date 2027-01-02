/* sw.js — يحفظ التطبيق على الجهاز حتى يفتح بسرعة ويشتغل بدون إنترنت
 * - الصفحة (index.html): من الشبكة أولًا (وتتجاوز كاش المتصفح حتى توصل النسخة الجديدة فورًا)، وإذا تأخرت أكثر من ثانيتين ونص أو رجع الخادم خطأ تنفتح النسخة المحفوظة.
 * - ملفات التطبيق المرقّمة (?v=…) والخطوط: من الجهاز مباشرة (لا تتغير إلا برقم جديد).
 * - الملفات الثانية (manifest...): من الجهاز فورًا، وتتحدث بالخلفية.
 * - كل ملف إله رقمه (آخر نسخة تغيّر بيها): التحديث ينزّل اللي تغيّر بس، والباقي ينتقل من النسخة السابقة وهو بمكانه بالجهاز.
 * - النسخة الجديدة تشتغل بس إذا وصلت كل ملفاتها. إذا انقطع النت بالنص تبقى القديمة كاملة، واللي نزل ينحفظ والباقي يكمل بالفتحة الجاية.
 * - أي طلب ينقطع أو يرجع «الخادم مشغول» ينعاد مرة ثانية بعد لحظة.
 * - المجسمات وأغلفة الملفات (img/): من الجهاز، وما تنزل من جديد ويا كل تحديث.
 * - ملفات المحاضرات (content/ و Supabase Storage): تنحفظ بعد أول فتح، إلا الفيديو: من الشبكة مباشرة (حجمه كبير ويتحمّل قطع).
 * - طلبات قاعدة البيانات لا تنحفظ هنا (data.js يحفظ آخر نسخة بنفسه).
 * عند أي تعديل: شغّل tools/bump.py حتى يتغير الرقم V بكل الملفات.
 */
const V = '100';
const CACHE = 'lectures-app-v' + V;
const FILES_CACHE = 'lectures-files-v1';
const ART_CACHE = 'cte-art1';   // المجسمات وأغلفة الملفات (img/): تبقى على الجهاز بين التحديثات. الرقم = ART بـ icons.js، ويتغيرون سوة
// رقم كل ملف. يكتبها tools/bump.py، لا تعدّلها هنا
const FILES = { 'prefs.js': 94, 'i18n.js': 100, 'style.css': 100, 'config.js': 90, 'data.js': 100, 'icons.js': 94, 'names.js': 90, 'campus3d.js': 91, 'chat.js': 97, 'app.js': 100, 'glass.js': 91, 'glossary.js': 99, 'data/seed.json': 99, 'lab.js': 94, 'lab.css': 97, 'lab-el.js': 93, 'lab-dg.js': 92, 'lab-cp.js': 92, 'lab-dr.js': 93, 'lab-ws.js': 93, 'lab-mt.js': 93, 'admin.js': 100 };
const at = f => `${f}?v=${FILES[f]}`, LATER = ['lab.js', 'lab.css', 'lab-el.js', 'lab-dg.js', 'lab-cp.js', 'lab-dr.js', 'lab-ws.js', 'lab-mt.js', 'admin.js'];
const LAZY = [...LATER.map(at), 'vendor/supabase-js-2.45.4.js'];   // تنطلب وقت الحاجة. التحديث يجيبها بس للي عنده نسختها القديمة (يعني يستعملها)
const CORE = [
    './', 'index.html', 'manifest.webmanifest',
    ...Object.keys(FILES).filter(f => !LATER.includes(f)).map(at),
    'icons/icon-192.png?v=4', 'icons/favicon-64.png?v=4',
    'fonts/plex-arabic-400.woff2', 'fonts/plex-arabic-600.woff2', 'fonts/plex-arabic-700.woff2',
    'fonts/plex-latin-400.woff2', 'fonts/plex-latin-600.woff2', 'fonts/plex-latin-700.woff2'
];

// الملف المرقّم والخطوط والمكتبة (اسمها بيه رقمها): إذا موجود بالجهاز بنفس الرقم ينتقل بدون تنزيل. والصفحة نفسها تنزل كل مرة
const stays = u => /[?]v=|^(fonts|vendor)\//.test(u), isPage = u => /^(\.\/|index\.html)$/.test(u);
const wait = ms => new Promise(r => setTimeout(r, ms));
const saved = (u, opt) => caches.match(u, opt).catch(() => undefined);   // إذا الحفظ نفسه ما جاوب ناخذ من الشبكة
const net = (req, opt) => fetch(req, opt).then(r => { if (r.status >= 500 || r.status === 429) throw r; return r; }).catch(() => wait(700).then(() => fetch(req, opt)));
const mine = async res => new RegExp(`cte-version["']? +content=["']?${V}\\b`).test(await res.text());   // الصفحة من نفس نسخة هذا الملف
// يحفظ ملف واحد بالنسخة الجديدة، ويرجع 1 إذا انحفظ و 0 إذا ما ينراد. وإذا ما وصل بعد 3 محاولات أو ما انحفظ يرمي خطأ.
// lazy: ملف ينطلب وقت الحاجة (مثل المختبر). اللي عنده نسخته القديمة تجيه الجديدة ويا التحديث، حتى ما يختفي من جهازه ويحتاج نت لحظة ما يفتحه
async function bring(c, u, lazy) {
    const hit = stays(u) && await saved(u);
    if (hit) return c.put(u, hit).then(() => 1);
    if (lazy && !(await saved(u, { ignoreSearch: true }))) return 0;
    for (let i = 0; ; i++) {
        const r = await fetch(u, { cache: stays(u) ? 'default' : 'no-cache' }).catch(() => null);
        if (r && r.ok && (!isPage(u) || await mine(r.clone()).catch(() => false))) return c.put(u, r).then(() => 1);
        if (r && r.status === 404) return 0;   // ملف مو موجود بالموقع: ما يوكف التحديث كله
        if (i === 2) throw new Error(u);
        await wait(1000 * (i + 1));
    }
}
self.addEventListener('install', e => {
    e.waitUntil(caches.open(CACHE).then(async c => {
        const got = await Promise.all([...CORE.map(u => bring(c, u)), ...LAZY.map(u => bring(c, u, true))].map(p => p.catch(() => -1)));
        // نعد اللي انحفظ فعلًا: التصفح الخاص بسفاري يضيّع حفظ تحديث انقطع بنصه، فنمسحه ونبدي من جديد
        const lost = (await c.keys()).length < got.filter(x => x > 0).length;
        if (lost) await caches.delete(CACHE);
        if (self.registration.active && (lost || got.includes(-1))) throw new Error('update incomplete');   // تبقى النسخة اللي عنده
        return self.skipWaiting();
    }));
});
// محاضرات انشالت من الموقع: ملفاتها المحفوظة بالجهاز تنمسح ويا التحديث، حتى ما تبقى تاخذ مساحة
const OLD_FILES = ['content/english-l1-original.pdf', 'content/english-l1-translated.pdf'];
self.addEventListener('activate', e => {
    e.waitUntil(caches.keys().then(keys => Promise.all([
        ...keys.filter(k => k !== CACHE && k !== FILES_CACHE && k !== ART_CACHE && !/^cte-(admin|chat|face)$/.test(k)).map(k => caches.delete(k)),
        keys.includes(FILES_CACHE) && caches.open(FILES_CACHE).then(c => Promise.all(OLD_FILES.map(u => c.delete(u, { ignoreSearch: true })))).catch(() => {})
    ])).then(() => self.clients.claim()));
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
        e.respondWith(saved(req).then(hit => hit || net(req).then(res => put(FILES_CACHE, req, res))));
        return;
    }
    // المجسمات وأغلفة الملفات: من الجهاز مباشرة، وتنحفظ أول مرة
    if (url.pathname.includes('/img/')) {
        e.respondWith(saved(req).then(hit => hit || net(req).then(res => put(ART_CACHE, req, res))));
        return;
    }
    // الصفحة: الشبكة أولًا مع مهلة. وتنحفظ بس إذا من نفس هاي النسخة: الجديدة تنحفظ ويا ملفاتها كلها (install)، حتى ما تبقى صفحة جديدة بدون ملفاتها إذا انقطع النت
    if (req.mode === 'navigate') {
        e.respondWith(new Promise(resolve => {
            let done = false;
            const fallback = () => caches.open(CACHE).then(c => c.match('index.html')).catch(() => undefined).then(r => r || saved('index.html')).then(r => r || saved('./'));
            const keep = res => { if (!res.ok) return; const copy = res.clone(); mine(res.clone()).then(y => y && put(CACHE, 'index.html', copy)).catch(() => { }); };
            const t = setTimeout(() => fallback().then(r => { if (r && !done) { done = true; resolve(r); } }), 2500);
            fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then(res => {
                if (!res.ok && /\/(index\.html)?$/.test(url.pathname)) throw res;
                keep(res); if (!done) { done = true; clearTimeout(t); resolve(res); }
            }).catch(x => fallback().then(r => { if (!done) { done = true; clearTimeout(t); resolve(r || (x instanceof Response ? x : Response.error())); } }));
        }));
        return;
    }
    // الملفات المرقّمة والخطوط: من الجهاز مباشرة
    if (url.searchParams.has('v') || url.pathname.includes('/fonts/') || url.pathname.includes('/vendor/')) {
        e.respondWith(saved(req).then(hit => hit || net(req).then(res => put(CACHE, req, res))));
        return;
    }
    // الباقي (manifest...): المحفوظ فورًا ويتحدث بالخلفية
    e.respondWith(saved(req).then(hit => {
        const fresh = fetch(req).then(res => put(CACHE, req, res)).catch(() => hit || Response.error());
        return hit || fresh;
    }));
});
