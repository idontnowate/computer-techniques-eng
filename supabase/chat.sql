-- chat.sql — المحادثة: قسم عام لكل الكروبات، وقسم لكل كروب معزول عن غيره (مثلاً A1 ما يشوف رسائل A4).
--
-- الخيارات: رد، تفاعلات، تعديل، حذف، تثبيت، تصويت، صور، رسائل صوتية، إعادة توجيه، بحث، منو شاف، منو متصل،
-- عدّاد غير المقروء، بلاغات، وتحكم المشرف بكل قسم.
--
-- العزل بالقاعدة نفسها، مو بالتطبيق بس: الجداول مقفولة (RLS بدون سياسات للطلاب)، وكل شي يمر بدوال تتحقق من
-- «مفتاح المحادثة» السري لكل طالب وتسمح بس بالقسم العام وقسم كروبه. المفتاح ينحسب على جهاز الطالب من اسمه ورمزه
-- الشخصي (names.js)، والقاعدة تحفظ بس بصمته SHA-256 ويا كروبه واسمه اللي يظهر بالرسائل. المشرف يشوف كل الأقسام.
--
-- الخطوات:
--   1) شغّل هذا الملف كامل مرة وحدة من Supabase ← SQL Editor. ينعاد بأمان، وما يمسح أي رسالة،
--      ونسخ التطبيق القديمة تبقى تشتغل وياه.
--   2) أول مرة بس: بالتطبيق، لوحة المشرف ← الكروبات والأسماء ← افتح القائمة بكلمة مرور المشرف ← «تجهيز المحادثة».
--      هذا يحسب مفاتيح كل الطلاب على جهازك ويرفع بصماتها بس. لمن تضيف طالب أو تغيّر رمز، تتحدث تلقائياً.

create extension if not exists pgcrypto with schema extensions;

-- ===== الجداول =====
-- بصمات مفاتيح المحادثة (للمشرف بس). الطالب ممكن إله بصمتين (اسمه الكامل، وأول ثلاث أسماء)، و p يجمعهن بشخص واحد
create table if not exists chat_keys (
    h          text primary key,                                   -- SHA-256 لمفتاح المحادثة (hex)
    g          text not null references groups(id) on delete cascade,
    name       text not null,                                      -- الاسم اللي يظهر ويا الرسائل
    is_admin   boolean not null default false,
    updated_at timestamptz not null default now()
);
alter table chat_keys add column if not exists p text;
create index if not exists chat_keys_p on chat_keys (p) where p is not null;

create table if not exists chat_messages (
    id         bigint generated always as identity primary key,
    room       text not null,                                      -- 'all' أو رقم الكروب
    g          text,                                               -- كروب المرسل
    name       text not null,
    body       text not null,
    sender     text not null,                                      -- المرسل (ما يرجع للطلاب)
    created_at timestamptz not null default now()
);
alter table chat_messages
    add column if not exists kind      text not null default 'text',   -- text / image / voice / poll
    add column if not exists meta      jsonb,                          -- قياس الصورة ومصغّرتها، مدة الصوت وموجته، خيارات التصويت
    add column if not exists reply_to  bigint,
    add column if not exists cid       text,                           -- رقم من جهاز المرسل: الإعادة ما تكرر الرسالة
    add column if not exists adm       boolean not null default false,
    add column if not exists edited_at timestamptz,
    add column if not exists pinned_at timestamptz,
    add column if not exists gone      boolean not null default false, -- محذوفة: يبقى رقمها بس حتى تختفي من كل الأجهزة
    add column if not exists pushed    boolean not null default false, -- انرسل إشعارها
    add column if not exists rev       bigint not null default 0;      -- رقم آخر تغيير: الجهاز يطلب بس اللي تغيّر بعد آخر رقم عنده
alter table chat_messages drop constraint if exists chat_messages_body_check;
alter table chat_messages add constraint chat_messages_body_check check (char_length(body) <= 2000);
create index if not exists chat_messages_room_id on chat_messages (room, id);
create index if not exists chat_messages_room_rev on chat_messages (room, rev);
create index if not exists chat_messages_sender_t on chat_messages (sender, created_at);
create index if not exists chat_messages_pins on chat_messages (room, pinned_at) where pinned_at is not null;
create unique index if not exists chat_messages_cid on chat_messages (sender, cid) where cid is not null;

create table if not exists chat_react (                            -- تفاعل واحد لكل شخص على الرسالة
    msg bigint not null references chat_messages(id) on delete cascade,
    p   text not null, n text not null, g text, r text not null,
    at  timestamptz not null default now(),
    primary key (msg, p)
);
create table if not exists chat_votes (
    msg bigint not null references chat_messages(id) on delete cascade,
    p   text not null, o smallint not null, n text not null, g text,
    at  timestamptz not null default now(),
    primary key (msg, p, o)
);
create table if not exists chat_seen (                             -- وين وصل كل شخص بكل قسم، وآخر مرة كان فاتحه
    room text not null, p text not null, n text not null, g text,
    last_id bigint not null default 0,
    at   timestamptz,
    hide boolean not null default false,                           -- مطفّي علامة القراءة من إعداداته
    primary key (room, p)
);
alter table chat_seen add column if not exists away boolean not null default false;   -- طلع من القسم، فالرسالة الجاية توصله إشعار
create table if not exists chat_media (                            -- الصور والصوت (مضغوطة من الجهاز قبل الرفع)
    msg bigint primary key references chat_messages(id) on delete cascade,
    mime text not null, data bytea not null, n int not null,
    at  timestamptz not null default now()
);
alter table chat_media alter column data set storage external;
create index if not exists chat_media_at on chat_media (at);
create table if not exists chat_meter (day date primary key, n bigint not null default 0);   -- كم انسحب من الصور والصوت باليوم
create table if not exists chat_rate (p text not null, slot timestamptz not null, n int not null default 1, primary key (p, slot));
create table if not exists chat_rooms (                            -- إعدادات كل قسم (المشرف)
    room  text primary key,
    post  text not null default 'all' check (post in ('all', 'admin')),   -- منو يكتب
    media boolean not null default true,                                  -- الصور والصوت
    slow  int not null default 0 check (slow between 0 and 3600),         -- ثواني بين رسالة ورسالة لكل طالب
    about text check (char_length(about) <= 300)
);
create table if not exists chat_bans (p text primary key, until timestamptz not null, n text, g text, at timestamptz not null default now());
create table if not exists chat_reports (
    msg bigint not null references chat_messages(id) on delete cascade,
    p   text not null, n text not null, g text, why text,
    at  timestamptz not null default now(),
    primary key (msg, p)
);
create table if not exists chat_subs (                             -- إشعارات المحادثة لكل جهاز (عنوانه نفسه اللي بجدول push_subs)
    e    text primary key, p text not null, g text,
    adm  boolean not null default false,
    mode text not null default 'all' check (mode in ('all', 'me')), -- كل الرسائل، أو بس الردود والإشارات إلي
    off  text[] not null default '{}',                              -- الأقسام المكتومة
    sent jsonb not null default '{}',                               -- آخر إشعار لكل قسم
    at   timestamptz not null default now()
);
do $$ begin   -- الجهاز اللي يطفّي الإشعارات أو ينتهي عنوانه ينشال من هنا وحده
    if to_regclass('public.push_subs') is not null and not exists (select 1 from pg_constraint where conname = 'chat_subs_e_fkey') then
        delete from chat_subs s where not exists (select 1 from push_subs u where u.endpoint = s.e);
        alter table chat_subs add constraint chat_subs_e_fkey foreign key (e) references push_subs (endpoint) on delete cascade;
    end if;
