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

    // القراءة للطلاب: طلبات مباشرة لـ REST (بدون تحميل مكتبة Supabase الكبيرة)، وكلها بنفس الوقت
    async function rest(path) {
        const r = await fetch(`${CFG.supabaseUrl}/rest/v1/${path}`, { headers: { apikey: CFG.supabaseKey, Accept: 'application/json' } });
        if (!r.ok) throw new Error(`تعذر تحميل البيانات (${r.status})`);
        return r.json();
    }
    async function fetchRemote() {
        const parts = await Promise.all([
            ...TABLES.map(t => { const [col, asc] = ORDER[t]; return rest(`${t}?select=*&order=${col}.${asc ? 'asc' : 'desc'}.nullslast`); }),
            rest('settings?select=value&key=eq.admins')   // بصمات المشرفين
        ]);
        const out = {};
        TABLES.forEach((t, i) => { out[t] = parts[i] || []; });
        const st = parts[TABLES.length];
        out.admins = (st && st[0] && st[0].value) || [];
        return out;
    }

    // نسخ «مع الشرح» انشالت: كل محاضرة الأصلية + المترجمة (الورش عربية أصلاً: الأصلية بس).
    // القاعدة بعدها بيها القوائم القديمة، فتتبدل هنا. رابط المترجمة يحمل رقم نسخة (?v=): إذا انبنى الملف من جديد
    // يتغير الرقم هنا، فالموبايلات تنزّل الجديد بدل المحفوظ عندها، حتى لو القاعدة بيها الرابط القديم.
    const EXPLAINED = /(^|\/)(digital-l[12]|electrical-ch1|electrical-lab1|math-l[12]|workshops-l1)-explained\.pdf$/;
    const TRANSLATED = {
        'digital-1': 'content/digital-l1-translated.pdf?v=2', 'digital-2': 'content/digital-l2-translated.pdf?v=2',
        'electrical-1': 'content/electrical-ch1-translated.pdf?v=2', 'electrical-lab-1': 'content/electrical-lab1-translated.pdf?v=2',
        'math-1': 'content/math-l1-translated.pdf?v=2', 'math-2': 'content/math-l2-translated.pdf?v=2',
        'electrical-2': 'content/electrical-ch2-translated.pdf?v=1'
    };
    // فيديوهات الشرح بالترتيب: تنحط أول القائمة بدل أي نسخة منها بالقاعدة
    const VIDEOS = {
        'electrical-1': [
            { label: 'فيديو الشرح', note: 'صوت عربي', url: 'content/electrical-ch1-video-ar.mp4', type: 'video', poster: 'content/electrical-ch1-video-ar.jpg' }
        ],
        'electrical-2': [
            { label: 'فيديو الشرح', note: 'صوت عربي', url: 'content/electrical-ch2-video-ar.mp4', type: 'video', poster: 'content/electrical-ch2-video-ar.jpg' }
        ]
    };
    // ملفات انشالت من التطبيق: إذا القاعدة بعدها بيها ما تنعرض (فيديو الشرح الإنكليزي للفصل الأول)
    const DROPPED = new Set(['content/electrical-ch1-video.mp4']);
    // قاعة تغيّر اسمها (عملي المبادئ الرقمية، بناية B الطابق الرابع). إذا القاعدة بعدها بالاسم القديم ينعرض الجديد،
    // ولمن ينحفظ الاسم الجديد من لوحة المشرف هذا السطر ما يسوي شي.
    const HALL_NAMES = { 'lab-digital': ['مختبر المعالج', 'معالج وحاسبة دقيقة'] };
    // محاضرات جديدة تنعرض للكل حتى قبل ما ينضاف سجلها بالقاعدة. أول ما ينحفظ سجل بنفس المعرف
    // (من لوحة المشرف أو supabase/electrical_ch1_ch2.sql) القاعدة تغلب وهذا ما يسوي شي.
    const EXTRA_LECTURES = [{
        id: "electrical-2",
        subject_id: "electrical",
        num: 2,
        kind: null,
        title: "الفصل الثاني: تحويلات الدوائر",
        title_en: "Chapter 2: Circuit Transformations",
        summary: "دوائر التوالي والتوازي، قاعدتا مقسم الجهد ومقسم التيار، أرضي الدائرة، دوائر التوالي-التوازي، مصادر التيار على التوازي وتحويل المصادر، تحويلات النجمة-المثلث (Y-Δ)، والدائرة المفتوحة ودائرة القصر.",
        created_at: "2026-12-15T08:00:00+00:00",
        files: [{"label": "الفصل الأصلي", "url": "content/electrical-ch2-original.pdf", "type": "pdf"}],
        quiz: [
            {"q": "ثلاث مقاومات 3Ω و 5Ω و 4Ω على التوالي مع مصدر 36V. التيار =", "q_en": "Three resistors of 3 Ω, 5 Ω and 4 Ω are in series with a 36 V source. The current is:", "options": ["12A", "3A", "9A", "0.33A"], "options_en": ["12 A", "3 A", "9 A", "0.33 A"], "answer": 1, "explain": "RT = 3 + 5 + 4 = 12 Ω، I = E/RT = 36/12 = 3 A", "explain_en": "RT = 3 + 5 + 4 = 12 Ω, I = E/RT = 36/12 = 3 A"},
            {"q": "مصدر 20V يغذي مقاومتين 2kΩ و 8kΩ على التوالي. الجهد على المقاومة 8kΩ =", "q_en": "A 20 V source feeds 2 kΩ and 8 kΩ in series. The voltage across the 8 kΩ resistor is:", "options": ["4V", "10V", "16V", "8V"], "options_en": ["4 V", "10 V", "16 V", "8 V"], "answer": 2, "explain": "قاعدة مقسم الجهد: vx = E × Rx/RT = 20 × 8/10 = 16 V", "explain_en": "Voltage divider rule: vx = E × Rx/RT = 20 × 8/10 = 16 V"},
            {"q": "جهد النقطة a يساوي 9V وجهد النقطة b يساوي 4V بالنسبة للأرضي. الجهد Vab =", "q_en": "Point a is at 9 V and point b is at 4 V with respect to ground. The voltage Vab is:", "options": ["5V", "13V", "2.25V", "36V"], "options_en": ["5 V", "13 V", "2.25 V", "36 V"], "answer": 0, "explain": "Vab = Va − Vb = 9 − 4 = 5 V", "explain_en": "Vab = Va − Vb = 9 − 4 = 5 V"},
            {"q": "مقاومتان 6Ω و 3Ω على التوازي. المقاومة المكافئة =", "q_en": "Two resistors, 6 Ω and 3 Ω, are in parallel. The equivalent resistance is:", "options": ["9Ω", "4.5Ω", "18Ω", "2Ω"], "options_en": ["9 Ω", "4.5 Ω", "18 Ω", "2 Ω"], "answer": 3, "explain": "RT = (R1 × R2)/(R1 + R2) = (6 × 3)/9 = 2 Ω، وهي أصغر من أصغر مقاومة.", "explain_en": "RT = (R1 × R2)/(R1 + R2) = (6 × 3)/9 = 2 Ω, which is smaller than the smallest resistor."},
            {"q": "أربع مقاومات متساوية، قيمة كل منها 20Ω، موصولة على التوازي. المقاومة الكلية =", "q_en": "Four equal 20 Ω resistors are connected in parallel. The total resistance is:", "options": ["80Ω", "5Ω", "20Ω", "10Ω"], "options_en": ["80 Ω", "5 Ω", "20 Ω", "10 Ω"], "answer": 1, "explain": "RT = R/N = 20/4 = 5 Ω", "explain_en": "RT = R/N = 20/4 = 5 Ω"},
            {"q": "تيار كلي 12A يدخل فرعين متوازيين: R1 = 2Ω و R2 = 4Ω. التيار I1 =", "q_en": "A total current of 12 A enters two parallel branches, R1 = 2 Ω and R2 = 4 Ω. The current I1 is:", "options": ["8A", "4A", "6A", "3A"], "options_en": ["8 A", "4 A", "6 A", "3 A"], "answer": 0, "explain": "قاعدة مقسم التيار: I1 = IT × R2/(R1 + R2) = 12 × 4/6 = 8 A", "explain_en": "Current divider rule: I1 = IT × R2/(R1 + R2) = 12 × 4/6 = 8 A"},
            {"q": "مصدرا تيار على التوازي: الأول 5A باتجاه الأعلى، والثاني 2A باتجاه الأسفل. المصدر المكافئ =", "q_en": "Two current sources are in parallel: 5 A pointing up and 2 A pointing down. The equivalent source is:", "options": ["7A للأعلى", "3A للأسفل", "3A للأعلى", "7A للأسفل"], "options_en": ["7 A up", "3 A down", "3 A up", "7 A down"], "answer": 2, "explain": "نجمع التيارات التي باتجاه واحد ونطرح المعاكسة: I = 5 − 2 = 3 A، والمكافئ باتجاه الأكبر (للأعلى).", "explain_en": "Add the currents in one direction and subtract the opposite ones: I = 5 − 2 = 3 A, pointing like the larger one (up)."},
            {"q": "مصدر جهد 12V موصول معه على التوالي مقاومة 4Ω. عند تحويله إلى مصدر تيار يصبح:", "q_en": "A 12 V voltage source has a 4 Ω series resistor. Converted to a current source, it becomes:", "options": ["48A مع 4Ω على التوازي", "3A مع 4Ω على التوالي", "12A مع 4Ω على التوازي", "3A مع 4Ω على التوازي"], "options_en": ["48 A with 4 Ω in parallel", "3 A with 4 Ω in series", "12 A with 4 Ω in parallel", "3 A with 4 Ω in parallel"], "answer": 3, "explain": "I = E/Rs = 12/4 = 3 A، وتبقى Rs = 4 Ω نفسها لكن على التوازي مع مصدر التيار.", "explain_en": "I = E/Rs = 12/4 = 3 A, and the same Rs = 4 Ω goes in parallel with the current source."},
            {"q": "شبكة نجمة (Y) متوازنة، مقاومة كل ذراع فيها 10Ω. مقاومة كل ضلع في المثلث (Δ) المكافئ =", "q_en": "A balanced wye (Y) network has 10 Ω in each arm. Each resistor of the equivalent delta (Δ) is:", "options": ["3.33Ω", "30Ω", "10Ω", "20Ω"], "options_en": ["3.33 Ω", "30 Ω", "10 Ω", "20 Ω"], "answer": 1, "explain": "في الشبكة المتوازنة: RΔ = 3RY = 3 × 10 = 30 Ω", "explain_en": "For a balanced network: RΔ = 3RY = 3 × 10 = 30 Ω"},
            {"q": "دائرة القصر (Short circuit) بين طرفين يكون فيها:", "q_en": "A short circuit between two terminals has:", "options": ["التيار صفر دائماً", "الجهد يساوي جهد المصدر دائماً", "الجهد بين الطرفين صفر، والتيار قد يكون بأي مقدار", "مقاومة لا نهائية"], "options_en": ["Always zero current", "Always the full source voltage across it", "Zero voltage across it, while the current can be any value", "Infinite resistance"], "answer": 2, "explain": "دائرة القصر مقاومتها صفر، فالجهد عليها صفر دائماً ويمكن أن يمر فيها أي تيار. أما الدائرة المفتوحة فتيارها صفر.", "explain_en": "A short circuit has zero resistance, so its voltage is always zero while any current can flow. It is the open circuit that has zero current."}
        ]
    }];
    const noQuery = u => String(u || '').split('?')[0];
    function lectureFiles(l) {
        const url = TRANSLATED[l.id], vids = VIDEOS[l.id] || [];
        const files = (l.files || []).filter(f => {
            const u = noQuery(f && f.url);
            return !EXPLAINED.test(u) && !DROPPED.has(u) && !(url && u === noQuery(url)) && !vids.some(v => u === v.url);
        });
        if (url) {
            const i = files.findIndex(f => /-original\.pdf$/.test(noQuery(f && f.url)));
            const label = i >= 0 && /^الفصل/.test(files[i].label || '') ? 'الفصل المترجم' : 'المحاضرة المترجمة';
            files.splice(i >= 0 ? i + 1 : files.length, 0, { label, url, type: 'pdf' });
        }
        return [...vids.map(v => ({ ...v })), ...files];
    }

    function normalize(d) {
        const out = {};
        TABLES.forEach(t => { out[t] = Array.isArray(d && d[t]) ? d[t] : []; });
        EXTRA_LECTURES.forEach(x => { if (!out.lectures.some(l => String(l.id) === x.id)) out.lectures.push(JSON.parse(JSON.stringify(x))); });
        out.lectures.forEach(l => { l.files = lectureFiles(l); l.quiz = l.quiz || []; });
        out.halls.forEach(h => { const n = HALL_NAMES[h.id]; if (n && String(h.name || '').trim() === n[0]) h.name = n[1]; });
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
        const update = base => fresh.then(d => { if (JSON.stringify(d) !== JSON.stringify(base)) onFresh && onFresh(d); }).catch(() => { /* بدون إنترنت: تبقى النسخة المحفوظة */ });
        if (cached) { update(cached); return { data: normalize(cached), offline: false }; }
        // أول زيارة: ننتظر قاعدة البيانات 2.5 ثانية بالأكثر، وإذا تأخرت نعرض المحتوى المرفق ويتحدث لمن توصل
        if (configured()) {
            const slow = new Promise(ok => setTimeout(() => ok(null), 2500));
            const first = await Promise.race([fresh.catch(() => null), slow]);
            if (first) return { data: first, offline: false };
            try { const s = normalize({ ...(await fetchSeed()), fromSeed: true }); update(s); return { data: s, offline: false }; } catch (e) { /* نكمل للانتظار */ }
        }
        try { return { data: await fresh, offline: false }; }
        catch (e) { return { data: normalize(null), offline: true, error: e.message }; }
    }

    const UPLOAD_TYPES = ['pdf', 'ppt', 'pptx', 'doc', 'docx', 'png', 'jpg', 'jpeg', 'webp'];
    const UPLOAD_MAX_MB = 50;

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
            // أنواع وحجم محددة (نفس حدود الـ bucket بـ supabase/storage_limits.sql)
            const ext = (String(file.name).match(/\.([a-z0-9]+)$/i) || [, ''])[1].toLowerCase();
            if (!UPLOAD_TYPES.includes(ext)) throw new Error(`نوع الملف غير مسموح (.${ext || '؟'}). المسموح: ${UPLOAD_TYPES.join('، ')}`);
            if (file.size > UPLOAD_MAX_MB * 1024 * 1024) throw new Error(`الملف أكبر من ${UPLOAD_MAX_MB} ميغا`);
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
        // يعلّم اشتراك التنبيهات بهذا الجهاز كاشتراك مشرف (حتى توصله إشعارات الدخول)
        async pushAdmin(endpoint) { const c = await client(); check(await c.rpc('push_admin', { e: endpoint })); },
        // تعديل أسماء كروب (البصمات + القائمة المشفرة) بدون لمس باقي حقوله
        async saveNames(id, keys, names_enc) {
            const c = await client();
            if (!check(await c.auth.getSession()).session) throw new Error('سجّل دخول بلوحة المشرف أولًا');
            const r = check(await c.from('groups').update({ keys, names_enc }).eq('id', id).select('id'));
            if (!r || !r.length) throw new Error('ما انحفظ: تأكد إنك داخل بحساب المشرف');
            localStorage.removeItem(CACHE_KEY);
        },
        async saveAdmins(list) { const c = await client(); check(await c.from('settings').upsert({ key: 'admins', value: list })); },
        async dropLogins(hs) {
            const c = await client();
            for (let i = 0; i < hs.length; i += 100) check(await c.from('logins').delete().in('h', hs.slice(i, i + 100)));
        },
        async dropLogin(h) { const c = await client(); check(await c.from('logins').delete().eq('h', h)); },
        // سجل الدخول (للمشرف فقط، RLS)؛ يرجع null إذا ماكو جلسة مشرف أو الجدول مو موجود
        async logins() {
            if (!configured()) return null;
            const c = await client();
            if (!check(await c.auth.getSession()).session) return null;
            let r = await c.from('logins').select('h,g,first_at,last_at,n,agreed_at,agreed_v');
            if (r.error) r = await c.from('logins').select('h,g,first_at,last_at,n');   // قبل terms.sql
            return r.error ? null : r.data;
        },
        refresh() { localStorage.removeItem(CACHE_KEY); }
    };

    window.AppData = { load, admin, configured };
})();
