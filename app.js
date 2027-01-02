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
 * #/chat/<قسم>       المحادثة (chat.js)
 * #/admin            لوحة المشرف (admin.js)
 */
(function () {
    const CFG = window.APP_CONFIG || {};
    const $view = document.getElementById('view');
    const $title = document.getElementById('title');
    const $back = document.getElementById('back');
    let DB = { subjects: [], lectures: [], announcements: [], groups: [], halls: [], timetable: [] };
    let offline = false;
    let ready = false;   // وصل المحتوى مرة وحدة على الأقل (من الجهاز أو القاعدة)
    let gate = '';       // terms أو login: الشاشة اللي قبل الدخول، ما تنرسم من جديد فوق اللي كتبه الطالب

    // ===== أدوات =====
    const I = (n, size) => window.Icons.svg(n, size);
    const subIcon = (s, size) => I(window.Icons.has(s.icon) ? s.icon : 'book', size);
    // المجسمات (icons.js ← img/): صورة المادة حسب أيقونتها، وإذا ما إلها مجسم (أو الطالب مطفّيهن) تطلع أيقونتها
    const { pic, picOn } = window.Icons;
    const subPic = (s, size) => pic(window.Icons.picFor(s.icon), size, subIcon(s));
    const withPic = () => (picOn() ? ' with-pic' : '');
    // صفحة أو قسم فارغ: مجسم وتحته الكلام، و more أزرار أو روابط
    const blank = (name, text, more, cls) => `<div class="card empty blank${cls ? ' ' + cls : ''}">${pic(name, 124)}<p>${text}</p>${more || ''}</div>`;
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
        // نص بلا أي حرف عربي (خيار إنكليزي مثلاً): كله مقطع واحد مع علامات ترقيمه
        if (!/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(s)) {
            const a = s.search(/\S/), b = s.replace(/\s+$/, '').length;
            return a >= 0 && /[0-9A-Za-z]/.test(s) ? [[a, b]] : [];
        }
        const out = []; let m;
        AR_RUN.lastIndex = 0;
        while ((m = AR_RUN.exec(s))) {
            let a = m.index, b = m.index + m[0].length;
            for (;;) {
                while (a < b && /[\s.,:;!?…)\]}«»]/.test(s[a])) a++;   // قوس إغلاق بالبداية يعود للنص العربي قبله
                // جملة إنكليزية (3 كلمات أو أكثر) تحتفظ بنقطتها أو علامة استفهامها، وغيرها لا
                const sentence = (s.slice(a, b).match(/[A-Za-z]+/g) || []).length >= 3;
                const tail = sentence ? /[\s,:;…([{«»]/ : /[\s.,:;!?…([{«»]/;
                while (b > a && tail.test(s[b - 1])) b--;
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
                const el = document.createElement('bdi'); el.dir = 'ltr'; el.textContent = str.slice(a, b);
                // المعادلة القصيرة تنزل للسطر الثاني كاملة بدل ما تنقسم بين سطرين، ووياها القوس أو علامة الترقيم الملاصقة
                let p = a, e = b;
                if (b - a <= 36) {
                    el.className = 'fx';
                    while (p > last && /[([{«]/.test(str[p - 1])) p--;
                    while (e < str.length && /[.,:;!?…،؛؟)\]}»]/.test(str[e])) e++;
                }
                if (p > last) f.append(str.slice(last, p));
                if (p < a || e > b) { const x = document.createElement('span'); x.className = 'fxw'; x.append(str.slice(p, a), el, str.slice(b, e)); f.append(x); }
                else f.append(el);
                last = e;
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
    // الوقت حسب الإعدادات: 12 ساعة (2:30)، أو ويا ص/م، أو 24 ساعة (14:30)
    const fmtTime = t => {
        if (!t) return '';
        const [h, m] = String(t).split(':').map(Number), mm = String(m || 0).padStart(2, '0'), c = window.Prefs ? window.Prefs.get('clock') : '12', en = window.Prefs && window.Prefs.get('lang') === 'en';
        if (c === '24') return `${String(h).padStart(2, '0')}:${mm}`;
        return `${h % 12 || 12}:${mm}` + (c === '12p' ? ' ' + (h < 12 ? (en ? 'AM' : 'ص') : (en ? 'PM' : 'م')) : '');
    };
    const norm = s => String(s || '').toLowerCase().replace(/[ًٌٍَُِّْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/[ىئ]/g, 'ي').replace(/ؤ/g, 'و').replace(/ء/g, '').replace(/\s+/g, ' ').trim();   // البحث ما يفرّق بين الهمزات والتاء المربوطة
    // كلمات البحث: بدون «ال» التعريف، حتى «المتمم» يلكى «متمّم الواحد»
    const toksOf = q => norm(q).split(' ').filter(Boolean).map(k => (k.length > 4 ? k.replace(/^ال/, '') : k));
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
        Chat.forget();   // مفتاح المحادثة ورسائلها على هذا الجهاز
        try { localStorage.removeItem(STUDENT); } catch (e) { /* */ }
        document.cookie = `${COOKIE}=; max-age=0; path=/`;
    }
    const myGroup = () => { const s = student(); return (s && byId(DB.groups, s.group)) || null; };
    // المشرف اللي مو طالب (رئيس القسم أو أستاذ): يدخل ببريده وكلمة مروره من #/admin، واسمه ولقبه وصفته مكتوبين بحسابه نفسه (supabase/admin_account.sql).
    // سجله {name, title, role, admin, acc} ما بيه كروب ولا رمز: يشوف جدول الدفعة كلها، والمحادثة ما تطلعله
    const isStaff = () => !!(student() || {}).acc;
    const fullName = st => (st && st.acc ? [st.title, st.name].filter(Boolean).join(' ') : (st || {}).name || '');
    // يرجع true إذا هذا أول دخول للحساب على الجهاز. الجهاز اللي بيه طالب مسجّل يبقى مثل ما هو
    function staffIn(s) {
        const u = (s && s.user) || {}, m = u.user_metadata || {}, st = student();
        if (!m.name || (st && !st.acc)) return false;
        saveStudent({ name: String(m.name), title: String(m.title || 'الأستاذ'), role: String(m.role || ''), admin: true, acc: u.id });
        applyTabs();
        return !(st && st.acc === u.id);
    }
    function staffOut() { if (!isStaff()) return false; clearStudent(); applyTabs(); return true; }
    // كل فتحة: إذا الحساب انمسح أو انشالت صلاحيته، يطلع من التطبيق هم. وإذا النت ضعيف يبقى داخل
    async function staffCheck() {
        if (!isStaff() || !navigator.onLine) return;
        const A = window.AppData.admin;
        const kept = () => !!localStorage.getItem('lecturesAuth');   // المكتبة تمسحها بس إذا الخادم رفض الجلسة. الشبكة الضعيفة ما تمسحها
        try { if (await A.session() ? await A.isAdmin() : kept()) return; }
        catch (e) { if (kept()) return; }
        if (!staffOut()) return;
        A.signOut().catch(() => {}); route();
        toast('انتهى دخول حساب المشرف. سجّل دخولك مرة ثانية.', 6000);
    }
    const bySort = (a, b) => (a.sort ?? 999) - (b.sort ?? 999) || String(a.name).localeCompare(String(b.name), 'ar');
    const sortGroups = () => [...DB.groups].sort(bySort);
    const sortHalls = () => [...DB.halls].sort(bySort);
    // حصص يوم معيّن لكروب معيّن (الحصة بدون كروب تخص كل الدفعة)
    const classesOf = (day, gid) => DB.timetable.filter(c => +c.day === +day && (!c.group_id || !gid || String(c.group_id) === String(gid)))
        .sort((a, b) => String(a.start_time).localeCompare(String(b.start_time)));

    // الرسالة الجديدة تاخذ مكان القديمة، حتى ما ينكتبن فوق بعض
    let $toast = null, toastT = 0;
    function toast(msg, ms) {
        if ($toast) $toast.remove();
        const t = $toast = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
        document.body.appendChild(t); clearTimeout(toastT); toastT = setTimeout(() => { t.remove(); if ($toast === t) $toast = null; }, ms || 2600);
    }
    // نافذة تطلع فوق الصفحة: لوحة المفاتيح وقارئ الشاشة ينتقلون إلها، و Esc يسدها (إلا الاستمارة، حتى ما يضيع المكتوب)
    function showSheet(bg) {
        const s = bg.querySelector('.sheet'); bg.from = document.activeElement;
        s.setAttribute('role', 'dialog'); s.setAttribute('aria-modal', 'true'); s.tabIndex = -1;
        document.body.appendChild(bg); s.focus({ preventScroll: true });
    }
    document.addEventListener('keydown', e => {
        if (e.key !== 'Escape' || e.isComposing || e.defaultPrevented) return;
        const bg = [...document.querySelectorAll('body > .sheet-bg:not(.cs)')].pop();
        if (!bg || bg.querySelector('form.sheet')) return;
        const from = bg.from; bg.click();
        if (from && from.isConnected && from !== document.body) from.focus({ preventScroll: true });
    });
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
    function setTab(tab) {
        document.querySelectorAll('.tabbar a').forEach(a => { const on = a.dataset.tab === tab; a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
    }

    function route() {
        let out;
        try { out = routePage(); } catch (e) { console.error(e); return brokenPage(); }
        requestAnimationFrame(animateIn);
        return out;
    }
    function routePage() {
        const parts = (location.hash.replace(/^#\/?/, '') || '').split('/');
        // محاضرة انشالت ونزلت بدالها ثانية: رابطها القديم (إشعار قديم أو رابط مرسول) يفتح الجديدة
        const gi = { l: 1, dict: 2, dicttest: 2 }[parts[0]], now = window.AppData.gone.get(parts[gi]);
        if (now) { parts[gi] = now; history.replaceState(null, '', '#/' + parts.join('/')); }
        const [page, id, sub] = parts;
        $view.dataset.page = page || 'home';   // للتنسيق حسب الصفحة (مثل عرض لوحة المشرف على الكمبيوتر)
        gate = '';
        if (agreed() || ['admin', 'groups', 'privacy'].includes(page)) document.documentElement.classList.remove('first');
        if (page !== 'chat') Chat.stop();
        window.scrollTo(0, 0);
        document.querySelectorAll('.sheet-bg').forEach(x => x.remove());   // أي نافذة مفتوحة تنسد بتغيير الصفحة
        // أيقونة المشرف أعلى الصفحة: تظهر للمشرف فقط (ولوحة المشرف تبقى على الرابط #/admin)
        document.getElementById('adminBtn').hidden = !((student() || {}).admin || page === 'admin' || page === 'groups');
        const inApp = agreed() && !(!student() && DB.groups.length > 0);
        document.getElementById('setBtn').hidden = !['', 'home', 'me'].includes(page || '') || !inApp;
        document.getElementById('searchBtn').hidden = !['', 'home', 'subjects'].includes(page || '') || !inApp;
        if (page === 'news') markNewsSeen();
        newsBadge();
        if (DB.part && (page === 'admin' || page === 'groups')) return allData(page);
        if (page === 'admin') { document.body.classList.remove('gated'); setTab(''); setHead('لوحة المشرف', '#/'); return window.AdminPanel ? window.AdminPanel.render($view, DB, reload, parts.slice(1)) : loadAdmin(); }
        if (page === 'groups') return groups();
        if (page === 'privacy') return privacy();
        // إخلاء المسؤولية: لازم يوافق عليه قبل أي صفحة ثانية (مرة وحدة على كل جهاز)
        if (!agreed()) return terms();
        // باقي الصفحات للطلاب المسجلين فقط (إذا الكروبات مضافة، أو المحتوى بعده بالطريق)
        if (!student() && (DB.groups.length || !ready)) return login();
        document.body.classList.remove('gated');
        if (page === 'me' && student()) return me();
        if (page === 'settings') return settings(id);
        if (page === 'search') return search(id ? decodeURIComponent(id) : '');
        if (page === 'news') return news();
        if (page === 'chat' && isStaff()) { setTab(''); setHead('المحادثة', '#/'); $view.innerHTML = blank('bell', 'المحادثة خاصة بالطلاب.'); return; }
        if (page === 'chat') return Chat.route(id, sub);
        if (page === 'subjects') return subjects();
        // تبويب «أساسيات» القديم صار «المختبر»: الرابط القديم يفتح المختبر
        if (page === 'basics') { history.replaceState(null, '', '#/lab'); return lab([]); }
        if (page === 'lab') return lab(parts.slice(1));
        if (page === 's' && id) return subject(id, sub);
        if (page === 'l' && id) return lecture(id, sub);
        if (page === 'exam' && id) return exam(id, sub);
        if (page === 'dict' && id) return dict(id, sub);
        if (page === 'dicttest' && id) return dictTest(id, sub);
        if (page === 'timetable') return timetable(id);
        if (page === 'exams') return exams();
        if (page === 'halls') return halls(id, sub);
        if (page === 'hall' && id) return hall(id);
        return home();
    }
    // ===== صفحة تحتاج ملف من الشبكة =====
    // load() ترجع وعد، و here() تگول إذا الطالب بعده بهاي الصفحة، و has() إذا الملف اشتغل فعلًا. تبين «جارٍ التحميل»، وإذا طوّل تگول النت ضعيف.
    // وإذا ما وصل يطلع زر، وتبقى تحاول لوحدها: كل فترة، ولمن يرجع النت، ولمن يرجع الطالب للتطبيق، ولمن يضغط نفس القسم من الشريط السفلي
    let again = null;
    function need(load, here, has, text) {
        let card = false, t = 0, n = 0;
        const live = () => again === go && here();
        function go(loud) {
            if (!live()) return;
            clearTimeout(t);
            if (loud) {
                card = false; $view.innerHTML = '<div class="empty">جارٍ التحميل…</div>';
                t = setTimeout(() => { if (live()) $view.innerHTML = '<div class="empty">النت ضعيف، بعده يحمّل…</div>'; }, 6000);
            }
            load().then(() => {
                if (!live()) return;
                clearTimeout(t); again = null; lastAnimated = null;
                if (has()) route(); else brokenPage();   // وصل بس ما اشتغل: نسخة تالفة محفوظة
            }, () => {
                if (!live()) return;
                clearTimeout(t);
                if (!card) {
                    card = true; $view.innerHTML = blank('cloud', text || 'ما كمل التحميل، النت مقطوع أو ضعيف. راح تفتح الصفحة لوحدها أول ما يرجع.', '<button class="btn" id="again">إعادة المحاولة</button>');
                    document.getElementById('again').onclick = () => go(true);
                }
                t = setTimeout(go, [4000, 8000, 15000][Math.min(n++, 2)]);
            });
        }
        again = go; go(true);
    }
    const kick = () => { if (again && !document.hidden) again(); };
    window.addEventListener('online', kick);
    document.addEventListener('visibilitychange', kick);
    document.querySelector('.tabbar').addEventListener('click', e => { const a = e.target.closest('a'); if (a && again && a.hash === location.hash) again(true); });

    const loadAdmin = () => need(() => window.loadJs('admin.js'), () => /^#\/?admin\b/.test(location.hash), () => !!window.AdminPanel);
    // المختبر: ملفه وتنسيقه يتحمّلون أول مرة ينفتح (مثل لوحة المشرف)، وبعدها يشتغل بدون إنترنت. وأدوات كل مختبر بملف وحده، تنطلب لمن تنفتح (lab.js)
    let labUp = false;
    const labFiles = () => Promise.all([window.loadCss('lab.css'), window.loadJs('lab.js')]).then(() => { labUp = true; });
    function lab(parts) {
        setTab('lab');
        if (labUp && window.Lab) return window.Lab.render($view, parts, { setHead });
        setHead('المختبر', parts[0] ? '#/lab' : '');
        need(labFiles, () => /^#\/?(lab|basics)\b/.test(location.hash), () => !!window.Lab, 'ما كمل تحميل المختبر، النت مقطوع أو ضعيف. راح يفتح لوحده أول ما يرجع.');
    }

    // ===== أجزاء مشتركة =====
    // ===== أدوات المذاكرة (على هذا الجهاز بس): المحاضرات المدروسة، والمفضلة، والملاحظات =====
    const STUDIED = 'studied:v1', FAVS = 'favs:v1', NOTES = 'notes:v1', NEWS_SEEN = 'newsSeen:v1', FILES_CACHE = 'lectures-files-v1';
    const lsJSON = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
    const lsPut = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* التخزين ممتلئ */ } };
    const idList = k => { const v = lsJSON(k, []); return Array.isArray(v) ? v.map(String) : []; };
    const inList = (k, id) => idList(k).includes(String(id));
    const flipList = (k, id) => { const l = idList(k), i = l.indexOf(String(id)); if (i >= 0) l.splice(i, 1); else l.push(String(id)); lsPut(k, l); return i < 0; };
    const isStudied = id => inList(STUDIED, id), isFav = id => inList(FAVS, id);
    const notesAll = () => { const n = lsJSON(NOTES, {}); return n && typeof n === 'object' && !Array.isArray(n) ? n : {}; };
    const noteOf = id => String(notesAll()[id] || '');
    const setNote = (id, t) => { const n = notesAll(); if (String(t).trim()) n[id] = String(t).slice(0, 5000); else delete n[id]; lsPut(NOTES, n); };
    // محاضرة انشالت ونزلت بدالها ثانية (GONE بـ data.js): ملاحظات الطالب عليها ومفضلته ينتقلون للجديدة.
    // علامة «درستها» ونتيجة الاختبار ما ينتقلون، لأن الجديدة ملفاتها وأسئلتها غير
    window.AppData.gone.forEach((to, id) => {
        const n = notesAll(), f = idList(FAVS);
        if (n[id]) { n[to] = [n[id], n[to]].filter(Boolean).join('\n\n'); delete n[id]; lsPut(NOTES, n); }
        if (f.includes(id)) lsPut(FAVS, [...new Set(f.map(x => (x === id ? to : x)))]);
    });
    const absUrl = u => { try { return new URL(safeUrl(u), location.href).href; } catch (e) { return ''; } };
    const STAR_IC = '<svg class="i star" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/></svg>';
    const lecCount = n => (!n ? 'قريبًا' : n === 1 ? 'محاضرة واحدة' : n === 2 ? 'محاضرتان' : `${n} ${n <= 10 ? 'محاضرات' : 'محاضرة'}`);
    // بطاقة المادة: مجسمها واسمها وأستاذها وشكد درست منها، وتحتها زر النظري وزر العملي (الضغط على البطاقة نفسها يفتح القسمين سوة)
    const subjectCard = s => {
        const all = lecturesOf(s.id), dn = all.filter(l => isStudied(l.id)).length, url = `#/s/${esc(s.id)}`;
        const go = (tag, name, n) => `<${tag} class="sj-go${n ? '' : ' soon'}"><b>${name}</b><span>${lecCount(n)}</span></${tag.split(' ')[0]}>`;
        return `<article class="sj${withPic()}" style="--glow:${glow(s)}">${subPic(s, 116)}
            <div class="sj-tx"><h3><a href="${url}">${esc(s.name)}</a></h3>
                ${s.name_en && !(window.I18n && I18n.on) ? `<p class="en" dir="ltr">${esc(s.name_en)}</p>` : ''}
                ${s.teacher ? `<p class="tch">${esc(s.teacher)}</p>` : ''}
                ${dn ? `<div class="sj-pr"><span class="sprog" aria-hidden="true"><i style="width:${Math.round(dn / all.length * 100)}%"></i></span><span class="sprog-t">درست ${dn} من ${all.length}</span></div>` : ''}</div>
            <div class="sj-goes">${hasKinds(s) ? Object.entries(KINDS).map(([k, t]) => go(`a href="${url}/${k}"`, t, lecturesOf(s.id, k).length)).join('') : go('div', 'المحاضرات', all.length)}</div>
        </article>`;
    };
    const lectureRow = (l, inSub) => {
        const s = subjectOf(l), best = quizBest(l.id), done = isStudied(l.id), fav = isFav(l.id);
        const vid = l.num == null && l.files.some(f => fileType(f) === 'video');   // شرح فيديو بدون رقم محاضرة
        const meta = [inSub ? '' : s.name || '', s.id && hasKinds(s) && !inSub ? KINDS[lecKind(l)] : ''].filter(Boolean).map(esc).join(' · ');
        return `<a class="row lec-row${done ? ' done' : ''}" href="#/l/${esc(l.id)}">
            <span class="num" ${done ? 'aria-label="درستها"' : vid ? 'aria-label="فيديو"' : ''}>${done ? I('check') : vid ? I('play', 20) : esc(l.num ?? '•')}</span>
            <span class="body"><span class="title">${fav ? STAR_IC : ''}${esc(l.title)}${isNew(l) ? ' <span class="ann-tag new">جديد</span>' : ''}</span>
            ${l.title_en && !(window.I18n && I18n.on) ? `<span class="sub en" dir="ltr">${esc(l.title_en)}</span>` : ''}${meta ? `<span class="sub">${meta}</span>` : ''}</span>
            ${best != null ? `<span class="badge ${best >= 80 ? 'ok' : 'warn'}">${best}%</span>` : ''}
            ${ICON.chev}</a>`;
    };
    const classRow = c => {
        const s = byId(DB.subjects, c.subject_id) || {}, h = byId(DB.halls, c.hall_id), g = byId(DB.groups, c.group_id);
        const tag = h ? `a href="#/hall/${esc(h.id)}"` : 'div';
        return `<${tag} class="row cls">
            <span class="date-box time"><div class="dd">${esc(fmtTime(c.start_time))}</div><div class="mm">${esc(fmtTime(c.end_time))}</div></span>
            <span class="body"><span class="title">${esc(s.name || c.title || 'محاضرة')}${c.kind && s.id && picOn() ? ` <span class="badge">${esc(c.kind)}</span>` : ''}</span>
            <span class="sub">${[h ? `${I('pin')} ${esc(h.name)}` : c.note ? esc(c.note) : 'القاعة غير محددة', g && esc(g.name), c.teacher && esc(c.teacher), h && c.note && esc(c.note)].filter(Boolean).join(' · ')}</span></span>
            ${s.id && picOn() ? subPic(s, 44) : c.kind ? `<span class="badge">${esc(c.kind)}</span>` : ''}
            ${h ? ICON.chev : ''}</${h ? 'a' : 'div'}>`;
    };
    // تاريخ الإعلان: «اليوم» و«أمس» و«قبل 3 أيام» للأسبوع الأخير، وبعدها التاريخ الكامل
    const annAge = d => { const x = parseDate(d); if (!x) return null; const a = new Date(); a.setHours(0, 0, 0, 0); const b = new Date(x); b.setHours(0, 0, 0, 0); return Math.round((a - b) / 86400000); };
    const annWhen = d => { const n = annAge(d); return n == null ? '' : n <= 0 ? 'اليوم' : n === 1 ? 'أمس' : n === 2 ? 'قبل يومين' : n < 7 ? `قبل ${n} أيام` : fmtDate(d); };
    // إعلان تذكير الامتحان (supabase/exam_reminders.sql): رقمه exam-2027-01-05-…
    const remOf = a => (/^exam-(\d{4}-\d{2}-\d{2})-/.exec(a.id) || [])[1];
    const annTitle = a => { const d = remOf(a), n = d ? annAge(d) : -1; return n < 0 ? a.title : a.title.replace(/^باجر /, n ? '' : 'اليوم '); };
    const annCard = a => {
        const fresh = (annAge(a.created_at) ?? 99) < 3;
        return `<div class="card ann${a.pinned ? ' pinned' : remOf(a) ? ' exam' : ''}">
        <div class="ann-h"><span class="ann-ic">${I(a.pinned ? 'tack' : remOf(a) ? 'cal' : 'mega', 18)}</span>
            <div class="ann-hd"><div class="t">${esc(annTitle(a))}</div>
            <div class="d">${esc(annWhen(a.created_at))}${a.pinned ? '<span class="ann-tag pin">مثبّت</span>' : ''}${fresh ? '<span class="ann-tag new">جديد</span>' : ''}</div></div></div>
        <div class="b">${rich(a.body)}</div>${remOf(a) ? `<a class="btn sm ghost ann-go" href="#/exams">${I('cal')} كل المواعيد</a>` : ''}</div>`;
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

    const helmet = () => pic('helmet', 40, HELMET);

    // ===== الصفحات =====
    // ===== الرئيسية: محاضرتك هسه/الجاية ← محاضرات اليوم ← الإعلانات (الأقسام كلها بالشريط السفلي) =====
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
        return `<div class="next${n.now ? ' live' : ''}${s.id ? withPic() : ''}" id="nextCard"${s.id ? ` style="--glow:${glow(s)}"` : ''}>
            <div class="next-top"><span class="lbl">${n.now ? '<i class="dot"></i>' : I('cal')} ${esc(n.label)}</span>
                <span class="ltr time">${fmtTime(c.start_time)} — ${fmtTime(c.end_time)}</span></div>
            ${s.id && picOn() ? subPic(s, 96) : ''}<h3>${esc(s.name || c.title || 'محاضرة')}</h3>
            <p>${[c.kind, g ? '' : (byId(DB.groups, c.group_id) || {}).name, h ? h.name : c.note || 'القاعة غير محددة', L.b ? `البناية ${L.b}${L.f ? ` · ${floorName(L.f)}` : ''}` : ''].filter(Boolean).map(esc).join(' · ')}</p>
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
        return `<div class="section-title"><h3>${I('cal')} اليوم</h3><a class="more" href="#/timetable">الجدول</a></div>
            <div class="today">${cs.map(c => {
                const s = byId(DB.subjects, c.subject_id) || {}, h = byId(DB.halls, c.hall_id), L = h ? hallLoc(h) : {};
                const cls = c === cur ? ' on' : mins(c.end_time) <= m ? ' done' : '', gn = g ? '' : String((byId(DB.groups, c.group_id) || {}).name || '').replace(/^كروب\s*/, '');
                return `<a class="tcard${cls}" href="${h ? `#/hall/${esc(h.id)}` : '#/timetable'}"><span class="tc-h"><span class="ltr t">${fmtTime(c.start_time)}</span>${s.id && picOn() ? subPic(s, 38) : ''}</span>
                    <b>${esc(s.name || c.title || 'محاضرة')}</b><span class="h">${[gn, L.b ? `البناية ${L.b}` : h ? h.name : c.kind || ''].filter(Boolean).map(esc).join(' · ')}</span></a>`;
            }).join('')}</div>`;
    }
    // ===== نزل جديد: محاضرات آخر أسبوعين اللي الطالب بعده ما شافها =====
    // العلامات على جهازه بس: 1 شافها بقائمة مادتها أو ضغط «إخفاء» (تنشال من الرئيسية)، و 2 فتحها (وتنشال كلمة «جديد» هم)
    const NEW_KEY = 'newSeen:v1', recent = l => Date.parse(l.created_at) > Date.now() - 14 * 864e5;
    const isNew = (l, below = 2) => recent(l) && (lsJSON(NEW_KEY, {})[l.id] || 0) < below && !isStudied(l.id) && quizBest(l.id) == null;
    function markNew(ids, v) {
        const old = lsJSON(NEW_KEY, {}), m = {};
        DB.lectures.filter(recent).forEach(l => { const x = Math.max(old[l.id] || 0, ids.includes(String(l.id)) ? v : 0); if (x) m[l.id] = x; });   // القديمة تطلع من السجل حتى ما يكبر
        if (JSON.stringify(m) !== JSON.stringify(old)) lsPut(NEW_KEY, m);
    }
    const newLecs = () => DB.lectures.filter(l => isNew(l, 1) && subjectOf(l).id && !window.Prefs.hidden('subjOff', subjectOf(l).id)).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
    function newStrip() {
        const by = new Map();
        newLecs().forEach(l => { const k = String(l.subject_id); by.set(k, [...(by.get(k) || []), l]); });
        if (!by.size) return '';
        const card = ls => {
            const s = subjectOf(ls[0]), n = ls.length, kind = hasKinds(s) && ls.every(l => lecKind(l) === lecKind(ls[0])) ? '/' + lecKind(ls[0]) : '';
            return `<a class="ncard" href="${n === 1 ? `#/l/${esc(ls[0].id)}` : `#/s/${esc(s.id)}${kind}`}" style="--glow:${glow(s)}">${picOn() ? subPic(s, 46) : `<span class="nic">${subIcon(s, 22)}</span>`}
                <span><b>${esc(n === 1 ? ls[0].title : s.name)}</b><small>${n === 1 ? esc(s.name) : n === 2 ? 'محاضرتان جديدتان' : `${n} ${n <= 10 ? 'محاضرات' : 'محاضرة'} جديدة`}</small></span></a>`;
        };
        return `<section class="new-sec" id="newSec"><div class="section-title"><h3>${I('spark')} نزل جديد</h3><button class="new-ok" type="button">إخفاء</button></div>
            <div class="fresh${by.size === 1 ? ' one' : ''}">${[...by.values()].map(card).join('')}</div></section>`;
    }
    // المحاضرات المفضلة بالرئيسية (تطلع بس إذا الطالب حط محاضرات بالمفضلة)
    function favStrip() {
        const ls = idList(FAVS).map(id => byId(DB.lectures, id)).filter(Boolean);
        if (!ls.length) return '';
        return `<div class="section-title"><h3>${STAR_IC} المفضلة</h3>${ls.length > 4 ? `<span class="faint">${ls.length}</span>` : ''}</div>
            <div class="list fav-list">${ls.slice(0, 4).map(l => lectureRow(l)).join('')}</div>`;
    }
    function home() {
        setTab('home'); setHead(CFG.appName || 'CTE');
        const st = student(), g = myGroup(), now = new Date();
        const anns = [...DB.announcements].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || String(b.created_at).localeCompare(String(a.created_at)));
   // بالموبايل 3 وبالكمبيوتر 6
        // على الكمبيوتر عمودان: الترحيب والمحاضرة الجاية واليوم، وجنبها الإعلانات. وبالموبايل نفس الترتيب
        const greet = !homeOn('greet') ? '' : `<div class="greet${st ? ' with-av' : ''}">${st ? `<a class="greet-av no-i18n" href="#/me" aria-label="حسابي">${Chat.myAv()}</a>` : ''}<h2>${st ? `أهلًا ب${st.acc ? esc(st.title) : engTitle(st.name)} <span class="nm"><b>${esc(firstName(st.name))}</b>${helmet()}</span>` : `أهلًا بالمهندسين ${helmet()}`}</h2>
                <div class="date">${esc(DAY_NAME(now.getDay()))} · ${now.getDate()} ${MONTHS[now.getMonth()]}${g ? ` · ${esc(g.name)}` : st && st.role ? ` · ${esc(st.role)}` : ''}</div></div>`;
        const xm = homeOn('exams') ? examHome() : '', xmTop = xm && examLeft(nextExams()[0]).d <= 7, nx = homeOn('next') ? nextCard() : '';
        const left = greet + (xmTop ? xm + nx : nx + xm) +
            (offline ? '<div class="note" style="margin-top:12px">أنت بدون إنترنت ولا توجد نسخة محفوظة بعد. افتح التطبيق مرة مع الإنترنت.</div>' : '') +
            (homeOn('today') ? todayStrip() : '') + (homeOn('new') ? newStrip() : '') + (homeOn('fav') ? favStrip() : '') + (homeOn('tips') ? installBanner() || pushBanner() : '');
        const plain = xm ? anns.filter(a => !remOf(a)) : anns, latest = plain.length ? plain : anns;
        const right = !homeOn('anns') ? '' : `<div class="section-title"><h3>${I('mega')} <span class="ph-only">آخر إعلان</span><span class="dk-only">آخر الإعلانات</span></h3>${anns.length > 1 ? `<a class="more" href="#/news">الكل (${anns.length})</a>` : ''}</div>
            ${anns.length ? `<div class="stack home-anns">${latest.slice(0, 4).map(annCard).join('')}</div>` : blank('bell', 'لا توجد إعلانات بعد')}`;
        // الأقسام المخفية من الإعدادات ما تنرسم، وإذا انخفت كلها تطلع رسالة ترجعها
        $view.innerHTML = !left.trim() && !right ? `<div class="card empty home-none">كل أقسام الرئيسية مخفية.<br><a href="#/settings/home">رجّعها من الإعدادات</a></div>`
            : left.trim() && right ? `<div class="cols home-cols"><div class="col">${left}</div><div class="col">${right}</div></div>` : `<div class="home-one">${left || right}</div>`;
        bindInstall($view); bindPush($view); Chat.faceShow();
        const $ok = $view.querySelector('.new-ok');
        if ($ok) $ok.onclick = () => { markNew(newLecs().map(l => String(l.id)), 1); document.getElementById('newSec').remove(); };
        // الإعلان الطويل يبين 3 أسطر، والضغط عليه يفتحه كامل
        $view.querySelectorAll('.home-anns .ann').forEach(c => {
            const b = c.querySelector('.b');
            if (b && b.scrollHeight > b.clientHeight + 4) { c.classList.add('more'); c.onclick = e => { if (!e.target.closest('a')) c.classList.toggle('open'); }; }
        });
    }
    // المحاضرة الجاية وعدّاد الامتحان يتحدثون كل دقيقة وأنت فاتح الرئيسية
    setInterval(() => {
        if (document.hidden) return;
        for (const [id, draw] of [['nextCard', nextCard], ['examHome', examHome]]) {
            const el = document.getElementById(id);
            if (!el) continue;
            const t = document.createElement('div'); t.innerHTML = draw();
            if (t.firstElementChild) { if (t.firstElementChild.outerHTML !== el.outerHTML) el.replaceWith(t.firstElementChild); } else el.remove();
        }
    }, 60000);

    // ===== مواعيد الامتحانات: يضيفها المشرف من لوحته (#/admin/exams)، والطالب يشوف اللي تخص كروبه =====
    const dt = (d, t) => { const [y, m, dd] = d.split('-').map(Number), [h, mi] = String(t || '0:0').split(':').map(Number); return new Date(y, m - 1, dd, h, mi || 0); };
    const examEnd = x => (x.end ? dt(x.date, x.end) : x.time ? new Date(+dt(x.date, x.time) + 2 * 36e5) : new Date(+dt(x.date) + 864e5));   // بدون وقت نهاية: ساعتين
    const myExams = () => { const g = myGroup(); return (DB.exams || []).filter(x => !x.group_id || !g || String(x.group_id) === String(g.id)); };
    const nextExams = () => { const now = new Date(); return myExams().filter(x => examEnd(x) > now); };
    const examName = x => (x.type === 'كوز' ? 'كوز' : `امتحان ${x.type || 'المادة'}`);
    // وقت الامتحان ينكتب وياه ص أو م دائمًا، لأن الامتحان ممكن يكون الصبح
    const fmtTimeX = t => { const f = fmtTime(t), en = window.I18n && I18n.on; return !t || window.Prefs.get('clock') === '24' || /[صم]$|[AP]M$/.test(f) ? f : `${f} ${+String(t).split(':')[0] < 12 ? (en ? 'AM' : 'ص') : (en ? 'PM' : 'م')}`; };
    // شكد باقي: n و unit للدائرة، و text للنص
    function examLeft(x) {
        const now = new Date(), d = Math.round((dt(x.date) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
        if (d > 1) return { d, n: d, unit: d <= 10 ? 'أيام' : 'يوم', text: d === 2 ? 'باقي يومين' : d <= 10 ? `باقي ${d} أيام` : `باقي ${d} يوم` };
        if (d === 1) return { d, n: 1, unit: 'يوم', text: 'باجر' };
        const ms = x.time ? dt(x.date, x.time) - now : null;
        if (ms == null) return { d: 0, n: 0, unit: 'اليوم', text: 'اليوم' };
        if (ms <= 0) return { d: 0, n: 0, unit: 'بدأ', text: 'بدأ الامتحان' };
        const h = Math.floor(ms / 36e5), m = Math.max(1, Math.round((ms % 36e5) / 6e4));
        return h ? { d: 0, n: h, unit: h === 1 || h > 10 ? 'ساعة' : 'ساعات', text: h === 1 ? 'اليوم · باقي ساعة' : h === 2 ? 'اليوم · باقي ساعتين' : h <= 10 ? `اليوم · باقي ${h} ساعات` : `اليوم · باقي ${h} ساعة` }
            : { d: 0, n: m, unit: 'دقيقة', text: `اليوم · باقي ${m} دقيقة` };
    }
    const hotOf = L => (L.d <= 2 ? ' hot' : L.d <= 7 ? ' warm' : '');
    const examWhen = x => { const d = dt(x.date), h = byId(DB.halls, x.hall_id); return [`<span>${DAY_NAME(d.getDay())}</span> <span>${d.getDate()} ${MONTHS[d.getMonth()]}</span>`, x.time ? `<span>الساعة ${fmtTimeX(x.time)}</span>` : '', h ? `<span>${esc(h.name)}</span>` : ''].filter(Boolean).join(' · '); };
    const examWhen2 = x => { const p = examWhen(x).split(' · '); return `<span class="ln">${p[0]}</span>${p.length > 1 ? `<span class="ln">${p.slice(1).join(' · ')}</span>` : ''}`; };
    // الدائرة: تمتلي كل ما قرب الامتحان (من 30 يوم إلى يومه)
    const examRing = L => `<span class="ring${hotOf(L)}" style="--p:${Math.round((1 - Math.min(L.d, 30) / 30) * 100)}%" aria-hidden="true"><b>${L.n || I(L.unit === 'بدأ' ? 'pen' : 'bell', 20)}</b><small>${L.unit}</small></span>`;
    function examHome() {   // بالرئيسية: الامتحان الجاي إذا باقيله شهر أو أقل
        const xs = nextExams(), x = xs[0]; if (!x) return '';
        const L = examLeft(x); if (L.d > 30) return '';
        const s = byId(DB.subjects, x.subject_id) || {}, y = xs[1], sy = y && (byId(DB.subjects, y.subject_id) || {});
        return `<a class="xm-home${hotOf(L)}" id="examHome" href="#/exams">${examRing(L)}
            <span class="body"><span class="lbl"><span>${esc(examName(x))}</span> · <span>${L.text}</span></span>
                <b class="t">${esc(s.name || 'مادة')}</b><span class="sub">${examWhen2(x)}</span>
                ${y ? `<span class="after"><span>بعده</span>: <span>${esc(sy.name || 'مادة')}</span> · <span>${examLeft(y).text}</span></span>` : ''}</span>${ICON.chev}</a>`;
    }
    function examRow(x, past) {
        const s = byId(DB.subjects, x.subject_id) || {}, d = dt(x.date), L = past ? null : examLeft(x), g = byId(DB.groups, x.group_id), h = byId(DB.halls, x.hall_id), adm = isAdmin();
        return `<div class="xm${past ? ' past' : hotOf(L)}">
            <span class="xd"><small>${DAY_NAME(d.getDay())}</small><b>${d.getDate()}</b><small>${MONTHS[d.getMonth()]}</small></span>
            <div class="body"><div class="hd"><b>${esc(s.name || 'مادة')}</b>${x.kind ? `<span class="badge">${esc(x.kind)}</span>` : ''}${L ? `<span class="badge left">${L.text}</span>` : ''}</div>
                <p class="sub"><span>${esc(examName(x))}</span>${x.time ? ` · <span>الساعة ${fmtTimeX(x.time)}</span>${x.end ? ` <span>إلى ${fmtTimeX(x.end)}</span>` : ''}` : ''}${h ? ` · <a href="#/hall/${esc(h.id)}">${esc(h.name)}</a>` : ''}${g ? ` · <span>${esc(g.name)}</span>` : ''}</p>
                ${x.note ? `<p class="note-x"><span>المطلوب</span>: <span class="no-i18n" dir="auto">${bidiRich(x.note)}</span></p>` : ''}</div>
            ${!past || adm ? `<div class="btns">${!past && s.id && examReady(s.id) ? `<a class="btn sm" href="#/exam/${esc(s.id)}">${I('trophy')} اختبار شامل</a>` : ''}${!past && s.id && dictOn(s.id) ? `<a class="btn sm ghost" href="#/dict/${esc(s.id)}">${I('dict')} القاموس</a>` : ''}${adm ? `<a class="btn sm ghost" href="#/admin/exams/edit/${encodeURIComponent(x.id)}">${I('pen')} تعديل</a>` : ''}</div>` : ''}</div>`;
    }
    function exams() {
        setTab('timetable'); setHead('مواعيد الامتحانات', '#/timetable');
        const next = nextExams(), done = myExams().filter(x => !next.includes(x)).reverse();
        const ps = pushState(), bell = ps === 'none' ? '' : ps === 'on' ? `<div class="xm-bell on">${I('check')}<span>يوصلك إشعار تذكير قبل كل امتحان بيوم</span></div>`
            : `<div class="xm-bell">${I('bell')}<span>${ps === 'off' ? 'فعّل التنبيهات حتى يوصلك تذكير قبل كل امتحان بيوم' : ps === 'denied' ? 'التنبيهات مقفولة من إعدادات المتصفح. فعّلها من إعدادات الموقع ثم ارجع هنا' : pushRowText(ps)}</span>${ps === 'off' ? '<button class="btn sm" data-push-on>تفعيل</button>' : ''}</div>`;
        $view.innerHTML = `${next.length ? `${bell}<div class="btns xm-top"><button class="btn sm ghost" id="xmCal">${I('cal')} أضف المواعيد لتقويم موبايلك</button></div>
                <div class="xm-list">${next.map(x => examRow(x)).join('')}</div>` : blank('exams', 'بعدها ما نزلت مواعيد امتحانات جاية. أول ما تنزل تلكاها هنا.')}
            ${isAdmin() ? `<a class="btn ghost block" style="margin-top:12px" href="#/admin/exams/new">${I('plus')} إضافة امتحان</a>` : ''}
            ${done.length ? `<details class="xm-done"><summary><span>امتحانات خلصت</span> <span class="faint">${done.length}</span></summary><div class="xm-list">${done.map(x => examRow(x, true)).join('')}</div></details>` : ''}`;
        bindPush($view);
        const b = document.getElementById('xmCal');
        if (b) b.onclick = () => calOpen({
            head: 'مواعيد الامتحانات بتقويمك', note: 'إذا تغيّر موعد امتحان لازم تعدله بتقويمك بنفسك.', fileHead: 'ملف واحد بكل الامتحانات',
            fileNote: 'للآيفون وتقويم الحاسبة: افتح الملف واختر إضافة الكل. بيه تذكير قبل كل امتحان بيوم وبساعتين.', gNote: 'للأندرويد: اضغط على كل امتحان واحفظه.', file: 'CTE-exams', name: 'امتحانات CTE',
            rows: next.map(x => ({ ev: examEvent(x), t: (byId(DB.subjects, x.subject_id) || {}).name || 'مادة', sub: examWhen(x) }))
        });
    }
    // حدث الامتحان بالتقويم: بوقته، أو يوم كامل إذا الساعة بعدها ما معروفة
    function examEvent(x) {
        const s = byId(DB.subjects, x.subject_id) || {}, h = byId(DB.halls, x.hall_id), pad = n => String(n).padStart(2, '0');
        const ymd = d => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`, full = d => `${ymd(d)}T${pad(d.getHours())}${pad(d.getMinutes())}00`, a = dt(x.date, x.time);
        return {
            id: 'exam-' + x.id, allDay: !x.time, start: x.time ? full(a) : ymd(a), end: x.time ? full(examEnd(x)) : ymd(new Date(+a + 864e5)), alarms: x.time ? ['-P1D', '-PT2H'] : ['-PT6H'],
            title: `${examName(x)}: ${s.name || ''}${x.kind ? ` (${x.kind})` : ''}`, loc: h ? calLoc(h) : '', desc: x.note || ''
        };
    }
    // سطر الامتحان بصفحة المادة
    function examLine(s, kind) {
        const x = nextExams().find(e => String(e.subject_id) === String(s.id) && (!kind || !e.kind || e.kind === KINDS[kind]));
        if (!x) return '';
        const L = examLeft(x);
        return `<a class="xm-line${hotOf(L)}" href="#/exams">${I('cal')}<span class="body"><b>${esc(examName(x))}</b><span class="sub">${examWhen2(x)}</span></span><span class="badge left">${L.text}</span></a>`;
    }

    function news() {
        setTab('news'); setHead('التنبيهات');
        const anns = [...DB.announcements].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || String(b.created_at).localeCompare(String(a.created_at)));
        // بالموبايل عمود واحد، وعلى الكمبيوتر عمودان كل واحد يتراكم لوحده (بلا فراغات بين البطاقات): الأحدث يمين ثم يسار وهكذا
        const half = r => `<div class="col"><div class="stack">${anns.filter((a, i) => i % 2 === r).map(annCard).join('')}</div></div>`;
        $view.innerHTML = (pushBanner() ? `<div style="margin-bottom:12px">${pushBanner()}</div>` : '') + (!anns.length ? blank('bell', 'لا توجد إعلانات بعد')
            : `<div class="stack${anns.length > 1 ? ' ph-only' : ''}">${anns.map(annCard).join('')}</div>${anns.length > 1 ? `<div class="dk-only"><div class="cols">${half(0)}${half(1)}</div></div>` : ''}`);
        bindPush($view);
    }

    // ===== المحادثة: بملف لوحدها (chat.js) =====
    // عنوان إشعارات هذا الجهاز إذا مفعّلة (حتى توصله إشعارات المحادثة)
    async function pushEndpoint() {
        if (pushState() !== 'on') return '';
        const reg = await navigator.serviceWorker.getRegistration(), sub = reg && await reg.pushManager.getSubscription();
        return sub ? sub.endpoint : '';
    }
    // المحادثة ملفها كبير (chat.js): للطالب المسجّل ينطلب من prefs.js ويجهز قبل أول رسمة، والطالب الجديد ينزل عنده بالخلفية بعد
    // أول شاشة. وإذا ما تحمّل (شبكة مقطوعة) باقي التطبيق يشتغل، و noChat هي اللي ترد لحد ما يوصل
    let chat = null;
    const chatUp = () => window.loadJs('chat.js').then(() => chat || (chat = window.CTEChat({
        $view, esc, toast, I, subIcon, glow, subjectOf, norm, ltrRuns, MONTHS, lsJSON, lsPut, setHead, setTab, student, sortGroups, iosSteps,
        pushEndpoint, pushState, pushOn, pushSave: () => pushSubscribe(),
        db: () => DB, time: t => fmtTimeX(t), shortName: n => shortName(n)
    })));
    const chatLate = () => chatUp().then(() => { Chat.badge(); Chat.faceShow(); }).catch(() => {});   // وصل بعد أول رسمة
    const plainAv = () => `<span class="av pc0" data-u="me" aria-hidden="true">${esc(shortName((student() || {}).name || '').split(' ').map(w => w[0] || '').join('\u200c'))}</span>`;
    const noChat = {
        route() {
            setTab('chat'); setHead('المحادثة');
            need(chatUp, () => /^#\/?chat\b/.test(location.hash), () => !!chat);
        },
        // المفتاح ينحفظ حتى لو الملف بعده ما وصل، وتلكاه المحادثة أول ما تشتغل
        setKey(k, a) { try { localStorage.setItem('chatKey:v1', k); if (a && a !== k) localStorage.setItem('chatKey2:v1', a); } catch (e) { /* تنطلب بصفحة المحادثة */ } },
        forget() {
            ['chatKey:v1', 'chatKey2:v1', 'chatBox:v2', 'chatBox:v1', 'chatRoom:v1', 'chatStars:v1', 'chatPush:v1'].forEach(k => { try { localStorage.removeItem(k); } catch (e) { /* */ } });
            if (window.caches) ['cte-chat', 'cte-face'].forEach(k => caches.delete(k).catch(() => {}));
        },
        myAv: plainAv,
        myFace: () => `<button type="button" class="me-face no-i18n" disabled>${plainAv()}</button>`,
        busy: () => false, pushReady: () => false
    };
    const Chat = new Proxy(noChat, { get: (o, k) => (...a) => { const f = chat ? chat[k] : o[k]; return f ? f(...a) : undefined; } });

    function subjects() {
        setTab('subjects'); setHead('المواد');
        const all = DB.subjects, subs = all.filter(x => !window.Prefs.hidden('subjOff', x.id)), off = all.length - subs.length;
        const more = off ? `<p class="faint hid-note">${off === 1 ? 'مادة وحدة مخفية' : `${off} مواد مخفية`} · <a href="#/settings/subj">الإعدادات</a></p>` : '';
        if (all.length && !subs.length) { $view.innerHTML = `<div class="card empty">كل المواد مخفية.<br><a href="#/settings/subj">رجّعها من الإعدادات</a></div>`; return; }
        $view.innerHTML = more + (subs.length ? `<div class="sj-grid">${subs.map(subjectCard).join('')}</div>` : blank('soon', 'لا توجد مواد بعد'));
    }

    function subject(id, kind) {
        const s = byId(DB.subjects, id);
        setTab('subjects');
        if (!s) { setHead('المادة', '#/subjects'); $view.innerHTML = blank('search', 'المادة غير موجودة'); return; }
        const split = hasKinds(s);
        if (!split || !KINDS[kind]) kind = null;
        setHead(kind ? `${s.name} · ${KINDS[kind]}` : s.name, '#/subjects');
        const list = l => l.length ? `<div class="list">${l.map(x => lectureRow(x, true)).join('')}</div>` : blank('soon', 'لا توجد محاضرات بعد');
        const all = lecturesOf(id), dn = all.filter(x => isStudied(x.id)).length;
        // المادة اللي إلها نظري وعملي: زرين للتبديل، وبدون نوع بالرابط يطلع القسمين
        const body = !split ? `<div class="section-title"><h3>المحاضرات</h3></div>${list(lecturesOf(id))}`
            : kind ? `<div class="seg">${Object.entries(KINDS).map(([k, t]) => `<button data-k="${k}" class="${k === kind ? 'on' : ''}">${t} (${lecturesOf(id, k).length})</button>`).join('')}</div>${list(lecturesOf(id, kind))}`
            : `<div class="cols">${Object.entries(KINDS).map(([k, t]) => `<div class="col"><div class="section-title"><h3>${t}</h3></div>${list(lecturesOf(id, k))}</div>`).join('')}</div>`;
        $view.innerHTML = `
            <section class="hero sj-hero${withPic()}" style="--glow:${glow(s)}">${subPic(s, 132)}
                <h2>${esc(s.name)}</h2>
                ${s.name_en && !(window.I18n && I18n.on) ? `<p class="en" dir="ltr">${esc(s.name_en)}</p>` : ''}
                ${s.teacher ? `<p class="muted">${esc(s.teacher)}</p>` : ''}
                ${dn ? `<div class="hero-prog"><span class="sprog"><i style="width:${Math.round(dn / all.length * 100)}%"></i></span><span>درست ${dn} من ${all.length}</span></div>` : ''}
            </section>
            ${examLine(s, kind)}
            ${subTools(s, kind)}
            <div style="--glow:${glow(s)}">${body}</div>`;
        markNew([...$view.querySelectorAll('.lec-row')].map(a => decodeURIComponent(a.getAttribute('href').split('/')[2])), 1);   // شاف القائمة: تنشال من شريط الرئيسية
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
        const saver = pYes('saver'), src = esc(safeUrl(f.url)), poster = f.poster && !saver ? esc(safeUrl(f.poster)) : '';
        return `<div class="card vid${f.tall ? ' tall' : ''}">
            <video controls playsinline preload="${poster || saver ? 'none' : 'metadata'}"${poster ? ` poster="${poster}"` : ''} src="${src}${poster || saver ? '' : '#t=0.5'}"></video>
            <div class="row file">
                <span class="ic video">فيديو</span>
                <span class="body"><span class="title">${esc(f.label || 'فيديو')}</span>${f.note ? `<span class="sub">${esc(f.note)}</span>` : ''}</span>
                <a class="btn sm ghost" href="${src}" download>تنزيل</a>
            </div></div>`;
    }
    // غلاف الملف: صورة أول صفحة منه (tools/covers.py)، وإذا ما إله غلاف أو توفير البيانات مفعّل يبقى مربع «PDF»
    function cover(f, t) {
        const tile = `<span class="ic ${t}">${t === 'other' ? 'ملف' : t.toUpperCase()}</span>`, m = /^content\/([\w-]+)\.pdf(?:\?|$)/i.exec(String(f.url || ''));
        return !m || pYes('saver') || !picOn() ? tile : `<span class="cov"><img src="img/covers/${m[1]}.webp?a=${window.Icons.ART}" alt="" width="58" decoding="async" loading="lazy"><i>PDF</i>${tile}</span>`;
    }
    document.addEventListener('error', e => { const b = e.target && e.target.tagName === 'IMG' && e.target.parentElement; if (b && b.classList.contains('cov')) b.outerHTML = b.querySelector('.ic').outerHTML; }, true);
    function fileRow(f) {
        const t = fileType(f);
        return `<div class="row file" data-url="${esc(absUrl(f.url))}">
            ${cover(f, t)}
            <span class="body"><span class="title">${esc(f.label || 'ملف')}</span>${f.note ? `<span class="sub">${esc(f.note)}</span>` : ''}<span class="saved-tag">${I('check')} محفوظ على جهازك</span></span>
            <span class="btns">
                ${t === 'pdf' ? `<a class="btn sm" href="${esc(safeUrl(f.url))}" target="_blank" rel="noopener">فتح</a>` : ''}
                <a class="btn sm ghost" href="${esc(safeUrl(f.url))}" download>تنزيل</a>
            </span></div>`;
    }

    function lecture(id, tab) {
        const l = byId(DB.lectures, id);
        setTab('subjects');
        if (!l) { setHead('المحاضرة', '#/subjects'); $view.innerHTML = blank('search', 'المحاضرة غير موجودة'); return; }
        const s = subjectOf(l);
        markNew([String(l.id)], 2);
        setHead(l.title, `#/s/${s.id}${hasKinds(s) ? '/' + lecKind(l) : ''}`);
        const quizOn = pOn('quiz') && l.quiz.length > 0;   // الطالب يكدر يخفي الاختبارات من الإعدادات، والمحاضرة اللي ما إلها أسئلة ما يبين زرها
        tab = quizOn && tab === 'quiz' ? 'quiz' : 'files';
        const tabs = [['files', `${I('file')} الملفات`], ['quiz', `${I('quiz')} الاختبار (${l.quiz.length})`]].filter(([k]) => quizOn || k !== 'quiz');
        $view.innerHTML = `
            <div class="card lec-head" style="--glow:${glow(s)}">${s.id && picOn() ? subPic(s, 84) : ''}
                <span class="badge">${esc(s.name || '')}</span>
                <h2>${l.num != null ? `المحاضرة ${esc(l.num)}: ` : ''}${esc(l.title)}</h2>
                ${l.title_en && !(window.I18n && I18n.on) ? `<div class="muted" dir="ltr" style="text-align:right">${esc(l.title_en)}</div>` : ''}
                ${l.summary ? `<p style="margin:10px 0 0;color:var(--text-2)">${rich(l.summary)}</p>` : ''}
                <div class="lec-acts">
                    <button class="lac" data-lac="fav" aria-pressed="${isFav(l.id)}">${STAR_IC}<span>${isFav(l.id) ? 'بالمفضلة' : 'أضفها للمفضلة'}</span></button>
                    <button class="lac" data-lac="done" aria-pressed="${isStudied(l.id)}">${I('check')}<span>${isStudied(l.id) ? 'درستها' : 'علّمها مدروسة'}</span></button>
                    ${l.files.some(f => fileType(f) !== 'video') ? `<button class="lac" data-lac="save" aria-pressed="false">${I('download')}<span>احفظها بالجهاز</span></button>` : ''}
                    ${dictOn(s.id) ? `<a class="lac" id="lacDict" hidden href="#/dict/${esc(s.id)}/${esc(l.id)}">${I('dict')}<span>المصطلحات</span></a>` : ''}
                </div>
            </div>
            ${tabs.length > 1 ? `<div class="seg">${tabs.map(([k, t]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${t}</button>`).join('')}</div>` : ''}
            <div id="tab"></div>`;
        $view.querySelectorAll('.seg button').forEach(b => b.onclick = () => history.replaceState(null, '', `#/l/${l.id}/${b.dataset.t}`) || lecture(id, b.dataset.t));
        bindLecActs(l);
        // يبين الزر بس إذا المحاضرة إلها مصطلحات بالقاموس
        const $dl = document.getElementById('lacDict');
        if ($dl) loadDict().then(() => {
            const n = dictOf(s.id).filter(t => t.l !== 'q' && t.l.includes(String(l.id))).length;
            if (n) { $dl.querySelector('span').textContent = `المصطلحات (${n})`; $dl.hidden = false; }
        }).catch(() => {});
        const $t = document.getElementById('tab');
        if (tab === 'quiz') { $t.className = 'narrow'; return quiz($t, l); }
        // الفيديوهات فوق، وتحتها ملفات الـ PDF والعروض
        const vids = l.files.filter(f => fileType(f) === 'video'), docs = l.files.filter(f => fileType(f) !== 'video');
        // وعلى الكمبيوتر: الفيديو بعمود والملفات جنبه
        const docsHtml = docs.length ? `<div class="list">${docs.map(fileRow).join('')}</div>${docs.some(f => fileType(f) === 'pptx') ? '<p class="faint" style="margin-top:10px">ملفات PowerPoint تُنزَّل وتُفتح ببرنامج العروض.</p>' : ''}` : '';
        const notes = `<div class="card lec-notes"><h4>${I('pen')} ملاحظاتي</h4>
            <textarea class="inp" rows="3" maxlength="5000" dir="auto" data-note placeholder="اكتب ملاحظاتك عن هاي المحاضرة… تنحفظ على جهازك بس" aria-label="ملاحظاتي"></textarea><span class="faint note-st" data-note-st></span></div>`;
        $t.innerHTML = vids.some(f => f.tall)   // فيديو عمودي: على الكمبيوتر الملفات والملاحظات جنبه بدل ما تنزل جوّه
            ? `<div class="cols tall"><div class="col">${vids.map(videoCard).join('')}</div><div class="col lec-docs">${docsHtml}${notes}</div></div>`
            : (!l.files.length ? blank('soon', 'لم تُرفع ملفات لهذه المحاضرة بعد')
            : vids.length && docs.length ? `<div class="cols"><div class="col">${vids.map(videoCard).join('')}</div><div class="col lec-docs">${docsHtml}</div></div>`
                : vids.map(videoCard).join('') + docsHtml) + notes;
        markSaved($t);
        // الملاحظات تنحفظ وأنت تكتب
        const $n = $t.querySelector('[data-note]'), $ns = $t.querySelector('[data-note-st]');
        $n.value = noteOf(l.id);
        let nt = 0;
        $n.oninput = () => { clearTimeout(nt); nt = setTimeout(() => { setNote(l.id, $n.value); $ns.textContent = 'انحفظت'; setTimeout(() => { if ($ns.isConnected) $ns.textContent = ''; }, 1500); }, 400); };
    }
    // الملفات المحفوظة على الجهاز (بعد ما تنفتح مرة، أو بزر «احفظها بالجهاز») تاخذ علامة
    function markSaved(root) {
        if (!('caches' in window)) return;
        caches.open(FILES_CACHE).then(c => Promise.all([...root.querySelectorAll('.row.file[data-url]')].map(r => c.match(r.dataset.url).then(hit => { r.classList.toggle('saved', !!hit); })))).catch(() => {});
    }
    // أزرار المحاضرة: المفضلة، ودرستها، وحفظ ملفاتها حتى تنفتح بدون إنترنت (الفيديو يحتاج إنترنت دائمًا)
    function bindLecActs(l) {
        const box = $view.querySelector('.lec-acts');
        if (!box) return;
        const docs = l.files.filter(f => fileType(f) !== 'video').map(f => absUrl(f.url)).filter(Boolean);
        const set = (k, on, label) => { const b = box.querySelector(`[data-lac="${k}"]`); if (!b) return; b.setAttribute('aria-pressed', String(on)); b.querySelector('span').textContent = label; };
        const saveState = () => {
            if (!('caches' in window) || !docs.length) return;
            caches.open(FILES_CACHE).then(c => Promise.all(docs.map(u => c.match(u)))).then(h => { const all = h.every(Boolean); set('save', all, all ? 'محفوظة بالجهاز' : 'احفظها بالجهاز'); }).catch(() => {});
        };
        saveState();
        box.onclick = async e => {
            const b = e.target.closest('[data-lac]');
            if (!b || b.disabled) return;
            const k = b.dataset.lac;
            if (k === 'fav') { const on = flipList(FAVS, l.id); set('fav', on, on ? 'بالمفضلة' : 'أضفها للمفضلة'); toast(on ? 'انضافت للمفضلة، وتلكاها بالرئيسية' : 'انشالت من المفضلة'); }
            else if (k === 'done') { const on = flipList(STUDIED, l.id); set('done', on, on ? 'درستها' : 'علّمها مدروسة'); if (on) toast('عاشت إيدك! انعلّمت مدروسة'); }
            else if (k === 'save') {
                if (!('caches' in window)) { toast('المتصفح ما يدعم الحفظ بالجهاز'); return; }
                const c = await caches.open(FILES_CACHE);
                if (b.getAttribute('aria-pressed') === 'true') {
                    if (!confirm('تحذف ملفات هاي المحاضرة من جهازك؟ تكدر تحفظها مرة ثانية.')) return;
                    await Promise.all(docs.map(u => c.delete(u)));
                    toast('انحذفت من الجهاز');
                } else {
                    b.disabled = true;
                    try {
                        for (let i = 0; i < docs.length; i++) {
                            b.querySelector('span').textContent = `جارٍ الحفظ ${i + 1} من ${docs.length}…`;
                            if (await c.match(docs[i])) continue;
                            const r = await fetch(docs[i]);
                            if (!r.ok) throw new Error(r.status);
                            await c.put(docs[i], r);
                            const me = new URL(docs[i]);   // نسخة أقدم من نفس الملف (رقم ?v= مختلف) ما تبقى تاخذ مساحة
                            for (const k of await c.keys()) { const u = new URL(k.url); if (u.origin === me.origin && u.pathname === me.pathname && k.url !== me.href) await c.delete(k); }
                        }
                        toast('انحفظت: تنفتح هسه حتى بدون إنترنت');
                    } catch (er) { toast('ما كملت الحفظ. تأكد من الإنترنت وجرّب مرة ثانية'); }
                    b.disabled = false;
                }
                saveState();
                markSaved($view);
            }
        };
    }

    // ===== الاختبار =====
    const QUIZ_KEY = 'quizBest:v1';
    const quizScores = () => { try { return JSON.parse(localStorage.getItem(QUIZ_KEY)) || {}; } catch (e) { return {}; } };
    const quizBest = id => quizScores()[id] ?? null;
    function saveBest(id, pct) { const s = quizScores(); if (s[id] == null || pct > s[id]) { s[id] = pct; localStorage.setItem(QUIZ_KEY, JSON.stringify(s)); } }

    function quiz($t, l) {
        const qs = l.quiz;
        if (!qs.length) { $t.innerHTML = blank('soon', 'لا يوجد اختبار لهذه المحاضرة بعد'); return; }
        let lang = localStorage.getItem('quizLang') || (window.I18n && I18n.on ? 'en' : 'ar');
        const hasEn = qs.some(q => q.q_en);
        let i = 0, right = 0;
        const L = 'أبجدهوز';
        const text = (q, k) => (lang === 'en' && q[k + '_en']) || q[k];
        // بالعربي الأرقام والرموز تنعزل من اليسار لليمين (بالإنكليزي السطر أصلاً من اليسار)
        const tx = s => (lang === 'en' && qs[cur()].q_en ? rich(s) : bidiRich(s));
        let wrong = [], review = null, picked = null;   // review: أرقام الأسئلة الغلط اللي نعيدها، picked: جواب السؤال الحالي
        const cur = () => (review ? review[i] : i), total = () => (review ? review.length : qs.length);
        function show() {
            const q = qs[cur()], opts = text(q, 'options') || [];
            const dir = lang === 'en' && q.q_en ? 'ltr' : 'rtl';
            $t.innerHTML = `<div class="card" dir="${dir}" style="text-align:start">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:8px" dir="rtl">
                    <span class="faint">${review ? `مراجعة الأخطاء · ${i + 1} من ${total()}` : `السؤال ${i + 1} من ${qs.length}`}</span>
                    ${hasEn ? `<span class="btns"><button class="btn sm ${lang === 'ar' ? '' : 'ghost'}" data-lang="ar">عربي</button><button class="btn sm ${lang === 'en' ? '' : 'ghost'}" data-lang="en">English</button></span>` : ''}
                </div>
                <div class="progress" style="margin-top:8px"><i style="width:${(i / total()) * 100}%"></i></div>
                <div class="q no-i18n">${tx(text(q, 'q'))}</div>
                ${opts.map((o, k) => `<button class="opt" data-k="${k}"><span class="l">${dir === 'ltr' ? 'ABCDEFG'[k] : L[k]}</span><span class="no-i18n">${tx(o)}</span></button>`).join('')}
                <div id="after"></div></div>`;
            $t.querySelectorAll('[data-lang]').forEach(b => b.onclick = () => { lang = b.dataset.lang; localStorage.setItem('quizLang', lang); show(); });
            $t.querySelectorAll('.opt').forEach(b => b.onclick = () => answer(+b.dataset.k));
            if (picked != null) mark();   // تبديل اللغة بعد الجواب: يبقى مجاوَب وما ينحسب مرتين
        }
        function answer(k) {
            picked = k;
            if (k === qs[cur()].answer) right++; else wrong.push(cur());
            $t.dataset.live = '1';   // اختبار شغّال: تحديث البيانات ما يعيده من الأول
            mark();
            $t.querySelector('#next').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
        function mark() {
            const q = qs[cur()], k = picked, ok = k === q.answer;
            $t.querySelectorAll('.opt').forEach(b => {
                b.disabled = true;
                if (+b.dataset.k === q.answer) b.classList.add('right'); else if (+b.dataset.k === k) b.classList.add('wrong');
            });
            const ex = text(q, 'explain');
            $t.querySelector('#after').innerHTML = `
                ${ex ? `<div class="note explain no-i18n">${I(ok ? 'check' : 'bulb')} <span>${tx(ex)}</span></div>` : ''}
                ${q.from ? `<p class="faint q-from" dir="${window.I18n && I18n.on ? 'ltr' : 'rtl'}">${I('book')}<span>من المحاضرة</span>${q.from.num != null ? `<b>${esc(q.from.num)}</b>` : ''}<span>${esc(q.from.title)}</span></p>` : ''}
                <button class="btn block" style="margin-top:12px" id="next">${i + 1 < total() ? (lang === 'en' && q.q_en ? 'Next' : 'التالي') : (lang === 'en' && q.q_en ? 'Show result' : 'النتيجة')}</button>`;
            $t.querySelector('#next').onclick = () => { i++; picked = null; i < total() ? show() : done(); };
        }
        function done() {
            const n = total(), pct = Math.round(right / n * 100), miss = wrong.slice(), ex = l.exam;
            if (!review && (!ex || ex.keep)) saveBest(l.id, pct);   // المراجعة ما تغيّر أفضل نتيجة، والشامل ينحسب بس إذا بكل المحاضرات
            const best = quizBest(l.id), from = {};
            if (ex) miss.forEach(k => { const f = qs[k].from; if (f) (from[f.id] = from[f.id] || { f, n: 0 }).n++; });
            const weak = Object.values(from).sort((a, b) => b.n - a.n);
            const msg = pct === 100 ? 'ممتاز! كل الإجابات صحيحة' : pct >= 80 ? 'أداء رائع' : pct >= 50 ? 'جيد، راجع الأسئلة التي أخطأت فيها' : ex && ex.dict ? 'راجع المصطلحات ثم أعد المحاولة' : ex ? 'راجع شرح المحاضرات ثم أعد المحاولة' : 'راجع شرح المحاضرة ثم أعد المحاولة';
            $t.innerHTML = `<div class="card score">${pct >= 80 ? pic('trophy', 128) : ''}
                <div class="big">${pct}%</div>
                <div>${right} من ${n} إجابات صحيحة</div>
                ${review ? `<p class="faint" style="margin:4px 0 0">نتيجة مراجعة الأخطاء${best != null ? ` · أفضل نتيجة إلك بالاختبار ${best}%` : ''}</p>` : ''}
                <p class="muted">${msg}</p>
                <div class="btns" style="justify-content:center">${miss.length ? `<button class="btn" id="fix">راجع أخطاءك (${miss.length})</button>` : ''}<button class="btn${miss.length ? ' ghost' : ''}" id="again">${ex ? 'اختبار جديد' : 'إعادة الاختبار'}</button>
                ${ex ? '' : `<a class="btn ghost" href="#/l/${esc(l.id)}/files">الملفات</a>`}</div></div>
                ${weak.length ? `<div class="section-title"><h3>${I('book')} راجع هاي المحاضرات</h3></div>
                <div class="list">${weak.map(({ f, n }) => `<a class="row" href="#/l/${esc(f.id)}/files"><span class="num">${esc(f.num ?? '•')}</span><span class="body"><span class="title">${esc(f.title)}</span><span class="sub">${n === 1 ? 'سؤال واحد غلط' : n === 2 ? 'سؤالين غلط' : n <= 10 ? `${n} أسئلة غلط` : `${n} سؤال غلط`}</span></span>${ICON.chev}</a>`).join('')}</div>` : ''}
                ${ex && ex.dict && miss.length ? `<div class="section-title"><h3>${I('dict')} راجع هاي المصطلحات</h3></div>${termList(miss.map(k => qs[k].term))}` : ''}`;
            bindSay($t);
            window.scrollTo(0, 0);
            $t.querySelector('#again').onclick = () => { if (ex) return ex.again(); i = 0; right = 0; wrong = []; review = null; show(); };
            const $f = $t.querySelector('#fix');
            if ($f) $f.onclick = () => { review = miss; i = 0; right = 0; wrong = []; show(); };
        }
        show();
    }

    // ===== الاختبار الشامل: أسئلة عشوائية من محاضرات المادة كلها، أو من المحاضرات اللي يختارها الطالب =====
    const examLecs = (sid, kind) => lecturesOf(sid, kind).filter(l => l.quiz && l.quiz.length);
    const examReady = (sid, kind) => pOn('quiz') && examLecs(sid, kind).length > 1;
    const examKey = (sid, kind) => 'exam:' + sid + (kind ? ':' + kind : '');
    const qN = n => n === 1 ? 'سؤال واحد' : n === 2 ? 'سؤالان' : n <= 10 ? `${n} أسئلة` : `${n} سؤال`;
    const CK_IC = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
    const examCard = (s, kind) => {
        const n = examLecs(s.id, kind).reduce((a, l) => a + l.quiz.length, 0), best = quizBest(examKey(s.id, kind));
        return `<a class="card set-link exam-link" href="#/exam/${esc(s.id)}${kind ? '/' + kind : ''}">${picOn() ? pic('trophy', 52, I('trophy')) : `<i>${I('trophy')}</i>`}
            <span class="body"><b>اختبار شامل</b><span class="faint">${qN(n)} للمراجعة</span></span>
            ${best != null ? `<span class="badge ${best >= 80 ? 'ok' : 'warn'}">${best}%</span>` : ''}${ICON.chev}</a>`;
    };
    const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    // كل محاضرة تاخذ حصتها بالدور حتى ما تطلع الأسئلة كلها من محاضرة وحدة، وبعدها تنخلط
    function examPick(ls, n) {
        const piles = shuffle(ls.map(l => shuffle(l.quiz.map(q => ({ ...q, from: l }))))), out = [];
        while (out.length < n && piles.some(p => p.length)) piles.forEach(p => { if (p.length && out.length < n) out.push(p.pop()); });
        return shuffle(out);
    }
    function exam(sid, kind) {
        const s = byId(DB.subjects, sid);
        if (!s || !hasKinds(s) || !KINDS[kind]) kind = null;
        const back = s ? `#/s/${s.id}${kind ? '/' + kind : ''}` : '#/subjects';
        setTab('subjects');
        if (s && !pOn('quiz')) { location.replace(back); return; }   // الاختبارات مخفية من الإعدادات
        setHead('اختبار شامل', back);
        if (!s || !examReady(sid, kind)) { $view.innerHTML = blank('trophy', 'لا يوجد اختبار شامل لهذه المادة بعد'); return; }
        const ls = examLecs(sid, kind), off = new Set(), key = examKey(sid, kind);
        let want = 20;
        const plan = () => { const on = ls.filter(l => !off.has(l.id)), pool = on.reduce((a, l) => a + l.quiz.length, 0); return { on, pool, n: want && want < pool ? want : pool }; };
        const intro = () => {
            const best = quizBest(key);
            $view.innerHTML = `<div class="narrow"><div class="card exam">
                <div class="exam-top">${pic('trophy', 72, I('trophy'))}<div><b>${esc(s.name)}</b>${kind ? `<span class="badge">${KINDS[kind]}</span>` : ''}
                    <p class="faint">أسئلة عشوائية من محاضرات المادة حتى تراجع قبل الامتحان. كل مرة تطلع أسئلة مختلفة.</p></div></div>
                <h4 id="exLh">المحاضرات</h4>
                <div class="ex-ls" role="group" aria-labelledby="exLh">${ls.map(l => `<button class="ex-l" data-l="${esc(l.id)}"><span class="ck">${CK_IC}</span>${l.num != null ? `<span class="n">${esc(l.num)}</span>` : ''}<span class="t">${esc(l.title)}</span><span class="faint">${qN(l.quiz.length)}</span></button>`).join('')}</div>
                <h4 id="exNh">عدد الأسئلة</h4><div class="seg" id="exN" role="group" aria-labelledby="exNh"></div>
                <button class="btn block" id="exGo"></button>
                ${best != null ? `<p class="faint" style="text-align:center;margin:10px 0 0">أفضل نتيجة إلك بالاختبار الشامل: ${best}%</p>` : ''}
            </div></div>`;
            const $n = document.getElementById('exN'), $go = document.getElementById('exGo');
            const draw = () => {
                const { pool, n } = plan(), opts = [10, 20, 30].filter(x => x < pool);
                $view.querySelectorAll('.ex-l').forEach(b => b.setAttribute('aria-pressed', String(!off.has(b.dataset.l))));
                $n.innerHTML = opts.map(x => `<button data-n="${x}" class="${n === x ? 'on' : ''}" aria-pressed="${n === x}">${x}</button>`).join('') + (pool ? `<button data-n="0" class="${n === pool ? 'on' : ''}" aria-pressed="${n === pool}">الكل (${pool})</button>` : '');
                $go.disabled = !pool; $go.textContent = pool ? `ابدأ الاختبار · ${qN(n)}` : 'اختر محاضرة وحدة على الأقل';
            };
            $view.querySelectorAll('.ex-l').forEach(b => b.onclick = () => { const id = b.dataset.l; if (off.has(id)) off.delete(id); else off.add(id); draw(); });
            $n.onclick = e => { const b = e.target.closest('[data-n]'); if (b) { want = +b.dataset.n; draw(); } };
            $go.onclick = () => {
                const { on, pool, n } = plan();
                if (!pool) return;
                $view.innerHTML = '<div class="narrow" id="tab" data-live="1"></div>';
                window.scrollTo(0, 0);
                quiz(document.getElementById('tab'), { id: key, quiz: examPick(on, n), exam: { keep: on.length === ls.length && (n >= 20 || n === pool), again: () => { window.scrollTo(0, 0); intro(); } } });
            };
            draw();
        };
        intro();
    }

    // ===== قاموس المصطلحات: كل مصطلح من نص المحاضرات نفسها، ومعناه وتعريفه ولفظه =====
    // البيانات بملف glossary.js (مولّد من tools/glossary)، يتحمّل أول ما نحتاجه وبعدها يشتغل بدون إنترنت
    const DICT_SUBS = ['digital', 'electrical', 'math', 'drawing', 'workshops', 'english'];
    const dictOn = sid => pOn('dict') && DICT_SUBS.includes(String(sid));
    const loadDict = () => window.loadJs('glossary.js');
    const dictOf = sid => ((window.GLOSSARY || {})[sid] || []).map(([en, ar, d, l, sym, say]) => ({ en, ar, d: d || '', l, sym: sym || '', say: say || en.replace(/\s*\(.*?\)/g, '') }));
    const tN = n => n === 1 ? 'مصطلح واحد' : n === 2 ? 'مصطلحان' : n <= 10 ? `${n} مصطلحات` : `${n} مصطلح`;
    const dictCard = s => `<a class="card set-link dict-link" href="#/dict/${esc(s.id)}">${picOn() ? pic('dict', 52, I('dict')) : `<i>${I('dict')}</i>`}
            <span class="body"><b>قاموس المصطلحات</b><span class="faint">المعنى والتعريف واللفظ</span></span>${ICON.chev}</a>`;
    const subTools = (s, kind) => {
        const a = [examReady(s.id, kind) ? examCard(s, kind) : '', dictOn(s.id) ? dictCard(s) : ''].filter(Boolean);
        return a.length ? `<div class="sub-tools n${a.length}">${a.join('')}</div>` : '';
    };
    // اللفظ: صوت الجهاز نفسه (بدون إنترنت غالبًا)، والزر ما يبين إذا المتصفح ما يدعمه
    const canSay = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
    let saying = null;   // نحتفظ بيه حتى المتصفح ما يحذفه قبل ما يخلص
    function sayEn(text, btn) {
        const synth = window.speechSynthesis, u = saying = new SpeechSynthesisUtterance(text);
        const vs = synth.getVoices(), v = vs.find(x => /^en[-_]US/i.test(x.lang)) || vs.find(x => /^en/i.test(x.lang));
        u.lang = 'en-US'; u.rate = .85; if (v) u.voice = v;
        const off = () => btn.classList.remove('on');
        u.onend = off;
        u.onerror = e => { off(); if (!/interrupted|canceled/.test(e.error || '')) toast('جهازك ما بيه صوت إنكليزي لللفظ'); };
        synth.cancel(); document.querySelectorAll('.say.on').forEach(x => x.classList.remove('on'));
        btn.classList.add('on'); synth.speak(u);
    }
    const bindSay = root => root.querySelectorAll('.terms').forEach(el => { el.onclick = e => { const b = e.target.closest('.say'); if (b) sayEn(b.dataset.say, b); }; });
    const termList = ts => `<div class="terms no-i18n" role="list">${ts.map(t => `<div class="term" role="listitem"><div class="tm">
            <div class="hd"><b class="en" dir="ltr" lang="en">${esc(t.en)}</b>${t.sym ? `<span class="sym" dir="ltr">${esc(t.sym).replace(/_(\w+)/g, '<sub>$1</sub>')}</span>` : ''}</div>
            <span class="ar" dir="rtl" lang="ar">${bidiRich(t.ar)}</span>${t.d ? `<p dir="rtl" lang="ar">${bidiRich(t.d)}</p>` : ''}</div>
            ${canSay ? `<button class="say" data-say="${esc(t.say)}" aria-label="${window.I18n && I18n.on ? 'Listen' : 'اسمع اللفظ'}: ${esc(t.en)}">${I('speak')}</button>` : ''}</div>`).join('')}</div>`;
    // محاضرات المادة: النظري وبعده العملي، وأسماؤها القصيرة للأزرار
    const dictLecs = s => ['th', 'lab'].flatMap(k => lecturesOf(s.id, k));
    const lecTag = (s, l) => `${hasKinds(s) && lecKind(l) === 'lab' ? 'العملي' : 'المحاضرة'} ${l.num ?? ''}`.trim();
    function dictWait() {   // يرجع true إذا الملف بعده ما محمّل
        if (window.GLOSSARY) return false;
        const h = location.hash;
        need(loadDict, () => location.hash === h, () => !!window.GLOSSARY);
        return true;
    }
    function dict(sid, arg) {
        const s = byId(DB.subjects, sid);
        setTab('subjects');
        if (s && !pOn('dict')) { location.replace(`#/s/${s.id}`); return; }   // مخفي من الإعدادات
        const fromLec = s && arg && byId(DB.lectures, arg);
        setHead('قاموس المصطلحات', fromLec ? `#/l/${arg}` : s ? `#/s/${s.id}` : '#/subjects');
        if (!s || !dictOn(sid)) { $view.innerHTML = blank('dict', 'لا يوجد قاموس لهذه المادة بعد'); return; }
        if (dictWait()) return;
        const all = dictOf(sid), has = (t, id) => t.l !== 'q' && t.l.includes(String(id));
        const lecs = dictLecs(s).filter(l => all.some(t => has(t, l.id))), qs = all.some(t => t.l === 'q');
        let f = arg === 'q' && qs ? 'q' : lecs.some(l => String(l.id) === arg) ? arg : '', az = false;
        $view.innerHTML = `<div class="card dict-top">${picOn() ? pic('dict', 60, subIcon(s)) : `<i>${subIcon(s, 24)}</i>`}<div class="body"><b>${esc(s.name)}</b>
                <p class="faint">${tN(all.length)} من محاضراتك</p></div>
                <a class="btn sm" id="dTest">${I('quiz')} اختبر نفسك</a></div>
            <div class="search big-search">${ICON.search}<input id="dq" type="search" placeholder="ابحث بالإنكليزي أو بالعربي…" autocomplete="off" enterkeyhint="search" aria-label="البحث بالقاموس"></div>
            <div class="chips" id="dChips"><button data-f="">الكل</button>${lecs.map(l => `<button data-f="${esc(l.id)}">${esc(lecTag(s, l))}</button>`).join('')}${qs ? '<button data-f="q">كلمات الأسئلة</button>' : ''}</div>
            <div class="dict-bar"><span class="faint" id="dN" role="status"></span><button class="lnk" id="dAz"></button></div>
            <div id="dList"></div>`;
        const $q = document.getElementById('dq'), $l = document.getElementById('dList'), $n = document.getElementById('dN'), $az = document.getElementById('dAz');
        if (arg && arg[0] === '~') { try { $q.value = decodeURIComponent(arg.slice(1)); } catch (e) { $q.value = arg.slice(1); } }
        const cmp = (a, b) => a.en.localeCompare(b.en, 'en', { sensitivity: 'base', numeric: true });
        let turn = 0;
        const draw = () => {
            const my = ++turn, toks = toksOf($q.value), head = t => norm([t.en, t.ar, t.sym.replace('_', '')].join(' '));
            let ts = all.filter(t => !f || (f === 'q' ? t.l === 'q' : has(t, f)));
            if (toks.length) {   // المصطلح أو معناه أولًا، وبعدها اللي ورد بتعريفه
                const a = ts.filter(t => { const h = head(t); return toks.every(k => h.includes(k)); });
                const st = t => (norm(t.en).startsWith(toks[0]) ? 0 : 1);
                a.sort((x, y) => st(x) - st(y));
                ts = a.concat(ts.filter(t => !a.includes(t) && toks.every(k => (head(t) + ' ' + norm(t.d)).includes(k))));
            } else if (az) ts = [...ts].sort(cmp);
            $n.textContent = tN(ts.length);
            $az.textContent = az ? 'ترتيب حسب المحاضرات' : 'ترتيب أبجدي'; $az.hidden = !!toks.length || !!f;
            document.getElementById('dTest').href = `#/dicttest/${s.id}${f ? '/' + f : ''}`;
            document.querySelectorAll('#dChips button').forEach(b => { const on = b.dataset.f === f; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
            if (!ts.length) $l.innerHTML = blank('search', `ما لكيت شي يطابق «${esc($q.value.trim())}»`, '', 'plain');
            else if (toks.length || az || f) $l.innerHTML = termList(ts);
            else {   // كل مصطلح يطلع مرة وحدة: بأول محاضرة ورد بيها
                const left = new Set(ts), take = list => { list.forEach(t => left.delete(t)); return list; };
                const G = lecs.map(l => [esc(lecTag(s, l)), esc(l.title), take(ts.filter(t => left.has(t) && has(t, l.id)))]), words = take(ts.filter(t => t.l === 'q'));
                G.push(['مصطلحات أخرى', '', [...left]], ['كلمات الأسئلة', 'تجي بصيغة الأسئلة', words]);
                const html = g => g.map(([title, sub, list]) => (list.length ? `<div class="section-title dict-h"><h3>${title}</h3>${sub ? `<span class="faint">${sub}</span>` : ''}</div>${termList(list)}` : '')).join('');
                let k = 0, seen = 0;
                while (k < G.length && seen < 20) seen += G[k++][2].length;
                $l.innerHTML = html(G.slice(0, k));   // أول الشاشة هسه، والباقي بعد ما تظهر الصفحة
                if (k < G.length) requestAnimationFrame(() => setTimeout(() => { if (my === turn && $l.isConnected) { $l.insertAdjacentHTML('beforeend', html(G.slice(k))); bindSay($l); } }, 0));
            }
            bindSay($l);
        };
        let tm = 0;
        $q.oninput = () => { clearTimeout(tm); tm = setTimeout(draw, 100); };
        document.getElementById('dChips').onclick = e => { const b = e.target.closest('[data-f]'); if (!b) return; f = b.dataset.f; history.replaceState(null, '', `#/dict/${s.id}${f ? '/' + f : ''}`); draw(); };
        $az.onclick = () => { az = !az; draw(); };
        draw();
        if (f) { const b = document.querySelector('#dChips .on'); if (b && b.scrollIntoView) b.scrollIntoView({ block: 'nearest', inline: 'center' }); window.scrollTo(0, 0); }
    }
    // اختبر نفسك: 10 أسئلة من المصطلحات (المعنى، أو المصطلح من معناه، أو من تعريفه)، والخيارات الغلط من نفس المادة
    const NEAR = [['Show that', 'Prove that', 'Prove'], ['Find', 'Determine', 'Calculate', 'Solve'], ['Choose', 'Select'], ['Program', 'Application', 'Software'], ['Data', 'Information'], ['Error', 'Fault', 'Bug'],
        ['Loop', 'Closed path'], ['Hazard', 'Risk'], ['End', 'Terminate'], ['Start', 'Launch'], ['Code', 'Coding system'], ['Network', 'Electric circuit'], ['Store', 'Save'], ['Exercise', 'Example'], ['Answer', 'Short answer'],
        ['This', 'These'], ['That', 'Those'], ['Instructor', 'Technician'], ['Work', 'Energy'], ['Element', 'Branch'], ['Resistance', 'Resistivity'], ['Conductor', 'Strand', 'Wire'], ['Lamp', 'Fluorescent lamp', 'Indicator lamp'],
        ['Negative-OR', 'NAND gate'], ['Negative-AND', 'NOR gate'], ['Transformer', 'Step-down transformer'], ['Parallel circuit', 'Series-parallel circuit'], ['Equivalent circuit', 'Circuit transformation'],
        ['Digital electronics', 'Digital hardware'], ['Safety', 'Occupational safety and health', 'Health, Safety and Environment'], ['Domain', 'Function'], ['Result', 'Solution'], ['Hence', 'Therefore', 'Since'],
        ['Engineering perspective', 'Isometric projection', 'Dimetric projection', 'Oblique projection'], ['Projection', 'View', 'Orthographic projection'], ['Cutting plane', 'Section', 'Section line', 'Hatching'], ['Axis', 'Centerline'],
        ['Rectangle', 'Parallelogram', 'Rhombus', 'Polygon', 'Hexagon'], ['Cube', 'Prism'], ['Coordinate', 'Cartesian coordinates', 'Polar coordinates', 'Relative coordinates'], ['Model', 'Drawing area', 'Workspace', 'Interface'],
        ['Block', 'Region', 'Boundary', 'Polyline'], ['Line', 'Line segment'], ['Toolbar', 'Panel', 'Ribbon', 'Tab'], ['Parallel', 'Offset'], ['Perpendicular', 'Ortho'], ['Zoom', 'Scale']];
    // كلمات عامة تجي ببداية مصطلحات مختلفة: وجودها بالاثنين ما يعني إن المعنى واحد
    const HEADS = ['بوابه', 'دائره', 'مفتاح', 'قانون', 'قاعده', 'مخاطر', 'محور', 'ضمير', 'ترميز', 'نظام', 'شبكه', 'داله', 'معادله', 'مصدر'];
    function dictQuiz(pool, all, n) {
        const en = !!(window.I18n && I18n.on), STOP = ['من', 'في', 'على', 'الي', 'او', 'عن', 'مع', 'ذو', 'غير', 'ان', 'ما', 'كل'].concat(HEADS);
        const words = t => t.w || (t.w = norm(t.ar).replace(/[^\u0621-\u064a ]+/g, ' ').split(' ').map(w => (w.length > 4 ? w.replace(/^ال/, '') : w)).filter(w => w.length > 1 && !STOP.includes(w)));
        const clash = (a, b) => a === b || a.en === b.en || words(a).some(w => words(b).includes(w)) || NEAR.some(g => g.includes(a.en) && g.includes(b.en));
        const out = [];
        for (const t of shuffle([...pool])) {
            if (out.length >= n) break;
            const no = [];
            const near = x => (t.l !== 'q' && x.l.some(id => t.l.includes(id)) ? 0 : 1);   // من نفس المحاضرة أولًا
            for (const x of shuffle(all.filter(x => (x.l === 'q') === (t.l === 'q'))).sort((a, b) => near(a) - near(b))) { if (no.length === 3) break; if (!clash(x, t) && !no.some(y => clash(x, y))) no.push(x); }
            if (no.length < 3) continue;
            const latin = /[A-Za-z0-9]/.test(t.ar), defOk = t.d.length > 14 && (latin || !/[A-Za-z]/.test(t.d)) && !norm(t.d).includes(norm(t.en));
            const kind = latin ? (defOk ? 2 : 0) : [0, 1, 2][out.length % 3] === 2 && !defOk ? 1 : out.length % 3;   // 0: المعنى، 1: المصطلح من معناه، 2: المصطلح من تعريفه
            const opts = shuffle([t, ...no]), show = o => (kind === 0 ? o.ar : o.en);
            const q = kind === 0 ? `ما معنى **${t.en}**؟` : kind === 1 ? `ما المصطلح الإنكليزي لـ «${t.ar}»؟` : `أي مصطلح هذا تعريفه: «${t.d}»؟`;
            const qe = kind === 0 ? `What does **${t.en}** mean?` : kind === 1 ? `Which English term means «${t.ar}»?` : `Which term has this definition: «${t.d}»?`;
            const o = { q, options: opts.map(show), answer: opts.indexOf(t), explain: `**${t.en}** = ${t.ar}${t.d ? ` · ${t.d}` : ''}`, term: t };
            if (en) Object.assign(o, { q_en: qe, options_en: o.options, explain_en: o.explain });
            out.push(o);
        }
        return out;
    }
    function dictTest(sid, f) {
        const s = byId(DB.subjects, sid), back = s ? `#/dict/${s.id}${f ? '/' + f : ''}` : '#/subjects';
        setTab('subjects'); setHead('اختبر نفسك', back);
        if (!s || !dictOn(sid)) { location.replace(s ? `#/s/${s.id}` : '#/subjects'); return; }
        if (dictWait()) return;
        const all = dictOf(sid), pool = all.filter(t => !f || (f === 'q' ? t.l === 'q' : t.l !== 'q' && t.l.includes(String(f)))), qs = dictQuiz(pool.length ? pool : all, all, 10);
        $view.innerHTML = '<div class="narrow" id="tab" data-live="1"></div>';
        window.scrollTo(0, 0);
        quiz(document.getElementById('tab'), { id: 'dict:' + s.id, quiz: qs, exam: { dict: true, again: () => dictTest(sid, f) } });
    }

    // ===== تسجيل الدخول بالاسم والرمز الشخصي =====
    // ===== إخلاء المسؤولية والموافقة =====
    const TERMS_KEY = 'terms:v2', TERMS_V = 3;
    const agreement = () => { try { return JSON.parse(localStorage.getItem(TERMS_KEY) || 'null'); } catch (e) { return null; } };
    const agreed = () => !!agreement();
    // أول شاشة مكتوبة بالـ index.html (#welcome) حتى تبين فورًا، وهنا تشتغل أزرارها. العنصر نفسه يرجع إذا الطالب راح لصفحة الخصوصية ورجع
    const $wel = document.getElementById('welcome'), html = document.documentElement;
    function terms() {
        setTab(''); setHead(CFG.appName || 'CTE');
        document.body.classList.add('gated'); html.classList.add('first');
        if ($wel.parentNode !== $view || $view.children.length > 1) $view.replaceChildren($wel);
        lastAnimated = location.hash;   // تبين مثل ما هي، بدون حركة دخول
        gate = 'terms';
        const ok = document.getElementById('tok'), go = document.getElementById('tgo'), box = ok.closest('.terms-ok');
        const paint = () => { go.classList.toggle('off', !ok.checked); go.setAttribute('aria-disabled', String(!ok.checked)); };
        ok.onchange = paint; paint();
        go.onclick = () => {
            if (!ok.checked) { box.classList.remove('ask'); void box.offsetWidth; box.classList.add('ask'); ok.focus({ preventScroll: true }); return; }
            localStorage.setItem(TERMS_KEY, JSON.stringify({ at: Date.now(), v: TERMS_V }));
            if (student()) logVisit(true);   // طالب مسجل من قبل: نسجل موافقته هسه
            window.scrollTo(0, 0); route();
        };
        document.getElementById('tlang').onclick = () => window.Prefs.set('lang', window.Prefs.get('lang') === 'en' ? 'ar' : 'en');
        if (go.dataset.go) { delete go.dataset.go; go.classList.remove('wait'); go.onclick(); }   // ضغطها قبل ما يكمل التحميل
    }

    function login() {
        setTab(''); setHead(CFG.appName || 'CTE');
        document.body.classList.add('gated'); gate = 'login';
        $view.innerHTML = `
            <section class="hero login-hero">
                <img src="icons/icon-192.png?v=4" alt="" class="login-logo">
                <div><h2>سجّل دخولك</h2>
                <p>باسمك ورمزك الشخصي، حتى يطلع جدول كروبك.</p></div>
            </section>
            <form class="card" id="lf" style="margin-top:12px">
                <label class="f"><span>اسمك الثلاثي أو الرباعي</span>
                    <input class="inp" name="n" id="ln" autocomplete="username" placeholder="مثال: علي حسين كاظم" required></label>
                <label class="f" style="margin-top:10px"><span>رمزك الشخصي</span>
                    <span class="code-wrap"><input class="inp ltr code-inp" name="c" id="lc" type="password" autocomplete="current-password" autocapitalize="characters" spellcheck="false" maxlength="12" placeholder="XXXXXX" required>
                    <button type="button" class="code-eye" id="eye" aria-label="إظهار الرمز">${I('eye')}</button></span></label>
                <button class="btn block" style="margin-top:14px">دخول</button>
                <div id="lmsg"></div>
            </form>
            <p class="faint" style="margin:12px 4px">اكتب اسمك مثل ما مكتوب بقوائم القسم. الرمز 6 حروف وأرقام إنكليزية تاخذه من ممثل الدفعة، ولا تنطيه لأحد.</p>
            <a class="safe-badge" href="#/privacy">${I('shield', 18)}<span>آمن: ما يوصل لأي شي بموبايلك إلا اللي توافق عليه</span></a>
            <p class="login-links"><a class="faint" href="#/privacy">سياسة الخصوصية</a><a class="faint" href="#/admin">دخول المشرفين</a></p>
            ${CREDIT}`;
        const f = document.getElementById('lf');
        document.getElementById('eye').onclick = () => { f.c.type = f.c.type === 'password' ? 'text' : 'password'; };
        // إذا المتصفح حافظ الاسم والرمز من قبل (أندرويد/كروم)، نعبيهم وندخل تلقائيًا
        if (navigator.credentials && window.PasswordCredential) {
            navigator.credentials.get({ password: true, mediation: 'optional' }).then(c => {
                if (!c || !c.password || /@/.test(c.id) || !document.body.contains(f)) return;   // بريد مشرف محفوظ بالمتصفح: مو إله هذا النموذج
                f.n.value = c.id; f.c.value = c.password; f.requestSubmit();
            }).catch(() => {});
        }
        f.onsubmit = async e => {
            e.preventDefault();
            const name = f.n.value.trim().replace(/\s+/g, ' ');
            const btn = f.querySelector('.btn'), msg = document.getElementById('lmsg');
            if (btn.disabled) return;
            const code = window.NameKey.normCode(f.c.value);
            if (window.NameKey.tokens(name).length < 3) { msg.innerHTML = '<div class="note" style="margin-top:12px">اكتب اسمك الثلاثي على الأقل.</div>'; return; }
            if (code.length !== 6) { msg.innerHTML = '<div class="note" style="margin-top:12px">الرمز الشخصي 6 حروف وأرقام.</div>'; return; }
            btn.disabled = true; btn.textContent = 'جارٍ التحقق…';
            let g = null, admin = false;
            msg.innerHTML = '';
            let key = null;
            const NK = window.NameKey;
            try {
                const ks = await NK.keys(name, code);
                ({ group: g, admin, key } = NK.check(ks, DB.groups, DB.admins));
                // ما لكيناه: يجوز الممثل ضافه قبل شوي، أو المحتوى بعده بالطريق (نت ضعيف). نسأل القاعدة قبل ما نكول غلط
                if (!g) {
                    const now = await window.AppData.people().catch(() => null);
                    if (now && now.groups.length) { ({ group: g, admin, key } = NK.check(ks, now.groups, now.admins)); if (g) { DB.groups = now.groups.map(x => ({ ...byId(DB.groups, x.id), ...x })); DB.admins = now.admins; } }
                    else if (!now) msg.innerHTML = '<div class="note" style="margin-top:12px">ما كدرنا نتأكد من اسمك لأن الإنترنت ضعيف أو مقطوع. تأكد من الاتصال وجرّب مرة ثانية.</div>';
                }
            } catch (err) { msg.innerHTML = '<div class="note" style="margin-top:12px">تعذر التحقق على هذا المتصفح. حدّث المتصفح وحاول مرة ثانية.</div>'; }
            btn.textContent = 'دخول';
            if (!g) {
                if (!msg.innerHTML) msg.innerHTML = `<div class="note" style="margin-top:12px">الاسم أو الرمز غير صحيح. تأكد من الرمز، وجرّب اسمك <b>الرباعي</b> كما في قوائم القسم.
                    إذا بقي ما يشتغل، راجع ممثل الدفعة.</div>`;
                setTimeout(() => { btn.disabled = false; }, 1500);   // تأخير بسيط يبطّئ التخمين
                return;
            }
            saveStudent({ name, group: g.id, admin, k: key });
            try { Chat.setKey(...await window.NameKey.chatKeys(name, code)); } catch (err) { /* تنطلب بصفحة المحادثة */ }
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
        const msg = ['مرحبًا، عندي مشكلة/اقتراح بتطبيق CTE:', '', '…', '',
            '— معلومات تساعد بالحل —',
            `الاسم: ${fullName(st) || '-'}`, st && st.acc ? `الصفة: ${st.role || 'مشرف'}` : `الكروب: ${g ? g.name : '-'}`,
            `الجهاز: ${device}${matchMedia('(display-mode: standalone)').matches ? ' (مثبّت)' : ''}`,
            `النسخة: ${(document.querySelector('meta[name="cte-version"]') || {}).content || '-'}`].join('\n');
        return `https://wa.me/964${SUPPORT_PHONE.replace(/^0/, '')}?text=${encodeURIComponent(msg)}`;
    }

    // ===== البحث بكل التطبيق: المواد والمحاضرات (وملاحظاتك عليها) والقاعات والإعلانات وتجارب المختبر وأقسام الإعدادات =====
    function search(q0) {
        setTab(''); setHead('البحث', '#/');
        $view.innerHTML = `<div class="search big-search">${ICON.search}<input id="sq" type="search" placeholder="ابحث عن مادة أو محاضرة أو قاعة…" autocomplete="off" enterkeyhint="search" aria-label="البحث"></div><div id="sres" aria-live="polite"></div>`;
        const $q = document.getElementById('sq'), $r = document.getElementById('sres');
        $q.value = q0 || '';
        let allTerms = false;   // «اعرض كل المصطلحات»
        const sec = (icon, title, n, body) => `<div class="section-title"><h3>${icon} ${title}</h3><span class="faint">${n}</span></div>${body}`;
        const draw = () => {
            const q = $q.value.trim(), toks = toksOf(q);
            try { history.replaceState(null, '', q ? '#/search/' + encodeURIComponent(q) : '#/search'); } catch (e) { /* */ }
            if (!toks.length) {   // قبل الكتابة: كلمات جاهزة للتجربة، من المحاضرات والقاعات الموجودة بس
                const has = [...DB.lectures.map(l => [l.title, l.title_en, l.summary].join(' ')), ...DB.halls.map(h => h.name)].map(norm);
                const tries = ['البوابات', 'المشتقات', 'كيرشوف', 'Octal', 'AutoCAD', 'D502', 'السلامة المهنية'].filter(w => has.some(t => t.includes(norm(w))));
                $r.innerHTML = blank('search', 'اكتب اسم مادة أو محاضرة أو قاعة، أو مصطلح إنكليزي حتى يطلع معناه، أو كلمة من إعلان أو من ملاحظاتك.', tries.length ? `<div class="s-try no-i18n" dir="auto">${tries.map(w => `<button type="button" data-try="${esc(w)}">${esc(w)}</button>`).join('')}</div>` : '', 'plain');
                return;
            }
            const hit = (...parts) => { const t = norm(parts.filter(Boolean).join(' ')); return toks.every(k => t.includes(k)); };
            const notes = notesAll();
            const subs = DB.subjects.filter(x => hit(x.name, x.name_en, x.teacher));
            const lecs = DB.lectures.filter(l => { const sj = subjectOf(l); return hit(l.title, l.title_en, l.summary, sj.name, sj.name_en, l.num != null ? 'المحاضرة ' + l.num : '', notes[l.id]); });
            const halls = DB.halls.filter(h => hit(h.name, h.building, h.floor));
            const anns = DB.announcements.filter(a => hit(a.title, a.body));
            const labs = LABS.flatMap(l => (labTools(l).length && hit(l.n, l.en, l.full, l.fullEn, 'المختبر') ? [[l.id, l.full, l.fullEn, l.hint, l.hintEn]] : []).concat(labTools(l).filter(t => hit(t.n, t.en, t.d, t.w, l.full)).map(t => [t.id, t.n, t.en, l.full, l.fullEn])));
            const sets = SET_SECS.filter(([id, , n, w]) => secOn(id) && hit(n, w, 'الإعدادات'));
            const exWords = norm('اختبار شامل امتحان مراجعة quiz exam test'), exams = toks.some(k => k.length > 2 && exWords.includes(k)) ? DB.subjects.filter(x => examReady(x.id) && hit(exWords, x.name, x.name_en)) : [];
            const dts = pOn('dict') && window.GLOSSARY ? DICT_SUBS.filter(id => byId(DB.subjects, id)).flatMap(id => dictOf(id).filter(t => hit(t.en, t.ar, t.sym.replace('_', ''))).map(t => ({ t, sj: byId(DB.subjects, id) }))) : [];
            const st = x => (norm(x.t.en) === toks.join(' ') ? 0 : norm(x.t.en).startsWith(toks[0]) ? 1 : 2);
            dts.sort((a, b) => st(a) - st(b));
            const dWords = norm('مواعيد امتحان امتحانات موعد exam exams date'), dates = toks.some(k => k.length > 2 && dWords.includes(k)) ? nextExams().filter(x => { const sj = byId(DB.subjects, x.subject_id) || {}; return hit(dWords, sj.name, sj.name_en, x.type); }) : [];
            const total = dates.length + subs.length + lecs.length + halls.length + anns.length + labs.length + sets.length + exams.length + dts.length;
            const noteHit = l => notes[l.id] && hit(notes[l.id]) && !hit(l.title, l.title_en, l.summary) ? `<p class="faint s-note">${I('pen')} بملاحظاتك: ${esc(String(notes[l.id]).slice(0, 90))}</p>` : '';
            $r.innerHTML = !total ? blank('search', `ما لكيت شي يطابق «${esc(q)}»`, '', 'plain') :
                (subs.length ? sec(I('book'), 'المواد', subs.length, `<div class="list">${subs.map(x => `<a class="row" href="#/s/${esc(x.id)}"><span class="num s-ic">${subIcon(x, 22)}</span><span class="body"><span class="title">${esc(x.name)}</span>${x.teacher ? `<span class="sub">${esc(x.teacher)}</span>` : ''}</span>${ICON.chev}</a>`).join('')}</div>`) : '') +
                (dts.length ? sec(I('dict'), 'المصطلحات', dts.length, `<div class="list">${dts.slice(0, allTerms ? 200 : 6).map(({ t, sj }) => `<a class="row dict-row" href="#/dict/${esc(sj.id)}/~${encodeURIComponent(t.en)}"><span class="num s-ic">${I('dict')}</span><span class="body"><span class="title no-i18n"><b dir="ltr">${esc(t.en)}</b> · ${bidiRich(t.ar)}</span><span class="sub">${esc(sj.name)}</span></span>${ICON.chev}</a>`).join('')}</div>${dts.length > 6 && !allTerms ? '<button class="lnk s-more" id="sMore">اعرض كل المصطلحات</button>' : ''}`) : '') +
                (lecs.length ? sec(I('file'), 'المحاضرات', lecs.length, `<div class="list">${lecs.slice(0, 30).map(l => lectureRow(l) + noteHit(l)).join('')}</div>`) : '') +
                (dates.length ? sec(I('cal'), 'مواعيد الامتحانات', dates.length, `<div class="list">${dates.map(x => `<a class="row" href="#/exams"><span class="num s-ic">${I('cal')}</span><span class="body"><span class="title">${esc((byId(DB.subjects, x.subject_id) || {}).name || 'مادة')}</span><span class="sub">${examWhen(x)}</span></span><span class="badge left">${examLeft(x).text}</span></a>`).join('')}</div>`) : '') +
                (exams.length ? sec(I('trophy'), 'الاختبارات الشاملة', exams.length, `<div class="list">${exams.map(x => `<a class="row" href="#/exam/${esc(x.id)}"><span class="num s-ic">${I('trophy')}</span><span class="body"><span class="title">${esc(x.name)}</span><span class="sub">${qN(examLecs(x.id).reduce((a, l) => a + l.quiz.length, 0))}</span></span>${ICON.chev}</a>`).join('')}</div>`) : '') +
                (halls.length ? sec(I('pin'), 'القاعات', halls.length, `<div class="list">${halls.map(hallRow).join('')}</div>`) : '') +
                (anns.length ? sec(I('mega'), 'الإعلانات', anns.length, `<div class="list">${anns.map(a => `<a class="row" href="#/news"><span class="num s-ic">${I('mega')}</span><span class="body"><span class="title">${esc(a.title || 'إعلان')}</span><span class="sub">${esc(String(a.body || '').replace(/\s+/g, ' ').slice(0, 80))}</span></span>${ICON.chev}</a>`).join('')}</div>`) : '') +
                (labs.length ? sec(I('flask'), 'المختبر', labs.length, `<div class="list">${labs.map(([id, n, en, s, sEn]) => `<a class="row" href="#/lab/${id}"><span class="num s-ic">${I('flask')}</span><span class="body no-i18n"><span class="title">${esc(labName({ n, en }))}</span><span class="sub">${esc(labName({ n: s, en: sEn }))}</span></span>${ICON.chev}</a>`).join('')}</div>`) : '') +
                (sets.length ? sec(I('gear'), 'الإعدادات', sets.length, `<div class="list">${sets.map(([id, ic, n]) => `<a class="row" href="#/settings/${id}"><span class="num s-ic">${I(ic)}</span><span class="body"><span class="title">${esc(n)}</span></span>${ICON.chev}</a>`).join('')}</div>`) : '');
        };
        let t = 0;
        $q.oninput = () => { allTerms = false; clearTimeout(t); t = setTimeout(draw, 120); };
        $r.onclick = e => { const w = e.target.closest('[data-try]'); if (e.target.id === 'sMore') { allTerms = true; draw(); } else if (w) { $q.value = w.dataset.try; draw(); } };
        draw();
        if (pOn('dict') && !window.GLOSSARY) loadDict().then(() => { if ($r.isConnected && $q.value.trim()) draw(); }).catch(() => {});
        setTimeout(() => $q.focus(), 60);
    }

    // ===== عدّاد الإعلانات الجديدة على قسم التنبيهات =====
    const annTimes = () => DB.announcements.map(a => String(a.created_at || '')).filter(Boolean).sort();
    function markNewsSeen() { const t = annTimes(); if (t.length) localStorage.setItem(NEWS_SEEN, t[t.length - 1]); }
    function newsBadge() {
        const a = document.querySelector('.tabbar a[data-tab="news"]');
        if (!a) return;
        const t = annTimes();
        let seen = localStorage.getItem(NEWS_SEEN);
        if (!seen && t.length) { seen = t[t.length - 1]; localStorage.setItem(NEWS_SEEN, seen); }   // أول مرة: الإعلانات القديمة ما تنحسب جديدة
        const n = pOn('newsBadge') && seen ? t.filter(x => x > seen).length : 0;
        let b = a.querySelector('.tab-badge');
        if (!n) { if (b) b.remove(); return; }
        if (!b) { b = document.createElement('b'); b.className = 'tab-badge no-i18n'; a.appendChild(b); }
        b.textContent = n > 9 ? '9+' : String(n);
    }

    // ===== الإعدادات: كل شي بالتطبيق يتعدّل أو ينخفي، وينحفظ على هذا الجهاز (prefs.js) =====
    const TABS = ['home', 'subjects', 'lab', 'timetable', 'halls', 'chat', 'news', 'me'], TAB_FIXED = ['home', 'me'];   // الرئيسية وحسابي ما ينخفون (الإعدادات من حسابي)
    const TAB_NAMES = { home: 'الرئيسية', subjects: 'المواد', lab: 'المختبر', timetable: 'الجدول', halls: 'القاعات', chat: 'المحادثة', news: 'التنبيهات', me: 'حسابي' };
    const HOME_PARTS = [['greet', 'الترحيب والتاريخ'], ['exams', 'عدّاد الامتحان الجاي'], ['next', 'المحاضرة الحالية أو الجاية'], ['today', 'محاضرات اليوم'], ['new', 'المحاضرات الجديدة'], ['fav', 'المحاضرات المفضلة'], ['anns', 'آخر الإعلانات'], ['tips', 'اقتراح التثبيت وتفعيل التنبيهات']];
    // شغل الطالب بالمختبر على هذا الجهاز: الدوائر، ومكتبته، وصندوق المقاومات، والأدوات اللي فتحها، ووقت تمرين المطفأة، والرسوم
    const LAB_KEYS = ['lab:bld:v1', 'lab:my:v1', 'lab:kit:v1', 'lab:seen:v1', 'lab:drill:v1', 'lab:draw:v1'];
    const LAB_NEW = new Set('scope fgen divider super source power ictest probe pulse logic convert binary codes io ref views iso cad keys scale dims light stairs bell2 fluor wires vernier safety plot tan unit deriv limit slope expo cool'.split(' '));   // عليها «جديد» لحد ما يفتحها الطالب
    const LAB_SOON = new Set();   // أدوات بالقائمة بعدها ما جاهزة (هسه كلها جاهزة)
    // ===== المختبر: ستة مختبرات وأدواتها. القائمة نفسها للمختبر (lab.js) وللبحث وللإعدادات =====
    // الأداة: [المعرّف، الاسم، بالإنكليزي، الوصف، بالإنكليزي، النوع، المجسم، محاضراتها، كلمات للبحث]. النوع: d جهاز، x تجربة، c حل بالخطوات
    const LABS = [
        ['el', 'الكهرباء', 'Electrical', 'مختبر الكهرباء', 'Electrical lab', '251, 191, 36', 'scope', 'zap', 'أفوميتر، راسم إشارة، كيرشوف', 'Meter, scope, Kirchhoff', [
            ['meter', 'الأفوميتر', 'Multimeter', 'جهد وتيار ومقاومة', 'Voltage, current, resistance', 'd', 'meter', 'electrical-lab-1 electrical-lab-2', 'ملتي ميتر الملتيميتر قياس avo dmm العملي مبادئ الهندسة الكهربائية'],
            ['psu', 'مجهّز القدرة', 'Power supply', 'جهد وتيار تتحكم بيهم', 'Voltage and current you control', 'd', 'psu', 'electrical-lab-1 electrical-lab-2', 'باور سبلاي مصدر الجهد dc supply'],
            ['scope', 'راسم الإشارة', 'Oscilloscope', 'شوف الموجة وقِس ترددها', 'See the wave and measure it', 'd', 'scope', '', 'اوسيلوسكوب راسم الذبذبات موجة تردد'],
            ['fgen', 'مولّد الإشارة', 'Function generator', 'جيبية ومربعة ومثلثة', 'Sine, square, triangle', 'd', 'fgen', '', 'فنكشن جنريتر موجة تردد signal'],
            ['build', 'لوحة التوصيل', 'Circuit board', 'ابنِ دائرتك واحفظها', 'Build and save your circuit', 'd', 'board', 'electrical-1 electrical-lab-2', 'بريد بورد مختبر الدوائر ابن دائرتك breadboard'],
            ['colors', 'ألوان المقاومات', 'Resistor colors', 'أربع وخمس حلقات', 'Four and five bands', 'd', 'colors', 'electrical-lab-1', 'شفرة الالوان color code'],
            ['ohm', 'قانون أوم', "Ohm's law", 'V و I و R', 'V, I and R', 'x', 'bulb', 'electrical-1 electrical-lab-2', 'الجهد التيار المقاومة'],
            ['kir', 'كيرشوف', 'Kirchhoff', 'للتيار وللجهد', 'Current and voltage laws', 'x', 'kirch', 'electrical-1', 'kcl kvl كرشوف كيرشهوف'],
            ['sp', 'التوالي والتوازي', 'Series & parallel', 'المقاومة المكافئة', 'Equivalent resistance', 'x', 'serpar', 'electrical-2', ''],
            ['yd', 'النجمة والمثلث', 'Star–delta', 'التحويل بالاتجاهين', 'Convert both ways', 'x', 'delta', 'electrical-3', 'دلتا ستار delta star'],
            ['divider', 'مقسم الجهد والتيار', 'Voltage & current dividers', 'الحل بالخطوات', 'Solved step by step', 'c', 'divider', 'electrical-2', 'مجزئ voltage divider rule current divider'],
            ['super', 'التراكب', 'Superposition', 'كل مصدر لوحده', 'One source at a time', 'c', 'super', 'electrical-3', 'superposition'],
            ['source', 'تحويل المصادر', 'Source conversion', 'من جهد إلى تيار', 'Voltage source to current source', 'c', 'source', 'electrical-2', 'source transformation مصدر التيار مصدر الجهد'],
            ['power', 'القدرة والطاقة', 'Power & energy', 'واط وكيلوواط ساعة', 'Watts and kilowatt-hours', 'c', 'power', 'electrical-1', 'واط شحنة كولوم المقاومية مقاومة السلك kwh']]],
        ['dg', 'الرقمي', 'Digital', 'المختبر الرقمي', 'Digital lab', '34, 211, 238', 'ictest', 'cpu', 'بوابات، أنظمة عد، 74xx', 'Gates, numbers, 74xx', [
            ['ictest', 'فاحص الدوائر المتكاملة', 'IC tester', 'عائلة 74xx', '74xx family', 'd', 'ictest', 'digital-7', 'اي سي 7400 7408 7432 7404 chip'],
            ['probe', 'قلم الفحص المنطقي', 'Logic probe', '0 لو 1 لو نبضة', '0, 1 or a pulse', 'd', 'probe', 'digital-1 digital-7', 'مستويات المنطق ttl cmos'],
            ['pulse', 'محلّل النبضة', 'Pulse analyser', 'العرض وزمن الصعود', 'Width and rise time', 'd', 'pulse', 'digital-1', 'rise time fall time duty cycle clock الساعة'],
            ['logic', 'منشئ الدوائر المنطقية', 'Logic builder', 'من التعبير للدائرة', 'From expression to circuit', 'd', 'logic', 'digital-7', 'بوليان boolean جدول الحقيقة تبسيط كارنوف'],
            ['gates', 'البوابات المنطقية', 'Logic gates', 'سبع بوابات', 'Seven gates', 'x', 'gate', 'digital-7', 'and or not nand nor xor xnor'],
            ['adder', 'الجامع', 'Adder', 'نصفي وكامل', 'Half and full', 'x', 'adder', 'digital-6', 'half adder full adder'],
            ['seg', 'عارض الأرقام', '7-segment display', 'سبع قطع', 'Seven segments', 'x', 'seg', 'digital-5', 'bcd decoder 7447'],
            ['muxcnt', 'المختار والعدّاد', 'Multiplexer & counter', 'والقلابات', 'And flip-flops', 'x', 'digital', '', 'المحاكاة الرقمية mux flip flop jk'],
            ['convert', 'محوّل أنظمة العد', 'Base converter', 'ثنائي وثماني وسداسي عشر', 'Binary, octal, hexadecimal', 'c', 'convert', 'digital-2 digital-3 digital-4', 'تحويل عشري hex binary octal decimal'],
            ['binary', 'الحساب الثنائي', 'Binary arithmetic', 'والمتممات', 'And complements', 'c', 'binary', 'digital-6', 'جمع طرح ضرب قسمة المتمم complement'],
            ['codes', 'أنظمة الترميز', 'Codes', 'BCD و Gray و Excess-3', 'BCD, Gray, Excess-3', 'c', 'gray', 'digital-5', '2421 الاعداد السالبة signed']]],
        ['cp', 'المعالجات', 'Processors', 'مختبر المعالجات', 'Processor lab', '52, 211, 153', 'cpu', 'cpu', 'معالج 8085 وأوامره وأطرافه', '8085, code and pins', [
            ['cpu', 'معالج 8085', '8085 processor', 'اكتب ونفّذ', 'Write and run', 'd', 'cpu', '', 'تجارب المعالجات assembly اسمبلي'],
            ['io', 'لوحة الإدخال والإخراج', 'I/O board', 'مفاتيح ومصابيح', 'Switches and LEDs', 'd', 'io', '', 'in out port منافذ'],
            ['ref', 'جدول الأوامر', 'Instruction table', 'الرمز والشرح والمثال', 'Code, meaning, example', 'c', 'ref', '', 'opcode تعليمات']]],
        ['dr', 'الرسم', 'Drawing', 'مختبر الرسم', 'Drawing lab', '96, 165, 250', 'views', 'ruler', 'مساقط، أيزومتري، أوتوكاد', 'Views, isometric, CAD', [
            ['views', 'المساقط الثلاثة', 'Three views', 'دوّر المجسم وشوفهن', 'Turn the solid and see them', 'd', 'views', 'drawing-ch4', 'المسقط الامامي الافقي الجانبي projection'],
            ['iso', 'ورقة الأيزومتري', 'Isometric paper', 'ارسم على النقاط', 'Draw on the dots', 'd', 'iso', 'drawing-ch3 drawing-1', 'المنظور isometric'],
            ['cad', 'مدرّب الإحداثيات', 'Coordinate trainer', 'مطلقة ونسبية وقطبية', 'Absolute, relative, polar', 'd', 'cad', 'drawing-cad-3', 'اوتوكاد autocad line'],
            ['keys', 'أوامر الأوتوكاد', 'AutoCAD commands', 'الأمر واختصاره', 'Command and shortcut', 'c', 'keys', 'drawing-cad-2', 'اختصارات shortcuts'],
            ['scale', 'مقياس الرسم', 'Drawing scale', '1:50 و 1:100 وغيرها', '1:50, 1:100 and more', 'c', 'scale', 'drawing-ch1', ''],
            ['dims', 'قواعد الأبعاد', 'Dimension rules', 'الصح والغلط', 'Right and wrong', 'x', 'dims', 'drawing-ch1', 'dimension']]],
        ['ws', 'الورش', 'Workshops', 'مختبر الورش', 'Workshop lab', '251, 146, 60', 'stairs', 'gear', 'إنارة، سلم، جرس، أسلاك', 'Lights, stairs, wires', [
            ['light', 'دائرة الإنارة', 'Lighting circuit', 'مفتاح ومصابيح', 'Switch and lamps', 'x', 'light', 'workshops-2', ''],
            ['stairs', 'دائرة السلم', 'Staircase circuit', 'مفتاحين ومصباح', 'Two switches, one lamp', 'x', 'stairs', 'workshops-2', 'طرف سلم وسط سلم'],
            ['bell2', 'دائرة الجرس', 'Bell circuit', 'ضاغط ومحوّل', 'Push button and transformer', 'x', 'bell2', 'workshops-2', ''],
            ['fluor', 'مصباح الفلورسنت', 'Fluorescent lamp', 'البادئ والملف الخانق', 'Starter and choke', 'x', 'fluor', 'workshops-2', 'النيون ستارتر جوك'],
            ['wires', 'مقاسات الأسلاك', 'Wire sizes', 'المقطع والحمولة', 'Section and load', 'c', 'wires', 'workshops-2', 'القاطع'],
            ['vernier', 'القدمة ذات الورنية', 'Vernier caliper', 'تمرّن على القراءة', 'Practise reading it', 'd', 'vernier', '', 'فيرنير الورنية'],
            ['safety', 'السلامة والمطافئ', 'Safety & extinguishers', 'شنو تستعمل ووين', 'What to use and where', 'x', 'safety', 'workshops-1', 'مطفأة حريق']]],
        ['mt', 'الرياضيات', 'Maths', 'مختبر الرياضيات', 'Maths lab', '244, 114, 182', 'plot', 'sigma', 'راسم دوال، مشتقات، مثلثات', 'Plotter, calculus, trig', [
            ['plot', 'راسم الدوال', 'Function plotter', 'أي دالة تكتبها', 'Any function you type', 'd', 'plot', 'math-2', 'رسم بياني graph'],
            ['tan', 'المماس وميل المنحني', 'Tangent & slope', 'حرّك النقطة', 'Move the point', 'd', 'math', 'math-4', 'tangent'],
            ['unit', 'دائرة الوحدة', 'Unit circle', 'sin و cos و tan', 'sin, cos and tan', 'd', 'unit', 'math-2', 'مثلثات الزاوية راديان'],
            ['deriv', 'المشتقة بالخطوات', 'Derivative steps', 'القاعدة المستعملة', 'Which rule is used', 'c', 'deriv', 'math-3', 'مشتقات derivative'],
            ['limit', 'النهايات ولوبيتال', "Limits & L'Hôpital", 'حالة 0/0', 'The 0/0 case', 'c', 'limit', 'math-4', 'نهاية limit'],
            ['slope', 'الميل والمستقيم', 'Slope & lines', 'والبعد عن نقطة', 'And distance from a point', 'c', 'slope', 'math-1', 'معادلة المستقيم'],
            ['expo', 'الأسية واللوغاريتم', 'Exponentials & logs', 'القوانين والحل', 'Rules and solutions', 'c', 'expo', 'math-2', 'لوغاريتم ln log'],
            ['cool', 'قانون نيوتن للتبريد', "Newton's cooling", 'شوكت يبرد الچاي', 'When does the tea cool?', 'x', 'tea', 'math-2', 'تبريد']]]
    ].map(([id, n, en, full, fullEn, glow, pic, ic, hint, hintEn, tools]) => ({
        id, n, en, full, fullEn, glow, pic, ic, hint, hintEn,
        tools: tools.map(([id, n, en, d, dEn, k, pic, lec, w]) => ({ id, n, en, d, dEn, k, pic, lec: lec ? lec.split(' ') : [], w, fresh: LAB_NEW.has(id), soon: LAB_SOON.has(id) }))
    }));
    // المختبر والأداة الظاهرين (اللي ما مخفيهم الطالب، والجاهزين). والاسم حسب لغة التطبيق
    const labName = x => (window.Prefs.get('lang') === 'en' ? x.en : x.n);
    const labTools = l => l.tools.filter(t => !t.soon);
    const ACCENTS = [['cyan', 'فيروزي', '#22d3ee', '#8b5cf6'], ['blue', 'أزرق', '#60a5fa', '#818cf8'], ['violet', 'بنفسجي', '#a78bfa', '#ec4899'], ['pink', 'وردي', '#f472b6', '#a78bfa'], ['orange', 'برتقالي', '#fb923c', '#f43f5e'], ['green', 'أخضر', '#34d399', '#06b6d4']];
    const pOn = k => window.Prefs.get(k) !== 'off';      // الافتراضي شغّال
    const pYes = k => window.Prefs.get(k) === 'on';      // الافتراضي مطفّى
    const homeOn = k => !window.Prefs.hidden('homeOff', k);
    // ترتيب الشريط السفلي حسب الإعدادات (الأقسام الجديدة تنضاف بالأخير)، والمخفية تختفي منه
    const secOn = id => id !== 'chat' || !isStaff();   // المحادثة للطلاب بس
    const tabOrder = () => [...new Set(window.Prefs.get('tabs').filter(t => TABS.includes(t)).concat(TABS))].filter(secOn);
    function applyTabs() {
        const bar = document.querySelector('.tabbar');
        if (!bar) return;
        let n = 0;
        tabOrder().forEach(t => {
            const a = bar.querySelector(`a[data-tab="${t}"]`);
            if (!a) return;
            bar.appendChild(a);
            a.hidden = !TAB_FIXED.includes(t) && window.Prefs.hidden('tabsOff', t);
            if (!a.hidden) n++;
        });
        if (!secOn('chat')) bar.querySelector('a[data-tab="chat"]').hidden = true;
        bar.style.setProperty('--tabs', n);
    }
    const mb = b => (b >= 1073741824 ? (b / 1073741824).toFixed(1) + ' GB' : (b / 1048576).toFixed(b < 10485760 ? 1 : 0) + ' MB');
    const UP_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 15l6-6 6 6"/></svg>';
    const DOWN_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
    // كل قسم صفحة وحدها بيها إعداداته بس (#/settings/look)، و#/settings فهرس الأقسام ويبين حالة كل واحد. بالحاسبة الفهرس بالجنب والقسم يمّه.
    // [المفتاح، الأيقونة، الاسم، كلمات من داخل القسم حتى البحث يوصله]
    const SET_SECS = [
        ['look', 'sun', 'المظهر', 'الوضع الداكن الفاتح لون التطبيق حجم العرض الكتابة الخط المجسمات والصور'],
        ['fx', 'zap', 'الحركة والأداء', 'وضع الأداء الخفيف الكامل بطيء ثقيل تقليل الشفافية الزجاج السائل'],
        ['open', 'spark', 'فتح التطبيق', 'شاشة الفتح صوت الفتح الانميشن الشعار'],
        ['lang', 'globe', 'اللغة', 'عربي إنكليزي english language'],
        ['bar', 'dock', 'الشريط السفلي', 'ترتيب الأقسام إخفاء الأيقونات'],
        ['home', 'home', 'الرئيسية', 'الصفحة الرئيسية الترحيب المفضلة'],
        ['subj', 'book', 'المواد والمحاضرات', 'إخفاء مادة تبويب الاختبار القاموس'],
        ['lab', 'flask', 'المختبر', 'إخفاء أداة تجربة طاولة الأجهزة حركة التيار'],
        ['tt', 'cal', 'الجدول', 'صيغة الوقت الساعة 24 الأسبوع كله'],
        ['halls', 'map', 'القاعات', 'الخريطة ثلاثية الأبعاد حركة الطلاب والسيارات'],
        ['chat', 'chat', 'المحادثة', 'حجم الكتابة الخلفية صور البروفايل السحب للرد إخفاء نشاطي'],
        ['push', 'bell', 'التنبيهات', 'الإشعارات صوت الإشعار عدّاد الرسائل'],
        ['data', 'db', 'البيانات والتخزين', 'توفير البيانات النت المساحة مسح الملفات']];
    const SET_GROUPS = [['شكل التطبيق', ['look', 'fx', 'open', 'lang']], ['أقسام التطبيق', ['bar', 'home', 'subj', 'lab', 'tt', 'halls', 'chat']], ['التنبيهات والتخزين', ['push', 'data']]];
    const SET_QUICK = ['look', 'fx', 'bar', 'home', 'subj', 'lab', 'chat', 'push', 'data'];   // خانات «حسابي»
    const setSec = id => SET_SECS.find(x => x[0] === id);
    const labsOpen = new Set();   // قوائم الأدوات المفتوحة بقسم المختبر، تبقى مفتوحة بعد إعادة الرسم
    let setTop = 0;   // وين كان الفهرس لمن انفتح القسم، حتى الرجوع يرجع لنفس المكان
    function settings(sec) {
        setTab('me');
        const P = window.Prefs, en = P.get('lang') === 'en', wide = matchMedia('(min-width: 1024px)'), touch = matchMedia('(pointer: coarse)').matches;
        if (!setSec(sec) || !secOn(sec)) sec = '';
        let open = sec || 'look', ps = pushState();
        const labHid = (n, all) => (n ? (en ? `${all - n} of ${all} shown` : `${all - n} من ${all} ظاهرة`) : String(all));
        const tg = (on, attrs) => `<button class="tgl${on ? ' on' : ''}" role="switch" aria-checked="${on}" ${attrs}><i></i></button>`;
        const row = (title, sub, ctrl) => `<div class="set-row${/^<div class="seg/.test(ctrl) ? ' has-seg' : ''}"><div><b>${title}</b>${sub ? `<span class="faint">${sub}</span>` : ''}</div>${ctrl}</div>`;
        const seg = (k, opts, cls) => `<div class="seg mini${cls ? ' ' + cls : ''}" data-pref="${k}">${opts.map(([v, n]) => `<button data-v="${v}"${P.get(k) === v ? ' class="on"' : ''} aria-pressed="${P.get(k) === v}">${n}</button>`).join('')}</div>`;
        const onoff = (k, title, sub) => row(title, sub, tg(pOn(k), `data-onoff="${k}" aria-label="${esc(title)}"`));
        const yes = (k, title, sub) => row(title, sub, tg(pYes(k), `data-yes="${k}" aria-label="${esc(title)}"`));
        const shown = (k, id, title) => row(esc(title), '', tg(!P.hidden(k, id), `data-list="${k}" data-id="${esc(id)}" aria-label="${esc(title)}"`));
        const card = body => `<div class="card settings">${body}</div>`, part = (title, body) => `<h3 class="set-h">${title}</h3>${card(body)}`, note = t => `<p class="faint set-note">${t}</p>`;
        const tabRows = () => tabOrder().map((t, i, a) => {
            const fixed = TAB_FIXED.includes(t), on = fixed || !P.hidden('tabsOff', t), svg = (document.querySelector(`.tabbar a[data-tab="${t}"] svg`) || {}).outerHTML || '';
            return `<div class="tab-row${on ? '' : ' off'}" data-tab-row="${t}"><span class="tab-ic">${svg}</span><b>${TAB_NAMES[t]}</b>
                <span class="tab-mv"><button class="icon-btn sm" data-move="-1" aria-label="${TAB_NAMES[t]}: لفوق"${i ? '' : ' disabled'}>${UP_IC}</button><button class="icon-btn sm" data-move="1" aria-label="${TAB_NAMES[t]}: لتحت"${i < a.length - 1 ? '' : ' disabled'}>${DOWN_IC}</button></span>
                ${fixed ? '<span class="faint tab-fix">دائمًا</span>' : tg(on, `data-tabtg="${t}" aria-label="${TAB_NAMES[t]}"`)}</div>`;
        }).join('');
        const THEMES = [['dark', 'داكن'], ['light', 'فاتح'], ['auto', 'تلقائي']], ZOOM = [['90', 'صغير'], ['100', 'عادي'], ['110', 'كبير'], ['125', 'أكبر']];
        const PERF = [['auto', 'تلقائي'], ['full', 'كامل'], ['light', 'خفيف']], SPL = [['on', 'مرة باليوم'], ['all', 'كل مرة'], ['off', 'إيقاف']];
        const TEXT = [['s', 'صغير'], ['m', 'عادي'], ['l', 'كبير'], ['xl', 'أكبر']], WALL = [['circuit', 'دوائر'], ['dots', 'نقاط'], ['grid', 'مربعات'], ['plain', 'سادة']];
        // إعدادات كل قسم
        const BODY = {
            look: () => card(
                row('الوضع', 'التلقائي يتبع إعداد الموبايل', seg('theme', THEMES)) +
                row('لون التطبيق', '', `<div class="swatches" data-pref="accent" role="radiogroup" aria-label="لون التطبيق">${ACCENTS.map(([v, n, c1, c2]) => `<button data-v="${v}" class="${P.get('accent') === v ? 'on' : ''}" role="radio" aria-checked="${P.get('accent') === v}" aria-label="${n}" title="${n}" style="--c1:${c1};--c2:${c2}"><i></i></button>`).join('')}</div>`) +
                row('حجم العرض', 'يكبّر أو يصغّر الكتابة والصفحات', seg('zoom', ZOOM)) +
                onoff('pics', 'المجسمات والصور', 'مجسمات المواد والصفحات وأغلفة الملفات. أطفئها إذا تريد أيقونات بسيطة بدالها')),
            fx: () => {
                const lite = P.lite(), m = P.get('perf');
                return card(
                    row('وضع الأداء', lite ? (m === 'auto' ? 'هسه خفيف، لأن هذا الجهاز يتأخر بالمؤثرات' : 'أشرطة ونوافذ بلا تضبيب، والصفحات تفتح بلا حركة. أسرع وأخف على البطارية')
                        : m === 'auto' ? 'هسه كامل. وإذا الجهاز صار يتأخر، يتحول للخفيف وحده' : 'الزجاج والحركة بكل تفاصيلهم، حتى إذا الجهاز بطيء', seg('perf', PERF)) +
                    (P.calm ? row('الحركة', 'مطفية من إعدادات الجهاز نفسه', '') : onoff('motion', 'الحركة', 'ظهور الصفحات والنوافذ، وحركة الخارطة والمجسمات')) +
                    (lite ? '' : yes('solid', 'تقليل الشفافية', 'خلفيات ثابتة بدل الزجاج المضبب: أوضح وأخف على الموبايل') +
                        (window.Glass && !pYes('solid') ? onoff('glass', 'تأثير الزجاج السائل', 'انكسار الضوء على حواف الشريط والنوافذ') : '')));
            },
            open: () => card(row('شاشة الفتح', 'انميشن الشعار لما تفتح التطبيق', seg('splash', SPL)) + (P.get('splash') === 'off' ? '' : onoff('sound', 'صوت الفتح', 'صوت خفيف ويا انميشن الفتح'))),
            lang: () => card(row('لغة التطبيق', 'الأزرار وأسماء المواد والمحاضرات', seg('lang', [['ar', 'عربي'], ['en', 'English']], 'no-i18n'))),
            bar: () => card(`<div class="tab-rows" id="setTabs">${tabRows()}</div>` + onoff('tabLabels', 'أسماء الأقسام تحت الأيقونات', 'أطفئها حتى يبقى الشريط أيقونات بس') +
                '<div class="btns set-btns"><button class="btn sm ghost" data-act="tabs-reset">الترتيب الافتراضي</button></div>') +
                note('الرئيسية وحسابي يبقون دائمًا بالشريط، لأن الإعدادات من حسابي. القسم المخفي ينفتح من الروابط داخل التطبيق.'),
            home: () => part('الظاهر بالصفحة الرئيسية', HOME_PARTS.map(([k, n]) => shown('homeOff', k, n)).join('')),
            subj: () => (DB.subjects.length ? part('المواد الظاهرة', DB.subjects.map(s => shown('subjOff', s.id, s.name)).join('')) : '') +
                part('داخل المادة والمحاضرة', onoff('quiz', 'تبويب الاختبار بالمحاضرات', 'أطفئه إذا ما تريد اختبارات المراجعة') + onoff('dict', 'قاموس المصطلحات', 'زره بصفحة المادة والمحاضرة، ونتائجه بالبحث')),
            lab: () => part('المختبرات وأدواتها', LABS.filter(l => labTools(l).length).map(l => {
                    const on = !P.hidden('labOff', l.id), ts = labTools(l), n = ts.filter(t => P.hidden('labOff', t.id)).length;
                    return `<div class="set-lab no-i18n">${shown('labOff', l.id, labName(l))}${on ? `<details data-lab="${l.id}"${labsOpen.has(l.id) ? ' open' : ''}><summary>${en ? 'Tools' : 'الأدوات'} <small data-n>${labHid(n, ts.length)}</small></summary>${ts.map(t => shown('labOff', t.id, labName(t))).join('')}</details>` : ''}</div>`;
                }).join('')) +
                part('داخل المختبر', onoff('labBench', 'طاولة الأجهزة', 'صورة الطاولة بمختبر الكهرباء. أطفئها إذا تريد الأجهزة قائمة مثل باقي الأدوات') + onoff('flow', 'حركة التيار بالدوائر', 'النقاط اللي تمشي على الأسلاك باتجاه التيار')),
            tt: () => card(row('صيغة الوقت', '', seg('clock', [['12', '2:30'], ['12p', en ? '2:30 PM' : '2:30 م'], ['24', '14:30']], 'no-i18n')) +
                (wide.matches ? '' : yes('ttWeek', 'الأسبوع كله بالموبايل', 'بدل يوم واحد بأزرار الأيام'))),
            halls: () => card(onoff('map3d', 'خريطة الجامعة ثلاثية الأبعاد', 'أطفئها إذا الموبايل يثقل، وتبقى البنايات وقائمة القاعات') +
                (pOn('map3d') && P.motionOn() && !P.lite() ? onoff('mapLife', 'حركة الطلاب والسيارات', 'أطفئها إذا تريد الخارطة هادئة') : '')),
            chat: () => part('الشكل', row('حجم الكتابة', '', seg('chatText', TEXT)) + row('خلفية المحادثة', '', seg('chatWall', WALL)) +
                    onoff('chatFaces', 'صور البروفايل', 'أطفئها إذا تريد الحروف الأولى من الاسم بدل صور الطلاب')) +
                part('الأقسام', row('لمن تفتح المحادثة', '', seg('chatStart', [['list', 'القائمة'], ['last', 'آخر قسم'], ['group', 'كروبي'], ['all', 'العام']])) + onoff('chatAll', 'القسم العام', 'أطفئه إذا تريد قسم كروبك بس')) +
                part('الرسائل', (touch ? onoff('chatSwipe', 'السحب للرد', 'اسحب الرسالة لليمين أو لليسار حتى ترد عليها') + onoff('chatTap', 'ضغطتين للإعجاب', 'اضغط على الرسالة مرتين ورا بعض')
                    : onoff('enterSend', 'الإرسال بزر Enter', 'على الحاسبة: Enter يرسل، و Shift+Enter سطر جديد')) +
                    onoff('chatPhotos', 'تحميل الصور وحدها', 'أطفئها حتى ما تتحمّل صورة إلا لمن تضغط عليها') + yes('chatSound', 'أصوات المحادثة', 'صوت خفيف لمن ترسل أو توصلك رسالة والمحادثة مفتوحة')) +
                part('الخصوصية', yes('chatHide', 'إخفاء نشاطي', 'محد يعرف إذا قريت أو متصل أو تكتب، وأنت هم ما تشوف نشاط غيرك')) +
                note('<a href="#/settings/push" data-sec="push">إشعارات المحادثة وعدّادها بقسم التنبيهات</a>'),
            push: () => part('المحاضرات والإعلانات', row('إشعارات المحاضرات والإعلانات', pushRowText(ps), ['on', 'off'].includes(ps) ? tg(ps === 'on', 'data-act="push" aria-label="التنبيهات"') : '') +
                    (ps === 'on' ? row('صوت الإشعار', 'جرّب إشعار حتى تسمع الصوت', '<button type="button" class="btn sm ghost" data-act="test-push">جرّب</button>') : '') +
                    onoff('newsBadge', 'عدّاد الإعلانات الجديدة', 'رقم صغير على قسم التنبيهات لما ينزل إعلان جديد')) +
                part('المحادثة', (Chat.pushReady() && ps === 'on' ? row('إشعارات المحادثة', 'توصلك والتطبيق مسدود', seg('chatPush', [['all', 'الكل'], ['me', 'الردود عليّ'], ['off', 'مطفية']])) : '') +
                    onoff('chatBadge', 'عدّاد الرسائل الجديدة', 'رقم على قسم المحادثة بالشريط، وعلى أيقونة التطبيق')),
            data: () => part('استهلاك النت', yes('saver', 'توفير البيانات', 'الفيديو ما يتحمّل إلا لما تضغط تشغيل، وبدون صور الغلاف')) +
                part('المحفوظ على هذا الجهاز', row('المساحة المستخدمة على هذا الجهاز', '<span class="ltr" data-usage>…</span>', '') +
                    row('ملفات المحاضرات المحفوظة', 'تنمسح من الجهاز وتتحمّل من جديد لما تفتحها', '<button class="btn sm ghost" data-clear="files">امسح</button>') +
                    row('نتائج الاختبارات', 'أفضل نتيجة سجلتها بكل اختبار', '<button class="btn sm ghost" data-clear="quiz">امسح</button>') +
                    row('المذاكرة', 'المحاضرات المدروسة والمفضلة وملاحظاتك', '<button class="btn sm ghost" data-clear="study">امسح</button>') +
                    row('شغلك بالمختبر', 'الدوائر والمقاومات والرسوم اللي سويتها', '<button class="btn sm ghost" data-clear="lab">امسح</button>'))
        };
        // حالة كل قسم بالفهرس، حتى الطالب يعرفها قبل ما يفتحه
        const nm = (l, v) => (l.find(x => x[0] === v) || [])[1], hid = n => (n === 0 ? 'كلها ظاهرة' : n === 1 ? 'واحد مخفي' : `${n} مخفية`), off = (k, l) => hid(l.filter(id => P.hidden(k, id)).length);
        const NOW = {
            look: () => [nm(THEMES, P.get('theme')), nm(ACCENTS, P.get('accent'))], fx: () => [nm(PERF, P.lite() ? 'light' : P.get('perf')), P.motionOn() ? '' : 'بلا حركة'],
            open: () => [P.get('splash') === 'off' ? 'مطفية' : nm(SPL, P.get('splash'))], lang: () => [en ? 'English' : 'عربي'], bar: () => [off('tabsOff', TABS)], home: () => [off('homeOff', HOME_PARTS.map(x => x[0]))],
            subj: () => [off('subjOff', DB.subjects.map(s => s.id))], lab: () => { const l = LABS.filter(x => labTools(x).length && !P.hidden('labOff', x.id)); return [en ? `${l.length} labs` : l.length === 1 ? 'مختبر واحد' : l.length === 2 ? 'مختبرين' : `${l.length} مختبرات`, hid(l.flatMap(labTools).filter(t => P.hidden('labOff', t.id)).length).replace('كلها ظاهرة', '')]; }, tt: () => [P.get('clock') === '24' ? '24 ساعة' : '12 ساعة'], halls: () => [pOn('map3d') ? 'خريطة ثلاثية الأبعاد' : 'قائمة بلا خريطة'],
            chat: () => [nm(WALL, P.get('chatWall')), pYes('chatHide') ? 'نشاطك مخفي' : ''], push: () => [{ on: 'شغّالة', off: 'مطفية', ios: 'تحتاج تثبيت التطبيق', denied: 'مقفولة من المتصفح' }[ps] || 'ما مدعومة'], data: () => [pYes('saver') ? 'توفير البيانات شغّال' : '', '<span class="ltr" data-usage>…</span>']
        };
        const now = id => NOW[id]().filter(Boolean).map(t => `<span>${t}</span>`).join(' · ');
        const link = id => { const [, ic, n] = setSec(id); return `<a class="set-i" href="#/settings/${id}" data-sec="${id}"><span class="tab-ic">${I(ic)}</span><span class="set-t"><b>${n}</b><small></small></span>${ICON.chev}</a>`; };
        $view.innerHTML = `<div class="set-wrap${sec ? ' at-sec' : ''}"><nav class="set-ix" aria-label="أقسام الإعدادات">${SET_GROUPS.map(([t, l]) => `<h3 class="set-h">${t}</h3><div class="card set-list">${l.filter(secOn).map(link).join('')}</div>`).join('')}
                <div class="card set-list set-reset"><button class="set-i" data-clear="prefs"><span class="tab-ic">${I('undo')}</span><span class="set-t"><b>إرجاع كل الإعدادات</b><small>مثل أول مرة، واللغة تبقى</small></span></button></div></nav>
            <section class="set-pane" id="setPane"></section></div>${CREDIT}`;
        const $wrap = $view.querySelector('.set-wrap'), $pane = $wrap.querySelector('.set-pane');
        const head = () => { const one = $wrap.classList.contains('at-sec') && !wide.matches; setHead(one ? setSec(open)[2] : 'الإعدادات', one ? '#/settings' : '#/me'); };
        const flip = (b, on) => { b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); };
        const usage = () => {
            const u = [...$wrap.querySelectorAll('[data-usage]')], put = t => u.forEach(x => { x.textContent = t; });
            if (!navigator.storage || !navigator.storage.estimate) return put('—');
            navigator.storage.estimate().then(r => put(mb(r.usage || 0))).catch(() => put('—'));
        };
        const refresh = () => {
            $wrap.querySelectorAll('.set-ix .set-i[data-sec]').forEach(a => { const on = a.dataset.sec === open; a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); a.querySelector('small').innerHTML = now(a.dataset.sec); });
            usage();
        };
        // draw: القسم المفتوح. والزر اللي عليه لوحة المفاتيح يبقى عليها بعد إعادة الرسم
        const draw = () => {
            const f = $pane.contains(document.activeElement) ? document.activeElement : null, d = f ? f.dataset : {}, g = f && f.closest('[data-pref]');
            const at = !f ? '' : g ? `[data-pref="${g.dataset.pref}"] [data-v="${d.v}"]` : d.onoff ? `[data-onoff="${d.onoff}"]` : d.yes ? `[data-yes="${d.yes}"]` : d.act ? `[data-act="${d.act}"]` : d.list ? `[data-list="${d.list}"][data-id="${d.id}"]` : '';
            const [, ic, n] = setSec(open); ps = pushState();
            $pane.innerHTML = `<h2 class="dk-only set-title"><span class="tab-ic">${I(ic)}</span>${n}</h2>${BODY[open]()}`;
            refresh();
            const b = at && $pane.querySelector(at); if (b) b.focus({ preventScroll: true });
        };
        const after = (k, id) => {
            if (k === 'labOff') {   // المختبر نفسه يطلّع أو يخفي قائمة أدواته، والأداة تغيّر عددها بس
                const l = LABS.find(x => x.id === id), of = LABS.find(x => x.tools.some(t => t.id === id));
                if (l) draw(); else if (of) { const ts = labTools(of), n = $pane.querySelector(`[data-lab="${of.id}"] [data-n]`); if (n) n.textContent = labHid(ts.filter(t => P.hidden('labOff', t.id)).length, ts.length); }
            }
            if (window.Glass && ['glass', 'solid', 'perf', 'motion'].includes(k)) window.Glass.sync();
            if (k === 'sound' && pOn('sound')) { try { const c = new (window.AudioContext || window.webkitAudioContext)(); splashSound(c, c.currentTime + 0.05); setTimeout(() => c.close(), 3000); } catch (e) { /* */ } }
            if (k === 'newsBadge') newsBadge();
            if (k === 'chatFaces') Chat.faceShow();
            if (k === 'chatBadge' || k === 'chatAll') Chat.badge();
            if (k === 'chatPush' || k === 'chatAll') Chat.pushSync(true); else if (k === 'chatBadge') Chat.pushSync();
            if (['perf', 'solid', 'splash', 'map3d'].includes(k)) draw(); else refresh();   // هاي تطلّع أو تخفي سطور بنفس القسم
        };
        const wipe = async k => {
            const ask = { files: 'تمسح ملفات المحاضرات المحفوظة على هذا الجهاز؟', quiz: 'تمسح نتائج اختباراتك؟', study: 'تمسح المحاضرات المدروسة والمفضلة وملاحظاتك؟', lab: 'تمسح دوائرك ومقاوماتك ورسومك بالمختبر؟', prefs: 'ترجّع كل الإعدادات مثل أول مرة؟' }[k];
            if (!confirm(ask)) return;
            if (k === 'files') { try { if ('caches' in window) await caches.delete('lectures-files-v1'); } catch (er) { /* */ } }
            else if (k === 'quiz') localStorage.removeItem(QUIZ_KEY);
            else if (k === 'study') [STUDIED, FAVS, NOTES].forEach(x => localStorage.removeItem(x));
            else if (k === 'lab') { LAB_KEYS.forEach(x => localStorage.removeItem(x)); if (window.Lab && window.Lab.forget) window.Lab.forget(); }
            else { P.reset(); toast('رجعت الإعدادات مثل أول مرة'); setTimeout(() => location.reload(), 500); return; }
            toast('انمسحت'); usage();
        };
        // الشريط السفلي: إخفاء وإظهار، وتقديم وتأخير
        const tabMove = (r, mv) => {
            const id = r.dataset.tabRow, $tabs = document.getElementById('setTabs');
            if (!mv) P.hide('tabsOff', id, !P.hidden('tabsOff', id));
            else {
                const o = tabOrder(), i = o.indexOf(id), j = i + +mv.dataset.move;
                if (j < 0 || j >= o.length) return;
                [o[i], o[j]] = [o[j], o[i]];
                P.set('tabs', o);
            }
            applyTabs(); $tabs.innerHTML = tabRows(); refresh();
            const f = $tabs.querySelector(`[data-tab-row="${id}"] ${mv ? `[data-move="${mv.dataset.move}"]` : '[data-tabtg]'}`);
            if (f && !f.disabled) f.focus({ preventScroll: true });
        };
        $wrap.addEventListener('toggle', e => { const id = e.target.dataset && e.target.dataset.lab; if (id) labsOpen[e.target.open ? 'add' : 'delete'](id); }, true);
        $wrap.addEventListener('click', async e => {   // مو على $view نفسه: يبقى بين الصفحات، فكل زيارة تضيف مستمع والضغطة تشتغل مرتين
            const on = s => e.target.closest(s); let b;
            if ((b = on('[data-sec]'))) {
                if (e.ctrlKey || e.metaKey || e.shiftKey) return;
                if (!wide.matches) { if (!$wrap.classList.contains('at-sec')) setTop = window.scrollY; return; }   // بالموبايل: صفحة جديدة، وزر الرجوع يرجع للفهرس
                e.preventDefault(); open = b.dataset.sec; $wrap.classList.add('at-sec');
                history.replaceState(null, '', '#/settings/' + open); window.scrollTo(0, 0); draw();
            } else if ((b = on('[data-pref] button[data-v]'))) {
                const g = b.closest('[data-pref]'), k = g.dataset.pref;
                g.querySelectorAll('button[data-v]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute(x.hasAttribute('aria-checked') ? 'aria-checked' : 'aria-pressed', String(x === b)); });
                P.set(k, b.dataset.v);   // اللغة تعيد تحميل الصفحة
                after(k);
            } else if ((b = on('[data-onoff]'))) { const k = b.dataset.onoff, v = !pOn(k); P.set(k, v ? 'on' : 'off'); flip(b, v); after(k);
            } else if ((b = on('[data-yes]'))) { const k = b.dataset.yes, v = !pYes(k); P.set(k, v ? 'on' : 'off'); flip(b, v); after(k);
            } else if ((b = on('[data-list]'))) { const k = b.dataset.list, v = P.hidden(k, b.dataset.id); P.hide(k, b.dataset.id, !v); flip(b, v); after(k, b.dataset.id);
            } else if ((b = on('[data-move], [data-tabtg]'))) tabMove(b.closest('[data-tab-row]'), 'move' in b.dataset ? b : null);
            else if ((b = on('[data-clear]'))) wipe(b.dataset.clear);
            else if ((b = on('[data-act="tabs-reset"]'))) { P.set('tabs', []); P.set('tabsOff', []); applyTabs(); draw(); toast('رجع الشريط مثل ما كان'); }
            else if ((b = on('[data-act="test-push"]'))) testPush(b);
            else if ((b = on('[data-act="push"]'))) {
                const v = pushState() !== 'on'; flip(b, v); b.disabled = true;
                try { if (v) await pushOn(); else await pushOff(); } catch (er) { toast('تعذر تفعيل التنبيهات، جرّب مرة ثانية'); }
                if ($wrap.isConnected) draw();
            }
        });
        wide.onchange = () => { if ($wrap.isConnected) { head(); draw(); } };   // تدوير التابلت
        head(); draw();
        if (!sec && setTop) { const y = setTop; setTop = 0; window.scrollTo(0, y); }
    }
    // إشعار تجربة من الجهاز نفسه: يطلع بعد ثانيتين حتى تلحق تطلع من التطبيق وتسمع الصوت مثل الإشعار الحقيقي
    async function testPush(btn) {
        try {
            const reg = await navigator.serviceWorker.ready; btn.disabled = true; toast('بعد ثانيتين يوصلك إشعار تجربة');
            setTimeout(() => { btn.disabled = false; reg.showNotification('\u200fإشعار تجربة', { body: '\u200fهيج راح يوصلك إشعار المحاضرة أو الإعلان', tag: 'test', lang: 'ar', dir: 'rtl',
                icon: 'icons/icon-192.png?v=4', badge: 'icons/badge-96.png', silent: false, renotify: true, vibrate: [180, 80, 180], data: { url: './#/settings/push' } }); }, 2000);
        } catch (e) { toast('تعذر إرسال الإشعار'); }
    }

    const CREDIT = `<p class="credit">التطوير بواسطة <b>منتظر محمد عباس</b></p>`;
    // ===== حسابي =====
    function me() {
        const st = student(), g = myGroup();
        setTab('me'); setHead('حسابي');
        const today = g ? classesOf(new Date().getDay(), g.id).length : 0;
        const stats = st.acc ? [[DB.groups.length, 'الكروبات'], [DB.lectures.length, 'المحاضرات'], [DB.subjects.length, 'المواد']]
            : [[g ? esc(String(g.name).replace(/^كروب\s*/, '')) : '—', 'الكروب', 'ltr'], [today, 'محاضرات اليوم'], [DB.subjects.length, 'مواد']];
        $view.innerHTML = `<div class="cols me-cols"><div class="col">
            <section class="hero profile">
                ${Chat.myFace()}
                <h2>${esc(fullName(st))}</h2>
                <p>${st.acc ? esc(st.role) : g && g.note ? esc(g.note) : g ? esc(g.name) : 'الكروب غير معروف'}</p>
                <div class="pstats">${stats.map(([n, t, c]) => `<div><b${c ? ` class="${c}"` : ''}>${n}</b><span>${t}</span></div>`).join('')}</div>
            </section>
            ${st.admin ? `<div class="card" style="margin-top:12px"><span class="badge ok">مشرف</span>
                <div class="btns" style="margin-top:10px">${st.acc ? `<a class="btn" href="#/admin" style="flex:1 1 auto">${I('pen')} لوحة المشرف</a>` : `<a class="btn" href="#/groups" style="flex:1 1 auto">${I('users')} الكروبات والأسماء</a>
                <a class="btn ghost" href="#/admin">لوحة المشرف</a>`}</div></div>` : ''}
            <div class="me-tiles">
                ${st.acc ? `<button id="newPw"><i>${I('lock')}</i>تغيير كلمة المرور</button>` : `<a href="#/timetable"><i>${I('cal')}</i>جدولي</a>`}
                <button id="report"><i>${I('chat')}</i>بلّغ عن مشكلة</button>
                <a href="#/privacy"><i>${I('lock')}</i>الخصوصية</a>
                <button id="out" class="out"><i>${I('out')}</i>تسجيل الخروج</button>
            </div>
            ${installCard()}
            </div><div class="col">
            <div class="section-title"><h3>${I('gear')} الإعدادات</h3></div>
            <a class="card set-link" href="#/settings"><i>${I('gear', 22)}</i><span><b>كل الإعدادات</b><span class="faint">كل خانة بيها إعداداتها وحدها، والبقية بالفهرس</span></span></a>
            <div class="set-quick">${SET_QUICK.map(id => setSec(secOn(id) ? id : 'tt')).map(([id, ic, n]) => `<a href="#/settings/${id}">${I(ic)}<span>${n}</span></a>`).join('')}</div>
            ${CREDIT}
            </div></div>`;
        bindInstall($view); bindPush($view);
        if (st.acc) document.getElementById('newPw').onclick = newPassword;
        else { $view.querySelector('.me-face').onclick = Chat.faceEdit; Chat.faceHome(); }
        document.getElementById('report').onclick = () => {
            const bg = document.createElement('div'); bg.className = 'sheet-bg';
            bg.innerHTML = `<div class="sheet report"><h3>${I('chat')} الإبلاغ عن مشكلة</h3>
                <p class="faint" style="margin:4px 0 0">واجهتك مشكلة أو عندك اقتراح؟ راسلني على واتساب أو اتصل.</p>
                <span class="ltr phone">${SUPPORT_PHONE}</span>
                <div class="btns" style="margin-top:14px">
                    <a class="btn" style="flex:1" href="${esc(reportLink(st, g))}" target="_blank" rel="noopener">${I('chat')} واتساب</a>
                    <a class="btn ghost" href="tel:${SUPPORT_PHONE}">${I('phone')} اتصال</a></div></div>`;
            showSheet(bg);
            bg.addEventListener('click', e => { if (e.target === bg || e.target.closest('a')) bg.remove(); });
        };
        document.getElementById('out').onclick = () => {
            const mine = [STUDIED, FAVS, NOTES, QUIZ_KEY, 'lab:my:v1', 'lab:kit:v1'].some(k => !/^(|null|\[\]|\{\})$/.test(localStorage.getItem(k) || '')) || /"[ic]":\[[^\]]/.test(localStorage.getItem('lab:draw:v1') || '');
            if (!confirm(mine ? 'تسجيل الخروج من هذا الجهاز؟ راح تنمسح منه ملاحظاتك، والمحاضرات المفضلة والمدروسة، ونتائج اختباراتك، ودوائرك ورسومك بالمختبر.' : 'تسجيل الخروج من هذا الجهاز؟')) return;
            if (st.acc) window.AppData.admin.signOut().catch(() => {});
            clearStudent(); applyTabs(); localStorage.removeItem(NAMES_PW); dropAdminNames();
            [...LAB_KEYS, STUDIED, FAVS, NOTES, QUIZ_KEY].forEach(k => localStorage.removeItem(k));   // شغل المختبر، والمذاكرة ونتائج الاختبارات
            if (window.Lab && window.Lab.forget) window.Lab.forget();
            try { if (navigator.credentials && navigator.credentials.preventSilentAccess) navigator.credentials.preventSilentAccess().catch(() => {}); } catch (e) { /* */ } namesKey = null; namesCache = null; location.hash = '#/'; route();
        };
    }

    // المشرف اللي انطيناه حساب جاهز يحط كلمة مرور يعرفها هو بس
    function newPassword() {
        const bg = document.createElement('div'); bg.className = 'sheet-bg';
        bg.innerHTML = `<form class="sheet" novalidate><h3>تغيير كلمة المرور</h3>
            <input name="u" type="email" autocomplete="username" style="display:none">
            <label class="f"><span>كلمة المرور الجديدة</span><input class="inp ltr" name="a" type="password" autocomplete="new-password"></label>
            <label class="f"><span>اكتبها مرة ثانية</span><input class="inp ltr" name="b" type="password" autocomplete="new-password"></label>
            <p class="faint" style="margin:8px 0 0">8 حروف أو أكثر.</p>
            <div class="btns" style="margin-top:16px"><button class="btn" type="submit" style="flex:1">حفظ</button><button class="btn ghost" type="button" id="pwX">إلغاء</button></div></form>`;
        showSheet(bg);
        const f = bg.querySelector('form'), ok = f.querySelector('[type=submit]');
        window.AppData.admin.session().then(s => { if (s) f.u.value = s.user.email; }).catch(() => {});   // حتى الموبايل يحدّث كلمة المرور المحفوظة عنده
        bg.querySelector('#pwX').onclick = () => bg.remove();
        f.onsubmit = async e => {
            e.preventDefault();
            if (f.a.value.length < 8) return toast('كلمة المرور لازم 8 حروف أو أكثر');
            if (f.a.value !== f.b.value) return toast('الكلمتين مو نفس الشي');
            ok.disabled = true;
            try { await window.AppData.admin.password(f.a.value); bg.remove(); toast('تغيّرت كلمة المرور'); }
            catch (err) { toast(/different from the old/i.test(err.message) ? 'هاي نفس كلمة المرور الحالية' : err.message, 4000); ok.disabled = false; }
        };
        setTimeout(() => f.a.focus(), 50);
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
    let namesKey = null, namesCache = null, namesFrom = {}, namesRun = 0;
    async function groups() {
        // الصفحة تنتظر الشبكة: إذا راح المشرف لصفحة ثانية بهالوقت، أو بدت رسمة أجدد، ما نرسم فوقها
        const run = ++namesRun, here = () => run === namesRun && /^#\/?groups(\/|$)/.test(location.hash);
        if (!here()) return;
        setTab(''); setHead('الكروبات والأسماء', '#/admin');
        document.body.classList.remove('gated');
        const list = sortGroups();
        if (!list.length) { $view.innerHTML = '<div class="card empty">لم تُضف الكروبات بعد</div>'; return; }
        if (!namesKey && localStorage.getItem(NAMES_PW)) {
            $view.innerHTML = '<div class="empty">جارٍ فتح القائمة…</div>';
            try { namesKey = await window.NameKey.unlock(localStorage.getItem(NAMES_PW), list); } catch (e) { localStorage.removeItem(NAMES_PW); }
            if (!here()) return;
        }
        if (!namesKey) {
            $view.innerHTML = `<form class="card" id="pf">
                <h3 style="margin-top:0">${I('users')} للمشرف فقط</h3>
                <p class="muted">${isStaff() ? 'قائمة الأسماء مشفرة، وكلمة مرورها غير كلمة مرور حسابك. اطلبها من صاحب التطبيق.' : 'قائمة الأسماء مشفرة. اكتب كلمة مرور المشرف لعرضها.'}</p>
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
        // كل كروب ينفك من نسخته الحالية: إذا تغيّرت قائمته من جهاز ثاني تنفك من جديد. واللي ما ينفك يبقى null وما ينكتب فوقه
        const names = namesCache || {}, key = namesKey;
        for (const g of list) if (!(g.id in names) || namesFrom[g.id] !== g.names_enc) {
            const blob = g.names_enc; let l = null;
            try { l = await window.NameKey.decryptNames(key, blob); } catch (e) { /* null */ }
            names[g.id] = l; namesFrom[g.id] = blob;
        }
        if (!namesKey) return;   // انقفلت القائمة وهي تنفتح
        namesCache = names;
        if (/^#\/?groups\/add\b/.test(location.hash)) {   // إضافة قائمة كاملة بلصقة وحدة (admin.js ← students)
            setHead('إضافة قائمة طلاب', '#/groups'); $view.onclick = null;
            const add = () => /^#\/?groups\/add\b/.test(location.hash);
            if (!window.AdminPanel) return need(() => window.loadJs('admin.js'), add, () => !!window.AdminPanel);
            return window.AdminPanel.students($view, {
                list, names, loginMsg, copy: copyLoginMsg, here: () => add() && !!namesKey,
                fresh: async () => { await reload(); if (add()) route(); },   // القائمة تغيّرت من جهاز ثاني: ناخذ الجديدة، واللي انلصق يبقى
                save: (g, more, keys) => writeNames(g, (namesCache[g.id] || []).concat(more), [], keys, more.map(([n, c], i) => [n, c, keys[i][0]]))
            });
        }
        // سجل الدخول: نطابق بصمات الأسماء ويا القائمة (الاسم الكامل أو أول ثلاثة)
        const seen = new Map();   // "كروب/رقم" ← صف السجل
        let logs = null, unknown = 0; const gone = [];
        try { logs = await window.AppData.admin.logins(); } catch (e) { logs = null; }
        if (logs) {
            const owners = new Map();
            for (const g of list) for (const [i, [n]] of (names[g.id] || []).entries()) {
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
        if (!here() || !namesKey) return;
        if (logs) adminAlerts(list).catch(() => {});
        const stamp = (g, i) => {
            if (!logs) return '';
            const r = seenOf(g, i);
            if (!r) return '<small class="seen no">ما دخل</small>';
            const ok = r.agreed_at ? ` · وافق على الإخلاء: ${new Date(r.agreed_at).toLocaleString('ar-IQ-u-nu-latn')}` : ' · ما مسجلة موافقته';
            return `<small class="seen${r.agreed_at ? ' agreed' : ''}" title="أول دخول: ${esc(new Date(r.first_at).toLocaleString('ar-IQ-u-nu-latn'))} · ${r.n} زيارة${esc(ok)}">${esc(ago(r.last_at))}${r.agreed_at ? ' · وافق' : ''}</small>`;
        };
        let q = '';
        const total = list.reduce((n, g) => n + (names[g.id] || []).length, 0);
        const day = Date.now() - 864e5;
        const recent = [...seen.entries()].sort((a, b) => (a[1].last_at < b[1].last_at ? 1 : -1)).slice(0, 8).map(([k, r]) => {
            const [gid, i] = k.split('/'); const g = list.find(x => String(x.id) === gid);
            return `<li><span>${esc(names[gid][+i][0])}</span><small class="seen">${esc(g ? g.name.replace('كروب ', '') : '')} · ${esc(ago(r.last_at))}</small></li>`;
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
            <div class="btns add-st"><a class="btn" href="#/groups/add">${I('users')} إضافة قائمة طلاب</a><button class="btn ghost" id="addSt">طالب واحد</button></div>
            ${logCard}
            <div class="card" style="margin-top:12px">
                <h3 style="margin:0 0 6px">${I('chat')} المحادثة</h3>
                <p class="faint" style="margin:0">يحسب مفتاح المحادثة لكل طالب على هذا الجهاز ويرفع بصمته بس، فكل طالب يدخل قسم كروبه والقسم العام، وأنت تشوف كل الأقسام. سوّيها مرة بعد ما تشغّل <span dir="ltr">supabase/chat.sql</span>، وبعدها تتحدث وحدها لمن تضيف طالب أو تغيّر رمز أو تحذف.</p>
                <button class="btn block" id="chatProv" style="margin-top:10px">تجهيز المحادثة لكل الطلاب</button></div>
            <div class="section-title"><h3>${I('users')} الكروبات (${list.length})</h3><span class="faint">${total} طالب</span></div>
            <div class="stack">${list.map(g => {
                const m = names[g.id] || [];
                return `<details class="card group">
                    <summary><span class="gname">${esc(g.name)}</span><span class="faint">${m.length} طالب${logs ? ` · دخل ${m.filter((_, i) => seenOf(g, i)).length}` : ''}</span>${ICON.chev}</summary>
                    ${g.note ? `<p class="muted" style="margin:8px 0 0">${rich(g.note)}</p>` : ''}
                    ${g.names_enc && !names[g.id] ? '<div class="note" style="margin-top:8px">ما انفتحت أسماء هذا الكروب: انحفظت بكلمة مرور ثانية. اكتب قائمته من جديد من لوحة المشرف.</div>' : ''}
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
        document.getElementById('lock').onclick = () => { namesKey = null; namesCache = null; namesFrom = {}; localStorage.removeItem(NAMES_PW); dropAdminNames(); groups(); };
        document.getElementById('q').oninput = e => {
            q = norm(e.target.value).replace(/ /g, '');
            if (q.length < 2) { $res.innerHTML = ''; return; }
            const hits = [];
            list.forEach(g => (names[g.id] || []).forEach(([n, c], i) => { if (norm(n).replace(/ /g, '').includes(q)) hits.push([n, c, g, i]); }));
            $res.innerHTML = hits.length ? `<div class="list" style="margin-top:10px">${hits.slice(0, 40).map(([n, c, g, i]) => `<div class="row">
                <span class="body"><span class="title">${esc(n)}</span><span class="sub">${esc(g.name)}</span></span>
                ${c ? `<button type="button" class="code" data-n="${esc(n)}" data-c="${esc(c)}" title="نسخ رسالة الدخول">${esc(c)}</button>` : ''}<button type="button" class="st-edit" data-g="${esc(g.id)}" data-i="${i}" aria-label="إدارة ${esc(n)}">${I('gear', 16)}</button></div>`).join('')}</div>`
                : '<div class="card empty" style="margin-top:10px">لا توجد نتائج</div>';
        };
        document.getElementById('addSt').onclick = () => studentSheet(list);
        const cp = document.getElementById('chatProv');
        cp.onclick = async () => {
            let k = 0; cp.disabled = true;
            const tick = () => { cp.textContent = `جارٍ التجهيز… ${++k} من ${total}`; };
            try { const n = await chatProvision(null, tick); cp.textContent = 'تجهزت المحادثة'; toast(`تجهزت المحادثة لـ${total} طالب (${n} مفتاح)`, 4000); }
            catch (e) {
                toast(/chat_keys|relation|schema cache|PGRST/i.test(e.message) ? 'شغّل supabase/chat.sql من Supabase أول' : e.message, 5000);
                cp.disabled = false; cp.textContent = 'تجهيز المحادثة لكل الطلاب';
            }
        };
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

    // ===== تجهيز المحادثة: مفاتيح المحادثة لكل الطلاب تنحسب على جهاز المشرف من القائمة المشفرة، وترتفع بصماتها بس =====
    const shortName = n => {
        const w = String(n || '').trim().split(/\s+/), out = [];
        for (let i = 0; i < w.length && out.length < 2; i++) out.push(/^(عبد|ابو|أبو)$/.test(w[i]) && i + 1 < w.length ? `${w[i]} ${w[++i]}` : w[i]);
        return out.join(' ');
    };
    async function chatRows(g, onStep, names = (namesCache && namesCache[g.id]) || []) {
        const rows = new Map(), adm = DB.admins || [], NK = window.NameKey;
        const one = async ([n, c, f]) => {   // f: بصمته إذا محسوبة
            if (n && c) {
                const [[lf], cks] = await Promise.all([f ? [f] : NK.keys(n, c), NK.chatKeys(n, c)]);
                const isAdm = adm.some(k => k && (k[0] === lf || k[1] === lf));
                for (const ck of cks) if (ck) { const h = await NK.sha256(ck); rows.set(h, { h, g: g.id, name: shortName(n), is_admin: isAdm }); }
            }
            if (onStep) onStep();
        };
        for (let i = 0; i < names.length; i += 6) await Promise.all(names.slice(i, i + 6).map(one));
        return [...rows.values()];
    }
    // عملية وحدة بالوقت: إذا أضاف طالبين ورا بعض، الثانية تنتظر الأولى حتى ما تحذف وحدة مفاتيح الثانية
    let chatProvQ = Promise.resolve();
    const chatProvision = (gid, onStep) => (chatProvQ = chatProvQ.catch(() => {}).then(async () => {
        if (!namesKey || !namesCache) throw new Error('افتح قائمة الأسماء أول');
        const list = gid ? DB.groups.filter(g => String(g.id) === String(gid)) : sortGroups();
        list.forEach(namesOpen);
        let rows = [];
        for (const g of list) rows = rows.concat(await chatRows(g, onStep));
        if (!gid && !rows.length) throw new Error('قائمة الأسماء فارغة');
        await window.AppData.admin.chatKeys(rows, gid || null);
        return rows.length;
    }));
    // طلاب انضافوا بلصقة وحدة: الباقين ما تغيّروا، فما نعيد حساب الكروب كله
    const chatAdd = (g, fresh) => (chatProvQ = chatProvQ.catch(() => {}).then(async () => window.AppData.admin.chatKeys(await chatRows(g, null, fresh), g.id, true)));

    // ===== إدارة الطلاب: إضافة، حذف، رمز جديد =====
    // البصمات مجموعة (ما يهم ترتيبها)، فنشيل بصمتي الطالب أو نضيفها بدون ما نعيد حساب الكروب كله
    const sameKey = (a, b) => a && b && a[0] === b[0];
    // قائمة ما انفتحت (تلفت أو بكلمة مرور ثانية): لا نكتب فوقها ولا نحذف مفاتيح طلابها
    const namesOpen = g => { if (g.names_enc && !(namesCache && namesCache[g.id])) throw new Error(`ما انفتحت قائمة ${g.name}، فما أكدر أعدّل عليها`); };
    async function writeNames(g, names, dropKeys, addKeys, fresh) {
        namesOpen(g);
        let keys = (g.keys || []).filter(k => !(dropKeys || []).some(d => sameKey(k, d)));
        if ((dropKeys || []).length && keys.length === (g.keys || []).length) {
            // البصمة القديمة ما لكيناها (قائمة قديمة أو مو متطابقة): نعيد حساب الكروب كله حتى نضمن الحذف
            toast('جارٍ إعادة تجهيز بصمات الكروب، ثواني…');
            keys = []; for (const [n, c] of names) keys.push(await window.NameKey.keys(n, c));
        } else keys = keys.concat(addKeys || []);
        const enc = await window.NameKey.encryptNames(namesKey, names);
        await window.AppData.admin.saveNames(g.id, keys, enc, g.names_enc);
        for (const x of new Set([g, byId(DB.groups, g.id) || g])) { x.keys = keys; x.names_enc = enc; }
        namesCache[g.id] = names; namesFrom[g.id] = enc;
        const chat = fresh ? chatAdd(g, fresh) : chatProvision(g.id);   // مفاتيح المحادثة لهذا الكروب تتحدث وياه (إذا المحادثة مجهزة)
        chat.catch(() => {});
        // إذا الطالب مشرف، نحدّث بصمات المشرفين حتى ما تروح صلاحيته
        const adm = DB.admins || [];
        if ((dropKeys || []).length && adm.some(k => dropKeys.some(d => sameKey(k, d)))) {
            const next = adm.filter(k => !dropKeys.some(d => sameKey(k, d))).concat(addKeys || []);
            await window.AppData.admin.saveAdmins(next); DB.admins = next;
        }
        return { chat };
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
        showSheet(bg);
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
            showSheet(d);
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
        const wk = pYes('ttWeek');   // من الإعدادات: الأسبوع كله بالموبايل بدل يوم واحد
        $view.innerHTML = `
            ${gs.length > 1 ? `<div class="chips" id="gchips"></div>` : ''}
            <div class="btns tt-tools">${DB.timetable.length ? `<button class="btn sm ghost" id="ttIcs">${I('cal')} أضفه لتقويمك</button>` : ''}
                ${nextExams().length || isAdmin() ? `<a class="btn sm ghost" href="#/exams">${I('bell')} مواعيد الامتحانات</a>` : ''}</div>
            ${wk ? '' : '<div class="seg days ph-only" id="days"></div><div id="classes" class="ph-only"></div>'}
            <div id="week"${wk ? ' class="wk-all"' : ' class="dk-only"'}></div>`;
        // بالموبايل يوم واحد تختاره من الأزرار، وعلى الكمبيوتر الأسبوع كله بثلاث أعمدة (ph-only / dk-only بالـ CSS)
        const lecN = n => n === 1 ? 'محاضرة واحدة' : n === 2 ? 'محاضرتان' : n <= 10 ? `${n} محاضرات` : `${n} محاضرة`;
        const weekHtml = () => !DB.timetable.length ? blank('exams', 'لم يُضف الجدول بعد')
            : `<div class="week">${DAYS.map(([d, n]) => {
                const l = classesOf(d, gid);
                return `<section class="wk-day${d === today ? ' on' : ''}">
                    <div class="section-title"><h3>${n}${d === today ? '<span class="badge">اليوم</span>' : ''}</h3>${l.length ? `<span class="faint">${lecN(l.length)}</span>` : ''}</div>
                    ${l.length ? `<div class="list">${l.map(classRow).join('')}</div>` : '<div class="card empty wk-none">لا توجد محاضرات</div>'}</section>`;
            }).join('')}</div>`;
        const nearDay = () => {
            const at = DAYS.findIndex(d => d[0] === day), d = [...DAYS.slice(at + 1), ...DAYS.slice(0, at)].find(x => classesOf(x[0], gid).length);
            return d ? `<button class="btn sm ghost" data-near="${d[0]}">${I('cal')} <span>أقرب محاضرات: ${d[1]}</span></button>` : '';
        };
        // الأزرار اللي تنسحب بالجانب: المختار يبقى ظاهر بالنص (ومرة ثانية بعد الترجمة، لأن الكلمات يتغيّر عرضها)
        const mid = box => {
            const go = () => { const on = box.querySelector('.on'); if (!on || box.scrollWidth <= box.clientWidth) return; const b = box.getBoundingClientRect(), r = on.getBoundingClientRect(); box.scrollLeft += r.left + r.width / 2 - b.left - b.width / 2; };
            go(); requestAnimationFrame(go);
        };
        function draw() {
            const $g = document.getElementById('gchips');
            if ($g) {
                $g.innerHTML = `<button data-g="" class="${gid ? '' : 'on'}">كل الدفعة</button>` + gs.map(g => `<button data-g="${esc(g.id)}" class="${String(g.id) === String(gid) ? 'on' : ''}">${esc(g.name)}</button>`).join('');
                $g.querySelectorAll('button').forEach(b => b.onclick = () => { gid = b.dataset.g; draw(); });
                mid($g);
            }
            const $d = document.getElementById('days');
            if ($d) {
            $d.innerHTML = DAYS.map(([d, n]) => `<button data-d="${d}" class="${d === day ? 'on' : ''}">${n}${d === today ? '<i class="dot"></i>' : ''}</button>`).join('');
            $d.querySelectorAll('button').forEach(b => b.onclick = () => { day = +b.dataset.d; draw(); });
            mid($d);
            const list = classesOf(day, gid);
            document.getElementById('classes').innerHTML = !DB.timetable.length ? blank('exams', 'لم يُضف الجدول بعد')
                : list.length ? `<div class="list">${list.map(classRow).join('')}</div>` : blank('tea', `لا توجد محاضرات يوم ${dayName(day)}`, nearDay());
            const nb = document.querySelector('#classes [data-near]');
            if (nb) nb.onclick = () => { day = +nb.dataset.near; draw(); };
            }
            document.getElementById('week').innerHTML = weekHtml();
        }
        draw();
        const $ics = document.getElementById('ttIcs');
        if ($ics) $ics.onclick = () => calSheet(gid);
    }
    // حدث المحاضرة بالتقويم: يبدأ من أقرب يوم إلها، ويتكرر كل أسبوع لحد نهاية حزيران (نهاية السنة الدراسية)
    const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
    function calEvent(c) {
        const pad = n => String(n).padStart(2, '0'), now = new Date();
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + ((+c.day - now.getDay() + 7) % 7));
        const ymd = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`, hm = t => String(t || '0:0').split(':').slice(0, 2).map(x => pad(+x || 0)).join('') + '00';
        const sj = byId(DB.subjects, c.subject_id) || {}, h = byId(DB.halls, c.hall_id);
        return {
            id: c.id, alarms: ['-PT15M'], start: `${ymd}T${hm(c.start_time)}`, end: `${ymd}T${hm(c.end_time)}`,
            rule: `RRULE:FREQ=WEEKLY;BYDAY=${BYDAY[+c.day] || 'SA'};UNTIL=${now.getFullYear() + (now.getMonth() > 5 ? 1 : 0)}0630T205959Z`,
            title: (sj.name || c.title || 'محاضرة') + (c.kind ? ` (${c.kind})` : ''),
            loc: h ? calLoc(h) : '', desc: sj.teacher || ''
        };
    }
    const calLoc = h => { const L = hallLoc(h); return [h.name, L.b ? `البناية ${L.b}` : '', L.f ? floorName(L.f) : ''].filter(Boolean).join(' · '); };
    const gcalUrl = e => 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: e.title, dates: `${e.start}/${e.end}`, ctz: 'Asia/Baghdad', ...(e.rule ? { recur: e.rule } : {}), location: e.loc, details: e.desc });
    function calSheet(gid) {
        const dayIx = d => DAYS.findIndex(x => x[0] === +d);
        const list = DB.timetable.filter(c => !c.group_id || !gid || String(c.group_id) === String(gid))
            .sort((a, b) => dayIx(a.day) - dayIx(b.day) || String(a.start_time).localeCompare(String(b.start_time)));
        if (!list.length) { toast('ما بيه محاضرات بهذا الكروب'); return; }
        const g = byId(DB.groups, gid);
        calOpen({
            head: 'الجدول بتقويم موبايلك', note: 'تتكرر المحاضرات كل أسبوع لحد نهاية حزيران، وإذا تغيّر الجدول لازم تعدلها بنفسك.', fileHead: 'ملف واحد بكل المحاضرات',
            fileNote: 'للآيفون وتقويم الحاسبة: افتح الملف واختر إضافة الكل. بيه تذكير قبل كل محاضرة بربع ساعة.', gNote: 'للأندرويد: اضغط على كل محاضرة، وتأكد إن التكرار أسبوعي، واحفظها.',
            file: `CTE-${g ? String(g.name).replace(/^كروب\s*/, '') : 'timetable'}`, name: 'جدول CTE',
            rows: list.map(c => { const sj = byId(DB.subjects, c.subject_id) || {}, cg = !gid && byId(DB.groups, c.group_id), dn = (DAYS[dayIx(c.day)] || [])[1] || '';
                return { ev: calEvent(c), t: sj.name || c.title || 'محاضرة', sub: `<span>${esc(dn)}</span> · <span dir="ltr">${esc(fmtTime(c.start_time))}</span>${c.kind ? ` · <span>${esc(c.kind)}</span>` : ''}${cg ? ` · <span>${esc(cg.name)}</span>` : ''}` };
            })
        });
    }
    // نافذة «أضفها لتقويمك»: ملف واحد للآيفون والحاسبة، ورابط لكل حدث لتقويم Google
    function calOpen(o) {
        const android = /Android/i.test(navigator.userAgent);
        const file = `<section class="cal-opt"><b>${o.fileHead}</b><p class="faint">${o.fileNote}</p>
            <button class="btn sm" data-cal="file">${I('download')} نزّل ملف التقويم</button></section>`;
        const goog = `<section class="cal-opt"><b>تقويم Google</b><p class="faint">${o.gNote}</p>
            <div class="list">${o.rows.map(r => `<a class="row" href="${esc(gcalUrl(r.ev))}" target="_blank" rel="noopener"><span class="body"><span class="title">${esc(r.t)}</span><span class="sub">${r.sub}</span></span><span class="cal-add">${I('plus')}</span></a>`).join('')}</div></section>`;
        const bg = document.createElement('div'); bg.className = 'sheet-bg';
        bg.innerHTML = `<div class="sheet cal-sheet" role="dialog" aria-modal="true" aria-label="${o.head}"><h3>${I('cal')} ${o.head}</h3>
            <p class="faint" style="margin:0">${o.note}</p>
            ${android ? goog + file : file + goog}<button class="btn ghost block" data-cal="close">إغلاق</button></div>`;
        showSheet(bg);
        bg.onclick = e => {
            const b = e.target.closest('[data-cal]');
            if (e.target === bg || (b && b.dataset.cal === 'close')) { bg.remove(); return; }
            if (b && b.dataset.cal === 'file') {
                const a = document.createElement('a');
                a.href = URL.createObjectURL(new Blob([icsOf(o.rows.map(r => r.ev), o.name)], { type: 'text/calendar;charset=utf-8' }));
                a.download = o.file + '.ics';
                document.body.appendChild(a); a.click(); a.remove();
                setTimeout(() => URL.revokeObjectURL(a.href), 4000);
                toast('نزل الملف: افتحه وأضفه لتقويمك');
            }
        };
    }
    // ملف تقويم (iCalendar) بتوقيت بغداد
    function icsOf(evs, name) {
        const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
        const fold = line => {   // الأسطر أطول من 75 بايت تنطوي (العربي بايتين لكل حرف)
            const out = []; let cur = '', bytes = 0;
            for (const ch of line) { const b = new TextEncoder().encode(ch).length; if (bytes + b > 73) { out.push(cur); cur = ' '; bytes = 1; } cur += ch; bytes += b; }
            return out.concat(cur).join('\r\n');
        };
        const tx = v => String(v || '').replace(/\\/g, '\\\\').replace(/[,;]/g, m => '\\' + m).replace(/\n/g, '\\n');
        const ev = evs.map(e => ['BEGIN:VEVENT', `UID:cte-${tx(e.id)}@eng.iptechiq.com`, `DTSTAMP:${stamp}`,
            e.allDay ? `DTSTART;VALUE=DATE:${e.start}` : `DTSTART;TZID=Asia/Baghdad:${e.start}`, e.allDay ? `DTEND;VALUE=DATE:${e.end}` : `DTEND;TZID=Asia/Baghdad:${e.end}`, e.rule || '', `SUMMARY:${tx(e.title)}`,
            e.loc ? `LOCATION:${tx(e.loc)}` : '', e.desc ? `DESCRIPTION:${tx(e.desc)}` : '',
            ...(e.alarms || []).flatMap(t => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${tx(e.title)}`, `TRIGGER:${t}`, 'END:VALARM']), 'END:VEVENT'].filter(Boolean).map(fold).join('\r\n'));
        return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CTE//Timetable//AR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', fold(`X-WR-CALNAME:${name || 'CTE'}`), 'X-WR-TIMEZONE:Asia/Baghdad',
            'BEGIN:VTIMEZONE', 'TZID:Asia/Baghdad', 'BEGIN:STANDARD', 'DTSTART:19700101T000000', 'TZOFFSETFROM:+0300', 'TZOFFSETTO:+0300', 'TZNAME:+03', 'END:STANDARD', 'END:VTIMEZONE']
            .concat(ev, 'END:VCALENDAR').join('\r\n') + '\r\n';
    }

    // ===== القاعات =====
    // ===== خريطة الجامعة: اضغط البناية ← اختار الطابق ← القاعة =====
    // الخريطة مجسّم ثلاثي الأبعاد يرسمه كارت الشاشة (campus3d.js)، والطوابق 5 بكل بناية
    const BLDS = [
        { id: 'A', role: 'العمادة' },
        { id: 'B', role: 'مختبرات', note: 'خلف البناية A ومتصلة بيها' },
        { id: 'C', role: 'مختبرات' },
        { id: 'D', role: 'قسم الهندسة' }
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
    function campusMap(active, floor) {
        return `<div class="campus c3d"${active ? ` data-zoom="${active}" data-floor="${floor || 0}"` : ''} role="group" aria-label="خريطة الجامعة"></div>`;
    }
    // يرسم المجسّم بكل خريطة بالصفحة (مرة وحدة لكل خريطة)
    function mountCampus(root, onPick) {
        const maps = [...root.querySelectorAll('.campus.c3d')];
        if (!maps.length) return;
        if (!window.Campus3D) { window.loadJs('campus3d.js').then(() => mountMaps(maps, onPick), () => {}); return; }   // ملفها بعده بالطريق
        requestAnimationFrame(() => setTimeout(() => mountMaps(maps, onPick), 0));   // الصفحة تطلع أول، والمجسّم وراها
    }
    function mountMaps(maps, onPick) {
        maps.forEach(el => {
            if (el.__c3d || !el.isConnected) return;
            const roles = Object.fromEntries(BLDS.map(b => [b.id, b.role]));
            window.Campus3D.mount(el, { roles, onPick, tag: floorName, interactive: !el.closest('.hall-map') });
            if (el.dataset.zoom) setTimeout(() => zoomTo(el, el.dataset.zoom, +el.dataset.floor), 250);   // بصفحة القاعة: تقرّب على بنايتها وتضوي طابقها
            else { const bg = document.querySelector('.bld-bg'); if (bg && bg.sync) bg.sync(el); }          // النافذة انفتحت قبل ما يوصل ملف الخريطة
        });
    }
    // البناية المختارة: تضوي بالمجسّم وبأزرار البنايات
    function markBld(id) {
        document.querySelectorAll('.campus.c3d').forEach(el => el.__c3d && el.__c3d.select(id));
        document.querySelectorAll('.bld-pills button').forEach(el => el.classList.toggle('on', el.dataset.b === id));
    }
    // تقريب ناعم على البناية والطابق يضوي بلونها، وبدون بناية يرجع للمنظر الكامل
    function zoomTo(campus, id, f) {
        if (!campus || !campus.__c3d) return;
        campus.__c3d.focus(id || null); if (id) campus.__c3d.floor(f);
    }
    function bindCampus(root) {
        mountCampus(root, id => buildingSheet(id));
        root.querySelectorAll('.bld-pills [data-b]').forEach(el => el.addEventListener('click', () => buildingSheet(el.dataset.b)));
    }
    let sheetComing = false;   // نافذة بالطريق (تنتظر الخريطة تقرّب): ضغطتين ورا بعض يفتحن نافذة وحدة
    function buildingSheet(id, floor) {
        const b = BLDS.find(x => x.id === id); if (!b || sheetComing || document.querySelector('.bld-bg')) return;
        const hs = hallsIn(id);
        const per = f => hs.filter(h => hallLoc(h).f === f);
        const unknown = hs.filter(h => !hallLoc(h).f);
        let cur = floor && floor >= 1 && floor <= FLOORS ? floor : ([1, 2, 3, 4, 5].find(f => per(f).length) || (unknown.length ? 0 : 1));
        markBld(id);
        let map = document.querySelector('#view .campus:not([data-zoom])');
        if (map) zoomTo(map, id, cur);
        const bg = document.createElement('div'); bg.className = 'sheet-bg bld-bg';
        bg.innerHTML = `<div class="sheet bld-sheet" data-b="${id}" role="dialog" aria-label="البناية ${id}">
            <div class="bs-head"><span class="bs-letter" data-b="${id}">${id}</span><div><h3>البناية ${id}</h3>
                <p class="faint">${esc(b.role)}${b.note ? ` · ${esc(b.note)}` : ''} · ${FLOORS} طوابق</p></div>
                <button class="x" aria-label="إغلاق">×</button></div>
            <div class="bs-body">
                <div class="floors">${[5, 4, 3, 2, 1].map(f => `<button data-f="${f}" style="--i:${f}"><b>${f}</b>${per(f).length ? `<i>${per(f).length}</i>` : ''}</button>`).join('')}
                    ${unknown.length ? `<button data-f="0"><b>؟</b><i>${unknown.length}</i></button>` : ''}<span class="ground"></span></div>
                <div class="bs-halls"></div>
            </div></div>`;
        const remember = () => { if (/^#\/halls/.test(location.hash)) history.replaceState(null, '', `#/halls/${id}${cur ? '/' + cur : ''}`); };
        // النافذة تغطي أسفل الخريطة بالموبايل: المجسّم يرتفع حتى تبقى البناية ظاهرة فوقها (بالكمبيوتر النافذة بصف الخريطة)
        const lift = () => {
            if (!map || !map.__c3d || !bg.isConnected) return;
            const m = map.__c3d.box(), h = bg.firstElementChild.offsetHeight, W = window.innerWidth, H = window.innerHeight, up = m.top < 56 ? window.scrollY : 0;
            if (up) window.scrollTo({ top: 0, behavior: (window.Prefs ? window.Prefs.motionOn() : true) ? 'smooth' : 'auto' });
            map.__c3d.cover(W >= 1000 ? 0 : m.bottom + up - (W < 700 ? H - h : (H - h) / 2));
        };
        bg.sync = el => { map = el; markBld(id); zoomTo(map, id, cur); lift(); };
        const draw = () => {
            remember();
            if (map && map.__c3d) map.__c3d.floor(cur);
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
            if (map) zoomTo(map, null);
            markBld(null);
            if (/^#\/halls\/./.test(location.hash)) history.replaceState(null, '', '#/halls');
        };
        bg.addEventListener('click', e => {
            const f = e.target.closest('[data-f]');
            if (f) { cur = +f.dataset.f; draw(); lift(); return; }
            if (e.target === bg || e.target.closest('.x')) close();
            if (e.target.closest('a.row')) bg.remove();
        });
        draw();
        sheetComing = true;
        setTimeout(() => { sheetComing = false; if (map && !map.isConnected) return; showSheet(bg); lift(); }, map && map.classList.contains('zoomed') ? 160 : 0);
    }

    // مربع القاعة: حرف بنايتها بلونها بالخريطة، ورقم الطابق بزاويته
    const hallIc = h => { const L = hallLoc(h); return L.b ? `<span class="hall-ic bl" data-b="${L.b}" aria-hidden="true"><b>${L.b}</b>${L.f ? `<i>${L.f}</i>` : ''}</span>` : `<span class="hall-ic">${ICON.pin}</span>`; };
    const hallRow = h => `<a class="row" href="#/hall/${esc(h.id)}">
        ${hallIc(h)}
        <span class="body"><span class="title">${esc(h.name)}</span><span class="sub">${esc(h.floor || h.location || 'الموقع غير محدد بعد')}</span></span>
        ${ICON.chev}</a>`;
    function halls(openB, openF) {
        setTab('halls'); setHead('القاعات والمختبرات');
        const mapHtml = (pOn('map3d') ? `<div class="section-title" style="margin-top:4px"><h3>${I('map')} خريطة الجامعة</h3><span class="faint">اضغط على البناية</span></div>${campusMap()}`
            : `<div class="section-title" style="margin-top:4px"><h3>${I('map')} البنايات</h3><span class="faint">اضغط على البناية</span></div>`) + `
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
            $l.innerHTML = html || blank('search', 'لا توجد نتائج');
        };
        $q.oninput = draw; draw();
    }

    function hall(id) {
        const h = byId(DB.halls, id);
        setTab('halls');
        if (!h) { setHead('القاعة', '#/halls'); $view.innerHTML = blank('search', 'القاعة غير موجودة'); return; }
        setHead(h.name, '#/halls');
        const here = DB.timetable.filter(c => String(c.hall_id) === String(h.id))
            .sort((a, b) => DAYS.findIndex(d => d[0] === +a.day) - DAYS.findIndex(d => d[0] === +b.day) || String(a.start_time).localeCompare(String(b.start_time)));
        const byDay = DAYS.map(([d, n]) => [n, here.filter(c => +c.day === d)]).filter(x => x[1].length);
        const c1 = `
            <section class="hero sj-hero${withPic()}" style="--glow:${{ A: '251, 191, 36', B: '34, 211, 238', C: '52, 211, 153' }[hallLoc(h).b] || '167, 139, 250'}">${pic('hall', 124, I('pin'))}
                <h2>${esc(h.name)}</h2>
                ${h.building || h.floor ? `<p>${esc([h.building, h.floor].filter(Boolean).join(' · '))}</p>` : ''}</section>
            ${(() => { const L = hallLoc(h); return L.b && pOn('map3d') ? `<a class="hall-map" href="#/halls/${L.b}${L.f ? '/' + L.f : ''}">${campusMap(L.b, L.f)}
                <span class="hall-map-cap">${I('pin')} البناية ${L.b}${L.f ? ` · ${floorName(L.f)}` : ''} · اضغط حتى تشوف الطابق</span></a>`
                : L.b ? `<a class="card hall-loc" href="#/halls/${L.b}${L.f ? '/' + L.f : ''}">${I('pin')} البناية ${L.b}${L.f ? ` · ${floorName(L.f)}` : ''} · اضغط حتى تشوف الطابق</a>` : ''; })()}
            ${h.photo_url ? `<img class="hall-photo" src="${esc(safeUrl(h.photo_url))}" alt="صورة ${esc(h.name)}" loading="lazy">` : ''}`;
        const c2 = `
            ${h.location ? `<div class="card" style="margin-top:12px"><b>كيف أوصل؟</b><p style="margin:6px 0 0">${rich(h.location)}</p></div>` : ''}
            ${h.map_url ? `<a class="btn block" style="margin-top:12px" href="${esc(safeUrl(h.map_url))}" target="_blank" rel="noopener">${I('map')} فتح الموقع على الخريطة</a>` : ''}
            ${byDay.length ? `<div class="section-title"><h3>${I('cal')} المحاضرات في هذه القاعة</h3></div>
                ${byDay.map(([n, cs]) => `<p class="faint" style="margin:10px 2px 6px">${n}</p><div class="list">${cs.map(classRow).join('')}</div>`).join('')}` : ''}
            ${isAdmin() ? `<a class="btn ghost block" style="margin-top:14px" href="#/admin/halls/edit/${encodeURIComponent(h.id)}">${I('pen')} تعديل القاعة</a>` : ''}`;
        // على الكمبيوتر عمودان (إذا القاعة إلها وصف أو محاضرات)، وبالموبايل نفس الترتيب
        $view.innerHTML = c2.trim() ? `<div class="cols"><div class="col">${c1}</div><div class="col">${c2}</div></div>` : c1;
        mountCampus($view);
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
        showSheet(bg);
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
            if (ag) { body.p_a = new Date(ag.at).toISOString(); body.p_v = ag.v || 2; }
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
        return new Date(ts).toLocaleDateString('ar-IQ-u-nu-latn', { day: 'numeric', month: 'long' });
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
        toast('تفعّلت التنبيهات'); Chat.pushSync(true);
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
        pushSubscribe().then(() => Chat.pushSync()).catch(() => {});
    }
    const pushWhat = () => (Chat.pushReady() ? 'توصلك المحاضرات الجديدة والإعلانات وتذكير الامتحانات ورسائل المحادثة' : 'توصلك المحاضرات الجديدة والإعلانات وتذكير الامتحانات');
    const pushRowText = st => ({
        on: pushWhat(), off: pushWhat(),
        ios: 'ثبّت التطبيق على الشاشة الرئيسية حتى توصلك التنبيهات',
        denied: 'مقفولة من إعدادات المتصفح. فعّلها من إعدادات الموقع ثم ارجع هنا',
        none: 'هذا المتصفح ما يدعم التنبيهات'
    })[st];
    function pushBanner() {
        if (!student() || pushState() !== 'off' || Notification.permission !== 'default') return '';
        if (Date.now() < Number(localStorage.getItem(PUSH_HIDE) || 0)) return '';
        return `<div class="card install banner push" style="margin-top:12px">${picOn() ? pic('bell', 52, I('bell')) : `<div class="ic">${I('bell', 22)}</div>`}<div class="body"><b>فعّل التنبيهات</b>
            <p class="faint">يوصلك إشعار أول ما تنزل محاضرة جديدة أو إعلان، وتذكير قبل كل امتحان بيوم.</p><button class="btn sm" data-push-on>تفعيل</button></div>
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
            ['شنو ينحفظ على موبايلك', 'اسمك وكروبك حتى يبقى دخولك محفوظ، ونتائج الاختبارات، وملاحظاتك على المحاضرات، والمحاضرات المفضلة والمدروسة، وملفات المحاضرات اللي تفتحها أو تحفظها، وإعداداتك (المظهر واللغة)، والدوائر اللي تبنيها بالمختبر والمقاومات اللي تصنعها، وآخر رسائل المحادثة والمميزة منها وصور البروفايل حتى تنفتح بسرعة (تنمسح لمن تسجّل خروج). كلها تبقى على جهازك بس. وإذا وافقت المتصفح يحفظ الرمز، ينحفظ بمدير كلمات المرور مالته.'],
            ['شنو بقاعدة البيانات', 'المحاضرات والجدول والقاعات والإعلانات ومواعيد الامتحانات. أسماء الطلاب ما تنحفظ كنص (إلا الاسم المختصر ويا رسائل المحادثة): ينحفظ بس «بصمة» من الاسم والرمز (ما تنرجع للاسم)، وقائمة الأسماء مشفّرة بكلمة مرور المشرف، فما يقراها غيره.'],
            ['الرمز الشخصي', 'رمزك ما ينرسل لأي مكان. التطبيق يتحقق منه على موبايلك نفسه. لا تنطيه لأحد.'],
            ['المحادثة', 'رسائلك تنحفظ بقاعدة البيانات ويا اسمك المختصر (أول اسمين) وكروبك، ومعاها ردودك وتفاعلاتك وأصواتك بالتصويت. يقرأها بس طلاب القسم اللي كتبت بيه والمشرف: كروبك أو القسم العام، والقاعدة نفسها تمنع أي كروب يقرأ قسم غيره. تكدر تحذف رسالتك بأي وقت، والمشرف يكدر يحذف أي رسالة. حتى تنفتح المحادثة، ينحسب على موبايلك «مفتاح» من اسمك ورمزك ويبقى بيه، والقاعدة تحفظ بس بصمته. والتنبيه الفوري يمر بيه رقم الرسالة ورقم مستعار بس، بدون اسم ولا نص.'],
            ['الصور والصوت بالمحادثة', 'الصورة تنضغط على موبايلك قبل ما تنرسل، وتنشال منها معلومات الكاميرا والموقع. الصور والرسائل الصوتية يفتحها بس طلاب القسم، وتنمسح من القاعدة وحدها بعد 60 يوم، أو أول ما تحذف الرسالة. اللي فتحتها تبقى محفوظة على جهازك لحد ما تسجّل خروج.'],
            ['صورة البروفايل', 'اختيارية. تتصغّر على موبايلك قبل ما تنرفع (بحدود 10 كيلو) وتنشال منها معلومات الكاميرا والموقع، وتنحفظ بقاعدة البيانات. يشوفها بس طلاب الدفعة المسجّلين والمشرف. تكدر تغيّرها أو تشيلها بأي وقت من «حسابي» وتنمسح مباشرة، والمشرف يكدر يشيل أي صورة.'],
            ['علامة القراءة و«متصل»', 'القاعدة تحفظ آخر رسالة وصلتلها بكل قسم ووقتها، حتى يطلع عدد غير المقروء وعلامة «انشافت» وعدد المتصلين. صاحب الرسالة يكدر يشوف منو قراها. تكدر تخفي نشاطك من إعدادات المحادثة.'],
            ['البلاغات', 'إذا بلّغت على رسالة، المشرف يشوف الرسالة واسمك وسبب البلاغ، وصاحبها ما يعرف منو بلّغ.'],
            ['التنبيهات', 'إذا فعّلتها، ينحفظ عنوان إشعار يصدره متصفحك، ويا اسم كروبك ولغة التطبيق، بدون اسمك. ولإشعارات المحادثة ينربط العنوان ببصمة مفتاحك وبالأقسام اللي كتمتها. نص الإشعار يمر بخدمة إشعارات متصفحك (كوكل أو آبل مثلاً) مشفّر، وما يفتحه غير جهازك. تكدر تطفيها بأي وقت من الإعدادات وينمسح العنوان، ولمن تسجّل خروج توكف إشعارات المحادثة.'],
            ['الإبلاغ عن مشكلة', 'الرسالة تنفتح بواتساب جاهزة، وبيها اسمك وكروبك ونوع موبايلك ونسخة التطبيق. أنت تقرر ترسلها لو لا.'],
            ['الخدمات المستعملة', 'الموقع على GitHub Pages، والبيانات والملفات على Supabase. مثل أي موقع، هاي الخدمات تشوف عنوان الإنترنت (IP) لمن تفتح التطبيق.'],
            ['مسح بياناتك', 'تسجيل الخروج يمسح بياناتك من الموبايل، ومنها ملاحظاتك ونتائجك. وملفات المحاضرات تنمسح من الإعدادات. ولمسح اسمك من قائمة الدفعة، راسل المشرف على الرقم 07762525551.']
        ] },
        en: { updated: 'Last updated: December 2026', items: [
            ['Disclaimer', 'The app is a personal initiative by the student Muntadher Mohammed Abbas and is not official. The university, college and department are not affiliated with it and bear no responsibility for it, until it is reviewed and officially approved by the department, the deanship and the cybersecurity department. The official reference is what the department and the lecturers publish.'],
            ['No tracking, no ads', 'The app has no analytics, tracking or ads, and does not record what you open or for how long.'],
            ['Sign-in log', 'When you sign in or open the app, the time of your last visit, your group, your visit count and the time you accepted the disclaimer are stored with a one-way "fingerprint" of your name instead of the name itself. Only the admin can see it, to know who has signed in and who still needs their code.'],
            ['What is stored on your phone', 'Your name and group (to keep you signed in), quiz results, your notes on lectures, your favorite and studied lectures, lecture files you open or save, your settings (theme, language), the circuits you build and resistors you make in the Lab, and the latest and starred chat messages and profile photos so the chat opens quickly (erased when you sign out). They stay on your device only. If you let the browser save your code, it is kept in its password manager.'],
            ['What is in the database', 'Lectures, timetable, halls, announcements and exam dates. Student names are not stored as text (except the short name with chat messages): only a one-way "fingerprint" of name + code, and the names list is encrypted with the admin\'s password, so only the admin can read it.'],
            ['Your personal code', 'Your code is never sent anywhere. The app checks it on your own phone. Do not share it.'],
            ['Chat', 'Your messages are stored in the database with your short name (first two names) and your group, together with your replies, reactions and poll votes. Only the students of the room you wrote in and the admin can read them: your group, or the general room. The database itself stops a group from reading another group\'s room. You can delete your messages at any time, and the admin can delete any message. To open the chat, a key is derived on your phone from your name and code and stays there; the database keeps only its fingerprint. The instant signal carries only a message number and an alias number, with no name or text.'],
            ['Photos and voice in the chat', 'A photo is compressed on your phone before it is sent, which also removes the camera and location details. Only the students of the room can open photos and voice messages. They are erased from the database automatically after 60 days, or as soon as you delete the message. The ones you opened stay saved on your device until you sign out.'],
            ['Profile photo', 'Optional. It is made small on your phone before upload (about 10 KB), which also removes the camera and location details, and is stored in the database. Only signed-in students of the batch and the admin can see it. You can change or remove it at any time from “My account” and it is erased right away; the admin can remove any photo.'],
            ['Read receipts and "online"', 'The database keeps the last message you reached in each room and when, to show the unread count, the "seen" mark and how many are online. The writer of a message can see who read it. You can hide your activity in the chat settings.'],
            ['Reports', 'If you report a message, the admin sees the message, your name and the reason. The writer is not told who reported it.'],
            ['Notifications', 'If you turn them on, a notification address issued by your browser is stored together with your group and app language, without your name. For chat notifications the address is linked to the fingerprint of your chat key and the rooms you muted. The text of a notification passes through your browser\'s notification service (such as Google or Apple) encrypted, and only your device can open it. Turn them off anytime in Settings and the address is deleted; chat notifications stop when you sign out.'],
            ['Report a problem', 'It opens a ready WhatsApp message containing your name, group, device type and app version. You decide whether to send it.'],
            ['Services used', 'The site is hosted on GitHub Pages; data and files on Supabase. Like any website, these services see your IP address when you open the app.'],
            ['Deleting your data', 'Signing out deletes your data from the phone, including your notes and results. Lecture files are deleted from Settings. To remove your name from the class list, contact the admin at 07762525551.']
        ] }
    };
    const SAFETY = {
        ar: { title: 'الأمان والأذونات', sub: 'التطبيق موقع ويب يشتغل داخل المتصفح، فما يكدر يوصل لأي شي بموبايلك إلا اللي توافق عليه بنفسك.',
            perms: [['موقعك الجغرافي (GPS)', 0], ['جهات الاتصال والرسائل', 0], ['التنبيهات', 'اختيارية، بس إذا ضغطت تفعيل'], ['المايكروفون', 'اختياري، بس وقت تسجّل رسالة صوتية بالمحادثة'], ['الكاميرا والصور', 'بس الصورة اللي تختارها أنت: للمحادثة أو لصورة البروفايل']],
            no: 'ما يطلبها',
            cards: [
                ['ما ينزل برنامج على موبايلك', 'تثبيت التطبيق على الشاشة يضيف أيقونة تفتح الموقع بس، بدون ملف APK أو برنامج. وتكدر تشيله مثل أي أيقونة.'],
                ['محمي من الاتصال بأي جهة ثانية', 'الاتصال مشفّر (HTTPS)، والتطبيق مقفول بسياسة أمان تخلي المتصفح يمنعه يتصل بأي موقع غير موقعه وقاعدة بياناته. ماكو إعلانات ولا مكتبات خارجية.'],
                ['تأكد بنفسك', 'اضغط علامة القفل جنب الرابط بالمتصفح وافتح أذونات الموقع، راح تشوف ما مسموح له شي إلا اللي فعّلته بنفسك: التنبيهات أو المايكروفون. وتكدر تفحص رابط الموقع بـ VirusTotal أو Google Safe Browsing.']
            ] },
        en: { title: 'Security & permissions', sub: 'The app is a website running inside your browser, so it cannot reach anything on your phone except what you allow yourself.',
            perms: [['Your location (GPS)', 0], ['Contacts and messages', 0], ['Notifications', 'Optional, only if you tap Enable'], ['Microphone', 'Optional, only while you record a voice message in the chat'], ['Camera and photos', 'Only the photo you choose yourself: for the chat or your profile photo']],
            no: 'Never asked',
            cards: [
                ['Nothing is installed on your phone', 'Adding the app to your home screen only adds an icon that opens the site, with no APK or program. You can remove it like any icon.'],
                ['Cannot talk to anyone else', 'The connection is encrypted (HTTPS), and a security policy makes the browser block the app from contacting any site other than its own and its database. No ads, no third-party libraries.'],
                ['Check it yourself', 'Tap the lock icon next to the address in your browser and open the site permissions: nothing is allowed except what you turned on yourself: notifications or the microphone. You can also scan the site address on VirusTotal or Google Safe Browsing.']
            ] }
    };
    function privacy() {
        const en = window.Prefs && window.Prefs.get('lang') === 'en', p = PRIVACY[en ? 'en' : 'ar'], sf = SAFETY[en ? 'en' : 'ar'];
        setTab(''); setHead('سياسة الخصوصية', student() ? '#/me' : '#/');
        $view.innerHTML = `<section class="hero"><div class="hero-ic">${I('lock', 34)}</div><h2 style="margin-top:8px" class="no-i18n">${en ? 'Your privacy' : 'خصوصيتك'}</h2>
            <p class="no-i18n">${en ? 'What CTE can access, what it stores, and where.' : 'شنو يكدر يوصله CTE، وشنو يحفظ، ووين.'}</p></section>
            <div class="stack no-i18n" style="margin-top:12px" ${en ? 'dir="ltr"' : ''}>
                <div class="card safety"><b>${I('shield', 18)} ${esc(sf.title)}</b><p style="margin:6px 0 10px">${esc(sf.sub)}</p>
                    <ul class="perm-list">${sf.perms.map(([n, ok]) => `<li class="${ok ? 'ask' : 'no'}"><span>${esc(n)}</span><small>${esc(ok || sf.no)}</small></li>`).join('')}</ul></div>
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
        let ok = true;
        try { await reload(); } catch (e) { ok = false; }
        netPill(ok && !offline ? 'رجع الاتصال · تم التحديث' : 'رجع الاتصال', 'on', 2600);
    });

    // ===== حركة الظهور: عناصر الصفحة تطلع وحدة ورا الثانية (تنطفي من الإعدادات) =====
    let lastAnimated = null;
    function animateIn() {
        if (!window.Prefs || !window.Prefs.motionOn() || window.Prefs.lite()) return;   // بالوضع الخفيف المحتوى يطلع فورًا
        const key = location.hash;
        if (key === lastAnimated) return;   // تحديث البيانات بنفس الصفحة ما يعيد الحركة
        lastAnimated = key;
        const items = [], big = window.matchMedia('(min-width: 1024px)').matches;
        const add = el => {
            if (el.matches('.ph-only, .dk-only')) { if (el.matches(big ? '.dk-only' : '.ph-only')) [...el.children].forEach(add); }   // أغلفة تبين بحجم شاشة واحد: بس الظاهرة
            else if (el.matches('.cols, .col')) [...el.children].forEach(add);
            else if (el.matches('.list, .grid, .sj-grid, .lb-labs, .lb-tls, .stack, .week')) [...el.children].slice(0, 10).forEach(c => items.push(c));
            else items.push(el);
        };
        [...$view.children].forEach(add);
        const show = items.slice(0, 16), again = show.filter(el => el.classList.contains('rise'));
        again.forEach(el => el.classList.remove('rise'));
        if (again.length) void $view.offsetWidth;   // حساب واحد للصفحة، مو حساب لكل عنصر (يثقّل فتح الصفحات)
        show.forEach((el, i) => { el.style.setProperty('--d', i * 40 + 'ms'); el.classList.add('rise'); });
    }

    // ===== الجهاز البطيء: نقيس اللقطات أثناء التمرير (أول التشغيل بس)، وإذا تأخرت بقياسين يتحول للوضع الخفيف وحده (prefs.js ← lite) =====
    (function () {
        const P = window.Prefs;
        if (!P || P.get('perf') !== 'auto' || P.lite()) return;
        let F = [], run = false, last = 0, until = 0, bad = 0, n = 0, idle = 0;
        const off = () => window.removeEventListener('scroll', on);
        // سرعة الشاشة وهي مرتاحة: إذا 30 لقطة بالثانية أصلًا (وضع توفير الطاقة) فالتأخير مو من ثقل الرسم
        const rest = k => {
            const T = []; let a = 0;
            const f = t => {
                if (run) { setTimeout(rest, 1500, k); return; }
                if (a) T.push(t - a);
                a = t;
                if (T.length < 15) { requestAnimationFrame(f); return; }
                idle = T.sort((x, y) => x - y)[7];
                if (idle >= 24 && k < 2) setTimeout(rest, 15000, k + 1);   // يمكن كان مشغول بالفتح: نقيسها مرة ثانية
            };
            requestAnimationFrame(f);
        };
        setTimeout(rest, 3500, 0);
        const step = t => {
            if (last && t - last < 400) F.push(t - last);
            last = t;
            if (F.length >= 70) {
                const late = F.filter(x => x > 30).length / F.length;
                F = [];
                if (idle && idle < 24) { n++; if (late > .4) bad++; }
                if (P.get('perf') !== 'auto' || n >= 8) off();
                else if (bad >= 2) { off(); P.slow(); if (window.Glass) window.Glass.sync(); toast('صار التطبيق بالوضع الخفيف حتى يمشي أسرع على جهازك. تغيّره من الإعدادات: الحركة والأداء', 6000); }
            }
            if (performance.now() < until) requestAnimationFrame(step); else { run = false; last = 0; }
        };
        const on = () => { until = performance.now() + 140; if (!run) { run = true; last = 0; requestAnimationFrame(step); } };
        window.addEventListener('scroll', on, { passive: true });
    })();

    // ===== البدء =====
    // الطالب المحذوف من القائمة (أو اللي تغيّر رمزه) يطلع تلقائيًا، واللي انتقل لكروب ثاني يتحدث كروبه
    function checkStudent() {
        const st = student();
        if (!st || st.acc || !DB.groups.length || DB.fromSeed || !window.NameKey) return;   // المشرف اللي مو طالب إله فحصه (staffCheck)
        const g = st.k ? window.NameKey.owner(st.k, DB.groups) : null;
        if (g) { if (String(g.id) !== String(st.group)) saveStudent({ ...st, group: g.id }); return; }
        clearStudent(); localStorage.removeItem(LOG_KEY); namesKey = null; namesCache = null;
        setTimeout(() => toast(st.k ? 'انتهى دخولك: اسمك مو موجود بالقائمة أو تغيّر رمزك. راجع ممثل الدفعة.' : 'سجّل دخولك مرة ثانية باسمك ورمزك.', 6000), 400);
    }
    // الطالب بنص اختبار، أو يكتب ملاحظة أو رسالة: إعادة رسم الصفحة تضيّع شغله (البيانات الجديدة تبين لمن ينتقل لصفحة ثانية)
    const working = () => !!$view.querySelector('[data-live]') || Chat.busy() || [...$view.querySelectorAll('[data-note], #sq, #dq')].some(e => e.value && e === document.activeElement);
    const redraw = who => {
        if (gate === 'terms' && !agreed()) return;                          // أول شاشة ما تعتمد على المحتوى
        if (gate === 'login' && !student() && DB.groups.length) return;     // وما نمسح الاسم اللي كتبه الطالب
        if (!working() || who !== (student() || {}).name) route();
    };
    // موبايل الطالب محتواه مختصر (بدون القوائم المشفرة وبأسئلة محفوظة). جهاز المشرف ينزل عنده كلشي كل مرة
    const staff = () => { try { return !!((student() || {}).admin || localStorage.getItem(NAMES_PW) || localStorage.getItem('lecturesAuth')) || /^#\/?(admin|groups)(\/|$)/.test(location.hash); } catch (e) { return true; } };
    // صفحة مشرف انفتحت على جهاز محتواه مختصر: ننزّل الكامل أول، حتى ما ينفتح نموذج بأسئلة قديمة أو قائمة ناقصة
    async function allData(page) {
        document.body.classList.remove('gated'); setTab(''); setHead(page === 'admin' ? 'لوحة المشرف' : 'الكروبات والأسماء', page === 'admin' ? '#/' : '#/admin');
        $view.innerHTML = '<div class="empty">جارٍ التحميل…</div>';
        const here = () => (location.hash.replace(/^#\/?/, '') || '').split('/')[0] === page;
        try { const d = await window.AppData.full(); if (!DB.part) return; DB = d; window.I18n && I18n.data(DB); checkStudent(); if (here()) route(); }
        catch (e) { if (here() && DB.part) { $view.innerHTML = blank('cloud', 'هاي الصفحة تحتاج إنترنت. تأكد من الاتصال وجرّب مرة ثانية.', '<button class="btn" id="again">إعادة المحاولة</button>'); document.getElementById('again').onclick = () => route(); } }
    }
    async function reload() {
        const me = () => (student() || {}).name;
        const r = await window.AppData.load(async d => {
            // صفحة مشرف مفتوحة على محتوى كامل: ما يتبدل بالمختصر، ننزّل الكامل الجديد
            if (d.part && !DB.part && staff()) try { d = await window.AppData.full(); } catch (e) { return; }
            const w = me(); DB = d; window.I18n && I18n.data(DB); checkStudent(); redraw(w);
        }, staff(), !!gate);
        const w = me();
        DB = r.data; offline = r.offline; ready = true;
        checkStudent();
        window.I18n && I18n.data(DB);
        redraw(w);
        if (!navigator.onLine) netPill('بدون إنترنت · تشوف آخر نسخة محفوظة', 'off');
        setTimeout(pushRefresh, 3000);
        setTimeout(logVisit, 2000);
        setTimeout(staffCheck, 2500);
    }
    // إذا صار خطأ بصفحة: بدل شاشة فاضية تطلع رسالة وزر يمسح النسخة المحفوظة ويجيب الجديدة
    function brokenPage() {
        $view.innerHTML = `<div class="card empty"><p>صار خطأ بفتح هاي الصفحة. غالبًا عندك نسخة قديمة من التطبيق.</p>
            <button class="btn" id="fixApp" style="margin-top:12px">تحديث التطبيق</button></div>`;
        document.getElementById('fixApp').onclick = async () => {
            try {
                if ('serviceWorker' in navigator) for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
                if ('caches' in window) for (const k of await caches.keys()) if (!['cte-admin', 'lectures-files-v1', 'cte-chat', 'cte-face'].includes(k)) await caches.delete(k);
            } catch (e) { /* نكمل التحديث */ }
            location.reload();
        };
    }
    // نزلت نسخة جديدة واستلمت الصفحة. الصفحة عادةً تجي من الشبكة وهي أصلًا من النسخة الجديدة، فما تحتاج شي. وإذا چانت القديمة المحفوظة
    // (النت بطيء): نعيد تحميلها فورًا إذا الطالب بعده ما لمس شي، وإذا يستعملها ما نقطعه، تتبدل ويا أول انتقال لصفحة ثانية أو رجعة للتطبيق
    let stale = false;
    if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
        const mine = +(document.querySelector('meta[name="cte-version"]') || {}).content || 0;
        let used = false;
        ['pointerdown', 'keydown'].forEach(n => window.addEventListener(n, () => { used = true; }, { capture: true, passive: true, once: true }));
        navigator.serviceWorker.addEventListener('controllerchange', async () => {
            const keys = await caches.keys().catch(() => []), now = Math.max(0, ...keys.map(k => +(/^lectures-app-v(\d+)$/.exec(k) || [])[1] || 0));
            if (stale || now === mine) return;
            if (!used && !working()) return location.reload();
            stale = true;
            document.addEventListener('visibilitychange', () => { if (!document.hidden && !working()) location.reload(); });
        });
    }
    // تسجيل الـ Service Worker (كان سكربت داخل index.html، وانتقل هنا حتى تشتغل سياسة CSP بدون سكربتات داخلية)
    // أول زيارة: ينتظر لحد ما يوصل المحتوى، لأن الحفظ ينزّل كل ملفات التطبيق ويزاحم أول شاشة على النت الضعيف
    const keepApp = () => { if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {}); };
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
    applyTabs();
    // شريط العنوان: شفاف وأنت فوق الصفحة، ويطلع زجاجه لمن تنزل (style.css: body.scrolled)
    const onScroll = () => document.body.classList.toggle('scrolled', window.scrollY > 6);
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
    window.addEventListener('hashchange', () => (stale && !Chat.busy() ? location.reload() : route()));
    window.App = { esc, rich, toast, reload, need, staffIn, staffOut, labs: LABS, get db() { return DB; } };
    (async () => {
        const old = 'serviceWorker' in navigator && navigator.serviceWorker.controller;
        if (old) keepApp();
        // ملفات المسجّل والترجمة تجي من الجهاز بلحظتها. وإذا الشبكة مقطوعة أو بطيئة ما نوكف عليها أكثر من 4 ثواني
        if (window.bootJs.length) await Promise.race([Promise.all(window.bootJs), new Promise(ok => setTimeout(ok, 4000))]);
        if (window.CTEChat) await chatUp(); else if (student()) chatLate();
        if (!agreed() || !student()) route();   // أول شاشة والدخول ما ينتظرون القاعدة
        const wait = reload();
        if (!old) await Promise.race([wait, new Promise(ok => setTimeout(ok, 8000))]).catch(() => {});
        // الطالب الجديد: ملفات ما بعد الدخول تنزل بالخلفية وهو يقره ويكتب
        if (!chat) await chatLate();
        window.loadJs('campus3d.js').catch(() => {});
        if (!old) keepApp();
    })();
    // المجسمات كلها (مرة وحدة، وتبقى على الجهاز بين التحديثات) تنحفظ بهدوء حتى تبين كل الصفحات بيها حتى بدون إنترنت
    setTimeout(async () => {
        const c = navigator.connection || {};
        if (!picOn() || !student() || !navigator.onLine || !('serviceWorker' in navigator) || !navigator.serviceWorker.controller || c.saveData || /2g/.test(c.effectiveType || '') || window.Prefs.get('saver') === 'on') return;
        for (const u of window.Icons.picAll()) if (!(await caches.match(u))) { try { await fetch(u, { priority: 'low' }); } catch (e) { return; } }
    }, 6000);
    // ملف المختبر وتنسيقه ينحفظون بهدوء بعد ما ترتاح الصفحة، حتى ينفتح بسرعة ويشتغل بدون إنترنت من أول مرة (إلا بتوفير البيانات أو الشبكة الضعيفة)
    setTimeout(() => {
        const c = navigator.connection || {};
        if (window.Lab || !student() || !navigator.onLine || !('serviceWorker' in navigator) || !navigator.serviceWorker.controller) return;
        if (c.saveData || /2g/.test(c.effectiveType || '') || window.Prefs.get('saver') === 'on' || window.Prefs.hidden('tabsOff', 'lab')) return;
        // اللي فتح أدوات المختبر قبل: ملفات الأدوات هم تنحفظ، حتى تبقى تشتغل بدون إنترنت بعد كل تحديث
        const tools = localStorage.getItem('lab:seen:v1') ? (document.querySelector('meta[name="cte-files"]') || { content: '' }).content.match(/lab-\w+\.js/g) || [] : [];
        // واللي ما يوصل (انقطع النت بالنص) تنعاد محاولته مرتين
        const get = (u, n) => caches.match(u).then(hit => hit || fetch(u)).then(r => { if (!r.ok) throw r; }).catch(() => { if (n < 2) setTimeout(get, 20000, u, n + 1); });
        ['lab.css', 'lab.js'].concat(tools).map(window.fileUrl).forEach(u => get(u, 0));
    }, 9000);
})();
