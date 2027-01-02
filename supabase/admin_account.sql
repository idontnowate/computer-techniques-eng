-- admin_account.sql — حساب مشرف لشخص مو طالب (رئيس القسم أو أستاذ)
-- يدخل بيه ببريد وكلمة مرور من eng.iptechiq.com/#/admin، ويشوف التطبيق كله ولوحة المشرف.
--
-- 1) غيّر المعلومات الأربعة بآخر الملف: البريد، اللقب، الاسم، الصفة.
-- 2) شغّله من Supabase ← SQL Editor.
-- 3) النتيجة بيها البريد وكلمة المرور. انسخهم هسه وارسلهم لصاحب الحساب على الخاص، لأن كلمة المرور ما تنعرض مرة ثانية.
--
-- ضاعت كلمة المرور؟ شغّله مرة ثانية: يطلع وحدة جديدة والقديمة توقف، والحساب نفسه يبقى.
-- لإيقاف الحساب: Authentication ← Users ← احذفه، وتروح صلاحيته وياه.

create extension if not exists pgcrypto with schema extensions;

create or replace function pg_temp.admin_account(p_email text, p_title text, p_name text, p_role text)
returns table ("المعلومة" text, "القيمة" text)
language plpgsql set search_path = public, extensions, pg_temp as $$
declare
    abc  constant text := 'abcdefghjkmnpqrstuvwxyz23456789';   -- بدون الحروف المتشابهة (i l o 0 1)
    mail text  := lower(trim(p_email));
    meta jsonb := jsonb_build_object('name', trim(p_name), 'title', trim(p_title), 'role', trim(p_role), 'cte_admin', true);
    rnd  bytea := gen_random_bytes(12);
    pw   text  := '';
    uid  uuid;
    mine boolean;
    col  text;
begin
    if mail !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$' then raise exception 'البريد مو صحيح: %', p_email; end if;
    if coalesce(trim(p_name), '') = '' then raise exception 'اكتب الاسم'; end if;
    for i in 0..11 loop
        pw := pw || case when i in (4, 8) then '-' else '' end || substr(abc, 1 + get_byte(rnd, i) % length(abc), 1);
    end loop;

    select x.id, coalesce(x.raw_user_meta_data ->> 'cte_admin', '') = 'true' into uid, mine
        from auth.users x where lower(x.email) = mail and not x.is_sso_user;
    if uid is null then
        uid := gen_random_uuid(); mine := true;
        insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
        values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', mail, crypt(pw, gen_salt('bf', 10)), now(),
                '{"provider": "email", "providers": ["email"]}', meta, now(), now());
    else
        -- بريد مشرف موجود من قبل وما سواه هذا الملف (مثل حسابك أنت): ما نلمسه
        if not mine and exists (select 1 from public.admins a where a.user_id = uid) then
            raise exception 'هذا البريد حساب مشرف موجود من قبل. اكتب بريد ثاني.';
        end if;
        -- حساب سويته من Authentication ← Users: يصير مشرف وكلمة مروره تبقى نفسها
        update auth.users x set raw_user_meta_data = coalesce(x.raw_user_meta_data, '{}') || (case when mine then meta else meta - 'cte_admin' end),
            encrypted_password = case when mine then crypt(pw, gen_salt('bf', 10)) else x.encrypted_password end,
            email_confirmed_at = coalesce(x.email_confirmed_at, now()), banned_until = null, updated_at = now()
            where x.id = uid;
    end if;
    insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
        select uid::text, uid, jsonb_build_object('sub', uid::text, 'email', mail, 'email_verified', true, 'phone_verified', false), 'email', now(), now(), now()
        where not exists (select 1 from auth.identities d where d.user_id = uid and d.provider = 'email');
    -- خدمة الدخول ما تقبل هاي الخانات بدون قيمة
    for col in select c.column_name from information_schema.columns c where c.table_schema = 'auth' and c.table_name = 'users' and c.is_generated = 'NEVER'
            and c.data_type in ('character varying', 'text') and (c.column_name ~ '_token(_new|_current)?$' or c.column_name in ('email_change', 'phone_change')) loop
        execute format('update auth.users set %1$I = %2$L where id = $1 and %1$I is null', col, '') using uid;
    end loop;
    insert into public.admins (user_id) values (uid) on conflict (user_id) do nothing;

    return query values ('رابط الدخول'::text, 'https://eng.iptechiq.com/#/admin'::text), ('البريد', mail),
        ('كلمة المرور', case when mine then pw else 'نفس اللي حطيتها من Authentication' end);
end $$;

select * from pg_temp.admin_account(
    'name@example.com',      -- البريد اللي يدخل بيه
    'الدكتور',                -- اللقب
    'الاسم',                  -- الاسم
    'أستاذ المادة'            -- الصفة، مثل: رئيس القسم
);
