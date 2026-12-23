-- faces.sql — صورة بروفايل لكل شخص (طالب أو مشرف)
--
-- الصورة تتصغّر على جهاز صاحبها قبل الرفع (256×256 وبحدود 10 كيلو)، والقاعدة ما تقبل أكبر من 20 كيلو.
-- يشوفها بس طلاب الدفعة المسجّلين: الجدول مقفول (RLS بدون سياسات)، وكل شي يمر بدوال تتحقق من مفتاح المحادثة السري.
-- كل شخص يغيّر صورته هو بس، ويشيلها بأي وقت. المشرف يكدر يشيل أي صورة.
--
-- شغّل هذا الملف كامل مرة وحدة من Supabase ← SQL Editor (بعد chat.sql). ينعاد بأمان، وما يمسح أي صورة.

do $$ begin
    if to_regprocedure('public.chat_in(text,text)') is null or to_regprocedure('public.chat_alias(text)') is null or to_regclass('public.chat_meter') is null then
        raise exception 'شغّل ملف chat.sql أول، وبعده هذا الملف';
    end if;
end $$;

create table if not exists chat_faces (
    p    text primary key,                          -- الشخص (نفس p بمفاتيح المحادثة)
    u    text not null unique,                      -- رقمه المستعار، وهذا بس اللي يعرفه التطبيق عنه
    mime text,
    data bytea,                                     -- فارغة: صاحبها شالها
    v    bigint not null,                           -- رقم آخر تغيير: الجهاز يطلب بس اللي تغيّر بعد آخر رقم عنده
    at   timestamptz not null default now(),
    day  date not null default current_date,        -- كم مرة غيّرها بهذا اليوم
    n    int not null default 0
);
alter table chat_faces alter column data set storage external;
alter table chat_faces enable row level security;
create index if not exists chat_faces_rev on chat_faces (v);
create sequence if not exists chat_face_v;

-- قياس الصورة ونوعها من أول بايتاتها. حتى ملف صغير ما يخبّي صورة عملاقة تعلّق موبايلات الباقين، ولا ملف مو صورة أصلاً
create or replace function chat_face_kind(d bytea, out mime text, out side int)
language plpgsql immutable set search_path = public as $$
declare n int := coalesce(length(d), 0); i int := 2; m int; w int := 0; h int := 0; c text;
begin
    if n < 60 then return; end if;
    if substr(d, 1, 4) = '\x52494646'::bytea and substr(d, 9, 4) = '\x57454250'::bytea then   -- WebP
        c := encode(substr(d, 13, 4), 'escape');
        if c = 'VP8 ' then
            w := get_byte(d, 26) + (get_byte(d, 27) & 63) * 256; h := get_byte(d, 28) + (get_byte(d, 29) & 63) * 256;
        elsif c = 'VP8L' then
            w := 1 + get_byte(d, 21) + (get_byte(d, 22) & 63) * 256; h := 1 + (get_byte(d, 22) >> 6) + get_byte(d, 23) * 4 + (get_byte(d, 24) & 15) * 1024;
        elsif c = 'VP8X' and get_byte(d, 20) & 2 = 0 then   -- المتحركة ممنوعة
            w := 1 + get_byte(d, 24) + get_byte(d, 25) * 256 + get_byte(d, 26) * 65536; h := 1 + get_byte(d, 27) + get_byte(d, 28) * 256 + get_byte(d, 29) * 65536;
        end if;
        mime := 'image/webp';
    elsif substr(d, 1, 3) = '\xffd8ff'::bytea then                                             -- JPEG (الآيفون)
        while i + 9 < n loop
            exit when get_byte(d, i) <> 255;
            m := get_byte(d, i + 1);
            if m between 192 and 194 then h := get_byte(d, i + 5) * 256 + get_byte(d, i + 6); w := get_byte(d, i + 7) * 256 + get_byte(d, i + 8); exit; end if;
            i := i + case when m = 255 then 1 else 2 + get_byte(d, i + 2) * 256 + get_byte(d, i + 3) end;
        end loop;
        mime := 'image/jpeg';
    end if;
    if least(w, h) < 32 then mime := null; return; end if;
    side := greatest(w, h);
end $$;

