-- CTE — التنبيهات (شغّله مرة وحدة من Supabase ← SQL Editor ← New query ← Run)
-- push_subs: اشتراكات التنبيهات (عنوان يصدره متصفح الطالب + الكروب + اللغة، بدون اسم).
-- secrets: مفاتيح سرية للخادم. الجدولين بدون أي سياسة قراءة، فما يقراهن غير المفتاح السري.

create table if not exists push_subs (
    endpoint   text primary key,
    p256dh     text not null,
    auth       text not null,
    grp        text,
    lang       text not null default 'ar',
    created_at timestamptz not null default now(),
    seen_at    timestamptz not null default now()
);
alter table push_subs enable row level security;

create table if not exists secrets (
    key   text primary key,
    value text not null
);
alter table secrets enable row level security;

-- الطالب يسجّل اشتراكه أو يلغيه عن طريق هاي الدوال فقط (ما يكدر يقرا اشتراكات غيره)
create or replace function push_save(e text, k text, a text, g text default null, l text default 'ar')
returns void language plpgsql security definer set search_path = public as $$
begin
    if e !~ '^https://' or length(e) > 1000 or length(k) > 200 or length(a) > 100 then
        raise exception 'bad subscription';
    end if;
    insert into push_subs (endpoint, p256dh, auth, grp, lang)
    values (e, k, a, left(g, 64), case when l = 'en' then 'en' else 'ar' end)
    on conflict (endpoint) do update
        set p256dh = excluded.p256dh, auth = excluded.auth, grp = excluded.grp, lang = excluded.lang, seen_at = now();
end $$;

create or replace function push_drop(e text)
returns void language sql security definer set search_path = public as $$
    delete from push_subs where endpoint = e;
$$;

grant execute on function push_save(text, text, text, text, text) to anon, authenticated;
grant execute on function push_drop(text) to anon, authenticated;
