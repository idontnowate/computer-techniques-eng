// tools/chat_check.mjs — يفحص سرعة المحادثة على القاعدة الحقيقية، بدون ما يكتب أي شي ولا يقرا أي رسالة:
//   1) دوال المحادثة ترد، والمتصفح مسموح له يقراها من الموقع، والمفتاح المجهول ينرفض: يسأل بمفتاح عشوائي، ويحسب الوقت.
//   2) القناة الفورية (Supabase Realtime) شغّالة: جهازين وهميين بقناة فحص عشوائية، وكم ياخذ التنبيه بينهم.
// من GitHub: Actions ← Chat check ← Run workflow. أو على حاسبة بيها Node 22: node tools/chat_check.mjs
import fs from 'node:fs';
import { randomBytes } from 'node:crypto';

const cfg = fs.readFileSync(new URL('../config.js', import.meta.url), 'utf8');
const URL_ = process.env.CHECK_URL || cfg.match(/supabaseUrl:\s*'([^']+)'/)[1];
const KEY = process.env.CHECK_KEY || cfg.match(/supabaseKey:\s*'([^']+)'/)[1];   // المفتاح العام، نفسه اللي بالتطبيق
const wait = ms => new Promise(r => setTimeout(r, ms));
const stat = v => { const s = [...v].sort((a, b) => a - b); return `الوسيط ${Math.round(s[s.length >> 1])} ms، الأبطأ ${Math.round(s.at(-1))} ms`; };
const secret = t => String(t).split(KEY).join('…');
const SITE = 'https://eng.iptechiq.com';
const call = (fn, args) => fetch(`${URL_}/rest/v1/rpc/${fn}?apikey=${encodeURIComponent(KEY)}`, { method: 'POST', headers: { Origin: SITE }, body: new URLSearchParams(args), signal: AbortSignal.timeout(15000) });
let bad = 0;
const say = (ok, t) => { if (!ok) bad++; console.log(`${ok ? '✓' : '✗'} ${secret(t)}`); };

// ===== الدوال =====
const times = []; let last = '', cors = '';
for (let i = 0; i < 6; i++) {
    const t = performance.now();
    const r = await call('chat_me', { p_key: randomBytes(16).toString('hex') });
    cors = r.headers.get('access-control-allow-origin') || ''; last = `${r.status} ${(await r.text()).slice(0, 200)}`; if (i) times.push(performance.now() - t);   // أول طلب بيه وقت فتح الاتصال
}
if (last === '200 []') {
    say(true, `دوال المحادثة ترد: ${stat(times)}`);
    say(cors === '*' || cors === SITE, cors ? 'المتصفح مسموح له يقرا الرد من الموقع' : 'الرد ما بيه إذن للمتصفح (CORS)، والتطبيق يرجع وحده للطريقة العادية');
    const r = await call('chat_fetch', { p_key: randomBytes(16).toString('hex'), p_room: 'all', p_after: '0' }), t = await r.text();
    say(!r.ok && /unknown key/.test(t), !r.ok && /unknown key/.test(t) ? 'اللي مو طالب ينرفض وما يقرا شي' : `رد غير متوقع من chat_fetch: ${r.status} ${t.slice(0, 120)}`);
}
else if (/PGRST202|^404/.test(last)) say(false, 'المحادثة ما مجهزة: شغّل supabase/chat.sql');
else console.log(secret(`! السيرفر ما قبل الطلب المختصر (${last})، والتطبيق يرجع وحده للطريقة العادية`));

// ===== القناة الفورية =====
const topic = `realtime:cte-check-${randomBytes(6).toString('hex')}`;
function device() {
    return new Promise((ok, no) => {
        const t = performance.now(), ws = new WebSocket(`${URL_.replace(/^http/, 'ws')}/realtime/v1/websocket?apikey=${encodeURIComponent(KEY)}&vsn=1.0.0`), d = { ws, got: null };
        const late = setTimeout(() => { ws.close(); no(new Error('ما ردت خلال 15 ثانية')); }, 15000);
        ws.onopen = () => ws.send(JSON.stringify({ topic, event: 'phx_join', ref: '1', join_ref: '1', payload: { config: { broadcast: { ack: false, self: false }, presence: { key: '', enabled: false }, postgres_changes: [], private: false } } }));
        ws.onerror = () => { clearTimeout(late); no(new Error('الاتصال انرفض')); };
        ws.onmessage = e => {
            const m = JSON.parse(e.data);
            if (m.event === 'phx_reply' && m.ref === '1') {
                clearTimeout(late);
                if (m.payload.status === 'ok') { d.ms = performance.now() - t; ok(d); } else no(new Error(JSON.stringify(m.payload.response)));
            } else if (m.event === 'broadcast' && d.got) d.got(m.payload);
        };
    });
}
try {
    const [a, b] = await Promise.all([device(), device()]);
    say(true, `القناة الفورية انفتحت خلال ${Math.round(Math.max(a.ms, b.ms))} ms`);
    const hop = [];
    for (let i = 1; i <= 8; i++) {
        const t = performance.now(), got = new Promise(r => { b.got = p => p.payload && p.payload.id === i && r(performance.now() - t); });
        a.ws.send(JSON.stringify({ topic, event: 'broadcast', ref: String(i + 1), join_ref: '1', payload: { type: 'broadcast', event: 'm', payload: { id: i } } }));
        const ms = await Promise.race([got, wait(5000).then(() => null)]); if (ms !== null) hop.push(ms);
        await wait(150);
    }
    say(hop.length === 8, `التنبيه من جهاز لجهاز: وصل ${hop.length} من 8${hop.length ? '، ' + stat(hop) : ''}`);
    a.ws.close(); b.ws.close();
} catch (e) {
    say(false, `القناة الفورية ما اشتغلت: ${e.message}`);
    if (/private/i.test(e.message)) console.log('  الحل: Supabase ← Realtime ← Settings ← فعّل «Allow public access»');
    console.log('  المحادثة تبقى شغّالة بدونها، بس الرسائل توصل خلال ثانيتين بدل لحظتها.');
}
process.exit(bad ? 1 : 0);
