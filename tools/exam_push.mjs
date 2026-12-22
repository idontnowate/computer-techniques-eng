// tools/exam_push.mjs — تذكير الامتحانات من GitHub Actions (يستعمله push_send.mjs): منو لازم ينرسل هسه، وشنو نصه.
// الأساسي من القاعدة نفسها الساعة 12 الظهر (supabase/exam_reminders.sql). هذا يكمّل شغلتين:
//   1) امتحان الكروب الواحد: يوصل لكروبه بس (القاعدة تنزّل إعلان، والإعلان يوصل للكل)
//   2) احتياط لامتحان الدفعة: إذا القاعدة ما أرسلت تذكيره للساعة 3 العصر
// السجل المشترك settings.exam_sent يمنع إرسال نفس التذكير مرتين، ومفتاحه نفسه بالملفين. قيمته هنا 'gh' للكروب الواحد،
// و 'late' إذا القاعدة ما أرسلت (أو ملفها بعده ما اشتغل)، حتى لوحة المشرف تعرف.
const DAYS = {
    ar: ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'],
    en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
};
const MONTHS = {
    ar: ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'],
    en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
};
const TYPES = { 'نصف السنة': 'Mid-year exam', 'شهري': 'Monthly exam', 'نهائي': 'Final exam', 'الدور الثاني': 'Second-round exam' };
const HOUR = 36e5, BAGHDAD = 3 * HOUR;   // العراق ما بيه توقيت صيفي
const ymd = t => new Date(t).toISOString().slice(0, 10);
const mins = t => { const m = /^([01]?\d|2[0-3]):([0-5]\d)/.exec(t || ''); return m ? m[1] * 60 + +m[2] : null; };

export const examKey = x => [x.subject_id, x.kind || '', x.group_id || '', x.date].join('|');
export const baghdadToday = now => ymd(+now + BAGHDAD);

// الامتحانات اللي لازم ينرسل تذكيرها هسه: باجر (من الظهر لـ 11 بالليل)، أو اليوم قبل ما يبدي إذا فات تذكيره
export function dueExams(exams, sent, now) {
    const here = +now + BAGHDAD, today = ymd(here), tomorrow = ymd(here + 24 * HOUR), h = new Date(here).getUTCHours(), m = h * 60 + new Date(here).getUTCMinutes();
    const seen = new Set();
    return (Array.isArray(exams) ? exams : []).filter(x => x && x.subject_id && /^\d{4}-\d{2}-\d{2}$/.test(x.date)).flatMap(x => {
        const key = examKey(x);
        if (key in sent || seen.has(key)) return [];
        const when = x.date === tomorrow && h >= (x.group_id ? 12 : 15) && h < 23 ? 'tomorrow'
            : x.date === today && h >= 7 && m < (mins(x.time) ?? 12 * 60) ? 'today' : null;
        if (!when) return [];
        seen.add(key);
        // الإشعار ينتهي وقت الامتحان: موبايل مطفي ما يوصله تذكير لامتحان خلص
        const start = Date.parse(`${x.date}T00:00:00Z`) + (mins(x.time) ?? 12 * 60) * 6e4;
        return [{ x, key, when, ttl: Math.max(600, Math.round((start - here) / 1000)) }];
    });
}

const clock = (t, en) => { const m = mins(t); return m == null ? '' : `${Math.floor(m / 60) % 12 || 12}:${String(m % 60).padStart(2, '0')} ${en ? (m < 720 ? 'AM' : 'PM') : m < 720 ? 'ص' : 'م'}`; };
export function examMessage({ x, key, when }, subject, hall, lang) {
    const en = lang === 'en', L = en ? 'en' : 'ar', d = new Date(`${x.date}T00:00:00Z`), quiz = x.type === 'كوز';
    const day = DAYS[L][d.getUTCDay()], mon = MONTHS[L][d.getUTCMonth()], from = clock(x.time, en), to = from && clock(x.end, en);
    const name = (en && subject.name_en) || subject.name || '';
    const title = en ? `${when === 'today' ? 'Today' : 'Tomorrow'}: ${name} ${x.kind === 'عملي' ? 'lab ' : ''}${quiz ? 'quiz' : 'exam'}`
        : `${when === 'today' ? 'اليوم' : 'باجر'} ${quiz ? 'كوز' : 'امتحان'} ${name}${x.kind ? ` (${x.kind})` : ''}`;
    const parts = en ? [TYPES[x.type], `${day}, ${mon} ${d.getUTCDate()}`, from && `${from}${to ? ` to ${to}` : ''}`, hall && hall.replace(/^قاعة\s+/, 'Hall ')]
        : [x.type && !quiz && `امتحان ${x.type}`, `${day} ${d.getUTCDate()} ${mon}`, from && `الساعة ${from}${to ? ` إلى ${to}` : ''}`, hall];
    return {
        tag: `exam-${key}`, url: './#/exams', title, body: parts.filter(Boolean).join(en ? ', ' : '، ') + '.' + (x.note ? ` ${en ? 'Covers' : 'المطلوب'}: ${x.note}` : ''),
        lang: L, dir: en ? 'ltr' : 'rtl'
    };
}