end $$;

-- كل الجداول مقفولة على الطلاب. المشرف (من لوحة المشرف) يدير المفاتيح ويقرا الرسائل
alter table chat_keys enable row level security;
alter table chat_messages enable row level security;
alter table chat_react enable row level security;
alter table chat_votes enable row level security;
alter table chat_seen enable row level security;
alter table chat_media enable row level security;
alter table chat_meter enable row level security;
alter table chat_rate enable row level security;
alter table chat_rooms enable row level security;
alter table chat_bans enable row level security;
alter table chat_reports enable row level security;
alter table chat_subs enable row level security;
drop policy if exists "admin all" on chat_keys;
create policy "admin all" on chat_keys for all to authenticated using (is_admin()) with check (is_admin());
drop policy if exists "admin read" on chat_messages;
create policy "admin read" on chat_messages for select to authenticated using (is_admin());
drop policy if exists "admin delete" on chat_messages;
create policy "admin delete" on chat_messages for delete to authenticated using (is_admin());

-- ===== رقم التغيير =====
-- قفل لكل قسم قبل ما ينعطى الرقم: الأرقام تنحفظ بنفس ترتيبها، فما يفوت الجهاز أي تغيير
create sequence if not exists chat_rev;
update chat_messages set rev = id where rev = 0;
select setval('chat_rev', greatest((select coalesce(max(greatest(rev, id)), 0) from chat_messages), (select last_value from chat_rev), 1));
create or replace function chat_lock(p_room text) returns void
language sql volatile security definer set search_path = public as $$ select pg_advisory_xact_lock(7210, hashtext(p_room)); $$;
create or replace function chat_bump() returns trigger
language plpgsql security definer set search_path = public as $$
begin
    if tg_op = 'UPDATE' and (new.sender is distinct from old.sender or new.pushed is distinct from old.pushed) then return new; end if;   -- تغييرات داخلية ما تهم الأجهزة
    perform chat_lock(new.room);
    new.rev := nextval('chat_rev');
    return new;
end $$;
drop trigger if exists chat_bump on chat_messages;
create trigger chat_bump before insert or update on chat_messages for each row execute function chat_bump();

-- ===== دوال داخلية =====
create or replace function chat_who(p_key text) returns chat_keys
language sql stable security definer set search_path = public as $$
    select * from chat_keys
    where h = encode(extensions.digest(convert_to(coalesce(p_key, ''), 'UTF8'), 'sha256'), 'hex')
    limit 1;
$$;
-- صاحب المفتاح إذا مسموحله هذا القسم، وإلا خطأ
create or replace function chat_in(p_key text, p_room text) returns chat_keys
language plpgsql stable security definer set search_path = public as $$
declare k chat_keys;
begin
    k := chat_who(p_key);
    if k.h is null then raise exception 'chat: unknown key' using errcode = '28000'; end if;
    if p_room is null or not (p_room = 'all' or p_room = k.g or (k.is_admin and exists (select 1 from groups where id = p_room))) then
        raise exception 'chat: room not allowed' using errcode = '42501';
    end if;
    k.p := coalesce(k.p, k.h);
    return k;
end $$;
-- رسالة موجودة ومسموح لصاحب المفتاح يشوفها
create or replace function chat_msg(p_key text, p_id bigint) returns chat_messages
language plpgsql stable security definer set search_path = public as $$
declare m chat_messages;
begin
    if (chat_who(p_key)).h is null then raise exception 'chat: unknown key' using errcode = '28000'; end if;
    select * into m from chat_messages where id = p_id and not gone;
    if m.id is null then raise exception 'chat: gone' using errcode = 'P0002'; end if;
    perform chat_in(p_key, m.room);
    return m;
end $$;
-- حد للحركات السريعة (تفاعل، تصويت، بحث...): 90 بالدقيقة لكل شخص
create or replace function chat_tap(p_p text, p_max int default 90) returns void
language plpgsql volatile security definer set search_path = public as $$
declare c int;
begin
    insert into chat_rate as r (p, slot) values (p_p, date_trunc('minute', now())) on conflict (p, slot) do update set n = r.n + 1 returning r.n into c;
    if c > p_max then raise exception 'chat: slow down' using errcode = '53400'; end if;
end $$;
create or replace function chat_ms(t timestamptz) returns bigint
language sql stable set search_path = public as $$ select (extract(epoch from t) * 1000)::bigint; $$;
-- رقم مستعار ثابت لكل شخص: يميّز اثنين بنفس الاسم، وما ينعرف منه المفتاح ولا بصمته
create or replace function chat_alias(p_p text) returns text
language sql immutable set search_path = public as $$ select left(encode(extensions.digest(convert_to('u:' || p_p, 'UTF8'), 'sha256'), 'hex'), 10); $$;
-- البحث ما يفرّق بين الهمزات والتاء المربوطة، وما يهتم بالتشكيل
create or replace function chat_norm(t text) returns text
language sql immutable set search_path = public as $$
    select translate(regexp_replace(lower(coalesce(t, '')), '[\u064B-\u0652\u0670\u0640]', '', 'g'), 'أإآٱىةؤئ', 'اااايهوي');
