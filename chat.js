/* chat.js — المحادثة: قسم عام لكل الكروبات، وقسم لكل كروب معزول عن غيره
 *
 * العزل بالقاعدة نفسها (supabase/chat.sql): كل شي يمر بدوال تتحقق من «مفتاح المحادثة» السري، وتسمح بس بالقسم العام
 * وقسم كروب الطالب. المفتاح ينحسب على هذا الجهاز من الاسم والرمز، والقاعدة تعرف بصمته بس.
 *
 * السرعة: كل قسم ينفتح من آخر رسائل محفوظة بالجهاز. رسالتك تظهر بلحظتها وتنرسل بالخلفية بالترتيب (pump)، وإذا الشبكة
 * ضعيفة تنعاد وحدها بدون تكرار. ورسائل غيرك توصل بتنبيه فوري (liveOpen)، وإذا ما اشتغل نسأل القاعدة كل ثانيتين.
 *
 * نسختين من القاعدة: الجديدة (chat_home) بكل الخيارات، والقديمة (chat_fetch) نص بس. التطبيق يعرف وحده أي وحدة موجودة.
 *
 * بالهاتف: القائمة صفحة عادية (#/chat)، والقسم المفتوح (#/chat/<قسم>) شاشة كاملة فوقها تلزك بالكيبورد (fit).
 * بالحاسبة: القائمة والقسم جنب بعض. النصوص هنا بالعربي والإنكليزي سوة: T('عربي', 'English').
 */
