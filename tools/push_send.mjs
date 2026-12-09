// tools/push_send.mjs — يرسل تنبيه للطلاب لمن تنضاف محاضرة أو إعلان جديد.
// احتياط: الإرسال الأساسي من دالة Supabase (supabase/functions/push) خلال ثواني.
// هذا يشتغل من GitHub Actions كل ~15 دقيقة (.github/workflows/push.yml).
// يحتاج: SUPABASE_SECRET_KEY (سر بالـ GitHub). مفتاح VAPID الخاص محفوظ بجدول secrets بقاعدة البيانات.
// npm i --no-save web-push && SUPABASE_SECRET_KEY=... node tools/push_send.mjs [--dry]
import fs from 'node:fs';
import { createRequire } from 'node:module';
const webpush = createRequire(import.meta.url)('web-push');   // تشتغل ويا كل النسخ

const cfg = fs.readFileSync(new URL('../config.js', import.meta.url), 'utf8');
const URL_ = cfg.match(/supabaseUrl:\s*'([^']+)'/)[1];
const PUBLIC = cfg.match(/vapidPublic:\s*'([^']+)'/)[1];
const KEY = process.env.SUPABASE_SECRET_KEY;
const DRY = process.argv.includes('--dry');
const SITE = 'https://eng.iptechiq.com/';
if (!KEY) { console.log('SUPABASE_SECRET_KEY غير موجود: ما يصير إرسال.'); process.exit(0); }

const H = { apikey: KEY, 'Content-Type': 'application/json' };
if (!KEY.startsWith('sb_')) H.Authorization = `Bearer ${KEY}`;   // المفاتيح القديمة (JWT)
async function rest(path, opt = {}) {
    const r = await fetch(`${URL_}/rest/v1/${path}`, { ...opt, headers: { ...H, ...(opt.headers || {}) } });
    if (!r.ok) throw new Error(`${path}: ${r.status} ${await r.text()}`);
    const t = await r.text();
    return t ? JSON.parse(t) : null;
}
const setState = since => DRY ? null : rest('settings', {
    method: 'POST',
    body: JSON.stringify({ key: 'push_state', value: { since } }), headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }
});

const [state] = await rest('settings?select=value&key=eq.push_state');
const now = new Date().toISOString();
if (!state) { await setState(now); console.log('أول تشغيل: بدأ العد من هسه.'); process.exit(0); }
const since = state.value.since;

const q = encodeURIComponent(since);
const lectures = await rest(`lectures?select=id,num,title,title_en,subject_id,created_at&created_at=gt.${q}&order=created_at`);
const anns = await rest(`announcements?select=id,title,body,created_at&created_at=gt.${q}&order=created_at`);
if (!lectures.length && !anns.length) { console.log('ماكو جديد.'); process.exit(0); }
// نحجز الجديد أول (نفس دالة Supabase) حتى ما ينرسل الإشعار مرتين
await setState([...lectures, ...anns].map(x => x.created_at).sort().pop());
const subjects = Object.fromEntries((await rest('subjects?select=id,name,name_en')).map(s => [s.id, s]));

// الرسائل بالعربي والإنكليزي حسب لغة الطالب
const clip = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
function messages(lang) {
    const en = lang === 'en', out = [];
    if (lectures.length > 3) {
        out.push({ tag: 'lectures', url: './#/subjects', title: en ? `${lectures.length} new lectures` : `${lectures.length} محاضرات جديدة`,
            body: [...new Set(lectures.map(l => { const s = subjects[l.subject_id] || {}; return en ? s.name_en || s.name : s.name; }))].join(' · ') });
    } else for (const l of lectures) {
        const s = subjects[l.subject_id] || {};
        out.push({ tag: `l-${l.id}`, url: `./#/l/${l.id}`,
            title: en ? `New lecture · ${s.name_en || s.name || ''}` : `محاضرة جديدة · ${s.name || ''}`,
            body: `${l.num != null ? l.num + '. ' : ''}${en ? l.title_en || l.title : l.title}` });
    }
    for (const a of anns.slice(-3)) out.push({ tag: `a-${a.id}`, url: './', title: (en ? 'Announcement: ' : 'إعلان: ') + clip(a.title, 60), body: clip(a.body, 140) });
    return out.map(m => ({ ...m, lang: en ? 'en' : 'ar', dir: en ? 'ltr' : 'rtl' }));
}

const [vapid] = await rest('secrets?select=value&key=eq.vapid_private');
if (!vapid) throw new Error('مفتاح vapid_private مو موجود بجدول secrets');
webpush.setVapidDetails(SITE, PUBLIC, vapid.value);

const subs = await rest('push_subs?select=endpoint,p256dh,auth,lang');
let sent = 0, gone = 0, failed = 0;
const msgs = { ar: messages('ar'), en: messages('en') };
for (const s of subs) {
    for (const m of msgs[s.lang === 'en' ? 'en' : 'ar']) {
        if (DRY) { sent++; continue; }
        try {
            await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(m), { TTL: 3 * 86400, urgency: 'normal' });
            sent++;
        } catch (e) {
            if (e.statusCode === 404 || e.statusCode === 410) {   // الطالب لغى التنبيهات أو مسح المتصفح
                gone++; await rest(`push_subs?endpoint=eq.${encodeURIComponent(s.endpoint)}`, { method: 'DELETE' }); break;
            }
            failed++; console.log('فشل:', e.statusCode || '', String(e.body || e.message).slice(0, 120));
        }
    }
}
console.log(`جديد: ${lectures.length} محاضرة، ${anns.length} إعلان · مشتركين: ${subs.length} · انرسل: ${sent} · محذوف: ${gone} · فشل: ${failed}${DRY ? ' (تجربة)' : ''}`);
