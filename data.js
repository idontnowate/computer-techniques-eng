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
    // محاضرات جديدة تنعرض للكل حتى قبل ما ينضاف سجلها بالقاعدة. أول ما ينحفظ سجل بنفس المعرف
    // (من لوحة المشرف أو supabase/electrical_ch1_ch2.sql أو supabase/digital_l3_l7.sql أو supabase/workshops_l2.sql أو supabase/english_l1.sql أو supabase/math_l3_l4.sql أو supabase/electrical_l3.sql أو supabase/drawing_l1.sql أو supabase/drawing_chapters.sql) القاعدة تغلب وهذا ما يسوي شي.
    // فصول الرسم الهندسي هنا بدون أسئلتها حتى فتح التطبيق يبقى خفيف: اختباراتها تجي من القاعدة بعد تشغيل drawing_chapters.sql.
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
    }, {
        id: "digital-3",
        subject_id: "digital",
        num: 3,
        kind: null,
        title: "نظام العد الثماني",
        title_en: "Octal Number System",
        summary: "أساس النظام الثماني وأرقامه، التحويل من الثماني إلى العشري وبالعكس (الأعداد الصحيحة والكسور)، والتحويل بين الثنائي والثماني بتجميع البتات ثلاثة ثلاثة.",
        created_at: "2026-12-16T09:00:00+00:00",
        files: [{"label": "المحاضرة الأصلية", "url": "content/digital-l3-original.pdf", "type": "pdf"}, {"label": "المحاضرة المترجمة", "url": "content/digital-l3-translated.pdf?v=1", "type": "pdf"}],
        quiz: [
            {"q": "أساس (Base) نظام العد الثماني هو:", "q_en": "The base of the octal number system is:", "options": ["2", "8", "10", "16"], "options_en": ["2", "8", "10", "16"], "answer": 1, "explain": "النظام الثماني يستخدم ثمانية أرقام فقط، من 0 إلى 7.", "explain_en": "Octal uses only eight digits, 0 through 7."},
            {"q": "أي رقم من التالية لا يظهر أبدًا في عدد ثماني؟", "q_en": "Which digit never appears in an octal number?", "options": ["0", "5", "7", "8"], "options_en": ["0", "5", "7", "8"], "answer": 3, "explain": "أرقام النظام الثماني من 0 إلى 7، فالرقم 8 لا يوجد فيه.", "explain_en": "Octal digits run from 0 to 7, so 8 never appears."},
            {"q": "(752)₈ بالعشري =", "q_en": "(752)₈ in decimal is:", "options": ["490", "752", "394", "500"], "options_en": ["490", "752", "394", "500"], "answer": 0, "explain": "2×8⁰ + 5×8¹ + 7×8² = 2 + 40 + 448 = 490", "explain_en": "2×8⁰ + 5×8¹ + 7×8² = 2 + 40 + 448 = 490"},
            {"q": "(35.6)₈ بالعشري =", "q_en": "(35.6)₈ in decimal is:", "options": ["35.6", "29.75", "29.6", "28.75"], "options_en": ["35.6", "29.75", "29.6", "28.75"], "answer": 1, "explain": "5 + 3×8 + 6÷8 = 5 + 24 + 0.75 = 29.75", "explain_en": "5 + 3×8 + 6÷8 = 5 + 24 + 0.75 = 29.75"},
            {"q": "(153)₁₀ بالثماني =", "q_en": "(153)₁₀ in octal is:", "options": ["132", "231", "213", "321"], "options_en": ["132", "231", "213", "321"], "answer": 1, "explain": "153÷8 = 19 والباقي 1، ثم 19÷8 = 2 والباقي 3، ثم 2÷8 = 0 والباقي 2، ونقرأ البواقي من الأخير: 231", "explain_en": "153÷8 = 19 r 1, 19÷8 = 2 r 3, 2÷8 = 0 r 2; reading the remainders from the last one gives 231."},
            {"q": "(0.6875)₁₀ بالثماني =", "q_en": "(0.6875)₁₀ in octal is:", "options": ["0.54", "0.45", "0.55", "0.6875"], "options_en": ["0.54", "0.45", "0.55", "0.6875"], "answer": 0, "explain": "0.6875×8 = 5.5 فالرقم الأول 5، ثم 0.5×8 = 4 فالرقم الثاني 4، إذن 0.54", "explain_en": "0.6875×8 = 5.5 gives 5, then 0.5×8 = 4 gives 4, so 0.54"},
            {"q": "(10011101110)₂ بالثماني =", "q_en": "(10011101110)₂ in octal is:", "options": ["2356", "4672", "2365", "1356"], "options_en": ["2356", "4672", "2365", "1356"], "answer": 0, "explain": "نجمع البتات ثلاثة ثلاثة من اليمين: 010 011 101 110 = 2 3 5 6", "explain_en": "Group the bits in threes from the right: 010 011 101 110 = 2 3 5 6"},
            {"q": "(62.7)₈ بالثنائي =", "q_en": "(62.7)₈ in binary is:", "options": ["110010.111", "110010.011", "111010.110", "011010.111"], "options_en": ["110010.111", "110010.011", "111010.110", "011010.111"], "answer": 0, "explain": "كل رقم ثماني يصبح ثلاثة بتات: 6 = 110 و 2 = 010 و 7 = 111", "explain_en": "Each octal digit becomes three bits: 6 = 110, 2 = 010, 7 = 111"}
        ]
    }, {
        id: "digital-4",
        subject_id: "digital",
        num: 4,
        kind: null,
        title: "نظام العد السادس عشري",
        title_en: "Hexadecimal Number System",
        summary: "أساس النظام السادس عشري وأرقامه من 0 إلى F، التحويل من السادس عشري إلى العشري، والتحويل بين الثنائي والسادس عشري بتجميع البتات أربعة أربعة.",
        created_at: "2026-12-16T09:00:00+00:00",
        files: [{"label": "المحاضرة الأصلية", "url": "content/digital-l4-original.pdf", "type": "pdf"}, {"label": "المحاضرة المترجمة", "url": "content/digital-l4-translated.pdf?v=1", "type": "pdf"}],
        quiz: [
            {"q": "كم رمزًا يستخدم نظام العد السادس عشري؟", "q_en": "How many symbols does the hexadecimal system use?", "options": ["10", "12", "15", "16"], "options_en": ["10", "12", "15", "16"], "answer": 3, "explain": "من 0 إلى 9 ثم A إلى F، أي 16 رمزًا.", "explain_en": "0 to 9, then A to F: 16 symbols."},
            {"q": "الرمز D في النظام السادس عشري يساوي بالعشري:", "q_en": "The hexadecimal digit D equals, in decimal:", "options": ["11", "12", "13", "14"], "options_en": ["11", "12", "13", "14"], "answer": 2, "explain": "A = 10، B = 11، C = 12، D = 13، E = 14، F = 15", "explain_en": "A = 10, B = 11, C = 12, D = 13, E = 14, F = 15"},
            {"q": "(B65F)₁₆ بالعشري =", "q_en": "(B65F)₁₆ in decimal is:", "options": ["46687", "46587", "45687", "46677"], "options_en": ["46687", "46587", "45687", "46677"], "answer": 0, "explain": "11×4096 + 6×256 + 5×16 + 15 = 45056 + 1536 + 80 + 15 = 46687", "explain_en": "11×4096 + 6×256 + 5×16 + 15 = 45056 + 1536 + 80 + 15 = 46687"},
            {"q": "(E.A6)₁₆ بالعشري يساوي تقريبًا:", "q_en": "(E.A6)₁₆ in decimal is approximately:", "options": ["14.648", "14.106", "13.648", "14.66"], "options_en": ["14.648", "14.106", "13.648", "14.66"], "answer": 0, "explain": "14 + 10÷16 + 6÷256 = 14 + 0.625 + 0.0234 ≈ 14.648", "explain_en": "14 + 10÷16 + 6÷256 = 14 + 0.625 + 0.0234 ≈ 14.648"},
            {"q": "كم بتًا يقابل كل رقم سادس عشري؟", "q_en": "How many bits correspond to each hexadecimal digit?", "options": ["2", "3", "4", "8"], "options_en": ["2", "3", "4", "8"], "answer": 2, "explain": "لأن 16 = 2⁴، فكل رقم سادس عشري يقابله أربعة بتات بالضبط.", "explain_en": "Because 16 = 2⁴, each hex digit maps to exactly four bits."},
            {"q": "(0010 1110.1010)₂ بالسادس عشري =", "q_en": "(0010 1110.1010)₂ in hexadecimal is:", "options": ["2E.A", "2F.A", "E2.A", "2E.5"], "options_en": ["2E.A", "2F.A", "E2.A", "2E.5"], "answer": 0, "explain": "0010 = 2 و 1110 = E و 1010 = A", "explain_en": "0010 = 2, 1110 = E, 1010 = A"},
            {"q": "(1111 1100.0101 1011)₂ بالسادس عشري =", "q_en": "(1111 1100.0101 1011)₂ in hexadecimal is:", "options": ["FC.5B", "CF.B5", "FC.B5", "EC.5B"], "options_en": ["FC.5B", "CF.B5", "FC.B5", "EC.5B"], "answer": 0, "explain": "1111 = F و 1100 = C و 0101 = 5 و 1011 = B", "explain_en": "1111 = F, 1100 = C, 0101 = 5, 1011 = B"},
            {"q": "(2B.A)₁₆ بالثنائي =", "q_en": "(2B.A)₁₆ in binary is:", "options": ["0010 1011.1010", "0010 1101.1010", "1011 0010.1010", "0010 1011.0101"], "options_en": ["0010 1011.1010", "0010 1101.1010", "1011 0010.1010", "0010 1011.0101"], "answer": 0, "explain": "كل رقم يصبح أربعة بتات: 2 = 0010 و B = 1011 و A = 1010", "explain_en": "Each digit becomes four bits: 2 = 0010, B = 1011, A = 1010"}
        ]
    }, {
        id: "digital-5",
        subject_id: "digital",
        num: 5,
        kind: null,
        title: "أنظمة الترميز",
        title_en: "Coding Systems",
        summary: "ترميز BCD-8421 والتحويل بينه وبين العشري وجمع أعداد BCD، ترميز 2421 المتمّم لذاته، ترميز Gray والتحويل منه وإليه، ترميز Excess-3، والأعداد ذات الإشارة.",
        created_at: "2026-12-16T09:00:00+00:00",
        files: [{"label": "المحاضرة الأصلية", "url": "content/digital-l5-original.pdf", "type": "pdf"}, {"label": "المحاضرة المترجمة", "url": "content/digital-l5-translated.pdf?v=1", "type": "pdf"}],
        quiz: [
            {"q": "أي من التوافيق التالية غير صالح في ترميز BCD-8421؟", "q_en": "Which of these combinations is invalid in BCD-8421?", "options": ["0111", "1001", "1011", "0000"], "options_en": ["0111", "1001", "1011", "0000"], "answer": 2, "explain": "كل التوافيق من 1010 إلى 1111 غير صالحة، لأن أكبر رقم عشري هو 9 = 1001.", "explain_en": "All combinations from 1010 to 1111 are invalid, because the largest decimal digit is 9 = 1001."},
            {"q": "(937.25)₁₀ بترميز BCD =", "q_en": "(937.25)₁₀ in BCD is:", "options": ["1001 0011 0111.0010 0101", "1110101001.01", "1001 0011 0111.0101 0010", "1001 0111 0011.0010 0101"], "options_en": ["1001 0011 0111.0010 0101", "1110101001.01", "1001 0011 0111.0101 0010", "1001 0111 0011.0010 0101"], "answer": 0, "explain": "كل رقم عشري يُكتب بأربعة بتات: 9 = 1001 و 3 = 0011 و 7 = 0111 و 2 = 0010 و 5 = 0101", "explain_en": "Each decimal digit becomes four bits: 9 = 1001, 3 = 0011, 7 = 0111, 2 = 0010, 5 = 0101"},
            {"q": "عند جمع عددين بترميز BCD، متى نضيف 6 (0110) إلى مجموعة الأربعة بتات؟", "q_en": "When adding two BCD numbers, when do we add 6 (0110) to a 4-bit group?", "options": ["دائمًا بعد كل جمع", "إذا كان مجموعها أكبر من 9 أو تولّد منها محمول", "إذا كان مجموعها أصغر من 6", "إذا كان المجموع زوجيًا"], "options_en": ["Always, after every addition", "When its sum exceeds 9 or produces a carry", "When its sum is less than 6", "When the sum is even"], "answer": 1, "explain": "المجموع الأكبر من 9 (أو الذي يولّد محمولًا) غير صالح، فنضيف 6 لتخطي الحالات الست غير الصالحة.", "explain_en": "A sum above 9 (or one that produces a carry) is invalid, so 6 is added to skip the six invalid codes."},
            {"q": "(47)₁₀ + (35)₁₀ بجمع BCD يعطي:", "q_en": "(47)₁₀ + (35)₁₀ using BCD addition gives:", "options": ["0111 1100", "1000 0010", "1000 1100", "0111 0010"], "options_en": ["0111 1100", "1000 0010", "1000 1100", "0111 0010"], "answer": 1, "explain": "الجمع يعطي 0111 1100، والمجموعة اليمنى 12 > 9 فنضيف 6 فتصبح 0010 مع محمول 1، واليسرى 0111 + 1 = 1000، أي 82.", "explain_en": "The sum is 0111 1100; the right group is 12 > 9, so adding 6 gives 0010 with a carry of 1, and the left group becomes 0111 + 1 = 1000, i.e. 82."},
            {"q": "في ترميز 2421، الرقم 5 يُرمَّز:", "q_en": "In the 2421 code, the digit 5 is coded as:", "options": ["0101", "1011", "1000", "1101"], "options_en": ["0101", "1011", "1000", "1101"], "answer": 1, "explain": "في 2421 الأرقام من 5 إلى 9 هي 1011 و 1100 و 1101 و 1110 و 1111، والتحقق: 2 + 0 + 2 + 1 = 5.", "explain_en": "In 2421 the digits 5–9 are 1011, 1100, 1101, 1110, 1111; check: 2 + 0 + 2 + 1 = 5."},
            {"q": "العدد الثنائي 10110 بترميز Gray =", "q_en": "The binary number 10110 in Gray code is:", "options": ["11101", "10110", "11011", "01101"], "options_en": ["11101", "10110", "11011", "01101"], "answer": 0, "explain": "البت الأول كما هو (1)، ثم نجمع كل بتين متجاورين بدون محمول: 1+0 = 1، 0+1 = 1، 1+1 = 0، 1+0 = 1.", "explain_en": "Keep the first bit (1), then add each adjacent pair without carry: 1+0 = 1, 0+1 = 1, 1+1 = 0, 1+0 = 1."},
            {"q": "في صيغة الإشارة والمقدار (Sign-magnitude)، كيف يختلف العدد السالب عن الموجب المقابل له؟", "q_en": "In sign-magnitude form, how does a negative number differ from its positive counterpart?", "options": ["بت الإشارة يصبح 1 والمقدار نفسه", "نقلب كل البتات", "نضيف 1 إلى المتمّم", "نضيف 3 لكل رقم"], "options_en": ["The sign bit becomes 1, same magnitude", "All bits are inverted", "1 is added to the complement", "3 is added to each digit"], "answer": 0, "explain": "للعدد السالب بتات المقدار نفسها، لكن بت الإشارة يكون 1 بدلًا من 0.", "explain_en": "The magnitude bits stay the same; only the sign bit becomes 1 instead of 0."},
            {"q": "(1100 0110) بترميز Excess-3 يساوي بالعشري:", "q_en": "(1100 0110) in Excess-3 equals, in decimal:", "options": ["126", "93", "96", "63"], "options_en": ["126", "93", "96", "63"], "answer": 1, "explain": "1100 = 12 و 0110 = 6، ونطرح 3 من كل منهما: 9 و 3، أي 93.", "explain_en": "1100 = 12 and 0110 = 6; subtracting 3 from each gives 9 and 3, i.e. 93."}
        ]
    }, {
        id: "digital-6",
        subject_id: "digital",
        num: 6,
        kind: null,
        title: "العمليات الحسابية",
        title_en: "Arithmetic Operations",
        summary: "الجمع والطرح والضرب والقسمة بالثنائي، الطرح بمتمّم الواحد ومتمّم الاثنين، الجمع والطرح بالثماني والسادس عشري، ومتمّما التسعة والعشرة في النظام العشري.",
        created_at: "2026-12-16T09:00:00+00:00",
        files: [{"label": "المحاضرة الأصلية", "url": "content/digital-l6-original.pdf", "type": "pdf"}, {"label": "المحاضرة المترجمة", "url": "content/digital-l6-translated.pdf?v=1", "type": "pdf"}],
        quiz: [
            {"q": "(111011)₂ + (10010)₂ =", "q_en": "(111011)₂ + (10010)₂ =", "options": ["1001101", "1101101", "1001001", "111101"], "options_en": ["1001101", "1101101", "1001001", "111101"], "answer": 0, "explain": "59 + 18 = 77 = 1001101", "explain_en": "59 + 18 = 77 = 1001101"},
            {"q": "متمّم الاثنين (2’s complement) للعدد 110001 هو:", "q_en": "The 2’s complement of 110001 is:", "options": ["001110", "001111", "110010", "101111"], "options_en": ["001110", "001111", "110010", "101111"], "answer": 1, "explain": "متمّم الواحد 001110، ونضيف 1 فيصبح 001111.", "explain_en": "The 1’s complement is 001110; adding 1 gives 001111."},
            {"q": "عند الطرح بمتمّم الواحد، إذا كان المحمول النهائي = 0 فالناتج:", "q_en": "In 1’s complement subtraction, if the end carry is 0, the result is:", "options": ["موجب ويساوي ناتج الجمع", "سالب ويساوي متمّم الواحد لناتج الجمع", "موجب ونضيف له المحمول", "صفر دائمًا"], "options_en": ["Positive and equal to the sum", "Negative: the 1’s complement of the sum", "Positive, with the carry added", "Always zero"], "answer": 1, "explain": "المحمول 0 يعني أن الناتج سالب، فنأخذ متمّم الواحد لناتج الجمع ونضع أمامه إشارة سالبة.", "explain_en": "A carry of 0 means the result is negative: take the 1’s complement of the sum and put a minus sign in front."},
            {"q": "(111)₂ × (101)₂ =", "q_en": "(111)₂ × (101)₂ =", "options": ["100011", "110101", "11110", "100111"], "options_en": ["100011", "110101", "11110", "100111"], "answer": 0, "explain": "7 × 5 = 35 = 100011", "explain_en": "7 × 5 = 35 = 100011"},
            {"q": "(11110)₂ ÷ (101)₂ =", "q_en": "(11110)₂ ÷ (101)₂ =", "options": ["101", "110", "111", "011"], "options_en": ["101", "110", "111", "011"], "answer": 1, "explain": "30 ÷ 5 = 6 = 110", "explain_en": "30 ÷ 5 = 6 = 110"},
            {"q": "(372)₈ + (245)₈ =", "q_en": "(372)₈ + (245)₈ =", "options": ["617", "637", "627", "537"], "options_en": ["617", "637", "627", "537"], "answer": 1, "explain": "2 + 5 = 7، ثم 7 + 4 = 11 ≥ 8 فنكتب 3 ونحمل 1، ثم 3 + 2 + 1 = 6، إذن 637.", "explain_en": "2 + 5 = 7; 7 + 4 = 11 ≥ 8, write 3 and carry 1; 3 + 2 + 1 = 6, so 637."},
            {"q": "(FF3)₁₆ + (456)₁₆ =", "q_en": "(FF3)₁₆ + (456)₁₆ =", "options": ["1349", "1449", "1439", "1549"], "options_en": ["1349", "1449", "1439", "1549"], "answer": 1, "explain": "3 + 6 = 9، ثم F + 5 = 20 فنكتب 4 ونحمل 1، ثم F + 4 + 1 = 20 فنكتب 4 ونحمل 1، إذن 1449.", "explain_en": "3 + 6 = 9; F + 5 = 20, write 4 and carry 1; F + 4 + 1 = 20, write 4 and carry 1; so 1449."},
            {"q": "متمّم العشرة (10’s complement) للعدد 246700 هو:", "q_en": "The 10’s complement of 246700 is:", "options": ["753299", "753300", "246701", "864400"], "options_en": ["753299", "753300", "246701", "864400"], "answer": 1, "explain": "متمّم التسعة 753299 (نطرح كل رقم من 9)، ونضيف 1 فيصبح 753300.", "explain_en": "The 9’s complement is 753299 (each digit subtracted from 9); adding 1 gives 753300."}
        ]
    }, {
        id: "digital-7",
        subject_id: "digital",
        num: 7,
        kind: null,
        title: "البوابات المنطقية",
        title_en: "Logic Gates",
        summary: "البوابات الأساسية NOT و AND و OR، وبوابات NAND و NOR و X-OR و X-NOR بجداول حقيقتها ومعادلاتها، عدد توافيق الدخل N = 2ⁿ، والمخططات الزمنية، ورسم المخططات المنطقية من التعابير البوليانية.",
        created_at: "2026-12-16T09:00:00+00:00",
        files: [{"label": "المحاضرة الأصلية", "url": "content/digital-l7-original.pdf", "type": "pdf"}, {"label": "المحاضرة المترجمة", "url": "content/digital-l7-translated.pdf?v=1", "type": "pdf"}],
        quiz: [
            {"q": "بوابة لها 3 مداخل، كم توفيقًا ممكنًا للدخل؟", "q_en": "A gate has 3 inputs. How many input combinations are possible?", "options": ["3", "6", "8", "9"], "options_en": ["3", "6", "8", "9"], "answer": 2, "explain": "N = 2ⁿ = 2³ = 8", "explain_en": "N = 2ⁿ = 2³ = 8"},
            {"q": "خرج بوابة AND يكون 1 عندما:", "q_en": "The output of an AND gate is 1 when:", "options": ["يكون أحد المداخل 1", "تكون كل المداخل 1", "تكون كل المداخل 0", "يختلف المدخلان"], "options_en": ["Any one input is 1", "All inputs are 1", "All inputs are 0", "The two inputs differ"], "answer": 1, "explain": "AND تعطي 1 فقط إذا كانت كل مداخلها 1.", "explain_en": "AND outputs 1 only when all of its inputs are 1."},
            {"q": "خرج بوابة OR يكون 0 عندما:", "q_en": "The output of an OR gate is 0 when:", "options": ["تكون كل المداخل 0", "يكون أحد المداخل 0", "تكون كل المداخل 1", "يتساوى المدخلان"], "options_en": ["All inputs are 0", "Any one input is 0", "All inputs are 1", "The two inputs are equal"], "answer": 0, "explain": "OR تعطي 1 إذا كان مدخل واحد أو أكثر 1، فخرجها 0 فقط عندما تكون كل مداخلها 0.", "explain_en": "OR outputs 1 if one or more inputs are 1, so its output is 0 only when all inputs are 0."},
            {"q": "بوابة NAND بمدخلين، الخرج عندما X = 1 و Y = 1 هو:", "q_en": "For a two-input NAND gate with X = 1 and Y = 1, the output is:", "options": ["0", "1", "X", "Y"], "options_en": ["0", "1", "X", "Y"], "answer": 0, "explain": "NAND هي AND ثم نفي: 1·1 = 1 ونفيه 0، وفي باقي الحالات خرجها 1.", "explain_en": "NAND is AND followed by NOT: 1·1 = 1, inverted to 0. In every other case its output is 1."},
            {"q": "بوابة NAND تكافئ:", "q_en": "A NAND gate is equivalent to:", "options": ["بوابة AND السالبة (X̄·Ȳ)", "بوابة OR السالبة (X̄ + Ȳ)", "بوابة X-OR", "بوابة NOT"], "options_en": ["A negative-AND (X̄·Ȳ)", "A negative-OR (X̄ + Ȳ)", "An X-OR gate", "A NOT gate"], "answer": 1, "explain": "حسب قانون دي مورغان: نفي (X·Y) = X̄ + Ȳ، أي OR بمداخل معكوسة.", "explain_en": "By De Morgan’s law, NOT(X·Y) = X̄ + Ȳ: an OR with inverted inputs."},
            {"q": "خرج بوابة NOR يكون 1 فقط عندما:", "q_en": "The output of a NOR gate is 1 only when:", "options": ["يكون المدخلان 1", "يكون المدخلان 0", "يختلف المدخلان", "يكون أحد المدخلين 1"], "options_en": ["Both inputs are 1", "Both inputs are 0", "The inputs differ", "Either input is 1"], "answer": 1, "explain": "NOR هي OR ثم نفي، فخرجها 1 فقط عندما يكون المدخلان كلاهما 0.", "explain_en": "NOR is OR followed by NOT, so it outputs 1 only when both inputs are 0."},
            {"q": "معادلة بوابة X-OR هي:", "q_en": "The X-OR gate equation is:", "options": ["F = X̄Y + XȲ", "F = XY + X̄Ȳ", "F = X + Y", "F = X·Y"], "options_en": ["F = X̄Y + XȲ", "F = XY + X̄Ȳ", "F = X + Y", "F = X·Y"], "answer": 0, "explain": "X-OR تعطي 1 عندما يختلف المدخلان: (X = 0 و Y = 1) أو (X = 1 و Y = 0).", "explain_en": "X-OR outputs 1 when the inputs differ: (X = 0, Y = 1) or (X = 1, Y = 0)."},
            {"q": "خرج بوابة X-NOR عندما X = 1 و Y = 1 هو:", "q_en": "The output of an X-NOR gate with X = 1 and Y = 1 is:", "options": ["0", "1", "غير محدد", "يساوي X̄"], "options_en": ["0", "1", "Undefined", "Equal to X̄"], "answer": 1, "explain": "X-NOR تعطي 1 عندما يتساوى المدخلان (كلاهما 0 أو كلاهما 1).", "explain_en": "X-NOR outputs 1 when the inputs are equal (both 0 or both 1)."}
        ]
    }, {
        id: "workshops-2",
        subject_id: "workshops",
        num: 2,
        kind: "عملي",
        title: "الورشة الكهربائية: دوائر الإنارة والأجراس ومصابيح الفلورسنت",
        title_en: "Electrical Workshop: Lighting, Bell and Fluorescent Circuits",
        summary: "الرموز الكهربائية ومقاسات الموصلات النحاسية وحمولاتها، توصيل المفاتيح المفردة والمزدوجة والبريزة، التوصيل على التوالي والتوازي، دائرة السلم (طرف ووسط سلم)، الخلية الضوئية، توصيل الجرس بضاغط وبعدة ضواغط ومع محوّل 12 فولت ومصباح بيان، وتوصيل مصابيح الفلورسنت بمفتاح مفرد ومزدوج.",
        created_at: "2026-12-17T09:00:00+00:00",
        files: [{"label": "المحاضرة الأصلية", "url": "content/workshops-l2-original.pdf", "type": "pdf"}, {"label": "المحاضرة المترجمة", "url": "content/workshops-l2-translated.pdf?v=1", "type": "pdf"}],
        quiz: [
            {"q": "في مخططات التوصيل، الرمز PE يعني:", "q_en": "In the wiring diagrams, PE stands for:", "options": ["خط الطور (الفاز)", "الخط المحايد (النيوترال)", "الخط الأرضي (خط الحماية)", "المصهر (الفيوز)"], "options_en": ["The phase line", "The neutral line", "The protective earth line", "The fuse"], "answer": 2, "explain": "L1 خط الطور، و N الخط المحايد، و PE الخط الأرضي للحماية.", "explain_en": "L1 is the phase, N the neutral and PE the protective earth."},
            {"q": "للتحكم بمصباح واحد من مكانين نستخدم:", "q_en": "To control one lamp from two places we use:", "options": ["مفتاحين مفردين على التوازي", "مفتاحَي طرف سلم", "مفتاحاً مزدوجاً", "ضاغطاً"], "options_en": ["Two single switches in parallel", "Two change-over (two-way) switches", "A double switch", "A push button"], "answer": 1, "explain": "هذه دائرة السلم: مفتاح طرف سلم في كل مكان، وكل واحد منهما يغيّر حالة المصباح.", "explain_en": "This is the staircase circuit: one change-over switch at each place, and either one toggles the lamp."},
            {"q": "في دائرة السلم التي تُشغَّل من ثلاثة أماكن، نضع بين مفتاحَي طرف السلم:", "q_en": "In a staircase circuit controlled from three places, between the two change-over switches we put:", "options": ["مفتاح وسط سلم", "مفتاحاً مفرداً", "محوّلاً", "خلية ضوئية"], "options_en": ["An intermediate switch", "A single switch", "A transformer", "A photocell"], "answer": 0, "explain": "مفتاحا طرف سلم في الطرفين ومفتاح وسط سلم في المنتصف، كما في التمرين (2).", "explain_en": "Two change-over switches at the ends and an intermediate switch in the middle, as in exercise (2)."},
            {"q": "عند توصيل المصابيح على التوالي يكون:", "q_en": "When lamps are connected in series:", "options": ["الجهد ثابتاً والتيار غير ثابت", "التيار ثابتاً والجهد غير ثابت", "التيار والجهد ثابتين", "التيار والجهد صفراً"], "options_en": ["The voltage is constant and the current varies", "The current is constant and the voltage varies", "Both are constant", "Both are zero"], "answer": 1, "explain": "على التوالي يمر التيار نفسه في كل المصابيح، ويتوزع الجهد عليها.", "explain_en": "In series the same current flows through every lamp, and the voltage is shared among them."},
            {"q": "عند توصيل المصابيح على التوازي يكون:", "q_en": "When lamps are connected in parallel:", "options": ["الجهد ثابتاً والتيار غير ثابت", "التيار ثابتاً والجهد غير ثابت", "التيار والجهد ثابتين", "التيار والجهد صفراً"], "options_en": ["The voltage is constant and the current varies", "The current is constant and the voltage varies", "Both are constant", "Both are zero"], "answer": 0, "explain": "على التوازي يأخذ كل مصباح جهد المصدر كاملاً، ويتوزع التيار على الفروع.", "explain_en": "In parallel every lamp gets the full supply voltage, and the current divides among the branches."},
            {"q": "الخلية الضوئية (LCS) في دائرة الإنارة:", "q_en": "In a lighting circuit, the photocell (LCS):", "options": ["تشغّل المصباح تلقائياً عند حلول الظلام", "تخفض الجهد إلى 12 فولت", "تحمي الدائرة من زيادة التيار", "تشغّل الجرس"], "options_en": ["Switches the lamp on automatically when it gets dark", "Lowers the voltage to 12 V", "Protects the circuit from overcurrent", "Rings the bell"], "answer": 0, "explain": "اسمها الإنكليزي Light control switch، أي مفتاح يتحكم بالإضاءة حسب ضوء النهار.", "explain_en": "Its English name is light control switch: it switches the light according to daylight."},
            {"q": "وظيفة المحوّل 220V/12V في دائرة الجرس:", "q_en": "The role of the 220 V/12 V transformer in the bell circuit is:", "options": ["رفع الجهد إلى 220 فولت", "خفض الجهد إلى 12 فولت لتشغيل الجرس", "تحويل التيار المتناوب إلى مستمر", "قطع التيار عند الخطر"], "options_en": ["Raising the voltage to 220 V", "Lowering the voltage to 12 V to run the bell", "Converting AC to DC", "Cutting the current in danger"], "answer": 1, "explain": "الجرس في التمرينين (5) و(6) يعمل على جهد منخفض 12 فولت، والمحوّل يخفضه من 220 فولت.", "explain_en": "In exercises (5) and (6) the bell runs on a low 12 V supply, stepped down from 220 V by the transformer."},
            {"q": "حسب الجدول (1-1)، الموصل النحاسي الذي مساحته 4 ملم² يتحمل تياراً مقداره:", "q_en": "From table (1-1), a 4 mm² copper conductor is rated for a current of:", "options": ["10 أمبير", "15 أمبير", "22 أمبير", "28 أمبير"], "options_en": ["10 A", "15 A", "22 A", "28 A"], "answer": 2, "explain": "من الجدول: 2 ملم² تتحمل 10 أمبير، و3 ملم² 15 أمبير، و4 ملم² 22 أمبير، و6 ملم² 28 أمبير.", "explain_en": "From the table: 2 mm² carries 10 A, 3 mm² 15 A, 4 mm² 22 A and 6 mm² 28 A."},
            {"q": "مصباح الفلورسنت الذي قدرته 40 واط طوله تقريباً:", "q_en": "A 40 W fluorescent tube is about:", "options": ["30 سم (1 قدم)", "60 سم (2 قدم)", "120 سم (4 أقدام)", "240 سم (8 أقدام)"], "options_en": ["30 cm (1 ft)", "60 cm (2 ft)", "120 cm (4 ft)", "240 cm (8 ft)"], "answer": 2, "explain": "من الجدول (1-3): 10 واط طوله 30 سم، و20 واط 60 سم، و40 واط 120 سم.", "explain_en": "From table (1-3): 10 W is 30 cm long, 20 W is 60 cm and 40 W is 120 cm."},
            {"q": "قبل البدء بأي توصيل يجب أولاً:", "q_en": "Before starting any wiring you must first:", "options": ["التأكد من فصل التيار من المصدر في موقع العمل", "تشغيل المصباح للتجربة", "لف الأسلاك بشريط لاصق", "رفع جهد المصدر"], "options_en": ["Make sure the supply is disconnected at the work site", "Switch the lamp on to test it", "Wrap the wires with tape", "Raise the supply voltage"], "answer": 0, "explain": "من إرشادات السلامة: التأكد من فصل التيار من المصدر قبل البدء، وعدم توصيل المصدر إلا بعد التأكد من الجهد.", "explain_en": "From the safety rules: make sure the supply is off before starting, and reconnect it only after checking the voltage."}
        ]
    }, {
        id: "english-1",
        subject_id: "english",
        num: 1,
        kind: null,
        title: "الضمائر، والأسئلة والأجوبة القصيرة",
        title_en: "Pronouns, Questions and Short Answers",
        summary: "ضمائر الفاعل والمفعول به، وصفات الملكية وضمائرها، وأسماء الإشارة، وأسئلة «نعم/لا» وأسئلة الاستفهام (Wh-) والأجوبة القصيرة، مع محادثة في مختبر الحاسوب وتمارين وعشرة مرادفات في هندسة الحاسوب.",
        created_at: "2026-12-17T10:00:00+00:00",
        files: [{"label": "المحاضرة الأصلية", "url": "content/english-l1-original.pdf?v=2", "type": "pdf"}, {"label": "المحاضرة المترجمة", "url": "content/english-l1-translated.pdf?v=2", "type": "pdf"}],
        quiz: [
            {"q": "اختر الضمير الصحيح: ___ is a computer student.", "q_en": "Choose the correct pronoun: ___ is a computer student.", "options": ["He", "Him", "His", "Hers"], "options_en": ["He", "Him", "His", "Hers"], "answer": 0, "explain": "قبل الفعل يأتي ضمير الفاعل He، أما Him فضمير مفعول به.", "explain_en": "A subject pronoun (He) comes before the verb; Him is an object pronoun."},
            {"q": "اختر الضمير الصحيح: The teacher helps ___.", "q_en": "Choose the correct pronoun: The teacher helps ___.", "options": ["we", "us", "our", "ours"], "options_en": ["we", "us", "our", "ours"], "answer": 1, "explain": "بعد الفعل يأتي ضمير المفعول به us.", "explain_en": "After the verb we need the object pronoun us."},
            {"q": "اختر الصحيح: This is Sara’s laptop. It is ___.", "q_en": "Choose the correct word: This is Sara’s laptop. It is ___.", "options": ["her", "hers", "she", "herself"], "options_en": ["her", "hers", "she", "herself"], "answer": 1, "explain": "hers ضمير ملكية يحلّ محلّ her laptop، ولا يأتي بعده اسم.", "explain_en": "hers is a possessive pronoun that replaces her laptop; no noun follows it."},
            {"q": "ضمير الملكية المقابل للضمير we هو:", "q_en": "The possessive pronoun for we is:", "options": ["our", "ours", "us", "we"], "options_en": ["our", "ours", "us", "we"], "answer": 1, "explain": "صفة الملكية our تأتي قبل الاسم (our lab)، أما ضمير الملكية ours فيأتي وحده.", "explain_en": "The possessive adjective our comes before a noun (our lab); the possessive pronoun ours stands alone."},
            {"q": "للإشارة إلى أشياء جمع بعيدة نستعمل:", "q_en": "To point to plural things that are far away we use:", "options": ["this", "these", "that", "those"], "options_en": ["this", "these", "that", "those"], "answer": 3, "explain": "this و that للمفرد، و these و those للجمع؛ و these للقريب و those للبعيد.", "explain_en": "this and that are singular, these and those are plural; these is near and those is far."},
            {"q": "الجواب القصير الصحيح عن السؤال Do you study programming? (نعم) هو:", "q_en": "The correct short answer to \"Do you study programming?\" (yes) is:", "options": ["Yes, I am.", "Yes, I do.", "Yes, I study.", "Yes, you do."], "options_en": ["Yes, I am.", "Yes, I do.", "Yes, I study.", "Yes, you do."], "answer": 1, "explain": "الجواب القصير يكرر الفعل المساعد الذي بدأ به السؤال: Do في السؤال و do في الجواب.", "explain_en": "A short answer repeats the auxiliary that starts the question: Do in the question, do in the answer."},
            {"q": "الجواب القصير الصحيح عن السؤال Is the technician repairing the computer? (لا) هو:", "q_en": "The correct short answer to \"Is the technician repairing the computer?\" (no) is:", "options": ["No, he is not.", "No, he does not.", "No, he did not.", "No, it is not."], "options_en": ["No, he is not.", "No, he does not.", "No, he did not.", "No, it is not."], "answer": 0, "explain": "السؤال بدأ بـ Is فالجواب يكون بـ is، والفنّي شخص فضميره he.", "explain_en": "The question starts with Is, so the answer uses is, and the technician is a person: he."},
            {"q": "أداة الاستفهام التي تسأل عن المكان هي:", "q_en": "The question word that asks about a place is:", "options": ["When", "Where", "Why", "Which"], "options_en": ["When", "Where", "Why", "Which"], "answer": 1, "explain": "Where تسأل عن المكان، و When عن الوقت، و Why عن السبب، و Which تطلب الاختيار.", "explain_en": "Where asks about a place, When about time, Why about a reason, and Which asks you to choose."},
            {"q": "حوّل الجملة إلى سؤال «نعم/لا»: She studies programming.", "q_en": "Make a Yes/No question: She studies programming.", "options": ["Does she study programming?", "Is she study programming?", "Do she studies programming?", "She studies programming?"], "options_en": ["Does she study programming?", "Is she study programming?", "Do she studies programming?", "She studies programming?"], "answer": 0, "explain": "مع الفعل العادي والضمير she نستعمل Does، ويرجع الفعل إلى أصله study.", "explain_en": "With an ordinary verb and she we use Does, and the verb goes back to its base form: study."},
            {"q": "مرادف كلمة Error في سياق الحاسوب:", "q_en": "A synonym of Error in computing is:", "options": ["Data", "Fix", "Fault / bug", "Launch"], "options_en": ["Data", "Fix", "Fault / bug", "Launch"], "answer": 2, "explain": "من جدول المرادفات: Error يقابلها Fault أو bug، أي عطل أو خلل برمجي.", "explain_en": "From the synonyms table: Error matches fault or bug."}
        ]
    }, {
        id: "math-3",
        subject_id: "math",
        num: 3,
        kind: null,
        title: "الفصل الثالث: المشتقات",
        title_en: "Chapter 3: Derivatives",
        summary: "تعريف المشتقة وقواعد الاشتقاق، قاعدة السلسلة، المشتقات العليا، الاشتقاق الضمني، ومشتقات الدوال الأسية واللوغاريتمية والمثلثية، مع حل الأمثلة العشرة وتنبيه على خطأ طباعي في سؤال المثال الثاني.",
        created_at: "2026-12-22T11:00:00+00:00",
        files: [{"label": "المحاضرة الأصلية", "url": "content/math-l3-original.pdf", "type": "pdf"}, {"label": "المحاضرة المترجمة", "url": "content/math-l3-translated.pdf?v=1", "type": "pdf"}],
        quiz: [
            {"q": "مشتقة الدالة f عند x هي نهاية أحد المقادير الآتية عندما يقترب Δx من الصفر:", "q_en": "The derivative of f at x is the limit, as Δx approaches 0, of:", "options": ["[f(x + Δx) − f(x)]/Δx", "[f(x + Δx) + f(x)]/Δx", "f(x + Δx)/Δx", "Δx/[f(x + Δx) − f(x)]"], "options_en": ["[f(x + Δx) − f(x)]/Δx", "[f(x + Δx) + f(x)]/Δx", "f(x + Δx)/Δx", "Δx/[f(x + Δx) − f(x)]"], "answer": 0, "explain": "هذا هو تعريف المشتقة، أي مقدار تغيّر الدالة Δy مقسوماً على Δx، ثم نأخذ النهاية (الغاية) عندما يقترب Δx من الصفر.", "explain_en": "This is the definition: the change in the function, Δy, divided by Δx, then take the limit as Δx approaches 0."},
            {"q": "إذا كانت y = (x² + 1)⁵ فإن dy/dx تساوي:", "q_en": "If y = (x² + 1)⁵, then dy/dx is:", "options": ["5(x² + 1)⁴", "10x(x² + 1)⁵", "10x(x² + 1)⁴", "2x(x² + 1)⁴"], "options_en": ["5(x² + 1)⁴", "10x(x² + 1)⁵", "10x(x² + 1)⁴", "2x(x² + 1)⁴"], "answer": 2, "explain": "قاعدة القوة، ثم نضرب في مشتقة ما داخل القوس، فالناتج 5(x² + 1)⁴ · 2x = 10x(x² + 1)⁴.", "explain_en": "Use the power rule, then multiply by the derivative of the inside: 5(x² + 1)⁴ · 2x = 10x(x² + 1)⁴."},
            {"q": "إذا كانت y = (x² + x)(x² − x + 1)/x⁴ فإن dy/dx تساوي:", "q_en": "If y = (x² + x)(x² − x + 1)/x⁴, then dy/dx is:", "options": ["3/x⁴", "−3/x⁴", "1 − 2/x³", "−3/x²"], "options_en": ["3/x⁴", "−3/x⁴", "1 − 2/x³", "−3/x²"], "answer": 1, "explain": "نبسّط أولاً فتصير y = (x³ + 1)/x³ = 1 + x⁻³، ومشتقتها −3/x⁴. المقام المطبوع في سؤال المحاضرة هو x³، وهو خطأ طباعي لأن الحل يطابق x⁴.", "explain_en": "Simplify first: y = (x³ + 1)/x³ = 1 + x⁻³, so dy/dx = −3/x⁴. The lecture prints x³ in the question, which is a typo because its solution matches x⁴."},
            {"q": "إذا كانت y = ((t − 1)/(t + 1))² و x = 1/t² − 1 فإن dy/dx عند t = 2 تساوي:", "q_en": "If y = ((t − 1)/(t + 1))² and x = 1/t² − 1, then dy/dx at t = 2 is:", "options": ["4/27", "−1/27", "16/27", "−16/27"], "options_en": ["4/27", "−1/27", "16/27", "−16/27"], "answer": 3, "explain": "من قاعدة السلسلة نقسم dy/dt على dx/dt. عند t = 2 تكون dy/dt = 4/27 و dx/dt = −1/4، والناتج −16/27.", "explain_en": "By the chain rule, divide dy/dt by dx/dt. At t = 2, dy/dt = 4/27 and dx/dt = −1/4, so the result is −16/27."},
            {"q": "المشتقة الثالثة للدالة y = 3x³ − 4x² + 7x + 10 هي:", "q_en": "The third derivative of y = 3x³ − 4x² + 7x + 10 is:", "options": ["18x − 8", "0", "18", "9x² − 8x + 7"], "options_en": ["18x − 8", "0", "18", "9x² − 8x + 7"], "answer": 2, "explain": "المشتقة الأولى 9x² − 8x + 7، والثانية 18x − 8، والثالثة 18.", "explain_en": "The first derivative is 9x² − 8x + 7, the second is 18x − 8, and the third is 18."},
            {"q": "إذا كان xy + 2x − 5y = 2 فإن dy/dx عند النقطة (3, 2) تساوي:", "q_en": "If xy + 2x − 5y = 2, then dy/dx at the point (3, 2) is:", "options": ["2", "1/2", "−2", "4"], "options_en": ["2", "1/2", "−2", "4"], "answer": 0, "explain": "نشتق الطرفين ضمنياً فنحصل على dy/dx = (y + 2)/(5 − x)، وعند النقطة (3, 2) تساوي 4/2 = 2.", "explain_en": "Differentiate both sides implicitly to get dy/dx = (y + 2)/(5 − x). At (3, 2) it is 4/2 = 2."},
            {"q": "إذا كانت y = 2^(3x) فإن dy/dx تساوي:", "q_en": "If y = 2^(3x), then dy/dx is:", "options": ["2^(3x) · ln 2", "3 · 2^(3x)", "3x · 2^(3x − 1)", "3 · 2^(3x) · ln 2"], "options_en": ["2^(3x) · ln 2", "3 · 2^(3x)", "3x · 2^(3x − 1)", "3 · 2^(3x) · ln 2"], "answer": 3, "explain": "مشتقة الدالة الأسية هي الدالة نفسها في اللوغاريتم الطبيعي للأساس ثم في مشتقة الأس، ومشتقة الأس هنا تساوي 3.", "explain_en": "The derivative of an exponential is the function itself times ln of the base times the derivative of the exponent, which is 3 here."},
            {"q": "إذا كانت y = log₅ (x + 1)² فإن dy/dx تساوي:", "q_en": "If y = log₅ (x + 1)², then dy/dx is:", "options": ["2/(x + 1)", "2/((x + 1) ln 5)", "(2 ln 5)/(x + 1)", "1/((x + 1)² ln 5)"], "options_en": ["2/(x + 1)", "2/((x + 1) ln 5)", "(2 ln 5)/(x + 1)", "1/((x + 1)² ln 5)"], "answer": 1, "explain": "ننزل الأس أولاً فتصير y = 2 log₅ (x + 1)، ثم نشتق ونقسم على ln 5 لأن الأساس 5 وليس e.", "explain_en": "Bring the exponent down first: y = 2 log₅ (x + 1). Then differentiate and divide by ln 5, because the base is 5, not e."},
            {"q": "أي ثلاث دوال مثلثية تكون مشتقاتها مسبوقة بإشارة سالبة؟", "q_en": "Which three trigonometric functions have a negative sign in their derivatives?", "options": ["sin و tan و sec", "sin و cos و tan", "cos و cot و csc", "sec و csc و cot"], "options_en": ["sin, tan and sec", "sin, cos and tan", "cos, cot and csc", "sec, csc and cot"], "answer": 2, "explain": "هي الدوال التي تبدأ بالحرف c، فمشتقة cos هي −sin، ومشتقة cot هي −csc²، ومشتقة csc هي −csc · cot.", "explain_en": "They are the ones that start with c: the derivative of cos is −sin, of cot is −csc², and of csc is −csc · cot."},
            {"q": "إذا كانت y = tan(3x²) فإن dy/dx تساوي:", "q_en": "If y = tan(3x²), then dy/dx is:", "options": ["6x sec²(3x²)", "sec²(3x²)", "6x tan(3x²)", "3x² sec²(3x²)"], "options_en": ["6x sec²(3x²)", "sec²(3x²)", "6x tan(3x²)", "3x² sec²(3x²)"], "answer": 0, "explain": "مشتقة الظل هي مربع القاطع للزاوية نفسها، ثم نضرب في مشتقة الزاوية 3x² وهي 6x.", "explain_en": "The derivative of tan is sec² of the same angle, then multiply by the derivative of the angle 3x², which is 6x."}
        ]
    }, {
        id: "math-4",
        subject_id: "math",
        num: 4,
        kind: null,
        title: "الفصل الرابع: تطبيقات المشتقات",
        title_en: "Chapter 4: Applications of Derivatives",
        summary: "قاعدة لوبيتال لحساب النهايات (الغايات)، ميل المنحني ومعادلة المماس، السرعة والتعجيل ومعدلات التغيّر، مع حل الأمثلة الأربعة.",
        created_at: "2026-12-22T11:01:00+00:00",
        files: [{"label": "المحاضرة الأصلية", "url": "content/math-l4-original.pdf", "type": "pdf"}, {"label": "المحاضرة المترجمة", "url": "content/math-l4-translated.pdf?v=1", "type": "pdf"}],
        quiz: [
            {"q": "نستعمل قاعدة لوبيتال عندما يعطي التعويض المباشر الصيغة:", "q_en": "We use L'Hopital's rule when direct substitution gives the form:", "options": ["0/5", "0/0 أو ∞/∞", "3/0", "أي كسر مهما كانت قيمته"], "options_en": ["0/5", "0/0 or ∞/∞", "3/0", "Any fraction at all"], "answer": 1, "explain": "تنطبق القاعدة على 0/0 و ∞/∞ فقط، ولا تنطبق عندما تكون نهاية البسط أو نهاية المقام عدداً منتهياً لا يساوي صفراً.", "explain_en": "The rule applies to 0/0 and ∞/∞ only. It does not apply when the numerator or the denominator has a finite non-zero limit."},
            {"q": "نهاية (sin x)/x عندما x → 0 تساوي:", "q_en": "The limit of (sin x)/x as x → 0 is:", "options": ["0", "∞", "1", "غير موجودة"], "options_en": ["0", "∞", "1", "Does not exist"], "answer": 2, "explain": "الصيغة 0/0، فنشتق البسط والمقام ونحصل على (cos x)/1، وعند x = 0 تساوي cos 0 = 1.", "explain_en": "The form is 0/0, so differentiate the numerator and the denominator to get (cos x)/1, which is cos 0 = 1 at x = 0."},
            {"q": "إذا طبقنا قاعدة لوبيتال مرة واحدة على (x − sin x)/x³ عندما x → 0 نحصل على:", "q_en": "Applying L'Hopital's rule once to (x − sin x)/x³ as x → 0 gives:", "options": ["(1 + cos x)/(3x²)", "(1 − cos x)/(3x²)", "(1 − cos x)/x²", "(x − cos x)/(3x²)"], "options_en": ["(1 + cos x)/(3x²)", "(1 − cos x)/(3x²)", "(1 − cos x)/x²", "(x − cos x)/(3x²)"], "answer": 1, "explain": "نشتق البسط وحده فنحصل على 1 − cos x، ونشتق المقام وحده فنحصل على 3x². والصيغة ما زالت 0/0، فنكرر القاعدة حتى نصل إلى 1/6.", "explain_en": "Differentiate the numerator alone to get 1 − cos x, and the denominator alone to get 3x². The form is still 0/0, so repeat the rule until you reach 1/6."},
            {"q": "نهاية (√(x² + 5) − 3)/(x² − 4) عندما x → 2 تساوي:", "q_en": "The limit of (√(x² + 5) − 3)/(x² − 4) as x → 2 is:", "options": ["1/6", "1/3", "0", "1/12"], "options_en": ["1/6", "1/3", "0", "1/12"], "answer": 0, "explain": "الصيغة 0/0. بعد الاشتقاق واختصار x نحصل على 1/(2√(x² + 5))، وعند x = 2 تساوي 1/(2 · 3) = 1/6.", "explain_en": "The form is 0/0. After differentiating and cancelling x we get 1/(2√(x² + 5)), which is 1/(2 · 3) = 1/6 at x = 2."},
            {"q": "ماذا نفعل لحساب نهاية −(x − π/2) · tan x عندما x → π/2؟", "q_en": "What do we do to find the limit of −(x − π/2) · tan x as x → π/2?", "options": ["نشتق حاصل الضرب مباشرة", "نقول إن النهاية صفر لأن أحد العاملين صفر", "نقول إن النهاية غير موجودة", "نحوّل المقدار إلى كسر صيغته 0/0 ثم نستعمل قاعدة لوبيتال"], "options_en": ["Differentiate the product directly", "Say the limit is zero because one factor is zero", "Say the limit does not exist", "Rewrite it as a fraction of the form 0/0, then use L'Hopital's rule"], "answer": 3, "explain": "التعويض يعطي صفراً مضروباً في ما لا نهاية. نكتب tan x = (sin x)/(cos x) فتصير الصيغة 0/0، ثم نطبق القاعدة، والناتج 1.", "explain_en": "Substitution gives zero times infinity. Write tan x = (sin x)/(cos x) to get the form 0/0, then apply the rule. The result is 1."},
            {"q": "مشتقة الدالة عند نقطة على منحنيها تساوي:", "q_en": "The derivative of a function at a point on its curve equals:", "options": ["ميل القاطع المار بأي نقطتين", "ارتفاع النقطة عن المحور السيني", "ميل المماس للمنحني عند تلك النقطة", "المساحة تحت المنحني"], "options_en": ["The slope of a secant through any two points", "The height of the point above the x-axis", "The slope of the tangent to the curve at that point", "The area under the curve"], "answer": 2, "explain": "نبدأ بميل القاطع بين نقطتين، ثم نقرّب إحداهما من الأخرى، فيصير الميل في النهاية ميل المماس، وهو المشتقة.", "explain_en": "Start with the slope of the secant through two points, then move one point toward the other. In the limit it becomes the slope of the tangent, which is the derivative."},
            {"q": "معادلة المماس للمنحني f(x) = 1/√(2x + 3) عند x = 3 هي:", "q_en": "The tangent line to f(x) = 1/√(2x + 3) at x = 3 is:", "options": ["27y + x = 12", "27y − x = 12", "y + 27x = 12", "27y + x = 6"], "options_en": ["27y + x = 12", "27y − x = 12", "y + 27x = 12", "27y + x = 6"], "answer": 0, "explain": "الميل f′(3) = −1/27 ونقطة التماس (3, 1/3)، إذن y − 1/3 = −(1/27)(x − 3)، ومنها 27y + x = 12.", "explain_en": "The slope is f′(3) = −1/27 and the point is (3, 1/3), so y − 1/3 = −(1/27)(x − 3), which gives 27y + x = 12."},
            {"q": "موضع جسم هو s = 2t² + 5t − 3 بالمتر، والزمن بالثانية. سرعته عند t = 2 تساوي:", "q_en": "The position of a body is s = 2t² + 5t − 3 in meters, with t in seconds. Its velocity at t = 2 is:", "options": ["9 m/s", "15 m/s", "18 m/s", "13 m/s"], "options_en": ["9 m/s", "15 m/s", "18 m/s", "13 m/s"], "answer": 3, "explain": "السرعة الآنية هي مشتقة الموضع، أي v = 4t + 5، وعند t = 2 تساوي 13 m/s.", "explain_en": "The instantaneous velocity is the derivative of the position: v = 4t + 5, which is 13 m/s at t = 2."},
            {"q": "موضع جسم هو s = 2t² + 5t − 3 بالمتر. سرعته المتوسطة من t = 0 إلى t = 2 ثانية تساوي:", "q_en": "The position of a body is s = 2t² + 5t − 3 in meters. Its average velocity from t = 0 to t = 2 seconds is:", "options": ["13 m/s", "9 m/s", "18 m/s", "7.5 m/s"], "options_en": ["13 m/s", "9 m/s", "18 m/s", "7.5 m/s"], "answer": 1, "explain": "الإزاحة s(2) − s(0) = 15 − (−3) = 18 m، ونقسمها على الزمن 2 s فالناتج 9 m/s.", "explain_en": "The displacement is s(2) − s(0) = 15 − (−3) = 18 m. Divide it by the time, 2 s, to get 9 m/s."},
            {"q": "يتحرك جسيم بحيث يكون s = t³ − 3t² + 2t بالمتر. تعجيله عند t = 1 ثانية يساوي:", "q_en": "A particle moves so that s = t³ − 3t² + 2t in meters. Its acceleration at t = 1 second is:", "options": ["0 m/s²", "−6 m/s²", "−1 m/s²", "6 m/s²"], "options_en": ["0 m/s²", "−6 m/s²", "−1 m/s²", "6 m/s²"], "answer": 0, "explain": "التعجيل هو المشتقة الثانية للموضع، أي a = 6t − 6، وعند t = 1 يساوي صفراً.", "explain_en": "The acceleration is the second derivative of the position: a = 6t − 6, which is zero at t = 1."}
        ]
    }, {
        id: "electrical-3",
        subject_id: "electrical",
        num: 3,
        kind: null,
        title: "تحويل المثلث والنجمة، وطريقة التراكب",
        title_en: "Delta-Star Conversion and the Superposition Method",
        summary: "تبسيط الدوائر بالتحويل بين شبكتي المثلث Δ والنجمة Y، وحل الدوائر التي فيها أكثر من مصدر بطريقة التراكب، مع أربعة أمثلة محلولة خطوة بخطوة وتنبيه على الأخطاء المطبعية في الأصل.",
        created_at: "2026-12-22T12:00:00+00:00",
        files: [{"label": "المحاضرة الأصلية", "url": "content/electrical-l3-original.pdf", "type": "pdf"}, {"label": "المحاضرة المترجمة", "url": "content/electrical-l3-translated.pdf?v=1", "type": "pdf"}],
        quiz: [
            {"q": "متى نحتاج إلى تحويل النجمة-المثلث (Y-Δ) في تحليل الدائرة؟", "q_en": "When do we need a wye-delta (Y-Δ) transformation in circuit analysis?", "options": ["عندما تكون جميع المقاومات على التوالي", "عندما تكون جميع المقاومات على التوازي", "عندما لا تكون المقاومات على التوالي ولا على التوازي", "عندما يكون في الدائرة مصدر واحد فقط"], "options_en": ["When all the resistors are in series", "When all the resistors are in parallel", "When the resistors are neither in series nor in parallel", "When the circuit has only one source"], "answer": 2, "explain": "مثال ذلك دائرة القنطرة. بعد التحويل تصبح المقاومات على التوالي أو على التوازي فنستطيع جمعها.", "explain_en": "The bridge circuit is an example. After the transformation the resistors are in series or in parallel, so we can combine them."},
            {"q": "شبكة مثلث مقاوماتها Ra = 15Ω و Rb = 10Ω و Rc = 25Ω. المقاومة R1 في النجمة المكافئة، وتقع بين Rb و Rc، تساوي:", "q_en": "A delta network has Ra = 15Ω, Rb = 10Ω and Rc = 25Ω. R1 of the equivalent wye network lies between Rb and Rc. It equals:", "options": ["7.5Ω", "3Ω", "50Ω", "5Ω"], "options_en": ["7.5Ω", "3Ω", "50Ω", "5Ω"], "answer": 3, "explain": "كل مقاومة في النجمة تساوي حاصل ضرب المقاومتين المجاورتين لها مقسوماً على مجموع مقاومات المثلث: R1 = (10 × 25)/50 = 5Ω.", "explain_en": "Each wye resistor is the product of the two adjacent delta resistors divided by the sum of the three: R1 = (10 × 25)/50 = 5Ω."},
            {"q": "شبكة مثلث (Δ) متوازنة، مقاومة كل ضلع فيها 27Ω. مقاومة كل ذراع في النجمة (Y) المكافئة تساوي:", "q_en": "A balanced delta (Δ) network has 27Ω in each side. Each resistor of the equivalent wye (Y) network equals:", "options": ["81Ω", "9Ω", "13.5Ω", "27Ω"], "options_en": ["81Ω", "9Ω", "13.5Ω", "27Ω"], "answer": 1, "explain": "في الشبكات المتوازنة مقاومة النجمة تساوي ثلث مقاومة المثلث: 27/3 = 9Ω.", "explain_en": "In balanced networks the wye resistance is one third of the delta resistance: 27/3 = 9Ω."},
            {"q": "شبكة نجمة مقاوماتها r1 = 10Ω و r2 = 50Ω و r3 = 20Ω. المقاومة Ra في المثلث المكافئ، وهي المقابلة للمقاومة r1، تساوي:", "q_en": "A wye network has r1 = 10Ω, r2 = 50Ω and r3 = 20Ω. Ra of the equivalent delta network is opposite r1. It equals:", "options": ["34Ω", "85Ω", "170Ω", "80Ω"], "options_en": ["34Ω", "85Ω", "170Ω", "80Ω"], "answer": 2, "explain": "مجموع حواصل الضرب 10 × 50 + 50 × 20 + 10 × 20 = 1700، ثم نقسم على المقاومة المقابلة: 1700/10 = 170Ω.", "explain_en": "The sum of the products is 10 × 50 + 50 × 20 + 10 × 20 = 1700. Divide it by the opposite resistor: 1700/10 = 170Ω."},
            {"q": "بعد التبسيط أصبحت الدائرة مقاومتين على التوالي، 13Ω و 27Ω، مع مصدر جهد 100V. التيار i يساوي:", "q_en": "After simplification the circuit is two series resistors, 13Ω and 27Ω, with a 100V source. The current i equals:", "options": ["3.7A", "7.7A", "0.4A", "2.5A"], "options_en": ["3.7A", "7.7A", "0.4A", "2.5A"], "answer": 3, "explain": "المقاومة المكافئة Rab = 13 + 27 = 40Ω، ومن قانون أوم i = 100/40 = 2.5A.", "explain_en": "The equivalent resistance is Rab = 13 + 27 = 40Ω. By Ohm’s law, i = 100/40 = 2.5A."},
            {"q": "في طريقة التراكب نأخذ مصدراً مستقلاً واحداً في كل مرة. كيف نطفئ المصادر المستقلة الأخرى؟", "q_en": "In the superposition method we take one independent source at a time. How do we turn off the other independent sources?", "options": ["مصدر الجهد دائرة قصر، ومصدر التيار دائرة مفتوحة", "مصدر الجهد دائرة مفتوحة، ومصدر التيار دائرة قصر", "كلاهما دائرة قصر", "كلاهما دائرة مفتوحة"], "options_en": ["Voltage source: short circuit. Current source: open circuit", "Voltage source: open circuit. Current source: short circuit", "Both become short circuits", "Both become open circuits"], "answer": 0, "explain": "مصدر الجهد يصبح 0V، وهذه دائرة قصر. ومصدر التيار يصبح 0A، وهذه دائرة مفتوحة.", "explain_en": "A voltage source becomes 0V, which is a short circuit. A current source becomes 0A, which is an open circuit."},
            {"q": "ماذا نفعل بالمصادر غير المستقلة عند تطبيق مبدأ التراكب؟", "q_en": "What do we do with dependent sources when we apply superposition?", "options": ["نحذفها من الدائرة", "نتركها كما هي", "نجعلها دائرة قصر", "نجعلها دائرة مفتوحة"], "options_en": ["Remove them from the circuit", "Leave them as they are", "Replace them with short circuits", "Replace them with open circuits"], "answer": 1, "explain": "لأن قيمتها تعتمد على جهد أو تيار آخر في الدائرة، فلا نطفئها.", "explain_en": "Their values depend on another voltage or current in the circuit, so we do not turn them off."},
            {"q": "مصدر جهد 6V موصول على التوالي مع 8Ω و 4Ω، ومصدر تيار 3A موصول على التوازي مع المقاومة 4Ω، والمصدران يدفعان التيار فيها بالاتجاه نفسه. الجهد v على المقاومة 4Ω يساوي:", "q_en": "A 6V source is in series with 8Ω and 4Ω. A 3A source is in parallel with the 4Ω resistor, and both sources drive current through it in the same direction. The voltage v across the 4Ω resistor is:", "options": ["2V", "8V", "10V", "6V"], "options_en": ["2V", "8V", "10V", "6V"], "answer": 2, "explain": "إسهام مصدر الجهد 2V، وإسهام مصدر التيار 4 × 2 = 8V، ومجموعهما 10V.", "explain_en": "The voltage source contributes 2V and the current source contributes 4 × 2 = 8V. The total is 10V."},
            {"q": "المصدر الأول يسبب في المقاومة R3 تياراً مقداره 4A عكس الاتجاه المفروض، والمصدر الثاني يسبب فيها 3A مع الاتجاه المفروض. التيار الكلي I3 يساوي:", "q_en": "The first source causes 4A in R3 opposite to the assumed direction. The second causes 3A in the assumed direction. The total current I3 is:", "options": ["−1A", "7A", "1A", "−7A"], "options_en": ["−1A", "7A", "1A", "−7A"], "answer": 0, "explain": "نجمع جمعاً جبرياً: −4 + 3 = −1A. والإشارة السالبة تعني أن الاتجاه الحقيقي للتيار عكس الاتجاه المفروض.", "explain_en": "Add algebraically: −4 + 3 = −1A. The negative sign means the real direction is opposite to the assumed one."},
            {"q": "لماذا لا نستطيع تطبيق التراكب مباشرة على القدرة؟", "q_en": "Why can we not apply superposition directly to power?", "options": ["لأن القدرة تعتمد على مصادر التيار فقط", "لأن القدرة لا تعتمد على المقاومة", "لأن القدرة تُحسب في دوائر المصدر الواحد فقط", "لأن القدرة تعتمد على مربع الجهد أو مربع التيار"], "options_en": ["Because power depends only on current sources", "Because power does not depend on resistance", "Because power is calculated only in one-source circuits", "Because power depends on the square of the voltage or current"], "answer": 3, "explain": "التراكب مبني على الخطية، والتربيع ليس علاقة خطية. لذلك نجد التيار أو الجهد الكلي بالتراكب أولاً، ثم نحسب القدرة.", "explain_en": "Superposition is based on linearity, and squaring is not linear. Find the total current or voltage first, then calculate the power."}
        ]
    }, {
        id: "drawing-1",
        subject_id: "drawing",
        num: null,
        kind: null,
        title: "الرسم الأيزومتري خطوة بخطوة",
        title_en: "Isometric Drawing Step by Step",
        summary: "شرح بالفيديو لرسم مجسّم أيزومتري بالقياسات والزوايا في 12 خطوة: المحاور الثلاثة بزاوية 30°، وصندوق الأبعاد الكلية، وتفاصيل الشكل، والثقب بطريقة المراكز الأربعة، ثم مسح الخطوط المساعدة وتغميق الشكل وكتابة الأبعاد.",
        created_at: "2026-12-22T21:00:00+00:00",
        files: [],
        quiz: []
    }, {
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

    // يرجع المحتوى: من الجهاز فورًا إن وُجد، ثم يحدّثه من المصدر (onFresh)
    // all: جهاز المشرف، ينزل عنده كلشي كل مرة
    async function load(onFresh, all) {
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
            const slow = new Promise(ok => setTimeout(() => ok(null), 2500));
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
        async chatKeys(rows, gid) {
            const c = await client(), of = q => (gid ? q.eq('g', gid) : q), keep = new Set(rows.map(r => r.h)), old = [];
            if (!check(await c.auth.getSession()).session) throw new Error('سجّل دخول بلوحة المشرف أولًا');
            for (let i = 0, n = 1000; n === 1000; i += 1000) { const p = check(await of(c.from('chat_keys').select('h')).order('h').range(i, i + 999)) || []; n = p.length; old.push(...p.map(x => x.h)); }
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

    window.AppData = { load, full, admin, configured };
})();