window.CTEChat = function (A) {
    'use strict';
    const esc = A.esc, toast = A.toast, $view = A.$view, CFG = window.APP_CONFIG || {}, P = window.Prefs;
    const en = P.get('lang') === 'en', T = (ar, e) => (en ? e : ar);
    const KEY = 'chatKey:v1', ALT = 'chatKey2:v1', BOX = 'chatBox:v2', BOX1 = 'chatBox:v1', LAST = 'chatRoom:v1', STARS = 'chatStars:v1', MEDIA = 'cte-chat', PUSHK = 'chatPush:v1', BELL = 'chatBell:v1';
    const nap = ms => new Promise(r => setTimeout(r, ms));
    const lsGet = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
    const lsSet = (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) { /* التخزين ممنوع */ } };
    const key = () => lsGet(KEY), alt = () => lsGet(ALT);
    const isOn = k => P.get(k) !== 'off', isYes = k => P.get(k) === 'on';
    const mq = q => !!window.matchMedia && matchMedia(q).matches;
    const desk = () => mq('(min-width: 1024px)'), touch = () => mq('(pointer: coarse)');
    const buzz = ms => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* */ } };
    const el = h => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstElementChild; };
    // العدد بالعربي: رسالة، رسالتين، 3 رسائل، 11 رسالة
    const cnt = (n, one, two, few, many, e1, e2) => (en ? `${n} ${n === 1 ? e1 : e2}` : n === 1 ? one : n === 2 ? two : `${n} ${n % 100 >= 3 && n % 100 <= 10 ? few : many}`);

    // ===== الأيقونات =====
    const PATHS = {
        back: '<path d="M15 5l-7 7 7 7"/>', find: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>', more: '<path d="M12 5.4h.01M12 12h.01M12 18.6h.01" stroke-width="3.4"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>',
        reply: '<path d="M9.5 6.5L4 12l5.5 5.5"/><path d="M4 12h9.5a6.5 6.5 0 0 1 6.5 6.5"/>', fwd: '<path d="M14.500 6.500L20 12l-5.500 5.500"/><path d="M20 12h-9.500A6.500 6.500 0 0 0 4 18.500"/>',
        copy: '<rect x="8.500" y="8.500" width="12" height="12" rx="2.500"/><path d="M5 15.500a1.500 1.500 0 0 1-1.500-1.500V5A1.500 1.500 0 0 1 5 3.500h9A1.500 1.500 0 0 1 15.500 5"/>', text: '<path d="M8 4H6.500A2.500 2.500 0 0 0 4 6.500V8M16 4h1.500A2.500 2.500 0 0 1 20 6.500V8M8 20H6.500A2.500 2.500 0 0 1 4 17.500V16M16 20h1.500a2.500 2.500 0 0 0 2.500-2.500V16"/><path d="M9 9.500h6M12 9.500V15"/>',
        star: '<path d="M12 3.700l2.500 5.200 5.700.8-4.100 4 1 5.700-5.100-2.700-5.100 2.700 1-5.700-4.100-4 5.700-.8z"/>', pin: '<path d="M12 16v5.500"/><path d="M8.500 3.500h7l-.8 5.700 2.800 3.300V15h-11v-2.500l2.800-3.300z"/>', edit: '<path d="M4 20l1-4.200L16.200 4.600a1.700 1.700 0 0 1 2.400 0l.8.8a1.700 1.700 0 0 1 0 2.400L8.200 19z"/><path d="M14.500 6.500l3 3"/>',
        info: '<circle cx="12" cy="12" r="8.700"/><path d="M12 11.300v5M12 7.700h.01" stroke-width="2.300"/>', trash: '<path d="M4.500 6.500h15M9.500 6.500V4.500h5v2M6.500 6.500l.8 12.300a1.700 1.700 0 0 0 1.700 1.700h6a1.700 1.700 0 0 0 1.700-1.700l.8-12.300M10.300 10.500v6M13.700 10.500v6"/>', flag: '<path d="M5.500 21V4M5.500 4.500h11.700l-2.200 4 2.200 4H5.500"/>',
        ban: '<circle cx="12" cy="12" r="8.500"/><path d="M6 6l12 12"/>', plus: '<path d="M12 5v14M5 12h14"/>', cam: '<path d="M4.500 7.500h3l1.700-2.500h5.600l1.700 2.500h3A1.500 1.500 0 0 1 21 9v9a1.500 1.500 0 0 1-1.500 1.500h-15A1.500 1.500 0 0 1 3 18V9a1.500 1.500 0 0 1 1.500-1.500z"/><circle cx="12" cy="13" r="3.600"/>',
        photo: '<rect x="3.500" y="4.500" width="17" height="15" rx="2.500"/><circle cx="9" cy="10" r="1.700"/><path d="M4 17.500l4.700-4.300 3 2.700 4-4 4.800 4.600"/>', poll: '<path d="M5 20v-7M12 20V4M19 20v-10" stroke-width="2.600"/>', mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/>', book: '<path d="M4 19V5.500A2.500 2.500 0 0 1 6.500 3H19v13H6.500A2.500 2.500 0 0 0 4 18.500 2.500 2.500 0 0 0 6.500 21H19"/>',
        send: '<path d="M20.500 3.500L10 14"/><path d="M20.500 3.500l-6.300 17-4.200-6.500-6.500-4.200z"/>', play: '<path d="M8 5.500v13l10.500-6.500z" fill="currentColor"/>', pause: '<path d="M8.500 6v12M15.500 6v12" stroke-width="3.600"/>', down: '<path d="M6 9.500l6 6 6-6"/>', up: '<path d="M6 14.500l6-6 6 6"/>', ok: '<path d="M4.500 12.500l5 5L20 6.500"/>',
        ok2: '<path d="M2.500 12.800l4.500 4.500L16 7.500M12 16l1.300 1.300L22.500 7.500"/>', wait: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>', bad: '<circle cx="12" cy="12" r="8.700"/><path d="M12 7.500v5.300M12 16.400h.01" stroke-width="2.500"/>', bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.500 2h-15z"/><path d="M10 20.500a2.200 2.200 0 0 0 4 0"/>', mute: '<path d="M6 16v-5a6 6 0 0 1 9.500-4.900M18 11v5l1.500 2H9"/><path d="M10 20.500a2.200 2.200 0 0 0 4 0M4 4l16 16"/>',
        users: '<circle cx="9" cy="8.500" r="3.500"/><path d="M2.800 19.500c.4-3.300 3-5 6.200-5s5.800 1.700 6.200 5"/><path d="M15.500 5.300a3.500 3.500 0 0 1 0 6.400M17.500 14.900c2 .6 3.400 2.200 3.700 4.600"/>', save: '<path d="M12 4v11M7.500 10.500L12 15l4.500-4.500M5 20h14"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.500M12 18.500V21M3 12h2.500M18.500 12H21M5.600 5.600l1.800 1.800M16.600 16.600l1.800 1.800M18.400 5.600l-1.800 1.800M7.400 16.600l-1.800 1.800"/>', turn: '<path d="M19.5 12a7.5 7.5 0 1 1-2.3-5.4L19.5 9"/><path d="M19.5 4v5h-5"/>', at: '<circle cx="12" cy="12" r="3.700"/><path d="M15.700 8.500v4.700a2.500 2.500 0 0 0 5 0V12a8.700 8.700 0 1 0-3.500 7"/>'
    };
    const FLIP = { back: 1, reply: 1, fwd: 1, send: 1 };
    const ic = (n, s, w) => `<svg class="ci${FLIP[n] ? ' flip' : ''}" width="${s || 22}" height="${s || 22}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w || 1.9}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[n]}</svg>`;
    // التفاعلات: رسوم SVG (مو إيموجي)
    const face = d => `<circle cx="12" cy="12" r="11" fill="#fbbf24"/>${d}`, eyes = '<circle cx="8.200" cy="9.700" r="1.500" fill="#3b2a07"/><circle cx="15.800" cy="9.700" r="1.500" fill="#3b2a07"/>';
    const RS = {
        like: [T('إعجاب', 'Like'), '<circle cx="12" cy="12" r="11" fill="#3b82f6"/><path d="M6.500 11h2.200v6.500H6.500zM9.700 11.200l2.500-5.200c1.300 0 1.900.9 1.700 2l-.4 2h3.100c.9 0 1.500.8 1.300 1.700l-1 4.300c-.2.900-.900 1.500-1.800 1.500H9.700z" fill="#fff"/>'],
        love: [T('حب', 'Love'), '<circle cx="12" cy="12" r="11" fill="#ef4444"/><path d="M12 17.800l-4.700-4.500c-1.500-1.500-1.500-3.700-.1-5 1.400-1.300 3.500-1.100 4.800.4 1.300-1.500 3.400-1.700 4.800-.4 1.400 1.300 1.400 3.500-.1 5z" fill="#fff"/>'],
        haha: [T('ضحك', 'Haha'), face('<path d="M6.200 10l2-1.700 2 1.700M13.800 10l2-1.700 2 1.700" fill="none" stroke="#3b2a07" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round"/><path d="M6.500 13h11a5.500 5.500 0 0 1-11 0z" fill="#3b2a07"/><path d="M8.600 17.200a5.500 5.500 0 0 0 6.800 0c-.9-1.500-5.900-1.500-6.800 0z" fill="#f87171"/>')],
        wow: [T('دهشة', 'Wow'), face(eyes + '<ellipse cx="12" cy="15.700" rx="2.500" ry="3" fill="#3b2a07"/><path d="M6.300 6.700l2.500-.9M17.700 6.700l-2.500-.9" stroke="#3b2a07" stroke-width="1.300" stroke-linecap="round"/>')],
        sad: [T('حزن', 'Sad'), face(eyes + '<path d="M8 17c1.700-2.300 6.300-2.300 8 0" fill="none" stroke="#3b2a07" stroke-width="1.700" stroke-linecap="round"/><path d="M17 12c1.200 1.700 1.500 2.500 1.500 3.100a1.500 1.500 0 0 1-3 0c0-.6.300-1.400 1.500-3.100z" fill="#38bdf8"/>')],
        done: [T('تم', 'Done'), '<circle cx="12" cy="12" r="11" fill="#22c55e"/><path d="M7 12.500l3.500 3.500L17.300 8.700" fill="none" stroke="#fff" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/>']
    };
    const ri = (r, s) => `<svg width="${s || 18}" height="${s || 18}" viewBox="0 0 24 24" aria-hidden="true">${RS[r][1]}</svg>`;

    // ===== الوقت والأسماء =====
    const DAYS = en ? ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] : ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    const MON = en ? ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] : A.MONTHS;
    const time = t => { const d = new Date(t); return A.time(`${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`); };
    const day0 = t => { const d = new Date(t); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
    const ago = t => Math.round((day0(Date.now()) - day0(t)) / 864e5);
    function dayName(t) { const n = ago(t), d = new Date(t); return n === 0 ? T('اليوم', 'Today') : n === 1 ? T('أمس', 'Yesterday') : `${DAYS[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}`; }
    function listTime(t) { const n = ago(t), d = new Date(t); return n <= 0 ? time(t) : n === 1 ? T('أمس', 'Yesterday') : n < 7 ? DAYS[d.getDay()] : `${d.getDate()}/${d.getMonth() + 1}`; }
    const dur = s => { s = Math.max(0, Math.round(s || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
    const group = id => A.db().groups.find(g => String(g.id) === String(id));
    const groupShort = id => String((group(id) || {}).name || id || '').replace(/^كروب\s*/, '');
    const roomName = r => (r === 'all' ? T('العام', 'General') : en ? 'Group ' + groupShort(r) : (group(r) || {}).name || r);
    const hue = u => { let h = 0; for (const c of String(u || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 8; };
    const initials = n => { const w = String(n || '').trim().split(/\s+/).map(x => x.replace(/^ال(?=..)/, '')); return esc((w[0] || '?')[0] + (w[1] ? '\u200c' + w[1][0] : '')); };
    // الحروف الأولى من الاسم، وصورته فوكاها إذا عنده (faceShow يحطها، فنص العنصر ما يتغيّر)
    const avatar = (n, u, cls) => `<span class="av pc${hue(u || n)}${cls ? ' ' + cls : ''}"${u ? ` data-u="${esc(u)}"` : ''} aria-hidden="true">${initials(n)}</span>`;
    const roomAv = r => `<span class="rv${r === 'all' ? ' all' : ''}" aria-hidden="true">${r === 'all' ? ic('users', 24) : `<b dir="ltr">${esc(groupShort(r))}</b>`}</span>`;

    // ===== صور الأشخاص (supabase/faces.sql) =====
    // كل صورة بحدود 10 كيلو: تتحمّل مرة وحدة وتبقى بالجهاز، وبعدها نسأل بس عن اللي تغيّر.
    // B.fc: الفهرس {v: آخر رقم، l: {الرقم المستعار: رقم نسخة صورته}}، والصور نفسها بمخزن المتصفح
    const FACES = 'cte-face', faceU = new Map(), faceQ = new Set(), furl = u => new Request(`./__face/${u}`);
    let faceOk = null, faceAt = 0, faceP = null, faceBusy = false, faceNap = 0, faceHot = false;   // faceOk: القاعدة بيها صور لو لا (null = بعد ما نعرف)
    const faceIx = () => { const B = getBox(); return B.fc && B.fc.l ? B.fc : (B.fc = { v: 0, at: 0, l: {} }); };
    const myU = () => ((key() && getBox().me) || {}).u || '';
    const faceCan = () => (faceOk == null ? !!(key() && (getBox().fc || {}).at) : faceOk);
    const faceStore = () => (window.caches ? caches.open(FACES).catch(() => null) : Promise.resolve(null));
    function faceSet(u, v, f) {
        const o = faceU.get(u); if (o) setTimeout(() => URL.revokeObjectURL(o.url), 3000);
        if (f) faceU.set(u, { v, url: URL.createObjectURL(f) }); else faceU.delete(u);
    }
    function faceDrop() { faceU.forEach(o => URL.revokeObjectURL(o.url)); faceU.clear(); faceQ.clear(); faceP = null; faceAt = 0; faceHot = false; if (window.caches) caches.delete(FACES).catch(() => {}); }
    // يحط الصور بكل الدوائر اللي بالصفحة (أو بداخل root)، واللي بعدها ما موجودة يطلبها (إلا إذا still)
    function faceShow(root, still) {
        const l = [...(root || document).querySelectorAll('.av[data-u]')]; if (!l.length) return;
        const X = key() ? faceIx() : { l: {} }, me = myU(), all = isOn('chatFaces'), need = [];
        for (const a of l) {
            const mine = a.dataset.u === 'me', u = mine ? me : a.dataset.u, v = u && (all || mine) ? X.l[u] : 0, o = v && faceU.get(u); let im = a.querySelector('img');
            if (o) {
                if (!im) { im = document.createElement('img'); im.alt = ''; im.decoding = 'sync'; im.draggable = false; if (a.isConnected) im.className = 'late'; im.src = o.url; a.appendChild(im); } else if (im.src !== o.url) im.src = o.url;
            } else if (im && !v) im.remove();
            if (v && (!o || o.v !== v)) need.push(u);
        }
        if (!root) document.querySelectorAll('.me-face').forEach(b => { b.classList.toggle('can', faceCan()); b.classList.toggle('has', !!X.l[me]); b.disabled = !faceCan(); });
        if (need.length && !still) { need.forEach(u => { faceQ.delete(u); faceQ.add(u); }); faceLoad(); }
    }
    async function faceLoad() {
        if (faceBusy) return; faceBusy = true;
        const k = key();
        try {
            await nap(20);   // نجمع كل اللي بالصفحة بطلب واحد
            while (faceQ.size && key() === k) {
                const us = [...faceQ].slice(-12), X = faceIx(), miss = [], c = await faceStore(); us.forEach(u => faceQ.delete(u));   // من الأخير: الأقرب للرسائل الجديدة
                await Promise.all(us.map(async u => {
                    const v = X.l[u], r = v && c && await c.match(furl(u)).catch(() => null);
                    if (r && +r.headers.get('X-V') === v) faceSet(u, v, await r.blob()); else if (v) miss.push(u);
                }));
                if (miss.length && Date.now() > faceNap && navigator.onLine !== false) {
                    const r = await call('chat_faces', args({ p_since: X.v, p_us: miss.join(',') }), 25000); if (key() !== k) return;
                    const got = new Set();
                    for (const f of r.f || []) if (/^image\/(webp|jpeg)$/.test(f.m)) { const b = new Blob([bytes(f.d)], { type: f.m }); got.add(f.u); X.l[f.u] = f.v; faceSet(f.u, f.v, b); faceKeep(f.u, f.v, b); }
                    miss.forEach(u => { if (!got.has(u)) delete X.l[u]; }); faceMerge(r);
                }
                faceShow(null, true);
            }
        } catch (e) { faceNap = Date.now() + (e.code === 'quota' ? 36e5 : 2e4); faceQ.clear(); }
        finally { faceBusy = false; }
    }
    const bytes = d => { const b = atob(d), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
    const faceKeep = (u, v, f) => faceStore().then(c => c && (f ? c.put(furl(u), new Response(f, { headers: { 'Content-Type': f.type, 'X-V': String(v) } })) : c.delete(furl(u)))).catch(() => {});
    function faceMerge(r) {
        const X = faceIx();
        for (const [u, v] of r.l || []) if (v) X.l[u] = v; else { delete X.l[u]; faceSet(u); faceKeep(u); }
        X.v = r.v < X.v ? 0 : r.v; X.at = Date.now(); save();
    }
    // نسأل عن اللي تغيّر: كل 3 دقايق بالكثير والتطبيق مفتوح
    function faceSync(force) {
        if (faceP) return faceP;
        if (document.hidden || navigator.onLine === false || (!force && Date.now() - faceAt < (faceOk === false ? 30 : 3) * 60e3)) return Promise.resolve();
        faceAt = Date.now(); const k = key();
        return (faceP = call('chat_faces', { p_key: k, p_since: k && Date.now() - faceIx().at < 50 * 864e5 ? faceIx().v : 0 }, 12000).then(r => {
            faceOk = true; if (key() !== k) return;
            if (!faceIx().v || Date.now() - faceIx().at >= 50 * 864e5) { const old = faceIx().l; getBox().fc = { v: 0, at: 0, l: {} }; faceMerge(r); for (const u in old) if (!faceIx().l[u]) { faceSet(u); faceKeep(u); } } else faceMerge(r);
        }, e => { if (e.code === 'nosql') { faceOk = false; if (k) delete getBox().fc; } else if (e.code === 'nokey') faceOk = true; else faceAt = Date.now() - 150e3; }).then(() => { faceP = null; faceShow(); }));
    }
    // قبل ما تنفتح الرسائل: المحفوظ بالجهاز يصير بالذاكرة، فالصور تطلع ويا الرسائل مباشرة
    async function faceWarm() {
        if (faceHot || !key()) return; faceHot = true;
        const X = faceIx(), c = Object.keys(X.l).length && await faceStore(); if (!c) return;
        await Promise.all(Object.keys(X.l).slice(-150).map(async u => { const r = !faceU.has(u) && await c.match(furl(u)).catch(() => null); if (r && +r.headers.get('X-V') === X.l[u] && !faceU.has(u)) faceSet(u, X.l[u], await r.blob()); }));
        faceShow();
    }
    // صاحب هذا الجهاز: للرئيسية وصفحة حسابي. إذا بعد ما نعرف رقمه المستعار نسأل القاعدة مرة وحدة
    function faceHome() {
        faceShow();
        if (key() && !myU() && getBox().v !== 1) home().then(() => faceSync(), () => {}); else faceSync(!faceAt || faceOk === false);
    }
    const myAv = () => { const n = key() ? meNow().name : A.shortName((A.student() || {}).name || ''); return avatar(n, 'me').replace(/pc\d/, 'pc' + hue(myU() || n)); };
    const myFace = () => `<button type="button" class="me-face no-i18n" disabled aria-label="${T('صورة البروفايل', 'Profile photo')}">${myAv()}<i>${ic('cam', 18, 2)}</i><em>${T('أضف صورتك', 'Add your photo')}</em></button>`;
    const faceGo = (cam, fn) => { const f = el(`<input type="file" accept="image/*"${cam ? ` capture="${cam}"` : ''} hidden>`); f.onchange = () => { const x = f.files[0]; f.remove(); if (x) fn(x); }; f.oncancel = () => f.remove(); document.body.appendChild(f); f.click(); };
    function faceEdit() {
        if (!key()) return codeSheet(faceEdit);
        const has = !!faceIx().l[myU()], sh = sheet(`${sHead(T('صورة البروفايل', 'Profile photo'))}<div class="wh">${myAv()}<p class="faint">${T('يشوفها طلاب الدفعة ويا رسائلك بالمحادثة. تتصغّر على جهازك قبل ما تنرفع (بحدود 10 كيلو)، وتكدر تشيلها بأي وقت.', 'The students of the batch see it with your chat messages. It is made small on your device before upload (about 10 KB), and you can remove it at any time.')}</p></div>
            <div class="btns cs-b"><button type="button" class="btn" data-f="">${ic('photo', 20)} ${T('اختيار صورة', 'Choose a photo')}</button>${touch() ? `<button type="button" class="btn ghost" data-f="user">${ic('cam', 20)} ${T('الكاميرا', 'Camera')}</button>` : ''}</div>
            ${has ? `<div class="btns cs-b wh-x"><button type="button" class="btn danger" data-rm>${ic('trash', 19)} ${T('إزالة صورتي', 'Remove my photo')}</button></div>` : ''}`, { cls: 'who' });
        sh.bg.addEventListener('click', e => {
            const b = e.target.closest('[data-f]'), x = e.target.closest('[data-rm]');
            if (b) faceGo(b.dataset.f, f => { sh.close(); faceCrop(f); });
            else if (x) { x.disabled = true; faceSend('').then(() => { sh.close(); toast(T('انشالت صورتك', 'Your photo was removed')); }, er => { x.disabled = false; toast(faceErr(er)); }); }
        });
    }
    // الرمز الشخصي مرة وحدة، للي دخل قبل المحادثة وما فتحها ولا مرة
    function codeSheet(then) {
        const sh = sheet(`${sHead(T('صورة البروفايل', 'Profile photo'), T('اكتب رمزك الشخصي مرة وحدة حتى نعرف إن الصورة إلك. الرمز ما ينرسل لأي مكان.', 'Enter your personal code once so we know the photo is yours. The code is not sent anywhere.'))}<form>${codeForm(T('متابعة', 'Continue'))}</form>`, { cls: 'who' });
        codeBind(sh.q('form'), () => { sh.close(); home(true).then(() => faceSync(true), () => {}); setTimeout(then, 60); });
    }
    const faceErr = e => ({ ban: T('المشرف منعك من الكتابة، فما تكدر تغيّر صورتك هسه', 'The admin blocked you, so you cannot change your photo now'), quota: T('غيّرت صورتك هواية اليوم، جرّب باجر', 'Too many changes today. Try again tomorrow'), slow: T('استنى دقيقة وجرّب', 'Wait a minute and try again'),
        nokey: T('حسابك بعده ما تفعّل بالمحادثة، كلّم المشرف', 'Your account is not active in the chat yet. Ask the admin'), nosql: T('صور البروفايل بعدها ما جاهزة، ارجعلها بعدين', 'Profile photos are not ready yet. Please try later') }[e.code] || (e.code === 'bad' || e.code === 'big' ? T('ما كدرنا نستعمل هاي الصورة، جرّب وحدة ثانية', 'This photo could not be used. Try another one') : T('ما انحفظت. تأكد من الإنترنت وجرّب مرة ثانية', 'Not saved. Check your internet and try again')));
    async function faceSend(data, f, again) {
        try {
            const r = await call('chat_face', args({ p_data: data }), 30000), X = faceIx(), old = myU();
            if (r.u !== old && getBox().me) getBox().me.u = r.u;
            if (r.v) X.l[r.u] = r.v; else delete X.l[r.u];
            faceSet(r.u, r.v, f); faceKeep(r.u, r.v, f); save(); faceShow();
        } catch (e) {
            if (e.code !== 'nokey' || again || !alt()) throw e;   // القاعدة بيها أول ثلاث أسماء بس: المفتاح الثاني
            const me = ((await call('chat_me', { p_key: alt() }, 10000)) || [])[0]; if (!me) throw e;
            const B = getBox(), k = alt(); setKey(k); B.k = k.slice(0, 12); gotMe(me); return faceSend(data, f, true);
        }
    }
    // القص: دائرة، والصورة تتحرك بإصبع وتكبر بإصبعين أو بالشريط
    async function faceCrop(f) {
        let P0; try { P0 = await openPic(f); } catch (e) { return toast(T('ما كدرنا نفتح هاي الصورة، جرّب وحدة ثانية', 'Could not open this photo. Try another one')); }
        const work = (src, w, h, turn) => { const k = Math.min(1, 1280 / Math.max(w, h)), W = Math.max(1, Math.round(w * k)), H = Math.max(1, Math.round(h * k)), c = document.createElement('canvas'); c.width = turn ? H : W; c.height = turn ? W : H; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; if (turn) { x.translate(H, 0); x.rotate(Math.PI / 2); } x.drawImage(src, 0, 0, W, H); return c; };
        let cv = work(P0.im, P0.im.naturalWidth, P0.im.naturalHeight); URL.revokeObjectURL(P0.url);
        if (Math.min(cv.width, cv.height) < 40) return toast(T('الصورة صغيرة هواية، جرّب وحدة أوضح', 'The photo is too small. Try a clearer one'));
        const sh = sheet(`${sHead(T('حدّد مكان الصورة', 'Position the photo'))}<div class="fc" tabindex="0" role="group" aria-label="${T('حرّك الصورة داخل الدائرة', 'Move the photo inside the circle')}"><i></i></div>
            <div class="fc-z"><button type="button" class="cv-b" data-turn aria-label="${T('تدوير', 'Rotate')}">${ic('turn', 22)}</button><input type="range" min="0" max="100" value="0" aria-label="${T('تكبير', 'Zoom')}"><button type="button" class="cv-b" data-in aria-label="${T('تكبير', 'Zoom in')}">${ic('plus', 22)}</button></div>
            <div class="btns cs-b"><button type="button" class="btn block" data-ok>${T('حفظ الصورة', 'Save photo')}</button></div>`, { cls: 'who' });
        const box = sh.q('.fc'), rg = sh.q('input'), go = sh.q('[data-ok]'), pt = new Map(), MAX = 4; let z = 1, x = 0, y = 0, st = null, busy = false;
        const D = () => box.clientWidth, k0 = () => D() / Math.min(cv.width, cv.height), q = () => box.getBoundingClientRect().width / (box.offsetWidth || 1) || 1;
        const put = () => { const k = k0() * z, mx = (cv.width * k - D()) / 2, my = (cv.height * k - D()) / 2; x = Math.max(-mx, Math.min(mx, x)); y = Math.max(-my, Math.min(my, y)); cv.style.transform = `translate(-50%, -50%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${k.toFixed(4)})`; rg.value = Math.round(Math.log(z) / Math.log(MAX) * 100); };
        const zoom = (n, cx, cy) => { n = Math.max(1, Math.min(MAX, n)); const f = n / z; x = (cx || 0) + (x - (cx || 0)) * f; y = (cy || 0) + (y - (cy || 0)) * f; z = n; put(); };
        const mount = () => { box.querySelectorAll('canvas').forEach(c => c.remove()); box.prepend(cv); put(); };
        const mid = () => { const p = [...pt.values()], b = box.getBoundingClientRect(), s = q(); return { x: (p.reduce((a, o) => a + o.x, 0) / p.length - b.left - b.width / 2) / s, y: (p.reduce((a, o) => a + o.y, 0) / p.length - b.top - b.height / 2) / s, d: p.length > 1 ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : 0 }; };
        box.onpointerdown = e => { pt.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { box.setPointerCapture(e.pointerId); } catch (er) { /* */ } st = mid(); };
        box.onpointermove = e => { if (!pt.has(e.pointerId)) return; pt.set(e.pointerId, { x: e.clientX, y: e.clientY }); const m = mid(); x += m.x - st.x; y += m.y - st.y; if (st.d && m.d) zoom(z * m.d / st.d, m.x, m.y); else put(); st = m; };
        box.onpointerup = box.onpointercancel = e => { pt.delete(e.pointerId); if (pt.size) st = mid(); };
        box.onwheel = e => { e.preventDefault(); zoom(z * (e.deltaY < 0 ? 1.1 : .91)); };
        box.onkeydown = e => { const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (m) { e.preventDefault(); x += m[0] * 12; y += m[1] * 12; put(); } else if (e.key === '+' || e.key === '=') zoom(z * 1.15); else if (e.key === '-') zoom(z / 1.15); };
        rg.oninput = () => zoom(MAX ** (rg.value / 100));
        sh.q('[data-in]').onclick = () => zoom(z * 1.3);
        sh.q('[data-turn]').onclick = () => { cv = work(cv, cv.width, cv.height, true); [x, y] = [-y, x]; mount(); };
        go.onclick = async () => {
            if (busy) return; busy = true; go.disabled = true; go.innerHTML = '<i class="spin"></i>';
            try {
                const s = D() / (k0() * z), at = (n, o) => Math.max(0, Math.min(n - s, n / 2 - o / (k0() * z) - s / 2)), out = await facePack(cv, at(cv.width, x), at(cv.height, y), s);
                await faceSend(await b64(out), out); sh.close(); toast(T(`انحفظت صورتك (${Math.max(1, Math.round(out.size / 1024))} كيلو)`, `Your photo was saved (${Math.max(1, Math.round(out.size / 1024))} KB)`));
            } catch (e) { busy = false; go.disabled = false; go.textContent = T('حفظ الصورة', 'Save photo'); toast(faceErr(e)); }
        };
        mount(); requestAnimationFrame(put);
    }
    // 256 بكسل وبحدود 10 كيلو: ننزّل الجودة شوية شوية، وبعدها القياس إذا الصورة بيها تفاصيل هواية
    async function facePack(cv, sx, sy, s) {
        const type = picType(); let best = null;
        for (const [n, qs] of [[256, [.82, .74, .66, .58, .5, .42]], [208, [.55, .45, .36]], [160, [.45, .34, .25]]]) {
            const N = Math.max(96, Math.min(n, Math.round(s))), c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, N, N); x.imageSmoothingQuality = 'high'; x.drawImage(cv, sx, sy, s, s, 0, 0, N, N);
            for (const q of qs) { const b = await new Promise(ok => c.toBlob(ok, type, q)); if (!b) continue; if (!best || b.size < best.size) best = b; if (b.size <= 10240) return b; }
        }
        if (!best || best.size > 20000) throw fail('big');
        return best;
    }
    // صاحب الرسالة: صورته كبيرة واسمه وكروبه، والإشارة إله. والمشرف يكدر يشيل الصورة
    function whoSheet(s, m) {
        const has = !!(isOn('chatFaces') && faceIx().l[m.u]), can = v2() && s.foot.querySelector('.cv-note').hidden && !rec;
        const sh = sheet(`${sHead(esc(m.n))}<div class="wh">${avatar(m.n, m.u)}<p>${m.a ? `<span class="atag">${T('المشرف', 'Admin')}</span>` : ''}${m.g ? `<span class="gtag">${esc(groupShort(m.g))}</span>` : ''}</p></div>
            <div class="btns cs-b">${can ? `<button type="button" class="btn" data-at>${ic('at', 20)} ${T('إشارة بالمحادثة', 'Mention')}</button>` : ''}${has && s.me.is_admin ? `<button type="button" class="btn danger" data-rm>${ic('trash', 19)} ${T('إزالة الصورة', 'Remove photo')}</button>` : has ? `<button type="button" class="btn ghost" data-rep>${ic('flag', 19)} ${T('إبلاغ عن الصورة', 'Report photo')}</button>` : ''}</div>`, { cls: 'who', label: m.n });
        sh.bg.addEventListener('click', async e => {
            if (e.target.closest('[data-at]')) { sh.close(); if (s !== S) return; const t = s.ta, v = t.value, i = t.selectionStart == null ? v.length : t.selectionStart, a = v.slice(0, i), w = (a && !/\s$/.test(a) ? ' ' : '') + '@' + m.n + ' '; t.value = a + w + v.slice(i); t.focus({ preventScroll: true }); t.setSelectionRange(i + w.length, i + w.length); t.oninput(); s.sug.hidden = true; }
            else if (e.target.closest('[data-rep]')) { sh.close(); call('chat_report', args({ p_id: m.id, p_why: T('صورة البروفايل غير مناسبة', 'Inappropriate profile photo') }), 12000).then(() => toast(T('وصل البلاغ للمشرف', 'The admin got your report')), () => toast(T('ما انرسل البلاغ، جرّب مرة ثانية', 'Not sent. Try again'))); }
            else if (e.target.closest('[data-rm]')) ask(T(`إزالة صورة ${esc(m.n)}؟`, `Remove the photo of ${esc(m.n)}?`), '', T('إزالة', 'Remove'), () => { call('chat_face', args({ p_u: m.u }), 12000).then(() => { delete faceIx().l[m.u]; faceSet(m.u); faceKeep(m.u); save(); faceShow(); sh.close(); toast(T('انشالت الصورة', 'The photo was removed')); }, () => toast(T('ما ضبطت، جرّب مرة ثانية', 'It did not work. Try again'))); });
        });
    }
    document.addEventListener('visibilitychange', () => { if (!document.hidden && key()) setTimeout(() => faceSync(), 1500); });
    window.addEventListener('online', () => { faceNap = 0; if (key()) setTimeout(() => faceSync(true), 1200); });
    setTimeout(() => { if (key()) faceSync(); }, 5000);

    // ===== الاتصال بالقاعدة =====
    // الطلب «مختصر» (بدون هيدرات خاصة) حتى ما يحتاج المتصفح طلب إذن قبله، فأول رسالة تاخذ نص الوقت.
    // إذا السيرفر ما قبله، أو شبكة الطالب تمنعه، نرجع للطريقة العادية. ولكل طلب مهلة: الشبكة الضعيفة ما تعلّق المحادثة
    let form = true, formOk = false, formBad = 0;
    const fail = (code, m) => Object.assign(new Error(m || code), { code });
    const ERRS = [['unknown key', 'nokey'], ['room not allowed', 'room'], ['slow down', 'slow'], ['slow mode', 'slowmode'], ['bad length', 'len'], ['banned', 'ban'], ['admins only', 'admins'], ['media off', 'mediaoff'],
        ['too big', 'big'], ['too late', 'late'], ['chat: gone', 'gone'], ['expired', 'expired'], ['quota', 'quota'], ['no device', 'nodev'], ['chat: bad', 'bad']];
    async function call(fn, args, ms, ctl) {
        if (!CFG.supabaseUrl) throw fail('nosql', 'no db');
        const go = async f => {
            const c = ctl || new AbortController(); let late = false;
            const t = setTimeout(() => { late = true; c.abort(); }, ms || 12000);
            try {
                const r = await fetch(`${CFG.supabaseUrl}/rest/v1/rpc/${fn}${f ? `?apikey=${encodeURIComponent(CFG.supabaseKey)}` : ''}`, {
                    method: 'POST', signal: c.signal, cache: 'no-store', keepalive: f && !args.p_data && /^chat_(send|post|left|sub)$/.test(fn),
                    body: f ? new URLSearchParams(args) : JSON.stringify(args),
                    headers: f ? {} : { apikey: CFG.supabaseKey, Authorization: `Bearer ${CFG.supabaseKey}`, 'Content-Type': 'application/json' } });
                const text = await r.text();
                if (f) formOk = true;
                return [r, text];
            } catch (e) {
                // ما مر ولا مرة، ومو لأن ماكو إنترنت أو إحنا تركناه: رفضين، أو ثلاث مهلات، ونحوّل
                if (f && !formOk && navigator.onLine !== false && (late || !c.signal.aborted) && (formBad += late ? 1 : 2) > 2) form = false;
                throw fail('net', e.message);
            } finally { clearTimeout(t); }
        };
        const f = form;
        let [r, t] = await go(f), m = '', code = '';
        if (f && !r.ok && r.status < 500 && !/chat: |PGRST202/.test(t)) {
            [r, t] = await go(false);
            if (r.ok || /chat: /.test(t)) form = false;
        }
        if (r.ok) return t ? JSON.parse(t) : null;
        try { const j = JSON.parse(t); m = `${j.message || ''} ${j.code || ''}`; } catch (e) { /* */ }
        for (const [a, b] of ERRS) if (m.includes(a)) { code = b; break; }
        throw fail(code || (r.status === 404 || /PGRST202|Could not find the function|does not exist/i.test(m) ? 'nosql' : 'net'), m || `chat ${r.status}`);
    }
    const args = o => ({ p_key: key(), ...o });

    // ===== المحفوظ بالجهاز =====
    // آخر الرسائل لكل قسم، والرسائل اللي بعدها ما انرسلت، والمسودات. مربوط بمفتاح الطالب، وينمسح ويا الخروج
    let box = null, boxT = 0;
    const from1 = r => ({ id: r.id, t: +new Date(r.created_at), n: r.name, g: r.g == null ? '' : String(r.g), u: `${r.g}:${r.name}`, me: r.mine ? 1 : 0, b: r.body });
    function getBox() {
        const k = key().slice(0, 12);
        if (box && box.k === k) return box;
        let v = A.lsJSON(BOX, null);
        if (!v || v.k !== k || !v.rooms || !Array.isArray(v.out)) {
            v = { k, v: 0, me: null, at: 0, top: 0, rooms: {}, out: [], dr: {}, mute: {} };
            const o = A.lsJSON(BOX1, null);   // المحفوظ من النسخة السابقة: ما تضيع رسالة ما انرسلت
            if (o && o.k === k && o.rooms) {
                v.me = o.me; v.top = o.top || 0;
                for (const r in o.rooms) { const m = (o.rooms[r].m || []).map(from1); v.rooms[r] = { m, last: o.rooms[r].l || 0, my: m.length ? m[m.length - 1].id : 0 }; }
                v.out = (o.out || []).map(m => ({ c: m.c, room: m.room, b: m.body, t: +new Date(m.t), st: 'wait', tries: m.tries, base: m.base }));
            }
            lsSet(BOX1, '');
        }
        // رسائل بقت من فتحة سابقة تنرسل وحدها، والقديمة تنتظر الطالب يقرر. القاعدة الجديدة ما تكرر الرسالة، فالمهلة أطول وياها
        v.out.forEach(m => { m.tries = m.tries || 1; if (m.base == null) m.base = v.top; if (Date.now() - m.t > (v.v === 2 ? 12 * 3600e3 : 3 * 60e3)) { m.st = 'fail'; m.why = 'old'; } else if (m.st !== 'fail' || m.why === 'net') m.st = 'wait'; });
        return (box = v);
    }
    function save(now) {
        clearTimeout(boxT);
        const go = () => { if (box && key() && box.k === key().slice(0, 12)) A.lsPut(BOX, box); };
        if (now) go(); else boxT = setTimeout(go, 250);
    }
    const roomBox = r => { const B = getBox(); return B.rooms[r] || (B.rooms[r] = { m: [] }); };
    const v2 = () => getBox().v === 2;
    // مفتاحين: من الاسم كامل، ومن أول ثلاث أسماء. القاعدة بيها الاثنين، والطالب ممكن كتب اسمه أطول من اللي بالقائمة
    function setKey(k, a) { lsSet(KEY, k); lsSet(ALT, k && a && a !== k ? a : ''); }
    // تسجيل الخروج: ما يبقى شي من المحادثة على الجهاز
    function forget() {
        const k = key(), e = (pushK || lsGet(PUSHK)).split('|')[0]; pushK = ''; lsSet(PUSHK, '');
        if (k && e) call('chat_sub', { p_key: k, p_e: e, p_mode: 'off' }, 8000).catch(() => {});   // هذا الجهاز ما توصله رسائله بعد ما يطلع
        stop(); liveDrop(); clearTimeout(boxT); box = null; meK = ''; taken.clear(); sentL.length = 0; mem.forEach(u => URL.revokeObjectURL(u)); mem.clear(); blobs.clear(); faceDrop();
        [KEY, ALT, BOX, BOX1, LAST, STARS].forEach(k => lsSet(k, '')); badge();
        if (window.caches) caches.delete(MEDIA).catch(() => {});
    }
    // قبل ما ترد القاعدة أول مرة: نعرف الاسم والكروب من تسجيل الدخول، فالصفحة تنفتح بدون انتظار
    function guess() {
        const st = A.student() || {}, g = String(st.group == null ? '' : st.group);
        return { g, name: A.shortName(st.name), is_admin: !!st.admin, rooms: ['all', ...(st.admin ? A.sortGroups().map(x => String(x.id)) : [g])] };
    }
    let meK = '';   // المفتاح اللي ردت عليه القاعدة بهاي الفتحة: كروبه من عندها هو الصحيح
    const meNow = () => { const B = getBox(), m = B.me; return m && (meK === B.k || String(m.g) === String((A.student() || {}).group)) ? m : guess(); };
    function roomsOf(me) {
        const ord = A.sortGroups().map(g => String(g.id)), all = (me.rooms && me.rooms.length ? me.rooms : ['all', me.g]).filter(Boolean).map(String);
        const own = all.filter(r => r !== 'all').sort((a, b) => (String(b) === String(me.g)) - (String(a) === String(me.g)) || ord.indexOf(a) - ord.indexOf(b));
        return isOn('chatAll') || !own.length ? all.filter(r => r === 'all').concat(own) : own;   // القسم العام ينخفي من الإعدادات
    }
    // المميزة: نسخة من الرسالة على هذا الجهاز بس
    const stars = () => { const s = A.lsJSON(STARS, []); return Array.isArray(s) ? s : []; };
    let starSet = null;
    const isStar = id => (starSet || (starSet = new Set(stars().map(x => x.id)))).has(id);

    // ===== نص الرسالة =====
    const AR = /[\u0600-\u06FF]/, RTL_END = /[.,:;!?،؛؟]+$/;
    const UI = en ? 'ltr' : 'rtl', dirOf = s => (AR.test(s) ? 'rtl' : /[A-Za-z]/.test(s) ? 'ltr' : UI);
    // المقاطع الإنكليزية والأرقام تنعزل، حتى ما ينقلب ترتيبها داخل الكلام العربي
    const bidi = s => { let h = '', at = 0; for (const [a, b] of A.ltrRuns(s)) { h += `${esc(s.slice(at, a))}<bdi dir="ltr"${b - a < 17 && /\s/.test(s.slice(a, b)) ? ' class="nw"' : ''}>${esc(s.slice(a, b))}</bdi>`; at = b; } return h + esc(s.slice(at)); };
    // تنسيق مثل واتساب: *غامق* _مائل_ ~مشطوب~ `رمز`
    const RULES = [['\\*', 'b'], ['_', 'i'], ['~', 's'], ['`', 'code']].map(([c, tag]) => [new RegExp(`(^|[\\s.,:;!?،؛؟(\\["'«*_~-])${c}([^\\s${c}](?:[^${c}]*[^\\s${c}])?)${c}(?=$|[\\s.,:;!?،؛؟)\\]"'»*_~-])`), tag]);
    const BARE = RULES.map(([re]) => new RegExp(re.source, 'g')), bare = s => BARE.reduce((t, re) => t.replace(re, '$1$2'), s);   // النص بدون علامات التنسيق: للسطر المختصر والبحث
    function fmt(s) {
        let q = null;
        for (const [re, tag] of RULES) { const m = re.exec(s); if (m && (!q || m.index + m[1].length < q.i)) q = { i: m.index + m[1].length, t: m[2], tag }; }
        if (!q) return bidi(s);
        return bidi(s.slice(0, q.i)) + (q.tag === 'code' ? `<code dir="ltr">${esc(q.t)}</code>` : `<${q.tag}>${fmt(q.t)}</${q.tag}>`) + fmt(s.slice(q.i + q.t.length + 2));
    }
    function names(s, at, me) {   // @الاسم
        if (!at || !at.length) return fmt(s);
        const re = new RegExp('@(' + at.map(n => String(n).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).sort((a, b) => b.length - a.length).join('|') + ')', 'g');
        let h = '', p = 0, m;
        while ((m = re.exec(s)) && m[1]) { h += fmt(s.slice(p, m.index)) + `<b class="at${m[1] === me ? ' me' : ''}">@${esc(m[1])}</b>`; p = m.index + m[0].length; }
        return h + fmt(s.slice(p));
    }
    const mySite = h => h === location.host || h === 'eng.iptechiq.com';
    function link(u) {
        let x; try { x = new URL(/^www\./i.test(u) ? 'https://' + u : u); } catch (e) { return esc(u); }
        let show = x.host.replace(/^www\./, '') + (x.pathname === '/' ? '' : x.pathname) + x.search + x.hash; try { show = decodeURI(show); } catch (e) { /* */ }
        return `<a ${mySite(x.host) && x.hash ? `href="${esc(x.hash)}"` : `href="${esc(x.href)}" target="_blank" rel="noopener noreferrer"`} dir="ltr">${esc(show.length > 44 ? show.slice(0, 42).replace(/[^\p{L}\p{N}]+$/u, '') + '…' : show)}</a>`;
    }
    const URLS = /(?:https?:\/\/|www\.)[^\s<>"'«»]+/gi;
    function line(s, at, me) {
        let h = '', p = 0, m; URLS.lastIndex = 0;
        while ((m = URLS.exec(s))) {
            let u = m[0].replace(RTL_END, ''); if (/\)$/.test(u) && !/\(/.test(u)) u = u.slice(0, -1);
            h += names(s.slice(p, m.index), at, me) + link(u); URLS.lastIndex = p = m.index + Math.max(1, u.length);
        }
        return h + names(s.slice(p), at, me);
    }
    // رابط محاضرة من التطبيق نفسه يطلع بطاقة بدل الرابط الطويل
    const LEC = /https?:\/\/([^\s/]+)\/(?:index\.html)?#\/l\/([\w-]+)/gi;
    function lectures(b) {
        const ls = [], text = b.replace(LEC, (u, h, id) => { const l = mySite(h) && A.db().lectures.find(x => String(x.id) === id); if (!l || ls.length > 3) return u; ls.push(l); return ''; });
        return ls.length ? { ls, text: text.replace(/[ \t]+\n/g, '\n').trim() } : { ls, text: b };
    }
    const lecName = l => (en && l.title_en) || l.title || '';
    const lecCard = l => { const s = A.subjectOf(l); return `<a class="lcard" dir="${UI}" href="#/l/${esc(l.id)}" style="--glow:${A.glow(s)}"><span class="lc-i">${A.subIcon(s, 22)}</span><span class="lc-t"><small>${esc((en && s.name_en) || s.name || '')}${l.num != null ? ` · ${T('محاضرة', 'Lecture')} ${esc(l.num)}` : ''}</small><b dir="auto">${esc(lecName(l))}</b></span></a>`; };
    let EMO = null; try { EMO = new RegExp('^(?:(?:\\p{Extended_Pictographic}|\\p{Regional_Indicator})(?:\\uFE0F|\\u200D|\\p{Emoji_Modifier}|\\p{Extended_Pictographic}|\\p{Regional_Indicator})*\\s*){1,3}$', 'u'); } catch (e) { /* متصفح قديم */ }
    // سطر واحد يوصف الرسالة: بالقائمة، والرد، والتثبيت
    const KIND = { image: ['photo', T('صورة', 'Photo')], voice: ['mic', T('رسالة صوتية', 'Voice message')], poll: ['poll', T('تصويت', 'Poll')] };
    const sdir = m => { const { ls, text } = lectures(String(m.b || '')); return ls.length && !text ? dirOf(lecName(ls[0])) : dirOf(text); };
    function snip(m, plain) {
        const k = KIND[m.k], d = m.k === 'voice' ? (m.w != null ? m.w : (m.m || {}).d) : null, { ls, text } = lectures(String(m.b || ''));
        const s = (bare(text) || (ls[0] ? T('محاضرة: ', 'Lecture: ') + lecName(ls[0]) : '')).replace(/\s+/g, ' ').slice(0, 140), head = k ? (d != null ? `${k[1]} ${dur(d)}` : m.k === 'poll' ? k[1] + ':' : s ? '' : k[1]) : '';
        return plain ? [head, s].filter(Boolean).join(' ') : `${k ? ic(k[0], 15) : ''}<span dir="${dirOf(s || head)}">${[head, bidi(s)].filter(Boolean).join(' ')}</span>`;
    }

    // ===== النوافذ فوق المحادثة، وزر الرجوع بالهاتف يسدها قبل ما يطلع من المحادثة =====
    const ovs = []; let ovIn = false, ovSkip = false, ovNext = null, ovAt = '';
    function ovOpen(o) { if (!ovs.length) ovAt = location.hash; ovs.push(o); if (!ovIn) { ovIn = true; history.pushState({ chat: 1 }, ''); } }
    function ovClose(o) { const i = ovs.indexOf(o); if (i < 0) return; ovs.splice(i, 1); o.close(); if (!ovs.length) setTimeout(() => { if (ovIn && !ovs.length && !ovSkip) { ovSkip = true; history.back(); } }, 0); }
    function ovClear() { ovs.splice(0).forEach(o => o.close()); }
    window.addEventListener('popstate', () => {
        if (ovSkip) { ovSkip = ovIn = false; const f = ovNext; ovNext = null; if (f) f(); else if (ovs.length) { ovIn = true; history.pushState({ chat: 1 }, ''); } return; }
        if (!ovIn) return;
        ovIn = false; const o = ovs.pop(); if (o) o.close();
        if (ovs.length) { ovIn = true; history.pushState({ chat: 1 }, ''); }
    });
    window.addEventListener('keydown', e => { if (e.key === 'Escape' && !e.isComposing && ovs.length) { e.preventDefault(); e.stopPropagation(); ovClose(ovs[ovs.length - 1]); } }, true);
    // الانتقال لصفحة ثانية والنافذة مفتوحة: نشيلها من سجل الرجوع أول
    function nav(h) { if (listOn && !S) viaList = true; if (!ovIn) { location.hash = h; return; } ovClear(); ovNext = () => { location.hash = h; }; if (!ovSkip) { ovSkip = true; history.back(); } }
    function sheet(html, o = {}) {
        const bg = el(`<div class="sheet-bg cs no-i18n${o.cls ? ' ' + o.cls : ''}"><div class="sheet" role="dialog" aria-modal="true"${o.label ? ` aria-label="${esc(o.label)}"` : ''}>${html}</div></div>`);
        const ov = { close() { bg.classList.add('closing'); setTimeout(() => { bg.remove(); fit(); }, P.motionOn() ? 240 : 0); if (o.onclose) o.onclose(); } };
        const S = { bg, q: s => bg.querySelector(s), all: s => [...bg.querySelectorAll(s)], close: () => ovClose(ov) };
        bg.addEventListener('click', e => { if (e.target === bg || e.target.closest('[data-x]')) return S.close(); const a = e.target.closest('a[href^="#/"]'); if (a) { e.preventDefault(); nav(a.getAttribute('href')); } });
        faceShow(bg); document.body.appendChild(bg); ovOpen(ov); fit(); if (!touch()) { const f = bg.querySelector('.sheet'); f.tabIndex = -1; f.focus({ preventScroll: true }); }
        return S;
    }
    const sHead = (t, sub) => `<div class="cs-h"><h3>${t}</h3><button type="button" class="cv-b" data-x aria-label="${T('إغلاق', 'Close')}">${ic('x', 20)}</button></div>${sub ? `<p class="faint cs-sub">${sub}</p>` : ''}`;
    function ask(title, text, yes, fn, extra) {
        const s = sheet(`<h3>${title}</h3>${text ? `<p class="faint cs-sub">${text}</p>` : ''}${extra || ''}<div class="btns cs-b"><button type="button" class="btn danger" data-yes>${yes}</button><button type="button" class="btn ghost" data-x>${T('إلغاء', 'Cancel')}</button></div>`, { cls: 'ask' });
        s.q('[data-yes]').onclick = () => { s.close(); fn(s); };
        return s;
    }
    const seg = (k, val, opts) => `<div class="seg mini" data-seg="${k}">${opts.map(([v, n]) => `<button type="button" data-v="${v}"${String(val) === String(v) ? ' class="on"' : ''}>${n}</button>`).join('')}</div>`;
    const swi = (k, on, title, sub) => `<div class="set-row"><div><b>${title}</b>${sub ? `<span class="faint">${sub}</span>` : ''}</div><button type="button" class="tgl${on ? ' on' : ''}" role="switch" aria-checked="${on}" data-sw="${k}" aria-label="${esc(title)}"><i></i></button></div>`;
    const flip = (b, on) => { b.classList.toggle('on', on); b.setAttribute('aria-checked', String(on)); };

    // ===== قائمة الأقسام =====
    let S = null, listOn = false, viaList = false, homeP = null, homeAt = 0, v2At = 0, homeT = 0;   // S: القسم المفتوح هسه (null إذا ماكو)
    const sum = m => (m ? { id: m.id, n: m.n, u: m.u, me: m.me, k: m.k, b: String(m.b || '').slice(0, 120), w: (m.m || {}).d, t: m.t } : null);
    function home(force) {
        if (homeP) return homeP;
        if (!force && Date.now() - homeAt < 1500) return Promise.resolve();
        return (homeP = homeGet().finally(() => { homeP = null; homeAt = Date.now(); }));
    }
    async function homeGet() {
        const B = getBox(), k = key(); if (!k) return;
        if (B.v !== 1 || Date.now() - v2At > 5 * 60e3) {
            v2At = Date.now();
            try {
                const r = await call('chat_home', alt() ? { p_key: k, p_alt: alt() } : { p_key: k }, 10000);
                if (key() !== k || !r) return;
                const was = B.v; B.v = 2; B.rep = r.rep || 0; B.ban = r.ban || 0; B.np = r.np || 0;
                r.rooms.forEach(x => { const R = roomBox(x.r); Object.assign(R, { un: x.un, at: x.at || 0, on: x.on, mem: x.mem, l: x.l || null, my: Math.max(R.my || 0, x.my || 0) }); });
                if (S && was !== 2) { S.rev = 0; S.old = false; cut(S); }
                gotMe(r.me);
                if (S && was !== 2) sync(S, true);
                pushSync(); poke(r.me);
                return;
            } catch (e) { if (e.code !== 'nosql') throw e; B.v = 1; }
        }
        // القاعدة القديمة: نقرا الجديد بكل قسم مو مفتوح حتى تطلع آخر رسالة وعدد غير المقروء
        const me = ((await call('chat_me', args(), 10000)) || [])[0];
        if (key() !== k) return;
        if (!me) throw fail('nokey');
        gotMe(me);
        const rs = roomsOf(me).filter(r => !S || S.room !== r);
        for (let i = 0; i < rs.length; i += 3) await Promise.all(rs.slice(i, i + 3).map(async r => {
            const R = roomBox(r), first = !R.last, rows = ((await call('chat_fetch', args({ p_room: r, p_after: R.last || 0 }), 9000)) || []).map(from1);
            if (S && S.room === r) return;
            R.m = (first ? [] : R.m).concat(rows.filter(x => first || !R.m.some(y => y.id === x.id))).slice(-60);
            if (R.m.length) R.last = Math.max(R.last || 0, R.m[R.m.length - 1].id);
            if (R.my == null) R.my = R.last || 0;
            R.un = R.m.filter(x => x.id > R.my && !x.me).length; R.l = sum(R.m[R.m.length - 1]);
        }));
        save(); listDraw(); badge();
    }
    const homeSoon = ms => { clearTimeout(homeT); homeT = setTimeout(() => { if (!document.hidden && key()) home(true).then(() => {}, homeErr); }, ms || 500); };
    // رسالة بقسم ثاني: القائمة تتحدث. هذا أثقل طلب على القاعدة، فبالزحمة يصير مرة كل كم ثانية مو ويا كل رسالة
    let homeHT = 0;
    function homeHear() {
        const n = most(); if (n <= CROWD) return homeSoon();
        if (!homeHT) homeHT = setTimeout(() => { homeHT = 0; if (S || listOn) homeSoon(50); }, Math.max(500, homeAt + (S ? desk() ? 8000 : 20000 : 5000) - Date.now()) + Math.random() * 1500);
    }
    const homeErr = e => { if ((e.code === 'nokey' || e.code === 'nosql') && (S || listOn)) lost(e.code); };
    function gotMe(me) {
        const B = getBox(), old = S && S.me, rooms = roomsOf(me), u0 = myU();
        me.g = String(me.g); B.me = me; if (me.u !== u0) setTimeout(faceShow, 0); meK = B.k; B.at = Date.now(); save(); listDraw(); badge();
        for (const r in B.rooms) if (!(me.rooms || []).map(String).includes(r)) delete B.rooms[r];   // انتقل لكروب ثاني: ما يبقى شي من القديم
        if (live && live.rooms.join() !== rooms.join()) { liveDrop(); liveOpen(); }
        faceSync();
        if (!S) return;
        S.me = me; S.rooms = rooms;
        if (!rooms.includes(S.room)) { const r = rooms[0]; closeRoom(); return desk() ? openRoom(r) : location.replace('#/chat/list'); }
        if (old.name !== me.name || !old.is_admin !== !me.is_admin || String(old.g) !== me.g) draw(S);
        headDraw(S); footDraw(S);
    }
    function listHtml() {
        const B = getBox(), me = meNow(), rooms = roomsOf(me);
        const rows = rooms.map(r => {
            const R = B.rooms[r] || {}, l = R.l, dr = (B.dr[r] || '').trim(), o = B.out.filter(m => m.room === r).pop(), un = S && S.room === r && S.end ? 0 : R.un || 0, on = S && S.room === r;
            const last = dr && !on ? `<em class="rl-dr">${T('مسودة:', 'Draft:')}</em> <span dir="${dirOf(dr)}">${bidi(dr.replace(/\s+/g, ' ').slice(0, 80))}</span>` : o ? `${ic(o.st === 'fail' ? 'bad' : 'wait', 15)} ${snip(o)}`
                : l ? `${l.me ? `<i class="rl-w">${T('أنت:', 'You:')}</i>` : `<i class="rl-w">${esc(String(l.n || '').split(' ')[0])}:</i>`} ${snip(l)}` : `<span>${r === 'all' ? T('قسم لكل طلاب الدفعة', 'For all students of the batch') : T('ما يشوفه غير طلاب الكروب', 'Only this group can see it')}</span>`;
            return `<a class="rl-r${on ? ' on' : ''}" href="#/chat/${esc(r)}" data-r="${esc(r)}">${roomAv(r)}<span class="rl-b"><span class="rl-1"><b>${esc(roomName(r))}</b>${r === String(me.g) && r !== 'all' ? `<i class="rl-my">${T('كروبك', 'Yours')}</i>` : ''}${B.mute[r] ? ic('mute', 15) : ''}<time>${o ? listTime(o.t) : l ? listTime(l.t) : ''}</time></span>
                <span class="rl-2"><span class="rl-s">${last}</span>${R.at && un ? `<i class="un at">${ic('at', 14, 2.4)}</i>` : ''}${un ? `<i class="un${B.mute[r] ? ' q' : ''}">${un > 99 ? '99+' : un}</i>` : ''}</span></span></a>`;
        }).join('');
        const st = stars().length, tip = B.v === 1 && me.is_admin
            ? `<div class="note rl-tip">${T('الخيارات الجديدة (الردود والتفاعلات والصور والصوت والتصويت) تشتغل بعد ما تشغّل ملف <b dir="ltr">chat.sql</b> من Supabase ← SQL Editor.', 'The new options (replies, reactions, photos, voice, polls) start after you run <b dir="ltr">chat.sql</b> in Supabase → SQL Editor.')}</div>`
            : B.v === 2 && me.is_admin && !B.np && noFn ? `<div class="note rl-tip">${T('إشعارات الرسائل والتطبيق مسدود تشتغل بعد ما تنشر نسخة دالة <b dir="ltr">push</b> الجديدة من Supabase ← Edge Functions.', 'Message notifications while the app is closed start after you deploy the new <b dir="ltr">push</b> function in Supabase → Edge Functions.')}</div>` : '';
        const ps = B.v === 2 && B.np && P.get('chatPush') !== 'off' && Date.now() > +lsGet(BELL) ? A.pushState() : '', bell = ps === 'off' || ps === 'ios'
            ? `<div class="rl-bell">${ic('bell', 22)}<span>${ps === 'ios' ? T('ثبّت التطبيق على الشاشة الرئيسية حتى توصلك الرسائل وهو مسدود', 'Add the app to your Home Screen to get messages while it is closed') : T('حتى توصلك الرسائل والتطبيق مسدود', 'Get messages while the app is closed')}</span><button type="button" class="btn sm" data-a="bell">${ps === 'ios' ? T('الطريقة', 'How') : T('تفعيل', 'Turn on')}</button><button type="button" class="cv-b" data-a="nobell" aria-label="${T('ليس الآن', 'Not now')}">${ic('x', 18)}</button></div>` : '';
        return `${bell}<div class="rl-l">${rows}</div><div class="rl-x">
            <button type="button" class="rl-a" data-a="stars">${ic('star', 20)}<span>${T('الرسائل المميزة', 'Starred messages')}</span>${st ? `<i>${st}</i>` : ''}</button>
            ${me.is_admin && B.v === 2 ? `<button type="button" class="rl-a" data-a="admin">${ic('flag', 20)}<span>${T('البلاغات والممنوعين', 'Reports and bans')}</span>${B.rep ? `<i class="hot">${B.rep}</i>` : ''}</button>` : ''}
            <button type="button" class="rl-a" data-a="set">${ic('gear', 20)}<span>${T('إعدادات المحادثة', 'Chat settings')}</span></button></div>${tip}
            <p class="faint rl-me">${T('اسمك يظهر:', 'Your name appears as:')} <b>${esc(me.name)}</b></p>`;
    }
    function listDraw() {
        const L = listOn && document.getElementById('chatRooms'); if (!L) return;
        const h = listHtml(); if (L._h !== h) { L._h = h; L.innerHTML = h; }
    }
    function listClick(e) {
        const b = e.target.closest('[data-a]'), r = e.target.closest('a[data-r]');
        if (r && S && S.room === r.dataset.r) e.preventDefault(); else if (r) viaList = true;
        if (!b) return;
        if (b.dataset.a === 'bell') { if (A.pushState() === 'ios') return A.iosSteps(); b.disabled = true; A.pushOn().catch(() => toast(T('تعذر تفعيل الإشعارات، جرّب مرة ثانية', 'Could not turn on notifications. Try again'))).then(() => { const L = document.getElementById('chatRooms'); if (L) L._h = ''; listDraw(); }); }
        else if (b.dataset.a === 'nobell') { lsSet(BELL, String(Date.now() + 30 * 864e5)); listDraw(); }
        else if (b.dataset.a === 'stars') starSheet(); else if (b.dataset.a === 'admin') adminSheet(); else nav('#/settings/chat');
    }
    // عدد غير المقروء على قسم المحادثة بالشريط السفلي، وعلى أيقونة التطبيق
    function badge() {
        const a = document.querySelector('.tabbar a[data-tab="chat"]'); if (!a) return;
        let n = 0;
        if (key() && isOn('chatBadge')) { const B = getBox(); roomsOf(meNow()).forEach(r => { if (!B.mute[r] && !(S && S.room === r && S.end && !document.hidden)) n += (B.rooms[r] || {}).un || 0; }); }
        let b = a.querySelector('.tab-badge');
        if (!n) { if (b) b.remove(); } else { if (!b) { b = el('<b class="tab-badge no-i18n"></b>'); a.appendChild(b); } b.textContent = n > 99 ? '99+' : n; }
        try { if (n && navigator.setAppBadge) navigator.setAppBadge(n).catch(() => {}); else if (!n && navigator.clearAppBadge) navigator.clearAppBadge().catch(() => {}); } catch (e) { /* */ }
    }

    // ===== الصفحات: القائمة، والقسم، والقفل =====
    function route(id, msg) {
        A.setTab('chat'); A.setHead('المحادثة');
        if (!key()) { stop(); return unlock(id); }
        const me = meNow(), rooms = roomsOf(me), wide = desk(), was = document.getElementById('chatRooms'), via = viaList && !wide;
        viaList = false; if (ovs.length) { ovClear(); if (!ovSkip) ovIn = false; }
        document.body.classList.toggle('chat-wide', wide);
        listOn = true;
        if (!was || !!was.closest('.chat-desk') !== wide) {
            closeRoom();
            $view.innerHTML = wide ? '<div class="chat-desk no-i18n"><aside class="rl" id="chatRooms"></aside><div class="chat-pane" id="chatHost"></div></div>' : '<div class="rl no-i18n" id="chatRooms"></div>';
            document.getElementById('chatRooms').onclick = listClick;
        }
        const def = () => { const p = P.get('chatStart'), l = lsGet(LAST); return p === 'group' && rooms.includes(String(me.g)) ? String(me.g) : p === 'all' && rooms.includes('all') ? 'all' : p === 'last' || wide ? (rooms.includes(l) ? l : rooms[0]) : ''; };
        let r = rooms.includes(String(id)) ? String(id) : '';
        if (!r && id !== 'list') r = id ? (rooms.includes('all') ? 'all' : rooms[0]) : def();
        if (!r && wide) r = S ? S.room : def() || rooms[0];
        if (r && (via || msg || String(id) !== r)) history.replaceState(via ? { fromList: 1 } : history.state, '', '#/chat/' + r);   // رقم الرسالة ينشال من الرابط حتى التحديث ما يرجعله
        if (!r) { closeRoom(); window.scrollTo(0, 0); }
        else if (!S || S.room !== r) openRoom(r, +msg || 0);
        else { headDraw(S); draw(S); if (+msg) jump(S, +msg); }   // مفتوح أصلاً (تحديث بيانات التطبيق): نكمل عليه، وأسماء الكروبات ممكن وصلت هسه
        listDraw(); badge(); liveOpen(); faceWarm();
        home(true).then(() => {}, homeErr);
        pump();
    }
    function stop() {
        if (!listOn && !S) { if (ovs.length && ovAt !== location.hash) { ovClear(); if (!ovSkip) ovIn = false; } return; }
        ovClear(); if (!ovSkip) ovIn = false; closeRoom(); listOn = false; clearTimeout(homeT); save(true); liveHold(5000); document.body.classList.remove('chat-wide');
    }
    function notReady(code) {
        const adm = (A.student() || {}).admin;
        const msg = code === 'nosql'
            ? adm ? T('المحادثة تحتاج تجهيز بقاعدة البيانات: شغّل ملف <span dir="ltr">supabase/chat.sql</span> من Supabase ← SQL Editor، وبعدها اضغط «تجهيز المحادثة» بصفحة الكروبات.', 'The chat needs a database setup: run <span dir="ltr">supabase/chat.sql</span> in Supabase → SQL Editor, then press “Set up chat” on the groups page.') : T('المحادثة بعدها ما جاهزة، ارجعلها بعدين.', 'The chat is not ready yet. Please come back later.')
            : adm ? T('حسابك ما تفعّل بالمحادثة. اضغط «تجهيز المحادثة» بصفحة الكروبات حتى تتفعّل لكل الطلاب.', 'Your account is not active in the chat. Press “Set up chat” on the groups page to activate it for everyone.') : T('حسابك بعده ما تفعّل بالمحادثة، المشرف يفعّلها. وإذا تغيّر رمزك، اكتبه من جديد.', 'Your account is not active in the chat yet; the admin activates it. If your code changed, enter it again.');
        stop();
        $view.innerHTML = `<div class="no-i18n"><section class="hero"><div class="hero-ic">${A.I('chat', 34)}</div><h2 style="margin-top:8px">${T('المحادثة', 'Chat')}</h2><p>${msg}</p></section>
            <div class="btns" style="margin-top:12px;justify-content:center"><button class="btn" id="chRetry">${T('إعادة المحاولة', 'Try again')}</button>
                ${code === 'nokey' ? `<button class="btn ghost" id="chRekey">${T('اكتب رمزك من جديد', 'Enter your code again')}</button>` : ''}
                ${adm ? `<a class="btn ghost" href="#/groups">${T('صفحة الكروبات', 'Groups page')}</a>` : ''}</div></div>`;
        document.getElementById('chRetry').onclick = () => route();
        const k = document.getElementById('chRekey'); if (k) k.onclick = () => unlock();
    }
    // الطالب اللي دخل قبل المحادثة: يكتب رمزه مرة وحدة حتى ينحسب مفتاحه على جهازه
    function unlock(room) {
        if (!A.student()) { location.hash = '#/'; return; }
        $view.innerHTML = `<div class="no-i18n"><section class="hero"><div class="hero-ic">${A.I('chat', 34)}</div><h2 style="margin-top:8px">${T('المحادثة', 'Chat')}</h2>
                <p>${T('قسم عام لكل الكروبات، وقسم خاص بكروبك ما يشوفه غير طلابه. اكتب رمزك الشخصي مرة وحدة حتى تنفتح المحادثة على هذا الجهاز.', 'A general room for all groups, and a private room only your group can see. Enter your personal code once to open the chat on this device.')}</p></section>
            <form class="card" id="cuf" style="margin-top:14px">${codeForm(T('فتح المحادثة', 'Open the chat'))}</form></div>`;
        const f = document.getElementById('cuf'); codeBind(f, () => { if (f.isConnected) route(room); });
    }
    const codeForm = go => `<label class="f"><span>${T('رمزك الشخصي', 'Your personal code')}</span><input class="inp ltr code-inp" name="c" type="password" autocomplete="current-password" autocapitalize="characters" spellcheck="false" maxlength="12" required></label><button class="btn block" style="margin-top:12px">${go}</button><div class="cum"></div>`;
    function codeBind(f, done) {
        const st = A.student() || {}, note = t => `<div class="note" style="margin-top:12px">${t}</div>`, open = f.querySelector('button').textContent;
        f.onsubmit = async e => {
            e.preventDefault();
            const code = window.NameKey.normCode(f.c.value), btn = f.querySelector('button'), m = f.querySelector('.cum');
            if (code.length !== 6) { m.innerHTML = note(T('الرمز الشخصي 6 حروف وأرقام.', 'The personal code is 6 letters and digits.')); return; }
            btn.disabled = true; btn.textContent = T('جارٍ التحقق…', 'Checking…'); m.innerHTML = '';
            try {
                const [[full], ck] = await Promise.all([window.NameKey.keys(st.name, code), window.NameKey.chatKeys(st.name, code)]);
                if (st.k && full !== st.k) { m.innerHTML = note(T('الرمز غير صحيح.', 'The code is not correct.')); return; }
                setKey(ck[0], ck[1]);
                done();
            } catch (err) { m.innerHTML = note(T('تعذر التحقق، جرّب مرة ثانية.', 'Could not check it. Try again.')); }
            finally { if (document.body.contains(btn)) { btn.disabled = false; btn.textContent = open; } }
        };
    }
    // القاعدة ما عرفت المفتاح: ممكن المشرف دا يحدّث القائمة بهاللحظة، أو اسمي بالقائمة أقصر من اللي كتبته.
    // نجرّب المفتاحين كم مرة والرسائل باقية قدّامه، وما نمسح شي ولا نطلّعه إلا إذا صدك ما موجود
    let losing = false;
    async function lost(code) {
        if (losing) return;
        if (code === 'nosql') return notReady('nosql');
        losing = true; if (S) { clearTimeout(S.timer); headDraw(S); }
        const here = () => S || listOn;
        try {
            for (let i = 0, end = getBox().me ? 5 : 2; here();) {
                let net = false;
                for (const k of i || !getBox().me ? [key(), alt()] : [key()]) {
                    if (!k) continue;
                    try {
                        const me = ((await call('chat_me', { p_key: k }, 10000)) || [])[0];
                        if (!here()) return;
                        if (!me) continue;
                        if (k !== key()) { const B = getBox(); setKey(k); B.k = k.slice(0, 12); }
                        losing = false; gotMe(me); if (S) { cut(S); S.again = 0; headDraw(S); sync(S, true); } pump();
                        return;
                    } catch (e) { if (e.code === 'nosql') return here() && notReady('nosql'); net = true; }
                }
                if (!net && ++i >= end) break;
                await nap(net ? 3000 : 900 * i);
            }
            if (here()) notReady('nokey');
        } finally { losing = false; }
    }

    // ===== شاشة القسم =====
    const canRec = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
    function openRoom(room, msg) {
        const same = !!S; closeRoom(true);
        const me = meNow(), rooms = roomsOf(me), R = roomBox(room), wide = desk();
        const pane = el(`<section class="cv no-i18n" id="chatPane" data-room="${esc(room)}" aria-label="${esc(roomName(room))}">
            <header class="cv-top"><button type="button" class="cv-b cv-back" aria-label="${T('رجوع', 'Back')}">${ic('back', 24, 2.2)}</button>
                <button type="button" class="cv-who">${roomAv(room)}<span class="cv-ti"><b></b><small class="chat-live" role="status"></small></span></button>
                <button type="button" class="cv-b" data-h="find" aria-label="${T('بحث', 'Search')}">${ic('find')}</button><button type="button" class="cv-b" data-h="more" aria-label="${T('خيارات القسم', 'Room options')}">${ic('more')}</button></header>
            <button type="button" class="cv-pin" hidden></button>
            <div class="cv-mid"><div class="cv-list" id="chatList" tabindex="-1"><div class="cv-in" role="log" aria-live="polite"></div></div><div class="cv-date" aria-hidden="true"></div>
                <button type="button" class="cv-down chat-new" hidden aria-label="${T('آخر الرسائل', 'Latest messages')}">${ic('down', 22, 2.2)}<i hidden></i></button></div>
            <div class="cv-foot"><div class="cv-sug" hidden></div><div class="cv-re" hidden></div>
                <form class="cv-bar" id="chatBar" autocomplete="off"><div class="cv-inp"><button type="button" class="cv-b" data-f="add" aria-label="${T('إضافة', 'Attach')}">${ic('plus', 24)}</button>
                    <textarea name="t" rows="1" maxlength="2000" placeholder="${T('اكتب رسالة…', 'Message…')}" dir="auto" aria-label="${T('الرسالة', 'Message')}"></textarea></div>
                    <button class="chat-send" aria-label="${T('إرسال', 'Send')}"></button></form>
                <div class="cv-rec" hidden></div><div class="cv-note" hidden></div></div></section>`);
        const q = s => pane.querySelector(s), ta = q('textarea');
        const s = S = { room, R, me, rooms, pane, ta, wide, list: q('.cv-list'), inn: q('.cv-in'), down: q('.cv-down'), pinB: q('.cv-pin'), foot: q('.cv-foot'), reB: q('.cv-re'), sug: q('.cv-sug'), date: q('.cv-date'), live: q('.chat-live'),
            msgs: v2() ? (R.m || []).slice() : (R.m || []).filter(m => !m.d), old: !!R.old, win: null, rev: R.rev || 0, last: R.last || 0, top: R.top || 0, set: R.set || {}, pins: R.pins || [], nodes: new Map(), gone: new Set(), typers: new Map(), at: Date.now(), names: new Map(),
            seq: 0, err: 0, busy: false, again: 0, end: true, fresh: 0, ready: !!R.s, first: true, my0: R.my, seen: 0, div: 0, pingTop: 0, pingAt: 0, miss: Date.now() - 90e3, sent: Date.now(), told1: R.my || 0, beat: 0, quiet: 0, re: null, ed: null, off: [], exp: new Set() };
        const on = (t, e, h, o) => { t.addEventListener(e, h, o); s.off.push(() => t.removeEventListener(e, h, o)); };
        lsSet(LAST, room); if (!document.hidden) unnote(room);
        if (wide) document.getElementById('chatHost').replaceChildren(pane);
        else { document.body.appendChild(pane); document.documentElement.classList.add('chat-open'); if (!same && P.motionOn()) { pane.classList.add('in'); setTimeout(() => pane.classList.remove('in'), 320); } }
        q('.cv-back').onclick = back;
        q('.cv-who').onclick = () => roomSheet(s);
        q('[data-h="find"]').onclick = () => findOpen(s);
        q('[data-h="more"]').onclick = () => roomSheet(s);
        s.pinB.onclick = e => { if (e.target.closest('[data-unpin]')) return pinMsg(s, s.pins[s.pinAt || 0].id, false); const i = s.pinAt || 0, p = s.pins[i]; if (!p) return; s.pinAt = (i + 1) % s.pins.length; pinDraw(s); jump(s, p.id); };
        s.down.onclick = () => { if (s.win) { s.win = null; draw(s, true); } s.fresh = 0; toEnd(s, true); };
        // الضغط على أزرار الكتابة ما يسحب التركيز من الصندوق، فالكيبورد تبقى مفتوحة
        on(s.foot, 'mousedown', e => { if (e.target.closest('button')) e.preventDefault(); });
        on(q('.cv-top'), 'touchmove', e => e.preventDefault(), { passive: false });   // سحب العنوان أو صندوق الكتابة ما يحرّك الشاشة كلها بالآيفون
        on(s.foot, 'touchmove', e => { const t = e.target.closest('textarea, .cv-sug'); if (!t || t.scrollHeight <= t.clientHeight + 1) e.preventDefault(); }, { passive: false });
        s.grow = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 24 * (pane.classList.contains('tiny') ? 2 : 5)) + 'px'; };
        q('.cv-inp').onclick = e => { if (!e.target.closest('button, textarea')) ta.focus(); };
        ta.value = getBox().dr[room] || '';
        ta.oninput = () => { s.at = Date.now(); s.grow(); sendBtn(s); mentions(s); if (!s.ed) { getBox().dr[room] = ta.value; save(); } if (ta.value.trim()) typing(s); };
        ta.onfocus = () => { fit(); setTimeout(fit, 320); }; ta.onblur = () => setTimeout(fit, 80);
        ta.onkeydown = e => {
            if (e.isComposing) return;
            if (!s.sug.hidden && (e.key === 'Enter' || e.key === 'Tab')) { e.preventDefault(); s.sug.querySelector('button').click(); return; }
            if (e.key === 'Enter' && !e.shiftKey && isOn('enterSend') && !touch()) { e.preventDefault(); s.foot.querySelector('form').requestSubmit(); }
            else if (e.key === 'Escape') { if (!s.sug.hidden) s.sug.hidden = true; else if (s.re || s.ed) cancelRe(s); }
            else if (e.key === 'ArrowUp' && !ta.value && v2()) { const m = s.msgs.filter(x => canEdit(x)).pop(); if (m) { e.preventDefault(); editMsg(s, m); } }
        };
        q('#chatBar').onsubmit = e => { e.preventDefault(); if (q('.chat-send').dataset.m === 'mic') return recStart(s); submit(s); };
        q('[data-f="add"]').onclick = () => addSheet(s);
        on(pane, 'paste', e => { const f = [...((e.clipboardData || {}).files || [])].filter(x => /^image\//.test(x.type)); if (f.length && v2()) { e.preventDefault(); photoSheet(s, f); } });
        on(pane, 'dragover', e => { if (v2() && e.dataTransfer && [...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
        on(pane, 'drop', e => { const f = [...((e.dataTransfer || {}).files || [])].filter(x => /^image\//.test(x.type)); e.preventDefault(); if (f.length && v2()) photoSheet(s, f); });
        on(s.list, 'scroll', () => scrolled(s), { passive: true });
        on(window, 'resize', fit); if (window.visualViewport) { on(window.visualViewport, 'resize', fit); on(window.visualViewport, 'scroll', fit); }
        gestures(s, on); s.inn.onclick = e => msgClick(s, e);
        if (window.IntersectionObserver) { s.eye = new IntersectionObserver(l => l.forEach(x => { if (x.isIntersecting) { s.eye.unobserve(x.target); autoPhoto(s, +x.target.dataset.pid); } }), { root: s.list, rootMargin: '200px' }); s.off.push(() => s.eye.disconnect()); }
        if (S.my0 != null && R.un) mark(s);
        fit(); s.grow(); sendBtn(s); headDraw(s); footDraw(s); pinDraw(s); draw(s, true); place(s); listDraw();
        if (msg) jump(s, msg); else if (wide && !touch()) ta.focus();
        sync(s, !v2() || !s.rev || Date.now() - (R.sv || 0) > 12 * 864e5);   // المحفوظ من زمان: نجيبه كامل، لأن المحذوف القديم ينمسح من القاعدة
    }
    function closeRoom(swap) {
        const s = S; if (!s) return;
        if (rec) recStop(false);
        if (VP.el && !VP.el.paused) VP.el.pause();
        S = null; clearTimeout(s.timer); clearTimeout(s.cutT); clearInterval(s.typT); if (s.ctl) s.ctl.abort();
        s.off.forEach(f => f()); keep(s); save(true); s.pane.remove();
        left(s);
        if (!swap) { document.documentElement.classList.remove('chat-open'); fit(); listDraw(); }
    }
    // طلع من القسم أو طفّت الشاشة: القاعدة تعرف وين وصل، وأنه مو متصل، فالرسالة الجاية توصله إشعار مباشرة
    function left(s) {
        if (!v2() || !s.ready || !key()) return;
        s.beat = 0; const n = s.seen > (s.told || 0) ? s.seen : 0, a = args({ p_room: s.room });
        call('chat_left', n ? { ...a, p_seen: n } : a, 8000).then(() => { if (n) s.told = Math.max(s.told || 0, n); }, e => { if (e.code === 'nosql' && n) return call('chat_sync', { ...a, p_rev: s.rev || 0, p_seen: n, ...hide() }, 8000); }).catch(() => {});
    }
    // إشعار القسم ينشال من شريط الموبايل أول ما ينفتح القسم
    function unnote(room) {
        if (!('serviceWorker' in navigator) || !window.Notification || Notification.permission !== 'granted') return;
        navigator.serviceWorker.getRegistration().then(r => r && r.getNotifications({ tag: 'chat-' + room })).then(l => (l || []).forEach(n => n.close())).catch(() => {});
    }
    // الرجوع للقائمة: إذا انفتح القسم منها نرجع خطوة، وإذا من إشعار أو رابط نروحلها
    function back() {
        const s = S; if (!s) return;
        const go = () => { if ((history.state || {}).fromList) history.back(); else location.replace('#/chat/list'); };
        if (P.motionOn() && !s.wide) { s.pane.classList.add('out'); setTimeout(go, 170); } else go();
    }
    // الكيبورد: الشاشة تصير بقياس الجزء الظاهر بالضبط، فصندوق الكتابة فوق الكيبورد والعنوان ما يختفي (حتى لو الآيفون حرّك الصفحة)
    let fullH = 0, fullW = 0;
    function fit() {
        const v = window.visualViewport, r = document.documentElement, any = S || document.querySelector('.sheet-bg.cs, .cm, .pv');
        if (!any || (S && S.wide)) { r.style.removeProperty('--cvh'); r.style.removeProperty('--cvt'); if (S) S.pane.classList.remove('kb', 'low', 'tiny'); return; }
        if (v && v.scale > 1.05) return;   // مكبّر الشاشة بأصابعه
        const h = Math.round(v ? v.height : window.innerHeight), w = window.innerWidth, a = document.activeElement, typ = !!a && /^(TEXTAREA|INPUT)$/.test(a.tagName);
        if (!typ || w !== fullW || h > fullH) { fullW = w; fullH = h; }
        if (!typ && v && v.offsetTop > 1 && S) window.scrollTo(0, 0);
        r.style.setProperty('--cvh', h + 'px'); r.style.setProperty('--cvt', Math.max(0, Math.round(v ? v.offsetTop : 0)) + 'px');
        if (!S) return;
        const kb = typ && fullH - h > 120;
        S.pane.classList.toggle('kb', kb); S.pane.classList.toggle('low', h < 420);
        if (S.pane.classList.contains('tiny') !== h < 330) { S.pane.classList.toggle('tiny', h < 330); S.grow(); }
        if (S.end && !S.win) toEnd(S);
    }
    function headDraw(s) {
        if (s !== S) return;
        s.pane.querySelector('.cv-ti b').textContent = roomName(s.room);
        const R = s.R, ty = [...s.typers].filter(([u, t]) => t > Date.now()), B = getBox();
        let c = '', t = '';
        if (navigator.onLine === false) [c, t] = ['off', T('ماكو إنترنت', 'No internet')];
        else if (losing || s.err > 1 || B.out.some(m => m.why === 'net' && m.st !== 'fail')) [c, t] = ['off', T('جارٍ إعادة الاتصال', 'Reconnecting')];
        else if (ty.length) { const n = s.names.get(ty[0][0]); [c, t] = ['on ty', ty.length > 1 ? T(`${ty.length} يكتبون`, `${ty.length} are typing`) : n ? T(`${n.split(' ')[0]} يكتب`, `${n.split(' ')[0]} is typing`) : T('أحد يكتب', 'Someone is typing')]; }
        else if (R.on) [c, t] = ['on', cnt(R.on, 'واحد متصل', 'اثنين متصلين', 'متصلين', 'متصل', 'online', 'online')];
        else if (live && live.on.has(s.room)) [c, t] = ['on', T('مباشر', 'Live')];
        else if (R.mem) t = cnt(R.mem, 'عضو واحد', 'عضوين', 'أعضاء', 'عضو', 'member', 'members');
        if (s.liveK !== c + t) { s.liveK = c + t; s.live.className = 'chat-live ' + c; s.live.textContent = t; }
    }
    // المثبتة: شريط تحت العنوان، والضغط عليه يروح للرسالة وبعدها للي قبلها
    function pinDraw(s) {
        const i = Math.min(s.pinAt || 0, Math.max(0, s.pins.length - 1)), p = s.pins[i]; s.pinAt = i; s.pinB.hidden = !p;
        if (p) s.pinB.innerHTML = `${s.pins.length > 1 ? `<span class="cv-pn">${s.pins.map((x, j) => `<i${j === i ? ' class="on"' : ''}></i>`).join('')}</span>` : ''}${ic('pin', 19)}<span class="cv-pt"><b>${T('رسالة مثبتة', 'Pinned message')}</b><span dir="${sdir(p)}">${snip(p)}</span></span>${s.me.is_admin ? `<span class="cv-b" data-unpin role="button" aria-label="${T('إلغاء التثبيت', 'Unpin')}">${ic('x', 18)}</span>` : ''}`;
    }
    // صندوق الكتابة، أو ملاحظة بدله إذا القسم للقراءة بس
    function footDraw(s) {
        if (s !== S) return;
        const ro = !s.me.is_admin && s.set.post === 'admin', ban = s.ban > Date.now(), n = s.foot.querySelector('.cv-note');
        const t = ban ? T(`المشرف منعك من الكتابة لحد ${dayName(s.ban)} ${time(s.ban)}`, `The admin blocked you from writing until ${dayName(s.ban)} ${time(s.ban)}`) : ro ? T('بس المشرف يكتب بهذا القسم', 'Only the admin can write in this room') : '';
        n.hidden = !t; n.textContent = t; s.foot.querySelector('form').hidden = !!t || !!rec; s.foot.querySelector('.cv-rec').hidden = !rec;
        if (t && (s.re || s.ed)) cancelRe(s);
    }
    function sendBtn(s) {
        const b = s.foot.querySelector('.chat-send'), mic = !s.ta.value.trim() && !s.ed && v2() && canRec() && (s.set.media !== false || s.me.is_admin), m = s.ed ? 'ok' : mic ? 'mic' : 'send';
        if (b.dataset.m === m) return;
        b.dataset.m = m; b.innerHTML = ic(m, 22, 2.1); b.setAttribute('aria-label', m === 'mic' ? T('رسالة صوتية', 'Voice message') : m === 'ok' ? T('حفظ التعديل', 'Save edit') : T('إرسال', 'Send'));
    }

    // ===== الرسم =====
    // كل رسالة عنصر ثابت، فالجديدة تنضاف بدون إعادة رسم الباقي
    const cur = s => (s.win ? s.win.msgs : s.msgs);
    const kOf = m => (m.c ? 'c' + m.c : 'm' + m.id);
    function row(s, m, cont) {
        const bad = m.st === 'fail', k = m.k || 'text', x = m.m || {}, B = String(m.b || ''), pid = m.st ? m.c : m.id;
        let h = '';
        if (!m.me && !cont) h += `<div class="msg-h" dir="${UI}"><b>${esc(m.n)}</b>${m.a ? `<span class="atag">${T('المشرف', 'Admin')}</span>` : ''}${s.room === 'all' && m.g ? `<span class="gtag">${esc(groupShort(m.g))}</span>` : ''}</div>`;
        if (x.fw) h += `<div class="fw" dir="${UI}">${ic('fwd', 14)} ${T('محوّلة', 'Forwarded')}</div>`;
        if (m.re) h += m.re.d ? `<div class="qt gone" dir="${UI}">${T('رسالة محذوفة', 'Deleted message')}</div>` : `<button type="button" class="qt pc${hue(m.re.u || m.re.n)}" data-q="${m.re.id}" dir="${UI}"><b>${m.re.me ? T('أنت', 'You') : esc(m.re.n)}</b><span dir="${sdir(m.re)}">${snip(m.re)}</span></button>`;
        const { ls, text } = k === 'text' ? lectures(B) : { ls: [], text: B }, big = k === 'text' && !m.re && text.length < 40 && EMO && EMO.test(text), dir = dirOf(text), long = !s.exp.has(m.id) && (text.length > 900 || text.split('\n').length > 18);
        if (k === 'image') {
            const u = mem.get(pid), w = x.w || 4, hh = x.h || 3, W = Math.round(Math.max(130, Math.min(290, 340 * w / hh))), st = s.ph && s.ph[m.id];
            h += `<button type="button" class="ph${u ? '' : ' wait'}" data-ph ${m.st ? '' : `data-pid="${m.id}"`} style="--w:${W}px;--r:${Math.min(170, Math.round(hh / w * 100))}%" aria-label="${T('صورة', 'Photo')}">${/^data:image\/(jpeg|webp|png);base64,/.test(x.t || '') ? `<img class="th" src="${esc(x.t)}" alt="">` : ''}${u ? `<img class="fu" src="${u}" alt="">` : ''}${m.st && !bad ? '<span class="ph-g"><i class="spin"></i></span>' : u ? '' : `<span class="ph-g">${st === 'load' ? '<i class="spin"></i>' : st ? `${ic('bad', 18)} ${esc(st)}` : `${ic('save', 18)} ${x.n ? Math.max(1, Math.round(x.n / 1024)) + ' KB' : ''}`}</span>`}</button>`;
        } else if (k === 'voice') h += voiceHtml(m, pid);
        else if (k === 'poll') h += pollHtml(m);
        if (text && k !== 'poll') h += `<div class="msg-b${long ? ' long' : ''}" dir="${dir}">${text.split('\n').map(l => line(l, x.at, s.me.name)).join('<br>')}</div>${long ? `<button type="button" class="more" data-more>${T('اقرأ المزيد', 'Read more')}</button>` : ''}`;
        if (ls.length) h += ls.map(lecCard).join('');
        const tm = time(m.t), seen = m.id && m.id <= s.top, fw = tm.length * .55 + (m.me ? 1.75 : 0) + (m.e ? 3 : 0) + (m.p ? 1.4 : 0) + (m.id && isStar(m.id) ? 1.3 : 0) + .7;
        const foot = `<span class="msg-f">${m.id && isStar(m.id) ? ic('star', 11, 2.6) : ''}${m.p ? ic('pin', 12, 2.2) : ''}${m.e ? `<i>${T('معدّلة', 'edited')}</i>` : ''}<span class="msg-t" dir="${UI}">${tm}</span>${m.me && !bad ? `<span class="tick${seen ? ' seen' : ''}" aria-label="${m.st ? T('دا تنرسل', 'Sending') : seen ? T('انشافت', 'Seen') : T('انرسلت', 'Sent')}">${ic(m.st ? 'wait' : seen ? 'ok2' : 'ok', 15, 2.3)}</span>` : ''}</span>`;
        const rx = m.x ? `<div class="rx">${Object.keys(m.x).filter(r => RS[r] && m.x[r] > 0).sort((a, b) => m.x[b] - m.x[a]).map(r => `<button type="button" data-rx="${r}"${m.y === r ? ' class="on"' : ''} aria-label="${RS[r][0]} ${m.x[r]}">${ri(r, 17)}${m.x[r] > 1 ? `<i>${m.x[r]}</i>` : ''}</button>`).join('')}</div>` : '';
        const WHY = { ban: T('المشرف منعك من الكتابة', 'You are blocked from writing'), admins: T('بس المشرف يكتب هنا', 'Only the admin writes here'), mediaoff: T('الصور والصوت مقفولة هنا', 'Photos and voice are off here'), big: T('الملف كبير', 'The file is too big'), slowmode: T('استنى شوية بين الرسائل', 'Wait a little between messages') };
        return `<div class="msg ${m.me ? 'mine' : 'other'}${cont ? ' cont' : ''}${bad ? ' bad' : m.st ? ' pend' : ''}${big ? ' emo' : ''}${k !== 'text' ? ' k-' + k : ''}${text ? '' : ' nt'}${ls.length ? ' lc' : ''}${rx ? ' hasx' : ''}${(x.at || []).includes(s.me.name) && !m.me ? ' tome' : ''}" ${m.st ? `data-c="${esc(m.c)}"` : `data-id="${m.id}"`} data-t="${m.t}">
            ${m.me ? '' : cont ? '<span class="av0"></span>' : avatar(m.n, m.u)}<div class="mw"><div class="mb pc${hue(m.u || m.n)}" style="--fw:${fw.toFixed(1)}em"><div class="mc" dir="${text && k !== 'poll' ? dir : UI}">${h}${foot}</div></div>${rx}
            ${bad ? `<div class="fl">${ic('bad', 15, 2.2)}<span class="msg-err">${WHY[m.why] || T('ما انرسلت', 'Not sent')}</span><button type="button" class="msg-re">${T('إعادة', 'Retry')}</button><button type="button" class="msg-x">${T('حذف', 'Delete')}</button></div>` : ''}</div></div>`;
    }
    function draw(s, end) {
        if (s !== S) return;
        const L = cur(s), out = s.win ? [] : getBox().out.filter(m => m.room === s.room).map(o => ({ ...o, me: 1, n: s.me.name, u: s.me.u || '' })), items = [];
        if (s.load < 0) items.push(['top', '<div class="cv-load"><i class="spin"></i></div>']);
        let prev = null, pd = 0;
        for (const m of L.concat(out)) {
            const d = day0(m.t), k = kOf(m), nd = d !== pd, un = s.div && m.id === s.div;
            if (nd) items.push(['d' + k, `<div class="chat-day"><span>${esc(dayName(m.t))}</span></div>`]);
            if (un) items.push(['new', `<div class="cv-un"><span>${T('رسائل غير مقروءة', 'Unread messages')}</span></div>`]);
            const cont = !nd && !un && !!prev && !prev.me === !m.me && (m.me || (prev.u || prev.n) === (m.u || m.n)) && m.t - prev.t < 5 * 60e3;
            items.push([k, row(s, m, cont)]); prev = m; pd = d;
            if (!m.me) s.names.set(m.u, m.n);
        }
        if (s.load > 0) items.push(['bot', '<div class="cv-load"><i class="spin"></i></div>']);
        if (!L.length && !out.length) items.push(['empty', `<div class="chat-empty">${s.ready ? `${ic('users', 34, 1.5)}<b>${T('بعده ماكو رسائل', 'No messages yet')}</b><p>${s.room === 'all' ? T('هذا القسم يشوفه كل طلاب الدفعة. ابدأ أنت.', 'Everyone in the batch sees this room. Say hello.') : T(`ما يشوفه غير طلاب ${esc(roomName(s.room))}. ابدأ أنت.`, `Only ${esc(roomName(s.room))} sees this room. Say hello.`)}</p>` : s.err ? `<p>${T('تعذر تحميل الرسائل. نحاول مرة ثانية…', 'Could not load the messages. Trying again…')}</p>` : `<i class="spin"></i>`}</div>`]);
        // ننزل للأخير بس إذا طلبها، أو هو عند الأخير ووصلت رسالة. غير هذا نثبّت الرسالة اللي قدّامه حتى ما تتحرك من جوّه إصبعه
        const lk = items[items.length - 1][0], stick = end || (s.end && !s.win && (lk !== s.lastK || fromEnd(s) < 3)); s.lastK = lk;
        const anchor = stick ? null : seenNode(s, true), ay = anchor ? anchor.getBoundingClientRect().top : 0;
        const keepK = new Set(); let at = s.inn.firstChild;
        for (const [k, h] of items) {
            let n = s.nodes.get(k);
            if (!n || n._h !== h) {
                const x = el(h); x._h = h; faceShow(x);
                if (n) {
                    const a = n.querySelector('.fu'), b = x.querySelector('.fu'); if (a && b && a.src === b.src) b.replaceWith(a);   // نفس الصورة: ما تومض
                    if (n === at) at = n.nextSibling; n.remove();
                } else if (!s.first && s.seen0 && !s.load && Date.now() - (+x.dataset.t || 0) < 15e3) x.classList.add('pop');
                s.nodes.set(k, x); n = x;
                if (s.eye) { const p = n.querySelector('.ph.wait[data-pid]'); if (p) s.eye.observe(p); }
            }
            if (n === at) at = at.nextSibling; else s.inn.insertBefore(n, at);
            keepK.add(k);
        }
        for (const [k, n] of s.nodes) if (!keepK.has(k)) { n.remove(); s.nodes.delete(k); }
        if (stick) { s.end = true; s.fresh = 0; toEnd(s); }
        else if (anchor && anchor.isConnected) { const d = anchor.getBoundingClientRect().top - ay; if (Math.abs(d) > 1) s.list.scrollTop += d / zoomOf(s); }
        s.seen0 = true; downDraw(s); seeing(s);
        if (VP.id) voicePaint();
    }
    const fromEnd = s => Math.abs(s.list.scrollTop);   // القائمة مقلوبة: الصفر هو الأخير
    const zoomOf = s => s.list.getBoundingClientRect().height / (s.list.offsetHeight || 1) || 1;   // صفحة الحاسبة ممكن مكبّرة من الإعدادات: القياس بالشاشة غير وحدات التمرير
    function toEnd(s, smooth) { if (smooth && P.motionOn() && fromEnd(s) < 3000) s.list.scrollTo({ top: 0, behavior: 'smooth' }); else s.list.scrollTop = 0; }
    function downDraw(s) { s.down.hidden = s.end && !s.win; const i = s.down.querySelector('i'); i.hidden = !s.fresh; i.textContent = s.fresh > 99 ? '99+' : s.fresh; }
    // أول رسالة ظاهرة (أو آخر وحدة)
    function seenNode(s, first) {
        const l = s.inn.children, b = s.list.getBoundingClientRect(); let lo = 0, hi = l.length - 1, r = -1;
        while (lo <= hi) { const i = (lo + hi) >> 1, x = l[i].getBoundingClientRect(); if (first ? x.bottom > b.top + 4 : x.top < b.bottom - 14) { r = i; if (first) hi = i - 1; else lo = i + 1; } else if (first) lo = i + 1; else hi = i - 1; }
        while (r >= 0 && r < l.length && !l[r].dataset.t) r += first ? 1 : -1;
        return l[r] || null;
    }
    function scrolled(s) {
        s.at = Date.now();
        const y = fromEnd(s), was = s.end; s.end = y < 90;
        if (s.end && s.fresh && !s.win) s.fresh = 0;
        if (was !== s.end || s.win) downDraw(s);
        if (v2()) { const W = s.win || s; if (W.old && s.list.scrollHeight - s.list.clientHeight - y < 900) more(s, -1); else if (s.win && s.win.new && y < 700) more(s, 1); }
        if (!s.tick) s.tick = requestAnimationFrame(() => {   // تاريخ الرسائل الظاهرة، يطلع وقت التمرير بس
            s.tick = 0; if (s !== S) return;
            const n = !s.end && seenNode(s, true);
            if (n) { const t = dayName(+n.dataset.t); if (s.date.textContent !== t) s.date.textContent = t; s.date.classList.add('on'); }
            clearTimeout(s.dateT); s.dateT = setTimeout(() => s.date.classList.remove('on'), 1100);
        });
        clearTimeout(s.seeT); s.seeT = setTimeout(() => seeing(s), 180);
    }
    // أول فتح: إذا أكو غير مقروء ينفتح عند أوله، وإلا عند الأخير
    function mark(s) { const m = s.msgs.find(x => x.id > (s.my0 || 0) && !x.me); s.div = s.my0 != null && m ? m.id : 0; }
    function place(s) {
        const n = s.div && s.nodes.get('new'); if (!n) return toEnd(s);
        toEnd(s); const d = n.getBoundingClientRect().top - s.list.getBoundingClientRect().top;
        if (d < 8) { s.list.scrollTop += (d - 12) / zoomOf(s); s.end = fromEnd(s) < 90; if (!s.end) s.fresh = s.msgs.filter(m => m.id >= s.div && !m.me).length; }
        downDraw(s); seeing(s);
    }
    // وين وصلت بالقراءة: ينحفظ، ويوصل للي كتب (إلا إذا مطفّيها)
    function seeing(s) {
        if (s !== S || document.hidden || s.win || !s.msgs.length || !s.ready) return;
        const n = s.end ? null : seenNode(s), id = s.end ? s.msgs[s.msgs.length - 1].id : n ? +n.dataset.id || 0 : 0;
        if (!id || id <= s.seen) return;
        s.seen = id; s.R.my = Math.max(s.R.my || 0, id); s.R.un = s.msgs.filter(m => m.id > s.R.my && !m.me).length; if (!s.R.un) s.R.at = 0;
        save(); badge(); listDraw();
        // واحد يكفي يخبر الكل إن الرسالة انقرت: كل جهاز ينتظر وقت عشوائي، وإذا غيره سبقه يسكت. وبالزحمة تجي ويا التحديث
        if (v2() && !isYes('chatHide') && !s.sayT && !packed(s.room)) s.sayT = setTimeout(() => {
            s.sayT = 0; if (s !== S) return;
            const l = s.msgs; let i = l.length - 1; while (i >= 0 && (l[i].me || l[i].id > s.seen)) i--;
            if (i >= 0 && l[i].id > s.told1) { s.told1 = l[i].id; say(s.room, 's', { id: l[i].id }); }
        }, 400 + Math.random() * 300 * onIn(s.room));
    }
    // صفحة أقدم (-1) أو أحدث (1) من القاعدة
    async function more(s, dir) {
        const W = s.win || s; if (s.load || !W.msgs.length || Date.now() - (s.moreE || 0) < 4000) return;
        s.load = dir; draw(s);
        try {
            const r = await call('chat_page', args({ p_room: s.room, p_id: dir < 0 ? W.msgs[0].id : W.msgs[W.msgs.length - 1].id, p_dir: dir }), 12000);
            if (s !== S || (s.win || s) !== W) return;
            const got = r.msgs.filter(m => !W.msgs.some(x => x.id === m.id));
            if (dir < 0) { W.msgs = got.concat(W.msgs); W.old = !!r.old; } else { W.msgs = W.msgs.concat(got); W.new = !!r.new; joinWin(s); }
        } catch (e) { s.moreE = Date.now(); } finally { s.load = 0; if (s === S) draw(s); }
    }
    // النافذة القديمة وصلت لآخر الرسائل: ترجع قائمة وحدة
    function joinWin(s) {
        const w = s.win; if (!w || (w.new && !(s.msgs.length && w.msgs.length && w.msgs[w.msgs.length - 1].id >= s.msgs[0].id))) return;
        s.msgs = w.msgs.filter(m => !s.msgs.some(x => x.id === m.id)).concat(s.msgs).sort((a, b) => a.id - b.id); s.old = w.old; s.win = null; s.end = false;
    }
    async function jump(s, id) {
        const show = () => { const n = s.nodes.get(kOf(cur(s).find(m => m.id === id) || {})); if (!n) return false; const a = n.getBoundingClientRect(), b = s.list.getBoundingClientRect(); s.end = false; if (a.top < b.top + 8 || a.bottom > b.bottom - 8) s.list.scrollTop += (a.top - b.top - Math.max(40, (b.height - a.height) / 2.4)) / zoomOf(s); s.end = fromEnd(s) < 90; downDraw(s); n.classList.remove('flash'); void n.offsetWidth; n.classList.add('flash'); setTimeout(() => n.classList.remove('flash'), 1700); return true; };
        if (cur(s).some(m => m.id === id)) return show();
        if (s.win && s.msgs.some(m => m.id === id)) { s.win = null; draw(s); return show(); }
        if (!v2()) return toast(T('الرسالة قديمة، ما محفوظة هنا', 'This message is too old to show')), false;
        try {
            const r = await call('chat_page', args({ p_room: s.room, p_id: id, p_dir: 0 }), 12000);
            if (s !== S) return false;
            if (!r.msgs.some(m => m.id === id)) return toast(T('الرسالة انحذفت', 'This message was deleted')), false;
            s.win = { msgs: r.msgs, old: !!r.old, new: !!r.new }; s.end = false; joinWin(s); draw(s); return show();
        } catch (e) { toast(T('تعذر فتح الرسالة، جرّب مرة ثانية', 'Could not open the message. Try again')); return false; }
    }

    // ===== التحديث =====
    let avg = 0;   // كم ياخذ التحديث بشبكة هذا الطالب (متوسط)
    const hide = () => (isYes('chatHide') ? { p_hide: '1' } : {});
    const cut = s => { s.seq++; if (s.busy) { s.busy = false; if (s.ctl) s.ctl.abort(); } };   // نترك الطلب المعلّق
    // طلب واحد بالوقت: إذا أكو واحد ماشي، نعيد بعده مباشرة
    function sync(s, full) {
        if (s !== S || losing) return;
        if (s.busy) { s.again = Math.max(s.again, full ? 2 : 1); return; }
        clearTimeout(s.timer);
        if (document.hidden) return;   // ترجع أول ما يفتح الشاشة (wake)
        const two = v2(); if (two ? !s.rev : !s.last) full = true;
        const seq = s.seq, t0 = Date.now(), mine = () => s === S && seq === s.seq, seen = s.seen;
        s.busy = true; s.sent = t0; s.ctl = new AbortController();
        // المهلة قصيرة أول مرة حتى طلب واحد علّق ما يوقف المحادثة، وتطول إذا الشبكة فعلاً بطيئة
        const lim = Math.max([4000, 8000, 12000][Math.min(s.err, 2)], Math.min(4 * avg, 20000));
        (two ? call('chat_sync', args({ p_room: s.room, p_rev: full ? 0 : s.rev, ...(seen > (s.told || 0) ? { p_seen: seen } : {}), ...hide() }), lim, s.ctl)
            : call('chat_fetch', args({ p_room: s.room, p_after: full ? 0 : s.last }), lim, s.ctl).then(r => (r || []).map(from1))).then(r => {
            if (!mine()) return;
            const d = Date.now() - t0, was = s.err > 0; avg = avg ? avg * .6 + d * .4 : d; s.cutN = false; s.err = 0; if (full) s.fullAt = t0;
            const ch = !s.ready; s.ready = true;
            if (was) backOn();
            if (two) { if (t0 - s.beat > 43e3 || seen > (s.told || 0)) s.beat = t0; s.told = Math.max(s.told || 0, seen); merge(s, r, ch); } else merge1(s, r, full, t0);
        }, e => {
            if (!mine()) return;
            if (['nokey', 'room', 'nosql'].includes(e.code)) { if (e.code === 'nosql' && two) { getBox().v = 0; home(true).then(() => {}, homeErr); } else lost(e.code); return; }
            s.err++; if (!s.msgs.length) draw(s);
        }).catch(e => { console.error(e); s.err++; }).then(() => {
            if (!mine()) return;
            s.busy = false; headDraw(s);
            const a = s.again; s.again = 0;
            if (a) sync(s, a === 2); else tick(s);
            faceSync();
        });
    }
    // وصل تنبيه والطلب الحالي طوّل فوق المعتاد (علّق): نتركه ونطلب من جديد، مرة وحدة لحد ما ينجح طلب
    function hurry(s) {
        if (!avg || s.cutN) return;
        const at = s.sent, left = Math.max(1500, 3 * avg) - (Date.now() - at);
        if (left <= 0) { s.cutN = true; cut(s); return; }
        clearTimeout(s.cutT);
        s.cutT = setTimeout(() => { if (s !== S || !s.busy || s.sent !== at || s.cutN) return; const f = s.again === 2; s.again = 0; s.cutN = true; cut(s); sync(s, f); }, left + 20);
    }
    // التحديث الجاي: القناة الفورية شغّالة → مرور احتياطي كل كم ثانية. مو شغّالة → كل ثانيتين
    function tick(s) {
        clearTimeout(s.timer);
        if (s !== S || document.hidden) return;
        const now = Date.now(), n = onIn(s.room), big = n > CROWD; let ms;
        if (s.err) ms = now - s.sent > 3500 ? 200 : Math.min(1500 * 2 ** (s.err - 1), 12000) * (1 + Math.random() * .3);   // انتظرنا المهلة كلها: نعيد مباشرة
        else if (liveOk(s.room)) {
            const step = !v2() ? 5000 : live.weak || now - s.miss < 120e3 ? (big ? 8000 : 3000) : big ? 22e3 : 9000;
            // القاعدة تعتبر القسم مفتوح لحد 50 ثانية من آخر تسجيل، والتسجيل يتجدد إذا عمره فوق 40. فنقسّم الوقت حتى يصير مرور
            // بينهن دائماً، وإلا يوصل إشعار للموبايل والقسم مفتوح كدامه. والزيادة العشوائية حتى الأجهزة ما تسأل كلها بنفس اللحظة
            const left = v2() ? Math.max(1000, s.beat + 43.5e3 - now) : step;
            ms = left / Math.ceil(left / step) * (1 + Math.random() * .06);
            if (big && mineWait(s)) ms = Math.min(ms, 4000);
        } else ms = (now - s.at < 90e3 ? 2000 : now - s.at < 600e3 ? 4000 : 8000) * (1 + n / 300);
        s.timer = setTimeout(() => sync(s, !v2() && now - (s.fullAt || 0) > 45e3), ms);
    }
    // رسالتي الأخيرة بعد ما انقرت (بأول دقيقة): بالزحمة ماكو تنبيه قراءة، فصاحبها يسأل أقرب
    function mineWait(s) {
        if (Date.now() - (s.mineAt || 0) > 60e3) return false;
        for (let i = s.msgs.length - 1; i >= 0; i--) if (s.msgs[i].me) return s.msgs[i].id > s.top;
        return false;
    }
    // رسالة وصلت بالتحديث بدون تنبيه: يمكن تنبيهها بالطريق فننتظره شوية. ما وصل → القناة ما ينوثق بيها، ونسأل أسرع دقيقتين
    function noPing(s) {
        if (!s.npT) s.npT = setTimeout(() => {
            s.npT = 0; if (s !== S || s.quiet <= s.pingTop || !liveOk(s.room) || Date.now() - live.okAt < 4500) return;
            s.miss = Date.now(); if (!s.busy) tick(s);
        }, 2500);
    }
    // رسالة جديدة أو متغيّرة تنحط بمكانها. يرجع هل تغيّر شي
    function put(list, m, old) {
        const i = list.findIndex(x => x.id === m.id);
        if (m.d) { if (i >= 0) list.splice(i, 1); list.forEach(x => { if (x.re && x.re.id === m.id && !x.re.d) x.re = { id: m.id, d: 1 }; }); return true; }
        if (i >= 0) { if ((list[i].rv || 0) > (m.rv || 0)) return false; if (list[i].c) m.c = list[i].c; list[i] = m; list.forEach(x => { if (x.re && x.re.id === m.id && !x.re.d) x.re = { ...x.re, b: String(m.b || '').slice(0, 140) }; }); return true; }
        if (old && list.length && m.id < list[0].id) return false;   // أقدم من المحمّل
        let j = list.length; while (j && list[j - 1].id > m.id) j--;
        list.splice(j, 0, m); return true;
    }
    function merge(s, r, first) {
        const B = getBox(), R = s.R, hi = s.msgs.length ? s.msgs[s.msgs.length - 1].id : 0;
        let ch = first;
        if (r.full) {
            const c = new Map(s.msgs.map(m => [m.id, m.c]));
            s.msgs = (r.msgs || []).filter(m => !s.gone.has(m.id)).map(m => { if (!m.c && c.get(m.id)) m.c = c.get(m.id); return m; }); s.old = !!r.old; ch = true;
            if (R.my == null || (r.my != null && r.my > (R.my || 0))) R.my = r.my == null ? null : r.my;
            if (s.first && s.my0 == null) s.my0 = r.my;
        } else for (const m of r.msgs || []) { if (s.gone.has(m.id) && !m.d) continue; if (put(s.msgs, m, s.old)) ch = true; if (s.win) put(s.win.msgs, m, true); }
        let n = 0, ping = false;
        for (const m of r.msgs || []) {
            if (m.d) continue;
            if (m.me && m.c) { const o = B.out.find(x => x.c === m.c); if (o) { o.done = true; B.out = B.out.filter(x => x !== o); if (blobs.has(o.c)) mem.set(m.id, mem.get(o.c)); } }   // وصلت قبل ما يرجع رد الإرسال
            else if (!m.me && m.id > hi && !s.first) { n++; if (m.id > s.pingTop) { s.quiet = m.id; noPing(s); } ping = true; s.typers.delete(m.u); }
        }
        s.rev = r.rev || 0; s.last = Math.max(r.full ? 0 : s.last, ...(r.msgs || []).map(m => m.id)); B.top = Math.max(B.top || 0, s.last);
        if (r.pins) { const k = JSON.stringify(r.pins); if (k !== s.pinK) { s.pinK = k; s.pins = r.pins; pinDraw(s); } }
        if ((r.top || 0) > s.top) { s.top = r.top; ch = true; }
        const k = JSON.stringify([r.set, r.ban]); if (k !== s.setK) { s.setK = k; s.set = r.set || {}; s.ban = r.ban || 0; footDraw(s); sendBtn(s); }
        R.on = r.on || 0; if (!s.end || s.win) s.fresh += n;
        if (s.end && !s.win && s.msgs.length > 420) { s.msgs = s.msgs.slice(-200); s.old = true; ch = true; }
        const f = s.first; s.first = false;
        if (f) { mark(s); draw(s, !s.div && s.end); if (s.div && !s.moved) place(s); } else if (ch) draw(s);
        if (ch) keep(s); headDraw(s); if (ping) ding();
    }
    function keep(s) { const R = s.R; Object.assign(R, { m: s.msgs.slice(-60), old: s.old || s.msgs.length > 60, rev: s.rev, last: s.last, top: s.top, set: s.set, pins: s.pins, s: s.ready ? 1 : 0, sv: Date.now() }); if (s.msgs.length) R.l = sum(s.msgs[s.msgs.length - 1]); else if (s.ready) R.l = null; save(); listDraw(); }

    // ---- القاعدة القديمة (قبل تشغيل chat.sql الجديد): الإرسال هناك ممكن يتكرر، فنتأكد بالمقارنة
    const taken = new Set(), sentL = [];   // أرقام رسائلي اللي عرفنا إنها وصلت، وآخر اللي أرسلتها
    function merge1(s, rows, full, t0) {
        const B = getBox(), had = new Map(s.msgs.map(m => [m.id, m])), lo = rows.length ? rows[0].id : 0, hi = rows.length ? rows[rows.length - 1].id : 0, was = s.msgs.map(m => m.id).join();
        const join = rows.length >= 60 && s.msgs.some(m => m.id >= lo); let n = 0;
        rows = rows.filter(r => !s.gone.has(r.id));
        for (const r of rows) {
            const o = had.get(r.id); if (o) { if (o.c) r.c = o.c; continue; }
            if (r.me && !taken.has(r.id)) {   // رسالتي وصلت قبل ما يرجع رد الإرسال (أو الرد ضاع): نفس العنصر، بدون تكرار
                const m = B.out.find(x => x.room === s.room && x.b === r.b && x.base != null && r.id > x.base);
                if (m) { r.c = m.c; got1(m, r.id); B.out = B.out.filter(x => x !== m); say(s.room, 'm', { id: r.id }); }
                // انقطع الاتصال قبل الرد فالمتصفح أعاد الطلب وحده، وانحفظت مرتين: نحذف الزايدة
                else if (sentL.some(x => { const h = had.get(x.id), y = x.room === s.room && x.b === r.b && r.id > x.base && (rows.find(z => z.id === x.id) || (h && !h.at && h)); return y && Math.abs(r.t - y.t) < (x.dur || 0) + 200; })) dup1(s.room, r.id);
            } else if (!r.me && r.id > s.last && !s.first) { n++; if (r.id > s.pingTop) s.miss = Date.now(); }
        }
        rows = rows.filter(r => !s.gone.has(r.id));
        const ids = new Set(rows.map(r => r.id));
        // التحديث الكامل (آخر 60) هو الصحيح لمداه: اللي مو بيه انحذف. نخلي الأقدم إذا متصل وياه، ورسالتي اللي وصلت بعد ما انطلب
        s.msgs = s.msgs.filter(m => !ids.has(m.id) && (!full || (join && m.id < lo) || (m.id > hi && m.at > t0))).concat(rows).sort((a, b) => a.id - b.id).slice(-300);
        s.last = full ? hi : Math.max(s.last, hi); B.top = Math.max(B.top || 0, hi);
        if (s.R.my == null) s.my0 = s.R.my = s.last;
        const f = s.first; s.first = false; if (!s.end) s.fresh += n;
        if (f) { mark(s); draw(s, !s.div && s.end); if (s.div) place(s); keep(s); } else if (n || rows.length || was !== s.msgs.map(m => m.id).join()) { draw(s); keep(s); }
        if (n) ding();
    }
    function got1(m, id) { m.done = true; m.id = id; taken.add(id); sentL.push(m); if (sentL.length > 30) sentL.shift(); }
    function dup1(room, id) {
        const s = S; taken.add(id);
        if (s) { s.gone.add(id); s.msgs = s.msgs.filter(x => x.id !== id); draw(s); }
        call('chat_delete', args({ p_id: id })).then(() => say(room, 'd', { id }), () => { if (s) s.gone.delete(id); });
    }
    async function send1(o) {
        const B = getBox(), look = after => call('chat_fetch', args({ p_room: o.room, p_after: after }), 9000).then(r => (r || []).map(from1));
        for (let i = 0; S && !S.fullAt && !S.err && !losing && i < 30; i++) await nap(100);   // أول ما تنفتح: نعرف آخر رقم حتى نميّز رسالتي عن قديمة بنفس النص
        if (o.base == null) { if (!B.top && !(S && S.fullAt && S.room === o.room)) (await look(0)).forEach(x => { B.top = Math.max(B.top || 0, x.id); }); o.base = B.top || 0; }
        if (o.tries) { const r = (await look(o.base)).find(x => x.me && x.b === o.b && x.id > o.base && !taken.has(x.id)); if (r && !o.done) { got1(o, r.id); return r; } }   // محاولة سابقة ضاع ردها: نتأكد أول هل وصلت
        if (o.done) return null;
        const t0 = Date.now(), id = await call('chat_send', args({ p_room: o.room, p_body: o.b }), 12000); o.dur = Date.now() - t0;
        if (o.done) { if (id !== o.id) dup1(o.room, id); return null; }
        got1(o, id); const me = meNow();
        return { id, t: o.t, n: me.name, g: me.g, u: `${me.g}:${me.name}`, me: 1, b: o.b, at: Date.now() };
    }

    // ===== الإرسال =====
    // الرسالة تدخل الطابور وتظهر فوراً، وتنرسل بالخلفية بالترتيب حتى لو انتقل لصفحة ثانية
    let pumping = false;
    const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
    function queue(s, o) {
        getBox().out.push({ c: newId(), room: s.room, t: Date.now(), st: 'wait', b: '', ...o });
        s.at = Date.now(); s.div = 0; if (s.win) s.win = null;
        draw(s, true); save(); listDraw(); pump();
    }
    function submit(s) {
        const b = s.ta.value.trim(), max = v2() ? 2000 : 1000;
        if (s.ed) return saveEdit(s, b);
        if (!b) return;
        if (b.length > max) return toast(T(`الرسالة طويلة: الحد ${max} حرف`, `The message is too long: ${max} characters at most`));
        const at = [...s.names.values()].filter((n, i, a) => a.indexOf(n) === i && b.includes('@' + n)).slice(0, 10), re = s.re;
        s.ta.value = ''; delete getBox().dr[s.room]; s.grow(); sendBtn(s); s.sug.hidden = true; if (re) cancelRe(s);
        queue(s, { b, ...(re ? { re } : {}), ...(at.length && v2() ? { m: { at } } : {}) });
        if (isYes('chatSound')) beep(660, .05);
    }
    async function pump() {
        if (pumping) return;
        pumping = true;
        try {
            for (;;) {
                const B = getBox(), o = key() ? B.out.find(x => x.st === 'wait') : null;
                if (!o) break;
                o.st = 'send'; shown(o);
                try {
                    if (!B.v) await home(true);   // نعرف نسخة القاعدة أول
                    if (getBox() !== B) continue;   // سجّل خروج بهالوقت
                    let m;
                    if (B.v === 2) {
                        const x = { p_room: o.room, p_body: o.b, p_cid: o.c }, k = o.k || 'text';
                        if (o.re && o.re.id) x.p_reply = o.re.id;
                        if (o.fw) m = await call('chat_forward', args({ p_id: o.fw, p_room: o.room, p_cid: o.c }), 20000);
                        else {
                            if (k !== 'text') x.p_kind = k;
                            if (o.m) x.p_meta = JSON.stringify(o.m);
                            if (k === 'image' || k === 'voice') { const f = await stash(o.c); if (!f) throw fail('lostfile'); x.p_data = await b64(f); }
                            m = await call('chat_post', args(x), x.p_data ? 45000 : 12000);
                        }
                    } else if (o.k || o.fw) throw fail('old'); else m = await send1(o);
                    if (m && !(o.done && B.v === 2)) landed(o, m);
                } catch (e) {
                    if (o.done && B.v !== 2) continue;
                    if (!B.out.includes(o)) continue;
                    o.why = e.code || 'bad';
                    if (e.code === 'slow') {   // حد القاعدة لعدد الرسائل بالثواني: ننتظر ونكمل بدون ما نزعجه
                        o.slow = (o.slow || 0) + 1; o.st = o.slow > 14 ? 'fail' : 'wait'; if (o.st === 'wait') await nap(2000);
                    } else if (e.code === 'net') {
                        o.tries = (o.tries || 0) + 1; o.st = o.tries > 4 || navigator.onLine === false ? 'fail' : 'wait';
                        if (o.st === 'wait') { shown(o); await nap(Math.min(500 * 2 ** o.tries, 5000)); }
                    } else if (e.code === 'nokey') { o.st = 'wait'; if (S || listOn) lost('nokey'); shown(o); break; }   // يكمل بعد ما يرجع المفتاح
                    else o.st = 'fail';
                    if (['ban', 'admins', 'mediaoff'].includes(e.code) && S) sync(S);
                    shown(o); save();
                }
            }
        } finally { pumping = false; }
    }
    // رجع الاتصال: اللي ما انرسلت بسبب الشبكة ترجع للطابور وحدها
    function backOn() { const l = box ? box.out.filter(m => m.st === 'fail' && m.why === 'net') : []; l.forEach(m => { m.st = 'wait'; m.tries = 1; }); if (l.length) pump(); }
    const shown = o => { if (S) { headDraw(S); if (S.room === o.room) draw(S); } listDraw(); };
    function landed(o, m) {
        const B = getBox(), s = S && S.room === o.room ? S : null; if (!B.out.includes(o)) return;   // سجّل خروج بهالوقت
        B.out = B.out.filter(x => x !== o); m.c = o.c; m.me = 1; B.top = Math.max(B.top || 0, m.id);
        if (blobs.has(o.c)) { mem.set(m.id, mem.get(o.c)); stash(o.c).then(f => { if (f) store(m.id, f); store('out-' + o.c, null); }); }
        if (s) { put(s.msgs, m); s.mineAt = Date.now(); draw(s); keep(s); headDraw(s); if (B.v !== 2) sync(s); else if (packed(s.room) && !s.busy) tick(s); }
        else { const R = roomBox(o.room); if (R.s) put(R.m, m); R.l = sum(m); }
        save(); listDraw(); say(o.room, 'm', { id: m.id });
    }

    // ===== التنبيه الفوري =====
    // قناة Realtime لكل قسم. القناة عامة، فيمر بيها رقم الرسالة بس (ورقم مستعار للي يكتب)، بدون اسم ولا نص.
    // المحتوى دائماً من القاعدة بعد التحقق من المفتاح، يعني العزل بين الكروبات باقي
    let live = null, liveTry = 0, liveT = 0, liveHT = 0, liveOff = false, liveQ = [], postT = 0, postOff = 0;
    const topic = r => 'realtime:cte-chat-' + r, liveOk = r => !!live && live.on.has(r);
    // الزحمة: كل تنبيه ينحسب مرة لكل جهاز فاتح القسم (الخطة المجانية 100 بالثانية و2 مليون بالشهر)، فإذا كل واحد قرا رسالة
    // نبّه الباقين يصير العدد مربّع المتصلين. لحد 12 متصل كلشي فوري، وفوقها يبقى تنبيه الرسالة بس: «يكتب» ينطفي، وعلامة القراءة تجي ويا التحديث
    const CROWD = 12, onIn = r => roomBox(r).on || 0, packed = r => onIn(r) > CROWD, most = () => Math.max(0, ...Object.values(getBox().rooms).map(R => R.on || 0));
    function liveOpen() {
        clearTimeout(liveT); clearTimeout(liveHT);
        if ((!S && !listOn) || liveOff || document.hidden || !window.WebSocket || !CFG.supabaseUrl) return;
        const rooms = roomsOf(meNow());
        if (live) { if (live.rooms.join() === rooms.join()) return; liveDrop(); }
        let ws; try { ws = new WebSocket(`${CFG.supabaseUrl.replace(/^http/, 'ws')}/realtime/v1/websocket?apikey=${encodeURIComponent(CFG.supabaseKey)}&vsn=1.0.0`); } catch (e) { return; }
        const L = live = { ws, rooms, on: new Set(), joins: {}, ref: 0, got: 0, weak: 0, okAt: 0, sent: [], seen: Date.now(), t0: Date.now() };
        L.say = (tp, event, payload, join) => { const ref = String(++L.ref); ws.send(JSON.stringify({ topic: tp, event, payload, ref, join_ref: join || ref })); return ref; };
        // نبضة كل 25 ثانية، وورا كل رسالة أرسلها: ردها يأكد إن القناة حية وإن اللي انرسل قبلها وصل. ما ردت بـ 5 ثواني:
        // اللي ما تأكد وصوله يروح بطلب عادي، ونسأل القاعدة أسرع لحد ما ترد أو تنفتح قناة جديدة
        L.pulse = () => {
            const n = +L.say('phoenix', 'heartbeat', {});
            setTimeout(() => { if (live !== L || L.got >= n) return; L.weak = L.weak || Date.now(); liveQ.push(...L.sent.splice(0)); post(); if (S && !S.busy) sync(S); }, 5000);
        };
        L.late = setTimeout(() => ws.close(), 12000);
        const dead = () => {
            clearTimeout(L.late); clearInterval(L.beat);
            if (live !== L) return;
            live = null; liveTry = Date.now() - L.t0 > 40000 ? 1 : liveTry + 1; again(L);
            if (S) { headDraw(S); if (L.on.size && !S.busy) tick(S); }
            // كل الأجهزة تنقطع سوة إذا الخادم وقف: الرجوع يتوزع حتى ما ترجع كلها بنفس الثانية
            liveT = setTimeout(liveOpen, Math.min(1000 * 2 ** Math.min(liveTry, 6), 60000) * (.7 + Math.random() * .6) + Math.random() * 40 * most());
        };
        ws.onclose = dead; ws.onerror = () => {};
        ws.onopen = () => {
            for (const r of L.rooms) L.joins[r] = L.say(topic(r), 'phx_join', { config: { broadcast: { ack: false, self: false }, presence: { key: '', enabled: false }, postgres_changes: [], private: false } });
            L.beat = setInterval(() => { if (L.weak && Date.now() - L.weak > 12000) { ws.close(); dead(); } else L.pulse(); }, 25000);
        };
        ws.onmessage = e => {
            let m; try { m = JSON.parse(e.data); } catch (x) { return; }
            L.seen = Date.now(); L.weak = 0;
            if (m.topic === 'phoenix') { L.got = m.ref == null ? L.ref : Math.max(L.got, +m.ref || 0); L.sent = L.sent.filter(q => q[4] > L.got); return; }
            const r = L.rooms.find(x => topic(x) === m.topic), p = m.payload || {};
            if (!r || live !== L) return;
            if (m.event === 'phx_reply' && m.ref === L.joins[r]) {
                if (p.status === 'ok') {
                    L.on.add(r); L.okAt = Date.now(); clearTimeout(L.late);
                    liveQ = liveQ.filter(q => { if (q[0] !== r) return true; if (Date.now() - q[3] < 20000) say(q[0], q[1], q[2]); return false; });
                    if (S && S.room === r) { headDraw(S); sync(S); }   // رسالة وصلت بين آخر تحديث وفتح القناة
                } else { const x = JSON.stringify(p); liveOff = /private/i.test(x); if (/too.?many|limit|rate/i.test(x)) liveTry = Math.max(liveTry, 4); ws.close(); dead(); }   // القنوات العامة مقفولة بالمشروع: نبقى على السؤال كل ثانيتين
            } else if (m.event === 'broadcast') heard(r, p.event, p.payload || {});
            else if (m.event === 'phx_error' || m.event === 'phx_close') { ws.close(); dead(); }
        };
    }
    // m رسالة جديدة، d انحذفت، c تغيّرت (تعديل، تفاعل، تصويت، تثبيت)، s أحد وصل بالقراءة لهذا الرقم، t أحد يكتب
    function heard(r, ev, p) {
        const s = S, id = +p.id || 0;
        if (!s || r !== s.room) { if (ev === 'm' || ev === 'd') homeHear(); return; }
        if (ev === 't') { const u = String(p.u || '').slice(0, 20); if (!u || u === s.me.u || isYes('chatHide')) return; s.typers.set(u, Date.now() + 5500); if (s.typers.size > 20) s.typers.clear(); headDraw(s); clearInterval(s.typT); s.typT = setInterval(() => { headDraw(s); if (![...s.typers.values()].some(t => t > Date.now())) { s.typers.clear(); clearInterval(s.typT); } }, 1000); return; }
        if (ev === 's') { const z = s.msgs.length ? s.msgs[s.msgs.length - 1].id : 0; if (id > s.told1 && id <= Math.max(z, s.pingTop)) s.told1 = id; if (id > s.top && id <= z && !isYes('chatHide')) { s.top = id; s.R.top = id; draw(s); } return; }
        if (ev === 'm') { s.pingTop = Math.max(s.pingTop, id); if (!s.quiet) s.miss = 0; if (id <= s.last) return; } else if (ev !== 'd' && (ev !== 'c' || !v2())) return;
        s.at = Date.now();
        if (s.busy) hurry(s);
        const gap = 300 + (packed(r) ? 9 * Math.min(onIn(r), 100) : 0) - (Date.now() - s.pingAt), full = ev === 'd' && !v2();
        if (gap <= 0) { s.pingAt = Date.now(); sync(s, full); return; }
        s.pingF = s.pingF || full;   // تنبيهات كثيرة ورا بعض: تحديث واحد يكفيها
        if (!s.pingT) s.pingT = setTimeout(() => { const f = s.pingF; s.pingT = 0; s.pingF = false; s.pingAt = Date.now(); sync(s, f); }, gap);
    }
    function say(r, ev, p) {
        const L = live, must = ev !== 't' && ev !== 's', q = [r, ev, p, Date.now()];   // «يكتب» و«انقرت» إذا ضاعن عادي، الباقي لازم يوصل
        if (liveOk(r) && L.ws.readyState === 1) { q[4] = +L.say(topic(r), 'broadcast', { type: 'broadcast', event: ev, payload: p }, L.joins[r]); if (must) { L.sent.push(q); L.pulse(); } }
        else if (must) { liveQ.push(q); clearTimeout(postT); postT = setTimeout(post, live ? 2500 : 300); }
    }
    // القناة مو مفتوحة (شبكة تمنعها، أو عدد المتصلين بلغ الحد): التنبيه يروح بطلب عادي، فالباقين ما ينتظرون المرور الاحتياطي
    function post() {
        const l = liveQ.filter(q => Date.now() - q[3] < 20000); liveQ = [];
        if (!l.length || Date.now() < postOff || navigator.onLine === false) return;
        fetch(CFG.supabaseUrl + '/realtime/v1/api/broadcast', { method: 'POST', headers: { apikey: CFG.supabaseKey, 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: l.map(q => ({ topic: 'cte-chat-' + q[0], event: q[1], payload: q[2] })) }) })
            .then(r => { if (!r.ok) postOff = Date.now() + 600e3; }, () => {});
    }
    const again = L => { if (!L.sent.length) return; liveQ.push(...L.sent.splice(0)); clearTimeout(postT); postT = setTimeout(post, 2500); };   // انسدّت القناة قبل ما يتأكد وصولهن
    function liveDrop() {
        const L = live; live = null; clearTimeout(liveT); clearTimeout(liveHT);
        if (!L) return;
        clearTimeout(L.late); clearInterval(L.beat); L.ws.onclose = L.ws.onmessage = L.ws.onopen = null; again(L);
        try { L.ws.close(); } catch (e) { /* */ }
    }
    // طلع من الصفحة أو طفّت الشاشة: القناة تبقى شوية (يمكن يرجع، أو بعدها رسالة دا تنرسل) وبعدين تنسد
    function liveHold(ms) { clearTimeout(liveHT); clearTimeout(liveT); liveHT = setTimeout(() => { if ((!S && !listOn) || document.hidden) liveDrop(); }, ms); }
    let typAt = 0;
    function typing(s) { if (!v2() || isYes('chatHide') || !s.me.u || packed(s.room) || Date.now() - typAt < 4000) return; typAt = Date.now(); say(s.room, 't', { u: s.me.u }); }
    // رجع للتطبيق أو رجع الإنترنت: تحديث فوري بدل انتظار الدور
    let hidAt = 0;
    function wake(net) {
        if (document.hidden) { if (S || listOn) { hidAt = Date.now(); if (S) { clearTimeout(S.timer); left(S); } save(true); liveHold(30000); } return; }
        if (!key()) return;
        if (net === true) { liveTry = 0; avg = 0; backOn(); }   // شبكة ثانية
        if (S || listOn) {
            if (live && (net === true || Date.now() - live.seen > 40000)) liveDrop();   // القناة نامت ويا الموبايل
            liveOpen(); homeSoon(100);
        } else if (Date.now() - homeAt > 45e3) homeSoon(800);
        if (S) { S.at = Date.now(); cut(S); unnote(S.room); headDraw(S); fit(); seeing(S); sync(S, !v2() && (net === true || Date.now() - hidAt > 20000)); }
        if (S || box) pump();
    }
    document.addEventListener('visibilitychange', () => wake());
    window.addEventListener('pageshow', e => { if (e.persisted) wake(); });
    window.addEventListener('pagehide', () => { if (box) save(true); });
    window.addEventListener('online', () => wake(true));
    window.addEventListener('offline', () => { if (S) headDraw(S); });
    // عدّاد غير المقروء وهو بصفحة ثانية (القاعدة الجديدة بس: طلب واحد صغير)
    const peek = () => { if (key() && !document.hidden && !S && !listOn && navigator.onLine !== false && isOn('chatBadge') && getBox().v !== 1) home().then(() => {}, () => {}); };
    setTimeout(() => { if (key()) badge(); peek(); }, 3500); setInterval(peek, 90e3);
    window.matchMedia && matchMedia('(min-width: 1024px)').addEventListener && matchMedia('(min-width: 1024px)').addEventListener('change', () => { if (listOn && key()) { const r = S && S.room; closeRoom(); route(r || 'list'); } });

    // ===== أصوات خفيفة (مطفية إلا إذا فعّلها) =====
    let AC = null;
    function beep(f, d, f2) {
        try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime; o.type = 'sine'; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.setValueAtTime(f2, t + d); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.09, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + (f2 ? 2 : 1) * d + .09); o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + (f2 ? 2 : 1) * d + .12); } catch (e) { /* */ }
    }
    const ding = () => { if (isYes('chatSound') && S && !getBox().mute[S.room]) beep(880, .07, 1175); };

    // ===== الضغط والسحب على الرسائل =====
    // الإصبع بعدها على الشاشة لمن تنفتح القائمة: رفعها ما ينحسب ضغطة على اللي طلع تحتها
    let held = 0;
    for (const t of ['pointerup', 'pointercancel']) window.addEventListener(t, () => { if (held) held = Date.now() + 350; }, true);
    window.addEventListener('pointerdown', () => { held = 0; }, true);
    window.addEventListener('click', e => { if (held) { const h = held; held = 0; if (Date.now() < h) { e.preventDefault(); e.stopImmediatePropagation(); } } }, true);
    const msgOf = (s, n) => (n.dataset.c ? getBox().out.find(x => x.c === n.dataset.c) : cur(s).find(x => x.id === +n.dataset.id));
    function gestures(s, on) {
        const L = s.list; let d = null, tap = null;
        const end = ok => {
            if (!d) return; clearTimeout(d.t);
            if (d.lock) { const n = d.n, m = msgOf(s, n), go = ok && Math.abs(d.x1 - d.x0) > 52; n.classList.remove('sw'); n.style.removeProperty('--sx'); s.noTap = Date.now() + 80; if (go && m) replyTo(s, m); }
            d = null;
        };
        on(L, 'pointerdown', e => {
            if (e.pointerType === 'mouse' || !e.isPrimary) { end(); return; }
            const n = e.target.closest('.msg'); if (!n) return;
            d = { n, x0: e.clientX, x1: e.clientX, y0: e.clientY, id: e.pointerId, free: !e.target.closest('.vo-w, input') };
            d.t = setTimeout(() => { if (d && !d.lock) { const x = d.n; d = null; held = Date.now() + 5000; buzz(12); menu(s, x); } }, 430);
        });
        on(L, 'pointermove', e => {
            if (!d || e.pointerId !== d.id) return;
            const dx = e.clientX - d.x0, dy = e.clientY - d.y0; d.x1 = e.clientX;
            if (!d.lock) {
                if (Math.hypot(dx, dy) < 9) return;
                clearTimeout(d.t);
                if (d.free && isOn('chatSwipe') && canReply(s, msgOf(s, d.n)) && Math.abs(dx) > Math.abs(dy) * 1.5) { d.lock = true; d.n.classList.add('sw'); try { L.setPointerCapture(e.pointerId); } catch (x) { /* */ } } else { d = null; return; }
            }
            const far = Math.abs(dx) > 52, k = Math.sign(dx) * Math.min(76, Math.abs(dx) * (far ? .5 : .75) + (far ? 13 : 0));
            d.n.style.setProperty('--sx', k.toFixed(1) + 'px'); d.n.dataset.sw = dx > 0 ? 'r' : 'l';
            if (far !== !!d.far) { d.far = far; d.n.classList.toggle('arm', far); if (far) buzz(8); }
        });
        on(L, 'pointerup', () => end(true)); on(L, 'pointercancel', () => end(false));
        on(L, 'contextmenu', e => { const n = e.target.closest('.msg'); if (!n || (!touch() && window.getSelection().toString())) return; e.preventDefault(); if (!touch()) menu(s, n, e); });
        // ضغطتين ورا بعض: إعجاب
        on(s.inn, 'click', e => {
            const n = e.target.closest('.msg'), now = Date.now(); if (!n || !touch() || !isOn('chatTap') || e.target.closest('button, a') || now < (s.noTap || 0)) { tap = null; return; }
            if (tap && tap.n === n && now - tap.t < 320) { tap = null; const m = msgOf(s, n); if (m && m.id && v2()) { buzz(8); react(s, m, m.y === 'like' ? '' : 'like'); } } else tap = { n, t: now };
        });
        // الحاسبة: أزرار سريعة جنب الرسالة
        if (!touch()) {
            const h = s.hov = el(`<div class="hov" hidden><button type="button" data-hv="react" aria-label="${T('تفاعل', 'React')}">${ri('like', 18)}</button><button type="button" data-hv="reply" aria-label="${T('رد', 'Reply')}">${ic('reply', 18)}</button><button type="button" data-hv="more" aria-label="${T('خيارات', 'More')}">${ic('more', 18)}</button></div>`);
            on(L, 'mouseover', e => { const n = e.target.closest('.msg'); if (!n || h.parentNode === n.querySelector('.mw') || !msgOf(s, n) || n.dataset.c) return; h.querySelector('[data-hv="react"]').hidden = h.querySelector('[data-hv="reply"]').hidden = !v2(); n.querySelector('.mw').appendChild(h); h.hidden = false; });
            on(L, 'mouseleave', () => { h.hidden = true; h.remove(); });
            h.onclick = e => { const b = e.target.closest('[data-hv]'), n = h.closest('.msg'), m = n && msgOf(s, n); e.stopPropagation(); if (!b || !m) return; if (b.dataset.hv === 'reply') replyTo(s, m); else menu(s, n, e, b.dataset.hv === 'react'); };
        }
    }
    function msgClick(s, e) {
        const n = e.target.closest('.msg'), t = q => e.target.closest(q); if (!n) return;
        if (Date.now() < (s.noTap || 0)) { e.preventDefault(); return; }   // رفع الإصبع بعد السحب
        const m = msgOf(s, n), B = getBox(); if (!m) return;
        if (t('.msg-re')) { if (m.why === 'old' && v2()) m.t = Date.now(); m.st = 'wait'; m.slow = 0; m.tries = m.tries ? 1 : 0; m.why = ''; draw(s, true); save(); pump(); }
        else if (t('.msg-x')) { B.out = B.out.filter(x => x !== m); draw(s); save(); listDraw(); }
        else if (t('.av') && !m.me) whoSheet(s, m);
        else if (t('[data-q]')) jump(s, +t('[data-q]').dataset.q);
        else if (t('[data-more]')) { s.exp.add(m.id); draw(s); }
        else if (t('[data-rx]')) react(s, m, m.y === t('[data-rx]').dataset.rx ? '' : t('[data-rx]').dataset.rx);
        else if (t('[data-po]')) vote(s, m, +t('[data-po]').dataset.po);
        else if (t('[data-votes]')) infoSheet(s, m);
        else if (t('[data-ph]')) { const id = m.st ? m.c : m.id; if (mem.has(id)) viewer(mem.get(id), m); else loadPhoto(s, m.id, true); }
        else if (t('[data-vp]')) voicePlay(m.st ? m.c : m.id, m);
        else if (t('[data-vx]')) { VP.rate = VP.rate >= 2 ? 1 : VP.rate + .5; if (VP.el) VP.el.playbackRate = VP.rate; voicePaint(); }
        else if (t('[data-vw]')) {
            const el = t('[data-vw]'), w = el.getBoundingClientRect(), z = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--z')) || 1, k = Math.abs(w.width - el.offsetWidth) < 1 ? z : 1;   // الآيفون القديم يرجّع المقاسات قبل التكبير
            const f = Math.min(1, Math.max(0, (e.clientX / k - w.left) / w.width)); voiceSeek(m, en ? f : 1 - f);
        }
        else { const a = t('a[href^="#/"]'); if (a) { e.preventDefault(); nav(a.getAttribute('href')); } }
    }

    // ===== خيارات الرسالة =====
    const canReply = (s, m) => !!m && !!m.id && !m.st && v2() && !(s.set.post === 'admin' && !s.me.is_admin);
    const canEdit = m => !!m.me && !!m.id && !m.st && (!m.k || m.k === 'image') && Date.now() - m.t < 58 * 60e3;
    function menu(s, n, ev, only) {
        const m = msgOf(s, n); if (!m || m.st === 'send') return;
        const adm = s.me.is_admin, two = v2(), real = !!m.id && !m.st, it = [];
        if (real) {
            if (canReply(s, m)) it.push(['reply', 'reply', T('رد', 'Reply')]);
            if (m.b) it.push(['copy', 'copy', T('نسخ', 'Copy')], ['text', 'text', T('تحديد جزء من النص', 'Select text')]);
            if (m.k !== 'poll' && s.rooms.length > 1 && (two || !m.k)) it.push(['fwd', 'fwd', T('توجيه لقسم ثاني', 'Forward')]);
            it.push(['star', 'star', isStar(m.id) ? T('إزالة من المميزة', 'Unstar') : T('تمييز', 'Star')]);
            if (two && canEdit(m)) it.push(['edit', 'edit', T('تعديل', 'Edit')]);
            if (two && adm) it.push(['pin', 'pin', m.p ? T('إلغاء التثبيت', 'Unpin') : T('تثبيت فوق القسم', 'Pin to top')]);
            if (two && (m.me || adm || m.x || (m.k === 'poll' && !(m.m || {}).s))) it.push(['info', 'info', T('التفاصيل', 'Info')]);
            if (two && !m.me && !m.a) it.push(['report', 'flag', T('إبلاغ المشرف', 'Report')]);
            if (two && adm && !m.me && !m.a) it.push(['ban', 'ban', T('منع من الكتابة', 'Block from writing'), 1]);
            if (m.me || adm) it.push(['del', 'trash', T('حذف', 'Delete'), 1]);
        } else it.push(['copy', 'copy', T('نسخ', 'Copy')], ['x', 'trash', T('حذف', 'Delete'), 1]);
        const mine = !!m.me, bub = n.querySelector('.mb').cloneNode(true);
        if (document.activeElement === s.ta && touch()) s.ta.blur();
        const c = el(`<div class="cm no-i18n${mine ? ' mine' : ''}${ev ? ' at' : ''}" role="dialog" aria-modal="true" aria-label="${T('خيارات الرسالة', 'Message options')}"><div class="cm-i">
            ${real && two ? `<div class="cm-r">${Object.keys(RS).map((r, i) => `<button type="button" data-r="${r}" class="${m.y === r ? 'on' : ''}" style="--i:${i}" aria-label="${RS[r][0]}" title="${RS[r][0]}">${ri(r, 32)}</button>`).join('')}</div>` : ''}
            <div class="cm-m"></div>${only ? '' : `<div class="cm-l" role="menu">${it.map(([a, i, t, r]) => `<button type="button" role="menuitem" data-m="${a}"${r ? ' class="red"' : ''}><span>${t}</span>${ic(i, 20)}</button>`).join('')}</div>`}</div></div>`);
        const wrap = el(`<div class="msg ${mine ? 'mine' : 'other'}"></div>`); wrap.appendChild(bub); if (!ev) c.querySelector('.cm-m').appendChild(wrap); else c.querySelector('.cm-m').remove();
        const ov = { close() { c.classList.add('closing'); n.classList.remove('sel'); setTimeout(() => { c.remove(); fit(); }, P.motionOn() ? 160 : 0); } }, shut = () => ovClose(ov);
        c.onclick = e => {
            const r = e.target.closest('[data-r]'), b = e.target.closest('[data-m]');
            if (!r && !b) { if (!e.target.closest('.cm-l, .cm-r')) shut(); return; }
            shut();
            if (r) return react(s, m, m.y === r.dataset.r ? '' : r.dataset.r);
            const a = b.dataset.m;
            if (a === 'reply') replyTo(s, m); else if (a === 'copy') copy(m.b); else if (a === 'text') sheet(`${sHead(T('حدّد النص', 'Select text'))}<div class="cs-t" dir="${dirOf(m.b)}">${esc(m.b)}</div><div class="btns cs-b"><button type="button" class="btn" data-x>${T('تم', 'Done')}</button></div>`);
            else if (a === 'fwd') fwdSheet(s, m); else if (a === 'star') star(s, m); else if (a === 'edit') editMsg(s, m); else if (a === 'pin') pinMsg(s, m.id, !m.p); else if (a === 'info') infoSheet(s, m);
            else if (a === 'report') reportSheet(m); else if (a === 'ban') banSheet(s, m); else if (a === 'del') delMsg(s, m);
            else if (a === 'x') { const B = getBox(); B.out = B.out.filter(x => x !== m); draw(s); save(); listDraw(); }
        };
        document.body.appendChild(c); n.classList.add('sel'); ovOpen(ov); fit();
        if (ev) { const b = c.querySelector('.cm-i'), w = b.offsetWidth, h = b.offsetHeight; b.style.left = Math.max(8, Math.min(innerWidth - w - 8, ev.clientX - (en ? 0 : w))) + 'px'; b.style.top = Math.max(8, Math.min(innerHeight - h - 8, ev.clientY + 6)) + 'px'; }
        const f = c.querySelector('button'); if (f && !touch()) f.focus({ preventScroll: true });
    }
    async function copy(t) {
        try { await navigator.clipboard.writeText(t); }
        catch (e) { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;top:0;opacity:0;font-size:16px'; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); } catch (x) { /* */ } a.remove(); }
        toast(T('انسخت', 'Copied'));
    }
    const quote = m => ({ id: m.id, n: m.n, g: m.g, u: m.u, me: m.me, k: m.k, b: String(m.b || '').slice(0, 140), w: (m.m || {}).d });
    function replyTo(s, m) {
        if (!canReply(s, m) || (s.ban || 0) > Date.now()) return;
        if (s.ed) cancelRe(s);
        s.re = quote(m); reDraw(s); s.ta.focus({ preventScroll: true });
    }
    function editMsg(s, m) { s.re = null; s.ed = m; s.ta.value = m.b || ''; s.grow(); reDraw(s); sendBtn(s); s.ta.focus({ preventScroll: true }); s.ta.setSelectionRange(s.ta.value.length, s.ta.value.length); }
    function cancelRe(s) { const e = s.ed; s.re = s.ed = null; if (e) { s.ta.value = getBox().dr[s.room] || ''; s.grow(); } reDraw(s); sendBtn(s); }
    function reDraw(s) {
        const q = s.re || s.ed; s.reB.hidden = !q; if (!q) return;
        s.reB.className = `cv-re pc${hue(q.u || q.n)}`;
        s.reB.innerHTML = `${ic(s.ed ? 'edit' : 'reply', 20)}<span class="cv-rt"><b>${s.ed ? T('تعديل الرسالة', 'Edit message') : q.me ? T('رد على نفسك', 'Reply to yourself') : `${T('رد على', 'Reply to')} ${esc(q.n)}`}</b><span dir="${sdir(q)}">${snip(q)}</span></span><button type="button" class="cv-b" aria-label="${T('إلغاء', 'Cancel')}">${ic('x', 20)}</button>`;
        s.reB.querySelector('button').onclick = () => cancelRe(s);
    }
    // تغيير على رسالة: يبين فوراً، وإذا القاعدة رفضته يرجع مثل ما كان
    async function change(s, m, next, fn, a, bad) {
        const list = cur(s), old = { ...m }, i = list.indexOf(m); if (i < 0) return false;
        const now = list[i] = { ...m, ...next }; draw(s);
        try { const r = await call(fn, args({ p_id: m.id, ...a }), 12000); if (r && r.id) { [s.msgs, s.win && s.win.msgs].forEach(l => { if (l) put(l, { ...r }, true); }); if (s === S) { draw(s); keep(s); } } say(s.room, 'c', { id: m.id }); return true; }
        catch (e) {
            [s.msgs, s.win && s.win.msgs].forEach(l => { const j = l ? l.findIndex(x => x.id === m.id) : -1; if (j >= 0 && l[j] === now) l[j] = old; });
            if (s === S) draw(s);
            toast(e.code === 'gone' ? T('الرسالة انحذفت', 'This message was deleted') : e.code === 'late' ? T('ما تكدر تعدّل بعد ساعة من الإرسال', 'You cannot edit after an hour') : e.code === 'ban' ? T('المشرف منعك من الكتابة', 'You are blocked from writing') : e.code === 'slow' ? T('شوية شوية، جرّب بعد دقيقة', 'Too fast, try again in a minute') : bad); return false;
        }
    }
    function react(s, m, r) {
        if (!v2() || !m.id || m.st) return;
        const x = { ...(m.x || {}) }; if (m.y) { x[m.y] = (x[m.y] || 1) - 1; if (x[m.y] <= 0) delete x[m.y]; } if (r) x[r] = (x[r] || 0) + 1;
        change(s, m, { x: Object.keys(x).length ? x : undefined, y: r || undefined }, 'chat_react', { p_r: r }, T('ما انحفظ التفاعل', 'The reaction was not saved'));
    }
    function vote(s, m, i) {
        if (!m.id || m.st) return;
        const v = m.v || { c: {}, y: [], n: 0 }, had = v.y.includes(i), y = (m.m || {}).m ? (had ? v.y.filter(z => z !== i) : v.y.concat(i)) : had ? [] : [i], c = { ...v.c };
        v.y.forEach(z => { c[z] = Math.max(0, (c[z] || 1) - 1); }); y.forEach(z => { c[z] = (c[z] || 0) + 1; });
        change(s, m, { v: { c, y: y.sort((a, b) => a - b), n: v.n + (y.length ? 1 : 0) - (v.y.length ? 1 : 0) } }, 'chat_vote', { p_o: y.join(',') }, T('ما انحفظ صوتك', 'Your vote was not saved'));
    }
    async function saveEdit(s, b) {
        const m = cur(s).find(x => x.id === s.ed.id); if (!b && m && !m.k) return;
        cancelRe(s); if (!m || m.b === b) return;
        change(s, m, { b, e: 1 }, 'chat_edit', { p_body: b }, T('ما انحفظ التعديل', 'The edit was not saved'));
    }
    async function pinMsg(s, id, on) {
        try { await call('chat_pin', args({ p_id: id, p_on: on ? '1' : '0' }), 12000); s.pinAt = 0; say(s.room, 'c', { id }); sync(s); toast(on ? T('انثبتت', 'Pinned') : T('انشال التثبيت', 'Unpinned')); } catch (e) { toast(T('ما ضبطت، جرّب مرة ثانية', 'It did not work. Try again')); }
    }
    function star(s, m) {
        let l = stars(); const had = l.some(x => x.id === m.id);
        l = had ? l.filter(x => x.id !== m.id) : [{ ...sum(m), b: String(m.b || '').slice(0, 400), r: s.room, g: m.g }].concat(l).slice(0, 200);
        A.lsPut(STARS, l); starSet = null; draw(s); listDraw(); toast(had ? T('انشالت من المميزة', 'Removed from starred') : T('انضافت للمميزة', 'Added to starred'));
    }
    function delMsg(s, m) {
        ask(T('حذف الرسالة؟', 'Delete this message?'), m.me ? T('تنحذف من عند الكل.', 'It is deleted for everyone.') : T(`رسالة ${esc(m.n)} تنحذف من عند الكل.`, `The message by ${esc(m.n)} is deleted for everyone.`), T('حذف', 'Delete'), async () => {
            s.gone.add(m.id); const had = [s.msgs, s.win && s.win.msgs].map(l => l && l.some(x => x.id === m.id)); if (s.div === m.id) s.div = 0;
            [s.msgs, s.win && s.win.msgs].forEach(l => { if (l) put(l, { id: m.id, d: 1 }); }); draw(s); keep(s);
            try { await call('chat_delete', args({ p_id: m.id }), 12000); say(s.room, 'd', { id: m.id }); if (m.p) sync(s); }
            catch (e) { s.gone.delete(m.id); toast(T('ما انحذفت. جرّب مرة ثانية', 'Not deleted. Try again')); if (had[0]) put(s.msgs, m); if (had[1] && s.win) put(s.win.msgs, m); if (s === S) { draw(s); keep(s); } }
        });
    }
    const person = (z, r) => `<div class="pr">${avatar(z.n, z.u || `${z.g}:${z.n}`)}<span><b>${esc(z.n)}</b>${z.g ? `<i class="gtag">${esc(groupShort(z.g))}</i>` : ''}</span>${r || ''}</div>`;
    async function infoSheet(s, m) {
        const sh = sheet(`${sHead(T('تفاصيل الرسالة', 'Message info'))}<p class="faint cs-sub">${esc(dayName(m.t))} · ${time(m.t)}</p><div class="cs-l"><i class="spin"></i></div>`, { cls: 'tall' }), box = sh.q('.cs-l');
        try {
            const r = await call('chat_info', args({ p_id: m.id }), 12000), o = (m.m || {}).o || [], sec = (i, t, n, h) => `<h4>${i} ${t} <i>${n}</i></h4>${h}`; let h = '';
            if (r.v) h += o.map((x, i) => { const v = r.v.filter(z => z.o === i); return v.length ? sec(ic('poll', 17), `<span dir="auto">${esc(x)}</span>`, v.length, v.map(z => person(z)).join('')) : ''; }).join('');
            if (r.x) h += sec(ri('like', 18), T('التفاعلات', 'Reactions'), r.x.length, r.x.map(z => person(z, `<span class="pr-r">${RS[z.r] ? ri(z.r, 20) : ''}</span>`)).join(''));
            if (r.seen) h += sec(ic('ok2', 18, 2.2), T('شافوها', 'Seen by'), r.seen.length, r.seen.length ? r.seen.map(z => person(z)).join('') : `<p class="faint">${T('بعد ما شافها أحد، أو مطفّين علامة القراءة.', 'Nobody has seen it yet, or their read receipts are off.')}</p>`);
            box.innerHTML = h || `<p class="faint">${T('ماكو تفاصيل بعد.', 'Nothing to show yet.')}</p>`; faceShow(box);
        } catch (e) { box.innerHTML = `<p class="faint">${e.code === 'gone' ? T('الرسالة انحذفت.', 'This message was deleted.') : T('تعذر التحميل، جرّب مرة ثانية.', 'Could not load. Try again.')}</p>`; }
    }
    function fwdSheet(s, m) {
        const sh = sheet(`${sHead(T('توجيه إلى', 'Forward to'))}<div class="cs-l">${s.rooms.filter(r => r !== s.room).map(r => `<button type="button" class="pr" data-to="${esc(r)}">${roomAv(r)}<span><b>${esc(roomName(r))}</b></span>${ic('fwd', 20)}</button>`).join('')}</div>`);
        sh.bg.addEventListener('click', e => {
            const b = e.target.closest('[data-to]'); if (!b) return; sh.close();
            getBox().out.push({ c: newId(), room: b.dataset.to, t: Date.now(), st: 'wait', b: m.b || '', ...(v2() ? { fw: m.id, ...(m.k ? { k: m.k, m: m.m } : {}) } : {}) });
            save(); listDraw(); pump(); toast(T(`انرسلت إلى ${roomName(b.dataset.to)}`, `Sent to ${roomName(b.dataset.to)}`));
        });
    }
    function reportSheet(m) {
        const why = [T('إزعاج أو تكرار', 'Spam'), T('كلام مسيء', 'Offensive'), T('معلومات غلط', 'Wrong information'), T('شي ثاني', 'Something else')];
        const sh = sheet(`${sHead(T('إبلاغ المشرف', 'Report to the admin'), T('المشرف يشوف الرسالة واسمك وسبب البلاغ. صاحب الرسالة ما يعرف.', 'The admin sees the message, your name and the reason. The writer is not told.'))}<div class="cs-l">${why.map(w => `<button type="button" class="pr" data-w="${esc(w)}">${ic('flag', 20)}<span><b>${w}</b></span></button>`).join('')}</div>`);
        sh.bg.addEventListener('click', async e => { const b = e.target.closest('[data-w]'); if (!b) return; sh.close(); try { await call('chat_report', args({ p_id: m.id, p_why: b.dataset.w }), 12000); toast(T('وصل البلاغ للمشرف', 'The admin got your report')); } catch (x) { toast(T('ما انرسل البلاغ، جرّب مرة ثانية', 'Not sent. Try again')); } });
    }
    function banSheet(s, m) {
        const sh = sheet(`${sHead(T(`منع ${esc(m.n)} من الكتابة`, `Block ${esc(m.n)} from writing`), T('يبقى يقرا، بس ما يكدر يكتب ولا يعدّل بكل الأقسام.', 'They can still read, but cannot write or edit in any room.'))}
            ${swi('wipe', false, T('احذف رسائله بآخر 24 ساعة', 'Delete their messages of the last 24 hours'))}<div class="btns cs-b">${[[1, T('ساعة', '1 hour')], [24, T('يوم', '1 day')], [168, T('أسبوع', '1 week')]].map(([h, t]) => `<button type="button" class="btn danger" data-h="${h}">${t}</button>`).join('')}</div>`);
        sh.bg.addEventListener('click', async e => {
            const w = e.target.closest('[data-sw]'), b = e.target.closest('[data-h]'); if (w) flip(w, !w.classList.contains('on')); if (!b) return;
            const wipe = sh.q('[data-sw]').classList.contains('on'); sh.close();
            try { await call('chat_ban', args({ p_id: m.id, p_hours: b.dataset.h, ...(wipe ? { p_wipe: '1' } : {}) }), 12000); toast(T('انمنع من الكتابة', 'Blocked from writing')); if (wipe) say(s.room, 'd', { id: m.id }); sync(s); } catch (x) { toast(T('ما ضبطت، جرّب مرة ثانية', 'It did not work. Try again')); }
        });
    }
    function starSheet() {
        const l = stars();
        const sh = sheet(`${sHead(T('الرسائل المميزة', 'Starred messages'), T('محفوظة على هذا الجهاز بس.', 'Saved on this device only.'))}<div class="cs-l">${l.length ? l.map(m => `<a class="pr st" href="#/chat/${esc(m.r)}/${m.id}">${avatar(m.n, m.u)}<span><b>${m.me ? T('أنت', 'You') : esc(m.n)}</b><small>${esc(roomName(m.r))} · ${listTime(m.t)}</small><span class="st-b">${snip(m)}</span></span><button type="button" class="cv-b" data-un="${m.id}" aria-label="${T('إزالة', 'Remove')}">${ic('x', 18)}</button></a>`).join('') : `<p class="faint">${T('اضغط مطوّل على أي رسالة واختار «تمييز» حتى تلكاها هنا.', 'Press and hold a message and choose “Star” to find it here.')}</p>`}</div>`, { cls: 'tall' });
        sh.bg.addEventListener('click', e => { const u = e.target.closest('[data-un]'); if (!u) return; e.preventDefault(); e.stopPropagation(); A.lsPut(STARS, stars().filter(x => x.id !== +u.dataset.un)); starSet = null; u.closest('.pr').remove(); listDraw(); if (S) draw(S); }, true);
    }
    async function adminSheet() {
        const sh = sheet(`${sHead(T('البلاغات والممنوعين', 'Reports and bans'))}<div class="cs-l"><i class="spin"></i></div>`, { cls: 'tall' }), box = sh.q('.cs-l');
        const paint = r => {
            getBox().rep = r.reps.length; listDraw();
            box.innerHTML = `<h4>${ic('flag', 17)} ${T('البلاغات', 'Reports')} <i>${r.reps.length}</i></h4>${r.reps.map(x => `<div class="pr rp"><span><b>${esc(x.n)}</b><small>${esc(roomName(x.r))} · ${listTime(x.t)}</small><span class="st-b">${snip(x)}</span><small>${x.by.map(z => `${esc(z.n)}: ${esc(z.w || '')}`).join(' · ')}</small></span><span class="btns"><a class="btn sm ghost" href="#/chat/${esc(x.r)}/${x.id}">${T('افتحها', 'Open')}</a><button type="button" class="btn sm ghost" data-done="${x.id}">${T('تم', 'Done')}</button></span></div>`).join('') || `<p class="faint">${T('ماكو بلاغات.', 'No reports.')}</p>`}
                <h4>${ic('ban', 17)} ${T('ممنوعين من الكتابة', 'Blocked from writing')} <i>${r.bans.length}</i></h4>${r.bans.map(x => person(x, `<small>${T('لحد', 'until')} ${listTime(x.t)}</small><button type="button" class="btn sm ghost" data-un="${esc(x.u)}">${T('رفع المنع', 'Unblock')}</button>`)).join('') || `<p class="faint">${T('ماكو أحد ممنوع.', 'Nobody is blocked.')}</p>`}`; faceShow(box);
        };
        const go = async a => { try { paint(await call('chat_admin', args(a), 12000)); } catch (e) { box.innerHTML = `<p class="faint">${T('تعذر التحميل، جرّب مرة ثانية.', 'Could not load. Try again.')}</p>`; } };
        sh.bg.addEventListener('click', e => { const d = e.target.closest('[data-done]'), u = e.target.closest('[data-un]'); if (d) go({ p_done: d.dataset.done }); else if (u) go({ p_unban: u.dataset.un }); });
        go({});
    }

    // ===== معلومات القسم وخياراته =====
    const WALLS = [['circuit', T('دوائر', 'Circuits')], ['dots', T('نقاط', 'Dots')], ['grid', T('مربعات', 'Grid')], ['plain', T('سادة', 'Plain')]], SIZES = [['s', T('صغير', 'S')], ['m', T('عادي', 'M')], ['l', T('كبير', 'L')], ['xl', T('أكبر', 'XL')]];
    function roomSheet(s) {
        const B = getBox(), R = s.R, adm = s.me.is_admin && v2(), set = s.set, all = s.room === 'all';
        const sh = sheet(`<div class="ri">${roomAv(s.room)}<h3>${esc(roomName(s.room))}</h3><p class="faint">${[R.mem && cnt(R.mem, 'عضو واحد', 'عضوين', 'أعضاء', 'عضو', 'member', 'members'), R.on && cnt(R.on, 'واحد متصل', 'اثنين متصلين', 'متصلين', 'متصل', 'online', 'online')].filter(Boolean).join(' · ') || (all ? T('كل طلاب الدفعة', 'The whole batch') : T('طلاب الكروب', 'The group'))}</p>
                <p class="ri-a" dir="auto">${set.about ? line(set.about) : all ? T('يشوفه كل طلاب الدفعة.', 'Everyone in the batch can see it.') : T('ما يشوفه غير طلاب الكروب والمشرف. القاعدة نفسها تمنع الباقين.', 'Only the group and the admin can see it. The database itself blocks everyone else.')}</p></div>
            <div class="ri-q"><button type="button" data-q="find">${ic('find', 22)}<span>${T('بحث', 'Search')}</span></button><button type="button" data-q="star">${ic('star', 22)}<span>${T('المميزة', 'Starred')}</span></button><button type="button" data-q="mute" class="${B.mute[s.room] ? 'on' : ''}">${ic(B.mute[s.room] ? 'mute' : 'bell', 22)}<span>${B.mute[s.room] ? T('مكتوم', 'Muted') : T('كتم', 'Mute')}</span></button><button type="button" data-q="set">${ic('gear', 22)}<span>${T('الإعدادات', 'Settings')}</span></button></div>
            <div class="settings cs-s"><div class="set-row"><div><b>${T('حجم الكتابة', 'Text size')}</b></div>${seg('chatText', P.get('chatText'), SIZES)}</div><div class="set-row"><div><b>${T('خلفية المحادثة', 'Wallpaper')}</b></div>${seg('chatWall', P.get('chatWall'), WALLS)}</div></div>
            ${adm ? `<h4 class="ri-h">${ic('gear', 17)} ${T('تحكم المشرف', 'Admin controls')}</h4><div class="settings cs-s"><div class="set-row"><div><b>${T('منو يكتب', 'Who can write')}</b></div>${seg('post', set.post || 'all', [['all', T('الكل', 'Everyone')], ['admin', T('المشرف بس', 'Admin only')]])}</div>
                <div class="set-row"><div><b>${T('الإرسال البطيء', 'Slow mode')}</b><span class="faint">${T('وقت بين رسالة ورسالة لكل طالب', 'Time between messages for each student')}</span></div>${seg('slow', set.slow || 0, [[0, T('مطفي', 'Off')], [10, T('10 ث', '10 s')], [60, T('دقيقة', '1 min')]])}</div>
                ${swi('media', set.media !== false, T('الصور والصوت', 'Photos and voice'))}
                <label class="f"><span>${T('وصف القسم أو قوانينه', 'Description or rules')}</span><textarea class="inp" id="riAbout" rows="2" maxlength="300" dir="auto">${esc(set.about || '')}</textarea></label></div>` : ''}`, { cls: 'tall', onclose: () => { const a = sh.q('#riAbout'); if (a && a.value.trim() !== (set.about || '')) put1('about', a.value.trim()); } });
        const put1 = async (k, v) => { try { const r = await call('chat_set', args({ p_room: s.room, p_k: k, p_v: v }), 12000); s.set = r; s.setK = ''; s.R.set = r; footDraw(s); sendBtn(s); say(s.room, 'c', { id: 0 }); } catch (e) { toast(T('ما انحفظ، جرّب مرة ثانية', 'Not saved. Try again')); } };
        sh.bg.addEventListener('click', e => {
            const g = e.target.closest('[data-seg] [data-v]'), w = e.target.closest('[data-sw]'), q = e.target.closest('[data-q]');
            if (g) { const k = g.parentNode.dataset.seg; g.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === g)); if (k === 'post' || k === 'slow') put1(k, g.dataset.v); else { P.set(k, g.dataset.v); if (s.end) toEnd(s); } }
            else if (w) { const on = !w.classList.contains('on'); flip(w, on); put1('media', on ? '1' : '0'); }
            else if (q) {
                const a = q.dataset.q;
                if (a === 'mute') { if (B.mute[s.room]) delete B.mute[s.room]; else B.mute[s.room] = 1; const m = B.mute[s.room]; save(); badge(); listDraw(); pushSync(true); q.classList.toggle('on', !!m); q.innerHTML = `${ic(m ? 'mute' : 'bell', 22)}<span>${m ? T('مكتوم', 'Muted') : T('كتم', 'Mute')}</span>`; return; }
                sh.close(); if (a === 'find') findOpen(s); else if (a === 'star') starSheet(); else nav('#/settings/chat');
            }
        });
    }

    // ===== البحث داخل القسم =====
    // نلوّن الكلمات اللي بيها المطابقة. البحث ما يفرّق بين الهمزات والتشكيل، فنقارن حرف حرف بعد التوحيد
    function lit(t, q) {
        const k = A.norm(q), at = []; let n = '';
        [...t].reduce((i, c) => { const x = /\s/.test(c) ? ' ' : A.norm(c); for (let j = 0; j < x.length; j++) at.push(i); n += x; return i + c.length; }, 0);
        const i = k ? n.indexOf(k) : -1; if (i < 0) return bidi(t);
        let a = at[i], b = at[i + k.length - 1] + 1; while (a > 0 && !/\s/.test(t[a - 1])) a--; while (b < t.length && !/\s/.test(t[b])) b++;
        return `${bidi(t.slice(0, a))}<mark>${bidi(t.slice(a, b))}</mark>${bidi(t.slice(b))}`;
    }
    function findOpen(s) {
        if (s.find) return;
        const top = s.pane.querySelector('.cv-top'), bar = el(`<form class="cv-find" role="search"><button type="button" class="cv-b" data-z aria-label="${T('إغلاق البحث', 'Close search')}">${ic('back', 24, 2.2)}</button><input type="search" enterkeyhint="search" placeholder="${T('ابحث بالرسائل', 'Search messages')}" autocomplete="off" dir="auto"><span class="cv-fn"></span><button type="button" class="cv-b" data-n="1" aria-label="${T('الأقدم', 'Older')}">${ic('up', 22)}</button><button type="button" class="cv-b" data-n="-1" aria-label="${T('الأحدث', 'Newer')}">${ic('down', 22)}</button></form>`), res = el('<div class="cv-res" hidden></div>');
        const inp = bar.querySelector('input'), fn = bar.querySelector('.cv-fn'); let hits = [], at = -1, t = 0, seq = 0;
        const ov = { close() { bar.remove(); res.remove(); s.find = null; s.pane.classList.remove('finding'); fit(); } }; s.find = ov;
        const num = () => { fn.textContent = hits.length ? (at >= 0 ? `${at + 1}/${hits.length}` : String(hits.length)) : inp.value.trim().length > 1 ? '0' : ''; };
        const show = i => { if (!hits.length) return; at = (i + hits.length) % hits.length; res.hidden = true; num(); inp.blur(); jump(s, hits[at].id); };
        const run = async () => {
            const q = inp.value.trim(), n = ++seq; at = -1; if (q.length < 2) { hits = []; res.hidden = true; return num(); }
            if (v2()) { try { const r = await call('chat_find', args({ p_room: s.room, p_q: q }), 12000); if (n !== seq) return; hits = r; } catch (e) { if (n === seq) toast(T('تعذر البحث، جرّب مرة ثانية', 'Search failed. Try again')); return; } }
            else { const k = A.norm(q); hits = s.msgs.filter(m => A.norm(m.b).includes(k)).reverse(); }
            res.hidden = false; num();
            res.innerHTML = hits.length ? hits.map((m, i) => `<button type="button" data-i="${i}"><span><b>${m.me ? T('أنت', 'You') : esc(m.n)}</b><time>${listTime(m.t)}</time></span><span class="cv-rb" dir="${sdir(m)}">${KIND[m.k] ? ic(KIND[m.k][0], 15) : ''}${lit(bare(lectures(String(m.b || '')).text).replace(/\s+/g, ' ').slice(0, 160), q)}</span></button>`).join('') : `<p class="faint">${T('ماكو نتائج', 'No results')}</p>`;
        };
        inp.oninput = () => { clearTimeout(t); t = setTimeout(run, 280); };
        bar.onsubmit = e => { e.preventDefault(); if (at < 0 && hits.length) show(0); else { clearTimeout(t); run(); } };
        bar.onclick = e => { const b = e.target.closest('[data-n]'); if (e.target.closest('[data-z]')) ovClose(ov); else if (b) show(at < 0 ? 0 : at + +b.dataset.n); };
        res.onclick = e => { const b = e.target.closest('[data-i]'); if (b) show(+b.dataset.i); };
        top.after(bar); s.pane.querySelector('.cv-mid').appendChild(res); s.pane.classList.add('finding'); ovOpen(ov); inp.focus();
    }

    // ===== الإشارة لشخص @ =====
    function mentions(s) {
        const v = s.ta.value.slice(0, s.ta.selectionStart), m = /(^|\s)@([^\s@]{0,20}(?: [^\s@]{0,20})?)$/.exec(v);
        const k = m ? A.norm(m[2]) : '', l = m && v2() ? [...s.names].filter(([u, n]) => A.norm(n).split(' ').some((w, i, a) => a.slice(i).join(' ').startsWith(k))).slice(-6) : [];
        s.sug.hidden = !l.length; if (!l.length) return;
        s.sug.innerHTML = l.map(([u, n]) => `<button type="button" data-n="${esc(n)}">${avatar(n, u)}<b>${esc(n)}</b></button>`).join('');
        faceShow(s.sug); s.sug.onclick = e => { const b = e.target.closest('[data-n]'); if (!b) return; const i = v.length - m[2].length, rest = s.ta.value.slice(v.length); s.ta.value = v.slice(0, i) + b.dataset.n + ' ' + rest; const c = i + b.dataset.n.length + 1; s.ta.setSelectionRange(c, c); s.sug.hidden = true; s.ta.focus({ preventScroll: true }); s.ta.oninput(); };
    }

    // ===== الإضافات: صورة، تصويت، محاضرة =====
    function addSheet(s) {
        const med = v2() && (s.set.media !== false || s.me.is_admin), it = [...(med ? [['cam', 'cam', T('كاميرا', 'Camera'), '#f43f5e'], ['photo', 'photo', T('صورة', 'Photo'), '#8b5cf6']] : []), ...(v2() ? [['poll', 'poll', T('تصويت', 'Poll'), '#f59e0b']] : []), ['lec', 'book', T('محاضرة', 'Lecture'), '#0ea5e9']];
        if (document.activeElement === s.ta && touch()) s.ta.blur();
        const sh = sheet(`<div class="ad">${it.map(([a, i, t, c]) => `<button type="button" data-a="${a}"><span style="background:${c}">${ic(i, 26)}</span>${t}</button>`).join('')}</div>`, { cls: 'add', label: T('إضافة', 'Attach') });
        sh.bg.addEventListener('click', e => {
            const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
            if (a === 'cam' || a === 'photo') { const f = el(`<input type="file" accept="image/*"${a === 'cam' ? ' capture="environment"' : ' multiple'} hidden>`); f.onchange = () => { const l = [...f.files]; f.remove(); if (l.length) photoSheet(s, l); }; f.oncancel = () => f.remove(); document.body.appendChild(f); f.click(); sh.close(); }
            else { sh.close(); if (a === 'poll') pollSheet(s); else lecSheet(s); }
        });
    }
    function lecSheet(s) {
        const db = A.db(), sh = sheet(`${sHead(T('مشاركة محاضرة', 'Share a lecture'))}<input class="inp" type="search" placeholder="${T('ابحث عن محاضرة', 'Find a lecture')}" autocomplete="off"><div class="cs-l"></div>`, { cls: 'tall' }), inp = sh.q('input'), box = sh.q('.cs-l');
        const paint = () => { const k = A.norm(inp.value); box.innerHTML = db.lectures.slice().reverse().filter(l => { const x = A.subjectOf(l); return !k || A.norm(`${l.title} ${l.title_en || ''} ${x.name} ${x.name_en || ''}`).includes(k); }).slice(0, 40).map(l => lecCard(l).replace('<a ', `<a data-l="${esc(l.id)}" `)).join('') || `<p class="faint">${T('ماكو نتائج', 'No results')}</p>`; };
        inp.oninput = paint; paint();
        sh.bg.addEventListener('click', e => { const a = e.target.closest('[data-l]'); if (!a) return; e.preventDefault(); e.stopPropagation(); const l = db.lectures.find(x => String(x.id) === a.dataset.l), t = s.ta.value.trim(); sh.close(); if (t) { s.ta.value = ''; delete getBox().dr[s.room]; s.grow(); sendBtn(s); } queue(s, { b: `${t || `${T('محاضرة', 'Lecture')}: ${lecName(l)}`}\nhttps://eng.iptechiq.com/#/l/${l.id}`, ...(s.re ? { re: s.re } : {}) }); if (s.re) cancelRe(s); }, true);
    }
    function pollSheet(s) {
        const opt = i => `<input class="inp" maxlength="100" dir="auto" placeholder="${T('خيار', 'Option')} ${i}">`;
        const sh = sheet(`${sHead(T('تصويت جديد', 'New poll'))}<label class="f"><span>${T('السؤال', 'Question')}</span><input class="inp" id="poQ" maxlength="300" dir="auto" placeholder="${T('مثلاً: شوكت نأجل الامتحان؟', 'e.g. When should we move the exam?')}"></label>
            <div class="f po-f"><span>${T('الخيارات', 'Options')}</span><div id="poO">${opt(1)}${opt(2)}</div></div><div class="settings cs-s">${swi('m', false, T('أكثر من اختيار', 'Multiple choices'))}${swi('s', false, T('تصويت سري', 'Secret ballot'), T('محد يشوف منو اختار شنو', 'Nobody sees who chose what'))}</div><div class="btns cs-b"><button type="button" class="btn block" id="poGo">${T('إرسال التصويت', 'Send poll')}</button></div>`, { cls: 'tall' });
        const box = sh.q('#poO');
        box.oninput = () => { const l = box.children; if (l.length < 10 && l[l.length - 1].value.trim()) box.insertAdjacentHTML('beforeend', opt(l.length + 1)); };
        sh.bg.addEventListener('click', e => { const w = e.target.closest('[data-sw]'); if (w) flip(w, !w.classList.contains('on')); });
        sh.q('#poGo').onclick = () => {
            const q = sh.q('#poQ').value.trim(), o = [...box.children].map(x => x.value.trim()).filter((x, i, a) => x && a.indexOf(x) === i), on = k => sh.q(`[data-sw="${k}"]`).classList.contains('on');
            if (!q) { sh.q('#poQ').focus(); return toast(T('اكتب السؤال', 'Write the question')); } if (o.length < 2) return toast(T('اكتب خيارين على الأقل', 'Write at least two options'));
            sh.close(); queue(s, { k: 'poll', b: q, m: { o, ...(on('m') ? { m: 1 } : {}), ...(on('s') ? { s: 1 } : {}) } });
        };
    }
    function pollHtml(m) {
        const x = m.m || {}, v = m.v || { c: {}, y: [], n: 0 };
        return `<div class="po"><b class="po-q" dir="${dirOf(m.b)}">${line(m.b)}</b><small>${ic('poll', 14, 2.4)} ${x.m ? T('تكدر تختار أكثر من واحد', 'Choose one or more') : T('اختار واحد', 'Choose one')}${x.s ? ` · ${T('سري', 'Secret')}` : ''}</small>
            ${(x.o || []).map((o, i) => { const n = v.c[i] || 0, on = v.y.includes(i), p = v.n ? Math.round(n / v.n * 100) : 0; return `<button type="button" class="po-o${on ? ' on' : ''}" data-po="${i}" aria-pressed="${on}"${m.st ? ' disabled' : ''}><i class="po-c${x.m ? ' sq' : ''}">${on ? ic('ok', 14, 3.4) : ''}</i><span class="po-t"><span class="po-l"><span dir="auto">${bidi(o)}</span><em>${n || ''}</em></span><span class="po-b"><i style="width:${p}%"></i></span></span></button>`; }).join('')}
            <button type="button" class="po-n" ${v.n && !x.s ? 'data-votes' : 'disabled'}>${v.n ? cnt(v.n, 'صوت واحد', 'صوتين', 'أصوات', 'صوت', 'vote', 'votes') : T('بعد ماكو أصوات', 'No votes yet')}</button></div>`;
    }

    // ===== الصور =====
    // مضغوطة على الجهاز قبل الرفع (وبدون معلومات الموقع اللي تخزنها الكاميرا)، وتنحفظ بالجهاز بعد أول فتح
    const mem = new Map(), blobs = new Map();   // رقم الرسالة ← رابط الملف بالذاكرة
    const OKM = /^(image\/(jpeg|webp|png)|audio\/(webm|mp4|ogg|aac|mpeg))$/, murl = id => new Request(`./__chat/${id}`);
    const store = async (id, f) => { try { const c = await caches.open(MEDIA); if (!f) return await c.delete(murl(id)); await c.put(murl(id), new Response(f, { headers: { 'Content-Type': f.type } })); const k = (await c.keys()).filter(x => !x.url.endsWith('__chat')); for (const x of k.slice(0, Math.max(0, k.length - 150))) await c.delete(x); } catch (e) { /* ماكو تخزين */ } };
    const read = async id => { try { const r = await (await caches.open(MEDIA)).match(murl(id)); return r ? await r.blob() : null; } catch (e) { return null; } };
    const stash = async c => blobs.get(c) || read('out-' + c);   // ملف رسالة بعدها ما انرسلت
    const b64 = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1] || ''); r.onerror = () => no(fail('bad')); r.readAsDataURL(f); });
    function file(id) {   // رابط ملف رسالة: من الذاكرة، أو الجهاز، أو القاعدة
        if (mem.has(id)) return Promise.resolve(mem.get(id));
        if (!file.p) file.p = new Map();
        if (file.p.has(id)) return file.p.get(id);
        const p = (async () => {
            let f = await read(id);
            if (!f) { const r = await call('chat_file', args({ p_id: id }), 40000), b = atob(r.data), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); f = new Blob([u], { type: OKM.test(r.mime) ? r.mime : 'application/octet-stream' }); store(id, f); }
            const u = URL.createObjectURL(f); mem.set(id, u); return u;
        })().finally(() => file.p.delete(id));
        file.p.set(id, p); return p;
    }
    const FERR = { expired: T('قديمة، انمسحت', 'Too old, removed'), quota: T('خلص حد اليوم للصور، ترجع باجر', 'Daily limit reached, back tomorrow'), gone: T('انحذفت', 'Deleted') };
    async function loadPhoto(s, id, tapped) {
        s.ph = s.ph || {}; if (s.ph[id] === 'load') return;
        s.ph[id] = 'load'; draw(s);
        try { await file(id); delete s.ph[id]; } catch (e) { s.ph[id] = FERR[e.code] || T('اضغط حتى تعيد', 'Tap to retry'); if (tapped && e.code === 'quota') toast(FERR.quota); }
        if (s === S) draw(s);
    }
    // تتحمّل وحدها لمن تصير ظاهرة، إلا إذا طفّاها أو جهازه على توفير البيانات (المحفوظة بالجهاز تطلع دائماً)
    async function autoPhoto(s, id) {
        if (!id || s !== S || mem.has(id) || (s.ph && s.ph[id])) return;
        const c = navigator.connection || {};
        if (!isOn('chatPhotos') || isYes('saver') || c.saveData || /2g/.test(c.effectiveType || '')) { const f = await read(id); if (!f || s !== S) return; }
        loadPhoto(s, id);
    }
    async function openPic(f) {
        const url = URL.createObjectURL(f), im = new Image();
        try { await new Promise((ok, no) => { im.onload = ok; im.onerror = no; im.src = url; }); if (!im.naturalWidth || !im.naturalHeight) throw fail('bad'); return { im, url }; } catch (e) { URL.revokeObjectURL(url); throw e; }
    }
    // الآيفون ما يضغط WebP، فياخذ JPEG
    const picType = () => (document.createElement('canvas').toDataURL('image/webp').startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg');
    async function shrink(f) {
        const { im, url } = await openPic(f);
        try {
            const W = im.naturalWidth, H = im.naturalHeight;
            const cv = (max, q, type) => { const k = Math.min(1, max / Math.max(W, H)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(W * k)); c.height = Math.max(1, Math.round(H * k)); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height); return q ? new Promise(ok => c.toBlob(b => ok([b, c.width, c.height]), type, q)) : c; };
            const type = picType();
            let best = null;
            for (const [m, q] of [[1440, .74], [1440, .6], [1280, .55], [1080, .5], [900, .45], [720, .4]]) { const r = await cv(m, q, type); if (r[0]) best = r; if (best && best[0].size < 170e3) break; }
            if (!best || best[0].size > 480e3) throw fail('big');
            return { f: best[0], m: { mime: best[0].type, w: best[1], h: best[2], t: cv(28).toDataURL('image/jpeg', .5) } };
        } finally { URL.revokeObjectURL(url); }
    }
    async function photoSheet(s, files) {
        files = files.slice(0, 6);
        const sh = sheet(`${sHead(files.length > 1 ? T(`إرسال ${files.length} صور`, `Send ${files.length} photos`) : T('إرسال صورة', 'Send photo'))}<div class="pp"><i class="spin"></i></div><textarea class="inp" rows="1" maxlength="1000" dir="auto" placeholder="${T('أضف تعليق…', 'Add a caption…')}"></textarea><div class="btns cs-b"><button type="button" class="btn block" id="ppGo" disabled>${ic('send', 20)} ${T('إرسال', 'Send')}</button></div>`, { cls: 'tall' });
        const ok = [], box = sh.q('.pp'), go = sh.q('#ppGo'), ta = sh.q('textarea'); ta.value = s.ta.value;
        for (const f of files) { try { const r = await shrink(f); r.u = URL.createObjectURL(r.f); ok.push(r); if (ok.length === 1) box.innerHTML = ''; box.insertAdjacentHTML('beforeend', `<img src="${r.u}" alt="">`); } catch (e) { toast(e.code === 'big' ? T('الصورة كبيرة هواية', 'The photo is too big') : T('ما كدرنا نفتح هاي الصورة', 'Could not open this photo')); } }
        if (!ok.length) { box.innerHTML = `<p class="faint">${T('ما كدرنا نفتح الصورة. جرّب وحدة ثانية.', 'Could not open the photo. Try another one.')}</p>`; return; }
        box.classList.toggle('many', ok.length > 1); go.disabled = false;
        go.onclick = async () => {
            go.disabled = true; const b = ta.value.trim(), re = s.re; sh.close(); if (s !== S) return;
            s.ta.value = ''; delete getBox().dr[s.room]; s.grow(); sendBtn(s); if (re) cancelRe(s);
            for (let i = 0; i < ok.length; i++) sendFile(s, ok[i].f, { k: 'image', m: ok[i].m, b: i ? '' : b, ...(re && !i ? { re } : {}) }, ok[i].u);
        };
    }
    function sendFile(s, f, o, u) { const c = newId(); blobs.set(c, f); mem.set(c, u || URL.createObjectURL(f)); store('out-' + c, f); queue(s, { c, ...o }); }
    // عرض الصورة بملء الشاشة: تكبير بإصبعين أو ضغطتين، وتحريك، وحفظ
    function viewer(u, m) {
        const v = el(`<div class="pv no-i18n" role="dialog" aria-modal="true" aria-label="${T('صورة', 'Photo')}"><header><button type="button" class="cv-b" data-x aria-label="${T('إغلاق', 'Close')}">${ic('x', 24)}</button><span><b>${m.me ? T('أنت', 'You') : esc(m.n)}</b><small>${esc(dayName(m.t))} · ${time(m.t)}</small></span><button type="button" class="cv-b" data-save aria-label="${T('حفظ الصورة', 'Save photo')}">${ic('save', 24)}</button></header><div class="pv-i"><img src="${u}" alt="" draggable="false"></div>${m.b ? `<p dir="${dirOf(m.b)}">${bidi(m.b)}</p>` : ''}</div>`);
        const im = v.querySelector('img'), box = v.querySelector('.pv-i'), pt = new Map(); let k = 1, x = 0, y = 0, st = null, last = 0;
        const put = () => { const mx = Math.max(0, (im.offsetWidth * k - box.clientWidth) / 2), my = Math.max(0, (im.offsetHeight * k - box.clientHeight) / 2); x = Math.max(-mx, Math.min(mx, x)); if (k > 1) y = Math.max(-my, Math.min(my, y)); im.style.transform = `translate(${x}px, ${y}px) scale(${k})`; };
        const ov = { close() { v.classList.add('closing'); setTimeout(() => { v.remove(); fit(); }, P.motionOn() ? 180 : 0); } };
        const base = () => { const p = [...pt.values()]; st = { k, x, y, cx: p.reduce((a, b) => a + b.x, 0) / p.length, cy: p.reduce((a, b) => a + b.y, 0) / p.length, d: p.length > 1 ? Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) : 0 }; };
        box.onpointerdown = e => { pt.set(e.pointerId, { x: e.clientX, y: e.clientY }); box.setPointerCapture(e.pointerId); base(); v.classList.add('drag'); };
        box.onpointermove = e => { if (!pt.has(e.pointerId)) return; pt.set(e.pointerId, { x: e.clientX, y: e.clientY }); const o = { ...st }, p = [...pt.values()], cx = p.reduce((a, b) => a + b.x, 0) / p.length, cy = p.reduce((a, b) => a + b.y, 0) / p.length; if (p.length > 1 && o.d) k = Math.max(1, Math.min(5, o.k * Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) / o.d)); x = o.x + cx - o.cx; y = o.y + cy - o.cy; put(); };
        box.onpointerup = box.onpointercancel = e => {
            const one = pt.size === 1, mv = st ? Math.hypot(x - st.x, y - st.y) : 0, dy = st ? y - st.y : 0; pt.delete(e.pointerId); if (pt.size) return base(); v.classList.remove('drag');
            if (k === 1) { if (one && Math.abs(dy) > 110) return ovClose(ov); y = 0; put(); }   // سحب لتحت أو لفوق يسدها
            if (one && mv < 8 && e.type === 'pointerup') { if (Date.now() - last < 320) { last = 0; k = k > 1 ? 1 : 2.6; if (k === 1) x = y = 0; else { const b = box.getBoundingClientRect(); x = (b.left + b.width / 2 - e.clientX) * 1.6; y = (b.top + b.height / 2 - e.clientY) * 1.6; } put(); } else last = Date.now(); }
        };
        box.onwheel = e => { e.preventDefault(); k = Math.max(1, Math.min(5, k * (e.deltaY < 0 ? 1.15 : .87))); put(); };
        v.onclick = async e => {
            if (e.target.closest('[data-x]')) return ovClose(ov);
            if (!e.target.closest('[data-save]')) return;
            const f = (m.c && blobs.get(m.c)) || await read(m.id || 'out-' + m.c), name = `CTE-${m.id || 'photo'}.${(f && f.type || 'image/jpeg').split('/')[1].replace('jpeg', 'jpg')}`;
            try { if (touch() && f && navigator.canShare && navigator.canShare({ files: [new File([f], name, { type: f.type })] })) return await navigator.share({ files: [new File([f], name, { type: f.type })] }); } catch (x) { if (x.name === 'AbortError') return; }
            const a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
        };
        document.body.appendChild(v); ovOpen(ov); fit(); v.querySelector('[data-x]').focus({ preventScroll: true });
    }

    // ===== الرسائل الصوتية =====
    let rec = null;
    async function recStart(s) {
        if (rec) return;
        let st; try { st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } }); }
        catch (e) { return toast(e.name === 'NotAllowedError' ? T('المايكروفون مقفول. اسمحله من إعدادات الموقع بالمتصفح حتى تسجّل', 'The microphone is blocked. Allow it in the browser’s site settings to record') : T('ما لكينا مايكروفون بهذا الجهاز', 'No microphone found on this device'), 4500); }
        const off = () => st.getTracks().forEach(t => t.stop());
        if (s !== S || rec) return off();
        if (VP.el && !VP.el.paused) VP.el.pause();
        const mime = ['audio/mp4;codecs=mp4a.40.2', 'audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/webm'].find(x => MediaRecorder.isTypeSupported(x));
        let mr; try { mr = new MediaRecorder(st, { ...(mime ? { mimeType: mime } : {}), audioBitsPerSecond: 28000 }); } catch (e) { off(); return toast(T('هذا المتصفح ما يدعم التسجيل', 'This browser cannot record')); }
        const R = rec = { s, mr, off, ch: [], lv: [], t0: Date.now(), max: 120 };
        mr.ondataavailable = e => { if (e.data && e.data.size) R.ch.push(e.data); };
        try { const C = R.ac = new (window.AudioContext || window.webkitAudioContext)(), a = R.an = C.createAnalyser(); a.fftSize = 512; C.createMediaStreamSource(st).connect(a); R.buf = new Uint8Array(a.fftSize); } catch (e) { /* بدون موجة */ }
        const b = s.foot.querySelector('.cv-rec');
        b.innerHTML = `<button type="button" class="cv-b red" data-rc="no" aria-label="${T('إلغاء التسجيل', 'Cancel recording')}">${ic('trash')}</button><i class="rc-d"></i><span class="rc-t">0:00</span><span class="rc-w" aria-hidden="true">${'<i></i>'.repeat(32)}</span><button type="button" class="chat-send" data-rc="ok" aria-label="${T('إرسال التسجيل', 'Send recording')}">${ic('send', 22, 2.1)}</button>`;
        b.onclick = e => { const x = e.target.closest('[data-rc]'); if (x) recStop(x.dataset.rc === 'ok'); };
        const bars = [...b.querySelectorAll('.rc-w i')], tm = b.querySelector('.rc-t');
        R.iv = setInterval(() => {
            let v = .04; if (R.an) { R.an.getByteTimeDomainData(R.buf); let q = 0; for (const z of R.buf) q += (z - 128) ** 2; v = Math.min(1, Math.sqrt(q / R.buf.length) / 42); }
            R.lv.push(v); const n = R.lv.length; bars.forEach((x, i) => { const z = R.lv[n - bars.length + i]; x.style.transform = `scaleY(${Math.max(.08, z || 0)})`; });
            const d = (Date.now() - R.t0) / 1000; tm.textContent = dur(d); if (d >= R.max) { recStop(true); toast(T('أطول تسجيل دقيقتين', 'Two minutes is the longest recording')); }
        }, 100);
        mr.start(500); footDraw(s); buzz(15); typing(s);
    }
    function recStop(send) {
        const R = rec; if (!R) return; rec = null; clearInterval(R.iv); const d = (Date.now() - R.t0) / 1000, s = R.s;
        R.mr.onstop = () => {
            R.off(); if (R.ac) R.ac.close().catch(() => {});
            if (!send || s !== S) return;
            if (d < .7) return toast(T('التسجيل قصير', 'The recording is too short'));
            const type = String(R.mr.mimeType || (R.ch[0] || {}).type || 'audio/webm').split(';')[0].replace('video/', 'audio/'), f = new Blob(R.ch, { type }), n = 44, w = [], k = R.lv.length / n;
            if (f.size < 100) return toast(T('ما انسجل صوت، جرّب مرة ثانية', 'Nothing was recorded. Try again')); if (f.size > 500e3) return toast(T('التسجيل كبير', 'The recording is too big'));
            for (let i = 0; i < n; i++) w.push(Math.round(99 * Math.max(.06, ...R.lv.slice(Math.floor(i * k), Math.max(Math.floor(i * k) + 1, Math.floor((i + 1) * k)))))); const re = s.re; if (re) cancelRe(s);
            sendFile(s, f, { k: 'voice', m: { mime: type, d: Math.round(d * 10) / 10, w }, ...(re ? { re } : {}) });
        };
        try { R.mr.stop(); } catch (e) { R.off(); }
        footDraw(s); sendBtn(s);
    }
    // مشغّل واحد لكل الرسائل: السرعة تبقى نفسها، وبعد ما تخلص رسالة تشتغل الصوتية اللي بعدها
    const VP = { id: null, el: null, rate: 1, at: 0, d: 0, wait: false };
    function voiceHtml(m, pid) {
        const x = m.m || {}, w = Array.isArray(x.w) && x.w.length ? x.w : Array(44).fill(20), bars = c => `<svg class="${c}" viewBox="0 0 ${w.length * 4} 26" preserveAspectRatio="none" aria-hidden="true">${w.map((v, i) => { const h = Math.max(2.4, Math.min(99, +v || 0) / 99 * 24); return `<rect x="${i * 4 + .7}" y="${((26 - h) / 2).toFixed(1)}" width="2.500" height="${h.toFixed(1)}" rx="1.200"/>`; }).join('')}</svg>`;
        return `<div class="vo" data-vo="${esc(pid)}"><button type="button" class="vo-p" data-vp aria-label="${T('تشغيل أو إيقاف', 'Play or pause')}">${ic('play', 24)}</button><div class="vo-m"><div class="vo-w" data-vw>${bars('a')}${bars('b')}</div><span class="vo-t">${dur(x.d)}</span></div><button type="button" class="vo-x" data-vx aria-label="${T('سرعة التشغيل', 'Playback speed')}">1×</button></div>`;
    }
    function voicePaint() {
        if (!S) return;
        S.inn.querySelectorAll('.vo').forEach(n => {
            const on = n.dataset.vo === String(VP.id), pl = on && VP.el && !VP.el.paused, f = on && VP.d ? Math.min(1, VP.at / VP.d) : 0, k = `${on}${pl}${VP.wait && on}`;
            n.classList.toggle('on', on);
            if (n._k !== k) { n._k = k; n.querySelector('.vo-p').innerHTML = on && VP.wait ? '<i class="spin"></i>' : ic(pl ? 'pause' : 'play', 24); }
            n.querySelector('.b').style.clipPath = `inset(0 ${(100 - f * 100).toFixed(1)}% 0 0)`; n.querySelector('.vo-x').textContent = VP.rate + '×';
            if (on) n.querySelector('.vo-t').textContent = dur(pl || VP.at ? VP.at : VP.d); else if (n._on) { const m = msgOf(S, n.closest('.msg')); n.querySelector('.vo-t').textContent = dur(((m || {}).m || {}).d); }
            n._on = on;
        });
    }
    let hush = '';
    function player() {
        if (VP.el) return VP.el;
        const a = VP.el = new Audio(); a.preload = 'auto';
        a.ontimeupdate = () => { if (a.dataset && VP.id != null && !VP.wait) { VP.at = a.currentTime; voicePaint(); } };
        a.onplay = a.onpause = voicePaint;
        a.onended = () => { if (VP.wait) return; const id = VP.id; VP.at = 0; VP.id = null; voicePaint(); if (!S) return; const l = cur(S), i = l.findIndex(m => m.id === id), nx = i >= 0 && l[i + 1]; if (nx && nx.k === 'voice' && !nx.me) voicePlay(nx.id, nx); };
        return a;
    }
    async function voicePlay(id, m) {
        const a = player();
        if (VP.id === id && !VP.wait) { if (a.paused) a.play().catch(() => {}); else a.pause(); return; }
        VP.id = id; VP.at = 0; VP.d = (m.m || {}).d || 0; VP.wait = true; a.pause(); voicePaint();
        // الآيفون يسمح بالصوت بس من ضغطة الإصبع: نشغّل صمت قصير هسه حتى يبقى المشغّل مسموح لمن يوصل الملف
        if (!mem.has(id)) { if (!hush) { const n = 800, b = new DataView(new ArrayBuffer(44 + n)); [[0, 'RIFF'], [8, 'WAVEfmt '], [36, 'data']].forEach(([o, t]) => [...t].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)))); b.setUint32(4, 36 + n, true); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 8000, true); b.setUint32(28, 8000, true); b.setUint16(32, 1, true); b.setUint16(34, 8, true); b.setUint32(40, n, true); for (let i = 0; i < n; i++) b.setUint8(44 + i, 128); hush = URL.createObjectURL(new Blob([b], { type: 'audio/wav' })); } a.src = hush; a.play().catch(() => {}); }
        try {
            const u = await file(id); if (VP.id !== id) return;
            a.src = u; a.playbackRate = VP.rate; VP.wait = false; await a.play(); a.playbackRate = VP.rate;
        } catch (e) {
            if (VP.id !== id) return; VP.id = null; VP.wait = false; voicePaint();
            if (e.name === 'AbortError') return;
            toast(FERR[e.code] || (e.name === 'NotSupportedError' ? T('جهازك ما يدعم هذا الصوت، حدّث النظام', 'Your device cannot play this audio. Update the system') : e.name === 'NotAllowedError' ? T('اضغط تشغيل مرة ثانية', 'Press play again') : T('تعذر تشغيل الصوت، جرّب مرة ثانية', 'Could not play. Try again')));
        }
    }
    function voiceSeek(m, f) { const id = m.st ? m.c : m.id; if (VP.id !== id || VP.wait) return voicePlay(id, m); try { VP.el.currentTime = VP.at = f * (VP.d || VP.el.duration || 0); } catch (e) { /* */ } voicePaint(); }

    // ===== إشعارات المحادثة والتطبيق مسدود (إذا دالة الإشعارات بالخادم تعرف المحادثة) =====
    // ينرسل بس إذا تغيّر شي: الجهاز، أو الاختيار، أو المكتوم، أو الشخص وكروبه (ومرة بالأسبوع للتأكيد)
    let pushK = '', markK = '';
    async function pushSync(force, again) {
        const B = box; if (!B || B.v !== 2 || !B.np || !B.me || !key()) return;
        const e = await A.pushEndpoint().catch(() => ''), mode = P.get('chatPush'), off = Object.keys(B.mute).concat(isOn('chatAll') ? [] : ['all']).join(',');
        if (!e || box !== B) return;
        // علامة لـ sw.js: صاحب الرسائل مسجّل دخول بهذا الجهاز، فيطلع النص بالإشعار، والعدّاد على الأيقونة إذا مفعّله
        const mk = isOn('chatBadge') ? '1' : '0'; if (mk !== markK && window.caches) { markK = mk; caches.open(MEDIA).then(c => c.put('./__chat', new Response(mk))).catch(() => { markK = ''; }); }
        const k = [e, mode, off, B.me.u || '', B.me.g, B.me.is_admin ? 1 : 0, Math.floor(Date.now() / 6048e5)].join('|');
        if (!force && k === (pushK || lsGet(PUSHK))) return;
        try { await call('chat_sub', args({ p_e: e, p_mode: mode, p_off: off }), 12000); if (box === B) { pushK = k; lsSet(PUSHK, k); } }
        catch (x) { if (x.code === 'nodev' && !again && box === B) return A.pushSave().then(() => pushSync(true, true)).catch(() => {}); /* وغيره: المرة الجاية */ }
    }
    setInterval(() => pushSync(), 60e3);
    // المشرف: دالة الإشعارات الجديدة تسجّل نفسها أول ما تشتغل، فنشغّلها إذا بعدها ما مسجّلة (بدون جديد ما ترسل شي)
    let pokeAt = 0, noFn = false;
    function poke(me) {
        if (!me.is_admin || box.np) { noFn = false; return; }
        const t = Date.now() - pokeAt;
        if (pokeAt && t > 2500 && !noFn) { noFn = true; listDraw(); }   // اشتغلت وما سجّلت نفسها: بعدها النسخة القديمة
        if (t > 10 * 60e3) { pokeAt = Date.now(); fetch(CFG.supabaseUrl + '/functions/v1/push', { method: 'POST', mode: 'no-cors' }).then(() => homeSoon(3000), () => {}); }
    }
    // وصل إشعار والتطبيق مفتوح: إذا القسم نفسه مفتوح ينشال، وإلا يتحدث العدّاد مباشرة
    if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { const r = (e.data || {}).chat; if (!r || !key() || document.hidden) return; if (S && S.room === r) unnote(r); else homeSoon(200); });

    return {
        route, stop, forget, setKey, badge, pushSync, myFace, myAv, faceHome, faceShow, faceEdit, pushReady: () => !!(box || (key() && getBox())) && !!getBox().np,
        // الطالب يكتب أو يسجّل أو يرفع: لا نعيد تحميل الصفحة هسه
        busy: () => !!rec || ovs.length > 0 || (!!S && !!S.ta.value && document.activeElement === S.ta) || (!!box && box.out.some(m => m.st === 'send' || (m.st === 'wait' && m.k)))
    };
};
