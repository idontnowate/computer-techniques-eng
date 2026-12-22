-- CTE — يشغّل دالة التنبيهات (Edge Function باسم push) أول ما تنضاف محاضرة أو إعلان
-- شغّله مرة وحدة من SQL Editor بعد ما تنزّل الدالة
create extension if not exists pg_net with schema extensions;

create or replace function notify_push() returns trigger
language plpgsql security definer set search_path = public as $$
begin
    perform net.http_post(
        url := 'https://elkcqrlyodvxaybzewax.supabase.co/functions/v1/push',
        body := '{}'::jsonb,
        headers := '{"Content-Type": "application/json"}'::jsonb,
        timeout_milliseconds := 60000   -- الدالة تاخذ كم ثانية حتى ترسل لكل الأجهزة، والمهلة الافتراضية قصيرة وتقطعها بالنص
    );
    return null;
end $$;

drop trigger if exists push_on_lecture on lectures;
create trigger push_on_lecture after insert on lectures for each statement execute function notify_push();
drop trigger if exists push_on_announcement on announcements;
create trigger push_on_announcement after insert on announcements for each statement execute function notify_push();
