-- logins.sql — سجل دخول الطلاب (منو دخل ومتى)
-- ما ينحفظ الاسم نفسه: ينحفظ «بصمة» SHA-256 من الاسم اللي كتبه الطالب، والمشرف يطابقها ويا القائمة المشفرة على جهازه.
-- شغّله مرة وحدة من Supabase ← SQL Editor.

create table if not exists logins (
    h        text primary key,                 -- بصمة الاسم
    g        text not null,                    -- الكروب
    first_at timestamptz not null default now(),
    last_at  timestamptz not null default now(),
    n        int not null default 1            -- عدد الزيارات (زيارة جديدة كل 30 دقيقة أو أكثر)
);
alter table logins enable row level security;
drop policy if exists "admin read" on logins;
create policy "admin read" on logins for select to authenticated using (is_admin());
drop policy if exists "admin delete" on logins;
create policy "admin delete" on logins for delete to authenticated using (is_admin());

create or replace function log_login(p_h text, p_g text) returns void
language plpgsql security definer set search_path = public as $$
begin
    if p_h is null or p_h !~ '^[0-9a-f]{64}$' or not exists (select 1 from groups where id = p_g) then return; end if;
    if not exists (select 1 from logins where h = p_h) and (select count(*) from logins) >= 1000 then return; end if;
    insert into logins as l (h, g) values (p_h, p_g)
    on conflict (h) do update set g = excluded.g, last_at = now(),
        n = l.n + case when l.last_at < now() - interval '30 minutes' then 1 else 0 end;
end $$;
revoke all on function log_login(text, text) from public;
grant execute on function log_login(text, text) to anon, authenticated;
