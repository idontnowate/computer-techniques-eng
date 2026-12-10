-- terms.sql — تسجيل موافقة الطالب على إخلاء المسؤولية ويا سجل الدخول
-- يضيف وقت الموافقة ورقم نسخة النص لجدول logins، ويحدّث log_login حتى يستلمهم.
-- شغّله مرة وحدة من Supabase ← SQL Editor (بعد logins.sql).

alter table logins add column if not exists agreed_at timestamptz;
alter table logins add column if not exists agreed_v  smallint;

drop function if exists log_login(text, text);
create or replace function log_login(p_h text, p_g text, p_a timestamptz default null, p_v smallint default null) returns void
language plpgsql security definer set search_path = public as $$
declare a timestamptz; v smallint;
begin
    if p_h is null or p_h !~ '^[0-9a-f]{64}$' or not exists (select 1 from groups where id = p_g) then return; end if;
    if not exists (select 1 from logins where h = p_h) and (select count(*) from logins) >= 1000 then return; end if;
    -- نقبل وقت موافقة معقول بس، ونسخة نص بين 1 و 100
    if p_a is not null and p_a between now() - interval '400 days' and now() + interval '1 day' and p_v between 1 and 100 then
        a := p_a; v := p_v;
    end if;
    insert into logins as l (h, g, agreed_at, agreed_v) values (p_h, p_g, a, v)
    on conflict (h) do update set g = excluded.g, last_at = now(),
        n = l.n + case when l.last_at < now() - interval '30 minutes' then 1 else 0 end,
        -- تتحدث الموافقة بس إذا وافق على نسخة أحدث من المحفوظة
        agreed_at = case when excluded.agreed_v is not null and (l.agreed_v is null or excluded.agreed_v > l.agreed_v) then excluded.agreed_at else l.agreed_at end,
        agreed_v  = case when excluded.agreed_v is not null and (l.agreed_v is null or excluded.agreed_v > l.agreed_v) then excluded.agreed_v  else l.agreed_v  end;
end $$;
revoke all on function log_login(text, text, timestamptz, smallint) from public;
grant execute on function log_login(text, text, timestamptz, smallint) to anon, authenticated;
