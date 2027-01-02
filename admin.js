/* admin.js — لوحة المشرف (تُحمَّل فقط عند فتح #/admin)
 *
 * الطلاب يتصفحون بدون حساب. المشرف يدخل بالبريد وكلمة المرور (حساب في Supabase Auth
 * مسجَّل في جدول admins)، ثم يضيف ويعدّل كل المحتوى ويرفع الملفات.
 */
(function () {
    const { esc, toast } = window.App;
    const I = (n, size) => window.Icons.svg(n, size);
    const A = window.AppData.admin;
    let $root, DB, reload, tab = 'lectures', want = null;

    // ===== صيغة كتابة الاختبار =====
    // س: السؤال بالعربي          Q: السؤال بالإنجليزي (اختياري)
    // - خيار | Option             (ما بعد | هو الترجمة الإنجليزية، اختياري)
    // * الخيار الصحيح | Correct
    // > الشرح | Explanation
    // وسطر فارغ بين كل سؤال والذي بعده
    const QUIZ_HELP = `س: ما وحدة قياس التيار؟
Q: What is the unit of current?
- الفولت | Volt
* الأمبير | Ampere
- الأوم | Ohm
> التيار يقاس بالأمبير (A) | Current is measured in amperes (A)`;

    function parseQuiz(text) {
        const out = [], errs = [];
        String(text || '').trim().split(/\n\s*\n/).forEach((block, bi) => {
            const q = { q: '', options: [], answer: -1 };
            const en = { q: '', options: [], explain: '' };
            let explain = '';
            block.split('\n').map(s => s.trim()).filter(Boolean).forEach(line => {
                const split = s => { const i = s.indexOf(' | '); return i < 0 ? [s.trim(), ''] : [s.slice(0, i).trim(), s.slice(i + 3).trim()]; };
                let m;
                if ((m = line.match(/^(س|سؤال)\s*[:：]\s*(.+)$/))) q.q = m[2];
                else if ((m = line.match(/^Q\s*[:：]\s*(.+)$/i))) en.q = m[1];
                else if ((m = line.match(/^([-*])\s*(.+)$/))) {
                    const [ar, e] = split(m[2]);
                    if (m[1] === '*') q.answer = q.options.length;
                    q.options.push(ar); en.options.push(e);
                } else if ((m = line.match(/^>\s*(.+)$/))) { const [ar, e] = split(m[1]); explain = ar; en.explain = e; }
                else if (!q.q) q.q = line;
            });
            if (!q.q && !q.options.length) return;
            if (!q.q) errs.push(`السؤال ${bi + 1}: لا يوجد نص للسؤال`);
            if (q.options.length < 2) errs.push(`السؤال ${bi + 1}: يحتاج خيارين على الأقل`);
            if (q.answer < 0) errs.push(`السؤال ${bi + 1}: ضع * قبل الخيار الصحيح`);
            if (explain) q.explain = explain;
            if (en.q) q.q_en = en.q;
            if (en.options.some(Boolean)) q.options_en = en.options.map((o, i) => o || q.options[i]);
            if (en.explain) q.explain_en = en.explain;
            out.push(q);
        });
        return { quiz: out, errs };
    }
    function quizToText(quiz) {
        return (quiz || []).map(q => {
            const L = [`س: ${q.q}`];
            if (q.q_en) L.push(`Q: ${q.q_en}`);
            (q.options || []).forEach((o, i) => L.push(`${i === q.answer ? '*' : '-'} ${o}${q.options_en && q.options_en[i] && q.options_en[i] !== o ? ' | ' + q.options_en[i] : ''}`));
            if (q.explain || q.explain_en) L.push(`> ${q.explain || ''}${q.explain_en ? ' | ' + q.explain_en : ''}`);
            return L.join('\n');
        }).join('\n\n');
    }

    // ===== تعريف الأقسام =====
    const DAY_ORDER = [6, 0, 1, 2, 3, 4];
    const DAY_NAMES = { 6: 'السبت', 0: 'الأحد', 1: 'الاثنين', 2: 'الثلاثاء', 3: 'الأربعاء', 4: 'الخميس', 5: 'الجمعة' };
    const FLOOR_AR = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس'];
    const subjectOpts = (empty) => (empty ? [['', empty]] : []).concat(DB.subjects.map(s => [s.id, s.name]));
    const SECTIONS = {
        lectures: {
            label: 'المحاضرات', table: 'lectures', icon: 'file',
            list: () => [...DB.lectures].sort((a, b) => String(a.subject_id).localeCompare(String(b.subject_id)) || (a.num || 0) - (b.num || 0)),
            line: l => [`${l.num != null ? l.num + '. ' : ''}${l.title}`, `${(DB.subjects.find(s => s.id === l.subject_id) || {}).name || ''}${l.kind ? ' · ' + l.kind : ''} · ${l.files.length} ملف · ${l.quiz.length} سؤال`],
            fields: () => [
                { k: 'subject_id', t: 'select', label: 'المادة', req: true, opts: subjectOpts() },
                { k: 'num', t: 'number', label: 'رقم المحاضرة' },
                // حقل النوع يطلع بس بعد تشغيل supabase/lecture_kind.sql (عمود kind موجود)
                ...(DB.lectures.some(l => 'kind' in l) ? [{ k: 'kind', t: 'select', label: 'النوع', opts: [['نظري', 'نظري'], ['عملي', 'عملي']] }] : []),
                { k: 'title', label: 'العنوان', req: true },
                { k: 'title_en', label: 'العنوان بالإنجليزي', ltr: true },
                { k: 'summary', t: 'textarea', label: 'نبذة قصيرة (اختياري)' },
                { k: 'files', t: 'files', label: 'الملفات' },
                { k: 'quiz', t: 'quiz', label: 'أسئلة الاختبار' }
            ]
        },
        subjects: {
            label: 'المواد', table: 'subjects', icon: 'book',
            list: () => DB.subjects,
            line: s => [s.name, `${s.name_en || ''}${s.teacher ? ' · ' + s.teacher : ''}`],
            fields: () => [
                { k: 'name', label: 'اسم المادة', req: true },
                { k: 'name_en', label: 'الاسم بالإنجليزي', ltr: true },
                { k: 'teacher', label: 'التدريسي (اختياري)' },
                { k: 'icon', t: 'icon', label: 'أيقونة المادة' },
                { k: 'sort', t: 'number', label: 'الترتيب' }
            ]
        },
        announcements: {
            label: 'الإعلانات', table: 'announcements', icon: 'mega',
            list: () => DB.announcements,
            line: a => [`${a.pinned ? '[مثبّت] ' : ''}${a.title}`, a.body],
            fields: () => [
                { k: 'title', label: 'العنوان', req: true },
                { k: 'body', t: 'textarea', label: 'النص (**كلمة** تصبح غامقة)', req: true },
                { k: 'pinned', t: 'check', label: 'تثبيت في الأعلى' }
            ]
        },
        exams: {
            label: 'الامتحانات', table: 'exams', icon: 'trophy',
            list: () => DB.exams || [],
            line: x => [`${(DB.subjects.find(s => s.id === x.subject_id) || {}).name || 'مادة محذوفة'}${x.kind ? ' · ' + x.kind : ''}`, examLine(x), [x.subject_id, x.kind || '', x.group_id || '', x.date].join('|') in (DB.examSent || {}) ? 'انرسل التذكير' : ''],
            fields: () => [
                { k: 'subject_id', t: 'select', label: 'المادة', req: true, opts: subjectOpts() },
                { k: 'type', t: 'select', label: 'الامتحان', opts: EXAM_TYPES.map(t => [t, t]) },
                { k: 'kind', t: 'select', label: 'النوع', opts: [['', '—'], ['نظري', 'نظري'], ['عملي', 'عملي']] },
                { k: 'date', t: 'date', label: 'التاريخ', req: true },
                { k: 'time', t: 'time', label: 'من الساعة (اتركها إذا بعدها ما معروفة)' },
                { k: 'end', t: 'time', label: 'إلى الساعة (اختياري)' },
                { k: 'hall_id', t: 'select', label: 'القاعة', opts: [['', '— غير محددة —']].concat(DB.halls.map(h => [h.id, h.name])) },
                { k: 'group_id', t: 'select', label: 'الكروب', opts: [['', 'كل الدفعة']].concat(DB.groups.map(g => [g.id, g.name])) },
                { k: 'note', label: 'المطلوب بالامتحان (مثل: المحاضرات 1 إلى 5)' }
            ],
            tools: () => `<button class="btn sm ghost" id="xmPaste">${I('clip')} لصق جدول كامل</button>${(DB.exams || []).length ? `<button class="btn sm ghost" id="xmAnn">${I('mega')} انشر إعلان بالمواعيد</button>` : ''}`,
            // 'late' = أرسله الاحتياط (GitHub) لأن القاعدة ما أرسلته
            note: () => (DB.examSent && !Object.values(DB.examSent).includes('late')
                ? `<div class="xm-bell on">${I('check')}<span>التذكير التلقائي مفعّل: يوصل إشعار للطلاب الساعة 12 الظهر قبل كل امتحان بيوم. امتحان الكروب الواحد يوصل تذكيره لكروبه بس، ووقته تقريبي بين الظهر والليل.</span></div>`
                : '<div class="note" style="margin:0 0 10px"><b>التذكير التلقائي بعده ما مفعّل.</b> شغّل ملف exam_reminders.sql مرة وحدة من صفحة SQL Editor بموقع Supabase، وبعدها يوصل إشعار للطلاب الساعة 12 الظهر قبل كل امتحان بيوم.</div>'),
            bind: session => {
                const p = $root.querySelector('#xmPaste'), a = $root.querySelector('#xmAnn');
                if (p) p.onclick = () => (DB.subjects.length ? pasteExams(session) : toast('أضف مادة أولًا'));
                if (a) a.onclick = () => { const x = examAnn(); if (!x) return toast('ما بيه امتحانات جاية'); form(SECTIONS.announcements, x, session); };
            }
        },
        groups: {
            label: 'الكروبات', table: 'groups', icon: 'users',
            tools: () => `<a class="btn sm ghost" href="#/groups/add">${I('users')} إضافة قائمة طلاب</a>`,
            list: () => [...DB.groups].sort((a, b) => (a.sort ?? 999) - (b.sort ?? 999)),
            line: g => [g.name, `${(g.keys || []).length} طالب`],
            fields: () => [
                { k: 'name', label: 'اسم الكروب (مثل: كروب A)', req: true },
                { k: 'names', t: 'names', label: 'الأسماء: كل سطر «الاسم | الرمز» — الطالب الجديد بدون رمز يتولدله رمز تلقائيًا. تُحفظ مشفرة' },
                { k: 'note', label: 'ملاحظة (اختياري)' },
                { k: 'sort', t: 'number', label: 'الترتيب' }
            ]
        },
        halls: {
            label: 'القاعات', table: 'halls', icon: 'pin',
            list: () => [...DB.halls].sort((a, b) => (a.sort ?? 999) - (b.sort ?? 999)),
            line: h => [h.name, [h.building, h.floor].filter(Boolean).join(' · ')],
            fields: () => [
                { k: 'name', label: 'اسم القاعة (مثل: قاعة 5 أو مختبر الحاسوب 2)', req: true },
                { k: 'building', t: 'select', label: 'البناية (تطلع القاعة بخريطة الجامعة)', opts: [['', '— غير محددة —'], ['بناية A', 'بناية A · العمادة'], ['بناية B', 'بناية B · مختبرات (خلف A)'], ['بناية C', 'بناية C · مختبرات'], ['بناية D', 'بناية D · قسم الهندسة']]
                    .concat(DB.halls.map(h => h.building).filter(v => v && !/^بناية [A-D]$/.test(v)).map(v => [v, v])) },
                { k: 'floor', t: 'select', label: 'الطابق', opts: [['', '— غير محدد —']].concat(FLOOR_AR.map(n => ['الطابق ' + n, 'الطابق ' + n]))
                    .concat(DB.halls.map(h => h.floor).filter(v => v && !/^الطابق (الأول|الثاني|الثالث|الرابع|الخامس)$/.test(v)).map(v => [v, v])) },
                { k: 'location', t: 'textarea', label: 'كيف أوصل؟ (وصف الطريق)' },
                { k: 'map_url', label: 'رابط Google Maps (اختياري)', ltr: true },
                { k: 'photo_url', t: 'image', label: 'صورة القاعة أو المدخل (اختياري)' },
                { k: 'sort', t: 'number', label: 'الترتيب' }
            ]
        },
        timetable: {
            label: 'الجدول', table: 'timetable', icon: 'cal',
            list: () => [...DB.timetable].sort((a, b) => DAY_ORDER.indexOf(+a.day) - DAY_ORDER.indexOf(+b.day) || String(a.start_time).localeCompare(String(b.start_time))),
            line: c => [`${DAY_NAMES[c.day] || ''} ${String(c.start_time || '').slice(0, 5)}–${String(c.end_time || '').slice(0, 5)} · ${(DB.subjects.find(s => s.id === c.subject_id) || {}).name || c.title || ''}`,
                `${(DB.halls.find(h => h.id === c.hall_id) || {}).name || 'بدون قاعة'} · ${(DB.groups.find(g => g.id === c.group_id) || {}).name || 'كل الدفعة'}${c.kind ? ' · ' + c.kind : ''}`],
            fields: () => [
                { k: 'day', t: 'select', label: 'اليوم', req: true, opts: DAY_ORDER.map(d => [d, DAY_NAMES[d]]) },
                { k: 'start_time', t: 'time', label: 'من الساعة', req: true },
                { k: 'end_time', t: 'time', label: 'إلى الساعة', req: true },
                { k: 'subject_id', t: 'select', label: 'المادة', req: true, opts: subjectOpts() },
                { k: 'hall_id', t: 'select', label: 'القاعة', opts: [['', '— غير محددة —']].concat(DB.halls.map(h => [h.id, h.name])) },
                { k: 'group_id', t: 'select', label: 'الكروب', opts: [['', 'كل الدفعة']].concat(DB.groups.map(g => [g.id, g.name])) },
                { k: 'kind', t: 'select', label: 'النوع', opts: [['نظري', 'نظري'], ['عملي', 'عملي'], ['مناقشة', 'مناقشة'], ['', '—']] },
                { k: 'teacher', label: 'التدريسي (اختياري)' },
                { k: 'note', label: 'ملاحظة (اختياري)' }
            ]
        }
    };

    // ===== الامتحانات =====
    const EXAM_TYPES = ['نصف السنة', 'شهري', 'نهائي', 'الدور الثاني', 'كوز'];
    const MONTH_AR = ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'];
    const localDate = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
    const dateAr = s => { const d = localDate(s); return `${DAY_NAMES[d.getDay()]} ${d.getDate()} ${MONTH_AR[d.getMonth()]}`; };
    const clockAr = t => { if (!t) return ''; const [h, m] = String(t).split(':').map(Number); return `${h % 12 || 12}:${String(m || 0).padStart(2, '0')} ${h < 12 ? 'ص' : 'م'}`; };
    const hallName = x => (DB.halls.find(h => h.id === x.hall_id) || {}).name || '';
    const groupName = x => (DB.groups.find(g => g.id === x.group_id) || {}).name || '';
    const examLine = x => [dateAr(x.date), clockAr(x.time), hallName(x), groupName(x), x.type, x.note].filter(Boolean).join(' · ');
    // إعلان جاهز بكل المواعيد الجاية: ينفتح بنموذج الإعلانات، والمشرف يراجعه وينشره بنفسه
    function examAnn() {
        const today = new Date(); today.setHours(0, 0, 0, 0);
        const xs = (DB.exams || []).filter(x => localDate(x.date) >= today);
        if (!xs.length) return null;
        const types = [...new Set(xs.map(x => x.type).filter(Boolean))];
        return { title: `مواعيد الامتحانات${types.length === 1 ? ` (${types[0]})` : ''}`, pinned: true,
            body: xs.map(x => `**${(DB.subjects.find(s => s.id === x.subject_id) || {}).name || ''}${x.kind ? ` (${x.kind})` : ''}**: ${[dateAr(x.date), x.time ? `الساعة ${clockAr(x.time)}` : '', hallName(x), groupName(x), x.note].filter(Boolean).join('، ')}`).join('\n') };
    }
    // لصق جدول كامل: كل سطر «المادة | التاريخ | الساعة | القاعة | المطلوب»
    const normAr = s => String(s || '').toLowerCase().replace(/[\u064b-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/[ىئ]/g, 'ي').replace(/ؤ/g, 'و').replace(/ء/g, '').replace(/\s+/g, ' ').trim();
    const digits = s => String(s || '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
    const pad2 = n => String(n).padStart(2, '0');
    function parseDay(s) {
        s = digits(s).trim();
        let y, m, d, r;
        if ((r = /(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})/.exec(s))) [, y, m, d] = r;
        else if ((r = /(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4}|\d{2})\b/.exec(s))) { [, d, m, y] = r; if (y.length === 2) y = '20' + y; }
        else if ((r = /(\d{1,2})[\/\-.](\d{1,2})/.exec(s))) [, d, m] = r;
        else {   // 12 كانون الثاني
            const i = MONTH_AR.findIndex(x => normAr(s).includes(normAr(x)));
            if (i < 0 || !(r = /\d{1,2}/.exec(s))) return '';
            d = r[0]; m = i + 1; y = (/\b(20\d{2})\b/.exec(s) || [])[1];
        }
        d = +d; m = +m;
        const now = new Date(); now.setHours(0, 0, 0, 0);
        if (!y) { y = now.getFullYear(); if (+new Date(y, m - 1, d) < +now - 45 * 864e5) y++; }   // بدون سنة: أقرب موعد جاي
        const t = new Date(+y, m - 1, d);
        return m >= 1 && m <= 12 && t.getDate() === d && t.getMonth() === m - 1 ? `${+y}-${pad2(m)}-${pad2(d)}` : '';
    }
    function parseClock(s) {   // «2:30» بدون ص أو م: من 1 إلى 7 تنحسب عصرًا، والباقي مثل ما هو
        s = digits(s).trim();
        const r = /(\d{1,2})(?::(\d{2}))?/.exec(s);
        if (!r) return '';
        let h = +r[1]; const m = +(r[2] || 0);
        const pm = /مساء|عصر|ظهر|pm|(?:^|[\s\d])م(?:$|\s)/i.test(s), am = /صباح|am|(?:^|[\s\d])ص(?:$|\s)/i.test(s);
        if (pm) { if (h < 12) h += 12; } else if (am) { if (h === 12) h = 0; } else if (h >= 1 && h <= 7) h += 12;
        return h < 24 && m < 60 ? `${pad2(h)}:${pad2(m)}` : '';
    }
    function parseExams(text, base) {
        const list = [], errs = [];
        String(text || '').split('\n').map(x => x.trim()).filter(Boolean).forEach((line, i) => {
            const p = line.split(/\s*[|\t،]\s*/).map(x => x.trim()), n = normAr(p[0]).replace(/^ال/, '');
            const kind = /عملي/.test(p[0]) ? 'عملي' : /نظري/.test(p[0]) ? 'نظري' : '', nm = n.replace(/\(?\s*(عملي|نظري)\s*\)?/, '').trim();
            const s = nm && (DB.subjects.find(x => normAr(x.name).replace(/^ال/, '') === nm) || DB.subjects.find(x => normAr(x.name).includes(nm) || nm.includes(normAr(x.name).replace(/^ال/, ''))));
            if (!s) { errs.push(`السطر ${i + 1}: ما عرفت المادة «${p[0]}»`); return; }
            const date = parseDay(p[1]);
            if (!date) { errs.push(`السطر ${i + 1}: التاريخ غير واضح «${p[1] || ''}»`); return; }
            const [a, b] = String(p[2] || '').split(/\s*(?:-|–|—|إلى|الى)\s*/), time = parseClock(a), end = b ? parseClock(b) : '';
            if (p[2] && !time) { errs.push(`السطر ${i + 1}: الساعة غير واضحة «${p[2]}»`); return; }
            const hq = normAr(p[3]), h = hq && DB.halls.find(x => normAr(x.name) === hq || normAr(x.name).includes(hq));
            const note = [p[3] && !h ? p[3] : '', p.slice(4).join('، ')].filter(Boolean).join('، ');
            list.push({ ...base, subject_id: s.id, kind, date, time, end: end > time ? end : '', hall_id: h ? h.id : '', note });
        });
        return { list, errs };
    }
    function pasteExams(session) {
        const bg = document.createElement('div'); bg.className = 'sheet-bg';
        bg.innerHTML = `<form class="sheet" novalidate><h3>لصق جدول الامتحانات</h3>
            <p class="faint" style="margin:0">كل امتحان بسطر: <b>المادة | التاريخ | الساعة | القاعة | المطلوب</b>. الثلاثة الأخيرة اختيارية.</p>
            <label class="f"><span>الامتحان</span><select class="inp" name="type">${EXAM_TYPES.map(t => `<option>${t}</option>`).join('')}</select></label>
            <label class="f"><span>الكروب</span><select class="inp" name="group_id"><option value="">كل الدفعة</option>${DB.groups.map(g => `<option value="${esc(g.id)}">${esc(g.name)}</option>`).join('')}</select></label>
            <label class="f"><span>الجدول</span><textarea class="inp" name="t" style="min-height:150px" placeholder="المبادئ الرقمية | 12/1 | 9:00 ص | D502 | المحاضرات 1 إلى 7\nرياضيات 1 | 14/1 | 9:00 ص"></textarea></label>
            <div id="xmPrev" style="margin-top:10px"></div>
            <div class="btns" style="margin-top:16px"><button class="btn" type="submit" style="flex:1" disabled>حفظ</button><button class="btn ghost" type="button" id="cancel">إلغاء</button></div></form>`;
        document.body.appendChild(bg);
        const f = bg.querySelector('form'), prev = bg.querySelector('#xmPrev'), btn = f.querySelector('[type=submit]'), close = () => bg.remove();
        let cur = [];
        const draw = () => {
            const { list, errs } = parseExams(f.t.value, { type: f.type.value, group_id: f.group_id.value });
            cur = list;
            prev.innerHTML = errs.map(e => `<div class="note" style="margin-top:6px">${esc(e)}</div>`).join('') +
                (list.length ? `<div class="stack" style="margin-top:8px">${list.map(x => `<div class="admin-item"><div class="body"><b>${esc((DB.subjects.find(s => s.id === x.subject_id) || {}).name)}${x.kind ? ' · ' + x.kind : ''}</b><div class="faint">${esc(examLine(x))}</div></div></div>`).join('')}</div>` : '');
            btn.disabled = !list.length || !!errs.length; btn.textContent = !list.length ? 'حفظ' : list.length === 1 ? 'حفظ امتحان واحد' : list.length === 2 ? 'حفظ امتحانين' : `حفظ ${list.length} ${list.length <= 10 ? 'امتحانات' : 'امتحان'}`;
        };
        f.oninput = draw; f.onchange = draw;
        bg.onclick = e => { if ((e.target === bg || e.target.id === 'cancel') && (!f.t.value.trim() || confirm(UNSAVED))) close(); };
        f.onsubmit = async e => {
            e.preventDefault(); if (!cur.length) return;
            btn.disabled = true;
            try { await A.save('exams', cur); close(); toast('تم الحفظ'); refresh(session); } catch (err) { toast(err.message); btn.disabled = false; }
        };
    }

    // ===== إضافة قائمة طلاب بلصقة وحدة (#/groups/add) =====
    // يقره اللصق من Excel أو Word أو واتساب أو أي نص، ويطلّع من كل سطر: الاسم، والكروب، والهاتف (للإرسال بس وما ينحفظ)، والرمز إذا مكتوب.
    // سطر «كروب A1» وحده يصير عنوان للي جوّاه، واللي بدون كروب ياخذ الكروب المختار بالصفحة (gid)
    const GW = '(?:ال)?(?:كروب|قروب|گروب|كروپ|جروب|مجموعة|مجموعه|شعبة|شعبه|group|grp|section)';
    const words = s => new Set(normAr(s).split(' '));
    const HEAD_W = words('ت تسلسل التسلسل رقم الرقم اسم الاسم اسماء الاسماء باسماء الاب الجد الام العائلة طالب الطالب الطالبة الطلاب الطلبة طلاب طلبة الاول الثلاثي الرباعي الكامل واللقب اللقب قائمة جدول كروب الكروب قروب مجموعة المجموعة شعبة الشعبة ممثل ممثلة الرمز رمز الشخصي الهاتف الموبايل التلفون رقمه الجنس ذكر انثى المرحلة الاولى مرحلة اولى الدراسة المسائية المسائي مسائي مسائية صباحي صباحية الصباحي الصباحية قسم القسم هندسة تقنيات الحاسوب الحاسبات كلية الكلية جامعة الجامعة الملاحظات ملاحظات الحالة البريد العدد عدد المجموع السنة الدراسية الحضور الغياب التوقيع و');
    const CELL_W = words('ذكر انثى مسائي مسائية المسائي المسائية صباحي صباحية الصباحي الصباحية مستضاف معيد المرحلة مرحلة الاولى اولى اول');
    const PRE_W = words('الاسم اسم اسمي اني انا الطالب الطالبة الثلاثي الرباعي الكامل'), POST_W = words('مسائي مسائية المسائي المسائية الصباحي الصباحية المرحلة الاولى');
    function parseStudents(text, groups, gid, names) {
        const NK = window.NameKey, rows = [], bad = [], skip = [], short = g => String(g.name || '').replace(new RegExp(GW, 'gi'), '').replace(/[^A-Za-z0-9\u0621-\u064a]/g, '').toUpperCase();
        const AR = { A: 'aأا', B: 'bب', C: 'cج', D: 'dد' }, one = s => s.replace(/[^A-Za-z0-9\u0621-\u064a]/g, '').toUpperCase().replace(/^[أا](?=\d)/, 'A').replace(/^ب(?=\d)/, 'B').replace(/^ج(?=\d)/, 'C').replace(/^د(?=\d)/, 'D');
        const gx = groups.map(g => {
            const m = /^([A-Z\u0621-\u064a]*)(\d*)$/.exec(short(g)); if (!m || !(m[1] || m[2])) return null;
            const a = [...m[1]].map(c => (AR[c] ? `[${c}${AR[c]}]` : c)).join(''), both = m[1] && m[2];
            // كروب اسمه حرف أو رقم واحد: ما ينقره إلا إذا كلمة «كروب» قبله، حتى ما يتشابه ويا ترقيم الأسماء
            return { g, s: short(g), n: m[2], re: new RegExp(`(^|[^A-Za-z0-9\\u0621-\\u064a])${both ? `(?:${GW}\\s*[:-]?\\s*)?${a}\\s*[-_]?\\s*0?${m[2]}` : `${GW}\\s*[:-]?\\s*${a || m[2]}`}(?![A-Za-z0-9\\u0621-\\u064a])`, 'i') };
        }).filter(Boolean);
        const takeGroup = s => {
            for (const x of gx) { const m = x.re.exec(s); if (m) return [x.g, s.slice(0, m.index) + m[1] + ' ' + s.slice(m.index + m[0].length)]; }
            const m = new RegExp(`(^|[^A-Za-z0-9\\u0621-\\u064a])${GW}\\s*[:-]?\\s*0?(\\d{1,2})(?!\\d)`, 'i').exec(s), hit = m ? gx.filter(x => x.n === m[2]) : [];   // «كروب 4» وبس A4 ينتهي بـ 4
            return hit.length === 1 ? [hit[0].g, s.slice(0, m.index) + m[1] + ' ' + s.slice(m.index + m[0].length)] : [null, s];
        };
        const cellGroup = c => { const o = one(c.replace(new RegExp(GW, 'gi'), '')), x = o && gx.find(y => y.s === o); return x ? x.g : null; };
        const takePhone = s => { const m = /(^|[^\d+])((?:\+|00)?(?:964[ -]*)?(?:\(0\) *)?0?7[3-9](?:[ -]*\d){8})(?!\d)/.exec(s); return m ? ['964' + m[2].replace(/\D/g, '').slice(-10), s.slice(0, m.index) + m[1] + ' ' + s.slice(m.index + m[0].length)] : ['', s]; };
        const isCode = c => /^[A-HJKMNP-Z2-9]{6}$/.test(c) && /[A-Z]/.test(c);
        const clean = s => {
            const w = s.replace(/[\u064b-\u0652\u0670\u0640]/g, '').replace(/[یۍې]/g, 'ي').replace(/ک/g, 'ك').replace(/[ہھە]/g, 'ه').replace(/[^\u0621-\u064a\u0671-\u06d3]+/g, ' ').trim().split(' ').filter(Boolean);
            while (w.length && ([...w[0]].length === 1 || (PRE_W.has(normAr(w[0])) && w.length > 2))) w.shift();
            while (w.length > 3 && POST_W.has(normAr(w[w.length - 1]))) w.pop();
            return w.join(' ');
        };
        const len = n => NK.tokens(n).length, allIn = (n, set) => n.split(' ').every(w => set.has(normAr(w)));
        let head = null, cols = null;
        digits(String(text || '').normalize('NFKC').replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff"]/g, '')).split(/\r?\n/).forEach((src, i) => {
            const line = i + 1, raw = src.trim(); if (!raw) return;
            // رسائل واتساب المنسوخة: [التاريخ، الوقت] المرسل: النص. رقم المرسل ينفع إذا كل طالب كتب اسمه بنفسه
            let s = src, phone = ''; const wa = /^\s*(?:\[[^\]]*\d[^\]]*\]\s*|\d{1,4}[/.-]\d{1,2}[/.-]\d{1,4},?\s+\d{1,2}:\d{2}[^-]{0,12}-\s+)([^:]{1,60}):\s*/.exec(s);
            if (wa) { s = s.slice(wa[0].length); [phone] = takePhone(wa[1]); }
            const tab = s.includes('\t'), hs = tab ? s.split('\t').map(c => clean(c) || c.trim()) : [];
            if (tab && hs.filter(Boolean).length > 1 && hs.filter(c => /[\u0621-\u064a]/.test(c)).every(c => allIn(c, HEAD_W) || /هاتف|موبايل|تلفون|رمز/.test(c)) && hs.some(c => /اسم|كروب|مجموع|شعب/.test(c))) {
                cols = { n: [], g: -1, c: -1 };   // عناوين أعمدة Excel
                hs.forEach((c, k) => { if (/كروب|قروب|مجموع|شعب/.test(c)) cols.g = k; else if (/رمز/.test(c)) cols.c = k; else if (/اسم|لقب/.test(c) && !/قسم|كلي|الأم|الام/.test(c)) cols.n.push(k); });
                skip.push(raw); return;
            }
            let g = null, code = '', note = '', p2; const cell = tab ? s.split('\t') : null;
            if (cols && cell && cols.g >= 0 && cell[cols.g]) { g = cellGroup(cell[cols.g]) || takeGroup(cell[cols.g])[0]; if (g) cell[cols.g] = ''; }
            if (cell && !g) for (let k = 0; k < cell.length && !g; k++) { g = cellGroup(cell[k]); if (g) cell[k] = ''; }
            [p2, s] = takePhone(cell ? cell.join('\t') : s); phone = p2 || phone;
            // الرمز: خانة وحده (بعد | أو عمود)، أو كلمة إنكليزية من 6 بيها رقم
            s = s.split(/([\t|])/).map(c => { const u = c.trim().toUpperCase(); if (code || !/^[A-Z0-9]{6}$/.test(u) || !/[A-Z]/.test(u)) return c; if (isCode(u)) code = u; else if (/\d/.test(u)) note = 'رمزه القديم بيه حروف متشابهة، فيتولد رمز جديد'; else return c; return ''; }).join('');
            if (!code) s = s.replace(/(^|[\s(:-])([A-Za-z0-9]{6})(?=$|[\s),.])/, (m, a, c) => { const u = c.toUpperCase(); if (!isCode(u) || !/\d/.test(u)) return m; code = u; return a; });
            if (!g) [g, s] = takeGroup(s);
            const cs = s.split(tab ? '\t' : /[|/\\()[\]{}:–—•*_,،;؛]+|\s-+\s?|\s?-+\s|\d+[-.)]?/).map(clean), got = cs.filter(c => c && !allIn(c, CELL_W));
            let list = [];
            const byCol = tab && cols && cols.n.length ? cols.n.map(k => cs[k] || '').filter(Boolean).join(' ') : '';
            if (len(byCol) >= 3) list = [byCol];
            else if (got.length) { const full = got.filter(c => len(c) >= 3 && !allIn(c, HEAD_W)); list = full.length > 1 && !tab ? full : full.length ? [full.sort((a, b) => len(b) - len(a))[0]] : [got.join(' ')]; }
            list = list.filter(n => !allIn(n, HEAD_W));
            if (!list.length) {
                if (g) { head = g; return; }
                if ((raw.match(/[A-Za-z]{2,}/g) || []).length > 1 && !/https?:|www\./i.test(raw)) bad.push({ line, text: raw, why: 'الاسم لازم يكون بالعربي، مثل ما الطالب يكتبه لمن يدخل' }); else skip.push(raw);
                return;
            }
            for (const name of list) {
                const n = len(name), to = g || head || groups.find(x => String(x.id) === String(gid)) || null;
                if (n < 3) bad.push({ line, text: name, why: n < 2 ? 'اسم واحد بس. اكتب الاسم الثلاثي' : 'الاسم ثنائي. اكتب الثلاثي على الأقل' });
                else rows.push({ line, name, g: to, phone: list.length > 1 ? '' : phone, code: list.length > 1 ? '' : code, note: note || (n > 6 ? 'الاسم طويل، تأكد مو اسمين بسطر واحد' : '') });
            }
        });
        // المكرر بالقائمة، والمسجل من قبل، واللي اسمه الثلاثي مثل غيره (ممكن نفس الطالب مكتوب بشكلين)
        const key = n => NK.tokens(n).join(''), k3 = n => NK.tokens(n).slice(0, 3).join(''), have = new Map(), near = new Map();
        for (const x of groups) for (const [n] of (names || {})[x.id] || []) { have.set(key(n), x); near.set(k3(n), `${n} (${x.name})`); }
        const add = [], old = [], dup = [];
        for (const r of rows) {
            const k = key(r.name), t = k3(r.name);
            if (have.has(k)) { const x = have.get(k); (x.line ? dup : old).push({ ...r, was: x.line ? x.g : x, at: x.line }); continue; }
            if (near.has(t)) r.note = r.note || `يشبه: ${near.get(t)}`;
            have.set(k, r); near.set(t, r.name); add.push(r);
        }
        return { add, old, dup, bad, skip };
    }

    // الصفحة: اللصق فوق، والنتيجة تتحدث وأنت تكتب، وبعد الحفظ تطلع الرموز جاهزة للإرسال.
    // اللي انلصق يبقى بالذاكرة إذا طلع المشرف ورجع (ما ينحفظ على الجهاز لأنه أسماء وأرقام)
    // x من app.js: { list, names, save(g, [[الاسم، الرمز]], البصمات), fresh, loginMsg, copy, here }
    const paste = { text: '', gid: '', msg: '' };
    const cnt = (n, a) => (n === 1 ? a[0] : n === 2 ? a[1] : `${n} ${n <= 10 ? a[2] : a[3]}`), ST = ['طالب واحد', 'طالبين', 'طلاب', 'طالب'];
    async function students($el, x) {
        const { list } = x, opened = new Set();
        $el.innerHTML = `<div class="narrow" data-live>
            <div class="card">
                <p class="muted" style="margin:0 0 10px">انسخ القائمة من Excel أو Word أو واتساب والصقها هنا. الاسم الثلاثي أو الرباعي يكفي، وإذا مكتوب وياه الكروب أو رقم الهاتف نقراه وحدنا.</p>
                <textarea class="inp" id="blkT" dir="rtl" rows="9" spellcheck="false" aria-label="قائمة الطلاب" placeholder="كروب A1&#10;1- علي حسين كاظم جاسم&#10;2- فاطمة محمد جاسم 0770 123 4567&#10;كروب A2&#10;1- …"></textarea>
                <label class="f"><span>كروب الأسماء اللي ما مكتوب كروبها</span><select class="inp" id="blkG"><option value="">اختار الكروب</option>${list.map(g => `<option value="${esc(g.id)}">${esc(g.name)}</option>`).join('')}</select></label></div>
            <div id="blkIn"></div><div id="blkP"></div>
            <div class="blk-go"><button class="btn block" id="blkGo" disabled>إضافة</button></div></div>`;
        const q = s => $el.querySelector(s), $t = q('#blkT'), $g = q('#blkG'), $p = q('#blkP'), $go = q('#blkGo');
        $t.value = paste.text; $g.value = paste.gid;
        let r = null, ready = [], tm = 0;
        const draw = () => {
            r = parseStudents($t.value, list, $g.value, x.names); ready = r.add.filter(s => s.g);
            const none = r.add.length - ready.length, by = list.map(g => [g, ready.filter(s => s.g === g)]).filter(([, l]) => l.length), moved = r.old.filter(s => s.g && s.g !== s.was);
            const box = (n, t, c) => (n ? `<div${c ? ` class="${c}"` : ''}><b>${n}</b><span>${t}</span></div>` : '');
            $p.innerHTML = !r.add.length && !r.old.length && !r.bad.length ? ($t.value.trim() ? '<div class="card empty" style="margin-top:12px">ما لكينا أسماء بالنص</div>' : '') : `
                <div class="log-stats blk-st">${box(ready.length, 'جاهز للإضافة', 'ok')}${box(none, 'بدون كروب', 'warn')}${box(r.bad.length, 'يحتاج تعديل', 'warn')}${box(r.old.length, 'مسجل من قبل')}${box(r.dup.length, 'مكرر بالقائمة')}</div>
                ${none ? `<div class="note" style="margin-top:10px">${none === 1 ? 'اسم واحد' : `${none} ${none <= 10 ? 'أسماء' : 'اسم'}`} بدون كروب. اختار كروبهم من فوق، أو اكتب سطر مثل «${esc(list[0].name)}» قبلهم.</div>` : ''}
                ${r.bad.length ? `<div class="card blk-bad"><b>هاي ما تنضاف لحد ما تتعدل</b>${r.bad.slice(0, 30).map(b => `<button type="button" data-line="${b.line}"><span>${esc(b.text.slice(0, 60))}</span><small>السطر ${b.line} · ${esc(b.why)}</small></button>`).join('')}</div>` : ''}
                <div class="stack" style="margin-top:12px">${by.map(([g, l]) => `<details class="card group" data-g="${esc(g.id)}"${opened.has(String(g.id)) || (by.length === 1 && l.length <= 12) ? ' open' : ''}><summary><span class="gname">${esc(g.name)}</span><span class="faint">${cnt(l.length, ST)}</span>${CHEV}</summary>
                    <ol class="names">${l.map(s => `<li>${esc(s.name)}${s.phone ? ` <small class="faint ltr">0${esc(s.phone.slice(3))}</small>` : ''}${s.note ? `<small class="blk-n">${esc(s.note)}</small>` : ''}</li>`).join('')}</ol></details>`).join('')}</div>
                ${moved.length ? `<p class="faint blk-m">مسجلين من قبل بكروب ثاني، وما يتغير كروبهم من هنا: ${moved.slice(0, 8).map(s => `${esc(s.name)} (${esc(s.was.name)})`).join('، ')}${moved.length > 8 ? '…' : ''}</p>` : ''}
                ${r.skip.length ? `<p class="faint blk-m">أسطر تجاهلناها لأنها عناوين أو أرقام: ${r.skip.slice(0, 6).map(s => `«${esc(s.replace(/\s+/g, ' ').slice(0, 40))}»`).join(' ')}${r.skip.length > 6 ? ` و${r.skip.length - 6} غيرها` : ''}</p>` : ''}`;
            $go.disabled = !ready.length; $go.textContent = ready.length ? `إضافة ${cnt(ready.length, ST)}` : 'إضافة';
        };
        $t.oninput = () => { paste.text = $t.value; clearTimeout(tm); tm = setTimeout(draw, 150); };
        $g.onchange = () => { paste.gid = $g.value; draw(); };
        $p.addEventListener('toggle', e => { const d = e.target.closest('details[data-g]'); if (d) opened[d.open ? 'add' : 'delete'](d.dataset.g); }, true);
        $p.onclick = e => {   // الضغط على السطر الغلط يوديك إله بالنص
            const b = e.target.closest('[data-line]'); if (!b) return;
            const ls = $t.value.split('\n'), i = b.dataset.line - 1, at = ls.slice(0, i).join('\n').length + (i ? 1 : 0);
            $t.focus(); $t.setSelectionRange(at, at + ls[i].length); $t.scrollTop = Math.max(0, i / ls.length * $t.scrollHeight - $t.clientHeight / 2); $t.scrollIntoView({ block: 'center' });
        };
        // الرسائل بالصفحة نفسها: التنبيه العائم يطلع فوق زر الإضافة ويختفي
        const say = (h, go) => { q('#blkIn').innerHTML = h && `<div class="note" style="margin-top:12px">${h}</div>`; if (go) q('#blkIn').scrollIntoView({ block: 'center' }); };
        const signIn = go => say('حتى ينحفظون لازم تدخل بحسابك من <a href="#/admin">لوحة المشرف</a> أول، وترجع هنا. القائمة اللي لصقتها تبقى.', go);
        $go.onclick = async () => {
            clearTimeout(tm); draw(); if (!ready.length) return;
            const all = ready, NK = window.NameKey, done = []; let k = 0, err = null;
            $t.disabled = $g.disabled = $go.disabled = true; $go.textContent = 'جارٍ التأكد…';
            try { if (!await A.session()) { $t.disabled = $g.disabled = false; draw(); signIn(true); return; } } catch (e) { /* يبين السبب بالحفظ */ }
            say('');
            $go.classList.add('prog');
            const step = () => { k++; $go.style.setProperty('--p', Math.round(k / all.length * 100) + '%'); $go.textContent = `جارٍ إنشاء الرموز… ${k} من ${all.length}`; };
            const chats = [];
            for (const g of list) {   // كل كروب ينحفظ وحده: إذا انقطع النت بالنص، اللي انحفظ يبقى والباقي ينعاد
                const l = all.filter(s => s.g === g); if (!l.length) continue;
                try {
                    const made = [];
                    for (let i = 0; i < l.length; i += 6) made.push(...await Promise.all(l.slice(i, i + 6).map(async s => { const c = s.code || NK.genCode(), ks = await NK.keys(s.name, c); step(); return { ...s, c, ks }; })));
                    const { chat } = await x.save(g, made.map(s => [s.name, s.c]), made.map(s => s.ks));
                    chats.push(chat); done.push(...made);
                } catch (e) { err = e; break; }
            }
            const why = (err || {}).message || '';
            if (!done.length) {
                if (OTHER.test(why)) { $go.textContent = 'جارٍ تحديث القائمة…'; paste.msg = CHANGED; x.fresh(); return; }
                $go.classList.remove('prog'); $t.disabled = $g.disabled = false; draw(); if (/سجّل دخول/.test(why)) signIn(true); else say(esc(why || 'ما انحفظت القائمة. جرّب مرة ثانية.'), true); return;
            }
            if (!err) { paste.text = ''; paste.gid = ''; }   // إذا بقى أحد، القائمة تبقى: واللي انحفظ يطلع «مسجل من قبل»
            if (x.here()) sent($el, x, done, all.length - done.length, err, chats);
        };
        A.session().then(s => { if (!s && x.here() && $t.isConnected) signIn(); }).catch(() => {});
        draw();
        if (paste.msg) { say(paste.msg, true); paste.msg = ''; }
    }
    const OTHER = /من جهاز ثاني/, CHANGED = 'قائمة الأسماء تغيّرت من جهاز ثاني، وحدّثناها هسه. راجع الأعداد واضغط إضافة مرة ثانية.';
    const CHEV = '<svg class="chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>';
    const WA = '<svg class="i" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 3L10 14M21 3l-7 18-4-7-7-4z"/></svg>';
    // بعد الحفظ: كل طالب ورمزه، يترسل بالواتساب على رقمه (إذا مكتوب) أو تختار المحادثة، وملف بكل الرموز
    function sent($el, x, done, left, err, chats) {
        const by = x.list.map(g => [g, done.filter(s => s.g === g)]).filter(([, l]) => l.length), at = new Map(done.map((s, i) => [s, i]));
        $el.innerHTML = `<div class="narrow" data-live>
            <div class="card blk-done"><h3>${I('check', 26)} انضاف ${cnt(done.length, ST)}</h3>
                <p class="muted">كل طالب إله رمز. أرسله إله على الخاص، ولا تنشر القائمة بالكروب: اللي يعرف الاسم والرمز يكدر يدخل بدال صاحبه.</p>
                ${left ? `<div class="note">${cnt(left, ST)} ما ${left === 1 ? 'انضاف' : 'انضافوا'}: ${esc((err || {}).message || '')}<br><button class="btn sm" id="blkMore" style="margin-top:8px">كمّل الباقي</button></div>` : ''}
                <div class="btns" style="margin-top:12px"><button class="btn ghost" id="blkCsv">${I('download')} ملف الرموز (Excel)</button><a class="btn ghost" href="#/groups">كل الأسماء</a></div>
                <p class="faint" id="blkChat" style="margin:10px 0 0">جارٍ تجهيز المحادثة إلهم… خلي الصفحة مفتوحة شوية.</p></div>
            <div class="stack" style="margin-top:12px">${by.map(([g, l]) => `<details class="card group" open><summary><span class="gname">${esc(g.name)}</span><span class="faint">${cnt(l.length, ST)}</span>${CHEV}</summary>
                <div class="blk-list">${l.map(s => `<div class="blk-row"><span>${esc(s.name)}</span><button type="button" class="code" data-i="${at.get(s)}" title="نسخ رسالة الدخول">${esc(s.c)}</button>
                    <a class="blk-wa" data-w="${at.get(s)}" href="https://wa.me/${s.phone || ''}?text=${encodeURIComponent(x.loginMsg(s.name, s.c))}" target="_blank" rel="noopener" aria-label="إرسال الرمز بالواتساب إلى ${esc(s.name)}">${WA}</a></div>`).join('')}</div></details>`).join('')}</div></div>`;
        window.scrollTo(0, 0);
        const mark = b => b.closest('.blk-row').classList.add('ok');   // حتى يعرف وين وصل
        $el.querySelector('.stack').onclick = e => {
            const c = e.target.closest('.code'), w = e.target.closest('.blk-wa');
            if (c) { const s = done[c.dataset.i]; x.copy(s.name, s.c); mark(c); } else if (w) mark(w);
        };
        $el.querySelector('#blkCsv').onclick = () => {
            const cell = v => `"${String(v || '').replace(/"/g, '""')}"`, a = document.createElement('a');
            const csv = [['الاسم', 'الكروب', 'الرمز', 'الهاتف'], ...done.map(s => [s.name, s.g.name, s.c, s.phone ? s.phone.replace(/^964(\d{3})(\d{3})(\d{4})$/, '0$1 $2 $3') : ''])].map(l => l.map(cell).join(',')).join('\r\n');
            a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })); a.download = 'رموز الطلاب.csv';
            document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        };
        const more = $el.querySelector('#blkMore'); if (more) more.onclick = () => { if (!OTHER.test((err || {}).message)) return students($el, x); more.disabled = true; paste.msg = CHANGED; x.fresh(); };
        Promise.allSettled(chats).then(rs => {
            const p = $el.querySelector('#blkChat'); if (!p) return;
            p.textContent = rs.every(z => z.status === 'fulfilled') ? 'المحادثة جاهزة إلهم.' : 'المحادثة بعدها ما جاهزة إلهم. من صفحة الأسماء اضغط «تجهيز المحادثة لكل الطلاب».';
        });
    }

    // تصغير الصور قبل الرفع (أقصى ضلع 1600px، JPEG) حتى تفتح بسرعة على الموبايل
    async function shrinkImage(file, max = 1600) {
        if (!/^image\/(jpeg|png|webp)/.test(file.type) || file.size < 300 * 1024) return file;
        try {
            const bmp = await createImageBitmap(file);
            const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
            const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
            c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
            const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.82));
            if (!blob || blob.size >= file.size) return file;
            return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
        } catch (e) { return file; }
    }

    // ===== رابط مباشر من صفحات التطبيق =====
    // #/admin/halls ← قسم القاعات، #/admin/halls/new/B/4 ← قاعة جديدة بالبناية B الطابق الرابع، #/admin/halls/edit/<id> ← تعديل قاعة.
    // إذا المشرف مو داخل، يطلع الدخول أول وبعده ينفتح النموذج.
    function deepLink([t, act, a, b] = []) {
        if (!SECTIONS[t]) return null;
        if (act === 'edit' && a) { try { a = decodeURIComponent(a); } catch (e) { /* يبقى مثل ما هو */ } return { tab: t, edit: a }; }
        if (act !== 'new') return { tab: t };
        const add = {};
        if (t === 'halls') {
            if (/^[A-D]$/i.test(a || '')) add.building = 'بناية ' + a.toUpperCase();
            if (FLOOR_AR[+b - 1]) add.floor = 'الطابق ' + FLOOR_AR[+b - 1];
        }
        return { tab: t, add };
    }

    // ===== الواجهة =====
    // link: أجزاء الرابط بعد #/admin (من app.js). بدونه (إعادة الرسم من داخل اللوحة) يبقى الطلب السابق
    // اللوحة تنتظر الشبكة: إذا المشرف راح لصفحة ثانية بهالوقت، لا نرسم فوقها ولا نرجّعه
    const here = () => { const on = /^#\/?admin(\/|$)/.test(location.hash); if (!on) want = null; return on; };
    async function render($el, db, reloadFn, link) {
        if (!here()) return;
        $root = $el; DB = db; reload = reloadFn;
        if (link) want = deepLink(link);
        if (!A.configured()) return notConfigured();
        $root.innerHTML = '<div class="empty">جارٍ التحقق…</div>';
        let session;
        try { session = await A.session(); } catch (e) { return here() && fail(e); }
        if (!here()) return;
        if (!session) return login();
        let ok = false;
        try { ok = await A.isAdmin(); } catch (e) { return here() && fail(e); }
        if (!here()) return;
        if (!ok) {
            $root.innerHTML = `<div class="card"><h3 style="margin-top:0">هذا الحساب ليس مشرفًا</h3>
                <p class="muted">أضف الحساب إلى جدول المشرفين من Supabase ← SQL Editor:</p>
                <pre class="ltr inp" style="white-space:pre-wrap">insert into admins (user_id) values ('${esc(session.user.id)}');</pre>
                <button class="btn ghost" id="out">تسجيل الخروج</button></div>`;
            $root.querySelector('#out').onclick = async () => { await A.signOut(); render($root, DB, reload); };
            return;
        }
        // رئيس القسم أو الأستاذ: حسابه يدخّله للتطبيق كله. أول مرة تنفتح الرئيسية، واللوحة من الأيقونة اللي فوق
        if (window.App.staffIn(session) && !want) { location.hash = '#/'; return; }
        panel(session);
    }
    function fail(e) { $root.innerHTML = `<div class="card"><h3 style="margin-top:0">حدث خطأ</h3><p class="muted">${esc(e.message)}</p></div>`; }

    function notConfigured() {
        $root.innerHTML = `<div class="card">
            <h3 style="margin-top:0">لوحة المشرف تحتاج ربط Supabase</h3>
            <p class="muted">الآن يعرض التطبيق المحتوى التجريبي من <span dir="ltr">data/seed.json</span>. لتضيف المحاضرات من هنا وترفع الملفات:</p>
            <ol class="muted" style="padding-inline-start:20px">
                <li>أنشئ مشروعًا مجانيًا في <span dir="ltr">supabase.com</span>.</li>
                <li>من <b>SQL Editor</b> شغّل الملف <span dir="ltr">supabase/schema.sql</span>.</li>
                <li>من <b>Authentication ← Users</b> أنشئ حسابك (بريد وكلمة مرور)، ثم أضفه لجدول <span dir="ltr">admins</span>.</li>
                <li>ضع رابط المشروع والمفتاح العام في <span dir="ltr">config.js</span>.</li>
            </ol>
            <p class="faint">التفاصيل خطوة بخطوة في ملف README.</p></div>
            <a class="btn block" href="#/groups" style="margin-top:12px">${I('users')} الكروبات والأسماء (بكلمة المرور)</a>`;
    }

    function login() {
        $root.innerHTML = `<form class="card" id="f">
            <h3 style="margin-top:0">دخول المشرف</h3>
            <p class="faint">للمشرفين فقط. الطلاب يدخلون باسمهم ورمزهم من الصفحة الرئيسية.</p>
            <label class="f"><span>البريد الإلكتروني</span><input class="inp ltr" name="email" type="email" required autocomplete="username"></label>
            <label class="f"><span>كلمة المرور</span><input class="inp ltr" name="password" type="password" required autocomplete="current-password"></label>
            <button class="btn block" style="margin-top:16px">دخول</button></form>`;
        $root.querySelector('#f').onsubmit = async e => {
            e.preventDefault();
            const f = e.target, btn = f.querySelector('button');
            btn.disabled = true;
            try { await A.signIn(f.email.value.trim(), f.password.value); render($root, DB, reload); }   // الطلب المفتوح (want) يكمل بعد الدخول
            catch (err) { toast(/invalid/i.test(err.message) ? 'البريد أو كلمة المرور غير صحيحة' : err.message); btn.disabled = false; }
        };
    }

    function panel(session) {
        const go = want; want = null;
        const who = session.user.user_metadata || {};
        if (go) { tab = go.tab; if (location.hash !== '#/admin') history.replaceState(null, '', '#/admin'); }
        const sec = SECTIONS[tab];
        const items = sec.list();
        $root.innerHTML = `
            <div class="card" style="display:flex;align-items:center;gap:10px">
                <div style="flex:1;min-width:0"><b>${esc(who.name ? [who.title, who.name].filter(Boolean).join(' ') : 'المشرف')}</b><div class="faint ltr" style="text-align:right">${esc(session.user.email)}</div></div>
                <button class="btn sm ghost" id="out">خروج</button></div>
            <a class="btn ghost block" href="#/groups" style="margin-bottom:6px">${I('users')} عرض الكروبات والأسماء</a>
            <div class="chips">${Object.entries(SECTIONS).map(([k, s]) => `<button data-k="${k}" class="${k === tab ? 'on' : ''}">${I(s.icon)} ${s.label}</button>`).join('')}</div>
            <div class="section-title"><h3>${I(sec.icon)} ${sec.label} (${items.length})</h3><button class="btn sm" id="add">+ إضافة</button></div>
            ${sec.tools ? `<div class="btns" style="margin:0 0 10px">${sec.tools()}</div>` : ''}
            ${sec.note ? sec.note() : ''}
            ${items.length ? `<div class="stack">${items.map(it => {
                const [a, b, c] = sec.line(it);
                return `<div class="admin-item"><div class="body"><div style="font-weight:600">${esc(a)}${c ? ` <span class="badge">${esc(c)}</span>` : ''}</div><div class="faint" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(b)}</div></div>
                <button class="btn sm ghost" data-edit="${esc(it.id)}">تعديل</button></div>`;
            }).join('')}</div>` : `<div class="card empty">لا يوجد شيء بعد${tab === 'subjects' ? '. ابدأ بإضافة مادة.' : ''}</div>`}
            ${DB.fromSeed ? `<div class="note" style="margin-top:14px"><b>قاعدة البيانات فارغة:</b> اللي تشوفه هسه من الملف التجريبي. انقله (المواد، المحاضرات، الكروبات، القاعات، الجدول) إلى قاعدة البيانات بضغطة واحدة قبل ما تعدل أي شي.
                <div style="margin-top:8px"><button class="btn sm" id="seed">استيراد المحتوى الأولي</button></div></div>` : ''}`;
        $root.querySelector('#out').onclick = async () => { await A.signOut(); toast('تم تسجيل الخروج'); if (window.App.staffOut()) location.hash = '#/'; else render($root, DB, reload); };
        $root.querySelectorAll('.chips button').forEach(b => b.onclick = () => { tab = b.dataset.k; panel(session); });
        const add = preset => {
            if (['lectures', 'timetable', 'exams'].includes(tab) && !DB.subjects.length) return toast('أضف مادة أولًا');
            form(sec, preset || {}, session);
        };
        const act = $root.querySelector('.chips .on'); if (act) act.scrollIntoView({ block: 'nearest', inline: 'center' });
        $root.querySelector('#add').onclick = () => add();
        if (sec.bind) sec.bind(session);
        $root.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => form(sec, items.find(x => String(x.id) === b.dataset.edit), session));
        const seed = $root.querySelector('#seed');
        if (seed) seed.onclick = async () => {
            seed.disabled = true; seed.textContent = 'جارٍ الاستيراد…';
            try { await A.importSeed(); await refresh(session); toast('تم استيراد المحتوى'); }
            catch (e) { toast(e.message); seed.disabled = false; seed.textContent = 'استيراد المحتوى الأولي'; }
        };
        if (go && go.add) add(go.add);
        if (go && go.edit) {
            const it = items.find(x => String(x.id) === go.edit);
            if (it) form(sec, it, session); else toast('ما لكيت هذا العنصر، يمكن انحذف');
        }
    }

    async function refresh(session) {
        A.refresh();
        await reload();
        DB = window.App.db;
        if (!here()) return;
        location.hash = '#/admin';
        panel(session);
    }

    // ===== نموذج الإضافة والتعديل =====
    const UNSAVED = 'ما انحفظ اللي كتبته. تسد النموذج بدون حفظ؟';
    function form(sec, item, session) {
        const fields = sec.fields();
        const row = JSON.parse(JSON.stringify(item || {}));
        if (sec.table === 'lectures') { row.files = row.files || []; row.quiz = row.quiz || []; }
        if (sec.table === 'timetable' && row.kind == null) row.kind = 'نظري';
        if (sec.table === 'timetable' && row.day == null) row.day = 6;
        if (sec.table === 'halls' && !row.id && row.sort == null) row.sort = Math.max(0, ...DB.halls.map(h => +h.sort || 0)) + 1;   // القاعة الجديدة آخر القائمة
        const bg = document.createElement('div');
        bg.className = 'sheet-bg';
        const input = f => {
            const v = row[f.k] ?? '';
            const req = f.req ? 'required' : '';
            if (f.t === 'select') return `<select class="inp" name="${f.k}" ${req}>${f.opts.map(([val, t]) => `<option value="${esc(val)}" ${String(val) === String(v) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
            if (f.t === 'textarea') return `<textarea class="inp" name="${f.k}" ${req}>${esc(v)}</textarea>`;
            if (f.t === 'check') return '';
            if (f.t === 'icon') return `<div class="icon-pick">${window.Icons.SUBJECT.map(([n, t]) => `<label title="${t}"><input type="radio" name="${f.k}" value="${n}" ${(v || 'book') === n ? 'checked' : ''}><span>${I(n, 24)}<small>${t}</small></span></label>`).join('')}</div>`;
            if (f.t === 'names') return `<input class="inp ltr" name="names_pw" type="password" placeholder="كلمة مرور الأسماء" autocomplete="current-password">
                ${row.names_enc ? '<button type="button" class="btn sm ghost" id="showNames" style="margin-top:8px">عرض الأسماء الحالية</button>' : ''}
                <textarea class="inp" name="names" style="min-height:200px;margin-top:8px" placeholder="${row.names_enc ? 'اتركه فارغًا حتى تبقى الأسماء الحالية كما هي' : 'علي حسين كاظم\nفاطمة محمد جاسم | K7M2QX'}"></textarea>
                <div class="faint" style="margin-top:4px">الأسماء تُحفظ مشفرة بكلمة المرور. اللي تكتبه هنا يحل محل قائمة الكروب كلها. حتى تضيف طلاب فوق الموجودين: <a href="#/groups/add">إضافة قائمة طلاب</a>.</div>`;
            if (f.t === 'lines') return `<textarea class="inp" name="${f.k}" style="min-height:200px" placeholder="علي حسين كاظم\nفاطمة محمد جاسم">${esc((row[f.k] || []).join('\n'))}</textarea>
                <div class="faint" style="margin-top:4px">تكدر تنسخ الأسماء من ملف Excel أو Word وتلصقها مباشرة.</div>`;
            if (f.t === 'image') return `<input class="inp ltr" name="${f.k}" value="${esc(v)}" placeholder="https://…">
                <label class="btn sm ghost" style="margin-top:8px">${I('image')} رفع صورة<input type="file" data-img="${f.k}" hidden accept="image/*"></label>`;
            if (f.t === 'time') return `<input class="inp ltr" name="${f.k}" type="time" value="${esc(String(v).slice(0, 5))}" ${req}>`;
            if (f.t === 'files') return `<div id="files" class="stack"></div>
                <div class="btns" style="margin-top:8px"><label class="btn sm ghost">${I('clip')} رفع ملف<input type="file" id="up" multiple hidden accept=".pdf,.ppt,.pptx,.doc,.docx,.png,.jpg,.jpeg"></label>
                <button type="button" class="btn sm ghost" id="link">${I('link')} إضافة رابط</button></div>`;
            if (f.t === 'quiz') return `<textarea class="inp ltr" name="quiz" style="min-height:220px;direction:rtl;text-align:right" placeholder="${esc(QUIZ_HELP)}">${esc(quizToText(row.quiz))}</textarea>
                <details class="faint" style="margin-top:6px"><summary>طريقة الكتابة</summary><pre style="white-space:pre-wrap;font-family:inherit">${esc(QUIZ_HELP)}</pre>
                سطر فارغ بين كل سؤال والذي بعده. السؤال والترجمة الإنجليزية اختياريان بعد <span dir="ltr">Q:</span> وبعد <span dir="ltr">|</span>.</details>`;
            return `<input class="inp ${f.ltr ? 'ltr' : ''}" name="${f.k}" type="${f.t || 'text'}" value="${esc(v)}" ${req} ${f.t === 'number' ? 'step="any"' : ''}>`;
        };
        bg.innerHTML = `<form class="sheet" novalidate>
            <h3>${item && item.id ? 'تعديل' : 'إضافة'}: ${sec.label}</h3>
            ${fields.map(f => f.t === 'check'
                ? `<label class="check"><input type="checkbox" name="${f.k}" ${row[f.k] ? 'checked' : ''}> ${f.label}</label>`
                : `<label class="f"><span>${f.label}${f.req ? ' *' : ''}</span>${input(f)}</label>`).join('')}
            <div class="btns" style="margin-top:18px">
                <button class="btn" type="submit" style="flex:1">حفظ</button>
                <button class="btn ghost" type="button" id="cancel">إلغاء</button>
                ${item && item.id ? '<button class="btn danger" type="button" id="del">حذف</button>' : ''}
            </div></form>`;
        document.body.appendChild(bg);
        const $f = bg.querySelector('form');
        const close = () => bg.remove();
        // ضغطة بالغلط برّا النموذج ما تضيّع المكتوب
        let dirty = false; const leave = () => { if (!dirty || confirm(UNSAVED)) close(); };
        $f.addEventListener('input', () => { dirty = true; }); $f.addEventListener('change', () => { dirty = true; });
        bg.addEventListener('click', e => { if (e.target === bg) leave(); });
        bg.querySelector('#cancel').onclick = leave;

        // الملفات
        const $files = bg.querySelector('#files');
        function drawFiles() {
            if (!$files) return;
            $files.innerHTML = row.files.length ? row.files.map((f, i) => `<div class="admin-item">
                <div class="body"><input class="inp" data-label="${i}" value="${esc(f.label || '')}" placeholder="اسم الملف (مثل: المحاضرة مع الشرح)"><div class="faint ltr" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-top:4px">${esc(f.url)}</div></div>
                <button type="button" class="btn sm danger" data-rm="${i}" aria-label="حذف الملف">${I('x')}</button></div>`).join('') : '<div class="faint">لا توجد ملفات بعد</div>';
            $files.querySelectorAll('[data-label]').forEach(inp => inp.oninput = () => { row.files[+inp.dataset.label].label = inp.value; });
            $files.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { row.files.splice(+b.dataset.rm, 1); dirty = true; drawFiles(); });
        }
        drawFiles();
        const $up = bg.querySelector('#up');
        if ($up) $up.onchange = async () => {
            const files = [...$up.files]; $up.value = '';
            for (const file of files) {
                toast(`جارٍ رفع ${file.name}…`);
                try {
                    const url = await A.upload(file, row.subject_id || $f.subject_id.value || 'misc');
                    const ext = (file.name.split('.').pop() || '').toLowerCase();
                    row.files.push({ label: file.name.replace(/\.[^.]+$/, ''), url, type: ext });
                    drawFiles();
                } catch (e) { toast('فشل الرفع: ' + e.message); }
            }
        };
        const $link = bg.querySelector('#link');
        if ($link) $link.onclick = () => {
            const url = prompt('رابط الملف (مثل رابط Google Drive):');
            if (url) { dirty = true; row.files.push({ label: 'ملف', url: url.trim(), type: /\.pdf(\?|$)/i.test(url) ? 'pdf' : 'link' }); drawFiles(); }
        };

        bg.querySelectorAll('[data-img]').forEach(inp => inp.onchange = async () => {
            const file = inp.files[0]; inp.value = ''; if (!file) return;
            toast('جارٍ رفع الصورة…');
            try { $f.elements[inp.dataset.img].value = await A.upload(await shrinkImage(file), 'halls'); toast('تم رفع الصورة'); } catch (e) { toast('فشل الرفع: ' + e.message); }
        });

        const $show = bg.querySelector('#showNames');
        if ($show) $show.onclick = async () => {
            try { const key = await window.NameKey.unlock($f.names_pw.value, [row]); $f.names.value = (await window.NameKey.decryptNames(key, row.names_enc)).map(([n, c]) => c ? `${n} | ${c}` : n).join('\n'); }
            catch (e) { toast('كلمة المرور غير صحيحة'); }
        };

        const del = bg.querySelector('#del');
        if (del) del.onclick = async () => {
            if (!confirm('حذف نهائيًا؟' + (sec.table === 'subjects' ? ' ستُحذف كل محاضرات المادة وحصصها في الجدول أيضًا.' : ''))) return;
            try { await A.remove(sec.table, item.id); close(); toast('تم الحذف'); refresh(session); } catch (e) { toast(e.message); }
        };

        $f.onsubmit = async e => {
            e.preventDefault();
            const out = { id: row.id };
            for (const f of fields) {
                if (f.t === 'files') { out.files = row.files; continue; }
                if (f.t === 'names') {
                    // كل سطر: «الاسم | الرمز»، والرمز الناقص يتولد
                    const list = $f.names.value.split('\n').map(x => x.replace(/^\s*\d+[.)\-]?\s*/, '').trim()).filter(Boolean).map(x => {
                        const [n, c] = x.split('|'); const code = window.NameKey.normCode(c);
                        return [n.trim().replace(/\s+/g, ' '), code.length === 6 ? code : window.NameKey.genCode()];
                    });
                    if (!list.length) continue;   // الأسماء الحالية تبقى
                    if (!$f.names_pw.value) return toast('اكتب كلمة مرور الأسماء');
                    let key;
                    try { key = await window.NameKey.unlock($f.names_pw.value, DB.groups); } catch (e) { return toast('كلمة المرور غير صحيحة'); }
                    toast('جارٍ تجهيز الأسماء…');
                    out.keys = []; for (const [n, c] of list) out.keys.push(await window.NameKey.keys(n, c));
                    out.names_enc = await window.NameKey.encryptNames(key, list);
                    continue;
                }
                if (f.t === 'quiz') {
                    const { quiz, errs } = parseQuiz($f.quiz.value);
                    if (errs.length) return toast(errs[0]);
                    out.quiz = quiz; continue;
                }
                const el = $f.elements[f.k];
                let v = f.t === 'check' ? el.checked : f.t === 'icon' ? ($f.querySelector(`[name="${f.k}"]:checked`) || {}).value || 'book' : el.value.trim();
                if (f.t === 'lines') { out[f.k] = v.split('\n').map(x => x.replace(/^\s*\d+[.)\-]?\s*/, '').trim()).filter(Boolean); continue; }
                if (f.k === 'day') v = Number(v);
                if (f.req && v === '') return toast(`أكمل حقل: ${f.label}`);
                if (f.t === 'number') v = v === '' ? null : Number(v);
                out[f.k] = v;
            }
            if (sec.table === 'exams' && out.end && (!out.time || out.end <= out.time)) return toast('وقت النهاية لازم يكون بعد البداية');
            const btn = $f.querySelector('[type=submit]'); btn.disabled = true;
            try { await A.save(sec.table, out, item); close(); toast('تم الحفظ'); refresh(session); }
            catch (err) { toast(err.message); btn.disabled = false; }
        };
    }

    window.AdminPanel = { render, students, parseStudents, parseQuiz, quizToText, parseExams: (t, db) => { if (db) DB = db; return parseExams(t, { type: EXAM_TYPES[0] }); } };
})();
