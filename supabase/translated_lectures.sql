-- translated_lectures.sql — كل محاضرة صارت نسختين بس: الأصلية + المترجمة
-- (الترجمة العربية داخل نفس الورقة، تحت كل فقرة أو شريحة)، ونسخ «مع الشرح» تنشال من التطبيق.
--   المبادئ الرقمية: المحاضرة 1 و 2
--   مبادئ الهندسة الكهربائية: الفصل الأول (فيديو الشرح بصوت عربي، والإنكليزي تحته) + التجربة الأولى بالعملي
--   رياضيات 1: الفصل الأول والثاني
--   الورش الهندسية: السلامة والصحة المهنية مكتوبة بالعربي أصلاً، فتبقى إلها الأصلية بس
-- الملفات المترجمة مرفوعة ويا الموقع بمجلد content/
-- شغّله مرة وحدة من Supabase ← SQL Editor. يعدّل ملفات المحاضرات الموجودة بس:
-- ما يضيف محاضرة وما يرسل إشعار، وإذا انعاد تشغيله ما يغيّر شي.
-- آخر سطر يعرض جدول بملفات كل محاضرة حتى تتأكد.
-- ملاحظة: التطبيق صار يبدّل هالملفات بنفسه (data.js)، فتشغيل هذا الملف اختياري:
-- بس يخلي القاعدة نفسها مطابقة للي يشوفه الطلاب.
begin;
update lectures set files = $j$[{"label": "المحاضرة الأصلية", "url": "content/digital-l1-original.pdf", "type": "pdf"}, {"label": "المحاضرة المترجمة", "url": "content/digital-l1-translated.pdf?v=2", "type": "pdf"}]$j$::jsonb
where id = 'digital-1';
update lectures set files = $j$[{"label": "المحاضرة الأصلية", "url": "content/digital-l2-original.pdf", "type": "pdf"}, {"label": "المحاضرة المترجمة", "url": "content/digital-l2-translated.pdf?v=2", "type": "pdf"}]$j$::jsonb
where id = 'digital-2';
update lectures set files = $j$[{"label": "فيديو الشرح", "note": "صوت عربي", "url": "content/electrical-ch1-video-ar.mp4", "type": "video", "poster": "content/electrical-ch1-video-ar.jpg"}, {"label": "فيديو الشرح بالإنكليزي", "note": "صوت إنكليزي مع ترجمة عربية", "url": "content/electrical-ch1-video.mp4", "type": "video", "poster": "content/electrical-ch1-video.jpg"}, {"label": "الفصل الأصلي", "url": "content/electrical-ch1-original.pdf", "type": "pdf"}, {"label": "الفصل المترجم", "url": "content/electrical-ch1-translated.pdf?v=2", "type": "pdf"}]$j$::jsonb
where id = 'electrical-1';
update lectures set files = $j$[{"label": "المحاضرة الأصلية", "url": "content/electrical-lab1-original.pdf", "type": "pdf"}, {"label": "المحاضرة المترجمة", "url": "content/electrical-lab1-translated.pdf?v=2", "type": "pdf"}]$j$::jsonb
where id = 'electrical-lab-1';
update lectures set files = $j$[{"label": "المحاضرة الأصلية", "url": "https://elkcqrlyodvxaybzewax.supabase.co/storage/v1/object/public/lectures/math/math-l1-original.pdf", "type": "pdf"}, {"label": "المحاضرة المترجمة", "url": "content/math-l1-translated.pdf?v=2", "type": "pdf"}]$j$::jsonb
where id = 'math-1';
update lectures set files = $j$[{"label": "المحاضرة الأصلية", "url": "content/math-l2-original.pdf", "type": "pdf"}, {"label": "المحاضرة المترجمة", "url": "content/math-l2-translated.pdf?v=2", "type": "pdf"}]$j$::jsonb
where id = 'math-2';
update lectures set files = $j$[{"label": "المحاضرة الأصلية", "url": "content/workshops-l1-original.pdf", "type": "pdf"}]$j$::jsonb
where id = 'workshops-1';
commit;
select id, (select string_agg(f->>'label', ' + ' order by n) from jsonb_array_elements(files) with ordinality as t(f, n)) as files
from lectures order by subject_id, kind nulls first, num;