$$;
-- الرسالة مثل ما توصل للجهاز. الحقول الفارغة ما تنرسل حتى يبقى الرد صغير
create or replace function chat_json(m chat_messages, me text) returns jsonb
language sql stable security definer set search_path = public as $$
    select case when m.gone then jsonb_build_object('id', m.id, 'rv', m.rev, 'd', 1) else jsonb_strip_nulls(jsonb_build_object(
        'id', m.id, 'rv', m.rev, 't', chat_ms(m.created_at), 'n', m.name, 'g', m.g, 'u', chat_alias(m.sender),
        'me', case when m.sender = me then 1 end, 'c', case when m.sender = me then m.cid end, 'a', case when m.adm then 1 end,
        'k', nullif(m.kind, 'text'), 'b', m.body, 'm', m.meta,
        'e', case when m.edited_at is not null then 1 end, 'p', case when m.pinned_at is not null then 1 end,
        're', case when m.reply_to is not null then coalesce((
            select jsonb_strip_nulls(jsonb_build_object('id', q.id, 'n', q.name, 'g', q.g, 'u', chat_alias(q.sender), 'me', case when q.sender = me then 1 end,
                'k', nullif(q.kind, 'text'), 'b', left(q.body, 140), 'w', q.meta -> 'd'))
            from chat_messages q where q.id = m.reply_to and not q.gone), jsonb_build_object('id', m.reply_to, 'd', 1)) end,
        'x', (select jsonb_object_agg(z.r, z.c) from (select r, count(*) c from chat_react where msg = m.id group by r) z),
        'y', (select r from chat_react where msg = m.id and p = me),
        'v', case when m.kind = 'poll' then jsonb_build_object(
            'c', (select coalesce(jsonb_object_agg(z.o, z.c), '{}'::jsonb) from (select o, count(*) c from chat_votes where msg = m.id group by o) z),
            'y', (select coalesce(jsonb_agg(o order by o), '[]'::jsonb) from chat_votes where msg = m.id and p = me),
            'n', (select count(distinct p) from chat_votes where msg = m.id)) end)) end;
$$;
create or replace function chat_banned(p_p text) returns timestamptz
language sql stable security definer set search_path = public as $$ select until from chat_bans where p = p_p and until > now(); $$;
-- هل الرسالة تخصني: أشار إلي بالاسم، أو رد على رسالتي
create or replace function chat_mine(m chat_messages, me text, my_name text) returns boolean
language sql stable security definer set search_path = public as $$
    select coalesce(m.meta -> 'at' ? my_name, false) or exists (select 1 from chat_messages q where q.id = m.reply_to and q.sender = me);
$$;
-- تنظيف خفيف كل فترة: المحذوف القديم، والصور والصوت الأقدم من 60 يوم أو الزايدة عن 120 ميغا (حتى القاعدة ما تمتلئ)
create or replace function chat_clean() returns void
language plpgsql volatile security definer set search_path = public as $$
begin
    delete from chat_messages where id in (select id from chat_messages where gone and created_at < now() - interval '30 days' order by id limit 500);
    delete from chat_media where at < now() - interval '60 days';
    delete from chat_media where msg in (select msg from (select msg, sum(n) over (order by at desc, msg desc) s from chat_media) z where s > 120 * 1024 * 1024);
    delete from chat_rate where slot < now() - interval '2 days';
    delete from chat_meter where day < current_date - 40;
    delete from chat_bans where until < now();
end $$;

-- ===== دوال التطبيق =====
-- اسمي وكروبي والأقسام المسموحة إلي
create or replace function chat_me(p_key text)
returns table (g text, name text, is_admin boolean, rooms text[])
language plpgsql stable security definer set search_path = public as $$
declare k chat_keys;
begin
    k := chat_who(p_key);
    if k.h is null then return; end if;
    return query select k.g, k.name, k.is_admin,
        case when k.is_admin then array['all']::text[] || array(select x.id from groups x order by x.id)
             else array['all', k.g]::text[] end;
end $$;

-- قائمة الأقسام: آخر رسالة بكل قسم، وكم رسالة ما مقروءة، ومنو متصل. وتجمع مفتاحي الطالب بشخص واحد
create or replace function chat_home(p_key text, p_alt text default null)
returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare k chat_keys; o chat_keys; me text; old text[]; r text; res jsonb := '[]'; l chat_messages; my bigint; un int; rooms text[];
begin
    k := chat_who(p_key);
    if k.h is null then raise exception 'chat: unknown key' using errcode = '28000'; end if;
    me := coalesce(k.p, k.h);
    if coalesce(p_alt, '') <> '' then
        o := chat_who(p_alt);
        if o.h is not null and o.h <> k.h and o.g = k.g and o.name = k.name and (k.p is null or o.p is distinct from k.p) then
            old := array[me, coalesce(o.p, o.h)];
            me := least(old[1], old[2]);
            update chat_keys set p = me where h in (k.h, o.h) or p = any(old);
            update chat_messages set sender = me where sender = any(old) and sender <> me;
            insert into chat_react (msg, p, n, g, r, at) select z.msg, me, z.n, z.g, z.r, z.at from chat_react z where z.p = any(old) and z.p <> me on conflict do nothing;
            insert into chat_votes (msg, p, o, n, g, at) select z.msg, me, z.o, z.n, z.g, z.at from chat_votes z where z.p = any(old) and z.p <> me on conflict do nothing;
            insert into chat_seen as s (room, p, n, g, last_id, at, hide) select z.room, me, z.n, z.g, z.last_id, z.at, z.hide from chat_seen z where z.p = any(old) and z.p <> me
                on conflict (room, p) do update set last_id = greatest(s.last_id, excluded.last_id);
            insert into chat_bans (p, until, n, g, at) select me, z.until, z.n, z.g, z.at from chat_bans z where z.p = any(old) and z.p <> me on conflict do nothing;
            update chat_subs set p = me where p = any(old);
            delete from chat_react where p = any(old) and p <> me; delete from chat_votes where p = any(old) and p <> me;
            delete from chat_seen where p = any(old) and p <> me; delete from chat_bans where p = any(old) and p <> me;
        end if;
    end if;
    rooms := case when k.is_admin then array['all']::text[] || array(select x.id from groups x order by x.id) else array['all', k.g]::text[] end;
    foreach r in array rooms loop
        select * into l from chat_messages m where m.room = r and not m.gone order by m.id desc limit 1;
        select s.last_id into my from chat_seen s where s.room = r and s.p = me;
        if my is null then   -- أول مرة: اللي مكتوب قبل ما ينحسب غير مقروء
            my := coalesce(l.id, 0);
            insert into chat_seen (room, p, n, g, last_id) values (r, me, k.name, k.g, my) on conflict do nothing;
        end if;
        select count(*) into un from (select 1 from chat_messages m where m.room = r and m.id > my and m.sender <> me and not m.gone limit 100) z;
        res := res || jsonb_build_array(jsonb_strip_nulls(jsonb_build_object('r', r, 'un', un, 'my', my,
            'at', case when un > 0 and exists (select 1 from chat_messages m where m.room = r and m.id > my and m.sender <> me and not m.gone and chat_mine(m, me, k.name)) then 1 end,
            'mem', (select count(distinct (c.g, c.name)) from chat_keys c where r = 'all' or c.g = r),
            'on', (select count(*) from chat_seen s where s.room = r and s.at > now() - interval '80 seconds' and s.p <> me and not s.hide and not s.away),
            'l', case when l.id is not null then jsonb_strip_nulls(jsonb_build_object('id', l.id, 'n', l.name, 'u', chat_alias(l.sender), 'me', case when l.sender = me then 1 end,
                'k', nullif(l.kind, 'text'), 'b', left(l.body, 120), 'w', l.meta -> 'd', 't', chat_ms(l.created_at))) end)));
    end loop;
    return jsonb_strip_nulls(jsonb_build_object('v', 2, 'now', chat_ms(now()), 'rooms', res,
        'me', jsonb_build_object('g', k.g, 'name', k.name, 'is_admin', k.is_admin, 'rooms', to_jsonb(rooms), 'u', chat_alias(me)),
        'ban', chat_ms(chat_banned(me)), 'np', case when exists (select 1 from settings where key = 'push_chat') then 1 end,
        'rep', case when k.is_admin then (select count(distinct msg) from chat_reports) end));
