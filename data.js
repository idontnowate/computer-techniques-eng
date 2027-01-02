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
        const r = await fetch(window.fileUrl('data/seed.json'));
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
        out.lectures = out.lectures.filter(l => !GONE.has(String(l.id)));   // قبل الأسئلة، حتى ما تنطلب أسئلة محاضرة انشالت كل ما ينفتح التطبيق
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
    // ملفات انتقلت من مخزن القاعدة إلى content/: أخف وأسرع، ويطلع غلافها، والقاعدة بعدها بيها الرابط القديم
    const MOVED = { 'math-l1-original.pdf': 'content/math-l1-original.pdf' };
    // ملفات انشالت من التطبيق: إذا القاعدة بعدها بيها ما تنعرض (فيديو الشرح الإنكليزي للفصل الأول، والنسخة القديمة من محاضرة الإنكليزي الأولى)
    const DROPPED = new Set(['content/electrical-ch1-video.mp4', 'content/english-l1-original.pdf', 'content/english-l1-translated.pdf']);
    // محاضرات انشالت ونزلت بدالها محاضرة ثانية: القديمة ما تنعرض حتى إذا القاعدة بعدها بيها،
    // ورابطها القديم وملاحظات الطالب عليها والمفضلة ينتقلون للجديدة (app.js)
    const GONE = new Map([['english-1', 'english-l1']]);
    // قاعة تغيّر اسمها (عملي المبادئ الرقمية، بناية B الطابق الرابع). إذا القاعدة بعدها بالاسم القديم ينعرض الجديد،
    // ولمن ينحفظ الاسم الجديد من لوحة المشرف هذا السطر ما يسوي شي.
    const HALL_NAMES = { 'lab-digital': ['مختبر المعالج', 'معالج وحاسبة دقيقة'] };
    // محاضرات جديدة تنعرض للكل حتى قبل ما ينضاف سجلها بالقاعدة. أول ما ينحفظ سجل بنفس المعرف (ملف SQL مالتها)
    // القاعدة تغلب وهذا ما يسوي شي. واللي صارت بالقاعدة تنشال من هنا حتى يبقى الفتح خفيف (نسختها المرفقة بـ data/seed.json).
    const EXTRA_LECTURES = [{
        id: "electrical-lab-2",
        subject_id: "electrical",
        num: 2,
        kind: "عملي",
        title: "التجربة الثانية: قانون أوم",
        title_en: "Experiment 2: Ohm's Law",
        summary: "التحقّق عملياً من قانون أوم: توصيل الأميتر على التوالي والفولتميتر على التوازي مع مقاومة قيمتها 50 أوماً، ثم تغيير جهد المصدر من 5 إلى 25 فولتاً وتسجيل القراءات في جدول، ورسم العلاقة بين الجهد والتيار لإيجاد المقاومة، مع أسئلة المناقشة.",
        created_at: "2026-12-31T15:57:00+00:00",
        files: [
            {"label": "المحاضرة الأصلية", "url": "content/electrical-lab2-original.pdf", "type": "pdf"},
            {"label": "المحاضرة المترجمة", "url": "content/electrical-lab2-translated.pdf?v=1", "type": "pdf"}
        ],
        quiz: [
            {"q": "ما نص قانون أوم؟", "q_en": "What does Ohm's law state?", "options": ["التيار يتناسب طردياً مع الجهد وعكسياً مع المقاومة", "التيار يتناسب طردياً مع المقاومة وعكسياً مع الجهد", "التيار يتناسب طردياً مع الجهد والمقاومة معاً", "التيار يبقى ثابتاً مهما تغيّر الجهد"], "options_en": ["Current is directly proportional to voltage and inversely proportional to resistance", "Current is directly proportional to resistance and inversely proportional to voltage", "Current is directly proportional to both voltage and resistance", "Current stays constant whatever the voltage"], "answer": 0, "explain": "المعادلة هي I = V/R: إذا زاد الجهد زاد التيار، وإذا زادت المقاومة قلّ التيار.", "explain_en": "The equation is I = V/R: more voltage gives more current, and more resistance gives less current."},
            {"q": "ما الوحدة التي تكافئ الأوم؟", "q_en": "Which unit is equivalent to the ohm?", "options": ["أمبير لكل فولت", "فولت مضروباً في أمبير", "فولت لكل أمبير", "فولت لكل ثانية"], "options_en": ["Ampere per volt", "Volt times ampere", "Volt per ampere", "Volt per second"], "answer": 2, "explain": "من القانون R = V/I، فتكون وحدة المقاومة فولتاً مقسوماً على أمبير: 1 Ω = 1 V/A.", "explain_en": "From R = V/I, the unit of resistance is a volt divided by an ampere: 1 Ω = 1 V/A."},
            {"q": "وُصلت مقاومة قيمتها 50 Ω بمصدر جهده 10 V. ما التيار المارّ فيها؟", "q_en": "A 50 Ω resistor is connected to a 10 V source. What current flows through it?", "options": ["0.02 A", "0.2 A", "5 A", "500 A"], "options_en": ["0.02 A", "0.2 A", "5 A", "500 A"], "answer": 1, "explain": "من قانون أوم: I = V/R = 10/50 = 0.2 A.", "explain_en": "From Ohm's law: I = V/R = 10/50 = 0.2 A."},
            {"q": "كيف نوصل الأميتر والفولتميتر لقياس تيار المقاومة وجهدها؟", "q_en": "How are the ammeter and the voltmeter connected to measure the resistor's current and voltage?", "options": ["كلاهما على التوالي مع المقاومة", "كلاهما على التوازي مع المقاومة", "الأميتر على التوازي والفولتميتر على التوالي", "الأميتر على التوالي والفولتميتر على التوازي"], "options_en": ["Both in series with the resistor", "Both in parallel with the resistor", "The ammeter in parallel and the voltmeter in series", "The ammeter in series and the voltmeter in parallel"], "answer": 3, "explain": "يجب أن يمرّ تيار المقاومة في الأميتر نفسه، فيوصل على التوالي. أما الفولتميتر فيقيس فرق الجهد بين طرفي المقاومة، فيوصل على التوازي.", "explain_en": "The resistor's current must pass through the ammeter itself, so it goes in series. The voltmeter measures the potential difference between the resistor's two ends, so it goes in parallel."},
            {"q": "وصّلنا أحد طرفي المقاومة بالطرف الموجب لمجهّز القدرة. بماذا نوصل طرفها الآخر حسب خطوات التجربة؟", "q_en": "One end of the resistor is connected to the positive terminal of the power supply. Following the procedure, what is its other end connected to?", "options": ["بالطرف الأحمر للأميتر", "بالطرف الأسود للأميتر", "بالطرف السالب للمجهّز مباشرة", "بالطرف الموجب للمجهّز أيضاً"], "options_en": ["The red terminal of the ammeter", "The black terminal of the ammeter", "The negative terminal of the supply directly", "The positive terminal of the supply as well"], "answer": 0, "explain": "ثم نوصل الطرف الأسود للأميتر بالطرف السالب للمجهّز. هكذا يدخل التيار من الأحمر ويخرج من الأسود، فتكون القراءة موجبة.", "explain_en": "Then the black terminal of the ammeter goes to the negative terminal of the supply. The current enters at red and leaves at black, so the reading is positive."},
            {"q": "إذا بقيت المقاومة ثابتة، فكيف يكون الرسم البياني بين الجهد والتيار؟", "q_en": "If the resistance stays constant, what does the graph of voltage against current look like?", "options": ["خط مستقيم أفقي", "منحنى يزداد ميله", "خط مستقيم يمرّ بنقطة الأصل", "خط مستقيم لا يمرّ بنقطة الأصل"], "options_en": ["A horizontal straight line", "A curve that gets steeper", "A straight line through the origin", "A straight line that misses the origin"], "answer": 2, "explain": "العلاقة V = I × R طردية: كلما زاد الجهد زاد التيار بالنسبة نفسها، وعندما يكون الجهد صفراً يكون التيار صفراً.", "explain_en": "V = I × R is a direct proportion: voltage and current grow in the same ratio, and when the voltage is zero the current is zero."},
            {"q": "رسمنا الجهد على المحور الرأسي والتيار على المحور الأفقي. عند 0.1 A كان الجهد 5 V، وعند 0.5 A كان 25 V. كم المقاومة من ميل الخط؟", "q_en": "Voltage is on the vertical axis and current on the horizontal axis. At 0.1 A the voltage was 5 V, and at 0.5 A it was 25 V. What resistance does the slope give?", "options": ["0.02 Ω", "8 Ω", "20 Ω", "50 Ω"], "options_en": ["0.02 Ω", "8 Ω", "20 Ω", "50 Ω"], "answer": 3, "explain": "الميل هو فرق الجهد مقسوماً على فرق التيار. فرق الجهد 20 V وفرق التيار 0.4 A، إذن R = 20/0.4 = 50 Ω.", "explain_en": "The slope is the change in voltage divided by the change in current. The changes are 20 V and 0.4 A, so R = 20/0.4 = 50 Ω."},
            {"q": "لماذا لا يمرّ في الفولتميتر إلا تيار ضئيل جداً؟", "q_en": "Why does only a very small current pass through a voltmeter?", "options": ["لأنه يوصل على التوالي", "لأن مقاومته الداخلية كبيرة جداً", "لأن مقاومته الداخلية تساوي صفراً", "لأنه يقيس بعد إطفاء المصدر"], "options_en": ["Because it is connected in series", "Because its internal resistance is very high", "Because its internal resistance is zero", "Because it measures after the source is turned off"], "answer": 1, "explain": "ولهذا لا يغيّر توصيله تيار الدائرة تغييراً يُذكر. أما الأميتر فمقاومته الداخلية صغيرة جداً لأن التيار كله يمرّ فيه.", "explain_en": "That is why connecting it hardly changes the circuit current. An ammeter has a very small internal resistance, because the whole current passes through it."},
            {"q": "فصلنا المصدر وقسنا مفتاحاً كهربائياً بالأوميتر، فكانت القراءة قريبة من الصفر. ما حالة المفتاح؟", "q_en": "With the source disconnected, an ohmmeter across a switch reads almost zero. What is the state of the switch?", "options": ["مغلق، أي يمرّر التيار", "مفتوح، أي لا يمرّر التيار", "تالف ومقاومته كبيرة جداً", "لا يمكن معرفة حالته بالأوميتر"], "options_en": ["Closed, so it passes current", "Open, so it does not pass current", "Damaged, with a very high resistance", "An ohmmeter cannot show its state"], "answer": 0, "explain": "المفتاح المغلق مثل سلك، ومقاومته قريبة من الصفر. أما المفتوح فمقاومته لا نهائية، ويعرض الجهاز الرقمي OL.", "explain_en": "A closed switch acts like a wire, with a resistance near zero. An open switch has infinite resistance, and a digital meter shows OL."},
            {"q": "أظهر الأميتر الرقمي القراءة −0.3 A. ماذا تعني الإشارة السالبة؟", "q_en": "A digital ammeter reads −0.3 A. What does the minus sign mean?", "options": ["المقاومة تالفة", "المصدر مطفأ", "التيار متناوب", "طرفا الجهاز معكوسان"], "options_en": ["The resistor is damaged", "The source is off", "The current is alternating", "The meter leads are reversed"], "answer": 3, "explain": "مقدار التيار صحيح، لكنه يدخل من الطرف الأسود. نبدّل مكان الطرفين فتصبح القراءة موجبة.", "explain_en": "The size of the current is correct, but it enters at the black terminal. Swap the two leads and the reading becomes positive."}
        ]
    }, {
        id: "english-l1",
        subject_id: "english",
        num: 1,
        kind: null,
        title: "الضمائر والأسئلة",
        title_en: "Pronouns & Questions",
        summary: "ضمائر الفاعل والمفعول به، وصيغ الملكية، وأسماء الإشارة، ثم أسئلة «نعم/لا» وأسئلة الاستفهام مع أجوبتها القصيرة، ومحادثة في مختبر الحاسوب، وأربعة تمارين، وعشرة مرادفات في هندسة الحاسوب.",
        created_at: "2027-01-02T10:00:00+00:00",
        files: [
            {"label": "المحاضرة الأصلية", "url": "content/english-lec1-original.pdf", "type": "pdf"},
            {"label": "المحاضرة المترجمة", "url": "content/english-lec1-translated.pdf?v=1", "type": "pdf"}
        ],
        quiz: [
            {"q": "اختر الضمير الصحيح: Ahmed and Ali are students. ___ study English.", "q_en": "Choose the correct pronoun: Ahmed and Ali are students. ___ study English.", "options": ["Them", "Their", "They", "Theirs"], "options_en": ["Them", "Their", "They", "Theirs"], "answer": 2, "explain": "قبل الفعل يأتي ضمير الفاعل They، أما Them فضمير مفعول به.", "explain_en": "A subject pronoun (They) comes before the verb; Them is an object pronoun."},
            {"q": "اختر الضمير الصحيح: The instructor speaks to ___.", "q_en": "Choose the correct pronoun: The instructor speaks to ___.", "options": ["we", "us", "our", "ours"], "options_en": ["we", "us", "our", "ours"], "answer": 1, "explain": "بعد حرف الجرّ to يأتي ضمير المفعول به us.", "explain_en": "After the preposition to we need the object pronoun us."},
            {"q": "اختر الصحيح: This is their project. It is ___.", "q_en": "Choose the correct word: This is their project. It is ___.", "options": ["them", "their", "they", "theirs"], "options_en": ["them", "their", "they", "theirs"], "answer": 3, "explain": "theirs ضمير ملكية يحلّ محلّ their project، ولا يأتي بعده اسم.", "explain_en": "theirs is a possessive pronoun that replaces their project; no noun follows it."},
            {"q": "أيّ جملة فيها صفة ملكية يأتي بعدها اسم؟", "q_en": "Which sentence has a possessive adjective followed by a noun?", "options": ["This is her phone.", "This phone is hers.", "I know her.", "She has a phone."], "options_en": ["This is her phone.", "This phone is hers.", "I know her.", "She has a phone."], "answer": 0, "explain": "في هذه الجملة her صفة ملكية بعدها الاسم phone. أما في I know her فهي ضمير مفعول به.", "explain_en": "Here her is a possessive adjective before the noun phone. In \"I know her\" it is an object pronoun."},
            {"q": "للإشارة إلى أشياء قريبة بصيغة الجمع نستعمل:", "q_en": "To point to plural things near the speaker we use:", "options": ["this", "those", "these", "that"], "options_en": ["this", "those", "these", "that"], "answer": 2, "explain": "this و these للقريب، و that و those للبعيد. والجمع منها these و those.", "explain_en": "this and these are for near things, that and those for things farther away. The plural forms are these and those."},
            {"q": "حوّل الجملة إلى سؤال «نعم/لا»: He visited the laboratory yesterday.", "q_en": "Make a Yes/No question: He visited the laboratory yesterday.", "options": ["Does he visit the laboratory yesterday?", "Did he visit the laboratory yesterday?", "Did he visited the laboratory yesterday?", "Is he visited the laboratory yesterday?"], "options_en": ["Does he visit the laboratory yesterday?", "Did he visit the laboratory yesterday?", "Did he visited the laboratory yesterday?", "Is he visited the laboratory yesterday?"], "answer": 1, "explain": "الجملة في الماضي، فنبدأ السؤال بـ Did ويرجع الفعل visited إلى أصله visit.", "explain_en": "The sentence is in the past, so the question starts with Did and visited goes back to its base form: visit."},
            {"q": "الجواب القصير الصحيح عن السؤال Did you study yesterday? (نعم) هو:", "q_en": "The correct short answer to \"Did you study yesterday?\" (yes) is:", "options": ["Yes, I am.", "Yes, I do.", "Yes, I will.", "Yes, I did."], "options_en": ["Yes, I am.", "Yes, I do.", "Yes, I will.", "Yes, I did."], "answer": 3, "explain": "الجواب القصير يستعمل الفعل المساعد الذي بدأ به السؤال: Did في السؤال و did في الجواب.", "explain_en": "A short answer uses the helping verb that starts the question: Did in the question, did in the answer."},
            {"q": "أداة الاستفهام التي تسأل عن السبب هي:", "q_en": "The question word that asks about a reason is:", "options": ["Why", "When", "Who", "How"], "options_en": ["Why", "When", "Who", "How"], "answer": 0, "explain": "Why تسأل عن السبب، و When عن الوقت، و Who عن الشخص، و How عن الطريقة.", "explain_en": "Why asks about a reason, When about time, Who about a person, and How about a method."},
            {"q": "في المحادثة، متى سيُنهي عمر مهمة البرمجة؟", "q_en": "In the conversation, when is Omar going to finish the programming task?", "options": ["أمس", "الليلة", "غداً", "الأسبوع القادم"], "options_en": ["Yesterday", "Tonight", "Tomorrow", "Next week"], "answer": 1, "explain": "لم يُنهِها عمر أمس، وقال إنه سيُنهيها الليلة: I am going to finish it tonight.", "explain_en": "Omar did not finish it yesterday. He said: \"I am going to finish it tonight.\""},
            {"q": "أيّ زوج من الكلمات الآتية ليس مترادفاً؟", "q_en": "Which pair of words are NOT synonyms?", "options": ["Repair / Fix", "Choose / Select", "Start / Terminate", "Information / Data"], "options_en": ["Repair / Fix", "Choose / Select", "Start / Terminate", "Information / Data"], "answer": 2, "explain": "Start تعني يبدأ ومرادفها Begin أو launch، أما Terminate فمرادفها End أي يُنهي.", "explain_en": "Start matches begin or launch, while terminate matches end."}
        ]
    }];
    const noQuery = u => String(u || '').split('?')[0];
    function lectureFiles(l) {
        const url = TRANSLATED[l.id], vids = VIDEOS[l.id] || [];
        const files = (l.files || []).map(f => {
            const u = noQuery(f && f.url), to = u.includes('/storage/v1/object/public/') && MOVED[u.split('/').pop()];
            return to ? { ...f, url: to } : f;
        }).filter(f => {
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
        out.lectures = out.lectures.filter(l => !GONE.has(String(l.id)));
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
        async password(password) { const c = await client(); return check(await c.auth.updateUser({ password })); },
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

    window.AppData = { load, full, people, admin, configured, gone: GONE };
})();