-- صورتي: p_data الصورة (base64)، وفارغة تشيلها. المشرف يشيل صورة شخص ثاني برقمه المستعار p_u
create or replace function chat_face(p_key text, p_data text default null, p_u text default null)
returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare k chat_keys; who text; d bytea; kind text; side int; f chat_faces;
begin
    k := chat_in(p_key, 'all'); perform chat_tap(k.p); who := k.p;
    if coalesce(p_u, '') not in ('', chat_alias(k.p)) then
        if not k.is_admin or coalesce(p_data, '') <> '' then raise exception 'chat: admins only' using errcode = '42501'; end if;
        select z.p into who from chat_faces z where z.u = p_u;
        if who is null then raise exception 'chat: gone' using errcode = 'P0002'; end if;
    end if;
    if coalesce(p_data, '') <> '' then
        if chat_banned(k.p) is not null then raise exception 'chat: banned' using errcode = '42501'; end if;
        if length(p_data) > 27400 then raise exception 'chat: too big' using errcode = '22023'; end if;   -- 20 كيلو
        begin d := decode(p_data, 'base64'); exception when others then raise exception 'chat: bad file' using errcode = '22023'; end;
        select z.mime, z.side into kind, side from chat_face_kind(d) z;
        if kind is null or coalesce(side, 9999) > 512 then raise exception 'chat: bad file' using errcode = '22023'; end if;
    elsif not exists (select 1 from chat_faces z where z.p = who and z.data is not null) then
        return jsonb_build_object('u', chat_alias(who), 'v', 0);
    end if;
    perform pg_advisory_xact_lock(7211, 1);   -- الأرقام تنحفظ بترتيبها، فما يفوت الجهاز أي تغيير
    insert into chat_faces as z (p, u, mime, data, v, n) values (who, chat_alias(who), kind, d, nextval('chat_face_v'), 1)
        on conflict (p) do update set u = excluded.u, mime = excluded.mime, data = excluded.data, v = excluded.v, at = now(), day = current_date,
            n = case when z.day = current_date then z.n else 0 end + case when d is null then 0 else 1 end
        returning * into f;
    if d is not null and f.n > 20 then raise exception 'chat: quota' using errcode = '53400'; end if;   -- 20 مرة باليوم
    delete from chat_faces z where z.data is null and z.at < now() - interval '90 days';
    return jsonb_build_object('u', f.u, 'v', case when d is null then 0 else f.v end);
end $$;

-- اللي تغيّر بعد p_since: [الرقم المستعار، رقم النسخة أو 0 إذا انشالت]. والصور نفسها للأرقام اللي بـ p_us (مفصولة بفارزة، 40 بالكثير)
create or replace function chat_faces(p_key text, p_since bigint default 0, p_us text default '')
returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare k chat_keys; us text[]; b bigint; r bigint; t bigint;
begin
    k := chat_in(p_key, 'all'); perform chat_tap(k.p);
    us := (string_to_array(nullif(left(p_us, 600), ''), ','))[1:40];
    if us is not null then   -- نفس حد الصور والصوت باليوم
        select sum(length(z.data)) into b from chat_faces z where z.data is not null and z.u = any(us);
        if b > 0 then
            insert into chat_rate as z (p, slot, n) values ('f:' || k.p, date_trunc('day', now()), b / 1024 + 1) on conflict (p, slot) do update set n = z.n + excluded.n returning z.n into r;
            insert into chat_meter as z (day, n) values (current_date, b) on conflict (day) do update set n = z.n + excluded.n returning z.n into t;
            if r > 25 * 1024 or t > 120 * 1024 * 1024 then raise exception 'chat: quota' using errcode = '53400'; end if;
        end if;
    end if;
    return jsonb_strip_nulls(jsonb_build_object(
        'v', (select coalesce(max(z.v), 0) from chat_faces z),
        'l', (select jsonb_agg(jsonb_build_array(z.u, case when z.data is null then 0 else z.v end) order by z.v) from chat_faces z where z.v > coalesce(p_since, 0)),
        'f', (select jsonb_agg(jsonb_build_object('u', z.u, 'v', z.v, 'm', z.mime, 'd', translate(encode(z.data, 'base64'), E'\n', ''))) from chat_faces z where z.data is not null and z.u = any(us))));
end $$;

-- الصورة تبقى ويا صاحبها: إذا انجمعن مفتاحيه بشخص واحد تنتقل وياه، وإذا انشال من قوائم الطلاب تنمسح صورته من القاعدة والأجهزة
create or replace function chat_face_keep() returns trigger
language plpgsql security definer set search_path = public as $$
declare a text := coalesce(old.p, old.h); b text; f chat_faces;
begin
    if tg_op = 'UPDATE' then b := coalesce(new.p, new.h); end if;
    if a is not distinct from b or exists (select 1 from chat_keys z where coalesce(z.p, z.h) = a) then return null; end if;
    select * into f from chat_faces z where z.p = a and z.data is not null;
    if f.p is null then return null; end if;
    perform pg_advisory_xact_lock(7211, 1);
    if b is not null then
        insert into chat_faces as z (p, u, mime, data, v, day, n) values (b, chat_alias(b), f.mime, f.data, nextval('chat_face_v'), f.day, f.n)
            on conflict (p) do update set mime = excluded.mime, data = excluded.data, v = excluded.v, at = now() where z.data is null;
    end if;
    update chat_faces z set mime = null, data = null, v = nextval('chat_face_v'), at = now() where z.p = a;
    return null;
end $$;
drop trigger if exists chat_face_keep on chat_keys;
create trigger chat_face_keep after update of p or delete on chat_keys for each row execute function chat_face_keep();

revoke all on function chat_face_kind(bytea) from public, anon, authenticated;
revoke all on function chat_face_keep() from public, anon, authenticated;
grant execute on function chat_face(text, text, text) to anon, authenticated;
grant execute on function chat_faces(text, bigint, text) to anon, authenticated;
notify pgrst, 'reload schema';

select 'تجهزت صور البروفايل' as "النتيجة", (select count(*) from chat_faces where data is not null) as "صور موجودة";
