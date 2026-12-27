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
    const OFFLINE = /failed to fetch|load failed|networkerror/i;   // كلام المتصفح لمن ينقطع النت: Chrome و Safari و Firefox
    const check = ({ data, error }) => { if (error) throw new Error(OFFLINE.test(error.message) ? 'الإنترنت ضعيف أو مقطوع. تأكد من الاتصال وجرّب مرة ثانية.' : error.message); return data; };

    function readCache() { try { return JSON.parse(localStorage.getItem(CACHE_KEY)); } catch (e) { return null; } }
    function writeCache(d) { try { localStorage.setItem(CACHE_KEY, JSON.stringify(d)); return true; } catch (e) { return false; /* المساحة ممتلئة: نكمل بدون حفظ */ } }

    // ===== فتحة خفيفة لموبايل الطالب =====
    // أسئلة الاختبارات ثلاثة أرباع حجم المحتوى وقليل ما تتغير، وقوائم الأسماء المشفرة للمشرف بس. فكل فتحة ينزل الباقي،
    // والأسئلة تنزل إذا المحاضرة جديدة أو تغيّرت، أو المشرف عدّل من اللوحة (quiz_at)، أو مرّت 12 ساعة على آخر مرة.
    // هذا السجل يحفظ وقت آخر مرة، ورقم تعديل اللوحة، وبصمة كل محاضرة. ما ينحفظ إلا ويا المحتوى نفسه.
    // LIGHT بيه كل أعمدة الجدول ما عدا الثقيل: أي عمود جديد بالقاعدة ينضاف هنا
    const FULL_KEY = 'lecturesFull:v1', FULL_AGE = 12 * 3600e3;
    const LIGHT = { lectures: 'id,subject_id,num,kind,title,title_en,summary,files,created_at', groups: 'id,name,note,sort,keys,created_at' };
    const mark = l => { const x = JSON.stringify(LIGHT.lectures.split(',').map(k => (l[k] === undefined ? null : l[k]))); let h = 5381; for (let i = 0; i < x.length; i++) h = (h * 33 ^ x.charCodeAt(i)) >>> 0; return h.toString(36) + '.' + x.length; };
    function readFull() { try { const f = JSON.parse(localStorage.getItem(FULL_KEY)); return f && f.at && Math.abs(Date.now() - f.at) < FULL_AGE && f.m ? f : null; } catch (e) { return null; } }
    function writeFull(f) { try { if (f) localStorage.setItem(FULL_KEY, JSON.stringify(f)); else localStorage.removeItem(FULL_KEY); } catch (e) { /* المرة الجاية ينزل كامل */ } }

    async function fetchSeed() {
        const r = await fetch('data/seed.json', { cache: 'no-cache' });
        if (!r.ok) throw new Error('تعذر تحميل المحتوى');
        return r.json();
    }

    // القراءة للطلاب: طلبات مباشرة لـ REST (بدون تحميل مكتبة Supabase الكبيرة)، وكلها بنفس الوقت
    async function rest(path) {
        const r = await fetch(`${CFG.supabaseUrl}/rest/v1/${path}`, { headers: { apikey: CFG.supabaseKey, Accept: 'application/json' } });
        if (!r.ok) throw Object.assign(new Error(`تعذر تحميل البيانات (${r.status})`), { status: r.status });
        return r.json();
    }
    // all: المحتوى كامل (أجهزة المشرف). غيره موبايل طالب، و had المحفوظ بيه إذا نكدر نكمل منه الأسئلة
    async function fetchRemote(all, had) {
        const f = !all && had ? readFull() : null;
        const cols = t => (all || (t === 'lectures' && !f) ? '*' : LIGHT[t] || '*');
        const get = t => {
            const [col, asc] = ORDER[t], q = c => rest(`${t}?select=${c}&order=${col}.${asc ? 'asc' : 'desc'}.nullslast`), c = cols(t);
            return c === '*' ? q(c) : q(c).catch(e => { if (e.status === 400) return q('*'); throw e; });   // قاعدة ناقصها عمود
        };
        const parts = await Promise.all([
            ...TABLES.map(get),
            rest('settings?select=key,value&key=in.(admins,exams,exam_sent,quiz_at)')   // بصمات المشرفين، ومواعيد الامتحانات، وسجل تذكيراتها، وآخر تعديل للأسئلة
        ]);
        const out = {};
        TABLES.forEach((t, i) => { out[t] = parts[i] || []; });
        const st = parts[TABLES.length] || [], val = k => (st.find(r => r.key === k) || {}).value;
        out.admins = val('admins') || [];
        out.exams = val('exams') || [];
        out.examSent = val('exam_sent') || null;
        if (all) return out;
        // نفس ترتيب المحفوظ، حتى إذا ما تغيّر شي ما تنرسم الصفحة من جديد
        const old = t => new Map(((had && had[t]) || []).map(x => [String(x.id), x])), qz = val('quiz_at') || 0, ol = old('lectures'), og = old('groups');
        if (f) {
            const lack = l => !('quiz' in l) && (f.q !== qz || f.m[l.id] !== mark(l) || !ol.has(String(l.id)) || !Array.isArray(ol.get(String(l.id)).quiz));
            const need = out.lectures.filter(lack).map(l => String(l.id));
            const got = new Map(need.length ? (await rest(`lectures?select=id,quiz${need.length > 8 ? '' : `&id=in.(${need.map(x => encodeURIComponent(`"${x.replace(/["\\]/g, '\\$&')}"`)).join(',')})`}`)).map(x => [String(x.id), x.quiz]) : []);
            out.lectures = out.lectures.map(l => { const o = ol.get(String(l.id)); return { ...o, ...l, quiz: 'quiz' in l ? l.quiz : got.has(String(l.id)) ? got.get(String(l.id)) : (o || {}).quiz || [] }; });
        }
        out.groups = out.groups.map(g => { const x = { ...og.get(String(g.id)), ...g }; delete x.names_enc; return x; });
        out.part = 1;   // ناقص القوائم المشفرة: صفحات المشرف تجيب الكامل قبل ما تنفتح (full)
        // المشرف ممكن حفظ أسئلة وإحنا ننزّل: إذا رقمه من آخر دقيقة، الفتحة الجاية تنزّلهن مرة ثانية
        out.full = { at: f ? f.at : Date.now(), q: !f && Date.now() - qz < 60e3 ? -1 : qz, m: Object.fromEntries(out.lectures.map(l => [l.id, mark(l)])) };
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
        ],
        // tall: فيديو عمودي (9:16)
        'drawing-1': [
            { label: 'فيديو الشرح', note: 'صوت عربي', url: 'content/drawing-l1-video-ar.mp4', type: 'video', poster: 'content/drawing-l1-video-ar.jpg', tall: true }
        ]
    };
    // ملفات انشالت من التطبيق: إذا القاعدة بعدها بيها ما تنعرض (فيديو الشرح الإنكليزي للفصل الأول)
    const DROPPED = new Set(['content/electrical-ch1-video.mp4']);
    // قاعة تغيّر اسمها (عملي المبادئ الرقمية، بناية B الطابق الرابع). إذا القاعدة بعدها بالاسم القديم ينعرض الجديد،
    // ولمن ينحفظ الاسم الجديد من لوحة المشرف هذا السطر ما يسوي شي.
    const HALL_NAMES = { 'lab-digital': ['مختبر المعالج', 'معالج وحاسبة دقيقة'] };
    // محاضرات جديدة تنعرض للكل حتى قبل ما ينضاف سجلها بالقاعدة. أول ما ينحفظ سجل بنفس المعرف (supabase/drawing_chapters.sql)
    // القاعدة تغلب وهذا ما يسوي شي. واللي صارت بالقاعدة تنشال من هنا حتى يبقى الفتح خفيف (نسختها المرفقة بـ data/seed.json).
    // فصول الرسم الهندسي هنا بدون أسئلتها: اختباراتها تجي من القاعدة بعد تشغيل الملف.
    const EXTRA_LECTURES = [{
        id: "drawing-ch1",
        subject_id: "drawing",
        num: 1,
        kind: null,
        title: "الفصل الأول: أدوات الرسم الهندسي والخطوط والأبعاد",
        title_en: "Chapter 1: Drawing Tools, Lines and Dimensions",
        summary: "أدوات الرسم الهندسي واستعمالاتها، وأنواع الورق وأقلام الرصاص، والخطوط المستمرة والمخفية والمساعدة وسماكاتها، ومقياس الرسم، وقواعد كتابة الأبعاد للأطوال والدوائر وأنصاف الأقطار.",
        created_at: "2026-12-27T12:00:00+00:00",
        files: [{"label": "الفصل الأصلي", "url": "content/drawing-ch1-original.pdf", "type": "pdf"}, {"label": "الفصل المترجم", "url": "content/drawing-ch1-translated.pdf?v=1", "type": "pdf"}],
        quiz: []
    }, {
        id: "drawing-ch3",
        subject_id: "drawing",
        num: 3,
        kind: null,
        title: "الفصل الثالث: المنظور الهندسي",
        title_en: "Chapter 3: Engineering Perspective",
        summary: "معنى المنظور وأغراضه، والإسقاط المتساوي (Isometric) والمضاعف (Dimetric)، ورسم الدوائر على أوجه المنظور خطوة بخطوة، مع لوحات تمارين بأبعادها، ويكمله فيديو الرسم الأيزومتري. ولا يوجد فصل ثانٍ في ملف الأستاذ.",
        created_at: "2026-12-27T12:01:00+00:00",
        files: [{"label": "الفصل الأصلي", "url": "content/drawing-ch3-original.pdf", "type": "pdf"}, {"label": "الفصل المترجم", "url": "content/drawing-ch3-translated.pdf?v=1", "type": "pdf"}],
        quiz: []
    }, {
        id: "drawing-ch4",
        subject_id: "drawing",
        num: 4,
        kind: null,
        title: "الفصل الرابع: مساقط الأجسام",
        title_en: "Chapter 4: Object Projections (Orthographic Views)",
        summary: "إسقاط الزاوية الأولى وترتيب المساقط الثلاثة على الورقة، ومساقط النقطة والمستقيم والسطوح، ومساقط الأسطوانة والمخروط والهرم والموشور والكرة، ثم 12 مثالاً محلولاً لمساقط الأجسام.",
        created_at: "2026-12-27T12:02:00+00:00",
        files: [{"label": "الفصل الأصلي", "url": "content/drawing-ch4-original.pdf", "type": "pdf"}, {"label": "الفصل المترجم", "url": "content/drawing-ch4-translated.pdf?v=1", "type": "pdf"}],
        quiz: []
    }, {
        id: "drawing-cad-1",
        subject_id: "drawing",
        num: 1,
        kind: "عملي",
        title: "الأوتوكاد: واجهة البرنامج وإعداد الرسم",
        title_en: "AutoCAD: Interface and Drawing Setup",
        summary: "واجهة AutoCAD وأجزاؤها، والشريط (Ribbon)، وضبط وحدات الرسم وحدوده على ورقة A4، والشبكة (Grid)، ومساحة الرسم ونظام الإحداثيات.",
        created_at: "2026-12-27T12:03:00+00:00",
        files: [{"label": "الفصل الأصلي", "url": "content/drawing-cad1-original.pdf", "type": "pdf"}, {"label": "الفصل المترجم", "url": "content/drawing-cad1-translated.pdf?v=1", "type": "pdf"}],
        quiz: []
    }, {
        id: "drawing-cad-2",
        subject_id: "drawing",
        num: 2,
        kind: "عملي",
        title: "الأوتوكاد: نوافذ البرنامج والتقاط النقاط",
        title_en: "AutoCAD: Program Windows and Object Snap",
        summary: "النافذتان Model و Layout، وبيئة العمل ونافذة الأوامر، ووظائف الفأرة ولوحة المفاتيح، وأشكال المؤشر، وحفظ الملف، وأشرطة الرسم والتعديل، والتقاط النقاط (Object Snap).",
        created_at: "2026-12-27T12:04:00+00:00",
        files: [{"label": "الفصل الأصلي", "url": "content/drawing-cad2-original.pdf", "type": "pdf"}, {"label": "الفصل المترجم", "url": "content/drawing-cad2-translated.pdf?v=1", "type": "pdf"}],
        quiz: []
    }, {
        id: "drawing-cad-3",
        subject_id: "drawing",
        num: 3,
        kind: "عملي",
        title: "الأوتوكاد: رسم الخطوط بالإحداثيات",
        title_en: "AutoCAD: Drawing Lines with Coordinates",
        summary: "تفعيل الأوامر بالفأرة ولوحة المفاتيح، والأمر Line، والإحداثيات الديكارتية والقطبية والنسبية، مع ثلاثة أمثلة محلولة خطوة بخطوة.",
        created_at: "2026-12-27T12:05:00+00:00",
        files: [{"label": "الفصل الأصلي", "url": "content/drawing-cad3-original.pdf", "type": "pdf"}, {"label": "الفصل المترجم", "url": "content/drawing-cad3-translated.pdf?v=1", "type": "pdf"}],
        quiz: []
    }, {
        id: "drawing-cad-4",
        subject_id: "drawing",
        num: 4,
        kind: "عملي",
        title: "الأوتوكاد: الدائرة والقوس",
        title_en: "AutoCAD: Circle and Arc",
        summary: "رسم الدائرة بطرائقها الست، والتقاط المركز والمنتصف والنهاية، والقوس بطرائقه الإحدى عشرة، وخط الإنشاء (XL) والشعاع (Ray)، مع تمارين.",
        created_at: "2026-12-27T12:06:00+00:00",
        files: [{"label": "الفصل الأصلي", "url": "content/drawing-cad4-original.pdf", "type": "pdf"}, {"label": "الفصل المترجم", "url": "content/drawing-cad4-translated.pdf?v=1", "type": "pdf"}],
        quiz: []
    }, {
        id: "drawing-cad-5",
        subject_id: "drawing",
        num: 5,
        kind: "عملي",
        title: "الأوتوكاد: رسم الأشكال الهندسية",
        title_en: "AutoCAD: Drawing Geometric Shapes",
        summary: "المستطيل، والخط المركب (Polyline) وسمكه، والمضلع، والحلقة، والقطع الناقص، والخط المنحني، والخط المتعدد، والنقطة، وتقسيم العناصر بالأمرين Divide و Measure.",
        created_at: "2026-12-27T12:07:00+00:00",
        files: [{"label": "الفصل الأصلي", "url": "content/drawing-cad5-original.pdf", "type": "pdf"}, {"label": "الفصل المترجم", "url": "content/drawing-cad5-translated.pdf?v=1", "type": "pdf"}],
        quiz: []
    }, {
        id: "drawing-cad-6",
        subject_id: "drawing",
        num: 6,
        kind: "عملي",
        title: "الأوتوكاد: الاختيار والمحو والنقل والنسخ",
        title_en: "AutoCAD: Select, Erase, Move and Copy",
        summary: "اختيار العناصر منفردة وبنافذتي التقاطع والاحتواء، واختيارها قبل الأمر، ثم أوامر المحو (Erase) والنقل (Move) والنسخ (Copy) خطوة بخطوة.",
        created_at: "2026-12-27T12:08:00+00:00",
        files: [{"label": "الفصل الأصلي", "url": "content/drawing-cad6-original.pdf", "type": "pdf"}, {"label": "الفصل المترجم", "url": "content/drawing-cad6-translated.pdf?v=1", "type": "pdf"}],
        quiz: []
    }, {
        id: "drawing-cad-7",
        subject_id: "drawing",
        num: 7,
        kind: "عملي",
        title: "الأوتوكاد: التدوير والتشذيب والمد والانعكاس",
        title_en: "AutoCAD: Rotate, Trim, Extend and Mirror",
        summary: "أوامر التدوير (Rotate) والتشذيب (Trim) والإزاحة الموازية (Offset) والمد (Extend) وتدوير الأركان (Fillet) وشطبها (Chamfer) والانعكاس (Mirror): خطوات كل أمر واختصاره مع تمارين.",
        created_at: "2026-12-27T12:09:00+00:00",
        files: [{"label": "الفصل الأصلي", "url": "content/drawing-cad7-original.pdf", "type": "pdf"}, {"label": "الفصل المترجم", "url": "content/drawing-cad7-translated.pdf?v=1", "type": "pdf"}],
        quiz: []
    }, {
        id: "drawing-cad-8",
        subject_id: "drawing",
        num: 8,
        kind: "عملي",
        title: "الأوتوكاد: المصفوفة والمقياس والكتل",
        title_en: "AutoCAD: Array, Scale and Blocks",
        summary: "المصفوفة المستطيلة والدائرية وعلى مسار (Array)، والمط (Stretch)، والمقياس (Scale)، والتفكيك (Explode)، والمنطقة والحد، وإنشاء الكتل (Block) وإدراجها وحفظها في ملف مستقل.",
        created_at: "2026-12-27T12:10:00+00:00",
        files: [{"label": "الفصل الأصلي", "url": "content/drawing-cad8-original.pdf", "type": "pdf"}, {"label": "الفصل المترجم", "url": "content/drawing-cad8-translated.pdf?v=1", "type": "pdf"}],
        quiz: []
    }, {
        id: "drawing-cad-9",
        subject_id: "drawing",
        num: 9,
        kind: "عملي",
        title: "الأوتوكاد: التهشير والكتابة والطبقات",
        title_en: "AutoCAD: Hatching, Text and Layers",
        summary: "التهشير (Hatch) والتظليل المتدرج، وكتابة النصوص والجداول، والمحاذاة، وخصائص العناصر وأنواع الخطوط وسماكاتها، والطبقات (Layers) وتنظيم الرسم بها.",
        created_at: "2026-12-27T12:11:00+00:00",
        files: [{"label": "الفصل الأصلي", "url": "content/drawing-cad9-original.pdf", "type": "pdf"}, {"label": "الفصل المترجم", "url": "content/drawing-cad9-translated.pdf?v=1", "type": "pdf"}],
        quiz: []
    }, {
        id: "drawing-cad-10",
        subject_id: "drawing",
        num: 10,
        kind: "عملي",
        title: "الأوتوكاد: المساحات والأبعاد والطباعة",
        title_en: "AutoCAD: Areas, Dimensions and Plotting",
        summary: "حساب المساحات وجمعها وطرحها، ونقل العناصر بين الملفات، والأبعاد ونمطها، والسهم الإرشادي، وتجهيز Layout والطباعة بمقياس 1:100، ومعها التمارين العامة للفصل الحادي عشر.",
        created_at: "2026-12-27T12:12:00+00:00",
        files: [{"label": "الفصل الأصلي", "url": "content/drawing-cad10-original.pdf", "type": "pdf"}, {"label": "الفصل المترجم", "url": "content/drawing-cad10-translated.pdf?v=1", "type": "pdf"}],
        quiz: []
    }];
    const noQuery = u => String(u || '').split('?')[0];
    // ملفات انبنت من جديد بنفس الاسم: رقم نسخة جديد حتى الموبايلات تنزّل الجديد بدل المحفوظ عندها،
    // حتى لو القاعدة بيها الرابط القديم (غلاف محاضرة الإنكليزي الأولى انشال منه اسم الجامعة)
    const FILE_V = { 'content/english-l1-original.pdf': 2, 'content/english-l1-translated.pdf': 2 };
    function lectureFiles(l) {
        const url = TRANSLATED[l.id], vids = VIDEOS[l.id] || [];
        const files = (l.files || []).filter(f => {
            const u = noQuery(f && f.url);
            return !EXPLAINED.test(u) && !DROPPED.has(u) && !(url && u === noQuery(url)) && !vids.some(v => u === v.url);
        }).map(f => (f && FILE_V[noQuery(f.url)] ? { ...f, url: `${noQuery(f.url)}?v=${FILE_V[noQuery(f.url)]}` } : f));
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
        // مواعيد الامتحانات: [{id, subject_id, type, kind, date: '2027-01-12', time: '14:30', end, hall_id, group_id, note}]
        out.exams = (Array.isArray(d && d.exams) ? d.exams : []).filter(x => x && x.subject_id && /^\d{4}-\d{2}-\d{2}$/.test(x.date))
            .sort((a, b) => (a.date + (a.time || '99')).localeCompare(b.date + (b.time || '99')));
        // سجل التذكيرات (supabase/exam_reminders.sql): {«مفتاح الامتحان»: …}، وفارغ (null) إذا الملف بعده ما اشتغل بالقاعدة
        out.examSent = d && d.examSent && typeof d.examSent === 'object' ? d.examSent : null;
        if (d && d.part) out.part = 1;   // محتوى موبايل الطالب (بدون القوائم المشفرة)
        out.fromSeed = !!(d && d.fromSeed);   // المحتوى من الملف التجريبي (قاعدة البيانات فارغة أو غير جاهزة)
        return out;
    }

    // قوائم الدخول من القاعدة هسه (البصمات بس): لمن اسم الطالب مو موجود بالنسخة اللي بموبايله، ممكن الممثل ضافه قبل شوي.
    // المحفوظ يتحدث وياها، حتى ما ينطلع الطالب بالفتحة الجاية
    async function people() {
        const [gs, st] = await Promise.all([rest(`groups?select=${LIGHT.groups}&order=sort.asc.nullslast`), rest('settings?select=value&key=eq.admins')]);
        const groups = gs.map(g => ({ ...g, keys: g.keys || [] })), admins = (st[0] || {}).value || [], c = readCache();
        if (c && c.groups && !c.fromSeed) { const old = new Map(c.groups.map(g => [String(g.id), g])); writeCache({ ...c, groups: groups.map(g => ({ ...old.get(String(g.id)), ...g })), admins }); }
        return { groups, admins };
    }

    // يرجع المحتوى: من الجهاز فورًا إن وُجد، ثم يحدّثه من المصدر (onFresh)
    // all: جهاز المشرف، ينزل عنده كلشي كل مرة. calm: الشاشة ما تنتظر المحتوى (أول زيارة)، فما نستعجل بالنسخة المرفقة
    async function load(onFresh, all, calm) {
        const cached = readCache();
        // إذا قاعدة البيانات بعدها فارغة (قبل الاستيراد) أو ما جاهزة، نعرض المحتوى من seed.json حتى ما يطلع التطبيق فارغ
        const seed = () => fetchSeed().then(d => ({ ...d, fromSeed: true }));
        const src = configured()
            ? fetchRemote(all, cached).then(d => (d.subjects.length || d.groups.length) ? d : seed()).catch(e => { if (cached && !cached.fromSeed) throw e; return seed(); })   // بدون إنترنت: آخر نسخة محفوظة، مو المرفق
            : seed();
        const fresh = src.then(d => {
            const f = d.full; d = normalize(d); writeFull(writeCache(d) ? f : null); return d;
        });
        const update = base => fresh.then(d => { if (JSON.stringify(d) !== JSON.stringify(base)) onFresh && onFresh(d); }).catch(() => { /* بدون إنترنت: تبقى النسخة المحفوظة */ });
        if (cached) { update(cached); return { data: normalize(cached), offline: false }; }
        // أول زيارة: ننتظر قاعدة البيانات 2.5 ثانية بالأكثر، وإذا تأخرت نعرض المحتوى المرفق ويتحدث لمن توصل
        if (configured()) {
            const slow = new Promise(ok => setTimeout(() => ok(null), calm ? 12000 : 2500));
            const first = await Promise.race([fresh.catch(() => null), slow]);
            if (first) return { data: first, offline: false };
            try { const s = normalize({ ...(await fetchSeed()), fromSeed: true }); update(s); return { data: s, offline: false }; } catch (e) { /* نكمل للانتظار */ }
        }
        try { return { data: await fresh, offline: false }; }
        catch (e) { return { data: normalize(null), offline: true, error: e.message }; }
    }

    // المحتوى الكامل من القاعدة مباشرة (بدون المحفوظ): قبل ما تنفتح لوحة المشرف أو صفحة الأسماء على جهاز محتواه مختصر
    let fullP = null;
    const full = () => fullP || (fullP = fetchRemote(true).then(d => { d = normalize(d); writeFull(null); writeCache(d); return d; }).finally(() => { fullP = null; }));

    const UPLOAD_TYPES = ['pdf', 'ppt', 'pptx', 'doc', 'docx', 'png', 'jpg', 'jpeg', 'webp'];
    const UPLOAD_MAX_MB = 50;

    // مواعيد الامتحانات كلها صف واحد بجدول settings (key = 'exams'): نقرأ آخر نسخة من القاعدة، نعدّلها، ونحفظها
    async function editExams(change) {
        const c = await client();
        if (!check(await c.auth.getSession()).session) throw new Error('سجّل دخول بلوحة المشرف أولًا');
        const cur = check(await c.from('settings').select('value').eq('key', 'exams').maybeSingle());
        const list = change(cur && Array.isArray(cur.value) ? cur.value : []);
        return check(await c.from('settings').upsert({ key: 'exams', value: list }).select().single());
    }
    const examRow = r => { const o = {}; ['id', 'subject_id', 'type', 'kind', 'date', 'time', 'end', 'hall_id', 'group_id', 'note'].forEach(k => { if (r[k] != null && r[k] !== '') o[k] = r[k]; }); if (!o.id) o.id = 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); return o; };

    // إذا قائمة الكروب تغيّرت من جهاز ثاني بعد ما انفتحت هنا، الكتابة فوقها تضيّع التغيير
    async function namesSame(c, id, was) {
        const cur = check(await c.from('groups').select('names_enc').eq('id', id).maybeSingle());
        if (cur && (cur.names_enc || '') !== (was || '')) { localStorage.removeItem(CACHE_KEY); throw new Error('القائمة تغيّرت من جهاز ثاني. حدّث الصفحة وجرّب مرة ثانية'); }
    }

    // رقم يتغير ويا كل حفظ لمحاضرة. إذا ما انحفظ الرقم، الطلاب يوصلهم التعديل خلال 12 ساعة
    async function quizMark(c) { try { check(await c.from('settings').upsert({ key: 'quiz_at', value: Date.now() })); } catch (e) { console.error(e); } }

    // ===== للمشرف =====
    const admin = {
        configured,
        async session() { if (!configured()) return null; const c = await client(); return check(await c.auth.getSession()).session; },
        async signIn(email, password) { const c = await client(); return check(await c.auth.signInWithPassword({ email, password })); },
        async signOut() { const c = await client(); await c.auth.signOut(); },
        async isAdmin() { const c = await client(); return !!check(await c.rpc('is_admin')); },
        async save(table, row, was) {
            if (table === 'exams') { const add = [].concat(row).map(examRow), ids = add.map(x => x.id); return editExams(l => l.filter(x => !ids.includes(x.id)).concat(add)); }
            const c = await client();
            if (table === 'groups' && row.id && row.names_enc) await namesSame(c, row.id, was && was.names_enc);
            const clean = { ...row };
            Object.keys(clean).forEach(k => { if (clean[k] === '' || clean[k] === undefined) clean[k] = null; });
            if (!clean.id) delete clean.id;
            const res = check(await c.from(table).upsert(clean).select().single());
            if (table === 'lectures') await quizMark(c);
            return res;
        },
        async remove(table, id) {
            if (table === 'exams') return void await editExams(l => l.filter(x => String(x.id) !== String(id)));
            const c = await client(); check(await c.from(table).delete().eq('id', id));
        },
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
            await quizMark(c);
            localStorage.removeItem(CACHE_KEY);
        },
        // يعلّم اشتراك التنبيهات بهذا الجهاز كاشتراك مشرف (حتى توصله إشعارات الدخول)
        async pushAdmin(endpoint) { const c = await client(); check(await c.rpc('push_admin', { e: endpoint })); },
        // تعديل أسماء كروب (البصمات + القائمة المشفرة) بدون لمس باقي حقوله
        async saveNames(id, keys, names_enc, was) {
            const c = await client();
            if (!check(await c.auth.getSession()).session) throw new Error('سجّل دخول بلوحة المشرف أولًا');
            await namesSame(c, id, was);
            const r = check(await c.from('groups').update({ keys, names_enc }).eq('id', id).select('id'));
            if (!r || !r.length) throw new Error('ما انحفظ: تأكد إنك داخل بحساب المشرف');
            localStorage.removeItem(CACHE_KEY);
        },
        async saveAdmins(list) { const c = await client(); check(await c.from('settings').upsert({ key: 'admins', value: list })); },
        // مفاتيح المحادثة (بصماتها بس، supabase/chat.sql): بصمات كروب واحد، أو الكل إذا ماكو كروب.
        // الجديدة تنضاف أول، وبعدها تنحذف اللي ما عادت بالقائمة. قبل كان الحذف أول، فاللي فاتح المحادثة بهاللحظة ينطلع منها
        // more: طلاب انضافوا هسه، فتنضاف مفاتيحهم بس وما ينحذف شي
        async chatKeys(rows, gid, more) {
            const c = await client(), of = q => (gid ? q.eq('g', gid) : q), keep = new Set(rows.map(r => r.h)), old = [];
            if (!check(await c.auth.getSession()).session) throw new Error('سجّل دخول بلوحة المشرف أولًا');
            for (let i = 0, n = more ? 0 : 1000; n === 1000; i += 1000) { const p = check(await of(c.from('chat_keys').select('h')).order('h').range(i, i + 999)) || []; n = p.length; old.push(...p.map(x => x.h)); }
            for (let i = 0; i < rows.length; i += 200) check(await c.from('chat_keys').upsert(rows.slice(i, i + 200)));
            const gone = old.filter(h => !keep.has(h));
            for (let i = 0; i < gone.length; i += 60) check(await of(c.from('chat_keys').delete().in('h', gone.slice(i, i + 60))));
        },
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

    window.AppData = { load, full, people, admin, configured };
})();
