// tools/push_send.mjs — يرسل تنبيه للطلاب لمن تنضاف محاضرة أو إعلان جديد، وتذكير الامتحانات (exam_push.mjs).
// احتياط: الإرسال الأساسي من دالة Supabase (supabase/functions/push) خلال ثواني.
// هذا يشتغل من GitHub Actions (.github/workflows/push.yml): مطلوب كل 15 دقيقة، وفعليًا GitHub يشغّله كم مرة باليوم.
// يحتاج: SUPABASE_SECRET_KEY (سر بالـ GitHub). مفتاح VAPID الخاص محفوظ بجدول secrets بقاعدة البيانات.
// npm i --no-save web-push && SUPABASE_SECRET_KEY=... node tools/push_send.mjs [--dry]
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { baghdadToday, dueExams, examMessage } from './exam_push.mjs';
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
if (!state) { await setState(now); console.log('أول تشغيل: بدأ العد من هسه.'); }
const since = state ? state.value.since : now;

const q = encodeURIComponent(since);
const lectures = await rest(`lectures?select=id,num,title,title_en,subject_id,created_at&created_at=gt.${q}&order=created_at`);
const anns = await rest(`announcements?select=id,title,body,created_at&created_at=gt.${q}&order=created_at`);

// ===== تذكير الامتحانات =====
// نحجز التذكير بالسجل قبل الإرسال، وبس إذا السجل بعده مثل ما قريناه: إذا القاعدة (أو تشغيل ثاني) سبقنا، ما نرسل
async function claimReminders() {
    const rows = await rest('settings?select=key,value&key=in.(exams,exam_sent)');
    const row = rows.find(r => r.key === 'exam_sent'), sent = (row && row.value) || {}, today = baghdadToday(new Date());
    const due = dueExams((rows.find(r => r.key === 'exams') || {}).value, sent, new Date());
    if (!due.length || DRY) return due;
    const value = Object.fromEntries([...Object.entries(sent).filter(([k]) => k.slice(-10) >= today), ...due.map(d => [d.key, row && d.x.group_id ? 'gh' : 'late'])]);
    const got = row
        ? await rest(`settings?key=eq.exam_sent&value=eq.${encodeURIComponent(JSON.stringify(row.value))}`, { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ value }) })
        : await rest('settings', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=representation' }, body: JSON.stringify({ key: 'exam_sent', value }) });
    return got && got.length ? due : [];
}
let due = [];
try { due = await claimReminders(); } catch (e) { console.log('تذكير الامتحانات:', String(e.message).slice(0, 160)); }   // خلل هنا ما يوقف تنبيه المحاضرات

if (!lectures.length && !anns.length && !due.length) { console.log('ماكو جديد.'); process.exit(0); }
// نحجز الجديد أول (نفس دالة Supabase) حتى ما ينرسل الإشعار مرتين
if (lectures.length || anns.length) await setState([...lectures, ...anns].map(x => x.created_at).sort().pop());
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

const subs = await rest('push_subs?select=endpoint,p256dh,auth,lang,grp');
// كل تذكير ويا كروبه: الاشتراك محفوظ بيه اسم الكروب، والامتحان بيه رقمه
const halls = due.length ? Object.fromEntries((await rest('halls?select=id,name')).map(h => [h.id, h.name])) : {};
const groups = due.length ? Object.fromEntries((await rest('groups?select=id,name')).map(g => [g.id, g.name])) : {};
const reminders = due.filter(d => subjects[d.x.subject_id]).map(d => ({
    grp: d.x.group_id ? groups[d.x.group_id] || '-' : null, opt: { TTL: d.ttl, urgency: 'high' },
    ar: examMessage(d, subjects[d.x.subject_id], halls[d.x.hall_id], 'ar'), en: examMessage(d, subjects[d.x.subject_id], halls[d.x.hall_id], 'en')
}));
if (DRY) for (const r of reminders) console.log(`تذكير ${r.grp || 'كل الدفعة'}: ${r.ar.title} | ${r.ar.body}`);
let sent = 0, gone = 0, failed = 0;
const msgs = { ar: messages('ar'), en: messages('en') };
for (const s of subs) {
    const L = s.lang === 'en' ? 'en' : 'ar';
    const list = [...msgs[L].map(m => [m, { TTL: 3 * 86400, urgency: 'normal' }]), ...reminders.filter(r => !r.grp || r.grp === s.grp).map(r => [r[L], r.opt])];
    for (const [m, opt] of list) {
        if (DRY) { sent++; continue; }
        try {
            await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(m), opt);
            sent++;
        } catch (e) {
            if (e.statusCode === 404 || e.statusCode === 410) {   // الطالب لغى التنبيهات أو مسح المتصفح
                gone++; await rest(`push_subs?endpoint=eq.${encodeURIComponent(s.endpoint)}`, { method: 'DELETE' }); break;
            }
            failed++; console.log('فشل:', e.statusCode || '', String(e.body || e.message).slice(0, 120));
        }
    }
}
console.log(`جديد: ${lectures.length} محاضرة، ${anns.length} إعلان، ${reminders.length} تذكير امتحان · مشتركين: ${subs.length} · انرسل: ${sent} · محذوف: ${gone} · فشل: ${failed}${DRY ? ' (تجربة)' : ''}`);