end $$;

-- تحديث قسم مفتوح: اللي تغيّر بعد p_rev (جديد، تعديل، تفاعل، حذف)، أو آخر 60 رسالة إذا أول مرة. ويسجّل وين وصلت بالقراءة
create or replace function chat_sync(p_key text, p_room text, p_rev bigint default 0, p_seen bigint default null, p_hide text default null)
returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare k chat_keys; me text; cur bigint; mx bigint; my bigint; lo bigint; n int; rows jsonb; res jsonb; full_ boolean; h boolean := coalesce(p_hide, '') = '1';
begin
    k := chat_in(p_key, p_room); me := k.p;
    select max(m.id) into mx from chat_messages m where m.room = p_room;
    select s.last_id into my from chat_seen s where s.room = p_room and s.p = me;
    insert into chat_seen as s (room, p, n, g, last_id, at, hide) values (p_room, me, k.name, k.g, least(coalesce(p_seen, my, mx, 0), coalesce(mx, 0)), now(), h)
        on conflict (room, p) do update set last_id = greatest(s.last_id, excluded.last_id), at = now(), n = excluded.n, g = excluded.g, hide = excluded.hide, away = false
        where s.at is null or s.away or s.at < now() - interval '40 seconds' or s.hide <> excluded.hide or (p_seen is not null and s.last_id < excluded.last_id);
    -- رقم آخر تغيير ينقرا قبل الرسائل: إذا وصلت رسالة بينهن، تنرسل مرتين أحسن ما تفوت
    select coalesce(max(m.rev), 0) into cur from chat_messages m where m.room = p_room;
    full_ := coalesce(p_rev, 0) <= 0 or p_rev > cur;
    if not full_ and p_rev < cur then
        select count(*), max(z.rev), jsonb_agg(chat_json(z, me) order by z.id) into n, cur, rows
            from (select m.* from chat_messages m where m.room = p_room and m.rev > p_rev order by m.rev limit 201) z;
        if n > 200 then full_ := true; rows := null; select coalesce(max(m.rev), 0) into cur from chat_messages m where m.room = p_room; end if;
    end if;
    if full_ then
        select min(z.id), jsonb_agg(chat_json(z, me) order by z.id) into lo, rows from (select m.* from chat_messages m where m.room = p_room and not m.gone order by m.id desc limit 60) z;
    end if;
    res := jsonb_build_object('rev', cur, 'on', (select count(*) from chat_seen s where s.room = p_room and s.at > now() - interval '80 seconds' and s.p <> me and not s.hide and not s.away),
        'top', case when not h then (select max(s.last_id) from chat_seen s where s.room = p_room and s.p <> me and s.at is not null and not s.hide) end,
        'set', (select jsonb_build_object('post', c.post, 'media', c.media, 'slow', c.slow, 'about', c.about) from chat_rooms c where c.room = p_room),
        'ban', chat_ms(chat_banned(me)));
    if full_ then res := res || jsonb_build_object('full', 1, 'my', my, 'msgs', coalesce(rows, '[]'::jsonb), 'old', case when exists (select 1 from chat_messages m where m.room = p_room and not m.gone and m.id < lo) then 1 end);
    elsif rows is not null then res := res || jsonb_build_object('msgs', rows); end if;
    if rows is not null or full_ then
        res := res || jsonb_build_object('pins', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', z.id, 'n', z.name, 'k', nullif(z.kind, 'text'), 'b', left(z.body, 140), 'w', z.meta -> 'd')) order by z.pinned_at desc)
            from (select m.* from chat_messages m where m.room = p_room and m.pinned_at is not null and not m.gone order by m.pinned_at desc limit 10) z), '[]'::jsonb));
    end if;
    return jsonb_strip_nulls(res);
end $$;

-- طلع من القسم أو طفّت شاشته: ما ينحسب متصل، والرسالة الجاية توصله إشعار مباشرة
create or replace function chat_left(p_key text, p_room text, p_seen bigint default null)
returns void
language plpgsql volatile security definer set search_path = public as $$
declare k chat_keys;
begin
    k := chat_in(p_key, p_room);
    update chat_seen set away = true, last_id = greatest(last_id, least(coalesce(p_seen, 0), coalesce((select max(id) from chat_messages where room = p_room), 0))) where room = p_room and p = k.p;
end $$;

-- صفحة من الرسائل: الأقدم من رقم (-1)، أو الأحدث منه (1)، أو حواليه (0) للقفز لرسالة قديمة
create or replace function chat_page(p_key text, p_room text, p_id bigint, p_dir int default -1)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare k chat_keys; rows jsonb; lo bigint; hi bigint;
begin
    k := chat_in(p_key, p_room);
    select min(z.id), max(z.id), jsonb_agg(chat_json(z, k.p) order by z.id) into lo, hi, rows from (
        (select m.* from chat_messages m where p_dir <= 0 and m.room = p_room and not m.gone and m.id < p_id order by m.id desc limit case when p_dir = 0 then 30 else 50 end)
        union all
        (select m.* from chat_messages m where p_dir >= 0 and m.room = p_room and not m.gone and (m.id > p_id or (p_dir = 0 and m.id = p_id)) order by m.id limit case when p_dir = 0 then 31 else 50 end)
    ) z;
    return jsonb_strip_nulls(jsonb_build_object('msgs', coalesce(rows, '[]'::jsonb),
        'old', case when exists (select 1 from chat_messages m where m.room = p_room and not m.gone and m.id < coalesce(lo, p_id)) then 1 end,
        'new', case when exists (select 1 from chat_messages m where m.room = p_room and not m.gone and m.id > coalesce(hi, p_id)) then 1 end));
end $$;

