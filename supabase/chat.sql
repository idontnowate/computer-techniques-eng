-- chat.sql — المحادثة: قسم عام لكل الكروبات، وقسم لكل كروب معزول عن غيره (مثلاً A1 ما يشوف رسائل A4).
--
-- العزل بالقاعدة نفسها، مو بالتطبيق بس: الرسائل ما تنقرى ولا تنكتب مباشرة (RLS بدون سياسات للطلاب)،
-- وكل شي يمر بدوال تتحقق من «مفتاح المحادثة» السري لكل طالب وتسمح بس بالقسم العام وقسم كروبه.
-- المفتاح ينحسب على جهاز الطالب من اسمه ورمزه الشخصي (names.js)، والقاعدة تحفظ بس بصمته SHA-256
-- ويا كروبه واسمه اللي يظهر بالرسائل. المشرف يشوف كل الأقسام ويكدر يحذف أي رسالة.
--
-- الخطوات:
--   1) شغّل هذا الملف مرة وحدة من Supabase ← SQL Editor (يكدر ينعاد بدون ما يمسح الرسائل).
--   2) بالتطبيق: لوحة المشرف ← الكروبات والأسماء ← افتح القائمة بكلمة مرور المشرف ← «تجهيز المحادثة».
--      هذا يحسب مفاتيح كل الطلاب على جهازك ويرفع بصماتها بس. لمن تضيف طالب أو تغيّر رمز، تتحدث تلقائياً.

create extension if not exists pgcrypto with schema extensions;

-- ===== بصمات مفاتيح المحادثة (للمشرف بس) =====
create table if not exists chat_keys (
    h          text primary key,                                   -- SHA-256 لمفتاح المحادثة (hex)
    g          text not null references groups(id) on delete cascade,
    name       text not null,                                      -- الاسم اللي يظهر ويا الرسائل
    is_admin   boolean not null default false,
    updated_at timestamptz not null default now()
);
alter table chat_keys enable row level security;
drop policy if exists "admin all" on chat_keys;
create policy "admin all" on chat_keys for all to authenticated using (is_admin()) with check (is_admin());

-- ===== الرسائل =====
create table if not exists chat_messages (
    id         bigint generated always as identity primary key,
    room       text not null,                                      -- 'all' أو رقم الكروب
    g          text,                                               -- كروب المرسل
    name       text not null,
    body       text not null check (char_length(body) between 1 and 1000),
    sender     text not null,                                      -- بصمة المرسل (ما ترجع للطلاب)
    created_at timestamptz not null default now()
);
create index if not exists chat_messages_room_id on chat_messages (room, id);
create index if not exists chat_messages_sender_t on chat_messages (sender, created_at);
alter table chat_messages enable row level security;
drop policy if exists "admin read" on chat_messages;
create policy "admin read" on chat_messages for select to authenticated using (is_admin());
drop policy if exists "admin delete" on chat_messages;
create policy "admin delete" on chat_messages for delete to authenticated using (is_admin());

-- ===== الدوال (الطالب يوصل للمحادثة بس من خلالها) =====
-- صاحب المفتاح (داخلية)
create or replace function chat_who(p_key text) returns chat_keys
language sql stable security definer set search_path = public as $$
    select * from chat_keys
    where h = encode(extensions.digest(convert_to(coalesce(p_key, ''), 'UTF8'), 'sha256'), 'hex')
    limit 1;
$$;
revoke all on function chat_who(text) from public, anon, authenticated;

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

-- رسائل قسم: آخر 60 رسالة، أو اللي بعد رقم معيّن (للتحديث كل ثواني)
create or replace function chat_fetch(p_key text, p_room text, p_after bigint default 0)
returns table (id bigint, room text, g text, name text, body text, mine boolean, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare k chat_keys;
begin
    k := chat_who(p_key);
    if k.h is null then raise exception 'chat: unknown key' using errcode = '28000'; end if;
    if not (p_room = 'all' or p_room = k.g or k.is_admin) then raise exception 'chat: room not allowed' using errcode = '42501'; end if;
    if coalesce(p_after, 0) > 0 then
        return query select m.id, m.room, m.g, m.name, m.body, m.sender = k.h, m.created_at
            from chat_messages m where m.room = p_room and m.id > p_after order by m.id limit 200;
    else
        return query select t.id, t.room, t.g, t.name, t.body, t.mine, t.created_at from (
            select m.id, m.room, m.g, m.name, m.body, m.sender = k.h as mine, m.created_at
            from chat_messages m where m.room = p_room order by m.id desc limit 60) t order by t.id;
    end if;
end $$;

-- إرسال رسالة (حد بسيط ضد الإزعاج: 6 رسائل بالأكثر كل 20 ثانية)
create or replace function chat_send(p_key text, p_room text, p_body text)
returns bigint
language plpgsql volatile security definer set search_path = public as $$
declare k chat_keys; b text := btrim(coalesce(p_body, '')); nid bigint;
begin
    k := chat_who(p_key);
    if k.h is null then raise exception 'chat: unknown key' using errcode = '28000'; end if;
    if not (p_room = 'all' or p_room = k.g or k.is_admin) then raise exception 'chat: room not allowed' using errcode = '42501'; end if;
    if char_length(b) = 0 or char_length(b) > 1000 then raise exception 'chat: bad length' using errcode = '22023'; end if;
    if (select count(*) from chat_messages where sender = k.h and created_at > now() - interval '20 seconds') >= 6 then
        raise exception 'chat: slow down' using errcode = '53400';
    end if;
    insert into chat_messages (room, g, name, body, sender) values (p_room, k.g, k.name, b, k.h) returning id into nid;
    return nid;
end $$;

-- حذف رسالة: صاحبها، أو المشرف لأي رسالة
create or replace function chat_delete(p_key text, p_id bigint)
returns void
language plpgsql volatile security definer set search_path = public as $$
declare k chat_keys;
begin
    k := chat_who(p_key);
    if k.h is null then raise exception 'chat: unknown key' using errcode = '28000'; end if;
    delete from chat_messages where id = p_id and (sender = k.h or k.is_admin);
end $$;

grant execute on function chat_me(text) to anon, authenticated;
grant execute on function chat_fetch(text, text, bigint) to anon, authenticated;
grant execute on function chat_send(text, text, text) to anon, authenticated;
grant execute on function chat_delete(text, bigint) to anon, authenticated;
