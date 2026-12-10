-- login_push.sql — إشعار للمشرف لمن طالب يدخل التطبيق لأول مرة
-- شغّله مرة وحدة من Supabase ← SQL Editor (بعد logins.sql و push.sql و push_trigger.sql)

-- 1) نعلّم اشتراك تنبيهات المشرف (يتسجل من التطبيق تلقائيًا لمن المشرف يفتح صفحة الكروبات والأسماء)
alter table push_subs add column if not exists admin boolean not null default false;
create or replace function push_admin(e text) returns void
language plpgsql security definer set search_path = public as $$
begin
    if not is_admin() then raise exception 'not admin'; end if;
    update push_subs set admin = true where endpoint = e;
end $$;
revoke all on function push_admin(text) from public;
grant execute on function push_admin(text) to authenticated;

-- 2) كل دخول جديد ينتظر إشعار، واللي قبل هسه نعتبرهم منبَّهين
alter table logins add column if not exists notified boolean not null default false;
update logins set notified = true where notified = false;

-- 3) أول ما ينضاف دخول، نشغّل نفس دالة التنبيهات
drop trigger if exists push_on_login on logins;
create trigger push_on_login after insert on logins for each statement execute function notify_push();