-- هل مسموح لهذا الشخص يرسل بهذا القسم هسه
create or replace function chat_may(k chat_keys, p_room text, p_media boolean) returns void
language plpgsql stable security definer set search_path = public as $$
declare s chat_rooms;
begin
    if chat_banned(k.p) is not null then raise exception 'chat: banned' using errcode = '42501'; end if;
    if (select count(*) from chat_messages m where m.sender = k.p and m.created_at > now() - interval '20 seconds') >= 12 then raise exception 'chat: slow down' using errcode = '53400'; end if;
    if p_media and (select count(*) from chat_messages m where m.sender = k.p and m.kind in ('image', 'voice') and m.created_at > now() - interval '1 hour') >= 30 then raise exception 'chat: slow down' using errcode = '53400'; end if;
    if k.is_admin then return; end if;
    select * into s from chat_rooms c where c.room = p_room;
    if s.room is null then return; end if;
    if s.post = 'admin' then raise exception 'chat: admins only' using errcode = '42501'; end if;
    if p_media and not s.media then raise exception 'chat: media off' using errcode = '42501'; end if;
    if s.slow > 0 and exists (select 1 from chat_messages m where m.sender = k.p and m.room = p_room and m.created_at > now() - make_interval(secs => s.slow)) then
        raise exception 'chat: slow mode' using errcode = '53400';
    end if;
end $$;

-- إرسال: نص، أو صورة أو صوت (p_data بصيغة base64)، أو تصويت. الإعادة بنفس p_cid ترجع نفس الرسالة
create or replace function chat_post(p_key text, p_room text, p_body text default '', p_kind text default 'text', p_meta text default null, p_reply bigint default null, p_cid text default null, p_data text default null)
returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare k chat_keys; b text := btrim(coalesce(p_body, ''), E' \t\r\n'); m chat_messages; j jsonb; x jsonb; d bytea; mt text; big int; med boolean := p_kind in ('image', 'voice');
begin
    k := chat_in(p_key, p_room);
    perform chat_lock(p_room);
    if p_cid is not null then
        select * into m from chat_messages c where c.sender = k.p and c.cid = left(p_cid, 40);
        if m.id is not null then return chat_json(m, k.p); end if;
    end if;
    if p_kind not in ('text', 'image', 'voice', 'poll') then raise exception 'chat: bad kind' using errcode = '22023'; end if;
    if char_length(b) > 2000 or (b = '' and not med) then raise exception 'chat: bad length' using errcode = '22023'; end if;
    perform chat_may(k, p_room, med);
    -- نقبل من التفاصيل بس اللي نعرفه وبحدوده
    begin j := coalesce(nullif(p_meta, '')::jsonb, '{}'::jsonb); exception when others then raise exception 'chat: bad meta' using errcode = '22023'; end;
    if jsonb_typeof(j) <> 'object' or octet_length(p_meta) > 6000 then raise exception 'chat: bad meta' using errcode = '22023'; end if;
    if p_kind = 'text' then
        x := (select jsonb_agg(left(z.e, 60)) from (select e from jsonb_array_elements_text(case when jsonb_typeof(j -> 'at') = 'array' then j -> 'at' else '[]'::jsonb end) e limit 10) z);
        x := case when x is not null then jsonb_build_object('at', x) end;
    elsif p_kind = 'poll' then
        x := (select jsonb_agg(left(btrim(z.e), 100)) from (select e from jsonb_array_elements_text(case when jsonb_typeof(j -> 'o') = 'array' then j -> 'o' else '[]'::jsonb end) e where btrim(e) <> '' limit 10) z);
        if coalesce(jsonb_array_length(x), 0) < 2 or char_length(b) > 300 then raise exception 'chat: bad poll' using errcode = '22023'; end if;
        x := jsonb_build_object('o', x) || case when j ->> 'm' = '1' then '{"m":1}'::jsonb else '{}'::jsonb end || case when j ->> 's' = '1' then '{"s":1}'::jsonb else '{}'::jsonb end;
    else
        mt := j ->> 'mime';
        if mt is null or not (mt = any(case when p_kind = 'image' then array['image/jpeg', 'image/webp', 'image/png'] else array['audio/webm', 'audio/mp4', 'audio/ogg', 'audio/aac', 'audio/mpeg'] end)) then raise exception 'chat: bad kind' using errcode = '22023'; end if;
        if p_data is null or length(p_data) > 700000 then raise exception 'chat: too big' using errcode = '22023'; end if;
        begin d := decode(p_data, 'base64'); exception when others then raise exception 'chat: bad data' using errcode = '22023'; end;
        big := octet_length(d);
        if big < 40 or big > 512000 then raise exception 'chat: too big' using errcode = '22023'; end if;
        begin
            x := case when p_kind = 'image' then jsonb_build_object('w', least(greatest((j ->> 'w')::numeric::int, 1), 9999), 'h', least(greatest((j ->> 'h')::numeric::int, 1), 9999), 'n', big)
                    || case when char_length(j ->> 't') <= 3000 and j ->> 't' ~ '^data:image/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$' then jsonb_build_object('t', j ->> 't') else '{}'::jsonb end
                 else jsonb_build_object('d', least(greatest(round((j ->> 'd')::numeric, 1), 0), 600), 'n', big,
                    'w', (select coalesce(jsonb_agg(least(greatest(z.e::numeric::int, 0), 99)), '[]'::jsonb) from (select e from jsonb_array_elements_text(case when jsonb_typeof(j -> 'w') = 'array' then j -> 'w' else '[]'::jsonb end) e limit 64) z)) end;
        exception when others then raise exception 'chat: bad meta' using errcode = '22023'; end;
        if p_kind = 'voice' then b := ''; end if;
    end if;
    insert into chat_messages (room, g, name, body, sender, adm, kind, meta, cid, reply_to)
        values (p_room, k.g, k.name, b, k.p, k.is_admin, p_kind, x, left(p_cid, 40), (select q.id from chat_messages q where q.id = p_reply and q.room = p_room and not q.gone))
        returning * into m;
    if med then insert into chat_media (msg, mime, data, n) values (m.id, mt, d, big); end if;
    if med or random() < .03 then perform chat_clean(); end if;
    return chat_json(m, k.p);
end $$;

-- إعادة توجيه رسالة لقسم ثاني من أقسامي (ويا صورتها أو صوتها)
create or replace function chat_forward(p_key text, p_id bigint, p_room text, p_cid text default null)
returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare k chat_keys; q chat_messages; m chat_messages;
begin
    q := chat_msg(p_key, p_id); k := chat_in(p_key, p_room);
    perform chat_lock(p_room);
    if p_cid is not null then
        select * into m from chat_messages c where c.sender = k.p and c.cid = left(p_cid, 40);
        if m.id is not null then return chat_json(m, k.p); end if;
    end if;
    if q.kind = 'poll' then raise exception 'chat: bad kind' using errcode = '22023'; end if;
    perform chat_may(k, p_room, q.kind in ('image', 'voice'));
    insert into chat_messages (room, g, name, body, sender, adm, kind, meta, cid)
        values (p_room, k.g, k.name, q.body, k.p, k.is_admin, q.kind, (coalesce(q.meta, '{}'::jsonb) - 'at') || '{"fw":1}'::jsonb, left(p_cid, 40)) returning * into m;
    insert into chat_media (msg, mime, data, n) select m.id, f.mime, f.data, f.n from chat_media f where f.msg = q.id;
    return chat_json(m, k.p);
end $$;

