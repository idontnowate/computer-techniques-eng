-- محاضرات الدفعة — قاعدة البيانات
-- شغّل هذا الملف كاملًا مرة واحدة من Supabase ← SQL Editor ← New query ← Run.
-- القاعدة: الجميع يقرأ (بدون حساب)، والمشرفون فقط يكتبون ويرفعون الملفات.

-- ===== الجداول =====
create table if not exists subjects (
    id         text primary key default gen_random_uuid()::text,
    name       text not null,
    name_en    text,
    teacher    text,
    icon       text,      -- اسم الأيقونة من icons.js (مثل cpu أو zap)
    color      text,
    sort       numeric,
    created_at timestamptz not null default now()
);

create table if not exists lectures (
    id         text primary key default gen_random_uuid()::text,
    subject_id text not null references subjects(id) on delete cascade,
    num        numeric,
    title      text not null,
    title_en   text,
    summary    text,
    files      jsonb not null default '[]',   -- [{label, url, type}]
    quiz       jsonb not null default '[]',   -- [{q, options[], answer, explain, q_en, options_en[], explain_en}]
    kind       text,      -- نظري / عملي (فارغ = نظري)
    created_at timestamptz not null default now()
);
create index if not exists lectures_subject_idx on lectures(subject_id);

create table if not exists announcements (
    id         text primary key default gen_random_uuid()::text,
    title      text not null,
    body       text not null,
    pinned     boolean not null default false,
    created_at timestamptz not null default now()
);

-- الكروبات: الأسماء لا تُخزَّن كنص. keys = بصمات «الاسم + الرمز الشخصي» لتسجيل دخول الطلاب (names.js)،
-- و names_enc = قائمة الأسماء ورموزها مشفرة بكلمة مرور المشرف (لا يقرأها غيره)
create table if not exists groups (
    id         text primary key default gen_random_uuid()::text,
    name       text not null,
    keys       jsonb not null default '[]',   -- [[بصمة الاسم الكامل+الرمز, بصمة الثلاثي+الرمز], ...]
    names_enc  text,
    note       text,
    sort       numeric,
    created_at timestamptz not null default now()
);

create table if not exists halls (
    id         text primary key default gen_random_uuid()::text,
    name       text not null,
    building   text,
    floor      text,
    location   text,      -- وصف الطريق
    map_url    text,
    photo_url  text,
    sort       numeric,
    created_at timestamptz not null default now()
);

-- الجدول الأسبوعي. day: الأحد 0 … السبت 6. الحصة بدون كروب تخص كل الدفعة
create table if not exists timetable (
    id         text primary key default gen_random_uuid()::text,
    day        smallint not null check (day between 0 and 6),
    start_time time not null,
    end_time   time not null,
    subject_id text references subjects(id) on delete cascade,
    hall_id    text references halls(id) on delete set null,
    group_id   text references groups(id) on delete cascade,
    kind       text,      -- نظري / عملي
    teacher    text,
    title      text,
    note       text,
    created_at timestamptz not null default now()
);

-- إعدادات عامة. key = 'admins': بصمات (الاسم + الرمز) للمشرفين، حتى يطلعلهم زر المشرف عند الدخول
-- key = 'exams': مواعيد الامتحانات (تنضاف من لوحة المشرف)
create table if not exists settings (
    key        text primary key,
    value      jsonb,
    created_at timestamptz not null default now()
);

-- ===== المشرفون =====
create table if not exists admins (
    user_id uuid primary key references auth.users(id) on delete cascade
);
alter table admins enable row level security;   -- بدون سياسات: لا أحد يقرأه من التطبيق

create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
    select exists (select 1 from admins where user_id = auth.uid());
$$;
grant execute on function is_admin() to anon, authenticated;

-- ===== الصلاحيات (RLS) =====
do $$
declare t text;
begin
    foreach t in array array['subjects', 'lectures', 'announcements', 'groups', 'halls', 'timetable', 'settings'] loop
        execute format('alter table %I enable row level security', t);
        execute format('drop policy if exists "read all" on %I', t);
        execute format('drop policy if exists "admin write" on %I', t);
        execute format('create policy "read all" on %I for select using (true)', t);
        execute format('create policy "admin write" on %I for all to authenticated using (is_admin()) with check (is_admin())', t);
    end loop;
end $$;

-- ===== تخزين الملفات =====
insert into storage.buckets (id, name, public)
values ('lectures', 'lectures', true)
on conflict (id) do update set public = true;

drop policy if exists "lectures admin insert" on storage.objects;
drop policy if exists "lectures admin update" on storage.objects;
drop policy if exists "lectures admin delete" on storage.objects;
create policy "lectures admin insert" on storage.objects for insert to authenticated
    with check (bucket_id = 'lectures' and is_admin());
create policy "lectures admin update" on storage.objects for update to authenticated
    using (bucket_id = 'lectures' and is_admin());
create policy "lectures admin delete" on storage.objects for delete to authenticated
    using (bucket_id = 'lectures' and is_admin());

-- ===== بعد إنشاء حسابك من Authentication ← Users =====
-- انسخ الـ User UID وشغّل:
-- insert into admins (user_id) values ('ضع-الـUID-هنا');

-- ===== التنبيهات =====
-- الجداول والدوال بملف supabase/push.sql
