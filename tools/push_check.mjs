// tools/push_check.mjs — فحص التنبيهات: كم جهاز مشترك، من أي نوع، ومتى آخر مرة تجدد اشتراكه.
// قراءة فقط. يطبع أرقام بس، لأن سجلات GitHub يشوفها أي واحد (المستودع عام): بدون عناوين اشتراك ولا كروبات ولا أسماء.
// مع --ping: يرسل إشعار تجربة لجهاز المشرف بس، ويطبع جواب خدمة الإشعارات (201 = استلمته، 404/410 = الاشتراك ملغي، 403 = المفتاح ما يطابق).
// يشتغل من GitHub Actions: Push notifications ← Run workflow ← فحص / إشعار تجربة.
import fs from 'node:fs';
import { createRequire } from 'node:module';

const cfg = fs.readFileSync(new URL('../config.js', import.meta.url), 'utf8');
const URL_ = cfg.match(/supabaseUrl:\s*'([^']+)'/)[1];
const PUBLIC = cfg.match(/vapidPublic:\s*'([^']+)'/)[1];
const KEY = process.env.SUPABASE_SECRET_KEY;
if (!KEY) { console.log('SUPABASE_SECRET_KEY غير موجود: ما يصير فحص.'); process.exit(0); }
const H = { apikey: KEY };
if (!KEY.startsWith('sb_')) H.Authorization = `Bearer ${KEY}`;
async function rest(path) {
    const r = await fetch(`${URL_}/rest/v1/${path}`, { headers: H });
    if (!r.ok) throw new Error(`${path.split('?')[0]}: ${r.status}`);
    return r.json();
}

const SERVICES = [[/googleapis\.com$/, 'أندرويد أو كروم'], [/apple\.com$/, 'آيفون أو ماك'], [/windows\.com$/, 'ويندوز (Edge)'], [/mozilla\.com$/, 'فايرفوكس']];
const service = e => { const h = new URL(e).hostname, s = SERVICES.find(([re]) => re.test(h)); return s ? s[1] : 'غيره'; };
const days = t => Math.floor((Date.now() - new Date(t)) / 86400000);
const count = (list, f) => Object.entries(list.reduce((o, x) => { const k = f(x); o[k] = (o[k] || 0) + 1; return o; }, {})).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k}: ${n}`).join('، ');

const subs = await rest('push_subs?select=endpoint,p256dh,auth,lang,admin,created_at,seen_at');
console.log(`الأجهزة المشتركة: ${subs.length}${subs.length ? ` (${count(subs, s => service(s.endpoint))})` : ''}`);
if (subs.length) {
    console.log(`تجدد اشتراكها: ${count(subs, s => { const d = days(s.seen_at); return d < 1 ? 'اليوم' : d < 8 ? 'هذا الأسبوع' : 'أقدم من أسبوع'; })}`);
    console.log(`اللغة: ${count(subs, s => s.lang)}`);
}
const admins = subs.filter(s => s.admin);
console.log(`أجهزة المشرف: ${admins.length}`);
for (const s of admins) console.log(`- ${service(s.endpoint)}: اشترك قبل ${days(s.created_at)} يوم، وتجدد قبل ${days(s.seen_at)} يوم`);
const [vapid] = await rest('secrets?select=value&key=eq.vapid_private');
console.log(`مفتاح الإرسال الخاص: ${vapid ? 'موجود' : 'مو موجود'}`);

if (process.argv.includes('--ping') && vapid) {
    const webpush = createRequire(import.meta.url)('web-push');
    webpush.setVapidDetails('https://eng.iptechiq.com/', PUBLIC, vapid.value);
    const msg = { tag: 'test', url: './#/settings/push', title: 'إشعار تجربة', body: 'وصلك هذا الإشعار، يعني التنبيهات شغالة على هذا الجهاز', lang: 'ar', dir: 'rtl' };
    for (const s of admins) {
        let r;
        try { r = (await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(msg), { TTL: 3600, urgency: 'high' })).statusCode; }
        catch (e) { r = `${e.statusCode || 'خطأ'} ${String(e.body || e.message).replace(/https?:\S+/g, '').slice(0, 100)}`; }
        console.log(`إشعار التجربة (${service(s.endpoint)}): ${r}`);
    }
}
