// CTE — دالة التنبيهات (Supabase Edge Function باسم push)
// قاعدة البيانات تشغّلها أول ما تنضاف محاضرة أو إعلان (supabase/push_trigger.sql)،
// فتشوف الجديد من آخر إرسال وترسل إشعار لكل المشتركين. ما تثق بأي شي بالطلب نفسه،
// فلو أحد شغّلها بدون سبب، ما يصير شي غير فحص (إذا ماكو جديد ما ترسل).
// ورسالة المحادثة الجديدة تنادي نفس الدالة برقمها (supabase/chat.sql)، والقاعدة هي اللي تقرر منو توصله.
// مكتوبة بـ WebCrypto فقط (بدون مكتبات): تشفير Web Push (RFC 8291) وتوقيع VAPID (RFC 8292).

const URL_ = Deno.env.get('SUPABASE_URL');
const KEY = Deno.env.get('CTE_SECRET_KEY') || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const VAPID_PUBLIC = 'BNZXYzMUODGS_8tbZ3_Bk7ZbcitkoHsvT73qpB-VaPp94NpeCSg6G-f0tx2q8K1ejEM2HKjcQcAmAtoXKHwbZt0';
const SITE = 'https://eng.iptechiq.com/';

const enc = new TextEncoder();
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => Uint8Array.from(atob((s + '==='.slice((s.length + 3) % 4)).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const cat = (...parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let i = 0; for (const p of parts) { out.set(p, i); i += p.length; } return out; };

async function rest(path, opt = {}) {
    const h = { apikey: KEY, 'Content-Type': 'application/json', ...(opt.headers || {}) };
    if (!KEY.startsWith('sb_')) h.Authorization = `Bearer ${KEY}`;
    const r = await fetch(`${URL_}/rest/v1/${path}`, { ...opt, headers: h });
    if (!r.ok) throw new Error(`${path}: ${r.status} ${await r.text()}`);
    const t = await r.text();
    return t ? JSON.parse(t) : null;
}

// ===== VAPID =====
let signKey = null;
async function vapidHeader(endpoint, privateB64) {
    if (!signKey) {
        const pub = unb64u(VAPID_PUBLIC);
        signKey = await crypto.subtle.importKey('jwk', { kty: 'EC', crv: 'P-256', d: privateB64, x: b64u(pub.slice(1, 33)), y: b64u(pub.slice(33, 65)), ext: true },
            { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
    }
    const head = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
    const body = b64u(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: SITE })));
    const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, signKey, enc.encode(`${head}.${body}`));
    return `vapid t=${head}.${body}.${b64u(sig)}, k=${VAPID_PUBLIC}`;
}

// ===== التشفير (aes128gcm) =====
async function hkdf(salt, ikm, info, bytes) {
    const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
    return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, bytes * 8));
}
async function encrypt(sub, text) {
    const uaPublic = unb64u(sub.p256dh), auth = unb64u(sub.auth);
    const eph = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
    const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', eph.publicKey));
    const ua = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
    const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: ua }, eph.privateKey, 256));
    const ikm = await hkdf(auth, shared, cat(enc.encode('WebPush: info\0'), uaPublic, asPublic), 32);
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
    const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
    const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, cat(enc.encode(text), new Uint8Array([2]))));
    return cat(salt, new Uint8Array([0, 0, 16, 0]), new Uint8Array([65]), asPublic, ct);
}
async function send(sub, msg, privateB64, opt = {}) {
    const r = await fetch(sub.endpoint, {
        method: 'POST', body: await encrypt(sub, JSON.stringify(msg)),
        headers: { Authorization: await vapidHeader(sub.endpoint, privateB64), 'Content-Encoding': 'aes128gcm',
            'Content-Type': 'application/octet-stream', TTL: String(3 * 86400), Urgency: 'normal', ...opt }
    });
    await r.body?.cancel();
    return r.status;
}

// ===== الرسائل =====
const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
function messages(lang, lectures, anns, subjects) {
    const en = lang === 'en', out = [];
    if (lectures.length > 3) {
        out.push({ tag: 'lectures', url: './#/subjects', title: en ? `${lectures.length} new lectures` : `${lectures.length} محاضرات جديدة`,
            body: [...new Set(lectures.map((l) => { const s = subjects[l.subject_id] || {}; return en ? s.name_en || s.name : s.name; }))].join(' · ') });
    } else for (const l of lectures) {
        const s = subjects[l.subject_id] || {};
        out.push({ tag: `l-${l.id}`, url: `./#/l/${l.id}`,
            title: en ? `New lecture · ${s.name_en || s.name || ''}` : `محاضرة جديدة · ${s.name || ''}`,
            body: `${l.num != null ? l.num + '. ' : ''}${en ? l.title_en || l.title : l.title}` });
    }
    for (const a of anns.slice(-3)) out.push({ tag: `a-${a.id}`, url: './', title: (en ? 'Announcement: ' : 'إعلان: ') + clip(a.title, 60), body: clip(a.body, 140) });
    return out.map((m) => ({ ...m, lang: en ? 'en' : 'ar', dir: en ? 'ltr' : 'rtl' }));
}