-- تعديل رسالتي خلال ساعة
create or replace function chat_edit(p_key text, p_id bigint, p_body text)
returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare k chat_keys; m chat_messages; b text := btrim(coalesce(p_body, ''), E' \t\r\n');
begin
    m := chat_msg(p_key, p_id); k := chat_in(p_key, m.room);
    perform chat_tap(k.p);
    if chat_banned(k.p) is not null then raise exception 'chat: banned' using errcode = '42501'; end if;
    if char_length(b) > 2000 or (b = '' and m.kind = 'text') then raise exception 'chat: bad length' using errcode = '22023'; end if;
    perform chat_lock(m.room);
    update chat_messages set body = b, edited_at = now() where id = p_id and sender = k.p and kind in ('text', 'image') and not gone and created_at > now() - interval '1 hour' returning * into m;
    if m.id is null then raise exception 'chat: too late' using errcode = '42501'; end if;
    return chat_json(m, k.p);
end $$;

-- حذف رسالة: صاحبها، أو المشرف لأي رسالة. يختفي محتواها كله ويبقى رقمها بس
create or replace function chat_wipe(p_ids bigint[]) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
    update chat_messages set gone = true, body = '', meta = null, name = '-', kind = 'text', pinned_at = null, reply_to = null where id = any(p_ids) and not gone;
    delete from chat_media where msg = any(p_ids); delete from chat_react where msg = any(p_ids);
    delete from chat_votes where msg = any(p_ids); delete from chat_reports where msg = any(p_ids);
end $$;
create or replace function chat_delete(p_key text, p_id bigint)
returns void
language plpgsql volatile security definer set search_path = public as $$
declare k chat_keys; r text;
begin
    k := chat_who(p_key);
    if k.h is null then raise exception 'chat: unknown key' using errcode = '28000'; end if;
    select m.room into r from chat_messages m where m.id = p_id and not m.gone and (m.sender = coalesce(k.p, k.h) or k.is_admin);
    if r is null then return; end if;
    perform chat_lock(r);
    perform chat_wipe(array[p_id]);
end $$;

-- تفاعل: واحد لكل شخص. فارغ = شيل تفاعلي
create or replace function chat_react(p_key text, p_id bigint, p_r text default null)
returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare k chat_keys; m chat_messages;
begin
    m := chat_msg(p_key, p_id); k := chat_in(p_key, m.room);
    perform chat_tap(k.p);
    perform chat_lock(m.room);
    if coalesce(p_r, '') = '' then delete from chat_react where msg = p_id and p = k.p;
    elsif p_r in ('like', 'love', 'haha', 'wow', 'sad', 'done') then
        insert into chat_react (msg, p, n, g, r) values (p_id, k.p, k.name, k.g, p_r) on conflict (msg, p) do update set r = excluded.r, at = now();
    else raise exception 'chat: bad kind' using errcode = '22023'; end if;
    update chat_messages set rev = 0 where id = p_id returning * into m;
    return chat_json(m, k.p);
end $$;

-- تصويت: أرقام الخيارات مفصولة بفارزة (فارغ = سحب صوتي)
create or replace function chat_vote(p_key text, p_id bigint, p_o text default '')
returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare k chat_keys; m chat_messages; os int[];
begin
    m := chat_msg(p_key, p_id); k := chat_in(p_key, m.room);
    perform chat_tap(k.p);
    if m.kind <> 'poll' or coalesce(p_o, '') !~ '^(\d{1,2}(,\d{1,2}){0,9})?$' then raise exception 'chat: bad kind' using errcode = '22023'; end if;
    os := array(select distinct e::int from unnest(string_to_array(nullif(p_o, ''), ',')) e where e::int < jsonb_array_length(m.meta -> 'o'));
    if cardinality(os) > 1 and m.meta ->> 'm' is null then os := os[1:1]; end if;
    perform chat_lock(m.room);
    delete from chat_votes where msg = p_id and p = k.p and not (o = any(os));
    insert into chat_votes (msg, p, o, n, g) select p_id, k.p, e, k.name, k.g from unnest(os) e on conflict do nothing;
    update chat_messages set rev = 0 where id = p_id returning * into m;
    return chat_json(m, k.p);
end $$;

-- تثبيت رسالة فوق القسم (المشرف)
create or replace function chat_pin(p_key text, p_id bigint, p_on text default '1')
returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare k chat_keys; m chat_messages;
begin
    m := chat_msg(p_key, p_id); k := chat_in(p_key, m.room);
    if not k.is_admin then raise exception 'chat: admins only' using errcode = '42501'; end if;
    perform chat_lock(m.room);
    update chat_messages set pinned_at = case when p_on = '1' then now() end where id = p_id returning * into m;
    return chat_json(m, k.p);
end $$;

-- تفاصيل رسالة: منو شافها (لصاحبها أو المشرف)، ومنو تفاعل، ومنو صوّت (إلا التصويت السري)
create or replace function chat_info(p_key text, p_id bigint)
returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare k chat_keys; m chat_messages;
begin
    m := chat_msg(p_key, p_id); k := chat_in(p_key, m.room);
    perform chat_tap(k.p);
    return jsonb_strip_nulls(jsonb_build_object(
        'seen', case when m.sender = k.p or k.is_admin then (select coalesce(jsonb_agg(jsonb_build_object('n', z.n, 'g', z.g, 'u', chat_alias(z.p), 't', chat_ms(z.at)) order by z.at desc nulls last), '[]'::jsonb)
            from (select s.* from chat_seen s where s.room = m.room and s.last_id >= m.id and s.p not in (m.sender, k.p) and not s.hide and s.at is not null order by s.at desc limit 300) z) end,
        'x', (select jsonb_agg(jsonb_build_object('n', z.n, 'g', z.g, 'u', chat_alias(z.p), 'r', z.r, 'me', case when z.p = k.p then 1 end) order by z.at) from (select * from chat_react where msg = p_id order by at limit 300) z),
        'v', case when m.kind = 'poll' and m.meta ->> 's' is null then (select jsonb_agg(jsonb_build_object('n', z.n, 'g', z.g, 'u', chat_alias(z.p), 'o', z.o) order by z.at) from (select * from chat_votes where msg = p_id order by at limit 600) z) end));
end $$;

-- صورة أو صوت رسالة. وإلها سقف يومي (25 ميغا لكل شخص، و120 للكل) حتى المحادثة ما تاكل حصة التطبيق كله من الإنترنت
create or replace function chat_file(p_key text, p_id bigint)
returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare k chat_keys; m chat_messages; f chat_media; t bigint; u int;
begin
    m := chat_msg(p_key, p_id); k := chat_in(p_key, m.room);
    select * into f from chat_media where msg = p_id;
    if f.msg is null then raise exception 'chat: expired' using errcode = 'P0002'; end if;
    insert into chat_rate as r (p, slot, n) values ('f:' || k.p, date_trunc('day', now()), f.n / 1024 + 1) on conflict (p, slot) do update set n = r.n + excluded.n returning r.n into u;
    insert into chat_meter as c (day, n) values (current_date, f.n) on conflict (day) do update set n = c.n + excluded.n returning c.n into t;
    if u > 25 * 1024 or t > 120 * 1024 * 1024 then raise exception 'chat: quota' using errcode = '53400'; end if;
    return jsonb_build_object('mime', f.mime, 'data', translate(encode(f.data, 'base64'), E'\n', ''));
