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
        groups: {
            label: 'الكروبات', table: 'groups', icon: 'users',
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
    async function render($el, db, reloadFn, link) {
        $root = $el; DB = db; reload = reloadFn;
        if (link) want = deepLink(link);
        if (!A.configured()) return notConfigured();
        $root.innerHTML = '<div class="empty">جارٍ التحقق…</div>';
        let session;
        try { session = await A.session(); } catch (e) { return fail(e); }
        if (!session) return login();
        let ok = false;
        try { ok = await A.isAdmin(); } catch (e) { return fail(e); }
        if (!ok) {
            $root.innerHTML = `<div class="card"><h3 style="margin-top:0">هذا الحساب ليس مشرفًا</h3>
                <p class="muted">أضف الحساب إلى جدول المشرفين من Supabase ← SQL Editor:</p>
                <pre class="ltr inp" style="white-space:pre-wrap">insert into admins (user_id) values ('${esc(session.user.id)}');</pre>
                <button class="btn ghost" id="out">تسجيل الخروج</button></div>`;
            $root.querySelector('#out').onclick = async () => { await A.signOut(); render($root, DB, reload); };
            return;
        }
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
            <p class="faint">الطلاب لا يحتاجون حسابًا. هذه الصفحة لصاحب التطبيق فقط.</p>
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
        if (go) { tab = go.tab; if (location.hash !== '#/admin') history.replaceState(null, '', '#/admin'); }
        const sec = SECTIONS[tab];
        const items = sec.list();
        $root.innerHTML = `
            <div class="card" style="display:flex;align-items:center;gap:10px">
                <div style="flex:1;min-width:0"><b>المشرف</b><div class="faint ltr" style="text-align:right">${esc(session.user.email)}</div></div>
                <button class="btn sm ghost" id="out">خروج</button></div>
            <a class="btn ghost block" href="#/groups" style="margin-bottom:6px">${I('users')} عرض الكروبات والأسماء</a>
            <div class="chips">${Object.entries(SECTIONS).map(([k, s]) => `<button data-k="${k}" class="${k === tab ? 'on' : ''}">${I(s.icon)} ${s.label}</button>`).join('')}</div>
            <div class="section-title"><h3>${I(sec.icon)} ${sec.label} (${items.length})</h3><button class="btn sm" id="add">+ إضافة</button></div>
            ${items.length ? `<div class="stack">${items.map(it => {
                const [a, b] = sec.line(it);
                return `<div class="admin-item"><div class="body"><div style="font-weight:600">${esc(a)}</div><div class="faint" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(b)}</div></div>
                <button class="btn sm ghost" data-edit="${esc(it.id)}">تعديل</button></div>`;
            }).join('')}</div>` : `<div class="card empty">لا يوجد شيء بعد${tab === 'subjects' ? '. ابدأ بإضافة مادة.' : ''}</div>`}
            ${DB.fromSeed ? `<div class="note" style="margin-top:14px"><b>قاعدة البيانات فارغة:</b> اللي تشوفه هسه من الملف التجريبي. انقله (المواد، المحاضرات، الكروبات، القاعات، الجدول) إلى قاعدة البيانات بضغطة واحدة قبل ما تعدل أي شي.
                <div style="margin-top:8px"><button class="btn sm" id="seed">استيراد المحتوى الأولي</button></div></div>` : ''}`;
        $root.querySelector('#out').onclick = async () => { await A.signOut(); toast('تم تسجيل الخروج'); render($root, DB, reload); };
        $root.querySelectorAll('.chips button').forEach(b => b.onclick = () => { tab = b.dataset.k; panel(session); });
        const add = preset => {
            if ((tab === 'lectures' || tab === 'timetable') && !DB.subjects.length) return toast('أضف مادة أولًا');
            form(sec, preset || {}, session);
        };
        $root.querySelector('#add').onclick = () => add();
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
        location.hash = '#/admin';
        panel(session);
    }

    // ===== نموذج الإضافة والتعديل =====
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
                <div class="faint" style="margin-top:4px">الأسماء تُحفظ مشفرة بكلمة المرور، والطالب يدخل باسمه فقط. تكدر تلصق الأسماء من Excel.</div>`;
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
        bg.addEventListener('click', e => { if (e.target === bg) close(); });
        bg.querySelector('#cancel').onclick = close;

        // الملفات
        const $files = bg.querySelector('#files');
        function drawFiles() {
            if (!$files) return;
            $files.innerHTML = row.files.length ? row.files.map((f, i) => `<div class="admin-item">
                <div class="body"><input class="inp" data-label="${i}" value="${esc(f.label || '')}" placeholder="اسم الملف (مثل: المحاضرة مع الشرح)"><div class="faint ltr" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-top:4px">${esc(f.url)}</div></div>
                <button type="button" class="btn sm danger" data-rm="${i}" aria-label="حذف الملف">${I('x')}</button></div>`).join('') : '<div class="faint">لا توجد ملفات بعد</div>';
            $files.querySelectorAll('[data-label]').forEach(inp => inp.oninput = () => { row.files[+inp.dataset.label].label = inp.value; });
            $files.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { row.files.splice(+b.dataset.rm, 1); drawFiles(); });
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
            if (url) { row.files.push({ label: 'ملف', url: url.trim(), type: /\.pdf(\?|$)/i.test(url) ? 'pdf' : 'link' }); drawFiles(); }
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
            const btn = $f.querySelector('[type=submit]'); btn.disabled = true;
            try { await A.save(sec.table, out); close(); toast('تم الحفظ'); refresh(session); }
            catch (err) { toast(err.message); btn.disabled = false; }
        };
    }

    window.AdminPanel = { render, parseQuiz, quizToText };
})();