// ===== إشعار المشرف بالدخول الجديد =====
// الاسم ما يوصل للخادم (بس بصمة)، فالإشعار يحمل البصمة، وجهاز المشرف يطلع الاسم من قائمته المحلية (sw.js).
async function runLogins(vapidValue) {
    // ماكو جهاز مشرف؟ نخلي الدخولات تنتظر لحد ما يتفعل واحد (ما نضيّعها)
    const admins = await rest('push_subs?admin=eq.true&select=endpoint,p256dh,auth');
    if (!admins.length) return { logins: 'waiting', admins: 0 };
    // نحجز الدخولات الجديدة بخطوة وحدة (notified=true) حتى ما ينرسل الإشعار مرتين
    const rows = await rest('logins?notified=eq.false&select=h,g,first_at', {
        method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ notified: true }) });
    if (!rows || !rows.length) return { logins: 0, admins: admins.length };
    const vapid = vapidValue || (await rest('secrets?select=value&key=eq.vapid_private'))[0].value;
    const msgs = rows.length > 5
        ? [{ tag: 'logins', url: './#/groups', kind: 'logins', title: `${rows.length} طلاب دخلوا التطبيق`, body: 'افتح سجل الدخول حتى تشوفهم', lang: 'ar', dir: 'rtl' }]
        : rows.map((r) => ({ tag: `login-${r.h.slice(0, 12)}`, url: './#/groups', kind: 'login', h: r.h, g: r.g,
            title: `دخول جديد · كروب ${r.g}`, body: 'طالب دخل التطبيق لأول مرة', lang: 'ar', dir: 'rtl' }));
    let sent = 0;
    await Promise.all(admins.map(async (s) => {
        for (const m of msgs) {
            let st = 0;
            try { st = await send(s, m, vapid); } catch (_) { st = 0; }
            if (st === 404 || st === 410) { await rest(`push_subs?endpoint=eq.${encodeURIComponent(s.endpoint)}`, { method: 'DELETE' }); return; }
            if (st >= 200 && st < 300) sent++;
        }
    }));
    return { logins: rows.length, admins: admins.length, sent };
}

// ===== إشعار رسالة بالمحادثة =====
// دالة chat_push بالقاعدة تحجز الرسالة مرة وحدة وترجع الأجهزة اللي توصلها، فإذا أحد نادى برقم من عنده ما يصير شي.
const KIND = { image: ['صورة', 'Photo'], voice: ['رسالة صوتية', 'Voice message'], poll: ['تصويت', 'Poll'] };
const MARKS = ['\\*', '_', '~', '`'].map((c) => new RegExp(`(^|[\\s.,:;!?،؛؟(\\["'«*_~-])${c}([^\\s${c}](?:[^${c}]*[^\\s${c}])?)${c}(?=$|[\\s.,:;!?،؛؟)\\]"'»*_~-])`, 'g'));
const LEC = /https?:\/\/[^\s/]+\/(?:index\.html)?#\/l\/[\w-]+/g;   // رابط محاضرة من التطبيق
function chatMessage(c, s) {
    const en = s.lang === 'en', k = KIND[c.kind], raw = String(c.body || ''), lec = raw.search(LEC) >= 0;
    const text = MARKS.reduce((t, re) => t.replace(re, '$1$2'), raw.replace(LEC, ' ')).trim() || (lec ? (en ? 'Lecture' : 'محاضرة') : '');
    const len = c.kind === 'voice' && c.d ? ` ${Math.floor(c.d / 60)}:${String(Math.round(c.d) % 60).padStart(2, '0')}` : '';
    const what = k ? (en ? k[1] : k[0]) + len : '', title = String(c.title || c.room);
    const room = c.room === 'all' ? (en ? 'General' : 'العام') : en ? title.replace(/^كروب\s*/, 'Group ') : title;
    return { kind: 'chat', n: Number(s.un) || 1, tag: `chat-${c.room}`, url: `./#/chat/${encodeURIComponent(c.room)}${s.me ? '/' + c.id : ''}`, lang: en ? 'en' : 'ar', dir: en ? 'ltr' : 'rtl',
        title: s.me ? (en ? `For you · ${room}` : `رد أو إشارة إلك · ${room}`) : room + (s.un > 1 ? ` (${s.un > 99 ? '99+' : s.un})` : ''),
        body: clip(`${c.name}: ${[what, text].filter(Boolean).join(' · ')}`, 160) };
}
async function runChat(id) {
    const c = await rest('rpc/chat_push', { method: 'POST', body: JSON.stringify({ p_id: id }) });
    if (!c || !c.to.length) return { chat: 0 };
    const [vapid] = await rest('secrets?select=value&key=eq.vapid_private');
    // تهم هسه: عاجلة، وتنتهي بعد 12 ساعة، وإذا الموبايل كان مطفي توصله آخر وحدة من كل قسم بس (Topic)
    const topic = ('chat-' + c.room).replace(/[^\w-]/g, '').slice(0, 32), opt = { TTL: String(12 * 3600), Urgency: 'high', Topic: topic };
    let sent = 0, gone = 0;
    await Promise.all(c.to.map(async (s) => {
        let st = 0;
        try { st = await send(s, chatMessage(c, s), vapid.value, opt); } catch (_) { st = 0; }
        if (st === 404 || st === 410) { gone++; await rest(`push_subs?endpoint=eq.${encodeURIComponent(s.endpoint)}`, { method: 'DELETE' }).catch(() => {}); }
        else if (st >= 200 && st < 300) sent++;
    }));
    return { chat: 1, sent, gone };
}
// القاعدة ما تنبّه الدالة برسائل المحادثة إلا إذا هي نسخة تعرفها: نسجّل مرة وحدة أول ما نشتغل
let known = false;
async function chatReady() {
    if (known) return;
    if (!(await rest('settings?select=key&key=eq.push_chat')).length) {
        await rest('settings', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ key: 'push_chat', value: { v: 1 } }) });
    }
    known = true;
}