end $$;

-- بحث بكل رسائل القسم
create or replace function chat_find(p_key text, p_room text, p_q text, p_before bigint default null)
returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare k chat_keys; q text := btrim(chat_norm(left(p_q, 80)));
begin
    k := chat_in(p_key, p_room);
    perform chat_tap(k.p);
    if char_length(q) < 2 then return '[]'::jsonb; end if;
    return (select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', z.id, 'n', z.name, 'g', z.g, 'k', nullif(z.kind, 'text'), 'me', case when z.sender = k.p then 1 end, 't', chat_ms(z.created_at),
            'b', case when z.s > 1 then '…' || regexp_replace(substr(z.body, z.s, 160), '^\S{0,20}\s+', '') else left(z.body, 160) end)) order by z.id desc), '[]'::jsonb)
        from (select m.*, greatest(1, position(q in chat_norm(m.body)) - 30) as s from chat_messages m where m.room = p_room and not m.gone and (p_before is null or m.id < p_before) and position(q in chat_norm(m.body)) > 0 order by m.id desc limit 50) z);
end $$;

-- إبلاغ المشرف عن رسالة
create or replace function chat_report(p_key text, p_id bigint, p_why text default null)
returns void
language plpgsql volatile security definer set search_path = public as $$
declare k chat_keys; m chat_messages;
begin
    m := chat_msg(p_key, p_id); k := chat_in(p_key, m.room);
    perform chat_tap(k.p);
    insert into chat_reports (msg, p, n, g, why) values (p_id, k.p, k.name, k.g, left(p_why, 200)) on conflict (msg, p) do update set why = excluded.why, at = now();
end $$;

-- ===== المشرف =====
-- إعدادات القسم: post (all / admin)، media (1 / 0)، slow (ثواني)، about (وصف)
create or replace function chat_set(p_key text, p_room text, p_k text, p_v text)
returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare k chat_keys;
begin
    k := chat_in(p_key, p_room);
    if not k.is_admin then raise exception 'chat: admins only' using errcode = '42501'; end if;
    insert into chat_rooms (room) values (p_room) on conflict do nothing;
    if p_k = 'post' then update chat_rooms set post = p_v where room = p_room;
    elsif p_k = 'media' then update chat_rooms set media = (p_v = '1') where room = p_room;
    elsif p_k = 'slow' then update chat_rooms set slow = p_v::int where room = p_room;
    elsif p_k = 'about' then update chat_rooms set about = nullif(btrim(left(p_v, 300)), '') where room = p_room;
    else raise exception 'chat: bad kind' using errcode = '22023'; end if;
    return (select jsonb_build_object('post', c.post, 'media', c.media, 'slow', c.slow, 'about', c.about) from chat_rooms c where c.room = p_room);
end $$;

-- منع صاحب رسالة من الكتابة لعدد ساعات. p_wipe = 1 يحذف رسائله بآخر 24 ساعة بكل الأقسام
create or replace function chat_ban(p_key text, p_id bigint, p_hours int, p_wipe text default null)
returns void
language plpgsql volatile security definer set search_path = public as $$
declare k chat_keys; m chat_messages; r text;
begin
    m := chat_msg(p_key, p_id); k := chat_in(p_key, m.room);
    if not k.is_admin or m.adm then raise exception 'chat: admins only' using errcode = '42501'; end if;
    insert into chat_bans (p, until, n, g) values (m.sender, now() + make_interval(hours => least(greatest(p_hours, 1), 24 * 365)), m.name, m.g)
        on conflict (p) do update set until = excluded.until, n = excluded.n, g = excluded.g, at = now();
    if p_wipe = '1' then
        for r in select distinct c.room from chat_messages c where c.sender = m.sender and not c.gone and c.created_at > now() - interval '24 hours' order by 1 loop perform chat_lock(r); end loop;
        perform chat_wipe(array(select c.id from chat_messages c where c.sender = m.sender and not c.gone and c.created_at > now() - interval '24 hours'));
    end if;
end $$;

-- الممنوعين والبلاغات، ورفع المنع (p_unban)، وإغلاق بلاغ (p_done)
create or replace function chat_admin(p_key text, p_unban text default null, p_done bigint default null)
returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare k chat_keys;
begin
    k := chat_in(p_key, 'all');
    if not k.is_admin then raise exception 'chat: admins only' using errcode = '42501'; end if;
    if p_unban is not null then delete from chat_bans where chat_alias(p) = p_unban; end if;
    if p_done is not null then delete from chat_reports where msg = p_done; end if;
    return jsonb_build_object(
        'bans', (select coalesce(jsonb_agg(jsonb_build_object('u', chat_alias(b.p), 'n', b.n, 'g', b.g, 't', chat_ms(b.until)) order by b.at desc), '[]'::jsonb) from chat_bans b where b.until > now()),
        'reps', (select coalesce(jsonb_agg(z.j order by z.at desc), '[]'::jsonb) from (
            select max(r.at) at, jsonb_build_object('id', m.id, 'r', m.room, 'n', m.name, 'g', m.g, 'b', left(m.body, 200), 'k', m.kind, 't', chat_ms(m.created_at), 'c', count(*),
                'by', jsonb_agg(jsonb_build_object('n', r.n, 'g', r.g, 'w', r.why) order by r.at)) j
            from chat_reports r join chat_messages m on m.id = r.msg group by m.id order by 1 desc limit 100) z));
end $$;

-- ===== إشعارات المحادثة والتطبيق مسدود =====
-- الجهاز اللي مفعّل الإشعارات يختار: كل الرسائل (all)، أو بس الردود والإشارات (me)، أو بدون (off)، والأقسام المكتومة (p_off مفصولة بفارزة)
create or replace function chat_sub(p_key text, p_e text, p_mode text default 'all', p_off text default '')
returns void
language plpgsql volatile security definer set search_path = public as $$
declare k chat_keys;
begin
    k := chat_in(p_key, 'all');
    if p_mode = 'off' then delete from chat_subs where e = p_e; return; end if;
    if p_e !~ '^https://' or length(p_e) > 1000 or p_mode not in ('all', 'me') then raise exception 'chat: bad kind' using errcode = '22023'; end if;
    if not exists (select 1 from push_subs where endpoint = p_e) then raise exception 'chat: no device' using errcode = 'P0002'; end if;   -- التطبيق يسجّل الجهاز من جديد ويعيد
    insert into chat_subs (e, p, g, adm, mode, off) values (p_e, k.p, k.g, k.is_admin, p_mode, coalesce((string_to_array(nullif(left(p_off, 1000), ''), ','))[1:40], '{}'))
        on conflict (e) do update set p = excluded.p, g = excluded.g, adm = excluded.adm, mode = excluded.mode, off = excluded.off, at = now();
