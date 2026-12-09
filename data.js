/* data.js — مصدر المحتوى
 *
 * - إذا كان Supabase مربوطًا (config.js): يقرأ الجداول من هناك، ولوحة المشرف تكتب فيها.
 * - إذا لم يُربط بعد: يقرأ data/seed.json (للتجربة)، ولوحة المشرف تطلب الربط أولًا.
 * - آخر نسخة ناجحة تُحفظ على الجهاز، فيعمل التطبيق بدون إنترنت.
 */
(function () {
    const CFG = window.APP_CONFIG || {};
    const CACHE_KEY = 'lecturesData:v2';
    const TABLES = ['subjects', 'lectures', 'announcements', 'groups', 'halls', 'timetable'];
    const ORDER = {
        subjects: ['sort', true], lectures: ['num', true], announcements: ['created_at', false],
        groups: ['sort', true], halls: ['sort', true], timetable: ['start_time', true]
    };
    const configured = () => !!(CFG.supabaseUrl && CFG.supabaseKey);

    let sb = null;
    function loadLib() {
        if (window.supabase) return Promise.resolve();
        return new Promise((ok, fail) => {
            const s = document.createElement('script');
            s.src = 'vendor/supabase-js-2.45.4.js';
            s.onload = ok; s.onerror = () => fail(new Error('تعذر تحميل مكتبة Supabase'));
            document.head.appendChild(s);
        });
    }
    async function client() {
        if (!configured()) throw new Error('التطبيق غير مربوط بـ Supabase بعد (config.js)');
        if (sb) return sb;
        await loadLib();
        sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, {
            auth: { persistSession: true, autoRefreshToken: true, storageKey: 'lecturesAuth' }
        });
        return sb;
    }
    const check = ({ data, error }) => { if (error) throw new Error(error.message); return data; };

    function readCache() { try { return JSON.parse(localStorage.getItem(CACHE_KEY)); } catch (e) { return null; } }
    function writeCache(d) { try { localStorage.setItem(CACHE_KEY, JSON.stringify(d)); } catch (e) { /* المساحة ممتلئة: نكمل بدون حفظ */ } }

    async function fetchSeed() {
        const r = await fetch('data/seed.json', { cache: 'no-cache' });
        if (!r.ok) throw new Error('تعذر تحميل المحتوى');
        return r.json();
    }

    async function fetchRemote() {
        const c = await client();
        const parts = await Promise.all(TABLES.map(t => {
            const [col, asc] = ORDER[t];
            return c.from(t).select('*').order(col, { ascending: asc, nullsFirst: false });
        }));
        const out = {};
        TABLES.forEach((t, i) => { out[t] = check(parts[i]) || []; });
        // بصمات المشرفين من جدول الإعدادات
        const st = check(await c.from('settings').select('*').eq('key', 'admins'));
        out.admins = (st && st[0] && st[0].value) || [];
        return out;
    }

    function normalize(d) {
        const out = {};
        TABLES.forEach(t => { out[t] = Array.isArray(d && d[t]) ? d[t] : []; });
        out.lectures.forEach(l => { l.files = l.files || []; l.quiz = l.quiz || []; });
        out.groups.forEach(g => { g.keys = g.keys || []; delete g.members; });
        out.admins = Array.isArray(d && d.admins) ? d.admins : [];   // بصمات أسماء المشرفين
        out.fromSeed = !!(d && d.fromSeed);   // المحتوى من الملف التجريبي (قاعدة البيانات فارغة أو غير جاهزة)
        return out;
    }

    // يرجع المحتوى: من الجهاز فورًا إن وُجد، ثم يحدّثه من المصدر (onFresh)
    async function load(onFresh) {
        const cached = readCache();
        // إذا قاعدة البيانات بعدها فارغة (قبل الاستيراد) أو ما جاهزة، نعرض المحتوى من seed.json حتى ما يطلع التطبيق فارغ
        const seed = () => fetchSeed().then(d => ({ ...d, fromSeed: true }));
        const src = configured()
            ? fetchRemote().then(d => (d.subjects.length || d.groups.length) ? d : seed()).catch(seed)
            : seed();
        const fresh = src.then(d => {
            d = normalize(d); writeCache(d); return d;
        });
        if (cached) {
            fresh.then(d => { if (JSON.stringify(d) !== JSON.stringify(cached)) onFresh && onFresh(d); }).catch(() => { /* بدون إنترنت: تبقى النسخة المحفوظة */ });
            return { data: normalize(cached), offline: false };
        }
        try { return { data: await fresh, offline: false }; }
        catch (e) { return { data: normalize(null), offline: true, error: e.message }; }
    }

    // ===== للمشرف =====
    const admin = {
        configured,
        async session() { if (!configured()) return null; const c = await client(); return check(await c.auth.getSession()).session; },
        async signIn(email, password) { const c = await client(); return check(await c.auth.signInWithPassword({ email, password })); },
        async signOut() { const c = await client(); await c.auth.signOut(); },
        async isAdmin() { const c = await client(); return !!check(await c.rpc('is_admin')); },
        async save(table, row) {
            const c = await client();
            const clean = { ...row };
            Object.keys(clean).forEach(k => { if (clean[k] === '' || clean[k] === undefined) clean[k] = null; });
            if (!clean.id) delete clean.id;
            return check(await c.from(table).upsert(clean).select().single());
        },
        async remove(table, id) { const c = await client(); check(await c.from(table).delete().eq('id', id)); },
        async upload(file, folder) {
            const c = await client();
            const safe = file.name.replace(/[^\w.\-]+/g, '_');
            const path = `${folder}/${Date.now()}-${safe}`;
            check(await c.storage.from(CFG.storageBucket || 'lectures').upload(path, file, { upsert: false, contentType: file.type || undefined }));
            return c.storage.from(CFG.storageBucket || 'lectures').getPublicUrl(path).data.publicUrl;
        },
        // ينقل محتوى data/seed.json إلى Supabase (مرة واحدة عند البداية)
        async importSeed() {
            const c = await client();
            const d = normalize(await fetchSeed());
            for (const t of TABLES) {
                if (!d[t].length) continue;
                check(await c.from(t).upsert(d[t]));
            }
            if (d.admins.length) check(await c.from('settings').upsert({ key: 'admins', value: d.admins }));
            localStorage.removeItem(CACHE_KEY);
        },
        refresh() { localStorage.removeItem(CACHE_KEY); }
    };

    window.AppData = { load, admin, configured };
})();