async function run() {
    try { await chatReady(); } catch (e) { console.error('chat push setup failed:', e && e.message || e); }
    // الدخولات بخطوة منفصلة: إذا جدولها مو جاهز ما توكف تنبيهات المحاضرات
    let logins = null;
    try { logins = await runLogins(); } catch (e) { console.error('login push failed:', e && e.message || e); }
    const out = await runContent();
    return logins ? { ...out, ...logins } : out;
}

async function runContent() {
    const setState = (since) => rest('settings', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify({ key: 'push_state', value: { since } }) });
    const [state] = await rest('settings?select=value&key=eq.push_state');
    if (!state) { await setState(new Date().toISOString()); return { first: true }; }
    const q = encodeURIComponent(state.value.since);
    const lectures = await rest(`lectures?select=id,num,title,title_en,subject_id,created_at&created_at=gt.${q}&order=created_at`);
    const anns = await rest(`announcements?select=id,title,body,created_at&created_at=gt.${q}&order=created_at`);
    if (!lectures.length && !anns.length) return { new: 0 };
    // نحجز الجديد أول، حتى لو انطلبت الدالة مرتين سوا ما ينرسل الإشعار مرتين
    await setState([...lectures, ...anns].map((x) => x.created_at).sort().pop());
    const subjects = Object.fromEntries((await rest('subjects?select=id,name,name_en')).map((s) => [s.id, s]));
    const [vapid] = await rest('secrets?select=value&key=eq.vapid_private');
    const subs = await rest('push_subs?select=endpoint,p256dh,auth,lang');
    const msgs = { ar: messages('ar', lectures, anns, subjects), en: messages('en', lectures, anns, subjects) };
    let sent = 0, gone = 0, failed = 0;
    await Promise.all(subs.map(async (s) => {
        for (const m of msgs[s.lang === 'en' ? 'en' : 'ar']) {
            let st = 0;
            try { st = await send(s, m, vapid.value); } catch (_) { st = 0; }
            if (st === 404 || st === 410) { gone++; await rest(`push_subs?endpoint=eq.${encodeURIComponent(s.endpoint)}`, { method: 'DELETE' }); return; }
            if (st >= 200 && st < 300) sent++; else failed++;
        }
    }));
    return { lectures: lectures.length, announcements: anns.length, subscribers: subs.length, sent, gone, failed };
}

Deno.serve(async (req) => {
    let chat = 0;
    try { chat = Number(JSON.parse((await req.text()).slice(0, 2000)).chat); } catch (_) { /* طلب المحاضرات والإعلانات بدون رقم */ }
    try { return Response.json(Number.isSafeInteger(chat) && chat > 0 ? await runChat(chat) : await run()); }
    // التفاصيل تنكتب بسجلات Supabase بس، واللي طلب الدالة توصله رسالة عامة
    catch (e) { console.error('push failed:', e && e.message || e); return Response.json({ error: 'internal error' }, { status: 500 }); }
});