end $$;
-- لدالة الإشعارات بس (supabase/functions/push): تحجز الرسالة وترجع لمن تنرسل. ما نزعج: إشعار واحد لكل قسم لحد ما يفتحه
-- الطالب أو تمر 10 دقايق (إلا الرد عليه أو الإشارة إله)، واللي فاتح القسم هسه ما يوصله.
-- الكروب ينقرا من مفاتيح الطلاب بوقت الإرسال: اللي انتقل لكروب ثاني أو انشال مفتاحه ما توصله رسائل كروبه القديم
create or replace function chat_push(p_id bigint)
returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare m chat_messages; res jsonb;
begin
    update chat_messages set pushed = true where id = p_id and not pushed and not gone and created_at > now() - interval '5 minutes' returning * into m;
    if m.id is null then return null; end if;
    with k as (
        select coalesce(c.p, c.h) as p, max(c.name) as n, bool_or(c.is_admin or c.g = m.room) or m.room = 'all' as may from chat_keys c group by 1
    ), t as (
        select s.e, u.p256dh, u.auth, u.lang, s.mode, (s.sent ->> m.room)::bigint as last, chat_ms(v.at) as seen,
            chat_mine(m, s.p, coalesce(v.n, k.n)) as me,
            (select count(*) from (select 1 from chat_messages c where c.room = m.room and c.id > coalesce(v.last_id, m.id - 1) and c.sender <> s.p and not c.gone limit 100) z) as un
        from chat_subs s join push_subs u on u.endpoint = s.e join k on k.p = s.p and k.may left join chat_seen v on v.room = m.room and v.p = s.p
        where s.p <> m.sender and not (m.room = any(s.off)) and (v.at is null or v.away or v.at < now() - interval '50 seconds')
    ), w as (
        select * from t where t.me or (t.mode = 'all' and (t.last is null or t.last < chat_ms(now()) - 600000 or t.seen > t.last))
    ), d as (
        update chat_subs s set sent = s.sent || jsonb_build_object(m.room, chat_ms(now())) from w where s.e = w.e
    )
    select jsonb_build_object('id', m.id, 'room', m.room, 'title', (select g.name from groups g where g.id = m.room), 'name', m.name, 'kind', m.kind, 'body', left(m.body, 160), 'd', m.meta -> 'd',
        'to', coalesce((select jsonb_agg(jsonb_build_object('endpoint', w.e, 'p256dh', w.p256dh, 'auth', w.auth, 'lang', w.lang, 'me', w.me, 'un', w.un)) from w), '[]'::jsonb)) into res;
    return res;
end $$;
-- كل رسالة جديدة تنبّه دالة الإشعارات، بس إذا هي النسخة اللي تعرف المحادثة (تسجّل نفسها بـ settings.push_chat). أي خلل هنا ما يوقف الرسالة
create or replace function chat_notify() returns trigger
language plpgsql security definer set search_path = public as $$
begin
    if exists (select 1 from settings where key = 'push_chat') and exists (select 1 from chat_subs) then
        perform net.http_post(url := 'https://elkcqrlyodvxaybzewax.supabase.co/functions/v1/push', body := jsonb_build_object('chat', new.id),
            headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 30000);
    end if;
    return null;
exception when others then return null;
end $$;
drop trigger if exists chat_notify on chat_messages;
create trigger chat_notify after insert on chat_messages for each row execute function chat_notify();

-- ===== دوال النسخ القديمة من التطبيق (نفس شكلها، وتشتغل على الجداول الجديدة) =====
create or replace function chat_fetch(p_key text, p_room text, p_after bigint default 0)
returns table (id bigint, room text, g text, name text, body text, mine boolean, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare k chat_keys;
begin
    k := chat_in(p_key, p_room);
    return query select t.id, t.room, t.g, t.name,
            case t.kind when 'image' then concat_ws(E'\n', nullif(t.body, ''), '(صورة: حدّث التطبيق حتى تشوفها)') when 'voice' then '(رسالة صوتية: حدّث التطبيق حتى تسمعها)'
                when 'poll' then t.body || E'\n(تصويت: حدّث التطبيق حتى تشارك)' else t.body end,
            t.sender = k.p, t.created_at
        from (
            (select m.* from chat_messages m where coalesce(p_after, 0) > 0 and m.room = p_room and not m.gone and m.id > p_after order by m.id limit 200)
            union all
            (select m.* from chat_messages m where coalesce(p_after, 0) <= 0 and m.room = p_room and not m.gone order by m.id desc limit 60)
        ) t order by t.id;
end $$;
create or replace function chat_send(p_key text, p_room text, p_body text)
returns bigint
language plpgsql volatile security definer set search_path = public as $$
begin
    if char_length(btrim(coalesce(p_body, ''))) > 1000 then raise exception 'chat: bad length' using errcode = '22023'; end if;
    return (chat_post(p_key, p_room, p_body) ->> 'id')::bigint;
end $$;

-- ===== الصلاحيات: الطالب يوصل للمحادثة بس من دوال التطبيق =====
do $$ declare f regprocedure; begin
    for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in
        ('chat_who', 'chat_in', 'chat_msg', 'chat_tap', 'chat_lock', 'chat_bump', 'chat_json', 'chat_mine', 'chat_banned', 'chat_may', 'chat_clean', 'chat_wipe', 'chat_alias', 'chat_norm', 'chat_ms', 'chat_push', 'chat_notify') loop
        execute format('revoke all on function %s from public, anon, authenticated', f);
    end loop;
    for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in
        ('chat_me', 'chat_home', 'chat_sync', 'chat_left', 'chat_page', 'chat_post', 'chat_forward', 'chat_edit', 'chat_delete', 'chat_react', 'chat_vote', 'chat_pin', 'chat_info', 'chat_file', 'chat_find',
         'chat_report', 'chat_set', 'chat_ban', 'chat_admin', 'chat_sub', 'chat_fetch', 'chat_send') loop
        execute format('grant execute on function %s to anon, authenticated', f);
    end loop;
    if exists (select 1 from pg_roles where rolname = 'service_role') then grant execute on function chat_push(bigint) to service_role; end if;
end $$;
notify pgrst, 'reload schema';

select 'تجهزت المحادثة بكل خياراتها' as "النتيجة",
    (select count(*) from chat_messages where not gone) as "الرسائل الموجودة",
    (select count(*) from chat_keys) as "مفاتيح الطلاب";
