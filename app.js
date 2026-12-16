/* app.js — صفحات التطبيق (تطبيق صفحة واحدة، التنقل بعلامة # في الرابط)
 *
 * #/                 الرئيسية: الإعلانات، أقرب المواعيد، المواد، آخر المحاضرات
 * #/subjects         كل المواد
 * #/s/<id>           محاضرات مادة
 * #/l/<id>           محاضرة: الملفات والاختبار
 * #/groups           الأسماء والكروبات (ابحث عن اسمك لتعرف كروبك)
 * #/timetable/<gid>  الجدول الأسبوعي حسب الكروب
 * #/halls            القاعات والمختبرات حسب البناية
 * #/hall/<id>        موقع قاعة ومحاضراتها
 * #/lab/<تجربة>      المختبر الافتراضي (lab.js، يتحمّل أول مرة ينفتح)
 * #/admin            لوحة المشرف (admin.js)
 */
(function () {
    const CFG = window.APP_CONFIG || {};
    const $view = document.getElementById('view');
    const $title = document.getElementById('title');
    const $back = document.getElementById('back');
    let DB = { subjects: [], lectures: [], announcements: [], groups: [], halls: [], timetable: [] };
    let offline = false;

    // ===== أدوات =====
    const I = (n, size) => window.Icons.svg(n, size);
    const subIcon = (s, size) => I(window.Icons.has(s.icon) ? s.icon : 'book', size);
    const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    // نص الملاحظات: **غامق** وأسطر جديدة
    // روابط آمنة فقط: https/http أو مسار داخلي (يمنع javascript: وغيرها)
    const safeUrl = u => { u = String(u || '').trim(); return /^https?:\/\//i.test(u) || !/^[a-z][\w+.-]*:/i.test(u) ? u : '#'; };
    const rich = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
    // نص عربي بيه أرقام ورموز: كل مقطع ما بيه حرف عربي (مثل (752)₈ أو 0111 1100 أو 2 + 40 = 42) ينعزل من اليسار لليمين.
    // بدونها المتصفح يقلب ترتيب المجموعات المفصولة بمسافات، ويطلع الرقم الصغير ₈ قبل القوس.
    // الفراغات وعلامات الترقيم بالطرفين، والقوس اللي ما إله زوج، تبقى برّه حتى ما تتلخبط الأقواس حول نص عربي.
    const AR_RUN = /[^\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]+/g;
    function ltrRuns(s) {
        const out = []; let m;
        AR_RUN.lastIndex = 0;
        while ((m = AR_RUN.exec(s))) {
            let a = m.index, b = a + m[0].length;
            for (;;) {
                while (a < b && /[\s.,:;!?…]/.test(s[a])) a++;
                while (b > a && /[\s.,:;!?…]/.test(s[b - 1])) b--;
                const seg = s.slice(a, b), o = (seg.match(/[([{]/g) || []).length, c = (seg.match(/[)\]}]/g) || []).length;
                if (o > c && /[([{]/.test(s[a])) { a++; continue; }
                if (c > o && /[)\]}]/.test(s[b - 1])) { b--; continue; }
                break;
            }
            if (b > a && /[0-9A-Za-z]/.test(s.slice(a, b))) out.push([a, b]);
        }
        return out;
    }
    function bidiRich(s) {
        const t = document.createElement('template');
        t.innerHTML = rich(s);
        const w = document.createTreeWalker(t.content, NodeFilter.SHOW_TEXT), nodes = [];
        while (w.nextNode()) nodes.push(w.currentNode);
        nodes.forEach(n => {
            const str = n.data, rs = ltrRuns(str);
            if (!rs.length) return;
            const f = document.createDocumentFragment(); let last = 0;
            rs.forEach(([a, b]) => {
                if (a > last) f.append(str.slice(last, a));
                const el = document.createElement('bdi'); el.dir = 'ltr'; el.textContent = str.slice(a, b); f.append(el);
                last = b;
            });
            if (last < str.length) f.append(str.slice(last));
            n.replaceWith(f);
        });
        return t.innerHTML;
    }
    const byId = (list, id) => list.find(x => String(x.id) === String(id));
    const subjectOf = l => byId(DB.subjects, l.subject_id) || {};
    // نوع المحاضرة: نظري أو عملي (المحاضرة بدون نوع تعتبر نظري)
    const KINDS = { th: 'نظري', lab: 'عملي' };
    const lecKind = l => (l.kind === 'عملي' ? 'lab' : 'th');
    const lecturesOf = (sid, kind) => DB.lectures.filter(l => String(l.subject_id) === String(sid) && (!kind || lecKind(l) === kind)).sort((a, b) => (a.num || 0) - (b.num || 0));
    // المادة اللي بالجدول (أو بمحاضراتها) إلها نظري وعملي، تنقسم بقائمة المواد لبطاقتين
    const hasKinds = s => {
        const k = new Set(DB.timetable.filter(c => String(c.subject_id) === String(s.id)).map(c => c.kind));
        DB.lectures.forEach(l => { if (String(l.subject_id) === String(s.id) && l.kind) k.add(l.kind); });
        return k.has('نظري') && k.has('عملي');
    };
    const GLOWS = ['34, 211, 238', '167, 139, 250', '52, 211, 153', '96, 165, 250', '244, 114, 182', '251, 191, 36'];
    // اللون لازم يكون «R, G, B» أرقام فقط، حتى ما ينكسر الـ style
    const glow = s => (/^\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*$/.test(s.color || '') && s.color) || GLOWS[Math.max(0, DB.subjects.indexOf(s)) % GLOWS.length];
    const MONTHS = ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'];
    const parseDate = d => d ? new Date(String(d).slice(0, 10) + 'T00:00:00') : null;
    const fmtDate = d => { const x = parseDate(d); return x ? `${x.getDate()} ${MONTHS[x.getMonth()]} ${x.getFullYear()}` : ''; };
    // أيام الدوام (رقم اليوم كما في JavaScript: الأحد 0 … السبت 6)
    const DAYS = [[6, 'السبت'], [0, 'الأحد'], [1, 'الاثنين'], [2, 'الثلاثاء'], [3, 'الأربعاء'], [4, 'الخميس']];
    const dayName = d => (DAYS.find(x => x[0] === +d) || [, 'الجمعة'])[1];
    const fmtTime = t => { if (!t) return ''; const [h, m] = String(t).split(':').map(Number); return `${h % 12 || 12}:${String(m || 0).padStart(2, '0')}`; };
    const norm = s => String(s || '').toLowerCase().replace(/[ًٌٍَُِّْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim();
    // الطالب المسجّل على هذا الجهاز: {name, group}
    const STUDENT = 'student:v2';   // v2: الدخول صار بالاسم + الرمز الشخصي، فالكل يسجل من جديد
    // الدخول ينحفظ بمكانين (localStorage + كوكي لسنة) حتى لو المتصفح مسح واحد منهم يبقى الثاني
    const COOKIE = 'cte_student';
    const readCookie = () => { const m = document.cookie.match(new RegExp('(?:^|; )' + COOKIE + '=([^;]*)')); return m ? decodeURIComponent(m[1]) : null; };
    function student() {
        let raw = null;
        try { raw = localStorage.getItem(STUDENT); } catch (e) { /* التخزين ممنوع */ }
        if (!raw && (raw = readCookie())) { try { localStorage.setItem(STUDENT, raw); } catch (e) { /* */ } }
        try { return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
    }
    function saveStudent(st) {
        const raw = JSON.stringify(st);
        try { localStorage.setItem(STUDENT, raw); } catch (e) { /* */ }
        document.cookie = `${COOKIE}=${encodeURIComponent(raw)}; max-age=${400 * 86400}; path=/; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
        if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});   // نطلب من المتصفح لا يمسح بيانات الموقع
    }
    function clearStudent() {
        try { localStorage.removeItem(STUDENT); } catch (e) { /* */ }
        document.cookie = `${COOKIE}=; max-age=0; path=/`;
    }
    const myGroup = () => { const s = student(); return (s && byId(DB.groups, s.group)) || null; };
    const bySort = (a, b) => (a.sort ?? 999) - (b.sort ?? 999) || String(a.name).localeCompare(String(b.name), 'ar');
    const sortGroups = () => [...DB.groups].sort(bySort);
    const sortHalls = () => [...DB.halls].sort(bySort);
    // حصص يوم معيّن لكروب معيّن (الحصة بدون كروب تخص كل الدفعة)
    const classesOf = (day, gid) => DB.timetable.filter(c => +c.day === +day && (!c.group_id || !gid || String(c.group_id) === String(gid)))
        .sort((a, b) => String(a.start_time).localeCompare(String(b.start_time)));

    function toast(msg, ms) {
        const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
        document.body.appendChild(t); setTimeout(() => t.remove(), ms || 2600);
    }
    const ICON = {
        chev: '<svg class="chev" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 6l-6 6 6 6"/></svg>',
        pin: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
        search: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>'
    };

    // ===== التنقل =====
    function setHead(title, back) {
        $title.textContent = title; document.title = title === CFG.appName ? title : `${title} · ${CFG.appName || ''}`;
        $back.hidden = !back; $back.onclick = () => (history.length > 1 ? history.back() : (location.hash = back));
    }
    function setTab(tab) { document.querySelectorAll('.tabbar a').forEach(a => a.classList.toggle('on', a.dataset.tab === tab)); }

    function route() {
        let out;
        try { out = routePage(); } catch (e) { console.error(e); return brokenPage(); }
        requestAnimationFrame(animateIn);
        return out;
    }
    function routePage() {
        const parts = (location.hash.replace(/^#\/?/, '') || '').split('/');
        const [page, id, sub] = parts;
        $view.dataset.page = page || 'home';   // للتنسيق حسب الصفحة (مثل عرض لوحة المشرف على الكمبيوتر)
        window.scrollTo(0, 0);
        document.querySelectorAll('.sheet-bg').forEach(x => x.remove());   // أي نافذة مفتوحة تنسد بتغيير الصفحة
        // أيقونة المشرف أعلى الصفحة: تظهر للمشرف فقط (ولوحة المشرف تبقى على الرابط #/admin)
        document.getElementById('adminBtn').hidden = !((student() || {}).admin || page === 'admin' || page === 'groups');
        if (page === 'admin') { document.body.classList.remove('gated'); setTab(''); setHead('لوحة المشرف', '#/'); return window.AdminPanel ? window.AdminPanel.render($view, DB, reload, parts.slice(1)) : loadAdmin(); }
        if (page === 'groups') return groups();
        if (page === 'privacy') return privacy();
        // إخلاء المسؤولية: لازم يوافق عليه قبل أي صفحة ثانية (مرة وحدة على كل جهاز)
        if (!agreed()) return terms();
        // باقي الصفحات للطلاب المسجلين فقط (إذا الكروبات مضافة)
        if (!student() && DB.groups.length) return login();
        document.body.classList.remove('gated');
        if (page === 'me' && student()) return me();
        if (page === 'news') return news();
        if (page === 'subjects') return subjects();
        // تبويب «أساسيات» القديم صار «المختبر»: الرابط القديم يفتح المختبر
        if (page === 'basics') { history.replaceState(null, '', '#/lab'); return lab([]); }
        if (page === 'lab') return lab(parts.slice(1));
        if (page === 's' && id) return subject(id, sub);
        if (page === 'l' && id) return lecture(id, sub);
        if (page === 'timetable') return timetable(id);
        if (page === 'halls') return halls(id, sub);
        if (page === 'hall' && id) return hall(id);
        return home();
    }
    function loadAdmin() {
        $view.innerHTML = '<div class="empty">جارٍ التحميل…</div>';
        const s = document.createElement('script'); s.src = 'admin.js?v=63';
        s.onload = route; s.onerror = () => { $view.innerHTML = '<div class="empty">تعذر تحميل لوحة المشرف</div>'; };
        document.head.appendChild(s);
    }
    // المختبر الافتراضي: ملفه يتحمّل أول مرة ينفتح (مثل لوحة المشرف)، وبعدها يشتغل بدون إنترنت
    let labLoading = false;
    function lab(parts) {
        setTab('lab');
        if (window.Lab) return window.Lab.render($view, parts, { setHead });
        setHead('المختبر الافتراضي', parts[0] ? '#/lab' : '');
        $view.innerHTML = '<div class="empty">جارٍ التحميل…</div>';
        if (labLoading) return;
        labLoading = true;
        const s = document.createElement('script'); s.src = 'lab.js?v=63';
        s.onload = () => { labLoading = false; lastAnimated = null; if (/^#\/?(lab|basics)\b/.test(location.hash)) route(); };
        s.onerror = () => { labLoading = false; s.remove(); if (/^#\/?(lab|basics)\b/.test(location.hash)) $view.innerHTML = '<div class="card empty">تعذر تحميل المختبر. تأكد من الإنترنت وارجع افتح التبويب.</div>'; };
        document.head.appendChild(s);
    }

    // ===== أجزاء مشتركة =====
    const subjectCard = (s, kind) => {
        const n = lecturesOf(s.id, kind).length;
        return `<a class="subject" href="#/s/${esc(s.id)}${kind ? '/' + kind : ''}" style="--glow:${glow(s)}">
            <span class="count">${!n ? 'قريبًا' : `${n} ${n === 1 ? 'محاضرة' : n === 2 ? 'محاضرتان' : n <= 10 ? 'محاضرات' : 'محاضرة'}`}</span>
            <div class="emoji">${subIcon(s, 30)}</div>
            <h4>${esc(s.name)}</h4>
            ${kind ? `<span class="badge kind ${kind === 'lab' ? 'warn' : ''}">${KINDS[kind]}</span>` : ''}
            ${s.name_en ? `<span class="faint" dir="ltr">${esc(s.name_en)}</span>` : ''}
        </a>`;
    };
    const lectureRow = l => {
        const s = subjectOf(l);
        const best = quizBest(l.id);
        return `<a class="row" href="#/l/${esc(l.id)}">
            <span class="num">${esc(l.num ?? '•')}</span>
            <span class="body"><span class="title">${esc(l.title)}</span>
            <span class="sub">${esc(s.name || '')}${s.id && hasKinds(s) ? ` · ${KINDS[lecKind(l)]}` : ''}${l.title_en ? ` · <span dir="ltr">${esc(l.title_en)}</span>` : ''}</span></span>
            ${best != null ? `<span class="badge ${best >= 80 ? 'ok' : 'warn'}">${best}%</span>` : ''}
            ${ICON.chev}</a>`;
    };
    const classRow = c => {
        const s = byId(DB.subjects, c.subject_id) || {}, h = byId(DB.halls, c.hall_id), g = byId(DB.groups, c.group_id);
        const tag = h ? `a href="#/hall/${esc(h.id)}"` : 'div';
        return `<${tag} class="row">
            <span class="date-box time"><div class="dd">${esc(fmtTime(c.start_time))}</div><div class="mm">${esc(fmtTime(c.end_time))}</div></span>
            <span class="body"><span class="title">${esc(s.name || c.title || 'محاضرة')}</span>
            <span class="sub">${[h ? `${I('pin')} ${esc(h.name)}` : c.note ? esc(c.note) : 'القاعة غير محددة', g && esc(g.name), c.teacher && esc(c.teacher), h && c.note && esc(c.note)].filter(Boolean).join(' · ')}</span></span>
            ${c.kind ? `<span class="badge ${c.kind === 'عملي' ? 'warn' : ''}">${esc(c.kind)}</span>` : ''}
            ${h ? ICON.chev : ''}</${h ? 'a' : 'div'}>`;
    };
    // تاريخ الإعلان: «اليوم» و«أمس» و«قبل 3 أيام» للأسبوع الأخير، وبعدها التاريخ الكامل
    const annAge = d => { const x = parseDate(d); if (!x) return null; const a = new Date(); a.setHours(0, 0, 0, 0); const b = new Date(x); b.setHours(0, 0, 0, 0); return Math.round((a - b) / 86400000); };
    const annWhen = d => { const n = annAge(d); return n == null ? '' : n <= 0 ? 'اليوم' : n === 1 ? 'أمس' : n === 2 ? 'قبل يومين' : n < 7 ? `قبل ${n} أيام` : fmtDate(d); };
    const annCard = a => {
        const fresh = (annAge(a.created_at) ?? 99) < 3;
        return `<div class="card ann${a.pinned ? ' pinned' : ''}">
        <div class="ann-h"><span class="ann-ic">${I(a.pinned ? 'tack' : 'mega', 18)}</span>
            <div class="ann-hd"><div class="t">${esc(a.title)}</div>
            <div class="d">${esc(annWhen(a.created_at))}${a.pinned ? '<span class="ann-tag pin">مثبّت</span>' : ''}${fresh ? '<span class="ann-tag new">جديد</span>' : ''}</div></div></div>
        <div class="b">${rich(a.body)}</div></div>`;
    };

    // ===== الترحيب: أهلًا بالمهندس/المهندسة + خوذة =====
    // أسماء البنات بالدفعة (الاسم الأول فقط، بعد توحيد الكتابة) حتى نكول «المهندسة»
    const FEMALE = new Set('ابتهاج اسراء اسماء اطياف افراح الاء امل ايات بيادر بيداء حنان حنين حوراء دعاء رباب رشا رقيه زينب ساره سالي سعاد سماح صفا ضحى طفوف علياء عواطف غفران فاطمه فرح لمى لمياء مريم منى نور هدى'.split(' '));
    const firstName = name => String(name || '').trim().split(/\s+/)[0] || '';
    const engTitle = name => FEMALE.has((window.NameKey.tokens(name)[0] || '')) ? 'المهندسة' : 'المهندس';
    const HELMET = `<svg class="helmet" viewBox="0 0 64 44" aria-hidden="true">
        <defs><linearGradient id="hg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fde047"/><stop offset="1" stop-color="#f59e0b"/></linearGradient></defs>
        <path d="M9 32C9 17 19 7 32 7s23 10 23 25z" fill="url(#hg)"/>
        <path d="M28 7.4C28 6 29.8 5 32 5s4 1 4 2.4V32h-8z" fill="#fef08a"/>
        <path d="M16 30c0-8 4-14 9-17" stroke="#fff" stroke-opacity=".55" stroke-width="3" fill="none" stroke-linecap="round"/>
        <rect x="3" y="31" width="58" height="8" rx="4" fill="#d97706"/>
        <rect x="3" y="31" width="58" height="3" rx="1.5" fill="#fbbf24"/></svg>`;

    // ===== الصفحات =====
    // ===== الرئيسية: محاضرتك هسه/الجاية ← الإعلانات ← أزرار سريعة ← كمّل الدراسة =====
    const mins = t => { const [h, m] = String(t || '0:0').split(':').map(Number); return h * 60 + (m || 0); };
    const DAY_NAME = d => (DAYS.find(x => x[0] === d) || [, ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'][d]])[1];
    // المحاضرة الحالية، وإلا الجاية (اليوم أو بالأيام الجاية)
    function nextClass(g) {
        const now = new Date(), today = now.getDay(), m = now.getHours() * 60 + now.getMinutes();
        for (let i = 0; i < 7; i++) {
            const d = (today + i) % 7;
            const cs = classesOf(d, g && g.id);
            for (const c of cs) {
                if (i === 0 && mins(c.end_time) <= m) continue;
                if (i === 0 && mins(c.start_time) <= m) return { c, label: `هسه · لحد ${fmtTime(c.end_time)}`, now: true };
                if (i === 0) {
                    const left = mins(c.start_time) - m;
                    return { c, label: left <= 60 ? `الجاية بعد ${left} ${left <= 10 ? 'دقائق' : 'دقيقة'}` : `الجاية الساعة ${fmtTime(c.start_time)}` };
                }
                return { c, label: `${i === 1 ? 'باجر' : DAY_NAME(d)} · الساعة ${fmtTime(c.start_time)}` };
            }
        }
        return null;
    }
    function nextCard() {
        const g = myGroup(), n = DB.timetable.length ? nextClass(g) : null;
        if (!n) return '';
        const c = n.c, s = byId(DB.subjects, c.subject_id) || {}, h = byId(DB.halls, c.hall_id), L = h ? hallLoc(h) : {};
        // الشريط: أثناء المحاضرة شكد مضى منها، وقبلها بساعة شكد قربت
        const now = new Date(), m = now.getHours() * 60 + now.getMinutes(), st = mins(c.start_time), en = mins(c.end_time);
        const soon = !n.now && c && +c.day === now.getDay() && st - m <= 60;
        const pct = n.now ? (m - st) / Math.max(en - st, 1) : soon ? 1 - (st - m) / 60 : null;
        return `<div class="next${n.now ? ' live' : ''}" id="nextCard">
            <div class="next-top"><span class="lbl">${n.now ? '<i class="dot"></i>' : I('cal')} ${esc(n.label)}</span>
                <span class="ltr time">${fmtTime(c.start_time)} — ${fmtTime(c.end_time)}</span></div>
            <h3>${esc(s.name || c.title || 'محاضرة')}</h3>
            <p>${[c.kind, h ? h.name : c.note || 'القاعة غير محددة', L.b ? `البناية ${L.b}${L.f ? ` · ${floorName(L.f)}` : ''}` : ''].filter(Boolean).map(esc).join(' · ')}</p>
            ${pct != null ? `<div class="bar"><i style="width:${Math.round(Math.min(Math.max(pct, .03), 1) * 100)}%"></i></div>` : ''}
            <div class="next-btns">${h ? `<a class="go" href="#/hall/${esc(h.id)}">${I('map')} وين القاعة</a>` : ''}
                ${s.id ? `<a class="go ghost" href="#/s/${esc(s.id)}">${I('book')} محاضرات المادة</a>` : ''}</div>
        </div>`;
    }
    // محاضرات اليوم بطاقات صغيرة تنسحب، واللي هسه أو الجاية مضوّية
    function todayStrip() {
        const g = myGroup(), now = new Date(), m = now.getHours() * 60 + now.getMinutes();
        const cs = classesOf(now.getDay(), g && g.id).slice().sort((a, b) => mins(a.start_time) - mins(b.start_time));
        if (!cs.length) return '';
        const cur = cs.find(c => mins(c.end_time) > m);
        return `<div class="section-title"><h3>${I('cal')} اليوم</h3><a href="#/timetable">الجدول</a></div>
            <div class="today">${cs.map(c => {
                const s = byId(DB.subjects, c.subject_id) || {}, h = byId(DB.halls, c.hall_id), L = h ? hallLoc(h) : {};
                const cls = c === cur ? ' on' : mins(c.end_time) <= m ? ' done' : '';
                return `<a class="tcard${cls}" href="${h ? `#/hall/${esc(h.id)}` : '#/timetable'}"><span class="ltr t">${fmtTime(c.start_time)}</span>
                    <b>${esc(s.name || c.title || 'محاضرة')}</b><span class="h">${esc(L.b ? `البناية ${L.b}` : h ? h.name : c.kind || '')}</span></a>`;
            }).join('')}</div>`;
    }
    const miniLec = l => {
        const s = subjectOf(l), best = quizBest(l.id);
        return `<a class="mini" href="#/l/${esc(l.id)}" style="--g:${glow(s)}"><span class="ic">${subIcon(s, 20)}</span>
            <span class="b"><span class="t">${esc(l.num != null ? l.num + '. ' : '')}${esc(l.title)}</span><span class="s">${esc(s.name || '')}</span></span>
            ${best != null ? `<span class="badge ${best >= 80 ? 'ok' : 'warn'}">${best}%</span>` : ''}${ICON.chev}</a>`;
    };
    const LAST_LEC = 'lastLecture:v1';
    function home() {
        setTab('home'); setHead(CFG.appName || 'CTE');
        const st = student(), g = myGroup(), now = new Date();
        const anns = [...DB.announcements].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || String(b.created_at).localeCompare(String(a.created_at)));
        const last = byId(DB.lectures, localStorage.getItem(LAST_LEC));
        const lecs = [...(last ? [last] : []), ...[...DB.lectures].sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || ''))).filter(l => l !== last)].slice(0, 6);   // بالموبايل 3 وبالكمبيوتر 6
        // على الكمبيوتر عمودان: الترحيب والمحاضرة الجاية واليوم وكمّل الدراسة، وجنبها الإعلانات. وبالموبايل نفس الترتيب القديم عمودًا واحدًا
        const study = n => lecs.length ? `<div class="section-title"><h3>${I('book')} كمّل الدراسة</h3><a href="#/subjects">الكل</a></div><div class="list">${lecs.slice(0, n).map(miniLec).join('')}</div>` : '';
        $view.innerHTML = `<div class="cols home-cols"><div class="col">
            <div class="greet"><h2>${st ? `أهلًا ب${engTitle(st.name)} <b>${esc(firstName(st.name))}</b>` : 'أهلًا بالمهندسين'} ${HELMET}</h2>
                <div class="date">${esc(DAY_NAME(now.getDay()))} · ${now.getDate()} ${MONTHS[now.getMonth()]}${g ? ` · ${esc(g.name)}` : ''}</div></div>
            ${nextCard()}
            ${offline ? '<div class="note" style="margin-top:12px">أنت بدون إنترنت ولا توجد نسخة محفوظة بعد. افتح التطبيق مرة مع الإنترنت.</div>' : ''}
            ${todayStrip()}
            <div class="qa">
                <a href="#/subjects"><i>${I('book', 24)}</i>المواد</a>
                <a href="#/timetable"><i>${I('cal', 24)}</i>الجدول</a>
                <a href="#/halls"><i>${I('map', 24)}</i>الخريطة</a>
                <a href="#/news"><i>${I('mega', 24)}</i>الإعلانات</a>
            </div>
            ${installBanner() || pushBanner()}
            <div class="dk-only">${study(6)}</div>
            </div><div class="col">
            <div class="section-title"><h3>${I('mega')} <span class="ph-only">آخر إعلان</span><span class="dk-only">آخر الإعلانات</span></h3>${anns.length > 1 ? `<a href="#/news">الكل (${anns.length})</a>` : ''}</div>
            ${anns.length ? `<div class="stack home-anns">${anns.slice(0, 4).map(annCard).join('')}</div>` : '<div class="card empty">لا توجد إعلانات بعد</div>'}
            <div class="ph-only">${study(3)}</div>
            </div></div>`;
        bindInstall($view); bindPush($view);
        // الإعلان الطويل يبين 3 أسطر، والضغط عليه يفتحه كامل
        $view.querySelectorAll('.home-anns .ann').forEach(c => {
            const b = c.querySelector('.b');
            if (b && b.scrollHeight > b.clientHeight + 4) { c.classList.add('more'); c.onclick = e => { if (!e.target.closest('a')) c.classList.toggle('open'); }; }
        });
    }
    // المحاضرة الجاية تتحدث كل دقيقة وأنت فاتح الرئيسية
    setInterval(() => {
        const el = document.getElementById('nextCard');
        if (!el || document.hidden) return;
        const t = document.createElement('div'); t.innerHTML = nextCard();
        if (t.firstElementChild) { if (t.firstElementChild.outerHTML !== el.outerHTML) el.replaceWith(t.firstElementChild); } else el.remove();
    }, 60000);

    function news() {
        setTab('home'); setHead('الإعلانات', '#/');
        const anns = [...DB.announcements].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || String(b.created_at).localeCompare(String(a.created_at)));
        // بالموبايل عمود واحد، وعلى الكمبيوتر عمودان كل واحد يتراكم لوحده (بلا فراغات بين البطاقات): الأحدث يمين ثم يسار وهكذا
        const half = r => `<div class="col"><div class="stack">${anns.filter((a, i) => i % 2 === r).map(annCard).join('')}</div></div>`;
        $view.innerHTML = !anns.length ? '<div class="card empty">لا توجد إعلانات بعد</div>'
            : `<div class="stack news${anns.length > 1 ? ' ph-only' : ''}">${anns.map(annCard).join('')}</div>${anns.length > 1 ? `<div class="dk-only"><div class="cols">${half(0)}${half(1)}</div></div>` : ''}`;
    }

    function subjects() {
        setTab('subjects'); setHead('المواد');
        const subs = DB.subjects;
        $view.innerHTML = subs.length ? `<div class="grid">${[...subs.filter(hasKinds), ...subs.filter(s => !hasKinds(s))].map(s => hasKinds(s) ? subjectCard(s, 'th') + subjectCard(s, 'lab') : subjectCard(s)).join('')}</div>` : '<div class="card empty">لا توجد مواد بعد</div>';
    }

    function subject(id, kind) {
        const s = byId(DB.subjects, id);
        setTab('subjects');
        if (!s) { setHead('المادة', '#/subjects'); $view.innerHTML = '<div class="card empty">المادة غير موجودة</div>'; return; }
        const split = hasKinds(s);
        if (!split || !KINDS[kind]) kind = null;
        setHead(kind ? `${s.name} · ${KINDS[kind]}` : s.name, '#/subjects');
        const list = l => l.length ? `<div class="list">${l.map(lectureRow).join('')}</div>` : '<div class="card empty">لا توجد محاضرات بعد</div>';
        // المادة اللي إلها نظري وعملي: زرين للتبديل، وبدون نوع بالرابط يطلع القسمين
        const body = !split ? `<div class="section-title"><h3>المحاضرات</h3></div>${list(lecturesOf(id))}`
            : kind ? `<div class="seg">${Object.entries(KINDS).map(([k, t]) => `<button data-k="${k}" class="${k === kind ? 'on' : ''}">${t} (${lecturesOf(id, k).length})</button>`).join('')}</div>${list(lecturesOf(id, kind))}`
            : `<div class="cols">${Object.entries(KINDS).map(([k, t]) => `<div class="col"><div class="section-title"><h3>${t}</h3></div>${list(lecturesOf(id, k))}</div>`).join('')}</div>`;
        $view.innerHTML = `
            <section class="hero" style="background:radial-gradient(90% 90% at 100% 0%, rgba(${glow(s)}, .32), transparent 65%), radial-gradient(80% 80% at 0% 100%, rgba(139, 92, 246, .25), transparent 65%), rgba(255,255,255,.07)">
                <div class="hero-ic">${subIcon(s, 34)}</div>
                <h2 style="margin-top:8px">${esc(s.name)}</h2>
                ${s.name_en ? `<p dir="ltr" style="text-align:right">${esc(s.name_en)}</p>` : ''}
                ${s.teacher ? `<p class="muted" style="margin-top:4px">${esc(s.teacher)}</p>` : ''}
            </section>
            ${body}`;
        // التبديل بين نظري وعملي ما يضيف خطوة للرجوع
        $view.querySelectorAll('.seg [data-k]').forEach(b => b.onclick = () => location.replace(`#/s/${s.id}/${b.dataset.k}`));
    }

    function fileType(f) {
        const u = String(f.type || f.url || '').toLowerCase();
        if (/video/.test(u) || /\.(mp4|webm|m4v|mov)(\?|#|$)/i.test(String(f.url || ''))) return 'video';
        return /pdf/.test(u) ? 'pdf' : /pptx?|powerpoint|presentation/.test(u) ? 'pptx' : 'other';
    }
    // الفيديو يشتغل داخل الصفحة، وما يتحمّل إلا لما الطالب يضغط تشغيل (preload="none" ويا صورة الغلاف poster).
    // إذا ما إله غلاف: يتحمّل بس أول جزء حتى تبين أول صورة (#t=0.5 علمود الآيفون)
    function videoCard(f) {
        const src = esc(safeUrl(f.url)), poster = f.poster ? esc(safeUrl(f.poster)) : '';
        return `<div class="card vid">
            <video controls playsinline preload="${poster ? 'none' : 'metadata'}"${poster ? ` poster="${poster}"` : ''} src="${src}${poster ? '' : '#t=0.5'}"></video>
            <div class="row file">
                <span class="ic video">فيديو</span>
                <span class="body"><span class="title">${esc(f.label || 'فيديو')}</span>${f.note ? `<span class="sub">${esc(f.note)}</span>` : ''}</span>
                <a class="btn sm ghost" href="${src}" download>تنزيل</a>
            </div></div>`;
    }
    function fileRow(f) {
        const t = fileType(f);
        return `<div class="row file">
            <span class="ic ${t}">${t === 'other' ? 'ملف' : t.toUpperCase()}</span>
            <span class="body"><span class="title">${esc(f.label || 'ملف')}</span>${f.note ? `<span class="sub">${esc(f.note)}</span>` : ''}</span>
            <span class="btns">
                ${t === 'pdf' ? `<a class="btn sm" href="${esc(safeUrl(f.url))}" target="_blank" rel="noopener">فتح</a>` : ''}
                <a class="btn sm ghost" href="${esc(safeUrl(f.url))}" download>تنزيل</a>
            </span></div>`;
    }

    function lecture(id, tab) {
        const l = byId(DB.lectures, id);
        setTab('subjects');
        if (!l) { setHead('المحاضرة', '#/subjects'); $view.innerHTML = '<div class="card empty">المحاضرة غير موجودة</div>'; return; }
        try { localStorage.setItem(LAST_LEC, l.id); } catch (e) { /* */ }   // لقسم «كمّل الدراسة» بالرئيسية
        const s = subjectOf(l);
        setHead(l.title, `#/s/${s.id}${hasKinds(s) ? '/' + lecKind(l) : ''}`);
        tab = tab || 'files';
        const tabs = [['files', `${I('file')} الملفات`], ['quiz', `${I('quiz')} الاختبار${l.quiz.length ? ` (${l.quiz.length})` : ''}`]];
        $view.innerHTML = `
            <div class="card">
                <span class="badge">${esc(s.name || '')}</span>
                <h2 style="margin:8px 0 0;font-size:20px">${l.num != null ? `المحاضرة ${esc(l.num)}: ` : ''}${esc(l.title)}</h2>
                ${l.title_en && !(window.I18n && I18n.on) ? `<div class="muted" dir="ltr" style="text-align:right">${esc(l.title_en)}</div>` : ''}
                ${l.summary ? `<p style="margin:10px 0 0;color:var(--text-2)">${rich(l.summary)}</p>` : ''}
            </div>
            <div class="seg">${tabs.map(([k, t]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${t}</button>`).join('')}</div>
            <div id="tab"></div>`;
        $view.querySelectorAll('.seg button').forEach(b => b.onclick = () => history.replaceState(null, '', `#/l/${l.id}/${b.dataset.t}`) || lecture(id, b.dataset.t));
        const $t = document.getElementById('tab');
        if (tab === 'quiz') { $t.className = 'narrow'; return quiz($t, l); }
        // الفيديوهات فوق، وتحتها ملفات الـ PDF والعروض
        const vids = l.files.filter(f => fileType(f) === 'video'), docs = l.files.filter(f => fileType(f) !== 'video');
        // وعلى الكمبيوتر: الفيديو بعمود والملفات جنبه
        const docsHtml = docs.length ? `<div class="list">${docs.map(fileRow).join('')}</div>
            <p class="faint" style="margin-top:10px">ملفات PDF تفتح مباشرة على الهاتف. ملفات PowerPoint تُنزَّل وتُفتح ببرنامج العروض.</p>` : '';
        $t.innerHTML = !l.files.length ? '<div class="card empty">لم تُرفع ملفات لهذه المحاضرة بعد</div>'
            : vids.length && docs.length ? `<div class="cols"><div class="col">${vids.map(videoCard).join('')}</div><div class="col lec-docs">${docsHtml}</div></div>`
                : vids.map(videoCard).join('') + docsHtml;
    }

    // ===== الاختبار =====
    const QUIZ_KEY = 'quizBest:v1';
    const quizScores = () => { try { return JSON.parse(localStorage.getItem(QUIZ_KEY)) || {}; } catch (e) { return {}; } };
    const quizBest = id => quizScores()[id] ?? null;
    function saveBest(id, pct) { const s = quizScores(); if (s[id] == null || pct > s[id]) { s[id] = pct; localStorage.setItem(QUIZ_KEY, JSON.stringify(s)); } }

    function quiz($t, l) {
        const qs = l.quiz;
        if (!qs.length) { $t.innerHTML = '<div class="card empty">لا يوجد اختبار لهذه المحاضرة بعد</div>'; return; }
        let lang = localStorage.getItem('quizLang') || (window.I18n && I18n.on ? 'en' : 'ar');
        const hasEn = qs.some(q => q.q_en);
        let i = 0, right = 0;
        const L = 'أبجدهوز';
        const text = (q, k) => (lang === 'en' && q[k + '_en']) || q[k];
        // بالعربي الأرقام والرموز تنعزل من اليسار لليمين (بالإنكليزي السطر أصلاً من اليسار)
        const tx = s => (lang === 'en' && qs[i].q_en ? rich(s) : bidiRich(s));
        function show() {
            const q = qs[i], opts = text(q, 'options') || [];
            const dir = lang === 'en' && q.q_en ? 'ltr' : 'rtl';
            $t.innerHTML = `<div class="card" dir="${dir}" style="text-align:start">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px" dir="rtl">
                    <span class="faint">السؤال ${i + 1} من ${qs.length}</span>
                    ${hasEn ? `<span class="btns"><button class="btn sm ${lang === 'ar' ? '' : 'ghost'}" data-lang="ar">عربي</button><button class="btn sm ${lang === 'en' ? '' : 'ghost'}" data-lang="en">English</button></span>` : ''}
                </div>
                <div class="progress" style="margin-top:8px"><i style="width:${(i / qs.length) * 100}%"></i></div>
                <div class="q no-i18n">${tx(text(q, 'q'))}</div>
                ${opts.map((o, k) => `<button class="opt" data-k="${k}"><span class="l">${dir === 'ltr' ? 'ABCDEFG'[k] : L[k]}</span><span class="no-i18n">${tx(o)}</span></button>`).join('')}
                <div id="after"></div></div>`;
            $t.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => { lang = b.dataset.lang; localStorage.setItem('quizLang', lang); show(); });
            $t.querySelectorAll('.opt').forEach(b => b.onclick = () => answer(+b.dataset.k));
        }
        function answer(k) {
            const q = qs[i], ok = k === q.answer;
            if (ok) right++;
            $t.querySelectorAll('.opt').forEach(b => {
                b.disabled = true;
                if (+b.dataset.k === q.answer) b.classList.add('right'); else if (+b.dataset.k === k) b.classList.add('wrong');
            });
            const ex = text(q, 'explain');
            $t.querySelector('#after').innerHTML = `
                ${ex ? `<div class="note explain no-i18n">${I(ok ? 'check' : 'bulb')} <span>${tx(ex)}</span></div>` : ''}
                <button class="btn block" style="margin-top:12px" id="next">${i + 1 < qs.length ? (lang === 'en' && q.q_en ? 'Next' : 'التالي') : (lang === 'en' && q.q_en ? 'Show result' : 'النتيجة')}</button>`;
            $t.querySelector('#next').onclick = () => { i++; i < qs.length ? show() : done(); };
            $t.querySelector('#next').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
        function done() {
            const pct = Math.round(right / qs.length * 100);
            saveBest(l.id, pct);
            const msg = pct === 100 ? 'ممتاز! كل الإجابات صحيحة' : pct >= 80 ? 'أداء رائع' : pct >= 50 ? 'جيد، راجع الأسئلة التي أخطأت فيها' : 'راجع شرح المحاضرة ثم أعد المحاولة';
            $t.innerHTML = `<div class="card score">
                <div class="big">${pct}%</div>
                <div>${right} من ${qs.length} إجابات صحيحة</div>
                <p class="muted">${msg}</p>
                <div class="btns" style="justify-content:center"><button class="btn" id="again">إعادة الاختبار</button>
                <a class="btn ghost" href="#/l/${esc(l.id)}/files">الملفات</a></div></div>`;
            $t.querySelector('#again').onclick = () => { i = 0; right = 0; show(); };
        }
        show();
    }

    // ===== تسجيل الدخول بالاسم والرمز الشخصي =====
    // ===== إخلاء المسؤولية والموافقة =====
    const TERMS_KEY = 'terms:v2', TERMS_V = 2;
    const agreement = () => { try { return JSON.parse(localStorage.getItem(TERMS_KEY) || 'null'); } catch (e) { return null; } };
    const agreed = () => !!agreement();
    const TERMS = {
        ar: { head: 'قبل ما تبدأ', sub: 'اقرأ هاي النقاط ووافق عليها حتى تكمل.', title: 'إخلاء المسؤولية', items: [
            'هذا التطبيق مبادرة شخصية من الطالب منتظر محمد عباس، وهو غير رسمي.',
            'الجامعة والكلية والقسم ما إلهم علاقة بالتطبيق، ولا يتحملون أي مسؤولية عنه، إلى حين مراجعته من القسم والعمادة وقسم الأمن السيبراني والموافقة الرسمية عليه.',
            'المرجع الرسمي للمحاضرات والجداول والإعلانات هو اللي يصدر من القسم والأساتذة، وإذا صار أي اختلاف يُعتمد الرسمي.',
            'التطبيق ما يطلب أي صلاحية من موبايلك، إلا الإشعارات إذا تريدها وتفعّلها بنفسك.',
            'استعمالك للتطبيق اختياري، وتكدر تسجّل خروج وتنمسح بياناتك من جهازك بأي وقت.',
            'موافقتك ووقتها تنحفظ ويا سجل دخولك (ببصمة اسمك مو الاسم نفسه)، والمشرف بس يشوفها.'],
            privacy: 'اقرأ سياسة الخصوصية', agree: 'قرأت النقاط أعلاه وأوافق عليها', go: 'متابعة', lang: 'English' },
        en: { head: 'Before you start', sub: 'Please read and accept the points below to continue.', title: 'Disclaimer', items: [
            'This app is a personal initiative by the student Muntadher Mohammed Abbas and is not official.',
            'The university, college and department are not affiliated with the app and bear no responsibility for it, until it is reviewed and officially approved by the department, the deanship and the cybersecurity department.',
            'The official reference for lectures, timetables and announcements is what the department and the lecturers publish; if anything differs, the official version applies.',
            'The app asks for no permissions on your phone, except notifications if you choose to turn them on yourself.',
            'Using the app is optional, and you can sign out at any time to delete your data from your device.',
            'Your agreement and its time are saved with your sign-in record (using a fingerprint of your name, not the name itself), visible only to the admin.'],
            privacy: 'Read the privacy policy', agree: 'I have read the points above and agree', go: 'Continue', lang: 'العربية' }
    };
    function terms() {
        const en = window.Prefs && window.Prefs.get('lang') === 'en', t = TERMS[en ? 'en' : 'ar'];
        setTab(''); setHead(CFG.appName || 'CTE');
        document.body.classList.add('gated');
        $view.innerHTML = `<div class="no-i18n" ${en ? 'dir="ltr"' : ''}>
            <section class="hero"><div class="hero-ic">${I('shield', 34)}</div><h2 style="margin-top:8px">${esc(t.head)}</h2><p>${esc(t.sub)}</p></section>
            <div class="card terms-card" style="margin-top:12px"><b>${esc(t.title)}</b>
                <ol class="terms-list">${t.items.map(x => `<li>${esc(x)}</li>`).join('')}</ol>
                <a class="faint" href="#/privacy">${esc(t.privacy)}</a></div>
            <label class="terms-ok"><input type="checkbox" id="tok"><span>${esc(t.agree)}</span></label>
            <button class="btn block" id="tgo" disabled>${esc(t.go)}</button>
            <p style="text-align:center;margin:12px 0 0"><button class="linkish" id="tlang">${esc(t.lang)}</button></p></div>
            ${CREDIT}`;
        const ok = document.getElementById('tok'), go = document.getElementById('tgo');
        ok.onchange = () => { go.disabled = !ok.checked; };
        go.onclick = () => {
            if (!ok.checked) return;
            localStorage.setItem(TERMS_KEY, JSON.stringify({ at: Date.now(), v: TERMS_V }));
            if (student()) logVisit(true);   // طالب مسجل من قبل: نسجل موافقته هسه
            route();
        };
        document.getElementById('tlang').onclick = () => { if (window.Prefs) { window.Prefs.set('lang', en ? 'ar' : 'en'); } route(); };
    }

    function login() {
        setTab(''); setHead(CFG.appName || 'CTE');
        document.body.classList.add('gated');
        $view.innerHTML = `
            <section class="hero login-hero">
                <img src="icons/icon-192.png?v=4" alt="" class="login-logo">
                <h2>أهلًا بك</h2>
                <p>هذا التطبيق لطلاب قسم هندسة تقنيات الحاسوب. سجّل دخولك باسمك ورمزك الشخصي حتى نعرف كروبك ونعرضلك جدولك.</p>
            </section>
            <form class="card" id="lf" style="margin-top:14px">
                <label class="f"><span>اسمك الثلاثي أو الرباعي</span>
                    <input class="inp" name="n" id="ln" autocomplete="username" placeholder="مثال: علي حسين كاظم" required></label>
                <label class="f" style="margin-top:10px"><span>رمزك الشخصي</span>
                    <span class="code-wrap"><input class="inp ltr code-inp" name="c" id="lc" type="password" autocomplete="current-password" autocapitalize="characters" spellcheck="false" maxlength="12" placeholder="XXXXXX" required>
                    <button type="button" class="code-eye" id="eye" aria-label="إظهار الرمز">${I('eye')}</button></span></label>
                <button class="btn block" style="margin-top:14px">دخول</button>
                <div id="lmsg"></div>
            </form>
            <p class="faint" style="margin:12px 4px">اكتب اسمك مثل ما مكتوب بقوائم القسم، وما يهم شكل الكتابة (عبدالله أو عبد الله، ة أو ه).
                الرمز الشخصي 6 حروف وأرقام إنكليزية تاخذه من ممثل الدفعة، لا تنطيه لأحد. ما يهم إذا كتبته بالحروف الكبيرة أو الصغيرة.</p>
            <a class="safe-badge" href="#/privacy">${I('shield', 18)}<span>آمن: ما يطلب صلاحيات من موبايلك وما يوصل لملفاتك</span></a>
            <p style="margin:0 4px"><a class="faint" href="#/privacy">سياسة الخصوصية</a></p>
            ${CREDIT}`;
        const f = document.getElementById('lf');
        document.getElementById('eye').onclick = () => { f.c.type = f.c.type === 'password' ? 'text' : 'password'; };
        // إذا المتصفح حافظ الاسم والرمز من قبل (أندرويد/كروم)، نعبيهم وندخل تلقائيًا
        if (navigator.credentials && window.PasswordCredential) {
            navigator.credentials.get({ password: true, mediation: 'optional' }).then(c => {
                if (!c || !c.password || !document.body.contains(f)) return;
                f.n.value = c.id; f.c.value = c.password; f.requestSubmit();
            }).catch(() => {});
        }
        f.onsubmit = async e => {
            e.preventDefault();
            const name = f.n.value.trim().replace(/\s+/g, ' ');
            const btn = f.querySelector('button'), msg = document.getElementById('lmsg');
            const code = window.NameKey.normCode(f.c.value);
            if (window.NameKey.tokens(name).length < 3) { msg.innerHTML = '<div class="note" style="margin-top:12px">اكتب اسمك الثلاثي على الأقل.</div>'; return; }
            if (code.length !== 6) { msg.innerHTML = '<div class="note" style="margin-top:12px">الرمز الشخصي 6 حروف وأرقام.</div>'; return; }
            btn.disabled = true; btn.textContent = 'جارٍ التحقق…';
            let g = null, admin = false;
            msg.innerHTML = '';
            let key = null;
            try { ({ group: g, admin, key } = await window.NameKey.match(name, code, DB.groups, DB.admins)); } catch (err) { msg.innerHTML = '<div class="note" style="margin-top:12px">تعذر التحقق على هذا المتصفح. حدّث المتصفح وحاول مرة ثانية.</div>'; }
            btn.disabled = false; btn.textContent = 'دخول';
            if (!g) {
                if (!msg.innerHTML) msg.innerHTML = `<div class="note" style="margin-top:12px">الاسم أو الرمز غير صحيح. تأكد من الرمز، وجرّب اسمك <b>الرباعي</b> كما في قوائم القسم.
                    إذا بقي ما يشتغل، راجع ممثل الدفعة.</div>`;
                await new Promise(r => setTimeout(r, 1500));   // تأخير بسيط يبطّئ التخمين
                return;
            }
            saveStudent({ name, group: g.id, admin, k: key });
            logVisit(true);
            // نخلي المتصفح يحفظ الاسم والرمز (مثل كلمات المرور) حتى لو انمسح الدخول يتعبأ تلقائيًا
            try { if (window.PasswordCredential) await navigator.credentials.store(new PasswordCredential({ id: name, password: code, name })); } catch (err) { /* */ }
            document.body.classList.remove('gated');
            toast(`أهلًا ب${engTitle(name)} ${firstName(name)}، أنت في ${g.name}${admin ? ' (مشرف)' : ''}`);
            // رابط دائرة مشاركة من مختبر الدوائر يفتح بعد الدخول، وغيره للرئيسية
            if (!/^#\/lab\/build\/1_/.test(location.hash)) location.hash = '#/';
            route();
        };
    }

    // ===== الإبلاغ عن مشكلة: واتساب برسالة جاهزة فيها معلومات تساعد بحل المشكلة =====
    const SUPPORT_PHONE = '07762525551';
    function reportLink(st, g) {
        const ua = navigator.userAgent;
        const device = /iPhone|iPad/.test(ua) ? 'iPhone/iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : 'Other';
        const v = (document.querySelector('script[src*="app.js"]') || {}).src || '';
        const msg = ['مرحبًا، عندي مشكلة/اقتراح بتطبيق CTE:', '', '…', '',
            '— معلومات تساعد بالحل —',
            `الاسم: ${st ? st.name : '-'}`, `الكروب: ${g ? g.name : '-'}`,
            `الجهاز: ${device}${matchMedia('(display-mode: standalone)').matches ? ' (مثبّت)' : ''}`,
            `النسخة: ${(v.match(/v=(\d+)/) || [, '-'])[1]}`].join('\n');
        return `https://wa.me/964${SUPPORT_PHONE.replace(/^0/, '')}?text=${encodeURIComponent(msg)}`;
    }

    const CREDIT = `<p class="credit">التطوير بواسطة <b>منتظر محمد عباس</b> + AI</p>`;
    // ===== حسابي =====
    function me() {
        const st = student(), g = myGroup();
        setTab('me'); setHead('حسابي');
        const today = g ? classesOf(new Date().getDay(), g.id).length : 0;
        const ps = pushState(), tg = (k, on) => `<button class="tgl${on ? ' on' : ''}" role="switch" aria-checked="${on}" data-tgl="${k}"><i></i></button>`;
        $view.innerHTML = `<div class="cols me-cols"><div class="col">
            <section class="hero profile">
                <div class="hero-ic">${I('users', 34)}</div>
                <h2>${esc(st.name)}</h2>
                <p>${g && g.note ? esc(g.note) : g ? esc(g.name) : 'الكروب غير معروف'}</p>
                <div class="pstats">
                    <div><b class="ltr">${g ? esc(String(g.name).replace(/^كروب\s*/, '')) : '—'}</b><span>الكروب</span></div>
                    <div><b>${today}</b><span>محاضرات اليوم</span></div>
                    <div><b>${DB.subjects.length}</b><span>مواد</span></div>
                </div>
            </section>
            ${st.admin ? `<div class="card" style="margin-top:12px"><span class="badge ok">مشرف</span>
                <div class="btns" style="margin-top:10px"><a class="btn" href="#/groups" style="flex:1">${I('users')} الكروبات والأسماء</a>
                <a class="btn ghost" href="#/admin">لوحة المشرف</a></div></div>` : ''}
            <div class="me-tiles">
                <a href="#/timetable"><i>${I('cal')}</i>جدولي</a>
                <button id="report"><i>${I('chat')}</i>بلّغ عن مشكلة</button>
                <a href="#/privacy"><i>${I('lock')}</i>الخصوصية</a>
                <button id="out" class="out"><i>${I('out')}</i>تسجيل الخروج</button>
            </div>
            ${installCard()}
            </div><div class="col">
            <div class="section-title"><h3>${I('gear')} الإعدادات</h3></div>
            <div class="card settings">
                <div class="set-row"><div><b>المظهر</b></div>
                    <div class="seg mini" data-pref="theme">${[['dark', 'داكن'], ['light', 'فاتح'], ['auto', 'تلقائي']].map(([v, n]) => `<button data-v="${v}">${n}</button>`).join('')}</div></div>
                <div class="set-row"><div><b>اللغة</b></div>
                    <div class="seg mini no-i18n" data-pref="lang"><button data-v="ar">عربي</button><button data-v="en">English</button></div></div>
                <div class="set-row"><div><b>الحركة</b><span class="faint">أوقفها إذا الموبايل بطيء</span></div>${tg('motion', window.Prefs.get('motion') !== 'off')}</div>
                <div class="set-row"><div><b>صوت الفتح</b><span class="faint">صوت خفيف ويه انميشن الفتح</span></div>${tg('sound', window.Prefs.get('sound') !== 'off')}</div>
                <div class="set-row"><div><b>التنبيهات</b><span class="faint">${pushRowText(ps)}</span></div>
                    ${['on', 'off'].includes(ps) ? tg('push', ps === 'on') : ''}</div>
                ${ps === 'on' ? `<div class="set-row"><div><b>صوت الإشعار</b><span class="faint">جرّب إشعار حتى تسمع الصوت</span></div><button type="button" class="btn sm ghost" id="testPush">جرّب</button></div>` : ''}
            </div>
            ${CREDIT}
            </div></div>`;
        bindInstall($view); bindPush($view);
        $view.querySelectorAll('[data-pref]').forEach(seg => {
            const k = seg.dataset.pref;
            const mark = () => seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === window.Prefs.get(k)));
            seg.querySelectorAll('button').forEach(b => b.onclick = () => { window.Prefs.set(k, b.dataset.v); mark(); });
            mark();
        });
        const flip = (b, on) => { b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); };
        const $m = $view.querySelector('[data-tgl="motion"]');
        $m.onclick = () => { const on = window.Prefs.get('motion') === 'off'; window.Prefs.set('motion', on ? 'on' : 'off'); flip($m, on); };
        const $s = $view.querySelector('[data-tgl="sound"]');
        $s.onclick = () => { const on = window.Prefs.get('sound') === 'off'; window.Prefs.set('sound', on ? 'on' : 'off'); flip($s, on); if (on) { try { const c = new (window.AudioContext || window.webkitAudioContext)(); splashSound(c, c.currentTime + .05); setTimeout(() => c.close(), 3000); } catch (e) { /* */ } } };
        const $p = $view.querySelector('[data-tgl="push"]');
        if ($p) $p.onclick = async () => {
            const on = pushState() !== 'on'; flip($p, on); $p.disabled = true;
            try { if (on) await pushOn(); else await pushOff(); } catch (e) { toast('تعذر تفعيل التنبيهات، جرّب مرة ثانية'); }
            route();
        };
        const $tp = document.getElementById('testPush');
        // إشعار تجربة من الجهاز نفسه: يطلع بعد ثانيتين حتى تلحق تطلع من التطبيق وتسمع الصوت مثل الإشعار الحقيقي
        if ($tp) $tp.onclick = async () => {
            try {
                const reg = await navigator.serviceWorker.ready; $tp.disabled = true; toast('بعد ثانيتين يوصلك إشعار تجربة');
                setTimeout(() => { $tp.disabled = false; reg.showNotification('\u200fإشعار تجربة', { body: '\u200fهيج راح يوصلك إشعار المحاضرة أو الإعلان', tag: 'test', lang: 'ar', dir: 'rtl',
                    icon: 'icons/icon-192.png?v=4', badge: 'icons/badge-96.png', silent: false, renotify: true, vibrate: [180, 80, 180], data: { url: './#/me' } }); }, 2000);
            } catch (e) { toast('تعذر إرسال الإشعار'); }
        };
        document.getElementById('report').onclick = () => {
            const bg = document.createElement('div'); bg.className = 'sheet-bg';
            bg.innerHTML = `<div class="sheet report"><h3>${I('chat')} الإبلاغ عن مشكلة</h3>
                <p class="faint" style="margin:4px 0 0">واجهتك مشكلة أو عندك اقتراح؟ راسلني على واتساب أو اتصل.</p>
                <span class="ltr phone">${SUPPORT_PHONE}</span>
                <div class="btns" style="margin-top:14px">
                    <a class="btn" style="flex:1" href="${esc(reportLink(st, g))}" target="_blank" rel="noopener">${I('chat')} واتساب</a>
                    <a class="btn ghost" href="tel:${SUPPORT_PHONE}">${I('phone')} اتصال</a></div></div>`;
            document.body.appendChild(bg);
            bg.addEventListener('click', e => { if (e.target === bg || e.target.closest('a')) bg.remove(); });
        };
        document.getElementById('out').onclick = () => {
            if (!confirm('تسجيل الخروج من هذا الجهاز؟')) return;
            clearStudent(); localStorage.removeItem(NAMES_PW); dropAdminNames();
            ['lab:bld:v1', 'lab:my:v1', 'lab:kit:v1'].forEach(k => localStorage.removeItem(k));   // دوائر المختبر ومقاوماته
            if (window.Lab && window.Lab.forget) window.Lab.forget();
            try { if (navigator.credentials && navigator.credentials.preventSilentAccess) navigator.credentials.preventSilentAccess().catch(() => {}); } catch (e) { /* */ } namesKey = null; namesCache = null; location.hash = '#/'; route();
        };
    }

    // ===== إشعارات الدخول للمشرف =====
    // نحفظ «بصمة ← اسم» على جهاز المشرف بس، حتى الـ Service Worker يكتب اسم الطالب بالإشعار.
    // ونعلّم اشتراك التنبيهات بهذا الجهاز كمشرف بقاعدة البيانات.
    const ADMIN_NAMES = './__admin-names.json';
    function dropAdminNames() { if ('caches' in window) caches.open('cte-admin').then(c => c.delete(ADMIN_NAMES)).catch(() => {}); }
    async function adminAlerts(list) {
        const note = () => document.getElementById('alertNote');
        if ('caches' in window) {
            const map = {}, owners = {};
            for (const g of list) for (const [n] of (namesCache[g.id] || [])) {
                const t = window.NameKey.tokens(n), hs = [await nameHash(n)];
                if (t.length > 3) hs.push(await nameHash(t.slice(0, 3).join(' ')));
                for (const h of hs) { owners[h] = (owners[h] || 0) + 1; map[h] = [n, g.name]; }
            }
            for (const h in owners) if (owners[h] > 1) delete map[h];   // اسم ثلاثي مشترك: ما نخمّن
            const c = await caches.open('cte-admin');
            await c.put(ADMIN_NAMES, new Response(JSON.stringify(map), { headers: { 'Content-Type': 'application/json' } }));
        }
        if (pushState() !== 'on') {
            if (note()) note().innerHTML = 'حتى يوصلك إشعار لمن طالب يدخل لأول مرة، فعّل <b>التنبيهات</b> من <a href="#/me">حسابي</a> وارجع لهاي الصفحة.';
            return;
        }
        const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
        if (!sub) return;
        await window.AppData.admin.pushAdmin(sub.endpoint);
        if (!note()) return;
        note().innerHTML = 'إشعارات الدخول مفعّلة على هذا الجهاز: يوصلك إشعار باسم الطالب أول ما يدخل. <button type="button" class="btn sm ghost" id="testAlert" style="margin-top:8px">جرّب الإشعار</button>';
        // التجربة: نمسح دخولك أنت من السجل ونسجله من جديد، فيعتبر «أول دخول» ويوصلك إشعار باسمك
        document.getElementById('testAlert').onclick = async e => {
            const b = e.target; b.disabled = true; b.textContent = 'جارٍ الإرسال…';
            try {
                const st = student();
                if (!st || !st.name) throw new Error('سجّل دخول بالتطبيق باسمك أولًا');
                await window.AppData.admin.dropLogin(await nameHash(st.name));
                localStorage.removeItem(LOG_KEY);
                await logVisit(true);
                toast('انرسل. لازم يوصلك إشعار باسمك خلال ثواني');
            } catch (err) { toast(err.message || 'ما انرسل'); }
            b.disabled = false; b.textContent = 'جرّب الإشعار';
        };
    }

    // ===== الكروبات والأسماء (للمشرف فقط، بكلمة مرور) =====
    const NAMES_PW = 'namesPw:v1';   // كلمة مرور الأسماء محفوظة على جهاز المشرف فقط (إذا اختار)
    let namesKey = null, namesCache = null;
    async function groups() {
        setTab(''); setHead('الكروبات والأسماء', '#/admin');
        document.body.classList.remove('gated');
        const list = sortGroups();
        if (!list.length) { $view.innerHTML = '<div class="card empty">لم تُضف الكروبات بعد</div>'; return; }
        if (!namesKey && localStorage.getItem(NAMES_PW)) {
            $view.innerHTML = '<div class="empty">جارٍ فتح القائمة…</div>';
            try { namesKey = await window.NameKey.unlock(localStorage.getItem(NAMES_PW), list); } catch (e) { localStorage.removeItem(NAMES_PW); }
        }
        if (!namesKey) {
            $view.innerHTML = `<form class="card" id="pf">
                <h3 style="margin-top:0">${I('users')} للمشرف فقط</h3>
                <p class="muted">قائمة الأسماء مشفرة. اكتب كلمة مرور المشرف لعرضها.</p>
                <label class="f"><span>كلمة المرور</span><input class="inp ltr" name="p" type="password" autocomplete="current-password" required></label>
                <label class="check" style="margin-top:10px"><input type="checkbox" name="r" ${(student() || {}).admin ? 'checked' : ''}> تذكرها على هذا الجهاز</label>
                <button class="btn block" style="margin-top:14px">عرض الأسماء</button></form>`;
            const f = document.getElementById('pf');
            f.onsubmit = async e => {
                e.preventDefault(); const btn = f.querySelector('button'); btn.disabled = true; btn.textContent = 'جارٍ الفتح…';
                try { namesKey = await window.NameKey.unlock(f.p.value, list); if (f.r.checked) localStorage.setItem(NAMES_PW, f.p.value); groups(); }
                catch (err) { toast('كلمة المرور غير صحيحة'); btn.disabled = false; btn.textContent = 'عرض الأسماء'; }
            };
            return;
        }
        if (!namesCache) {
            namesCache = {};
            for (const g of list) { try { namesCache[g.id] = await window.NameKey.decryptNames(namesKey, g.names_enc); } catch (e) { namesCache[g.id] = []; } }
        }
        // سجل الدخول: نطابق بصمات الأسماء ويا القائمة (الاسم الكامل أو أول ثلاثة)
        const seen = new Map();   // "كروب/رقم" ← صف السجل
        let logs = null, unknown = 0; const gone = [];
        try { logs = await window.AppData.admin.logins(); } catch (e) { logs = null; }
        if (logs) {
            const owners = new Map();
            for (const g of list) for (const [i, [n]] of (namesCache[g.id] || []).entries()) {
                const t = window.NameKey.tokens(n), hs = new Set([await nameHash(n)]);
                if (t.length > 3) hs.add(await nameHash(t.slice(0, 3).join(' ')));
                for (const h of hs) owners.set(h, owners.has(h) ? null : `${g.id}/${i}`);   // null = مشترك بين اثنين
            }
            for (const r of logs) {
                const who = owners.get(r.h);
                if (!who) { unknown++; if (!owners.has(r.h)) gone.push(r.h); continue; }
                const old = seen.get(who);
                seen.set(who, !old ? r : { ...r, first_at: old.first_at < r.first_at ? old.first_at : r.first_at,
                    last_at: old.last_at > r.last_at ? old.last_at : r.last_at, n: old.n + r.n, agreed_at: r.agreed_at || old.agreed_at });
            }
        }
        const seenOf = (g, i) => seen.get(`${g.id}/${i}`);
        if (logs) adminAlerts(list).catch(() => {});
        const stamp = (g, i) => {
            if (!logs) return '';
            const r = seenOf(g, i);
            if (!r) return '<small class="seen no">ما دخل</small>';
            const ok = r.agreed_at ? ` · وافق على الإخلاء: ${new Date(r.agreed_at).toLocaleString('ar-IQ')}` : ' · ما مسجلة موافقته';
            return `<small class="seen${r.agreed_at ? ' agreed' : ''}" title="أول دخول: ${esc(new Date(r.first_at).toLocaleString('ar-IQ'))} · ${r.n} زيارة${esc(ok)}">${esc(ago(r.last_at))}${r.agreed_at ? ' · وافق' : ''}</small>`;
        };
        let q = '';
        const total = list.reduce((n, g) => n + (namesCache[g.id] || []).length, 0);
        const day = Date.now() - 864e5;
        const recent = [...seen.entries()].sort((a, b) => (a[1].last_at < b[1].last_at ? 1 : -1)).slice(0, 8).map(([k, r]) => {
            const [gid, i] = k.split('/'); const g = list.find(x => String(x.id) === gid);
            return `<li><span>${esc(namesCache[gid][+i][0])}</span><small class="seen">${esc(g ? g.name.replace('كروب ', '') : '')} · ${esc(ago(r.last_at))}</small></li>`;
        }).join('');
        const logCard = logs === null
            ? `<div class="note" style="margin-top:12px">${I('lock')} سجل الدخول يظهر بعد ما تدخل <a href="#/admin">لوحة المشرف</a> بحسابك (وإذا ما يظهر بعدها، شغّل <span dir="ltr">supabase/logins.sql</span>).</div>`
            : `<div class="card login-log" style="margin-top:12px">
                <h3 style="margin:0 0 6px">${I('users')} سجل الدخول</h3>
                <div class="log-stats"><div><b>${seen.size}</b><span>دخلوا من ${total}</span></div>
                    <div><b>${[...seen.values()].filter(r => +new Date(r.last_at) > day).length}</b><span>آخر 24 ساعة</span></div>
                    <div><b>${total - seen.size}</b><span>ما دخلوا</span></div>
                    ${logs.some(r => 'agreed_at' in r) ? `<div><b>${[...seen.values()].filter(r => r.agreed_at).length}</b><span>وافقوا على الإخلاء</span></div>` : ''}</div>
                ${logs.length && !logs.some(r => 'agreed_at' in r) ? `<p class="faint" style="margin:8px 0 0">حتى تنحفظ موافقات الطلاب على إخلاء المسؤولية، شغّل <span dir="ltr">supabase/terms.sql</span>.</p>` : ''}
                ${recent ? `<p class="faint" style="margin:10px 0 4px">آخر من دخل</p><ol class="names">${recent}</ol>` : '<p class="faint">بعده محد دخل من بعد تفعيل السجل.</p>'}
                <p class="faint" id="alertNote" style="margin:8px 0 0"></p>
                ${unknown ? `<p class="faint" style="margin:6px 0 0">${unknown} دخول باسم مو موجود بالقائمة الحالية (طالب محذوف أو اسم ثلاثي مشترك).</p>` : ''}
                ${gone.length ? `<button class="btn sm ghost" id="pruneLog" style="margin-top:8px">مسح زيارات الأسماء المحذوفة (${gone.length})</button>` : ''}
                <label class="check" style="margin-top:8px"><input type="checkbox" id="notSeen"> اعرض اللي ما دخلوا بس</label></div>`;
        $view.innerHTML = `
            <div class="search">${ICON.search}<input id="q" type="search" placeholder="ابحث عن اسم طالب…" autocomplete="off"></div>
            <p class="faint" style="margin:8px 4px 0">اضغط على رمز أي طالب حتى تنسخ رسالة فيها اسمه ورمزه، وأرسلها له على الخاص.</p>
            <div id="res"></div>
            <button class="btn block" id="addSt" style="margin-top:12px">${I('users')} إضافة طالب</button>
            ${logCard}
            <div class="section-title"><h3>${I('users')} الكروبات (${list.length})</h3><span class="faint">${total} طالب</span></div>
            <div class="stack">${list.map(g => {
                const m = namesCache[g.id] || [];
                return `<details class="card group">
                    <summary><span class="gname">${esc(g.name)}</span><span class="faint">${m.length} طالب${logs ? ` · دخل ${m.filter((_, i) => seenOf(g, i)).length}` : ''}</span>${ICON.chev}</summary>
                    ${g.note ? `<p class="muted" style="margin:8px 0 0">${rich(g.note)}</p>` : ''}
                    ${m.length ? `<ol class="names">${m.map(([n, c], i) => `<li class="${logs && !seenOf(g, i) ? 'unseen' : 'seen-li'}"><span>${esc(n)}</span>${stamp(g, i)}${c ? `<button type="button" class="code" data-n="${esc(n)}" data-c="${esc(c)}" title="نسخ رسالة الدخول">${esc(c)}</button>` : ''}<button type="button" class="st-edit" data-g="${esc(g.id)}" data-i="${i}" aria-label="إدارة ${esc(n)}">${I('gear', 16)}</button></li>`).join('')}</ol>` : '<p class="faint">لا توجد أسماء</p>'}
                    <div class="btns" style="margin-top:10px"><a class="btn sm ghost" href="#/timetable/${esc(g.id)}">${I('cal')} جدوله</a></div>
                </details>`;
            }).join('')}</div>
            <div class="btns" style="margin-top:14px"><button class="btn ghost block" id="lock">قفل القائمة</button></div>`;
        const $res = document.getElementById('res');
        const ns = document.getElementById('notSeen');
        if (ns) ns.onchange = () => {
            $view.classList.toggle('only-unseen', ns.checked);
            if (ns.checked) $view.querySelectorAll('details.group').forEach(d => d.open = true);
        };
        document.getElementById('lock').onclick = () => { namesKey = null; namesCache = null; localStorage.removeItem(NAMES_PW); dropAdminNames(); groups(); };
        document.getElementById('q').oninput = e => {
            q = norm(e.target.value).replace(/ /g, '');
            if (q.length < 2) { $res.innerHTML = ''; return; }
            const hits = [];
            list.forEach(g => (namesCache[g.id] || []).forEach(([n, c], i) => { if (norm(n).replace(/ /g, '').includes(q)) hits.push([n, c, g, i]); }));
            $res.innerHTML = hits.length ? `<div class="list" style="margin-top:10px">${hits.slice(0, 40).map(([n, c, g, i]) => `<div class="row">
                <span class="body"><span class="title">${esc(n)}</span><span class="sub">${esc(g.name)}</span></span>
                ${c ? `<button type="button" class="code" data-n="${esc(n)}" data-c="${esc(c)}" title="نسخ رسالة الدخول">${esc(c)}</button>` : ''}<button type="button" class="st-edit" data-g="${esc(g.id)}" data-i="${i}" aria-label="إدارة ${esc(n)}">${I('gear', 16)}</button></div>`).join('')}</div>`
                : '<div class="card empty" style="margin-top:10px">لا توجد نتائج</div>';
        };
        document.getElementById('addSt').onclick = () => studentSheet(list);
        const pr = document.getElementById('pruneLog');
        if (pr) pr.onclick = async () => {
            if (!confirm(`مسح ${gone.length} زيارة لأسماء مو موجودة بالقائمة؟ ما تنرجع.`)) return;
            pr.disabled = true; pr.textContent = 'جارٍ المسح…';
            try { await window.AppData.admin.dropLogins(gone); toast('انمسحت'); groups(); }
            catch (e) { toast(e.message); pr.disabled = false; }
        };
        // نسخ رسالة الدخول لطالب، وإدارة الطالب (onclick حتى ما يتكرر مع كل رسم للصفحة)
        $view.onclick = async e => {
            const ed = e.target.closest('button.st-edit');
            if (ed) { const g = list.find(x => String(x.id) === ed.dataset.g); if (g) studentSheet(list, g, +ed.dataset.i); return; }
            const b = e.target.closest('button.code'); if (!b) return;
            copyLoginMsg(b.dataset.n, b.dataset.c);
        };
    }
    const loginMsg = (n, c) => `أهلًا ${n.split(' ')[0]}\nرابط تطبيق CTE: ${location.origin}${location.pathname}\nادخل باسمك: ${n}\nورمزك الشخصي: ${c}\nلا تنطي الرمز لأحد.`;
    async function copyLoginMsg(n, c) {
        const msg = loginMsg(n, c);
        try { await navigator.clipboard.writeText(msg); toast('تم نسخ رسالة ' + n.split(' ')[0]); }
        catch (err) { prompt('انسخ الرسالة:', msg); }
    }

    // ===== إدارة الطلاب: إضافة، حذف، رمز جديد =====
    // البصمات مجموعة (ما يهم ترتيبها)، فنشيل بصمتي الطالب أو نضيفها بدون ما نعيد حساب الكروب كله
    const sameKey = (a, b) => a && b && a[0] === b[0];
    async function writeNames(g, names, dropKeys, addKeys) {
        let keys = (g.keys || []).filter(k => !(dropKeys || []).some(d => sameKey(k, d)));
        if ((dropKeys || []).length && keys.length === (g.keys || []).length) {
            // البصمة القديمة ما لكيناها (قائمة قديمة أو مو متطابقة): نعيد حساب الكروب كله حتى نضمن الحذف
            toast('جارٍ إعادة تجهيز بصمات الكروب، ثواني…');
            keys = []; for (const [n, c] of names) keys.push(await window.NameKey.keys(n, c));
        } else keys = keys.concat(addKeys || []);
        const enc = await window.NameKey.encryptNames(namesKey, names);
        await window.AppData.admin.saveNames(g.id, keys, enc);
        g.keys = keys; g.names_enc = enc; namesCache[g.id] = names;
        // إذا الطالب مشرف، نحدّث بصمات المشرفين حتى ما تروح صلاحيته
        const adm = DB.admins || [];
        if ((dropKeys || []).length && adm.some(k => dropKeys.some(d => sameKey(k, d)))) {
            const next = adm.filter(k => !dropKeys.some(d => sameKey(k, d))).concat(addKeys || []);
            await window.AppData.admin.saveAdmins(next); DB.admins = next;
        }
    }
    function studentSheet(list, g0, idx) {
        const editing = !!g0, [n0, c0] = editing ? namesCache[g0.id][idx] : ['', ''];
        const bg = document.createElement('div'); bg.className = 'sheet-bg';
        bg.innerHTML = editing
            ? `<div class="sheet"><h3>${esc(n0)}</h3><p class="faint" style="margin:0 0 12px">${esc(g0.name)} · الرمز الحالي <b class="ltr">${esc(c0 || '-')}</b></p>
                <div class="stack">
                    <button class="btn block" id="stCopy">نسخ رسالة الدخول</button>
                    <button class="btn ghost block" id="stCode">إنشاء رمز جديد</button>
                    <button class="btn danger block" id="stDel">حذف الطالب</button>
                    <button class="btn ghost block" id="stX">إلغاء</button></div></div>`
            : `<form class="sheet" novalidate><h3>إضافة طالب</h3>
                <label class="f"><span>الاسم الثلاثي أو الرباعي *</span><input class="inp" name="n" autocomplete="off" placeholder="مثال: علي حسين كاظم جاسم"></label>
                <label class="f"><span>الكروب *</span><select class="inp" name="g">${list.map(g => `<option value="${esc(g.id)}">${esc(g.name)}</option>`).join('')}</select></label>
                <label class="f"><span>الرمز الشخصي</span><span style="display:flex;gap:8px"><input class="inp ltr" name="c" maxlength="6" style="flex:1;letter-spacing:3px;text-transform:uppercase" value="${window.NameKey.genCode()}">
                    <button type="button" class="btn ghost" id="stGen">رمز ثاني</button></span></label>
                <div class="btns" style="margin-top:16px"><button class="btn" type="submit" style="flex:1">إضافة</button><button class="btn ghost" type="button" id="stX">إلغاء</button></div></form>`;
        document.body.appendChild(bg);
        const close = () => bg.remove();
        bg.addEventListener('click', e => { if (e.target === bg) close(); });
        bg.querySelector('#stX').onclick = close;
        const busy = (b, t) => { bg.querySelectorAll('button').forEach(x => x.disabled = !!t); if (t) b.textContent = t; };
        const done = (n, c, title) => {
            route();
            const d = document.createElement('div'); d.className = 'sheet-bg';
            d.innerHTML = `<div class="sheet"><h3>${esc(title)}</h3><p style="margin:0 0 4px">${esc(n)}</p>
                <p class="faint" style="margin:0 0 12px">الرمز: <b class="ltr" style="letter-spacing:2px">${esc(c)}</b></p>
                <div class="stack"><button class="btn block" id="dCopy">نسخ رسالة الدخول</button><button class="btn ghost block" id="dX">تم</button></div></div>`;
            document.body.appendChild(d);
            d.querySelector('#dCopy').onclick = () => copyLoginMsg(n, c);
            d.querySelector('#dX').onclick = () => d.remove();
            d.addEventListener('click', e => { if (e.target === d) d.remove(); });
        };
        if (editing) {
            bg.querySelector('#stCopy').onclick = () => copyLoginMsg(n0, c0);
            bg.querySelector('#stDel').onclick = async e => {
                if (!confirm(`حذف ${n0} من ${g0.name}؟\nما راح يكدر يسجل دخول بعد.`)) return;
                busy(e.target, 'جارٍ الحذف…');
                try {
                    const names = namesCache[g0.id].filter((_, i) => i !== idx);
                    await writeNames(g0, names, [await window.NameKey.keys(n0, c0)], []);
                    close(); toast(`انحذف ${n0.split(' ')[0]}`); route();
                } catch (err) { toast(err.message); close(); }
            };
            bg.querySelector('#stCode').onclick = async e => {
                if (!confirm(`إنشاء رمز جديد لـ ${n0}؟\nالرمز القديم يوقف، ولازم ترسله الرمز الجديد.`)) return;
                busy(e.target, 'جارٍ الإنشاء…');
                try {
                    const c = window.NameKey.genCode(), names = namesCache[g0.id].slice();
                    names[idx] = [n0, c];
                    await writeNames(g0, names, [await window.NameKey.keys(n0, c0)], [await window.NameKey.keys(n0, c)]);
                    close(); done(n0, c, 'الرمز الجديد');
                } catch (err) { toast(err.message); close(); }
            };
            return;
        }
        const f = bg.querySelector('form');
        bg.querySelector('#stGen').onclick = () => { f.c.value = window.NameKey.genCode(); };
        f.onsubmit = async e => {
            e.preventDefault();
            const n = f.n.value.trim().replace(/\s+/g, ' '), c = window.NameKey.normCode(f.c.value), g = list.find(x => String(x.id) === f.g.value);
            const t = window.NameKey.tokens(n);
            if (t.length < 3) return toast('اكتب الاسم الثلاثي على الأقل');
            if (c.length !== 6) return toast('الرمز لازم 6 حروف وأرقام');
            if (/[01OIL]/.test(c)) return toast('تجنب الحروف المتشابهة (0 و O و 1 و I و L)، أو اضغط «رمز ثاني»');
            // نفس الاسم موجود؟
            for (const x of list) for (const [m] of (namesCache[x.id] || [])) {
                const tm = window.NameKey.tokens(m);
                if (tm.join('') === t.join('')) return toast(`الاسم موجود من قبل بـ ${x.name}`);
                if (tm.slice(0, 3).join('') === t.slice(0, 3).join('') && !confirm(`أكو طالب بنفس الاسم الثلاثي: ${m} (${x.name}).\nالاثنين لازم يدخلون بالاسم الرباعي. تكمل؟`)) return;
            }
            busy(f.querySelector('[type=submit]'), 'جارٍ الإضافة…');
            try {
                await writeNames(g, (namesCache[g.id] || []).concat([[n, c]]), [], [await window.NameKey.keys(n, c)]);
                close(); done(n, c, `انضاف إلى ${g.name}`);
            } catch (err) { toast(err.message); close(); }
        };
        setTimeout(() => f.n.focus(), 50);
    }

    // ===== الجدول =====
    function timetable(groupId) {
        setTab('timetable'); setHead('الجدول الأسبوعي');
        const gs = sortGroups();
        let gid = groupId && byId(DB.groups, groupId) ? groupId : (myGroup() ? myGroup().id : '');
        const today = new Date().getDay();
        let day = DAYS.some(d => d[0] === today) ? today : DAYS[0][0];
        $view.innerHTML = `
            ${gs.length > 1 ? `<div class="chips" id="gchips"></div>` : ''}
            <div class="seg days ph-only" id="days"></div>
            <div id="classes" class="ph-only"></div>
            <div id="week" class="dk-only"></div>`;
        // بالموبايل يوم واحد تختاره من الأزرار، وعلى الكمبيوتر الأسبوع كله بثلاث أعمدة (ph-only / dk-only بالـ CSS)
        const lecN = n => n === 1 ? 'محاضرة واحدة' : n === 2 ? 'محاضرتان' : n <= 10 ? `${n} محاضرات` : `${n} محاضرة`;
        const weekHtml = () => !DB.timetable.length ? '<div class="card empty">لم يُضف الجدول بعد</div>'
            : `<div class="week">${DAYS.map(([d, n]) => {
                const l = classesOf(d, gid);
                return `<section class="wk-day${d === today ? ' on' : ''}">
                    <div class="section-title"><h3>${n}${d === today ? '<span class="badge">اليوم</span>' : ''}</h3>${l.length ? `<span class="faint">${lecN(l.length)}</span>` : ''}</div>
                    ${l.length ? `<div class="list">${l.map(classRow).join('')}</div>` : '<div class="card empty wk-none">لا توجد محاضرات</div>'}</section>`;
            }).join('')}</div>`;
        function draw() {
            const $g = document.getElementById('gchips');
            if ($g) {
                $g.innerHTML = `<button data-g="" class="${gid ? '' : 'on'}">كل الدفعة</button>` + gs.map(g => `<button data-g="${esc(g.id)}" class="${String(g.id) === String(gid) ? 'on' : ''}">${esc(g.name)}</button>`).join('');
                $g.querySelectorAll('button').forEach(b => b.onclick = () => { gid = b.dataset.g; draw(); });
            }
            const $d = document.getElementById('days');
            $d.innerHTML = DAYS.map(([d, n]) => `<button data-d="${d}" class="${d === day ? 'on' : ''}">${n}${d === today ? '<i class="dot"></i>' : ''}</button>`).join('');
            $d.querySelectorAll('button').forEach(b => b.onclick = () => { day = +b.dataset.d; draw(); });
            const list = classesOf(day, gid);
            document.getElementById('classes').innerHTML = !DB.timetable.length ? '<div class="card empty">لم يُضف الجدول بعد</div>'
                : list.length ? `<div class="list">${list.map(classRow).join('')}</div>` : `<div class="card empty">لا توجد محاضرات يوم ${dayName(day)}</div>`;
            document.getElementById('week').innerHTML = weekHtml();
        }
        draw();
    }

    // ===== القاعات =====
    // ===== خريطة الجامعة: اضغط البناية ← اختار الطابق ← القاعة =====
    // مواقع البنايات على الصورة (img/campus.webp، 1119×896)، والطوابق 5 بكل بناية
    const CAMPUS = { w: 1119, h: 896 };
    const BLDS = [
        { id: 'A', role: 'العمادة', pts: '590,318 960,318 965,508 590,508', chip: [775, 452] },
        { id: 'B', role: 'مختبرات', note: 'خلف البناية A ومتصلة بيها', pts: '550,182 940,182 940,318 550,318', chip: [760, 272], letter: [760, 214] },
        { id: 'C', role: 'مختبرات', pts: '153,62 460,40 460,165 153,172', chip: [311, 140] },
        { id: 'D', role: 'قسم الهندسة', pts: '500,18 805,18 833,40 833,152 500,152', chip: [665, 120] }
    ];
    const FLOORS = 5, FLOOR_NAMES = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس'];
    const floorName = n => `الطابق ${FLOOR_NAMES[n - 1] || n}`;
    // بناية وطابق القاعة من بياناتها: «بناية D» و«الطابق الخامس»، أو من الاسم مثل D502
    function hallLoc(h) {
        const code = String(h.name || '').match(/\b([A-D])\s?(\d)\d{2}\b/i);
        const b = (String(h.building || '').match(/[A-D]/i) || [])[0] || (code && code[1]) || null;
        const ft = String(h.floor || '');
        let f = +(ft.match(/\d/) || [0])[0] || FLOOR_NAMES.findIndex(n => ft.includes(n)) + 1 || (code ? +code[2] : 0);
        if (f < 1 || f > FLOORS) f = 0;
        return { b: b ? b.toUpperCase() : null, f };
    }
    const hallsIn = id => sortHalls().filter(h => hallLoc(h).b === id);
    // أزرار «إضافة قاعة» و«تعديل القاعة» للمشرف فقط: تفتح نموذج القاعة بلوحة المشرف (#/admin/halls/new/B/4 أو #/admin/halls/edit/<id>)
    const isAdmin = () => !!(student() || {}).admin;
    const cnt = n => `${n} ${n === 1 ? 'قاعة' : n === 2 ? 'قاعتان' : n <= 10 ? 'قاعات' : 'قاعة'}`;
    function campusMap(active) {
        return `<div class="campus${active ? ' focus' : ''}"${active ? ` data-zoom="${active}"` : ''}><div class="campus-in"><img src="img/campus.webp?v=1" srcset="img/campus-sm.webp?v=1 560w, img/campus.webp?v=1 1119w" sizes="(max-width: 600px) 100vw, 600px"
                width="${CAMPUS.w}" height="${CAMPUS.h}" alt="خريطة الجامعة من فوق" decoding="async">
            <svg viewBox="0 0 ${CAMPUS.w} ${CAMPUS.h}" aria-hidden="${active ? 'true' : 'false'}">
                <defs>${BLDS.map(b => `<clipPath id="bc${b.id}${active || ''}"><polygon points="${b.pts}"/></clipPath>`).join('')}</defs>
                ${BLDS.map(b => `<image class="bld-img${b.id === active ? ' on' : ''}" data-i="${b.id}" href="img/campus-sm.webp?v=1" width="${CAMPUS.w}" height="${CAMPUS.h}" clip-path="url(#bc${b.id}${active || ''})"/>`).join('')}
                ${BLDS.map(b => `<polygon class="bld${b.id === active ? ' on' : ''}" data-b="${b.id}" points="${b.pts}"/>`).join('')}
                ${BLDS.filter(b => b.letter).map(b => `<text class="bld-letter" x="${b.letter[0]}" y="${b.letter[1]}">${b.id}</text>`).join('')}
            </svg>
            ${BLDS.map(b => `<button class="bld-chip${b.id === active ? ' on' : ''}" data-b="${b.id}" style="left:${(b.chip[0] / CAMPUS.w * 100).toFixed(2)}%;top:${(b.chip[1] / CAMPUS.h * 100).toFixed(2)}%">${b.id === 'B' ? 'B · ' : ''}${esc(b.role)}</button>`).join('')}
        </div></div>`;
    }
    // تقريب ناعم على البناية: نحسب مركزها ونكبّر الخريطة حواليه (بدون فراغ على الأطراف)
    function zoomTo(campus, id) {
        const inner = campus && campus.querySelector('.campus-in'); if (!inner) return;
        const b = id && BLDS.find(x => x.id === id);
        if (!b || !(window.Prefs ? window.Prefs.motionOn() : true)) { inner.style.transform = ''; campus.classList.remove('zoomed'); return; }
        const p = b.pts.split(' ').map(s => s.split(',').map(Number));
        const xs = p.map(q => q[0]), ys = p.map(q => q[1]);
        const cx = (Math.min(...xs) + Math.max(...xs)) / 2 / CAMPUS.w * 100, cy = (Math.min(...ys) + Math.max(...ys)) / 2 / CAMPUS.h * 100;
        const s = 1.75, clamp = v => Math.min(0, Math.max(100 - 100 * s, v));
        inner.style.transform = `translate(${clamp(50 - cx * s).toFixed(2)}%, ${clamp(50 - cy * s).toFixed(2)}%) scale(${s})`;
        campus.classList.add('zoomed');
    }
    function bindCampus(root) {
        root.querySelectorAll('.campus [data-b], .bld-pills [data-b]').forEach(el => el.addEventListener('click', () => buildingSheet(el.dataset.b)));
    }
    function buildingSheet(id, floor) {
        const b = BLDS.find(x => x.id === id); if (!b || document.querySelector('.bld-bg')) return;
        const hs = hallsIn(id);
        const per = f => hs.filter(h => hallLoc(h).f === f);
        const unknown = hs.filter(h => !hallLoc(h).f);
        let cur = floor && floor >= 1 && floor <= FLOORS ? floor : ([1, 2, 3, 4, 5].find(f => per(f).length) || (unknown.length ? 0 : 1));
        document.querySelectorAll('.campus .bld, .campus .bld-chip, .campus .bld-img, .bld-pills button').forEach(el => el.classList.toggle('on', (el.dataset.b || el.dataset.i) === id));
        const map = document.querySelector('#view .campus:not([data-zoom])');
        if (map) { map.classList.add('focus'); zoomTo(map, id); }
        const bg = document.createElement('div'); bg.className = 'sheet-bg bld-bg';
        bg.innerHTML = `<div class="sheet bld-sheet" role="dialog" aria-label="البناية ${id}">
            <div class="bs-head"><span class="bs-letter">${id}</span><div><h3>البناية ${id}</h3>
                <p class="faint">${esc(b.role)}${b.note ? ` · ${esc(b.note)}` : ''} · ${FLOORS} طوابق</p></div>
                <button class="x" aria-label="إغلاق">×</button></div>
            <div class="bs-body">
                <div class="floors">${[5, 4, 3, 2, 1].map(f => `<button data-f="${f}" style="--i:${f}"><b>${f}</b>${per(f).length ? `<i>${per(f).length}</i>` : ''}</button>`).join('')}
                    ${unknown.length ? `<button data-f="0"><b>؟</b><i>${unknown.length}</i></button>` : ''}<span class="ground"></span></div>
                <div class="bs-halls"></div>
            </div></div>`;
        const remember = () => { if (/^#\/halls/.test(location.hash)) history.replaceState(null, '', `#/halls/${id}${cur ? '/' + cur : ''}`); };
        const draw = () => {
            remember();
            bg.querySelectorAll('[data-f]').forEach(x => x.classList.toggle('on', +x.dataset.f === cur));
            const list = cur ? per(cur) : unknown;
            const $h = bg.querySelector('.bs-halls'); $h.classList.remove('swap'); void $h.offsetWidth; $h.classList.add('swap');
            $h.innerHTML = `<p class="bs-floor">${cur ? floorName(cur) : 'طابق غير محدد'}</p>` + (list.length
                ? `<div class="list">${list.map(h => `<a class="row" href="#/hall/${esc(h.id)}"><span class="hall-ic">${ICON.pin}</span>
                    <span class="body"><span class="title">${esc(h.name)}</span>${h.location ? `<span class="sub">${esc(h.location)}</span>` : ''}</span>${ICON.chev}</a>`).join('')}</div>`
                : `<div class="card empty">ما مضافة قاعات بهذا الطابق بعد</div>`)
                + (isAdmin() ? `<a class="btn sm ghost" style="margin-top:10px" href="#/admin/halls/new/${id}${cur ? '/' + cur : ''}">${I('plus')} إضافة قاعة بهذا الطابق</a>` : '');
        };
        const close = () => {
            if (bg.classList.contains('closing')) return;
            const anim = window.Prefs ? window.Prefs.motionOn() : true;
            bg.classList.add('closing');
            setTimeout(() => bg.remove(), anim ? 260 : 0);
            if (map) { map.classList.remove('focus'); zoomTo(map, null); }
            document.querySelectorAll('.campus .bld, .campus .bld-chip, .campus .bld-img, .bld-pills button').forEach(el => el.classList.remove('on'));
            if (/^#\/halls\/./.test(location.hash)) history.replaceState(null, '', '#/halls');
        };
        bg.addEventListener('click', e => {
            const f = e.target.closest('[data-f]');
            if (f) { cur = +f.dataset.f; draw(); return; }
            if (e.target === bg || e.target.closest('.x')) close();
            if (e.target.closest('a.row')) bg.remove();
        });
        draw();
        setTimeout(() => { if (map && !map.isConnected) return; document.body.appendChild(bg); }, map && map.classList.contains('zoomed') ? 160 : 0);
    }

    const hallRow = h => `<a class="row" href="#/hall/${esc(h.id)}">
        <span class="hall-ic">${ICON.pin}</span>
        <span class="body"><span class="title">${esc(h.name)}</span><span class="sub">${esc(h.floor || h.location || 'الموقع غير محدد بعد')}</span></span>
        ${ICON.chev}</a>`;
    function halls(openB, openF) {
        setTab('halls'); setHead('القاعات والمختبرات');
        const mapHtml = `<div class="section-title" style="margin-top:4px"><h3>${I('map')} خريطة الجامعة</h3><span class="faint">اضغط على البناية</span></div>${campusMap()}
            <div class="bld-pills">${BLDS.map(b => `<button data-b="${b.id}"><b>${b.id}</b><span>${esc(b.role)}</span></button>`).join('')}</div>
            ${isAdmin() ? `<a class="btn ghost block" style="margin-top:12px" href="#/admin/halls/new">${I('plus')} إضافة قاعة</a>` : ''}`;
        if (!DB.halls.length) { $view.innerHTML = mapHtml + '<div class="card empty" style="margin-top:12px">لم تُضف القاعات بعد</div>'; bindCampus($view); return; }
        // تجميع حسب البناية، والقاعات بلا بناية بالأخير
        const groups = [];
        sortHalls().forEach(h => {
            const k = h.building || '';
            let g = groups.find(x => x[0] === k); if (!g) groups.push(g = [k, []]); g[1].push(h);
        });
        groups.sort((a, b) => (!a[0]) - (!b[0]) || a[0].localeCompare(b[0], 'ar'));
        $view.innerHTML = `<div class="cols"><div class="col">${mapHtml}</div><div class="col">
            <div class="search hall-search">${ICON.search}<input id="hq" type="search" placeholder="ابحث عن قاعة أو مختبر…" autocomplete="off"></div>
            <div id="hlist"></div></div></div>`;
        bindCampus($view);
        if (openB) setTimeout(() => buildingSheet(String(openB).toUpperCase(), +openF || 0), 60);
        const $q = document.getElementById('hq'), $l = document.getElementById('hlist');
        const draw = () => {
            const q = norm($q.value).replace(/ /g, '');
            const hit = h => !q || norm([h.name, h.building, h.floor].filter(Boolean).join(' ')).replace(/ /g, '').includes(q);
            const html = groups.map(([b, hs]) => [b, hs.filter(hit)]).filter(x => x[1].length)
                .map(([b, hs]) => `<div class="section-title"><h3>${I('pin')} ${esc(b || 'قاعات أخرى')}</h3></div><div class="list">${hs.map(hallRow).join('')}</div>`).join('');
            $l.innerHTML = html || '<div class="card empty">لا توجد نتائج</div>';
        };
        $q.oninput = draw; draw();
    }

    function hall(id) {
        const h = byId(DB.halls, id);
        setTab('halls');
        if (!h) { setHead('القاعة', '#/halls'); $view.innerHTML = '<div class="card empty">القاعة غير موجودة</div>'; return; }
        setHead(h.name, '#/halls');
        const here = DB.timetable.filter(c => String(c.hall_id) === String(h.id))
            .sort((a, b) => DAYS.findIndex(d => d[0] === +a.day) - DAYS.findIndex(d => d[0] === +b.day) || String(a.start_time).localeCompare(String(b.start_time)));
        const byDay = DAYS.map(([d, n]) => [n, here.filter(c => +c.day === d)]).filter(x => x[1].length);
        const c1 = `
            <section class="hero"><div class="hero-ic">${I('pin', 34)}</div>
                <h2 style="margin-top:8px">${esc(h.name)}</h2>
                ${h.building || h.floor ? `<p>${esc([h.building, h.floor].filter(Boolean).join(' · '))}</p>` : ''}</section>
            ${(() => { const L = hallLoc(h); return L.b ? `<a class="hall-map" href="#/halls/${L.b}${L.f ? '/' + L.f : ''}">${campusMap(L.b)}
                <span class="hall-map-cap">${I('pin')} البناية ${L.b}${L.f ? ` · ${floorName(L.f)}` : ''} · اضغط حتى تشوف الطابق</span></a>` : ''; })()}
            ${h.photo_url ? `<img class="hall-photo" src="${esc(safeUrl(h.photo_url))}" alt="صورة ${esc(h.name)}" loading="lazy">` : ''}`;
        const c2 = `
            ${h.location ? `<div class="card" style="margin-top:12px"><b>كيف أوصل؟</b><p style="margin:6px 0 0">${rich(h.location)}</p></div>` : ''}
            ${h.map_url ? `<a class="btn block" style="margin-top:12px" href="${esc(safeUrl(h.map_url))}" target="_blank" rel="noopener">${I('map')} فتح الموقع على الخريطة</a>` : ''}
            ${byDay.length ? `<div class="section-title"><h3>${I('cal')} المحاضرات في هذه القاعة</h3></div>
                ${byDay.map(([n, cs]) => `<p class="faint" style="margin:10px 2px 6px">${n}</p><div class="list">${cs.map(classRow).join('')}</div>`).join('')}` : ''}
            ${isAdmin() ? `<a class="btn ghost block" style="margin-top:14px" href="#/admin/halls/edit/${encodeURIComponent(h.id)}">${I('pen')} تعديل القاعة</a>` : ''}`;
        // على الكمبيوتر عمودان (إذا القاعة إلها وصف أو محاضرات)، وبالموبايل نفس الترتيب
        $view.innerHTML = c2.trim() ? `<div class="cols"><div class="col">${c1}</div><div class="col">${c2}</div></div>` : c1;
        const hm = $view.querySelector('.campus[data-zoom]');
        if (hm) setTimeout(() => zoomTo(hm, hm.dataset.zoom), 250);   // الخريطة تقرّب على بناية القاعة
    }

    // ===== تثبيت التطبيق (مثل Market OS) =====
    // أندرويد/كروم: زر يفتح نافذة التثبيت. آيفون: خطوات «إضافة إلى الشاشة الرئيسية». داخل واتساب/إنستغرام: افتحه بالمتصفح
    let installEvt = null;
    window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if (location.hash.replace(/^#\/?/, '') === '' || location.hash === '#/me') route(); });
    window.addEventListener('appinstalled', () => { installEvt = null; toast('تم تثبيت التطبيق'); });
    const UA = navigator.userAgent || '';
    const installState = () => {
        if (matchMedia('(display-mode: standalone)').matches || navigator.standalone) return 'installed';
        if (/FBAN|FBAV|Instagram|WhatsApp|Line\/|Snapchat|TikTok|Telegram/i.test(UA)) return 'inapp';
        if (installEvt) return 'ready';
        if (/iPhone|iPad|iPod/.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios';
        return 'none';
    };
    const INSTALL_HIDE = 'installHide:v1';
    function installCard() {
        const st = installState();
        if (st === 'installed') return `<div class="card install done" style="margin-top:14px">${I('check')} <span>التطبيق مثبّت على هذا الجهاز</span></div>`;
        if (st === 'none') return '';
        return `<div class="card install" style="margin-top:14px">${installBody(st)}</div>`;
    }
    function installBanner() {
        const st = installState();
        if (st === 'installed' || st === 'none' || !student()) return '';
        if (Date.now() < Number(localStorage.getItem(INSTALL_HIDE) || 0)) return '';
        return `<div class="card install banner" style="margin-top:12px">${installBody(st)}<button class="x" data-hide aria-label="ليس الآن">×</button></div>`;
    }
    function installBody(st) {
        if (st === 'inapp') return `<div class="ic">${I('download', 22)}</div><div class="body"><b>أنت فاتح التطبيق من داخل تطبيق ثاني</b>
            <p class="faint">افتحه بـ Safari أو Chrome حتى تكدر تثبته ويبقى دخولك محفوظ: اضغط ⋯ أو ⋮ ثم «فتح في المتصفح».</p>
            <button class="btn sm" data-copy>نسخ الرابط</button></div>`;
        return `<div class="ic">${I('download', 22)}</div><div class="body"><b>ثبّت التطبيق</b><p class="faint">يفتح أسرع، ويشتغل بدون إنترنت، ويبقى دخولك محفوظ.</p>
            <button class="btn sm" data-install="${st}">تثبيت</button></div>`;
    }
    function bindInstall(root) {
        root.querySelectorAll('[data-install]').forEach(b => b.onclick = async () => {
            if (b.dataset.install === 'ios') return iosSteps();
            if (!installEvt) return;
            installEvt.prompt(); const r = await installEvt.userChoice.catch(() => null); installEvt = null;
            if (r && r.outcome === 'accepted') route();
        });
        root.querySelectorAll('[data-copy]').forEach(b => b.onclick = async () => {
            try { await navigator.clipboard.writeText(location.origin + location.pathname); toast('تم نسخ الرابط'); } catch (e) { prompt('', location.origin + location.pathname); }
        });
        root.querySelectorAll('[data-hide]').forEach(b => b.onclick = () => {
            localStorage.setItem(INSTALL_HIDE, String(Date.now() + 14 * 86400000));   // يرجع يطلع بعد أسبوعين
            b.closest('.banner').remove();
        });
    }
    function iosSteps() {
        const bg = document.createElement('div'); bg.className = 'sheet-bg';
        const share = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>';
        const plus = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/></svg>';
        bg.innerHTML = `<div class="sheet"><h3 style="margin-top:0">طريقة التثبيت على الآيفون</h3>
            <div class="step-i"><span class="n">1</span><span class="si">${share}</span><div><b>اضغط زر المشاركة</b><div class="faint">بالأسفل في Safari</div></div></div>
            <div class="step-i"><span class="n">2</span><span class="si">${plus}</span><div><b>اختر «إضافة إلى الشاشة الرئيسية»</b><div class="faint">انزل بالقائمة إذا ما بان</div></div></div>
            <div class="step-i"><span class="n">3</span><span class="si">${I('check', 22)}</span><div><b>اضغط «إضافة»</b><div class="faint">وراح تطلع أيقونة التطبيق ويا تطبيقاتك</div></div></div>
            <button class="btn block" style="margin-top:14px">فهمت</button></div>`;
        bg.onclick = e => { if (e.target === bg || e.target.closest('button')) bg.remove(); };
        document.body.appendChild(bg);
    }

    // ===== التنبيهات: محاضرة جديدة أو إعلان (الإرسال من tools/push_send.mjs) =====
    // ينحفظ بقاعدة البيانات: عنوان الاشتراك اللي يصدره المتصفح + الكروب + اللغة فقط (بدون اسم)
    // ===== سجل الدخول =====
    // ينرسل بصمة SHA-256 من اسم الطالب (مو الاسم نفسه) ويا كروبه، مرة كل 30 دقيقة كحد أعلى.
    // المشرف يطابق البصمات ويا القائمة المشفرة على جهازه (صفحة الكروبات والأسماء).
    const LOG_KEY = 'loginLog:v1', LOG_EVERY = 30 * 60 * 1000;
    async function nameHash(name) {
        const t = window.NameKey.tokens(name).join('');
        const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('cte-login#' + t));
        return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
    }
    async function logVisit(force) {
        try {
            const st = student();
            if (!st || !st.name || !st.group || !CFG.supabaseUrl || !window.NameKey || !crypto.subtle) return;
            const last = +localStorage.getItem(LOG_KEY) || 0, ag = agreement();
            if (!force && Date.now() - last < LOG_EVERY && !(ag && !ag.sent)) return;
            const body = { p_h: await nameHash(st.name), p_g: String(st.group) };
            if (ag) { body.p_a = new Date(ag.at).toISOString(); body.p_v = ag.v || TERMS_V; }
            try { await rpc('log_login', body); }
            catch (e) { if (!ag) throw e; delete body.p_a; delete body.p_v; await rpc('log_login', body); }   // قاعدة بيانات قديمة بدون terms.sql: الموافقة تنرسل ويا الزيارات الجاية
            localStorage.setItem(LOG_KEY, String(Date.now()));
            if (ag && !ag.sent) localStorage.setItem(TERMS_KEY, JSON.stringify({ ...ag, sent: true }));
        } catch (e) { /* السجل اختياري: أي خطأ ما يأثر على التطبيق */ }
    }
    function ago(ts) {
        const m = Math.floor((Date.now() - new Date(ts)) / 60000);
        if (m < 2) return 'هسه';
        if (m < 60) return `قبل ${m} دقيقة`;
        if (m < 24 * 60) return `قبل ${Math.floor(m / 60)} ساعة`;
        const d = Math.floor(m / 1440);
        if (d === 1) return 'أمس';
        if (d < 7) return `قبل ${d} أيام`;
        return new Date(ts).toLocaleDateString('ar-IQ', { day: 'numeric', month: 'long' });
    }

    const PUSH_KEY = 'push:v1', PUSH_HIDE = 'pushHide:v1';
    const pushSaved = () => { try { return JSON.parse(localStorage.getItem(PUSH_KEY) || 'null') || {}; } catch (e) { return {}; } };
    function pushState() {
        if (!CFG.vapidPublic || !CFG.supabaseUrl) return 'none';
        if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window))
            return installState() === 'ios' ? 'ios' : 'none';   // آيفون: التنبيهات بس للتطبيق المثبّت
        if (Notification.permission === 'denied') return 'denied';
        return Notification.permission === 'granted' && pushSaved().on ? 'on' : 'off';
    }
    const rpc = (fn, body) => fetch(`${CFG.supabaseUrl}/rest/v1/rpc/${fn}`, {
        method: 'POST', body: JSON.stringify(body),
        headers: { apikey: CFG.supabaseKey, Authorization: `Bearer ${CFG.supabaseKey}`, 'Content-Type': 'application/json' }
    }).then(r => { if (!r.ok) throw new Error('rpc ' + r.status); });
    const b64u = s => { const b = atob((s + '==='.slice((s.length + 3) % 4)).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };
    async function pushSubscribe() {
        const reg = await Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(new Error('sw')), 8000))]);
        let sub = await reg.pushManager.getSubscription();
        if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(CFG.vapidPublic) });
        const j = sub.toJSON(), g = myGroup(), lang = window.Prefs ? window.Prefs.get('lang') : 'ar';
        await rpc('push_save', { e: j.endpoint, k: j.keys.p256dh, a: j.keys.auth, g: g ? g.name : null, l: lang });
        localStorage.setItem(PUSH_KEY, JSON.stringify({ on: true, lang, at: Date.now() }));
    }
    async function pushOn() {
        const p = await Notification.requestPermission();
        if (p !== 'granted') { toast(p === 'denied' ? 'التنبيهات مقفولة من إعدادات المتصفح' : 'ما تفعّلت التنبيهات'); return false; }
        await pushSubscribe();
        toast('تفعّلت التنبيهات');
        return true;
    }
    async function pushOff() {
        localStorage.setItem(PUSH_KEY, JSON.stringify({ on: false }));
        try {
            const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription();
            if (sub) { await rpc('push_drop', { e: sub.endpoint }).catch(() => {}); await sub.unsubscribe(); }
        } catch (e) { /* */ }
        toast('توقفت التنبيهات');
    }
    // يجدد الاشتراك إذا تغيّرت اللغة أو صار له أسبوع (الاشتراك أحيانًا يتغير من المتصفح)
    function pushRefresh() {
        const s = pushSaved();
        if (pushState() !== 'on' || !navigator.onLine) return;
        if (s.lang === (window.Prefs ? window.Prefs.get('lang') : 'ar') && Date.now() - (s.at || 0) < 7 * 86400000) return;
        pushSubscribe().catch(() => {});
    }
    const pushRowText = st => ({
        on: 'توصلك المحاضرات الجديدة والإعلانات', off: 'توصلك المحاضرات الجديدة والإعلانات',
        ios: 'ثبّت التطبيق على الشاشة الرئيسية حتى توصلك التنبيهات',
        denied: 'مقفولة من إعدادات المتصفح. فعّلها من إعدادات الموقع ثم ارجع هنا',
        none: 'هذا المتصفح ما يدعم التنبيهات'
    })[st];
    function pushBanner() {
        if (!student() || pushState() !== 'off' || Notification.permission !== 'default') return '';
        if (Date.now() < Number(localStorage.getItem(PUSH_HIDE) || 0)) return '';
        return `<div class="card install banner push" style="margin-top:12px"><div class="ic">${I('bell', 22)}</div><div class="body"><b>فعّل التنبيهات</b>
            <p class="faint">يوصلك إشعار أول ما تنزل محاضرة جديدة أو إعلان.</p><button class="btn sm" data-push-on>تفعيل</button></div>
            <button class="x" data-push-hide aria-label="ليس الآن">×</button></div>`;
    }
    function bindPush(root) {
        root.querySelectorAll('[data-push-on]').forEach(b => b.onclick = async () => {
            b.disabled = true;
            try { await pushOn(); } catch (e) { toast('تعذر تفعيل التنبيهات، جرّب مرة ثانية'); }
            route();
        });
        root.querySelectorAll('[data-push-hide]').forEach(b => b.onclick = () => {
            localStorage.setItem(PUSH_HIDE, String(Date.now() + 30 * 86400000));
            b.closest('.banner').remove();
        });
        root.querySelectorAll('[data-push]').forEach(seg => {
            const mark = () => seg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x.dataset.v === (pushState() === 'on' ? 'on' : 'off')));
            seg.querySelectorAll('button').forEach(x => x.onclick = async () => {
                if ((x.dataset.v === 'on') === (pushState() === 'on')) return;
                seg.classList.add('busy');
                try { if (x.dataset.v === 'on') await pushOn(); else await pushOff(); } catch (e) { toast('تعذر تفعيل التنبيهات، جرّب مرة ثانية'); }
                seg.classList.remove('busy'); route();
            });
            mark();
        });
    }

    // ===== سياسة الخصوصية =====
    const PRIVACY = {
        ar: { updated: 'آخر تحديث: كانون الأول 2026', items: [
            ['إخلاء المسؤولية', 'التطبيق مبادرة شخصية من الطالب منتظر محمد عباس وهو غير رسمي. الجامعة والكلية والقسم ما إلهم علاقة بيه ولا يتحملون أي مسؤولية عنه، إلى حين مراجعته من القسم والعمادة وقسم الأمن السيبراني والموافقة الرسمية عليه. والمرجع الرسمي هو اللي يصدر من القسم والأساتذة.'],
            ['ماكو تتبع ولا إعلانات', 'التطبيق ما بيه أي أداة تحليلات أو تتبع أو إعلانات، وما نسجّل شنو تفتح أو شكد تقعد.'],
            ['سجل الدخول', 'لمن تدخل أو تفتح التطبيق، ينحفظ وقت آخر دخول وكروبك وعدد زياراتك، ووقت موافقتك على إخلاء المسؤولية، ويا «بصمة» من اسمك بدل الاسم نفسه. المشرف بس يكدر يشوفه، حتى يعرف منو دخل ومنو يحتاج رمزه.'],
            ['شنو ينحفظ على موبايلك', 'اسمك وكروبك حتى يبقى دخولك محفوظ، ونتائج الاختبارات، وإعداداتك (المظهر واللغة)، والدوائر اللي تبنيها بالمختبر والمقاومات اللي تصنعها. كلها تبقى على جهازك بس. وإذا وافقت المتصفح يحفظ الرمز، ينحفظ بمدير كلمات المرور مالته.'],
            ['شنو بقاعدة البيانات', 'المحاضرات والجدول والقاعات والإعلانات. أسماء الطلاب ما تنحفظ كنص: ينحفظ بس «بصمة» من الاسم والرمز (ما تنرجع للاسم)، وقائمة الأسماء مشفّرة بكلمة مرور المشرف، فما يقراها غيره.'],
            ['الرمز الشخصي', 'رمزك ما ينرسل لأي مكان. التطبيق يتحقق منه على موبايلك نفسه. لا تنطيه لأحد.'],
            ['التنبيهات', 'إذا فعّلتها، ينحفظ عنوان إشعار يصدره متصفحك، ويا اسم كروبك ولغة التطبيق، بدون اسمك. تكدر تطفيها بأي وقت من الإعدادات وينمسح العنوان.'],
            ['الإبلاغ عن مشكلة', 'الرسالة تنفتح بواتساب جاهزة، وبيها اسمك وكروبك ونوع موبايلك ونسخة التطبيق. أنت تقرر ترسلها لو لا.'],
            ['الخدمات المستعملة', 'الموقع على GitHub Pages، والبيانات والملفات على Supabase. مثل أي موقع، هاي الخدمات تشوف عنوان الإنترنت (IP) لمن تفتح التطبيق.'],
            ['مسح بياناتك', 'تسجيل الخروج يمسح بياناتك من الموبايل. ولمسح اسمك من قائمة الدفعة، راسل المشرف على الرقم 07762525551.']
        ] },
        en: { updated: 'Last updated: December 2026', items: [
            ['Disclaimer', 'The app is a personal initiative by the student Muntadher Mohammed Abbas and is not official. The university, college and department are not affiliated with it and bear no responsibility for it, until it is reviewed and officially approved by the department, the deanship and the cybersecurity department. The official reference is what the department and the lecturers publish.'],
            ['No tracking, no ads', 'The app has no analytics, tracking or ads, and does not record what you open or for how long.'],
            ['Sign-in log', 'When you sign in or open the app, the time of your last visit, your group, your visit count and the time you accepted the disclaimer are stored with a one-way "fingerprint" of your name instead of the name itself. Only the admin can see it, to know who has signed in and who still needs their code.'],
            ['What is stored on your phone', 'Your name and group (to keep you signed in), quiz results, your settings (theme, language), and the circuits you build and resistors you make in the Lab. They stay on your device only. If you let the browser save your code, it is kept in its password manager.'],
            ['What is in the database', 'Lectures, timetable, halls and announcements. Student names are not stored as text: only a one-way "fingerprint" of name + code, and the names list is encrypted with the admin\'s password, so only the admin can read it.'],
            ['Your personal code', 'Your code is never sent anywhere. The app checks it on your own phone. Do not share it.'],
            ['Notifications', 'If you turn them on, a notification address issued by your browser is stored together with your group and app language, without your name. Turn them off anytime in Settings and the address is deleted.'],
            ['Report a problem', 'It opens a ready WhatsApp message containing your name, group, device type and app version. You decide whether to send it.'],
            ['Services used', 'The site is hosted on GitHub Pages; data and files on Supabase. Like any website, these services see your IP address when you open the app.'],
            ['Deleting your data', 'Signing out deletes your data from the phone. To remove your name from the class list, contact the admin at 07762525551.']
        ] }
    };
    const SAFETY = {
        ar: { title: 'الأمان والأذونات', sub: 'التطبيق موقع ويب يشتغل داخل المتصفح، فما يكدر يوصل لأي شي بموبايلك إلا اللي توافق عليه بنفسك.',
            perms: [['الكاميرا والمايكروفون', 0], ['موقعك الجغرافي (GPS)', 0], ['جهات الاتصال والرسائل', 0], ['الصور والملفات', 0], ['التنبيهات', 1]],
            no: 'ما يطلبها', opt: 'اختيارية، بس إذا ضغطت تفعيل',
            cards: [
                ['ما ينزل برنامج على موبايلك', 'تثبيت التطبيق على الشاشة يضيف أيقونة تفتح الموقع بس، بدون ملف APK أو برنامج. وتكدر تشيله مثل أي أيقونة.'],
                ['محمي من الاتصال بأي جهة ثانية', 'الاتصال مشفّر (HTTPS)، والتطبيق مقفول بسياسة أمان تخلي المتصفح يمنعه يتصل بأي موقع غير موقعه وقاعدة بياناته. ماكو إعلانات ولا مكتبات خارجية.'],
                ['تأكد بنفسك', 'اضغط علامة القفل جنب الرابط بالمتصفح وافتح أذونات الموقع، راح تشوف ما مسموح له شي إلا التنبيهات إذا فعّلتها. وتكدر تفحص رابط الموقع بـ VirusTotal أو Google Safe Browsing.']
            ] },
        en: { title: 'Security & permissions', sub: 'The app is a website running inside your browser, so it cannot reach anything on your phone except what you allow yourself.',
            perms: [['Camera and microphone', 0], ['Your location (GPS)', 0], ['Contacts and messages', 0], ['Photos and files', 0], ['Notifications', 1]],
            no: 'Never asked', opt: 'Optional, only if you tap Enable',
            cards: [
                ['Nothing is installed on your phone', 'Adding the app to your home screen only adds an icon that opens the site, with no APK or program. You can remove it like any icon.'],
                ['Cannot talk to anyone else', 'The connection is encrypted (HTTPS), and a security policy makes the browser block the app from contacting any site other than its own and its database. No ads, no third-party libraries.'],
                ['Check it yourself', 'Tap the lock icon next to the address in your browser and open the site permissions: nothing is allowed except notifications if you turned them on. You can also scan the site address on VirusTotal or Google Safe Browsing.']
            ] }
    };
    function privacy() {
        const en = window.Prefs && window.Prefs.get('lang') === 'en', p = PRIVACY[en ? 'en' : 'ar'], sf = SAFETY[en ? 'en' : 'ar'];
        setTab(''); setHead('سياسة الخصوصية', student() ? '#/me' : '#/');
        $view.innerHTML = `<section class="hero"><div class="hero-ic">${I('lock', 34)}</div><h2 style="margin-top:8px" class="no-i18n">${en ? 'Your privacy' : 'خصوصيتك'}</h2>
            <p class="no-i18n">${en ? 'What CTE can access, what it stores, and where.' : 'شنو يكدر يوصله CTE، وشنو يحفظ، ووين.'}</p></section>
            <div class="stack no-i18n" style="margin-top:12px" ${en ? 'dir="ltr"' : ''}>
                <div class="card safety"><b>${I('shield', 18)} ${esc(sf.title)}</b><p style="margin:6px 0 10px">${esc(sf.sub)}</p>
                    <ul class="perm-list">${sf.perms.map(([n, ok]) => `<li class="${ok ? 'opt' : 'no'}"><span>${esc(n)}</span><small>${esc(ok ? sf.opt : sf.no)}</small></li>`).join('')}</ul></div>
                ${sf.cards.map(([t, b]) => `<div class="card"><b>${esc(t)}</b><p style="margin:6px 0 0">${esc(b)}</p></div>`).join('')}
                <h3 style="margin:10px 4px 0">${en ? 'Your data' : 'بياناتك'}</h3>
                ${p.items.map(([t, b]) => `<div class="card"><b>${esc(t)}</b><p style="margin:6px 0 0">${esc(b)}</p></div>`).join('')}</div>
            <p class="faint no-i18n" style="margin:14px 4px">${p.updated}</p>`;
    }

    // ===== مؤشر الاتصال =====
    let $net = null, netTimer = 0;
    function netPill(text, kind, ms) {
        if (!$net) { $net = document.createElement('div'); $net.className = 'net-pill'; $net.setAttribute('role', 'status'); document.body.appendChild($net); }
        clearTimeout(netTimer);
        $net.className = 'net-pill show ' + kind; $net.textContent = text;
        if (ms) netTimer = setTimeout(() => $net.classList.remove('show'), ms);
    }
    window.addEventListener('offline', () => netPill('بدون إنترنت · تشوف آخر نسخة محفوظة', 'off'));
    window.addEventListener('online', async () => {
        try { await reload(); } catch (e) { /* */ }
        netPill('رجع الاتصال · تم التحديث', 'on', 2600);
    });

    // ===== حركة الظهور: عناصر الصفحة تطلع وحدة ورا الثانية (تنطفي من الإعدادات) =====
    let lastAnimated = null;
    function animateIn() {
        if (!window.Prefs || !window.Prefs.motionOn()) return;
        const key = location.hash;
        if (key === lastAnimated) return;   // تحديث البيانات بنفس الصفحة ما يعيد الحركة
        lastAnimated = key;
        let i = 0;
        const items = [];
        const add = el => {
            if (el.matches('.ph-only, .dk-only')) { if (el.getClientRects().length) [...el.children].forEach(add); }   // أغلفة تبين بحجم شاشة واحد: بس الظاهرة
            else if (el.matches('.cols, .col')) [...el.children].forEach(add);
            else if (el.matches('.list, .grid, .stack, .week')) [...el.children].slice(0, 10).forEach(c => items.push(c));
            else items.push(el);
        };
        [...$view.children].forEach(add);
        items.slice(0, 16).forEach(el => { el.style.setProperty('--d', (i++ * 40) + 'ms'); el.classList.remove('rise'); void el.offsetWidth; el.classList.add('rise'); });
    }

    // ===== البدء =====
    // الطالب المحذوف من القائمة (أو اللي تغيّر رمزه) يطلع تلقائيًا، واللي انتقل لكروب ثاني يتحدث كروبه
    function checkStudent() {
        const st = student();
        if (!st || !DB.groups.length || DB.fromSeed || !window.NameKey) return;
        const g = st.k ? window.NameKey.owner(st.k, DB.groups) : null;
        if (g) { if (String(g.id) !== String(st.group)) saveStudent({ ...st, group: g.id }); return; }
        clearStudent(); localStorage.removeItem(LOG_KEY); namesKey = null; namesCache = null;
        setTimeout(() => toast(st.k ? 'انتهى دخولك: اسمك مو موجود بالقائمة أو تغيّر رمزك. راجع ممثل الدفعة.' : 'سجّل دخولك مرة ثانية باسمك ورمزك.', 6000), 400);
    }
    async function reload() {
        const r = await window.AppData.load(d => { DB = d; window.I18n && I18n.data(DB); checkStudent(); route(); });
        DB = r.data; offline = r.offline;
        checkStudent();
        window.I18n && I18n.data(DB);
        route();
        if (!navigator.onLine) netPill('بدون إنترنت · تشوف آخر نسخة محفوظة', 'off');
        setTimeout(pushRefresh, 3000);
        setTimeout(logVisit, 2000);
    }
    // إذا صار خطأ بصفحة: بدل شاشة فاضية تطلع رسالة وزر يمسح النسخة المحفوظة ويجيب الجديدة
    function brokenPage() {
        $view.innerHTML = `<div class="card empty"><p>صار خطأ بفتح هاي الصفحة. غالبًا عندك نسخة قديمة من التطبيق.</p>
            <button class="btn" id="fixApp" style="margin-top:12px">تحديث التطبيق</button></div>`;
        document.getElementById('fixApp').onclick = async () => {
            try {
                if ('serviceWorker' in navigator) for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
                if ('caches' in window) for (const k of await caches.keys()) if (k !== 'cte-admin' && k !== 'lectures-files-v1') await caches.delete(k);
            } catch (e) { /* نكمل التحديث */ }
            location.reload();
        };
    }
    // لمن تنزل نسخة جديدة وتستلم الصفحة: نعيد التحميل مرة وحدة حتى تشتغل الملفات الجديدة كلها سوة
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
        let reloaded = false;
        navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloaded) { reloaded = true; location.reload(); } });
    }
    // تسجيل الـ Service Worker (كان سكربت داخل index.html، وانتقل هنا حتى تشتغل سياسة CSP بدون سكربتات داخلية)
    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
    // صوت شاشة الفتح: يتولّد بالكود (بدون ملف صوت) وواطي، ويمشي ويه الانميشن:
    // همهمة وهو ينرسم الإطار، تكّات صغيرة ويه الأرجل، نفَس خفيف ويه الومضة، ورنّة ناعمة لمن تطلع CTE.
    // المتصفح ممكن يمنع الصوت قبل أول لمسة (الآيفون دائمًا)، وهنا يبقى الانميشن بلا صوت بهدوء.
    function splashSound(ctx, at) {
        const out = ctx.createGain(); out.gain.value = 1.5; out.connect(ctx.destination);
        const tone = (type, f0, f1, t, dur, vol, lp) => {
            const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type;
            o.frequency.setValueAtTime(f0, at + t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, at + t + dur);
            g.gain.setValueAtTime(0, at + t); g.gain.linearRampToValueAtTime(vol, at + t + Math.min(.04, dur / 3)); g.gain.exponentialRampToValueAtTime(.0001, at + t + dur);
            let node = o; if (lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; o.connect(f); node = f; }
            node.connect(g); g.connect(out); o.start(at + t); o.stop(at + t + dur + .05);
        };
        tone('sawtooth', 70, 140, .1, .65, .035, 420);                                   // الإطار ينرسم
        for (let i = 0; i < 16; i++) tone('sine', 1300 + i * 45, 0, .62 + i * .03, .05, .012); // الأرجل
        const n = ctx.sampleRate * .5, buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
        const ns = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), ng = ctx.createGain();       // الومضة
        ns.buffer = buf; bp.type = 'bandpass'; bp.frequency.setValueAtTime(600, at + 1); bp.frequency.exponentialRampToValueAtTime(3000, at + 1.4); bp.Q.value = .8;
        ng.gain.setValueAtTime(0, at + 1); ng.gain.linearRampToValueAtTime(.025, at + 1.08); ng.gain.exponentialRampToValueAtTime(.0001, at + 1.5);
        ns.connect(bp); bp.connect(ng); ng.connect(out); ns.start(at + 1); ns.stop(at + 1.55);
        [[523.25, .045], [783.99, .03], [1046.5, .018]].forEach(([f, v]) => tone('sine', f, 0, 1.12, 1.3, v));   // CTE
    }
    window.SplashSound = splashSound;   // للمعاينة والاختبار
    function playSplashSound() {
        try {
            const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
            const ctx = new AC();
            const stop = () => { if (ctx.state !== 'closed') ctx.close().catch(() => {}); };
            const go = () => { if (ctx.state !== 'running') { stop(); return; }
                // الانميشن بدأ ويه رسم الصفحة، فنلحقه: اللي فات وقته ما ينعزف
                splashSound(ctx, ctx.currentTime - Math.min(performance.now() / 1000, 1)); setTimeout(stop, 3500); };
            if (ctx.state === 'running') go();
            else { ctx.resume().then(go, stop); setTimeout(() => { if (ctx.state !== 'running') stop(); }, 1500); }
        } catch (e) { /* بلا صوت */ }
    }
    // شاشة الفتح: تنشال بعد الانميشن، والضغط عليها يخلّيها تختفي فورًا
    (function () {
        const sp = document.getElementById('splash'); if (!sp) return;
        const r = document.documentElement;
        if (r.classList.contains('no-splash') || r.dataset.motion === 'off') { sp.remove(); return; }
        const gone = () => { if (sp.isConnected) sp.remove(); };
        if (window.Prefs.get('sound') !== 'off') playSplashSound();
        sp.addEventListener('animationend', e => { if (e.target === sp) gone(); });
        sp.addEventListener('click', () => { sp.classList.add('skip'); setTimeout(gone, 260); });
        setTimeout(gone, 3000);
    })();
    window.addEventListener('hashchange', route);
    window.App = { esc, rich, toast, reload, get db() { return DB; } };
    reload();
})();
