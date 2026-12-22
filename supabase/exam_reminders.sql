-- exam_reminders.sql — تذكير الامتحانات: إشعار للطلاب قبل كل امتحان بيوم، الساعة 12 الظهر
-- شغّله مرة وحدة: Supabase ← SQL Editor ← New query ← الصق الملف كله ← Run
-- إذا طلع تحذير بيه destructive اضغط Run this query: الملف ما يمسح غير إعلانات التذكير اللي هو نزّلها.
-- تشغيله مرة ثانية ما يضر.
--
-- شلون يشتغل: كل ساعة تشوف القاعدة المواعيد اللي بلوحة المشرف. إذا باجر امتحان لكل الدفعة وبعده ما انرسل تذكيره،
-- تنزّل إعلان «باجر امتحان …»، والإعلان يوصل إشعار مثل أي إعلان (push_trigger.sql). يوم الامتحان ينمسح الإعلان وحده.
-- امتحان الكروب الواحد ما ينزل هنا، لأن الإعلان يوصل للكل: يرسله tools/push_send.mjs لكروبه بس.

-- ===== 1) الجدولة داخل القاعدة =====
create extension if not exists pg_cron with schema pg_catalog;
do $$ begin
    grant usage on schema cron to postgres;
    grant all privileges on all tables in schema cron to postgres;
exception when others then null;   -- الصلاحيات موجودة من قبل
end $$;

-- ===== 2) الدوال =====
-- '14:30' ← '2:30 م'
create or replace function exam_clock(t text) returns text
language sql immutable set search_path = public as $$
    select case when t ~ '^([01]?[0-9]|2[0-3]):[0-5][0-9]' then
        to_char(left(t, 5)::time, 'FMHH12:MI') || case when left(t, 5)::time < '12:00' then ' ص' else ' م' end end;
$$;

create or replace function exam_reminders(p_now timestamptz default now()) returns integer
language plpgsql set search_path = public as $$
declare
    from_hour constant integer := 12;   -- أول ساعة للإرسال بتوقيت بغداد (12 = الظهر)
    to_hour   constant integer := 22;   -- آخر ساعة: امتحان ينضاف متأخر يوصل تذكيره بنفس الليلة
    days      constant text[] := array['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    months    constant text[] := array['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'];
    here      timestamp := p_now at time zone 'Asia/Baghdad';
    tomorrow  date := here::date + 1;
    sent      jsonb;                    -- السجل: {"المادة|نظري أو عملي|الكروب|التاريخ": بصمة النص}
    fresh     jsonb := '[]';
    keep      text[] := '{}';
    r         record;
    k         text;
    ann       text;
    head      text;
    txt       text;
begin
    insert into settings (key, value) values ('exam_sent', '{}') on conflict (key) do nothing;
    -- القفل يمنع إرسال نفس التذكير مرتين
    select coalesce(value, '{}') into sent from settings where key = 'exam_sent' for update;
    select coalesce(jsonb_object_agg(e.key, e.value), '{}') into sent
        from jsonb_each(sent) e where right(e.key, 10) >= to_char(here, 'YYYY-MM-DD');

    for r in
        select x.e, s.name as subject, h.name as hall
        from settings t
        cross join lateral jsonb_array_elements(case when jsonb_typeof(t.value) = 'array' then t.value else '[]' end) as x(e)
        join subjects s on s.id = x.e->>'subject_id'
        left join halls h on h.id = x.e->>'hall_id'
        where t.key = 'exams' and x.e->>'date' = to_char(tomorrow, 'YYYY-MM-DD') and coalesce(x.e->>'group_id', '') = ''
    loop
        k := concat_ws('|', r.e->>'subject_id', coalesce(r.e->>'kind', ''), '', r.e->>'date');
        ann := 'exam-' || (r.e->>'date') || '-' || left(md5(k), 8);
        head := 'باجر ' || case when r.e->>'type' = 'كوز' then 'كوز ' else 'امتحان ' end || r.subject
            || coalesce(' (' || nullif(r.e->>'kind', '') || ')', '');
        txt := concat_ws('، ',
            'امتحان ' || nullif(nullif(r.e->>'type', ''), 'كوز'),
            days[extract(dow from tomorrow)::integer + 1] || ' ' || extract(day from tomorrow)::integer || ' ' || months[extract(month from tomorrow)::integer],
            'الساعة ' || exam_clock(r.e->>'time') || coalesce(' إلى ' || exam_clock(r.e->>'end'), ''),
            r.hall) || '.' || coalesce(E'\nالمطلوب: ' || nullif(r.e->>'note', ''), '');
        keep := keep || ann;

        if not sent ? k then
            if extract(hour from here) between from_hour and to_hour then
                fresh := fresh || jsonb_build_object('id', ann, 'title', head, 'body', txt);
                sent := sent || jsonb_build_object(k, md5(head || txt));
            end if;
        elsif length(sent->>k) = 32 and sent->>k <> md5(head || txt) then
            -- تغيّرت الساعة أو القاعة بعد التذكير: نصحح الإعلان بمكانه، بدون إشعار جديد
            update announcements set title = head, body = txt where id = ann;
            sent := sent || jsonb_build_object(k, md5(head || txt));
        end if;
    end loop;

    -- كل التذكيرات الجديدة بأمر واحد، حتى تنطلب دالة الإشعارات مرة وحدة
    if jsonb_array_length(fresh) > 0 then
        insert into announcements (id, title, body)
            select f.id, f.title, f.body from jsonb_to_recordset(fresh) as f(id text, title text, body text)
            on conflict (id) do nothing;
    end if;
    -- تذكير وصل يوم امتحانه، أو انلغى امتحانه أو تأجل: ينمسح إعلانه
    delete from announcements where id like 'exam-____-__-__-%' and id <> all (keep);
    update settings set value = sent where key = 'exam_sent' and value is distinct from sent;
    return jsonb_array_length(fresh);
end $$;

-- ما يشغّلها غير القاعدة نفسها
revoke all on function exam_reminders(timestamptz) from public, anon, authenticated;
revoke all on function exam_clock(text) from public, anon, authenticated;

-- ===== 3) التشغيل كل ساعة =====
insert into settings (key, value) values ('exam_sent', '{}') on conflict (key) do nothing;
select cron.schedule('exam-reminders', '0 * * * *', 'select public.exam_reminders()');

-- للإيقاف بأي وقت: select cron.unschedule('exam-reminders');

-- ===== النتيجة =====
select case when j.active then 'تمام، التذكير شغّال' else 'المهمة موقوفة' end as "الحالة",
    (select count(*) from settings t
        cross join lateral jsonb_array_elements(case when jsonb_typeof(t.value) = 'array' then t.value else '[]' end) as x(e)
        where t.key = 'exams' and x.e->>'date' > to_char(now() at time zone 'Asia/Baghdad', 'YYYY-MM-DD')) as "امتحانات جاية"
from cron.job j where j.jobname = 'exam-reminders';
