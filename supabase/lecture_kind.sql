-- lecture_kind.sql — نوع المحاضرة: نظري أو عملي
-- المادة اللي إلها بالجدول حصص نظري وعملي تطلع بقائمة المواد بطاقتين، وكل بطاقة بمحاضراتها.
-- شغّله مرة وحدة من Supabase ← SQL Editor. المحاضرات الموجودة تبقى نظري لحد ما تغيرها من لوحة المشرف.
alter table lectures add column if not exists kind text check (kind in ('نظري', 'عملي'));
